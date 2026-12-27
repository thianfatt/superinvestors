"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Play,
  RefreshCw,
  X,
} from "lucide-react";
import {
  getGitHubActionsWorkflowUrl,
  GITHUB_REPO,
  loadStoredGitHubToken,
  saveStoredGitHubToken,
  triggerGitHubSync,
} from "@/lib/dataClient";
import { formatRelativeTime } from "@/lib/signals";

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
  }, [open, missingTickers]);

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
        "Sync started on GitHub Actions! Tap 'Reload latest snapshot' in ~45 seconds."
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manual Data Refresh"
    >
      <div
        className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-lg border border-hairline bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Manual Data Refresh
            </h2>
            <p className="text-xs text-muted tabular-nums">
              {syncedAt
                ? `Snapshot updated ${formatRelativeTime(syncedAt)}`
                : "No snapshot loaded"}
              {latestQuarter ? ` · ${latestQuarter}` : ""}
              {availableCount > 0 ? ` · ${availableCount} stocks` : ""}
            </p>
          </div>
          <button
            id="close-refresh-modal-btn"
            type="button"
            aria-label="Close refresh dialog"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-hairline text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Step 1: Reload latest published snapshot */}
          <div className="rounded-md border border-hairline bg-paper p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-ink">
                  1. Reload latest snapshot
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Checks for freshly published data and bypasses browser cache.
                </p>
              </div>
              <button
                id="reload-snapshot-btn"
                type="button"
                disabled={isReloading}
                onClick={onReloadSnapshot}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isReloading ? "animate-spin" : ""}`}
                />
                Reload
              </button>
            </div>
          </div>

          {/* Step 2: Pull fresh data from Dataroma via GitHub Actions */}
          <div className="space-y-3 rounded-md border border-hairline bg-paper p-3.5">
            <div>
              <p className="text-xs font-semibold text-ink">
                2. Fetch fresh Dataroma data (GitHub Action)
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                Runs the scraper on GitHub (~30s) and republishes your app with
                updated 13F holdings, insider trades, and any new tickers below.
              </p>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="refresh-extra-tickers"
                  className="text-[11px] font-medium text-muted"
                >
                  New tickers to include (optional)
                </label>
                {parsedExtra.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyTickers}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-bull" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy list
                      </>
                    )}
                  </button>
                )}
              </div>
              <input
                id="refresh-extra-tickers"
                type="text"
                value={extraTickers}
                onChange={(e) => setExtraTickers(e.target.value)}
                placeholder="e.g. COST, V, MA (leave blank to refresh existing)"
                className="w-full rounded border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-faint focus:border-ink focus:outline-none"
              />
              {missingTickers.length > 0 && (
                <p className="mt-1 text-[11px] text-mixed">
                  Pre-filled {missingTickers.length} watchlist ticker
                  {missingTickers.length > 1 ? "s" : ""} not yet in the snapshot.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={workflowUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-paper transition-opacity hover:opacity-90"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open GitHub &ldquo;Run workflow&rdquo;
              </a>

              <button
                type="button"
                onClick={() => setShowTokenSection((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {showTokenSection ? "Hide 1-tap sync" : "1-tap in-app sync"}
              </button>
            </div>

            {/* Optional 1-tap in-app trigger */}
            {showTokenSection && (
              <div className="space-y-2 border-t border-hairline pt-3">
                <p className="text-[11px] text-muted">
                  Optional: save a fine-grained GitHub token with{" "}
                  <strong className="text-ink">Actions: Read &amp; Write</strong>{" "}
                  on <span className="font-mono text-ink">{GITHUB_REPO}</span>{" "}
                  (stored only on this device) to trigger sync without leaving
                  the app.
                </p>
                <div className="flex gap-2">
                  <input
                    id="gh-token-input"
                    type="password"
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      saveStoredGitHubToken(e.target.value);
                    }}
                    placeholder="github_pat_..."
                    className="min-w-0 flex-1 rounded border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink placeholder:text-faint focus:border-ink focus:outline-none"
                  />
                  <button
                    id="trigger-sync-now-btn"
                    type="button"
                    disabled={triggering || !token.trim()}
                    onClick={handleTriggerInApp}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-bull px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-45"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {triggering ? "Starting..." : "Sync Now"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
