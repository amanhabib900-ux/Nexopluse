// NexoPulse – React / Next.js Reference Component using @xyflow/react
import React, { useMemo, useState } from "react";
import type { OHLCVBar, StrategyAST } from "./types";
import { runBacktest } from "./backtestEngine";

export interface StrategyBuilderProps {
  initialBars: OHLCVBar[];
  initialStrategy: StrategyAST;
  onSave?: (strategy: StrategyAST, prompt: string) => Promise<void>;
  onSendToCharts?: (levels: { entry: number; stopLoss: number; tp1: number; tp2?: number; tp3?: number }) => void;
}

export function StrategyBuilder({ initialBars, initialStrategy, onSave, onSendToCharts }: StrategyBuilderProps) {
  const [prompt, setPrompt] = useState("Buy BTC when RSI(14) drops below 30 and price is above EMA(200); sell when RSI hits 70 or stop-loss is 3%.");
  const [strategy, setStrategy] = useState<StrategyAST>(initialStrategy);
  const [feesPct, setFeesPct] = useState(0.1);
  const [slippagePct, setSlippagePct] = useState(0.05);
  const [capital, setCapital] = useState(10000);

  const result = useMemo(
    () => runBacktest(initialBars, strategy, { initialCapital: capital, feesPct, slippagePct }),
    [initialBars, strategy, capital, feesPct, slippagePct],
  );

  const lastClose = initialBars[initialBars.length - 1]?.close ?? 0;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 16 }}>
      <aside>
        <h3>Plain-English Rules</h3>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} style={{ width: "100%" }} />
        <label>Initial Capital ($) <input type="number" value={capital} onChange={(e) => setCapital(Number(e.target.value))} /></label>
        <label>Fees (%) <input type="number" step="0.01" value={feesPct} onChange={(e) => setFeesPct(Number(e.target.value))} /></label>
        <label>Slippage (%) <input type="number" step="0.01" value={slippagePct} onChange={(e) => setSlippagePct(Number(e.target.value))} /></label>
        {onSave && <button onClick={() => onSave(strategy, prompt)}>Save Strategy</button>}
        {onSendToCharts && (
          <button
            onClick={() => onSendToCharts({
              entry: lastClose,
              stopLoss: lastClose * (1 - strategy.exit.stopLossPct / 100),
              tp1: lastClose * (1 + (strategy.exit.takeProfits[0]?.pct ?? 3) / 100),
            })}
          >
            Send to Charts
          </button>
        )}
      </aside>
      <main>
        {/* Mount <ReactFlow nodes={...} edges={...} /> from @xyflow/react here */}
        <h4>Backtest Summary ({strategy.asset} · {strategy.timeframe})</h4>
        <p>Return: {result.metrics.totalReturnPct.toFixed(2)}% | Win Rate: {result.metrics.winRatePct.toFixed(1)}% | Max DD: {result.metrics.maxDrawdownPct.toFixed(2)}%</p>
      </main>
    </div>
  );
}
