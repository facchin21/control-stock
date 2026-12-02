"use client";

import { toast } from "sonner";
import { secondaryButtonClass } from "@/lib/styles";

export function CopiarReposicion({ texto, disabled }: { texto: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      className={`${secondaryButtonClass} w-full sm:w-auto`}
      disabled={disabled}
      onClick={() => {
        void copiar(texto);
      }}
    >
      Copiar lista
    </button>
  );
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success("Lista copiada.");
  } catch {
    toast.error("No se pudo copiar la lista.");
  }
}
