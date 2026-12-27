"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BASE_PATH,
  fetchDiscoverySnapshot,
  fetchSnapshotIndex,
  fetchStockSnapshot,
} from "@/lib/dataClient";
import {
  createStarterWatchlist,
  DEFAULT_PREFS,
  exportWatchlistCSV,
  exportWatchlistJSON,
  importWatchlistText,
  loadPrefs,
  loadSeenQuarters,
  loadWatchlist,
  parseTickerInput,
  savePrefs,
  saveSeenQuarters,
  saveWatchlist,
} from "@/lib/storage";
import type {
  DiscoveryData,
  SortOption,
  StockData,
  UserPrefs,
  WatchlistItem,
} from "@/lib/types";
import { BottomNavigationBar, NavigationRail } from "./AdaptiveNav";
import { AddTickerModal } from "./AddTickerModal";
import { DiscoveryView, type DiscoveryTab } from "./DiscoveryView";
import { HeaderBar, type NavDestination } from "./HeaderBar";
import { M3Icon } from "./M3Icon";
import { RefreshModal } from "./RefreshModal";
import { StockDetailPanel } from "./StockDetailPanel";
import { WatchlistSidebar } from "./WatchlistSidebar";

interface SnackbarMessage {
  id: number;
  message: string;
  tone: "default" | "error";
}

const THEME_STORAGE_KEY = "md-theme";

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function AppShell() {
  const [hydrated, setHydrated] = useState(false);
  const [activeDestination, setActiveDestination] =
    useState<NavDestination>("watchlist");
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [stocks, setStocks] = useState<Record<string, StockData>>({});
  const [fullLoaded, setFullLoaded] = useState<Set<string>>(new Set());
  const [availableSymbols, setAvailableSymbols] = useState<Set<string>>(new Set());
  const [symbolErrors, setSymbolErrors] = useState<Record<string, string>>({});
  const [loadingSymbols, setLoadingSymbols] = useState<Set<string>>(new Set());
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [latestQuarter, setLatestQuarter] = useState<string | null>(null);
  const [superinvestorCount, setSuperinvestorCount] = useState<number>(83);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [indexLoaded, setIndexLoaded] = useState(false);

  const [seenQuarters, setSeenQuarters] = useState<Record<string, string>>({});
  const [prefs, setPrefs] = useState<UserPrefs>(DEFAULT_PREFS);
  const [explicitTheme, setExplicitTheme] = useState<"light" | "dark" | null>(null);
  const [systemTheme, setSystemTheme] = useState<"light" | "dark">("light");
  const [scrolled, setScrolled] = useState(false);

  // Discovery state + inspection sheet
  const [discovery, setDiscovery] = useState<DiscoveryData | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [drawerSymbol, setDrawerSymbol] = useState<string | null>(null);

  const [refreshModalOpen, setRefreshModalOpen] = useState(false);
  const [addTickerModalOpen, setAddTickerModalOpen] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [snackbars, setSnackbars] = useState<SnackbarMessage[]>([]);
  const snackbarIdRef = useRef(1);

  const resolvedTheme: "light" | "dark" = explicitTheme ?? systemTheme;

  const pushSnackbar = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      const id = snackbarIdRef.current++;
      setSnackbars((prev) => [...prev.slice(-1), { id, message, tone }]);
      setTimeout(() => {
        setSnackbars((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Register PWA service worker for Android installability
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const swUrl = `${BASE_PATH}/sw.js`;
    const scope = `${BASE_PATH}/`;
    navigator.serviceWorker.register(swUrl, { scope }).catch(() => {
      // Ignore SW registration failures in non-HTTPS/restricted contexts
    });
  }, []);

  // Hydrate localStorage & system color scheme once on mount
  useEffect(() => {
    const storedItems = loadWatchlist();
    const storedSeen = loadSeenQuarters();
    const storedPrefs = loadPrefs();
    setItems(storedItems);
    setSeenQuarters(storedSeen);
    setPrefs(storedPrefs);
    if (storedItems.length > 0) {
      setSelectedSymbol(storedItems[0].symbol);
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemTheme(mq.matches ? "dark" : "light");
    const onSystemChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onSystemChange);

    try {
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (storedTheme === "light" || storedTheme === "dark") {
        setExplicitTheme(storedTheme);
      } else {
        const rawPrefs = window.localStorage.getItem("sm_prefs_v1");
        if (rawPrefs) {
          const parsed = JSON.parse(rawPrefs) as Partial<UserPrefs>;
          if (parsed.theme === "light" || parsed.theme === "dark") {
            setExplicitTheme(parsed.theme);
          }
        }
      }
    } catch {
      // ignore
    }

    setHydrated(true);
    return () => mq.removeEventListener("change", onSystemChange);
  }, []);

  // Apply explicit M3 data-theme override on <html> and persist preferences
  useEffect(() => {
    const root = document.documentElement;
    if (explicitTheme) {
      root.setAttribute("data-theme", explicitTheme);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, explicitTheme);
      } catch {
        // ignore
      }
    } else {
      root.removeAttribute("data-theme");
    }
    if (hydrated) {
      savePrefs({ ...prefs, theme: resolvedTheme });
    }
  }, [explicitTheme, resolvedTheme, prefs, hydrated]);

  // Track window scroll for Top App Bar tonal transition
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Persist watchlist & seen quarters
  useEffect(() => {
    if (hydrated) saveWatchlist(items);
  }, [items, hydrated]);

  useEffect(() => {
    if (hydrated) saveSeenQuarters(seenQuarters);
  }, [seenQuarters, hydrated]);

  const handleToggleTheme = useCallback(() => {
    const next: "light" | "dark" = resolvedTheme === "light" ? "dark" : "light";
    setExplicitTheme(next);
    setPrefs((p) => ({ ...p, theme: next }));
  }, [resolvedTheme]);

  const loadSingleStock = useCallback(
    async (symbol: string, bustCache = false) => {
      const sym = symbol.toUpperCase();
      setLoadingSymbols((prev) => new Set(prev).add(sym));
      setSymbolErrors((prev) => {
        const next = { ...prev };
        delete next[sym];
        return next;
      });

      try {
        const { stock, missing } = await fetchStockSnapshot(sym, bustCache);
        if (missing || !stock) {
          setAvailableSymbols((prev) => {
            const next = new Set(prev);
            next.delete(sym);
            return next;
          });
          return;
        }
        setStocks((prev) => ({ ...prev, [sym]: stock }));
        setFullLoaded((prev) => new Set(prev).add(sym));
        setAvailableSymbols((prev) => new Set(prev).add(sym));
        if (stock.latestQuarter && !latestQuarter) {
          setLatestQuarter(stock.latestQuarter);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unable to load ticker snapshot.";
        setSymbolErrors((prev) => ({ ...prev, [sym]: message }));
      } finally {
        setLoadingSymbols((prev) => {
          const next = new Set(prev);
          next.delete(sym);
          return next;
        });
      }
    },
    [latestQuarter]
  );

  const loadSnapshotIndex = useCallback(
    async (bustCache = false) => {
      if (bustCache) setIsReloading(true);
      try {
        const idx = await fetchSnapshotIndex(bustCache);
        setLatestQuarter(idx.latestQuarter);
        setSuperinvestorCount(idx.superinvestorCount);
        setSyncedAt(idx.syncedAt);
        setAvailableSymbols(new Set(idx.availableSymbols));
        setIndexLoaded(true);

        // Populate sidebar summaries (preserving already-loaded full stock records unless cache-busting)
        setStocks((prev) => {
          if (bustCache) return { ...idx.summaries };
          const next: Record<string, StockData> = { ...idx.summaries };
          for (const sym of Object.keys(prev)) {
            if (prev[sym]?.holders.length > 0 || prev[sym]?.activities.length > 0) {
              next[sym] = prev[sym];
            }
          }
          return next;
        });
        if (bustCache) {
          setFullLoaded(new Set());
        }
        return idx;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unable to load snapshot.";
        pushSnackbar(msg, "error");
        return null;
      } finally {
        if (bustCache) setIsReloading(false);
      }
    },
    [pushSnackbar]
  );

  const loadDiscovery = useCallback(async (bustCache = false) => {
    setDiscoveryLoading(true);
    setDiscoveryError(null);
    try {
      const data = await fetchDiscoverySnapshot(bustCache);
      setDiscovery(data);
      if (data.latestQuarter) setLatestQuarter(data.latestQuarter);
      if (data.superinvestorCount) setSuperinvestorCount(data.superinvestorCount);
      if (data.fetchedAt) setSyncedAt(data.fetchedAt);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load discovery snapshot.";
      setDiscoveryError(message);
    } finally {
      setDiscoveryLoading(false);
    }
  }, []);

  // Load index on mount
  const initIndexRef = useRef(false);
  useEffect(() => {
    if (!hydrated || initIndexRef.current) return;
    initIndexRef.current = true;
    loadSnapshotIndex(false);
  }, [hydrated, loadSnapshotIndex]);

  // Load full stock JSON when selectedSymbol changes and isn't fully loaded yet
  useEffect(() => {
    if (!hydrated || !selectedSymbol || !indexLoaded) return;
    if (fullLoaded.has(selectedSymbol)) return;
    if (!availableSymbols.has(selectedSymbol)) return;
    if (loadingSymbols.has(selectedSymbol)) return;
    loadSingleStock(selectedSymbol, false);
  }, [
    hydrated,
    selectedSymbol,
    indexLoaded,
    fullLoaded,
    availableSymbols,
    loadingSymbols,
    loadSingleStock,
  ]);

  // Lazy-load discovery when navigating to Moves, Big Bets, or Insiders
  useEffect(() => {
    if (
      activeDestination !== "watchlist" &&
      !discovery &&
      !discoveryLoading &&
      !discoveryError
    ) {
      loadDiscovery(false);
    }
  }, [activeDestination, discovery, discoveryLoading, discoveryError, loadDiscovery]);

  const handleReloadAllSnapshots = useCallback(async () => {
    const idx = await loadSnapshotIndex(true);
    if (!idx) return;
    const avail = new Set(idx.availableSymbols);
    const promises: Promise<unknown>[] = [];
    if (selectedSymbol && avail.has(selectedSymbol)) {
      promises.push(loadSingleStock(selectedSymbol, true));
    }
    if (drawerSymbol && avail.has(drawerSymbol)) {
      promises.push(loadSingleStock(drawerSymbol, true));
    }
    if (discovery || activeDestination !== "watchlist") {
      promises.push(loadDiscovery(true));
    }
    await Promise.all(promises);
    pushSnackbar("Reloaded latest published snapshot.");
  }, [
    loadSnapshotIndex,
    selectedSymbol,
    drawerSymbol,
    discovery,
    activeDestination,
    loadSingleStock,
    loadDiscovery,
    pushSnackbar,
  ]);

  // Mark a stock's latest quarter seen explicitly when clicked by user
  const markSymbolSeen = useCallback(
    (symbol: string) => {
      const st = stocks[symbol];
      if (!st?.tracked || !st.latestActiveQuarter) return;
      setSeenQuarters((prev) => {
        if (prev[symbol] === st.latestActiveQuarter) return prev;
        return { ...prev, [symbol]: st.latestActiveQuarter! };
      });
    },
    [stocks]
  );

  const handleSelectSymbol = useCallback(
    (symbol: string) => {
      setSelectedSymbol(symbol);
      setMobileDetailOpen(true);
      markSymbolSeen(symbol);
      if (
        availableSymbols.has(symbol) &&
        !fullLoaded.has(symbol) &&
        !loadingSymbols.has(symbol)
      ) {
        loadSingleStock(symbol, false);
      }
    },
    [availableSymbols, fullLoaded, loadingSymbols, loadSingleStock, markSymbolSeen]
  );

  const handleMarkAllSeen = useCallback(() => {
    if (!latestQuarter) return;
    setSeenQuarters((prev) => {
      const next = { ...prev };
      for (const item of items) {
        const st = stocks[item.symbol];
        if (st?.tracked && st.latestActiveQuarter === latestQuarter) {
          next[item.symbol] = latestQuarter;
        }
      }
      return next;
    });
    pushSnackbar(`Marked all ${latestQuarter} moves as seen.`);
  }, [items, stocks, latestQuarter, pushSnackbar]);

  const watchedSymbols = useMemo(
    () => new Set(items.map((i) => i.symbol)),
    [items]
  );

  const missingSymbols = useMemo(() => {
    if (!indexLoaded) return new Set<string>();
    const missing = new Set<string>();
    for (const item of items) {
      if (!availableSymbols.has(item.symbol)) {
        missing.add(item.symbol);
      }
    }
    return missing;
  }, [items, indexLoaded, availableSymbols]);

  const unseenCount = useMemo(() => {
    if (!latestQuarter) return 0;
    return items.filter((item) => {
      const st = stocks[item.symbol];
      if (!st?.tracked) return false;
      return (
        st.latestActiveQuarter === latestQuarter &&
        seenQuarters[item.symbol] !== latestQuarter
      );
    }).length;
  }, [items, stocks, latestQuarter, seenQuarters]);

  const handleAddTickers = useCallback(
    (rawInput: string) => {
      const parsed = parseTickerInput(rawInput);
      if (parsed.length === 0) {
        pushSnackbar(
          "Enter one or more valid ticker symbols (e.g. V, MA, BRK.B).",
          "error"
        );
        return;
      }
      const existing = new Set(items.map((i) => i.symbol));
      const newTickers = parsed.filter((s) => !existing.has(s));

      if (newTickers.length === 0) {
        setActiveDestination("watchlist");
        setSelectedSymbol(parsed[0]);
        setMobileDetailOpen(true);
        pushSnackbar(`${parsed[0]} is already on your watchlist.`);
        return;
      }

      const now = new Date().toISOString();
      const added: WatchlistItem[] = newTickers.map((sym) => ({
        symbol: sym,
        tags: [],
        notes: "",
        addedAt: now,
      }));
      setItems((prev) => [...added, ...prev]);
      setActiveDestination("watchlist");
      setSelectedSymbol(newTickers[0]);
      setMobileDetailOpen(true);

      const missingAdded = newTickers.filter((s) => !availableSymbols.has(s));
      if (missingAdded.length === 0) {
        if (!fullLoaded.has(newTickers[0])) {
          loadSingleStock(newTickers[0], false);
        }
        pushSnackbar(
          newTickers.length === 1
            ? `Added ${newTickers[0]} to your watchlist.`
            : `Added ${newTickers.length} tickers to your watchlist.`
        );
      } else {
        pushSnackbar(
          `Added ${newTickers.join(", ")} — tap Sync to fetch new tickers from Dataroma.`
        );
      }
    },
    [items, availableSymbols, fullLoaded, loadSingleStock, pushSnackbar]
  );

  const handleRemoveSymbol = useCallback(
    (symbol: string) => {
      setItems((prev) => {
        const next = prev.filter((i) => i.symbol !== symbol);
        if (selectedSymbol === symbol) {
          setSelectedSymbol(next[0]?.symbol ?? null);
          setMobileDetailOpen(false);
        }
        return next;
      });
      pushSnackbar(`Removed ${symbol} from watchlist.`);
    },
    [selectedSymbol, pushSnackbar]
  );

  const handleToggleWatchlist = useCallback(
    (symbol: string) => {
      const sym = symbol.toUpperCase();
      if (watchedSymbols.has(sym)) {
        handleRemoveSymbol(sym);
      } else {
        const now = new Date().toISOString();
        setItems((prev) => [
          { symbol: sym, tags: [], notes: "", addedAt: now },
          ...prev,
        ]);
        if (availableSymbols.has(sym) && !fullLoaded.has(sym)) {
          loadSingleStock(sym, false);
        }
        pushSnackbar(`Added ${sym} to your watchlist.`);
      }
    },
    [
      watchedSymbols,
      handleRemoveSymbol,
      availableSymbols,
      fullLoaded,
      loadSingleStock,
      pushSnackbar,
    ]
  );

  const handleUpdateTags = useCallback((symbol: string, tags: string[]) => {
    setItems((prev) =>
      prev.map((item) => (item.symbol === symbol ? { ...item, tags } : item))
    );
  }, []);

  const handleUpdateNotes = useCallback((symbol: string, notes: string) => {
    setItems((prev) =>
      prev.map((item) => (item.symbol === symbol ? { ...item, notes } : item))
    );
  }, []);

  const handleExportJSON = useCallback(() => {
    downloadTextFile(
      "superinvestors-watchlist.json",
      exportWatchlistJSON(items),
      "application/json"
    );
    pushSnackbar("Exported watchlist as JSON.");
  }, [items, pushSnackbar]);

  const handleExportCSV = useCallback(() => {
    downloadTextFile(
      "superinvestors-watchlist.csv",
      exportWatchlistCSV(items),
      "text/csv"
    );
    pushSnackbar("Exported watchlist as CSV.");
  }, [items, pushSnackbar]);

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = importWatchlistText(text, file.name);
        if (imported.length === 0) {
          pushSnackbar("No valid ticker symbols found in that file.", "error");
          return;
        }
        const existingMap = new Map(items.map((i) => [i.symbol, i]));
        let addedCount = 0;
        for (const entry of imported) {
          if (existingMap.has(entry.symbol)) {
            const cur = existingMap.get(entry.symbol)!;
            existingMap.set(entry.symbol, {
              ...cur,
              tags: Array.from(new Set([...cur.tags, ...entry.tags])),
              notes: entry.notes || cur.notes,
            });
          } else {
            existingMap.set(entry.symbol, entry);
            addedCount += 1;
          }
        }
        const merged = Array.from(existingMap.values());
        setItems(merged);
        if (!selectedSymbol && merged.length > 0) {
          setSelectedSymbol(merged[0].symbol);
        }
        pushSnackbar(
          `Imported ${imported.length} ticker${imported.length > 1 ? "s" : ""} (${addedCount} new).`
        );
      } catch {
        pushSnackbar(
          "Could not parse that file. Please upload a valid JSON or CSV.",
          "error"
        );
      }
    },
    [items, selectedSymbol, pushSnackbar]
  );

  const handleResetStarter = useCallback(() => {
    const starter = createStarterWatchlist();
    setItems(starter);
    setSelectedSymbol(starter[0].symbol);
    pushSnackbar("Restored starter watchlist.");
  }, [pushSnackbar]);

  const handleClearAll = useCallback(() => {
    setItems([]);
    setSelectedSymbol(null);
    setMobileDetailOpen(false);
    pushSnackbar("Cleared all tickers from watchlist.");
  }, [pushSnackbar]);

  const handleInspectSymbol = useCallback(
    (symbol: string) => {
      const sym = symbol.toUpperCase();
      setDrawerSymbol(sym);
      if (
        availableSymbols.has(sym) &&
        !fullLoaded.has(sym) &&
        !loadingSymbols.has(sym)
      ) {
        loadSingleStock(sym, false);
      }
    },
    [availableSymbols, fullLoaded, loadingSymbols, loadSingleStock]
  );

  const handleSelectDestination = useCallback((dest: NavDestination) => {
    setActiveDestination(dest);
    setDrawerSymbol(null);
    if (dest === "watchlist") {
      setMobileDetailOpen(false);
    }
  }, []);

  const selectedItem = items.find((i) => i.symbol === selectedSymbol);
  const drawerItem = drawerSymbol
    ? items.find((i) => i.symbol === drawerSymbol)
    : undefined;

  const selectedIsMissing = Boolean(
    selectedSymbol && indexLoaded && !availableSymbols.has(selectedSymbol)
  );
  const drawerIsMissing = Boolean(
    drawerSymbol && indexLoaded && !availableSymbols.has(drawerSymbol)
  );

  const missingListForModal = useMemo(() => {
    const list = Array.from(missingSymbols);
    if (drawerSymbol && drawerIsMissing && !missingSymbols.has(drawerSymbol)) {
      list.unshift(drawerSymbol);
    }
    return list;
  }, [missingSymbols, drawerSymbol, drawerIsMissing]);

  const showMobileFab =
    activeDestination === "watchlist" &&
    !mobileDetailOpen &&
    !drawerSymbol &&
    !refreshModalOpen &&
    !addTickerModalOpen;

  return (
    <>
      <div className="flex min-h-screen bg-md-surface text-md-on-surface">
        {/* Left Navigation Rail (Tablet & Desktop >= 600px) */}
        <NavigationRail
          activeDestination={activeDestination}
          onSelectDestination={handleSelectDestination}
          unseenCount={unseenCount}
          onOpenAddTicker={() => setAddTickerModalOpen(true)}
        />

      {/* Right Column: Sticky Top App Bar + Main Adaptive Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <HeaderBar
          activeDestination={activeDestination}
          mobileDetailSymbol={mobileDetailOpen ? selectedSymbol : null}
          onBackMobile={() => setMobileDetailOpen(false)}
          onGoHome={() => handleSelectDestination("watchlist")}
          latestQuarter={latestQuarter}
          superinvestorCount={superinvestorCount}
          filterNoise={prefs.filterNoise}
          onToggleFilterNoise={() =>
            setPrefs((p) => ({ ...p, filterNoise: !p.filterNoise }))
          }
          resolvedTheme={resolvedTheme}
          onToggleTheme={handleToggleTheme}
          isRefreshing={isReloading}
          onRefresh={() => setRefreshModalOpen(true)}
          scrolled={scrolled}
        />

        {/* Primary Workspace */}
        {activeDestination === "watchlist" ? (
          <main
            className={`mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-1 gap-4 px-4 pt-2 m3md:px-6 m3md:pb-6 m3lg:h-[calc(100vh-4rem)] m3lg:grid-cols-[360px_minmax(0,1fr)] m3lg:overflow-hidden m3lg:py-4 ${
              showMobileFab ? "md-mobile-pad-fab" : "md-mobile-pad-nav"
            }`}
          >
            {/* Left Master Pane (Watchlist List) */}
            <div
              className={`min-w-0 m3lg:block m3lg:h-full m3lg:overflow-hidden ${
                mobileDetailOpen ? "hidden" : "block"
              }`}
            >
              <WatchlistSidebar
                items={items}
                stocks={stocks}
                loadingSymbols={loadingSymbols}
                missingSymbols={missingSymbols}
                selectedSymbol={selectedSymbol}
                latestQuarter={latestQuarter}
                seenQuarters={seenQuarters}
                filterNoise={prefs.filterNoise}
                sortBy={prefs.sortBy}
                onSelect={handleSelectSymbol}
                onOpenAddModal={() => setAddTickerModalOpen(true)}
                onRemove={handleRemoveSymbol}
                onMarkAllSeen={handleMarkAllSeen}
                onResetStarter={handleResetStarter}
              />
            </div>

            {/* Right Detail Pane */}
            <div
              className={`min-w-0 m3lg:block m3lg:h-full m3lg:overflow-y-auto m3lg:rounded-md-lg m3lg:bg-md-surface-container-low ${
                mobileDetailOpen ? "block" : "hidden"
              }`}
            >
              {selectedSymbol ? (
                <StockDetailPanel
                  symbol={selectedSymbol}
                  stock={
                    fullLoaded.has(selectedSymbol)
                      ? stocks[selectedSymbol]
                      : undefined
                  }
                  isLoading={
                    !selectedIsMissing &&
                    (!indexLoaded ||
                      loadingSymbols.has(selectedSymbol) ||
                      (availableSymbols.has(selectedSymbol) &&
                        !fullLoaded.has(selectedSymbol)))
                  }
                  isRefreshing={isReloading}
                  snapshotMissing={selectedIsMissing}
                  error={symbolErrors[selectedSymbol]}
                  watchlistItem={selectedItem}
                  superinvestorCount={superinvestorCount}
                  filterNoise={prefs.filterNoise}
                  onToggleFilterNoise={() =>
                    setPrefs((p) => ({ ...p, filterNoise: !p.filterNoise }))
                  }
                  onRefreshStock={() => setRefreshModalOpen(true)}
                  onOpenRefresh={() => setRefreshModalOpen(true)}
                  onToggleWatchlist={handleToggleWatchlist}
                  onUpdateTags={handleUpdateTags}
                  onUpdateNotes={handleUpdateNotes}
                  onBackMobile={() => setMobileDetailOpen(false)}
                />
              ) : (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center px-6 py-16 text-center">
                  <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-md-full bg-md-secondary-container text-md-on-secondary-container">
                    <M3Icon name="monitoring" size={48} />
                  </div>
                  <h1 className="md-title-medium text-md-on-surface">
                    Track superinvestor conviction
                  </h1>
                  <p className="md-body-medium mt-2 max-w-md text-md-on-surface-variant">
                    Add tickers to your watchlist, or explore market-wide top
                    moves, high-conviction big bets, and corporate insider
                    purchases.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setAddTickerModalOpen(true)}
                      className="md-btn md-btn-filled md-btn-with-icon md-state-layer"
                    >
                      <M3Icon name="add" size={18} />
                      <span>Add Tickers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDestination("moves")}
                      className="md-btn md-btn-tonal md-btn-with-icon md-state-layer"
                    >
                      <M3Icon name="explore" size={18} />
                      <span>Explore Top Moves</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </main>
        ) : (
          <main className="md-mobile-pad-nav mx-auto w-full max-w-[1200px] flex-1 px-4 pt-2 m3md:px-6 m3md:pb-8 m3md:pt-4">
            <DiscoveryView
              activeTab={activeDestination as DiscoveryTab}
              onChangeTab={(tab) => setActiveDestination(tab)}
              data={discovery}
              isLoading={discoveryLoading}
              error={discoveryError}
              watchedSymbols={watchedSymbols}
              onToggleWatchlist={handleToggleWatchlist}
              onInspectSymbol={handleInspectSymbol}
              onRetry={() => loadDiscovery(true)}
            />
          </main>
        )}
      </div>
      </div>

      {/* Mobile Bottom Navigation Bar + FAB (< 600px) */}
      <BottomNavigationBar
        activeDestination={activeDestination}
        onSelectDestination={handleSelectDestination}
        unseenCount={unseenCount}
        onOpenAddTicker={() => setAddTickerModalOpen(true)}
        showMobileFab={showMobileFab}
      />

      {/* Discovery Stock Inspection Overlay: Modal Bottom Sheet on mobile, Side Sheet on >= 600px */}
      {drawerSymbol && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end m3md:items-stretch"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${drawerSymbol}`}
        >
          <div
            className="absolute inset-0 bg-md-scrim"
            onClick={() => setDrawerSymbol(null)}
          />
          <div className="animate-sheet-up relative z-10 flex h-[92dvh] w-full flex-col rounded-t-md-xl bg-md-surface-container-low shadow-md-3 m3md:h-full m3md:max-w-3xl m3md:rounded-l-md-lg m3md:rounded-tr-none">
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-3 m3md:hidden">
              <span className="h-1 w-8 rounded-md-full bg-md-on-surface-variant opacity-40" />
            </div>

            <div className="flex h-14 shrink-0 items-center justify-between border-b border-md-outline-variant px-4 m3md:px-6">
              <div className="flex items-center gap-2">
                <M3Icon name="analytics" size={20} className="text-md-primary" />
                <span className="md-title-medium text-md-on-surface">
                  Stock Inspection ·{" "}
                  <span className="font-mono">{drawerSymbol}</span>
                </span>
              </div>
              <button
                id="close-drawer-btn"
                type="button"
                aria-label="Close inspection sheet"
                onClick={() => setDrawerSymbol(null)}
                className="md-icon-btn -mr-2"
              >
                <M3Icon name="close" size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <StockDetailPanel
                symbol={drawerSymbol}
                stock={
                  fullLoaded.has(drawerSymbol) ? stocks[drawerSymbol] : undefined
                }
                isLoading={
                  !drawerIsMissing &&
                  (!indexLoaded ||
                    loadingSymbols.has(drawerSymbol) ||
                    (availableSymbols.has(drawerSymbol) &&
                      !fullLoaded.has(drawerSymbol)))
                }
                isRefreshing={isReloading}
                snapshotMissing={drawerIsMissing}
                error={symbolErrors[drawerSymbol]}
                watchlistItem={drawerItem}
                superinvestorCount={superinvestorCount}
                filterNoise={prefs.filterNoise}
                onToggleFilterNoise={() =>
                  setPrefs((p) => ({ ...p, filterNoise: !p.filterNoise }))
                }
                onRefreshStock={() => setRefreshModalOpen(true)}
                onOpenRefresh={() => setRefreshModalOpen(true)}
                onToggleWatchlist={handleToggleWatchlist}
                onUpdateTags={handleUpdateTags}
                onUpdateNotes={handleUpdateNotes}
                isDrawer
              />
            </div>
          </div>
        </div>
      )}

      {/* Add Ticker Modal Bottom Sheet / Dialog */}
      <AddTickerModal
        open={addTickerModalOpen}
        onClose={() => setAddTickerModalOpen(false)}
        onAddTickers={handleAddTickers}
        availableSymbols={availableSymbols}
        watchedSymbols={watchedSymbols}
      />

      {/* Manual Refresh Modal Bottom Sheet / Dialog */}
      <RefreshModal
        open={refreshModalOpen}
        onClose={() => setRefreshModalOpen(false)}
        syncedAt={syncedAt}
        latestQuarter={latestQuarter}
        availableCount={availableSymbols.size}
        missingTickers={missingListForModal}
        isReloading={isReloading}
        onReloadSnapshot={handleReloadAllSnapshots}
        onNotify={pushSnackbar}
      />

      {/* M3 Snackbars */}
      {snackbars.length > 0 && (
        <div
          aria-live="polite"
          className="md-snackbar-container fixed left-4 right-4 z-[60] flex flex-col gap-2 m3md:left-24 m3md:right-auto m3md:w-auto m3md:min-w-[320px] m3md:max-w-md"
        >
          {snackbars.map((s) => (
            <div
              key={s.id}
              role="status"
              className={`flex min-h-[48px] items-center justify-between gap-3 rounded-md-xs px-4 py-3 shadow-md-3 ${
                s.tone === "error"
                  ? "bg-md-error-container text-md-on-error-container"
                  : "bg-md-inverse-surface text-md-inverse-on-surface"
              }`}
            >
              <span className="md-body-medium">{s.message}</span>
              <button
                type="button"
                onClick={() =>
                  setSnackbars((prev) => prev.filter((item) => item.id !== s.id))
                }
                className={`md-label-large shrink-0 px-2 py-1 ${
                  s.tone === "error"
                    ? "text-md-on-error-container"
                    : "text-md-inverse-primary"
                }`}
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
