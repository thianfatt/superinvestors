"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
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
import { DiscoveryView } from "./DiscoveryView";
import { HeaderBar } from "./HeaderBar";
import { RefreshModal } from "./RefreshModal";
import { StockDetailPanel } from "./StockDetailPanel";
import { WatchlistSidebar } from "./WatchlistSidebar";

interface Toast {
  id: number;
  message: string;
  tone: "default" | "error";
}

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
  const [activeView, setActiveView] = useState<"watchlist" | "discovery">("watchlist");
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

  // Discovery state + drawer
  const [discovery, setDiscovery] = useState<DiscoveryData | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [drawerSymbol, setDrawerSymbol] = useState<string | null>(null);

  const [refreshModalOpen, setRefreshModalOpen] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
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

  // Hydrate localStorage once on mount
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
    setHydrated(true);
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    if (hydrated) savePrefs(prefs);
  }, [prefs, hydrated]);

  // Persist watchlist & seen quarters
  useEffect(() => {
    if (hydrated) saveWatchlist(items);
  }, [items, hydrated]);

  useEffect(() => {
    if (hydrated) saveSeenQuarters(seenQuarters);
  }, [seenQuarters, hydrated]);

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
        pushToast(msg, "error");
        return null;
      } finally {
        if (bustCache) setIsReloading(false);
      }
    },
    [pushToast]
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

  // Lazy-load discovery when switching to Discovery tab
  useEffect(() => {
    if (activeView === "discovery" && !discovery && !discoveryLoading && !discoveryError) {
      loadDiscovery(false);
    }
  }, [activeView, discovery, discoveryLoading, discoveryError, loadDiscovery]);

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
    if (discovery || activeView === "discovery") {
      promises.push(loadDiscovery(true));
    }
    await Promise.all(promises);
    pushToast("Reloaded latest published snapshot.");
  }, [
    loadSnapshotIndex,
    selectedSymbol,
    drawerSymbol,
    discovery,
    activeView,
    loadSingleStock,
    loadDiscovery,
    pushToast,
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
    pushToast(`Marked all ${latestQuarter} moves as seen.`);
  }, [items, stocks, latestQuarter, pushToast]);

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
        pushToast(
          "Enter one or more valid ticker symbols (e.g. V, MA, BRK.B).",
          "error"
        );
        return;
      }
      const existing = new Set(items.map((i) => i.symbol));
      const newTickers = parsed.filter((s) => !existing.has(s));

      if (newTickers.length === 0) {
        setSelectedSymbol(parsed[0]);
        setMobileDetailOpen(true);
        pushToast(`${parsed[0]} is already on your watchlist.`);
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
      setSelectedSymbol(newTickers[0]);
      setMobileDetailOpen(true);

      const missingAdded = newTickers.filter((s) => !availableSymbols.has(s));
      if (missingAdded.length === 0) {
        if (!fullLoaded.has(newTickers[0])) {
          loadSingleStock(newTickers[0], false);
        }
        pushToast(
          newTickers.length === 1
            ? `Added ${newTickers[0]} to your watchlist.`
            : `Added ${newTickers.length} tickers to your watchlist.`
        );
      } else {
        pushToast(
          `Added ${newTickers.join(", ")} — click Refresh to sync new tickers from Dataroma.`
        );
      }
    },
    [items, availableSymbols, fullLoaded, loadSingleStock, pushToast]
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
      pushToast(`Removed ${symbol} from watchlist.`);
    },
    [selectedSymbol, pushToast]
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
        pushToast(`Added ${sym} to your watchlist.`);
      }
    },
    [watchedSymbols, handleRemoveSymbol, availableSymbols, fullLoaded, loadSingleStock, pushToast]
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
    pushToast("Exported watchlist as JSON.");
  }, [items, pushToast]);

  const handleExportCSV = useCallback(() => {
    downloadTextFile(
      "superinvestors-watchlist.csv",
      exportWatchlistCSV(items),
      "text/csv"
    );
    pushToast("Exported watchlist as CSV.");
  }, [items, pushToast]);

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = importWatchlistText(text, file.name);
        if (imported.length === 0) {
          pushToast("No valid ticker symbols found in that file.", "error");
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
        pushToast(
          `Imported ${imported.length} ticker${imported.length > 1 ? "s" : ""} (${addedCount} new).`
        );
      } catch {
        pushToast(
          "Could not parse that file. Please upload a valid JSON or CSV.",
          "error"
        );
      }
    },
    [items, selectedSymbol, pushToast]
  );

  const handleResetStarter = useCallback(() => {
    const starter = createStarterWatchlist();
    setItems(starter);
    setSelectedSymbol(starter[0].symbol);
    pushToast("Restored starter watchlist.");
  }, [pushToast]);

  const handleClearAll = useCallback(() => {
    setItems([]);
    setSelectedSymbol(null);
    setMobileDetailOpen(false);
    pushToast("Cleared all tickers from watchlist.");
  }, [pushToast]);

  const handleInspectSymbol = useCallback(
    (symbol: string) => {
      const sym = symbol.toUpperCase();
      setDrawerSymbol(sym);
      if (availableSymbols.has(sym) && !fullLoaded.has(sym) && !loadingSymbols.has(sym)) {
        loadSingleStock(sym, false);
      }
    },
    [availableSymbols, fullLoaded, loadingSymbols, loadSingleStock]
  );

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

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <HeaderBar
        activeView={activeView}
        onChangeView={(v) => {
          setActiveView(v);
          if (v === "watchlist") setDrawerSymbol(null);
        }}
        latestQuarter={latestQuarter}
        superinvestorCount={superinvestorCount}
        watchlistCount={items.length}
        unseenCount={unseenCount}
        filterNoise={prefs.filterNoise}
        onToggleFilterNoise={() =>
          setPrefs((p) => ({ ...p, filterNoise: !p.filterNoise }))
        }
        theme={prefs.theme}
        onToggleTheme={() =>
          setPrefs((p) => ({
            ...p,
            theme: p.theme === "light" ? "dark" : "light",
          }))
        }
        isRefreshing={isReloading}
        onRefresh={() => setRefreshModalOpen(true)}
      />

      {/* Primary Workspace */}
      {activeView === "watchlist" ? (
        <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 lg:h-[calc(100vh-3.5rem)] lg:grid-cols-[316px_minmax(0,1fr)]">
          {/* Left Master Pane */}
          <div
            className={`lg:block lg:h-full lg:overflow-hidden ${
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
              onChangeSort={(sortBy: SortOption) =>
                setPrefs((p) => ({ ...p, sortBy }))
              }
              onSelect={handleSelectSymbol}
              onAddTickers={handleAddTickers}
              onRemove={handleRemoveSymbol}
              onMarkAllSeen={handleMarkAllSeen}
              onExportJSON={handleExportJSON}
              onExportCSV={handleExportCSV}
              onImportFile={handleImportFile}
              onResetStarter={handleResetStarter}
              onClearAll={handleClearAll}
            />
          </div>

          {/* Right Detail Pane */}
          <div
            className={`lg:block lg:h-full lg:overflow-y-auto ${
              mobileDetailOpen ? "block" : "hidden"
            }`}
          >
            {selectedSymbol ? (
              <StockDetailPanel
                symbol={selectedSymbol}
                stock={fullLoaded.has(selectedSymbol) ? stocks[selectedSymbol] : undefined}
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
                <h1 className="font-serif text-2xl font-semibold text-ink">
                  Track superinvestor conviction
                </h1>
                <p className="mt-2 max-w-md text-sm text-muted">
                  Add tickers to your watchlist on the left, or switch to
                  Discovery to explore the latest market-wide buys, sells, big
                  bets, and insider purchases.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView("discovery")}
                  className="mt-5 rounded-md bg-ink px-4 py-2 text-xs font-medium text-paper hover:opacity-90"
                >
                  Open Discovery
                </button>
              </div>
            )}
          </div>
        </main>
      ) : (
        <main className="flex-1">
          <DiscoveryView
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

      {/* Discovery Stock Inspection Slide-Over Drawer */}
      {drawerSymbol && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${drawerSymbol}`}
        >
          <div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]"
            onClick={() => setDrawerSymbol(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-4xl flex-col border-l border-hairline bg-paper shadow-2xl">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-hairline bg-surface px-4">
              <span className="font-mono text-xs font-semibold text-muted">
                Stock Inspection · {drawerSymbol}
              </span>
              <button
                id="close-drawer-btn"
                type="button"
                aria-label="Close inspection drawer"
                onClick={() => setDrawerSymbol(null)}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-hairline text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <StockDetailPanel
                symbol={drawerSymbol}
                stock={fullLoaded.has(drawerSymbol) ? stocks[drawerSymbol] : undefined}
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

      {/* Manual Refresh Modal */}
      <RefreshModal
        open={refreshModalOpen}
        onClose={() => setRefreshModalOpen(false)}
        syncedAt={syncedAt}
        latestQuarter={latestQuarter}
        availableCount={availableSymbols.size}
        missingTickers={missingListForModal}
        isReloading={isReloading}
        onReloadSnapshot={handleReloadAllSnapshots}
        onNotify={pushToast}
      />

      {/* Toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-md border px-3.5 py-2 text-xs font-medium shadow-lg ${
                t.tone === "error"
                  ? "border-[color:var(--color-bear-border)] bg-bear-bg text-bear"
                  : "border-hairline bg-ink text-paper"
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
