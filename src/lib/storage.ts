import type { UserPrefs, WatchlistItem } from "./types";

export const WATCHLIST_STORAGE_KEY = "sm_watchlist_v1";
export const WATCHLIST_INIT_KEY = "sm_watchlist_initialized_v1";
export const SEEN_QUARTERS_KEY = "sm_seen_quarters_v1";
export const PREFS_KEY = "sm_prefs_v1";

export const TICKER_REGEX = /^[A-Z0-9.-]{1,10}$/;

export const DEFAULT_PREFS: UserPrefs = {
  filterNoise: true,
  theme: "light",
  sortBy: "custom",
};

export function createStarterWatchlist(): WatchlistItem[] {
  const now = new Date().toISOString();
  return [
    { symbol: "AAPL", tags: ["Core", "Big Tech"], notes: "", addedAt: now },
    { symbol: "MSFT", tags: ["Core", "Big Tech"], notes: "", addedAt: now },
    { symbol: "AMZN", tags: ["Big Tech"], notes: "", addedAt: now },
    { symbol: "GOOGL", tags: ["Big Tech"], notes: "", addedAt: now },
    { symbol: "META", tags: ["Big Tech"], notes: "", addedAt: now },
    { symbol: "BRK.B", tags: ["Core", "Value"], notes: "", addedAt: now },
    { symbol: "TSM", tags: ["Semis"], notes: "", addedAt: now },
    { symbol: "NVDA", tags: ["Semis"], notes: "", addedAt: now },
  ];
}

export function normalizeSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function parseTickerInput(raw: string): string[] {
  const tokens = raw.split(/[\s,;\n\r\t]+/);
  const seen = new Set<string>();
  const valid: string[] = [];

  for (const token of tokens) {
    const clean = token.trim().toUpperCase().replace(/^\$/, "");
    if (!clean) continue;
    if (TICKER_REGEX.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      valid.push(clean);
    }
  }
  return valid;
}

export function loadWatchlist(): WatchlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const initialized = window.localStorage.getItem(WATCHLIST_INIT_KEY);
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!initialized) {
      const starter = createStarterWatchlist();
      saveWatchlist(starter);
      window.localStorage.setItem(WATCHLIST_INIT_KEY, "1");
      return starter;
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.symbol === "string")
      .map((item) => ({
        symbol: normalizeSymbol(item.symbol),
        tags: Array.isArray(item.tags)
          ? item.tags.filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0).map((t: string) => t.trim())
          : [],
        notes: typeof item.notes === "string" ? item.notes : "",
        addedAt: typeof item.addedAt === "string" ? item.addedAt : new Date().toISOString(),
      }))
      .filter((item) => TICKER_REGEX.test(item.symbol));
  } catch {
    return [];
  }
}

export function saveWatchlist(items: WatchlistItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(items));
    window.localStorage.setItem(WATCHLIST_INIT_KEY, "1");
  } catch {
    // ignore quota errors
  }
}

export function loadSeenQuarters(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SEEN_QUARTERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveSeenQuarters(map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEN_QUARTERS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadPrefs(): UserPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return {
      filterNoise:
        typeof parsed.filterNoise === "boolean"
          ? parsed.filterNoise
          : DEFAULT_PREFS.filterNoise,
      theme: parsed.theme === "dark" ? "dark" : "light",
      sortBy:
        parsed.sortBy &&
        ["custom", "most_bullish", "most_bearish", "most_owned", "az"].includes(
          parsed.sortBy
        )
          ? parsed.sortBy
          : DEFAULT_PREFS.sortBy,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: UserPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportWatchlistJSON(items: WatchlistItem[]): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      watchlist: items,
    },
    null,
    2
  );
}

export function exportWatchlistCSV(items: WatchlistItem[]): string {
  const header = "symbol,tags,notes,addedAt";
  const rows = items.map((item) =>
    [
      escapeCsvCell(item.symbol),
      escapeCsvCell(item.tags.join("|")),
      escapeCsvCell(item.notes),
      escapeCsvCell(item.addedAt),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function importWatchlistText(
  content: string,
  filename: string
): WatchlistItem[] {
  const trimmed = content.trim();
  if (!trimmed) return [];
  const now = new Date().toISOString();
  const isJson = filename.toLowerCase().endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[");

  const results: WatchlistItem[] = [];
  const seen = new Set<string>();

  if (isJson) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.watchlist)
      ? parsed.watchlist
      : [];
    for (const entry of list) {
      if (typeof entry === "string") {
        const sym = normalizeSymbol(entry);
        if (TICKER_REGEX.test(sym) && !seen.has(sym)) {
          seen.add(sym);
          results.push({ symbol: sym, tags: [], notes: "", addedAt: now });
        }
      } else if (entry && typeof entry.symbol === "string") {
        const sym = normalizeSymbol(entry.symbol);
        if (TICKER_REGEX.test(sym) && !seen.has(sym)) {
          seen.add(sym);
          results.push({
            symbol: sym,
            tags: Array.isArray(entry.tags)
              ? entry.tags
                  .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
                  .map((t: string) => t.trim())
              : typeof entry.tags === "string"
              ? entry.tags
                  .split(/[|;,]/)
                  .map((t: string) => t.trim())
                  .filter(Boolean)
              : [],
            notes: typeof entry.notes === "string" ? entry.notes : "",
            addedAt: typeof entry.addedAt === "string" ? entry.addedAt : now,
          });
        }
      }
    }
    return results;
  }

  // CSV parsing
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstCells = parseCsvLine(lines[0]).map((c) => c.trim().toLowerCase());
  const hasHeader =
    firstCells.includes("symbol") || firstCells.includes("ticker");
  const symIdx = hasHeader
    ? Math.max(firstCells.indexOf("symbol"), firstCells.indexOf("ticker"))
    : 0;
  const tagsIdx = hasHeader ? firstCells.indexOf("tags") : 1;
  const notesIdx = hasHeader ? firstCells.indexOf("notes") : 2;
  const addedIdx = hasHeader ? firstCells.indexOf("addedat") : 3;

  const startRow = hasHeader ? 1 : 0;
  for (let i = startRow; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const sym = normalizeSymbol(cells[symIdx] ?? "");
    if (!TICKER_REGEX.test(sym) || seen.has(sym)) continue;
    seen.add(sym);
    const rawTags = tagsIdx >= 0 ? cells[tagsIdx] ?? "" : "";
    const tags = rawTags
      .split(/[|;]/)
      .map((t) => t.trim())
      .filter(Boolean);
    results.push({
      symbol: sym,
      tags,
      notes: notesIdx >= 0 ? (cells[notesIdx] ?? "").trim() : "",
      addedAt:
        addedIdx >= 0 && cells[addedIdx]?.trim()
          ? cells[addedIdx].trim()
          : now,
    });
  }
  return results;
}
