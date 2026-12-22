/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', "system-ui", "sans-serif"],
        poster: ['"Barlow Condensed"', '"Space Grotesk"', "system-ui", "sans-serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        foundry: {
          bg: "#0B0D10",
          surface: "#111419",
          panel: "#151920",
          elevated: "#1C212A",
          line: "rgba(255, 255, 255, 0.08)",
          "line-strong": "rgba(255, 255, 255, 0.16)",
          ink: "#F2F1ED",
          muted: "#9AA3B2",
          dim: "#687282",
          amber: "#E8A33D",
          signal: "#E05246",
          teal: "#4EC4B6",
        },
        // Keep legacy aliases mapped cleanly so secondary screens stay unified
        lab: {
          bg: "#0B0D10",
          panel: "#111419",
          card: "#151920",
          elevated: "#1C212A",
          border: "rgba(255, 255, 255, 0.08)",
          cyan: "#4EC4B6",
          violet: "#9F87F5",
          amber: "#E8A33D",
        },
      },
    },
  },
  plugins: [],
};
