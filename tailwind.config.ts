import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        paper: "rgb(var(--bg-paper-rgb) / <alpha-value>)",
        surface: "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        subtle: "rgb(var(--bg-subtle-rgb) / <alpha-value>)",
        hairline: "rgb(var(--border-hairline-rgb) / <alpha-value>)",
        ink: "rgb(var(--text-ink-rgb) / <alpha-value>)",
        muted: "rgb(var(--text-muted-rgb) / <alpha-value>)",
        faint: "rgb(var(--text-faint-rgb) / <alpha-value>)",
        bull: "rgb(var(--color-bull-rgb) / <alpha-value>)",
        "bull-soft": "rgb(var(--color-bull-soft-rgb) / <alpha-value>)",
        "bull-bg": "var(--color-bull-bg)",
        bear: "rgb(var(--color-bear-rgb) / <alpha-value>)",
        "bear-soft": "rgb(var(--color-bear-soft-rgb) / <alpha-value>)",
        "bear-bg": "var(--color-bear-bg)",
        mixed: "rgb(var(--color-mixed-rgb) / <alpha-value>)",
        "mixed-bg": "var(--color-mixed-bg)",
      },
    },
  },
  plugins: [],
};

export default config;
