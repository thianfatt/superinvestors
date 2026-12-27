"use client";

import type { ActivityActionType, SignalLevel } from "@/lib/types";

interface SignalBadgeProps {
  level: SignalLevel;
  label: string;
  compact?: boolean;
}

const SIGNAL_STYLES: Record<SignalLevel, string> = {
  strong_buy:
    "bg-bull-bg text-bull border-[color:var(--color-bull-border)]",
  bullish:
    "bg-bull-bg text-bull border-[color:var(--color-bull-border)]",
  mixed:
    "bg-mixed-bg text-mixed border-[color:var(--color-mixed-border)]",
  bearish:
    "bg-bear-bg text-bear border-[color:var(--color-bear-border)]",
  strong_sell:
    "bg-bear-bg text-bear border-[color:var(--color-bear-border)]",
  quiet:
    "bg-subtle text-muted border-hairline",
  untracked:
    "bg-subtle text-faint border-hairline",
};

export function SignalBadge({ level, label, compact = false }: SignalBadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border font-medium tracking-tight ${
        compact ? "px-1.5 py-0.5 text-[11px] leading-none" : "px-2 py-0.5 text-xs"
      } ${SIGNAL_STYLES[level]}`}
    >
      {label}
    </span>
  );
}

interface ActionBadgeProps {
  actionType: ActivityActionType | "hold";
  text: string;
}

export function ActionBadge({ actionType, text }: ActionBadgeProps) {
  const cls =
    actionType === "buy"
      ? "bg-bull text-white border-transparent"
      : actionType === "add"
      ? "bg-bull-bg text-bull border-[color:var(--color-bull-border)]"
      : actionType === "sell"
      ? "bg-bear text-white border-transparent"
      : actionType === "reduce"
      ? "bg-bear-bg text-bear border-[color:var(--color-bear-border)]"
      : "bg-subtle text-muted border-hairline";

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none tabular-nums ${cls}`}
    >
      {text}
    </span>
  );
}

interface MiniFlowBarProps {
  buys: number;
  sells: number;
}

export function MiniFlowBar({ buys, sells }: MiniFlowBarProps) {
  const total = buys + sells;
  if (total === 0) {
    return (
      <div className="h-1 w-full overflow-hidden rounded-full bg-hairline" />
    );
  }
  const buyPct = (buys / total) * 100;
  return (
    <div
      className="flex h-1 w-full overflow-hidden rounded-full bg-bear/75"
      aria-label={`${buys} buys vs ${sells} sells`}
    >
      <div
        className="h-full bg-bull transition-all duration-300"
        style={{ width: `${buyPct}%` }}
      />
    </div>
  );
}
