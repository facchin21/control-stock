"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import type { DeleteProyectoState } from "@/lib/proyectos";
import { dangerButtonClass, quietDangerClass, secondaryButtonClass } from "@/lib/styles";
import { deleteProyecto } from "@/server/proyecto-actions";

const initialState: DeleteProyectoState = {};

export function DeleteProyectoButton({ id, nombre }: { id: string; nombre: string }) {
  const [state, formAction, pending] = useActionState(deleteProyecto, initialState);
  useAvisoError(pending, state.error, state.tick);
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <button type="button" className={quietDangerClass} onClick={() => setOpen(true)}>
        Eliminar
      </button>
      <dialog
        ref={dialogRef}
        className="componente-dialog"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <div className="space-y-2">
            <h2 id={titleId} className="text-lg font-semibold">
              Eliminar proyecto
            </h2>
            <p className="text-sm leading-6 text-muted">
              ¿Eliminar «{nombre}»? Si todavía hay unidades descontadas, primero hay que devolverlas.
            </p>
          </div>
          {state.error ? (
            // El dialog tapa el toast: el mismo error queda acá.
            <p role="alert" className="rounded-2xl bg-danger-bg px-3 py-2 text-sm text-danger-text">
              {state.error}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={secondaryButtonClass} onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className={dangerButtonClass} disabled={pending}>
              {pending ? "Eliminando…" : "Eliminar"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
