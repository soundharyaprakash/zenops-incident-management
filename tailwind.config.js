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
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        bg: "var(--bg)",
        surface: {
          DEFAULT: "var(--surface)",
          2: "var(--surface-2)",
          3: "var(--surface-3)",
        },
        border: "var(--border)",
        text: {
          DEFAULT: "var(--text)",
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
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
        lg: "8px",
        xl: "12px",
      },
      fontSize: {
        meta: ["11px", { lineHeight: "16px", fontWeight: "500" }],
        "table-sub": ["12px", { lineHeight: "16px" }],
        base: ["13px", { lineHeight: "18px" }],
        section: ["14px", { lineHeight: "20px", letterSpacing: "-0.005em", fontWeight: "600" }],
        page: ["16px", { lineHeight: "22px", letterSpacing: "-0.005em", fontWeight: "600" }],
        kpi: ["20px", { lineHeight: "26px", letterSpacing: "-0.01em", fontWeight: "600" }],
        "major-timer": ["28px", { lineHeight: "32px", letterSpacing: "-0.02em", fontWeight: "600" }],
      },
      transitionDuration: {
        fast: "120ms",
        normal: "160ms",
      },
    },
  },
  plugins: [],
};
