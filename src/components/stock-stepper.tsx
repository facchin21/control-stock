"use client";

import { useActionState } from "react";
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

  return (
    <form action={formAction} aria-label={`Stock de ${nombre}`} className="flex flex-col items-start gap-1">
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
      {state.error ? (
        <p role="alert" className="max-w-44 text-xs leading-4 text-danger-text">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
