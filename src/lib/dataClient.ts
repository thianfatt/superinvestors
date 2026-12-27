import type { DiscoveryData, StockData } from "./types";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const GITHUB_REPO =
  process.env.NEXT_PUBLIC_GITHUB_REPO || "thianfatt/superinvestors";
export const WORKFLOW_FILE = "sync-and-deploy.yml";

export const GH_TOKEN_STORAGE_KEY = "sm_gh_pat_v1";

export interface SnapshotIndex {
  latestQuarter: string;
  superinvestorCount: number;
  syncedAt: string;
  trackedTickers: string[];
  availableSymbols: string[];
  summaries: Record<string, StockData>;
}

function dataUrl(relPath: string, bustCache: boolean): string {
  const clean = relPath.startsWith("/") ? relPath : `/${relPath}`;
  return `${BASE_PATH}${clean}${bustCache ? `?t=${Date.now()}` : ""}`;
}

export async function fetchSnapshotIndex(
  bustCache = false
): Promise<SnapshotIndex> {
  const res = await fetch(dataUrl("/data/index.json", bustCache), {
    cache: bustCache ? "no-store" : "default",
  });
  if (!res.ok) {
    throw new Error(`Could not load snapshot index (HTTP ${res.status})`);
  }
  return (await res.json()) as SnapshotIndex;
}

export async function fetchStockSnapshot(
  symbol: string,
  bustCache = false
): Promise<{ stock: StockData | null; missing: boolean }> {
  const sym = symbol.trim().toUpperCase();
  const res = await fetch(
    dataUrl(`/data/stocks/${encodeURIComponent(sym)}.json`, bustCache),
    {
      cache: bustCache ? "no-store" : "default",
    }
  );
  if (res.status === 404) {
    return { stock: null, missing: true };
  }
  if (!res.ok) {
    throw new Error(`Failed to load ${sym} snapshot (HTTP ${res.status})`);
  }
  const stock = (await res.json()) as StockData;
  return { stock, missing: false };
}

export async function fetchDiscoverySnapshot(
  bustCache = false
): Promise<DiscoveryData> {
  const res = await fetch(dataUrl("/data/discovery.json", bustCache), {
    cache: bustCache ? "no-store" : "default",
  });
  if (!res.ok) {
    throw new Error(`Failed to load discovery snapshot (HTTP ${res.status})`);
  }
  return (await res.json()) as DiscoveryData;
}

export function getGitHubActionsWorkflowUrl(): string {
  return `https://github.com/${GITHUB_REPO}/actions/workflows/${WORKFLOW_FILE}`;
}

export function loadStoredGitHubToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(GH_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveStoredGitHubToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    if (token.trim()) {
      window.localStorage.setItem(GH_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.localStorage.removeItem(GH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export async function triggerGitHubSync(params: {
  token: string;
  tickers: string[];
}): Promise<void> {
  const token = params.token.trim();
  if (!token) {
    throw new Error("Enter a GitHub token first.");
  }
  const url = `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ref: "main",
      inputs: {
        tickers: params.tickers.join(", "),
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    let detail = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.message) detail = `${parsed.message} (HTTP ${res.status})`;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
}
