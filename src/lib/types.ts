export type ActivityActionType = "buy" | "add" | "reduce" | "sell";

export interface ActivityMove {
  quarter: string;
  manager: string;
  actionType: ActivityActionType;
  actionText: string;
  pctChange: number;
  shareChange: number;
  portfolioImpactPct: number;
  estimatedValue: number | null;
  isTrivial: boolean;
}

export interface QuarterSummary {
  quarter: string;
  newBuys: number;
  adds: number;
  reduces: number;
  fullExits: number;
  rawNewBuys: number;
  rawAdds: number;
  rawReduces: number;
  rawFullExits: number;
  buyImpactPct: number;
  sellImpactPct: number;
  rawBuyImpactPct: number;
  rawSellImpactPct: number;
}

export interface HolderPosition {
  manager: string;
  portfolioPct: number;
  recentActivity: string;
  recentActionType: ActivityActionType | "hold";
  shares: number;
  value: number;
}

export interface InsiderSummary6M {
  buyTransactions: number;
  buyTotal: number;
  sellTransactions: number;
  sellTotal: number;
}

export interface InsiderTrade {
  filingDate: string;
  filingTime: string;
  formUrl: string | null;
  reportingName: string;
  relationship: string;
  transactionDate: string;
  type: "Purchase" | "Sale" | "Other";
  shares: number;
  price: number;
  amount: number;
  directIndirect: string;
}

export type SignalLevel =
  | "strong_buy"
  | "bullish"
  | "mixed"
  | "bearish"
  | "strong_sell"
  | "quiet"
  | "untracked";

export interface StockSignal {
  level: SignalLevel;
  label: string;
  quarter: string | null;
  newBuys: number;
  adds: number;
  reduces: number;
  fullExits: number;
  buys: number;
  sells: number;
  net: number;
  buyImpactPct: number;
  sellImpactPct: number;
  trivialHiddenCount: number;
}

export interface StockData {
  symbol: string;
  tracked: boolean;
  companyName: string;
  sector: string | null;
  ownershipCount: number;
  ownershipRank: number | null;
  pctOfAllPortfolios: number;
  holdPrice: number | null;
  latestQuarter: string | null;
  latestActiveQuarter: string | null;
  holders: HolderPosition[];
  activities: ActivityMove[];
  quarterHistory: QuarterSummary[];
  insiderSummary: InsiderSummary6M;
  insiderTrades: InsiderTrade[];
  fetchedAt: string;
  cached: boolean;
  error?: string;
}

export interface DiscoveryMoveRow {
  symbol: string;
  name: string;
  portfolioPct: number;
  count: number;
  holdPrice: number | null;
  currentPrice: number | null;
  week52Low: number | null;
  pctAbove52Low: number | null;
  week52High: number | null;
}

export interface DiscoveryMoveSet {
  period: string;
  totalReported: number;
  rows: DiscoveryMoveRow[];
}

export interface BigBetRow {
  symbol: string;
  name: string;
  maxPortfolioPct: number;
  ownershipCount: number;
}

export interface DiscoveryInsiderBuy {
  dateFiled: string;
  symbol: string;
  companyName: string;
  totalValue: number;
  price: number;
}

export interface DiscoveryData {
  latestQuarter: string;
  superinvestorCount: number;
  topBuys: {
    quarterByCount: DiscoveryMoveSet;
    quarterByPct: DiscoveryMoveSet;
    halfYearByCount: DiscoveryMoveSet;
    halfYearByPct: DiscoveryMoveSet;
  };
  topSells: {
    quarterByCount: DiscoveryMoveSet;
    quarterByPct: DiscoveryMoveSet;
    halfYearByCount: DiscoveryMoveSet;
    halfYearByPct: DiscoveryMoveSet;
  };
  bigBets: BigBetRow[];
  insiderBuys: DiscoveryInsiderBuy[];
  fetchedAt: string;
  cached: boolean;
}

export interface WatchlistItem {
  symbol: string;
  tags: string[];
  notes: string;
  addedAt: string;
}

export type SortOption =
  | "custom"
  | "most_bullish"
  | "most_bearish"
  | "most_owned"
  | "az";

export interface UserPrefs {
  filterNoise: boolean;
  theme: "light" | "dark";
  sortBy: SortOption;
}

export interface WatchlistApiResponse {
  stocks: Record<string, StockData>;
  latestQuarter: string | null;
  superinvestorCount: number;
  fetchedAt: string;
}
