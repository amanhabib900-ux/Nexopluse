export type AssetCategory = 'Crypto' | 'Commodities' | 'Metals' | 'Forex' | 'Stocks';

export type SupportedSymbol =
  | 'BTC/USDT'
  | 'ETH/USDT'
  | 'SOL/USDT'
  | 'BNB/USDT'
  | 'XRP/USDT'
  | 'DOGE/USDT'
  | 'ADA/USDT'
  | 'AVAX/USDT'
  | 'XAU/USD'
  | 'XAG/USD';

export interface SymbolConfig {
  symbol: SupportedSymbol;
  providerSymbol: string;
  streamKey: string;
  displayName: string;
  category: AssetCategory;
  decimals: number;
  minTick: number;
  unit: string;
  feedProvider: 'binance' | 'gold-api';
  liveSupported: boolean;
}

export const CHART_SYMBOLS: readonly SymbolConfig[] = [
  { symbol: 'BTC/USDT', providerSymbol: 'BTCUSDT', streamKey: 'btc_usd', displayName: 'Bitcoin', category: 'Crypto', decimals: 2, minTick: 0.01, unit: 'BTC', feedProvider: 'binance', liveSupported: true },
  { symbol: 'ETH/USDT', providerSymbol: 'ETHUSDT', streamKey: 'eth_usd', displayName: 'Ethereum', category: 'Crypto', decimals: 2, minTick: 0.01, unit: 'ETH', feedProvider: 'binance', liveSupported: true },
  { symbol: 'SOL/USDT', providerSymbol: 'SOLUSDT', streamKey: 'sol_usd', displayName: 'Solana', category: 'Crypto', decimals: 2, minTick: 0.01, unit: 'SOL', feedProvider: 'binance', liveSupported: true },
  { symbol: 'BNB/USDT', providerSymbol: 'BNBUSDT', streamKey: 'bnb_usd', displayName: 'BNB', category: 'Crypto', decimals: 2, minTick: 0.01, unit: 'BNB', feedProvider: 'binance', liveSupported: true },
  { symbol: 'XRP/USDT', providerSymbol: 'XRPUSDT', streamKey: 'xrp_usd', displayName: 'XRP', category: 'Crypto', decimals: 4, minTick: 0.0001, unit: 'XRP', feedProvider: 'binance', liveSupported: true },
  { symbol: 'DOGE/USDT', providerSymbol: 'DOGEUSDT', streamKey: 'doge_usd', displayName: 'Dogecoin', category: 'Crypto', decimals: 4, minTick: 0.0001, unit: 'DOGE', feedProvider: 'binance', liveSupported: true },
  { symbol: 'ADA/USDT', providerSymbol: 'ADAUSDT', streamKey: 'ada_usd', displayName: 'Cardano', category: 'Crypto', decimals: 4, minTick: 0.0001, unit: 'ADA', feedProvider: 'binance', liveSupported: true },
  { symbol: 'AVAX/USDT', providerSymbol: 'AVAXUSDT', streamKey: 'avax_usd', displayName: 'Avalanche', category: 'Crypto', decimals: 2, minTick: 0.01, unit: 'AVAX', feedProvider: 'binance', liveSupported: true },
  { symbol: 'XAU/USD', providerSymbol: 'PAXGUSDT', streamKey: 'xau_usd', displayName: 'Gold', category: 'Metals', decimals: 2, minTick: 0.01, unit: 'oz', feedProvider: 'binance', liveSupported: true },
  { symbol: 'XAG/USD', providerSymbol: 'XAGUSD', streamKey: 'xag_usd', displayName: 'Silver', category: 'Metals', decimals: 3, minTick: 0.005, unit: 'oz', feedProvider: 'gold-api', liveSupported: true }
] as const;

export function getSymbolConfig(symbol: string): SymbolConfig | undefined {
  const norm = symbol.trim().toUpperCase().replace(/^XAGUSD$/, 'XAG/USD').replace(/^XAUUSD$/, 'XAU/USD');
  return CHART_SYMBOLS.find((item) => item.symbol === norm || item.providerSymbol === symbol.trim().toUpperCase());
}
