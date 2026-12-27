"use client";

import { useMemo } from "react";
import { computeStockSignal, signalRankScore } from "@/lib/signals";
import type { SortOption, StockData, WatchlistItem } from "@/lib/types";
import { M3Icon } from "./M3Icon";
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
  onSelect: (symbol: string) => void;
  onOpenAddModal: () => void;
  onRemove: (symbol: string) => void;
  onMarkAllSeen: () => void;
  onResetStarter: () => void;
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
  onSelect,
  onOpenAddModal,
  onRemove,
  onMarkAllSeen,
  onResetStarter,
}: WatchlistSidebarProps) {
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

  const sortedItems = useMemo(() => {
    const out = [...items];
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
  }, [items, stocks, sortBy, filterNoise]);

  return (
    <aside
      aria-label="Watchlist"
      className="flex h-full flex-col overflow-hidden rounded-md-lg bg-md-surface-container-low"
    >
      {/* Compact Unseen Moves Banner (only when unseen quarter updates exist) */}
      {unseenCount > 0 && (
        <div className="border-b border-md-outline-variant p-3">
          <div className="flex items-center justify-between gap-2 rounded-md-md bg-md-primary-container px-3 py-2 text-md-on-primary-container">
            <span className="md-body-small flex items-center gap-2">
              <M3Icon name="notifications_active" size={18} />
              <span>
                <strong className="font-mono tabular-nums">{unseenCount}</strong>{" "}
                new in {latestQuarter}
              </span>
            </span>
            <button
              id="mark-all-seen-btn"
              type="button"
              onClick={onMarkAllSeen}
              className="md-btn md-btn-text md-state-layer !h-9 !px-3 !text-md-on-primary-container"
            >
              Mark seen
            </button>
          </div>
        </div>
      )}

      {/* Watchlist Items List */}
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
              <M3Icon name="bookmarks" size={48} />
            </div>
            <p className="md-title-medium text-md-on-surface">
              Your watchlist is empty
            </p>
            <p className="md-body-medium mt-1 max-w-xs text-md-on-surface-variant">
              Tap the + button to add tickers or restore the starter watchlist.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onOpenAddModal}
                className="md-btn md-btn-tonal md-btn-with-icon md-state-layer"
              >
                <M3Icon name="add" size={18} />
                <span>Add Tickers</span>
              </button>
              <button
                type="button"
                onClick={onResetStarter}
                className="md-btn md-btn-outlined md-btn-with-icon md-state-layer"
              >
                <M3Icon name="restart_alt" size={18} />
                <span>Restore starter</span>
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-md-outline-variant">
            {sortedItems.map((item) => {
              const stock = stocks[item.symbol];
              const isMissing = missingSymbols.has(item.symbol) && !stock;
              const isLoading =
                !isMissing && loadingSymbols.has(item.symbol) && !stock;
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
                    className={`md-state-layer flex min-h-[84px] cursor-pointer items-start gap-3 px-4 py-3 transition-colors ${
                      isSelected
                        ? "bg-md-secondary-container text-md-on-secondary-container"
                        : "hover:bg-md-surface-container"
                    }`}
                  >
                    {/* Leading 40x40 M3 Monogram Avatar */}
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md-full font-mono md-label-medium ${
                        isSelected
                          ? "bg-md-primary text-md-on-primary"
                          : "bg-md-primary-container text-md-on-primary-container"
                      }`}
                    >
                      {item.symbol.slice(0, 3)}
                    </div>

                    {/* Center Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="md-title-medium font-mono text-md-on-surface">
                              {item.symbol}
                            </span>
                            {isNew && (
                              <span
                                className="md-label-small inline-flex items-center rounded-md-full bg-md-tertiary-container px-2 py-0.5 text-md-on-tertiary-container"
                                title={`Unseen activity in ${latestQuarter}`}
                              >
                                New
                              </span>
                            )}
                          </div>
                          <p className="md-body-small truncate text-md-on-surface-variant">
                            {isLoading
                              ? "Loading snapshot..."
                              : isMissing
                              ? "Not in latest snapshot"
                              : stock?.error
                              ? "Fetch failed — tap to retry"
                              : stock?.companyName || item.symbol}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {isLoading ? (
                            <span className="h-5 w-16 animate-pulse rounded-md-sm bg-md-surface-container-highest" />
                          ) : isMissing ? (
                            <span className="md-label-small whitespace-nowrap rounded-md-sm bg-md-secondary-container px-2 py-0.5 text-md-on-secondary-container">
                              Pending sync
                            </span>
                          ) : (
                            <SignalBadge
                              level={signal.level}
                              label={signal.label}
                              compact
                            />
                          )}
                        </div>
                      </div>

                      {/* Flow bar + tally + funds */}
                      {isLoading ? (
                        <div className="mt-2 h-1.5 w-full animate-pulse rounded-md-full bg-md-surface-container-highest" />
                      ) : isMissing ? (
                        <p className="md-body-small mt-1.5 text-md-on-surface-variant">
                          Tap Sync to fetch from Dataroma
                        </p>
                      ) : stock?.tracked ? (
                        <div className="mt-2 space-y-1">
                          <MiniFlowBar buys={signal.buys} sells={signal.sells} />
                          <div className="md-label-small flex items-center justify-between font-mono text-md-on-surface-variant tabular-nums">
                            <span>
                              <span className="text-md-tertiary">
                                +{signal.buys}
                              </span>
                              {" / "}
                              <span className="text-md-error">
                                -{signal.sells}
                              </span>
                            </span>
                            <span>
                              {stock.ownershipCount}{" "}
                              {stock.ownershipCount === 1 ? "fund" : "funds"}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="md-body-small mt-1.5 text-md-on-surface-variant">
                          Not held by tracked superinvestors
                        </p>
                      )}

                      {/* Optional user tags */}
                      {item.tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {item.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="md-label-small rounded-md-xs border border-md-outline-variant bg-md-surface px-2 py-0.5 text-md-on-surface-variant"
                            >
                              {tag}
                            </span>
                          ))}
                          {item.tags.length > 3 && (
                            <span className="md-label-small text-md-on-surface-variant">
                              +{item.tags.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Trailing 48x48 Remove Icon Button */}
                    <button
                      type="button"
                      aria-label={`Remove ${item.symbol}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(item.symbol);
                      }}
                      className="md-icon-btn -mr-2 -mt-1 text-md-on-surface-variant hover:text-md-error"
                    >
                      <M3Icon name="delete" size={20} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Subtle footer note */}
      <div className="md-body-small border-t border-md-outline-variant px-4 py-3 text-md-on-surface-variant">
        Saved locally in this browser
      </div>
    </aside>
  );
}
