import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Días más calurosos de Medellín",
  description:
    "Ranking de días más calurosos por estación, con panel de confiabilidad. Fuente: IDEAM, datos.gov.co.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-crema antialiased">{children}</body>
    </html>
  );
}
