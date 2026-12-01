# btc-race-24h-20261201

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/neverloss682-design/btc-race-24h-20261201/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/neverloss682-design/btc-race-24h-20261201/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A BTC trading bot for the make.fun 24-hour race: it trades Coinbase Wrapped
BTC (cbBTC) against USDC, minute by minute, on 1-minute on-chain prices,
starting from $1,000 of paper money. One causal rule, full position: buy
with all cash when the trailing 90-minute return rises above +60 bps, sell
everything when it falls below −60 bps, otherwise hold. No leverage, no
shorts, no scalping, at most one order per batch.

## Run it

```sh
node main.ts
```

`main.ts` (Node 22, standard library only) reads the harness's JSON lines
and answers with orders; `vendor/makefun-bars.ts` is a byte-identical copy
of the kit's `sdk/makefun-bars.ts` shim.

## Why this, honestly

Dev window (1,440 bars, 30 Nov 18:01 UTC – 1 Dec 18:00 UTC, BTC +2.66%):
grade-local net PnL **+$27.19**, 4 trades, max drawdown 1.84% — above the
$0 dev gate, ≥1 trade, DD ≤ 25%. Verified 4× with `--driver process`:
identical PnL and action-log sha256 on all four runs
(`901f1e5077d6dc2c2ba274e51eed2e90ee462dfa127372327ede96219551a304`).
which is the perfect-foresight ceiling (DP optimum ≈ +$134 at ~13 bps/side
costs), not a tradable signal — this bot does not chase it.

The 90m ±60 bps rule was chosen because it is positive on TWO frozen 24h
windows (this race's dev window and the previous 24h race's dev window,
drift +0.17%): +$23.25 there, +$28.71 here (backtester; official grade
+$27.19). The whole neighbourhood
(lookback 75–120m, band 50–70 bps) is positive on both, so the choice sits
in the middle of a robust plateau. The slower 240m family looked best on
this window alone (+$30) but lost on the old window and was rejected.

Out-of-sample split on this window (independent 12h segments): H1 +$30.11,
H2 −$8.55. No design tested was positive in both halves — H2 is flat/down
(+0.11%). The live race PnL will be dominated by where BTC goes over
those 24 hours; in a flat/down live window this bot may trade rarely or
not at all rather than churn away the edge in fees.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
