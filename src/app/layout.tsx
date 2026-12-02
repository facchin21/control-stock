import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { AvisoToast } from "@/components/aviso-toast";
import { Toaster } from "@/components/toaster";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Taller de Fermín",
    template: "%s · Taller de Fermín",
  },
  description: "Stock de componentes electrónicos del banco de trabajo.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
  themeColor: "#0a0a0a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR" className={`${sans.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans antialiased">
        <a href="#contenido" className="skip-link">
          Saltar al contenido
        </a>
        {children}
        <Toaster />
        <Suspense fallback={null}>
          <AvisoToast />
        </Suspense>
      </body>
    </html>
  );
}
