// NexoPulse – Unit Tests for liquidityMath.ts (Vitest / Jest compatible)
import { describe, expect, it } from "vitest";
import {
  computeOrderBookImbalance,
  computeSpreadBps,
  estimateSlippage,
  sanitizeOrderBookPayload,
  type NormalizedOrderBook,
} from "./liquidityMath";

const SAMPLE_BOOK: NormalizedOrderBook = {
  symbol: "BTC/USDT",
  assetClass: "crypto",
  source: "fixture",
  timestamp: 1700000000000,
  bids: [
    { price: 100.0, qty: 2 },
    { price: 99.0, qty: 3 },
  ],
  asks: [
    { price: 100.2, qty: 1 },
    { price: 101.0, qty: 4 },
  ],
};

describe("liquidityMath", () => {
  it("computes normal spread bps accurately", () => {
    const sp = computeSpreadBps(SAMPLE_BOOK);
    expect(sp.condition).toBe("normal");
    expect(sp.midPrice).toBeCloseTo(100.1, 6);
    expect(sp.spreadAbs).toBeCloseTo(0.2, 6);
    expect(sp.spreadBps).toBeCloseTo((0.2 / 100.1) * 10000, 4);
  });

  it("handles locked (bid === ask) and crossed (ask < bid) books", () => {
    const locked = computeSpreadBps({ ...SAMPLE_BOOK, bids: [{ price: 100, qty: 1 }], asks: [{ price: 100, qty: 1 }] });
    expect(locked.condition).toBe("locked");
    expect(locked.spreadBps).toBe(0);

    const crossed = computeSpreadBps({ ...SAMPLE_BOOK, bids: [{ price: 101, qty: 1 }], asks: [{ price: 100, qty: 1 }] });
    expect(crossed.condition).toBe("crossed");
    expect(crossed.spreadBps!).toBeLessThan(0);
  });

  it("handles zero liquidity safely", () => {
    const empty: NormalizedOrderBook = { ...SAMPLE_BOOK, bids: [], asks: [] };
    expect(computeSpreadBps(empty).condition).toBe("empty");
    expect(computeOrderBookImbalance(empty).obi).toBe(0);
    const slip = estimateSlippage(empty, "buy", 1);
    expect(slip.insufficientDepth).toBe(true);
    expect(slip.vwapPrice).toBeNull();
  });

  it("computes Order Book Imbalance (OBI) correctly", () => {
    const bidHeavy = computeOrderBookImbalance({
      ...SAMPLE_BOOK,
      bids: [{ price: 100, qty: 9 }],
      asks: [{ price: 101, qty: 1 }],
    });
    expect(bidHeavy.obi).toBeCloseTo(0.8, 6);
  });

  it("walks ladder for buy slippage and flags insufficient depth", () => {
    const slip = estimateSlippage(SAMPLE_BOOK, "buy", 3); // 1 @ 100.2 + 2 @ 101.0 = 302.2 / 3
    expect(slip.insufficientDepth).toBe(false);
    expect(slip.levelsConsumed).toBe(2);
    expect(slip.vwapPrice).toBeCloseTo(302.2 / 3, 6);
    expect(slip.slippageBps!).toBeGreaterThan(0);

    const tooBig = estimateSlippage(SAMPLE_BOOK, "buy", 20);
    expect(tooBig.insufficientDepth).toBe(true);
    expect(tooBig.unfilledQty).toBeCloseTo(15, 6);
  });

  it("rejects malformed payloads and drops NaN/non-positive levels", () => {
    expect(sanitizeOrderBookPayload(null, { symbol: "BTC/USDT", assetClass: "crypto", source: "ws" }).ok).toBe(false);
    const res = sanitizeOrderBookPayload(
      { bids: [["100", "2"], ["bad", "5"], ["100", "1"], ["-1", "3"]], asks: [["101", "2"], ["102", "0"]] },
      { symbol: "BTC/USDT", assetClass: "crypto", source: "ws" },
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.book.bids).toEqual([{ price: 100, qty: 3 }]);
      expect(res.book.asks).toEqual([{ price: 101, qty: 2 }]);
    }
  });
});
