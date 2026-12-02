"use client";

import { useActionState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import { fieldClass, primaryButtonClass } from "@/lib/styles";
import { contarComponente, type ConteoState } from "@/server/conteo-actions";

const initial: ConteoState = {};

export function ConteoComponente({ id, cantidad }: { id: string; cantidad: number }) {
  const [state, action, pending] = useActionState(contarComponente, initial);
  useAvisoError(pending, state.error, state.tick);
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <input type="hidden" name="id" value={id} />
      <label className="min-w-0 flex-1 space-y-1 text-sm">
        Cantidad real
        <input name="cantidad" inputMode="numeric" defaultValue={String(cantidad)} className={`${fieldClass} font-mono`} />
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Guardando…" : "Guardar conteo"}
      </button>
    </form>
  );
}
