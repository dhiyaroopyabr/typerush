import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#323437",
        surface: "#2c2e31",
        recessed: "#25272a",
        accent: {
          DEFAULT: "#e2b714",
          hover: "#f0c82e",
          ink: "#1f2022"
        },
        ink: {
          DEFAULT: "#d1d0c5",
          bright: "#f5f5f0",
          muted: "#9ca0a5",
          dim: "#646669"
        },
        danger: "#ca4754",
        success: "#4ade80",
        ghost: "#a78bfa"
      },
      fontFamily: {
        sans: ["var(--font-ibm-plex-sans)", "IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      borderRadius: {
        card: "16px",
        control: "10px"
      }
    }
  },
  plugins: []
};

export default config;
