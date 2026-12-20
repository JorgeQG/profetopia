import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import "./globals.css";

// Fraunces: serif cálida de libro de texto para la marca y los nombres.
// Atkinson Hyperlegible: diseñada para baja visión; la leen apoderados de todas las edades.
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["600", "700"] });
const atkinson = Atkinson_Hyperlegible({ variable: "--font-atkinson", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Profetopía · Demo de búsqueda (datos de prueba)",
  description: "Demo de la búsqueda de profesores de Profetopía sobre la base de pruebas, con profesores ficticios.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${fraunces.variable} ${atkinson.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
