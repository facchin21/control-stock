"use client";

import { useActionState, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import { codigoAlmacen, type UbicacionState, type UbicacionVisible } from "@/lib/almacenes";
import { fieldClass, primaryButtonClass, secondaryButtonClass, selectClass } from "@/lib/styles";
import { guardarUbicacionesComponente } from "@/server/almacen-actions";
import type { DestinoCompartimento } from "@/server/almacenes";

const initialState: UbicacionState = {};

type Fila = { key: string; compartimentoId: string; cantidad: string };

export function UbicacionesForm({
  componenteId,
  lineas,
  destinos,
}: {
  componenteId: string;
  lineas: UbicacionVisible[];
  destinos: DestinoCompartimento[];
}) {
  const [state, action, pending] = useActionState(guardarUbicacionesComponente, initialState);
  useAvisoError(pending, state.error, state.tick);
  const [filas, setFilas] = useState<Fila[]>(() =>
    lineas.map((linea) => ({
      key: linea.compartimentoId,
      compartimentoId: linea.compartimentoId,
      cantidad: String(linea.cantidad),
    })),
  );

  if (destinos.length === 0) {
    return (
      <p className="text-sm leading-6 text-muted">
        Todavía no hay almacenes.{" "}
        <Link href="/almacenes/nuevo" className="font-medium text-accent underline-offset-2 hover:underline">
          Creá el primero
        </Link>
        .
      </p>
    );
  }

  const grupos = agrupar(destinos);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="componenteId" value={componenteId} />
      {filas.length === 0 ? (
        <p className="text-sm text-muted">Sin lugares. Agregá uno para decir dónde está.</p>
      ) : (
        <ul className="space-y-3">
          {filas.map((fila, index) => (
            <li key={fila.key} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto] sm:items-center">
              <select
                name="compartimentoId"
                value={fila.compartimentoId}
                onChange={(event) => cambiar(setFilas, fila.key, { compartimentoId: event.target.value })}
                aria-label={`Compartimento ${index + 1}`}
                className={selectClass}
              >
                <option value="">Elegí un compartimento</option>
                {grupos.map((grupo) => (
                  <optgroup key={grupo.id} label={grupo.titulo}>
                    {grupo.opciones.map((opcion) => (
                      <option key={opcion.id} value={opcion.id}>
                        {opcion.numero}
                        {opcion.etiqueta ? ` · ${opcion.etiqueta}` : ""}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <input
                name="cantidad"
                type="number"
                inputMode="numeric"
                min={0}
                max={1_000_000}
                step={1}
                value={fila.cantidad}
                onChange={(event) => cambiar(setFilas, fila.key, { cantidad: event.target.value })}
                aria-label={`Cantidad en el lugar ${index + 1}`}
                className={fieldClass}
              />
              <button
                type="button"
                className={`${secondaryButtonClass} w-full sm:w-auto`}
                onClick={() => setFilas((current) => current.filter((item) => item.key !== fila.key))}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
      {state.error ? (
        <p role="alert" className="rounded-2xl bg-danger-bg px-3 py-2 text-sm text-danger-text">
          {state.error}
        </p>
      ) : null}
      <p className="text-xs leading-5 text-muted">
        Guardar reemplaza los lugares de este componente. Una fila quitada o en 0 deja de contar. El stock no cambia.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <button
          type="button"
          className={`${secondaryButtonClass} w-full sm:w-auto`}
          onClick={() =>
            setFilas((current) => [
              ...current,
              { key: crypto.randomUUID(), compartimentoId: "", cantidad: "" },
            ])
          }
        >
          Agregar lugar
        </button>
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={pending}>
          {pending ? "Guardando…" : "Guardar ubicaciones"}
        </button>
      </div>
    </form>
  );
}

function cambiar(setFilas: Dispatch<SetStateAction<Fila[]>>, key: string, patch: Partial<Fila>) {
  setFilas((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
}

function agrupar(destinos: DestinoCompartimento[]) {
  const mapa = new Map<string, { id: string; titulo: string; opciones: DestinoCompartimento[] }>();
  for (const destino of destinos) {
    const actual = mapa.get(destino.almacenId) ?? {
      id: destino.almacenId,
      titulo: `${codigoAlmacen(destino.numeroAlmacen)} · ${destino.nombreAlmacen}`,
      opciones: [],
    };
    actual.opciones.push(destino);
    mapa.set(destino.almacenId, actual);
  }
  return [...mapa.values()];
}
