"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import type { DeleteAlmacenState } from "@/lib/almacenes";
import { dangerButtonClass, quietDangerClass, secondaryButtonClass } from "@/lib/styles";
import { deleteAlmacen } from "@/server/almacen-actions";

const initialState: DeleteAlmacenState = {};

export function DeleteAlmacenButton({ id, nombre, codigo }: { id: string; nombre: string; codigo: string }) {
  const [state, formAction, pending] = useActionState(deleteAlmacen, initialState);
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
              Eliminar almacén
            </h2>
            <p className="text-sm leading-6 text-muted">
              ¿Eliminar {codigo} «{nombre}»? Solo se puede si no tiene componentes adentro.
            </p>
          </div>
          {state.error ? (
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
