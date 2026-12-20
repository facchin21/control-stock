"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import { codigoAlmacen, type UbicacionState } from "@/lib/almacenes";
import { formatCantidad } from "@/lib/format";
import { fieldClass, primaryButtonClass, quietButtonClass, secondaryButtonClass, selectClass } from "@/lib/styles";
import { asignarUbicacion, moverUbicacion } from "@/server/almacen-actions";
import type { CompartimentoDetalle, ComponenteOpcion, DestinoCompartimento } from "@/server/almacenes";

const initialState: UbicacionState = {};
const foco =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

export function CompartimentoPanel({
  compartimento,
  resaltar,
  componentes,
  destinos,
}: {
  compartimento: CompartimentoDetalle;
  resaltar: boolean;
  componentes: ComponenteOpcion[];
  destinos: DestinoCompartimento[];
}) {
  const unidades = compartimento.componentes.reduce((total, item) => total + item.cantidad, 0);
  const otros = destinos.filter((destino) => destino.id !== compartimento.id);

  return (
    <li
      id={`compartimento-${compartimento.numero}`}
      tabIndex={resaltar ? -1 : undefined}
      className={`scroll-mt-40 min-w-0 space-y-3 rounded-3xl border bg-surface p-4 shadow-card ${
        resaltar ? "border-accent ring-2 ring-accent ring-offset-2 ring-offset-bg" : "border-line"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-3xl leading-none font-semibold">{compartimento.numero}</p>
          {compartimento.etiqueta ? (
            <p className="mt-1 text-sm break-words text-muted">{compartimento.etiqueta}</p>
          ) : null}
        </div>
        <p className="shrink-0 text-xs text-muted">
          {unidades === 0 ? "Vacío" : `${formatCantidad(unidades)} ${unidades === 1 ? "unidad" : "unidades"}`}
        </p>
      </div>
      {compartimento.componentes.length === 0 ? (
        <p className="text-sm text-muted">Nada en este compartimento.</p>
      ) : (
        <ul className="space-y-3">
          {compartimento.componentes.map((item) => (
            <li key={item.componenteId} className="space-y-2 rounded-2xl border border-line px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/componentes/${item.componenteId}`}
                  className="min-w-0 font-medium break-words underline-offset-2 hover:underline"
                >
                  {item.nombre}
                </Link>
                <span className="shrink-0 font-mono text-sm tabular-nums">{formatCantidad(item.cantidad)}</span>
              </div>
              {item.ubicadoTotal > item.stock ? (
                <p className="text-xs text-danger-text">Las ubicaciones superan el stock.</p>
              ) : item.ubicadoTotal < item.stock ? (
                <p className="text-xs text-copper">
                  Quedan {formatCantidad(item.stock - item.ubicadoTotal)} sin ubicar.
                </p>
              ) : null}
              <div className="flex flex-wrap gap-1">
                {otros.length > 0 ? (
                  <MoverForm
                    componenteId={item.componenteId}
                    origenId={compartimento.id}
                    cantidadInicial={item.cantidad}
                    destinos={otros}
                  />
                ) : null}
                <QuitarForm compartimentoId={compartimento.id} componenteId={item.componenteId} nombre={item.nombre} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <details className="rounded-2xl border border-line">
        <summary className={`cursor-pointer px-3 py-2 text-sm font-medium ${foco}`}>Asignar</summary>
        <div className="px-3 pb-3">
          {componentes.length === 0 ? (
            <p className="text-sm text-muted">Todavía no hay componentes.</p>
          ) : (
            <AsignarForm compartimentoId={compartimento.id} componentes={componentes} />
          )}
        </div>
      </details>
    </li>
  );
}

function AsignarForm({
  compartimentoId,
  componentes,
}: {
  compartimentoId: string;
  componentes: ComponenteOpcion[];
}) {
  const [state, action, pending] = useActionState(asignarUbicacion, initialState);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="compartimentoId" value={compartimentoId} />
      <input type="hidden" name="destino" value="grilla" />
      <label htmlFor={`componente-${compartimentoId}`} className="sr-only">
        Componente
      </label>
      <select id={`componente-${compartimentoId}`} name="componenteId" required defaultValue="" className={selectClass}>
        <option value="" disabled>
          Elegí un componente
        </option>
        {componentes.map((item) => (
          <option key={item.id} value={item.id}>
            {item.nombre} · {formatCantidad(item.cantidad)}
          </option>
        ))}
      </select>
      <label htmlFor={`cantidad-${compartimentoId}`} className="sr-only">
        Cantidad en este compartimento
      </label>
      <input
        id={`cantidad-${compartimentoId}`}
        name="cantidad"
        type="number"
        inputMode="numeric"
        min={0}
        max={1_000_000}
        step={1}
        required
        placeholder="Cantidad"
        className={fieldClass}
      />
      <p className="text-xs leading-5 text-muted">Reemplaza lo que había de ese componente acá. 0 lo quita. El stock no cambia.</p>
      {state.error ? (
        <p role="alert" className="text-sm text-danger-text">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Guardando…" : "Guardar acá"}
      </button>
    </form>
  );
}

function MoverForm({
  componenteId,
  origenId,
  cantidadInicial,
  destinos,
}: {
  componenteId: string;
  origenId: string;
  cantidadInicial: number;
  destinos: DestinoCompartimento[];
}) {
  const [state, action, pending] = useActionState(moverUbicacion, initialState);
  useAvisoError(pending, state.error, state.tick);
  const grupos = agrupar(destinos);

  return (
    <details className="min-w-0">
      <summary className={`${quietButtonClass} cursor-pointer ${foco}`}>Mover</summary>
      <form action={action} className="mt-2 grid gap-2">
        <input type="hidden" name="componenteId" value={componenteId} />
        <input type="hidden" name="origenId" value={origenId} />
        <label className="sr-only" htmlFor={`destino-${origenId}-${componenteId}`}>
          Compartimento de destino
        </label>
        <select id={`destino-${origenId}-${componenteId}`} name="destinoId" required defaultValue="" className={selectClass}>
          <option value="" disabled>
            A otro compartimento
          </option>
          {grupos.map((grupo) => (
            <optgroup key={grupo.id} label={grupo.titulo}>
              {grupo.opciones.map((opcion) => (
                <option key={opcion.id} value={opcion.id}>
                  {opcion.codigo}
                  {opcion.etiqueta ? ` · ${opcion.etiqueta}` : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <label className="sr-only" htmlFor={`mover-${origenId}-${componenteId}`}>
          Cantidad a mover
        </label>
        <input
          id={`mover-${origenId}-${componenteId}`}
          name="cantidad"
          type="number"
          inputMode="numeric"
          min={1}
          max={cantidadInicial}
          step={1}
          required
          defaultValue={cantidadInicial}
          className={fieldClass}
        />
        {state.error ? (
          <p role="alert" className="text-sm text-danger-text">
            {state.error}
          </p>
        ) : null}
        <button type="submit" className={secondaryButtonClass} disabled={pending}>
          {pending ? "Moviendo…" : "Mover"}
        </button>
      </form>
    </details>
  );
}

function QuitarForm({
  compartimentoId,
  componenteId,
  nombre,
}: {
  compartimentoId: string;
  componenteId: string;
  nombre: string;
}) {
  const [state, action, pending] = useActionState(asignarUbicacion, initialState);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={action}>
      <input type="hidden" name="compartimentoId" value={compartimentoId} />
      <input type="hidden" name="componenteId" value={componenteId} />
      <input type="hidden" name="cantidad" value="0" />
      <input type="hidden" name="destino" value="grilla" />
      <button type="submit" className={quietButtonClass} disabled={pending} aria-label={`Quitar ${nombre} de este compartimento`}>
        {pending ? "Quitando…" : "Quitar"}
      </button>
      {state.error ? (
        <p role="alert" className="mt-1 text-sm text-danger-text">
          {state.error}
        </p>
      ) : null}
    </form>
  );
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
