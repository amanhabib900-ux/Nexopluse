// NexoPulse – Normalized OrderBookAdapter Layer (Crypto, Metals Proxy & Offline Replay)
import { sanitizeOrderBookPayload, type NormalizedOrderBook } from "./liquidityMath";

export interface OrderBookAdapter {
  readonly id: string;
  readonly assetClass: "crypto" | "metal";
  fetchSnapshot(symbol: string): Promise<NormalizedOrderBook>;
  subscribe(symbol: string, onBook: (book: NormalizedOrderBook) => void, onError?: (err: Error) => void): () => void;
}

const BINANCE_SYMBOLS: Record<string, string> = {
  "BTC/USDT": "BTCUSDT",
  "ETH/USDT": "ETHUSDT",
  "SOL/USDT": "SOLUSDT",
  "BNB/USDT": "BNBUSDT",
  "XRP/USDT": "XRPUSDT",
  "XAU/USD": "PAXGUSDT",
};

export class BinanceCryptoAdapter implements OrderBookAdapter {
  readonly id = "binance-public";
  readonly assetClass = "crypto" as const;

  async fetchSnapshot(symbol: string): Promise<NormalizedOrderBook> {
    const pair = BINANCE_SYMBOLS[symbol];
    if (!pair) throw new Error(`Unsupported Binance pair: ${symbol}`);
    const res = await fetch(`https://api.binance.com/api/v3/depth?symbol=${pair}&limit=20`);
    if (!res.ok) throw new Error(`Binance depth HTTP ${res.status}`);
    const raw = await res.json();
    const parsed = sanitizeOrderBookPayload(raw, { symbol, assetClass: this.assetClass, source: "Binance REST" });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.book;
  }

  subscribe(symbol: string, onBook: (book: NormalizedOrderBook) => void, onError?: (err: Error) => void): () => void {
    const pair = BINANCE_SYMBOLS[symbol];
    if (!pair) {
      onError?.(new Error(`Unsupported Binance WS pair: ${symbol}`));
      return () => {};
    }
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${pair.toLowerCase()}@depth20@1000ms`);
    ws.onmessage = (evt) => {
      try {
        const raw = JSON.parse(String(evt.data));
        const parsed = sanitizeOrderBookPayload(raw, { symbol, assetClass: this.assetClass, source: "Binance WS" });
        if (parsed.ok) onBook(parsed.book);
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error("Invalid WS payload"));
      }
    };
    ws.onerror = () => onError?.(new Error(`WebSocket error for ${symbol}`));
    return () => ws.close();
  }
}

/**
 * Metals adapter calls the server-side Supabase Edge Function proxy (`metals-orderbook-proxy`).
 * Private metals API keys NEVER leave the server / Edge Function secrets.
 */
export class MetalsProxyAdapter implements OrderBookAdapter {
  readonly id = "metals-edge-proxy";
  readonly assetClass = "metal" as const;

  constructor(private readonly proxyUrl: string, private readonly publishableKey?: string) {}

  async fetchSnapshot(symbol: string): Promise<NormalizedOrderBook> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.publishableKey) headers.apikey = this.publishableKey;
    const res = await fetch(`${this.proxyUrl}?symbol=${encodeURIComponent(symbol)}`, { headers });
    if (!res.ok) throw new Error(`Metals proxy HTTP ${res.status}`);
    const raw = await res.json();
    const parsed = sanitizeOrderBookPayload(raw, { symbol, assetClass: "metal", source: "Metals Proxy" });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.book;
  }

  subscribe(symbol: string, onBook: (book: NormalizedOrderBook) => void, onError?: (err: Error) => void): () => void {
    let alive = true;
    const poll = () => {
      if (!alive) return;
      this.fetchSnapshot(symbol).then(onBook).catch((e) => onError?.(e instanceof Error ? e : new Error(String(e))));
    };
    poll();
    const timer = setInterval(poll, 3000);
    return () => { alive = false; clearInterval(timer); };
  }
}

export class ReplayMockAdapter implements OrderBookAdapter {
  readonly id = "offline-replay";
  readonly assetClass: "crypto" | "metal";

  constructor(
    private readonly frames: Record<string, { bids: [string, string][]; asks: [string, string][] }[]>,
    assetClass: "crypto" | "metal" = "crypto",
  ) {
    this.assetClass = assetClass;
  }

  async fetchSnapshot(symbol: string): Promise<NormalizedOrderBook> {
    const frame = this.frames[symbol]?.[0];
    if (!frame) throw new Error(`No replay fixture for ${symbol}`);
    const parsed = sanitizeOrderBookPayload(frame, { symbol, assetClass: this.assetClass, source: "Replay Fixture" });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.book;
  }

  subscribe(symbol: string, onBook: (book: NormalizedOrderBook) => void): () => void {
    const list = this.frames[symbol] ?? [];
    let i = 0;
    const emit = () => {
      if (!list.length) return;
      const frame = list[i % list.length];
      i++;
      const parsed = sanitizeOrderBookPayload(frame, { symbol, assetClass: this.assetClass, source: "Replay Fixture" });
      if (parsed.ok) onBook(parsed.book);
    };
    emit();
    const t = setInterval(emit, 1500);
    return () => clearInterval(t);
  }
}
