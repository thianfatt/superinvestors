import type {
  ActivityActionType,
  ActivityMove,
  QuarterSummary,
  StockData,
  StockSignal,
} from "./types";

export const TRIVIAL_SHARE_CHANGE_PCT = 5;
export const TRIVIAL_PORTFOLIO_IMPACT_PCT = 0.05;

export function isTrivialMove(
  actionType: ActivityActionType,
  pctChange: number,
  portfolioImpactPct: number
): boolean {
  if (actionType === "add" || actionType === "reduce") {
    return (
      pctChange < TRIVIAL_SHARE_CHANGE_PCT ||
      portfolioImpactPct < TRIVIAL_PORTFOLIO_IMPACT_PCT
    );
  }
  return portfolioImpactPct < TRIVIAL_PORTFOLIO_IMPACT_PCT;
}

export function quarterToOrdinal(quarter: string | null | undefined): number {
  if (!quarter) return 0;
  const match = quarter.match(/Q([1-4])\s+(\d{4})/i);
  if (!match) return 0;
  return Number(match[2]) * 4 + Number(match[1]);
}

export function compareQuarters(a: string, b: string): number {
  return quarterToOrdinal(a) - quarterToOrdinal(b);
}

export function computeQuarterSummary(
  activities: ActivityMove[],
  quarter: string
): QuarterSummary {
  const summary: QuarterSummary = {
    quarter,
    newBuys: 0,
    adds: 0,
    reduces: 0,
    fullExits: 0,
    rawNewBuys: 0,
    rawAdds: 0,
    rawReduces: 0,
    rawFullExits: 0,
    buyImpactPct: 0,
    sellImpactPct: 0,
    rawBuyImpactPct: 0,
    rawSellImpactPct: 0,
  };

  for (const move of activities) {
    if (move.quarter !== quarter) continue;
    const impact = Number.isFinite(move.portfolioImpactPct)
      ? move.portfolioImpactPct
      : 0;

    if (move.actionType === "buy") {
      summary.rawNewBuys += 1;
      summary.rawBuyImpactPct += impact;
      if (!move.isTrivial) {
        summary.newBuys += 1;
        summary.buyImpactPct += impact;
      }
    } else if (move.actionType === "add") {
      summary.rawAdds += 1;
      summary.rawBuyImpactPct += impact;
      if (!move.isTrivial) {
        summary.adds += 1;
        summary.buyImpactPct += impact;
      }
    } else if (move.actionType === "reduce") {
      summary.rawReduces += 1;
      summary.rawSellImpactPct += impact;
      if (!move.isTrivial) {
        summary.reduces += 1;
        summary.sellImpactPct += impact;
      }
    } else if (move.actionType === "sell") {
      summary.rawFullExits += 1;
      summary.rawSellImpactPct += impact;
      if (!move.isTrivial) {
        summary.fullExits += 1;
        summary.sellImpactPct += impact;
      }
    }
  }

  summary.buyImpactPct = Number(summary.buyImpactPct.toFixed(2));
  summary.sellImpactPct = Number(summary.sellImpactPct.toFixed(2));
  summary.rawBuyImpactPct = Number(summary.rawBuyImpactPct.toFixed(2));
  summary.rawSellImpactPct = Number(summary.rawSellImpactPct.toFixed(2));
  return summary;
}

export function computeStockSignal(
  stock: StockData | undefined,
  filterNoise: boolean
): StockSignal {
  if (!stock || !stock.tracked) {
    return {
      level: "untracked",
      label: "Untracked",
      quarter: null,
      newBuys: 0,
      adds: 0,
      reduces: 0,
      fullExits: 0,
      buys: 0,
      sells: 0,
      net: 0,
      buyImpactPct: 0,
      sellImpactPct: 0,
      trivialHiddenCount: 0,
    };
  }

  const targetQuarter =
    stock.latestQuarter ?? stock.quarterHistory[0]?.quarter ?? null;

  const row = targetQuarter
    ? stock.quarterHistory.find((q) => q.quarter === targetQuarter)
    : undefined;

  if (!row) {
    return {
      level: "quiet",
      label: "Quiet",
      quarter: targetQuarter,
      newBuys: 0,
      adds: 0,
      reduces: 0,
      fullExits: 0,
      buys: 0,
      sells: 0,
      net: 0,
      buyImpactPct: 0,
      sellImpactPct: 0,
      trivialHiddenCount: 0,
    };
  }

  const newBuys = filterNoise ? row.newBuys : row.rawNewBuys;
  const adds = filterNoise ? row.adds : row.rawAdds;
  const reduces = filterNoise ? row.reduces : row.rawReduces;
  const fullExits = filterNoise ? row.fullExits : row.rawFullExits;
  const buyImpactPct = filterNoise ? row.buyImpactPct : row.rawBuyImpactPct;
  const sellImpactPct = filterNoise ? row.sellImpactPct : row.rawSellImpactPct;
  const rawTotal =
    row.rawNewBuys + row.rawAdds + row.rawReduces + row.rawFullExits;
  const filteredTotal = row.newBuys + row.adds + row.reduces + row.fullExits;
  const trivialHiddenCount = filterNoise
    ? Math.max(0, rawTotal - filteredTotal)
    : 0;

  const buys = newBuys + adds;
  const sells = reduces + fullExits;
  const total = buys + sells;
  const net = buys - sells;

  let level: StockSignal["level"] = "quiet";
  let label = "Quiet";

  if (total > 0) {
    const buyRatio = buys / total;
    if ((buys >= 3 && buyRatio >= 0.75) || (buys >= 2 && sells === 0 && newBuys >= 1)) {
      level = "strong_buy";
      label = "Strong Buy";
    } else if (net > 0 && buyRatio >= 0.6) {
      level = "bullish";
      label = "Bullish";
    } else if ((sells >= 3 && buyRatio <= 0.25) || (sells >= 2 && buys === 0 && fullExits >= 1)) {
      level = "strong_sell";
      label = "Strong Sell";
    } else if (net < 0 && buyRatio <= 0.4) {
      level = "bearish";
      label = "Bearish";
    } else {
      level = "mixed";
      label = "Mixed";
    }
  }

  return {
    level,
    label,
    quarter: targetQuarter,
    newBuys,
    adds,
    reduces,
    fullExits,
    buys,
    sells,
    net,
    buyImpactPct,
    sellImpactPct,
    trivialHiddenCount,
  };
}

export function signalRankScore(signal: StockSignal): number {
  const levelWeight: Record<StockSignal["level"], number> = {
    strong_buy: 400,
    bullish: 200,
    mixed: 0,
    quiet: -10,
    bearish: -200,
    strong_sell: -400,
    untracked: -900,
  };
  return levelWeight[signal.level] + signal.net * 10 + (signal.buyImpactPct - signal.sellImpactPct);
}

export function formatCurrency(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1000 ? 0 : 2,
    minimumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatCompactCurrency(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("en-US");
}

export function formatPct(
  value: number | null | undefined,
  decimals = 2
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(decimals)}%`;
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "Not synced";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "Recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
