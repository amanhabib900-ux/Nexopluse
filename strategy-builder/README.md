# NexoPulse Natural-Language Strategy Builder

This folder contains the modular TypeScript Strategy AST types, deterministic zero-look-ahead backtest engine, React Flow reference component, and unit tests. The live interactive version runs directly inside NexoPulse at **`/#strategy`**.

## Environment Variables (Supabase Edge Function Secrets)
Set inside Supabase Dashboard → Project Settings → Edge Functions → Secrets:
- `OPENAI_API_KEY` *(optional)* — Uses `gpt-4o-mini` (override via `OPENAI_MODEL`) to parse plain-English rules into the validated Strategy AST.
- `GEMINI_API_KEY` *(optional)* — Uses `gemini-2.0-flash` if `OPENAI_API_KEY` is unset.
- If neither LLM key is configured, `parse-strategy` falls back automatically to the built-in deterministic rule parser.

## Setup
1. Run `supabase/migrations/005_strategy_builder.sql` in the Supabase SQL Editor to create `public.strategies` and `public.backtest_runs` with strict RLS.
2. Deploy the Edge Function:
   ```bash
   supabase functions deploy parse-strategy
   ```
3. Run unit tests (in a Node/Vitest project):
   ```bash
   npx vitest run strategy-builder/backtestEngine.test.ts
   ```
