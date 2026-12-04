import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Paleta tomada del prototipo (docs/).
        crema: "#f5f4ef", // fondo de la página
        tarjeta: "#ffffff", // fondo de tarjetas
        superficie: "#faf9f5", // fondo suave dentro de algunas tarjetas
        borde: "#e7e5df", // bordes sutiles
        tinta: "#1f1e1d", // texto principal
        tinta2: "#6b6a68", // texto secundario
        // Acentos terracota
        terracota: "#b5451f", // acento principal (cifras, activo)
        "terracota-oscuro": "#5c2b2e", // marrón rojizo (pastilla activa)
        "terracota-claro": "#e8c3af", // relleno suave de barras (meses fríos)
      },
      boxShadow: {
        tarjeta: "0 1px 2px rgba(0,0,0,0.04), 0 1px 1px rgba(0,0,0,0.03)",
      },
    },
  },
  plugins: [],
} satisfies Config;
