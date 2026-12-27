"use client";

import { useMemo, useState } from "react";
import { formatCompactCurrency, formatCurrency } from "@/lib/signals";
import type { DiscoveryData } from "@/lib/types";
import { M3Icon } from "./M3Icon";

export type DiscoveryTab = "moves" | "big_bets" | "insiders";

interface DiscoveryViewProps {
  activeTab: DiscoveryTab;
  onChangeTab: (tab: DiscoveryTab) => void;
  data: DiscoveryData | null;
  isLoading: boolean;
  error: string | null;
  watchedSymbols: Set<string>;
  onToggleWatchlist: (symbol: string) => void;
  onInspectSymbol: (symbol: string) => void;
  onRetry: () => void;
}

export function DiscoveryView({
  activeTab,
  data,
  isLoading,
  error,
  watchedSymbols,
  onToggleWatchlist,
  onInspectSymbol,
  onRetry,
}: DiscoveryViewProps) {
  const [direction, setDirection] = useState<"buys" | "sells">("buys");
  const [timeframe, setTimeframe] = useState<"quarter" | "half">("quarter");
  const [rankBy, setRankBy] = useState<"count" | "pct">("count");
  const [search, setSearch] = useState("");

  const activeMoveSet = useMemo(() => {
    if (!data) return null;
    const branch = direction === "buys" ? data.topBuys : data.topSells;
    if (timeframe === "quarter") {
      return rankBy === "count" ? branch.quarterByCount : branch.quarterByPct;
    }
    return rankBy === "count" ? branch.halfYearByCount : branch.halfYearByPct;
  }, [data, direction, timeframe, rankBy]);

  const filteredMoves = useMemo(() => {
    if (!activeMoveSet) return [];
    const q = search.trim().toLowerCase();
    if (!q) return activeMoveSet.rows;
    return activeMoveSet.rows.filter(
      (r) =>
        r.symbol.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)
    );
  }, [activeMoveSet, search]);

  const filteredInsiderBuys = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.insiderBuys;
    return data.insiderBuys.filter(
      (r) =>
        r.symbol.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q)
    );
  }, [data, search]);

  const maxBigBetPct = useMemo(() => {
    if (!data || data.bigBets.length === 0) return 100;
    return Math.max(10, ...data.bigBets.map((b) => b.maxPortfolioPct));
  }, [data]);

  /* M3 Loading State */
  if (isLoading && !data) {
    return (
      <div className="space-y-5">
        <div
          className="md-linear-progress"
          role="progressbar"
          aria-label="Loading discovery feed"
        >
          <div className="md-linear-progress-bar" />
        </div>
        <div className="h-10 w-64 animate-pulse rounded-md-sm bg-md-surface-container-high" />
        <div className="h-16 w-full animate-pulse rounded-md-md bg-md-surface-container-high" />
        <div className="h-96 w-full animate-pulse rounded-md-md bg-md-surface-container-high" />
      </div>
    );
  }

  /* M3 Error State */
  if (error && !data) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-4 rounded-md-md bg-md-error-container p-5 text-md-on-error-container m3md:flex-row m3md:items-center m3md:justify-between"
      >
        <div className="flex items-start gap-3">
          <M3Icon name="error" size={24} className="mt-0.5 shrink-0" />
          <div>
            <p className="md-title-medium">Unable to load discovery feed</p>
            <p className="md-body-medium mt-1">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="md-btn md-btn-filled md-btn-with-icon md-state-layer shrink-0 self-start m3md:self-center"
        >
          <M3Icon name="refresh" size={18} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (!data) return null;

  const headingMeta: Record<DiscoveryTab, { title: string; subtitle: string }> = {
    moves: {
      title: "Consensus Top Buys & Sells",
      subtitle: `Market-wide superinvestor moves across ${data.superinvestorCount} portfolios (${data.latestQuarter}).`,
    },
    big_bets: {
      title: 'High-Conviction "Big Bets"',
      subtitle:
        "Stocks held by at least 2 superinvestors representing the highest single-portfolio concentration.",
    },
    insiders: {
      title: "Recent Significant Insider Buys",
      subtitle:
        "Open-market common equity purchases of $50,000+ by insiders at superinvestor-owned companies.",
    },
  };

  return (
    <div className="animate-panel-in space-y-5">
      {/* Section Heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="md-headline-small m3md:md-headline-medium text-md-on-surface">
            {headingMeta[activeTab].title}
          </h1>
          <p className="md-body-medium mt-1 text-md-on-surface-variant">
            {headingMeta[activeTab].subtitle}
          </p>
        </div>
        {activeTab === "moves" && activeMoveSet && (
          <span className="md-label-medium rounded-md-sm bg-md-surface-container-high px-3 py-1.5 text-md-on-surface-variant tabular-nums">
            {activeMoveSet.period} ·{" "}
            <strong className="font-mono text-md-on-surface">
              {activeMoveSet.totalReported.toLocaleString()}
            </strong>{" "}
            moves
          </span>
        )}
      </div>

      {/* View 1: Top Buys & Sells */}
      {activeTab === "moves" && activeMoveSet && (
        <section className="md-card-outlined overflow-hidden">
          <div className="space-y-3 border-b border-md-outline-variant bg-md-surface-container-low p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="disc-dir-buys"
                  type="button"
                  onClick={() => setDirection("buys")}
                  className={`md-chip md-state-layer ${
                    direction === "buys"
                      ? "!border-transparent !bg-md-tertiary-container !pl-2 !text-md-on-tertiary-container"
                      : ""
                  }`}
                >
                  <M3Icon
                    name={direction === "buys" ? "check" : "trending_up"}
                    size={18}
                  />
                  <span>Top Buys</span>
                </button>
                <button
                  id="disc-dir-sells"
                  type="button"
                  onClick={() => setDirection("sells")}
                  className={`md-chip md-state-layer ${
                    direction === "sells"
                      ? "!border-transparent !bg-md-error-container !pl-2 !text-md-on-error-container"
                      : ""
                  }`}
                >
                  <M3Icon
                    name={direction === "sells" ? "check" : "trending_down"}
                    size={18}
                  />
                  <span>Top Sells</span>
                </button>

                <span
                  aria-hidden="true"
                  className="hidden h-5 w-px bg-md-outline-variant m3md:inline-block"
                />

                <button
                  id="disc-time-q"
                  type="button"
                  onClick={() => setTimeframe("quarter")}
                  className={`md-chip md-state-layer ${
                    timeframe === "quarter" ? "md-chip-selected" : ""
                  }`}
                >
                  {timeframe === "quarter" && <M3Icon name="check" size={18} />}
                  <span>Last Quarter</span>
                </button>
                <button
                  id="disc-time-h"
                  type="button"
                  onClick={() => setTimeframe("half")}
                  className={`md-chip md-state-layer ${
                    timeframe === "half" ? "md-chip-selected" : ""
                  }`}
                >
                  {timeframe === "half" && <M3Icon name="check" size={18} />}
                  <span>Last 2Q</span>
                </button>

                <span
                  aria-hidden="true"
                  className="hidden h-5 w-px bg-md-outline-variant m3md:inline-block"
                />

                <button
                  id="disc-rank-count"
                  type="button"
                  onClick={() => setRankBy("count")}
                  className={`md-chip md-state-layer ${
                    rankBy === "count" ? "md-chip-selected" : ""
                  }`}
                >
                  {rankBy === "count" && <M3Icon name="check" size={18} />}
                  <span>By Funds</span>
                </button>
                <button
                  id="disc-rank-pct"
                  type="button"
                  onClick={() => setRankBy("pct")}
                  className={`md-chip md-state-layer ${
                    rankBy === "pct" ? "md-chip-selected" : ""
                  }`}
                >
                  {rankBy === "pct" && <M3Icon name="check" size={18} />}
                  <span>By % Port</span>
                </button>
              </div>

              {/* Search Bar */}
              <div className="md-search-bar w-full m3md:w-64">
                <M3Icon
                  name="search"
                  size={20}
                  className="text-md-on-surface-variant"
                />
                <input
                  id="discovery-search-input"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter symbol or name"
                  className="md-body-medium w-full min-w-0 bg-transparent text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md-full text-md-on-surface-variant hover:bg-md-surface-container-highest"
                  >
                    <M3Icon name="close" size={18} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredMoves.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
                <M3Icon name="search_off" size={48} />
              </div>
              <p className="md-title-medium text-md-on-surface">
                No stocks match &ldquo;{search}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="md-btn md-btn-tonal md-state-layer mt-4"
              >
                Clear search
              </button>
            </div>
          ) : (
            <>
              {/* Mobile M3 List Cards (< 600px) */}
              <ul className="divide-y divide-md-outline-variant m3md:hidden">
                {filteredMoves.map((row, idx) => {
                  const watched = watchedSymbols.has(row.symbol);
                  const deltaPct =
                    row.holdPrice && row.currentPrice && row.holdPrice > 0
                      ? ((row.currentPrice - row.holdPrice) / row.holdPrice) * 100
                      : null;

                  return (
                    <li key={`${row.symbol}-${idx}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onInspectSymbol(row.symbol)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onInspectSymbol(row.symbol);
                          }
                        }}
                        className="md-state-layer flex cursor-pointer items-center justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="md-label-small font-mono text-md-on-surface-variant tabular-nums">
                              #{idx + 1}
                            </span>
                            <span className="md-title-medium font-mono text-md-on-surface">
                              {row.symbol}
                            </span>
                            <span
                              className={`md-label-small rounded-md-sm px-2 py-0.5 font-mono tabular-nums ${
                                direction === "buys"
                                  ? "bg-md-tertiary-container text-md-on-tertiary-container"
                                  : "bg-md-error-container text-md-on-error-container"
                              }`}
                            >
                              {row.count} {direction === "buys" ? "buys" : "sells"}
                            </span>
                          </div>
                          <p className="md-body-small truncate text-md-on-surface-variant">
                            {row.name}
                          </p>
                          <div className="md-label-small flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-md-on-surface-variant tabular-nums">
                            <span>Port: {row.portfolioPct.toFixed(3)}%</span>
                            <span>
                              Now: {formatCurrency(row.currentPrice)}
                              {deltaPct != null && (
                                <span
                                  className={`ml-1 ${
                                    deltaPct < 0
                                      ? "text-md-tertiary"
                                      : "text-md-on-surface-variant"
                                  }`}
                                >
                                  ({deltaPct > 0 ? "+" : ""}
                                  {deltaPct.toFixed(1)}%)
                                </span>
                              )}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={
                            watched
                              ? `Remove ${row.symbol} from watchlist`
                              : `Add ${row.symbol} to watchlist`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(row.symbol);
                          }}
                          className={`md-icon-btn ${
                            watched ? "md-icon-btn-tonal" : ""
                          }`}
                        >
                          <M3Icon
                            name={watched ? "bookmark_added" : "bookmark_add"}
                            size={24}
                            filled={watched}
                          />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Tablet/Desktop Table (>= 600px) */}
              <div className="hidden overflow-x-auto m3md:block">
                <table className="w-full text-left">
                  <thead>
                    <tr className="md-label-medium border-b border-md-outline-variant text-md-on-surface-variant">
                      <th className="w-12 px-4 py-3 font-medium">#</th>
                      <th className="px-4 py-3 font-medium">Stock</th>
                      <th className="px-4 py-3 text-right font-medium">
                        {direction === "buys" ? "Buys" : "Sells"}
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        % Portfolios
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        Hold Price
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        Current Price
                      </th>
                      <th className="hidden px-4 py-3 font-medium m3lg:table-cell">
                        52W Range
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        Watchlist
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-md-outline-variant md-body-medium">
                    {filteredMoves.map((row, idx) => {
                      const watched = watchedSymbols.has(row.symbol);
                      const deltaPct =
                        row.holdPrice && row.currentPrice && row.holdPrice > 0
                          ? ((row.currentPrice - row.holdPrice) / row.holdPrice) *
                            100
                          : null;
                      const rangePct =
                        row.week52Low != null &&
                        row.week52High != null &&
                        row.currentPrice != null &&
                        row.week52High > row.week52Low
                          ? Math.max(
                              0,
                              Math.min(
                                100,
                                ((row.currentPrice - row.week52Low) /
                                  (row.week52High - row.week52Low)) *
                                  100
                              )
                            )
                          : null;

                      return (
                        <tr
                          key={`${row.symbol}-${idx}`}
                          onClick={() => onInspectSymbol(row.symbol)}
                          className="cursor-pointer transition-colors hover:bg-md-surface-container-low"
                        >
                          <td className="px-4 py-3 font-mono md-body-small text-md-on-surface-variant tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-medium text-md-on-surface">
                                {row.symbol}
                              </span>
                              <span className="max-w-[240px] truncate text-md-on-surface-variant">
                                {row.name}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium tabular-nums">
                            <span
                              className={
                                direction === "buys"
                                  ? "text-md-tertiary"
                                  : "text-md-error"
                              }
                            >
                              {row.count}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface tabular-nums">
                            {row.portfolioPct.toFixed(3)}%
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface-variant tabular-nums">
                            {formatCurrency(row.holdPrice)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                            <span className="font-medium text-md-on-surface">
                              {formatCurrency(row.currentPrice)}
                            </span>
                            {deltaPct != null && (
                              <span
                                className={`md-label-small ml-1.5 ${
                                  deltaPct < 0
                                    ? "text-md-tertiary"
                                    : "text-md-on-surface-variant"
                                }`}
                                title="Current price compared to quarter-end Hold Price (negative = cheaper than quarter-end price)"
                              >
                                {deltaPct > 0 ? "+" : ""}
                                {deltaPct.toFixed(1)}%
                              </span>
                            )}
                          </td>
                          <td className="hidden px-4 py-3 m3lg:table-cell">
                            {rangePct != null ? (
                              <div className="md-label-small flex w-32 items-center gap-1.5 font-mono text-md-on-surface-variant tabular-nums">
                                <span>{Math.round(row.week52Low!)}</span>
                                <div className="relative h-1.5 flex-1 rounded-md-full bg-md-surface-container-highest">
                                  <span
                                    className="absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-md-full bg-md-primary"
                                    style={{ left: `${rangePct}%` }}
                                  />
                                </div>
                                <span>{Math.round(row.week52High!)}</span>
                              </div>
                            ) : (
                              <span className="text-md-on-surface-variant">—</span>
                            )}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-2 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onToggleWatchlist(row.symbol)}
                              className={`md-btn md-btn-with-icon md-state-layer !h-10 !px-4 ${
                                watched ? "md-btn-tonal" : "md-btn-outlined"
                              }`}
                            >
                              <M3Icon
                                name={watched ? "bookmark_added" : "bookmark_add"}
                                size={18}
                                filled={watched}
                              />
                              <span>{watched ? "Watching" : "Watch"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="md-body-small border-t border-md-outline-variant bg-md-surface-container-low px-4 py-3 text-md-on-surface-variant">
            Tap any row to inspect full quarterly activity, top holders, and
            insider filings. Teal % next to Current Price indicates trading
            below the quarter-end Hold Price.
          </div>
        </section>
      )}

      {/* View 2: High-Conviction Big Bets */}
      {activeTab === "big_bets" && (
        <section className="md-card-outlined overflow-hidden">
          {/* Mobile List Cards */}
          <ul className="divide-y divide-md-outline-variant m3md:hidden">
            {data.bigBets.map((bet, idx) => {
              const watched = watchedSymbols.has(bet.symbol);
              return (
                <li key={bet.symbol}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onInspectSymbol(bet.symbol)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onInspectSymbol(bet.symbol);
                      }
                    }}
                    className="md-state-layer flex cursor-pointer items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="md-label-small font-mono text-md-on-surface-variant">
                          #{idx + 1}
                        </span>
                        <span className="md-title-medium font-mono text-md-on-surface">
                          {bet.symbol}
                        </span>
                        <span className="md-body-small truncate text-md-on-surface-variant">
                          {bet.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-md-full bg-md-surface-container-highest">
                          <div
                            className="h-full rounded-md-full bg-md-tertiary"
                            style={{
                              width: `${Math.min(
                                100,
                                (bet.maxPortfolioPct / maxBigBetPct) * 100
                              )}%`,
                            }}
                          />
                        </div>
                        <span className="md-label-large font-mono text-md-on-surface tabular-nums">
                          {bet.maxPortfolioPct.toFixed(2)}%
                        </span>
                      </div>
                      <p className="md-label-small font-mono text-md-on-surface-variant">
                        Held by {bet.ownershipCount} superinvestors
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={
                        watched
                          ? `Remove ${bet.symbol} from watchlist`
                          : `Add ${bet.symbol} to watchlist`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(bet.symbol);
                      }}
                      className={`md-icon-btn ${watched ? "md-icon-btn-tonal" : ""}`}
                    >
                      <M3Icon
                        name={watched ? "bookmark_added" : "bookmark_add"}
                        size={24}
                        filled={watched}
                      />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Tablet/Desktop Table */}
          <div className="hidden overflow-x-auto m3md:block">
            <table className="w-full text-left">
              <thead>
                <tr className="md-label-medium border-b border-md-outline-variant text-md-on-surface-variant">
                  <th className="w-12 px-4 py-3 font-medium">#</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">
                    Max % of Single Portfolio
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    Superinvestor Owners
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    Watchlist
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant md-body-medium">
                {data.bigBets.map((bet, idx) => {
                  const watched = watchedSymbols.has(bet.symbol);
                  return (
                    <tr
                      key={bet.symbol}
                      onClick={() => onInspectSymbol(bet.symbol)}
                      className="cursor-pointer transition-colors hover:bg-md-surface-container-low"
                    >
                      <td className="px-4 py-3 font-mono md-body-small text-md-on-surface-variant tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-medium text-md-on-surface">
                          {bet.symbol}
                        </span>
                        <span className="ml-2 text-md-on-surface-variant">
                          {bet.name}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-40 overflow-hidden rounded-md-full bg-md-surface-container-highest m3lg:w-56">
                            <div
                              className="h-full rounded-md-full bg-md-tertiary"
                              style={{
                                width: `${Math.min(
                                  100,
                                  (bet.maxPortfolioPct / maxBigBetPct) * 100
                                )}%`,
                              }}
                            />
                          </div>
                          <span className="font-mono font-medium text-md-on-surface tabular-nums">
                            {bet.maxPortfolioPct.toFixed(2)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-md-on-surface tabular-nums">
                        {bet.ownershipCount} funds
                      </td>
                      <td
                        className="px-4 py-2 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(bet.symbol)}
                          className={`md-btn md-btn-with-icon md-state-layer !h-10 !px-4 ${
                            watched ? "md-btn-tonal" : "md-btn-outlined"
                          }`}
                        >
                          <M3Icon
                            name={watched ? "bookmark_added" : "bookmark_add"}
                            size={18}
                            filled={watched}
                          />
                          <span>{watched ? "Watching" : "Watch"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* View 3: Significant Insider Buys */}
      {activeTab === "insiders" && (
        <section className="md-card-outlined overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-container-low p-4">
            <p className="md-body-medium text-md-on-surface-variant">
              Showing{" "}
              <strong className="font-mono text-md-on-surface tabular-nums">
                {filteredInsiderBuys.length}
              </strong>{" "}
              significant insider purchase
              {filteredInsiderBuys.length !== 1 ? "s" : ""}
            </p>
            <div className="md-search-bar w-full m3md:w-64">
              <M3Icon
                name="search"
                size={20}
                className="text-md-on-surface-variant"
              />
              <input
                id="insider-search-input"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter symbol or company"
                className="md-body-medium w-full min-w-0 bg-transparent text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md-full text-md-on-surface-variant hover:bg-md-surface-container-highest"
                >
                  <M3Icon name="close" size={18} />
                </button>
              )}
            </div>
          </div>

          {filteredInsiderBuys.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
                <M3Icon name="search_off" size={48} />
              </div>
              <p className="md-title-medium text-md-on-surface">
                No insider buys match your search
              </p>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="md-btn md-btn-tonal md-state-layer mt-4"
              >
                Clear search
              </button>
            </div>
          ) : (
            <>
              {/* Mobile List Cards */}
              <ul className="divide-y divide-md-outline-variant m3md:hidden">
                {filteredInsiderBuys.map((buy, idx) => {
                  const watched = watchedSymbols.has(buy.symbol);
                  return (
                    <li key={`${buy.dateFiled}-${buy.symbol}-${idx}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onInspectSymbol(buy.symbol)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onInspectSymbol(buy.symbol);
                          }
                        }}
                        className="md-state-layer flex cursor-pointer items-center justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="md-title-medium font-mono text-md-on-surface">
                              {buy.symbol}
                            </span>
                            <span className="md-label-small rounded-md-sm bg-md-tertiary-container px-2 py-0.5 font-mono text-md-on-tertiary-container tabular-nums">
                              {formatCompactCurrency(buy.totalValue)}
                            </span>
                          </div>
                          <p className="md-body-small truncate text-md-on-surface-variant">
                            {buy.companyName}
                          </p>
                          <p className="md-label-small font-mono text-md-on-surface-variant tabular-nums">
                            {buy.dateFiled} · Price {formatCurrency(buy.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={
                            watched
                              ? `Remove ${buy.symbol} from watchlist`
                              : `Add ${buy.symbol} to watchlist`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(buy.symbol);
                          }}
                          className={`md-icon-btn ${watched ? "md-icon-btn-tonal" : ""}`}
                        >
                          <M3Icon
                            name={watched ? "bookmark_added" : "bookmark_add"}
                            size={24}
                            filled={watched}
                          />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Tablet/Desktop Table */}
              <div className="hidden overflow-x-auto m3md:block">
                <table className="w-full text-left">
                  <thead>
                    <tr className="md-label-medium border-b border-md-outline-variant text-md-on-surface-variant">
                      <th className="px-4 py-3 font-medium">Date Filed</th>
                      <th className="px-4 py-3 font-medium">Stock</th>
                      <th className="px-4 py-3 text-right font-medium">
                        Total Value
                      </th>
                      <th className="px-4 py-3 text-right font-medium">Price</th>
                      <th className="px-4 py-3 text-right font-medium">
                        Watchlist
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-md-outline-variant md-body-medium">
                    {filteredInsiderBuys.map((buy, idx) => {
                      const watched = watchedSymbols.has(buy.symbol);
                      return (
                        <tr
                          key={`${buy.dateFiled}-${buy.symbol}-${idx}`}
                          onClick={() => onInspectSymbol(buy.symbol)}
                          className="cursor-pointer transition-colors hover:bg-md-surface-container-low"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-mono md-body-small text-md-on-surface-variant tabular-nums">
                            {buy.dateFiled}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono font-medium text-md-on-surface">
                              {buy.symbol}
                            </span>
                            <span className="ml-2 text-md-on-surface-variant">
                              {buy.companyName}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium text-md-tertiary tabular-nums">
                            {formatCompactCurrency(buy.totalValue)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-md-on-surface tabular-nums">
                            {formatCurrency(buy.price)}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-2 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onToggleWatchlist(buy.symbol)}
                              className={`md-btn md-btn-with-icon md-state-layer !h-10 !px-4 ${
                                watched ? "md-btn-tonal" : "md-btn-outlined"
                              }`}
                            >
                              <M3Icon
                                name={watched ? "bookmark_added" : "bookmark_add"}
                                size={18}
                                filled={watched}
                              />
                              <span>{watched ? "Watching" : "Watch"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
