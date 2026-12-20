// NexoPulse – Pure Chat Thread Grouping, Sorting, Tagging & Draft Helpers

export type ThreadCategory = "ALL" | "CRYPTO" | "GOLD" | "SILVER" | "GENERAL";

export interface ChatThreadRecord {
  id: string;
  user_id?: string;
  title: string;
  asset_tags: string[];
  is_pinned: boolean;
  last_message_preview: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export type ThreadGroupKey = "Pinned" | "Today" | "Yesterday" | "Previous 7 Days" | "Older";

export interface GroupedThreads {
  label: ThreadGroupKey;
  items: ChatThreadRecord[];
}

export function detectAssetTags(text: string): string[] {
  const t = (text || "").toLowerCase();
  const tags = new Set<string>();
  if (/\b(btc|bitcoin)\b/.test(t)) { tags.add("BTC"); tags.add("CRYPTO"); }
  if (/\b(eth|ethereum)\b/.test(t)) { tags.add("ETH"); tags.add("CRYPTO"); }
  if (/\b(sol|solana|bnb|xrp|doge|ada|avax|crypto|altcoin)\b/.test(t)) tags.add("CRYPTO");
  if (/\b(xau|gold)\b/.test(t)) { tags.add("XAU"); tags.add("GOLD"); }
  if (/\b(xag|silver)\b/.test(t)) { tags.add("XAG"); tags.add("SILVER"); }
  if (!tags.size) tags.add("GENERAL");
  return Array.from(tags);
}

export function generateThreadTitle(text: string): string {
  const cleaned = (text || "")
    .replace(/[^\w\s/\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").filter(Boolean).slice(0, 6);
  return (words.join(" ") || "New Chat").slice(0, 120);
}

export function filterAndSortThreads(
  threads: ChatThreadRecord[],
  search: string,
  category: ThreadCategory
): ChatThreadRecord[] {
  const q = (search || "").trim().toLowerCase();
  const cat = (category || "ALL").toUpperCase();
  return threads
    .filter((t) => {
      if (cat !== "ALL") {
        const tags = (t.asset_tags || []).map((x) => x.toUpperCase());
        const match =
          cat === "CRYPTO" ? tags.some((x) => ["CRYPTO", "BTC", "ETH"].includes(x)) :
          cat === "GOLD" ? tags.some((x) => ["GOLD", "XAU"].includes(x)) :
          cat === "SILVER" ? tags.some((x) => ["SILVER", "XAG"].includes(x)) :
          tags.includes(cat) || (cat === "GENERAL" && tags.length === 0);
        if (!match) return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.last_message_preview || "").toLowerCase().includes(q) ||
        (t.asset_tags || []).some((x) => x.toLowerCase().includes(q))
      );
    })
    .slice()
    .sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });
}

export function groupThreadsChronologically(
  threads: ChatThreadRecord[],
  nowMs = Date.now()
): GroupedThreads[] {
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOf7Days = startOfToday - 7 * 86_400_000;

  const buckets: Record<ThreadGroupKey, ChatThreadRecord[]> = {
    Pinned: [],
    Today: [],
    Yesterday: [],
    "Previous 7 Days": [],
    Older: [],
  };

  for (const t of threads) {
    if (t.is_pinned) {
      buckets.Pinned.push(t);
      continue;
    }
    const ts = Date.parse(t.updated_at) || 0;
    if (ts >= startOfToday) buckets.Today.push(t);
    else if (ts >= startOfYesterday) buckets.Yesterday.push(t);
    else if (ts >= startOf7Days) buckets["Previous 7 Days"].push(t);
    else buckets.Older.push(t);
  }

  const order: ThreadGroupKey[] = ["Pinned", "Today", "Yesterday", "Previous 7 Days", "Older"];
  return order.filter((k) => buckets[k].length > 0).map((label) => ({ label, items: buckets[label] }));
}

export class DraftStore {
  private map = new Map<string, string>();
  set(threadId: string, text: string): void {
    if (!text) this.map.delete(threadId);
    else this.map.set(threadId, text);
  }
  get(threadId: string): string {
    return this.map.get(threadId) || "";
  }
  clear(threadId: string): void {
    this.map.delete(threadId);
  }
}
