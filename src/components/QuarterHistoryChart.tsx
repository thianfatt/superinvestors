"use client";

import { useMemo, useState } from "react";
import type { QuarterSummary } from "@/lib/types";
import { compareQuarters } from "@/lib/signals";

interface QuarterHistoryChartProps {
  history: QuarterSummary[];
  filterNoise: boolean;
  selectedQuarter: string | null;
  onSelectQuarter: (quarter: string | null) => void;
}

export function QuarterHistoryChart({
  history,
  filterNoise,
  selectedQuarter,
  onSelectQuarter,
}: QuarterHistoryChartProps) {
  const [metric, setMetric] = useState<"count" | "impact">("count");
  const [hoveredQuarter, setHoveredQuarter] = useState<string | null>(null);

  const ordered = useMemo(
    () => [...history].sort((a, b) => compareQuarters(a.quarter, b.quarter)),
    [history]
  );

  const rows = useMemo(() => {
    return ordered.map((q) => {
      const newBuys = filterNoise ? q.newBuys : q.rawNewBuys;
      const adds = filterNoise ? q.adds : q.rawAdds;
      const reduces = filterNoise ? q.reduces : q.rawReduces;
      const fullExits = filterNoise ? q.fullExits : q.rawFullExits;
      const buyImpact = filterNoise ? q.buyImpactPct : q.rawBuyImpactPct;
      const sellImpact = filterNoise ? q.sellImpactPct : q.rawSellImpactPct;
      const buyTotal = metric === "count" ? newBuys + adds : buyImpact;
      const sellTotal = metric === "count" ? reduces + fullExits : sellImpact;
      return {
        quarter: q.quarter,
        shortLabel: q.quarter.replace("20", "'"),
        newBuys,
        adds,
        reduces,
        fullExits,
        buyImpact,
        sellImpact,
        buyTotal,
        sellTotal,
        netCount: newBuys + adds - (reduces + fullExits),
        netImpact: Number((buyImpact - sellImpact).toFixed(2)),
      };
    });
  }, [ordered, filterNoise, metric]);

  const maxVal = useMemo(() => {
    let m = 0;
    for (const r of rows) {
      if (r.buyTotal > m) m = r.buyTotal;
      if (r.sellTotal > m) m = r.sellTotal;
    }
    if (m === 0) return metric === "count" ? 4 : 1;
    return metric === "count" ? Math.ceil(m * 1.15) : Number((m * 1.18).toFixed(2));
  }, [rows, metric]);

  const activeRow =
    rows.find((r) => r.quarter === hoveredQuarter) ??
    rows.find((r) => r.quarter === selectedQuarter) ??
    rows[rows.length - 1] ??
    null;

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-hairline bg-surface p-5 text-sm text-muted">
        No multi-quarter superinvestor activity recorded yet.
      </div>
    );
  }

  // SVG coordinate space
  const width = 680;
  const height = 216;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const baselineY = padTop + innerH / 2;
  const halfH = innerH / 2 - 4;
  const colW = innerW / rows.length;
  const barW = Math.min(44, Math.max(18, colW * 0.56));

  return (
    <section
      aria-label="Multi-quarter accumulation and distribution"
      className="rounded-lg border border-hairline bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-3">
        <div>
          <h2 className="font-serif text-base font-semibold text-ink">
            Multi-Quarter Activity Trend
          </h2>
          <p className="text-xs text-muted">
            Click a quarter bar to filter the activity table below.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Legend */}
          <div className="hidden items-center gap-3 text-[11px] text-muted sm:flex">
            {metric === "count" ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-bull" />
                  New Buy
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-bull/45" />
                  Add
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-bear/45" />
                  Reduce
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-bear" />
                  Exit
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-bull" />
                  Buy Impact %
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-bear" />
                  Sell Impact %
                </span>
              </>
            )}
          </div>

          <div className="inline-flex rounded border border-hairline bg-paper p-0.5 text-[11px]">
            <button
              id="chart-metric-count"
              type="button"
              onClick={() => setMetric("count")}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                metric === "count"
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              Funds
            </button>
            <button
              id="chart-metric-impact"
              type="button"
              onClick={() => setMetric("impact")}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                metric === "impact"
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              Impact %
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 pb-3 pt-2">
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full min-w-[480px]"
            role="img"
            aria-label="Diverging bar chart of quarterly superinvestor buys above zero and sells below zero"
          >
            {/* Reference grid lines */}
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={padTop + 4}
              y2={padTop + 4}
              className="stroke-hairline"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={height - padBottom - 4}
              y2={height - padBottom - 4}
              className="stroke-hairline"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={baselineY}
              y2={baselineY}
              className="stroke-faint"
              strokeWidth={1}
            />

            {/* Y-axis labels */}
            <text
              x={padLeft - 8}
              y={padTop + 8}
              textAnchor="end"
              className="fill-faint font-mono text-[10px]"
            >
              {metric === "count" ? `+${maxVal}` : `+${maxVal.toFixed(1)}%`}
            </text>
            <text
              x={padLeft - 8}
              y={baselineY + 3}
              textAnchor="end"
              className="fill-muted font-mono text-[10px]"
            >
              0
            </text>
            <text
              x={padLeft - 8}
              y={height - padBottom}
              textAnchor="end"
              className="fill-faint font-mono text-[10px]"
            >
              {metric === "count" ? `-${maxVal}` : `-${maxVal.toFixed(1)}%`}
            </text>

            {/* Bars per quarter */}
            {rows.map((r, idx) => {
              const cx = padLeft + colW * idx + colW / 2;
              const bx = cx - barW / 2;
              const isSelected = selectedQuarter === r.quarter;
              const isHovered = hoveredQuarter === r.quarter;

              const scale = (v: number) => (v / maxVal) * halfH;

              const buyH = scale(r.buyTotal);
              const sellH = scale(r.sellTotal);

              const newBuyH =
                metric === "count" ? scale(r.newBuys) : buyH;
              const addH = metric === "count" ? scale(r.adds) : 0;

              const exitH =
                metric === "count" ? scale(r.fullExits) : sellH;
              const redH = metric === "count" ? scale(r.reduces) : 0;

              return (
                <g
                  key={r.quarter}
                  role="button"
                  tabIndex={0}
                  aria-label={`${r.quarter}: ${r.newBuys} new buys, ${r.adds} adds, ${r.reduces} reduces, ${r.fullExits} exits`}
                  onClick={() =>
                    onSelectQuarter(isSelected ? null : r.quarter)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectQuarter(isSelected ? null : r.quarter);
                    }
                  }}
                  onMouseEnter={() => setHoveredQuarter(r.quarter)}
                  onMouseLeave={() => setHoveredQuarter(null)}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Column highlight */}
                  <rect
                    x={padLeft + colW * idx + 2}
                    y={padTop - 4}
                    width={colW - 4}
                    height={innerH + 8}
                    rx={4}
                    className={
                      isSelected
                        ? "fill-subtle stroke-faint"
                        : isHovered
                        ? "fill-subtle/70"
                        : "fill-transparent"
                    }
                    strokeWidth={isSelected ? 1 : 0}
                  />

                  {/* Positive stack: New Buys near baseline, Adds stacked above */}
                  {newBuyH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY - newBuyH}
                      width={barW}
                      height={newBuyH}
                      rx={addH > 0 ? 0 : 2}
                      className="fill-bull transition-all duration-200"
                    />
                  )}
                  {addH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY - newBuyH - addH}
                      width={barW}
                      height={addH}
                      rx={2}
                      className="fill-bull/45 transition-all duration-200"
                    />
                  )}

                  {/* Negative stack: Full Exits near baseline, Reduces stacked below */}
                  {exitH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY}
                      width={barW}
                      height={exitH}
                      rx={redH > 0 ? 0 : 2}
                      className="fill-bear transition-all duration-200"
                    />
                  )}
                  {redH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY + exitH}
                      width={barW}
                      height={redH}
                      rx={2}
                      className="fill-bear/45 transition-all duration-200"
                    />
                  )}

                  {/* Small value labels */}
                  {r.buyTotal > 0 && (
                    <text
                      x={cx}
                      y={Math.max(padTop - 4, baselineY - buyH - 4)}
                      textAnchor="middle"
                      className="fill-bull font-mono text-[10px] font-medium tabular-nums"
                    >
                      {metric === "count"
                        ? `+${r.buyTotal}`
                        : `+${r.buyTotal.toFixed(1)}%`}
                    </text>
                  )}
                  {r.sellTotal > 0 && (
                    <text
                      x={cx}
                      y={Math.min(
                        height - padBottom + 4,
                        baselineY + sellH + 11
                      )}
                      textAnchor="middle"
                      className="fill-bear font-mono text-[10px] font-medium tabular-nums"
                    >
                      {metric === "count"
                        ? `-${r.sellTotal}`
                        : `-${r.sellTotal.toFixed(1)}%`}
                    </text>
                  )}

                  {/* X-axis label */}
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    className={`font-mono text-[10.5px] tabular-nums ${
                      isSelected ? "fill-ink font-semibold" : "fill-muted"
                    }`}
                  >
                    {r.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Interactive Readout Strip */}
        {activeRow && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-mono font-semibold text-ink">
                {activeRow.quarter}
              </span>
              <span className="text-muted">
                New Buys:{" "}
                <strong className="font-mono text-bull">
                  {activeRow.newBuys}
                </strong>
              </span>
              <span className="text-muted">
                Adds:{" "}
                <strong className="font-mono text-bull">
                  {activeRow.adds}
                </strong>
              </span>
              <span className="text-muted">
                Reduces:{" "}
                <strong className="font-mono text-bear">
                  {activeRow.reduces}
                </strong>
              </span>
              <span className="text-muted">
                Full Exits:{" "}
                <strong className="font-mono text-bear">
                  {activeRow.fullExits}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono">
              <span className="text-muted">
                Net:{" "}
                <strong
                  className={
                    activeRow.netCount > 0
                      ? "text-bull"
                      : activeRow.netCount < 0
                      ? "text-bear"
                      : "text-ink"
                  }
                >
                  {activeRow.netCount > 0 ? `+${activeRow.netCount}` : activeRow.netCount}
                </strong>
              </span>
              <span className="text-faint">·</span>
              <span className="text-muted">
                Impact:{" "}
                <strong
                  className={
                    activeRow.netImpact > 0
                      ? "text-bull"
                      : activeRow.netImpact < 0
                      ? "text-bear"
                      : "text-ink"
                  }
                >
                  {activeRow.netImpact > 0 ? "+" : ""}
                  {activeRow.netImpact.toFixed(2)}%
                </strong>
              </span>
              {selectedQuarter && (
                <button
                  type="button"
                  onClick={() => onSelectQuarter(null)}
                  className="ml-1 font-sans text-[11px] font-medium text-muted underline hover:text-ink"
                >
                  Clear filter
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
