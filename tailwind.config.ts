import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        fondo: "#0b1020",
        panel: "#141a2e",
        borde: "#263150",
      },
    },
  },
  plugins: [],
} satisfies Config;
