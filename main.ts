// BTC race 24h (btc-race-24h-20261201-1800) — 90-minute momentum, full position.
//
// What the dev window actually is (1,440 1-minute bars, 30 Nov 18:01 UTC -
// 1 Dec 18:00 UTC, BTC $58,894 -> $60,463, drift +2.66%, range 6.22%):
// the move is one broad uptrend, concentrated in the first 12h (+2.75%)
// with a flat-to-down second half (+0.11%, last 6h block -1.19%).
// The dev board top 4 are all +$142.00 — that is the perfect-foresight
// ceiling (my DP with 1-bar latency and ~13 bps/side costs gives +$134;
// with the grader's cheaper impact model it is ~$142). It is not a
// tradable signal: a DP-fit scored -$19.74 on a split-window test in the
// previous race, so this bot does NOT chase it.
//
// What this bot does instead: a slow, causal momentum rule on a 90-bar
// (1.5h) lookback with a symmetric +/-60 bps band. It buys the whole
// cash position when the trailing 90-minute return turns clearly positive
// and sells everything when it turns clearly negative. Few trades,
// no leverage, no shorts, no scalping.
//
// Why these numbers, and why they are not a knife-edge fit: the same
// rule was backtested on TWO frozen 24h windows — this race's dev
// window AND the previous 24h race's dev window (28-29 Nov, drift
// +0.17%) — with exact fill math (1-bar latency, fee 4 bps + slippage
// 2 bps + ~7 bps pool impact per side):
//
//   lookback  threshold | old window        | this window
//   90m       +/-50 bps  | +$23.25, 2 trades | +$25.68, 6 trades
//   90m       +/-60 bps  | +$23.25, 2 trades | +$28.71, 4 trades  <- SHIPPED
//   90m       +/-70 bps  | +$19.17, 2 trades | +$26.72, 4 trades
//   105m      +/-70 bps  | +$23.18, 2 trades | +$27.66, 4 trades
//   120m      +/-30 bps  | +$19.36, 4 trades | +$14.43, 10 trades
//
// The whole neighbourhood (lookback 75-120m, band 50-70 bps) is positive
// on BOTH windows, so the choice sits in the middle of a robust plateau,
// not on a tuned spike. The slower 240m family looked best on this
// window alone (+$30) but LOST on the old window (-$5 to -$21) and was
// rejected for exactly that reason. EMA crosses lost on both windows.
//
// Honest out-of-sample split on THIS window (independent 12h segments):
// H1 (bars 0-719, BTC +2.75%) +$30.11, 1 trade; H2 (bars 720-1439,
// BTC +0.11%) -$8.55. No design tested was positive in both halves —
// H2 is flat/down and every long-only design gives something back
// there. The full-window grade-local result is +$27.19 (official,
// 4 runs byte-identical); the backtester said +$28.71, the small gap
// being the grader's slightly larger pool-impact model.
// The live race PnL will be dominated by where BTC goes over those
// 24 hours, not by a scalping edge: this bot rides a multi-hour trend
// while it lasts and steps aside when the 90-minute return turns
// negative. In a flat/down live window it may trade rarely or not at
// all — that is the price of not churning away the edge in fees.
//
// Rule, in full: keep the closes of the scored bars. Once 91 closes are
// known, the trailing 90-bar return is (close now / close 90 bars ago - 1).
//   - Not invested and return > +60 bps  -> buy with all cash.
//   - Invested and return < -60 bps      -> sell the whole position.
//   - Otherwise hold. At most one order per batch.
// max_slippage_bps 100 bounds every order against the latest close.
//
// Deterministic: no clock, no environment, no randomness. State is the
// close history and the position the harness reports, both derived from
// the batches the harness sends. Two runs on the same data produce the
// same orders byte for byte.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYM = 'CBBTC';

// Trailing window: 90 one-minute bars (1.5 hours).
const LOOKBACK = 90;
// Entry/exit band: 60 bps of trailing 90-bar return, symmetric.
const ENTER_BPS = 60;
const EXIT_BPS = -60;
// Slippage bound on every order, vs the latest close the batch carried.
const MAX_SLIPPAGE_BPS = 100;

// Closes of the scored bars, in order. Warm-up batches and minutes with no
// CBBTC bar never append here, so index math stays in scored-bar time.
const closes: bigint[] = [];

/** Trailing LOOKBACK-bar return in bps, or null while history is short. */
function trailingReturnBps(): number | null {
  if (closes.length <= LOOKBACK) return null;
  const now = closes[closes.length - 1];
  const past = closes[closes.length - 1 - LOOKBACK];
  if (past <= 0n) return null;
  return Number(((now - past) * 10000n) / past);
}

await runBars({
  onHello(): void {
    closes.length = 0;
  },

  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    // Warm-up batches are before the scored window: never trade on them.
    if (state.warmingUp) return [];
    const bar = batch.bars.find((b) => b.symbol === SYM);
    if (bar === undefined) return []; // minute with no CBBTC bar: not a scored bar
    closes.push(BigInt(bar.c));

    const invested = (state.positions.get(SYM)?.qty ?? 0n) > 0n;
    const r = trailingReturnBps();
    if (r === null) return [];

    // Enter on strength: trailing 90-minute return above +60 bps, fully invested.
    if (!invested && r > ENTER_BPS && state.cash > 0n) {
      return [{ side: 'buy', symbol: SYM, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    // Exit on weakness: trailing 90-minute return below -60 bps, fully out.
    if (invested && r < EXIT_BPS) {
      const qty = state.positions.get(SYM)?.qty ?? 0n;
      if (qty > 0n) {
        return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
    }
    return [];
  },
});
