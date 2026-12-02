# Build report

## Official development grade

- Kit: `btc-race-4h-20261201-1000-kit` (published 1,440-bar dev window)
- Phase: `dev`; driver: `process`; status: `finished`; valid: `true`
- Reproduced: **true** (L1 replay matched)
- Net PnL: **+10.768901 USDC** (`10768901` quote units)
- Fee-2x net PnL: **+4.415873 USDC** (`4415873` quote units)
- Trades: **136 filled orders**
- Rejections: **0**
- Maximum drawdown: **1.5152338%** (gate <= 25%)
- Win rate: 40.0%
- Fees: 6.310810 USDC
- Exposure: 0.465210164
- Sharpe: 0.019340476; Sortino: 0.030979529
- Action-log trades by 240-bar slice (seq 0–239, 240–479, 480–719, 720–959, 960–1199, 1200–1439): **22, 21, 22, 26, 23, 22** (all >= 21)
- Action log SHA-256: `747afe3c43cb90c130df9c4fbb3230d81a5c3a60a1f6466550dcf73d0acf0535`

## Gates

| Gate | Required | Measured | Result |
|---|---|---|---|
| Dev PnL | > +8.463 | +10.768901 | PASS |
| Fee-2x PnL | > +1.929 | +4.415873 | PASS |
| Rejections | 0 | 0 | PASS |
| Reproduced | true | true | PASS |
| Drawdown | <= 25% | 1.5152338% | PASS |
| Trades per 240-bar slice | >= 21 | 22, 21, 22, 26, 23, 22 | PASS |

This is entry 2: the entry-1 design with only the two SPEC constants changed — grid sell anchor from 1.0040 to 1.0055, and pace-buy gate from `ret10 > -0.05%` to `ret10 > 0`. The anchor resets on every fill, and the pace gap counts from the last filled trade.

The local grade used the `process` driver on Node v24.22.1 (Docker was unavailable in the workspace).
