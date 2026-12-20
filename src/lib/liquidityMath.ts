// NexoPulse – Order Book Liquidity Math & Runtime Schema Validator
// Zero external dependencies (strict runtime validation mirrors Zod guarantees).

export interface OrderBookLevel {
  price: number;
  qty: number;
}

export interface NormalizedOrderBook {
  symbol: string;
  assetClass: "crypto" | "metal";
  source: string;
  timestamp: number;
  bids: OrderBookLevel[]; // sorted DESC by price
  asks: OrderBookLevel[]; // sorted ASC by price
}

export type BookCondition = "normal" | "locked" | "crossed" | "empty";

export interface SpreadMetrics {
  bestBid: number | null;
  bestAsk: number | null;
  midPrice: number | null;
  spreadAbs: number | null;
  spreadBps: number | null;
  condition: BookCondition;
}

export interface SlippageEstimate {
  side: "buy" | "sell";
  requestedQty: number;
  filledQty: number;
  unfilledQty: number;
  vwapPrice: number | null;
  referencePrice: number | null;
  slippageBps: number | null;
  totalNotional: number;
  insufficientDepth: boolean;
  levelsConsumed: number;
}

export interface DepthPoint {
  price: number;
  qty: number;
  cumulativeQty: number;
  cumulativeNotional: number;
}

function parseLevel(raw: unknown): OrderBookLevel | null {
  let p = NaN;
  let q = NaN;
  if (Array.isArray(raw) && raw.length >= 2) {
    p = Number(raw[0]);
    q = Number(raw[1]);
  } else if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    p = Number(obj.price ?? obj.p);
    q = Number(obj.qty ?? obj.q ?? obj.size);
  }
  if (!Number.isFinite(p) || !Number.isFinite(q) || p <= 0 || q <= 0) return null;
  return { price: p, qty: q };
}

function coalesceLevels(levels: OrderBookLevel[], side: "bid" | "ask"): OrderBookLevel[] {
  const map = new Map<number, number>();
  for (const lv of levels) {
    map.set(lv.price, (map.get(lv.price) ?? 0) + lv.qty);
  }
  const out = Array.from(map.entries()).map(([price, qty]) => ({ price, qty }));
  out.sort((a, b) => (side === "bid" ? b.price - a.price : a.price - b.price));
  return out;
}

/**
 * Runtime schema validator & sanitizer for incoming WebSocket/REST order-book payloads.
 * Rejects malformed frames, drops NaN/non-positive entries, coalesces duplicate prices,
 * and sorts bids DESC / asks ASC.
 */
export function sanitizeOrderBookPayload(
  raw: unknown,
  meta: { symbol: string; assetClass: "crypto" | "metal"; source: string },
): { ok: true; book: NormalizedOrderBook } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "INVALID_PAYLOAD: expected object" };
  }
  const obj = raw as Record<string, unknown>;
  const rawBids = obj.bids ?? obj.b;
  const rawAsks = obj.asks ?? obj.a;
  if (!Array.isArray(rawBids) || !Array.isArray(rawAsks)) {
    return { ok: false, error: "INVALID_SCHEMA: bids and asks must be arrays" };
  }

  const parsedBids: OrderBookLevel[] = [];
  for (const lv of rawBids) {
    const ok = parseLevel(lv);
    if (ok) parsedBids.push(ok);
  }
  const parsedAsks: OrderBookLevel[] = [];
  for (const lv of rawAsks) {
    const ok = parseLevel(lv);
    if (ok) parsedAsks.push(ok);
  }

  const tsRaw = Number(obj.timestamp ?? obj.T ?? obj.E ?? Date.now());
  const timestamp = Number.isFinite(tsRaw) && tsRaw > 0 ? tsRaw : Date.now();

  return {
    ok: true,
    book: {
      symbol: meta.symbol,
      assetClass: meta.assetClass,
      source: meta.source,
      timestamp,
      bids: coalesceLevels(parsedBids, "bid"),
      asks: coalesceLevels(parsedAsks, "ask"),
    },
  };
}

export function computeSpreadBps(book: NormalizedOrderBook): SpreadMetrics {
  const bestBid = book.bids[0]?.price ?? null;
  const bestAsk = book.asks[0]?.price ?? null;
  if (bestBid === null || bestAsk === null) {
    return { bestBid, bestAsk, midPrice: null, spreadAbs: null, spreadBps: null, condition: "empty" };
  }
  const midPrice = (bestBid + bestAsk) / 2;
  const spreadAbs = bestAsk - bestBid;
  const spreadBps = midPrice > 0 ? (spreadAbs / midPrice) * 10000 : null;
  const condition: BookCondition = spreadAbs < 0 ? "crossed" : spreadAbs === 0 ? "locked" : "normal";
  return { bestBid, bestAsk, midPrice, spreadAbs, spreadBps, condition };
}

/**
 * Order Book Imbalance (OBI) across top N levels: (Vb - Va) / (Vb + Va) in [-1, 1].
 * Returns 0 when liquidity is zero.
 */
export function computeOrderBookImbalance(book: NormalizedOrderBook, depthLevels = 10): {
  bidVolume: number;
  askVolume: number;
  obi: number;
} {
  const n = Math.max(1, depthLevels);
  const bidVolume = book.bids.slice(0, n).reduce((s, lv) => s + lv.qty, 0);
  const askVolume = book.asks.slice(0, n).reduce((s, lv) => s + lv.qty, 0);
  const total = bidVolume + askVolume;
  return { bidVolume, askVolume, obi: total > 0 ? (bidVolume - askVolume) / total : 0 };
}

/**
 * Walks the order book to estimate execution VWAP and slippage (bps) for a given base quantity.
 * Explicitly flags insufficientDepth when book liquidity cannot satisfy requestedQty.
 */
export function estimateSlippage(
  book: NormalizedOrderBook,
  side: "buy" | "sell",
  requestedQty: number,
): SlippageEstimate {
  const levels = side === "buy" ? book.asks : book.bids;
  const referencePrice = levels[0]?.price ?? null;
  if (!Number.isFinite(requestedQty) || requestedQty <= 0 || referencePrice === null) {
    return {
      side,
      requestedQty: Math.max(0, Number.isFinite(requestedQty) ? requestedQty : 0),
      filledQty: 0,
      unfilledQty: Math.max(0, Number.isFinite(requestedQty) ? requestedQty : 0),
      vwapPrice: null,
      referencePrice,
      slippageBps: null,
      totalNotional: 0,
      insufficientDepth: requestedQty > 0,
      levelsConsumed: 0,
    };
  }

  let remaining = requestedQty;
  let filledQty = 0;
  let totalNotional = 0;
  let levelsConsumed = 0;

  for (const lv of levels) {
    if (remaining <= 1e-12) break;
    const take = Math.min(remaining, lv.qty);
    filledQty += take;
    totalNotional += take * lv.price;
    remaining -= take;
    levelsConsumed++;
  }

  const vwapPrice = filledQty > 0 ? totalNotional / filledQty : null;
  const rawSlipBps = vwapPrice !== null && referencePrice > 0
    ? ((side === "buy" ? vwapPrice - referencePrice : referencePrice - vwapPrice) / referencePrice) * 10000
    : null;

  return {
    side,
    requestedQty,
    filledQty,
    unfilledQty: Math.max(0, remaining),
    vwapPrice,
    referencePrice,
    slippageBps: rawSlipBps !== null ? Math.max(0, rawSlipBps) : null,
    totalNotional,
    insufficientDepth: remaining > 1e-10,
    levelsConsumed,
  };
}

export function computeCumulativeDepth(book: NormalizedOrderBook, depthLevels = 20): {
  bids: DepthPoint[];
  asks: DepthPoint[];
} {
  let cQty = 0;
  let cNot = 0;
  const bids = book.bids.slice(0, depthLevels).map((lv) => {
    cQty += lv.qty;
    cNot += lv.qty * lv.price;
    return { price: lv.price, qty: lv.qty, cumulativeQty: cQty, cumulativeNotional: cNot };
  });
  cQty = 0;
  cNot = 0;
  const asks = book.asks.slice(0, depthLevels).map((lv) => {
    cQty += lv.qty;
    cNot += lv.qty * lv.price;
    return { price: lv.price, qty: lv.qty, cumulativeQty: cQty, cumulativeNotional: cNot };
  });
  return { bids, asks };
}
