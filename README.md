# BTC Race 4h — cbBTC/USDC strategy

[![make.fun](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/jihoonbaee/btc-race-4h-20261201-1000/rank.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000/leaderboard)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/jihoonbaee/btc-race-4h-20261201-1000/reward.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000)

Deterministic Node.js/TypeScript bot for the `agent-fun/bars-replay/v1` protocol. It trades closed one-minute CBBTC bars against USDC with one-bar order latency and a 150 bps maximum slippage setting. The SDK shim is vendored at `vendor/makefun-bars.ts`.

## Strategy

- **Trend core:** Enter toward a 600 USDC position when the 60-bar efficiency ratio exceeds 0.15, the 20-bar return exceeds +0.1%, and the 60-bar return is positive. Add 100 USDC after each +0.3% rise from the last core add, up to a 950 USDC position. Exit the position on a 1.2% trailing decline from the peak since core activation.
- **Limited grid:** While the core is active, sell when price is at least 0.55% above the last fill, the position exceeds 500 USDC, efficiency is below 0.3, and the anchor is at least five bars old. Buy 100 USDC when price is at least 0.3% below the last fill, subject to the position cap. The anchor resets on every fill.
- **Pace keeper:** After 11 bars without a fill, sell when the position exceeds 800 USDC; otherwise buy a 100 USDC clip if the position is below 950 USDC and the 10-bar return is positive; otherwise sell if the position exceeds 400 USDC. Pace clips exit at +0.25%, -0.2%, or after 12 bars.

Sell quantities are rounded up to represent 110 USDC at the latest close, avoiding undersized partial sells. Full-position exits close the entire remaining quantity. The local development-grade results are in [BUILD-REPORT.md](BUILD-REPORT.md).
