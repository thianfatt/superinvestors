"use client";

import type { NavDestination } from "./HeaderBar";
import { M3Icon } from "./M3Icon";

interface NavItemConfig {
  id: NavDestination;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: "watchlist", label: "Watchlist", icon: "bookmarks" },
  { id: "moves", label: "Moves", icon: "trending_up" },
  { id: "big_bets", label: "Big Bets", icon: "local_fire_department" },
  { id: "insiders", label: "Insiders", icon: "verified_user" },
];

interface AdaptiveNavProps {
  activeDestination: NavDestination;
  onSelectDestination: (dest: NavDestination) => void;
  unseenCount: number;
  watchlistCount: number;
  onOpenAddTicker: () => void;
  showMobileFab: boolean;
}

export function NavigationRail({
  activeDestination,
  onSelectDestination,
  unseenCount,
  onOpenAddTicker,
}: Omit<AdaptiveNavProps, "showMobileFab" | "watchlistCount">) {
  return (
    <aside
      aria-label="Primary navigation rail"
      className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col items-center border-r border-md-outline-variant bg-md-surface-container py-4 m3md:flex"
    >
      {/* Top Rail FAB */}
      <button
        id="rail-add-fab"
        type="button"
        onClick={onOpenAddTicker}
        aria-label="Add tickers to watchlist"
        title="Add tickers to watchlist"
        className="md-fab md-state-layer mb-6"
      >
        <M3Icon name="add" size={24} />
      </button>

      {/* Stacked Rail Destinations */}
      <nav aria-label="Primary views" className="flex w-full flex-col items-center gap-3">
        {NAV_ITEMS.map((item) => {
          const active = activeDestination === item.id;
          const badge = item.id === "watchlist" && unseenCount > 0 ? unseenCount : 0;

          return (
            <button
              key={item.id}
              id={`nav-${item.id}-btn`}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onSelectDestination(item.id)}
              className="group flex min-h-[56px] w-full flex-col items-center justify-center gap-1 px-1 focus-visible:outline-2"
            >
              <span className="relative inline-flex items-center justify-center">
                <span
                  className={`md-state-layer flex h-8 w-14 items-center justify-center rounded-md-full transition-colors duration-150 ${
                    active
                      ? "bg-md-secondary-container text-md-on-secondary-container"
                      : "text-md-on-surface-variant group-hover:bg-md-surface-container-highest"
                  }`}
                >
                  <M3Icon name={item.icon} size={24} filled={active} />
                </span>
                {badge > 0 && (
                  <span
                    className="md-label-small pointer-events-none absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-md-full bg-md-error px-1 text-md-on-error tabular-nums"
                    title={`${badge} unseen quarter update${badge > 1 ? "s" : ""}`}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </span>
              <span
                className={`md-label-medium truncate max-w-[72px] ${
                  active ? "text-md-on-surface" : "text-md-on-surface-variant"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

export function BottomNavigationBar({
  activeDestination,
  onSelectDestination,
  unseenCount,
  onOpenAddTicker,
  showMobileFab,
}: Omit<AdaptiveNavProps, "watchlistCount">) {
  return (
    <>
      {/* Mobile FAB positioned 16px above Bottom Navigation Bar */}
      {showMobileFab && (
        <button
          id="mobile-add-fab"
          type="button"
          onClick={onOpenAddTicker}
          aria-label="Add tickers to watchlist"
          title="Add tickers to watchlist"
          className="md-fab md-state-layer fixed right-4 z-30 m3md:hidden"
          style={{ bottom: "calc(96px + env(safe-area-inset-bottom, 0px))" }}
        >
          <M3Icon name="add" size={24} />
        </button>
      )}

      {/* Bottom Navigation Bar (<600px) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-md-outline-variant bg-md-surface-container m3md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="grid h-20 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const active = activeDestination === item.id;
            const badge = item.id === "watchlist" && unseenCount > 0 ? unseenCount : 0;

            return (
              <button
                key={item.id}
                id={`nav-${item.id}-btn-mobile`}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectDestination(item.id)}
                className="flex h-full min-h-[48px] flex-col items-center justify-center gap-1 px-1 focus-visible:outline-2"
              >
                <span
                  className={`relative flex h-8 w-16 items-center justify-center rounded-md-full transition-colors duration-150 ${
                    active
                      ? "bg-md-secondary-container text-md-on-secondary-container"
                      : "text-md-on-surface-variant"
                  }`}
                >
                  <M3Icon name={item.icon} size={24} filled={active} />
                  {badge > 0 && (
                    <span
                      className="md-label-small absolute right-2 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-md-full bg-md-error px-1 text-md-on-error tabular-nums"
                      aria-label={`${badge} unseen updates`}
                    >
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </span>
                <span
                  className={`md-label-medium truncate ${
                    active ? "text-md-on-surface" : "text-md-on-surface-variant"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
