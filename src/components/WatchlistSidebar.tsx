"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCheck,
  Download,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { computeStockSignal, signalRankScore } from "@/lib/signals";
import type { SortOption, StockData, WatchlistItem } from "@/lib/types";
import { MiniFlowBar, SignalBadge } from "./SignalBadge";

interface WatchlistSidebarProps {
  items: WatchlistItem[];
  stocks: Record<string, StockData>;
  loadingSymbols: Set<string>;
  missingSymbols: Set<string>;
  selectedSymbol: string | null;
  latestQuarter: string | null;
  seenQuarters: Record<string, string>;
  filterNoise: boolean;
  sortBy: SortOption;
  onChangeSort: (sort: SortOption) => void;
  onSelect: (symbol: string) => void;
  onAddTickers: (rawInput: string) => void;
  onRemove: (symbol: string) => void;
  onMarkAllSeen: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onImportFile: (file: File) => void;
  onResetStarter: () => void;
  onClearAll: () => void;
}

export function WatchlistSidebar({
  items,
  stocks,
  loadingSymbols,
  missingSymbols,
  selectedSymbol,
  latestQuarter,
  seenQuarters,
  filterNoise,
  sortBy,
  onChangeSort,
  onSelect,
  onAddTickers,
  onRemove,
  onMarkAllSeen,
  onExportJSON,
  onExportCSV,
  onImportFile,
  onResetStarter,
  onClearAll,
}: WatchlistSidebarProps) {
  const [tickerInput, setTickerInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const item of items) {
      for (const t of item.tags) tagSet.add(t);
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const unseenCount = useMemo(() => {
    if (!latestQuarter) return 0;
    return items.filter((item) => {
      const s = stocks[item.symbol];
      if (!s || !s.tracked) return false;
      return (
        s.latestActiveQuarter === latestQuarter &&
        seenQuarters[item.symbol] !== latestQuarter
      );
    }).length;
  }, [items, stocks, latestQuarter, seenQuarters]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedTag && !item.tags.includes(selectedTag)) return false;
      if (!q) return true;
      const stock = stocks[item.symbol];
      return (
        item.symbol.toLowerCase().includes(q) ||
        (stock?.companyName ?? "").toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    const out = [...list];
    if (sortBy === "az") {
      out.sort((a, b) => a.symbol.localeCompare(b.symbol));
    } else if (sortBy === "most_owned") {
      out.sort(
        (a, b) =>
          (stocks[b.symbol]?.ownershipCount ?? -1) -
          (stocks[a.symbol]?.ownershipCount ?? -1)
      );
    } else if (sortBy === "most_bullish") {
      out.sort(
        (a, b) =>
          signalRankScore(computeStockSignal(stocks[b.symbol], filterNoise)) -
          signalRankScore(computeStockSignal(stocks[a.symbol], filterNoise))
      );
    } else if (sortBy === "most_bearish") {
      out.sort(
        (a, b) =>
          signalRankScore(computeStockSignal(stocks[a.symbol], filterNoise)) -
          signalRankScore(computeStockSignal(stocks[b.symbol], filterNoise))
      );
    }
    return out;
  }, [items, stocks, searchQuery, selectedTag, sortBy, filterNoise]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tickerInput.trim()) return;
    onAddTickers(tickerInput);
    setTickerInput("");
  };

  return (
    <aside
      aria-label="Watchlist sidebar"
      className="flex h-full flex-col border-b border-hairline bg-surface lg:border-b-0 lg:border-r"
    >
      {/* Quick-add ticker form */}
      <div className="border-b border-hairline p-3">
        <form onSubmit={handleSubmit} className="flex gap-1.5">
          <input
            id="watchlist-add-input"
            type="text"
            value={tickerInput}
            onChange={(e) => setTickerInput(e.target.value)}
            placeholder="Add tickers (e.g. V, MA, COST)"
            className="min-w-0 flex-1 rounded-md border border-hairline bg-paper px-2.5 py-1.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-faint focus:border-ink focus:outline-none"
          />
          <button
            id="watchlist-add-btn"
            type="submit"
            disabled={!tickerInput.trim()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-ink px-2.5 py-1.5 text-xs font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>

        {/* Search + Sort + Overflow */}
        <div className="mt-2 flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
            <input
              id="watchlist-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter watchlist"
              className="w-full rounded-md border border-hairline bg-paper py-1 pl-7 pr-6 text-xs text-ink placeholder:text-faint focus:border-faint focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            id="watchlist-sort-select"
            aria-label="Sort watchlist"
            value={sortBy}
            onChange={(e) => onChangeSort(e.target.value as SortOption)}
            className="rounded-md border border-hairline bg-paper px-1.5 py-1 text-[11px] font-medium text-muted focus:border-faint focus:outline-none"
          >
            <option value="custom">Custom</option>
            <option value="most_bullish">Bullish</option>
            <option value="most_bearish">Bearish</option>
            <option value="most_owned">Most Owned</option>
            <option value="az">A–Z</option>
          </select>

          <div className="relative">
            <button
              id="watchlist-menu-btn"
              type="button"
              aria-label="Watchlist actions"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-md border border-hairline bg-paper text-muted transition-colors hover:text-ink"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-md border border-hairline bg-surface py-1 shadow-lg">
                  <button
                    id="export-json-btn"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onExportJSON();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-ink hover:bg-subtle"
                  >
                    <Download className="h-3.5 w-3.5 text-muted" />
                    Export JSON
                  </button>
                  <button
                    id="export-csv-btn"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onExportCSV();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-ink hover:bg-subtle"
                  >
                    <Download className="h-3.5 w-3.5 text-muted" />
                    Export CSV
                  </button>
                  <button
                    id="import-watchlist-btn"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-ink hover:bg-subtle"
                  >
                    <Upload className="h-3.5 w-3.5 text-muted" />
                    Import JSON / CSV
                  </button>
                  <div className="my-1 border-t border-hairline" />
                  <button
                    id="reset-starter-btn"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onResetStarter();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-ink hover:bg-subtle"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-muted" />
                    Restore starter list
                  </button>
                  {items.length > 0 && (
                    <button
                      id="clear-watchlist-btn"
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onClearAll();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-bear hover:bg-bear-bg"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear all tickers
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportFile(file);
              e.target.value = "";
            }}
          />
        </div>

        {/* Tag Filter Strip */}
        {allTags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                selectedTag === null
                  ? "bg-ink text-paper"
                  : "bg-subtle text-muted hover:text-ink"
              }`}
            >
              All
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setSelectedTag((prev) => (prev === tag ? null : tag))
                }
                className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                  selectedTag === tag
                    ? "bg-ink text-paper"
                    : "bg-subtle text-muted hover:text-ink"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Unseen indicator bar */}
        {unseenCount > 0 && (
          <div className="mt-2 flex items-center justify-between border-t border-hairline pt-2 text-[11px]">
            <span className="text-muted">
              <strong className="font-mono text-bull">{unseenCount}</strong>{" "}
              with new {latestQuarter} moves
            </span>
            <button
              id="mark-all-seen-btn"
              type="button"
              onClick={onMarkAllSeen}
              className="inline-flex items-center gap-1 font-medium text-muted hover:text-ink"
            >
              <CheckCheck className="h-3 w-3" />
              Mark all seen
            </button>
          </div>
        )}
      </div>

      {/* Watchlist Items */}
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-12 text-center">
            <p className="font-serif text-base font-medium text-ink">
              Your watchlist is empty
            </p>
            <p className="text-xs text-muted">
              Paste tickers above (comma- or space-separated), import a JSON/CSV
              file, or restore the starter set.
            </p>
            <button
              type="button"
              onClick={onResetStarter}
              className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore starter list
            </button>
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-muted">
            No tickers match your current filter.
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {filteredAndSorted.map((item) => {
              const stock = stocks[item.symbol];
              const isMissing = missingSymbols.has(item.symbol) && !stock;
              const isLoading = !isMissing && loadingSymbols.has(item.symbol) && !stock;
              const isSelected = selectedSymbol === item.symbol;
              const signal = computeStockSignal(stock, filterNoise);
              const isNew = Boolean(
                latestQuarter &&
                  stock?.tracked &&
                  stock.latestActiveQuarter === latestQuarter &&
                  seenQuarters[item.symbol] !== latestQuarter
              );

              return (
                <li key={item.symbol} className="group relative">
                  <div
                    role="button"
                    tabIndex={0}
                    id={`watchlist-item-${item.symbol}`}
                    onClick={() => onSelect(item.symbol)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(item.symbol);
                      }
                    }}
                    className={`cursor-pointer px-3 py-2.5 transition-colors focus:outline-none ${
                      isSelected
                        ? "bg-subtle shadow-[inset_3px_0_0_var(--text-ink)]"
                        : "hover:bg-paper"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-sm font-semibold tracking-tight text-ink">
                            {item.symbol}
                          </span>
                          {isNew && (
                            <span
                              className="inline-flex items-center gap-1 rounded bg-bull-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-bull"
                              title={`Unseen activity in ${latestQuarter}`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-bull" />
                              New
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted">
                          {isLoading
                            ? "Loading..."
                            : isMissing
                            ? "Not in latest snapshot"
                            : stock?.error
                            ? "Fetch failed — click to retry"
                            : stock?.companyName || item.symbol}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {isLoading ? (
                          <span className="h-4 w-14 animate-pulse rounded bg-hairline" />
                        ) : isMissing ? (
                          <span className="inline-flex items-center whitespace-nowrap rounded border border-[color:var(--color-mixed-border)] bg-mixed-bg px-1.5 py-0.5 text-[11px] font-medium leading-none text-mixed">
                            Pending sync
                          </span>
                        ) : (
                          <SignalBadge
                            level={signal.level}
                            label={signal.label}
                            compact
                          />
                        )}
                        <button
                          type="button"
                          aria-label={`Remove ${item.symbol}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemove(item.symbol);
                          }}
                          className="ml-0.5 rounded p-0.5 text-faint opacity-0 transition-opacity hover:bg-bear-bg hover:text-bear focus:opacity-100 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Flow bar + tally + funds */}
                    {isLoading ? (
                      <div className="mt-2 h-1 w-full animate-pulse rounded bg-hairline" />
                    ) : isMissing ? (
                      <p className="mt-1.5 text-[11px] text-faint">
                        Click Refresh to sync from Dataroma
                      </p>
                    ) : stock?.tracked ? (
                      <div className="mt-2 space-y-1">
                        <MiniFlowBar buys={signal.buys} sells={signal.sells} />
                        <div className="flex items-center justify-between font-mono text-[11px] text-faint tabular-nums">
                          <span>
                            <span className="text-bull">+{signal.buys}</span>
                            {" / "}
                            <span className="text-bear">-{signal.sells}</span>
                          </span>
                          <span>
                            {stock.ownershipCount}{" "}
                            {stock.ownershipCount === 1 ? "fund" : "funds"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-faint">
                        Not held by tracked superinvestors
                      </p>
                    )}

                    {/* Optional user tags */}
                    {item.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-hairline bg-paper px-1.5 py-0 text-[10px] text-muted"
                          >
                            {tag}
                          </span>
                        ))}
                        {item.tags.length > 3 && (
                          <span className="text-[10px] text-faint">
                            +{item.tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Subtle footer note */}
      <div className="border-t border-hairline px-3 py-2 text-[11px] text-faint">
        Saved locally in this browser · Export anytime to back up
      </div>
    </aside>
  );
}
