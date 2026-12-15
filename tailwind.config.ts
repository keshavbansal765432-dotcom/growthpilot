import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#070b14",
          900: "#0b1220",
          800: "#111a2e",
          700: "#1a2742",
        },
        brand: {
          50: "#eef7ff",
          100: "#d9ecff",
          200: "#bcdfff",
          300: "#8ecbff",
          400: "#59aeff",
          500: "#338dff",
          600: "#1c6ef5",
          700: "#1558e1",
          800: "#1848b6",
          900: "#1a408f",
        },
        mint: { 400: "#34e0b0", 500: "#12c795" },
        amberish: { 400: "#f6c453", 500: "#e9a825" },
        coral: { 400: "#ff7a7a", 500: "#f04f4f" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(51,141,255,0.18), 0 12px 40px -12px rgba(51,141,255,0.45)",
        card: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 20px 50px -30px rgba(0,0,0,0.8)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulsebar: {
          "0%,100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        pulsebar: "pulsebar 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
