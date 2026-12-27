"use client";

import {
  Compass,
  Filter,
  ListChecks,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";

interface HeaderBarProps {
  activeView: "watchlist" | "discovery";
  onChangeView: (view: "watchlist" | "discovery") => void;
  latestQuarter: string | null;
  superinvestorCount: number;
  watchlistCount: number;
  unseenCount: number;
  filterNoise: boolean;
  onToggleFilterNoise: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function HeaderBar({
  activeView,
  onChangeView,
  latestQuarter,
  superinvestorCount,
  watchlistCount,
  unseenCount,
  filterNoise,
  onToggleFilterNoise,
  theme,
  onToggleTheme,
  isRefreshing,
  onRefresh,
}: HeaderBarProps) {
  const renderNavTabs = (idSuffix: string) => (
    <nav
      aria-label="Primary views"
      className="grid w-full grid-cols-2 items-center gap-1 rounded-md border border-hairline bg-paper p-0.5 md:flex md:w-auto"
    >
      <button
        id={`nav-watchlist-btn${idSuffix}`}
        type="button"
        onClick={() => onChangeView("watchlist")}
        className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors md:py-1 ${
          activeView === "watchlist"
            ? "bg-surface text-ink shadow-sm"
            : "text-muted hover:text-ink"
        }`}
      >
        <ListChecks className="h-3.5 w-3.5 shrink-0" />
        <span>Watchlist</span>
        <span className="font-mono text-[11px] text-faint tabular-nums">
          {watchlistCount}
        </span>
        {unseenCount > 0 && (
          <span
            className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-bull px-1 font-mono text-[10px] font-semibold text-white tabular-nums"
            title={`${unseenCount} watched stock${unseenCount > 1 ? "s have" : " has"} unseen moves`}
          >
            {unseenCount}
          </span>
        )}
      </button>
      <button
        id={`nav-discovery-btn${idSuffix}`}
        type="button"
        onClick={() => onChangeView("discovery")}
        className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors md:py-1 ${
          activeView === "discovery"
            ? "bg-surface text-ink shadow-sm"
            : "text-muted hover:text-ink"
        }`}
      >
        <Compass className="h-3.5 w-3.5 shrink-0" />
        <span>Discovery</span>
      </button>
    </nav>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1600px] px-4 lg:px-6">
        <div className="flex h-14 items-center justify-between gap-3">
          {/* Brand + Filing Meta */}
          <div className="flex shrink-0 items-center gap-3.5">
            <button
              id="brand-home-btn"
              type="button"
              onClick={() => onChangeView("watchlist")}
              className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left focus:outline-none"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect
                  x="1"
                  y="1"
                  width="22"
                  height="22"
                  rx="4"
                  className="fill-ink"
                />
                <rect x="6" y="13" width="3" height="6" rx="0.5" fill="#10B981" />
                <rect x="10.5" y="9" width="3" height="10" rx="0.5" fill="#10B981" />
                <rect x="15" y="6" width="3" height="13" rx="0.5" fill="#FAF9F6" />
              </svg>
              <span className="font-serif text-lg font-semibold tracking-tight text-ink">
                Superinvestors
              </span>
            </button>

            {latestQuarter && (
              <span className="hidden items-center gap-1.5 whitespace-nowrap border-l border-hairline pl-3.5 text-xs text-muted xl:inline-flex tabular-nums">
                <span className="font-mono font-medium text-ink">
                  {latestQuarter}
                </span>
                <span aria-hidden="true">·</span>
                <span>{superinvestorCount} funds</span>
              </span>
            )}
          </div>

          {/* Desktop / Tablet Navigation Tabs */}
          <div className="hidden shrink-0 md:block">{renderNavTabs("")}</div>

          {/* Global Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              id="toggle-noise-filter-btn"
              type="button"
              onClick={onToggleFilterNoise}
              title="When enabled, ignores trivial rebalancing moves (<5% share change or <0.05% portfolio impact) from net smart-money signals."
              aria-pressed={filterNoise}
              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors ${
                filterNoise
                  ? "border-[color:var(--color-bull-border)] bg-bull-bg text-bull"
                  : "border-hairline bg-surface text-muted hover:text-ink"
              }`}
            >
              <Filter className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {filterNoise ? "Material only" : "All raw moves"}
              </span>
            </button>

            <button
              id="global-refresh-btn"
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh live data from Dataroma"
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:border-faint hover:text-ink disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden xl:inline">Refresh</span>
            </button>

            <button
              id="theme-toggle-btn"
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === "light" ? "Switch to dark mode" : "Switch to light mode"
              }
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-hairline bg-surface text-muted transition-colors hover:border-faint hover:text-ink"
            >
              {theme === "light" ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Sun className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Narrow-viewport Navigation Row */}
        <div className="pb-2.5 md:hidden">{renderNavTabs("-mobile")}</div>
      </div>
    </header>
  );
}
