"use client";

import { useMemo, useState } from "react";
import { compareQuarters } from "@/lib/signals";
import type { QuarterSummary } from "@/lib/types";
import { M3Icon } from "./M3Icon";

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
    return metric === "count"
      ? Math.ceil(m * 1.15)
      : Number((m * 1.18).toFixed(2));
  }, [rows, metric]);

  const activeRow =
    rows.find((r) => r.quarter === hoveredQuarter) ??
    rows.find((r) => r.quarter === selectedQuarter) ??
    rows[rows.length - 1] ??
    null;

  if (rows.length === 0) {
    return (
      <div className="md-card-outlined md-body-medium p-5 text-md-on-surface-variant">
        No multi-quarter superinvestor activity recorded yet.
      </div>
    );
  }

  // SVG coordinate space
  const width = 680;
  const height = 220;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 20;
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
      className="md-card-outlined overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-container-low px-4 py-3">
        <div>
          <h2 className="md-title-medium text-md-on-surface">
            Multi-Quarter Activity Trend
          </h2>
          <p className="md-body-small text-md-on-surface-variant">
            Select a quarter bar to filter the activity table below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Legend */}
          <div className="md-label-small hidden items-center gap-3 text-md-on-surface-variant m3md:flex">
            {metric === "count" ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-md-tertiary" />
                  New Buy
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-md-tertiary opacity-45" />
                  Add
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-md-error opacity-45" />
                  Reduce
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-md-error" />
                  Exit
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-md-tertiary" />
                  Buy Impact %
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-md-error" />
                  Sell Impact %
                </span>
              </>
            )}
          </div>

          {/* M3 Segmented Filter Chips */}
          <div className="flex items-center gap-2">
            <button
              id="chart-metric-count"
              type="button"
              onClick={() => setMetric("count")}
              className={`md-chip md-state-layer ${
                metric === "count" ? "md-chip-selected" : ""
              }`}
            >
              {metric === "count" && <M3Icon name="check" size={18} />}
              <span>Funds</span>
            </button>
            <button
              id="chart-metric-impact"
              type="button"
              onClick={() => setMetric("impact")}
              className={`md-chip md-state-layer ${
                metric === "impact" ? "md-chip-selected" : ""
              }`}
            >
              {metric === "impact" && <M3Icon name="check" size={18} />}
              <span>Impact %</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-md-surface px-4 pb-4 pt-3">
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
              className="stroke-md-outline-variant"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={height - padBottom - 4}
              y2={height - padBottom - 4}
              className="stroke-md-outline-variant"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={baselineY}
              y2={baselineY}
              className="stroke-md-outline"
              strokeWidth={1}
            />

            {/* Y-axis labels */}
            <text
              x={padLeft - 8}
              y={padTop + 8}
              textAnchor="end"
              className="fill-md-on-surface-variant font-mono text-[10px]"
            >
              {metric === "count" ? `+${maxVal}` : `+${maxVal.toFixed(1)}%`}
            </text>
            <text
              x={padLeft - 8}
              y={baselineY + 3}
              textAnchor="end"
              className="fill-md-on-surface-variant font-mono text-[10px]"
            >
              0
            </text>
            <text
              x={padLeft - 8}
              y={height - padBottom}
              textAnchor="end"
              className="fill-md-on-surface-variant font-mono text-[10px]"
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

              const newBuyH = metric === "count" ? scale(r.newBuys) : buyH;
              const addH = metric === "count" ? scale(r.adds) : 0;

              const exitH = metric === "count" ? scale(r.fullExits) : sellH;
              const redH = metric === "count" ? scale(r.reduces) : 0;

              return (
                <g
                  key={r.quarter}
                  role="button"
                  tabIndex={0}
                  aria-label={`${r.quarter}: ${r.newBuys} new buys, ${r.adds} adds, ${r.reduces} reduces, ${r.fullExits} exits`}
                  onClick={() => onSelectQuarter(isSelected ? null : r.quarter)}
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
                    rx={8}
                    className={
                      isSelected
                        ? "fill-md-secondary-container stroke-md-primary"
                        : isHovered
                        ? "fill-md-surface-container-high"
                        : "fill-transparent"
                    }
                    fillOpacity={isSelected ? 0.55 : isHovered ? 0.7 : 0}
                    strokeWidth={isSelected ? 1.5 : 0}
                  />

                  {/* Positive stack: New Buys near baseline, Adds stacked above */}
                  {newBuyH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY - newBuyH}
                      width={barW}
                      height={newBuyH}
                      rx={addH > 0 ? 0 : 4}
                      className="fill-md-tertiary transition-all duration-200"
                    />
                  )}
                  {addH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY - newBuyH - addH}
                      width={barW}
                      height={addH}
                      rx={4}
                      className="fill-md-tertiary transition-all duration-200"
                      fillOpacity={0.45}
                    />
                  )}

                  {/* Negative stack: Full Exits near baseline, Reduces stacked below */}
                  {exitH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY}
                      width={barW}
                      height={exitH}
                      rx={redH > 0 ? 0 : 4}
                      className="fill-md-error transition-all duration-200"
                    />
                  )}
                  {redH > 0 && (
                    <rect
                      x={bx}
                      y={baselineY + exitH}
                      width={barW}
                      height={redH}
                      rx={4}
                      className="fill-md-error transition-all duration-200"
                      fillOpacity={0.45}
                    />
                  )}

                  {/* Value labels */}
                  {r.buyTotal > 0 && (
                    <text
                      x={cx}
                      y={Math.max(padTop - 4, baselineY - buyH - 4)}
                      textAnchor="middle"
                      className="fill-md-tertiary font-mono text-[10px] font-medium tabular-nums"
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
                      className="fill-md-error font-mono text-[10px] font-medium tabular-nums"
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
                    className={`font-mono text-[11px] tabular-nums ${
                      isSelected
                        ? "fill-md-primary font-semibold"
                        : "fill-md-on-surface-variant"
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
          <div className="md-body-small mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-md-outline-variant pt-3 tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="md-label-large font-mono text-md-on-surface">
                {activeRow.quarter}
              </span>
              <span className="whitespace-nowrap text-md-on-surface-variant">
                New Buys:{" "}
                <strong className="font-mono text-md-tertiary">
                  {activeRow.newBuys}
                </strong>
              </span>
              <span className="whitespace-nowrap text-md-on-surface-variant">
                Adds:{" "}
                <strong className="font-mono text-md-tertiary">
                  {activeRow.adds}
                </strong>
              </span>
              <span className="whitespace-nowrap text-md-on-surface-variant">
                Reduces:{" "}
                <strong className="font-mono text-md-error">
                  {activeRow.reduces}
                </strong>
              </span>
              <span className="whitespace-nowrap text-md-on-surface-variant">
                Full Exits:{" "}
                <strong className="font-mono text-md-error">
                  {activeRow.fullExits}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono">
              <span className="whitespace-nowrap text-md-on-surface-variant">
                Net:{" "}
                <strong
                  className={
                    activeRow.netCount > 0
                      ? "text-md-tertiary"
                      : activeRow.netCount < 0
                      ? "text-md-error"
                      : "text-md-on-surface"
                  }
                >
                  {activeRow.netCount > 0
                    ? `+${activeRow.netCount}`
                    : activeRow.netCount}
                </strong>
              </span>
              <span className="text-md-outline">·</span>
              <span className="whitespace-nowrap text-md-on-surface-variant">
                Impact:{" "}
                <strong
                  className={
                    activeRow.netImpact > 0
                      ? "text-md-tertiary"
                      : activeRow.netImpact < 0
                      ? "text-md-error"
                      : "text-md-on-surface"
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
                  className="md-btn md-btn-text md-state-layer !h-9 !px-3"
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
