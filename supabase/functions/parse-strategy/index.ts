// NexoPulse – Supabase Edge Function: parse-strategy
// Keeps LLM API keys strictly server-side (GEMINI_API_KEY / OPENAI_API_KEY).
// Returns a strictly validated JSON Strategy AST + warnings/clarifications.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VALID_INDICATORS = new Set(["RSI", "EMA", "SMA", "MACD", "BB", "VOLUME", "PRICE"]);
const VALID_OPS = new Set(["<", "<=", ">", ">=", "crosses_above", "crosses_below"]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function validateAst(ast: Record<string, unknown>, asset: string, timeframe: string) {
  const warnings: string[] = [];
  const side = String(ast.side ?? "long").toLowerCase() === "short" ? "short" : "long";
  const entry = (ast.entry ?? {}) as Record<string, unknown>;
  const logic = String(entry.logic ?? "AND").toUpperCase() === "OR" ? "OR" : "AND";
  const rawConds = Array.isArray(entry.conditions) ? entry.conditions : [];
  const conditions = rawConds
    .map((c) => {
      const o = c as Record<string, unknown>;
      const ind = String(o.indicator ?? "").toUpperCase();
      const op = String(o.operator ?? "");
      if (!VALID_INDICATORS.has(ind) || !VALID_OPS.has(op)) {
        warnings.push(`Ignored unsupported condition (${ind} ${op}).`);
        return null;
      }
      return {
        indicator: ind,
        period: Number(o.period ?? 14),
        operator: op,
        compareTo: o.compareTo ? String(o.compareTo).toUpperCase() : "value",
        comparePeriod: o.comparePeriod ? Number(o.comparePeriod) : undefined,
        value: typeof o.value === "number" ? o.value : Number(o.value ?? 0),
      };
    })
    .filter(Boolean);

  if (!conditions.length) {
    warnings.push("No valid entry condition parsed; clarify indicator, comparison, and threshold.");
  }

  const exit = (ast.exit ?? {}) as Record<string, unknown>;
  const rawExitConds = Array.isArray(exit.conditions) ? exit.conditions : [];
  const exitConditions = rawExitConds
    .map((c) => {
      const o = c as Record<string, unknown>;
      const ind = String(o.indicator ?? "").toUpperCase();
      const op = String(o.operator ?? "");
      if (!VALID_INDICATORS.has(ind) || !VALID_OPS.has(op)) return null;
      return {
        indicator: ind,
        period: Number(o.period ?? 14),
        operator: op,
        compareTo: o.compareTo ? String(o.compareTo).toUpperCase() : "value",
        comparePeriod: o.comparePeriod ? Number(o.comparePeriod) : undefined,
        value: typeof o.value === "number" ? o.value : Number(o.value ?? 0),
      };
    })
    .filter(Boolean);

  const sizing = (ast.positionSizing ?? {}) as Record<string, unknown>;
  return {
    strategy: {
      version: 1,
      name: String(ast.name ?? `${asset} ${timeframe} Strategy`).slice(0, 80),
      asset,
      timeframe,
      side,
      entry: { logic, conditions },
      exit: {
        conditions: exitConditions,
        stopLossPct: Math.max(0.1, Math.min(50, Number(exit.stopLossPct ?? 3))),
        takeProfits: Array.isArray(exit.takeProfits) && exit.takeProfits.length
          ? exit.takeProfits.slice(0, 3).map((tp) => {
              const t = tp as Record<string, unknown>;
              return { pct: Math.max(0.1, Number(t.pct ?? 5)), allocPct: Math.max(1, Math.min(100, Number(t.allocPct ?? 33))) };
            })
          : [{ pct: 4, allocPct: 33 }, { pct: 7, allocPct: 33 }, { pct: 10, allocPct: 34 }],
        trailingStopPct: exit.trailingStopPct ? Math.max(0.1, Math.min(50, Number(exit.trailingStopPct))) : null,
      },
      positionSizing: {
        mode: sizing.mode === "fixed_usd" ? "fixed_usd" : "percent",
        allocationPct: Math.max(1, Math.min(100, Number(sizing.allocationPct ?? 25))),
        fixedUsd: Math.max(10, Number(sizing.fixedUsd ?? 1000)),
        maxOpenTrades: Math.max(1, Math.min(10, Number(sizing.maxOpenTrades ?? 1))),
      },
    },
    warnings,
  };
}

function deterministicFallbackParse(prompt: string, asset: string, timeframe: string) {
  const lower = prompt.toLowerCase();
  const side = /\b(short|sell entry)\b/.test(lower) && !/\bbuy\b/.test(lower) ? "short" : "long";
  const logic = /\bor\b/.test(lower.split(/;|sell|exit/)[0] ?? "") ? "OR" : "AND";
  const entryConditions: Record<string, unknown>[] = [];
  const exitConditions: Record<string, unknown>[] = [];

  const rsiEntry = lower.match(/rsi\s*\(?\s*(\d+)?\s*\)?\s*(?:drops?\s*below|below|<|under)\s*(\d+(?:\.\d+)?)/);
  if (rsiEntry) entryConditions.push({ indicator: "RSI", period: Number(rsiEntry[1] ?? 14), operator: "<", compareTo: "value", value: Number(rsiEntry[2]) });
  const emaMatch = lower.match(/(ema|sma)\s*\(?\s*(\d+)\s*\)?/);
  if (emaMatch && /above|over|>/.test(lower)) {
    entryConditions.push({ indicator: "PRICE", period: 1, operator: ">", compareTo: emaMatch[1].toUpperCase(), comparePeriod: Number(emaMatch[2]), value: 0 });
  }
  const rsiExit = lower.match(/(?:sell|exit).{0,40}rsi\s*(?:\(?\s*(\d+)?\s*\)?)?\s*(?:hits?|above|>|reaches?)\s*(\d+(?:\.\d+)?)/);
  if (rsiExit) exitConditions.push({ indicator: "RSI", period: Number(rsiExit[1] ?? 14), operator: ">=", compareTo: "value", value: Number(rsiExit[2]) });

  const slMatch = lower.match(/stop[\s-]*loss\s*(?:is|at|of)?\s*(\d+(?:\.\d+)?)\s*%/);
  const tpMatch = lower.match(/take[\s-]*profit\s*(?:is|at|of)?\s*(\d+(?:\.\d+)?)\s*%/);
  const tpBase = tpMatch ? Number(tpMatch[1]) : 9;

  return validateAst(
    {
      name: `${asset} ${timeframe} Rule Strategy`,
      side,
      entry: { logic, conditions: entryConditions },
      exit: {
        conditions: exitConditions,
        stopLossPct: slMatch ? Number(slMatch[1]) : 3,
        takeProfits: [
          { pct: Number((tpBase * 0.45).toFixed(1)), allocPct: 33 },
          { pct: Number((tpBase * 0.75).toFixed(1)), allocPct: 33 },
          { pct: Number(tpBase.toFixed(1)), allocPct: 34 },
        ],
      },
    },
    asset,
    timeframe,
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const prompt = String(body.prompt ?? "").trim();
  const asset = String(body.asset ?? "BTC/USDT").trim();
  const timeframe = String(body.timeframe ?? "1H").trim();
  if (prompt.length < 6) {
    return json({ error: "Enter a plain-English trading rule (at least 6 characters)." }, 400);
  }

  const openAiKey = Deno.env.get("OPENAI_API_KEY") ?? "";
  const geminiKey = Deno.env.get("GEMINI_API_KEY") ?? "";

  if (openAiKey) {
    try {
      const sys = `Convert trading rules to strictly valid JSON with keys: name, side ("long"|"short"), entry ({ logic: "AND"|"OR", conditions: [{ indicator: "RSI"|"EMA"|"SMA"|"MACD"|"BB"|"VOLUME"|"PRICE", period, operator: "<"|"<="|">"|">="|"crosses_above"|"crosses_below", compareTo: "value"|"EMA"|"SMA"|"BB_UPPER"|"BB_LOWER"|"MACD_SIGNAL", comparePeriod?, value }] }), exit ({ conditions, stopLossPct, takeProfits: [{ pct, allocPct }], trailingStopPct }), positionSizing ({ mode: "percent"|"fixed_usd", allocationPct, fixedUsd, maxOpenTrades }). Return JSON only.`;
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${openAiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [{ role: "system", content: sys }, { role: "user", content: `Asset: ${asset}, Timeframe: ${timeframe}\nRule: ${prompt}` }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
        return json({ source: "openai", ...validateAst(parsed, asset, timeframe) });
      }
    } catch (_) { /* fall through safely */ }
  }

  if (geminiKey) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Convert to JSON Strategy AST only (no markdown): Asset=${asset}, Timeframe=${timeframe}. Rule=${prompt}` }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        return json({ source: "gemini", ...validateAst(JSON.parse(raw), asset, timeframe) });
      }
    } catch (_) { /* fall through safely */ }
  }

  return json({ source: "deterministic-fallback", ...deterministicFallbackParse(prompt, asset, timeframe) });
});
