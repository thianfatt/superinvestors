"use client";

import { M3Icon } from "./M3Icon";

export type NavDestination = "watchlist" | "moves" | "big_bets" | "insiders";

interface HeaderBarProps {
  activeDestination: NavDestination;
  mobileDetailSymbol: string | null;
  onBackMobile: () => void;
  onGoHome: () => void;
  latestQuarter: string | null;
  superinvestorCount: number;
  filterNoise: boolean;
  onToggleFilterNoise: () => void;
  resolvedTheme: "light" | "dark";
  onToggleTheme: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  scrolled: boolean;
}

const DESTINATION_TITLES: Record<NavDestination, string> = {
  watchlist: "Superinvestors",
  moves: "Top Moves",
  big_bets: "Big Bets",
  insiders: "Insider Buys",
};

export function HeaderBar({
  activeDestination,
  mobileDetailSymbol,
  onBackMobile,
  onGoHome,
  latestQuarter,
  superinvestorCount,
  filterNoise,
  onToggleFilterNoise,
  resolvedTheme,
  onToggleTheme,
  isRefreshing,
  onRefresh,
  scrolled,
}: HeaderBarProps) {
  const showBack = Boolean(mobileDetailSymbol && activeDestination === "watchlist");
  const title = showBack
    ? mobileDetailSymbol!
    : DESTINATION_TITLES[activeDestination];

  return (
    <header
      className={`sticky top-0 z-20 h-16 shrink-0 transition-colors duration-200 ${
        scrolled
          ? "bg-md-surface-container shadow-md-1"
          : "bg-md-surface"
      }`}
    >
      <div className="mx-auto flex h-full w-full max-w-[1200px] items-center justify-between gap-2 pl-4 pr-1 m3md:px-6">
        {/* Leading slot + Title */}
        <div className="flex min-w-0 flex-1 items-center gap-2 m3md:gap-3">
          {showBack ? (
            <>
              <button
                id="mobile-top-back-btn"
                type="button"
                onClick={onBackMobile}
                aria-label="Back to watchlist"
                className="md-icon-btn -ml-3 m3lg:hidden"
              >
                <M3Icon name="arrow_back" size={24} />
              </button>
              <span className="md-title-large truncate text-md-on-surface">
                {title}
              </span>
            </>
          ) : (
            <button
              id="brand-home-btn"
              type="button"
              onClick={onGoHome}
              aria-label="Superinvestors home"
              className="inline-flex min-h-[48px] min-w-0 items-center gap-3 rounded-md-md text-left focus-visible:outline-2"
            >
              <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-md-md bg-md-primary-container text-md-on-primary-container m3md:inline-flex">
                <M3Icon name="monitoring" size={24} filled />
              </span>
              <span className="md-title-large truncate text-md-on-surface">
                {title}
              </span>
            </button>
          )}

          {latestQuarter && !showBack && (
            <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-md-sm bg-md-surface-container-high px-2.5 py-1 md-label-medium text-md-on-surface-variant m3lg:inline-flex tabular-nums">
              <M3Icon name="event_note" size={16} />
              <span>{latestQuarter}</span>
              <span aria-hidden="true">·</span>
              <span>{superinvestorCount} funds</span>
            </span>
          )}
        </div>

        {/* Trailing Actions (up to 3 M3 controls) */}
        <div className="flex shrink-0 items-center gap-0 m3md:gap-1">
          {/* Noise Filter — Chip on >=600px, Icon Button on <600px */}
          <button
            id="toggle-noise-filter-btn"
            type="button"
            onClick={onToggleFilterNoise}
            aria-pressed={filterNoise}
            title="When enabled, ignores trivial rebalancing moves (<5% share change or <0.05% portfolio impact) from net smart-money signals."
            className={`hidden m3md:inline-flex md-chip md-state-layer ${
              filterNoise ? "md-chip-selected" : ""
            }`}
          >
            <M3Icon
              name={filterNoise ? "check" : "filter_list"}
              size={18}
            />
            <span>{filterNoise ? "Material only" : "All moves"}</span>
          </button>

          <button
            id="toggle-noise-filter-btn-mobile"
            type="button"
            onClick={onToggleFilterNoise}
            aria-pressed={filterNoise}
            aria-label={
              filterNoise
                ? "Material moves filter on. Tap to show all moves."
                : "Showing all moves. Tap to filter trivial noise."
            }
            title={filterNoise ? "Material only" : "All raw moves"}
            className={`md-icon-btn m3md:hidden ${
              filterNoise ? "md-icon-btn-tonal" : ""
            }`}
          >
            <M3Icon name="filter_alt" size={24} filled={filterNoise} />
          </button>

          {/* Refresh / Sync */}
          <button
            id="global-refresh-btn"
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Sync and refresh data"
            title="Sync or reload latest Dataroma snapshot"
            className="md-icon-btn"
          >
            <M3Icon
              name="sync"
              size={24}
              className={isRefreshing ? "animate-spin" : ""}
            />
          </button>

          {/* Theme Toggle */}
          <button
            id="theme-toggle-btn"
            type="button"
            onClick={onToggleTheme}
            aria-label={
              resolvedTheme === "light"
                ? "Switch to dark theme"
                : "Switch to light theme"
            }
            title={
              resolvedTheme === "light"
                ? "Switch to dark theme"
                : "Switch to light theme"
            }
            className="md-icon-btn"
          >
            <M3Icon
              name={resolvedTheme === "light" ? "dark_mode" : "light_mode"}
              size={24}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
