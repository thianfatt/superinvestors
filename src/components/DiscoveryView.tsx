"use client";

import { useMemo, useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  Flame,
  Search,
  TrendingDown,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { formatCompactCurrency, formatCurrency } from "@/lib/signals";
import type { DiscoveryData } from "@/lib/types";

interface DiscoveryViewProps {
  data: DiscoveryData | null;
  isLoading: boolean;
  error: string | null;
  watchedSymbols: Set<string>;
  onToggleWatchlist: (symbol: string) => void;
  onInspectSymbol: (symbol: string) => void;
  onRetry: () => void;
}

type DiscoveryTab = "moves" | "big_bets" | "insiders";

export function DiscoveryView({
  data,
  isLoading,
  error,
  watchedSymbols,
  onToggleWatchlist,
  onInspectSymbol,
  onRetry,
}: DiscoveryViewProps) {
  const [subTab, setSubTab] = useState<DiscoveryTab>("moves");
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

  if (isLoading && !data) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-5 p-4 lg:p-6">
        <div className="h-10 w-72 animate-pulse rounded bg-hairline" />
        <div className="h-12 w-full animate-pulse rounded-lg bg-hairline" />
        <div className="h-[460px] w-full animate-pulse rounded-lg border border-hairline bg-surface" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-[1360px] p-6">
        <div className="rounded-lg border border-[color:var(--color-bear-border)] bg-bear-bg p-6">
          <p className="font-serif text-lg font-semibold text-bear">
            Unable to load discovery feed
          </p>
          <p className="mt-1 text-sm text-ink/80">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:opacity-90"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="animate-panel-in mx-auto max-w-[1360px] space-y-5 p-4 lg:p-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Smart Money Discovery
          </h1>
          <p className="mt-1 text-sm text-muted">
            Market-wide consensus buys, sells, high-conviction bets, and
            real-time insider purchases across {data.superinvestorCount}{" "}
            superinvestors ({data.latestQuarter}).
          </p>
        </div>

        {/* Sub-tab bar */}
        <div className="inline-flex rounded-md border border-hairline bg-surface p-0.5 text-xs">
          <button
            id="discovery-tab-moves"
            type="button"
            onClick={() => setSubTab("moves")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "moves"
                ? "bg-ink text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Top Buys & Sells
          </button>
          <button
            id="discovery-tab-bigbets"
            type="button"
            onClick={() => setSubTab("big_bets")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "big_bets"
                ? "bg-ink text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Big Bets
          </button>
          <button
            id="discovery-tab-insiders"
            type="button"
            onClick={() => setSubTab("insiders")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "insiders"
                ? "bg-ink text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Insider Buys
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Top Buys & Sells */}
      {subTab === "moves" && activeMoveSet && (
        <section className="rounded-lg border border-hairline bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-paper/60 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Direction */}
              <div className="inline-flex rounded border border-hairline bg-surface p-0.5 text-xs">
                <button
                  id="disc-dir-buys"
                  type="button"
                  onClick={() => setDirection("buys")}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                    direction === "buys"
                      ? "bg-bull text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  Top Buys
                </button>
                <button
                  id="disc-dir-sells"
                  type="button"
                  onClick={() => setDirection("sells")}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                    direction === "sells"
                      ? "bg-bear text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <TrendingDown className="h-3.5 w-3.5" />
                  Top Sells
                </button>
              </div>

              {/* Timeframe */}
              <div className="inline-flex rounded border border-hairline bg-surface p-0.5 text-xs">
                <button
                  id="disc-time-q"
                  type="button"
                  onClick={() => setTimeframe("quarter")}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    timeframe === "quarter"
                      ? "bg-ink text-paper"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Last Quarter
                </button>
                <button
                  id="disc-time-h"
                  type="button"
                  onClick={() => setTimeframe("half")}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    timeframe === "half"
                      ? "bg-ink text-paper"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Last 2 Quarters
                </button>
              </div>

              {/* Ranking */}
              <div className="inline-flex rounded border border-hairline bg-surface p-0.5 text-xs">
                <button
                  id="disc-rank-count"
                  type="button"
                  onClick={() => setRankBy("count")}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    rankBy === "count"
                      ? "bg-ink text-paper"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  By Fund Count
                </button>
                <button
                  id="disc-rank-pct"
                  type="button"
                  onClick={() => setRankBy("pct")}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    rankBy === "pct"
                      ? "bg-ink text-paper"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  By Portfolio %
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-muted md:inline tabular-nums">
                {activeMoveSet.period} ·{" "}
                <strong className="font-mono text-ink">
                  {activeMoveSet.totalReported.toLocaleString()}
                </strong>{" "}
                total moves
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                <input
                  id="discovery-search-input"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter symbol or name"
                  className="w-44 rounded border border-hairline bg-surface py-1 pl-7 pr-6 text-xs text-ink placeholder:text-faint focus:border-faint focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-faint">
                  <th className="w-12 px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Stock</th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    {direction === "buys" ? "Buys" : "Sells"}
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    % Portfolios
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Hold Price
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Current Price
                  </th>
                  <th className="hidden px-4 py-2.5 font-medium lg:table-cell">
                    52W Range
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Watchlist
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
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
                      className="cursor-pointer transition-colors hover:bg-paper"
                    >
                      <td className="px-4 py-2.5 font-mono text-faint tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-ink">
                            {row.symbol}
                          </span>
                          <span className="truncate max-w-[240px] text-muted">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                        <span
                          className={
                            direction === "buys" ? "text-bull" : "text-bear"
                          }
                        >
                          {row.count}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-ink tabular-nums">
                        {row.portfolioPct.toFixed(3)}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                        {formatCurrency(row.holdPrice)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                        <span className="font-medium text-ink">
                          {formatCurrency(row.currentPrice)}
                        </span>
                        {deltaPct != null && (
                          <span
                            className={`ml-1.5 text-[10.5px] ${
                              deltaPct < 0 ? "text-bull" : "text-muted"
                            }`}
                            title="Current price compared to quarter-end Hold Price (negative = cheaper than quarter-end price)"
                          >
                            {deltaPct > 0 ? "+" : ""}
                            {deltaPct.toFixed(1)}%
                          </span>
                        )}
                      </td>
                      <td className="hidden px-4 py-2.5 lg:table-cell">
                        {rangePct != null ? (
                          <div className="flex w-32 items-center gap-1.5 font-mono text-[10px] text-faint tabular-nums">
                            <span>{Math.round(row.week52Low!)}</span>
                            <div className="relative h-1.5 flex-1 rounded-full bg-hairline">
                              <span
                                className="absolute top-1/2 h-2.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-ink"
                                style={{ left: `${rangePct}%` }}
                              />
                            </div>
                            <span>{Math.round(row.week52High!)}</span>
                          </div>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(row.symbol)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                            watched
                              ? "border-[color:var(--color-bull-border)] bg-bull-bg text-bull"
                              : "border-hairline bg-surface text-ink hover:border-ink"
                          }`}
                        >
                          {watched ? (
                            <>
                              <BookmarkCheck className="h-3 w-3" />
                              Watching
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
                              Watch
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-hairline px-4 py-2 text-[11px] text-faint">
            Click any row to inspect full quarterly activity, top holders, and
            insider filings. Green % next to Current Price indicates trading
            below the quarter-end Hold Price.
          </div>
        </section>
      )}

      {/* Sub-tab 2: High-Conviction Big Bets */}
      {subTab === "big_bets" && (
        <section className="rounded-lg border border-hairline bg-surface">
          <div className="border-b border-hairline bg-paper/60 px-4 py-3">
            <h2 className="font-serif text-base font-semibold text-ink">
              High-Conviction &ldquo;Big Bets&rdquo;
            </h2>
            <p className="text-xs text-muted">
              Stocks held by at least 2 superinvestors representing the largest
              single-portfolio concentration.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-faint">
                  <th className="w-12 px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Stock</th>
                  <th className="px-4 py-2.5 font-medium">
                    Max % of Single Portfolio
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Superinvestor Owners
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Watchlist
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data.bigBets.map((bet, idx) => {
                  const watched = watchedSymbols.has(bet.symbol);
                  return (
                    <tr
                      key={bet.symbol}
                      onClick={() => onInspectSymbol(bet.symbol)}
                      className="cursor-pointer transition-colors hover:bg-paper"
                    >
                      <td className="px-4 py-3 font-mono text-faint tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-ink">
                          {bet.symbol}
                        </span>
                        <span className="ml-2 text-muted">{bet.name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-40 overflow-hidden rounded-full bg-hairline sm:w-56">
                            <div
                              className="h-full rounded-full bg-bull"
                              style={{
                                width: `${Math.min(
                                  100,
                                  (bet.maxPortfolioPct / maxBigBetPct) * 100
                                )}%`,
                              }}
                            />
                          </div>
                          <span className="font-mono font-semibold text-ink tabular-nums">
                            {bet.maxPortfolioPct.toFixed(2)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-ink tabular-nums">
                        {bet.ownershipCount} funds
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(bet.symbol)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                            watched
                              ? "border-[color:var(--color-bull-border)] bg-bull-bg text-bull"
                              : "border-hairline bg-surface text-ink hover:border-ink"
                          }`}
                        >
                          {watched ? (
                            <>
                              <BookmarkCheck className="h-3 w-3" />
                              Watching
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
                              Watch
                            </>
                          )}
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

      {/* Sub-tab 3: Real-time Significant Insider Buys */}
      {subTab === "insiders" && (
        <section className="rounded-lg border border-hairline bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-paper/60 px-4 py-3">
            <div>
              <h2 className="font-serif text-base font-semibold text-ink">
                Recent Significant Insider Buys
              </h2>
              <p className="text-xs text-muted">
                Real-time open-market common equity purchases of $50,000+ by
                insiders at superinvestor-owned companies.
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input
                id="insider-search-input"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter symbol or company"
                className="w-48 rounded border border-hairline bg-surface py-1 pl-7 pr-6 text-xs text-ink placeholder:text-faint focus:border-faint focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-faint">
                  <th className="px-4 py-2.5 font-medium">Date Filed</th>
                  <th className="px-4 py-2.5 font-medium">Stock</th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Total Value
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">Price</th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    Watchlist
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filteredInsiderBuys.map((buy, idx) => {
                  const watched = watchedSymbols.has(buy.symbol);
                  return (
                    <tr
                      key={`${buy.dateFiled}-${buy.symbol}-${idx}`}
                      onClick={() => onInspectSymbol(buy.symbol)}
                      className="cursor-pointer transition-colors hover:bg-paper"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-muted tabular-nums">
                        {buy.dateFiled}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-mono font-semibold text-ink">
                          {buy.symbol}
                        </span>
                        <span className="ml-2 text-muted">
                          {buy.companyName}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-bull tabular-nums">
                        {formatCompactCurrency(buy.totalValue)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-ink tabular-nums">
                        {formatCurrency(buy.price)}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(buy.symbol)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                            watched
                              ? "border-[color:var(--color-bull-border)] bg-bull-bg text-bull"
                              : "border-hairline bg-surface text-ink hover:border-ink"
                          }`}
                        >
                          {watched ? (
                            <>
                              <BookmarkCheck className="h-3 w-3" />
                              Watching
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
                              Watch
                            </>
                          )}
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
    </div>
  );
}
