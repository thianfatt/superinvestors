"use client";

import type { ActivityActionType, SignalLevel } from "@/lib/types";
import { M3Icon } from "./M3Icon";

interface SignalBadgeProps {
  level: SignalLevel;
  label: string;
  compact?: boolean;
}

const SIGNAL_STYLES: Record<SignalLevel, { cls: string; icon: string }> = {
  strong_buy: {
    cls: "bg-md-tertiary text-md-on-tertiary",
    icon: "trending_up",
  },
  bullish: {
    cls: "bg-md-tertiary-container text-md-on-tertiary-container",
    icon: "north_east",
  },
  mixed: {
    cls: "bg-md-secondary-container text-md-on-secondary-container",
    icon: "swap_vert",
  },
  bearish: {
    cls: "bg-md-error-container text-md-on-error-container",
    icon: "south_east",
  },
  strong_sell: {
    cls: "bg-md-error text-md-on-error",
    icon: "trending_down",
  },
  quiet: {
    cls: "bg-md-surface-container-highest text-md-on-surface-variant",
    icon: "remove",
  },
  untracked: {
    cls: "bg-md-surface-container-high text-md-on-surface-variant border border-md-outline-variant",
    icon: "help",
  },
};

export function SignalBadge({ level, label, compact = false }: SignalBadgeProps) {
  const cfg = SIGNAL_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md-sm ${
        compact ? "md-label-small px-2 py-0.5" : "md-label-medium px-2.5 py-1"
      } ${cfg.cls}`}
    >
      {!compact && <M3Icon name={cfg.icon} size={16} />}
      <span>{label}</span>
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
      ? "bg-md-tertiary text-md-on-tertiary"
      : actionType === "add"
      ? "bg-md-tertiary-container text-md-on-tertiary-container"
      : actionType === "sell"
      ? "bg-md-error text-md-on-error"
      : actionType === "reduce"
      ? "bg-md-error-container text-md-on-error-container"
      : "bg-md-surface-container-highest text-md-on-surface-variant";

  return (
    <span
      className={`md-label-small inline-flex items-center whitespace-nowrap rounded-md-sm px-2 py-0.5 font-mono tabular-nums ${cls}`}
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
      <div className="h-1.5 w-full overflow-hidden rounded-md-full bg-md-surface-container-highest" />
    );
  }
  const buyPct = (buys / total) * 100;
  return (
    <div
      className="flex h-1.5 w-full overflow-hidden rounded-md-full bg-md-error"
      aria-label={`${buys} buys vs ${sells} sells`}
    >
      <div
        className="h-full bg-md-tertiary transition-all duration-300"
        style={{ width: `${buyPct}%` }}
      />
    </div>
  );
}
