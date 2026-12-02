import type { ReactNode } from "react";
import { Header } from "@/components/header";

export default function TallerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main id="contenido" className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </>
  );
}
