import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { AvisoToast } from "@/components/aviso-toast";
import { Toaster } from "@/components/toaster";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Taller",
    template: "%s · Taller",
  },
  description: "Stock de componentes electrónicos del banco de trabajo.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR" className={`${sans.variable} ${mono.variable} h-full`}>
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
