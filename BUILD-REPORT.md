# Build report

## STEP 1 — Development grade

- Kit: `btc-race-4h-20261201-1000-kit` (published 1,440-bar dev window)
- Grade: valid; action-log replay reproduced (L1: `true`)
- Net PnL: **+8.462949 USDC**
- Trades: **144 filled orders**
- Rejections: **0 total**, including **0 `below_min_notional`**
- Maximum drawdown: **2.1024748%**
- Action-log trades by 240-bar slice (seq 0–239, 240–479, 480–719, 720–959, 960–1199, 1200–1439): **23, 23, 24, 26, 25, 23**
- Fees: 6.488646 USDC
- Action log SHA-256: `14a22713a4d712dd50dc8e96c118cee4a96b30916cd6e0beac3fe33733032c8b`

All requested STEP 1 thresholds passed, so no tuning was needed. The local grade used the `process` driver on Node v24.22.1 because Docker was unavailable in the workspace.
