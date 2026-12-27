"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { M3Icon } from "./M3Icon";

interface AddTickerModalProps {
  open: boolean;
  onClose: () => void;
  onAddTickers: (rawInput: string) => void;
  availableSymbols: Set<string>;
  watchedSymbols: Set<string>;
}

const POPULAR_SUGGESTIONS = ["V", "MA", "DIS", "COF", "GE", "DHR", "IBKR", "ZTS", "BRK.A", "GOOG"];

export function AddTickerModal({
  open,
  onClose,
  onAddTickers,
  availableSymbols,
  watchedSymbols,
}: AddTickerModalProps) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setValue("");
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const suggestions = useMemo(() => {
    const out: string[] = [];
    for (const sym of POPULAR_SUGGESTIONS) {
      if (availableSymbols.has(sym) && !watchedSymbols.has(sym)) {
        out.push(sym);
      }
    }
    if (out.length < 6) {
      for (const sym of Array.from(availableSymbols)) {
        if (!watchedSymbols.has(sym) && !out.includes(sym)) {
          out.push(sym);
          if (out.length >= 6) break;
        }
      }
    }
    return out.slice(0, 6);
  }, [availableSymbols, watchedSymbols]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    onAddTickers(value);
    setValue("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center m3md:items-center m3md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-ticker-dialog-title"
    >
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-md-scrim"
        onClick={onClose}
      />

      {/* Mobile Modal Bottom Sheet -> Desktop M3 Dialog */}
      <div className="animate-sheet-up relative z-10 w-full max-w-[520px] rounded-t-md-xl bg-md-surface-container-low pb-6 shadow-md-3 m3md:rounded-md-xl m3md:bg-md-surface-container-high m3md:p-6">
        {/* Mobile Drag Handle */}
        <div className="flex justify-center py-4 m3md:hidden">
          <span className="h-1 w-8 rounded-md-full bg-md-on-surface-variant opacity-40" />
        </div>

        <div className="px-6 m3md:px-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-md-full bg-md-primary-container text-md-on-primary-container">
                <M3Icon name="bookmark_add" size={24} />
              </span>
              <div>
                <h2
                  id="add-ticker-dialog-title"
                  className="md-headline-small text-md-on-surface"
                >
                  Add Tickers
                </h2>
                <p className="md-body-medium text-md-on-surface-variant">
                  Track one or more symbols in your personal watchlist.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close add tickers dialog"
              className="md-icon-btn -mr-2 -mt-2"
            >
              <M3Icon name="close" size={24} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="modal-add-ticker-input"
                className="md-label-medium mb-2 block text-md-on-surface-variant"
              >
                Ticker symbols (comma or space separated)
              </label>
              <input
                ref={inputRef}
                id="modal-add-ticker-input"
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="e.g. V, MA, COST, BRK.B"
                className="md-field-outlined md-body-large w-full px-4 font-mono uppercase placeholder:font-sans placeholder:normal-case"
              />
            </div>

            {suggestions.length > 0 && (
              <div>
                <p className="md-label-medium mb-2 text-md-on-surface-variant">
                  Quick add from synced snapshots
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => {
                        onAddTickers(sym);
                        onClose();
                      }}
                      className="md-chip md-state-layer"
                    >
                      <M3Icon name="add" size={18} />
                      <span className="font-mono">{sym}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="md-btn md-btn-text md-state-layer"
              >
                Cancel
              </button>
              <button
                id="modal-add-ticker-submit"
                type="submit"
                disabled={!value.trim()}
                className="md-btn md-btn-filled md-btn-with-icon md-state-layer"
              >
                <M3Icon name="add" size={18} />
                <span>Add to Watchlist</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
