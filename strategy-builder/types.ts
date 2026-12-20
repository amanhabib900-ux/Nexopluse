// NexoPulse – Natural-Language Strategy Builder: TypeScript AST & JSON Schema
// Drop-in compatible with Zod validation in Next.js / Edge Functions.

export type StrategyIndicator = "RSI" | "EMA" | "SMA" | "MACD" | "BB" | "VOLUME" | "PRICE";
export type ConditionOperator = "<" | "<=" | ">" | ">=" | "crosses_above" | "crosses_below";
export type CompareTarget = "value" | "EMA" | "SMA" | "BB_UPPER" | "BB_LOWER" | "MACD_SIGNAL";

export interface StrategyCondition {
  indicator: StrategyIndicator;
  period: number;
  operator: ConditionOperator;
  compareTo: CompareTarget;
  comparePeriod?: number;
  value: number;
}

export interface TakeProfitTarget {
  pct: number;      // % gain from entry price
  allocPct: number; // % of position closed at this level
}

export interface StrategyAST {
  version: 1;
  name: string;
  asset: string;
  timeframe: "1m" | "5m" | "15m" | "1H" | "4H" | "1D" | string;
  side: "long" | "short";
  entry: {
    logic: "AND" | "OR";
    conditions: StrategyCondition[];
  };
  exit: {
    conditions: StrategyCondition[];
    stopLossPct: number;
    takeProfits: TakeProfitTarget[];
    trailingStopPct: number | null;
  };
  positionSizing: {
    mode: "percent" | "fixed_usd";
    allocationPct: number;
    fixedUsd: number;
    maxOpenTrades: number;
  };
}

export interface OHLCVBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface BacktestConfig {
  initialCapital: number;
  feesPct: number;
  slippagePct: number;
  barsPerYear?: number;
}

export interface BacktestTrade {
  id: string;
  side: "long" | "short";
  entryIndex: number;
  exitIndex: number;
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  size: number;
  pnl: number;
  pnlPct: number;
  fees: number;
  exitReason: "SL" | "TP1" | "TP2" | "TP3" | "TRAILING_SL" | "INDICATOR_EXIT" | "END_OF_DATA";
  durationBars: number;
}

export interface BacktestMetrics {
  totalReturnPct: number;
  netProfitUsd: number;
  buyHoldReturnPct: number;
  winRatePct: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  profitFactor: number;
  totalTrades: number;
  avgTradeDurationBars: number;
}

export const STRATEGY_JSON_SCHEMA = {
  type: "object",
  required: ["version", "name", "asset", "timeframe", "side", "entry", "exit", "positionSizing"],
  properties: {
    version: { const: 1 },
    name: { type: "string", minLength: 1, maxLength: 120 },
    asset: { type: "string" },
    timeframe: { enum: ["1m", "5m", "15m", "1H", "4H", "1D", "1W", "1M"] },
    side: { enum: ["long", "short"] },
    entry: {
      type: "object",
      required: ["logic", "conditions"],
      properties: {
        logic: { enum: ["AND", "OR"] },
        conditions: { type: "array", items: { type: "object" } },
      },
    },
    exit: {
      type: "object",
      required: ["conditions", "stopLossPct", "takeProfits"],
    },
    positionSizing: {
      type: "object",
      required: ["mode", "allocationPct", "fixedUsd", "maxOpenTrades"],
    },
  },
} as const;
