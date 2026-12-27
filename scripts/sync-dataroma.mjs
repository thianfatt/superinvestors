import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const DATAROMA_BASE = "https://www.dataroma.com";
const ROOT_DIR = process.cwd();
const TICKERS_FILE = path.join(ROOT_DIR, "tickers.json");
const DATA_DIR = path.join(ROOT_DIR, "public", "data");
const STOCKS_DIR = path.join(DATA_DIR, "stocks");
const TICKER_REGEX = /^[A-Z0-9.-]{1,10}$/;

const TRIVIAL_SHARE_CHANGE_PCT = 5;
const TRIVIAL_PORTFOLIO_IMPACT_PCT = 0.05;

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
};

// Polite concurrency limiter (max 3 concurrent, 140ms spacing)
const MAX_CONCURRENCY = 3;
const MIN_SPACING_MS = 140;
let activeRequests = 0;
let lastStartTime = 0;
const waitQueue = [];

function acquireSlot() {
  return new Promise((resolve) => {
    const attempt = () => {
      if (activeRequests >= MAX_CONCURRENCY) {
        waitQueue.push(attempt);
        return;
      }
      const now = Date.now();
      const waitMs = Math.max(0, lastStartTime + MIN_SPACING_MS - now);
      if (waitMs > 0) {
        setTimeout(attempt, waitMs);
        return;
      }
      activeRequests += 1;
      lastStartTime = Date.now();
      resolve();
    };
    attempt();
  });
}

function releaseSlot() {
  activeRequests = Math.max(0, activeRequests - 1);
  const next = waitQueue.shift();
  if (next) next();
}

async function fetchHtml(url) {
  await acquireSlot();
  try {
    const res = await fetch(url, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.text();
  } finally {
    releaseSlot();
  }
}

function parseNumber(raw) {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[$,%\s,]/g, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseNullableNumber(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/[$,%\s,]/g, "").trim();
  if (!cleaned || cleaned === "-" || cleaned === "N/A") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function quarterToOrdinal(quarter) {
  if (!quarter) return 0;
  const match = String(quarter).match(/Q([1-4])\s+(\d{4})/i);
  if (!match) return 0;
  return Number(match[2]) * 4 + Number(match[1]);
}

function compareQuarters(a, b) {
  return quarterToOrdinal(a) - quarterToOrdinal(b);
}

function isTrivialMove(actionType, pctChange, portfolioImpactPct) {
  if (actionType === "add" || actionType === "reduce") {
    return (
      pctChange < TRIVIAL_SHARE_CHANGE_PCT ||
      portfolioImpactPct < TRIVIAL_PORTFOLIO_IMPACT_PCT
    );
  }
  return portfolioImpactPct < TRIVIAL_PORTFOLIO_IMPACT_PCT;
}

function computeQuarterSummary(activities, quarter) {
  const summary = {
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

function parseActionText(rawText) {
  const clean = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!clean) return { actionType: null, pctChange: 0, label: "" };
  if (/^Buy$/i.test(clean)) {
    return { actionType: "buy", pctChange: 100, label: "Buy" };
  }
  const addMatch = clean.match(/^Add\s+([\d.,]+)%?$/i);
  if (addMatch) {
    const pct = parseNumber(addMatch[1]);
    return { actionType: "add", pctChange: pct, label: `Add ${pct.toFixed(2)}%` };
  }
  const redMatch = clean.match(/^Reduce\s+([\d.,]+)%?$/i);
  if (redMatch) {
    const pct = parseNumber(redMatch[1]);
    return {
      actionType: "reduce",
      pctChange: pct,
      label: `Reduce ${pct.toFixed(2)}%`,
    };
  }
  const sellMatch = clean.match(/^Sell\s+([\d.,]+)%?$/i);
  if (sellMatch) {
    const pct = parseNumber(sellMatch[1]);
    return {
      actionType: "sell",
      pctChange: pct || 100,
      label: `Sell ${pct ? pct.toFixed(2) : "100.00"}%`,
    };
  }
  return { actionType: null, pctChange: 0, label: clean };
}

function parseHomePage(html) {
  const $ = cheerio.load(html);
  let latestQuarter = "";
  const qText = $("#port_body ul p").first().text().trim();
  const qMatch = qText.match(/Q[1-4]\s+\d{4}/i);
  if (qMatch) {
    latestQuarter = qMatch[0].toUpperCase().replace(/\s+/, " ");
  } else {
    const fallbackMatch = html.match(/Q[1-4]\s+20\d{2}/);
    if (fallbackMatch) latestQuarter = fallbackMatch[0];
  }

  let superinvestorCount = 0;
  const countMatch = $("#ft1").text().match(/(\d+)\s+Superinvestors/i);
  if (countMatch) superinvestorCount = Number(countMatch[1]);

  const bigBets = [];
  $("table#bigbets tbody tr").each((_, tr) => {
    const tds = $(tr).find("td");
    const link = tds.eq(0).find('a[href*="stock.php"]').first();
    if (!link.length) return;
    const spanText = link.find("span").text().trim();
    const fullText = link.text().trim();
    const symbol = fullText.replace(spanText, "").trim().toUpperCase();
    const name = spanText.replace(/^\s*-\s*/, "").trim() || symbol;
    const maxPortfolioPct = parseNumber(tds.eq(1).text());
    const ownershipCount = Math.round(parseNumber(tds.eq(2).text()));
    if (symbol) bigBets.push({ symbol, name, maxPortfolioPct, ownershipCount });
  });

  const insiderBuys = [];
  $("#ins table tbody tr").each((i, tr) => {
    if (i >= 50) return false;
    const tds = $(tr).find("td");
    if (tds.length < 4) return;
    const dateFiled = tds.eq(0).text().replace(/\s+/g, " ").trim();
    const stockTd = tds.eq(1);
    const symbol = stockTd.find("a").first().text().trim().toUpperCase();
    if (!symbol) return;
    const rawStockText = stockTd.text().replace(/\s+/g, " ").trim();
    const companyName = rawStockText
      .replace(new RegExp(`^${symbol}\\s*-?\\s*`, "i"), "")
      .trim();
    const totalValue = parseNumber(tds.eq(2).text());
    const price = parseNumber(tds.eq(3).text());
    insiderBuys.push({
      dateFiled,
      symbol,
      companyName: companyName || symbol,
      totalValue,
      price,
    });
  });

  return {
    latestQuarter: latestQuarter || "Q3 2026",
    superinvestorCount: superinvestorCount || 83,
    bigBets,
    insiderBuys,
  };
}

function parseMoveSetPage(html) {
  const $ = cheerio.load(html);
  const bolds = $("#p1")
    .find("b")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get();
  const totalReported = bolds.length > 0 ? Math.round(parseNumber(bolds[0])) : 0;
  const period = bolds.length > 1 ? bolds.slice(1).join(" & ") : "Latest Quarter";

  const rows = [];
  $("table#grid tbody tr").each((_, tr) => {
    if (rows.length >= 40) return false;
    const tds = $(tr).find("td");
    if (tds.length < 5) return;
    const symAnchor = tds.eq(0).find("a").first();
    if (!symAnchor.length) return;
    const symbol = symAnchor.text().trim().toUpperCase();
    if (!symbol || symbol.length > 12) return;
    rows.push({
      symbol,
      name: tds.eq(1).text().replace(/\s+/g, " ").trim() || symbol,
      portfolioPct: parseNumber(tds.eq(2).text()),
      count: Math.round(parseNumber(tds.eq(3).text())),
      holdPrice: parseNullableNumber(tds.eq(4).text()),
      currentPrice: parseNullableNumber(tds.eq(5).text()),
      week52Low: parseNullableNumber(tds.eq(6).text()),
      pctAbove52Low: parseNullableNumber(tds.eq(7).text()),
      week52High: parseNullableNumber(tds.eq(8).text()),
    });
  });

  return { period, totalReported, rows };
}

function parseInsiderTrades(html) {
  const $ = cheerio.load(html);
  const trades = [];

  $("table#grid tbody tr").each((idx, tr) => {
    if (idx >= 25) return false;
    const row = $(tr);
    const filingTd = row.find("td.f_date");
    if (!filingTd.length) return;

    const filingTime = filingTd.find("span.f_t").text().trim();
    const formHref = filingTd.find("a").attr("href") ?? null;
    const filingDate = filingTd
      .text()
      .replace(filingTime, "")
      .replace(/\s+/g, " ")
      .trim();

    const reportingName = row.find("td.rep_name").text().replace(/\s+/g, " ").trim();
    const relationship = row.find("td.rel").text().replace(/\s+/g, " ").trim();
    const transactionDate = row.find("td.t_date").text().replace(/\s+/g, " ").trim();
    const tranText = row.find("td.tran_code").text().replace(/\s+/g, " ").trim();

    let type = "Other";
    if (/purchase|buy/i.test(tranText)) type = "Purchase";
    else if (/sale|sell/i.test(tranText)) type = "Sale";

    const shares = Math.round(parseNumber(row.find("td.sh").text()));
    const price = parseNumber(row.find("td.pr").text());
    const amount = Math.round(parseNumber(row.find("td.amt").text()));
    const directIndirect = row.find("td.dir_ind").text().trim() || "—";

    if (reportingName || amount > 0) {
      trades.push({
        filingDate,
        filingTime,
        formUrl: formHref && formHref.startsWith("http") ? formHref : null,
        reportingName,
        relationship,
        transactionDate,
        type,
        shares,
        price,
        amount,
        directIndirect,
      });
    }
  });

  return trades;
}

function parseActivityPage(html, initialQuarter = null) {
  const $ = cheerio.load(html);
  const moves = [];
  let currentQuarter = initialQuarter;

  $("table#grid tbody tr").each((_, tr) => {
    const row = $(tr);
    if (row.hasClass("q_chg")) {
      const text = row.text().replace(/\s+/g, " ").trim();
      const qMatch = text.match(/Q([1-4])\s+(\d{4})/i);
      if (qMatch) currentQuarter = `Q${qMatch[1]} ${qMatch[2]}`;
      return;
    }

    const firmTd = row.find("td.firm");
    if (!firmTd.length || !currentQuarter) return;

    const tds = row.find("td");
    const manager = firmTd.text().replace(/\s+/g, " ").trim();
    const rawAction = tds.eq(2).text().replace(/\s+/g, " ").trim();
    const parsedAction = parseActionText(rawAction);
    if (!parsedAction.actionType) return;

    const shareChange = Math.round(parseNumber(tds.eq(3).text()));
    const portfolioImpactPct = parseNumber(tds.eq(4).text());

    moves.push({
      quarter: currentQuarter,
      manager,
      actionType: parsedAction.actionType,
      actionText: parsedAction.label,
      pctChange: parsedAction.pctChange,
      shareChange,
      portfolioImpactPct,
      estimatedValue: null,
      isTrivial: isTrivialMove(
        parsedAction.actionType,
        parsedAction.pctChange,
        portfolioImpactPct
      ),
    });
  });

  const hasPage2 = $('#pages a[href*="L=2"]').length > 0;
  return { moves, lastQuarter: currentQuarter, hasPage2 };
}

function parseStockPage(html, symbol) {
  const $ = cheerio.load(html);
  const notFound = $("#p1_stc").length > 0 || $("#st_name").length === 0;
  if (notFound) {
    return {
      tracked: false,
      companyName: symbol,
      sector: null,
      ownershipCount: 0,
      ownershipRank: null,
      pctOfAllPortfolios: 0,
      holdPrice: null,
      holders: [],
      insiderSummary: {
        buyTransactions: 0,
        buyTotal: 0,
        sellTransactions: 0,
        sellTotal: 0,
      },
    };
  }

  const rawName = $("#st_name").text().replace(/\s+/g, " ").trim();
  const companyName =
    rawName
      .replace(new RegExp(`\\s*\\(${symbol.replace(/\./g, "\\.")}\\)\\s*$`, "i"), "")
      .trim() ||
    rawName ||
    symbol;

  let sector = null;
  let ownershipCount = 0;
  let ownershipRank = null;
  let pctOfAllPortfolios = 0;
  let holdPrice = null;

  $("#t1 tr").each((_, tr) => {
    const tds = $(tr).find("td");
    if (tds.length < 2) return;
    const label = tds.eq(0).text().replace(/\s+/g, " ").trim().toLowerCase();
    const val = tds.eq(1).text().replace(/\s+/g, " ").trim();

    if (label.startsWith("sector")) sector = val || null;
    else if (label.startsWith("ownership count"))
      ownershipCount = Math.round(parseNumber(val));
    else if (label.startsWith("ownership rank"))
      ownershipRank = parseNullableNumber(val);
    else if (label.includes("% of all portfolios"))
      pctOfAllPortfolios = parseNumber(val);
    else if (label.includes("hold price")) holdPrice = parseNullableNumber(val);
  });

  if (holdPrice == null) {
    holdPrice = parseNullableNumber($("#hold_price #price").text());
  }

  const buysNums = $("#ins_sum tr.buys td.num");
  const sellsNums = $("#ins_sum tr.sells td.num");
  const insiderSummary = {
    buyTransactions: Math.round(parseNumber(buysNums.eq(0).text())),
    buyTotal: Math.round(parseNumber(buysNums.eq(1).text())),
    sellTransactions: Math.round(parseNumber(sellsNums.eq(0).text())),
    sellTotal: Math.round(parseNumber(sellsNums.eq(1).text())),
  };

  const holders = [];
  $("table#grid tbody tr").each((_, tr) => {
    const row = $(tr);
    const firmTd = row.find("td.firm");
    if (!firmTd.length) return;
    const tds = row.find("td");
    const manager = firmTd.text().replace(/\s+/g, " ").trim();
    const portfolioPct = parseNumber(tds.eq(2).text());
    const rawActivity = tds.eq(3).text().replace(/\s+/g, " ").trim();
    const parsedAct = parseActionText(rawActivity);
    const shares = Math.round(parseNumber(tds.eq(4).text()));
    const value = Math.round(parseNumber(tds.eq(5).text()));

    if (manager) {
      holders.push({
        manager,
        portfolioPct,
        recentActivity: parsedAct.label || "Hold",
        recentActionType: parsedAct.actionType ?? "hold",
        shares,
        value,
      });
    }
  });

  holders.sort((a, b) => b.portfolioPct - a.portfolioPct);
  if (ownershipCount === 0 && holders.length > 0) ownershipCount = holders.length;

  return {
    tracked: true,
    companyName,
    sector,
    ownershipCount,
    ownershipRank,
    pctOfAllPortfolios,
    holdPrice,
    holders,
    insiderSummary,
  };
}

async function fetchStock(symbol, latestQuarter, syncedAt) {
  const encoded = encodeURIComponent(symbol);
  const [stockHtml, insiderHtml] = await Promise.all([
    fetchHtml(`${DATAROMA_BASE}/m/stock.php?sym=${encoded}`),
    fetchHtml(
      `${DATAROMA_BASE}/m/ins/ins.php?t=y&sym=${encoded}&o=fd&d=d`
    ).catch(() => ""),
  ]);

  const parsedStock = parseStockPage(stockHtml, symbol);
  const insiderTrades = insiderHtml ? parseInsiderTrades(insiderHtml) : [];

  if (!parsedStock.tracked) {
    return {
      symbol,
      tracked: false,
      companyName: symbol,
      sector: null,
      ownershipCount: 0,
      ownershipRank: null,
      pctOfAllPortfolios: 0,
      holdPrice: null,
      latestQuarter,
      latestActiveQuarter: null,
      holders: [],
      activities: [],
      quarterHistory: [],
      insiderSummary: parsedStock.insiderSummary,
      insiderTrades,
      fetchedAt: syncedAt,
      cached: false,
    };
  }

  let allMoves = [];
  try {
    const actHtml1 = await fetchHtml(
      `${DATAROMA_BASE}/m/activity.php?sym=${encoded}&typ=a&L=1&o=a`
    );
    const page1 = parseActivityPage(actHtml1);
    allMoves = page1.moves;

    const distinctQuarters = new Set(allMoves.map((m) => m.quarter));
    if (page1.hasPage2 && distinctQuarters.size < 9) {
      const actHtml2 = await fetchHtml(
        `${DATAROMA_BASE}/m/activity.php?sym=${encoded}&typ=a&L=2&o=a`
      );
      const page2 = parseActivityPage(actHtml2, page1.lastQuarter);
      const seen = new Set(
        allMoves.map(
          (m) => `${m.quarter}|${m.manager}|${m.actionText}|${m.shareChange}`
        )
      );
      for (const m of page2.moves) {
        const k = `${m.quarter}|${m.manager}|${m.actionText}|${m.shareChange}`;
        if (!seen.has(k)) {
          seen.add(k);
          allMoves.push(m);
        }
      }
    }
  } catch {
    allMoves = [];
  }

  const sortedQuarters = Array.from(
    new Set(allMoves.map((m) => m.quarter))
  ).sort((a, b) => compareQuarters(b, a));
  const keepQuarters = sortedQuarters.slice(0, 8);
  const keepSet = new Set(keepQuarters);

  const effectiveLatestQuarter =
    latestQuarter && compareQuarters(latestQuarter, keepQuarters[0] ?? "") >= 0
      ? latestQuarter
      : keepQuarters[0] ?? latestQuarter;

  const filteredMoves = allMoves
    .filter((m) => keepSet.has(m.quarter))
    .map((m) => ({
      ...m,
      estimatedValue:
        parsedStock.holdPrice != null &&
        effectiveLatestQuarter != null &&
        m.quarter === effectiveLatestQuarter
          ? Math.round(m.shareChange * parsedStock.holdPrice)
          : null,
    }));

  filteredMoves.sort((a, b) => {
    const qDiff = compareQuarters(b.quarter, a.quarter);
    if (qDiff !== 0) return qDiff;
    return b.portfolioImpactPct - a.portfolioImpactPct;
  });

  const quarterHistory = keepQuarters.map((q) =>
    computeQuarterSummary(filteredMoves, q)
  );

  return {
    symbol,
    tracked: true,
    companyName: parsedStock.companyName,
    sector: parsedStock.sector,
    ownershipCount: parsedStock.ownershipCount,
    ownershipRank: parsedStock.ownershipRank,
    pctOfAllPortfolios: parsedStock.pctOfAllPortfolios,
    holdPrice: parsedStock.holdPrice,
    latestQuarter: effectiveLatestQuarter,
    latestActiveQuarter: keepQuarters[0] ?? null,
    holders: parsedStock.holders,
    activities: filteredMoves,
    quarterHistory,
    insiderSummary: parsedStock.insiderSummary,
    insiderTrades,
    fetchedAt: syncedAt,
    cached: false,
  };
}

function loadAndUpdateTickers() {
  let baseTickers = ["AAPL", "MSFT", "AMZN", "GOOGL", "META", "BRK.B", "TSM", "NVDA"];
  if (fs.existsSync(TICKERS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(TICKERS_FILE, "utf8"));
      if (Array.isArray(parsed)) {
        baseTickers = parsed
          .map((t) => String(t).trim().toUpperCase())
          .filter((t) => TICKER_REGEX.test(t));
      }
    } catch {
      // keep defaults
    }
  }

  const extraRaw = process.env.EXTRA_TICKERS || "";
  if (extraRaw.trim()) {
    const extras = extraRaw
      .split(/[\s,;\n\r\t]+/)
      .map((t) => t.trim().toUpperCase().replace(/^\$/, ""))
      .filter((t) => TICKER_REGEX.test(t));
    const set = new Set(baseTickers);
    for (const sym of extras) {
      if (!set.has(sym)) {
        baseTickers.push(sym);
        set.add(sym);
      }
    }
    fs.writeFileSync(TICKERS_FILE, JSON.stringify(baseTickers, null, 2) + "\n", "utf8");
    console.log(`Updated tickers.json (${baseTickers.length} tracked tickers).`);
  }

  return Array.from(new Set(baseTickers));
}

async function main() {
  const startTime = Date.now();
  const syncedAt = new Date().toISOString();
  const watchlistTickers = loadAndUpdateTickers();

  console.log("Fetching Dataroma discovery feeds...");
  const [homeHtml, bqc, bqp, bhc, bhp, sqc, sqp, shc, shp] = await Promise.all([
    fetchHtml(`${DATAROMA_BASE}/m/home.php`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_b.php?q=q&o=c`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_b.php?q=q&o=p`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_b.php?q=h&o=c`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_b.php?q=h&o=p`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_s.php?q=q&o=c`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_s.php?q=q&o=p`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_s.php?q=h&o=c`),
    fetchHtml(`${DATAROMA_BASE}/m/g/portfolio_s.php?q=h&o=p`),
  ]);

  const homeMeta = parseHomePage(homeHtml);
  const discovery = {
    latestQuarter: homeMeta.latestQuarter,
    superinvestorCount: homeMeta.superinvestorCount,
    topBuys: {
      quarterByCount: parseMoveSetPage(bqc),
      quarterByPct: parseMoveSetPage(bqp),
      halfYearByCount: parseMoveSetPage(bhc),
      halfYearByPct: parseMoveSetPage(bhp),
    },
    topSells: {
      quarterByCount: parseMoveSetPage(sqc),
      quarterByPct: parseMoveSetPage(sqp),
      halfYearByCount: parseMoveSetPage(shc),
      halfYearByPct: parseMoveSetPage(shp),
    },
    bigBets: homeMeta.bigBets,
    insiderBuys: homeMeta.insiderBuys,
    fetchedAt: syncedAt,
    cached: false,
  };

  // Combine watchlist tickers + top Discovery tickers (~30 total)
  const symbolSet = new Set(watchlistTickers);
  for (const row of discovery.topBuys.quarterByCount.rows.slice(0, 12)) {
    if (TICKER_REGEX.test(row.symbol)) symbolSet.add(row.symbol);
  }
  for (const row of discovery.topSells.quarterByCount.rows.slice(0, 8)) {
    if (TICKER_REGEX.test(row.symbol)) symbolSet.add(row.symbol);
  }
  for (const bet of discovery.bigBets) {
    if (TICKER_REGEX.test(bet.symbol)) symbolSet.add(bet.symbol);
  }
  let insiderAdded = 0;
  for (const buy of discovery.insiderBuys) {
    if (insiderAdded >= 5) break;
    if (TICKER_REGEX.test(buy.symbol) && !symbolSet.has(buy.symbol)) {
      symbolSet.add(buy.symbol);
      insiderAdded += 1;
    }
  }

  const allSymbols = Array.from(symbolSet);
  console.log(
    `Fetching ${allSymbols.length} stock snapshots (${watchlistTickers.length} watchlist + ${
      allSymbols.length - watchlistTickers.length
    } top discovery)...`
  );

  fs.mkdirSync(STOCKS_DIR, { recursive: true });

  const summaries = {};
  const availableSymbols = [];

  await Promise.all(
    allSymbols.map(async (symbol) => {
      try {
        const stock = await fetchStock(symbol, homeMeta.latestQuarter, syncedAt);
        fs.writeFileSync(
          path.join(STOCKS_DIR, `${symbol}.json`),
          JSON.stringify(stock),
          "utf8"
        );
        availableSymbols.push(symbol);
        summaries[symbol] = {
          symbol: stock.symbol,
          tracked: stock.tracked,
          companyName: stock.companyName,
          sector: stock.sector,
          ownershipCount: stock.ownershipCount,
          ownershipRank: stock.ownershipRank,
          pctOfAllPortfolios: stock.pctOfAllPortfolios,
          holdPrice: stock.holdPrice,
          latestQuarter: stock.latestQuarter,
          latestActiveQuarter: stock.latestActiveQuarter,
          quarterHistory: stock.quarterHistory.slice(0, 1),
          insiderSummary: stock.insiderSummary,
          fetchedAt: stock.fetchedAt,
          cached: true,
          holders: [],
          activities: [],
          insiderTrades: [],
        };
        console.log(
          `  ✓ ${symbol} (${stock.tracked ? `${stock.ownershipCount} funds, ${stock.quarterHistory.length} qtrs` : "untracked"})`
        );
      } catch (err) {
        console.error(`  ✗ ${symbol}: ${err instanceof Error ? err.message : err}`);
      }
    })
  );

  availableSymbols.sort();

  fs.writeFileSync(
    path.join(DATA_DIR, "discovery.json"),
    JSON.stringify(discovery),
    "utf8"
  );

  const indexPayload = {
    latestQuarter: homeMeta.latestQuarter,
    superinvestorCount: homeMeta.superinvestorCount,
    syncedAt,
    trackedTickers: watchlistTickers,
    availableSymbols,
    summaries,
  };

  fs.writeFileSync(
    path.join(DATA_DIR, "index.json"),
    JSON.stringify(indexPayload),
    "utf8"
  );

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(
    `Done in ${elapsed}s — wrote discovery.json, index.json, and ${availableSymbols.length} stock files.`
  );
}

main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
