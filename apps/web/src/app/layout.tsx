import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Caveat, Fraunces } from "next/font/google";
import { APP_NAME } from "@profetopia/shared";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

// Fraunces: serif cálida de libro de texto para la marca y los títulos.
// Atkinson Hyperlegible: diseñada para baja visión; la leen apoderados de todas las edades.
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["600", "700"] });
const atkinson = Atkinson_Hyperlegible({ variable: "--font-atkinson", subsets: ["latin"], weight: ["400", "700"] });
// Caveat: letra a mano, solo para las notas que el cuaderno escribe en el margen.
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["600"] });

const testMode = process.env.ENABLE_TEST_MODE === "true";

export const metadata: Metadata = {
  title: { default: `${APP_NAME}: clases particulares con profesores titulados`, template: `%s · ${APP_NAME}` },
  description: "Clases particulares y preuniversitario con profesores titulados, online o presenciales.",
  robots: testMode ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#f7f2e7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${fraunces.variable} ${atkinson.variable} ${caveat.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        {testMode && (
          <p className="bg-ink-strong px-5 py-1.5 text-center text-sm text-white">
            Ambiente de pruebas: profesores, alumnos y precios ficticios. Nada se cobra.
          </p>
        )}
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-paper-line px-5 py-6 text-sm text-muted">
          <div className="mx-auto max-w-3xl">Profetopía · clases particulares y preuniversitario con profesores titulados.</div>
        </footer>
      </body>
    </html>
  );
}
