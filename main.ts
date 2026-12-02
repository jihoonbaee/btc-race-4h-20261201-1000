import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const QUOTE_SCALE = 6n;
const USDC = 1_000_000n;
const MIN_ORDER = 100n * USDC;
const GRID_SELL = 110n * USDC;
const SLIPPAGE_BPS = 150;

type PendingKind = 'core-start' | 'core-add' | 'core-exit' | 'grid-buy' | 'grid-sell' | 'pace-buy' | 'pace-sell' | 'clip-exit';

interface Clip {
  qty: bigint;
  entryPrice: bigint;
  entrySeq: number;
}

class Strategy {
  private readonly closes: bigint[] = [];
  private readonly pending = new Map<string, PendingKind>();
  private serial = 0;
  private lastTradeSeq = 0;
  private anchorPrice = 0n;
  private anchorSeq = 0;
  private coreActive = false;
  private corePeak = 0n;
  private lastCoreAdd = 0n;
  private clip: Clip | null = null;

  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    const bar = batch.bars.find((item) => item.symbol === SYMBOL);
    if (bar === undefined) {
      this.processFills(batch);
      return [];
    }

    if (this.closes.length === 0) {
      this.lastTradeSeq = batch.seq;
    }
    const close = BigInt(bar.c);
    this.closes.push(close);
    if (this.closes.length > 61) this.closes.shift();

    this.processFills(batch);
    const pos = state.positions.get(SYMBOL);
    const qty = pos?.qty ?? 0n;
    const positionValue = state.value(SYMBOL, qty, close);
    const returns = this.returns();
    const efficiency = this.efficiencyRatio();

    if (this.coreActive && close > this.corePeak) this.corePeak = close;
    if (this.pending.size > 0) return [];

    if (this.coreActive && qty > 0n && this.corePeak > 0n && close * 10_000n <= this.corePeak * 9_880n) {
      return [this.sellAll(state, qty, 'core-exit')];
    }

    if (this.clip !== null && qty > 0n) {
      const targetHit = close * 10_000n >= this.clip.entryPrice * 10_025n;
      const stopHit = close * 10_000n <= this.clip.entryPrice * 9_980n;
      const timeHit = batch.seq - this.clip.entrySeq >= 12;
      if (targetHit || stopHit || timeHit) return [this.sellClip(state, qty)];
    }

    if (!this.coreActive && returns.ret20 !== null && returns.ret60 !== null && efficiency !== null &&
        efficiency > 0.15 && returns.ret20 > 0.001 && returns.ret60 > 0) {
      const target = 600n * USDC;
      const gap = target > positionValue ? target - positionValue : 0n;
      if (gap >= MIN_ORDER) {
        const amount = this.buyAmount(state, positionValue, gap);
        if (amount >= MIN_ORDER) return [this.buy(amount, 'core-start')];
      }
      if (qty > 0n) {
        this.coreActive = true;
        this.corePeak = close;
        this.lastCoreAdd = close;
      }
    }

    if (this.coreActive && this.lastCoreAdd > 0n && close * 10_000n >= this.lastCoreAdd * 10_030n &&
        positionValue + MIN_ORDER <= 950n * USDC) {
      const amount = this.buyAmount(state, positionValue, MIN_ORDER);
      if (amount >= MIN_ORDER) return [this.buy(amount, 'core-add')];
    }

    if (this.coreActive && efficiency !== null && this.anchorPrice > 0n) {
      const anchorAge = batch.seq - this.anchorSeq;
      if (close * 10_000n >= this.anchorPrice * 10_040n && positionValue > 500n * USDC &&
          efficiency < 0.3 && anchorAge >= 5) {
        return [this.sellNotional(state, qty, GRID_SELL, 'grid-sell')];
      }
      if (close * 10_000n <= this.anchorPrice * 9_970n && positionValue + MIN_ORDER <= 950n * USDC) {
        const amount = this.buyAmount(state, positionValue, MIN_ORDER);
        if (amount >= MIN_ORDER) return [this.buy(amount, 'grid-buy')];
      }
    }

    if (batch.seq - this.lastTradeSeq >= 11) {
      if (positionValue > 800n * USDC) {
        return [this.sellNotional(state, qty, GRID_SELL, 'pace-sell')];
      }
      if (positionValue < 950n * USDC && returns.ret10 !== null && returns.ret10 > -0.0005) {
        const amount = this.buyAmount(state, positionValue, MIN_ORDER);
        if (amount >= MIN_ORDER) return [this.buy(amount, 'pace-buy')];
      } else if (positionValue > 400n * USDC) {
        return [this.sellNotional(state, qty, GRID_SELL, 'pace-sell')];
      }
    }

    return [];
  }

  private processFills(batch: Batch): void {
    for (const fill of batch.fills) {
      const kind = this.pending.get(fill.client_id);
      if (kind === undefined) continue;
      this.pending.delete(fill.client_id);
      if (fill.status !== 'filled') continue;

      const price = BigInt(fill.price);
      const filledQty = BigInt(fill.qty);
      this.lastTradeSeq = batch.seq;
      this.anchorPrice = price;
      this.anchorSeq = batch.seq;

      if (kind === 'core-start') {
        this.coreActive = true;
        this.corePeak = price;
        this.lastCoreAdd = price;
      } else if (kind === 'core-add') {
        this.coreActive = true;
        this.lastCoreAdd = price;
      } else if (kind === 'core-exit') {
        this.coreActive = false;
        this.corePeak = 0n;
        this.lastCoreAdd = 0n;
        this.clip = null;
      } else if (kind === 'pace-buy') {
        this.clip = { qty: filledQty, entryPrice: price, entrySeq: batch.seq };
      } else if (kind === 'clip-exit') {
        this.clip = null;
      } else if ((kind === 'grid-sell' || kind === 'pace-sell') && this.clip !== null) {
        this.clip.qty = this.clip.qty > filledQty ? this.clip.qty - filledQty : 0n;
        if (this.clip.qty === 0n) this.clip = null;
      }
    }
  }

  private returns(): { ret10: number | null; ret20: number | null; ret60: number | null } {
    const n = this.closes.length;
    const change = (bars: number): number | null => {
      if (n <= bars) return null;
      const prior = this.closes[n - 1 - bars]!;
      const current = this.closes[n - 1]!;
      if (prior === 0n) return null;
      return Number(current - prior) / Number(prior);
    };
    return { ret10: change(10), ret20: change(20), ret60: change(60) };
  }

  private efficiencyRatio(): number | null {
    if (this.closes.length < 61) return null;
    let path = 0;
    for (let i = 1; i < this.closes.length; i++) {
      path += Math.abs(Number(this.closes[i]!) - Number(this.closes[i - 1]!));
    }
    if (path === 0) return 0;
    const net = Math.abs(Number(this.closes[60]!) - Number(this.closes[0]!));
    return net / path;
  }

  private buyAmount(state: BarsState, positionValue: bigint, desired: bigint): bigint {
    const room = 950n * USDC > positionValue ? 950n * USDC - positionValue : 0n;
    const weightRoom = state.weightRoom(SYMBOL);
    return [desired, state.cash, room, weightRoom].reduce((minimum, value) => value < minimum ? value : minimum);
  }

  private buy(amount: bigint, kind: PendingKind): OrderInput {
    return {
      side: 'buy',
      symbol: SYMBOL,
      notional_quote_units: amount,
      max_slippage_bps: SLIPPAGE_BPS,
      client_id: this.clientId(kind),
    };
  }

  private sellNotional(state: BarsState, positionQty: bigint, notional: bigint, kind: PendingKind): OrderInput {
    const qty = this.quantityForNotional(state, notional);
    return this.sellQty(positionQty, qty, kind);
  }

  private sellAll(_state: BarsState, positionQty: bigint, kind: PendingKind): OrderInput {
    return this.sellQty(positionQty, positionQty, kind);
  }

  private sellClip(state: BarsState, positionQty: bigint): OrderInput {
    if (this.clip === null || this.clip.qty === 0n || this.clip.qty >= positionQty) {
      return this.sellQty(positionQty, positionQty, 'clip-exit');
    }
    const targetQty = this.quantityForNotional(state, GRID_SELL);
    return this.sellQty(positionQty, targetQty, 'clip-exit');
  }

  private sellQty(positionQty: bigint, requestedQty: bigint, kind: PendingKind): OrderInput {
    const qty = requestedQty >= positionQty ? positionQty : requestedQty;
    return {
      side: 'sell',
      symbol: SYMBOL,
      qty,
      max_slippage_bps: SLIPPAGE_BPS,
      client_id: this.clientId(kind),
    };
  }

  private quantityForNotional(state: BarsState, notional: bigint): bigint {
    const price = state.close(SYMBOL);
    const symbol = state.symbols.get(SYMBOL);
    if (price === null || symbol === undefined || price <= 0n) return 0n;
    const numerator = notional * 10n ** BigInt(symbol.qty_scale + symbol.price_scale);
    const denominator = price * 10n ** QUOTE_SCALE;
    return (numerator + denominator - 1n) / denominator;
  }

  private clientId(kind: PendingKind): string {
    const id = `${kind}-${this.serial++}`;
    this.pending.set(id, kind);
    return id;
  }
}

const strategy = new Strategy();
await runBars({ onBatch: (state, batch) => strategy.onBatch(state, batch) });
