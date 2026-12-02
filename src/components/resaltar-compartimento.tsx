"use client";

import { useEffect } from "react";

export function ResaltarCompartimento({ numero }: { numero: number | null }) {
  useEffect(() => {
    if (!numero) return;
    document.getElementById(`compartimento-${numero}`)?.scrollIntoView({ block: "center" });
  }, [numero]);

  return null;
}
