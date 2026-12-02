"use client";

import { primaryButtonClass } from "@/lib/styles";

export function BotonImprimir() {
  return (
    <button type="button" className={primaryButtonClass} onClick={() => window.print()}>
      Imprimir
    </button>
  );
}
