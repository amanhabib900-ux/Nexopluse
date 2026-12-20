import { describe, expect, it } from "vitest";
import {
  DraftStore,
  detectAssetTags,
  filterAndSortThreads,
  generateThreadTitle,
  groupThreadsChronologically,
  type ChatThreadRecord,
} from "./chatThreads";

const now = new Date("2026-12-20T15:00:00Z").getTime();
const mk = (id: string, title: string, updatedAgoHours: number, opts: Partial<ChatThreadRecord> = {}): ChatThreadRecord => ({
  id,
  title,
  asset_tags: ["GENERAL"],
  is_pinned: false,
  last_message_preview: "",
  message_count: 2,
  created_at: new Date(now - updatedAgoHours * 3_600_000).toISOString(),
  updated_at: new Date(now - updatedAgoHours * 3_600_000).toISOString(),
  ...opts,
});

describe("chatThreads helpers", () => {
  it("detects Crypto, Gold, Silver, and General tags cleanly", () => {
    expect(detectAssetTags("Analyze BTC breakout")).toEqual(["BTC", "CRYPTO"]);
    expect(detectAssetTags("Compare Gold XAU and Silver XAG")).toEqual(["XAU", "GOLD", "XAG", "SILVER"]);
    expect(detectAssetTags("How does position sizing work?")).toEqual(["GENERAL"]);
  });

  it("generates concise 3-6 word auto titles", () => {
    expect(generateThreadTitle("Analyze BTC/USDT 4H liquidity sweep and EMA200 support bounce")).toBe(
      "Analyze BTC/USDT 4H liquidity sweep and"
    );
    expect(generateThreadTitle("   ")).toBe("New Chat");
  });

  it("sorts pinned first and filters by asset category and keyword", () => {
    const items = [
      mk("1", "BTC Dip", 5, { asset_tags: ["BTC", "CRYPTO"] }),
      mk("2", "Gold Plan", 10, { asset_tags: ["XAU", "GOLD"], is_pinned: true }),
      mk("3", "Silver Sweep", 1, { asset_tags: ["XAG", "SILVER"], last_message_preview: "RSI divergence" }),
    ];
    expect(filterAndSortThreads(items, "", "ALL").map((x) => x.id)).toEqual(["2", "3", "1"]);
    expect(filterAndSortThreads(items, "divergence", "SILVER").map((x) => x.id)).toEqual(["3"]);
    expect(filterAndSortThreads(items, "", "CRYPTO").map((x) => x.id)).toEqual(["1"]);
  });

  it("groups threads chronologically across Pinned, Today, Yesterday, Previous 7 Days, Older", () => {
    const items = [
      mk("p", "Pinned", 240, { is_pinned: true }),
      mk("t", "Today", 1),
      mk("y", "Yesterday", 26),
      mk("w", "Last Week", 96),
      mk("o", "Old", 24 * 14),
    ];
    const groups = groupThreadsChronologically(items, now);
    expect(groups.map((g) => g.label)).toEqual(["Pinned", "Today", "Yesterday", "Previous 7 Days", "Older"]);
  });

  it("preserves unsent composer drafts independently per thread", () => {
    const ds = new DraftStore();
    ds.set("thread-a", "Draft for BTC");
    ds.set("thread-b", "Draft for Gold");
    expect(ds.get("thread-a")).toBe("Draft for BTC");
    expect(ds.get("thread-b")).toBe("Draft for Gold");
    ds.clear("thread-a");
    expect(ds.get("thread-a")).toBe("");
    expect(ds.get("thread-b")).toBe("Draft for Gold");
  });
});
