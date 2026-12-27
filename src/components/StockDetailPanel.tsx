"use client";

import { useEffect, useMemo, useState } from "react";
import {
  computeStockSignal,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPct,
  formatRelativeTime,
} from "@/lib/signals";
import type { StockData, WatchlistItem } from "@/lib/types";
import { M3Icon } from "./M3Icon";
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
      if (
        actionFilter === "buys" &&
        move.actionType !== "buy" &&
        move.actionType !== "add"
      ) {
        return false;
      }
      if (
        actionFilter === "sells" &&
        move.actionType !== "reduce" &&
        move.actionType !== "sell"
      ) {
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
    return Math.max(1, ...stock.holders.map((h) => h.portfolioPct));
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

  /* M3 Loading State */
  if (isLoading && !stock) {
    return (
      <div className="animate-panel-in space-y-5 p-4 m3md:p-6">
        <div
          className="md-linear-progress"
          role="progressbar"
          aria-label={`Loading ${symbol} data`}
        >
          <div className="md-linear-progress-bar" />
        </div>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="h-6 w-24 animate-pulse rounded-md-sm bg-md-surface-container-high" />
            <div className="h-8 w-56 animate-pulse rounded-md-sm bg-md-surface-container-high" />
          </div>
          <div className="h-10 w-32 animate-pulse rounded-md-full bg-md-surface-container-high" />
        </div>
        <div className="grid grid-cols-1 gap-3 m3md:grid-cols-2 m3xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-md-md bg-md-surface-container-high"
            />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-md-md bg-md-surface-container-high" />
        <div className="h-64 animate-pulse rounded-md-md bg-md-surface-container-high" />
      </div>
    );
  }

  /* M3 Error State */
  if ((error || stock?.error) && !stock?.tracked && !stock?.fetchedAt) {
    return (
      <div className="p-4 m3md:p-6">
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-md-md bg-md-error-container p-5 text-md-on-error-container m3md:flex-row m3md:items-center m3md:justify-between"
        >
          <div className="flex items-start gap-3">
            <M3Icon name="error" size={24} className="mt-0.5 shrink-0" />
            <div>
              <p className="md-title-medium">Unable to load {symbol}</p>
              <p className="md-body-medium mt-1">
                {error || stock?.error || "Dataroma snapshot could not be loaded."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRefreshStock(symbol)}
            className="md-btn md-btn-filled md-btn-with-icon md-state-layer shrink-0 self-start m3md:self-center"
          >
            <M3Icon name="refresh" size={18} />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-panel-in space-y-5 p-4 m3md:p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-md-outline-variant pb-4 m3md:gap-4">
        <div className="min-w-[min(100%,240px)] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="md-label-large rounded-md-sm bg-md-primary-container px-2.5 py-0.5 font-mono text-md-on-primary-container">
              {symbol}
            </span>
            {stock?.sector && (
              <span className="md-label-medium rounded-md-sm border border-md-outline-variant bg-md-surface px-2.5 py-0.5 text-md-on-surface-variant">
                {stock.sector}
              </span>
            )}
            {stock?.latestQuarter && stock.tracked && (
              <span className="md-body-small whitespace-nowrap font-mono text-md-on-surface-variant">
                Filing cycle: {stock.latestQuarter}
              </span>
            )}
          </div>
          <HeadingTag className="md-headline-small m3md:md-headline-medium mt-2 text-md-on-surface">
            {stock?.companyName || symbol}
          </HeadingTag>
          <p className="md-body-small mt-1 text-md-on-surface-variant tabular-nums">
            {snapshotMissing
              ? "Not in latest snapshot"
              : stock?.fetchedAt
              ? `Snapshot updated ${formatRelativeTime(stock.fetchedAt)}`
              : "Loading snapshot..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id={`detail-watch-toggle-${symbol}`}
            type="button"
            onClick={() => onToggleWatchlist(symbol)}
            className={`md-btn md-btn-with-icon md-state-layer ${
              watchlistItem ? "md-btn-tonal" : "md-btn-filled"
            }`}
          >
            <M3Icon
              name={watchlistItem ? "bookmark_added" : "bookmark_add"}
              size={18}
              filled={Boolean(watchlistItem)}
            />
            <span>{watchlistItem ? "In Watchlist" : "Add to Watchlist"}</span>
          </button>

          <button
            id={`detail-refresh-${symbol}`}
            type="button"
            onClick={() => onRefreshStock(symbol)}
            disabled={isRefreshing}
            title="Sync or reload snapshot"
            className="md-btn md-btn-outlined md-btn-with-icon md-state-layer"
          >
            <M3Icon
              name="sync"
              size={18}
              className={isRefreshing ? "animate-spin" : ""}
            />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Personal Tags & Notes (Filled Surface Card when stock is watched) */}
      {watchlistItem && (
        <div className="grid gap-4 rounded-md-md bg-md-surface-container p-4 m3md:grid-cols-[minmax(0,260px)_1fr]">
          <div>
            <label
              htmlFor={`tag-input-${symbol}`}
              className="md-label-medium mb-2 flex items-center gap-1.5 text-md-on-surface-variant"
            >
              <M3Icon name="label" size={16} />
              <span>Tags</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {watchlistItem.tags.map((tag) => (
                <span
                  key={tag}
                  className="md-label-medium inline-flex h-8 items-center gap-1 rounded-md-sm border border-md-outline bg-md-surface px-2.5 text-md-on-surface"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => handleRemoveTag(tag)}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md-full text-md-on-surface-variant hover:text-md-error"
                  >
                    <M3Icon name="close" size={16} />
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
                className="md-field-outlined md-body-medium h-8 !min-h-[32px] w-28 bg-md-surface px-2.5"
              />
            </div>
          </div>

          <div className="border-t border-md-outline-variant pt-3 m3md:border-l m3md:border-t-0 m3md:pl-4 m3md:pt-0">
            <label
              htmlFor={`notes-input-${symbol}`}
              className="md-label-medium mb-2 flex items-center gap-1.5 text-md-on-surface-variant"
            >
              <M3Icon name="edit_note" size={16} />
              <span>Personal Notes</span>
            </label>
            <input
              id={`notes-input-${symbol}`}
              type="text"
              value={notesDraft}
              onChange={(e) => {
                setNotesDraft(e.target.value);
                onUpdateNotes(symbol, e.target.value);
              }}
              placeholder="Write your thesis, entry target, or key catalysts..."
              className="md-field-outlined md-body-medium w-full bg-md-surface px-3"
            />
          </div>
        </div>
      )}

      {/* Not Yet Synced Empty/Info State */}
      {snapshotMissing ? (
        <div className="md-card-outlined flex flex-col items-center p-8 text-center">
          <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
            <M3Icon name="cloud_sync" size={48} />
          </div>
          <h2 className="md-title-medium text-md-on-surface">
            Not in latest snapshot yet
          </h2>
          <p className="md-body-medium mt-2 max-w-lg text-md-on-surface-variant">
            <strong className="font-mono text-md-on-surface">{symbol}</strong>{" "}
            hasn&apos;t been synced from Dataroma yet. Trigger a refresh via
            GitHub Actions to fetch its superinvestor holdings, 8-quarter
            activity, and Form 4 insider trades. Your tags and notes are saved
            locally.
          </p>
          {onOpenRefresh && (
            <button
              id={`sync-missing-${symbol}`}
              type="button"
              onClick={onOpenRefresh}
              className="md-btn md-btn-filled md-btn-with-icon md-state-layer mt-5"
            >
              <M3Icon name="sync" size={18} />
              <span>Sync {symbol} via GitHub Actions</span>
            </button>
          )}
        </div>
      ) : stock && !stock.tracked ? (
        <div className="space-y-4">
          <div className="md-card-outlined flex flex-col items-center p-8 text-center">
            <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
              <M3Icon name="info" size={48} />
            </div>
            <h2 className="md-title-medium text-md-on-surface">
              Not held by tracked superinvestors
            </h2>
            <p className="md-body-medium mt-2 max-w-lg text-md-on-surface-variant">
              Dataroma does not report current positions for{" "}
              <strong className="font-mono text-md-on-surface">{symbol}</strong>{" "}
              across its {superinvestorCount} tracked superinvestor portfolios.
              Your tags and notes are still saved locally.
            </p>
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
          {/* 4-Card M3 Elevated KPI Grid */}
          <div className="grid grid-cols-1 gap-3 m3md:grid-cols-2 m3xl:grid-cols-4">
            {/* KPI 1: Signal */}
            <div className="md-card-elevated p-4">
              <p className="md-label-medium text-md-on-surface-variant">
                {signal.quarter ?? "Latest Quarter"} Signal
              </p>
              <div className="mt-2">
                <SignalBadge level={signal.level} label={signal.label} />
              </div>
              <div className="md-body-small mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-md-on-surface-variant tabular-nums">
                <span>
                  <strong className="text-md-tertiary">{signal.newBuys}</strong>{" "}
                  New
                </span>
                <span>
                  <strong className="text-md-tertiary">{signal.adds}</strong>{" "}
                  Add
                </span>
                <span>
                  <strong className="text-md-error">{signal.reduces}</strong>{" "}
                  Red
                </span>
                <span>
                  <strong className="text-md-error">{signal.fullExits}</strong>{" "}
                  Exit
                </span>
              </div>
              {signal.trivialHiddenCount > 0 && (
                <p className="md-label-small mt-1.5 text-md-on-surface-variant">
                  {signal.trivialHiddenCount} trivial move
                  {signal.trivialHiddenCount > 1 ? "s" : ""} filtered
                </p>
              )}
            </div>

            {/* KPI 2: Ownership */}
            <div className="md-card-elevated p-4">
              <p className="md-label-medium text-md-on-surface-variant">
                Superinvestor Ownership
              </p>
              <p className="md-headline-medium mt-2 font-mono text-md-on-surface tabular-nums">
                {stock.ownershipCount}
                <span className="md-body-medium ml-1.5 text-md-on-surface-variant">
                  / {superinvestorCount}
                </span>
              </p>
              <p className="md-body-small mt-1.5 text-md-on-surface-variant tabular-nums">
                {stock.ownershipRank ? `Rank #${stock.ownershipRank} · ` : ""}
                {stock.pctOfAllPortfolios.toFixed(2)}% of portfolios
              </p>
            </div>

            {/* KPI 3: Hold Price */}
            <div className="md-card-elevated p-4">
              <p
                className="md-label-medium inline-flex items-center gap-1 text-md-on-surface-variant"
                title="Last known closing price as of the quarter-end portfolio reporting date."
              >
                <span>Quarter Hold Price</span>
                <M3Icon name="info" size={16} />
              </p>
              <p className="md-headline-medium mt-2 font-mono text-md-on-surface tabular-nums">
                {formatCurrency(stock.holdPrice)}
              </p>
              <p className="md-body-small mt-1.5 text-md-on-surface-variant">
                As of {stock.latestQuarter ?? "latest quarter"} close
              </p>
            </div>

            {/* KPI 4: 6M Insider Pulse */}
            <div className="md-card-elevated p-4">
              <p className="md-label-medium text-md-on-surface-variant">
                6-Month Insider Pulse
              </p>
              <div className="md-body-medium mt-2 space-y-1 font-mono tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-md-on-surface-variant">
                    Buys ({stock.insiderSummary.buyTransactions})
                  </span>
                  <span className="font-medium text-md-tertiary">
                    {formatCompactCurrency(stock.insiderSummary.buyTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-md-on-surface-variant">
                    Sells ({stock.insiderSummary.sellTransactions})
                  </span>
                  <span className="font-medium text-md-error">
                    {formatCompactCurrency(stock.insiderSummary.sellTotal)}
                  </span>
                </div>
              </div>
              <p className="md-label-small mt-2 text-md-on-surface-variant">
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

          {/* 3-Tab M3 Detail Section */}
          <section className="md-card-outlined overflow-hidden">
            {/* M3 Primary Tabs */}
            <div
              role="tablist"
              aria-label="Stock details"
              className="flex overflow-x-auto border-b border-md-outline-variant bg-md-surface px-1 m3md:px-4"
            >
              {(
                [
                  {
                    id: "activity",
                    label: "Activity",
                    count: visibleMoves.length,
                    icon: "swap_horiz",
                  },
                  {
                    id: "holders",
                    label: "Holders",
                    count: stock.holders.length,
                    icon: "groups",
                  },
                  {
                    id: "insiders",
                    label: "Insiders",
                    count: stock.insiderTrades.length,
                    icon: "verified_user",
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`detail-tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`md-state-layer md-label-large relative flex min-h-[48px] flex-1 items-center justify-center gap-1.5 px-2 transition-colors m3md:flex-initial m3md:justify-start m3md:gap-2 m3md:px-4 ${
                      active
                        ? "text-md-primary"
                        : "text-md-on-surface-variant hover:text-md-on-surface"
                    }`}
                  >
                    <span className="hidden m3md:inline-flex">
                      <M3Icon name={tab.icon} size={18} filled={active} />
                    </span>
                    <span>{tab.label}</span>
                    <span className="md-label-small rounded-md-full bg-md-surface-container-highest px-1.5 py-0.5 font-mono text-md-on-surface-variant tabular-nums m3md:px-2">
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute bottom-0 left-3 right-3 h-[3px] rounded-t-md-full bg-md-primary" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Superinvestor Activity */}
            {activeTab === "activity" && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-container-low p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      id="activity-quarter-filter"
                      aria-label="Filter by quarter"
                      value={quarterFilter}
                      onChange={(e) => setQuarterFilter(e.target.value)}
                      className="md-field-outlined md-body-medium bg-md-surface px-3"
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

                    {/* Action Filter Chips */}
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: "all", label: "All" },
                          { id: "buys", label: "Buys & Adds" },
                          { id: "sells", label: "Reduces & Exits" },
                        ] as const
                      ).map((opt) => {
                        const active = actionFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setActionFilter(opt.id)}
                            className={`md-chip md-state-layer ${
                              active ? "md-chip-selected" : ""
                            }`}
                          >
                            {active && <M3Icon name="check" size={18} />}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Manager Search */}
                    <div className="md-search-bar w-full m3md:w-56">
                      <M3Icon
                        name="search"
                        size={18}
                        className="text-md-on-surface-variant"
                      />
                      <input
                        id="activity-manager-search"
                        type="text"
                        value={managerSearch}
                        onChange={(e) => setManagerSearch(e.target.value)}
                        placeholder="Search manager"
                        className="md-body-medium w-full min-w-0 bg-transparent text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* M3 Switch for Material-Only Noise Filter */}
                  <div className="flex items-center gap-3">
                    <div className="md-body-small text-md-on-surface-variant">
                      <span className="font-medium text-md-on-surface">
                        Material only
                      </span>
                      {filterNoise && hiddenTrivialCount > 0 && (
                        <span className="ml-1 font-mono">
                          ({hiddenTrivialCount} hidden)
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={filterNoise}
                      aria-label="Filter out trivial rebalancing moves"
                      onClick={onToggleFilterNoise}
                      className="md-switch shrink-0"
                    >
                      <span className="md-switch-thumb">
                        {filterNoise && <M3Icon name="check" size={16} />}
                      </span>
                    </button>
                  </div>
                </div>

                {visibleMoves.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
                      <M3Icon name="filter_alt_off" size={48} />
                    </div>
                    <p className="md-title-medium text-md-on-surface">
                      No moves in this view
                    </p>
                    <p className="md-body-medium mt-1 max-w-md text-md-on-surface-variant">
                      {filterNoise && hiddenTrivialCount > 0
                        ? `${hiddenTrivialCount} small rebalancing adjustment${
                            hiddenTrivialCount > 1 ? "s" : ""
                          } filtered out for ${resolvedQuarter ?? "this view"}.`
                        : `No superinvestor moves match the current filters${
                            resolvedQuarter ? ` for ${resolvedQuarter}` : ""
                          }.`}
                    </p>
                    {filterNoise && hiddenTrivialCount > 0 && (
                      <button
                        type="button"
                        onClick={onToggleFilterNoise}
                        className="md-btn md-btn-tonal md-state-layer mt-4"
                      >
                        Show all raw moves
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Mobile M3 List Cards (< 600px) */}
                    <ul className="divide-y divide-md-outline-variant m3md:hidden">
                      {visibleMoves.map((move, i) => (
                        <li
                          key={`${move.quarter}-${move.manager}-${i}`}
                          className={`space-y-2 p-4 ${
                            move.isTrivial ? "opacity-65" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="md-body-large text-md-on-surface">
                                {move.manager}
                              </p>
                              <p className="md-body-small font-mono text-md-on-surface-variant">
                                {move.quarter}
                              </p>
                            </div>
                            <ActionBadge
                              actionType={move.actionType}
                              text={move.actionText}
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-2 rounded-md-sm bg-md-surface-container-low px-3 py-2 font-mono tabular-nums">
                            <div>
                              <p className="md-label-small font-sans text-md-on-surface-variant">
                                Shares
                              </p>
                              <p className="md-body-small text-md-on-surface">
                                {formatNumber(move.shareChange)}
                              </p>
                            </div>
                            <div>
                              <p className="md-label-small font-sans text-md-on-surface-variant">
                                Est. Value
                              </p>
                              <p className="md-body-small text-md-on-surface">
                                {move.estimatedValue != null
                                  ? formatCompactCurrency(move.estimatedValue)
                                  : "—"}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="md-label-small font-sans text-md-on-surface-variant">
                                Impact
                              </p>
                              <p className="md-body-small font-medium text-md-on-surface">
                                {move.portfolioImpactPct.toFixed(2)}%
                              </p>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {/* Tablet/Desktop Data Table (>= 600px) */}
                    <div className="hidden overflow-x-auto m3md:block">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="md-label-medium border-b border-md-outline-variant text-md-on-surface-variant">
                            <th className="px-4 py-3 font-medium">Quarter</th>
                            <th className="px-4 py-3 font-medium">
                              Superinvestor
                            </th>
                            <th className="px-4 py-3 font-medium">Action</th>
                            <th className="px-4 py-3 text-right font-medium">
                              Shares Changed
                            </th>
                            <th
                              className="px-4 py-3 text-right font-medium"
                              title="Estimated using quarter-end Hold Price for the latest filing quarter."
                            >
                              Est. Value
                            </th>
                            <th className="px-4 py-3 text-right font-medium">
                              Portfolio Impact
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-md-outline-variant md-body-medium">
                          {visibleMoves.map((move, i) => (
                            <tr
                              key={`${move.quarter}-${move.manager}-${i}`}
                              className={`transition-colors hover:bg-md-surface-container-low ${
                                move.isTrivial ? "opacity-65" : ""
                              }`}
                            >
                              <td className="whitespace-nowrap px-4 py-3 font-mono md-body-small text-md-on-surface-variant tabular-nums">
                                {move.quarter}
                              </td>
                              <td className="px-4 py-3 font-medium text-md-on-surface">
                                {move.manager}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <ActionBadge
                                  actionType={move.actionType}
                                  text={move.actionText}
                                />
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface tabular-nums">
                                {formatNumber(move.shareChange)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface-variant tabular-nums">
                                {move.estimatedValue != null
                                  ? formatCompactCurrency(move.estimatedValue)
                                  : "—"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <div className="h-2 w-14 overflow-hidden rounded-md-full bg-md-surface-container-highest">
                                    <div
                                      className={`h-full rounded-md-full ${
                                        move.actionType === "buy" ||
                                        move.actionType === "add"
                                          ? "bg-md-tertiary"
                                          : "bg-md-error"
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
                                  <span className="w-14 text-right text-md-on-surface">
                                    {move.portfolioImpactPct.toFixed(2)}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 2: Conviction & Top Holders */}
            {activeTab === "holders" && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-container-low p-4">
                  <p className="md-body-medium text-md-on-surface-variant">
                    Current owners ranked by portfolio weight (conviction).
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: "pct", label: "% Weight" },
                        { id: "value", label: "Value" },
                        { id: "shares", label: "Shares" },
                      ] as const
                    ).map((opt) => {
                      const active = holderSort === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHolderSort(opt.id)}
                          className={`md-chip md-state-layer ${
                            active ? "md-chip-selected" : ""
                          }`}
                        >
                          {active && <M3Icon name="check" size={18} />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {sortedHolders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
                      <M3Icon name="groups" size={48} />
                    </div>
                    <p className="md-title-medium text-md-on-surface">
                      No current holder records
                    </p>
                    <p className="md-body-medium mt-1 text-md-on-surface-variant">
                      No superinvestor ownership positions were reported in this
                      snapshot.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Mobile Cards */}
                    <ul className="divide-y divide-md-outline-variant m3md:hidden">
                      {sortedHolders.map((h) => (
                        <li key={h.manager} className="space-y-2 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <span className="md-body-large text-md-on-surface">
                              {h.manager}
                            </span>
                            <ActionBadge
                              actionType={h.recentActionType}
                              text={h.recentActivity}
                            />
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-md-full bg-md-surface-container-highest">
                              <div
                                className="h-full rounded-md-full bg-md-primary"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (h.portfolioPct / maxHolderPct) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                            <span className="md-label-large font-mono text-md-on-surface tabular-nums">
                              {formatPct(h.portfolioPct)}
                            </span>
                          </div>
                          <div className="md-body-small flex items-center justify-between font-mono text-md-on-surface-variant tabular-nums">
                            <span>{formatNumber(h.shares)} shs</span>
                            <span className="font-medium text-md-on-surface">
                              {formatCompactCurrency(h.value)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {/* Tablet/Desktop Table */}
                    <div className="hidden overflow-x-auto m3md:block">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="md-label-medium border-b border-md-outline-variant text-md-on-surface-variant">
                            <th className="px-4 py-3 font-medium">
                              Superinvestor
                            </th>
                            <th className="px-4 py-3 font-medium">
                              % of Portfolio
                            </th>
                            <th className="px-4 py-3 font-medium">
                              Recent Activity
                            </th>
                            <th className="px-4 py-3 text-right font-medium">
                              Shares
                            </th>
                            <th className="px-4 py-3 text-right font-medium">
                              Reported Value
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-md-outline-variant md-body-medium">
                          {sortedHolders.map((h) => (
                            <tr
                              key={h.manager}
                              className="transition-colors hover:bg-md-surface-container-low"
                            >
                              <td className="px-4 py-3 font-medium text-md-on-surface">
                                {h.manager}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-2 w-24 overflow-hidden rounded-md-full bg-md-surface-container-highest">
                                    <div
                                      className="h-full rounded-md-full bg-md-primary"
                                      style={{
                                        width: `${Math.min(
                                          100,
                                          (h.portfolioPct / maxHolderPct) * 100
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="font-mono font-medium text-md-on-surface tabular-nums">
                                    {formatPct(h.portfolioPct)}
                                  </span>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <ActionBadge
                                  actionType={h.recentActionType}
                                  text={h.recentActivity}
                                />
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface-variant tabular-nums">
                                {formatNumber(h.shares)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium text-md-on-surface tabular-nums">
                                {formatCompactCurrency(h.value)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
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
    <div className={embedded ? "" : "md-card-outlined overflow-hidden"}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-container-low p-4">
        <p className="md-body-medium text-md-on-surface-variant">
          6-month Form 4 summary · Open-market purchases vs. sales
        </p>
        <div className="md-body-medium flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span>
            <span className="font-sans text-md-on-surface-variant">Buys:</span>{" "}
            <strong className="text-md-tertiary">
              {summary.buyTransactions} ({formatCompactCurrency(summary.buyTotal)})
            </strong>
          </span>
          <span>
            <span className="font-sans text-md-on-surface-variant">Sells:</span>{" "}
            <strong className="text-md-error">
              {summary.sellTransactions} (
              {formatCompactCurrency(summary.sellTotal)})
            </strong>
          </span>
        </div>
      </div>

      {trades.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
            <M3Icon name="verified_user" size={48} />
          </div>
          <p className="md-title-medium text-md-on-surface">
            No recent insider transactions
          </p>
          <p className="md-body-medium mt-1 text-md-on-surface-variant">
            No Form 4 open-market transactions were reported for this ticker.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile List Cards */}
          <ul className="divide-y divide-md-outline-variant m3md:hidden">
            {trades.map((t, idx) => (
              <li
                key={`${t.filingDate}-${t.reportingName}-${idx}`}
                className="space-y-2 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="md-body-large text-md-on-surface">
                      {t.reportingName}
                    </p>
                    {t.relationship && (
                      <p className="md-body-small text-md-on-surface-variant">
                        {t.relationship}
                      </p>
                    )}
                  </div>
                  <span
                    className={`md-label-small shrink-0 rounded-md-sm px-2 py-0.5 ${
                      t.type === "Purchase"
                        ? "bg-md-tertiary-container text-md-on-tertiary-container"
                        : t.type === "Sale"
                        ? "bg-md-error-container text-md-on-error-container"
                        : "bg-md-surface-container-highest text-md-on-surface-variant"
                    }`}
                  >
                    {t.type}
                  </span>
                </div>
                <div className="md-body-small flex flex-wrap items-center justify-between gap-2 font-mono text-md-on-surface-variant tabular-nums">
                  {t.formUrl ? (
                    <a
                      href={t.formUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-md-primary underline"
                    >
                      <span>{t.filingDate}</span>
                      <M3Icon name="open_in_new" size={16} />
                    </a>
                  ) : (
                    <span>{t.filingDate}</span>
                  )}
                  <span>
                    {formatNumber(t.shares)} @ {formatCurrency(t.price)}
                  </span>
                  <span className="font-medium text-md-on-surface">
                    {formatCompactCurrency(t.amount)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet/Desktop Table */}
          <div className="hidden overflow-x-auto m3md:block">
            <table className="w-full text-left">
              <thead>
                <tr className="md-label-medium border-b border-md-outline-variant text-md-on-surface-variant">
                  <th className="px-4 py-3 font-medium">Filing Date</th>
                  <th className="px-4 py-3 font-medium">Insider &amp; Role</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 text-right font-medium">Shares</th>
                  <th className="px-4 py-3 text-right font-medium">Price</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-center font-medium">D/I</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant md-body-medium">
                {trades.map((t, idx) => (
                  <tr
                    key={`${t.filingDate}-${t.reportingName}-${idx}`}
                    className="transition-colors hover:bg-md-surface-container-low"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono md-body-small text-md-on-surface-variant tabular-nums">
                      {t.formUrl ? (
                        <a
                          href={t.formUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-md-primary hover:underline"
                        >
                          <span>{t.filingDate}</span>
                          <M3Icon name="open_in_new" size={16} />
                        </a>
                      ) : (
                        t.filingDate
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-md-on-surface">
                        {t.reportingName}
                      </div>
                      {t.relationship && (
                        <div className="md-body-small text-md-on-surface-variant">
                          {t.relationship}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`md-label-small inline-flex rounded-md-sm px-2 py-0.5 ${
                          t.type === "Purchase"
                            ? "bg-md-tertiary-container text-md-on-tertiary-container"
                            : t.type === "Sale"
                            ? "bg-md-error-container text-md-on-error-container"
                            : "bg-md-surface-container-highest text-md-on-surface-variant"
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface-variant tabular-nums">
                      {formatNumber(t.shares)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface-variant tabular-nums">
                      {formatCurrency(t.price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium text-md-on-surface tabular-nums">
                      {formatCompactCurrency(t.amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center font-mono md-body-small text-md-on-surface-variant">
                      {t.directIndirect}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
