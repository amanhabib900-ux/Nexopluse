// NexoPulse – React / Next.js Reference Component (TypeScript)
// Subscribes to Supabase Realtime for live 4-bucket account balances & orders.
// Displays strictly formatted NUMERIC(36,18) string values (no JS float arithmetic).
"use client";

import React, { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AccountRow {
  id: string;
  asset: string;
  mode: "sandbox" | "live";
  available: string;
  locked: string;
  pending_deposit: string;
  pending_withdrawal: string;
  avg_entry_price: string;
  realized_pnl: string;
}

export interface PortfolioLedgerPanelProps {
  supabase: SupabaseClient;
  userId: string;
  mode?: "sandbox" | "live";
}

function fmtNumeric(raw: string, decimals = 6): string {
  const [intPart, fracPart = ""] = String(raw ?? "0").split(".");
  const trimmedFrac = fracPart.slice(0, decimals).replace(/0+$/, "");
  return trimmedFrac ? `${intPart}.${trimmedFrac}` : intPart;
}

export function PortfolioLedgerPanel({ supabase, userId, mode = "sandbox" }: PortfolioLedgerPanelProps) {
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const { data, error: err } = await supabase
        .from("accounts")
        .select("*")
        .eq("user_id", userId)
        .eq("mode", mode)
        .order("asset", { ascending: true });
      if (!active) return;
      if (err) setError(err.message);
      else setAccounts((data as AccountRow[]) ?? []);
      setLoading(false);
    }
    load();

    const channel = supabase
      .channel(`np_accounts_${userId}_${mode}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "accounts", filter: `user_id=eq.${userId}` },
        () => { load(); },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase, userId, mode]);

  if (loading) return <div role="status" aria-live="polite">Loading 4-bucket ledger balances…</div>;
  if (error) return <div role="alert">Error loading balances: {error}</div>;

  return (
    <section aria-label="Portfolio Balances">
      <header>
        <h2>Portfolio Balances ({mode.toUpperCase()})</h2>
        <p>Exact NUMERIC(36,18) buckets backed by an immutable double-entry ledger.</p>
      </header>
      <table>
        <thead>
          <tr>
            <th>Asset</th>
            <th>Available</th>
            <th>Locked</th>
            <th>Pending Deposit</th>
            <th>Pending Withdrawal</th>
            <th>Avg Entry</th>
            <th>Realized P&amp;L</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}>
              <td><strong>{a.asset}</strong></td>
              <td>{fmtNumeric(a.available)}</td>
              <td>{fmtNumeric(a.locked)}</td>
              <td>{fmtNumeric(a.pending_deposit)}</td>
              <td>{fmtNumeric(a.pending_withdrawal)}</td>
              <td>{fmtNumeric(a.avg_entry_price, 2)}</td>
              <td>{fmtNumeric(a.realized_pnl, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
