/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
    "./src/lib/**/*.{js,jsx}",
    "./src/utils/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["'Geist Mono'", "var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        app: "var(--app)",
        bg: "var(--bg)",
        surface: {
          DEFAULT: "var(--surface)",
          2: "var(--surface-2)",
          3: "var(--surface-3)",
        },
        raised: "var(--raised)",
        overlay: "var(--overlay)",
        sunken: "var(--sunken)",
        selected: "var(--selected)",
        border: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
          "brand-tint": "var(--border-brand-tint)",
        },
        brand: {
          400: "var(--brand-400)",
          500: "var(--brand-500)",
          600: "var(--brand-600)",
          cyan: "var(--brand-cyan)",
          mint: "var(--brand-mint)",
        },
        text: {
          DEFAULT: "var(--text-default)",
          default: "var(--text-default)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          fg: "var(--primary-fg)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          fg: "var(--accent-fg)",
        },
        success: {
          DEFAULT: "var(--success)",
          bg: "var(--success-bg)",
          border: "var(--success-border)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          text: "var(--warning-text)",
          bg: "var(--warning-bg)",
          border: "var(--warning-border)",
        },
        danger: {
          DEFAULT: "var(--danger)",
          bg: "var(--danger-bg)",
          border: "var(--danger-border)",
        },
        info: {
          DEFAULT: "var(--info)",
          bg: "var(--info-bg)",
          border: "var(--info-border)",
        },
        discovery: {
          DEFAULT: "var(--discovery)",
          bg: "var(--discovery-bg)",
        },
        neutral: {
          DEFAULT: "var(--neutral)",
          bg: "var(--neutral-bg)",
        },
        chart: {
          1: "var(--chart-1)",
          2: "var(--chart-2)",
          3: "var(--chart-3)",
          4: "var(--chart-4)",
          5: "var(--chart-5)",
          6: "var(--chart-6)",
        },
      },
      borderRadius: {
        sm: "4px",
        lozenge: "4px",
        md: "6px",
        lg: "8px",
        input: "10px",
        "button-sm": "10px",
        button: "12px",
        "button-lg": "14px",
        card: "14px",
        xl: "14px",
      },
      boxShadow: {
        subtle: "0 1px 2px rgba(15, 23, 42, 0.04)",
        card: "0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)",
        raised: "0 4px 12px rgba(15, 23, 42, 0.08)",
        dropdown: "0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.06)",
        glass: "0 2px 8px rgba(31, 107, 255, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
        "glass-hover": "0 4px 14px rgba(31, 107, 255, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
        "glass-danger": "0 2px 8px rgba(220, 38, 38, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.20)",
        "glass-danger-hover": "0 4px 14px rgba(220, 38, 38, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
        "brand-glow": "0 0 20px rgba(31, 107, 255, 0.22)",
      },
      fontSize: {
        meta: ["11px", { lineHeight: "16px" }],
        secondary: ["12px", { lineHeight: "16px" }],
        base: ["13px", { lineHeight: "18px" }],
        section: ["14px", { lineHeight: "20px", letterSpacing: "-0.01em" }],
        page: ["16px", { lineHeight: "22px", letterSpacing: "-0.015em" }],
        kpi: ["20px", { lineHeight: "26px", letterSpacing: "-0.015em" }],
        "major-timer": ["28px", { lineHeight: "34px", letterSpacing: "-0.02em" }],
      },
      transitionDuration: {
        fast: "120ms",
        normal: "180ms",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in-down": {
          "0%": { opacity: "0", transform: "translateY(-6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.97)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 180ms cubic-bezier(0.16, 1, 0.3, 1)",
        "fade-in-down": "fade-in-down 180ms cubic-bezier(0.16, 1, 0.3, 1)",
        "scale-in": "scale-in 160ms cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};
