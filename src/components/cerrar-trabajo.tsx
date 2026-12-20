"use client";

import { useActionState, useState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import { textoGramos, type ImpresionFormState } from "@/lib/impresion";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass, selectClass } from "@/lib/styles";
import { deleteTrabajo, finishTrabajo, moverTrabajo } from "@/server/impresion-actions";

const initialState: ImpresionFormState = {};

export function CerrarTrabajo({
  id,
  estado,
  gramos,
  cantidad,
  restante,
  componentes,
}: {
  id: string;
  estado: "en_cola" | "imprimiendo";
  gramos: string;
  cantidad: number;
  restante: string;
  componentes: { id: string; nombre: string }[];
}) {
  const [state, action, pending] = useActionState(finishTrabajo, initialState);
  const [mover, moverAction, moviendo] = useActionState(moverTrabajo, initialState);
  const [borrar, borrarAction, borrando] = useActionState(deleteTrabajo, initialState);
  useAvisoError(pending, state.formError, state.tick);
  useAvisoError(moviendo, mover.formError, mover.tick);
  useAvisoError(borrando, borrar.formError, borrar.tick);
  const [guardar, setGuardar] = useState(true);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        {estado === "en_cola" ? (
          <form action={moverAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="estado" value="imprimiendo" />
            <button type="submit" className={secondaryButtonClass} disabled={moviendo}>
              Empezar
            </button>
          </form>
        ) : (
          <form action={moverAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="estado" value="en_cola" />
            <button type="submit" className={secondaryButtonClass} disabled={moviendo}>
              Volver a la cola
            </button>
          </form>
        )}
        <form action={borrarAction}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" className={secondaryButtonClass} disabled={borrando}>
            Quitar de la cola
          </button>
        </form>
      </div>
      <form action={action} className={`${panelClass} space-y-4`}>
        <input type="hidden" name="id" value={id} />
        <p className="text-sm text-muted">Quedan {textoGramos(restante)} en la bobina. No se descuenta hasta cerrar.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="gramosUsados" className="block text-sm font-medium">
              Gramos usados o perdidos
            </label>
            <input id="gramosUsados" name="gramosUsados" inputMode="decimal" defaultValue={gramos === "0.00" ? "" : gramos.replace(".", ",")} required className={fieldClass} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cantidadPiezas" className="block text-sm font-medium">
              Piezas
            </label>
            <input id="cantidadPiezas" name="cantidadPiezas" inputMode="numeric" defaultValue={String(cantidad)} className={fieldClass} />
          </div>
        </div>
        <>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="guardarStock" checked={guardar} onChange={(event) => setGuardar(event.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
              <span>Guardar la pieza en el stock, categoría pieza impresa.</span>
            </label>
            {guardar ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="componenteId" className="block text-sm font-medium">
                    Sumar a un componente
                  </label>
                  <select id="componenteId" name="componenteId" defaultValue="" className={selectClass}>
                    <option value="">Crear uno nuevo con el nombre del trabajo</option>
                    {componentes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="fotoUrl" className="block text-sm font-medium">
                    Foto de la pieza
                  </label>
                  <input id="fotoUrl" name="fotoUrl" type="url" placeholder="https://" className={fieldClass} />
                </div>
              </div>
            ) : null}
        </>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="submit" name="estado" value="listo" className={primaryButtonClass} disabled={pending}>
            {pending ? "Cerrando…" : "Marcar listo"}
          </button>
          <button type="submit" name="estado" value="fallido" className={secondaryButtonClass} disabled={pending}>
            Marcar fallido
          </button>
        </div>
      </form>
    </div>
  );
}
