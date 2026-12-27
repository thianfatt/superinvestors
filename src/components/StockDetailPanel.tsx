"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  Info,
  RefreshCw,
  Search,
  Tag,
  X,
} from "lucide-react";
import {
  computeStockSignal,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPct,
  formatRelativeTime,
} from "@/lib/signals";
import type { StockData, WatchlistItem } from "@/lib/types";
import { QuarterHistoryChart } from "./QuarterHistoryChart";
import { ActionBadge, SignalBadge } from "./SignalBadge";

interface StockDetailPanelProps {
  symbol: string;
  stock: StockData | undefined;
  isLoading: boolean;
  isRefreshing: boolean;
  snapshotMissing?: boolean;
  error?: string;
  watchlistItem: WatchlistItem | undefined;
  superinvestorCount: number;
  filterNoise: boolean;
  onToggleFilterNoise: () => void;
  onRefreshStock: (symbol: string) => void;
  onOpenRefresh?: () => void;
  onToggleWatchlist: (symbol: string) => void;
  onUpdateTags: (symbol: string, tags: string[]) => void;
  onUpdateNotes: (symbol: string, notes: string) => void;
  onBackMobile?: () => void;
  isDrawer?: boolean;
}

type DetailTab = "activity" | "holders" | "insiders";
type HolderSort = "pct" | "value" | "shares";

export function StockDetailPanel({
  symbol,
  stock,
  isLoading,
  isRefreshing,
  snapshotMissing = false,
  error,
  watchlistItem,
  superinvestorCount,
  filterNoise,
  onToggleFilterNoise,
  onRefreshStock,
  onOpenRefresh,
  onToggleWatchlist,
  onUpdateTags,
  onUpdateNotes,
  onBackMobile,
  isDrawer = false,
}: StockDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>("activity");
  const [quarterFilter, setQuarterFilter] = useState<string>("LATEST");
  const [actionFilter, setActionFilter] = useState<"all" | "buys" | "sells">("all");
  const [managerSearch, setManagerSearch] = useState("");
  const [holderSort, setHolderSort] = useState<HolderSort>("pct");
  const [tagDraft, setTagDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState(watchlistItem?.notes ?? "");

  useEffect(() => {
    setNotesDraft(watchlistItem?.notes ?? "");
  }, [symbol, watchlistItem?.notes]);

  useEffect(() => {
    setQuarterFilter("LATEST");
    setActionFilter("all");
    setManagerSearch("");
  }, [symbol]);

  const signal = useMemo(
    () => computeStockSignal(stock, filterNoise),
    [stock, filterNoise]
  );

  const availableQuarters = useMemo(
    () => stock?.quarterHistory.map((q) => q.quarter) ?? [],
    [stock?.quarterHistory]
  );

  const resolvedQuarter =
    quarterFilter === "LATEST"
      ? stock?.latestQuarter ?? availableQuarters[0] ?? null
      : quarterFilter === "ALL"
      ? null
      : quarterFilter;

  const { visibleMoves, hiddenTrivialCount } = useMemo(() => {
    if (!stock) return { visibleMoves: [], hiddenTrivialCount: 0 };
    const q = managerSearch.trim().toLowerCase();
    let hidden = 0;

    const filtered = stock.activities.filter((move) => {
      if (resolvedQuarter && move.quarter !== resolvedQuarter) return false;
      if (actionFilter === "buys" && move.actionType !== "buy" && move.actionType !== "add") {
        return false;
      }
      if (actionFilter === "sells" && move.actionType !== "reduce" && move.actionType !== "sell") {
        return false;
      }
      if (q && !move.manager.toLowerCase().includes(q)) return false;
      if (filterNoise && move.isTrivial) {
        hidden += 1;
        return false;
      }
      return true;
    });

    return { visibleMoves: filtered, hiddenTrivialCount: hidden };
  }, [stock, resolvedQuarter, actionFilter, managerSearch, filterNoise]);

  const sortedHolders = useMemo(() => {
    if (!stock) return [];
    const list = [...stock.holders];
    if (holderSort === "value") list.sort((a, b) => b.value - a.value);
    else if (holderSort === "shares") list.sort((a, b) => b.shares - a.shares);
    else list.sort((a, b) => b.portfolioPct - a.portfolioPct);
    return list;
  }, [stock, holderSort]);

  const maxHolderPct = useMemo(() => {
    if (!stock || stock.holders.length === 0) return 10;
    return Math.max(
      1,
      ...stock.holders.map((h) => h.portfolioPct)
    );
  }, [stock]);

  const maxImpactInView = useMemo(() => {
    if (visibleMoves.length === 0) return 1;
    return Math.max(0.5, ...visibleMoves.map((m) => m.portfolioImpactPct));
  }, [visibleMoves]);

  const handleAddTag = (raw: string) => {
    if (!watchlistItem) return;
    const parts = raw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = Array.from(new Set([...watchlistItem.tags, ...parts])).slice(0, 8);
    onUpdateTags(symbol, next);
    setTagDraft("");
  };

  const handleRemoveTag = (tag: string) => {
    if (!watchlistItem) return;
    onUpdateTags(
      symbol,
      watchlistItem.tags.filter((t) => t !== tag)
    );
  };

  const HeadingTag = isDrawer ? "h2" : "h1";

  if (isLoading && !stock) {
    return (
      <div className="animate-panel-in space-y-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="h-5 w-20 animate-pulse rounded bg-hairline" />
            <div className="h-8 w-64 animate-pulse rounded bg-hairline" />
          </div>
          <div className="h-8 w-28 animate-pulse rounded bg-hairline" />
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-lg border border-hairline bg-surface"
            />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-lg border border-hairline bg-surface" />
        <div className="h-64 animate-pulse rounded-lg border border-hairline bg-surface" />
      </div>
    );
  }

  if ((error || stock?.error) && !stock?.tracked && !stock?.fetchedAt) {
    return (
      <div className="p-6">
        {onBackMobile && (
          <button
            type="button"
            onClick={onBackMobile}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink lg:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to watchlist
          </button>
        )}
        <div className="rounded-lg border border-[color:var(--color-bear-border)] bg-bear-bg p-6">
          <p className="font-serif text-lg font-semibold text-bear">
            Unable to load {symbol}
          </p>
          <p className="mt-1 text-sm text-ink/80">
            {error || stock?.error || "Dataroma could not be reached."}
          </p>
          <button
            type="button"
            onClick={() => onRefreshStock(symbol)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-panel-in space-y-5 p-4 lg:p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
        <div className="min-w-0 flex-1">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to watchlist
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-ink px-2 py-0.5 font-mono text-xs font-semibold tracking-wide text-paper">
              {symbol}
            </span>
            {stock?.sector && (
              <span className="rounded border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                {stock.sector}
              </span>
            )}
            {stock?.latestQuarter && stock.tracked && (
              <span className="font-mono text-[11px] text-faint">
                Latest filing cycle: {stock.latestQuarter}
              </span>
            )}
          </div>
          <HeadingTag className="mt-1.5 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {stock?.companyName || symbol}
          </HeadingTag>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              id={`detail-watch-toggle-${symbol}`}
              type="button"
              onClick={() => onToggleWatchlist(symbol)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                watchlistItem
                  ? "border-[color:var(--color-bull-border)] bg-bull-bg text-bull hover:opacity-90"
                  : "border-ink bg-ink text-paper hover:opacity-90"
              }`}
            >
              {watchlistItem ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  In Watchlist
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Add to Watchlist
                </>
              )}
            </button>
            <button
              id={`detail-refresh-${symbol}`}
              type="button"
              onClick={() => onRefreshStock(symbol)}
              disabled={isRefreshing}
              title="Refresh this stock from Dataroma"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-muted hover:border-faint hover:text-ink disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
          <p className="text-[11px] text-faint tabular-nums">
            {snapshotMissing
              ? "Not in latest snapshot"
              : stock?.fetchedAt
              ? `Snapshot ${formatRelativeTime(stock.fetchedAt)}`
              : "Loading snapshot..."}
          </p>
        </div>
      </div>

      {/* Inline Personal Tags & Notes (when stock is in watchlist) */}
      {watchlistItem && (
        <div className="grid gap-3 rounded-lg border border-hairline bg-surface p-3 md:grid-cols-[minmax(0,260px)_1fr]">
          <div>
            <label
              htmlFor={`tag-input-${symbol}`}
              className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-faint"
            >
              <Tag className="h-3 w-3" />
              Tags
            </label>
            <div className="flex flex-wrap items-center gap-1">
              {watchlistItem.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded border border-hairline bg-paper px-1.5 py-0.5 text-[11px] text-ink"
                >
                  {tag}
                  <button
                    type="button"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => handleRemoveTag(tag)}
                    className="text-faint hover:text-bear"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
              <input
                id={`tag-input-${symbol}`}
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    handleAddTag(tagDraft);
                  }
                }}
                onBlur={() => {
                  if (tagDraft.trim()) handleAddTag(tagDraft);
                }}
                placeholder="+ Add tag"
                className="w-24 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-[11px] text-ink placeholder:text-faint hover:border-hairline focus:border-faint focus:bg-paper focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-hairline pt-2.5 md:border-l md:border-t-0 md:pl-3 md:pt-0">
            <label
              htmlFor={`notes-input-${symbol}`}
              className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-faint"
            >
              Personal Notes
            </label>
            <input
              id={`notes-input-${symbol}`}
              type="text"
              value={notesDraft}
              onChange={(e) => {
                setNotesDraft(e.target.value);
                onUpdateNotes(symbol, e.target.value);
              }}
              placeholder="Write your thesis, entry price target, or why you're watching..."
              className="w-full rounded border border-transparent bg-paper px-2 py-1 text-xs text-ink placeholder:text-faint focus:border-faint focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Not yet synced in static snapshot */}
      {snapshotMissing ? (
        <div className="rounded-lg border border-hairline bg-surface p-6">
          <div className="flex items-start gap-3">
            <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-mixed" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">
                Not in latest snapshot yet
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted">
                <strong className="font-mono text-ink">{symbol}</strong>{" "}
                hasn&apos;t been synced from Dataroma yet. Run a manual refresh
                via GitHub Actions to fetch its superinvestor holdings,
                8-quarter activity, and Form 4 insider trades. Your tags and
                notes are already saved on this device.
              </p>
              {onOpenRefresh && (
                <button
                  id={`sync-missing-${symbol}`}
                  type="button"
                  onClick={onOpenRefresh}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-ink px-3.5 py-1.5 text-xs font-medium text-paper transition-opacity hover:opacity-90"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync {symbol} via GitHub Actions
                </button>
              )}
            </div>
          </div>
        </div>
      ) : stock && !stock.tracked ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-hairline bg-surface p-6">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-faint" />
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Not currently held by tracked superinvestors
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-muted">
                  Dataroma does not report any current positions for{" "}
                  <strong className="font-mono text-ink">{symbol}</strong>{" "}
                  across its {superinvestorCount} tracked superinvestor
                  portfolios. It may be held outside US 13F filings, not owned by
                  this group, or the ticker symbol may differ. Your tags and
                  notes are still saved locally.
                </p>
              </div>
            </div>
          </div>

          {stock.insiderTrades.length > 0 && (
            <InsidersSection
              summary={stock.insiderSummary}
              trades={stock.insiderTrades}
            />
          )}
        </div>
      ) : stock ? (
        <>
          {/* 4-Column Editorial KPI Strip */}
          <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-hairline bg-surface sm:grid-cols-2 xl:grid-cols-4 sm:divide-x sm:divide-hairline">
            {/* KPI 1: Signal */}
            <div className="border-b border-hairline p-4 xl:border-b-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-faint">
                {signal.quarter ?? "Latest Quarter"} Signal
              </p>
              <div className="mt-2 flex items-center gap-2">
                <SignalBadge level={signal.level} label={signal.label} />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-muted tabular-nums">
                <span>
                  <strong className="text-bull">{signal.newBuys}</strong> New
                </span>
                <span>
                  <strong className="text-bull">{signal.adds}</strong> Add
                </span>
                <span>
                  <strong className="text-bear">{signal.reduces}</strong> Red
                </span>
                <span>
                  <strong className="text-bear">{signal.fullExits}</strong> Exit
                </span>
              </div>
              {signal.trivialHiddenCount > 0 && (
                <p className="mt-1 text-[10.5px] text-faint">
                  {signal.trivialHiddenCount} trivial rebalancing move
                  {signal.trivialHiddenCount > 1 ? "s" : ""} filtered
                </p>
              )}
            </div>

            {/* KPI 2: Ownership */}
            <div className="border-b border-hairline p-4 xl:border-b-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-faint">
                Superinvestor Ownership
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {stock.ownershipCount}
                <span className="ml-1 text-sm font-normal text-faint">
                  / {superinvestorCount}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted tabular-nums">
                {stock.ownershipRank ? `Rank #${stock.ownershipRank} · ` : ""}
                {stock.pctOfAllPortfolios.toFixed(2)}% of all portfolios
              </p>
            </div>

            {/* KPI 3: Hold Price */}
            <div className="border-b border-hairline p-4 sm:border-b-0">
              <p
                className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-faint"
                title="Last known closing price as of the quarter-end portfolio reporting date (weighted average if filing dates differ)."
              >
                Quarter Hold Price
                <Info className="h-3 w-3" />
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {formatCurrency(stock.holdPrice)}
              </p>
              <p className="mt-1 text-xs text-muted">
                As of {stock.latestQuarter ?? "latest quarter"} close
              </p>
            </div>

            {/* KPI 4: 6M Insider Pulse */}
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-faint">
                6-Month Insider Pulse
              </p>
              <div className="mt-2 space-y-1 font-mono text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-muted">
                    Buys ({stock.insiderSummary.buyTransactions})
                  </span>
                  <span className="font-semibold text-bull">
                    {formatCompactCurrency(stock.insiderSummary.buyTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-sans text-muted">
                    Sells ({stock.insiderSummary.sellTransactions})
                  </span>
                  <span className="font-semibold text-bear">
                    {formatCompactCurrency(stock.insiderSummary.sellTotal)}
                  </span>
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-faint">
                Open-market Form 4 filings
              </p>
            </div>
          </div>

          {/* Multi-Quarter Diverging Bar Chart */}
          <QuarterHistoryChart
            history={stock.quarterHistory}
            filterNoise={filterNoise}
            selectedQuarter={resolvedQuarter}
            onSelectQuarter={(q) => {
              setActiveTab("activity");
              setQuarterFilter(q ?? "ALL");
            }}
          />

          {/* 3-Tab Detail Section */}
          <section className="rounded-lg border border-hairline bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4">
              <div
                role="tablist"
                aria-label="Stock details"
                className="flex gap-5"
              >
                {(
                  [
                    {
                      id: "activity",
                      label: "Superinvestor Activity",
                      count: visibleMoves.length,
                    },
                    {
                      id: "holders",
                      label: "Conviction & Holders",
                      count: stock.holders.length,
                    },
                    {
                      id: "insiders",
                      label: "Corporate Insiders",
                      count: stock.insiderTrades.length,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    id={`detail-tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative -mb-px flex items-center gap-1.5 border-b-2 py-3 text-xs font-medium transition-colors ${
                      activeTab === tab.id
                        ? "border-ink text-ink"
                        : "border-transparent text-muted hover:text-ink"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[11px] text-faint tabular-nums">
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tab 1: Superinvestor Activity */}
            {activeTab === "activity" && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper/60 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      id="activity-quarter-filter"
                      aria-label="Filter by quarter"
                      value={quarterFilter}
                      onChange={(e) => setQuarterFilter(e.target.value)}
                      className="rounded border border-hairline bg-surface px-2 py-1 text-xs text-ink focus:border-faint focus:outline-none"
                    >
                      <option value="LATEST">
                        Latest ({stock.latestQuarter ?? "—"})
                      </option>
                      <option value="ALL">All 8 Quarters</option>
                      {availableQuarters.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>

                    <div className="inline-flex rounded border border-hairline bg-surface p-0.5 text-[11px]">
                      {(
                        [
                          { id: "all", label: "All" },
                          { id: "buys", label: "Buys & Adds" },
                          { id: "sells", label: "Reduces & Exits" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setActionFilter(opt.id)}
                          className={`rounded px-2 py-0.5 font-medium transition-colors ${
                            actionFilter === opt.id
                              ? "bg-ink text-paper"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-faint" />
                      <input
                        id="activity-manager-search"
                        type="text"
                        value={managerSearch}
                        onChange={(e) => setManagerSearch(e.target.value)}
                        placeholder="Search manager..."
                        className="w-40 rounded border border-hairline bg-surface py-1 pl-6 pr-2 text-xs text-ink placeholder:text-faint focus:border-faint focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    <span>
                      Showing{" "}
                      <strong className="font-mono text-ink">
                        {visibleMoves.length}
                      </strong>{" "}
                      {filterNoise ? "material" : "raw"} move
                      {visibleMoves.length !== 1 ? "s" : ""}
                      {filterNoise && hiddenTrivialCount > 0 && (
                        <>
                          {" · "}
                          <span className="font-mono">
                            {hiddenTrivialCount}
                          </span>{" "}
                          trivial filtered
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={onToggleFilterNoise}
                      className="font-medium text-ink underline hover:opacity-75"
                    >
                      {filterNoise ? "Show all" : "Hide trivial"}
                    </button>
                  </div>
                </div>

                {visibleMoves.length === 0 ? (
                  <div className="px-4 py-10 text-center text-sm text-muted">
                    {filterNoise && hiddenTrivialCount > 0 ? (
                      <div className="space-y-2">
                        <p>
                          No material superinvestor moves in{" "}
                          {resolvedQuarter ?? "this view"} (
                          {hiddenTrivialCount} small rebalancing adjustment
                          {hiddenTrivialCount > 1 ? "s" : ""} filtered out).
                        </p>
                        <button
                          type="button"
                          onClick={onToggleFilterNoise}
                          className="rounded-md border border-hairline bg-paper px-3 py-1 text-xs font-medium text-ink hover:bg-subtle"
                        >
                          Show all raw moves
                        </button>
                      </div>
                    ) : (
                      <p>
                        No superinvestor moves match the current filters
                        {resolvedQuarter ? ` for ${resolvedQuarter}` : ""}.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-faint">
                          <th className="px-4 py-2.5 font-medium">Quarter</th>
                          <th className="px-4 py-2.5 font-medium">
                            Superinvestor
                          </th>
                          <th className="px-4 py-2.5 font-medium">Action</th>
                          <th className="px-4 py-2.5 text-right font-medium">
                            Shares Changed
                          </th>
                          <th
                            className="px-4 py-2.5 text-right font-medium"
                            title="Estimated using quarter-end Hold Price for the latest filing quarter."
                          >
                            Est. Value
                          </th>
                          <th className="px-4 py-2.5 text-right font-medium">
                            Portfolio Impact
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {visibleMoves.map((move, i) => (
                          <tr
                            key={`${move.quarter}-${move.manager}-${i}`}
                            className={`transition-colors hover:bg-paper ${
                              move.isTrivial ? "opacity-65" : ""
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-muted tabular-nums">
                              {move.quarter}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-ink">
                              {move.manager}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <ActionBadge
                                actionType={move.actionType}
                                text={move.actionText}
                              />
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-ink tabular-nums">
                              {formatNumber(move.shareChange)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                              {move.estimatedValue != null
                                ? formatCompactCurrency(move.estimatedValue)
                                : "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                              <div className="inline-flex items-center justify-end gap-2">
                                <div className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-hairline sm:block">
                                  <div
                                    className={`h-full rounded-full ${
                                      move.actionType === "buy" ||
                                      move.actionType === "add"
                                        ? "bg-bull"
                                        : "bg-bear"
                                    }`}
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        (move.portfolioImpactPct /
                                          maxImpactInView) *
                                          100
                                      )}%`,
                                    }}
                                  />
                                </div>
                                <span className="w-12 text-right text-ink">
                                  {move.portfolioImpactPct.toFixed(2)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Conviction & Top Holders */}
            {activeTab === "holders" && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper/60 px-4 py-2.5">
                  <p className="text-xs text-muted">
                    Current owners ranked by portfolio weight (conviction).
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-faint">Sort:</span>
                    <div className="inline-flex rounded border border-hairline bg-surface p-0.5">
                      {(
                        [
                          { id: "pct", label: "% Weight" },
                          { id: "value", label: "Value" },
                          { id: "shares", label: "Shares" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHolderSort(opt.id)}
                          className={`rounded px-2 py-0.5 font-medium transition-colors ${
                            holderSort === opt.id
                              ? "bg-ink text-paper"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {sortedHolders.length === 0 ? (
                  <div className="px-4 py-10 text-center text-sm text-muted">
                    No current holder records available.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-faint">
                          <th className="px-4 py-2.5 font-medium">
                            Superinvestor
                          </th>
                          <th className="px-4 py-2.5 font-medium">
                            % of Portfolio
                          </th>
                          <th className="px-4 py-2.5 font-medium">
                            Recent Activity
                          </th>
                          <th className="px-4 py-2.5 text-right font-medium">
                            Shares
                          </th>
                          <th className="px-4 py-2.5 text-right font-medium">
                            Reported Value
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {sortedHolders.map((h) => (
                          <tr
                            key={h.manager}
                            className="transition-colors hover:bg-paper"
                          >
                            <td className="px-4 py-2.5 font-medium text-ink">
                              {h.manager}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <div className="h-2 w-24 overflow-hidden rounded-full bg-hairline">
                                  <div
                                    className="h-full rounded-full bg-ink/80"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        (h.portfolioPct / maxHolderPct) * 100
                                      )}%`,
                                    }}
                                  />
                                </div>
                                <span className="font-mono font-semibold text-ink tabular-nums">
                                  {formatPct(h.portfolioPct)}
                                </span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <ActionBadge
                                actionType={h.recentActionType}
                                text={h.recentActivity}
                              />
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                              {formatNumber(h.shares)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                              {formatCompactCurrency(h.value)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Corporate Insiders */}
            {activeTab === "insiders" && (
              <InsidersSection
                summary={stock.insiderSummary}
                trades={stock.insiderTrades}
                embedded
              />
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function InsidersSection({
  summary,
  trades,
  embedded = false,
}: {
  summary: StockData["insiderSummary"];
  trades: StockData["insiderTrades"];
  embedded?: boolean;
}) {
  return (
    <div
      className={
        embedded ? "" : "rounded-lg border border-hairline bg-surface"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-paper/60 px-4 py-2.5">
        <p className="text-xs text-muted">
          6-month Form 4 summary · Open-market purchases vs. sales
        </p>
        <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
          <span>
            <span className="font-sans text-muted">Buys:</span>{" "}
            <strong className="text-bull">
              {summary.buyTransactions} ({formatCompactCurrency(summary.buyTotal)})
            </strong>
          </span>
          <span>
            <span className="font-sans text-muted">Sells:</span>{" "}
            <strong className="text-bear">
              {summary.sellTransactions} ({formatCompactCurrency(summary.sellTotal)})
            </strong>
          </span>
        </div>
      </div>

      {trades.length === 0 ? (
        <div className="px-4 py-10 text-center text-sm text-muted">
          No recent corporate insider transactions reported for this ticker.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-faint">
                <th className="px-4 py-2.5 font-medium">Filing Date</th>
                <th className="px-4 py-2.5 font-medium">Insider & Role</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 text-right font-medium">Shares</th>
                <th className="px-4 py-2.5 text-right font-medium">Price</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="px-4 py-2.5 text-center font-medium">D/I</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {trades.map((t, idx) => (
                <tr
                  key={`${t.filingDate}-${t.reportingName}-${idx}`}
                  className="transition-colors hover:bg-paper"
                >
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-muted tabular-nums">
                    {t.formUrl ? (
                      <a
                        href={t.formUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-ink hover:underline"
                      >
                        {t.filingDate}
                        <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                      </a>
                    ) : (
                      t.filingDate
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-ink">
                      {t.reportingName}
                    </div>
                    {t.relationship && (
                      <div className="text-[11px] text-faint">
                        {t.relationship}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span
                      className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                        t.type === "Purchase"
                          ? "border-[color:var(--color-bull-border)] bg-bull-bg text-bull"
                          : t.type === "Sale"
                          ? "border-[color:var(--color-bear-border)] bg-bear-bg text-bear"
                          : "border-hairline bg-subtle text-muted"
                      }`}
                    >
                      {t.type}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                    {formatNumber(t.shares)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                    {formatCurrency(t.price)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                    {formatCompactCurrency(t.amount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-center font-mono text-[11px] text-faint">
                    {t.directIndirect}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
