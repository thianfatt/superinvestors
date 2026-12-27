"use client";

import { useEffect, useState } from "react";
import {
  getGitHubActionsWorkflowUrl,
  GITHUB_REPO,
  loadStoredGitHubToken,
  saveStoredGitHubToken,
  triggerGitHubSync,
} from "@/lib/dataClient";
import { formatRelativeTime } from "@/lib/signals";
import { M3Icon } from "./M3Icon";

interface RefreshModalProps {
  open: boolean;
  onClose: () => void;
  syncedAt: string | null;
  latestQuarter: string | null;
  availableCount: number;
  missingTickers: string[];
  isReloading: boolean;
  onReloadSnapshot: () => void;
  onNotify: (message: string, tone?: "default" | "error") => void;
}

export function RefreshModal({
  open,
  onClose,
  syncedAt,
  latestQuarter,
  availableCount,
  missingTickers,
  isReloading,
  onReloadSnapshot,
  onNotify,
}: RefreshModalProps) {
  const [extraTickers, setExtraTickers] = useState("");
  const [token, setToken] = useState("");
  const [showTokenSection, setShowTokenSection] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setExtraTickers(missingTickers.join(", "));
    const saved = loadStoredGitHubToken();
    setToken(saved);
    if (saved) setShowTokenSection(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, missingTickers, onClose]);

  if (!open) return null;

  const workflowUrl = getGitHubActionsWorkflowUrl();

  const parsedExtra = extraTickers
    .split(/[\s,;\n]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const handleCopyTickers = async () => {
    const text = parsedExtra.join(", ");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify("Could not copy to clipboard.", "error");
    }
  };

  const handleTriggerInApp = async () => {
    saveStoredGitHubToken(token);
    setTriggering(true);
    try {
      await triggerGitHubSync({ token, tickers: parsedExtra });
      onNotify(
        "Sync started on GitHub Actions! Tap 'Reload' in ~45 seconds."
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not trigger workflow.";
      onNotify(msg, "error");
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center m3md:items-center m3md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="refresh-modal-title"
    >
      <div className="absolute inset-0 bg-md-scrim" onClick={onClose} />

      {/* Mobile Modal Bottom Sheet -> Desktop M3 Dialog */}
      <div className="animate-sheet-up relative z-10 max-h-[92dvh] w-full max-w-[560px] overflow-y-auto rounded-t-md-xl bg-md-surface-container-low pb-6 shadow-md-3 m3md:rounded-md-xl m3md:bg-md-surface-container-high m3md:p-6">
        {/* Mobile Drag Handle */}
        <div className="flex justify-center py-4 m3md:hidden">
          <span className="h-1 w-8 rounded-md-full bg-md-on-surface-variant opacity-40" />
        </div>

        <div className="px-6 m3md:px-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md-full bg-md-primary-container text-md-on-primary-container">
                <M3Icon name="sync" size={24} />
              </span>
              <div>
                <h2
                  id="refresh-modal-title"
                  className="md-headline-small text-md-on-surface"
                >
                  Data Sync &amp; Refresh
                </h2>
                <p className="md-body-small mt-0.5 text-md-on-surface-variant tabular-nums">
                  {syncedAt
                    ? `Updated ${formatRelativeTime(syncedAt)}`
                    : "No snapshot loaded"}
                  {latestQuarter ? ` · ${latestQuarter}` : ""}
                  {availableCount > 0 ? ` · ${availableCount} stocks` : ""}
                </p>
              </div>
            </div>
            <button
              id="close-refresh-modal-btn"
              type="button"
              aria-label="Close refresh dialog"
              onClick={onClose}
              className="md-icon-btn -mr-2 -mt-2"
            >
              <M3Icon name="close" size={24} />
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {/* Step 1: Reload latest published snapshot */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md-md bg-md-surface-container p-4">
              <div className="min-w-[min(100%,200px)] flex-1">
                <p className="md-title-small text-md-on-surface">
                  1. Reload published snapshot
                </p>
                <p className="md-body-small mt-0.5 text-md-on-surface-variant">
                  Checks for freshly published data and bypasses browser cache.
                </p>
              </div>
              <button
                id="reload-snapshot-btn"
                type="button"
                disabled={isReloading}
                onClick={onReloadSnapshot}
                className="md-btn md-btn-tonal md-btn-with-icon md-state-layer shrink-0"
              >
                <M3Icon
                  name="refresh"
                  size={18}
                  className={isReloading ? "animate-spin" : ""}
                />
                <span>Reload</span>
              </button>
            </div>

            {/* Step 2: Pull fresh data from Dataroma via GitHub Actions */}
            <div className="space-y-4 rounded-md-md bg-md-surface-container p-4">
              <div>
                <p className="md-title-small text-md-on-surface">
                  2. Fetch fresh Dataroma data (GitHub Action)
                </p>
                <p className="md-body-small mt-0.5 text-md-on-surface-variant">
                  Runs the scraper on GitHub (~30s) and republishes updated 13F
                  holdings, insider trades, and any new tickers below.
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="refresh-extra-tickers"
                    className="md-label-medium text-md-on-surface-variant"
                  >
                    New tickers to include (optional)
                  </label>
                  {parsedExtra.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyTickers}
                      className="md-btn md-btn-text md-state-layer !h-9 !px-3"
                    >
                      <M3Icon
                        name={copied ? "check" : "content_copy"}
                        size={18}
                      />
                      <span>{copied ? "Copied" : "Copy list"}</span>
                    </button>
                  )}
                </div>
                <input
                  id="refresh-extra-tickers"
                  type="text"
                  value={extraTickers}
                  onChange={(e) => setExtraTickers(e.target.value)}
                  placeholder="e.g. COST, V, MA (leave blank to refresh existing)"
                  className="md-field-outlined md-body-medium w-full bg-md-surface px-4 font-mono uppercase placeholder:font-sans placeholder:normal-case"
                />
                {missingTickers.length > 0 && (
                  <p className="md-body-small mt-1.5 text-md-primary">
                    Pre-filled {missingTickers.length} watchlist ticker
                    {missingTickers.length > 1 ? "s" : ""} not yet in the
                    snapshot.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={workflowUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="md-btn md-btn-filled md-btn-with-icon md-state-layer"
                >
                  <M3Icon name="open_in_new" size={18} />
                  <span>Open GitHub Workflow</span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowTokenSection((s) => !s)}
                  className="md-btn md-btn-outlined md-btn-with-icon md-state-layer"
                >
                  <M3Icon name="key" size={18} />
                  <span>
                    {showTokenSection ? "Hide 1-tap sync" : "1-tap in-app sync"}
                  </span>
                </button>
              </div>

              {/* Optional 1-tap in-app trigger */}
              {showTokenSection && (
                <div className="space-y-3 border-t border-md-outline-variant pt-4">
                  <p className="md-body-small text-md-on-surface-variant">
                    Save a fine-grained GitHub token with{" "}
                    <strong className="text-md-on-surface">
                      Actions: Read &amp; Write
                    </strong>{" "}
                    on{" "}
                    <span className="font-mono text-md-on-surface">
                      {GITHUB_REPO}
                    </span>{" "}
                    (stored only on this device) to trigger sync directly.
                  </p>
                  <div className="flex flex-col gap-2 m3md:flex-row">
                    <input
                      id="gh-token-input"
                      type="password"
                      value={token}
                      onChange={(e) => {
                        setToken(e.target.value);
                        saveStoredGitHubToken(e.target.value);
                      }}
                      placeholder="github_pat_..."
                      className="md-field-outlined md-body-medium min-w-0 flex-1 bg-md-surface px-4 font-mono"
                    />
                    <button
                      id="trigger-sync-now-btn"
                      type="button"
                      disabled={triggering || !token.trim()}
                      onClick={handleTriggerInApp}
                      className="md-btn md-btn-tonal md-btn-with-icon md-state-layer shrink-0"
                    >
                      <M3Icon name="play_arrow" size={18} />
                      <span>{triggering ? "Starting..." : "Sync Now"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="md-btn md-btn-text md-state-layer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
