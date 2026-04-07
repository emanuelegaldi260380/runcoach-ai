/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        rc: {
          bg: "#0C0C14",
          bg2: "#12121C",
          surface: "#181824",
          surface2: "#1E1E2E",
          surface3: "#262638",
          border: "#2D2D42",
          accent: "#FF5722",
          accentHover: "#FF6E40",
          green: "#00E676",
          blue: "#42A5F5",
          yellow: "#FFD740",
          red: "#FF5252",
          purple: "#B388FF",
          text: "#F0F0F5",
          textSoft: "#9999B0",
          textDim: "#5A5A72",
        },
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
}
