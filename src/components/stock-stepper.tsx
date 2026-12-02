"use client";

import { useActionState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import { iconButtonClass } from "@/lib/styles";
import { registrarMovimiento, type MovimientoState } from "@/server/actions";

const initialState: MovimientoState = {};

export function StockStepper({
  id,
  nombre,
  volver,
}: {
  id: string;
  nombre: string;
  volver: string;
}) {
  const [state, formAction, pending] = useActionState(registrarMovimiento, initialState);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={formAction} aria-label={`Stock de ${nombre}`}>
      <input type="hidden" name="componenteId" value={id} />
      <input type="hidden" name="volver" value={volver} />
      <input type="hidden" name="cantidad" value="1" />
      <div className="flex items-center gap-1">
        <button
          type="submit"
          name="tipo"
          value="egreso"
          className={iconButtonClass}
          disabled={pending}
          aria-label={`Restar 1 a ${nombre}`}
        >
          −
        </button>
        <button
          type="submit"
          name="tipo"
          value="ingreso"
          className={iconButtonClass}
          disabled={pending}
          aria-label={`Sumar 1 a ${nombre}`}
        >
          +
        </button>
      </div>
    </form>
  );
}
