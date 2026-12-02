# BTC Race 4h Development Notes

## Iteration 1
**Date:** 2026-12-02
**Changes:** Lowered Z_ENTRY from 2.0 to 1.2, added momentum breakout entries (MOMENTUM_ENTRY_THRESHOLD=0.0008), added activity guarantee (30 bars inactivity triggers entry), updated lastTradeSeq tracking

**Parameters:**
- MEAN_LOOKBACK: 30
- STDDEV_LOOKBACK: 30
- Z_ENTRY: 1.2 (was 2.0)
- MOMENTUM_LOOKBACK: 10
- MOMENTUM_THRESHOLD: 0.0003
- MOMENTUM_ENTRY_THRESHOLD: 0.0008 (new)
- STOP_BPS: 80n
- TIME_STOP_BARS: 8
- TARGET_TRADES: 48
- MIN_POSITION_BPS: 500n
- MAX_POSITION_BPS: 10000n
- INACTIVITY_BARS: 30 (new)

**Results:**
- net PnL: -69.46 USDC (FAIL - need > 0)
- trades: 56 (need >= 60)
- max drawdown: 7.6% (pass, need <= 15%)
- fees: 21.63 USDC

**Analysis:** Strategy is losing money. Selling when price is above mean (z > 1.2) is bad in trending market. Need to flip to trend-following or add trend filter.

## Iteration 2
**Date:** 2026-12-02
**Changes:** Flip entry logic - buy when z > 1.2 (price extended above mean, betting on continuation), sell when z < -1.2. This is trend-following, not mean reversion.

**Parameters:**
- MEAN_LOOKBACK: 30
- Z_ENTRY: 1.2
- MOMENTUM_ENTRY_THRESHOLD: 0.0008
- STOP_BPS: 80n
- TIME_STOP_BARS: 8
- INACTIVITY_BARS: 30

**Results:**
- net PnL: ? USDC
- trades: ?
- max drawdown: ?%

## TODO
- Grid search to find profitable parameters
- Target: PnL > +$5, trades >= 60, DD <= 15%
