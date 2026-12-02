"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ComponenteImagen } from "@/components/componente-imagen";
import { EstadoBadge } from "@/components/estado-badge";
import { useAvisoError } from "@/components/use-aviso-error";
import { subtotal } from "@/lib/costos";
import { formatCantidad } from "@/lib/format";
import { disponibleDe, otraReservaCompite } from "@/lib/reserva";
import type { ArmarState, FaltaStock, LineaState } from "@/lib/proyectos";
import { fieldClass, primaryButtonClass, quietDangerClass, secondaryButtonClass } from "@/lib/styles";
import type { LineaVista } from "@/server/proyectos";
import {
  agregarComponente,
  armarProyecto,
  devolverComponente,
  guardarCantidad,
  quitarComponente,
} from "@/server/proyecto-actions";

const lineaInicial: LineaState = {};
const armarInicial: ArmarState = {};

export function ArmarForm({
  proyectoId,
  nota,
  puede,
  cantidades,
  faltan,
  sinFaltante,
}: {
  proyectoId: string;
  nota: string;
  puede: boolean;
  cantidades: number;
  faltan: FaltaStock[];
  sinFaltante: boolean;
}) {
  const [state, formAction, pending] = useActionState(armarProyecto, armarInicial);
  useAvisoError(pending, state.error, state.tick);
  const mostradas = state.faltan && state.faltan.length > 0 ? state.faltan : faltan;
  const hayFaltanteDeStock = mostradas.length > 0;
  const disabled = pending || (!puede && !hayFaltanteDeStock);

  return (
    <form action={formAction} className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card">
      <input type="hidden" name="proyectoId" value={proyectoId} />
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Armar / Descontar</h2>
        <p className="max-w-2xl text-sm leading-6 text-muted">
          Descuenta el faltante de cada línea en un solo paso y anota «{nota}». Si a alguna no le alcanza el
          stock, no se descuenta ninguna.
        </p>
      </div>
      {puede ? (
        <p className="text-sm text-muted">
          Se van a descontar {formatCantidad(cantidades)} {cantidades === 1 ? "línea" : "líneas"}.
        </p>
      ) : null}
      {sinFaltante ? <p className="text-sm text-muted">No hay faltantes para descontar.</p> : null}
      {hayFaltanteDeStock ? (
        <div
          role={state.faltan?.length ? "alert" : "status"}
          className="space-y-2 rounded-2xl bg-danger-bg px-3 py-2 text-sm text-danger-text"
        >
          <p>{state.faltan?.length ? "No se descontó nada. Falta stock en:" : "Falta stock para armar:"}</p>
          <ul className="list-disc space-y-1 pl-5">
            {mostradas.map((falta) => (
              <li key={falta.componenteId}>
                {falta.nombre}: {falta.faltante === 1 ? "hace falta" : "hacen falta"}{" "}
                {formatCantidad(falta.faltante)}, hay {formatCantidad(falta.stock)}.
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <button type="submit" className={primaryButtonClass} disabled={disabled}>
        {pending ? "Descontando…" : "Armar / Descontar"}
      </button>
    </form>
  );
}

export function LineaProyecto({ proyectoId, linea }: { proyectoId: string; linea: LineaVista }) {
  const faltaStock = linea.faltante > linea.disponible;
  const reservadoOtros = Math.max(0, linea.reservado - linea.faltante);
  const compite = otraReservaCompite({
    stock: linea.disponible,
    faltante: linea.faltante,
    reservadoOtros,
  });

  return (
    <article className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <Link
            href={`/componentes/${linea.componenteId}`}
            aria-label={`Ver ${linea.nombre}`}
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ComponenteImagen src={linea.imagenUrl} alt="" size="mini" />
          </Link>
          <div className="min-w-0 space-y-1">
            <Link
              href={`/componentes/${linea.componenteId}`}
              className="font-medium break-words underline-offset-2 hover:underline"
            >
              {linea.nombre}
            </Link>
            <p className="text-xs text-muted">{linea.categoria}</p>
          </div>
        </div>
        <EstadoBadge estado={linea.estado} />
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Planificado" value={linea.planificado} />
        <Stat label="Descontado" value={linea.descontado} />
        <Stat label="Faltante" value={linea.faltante} danger={faltaStock} />
        <Stat label="Disponible" value={linea.disponible} danger={faltaStock} />
      </dl>
      <CostoLinea linea={linea} />
      {faltaStock ? (
        <p className="text-sm text-danger-text">No alcanza el stock para armar esta línea.</p>
      ) : null}
      {compite ? (
        <p className="text-sm text-danger-text">
          Otro plan también lo reserva. Libre quedan {formatCantidad(disponibleDe(linea.disponible, linea.reservado))}.
          Armar no se bloquea.
        </p>
      ) : null}
      <div className="flex flex-col gap-3 border-t border-line pt-3 lg:flex-row lg:flex-wrap lg:items-end">
        <CantidadForm proyectoId={proyectoId} linea={linea} />
        {linea.descontado > 0 ? <DevolverForm proyectoId={proyectoId} linea={linea} /> : <QuitarForm proyectoId={proyectoId} linea={linea} />}
      </div>
    </article>
  );
}

function CostoLinea({ linea }: { linea: LineaVista }) {
  const plan = subtotal(linea.planificado, linea.precioUnitarioArs);
  const real = linea.descontado > 0 ? subtotal(linea.descontado, linea.precioUnitarioArs) : null;
  if (!plan.ok) return <p className="text-sm text-danger-text">Falta precio</p>;
  return (
    <p className="text-sm text-muted">
      Plan <span className="font-mono text-ink tabular-nums">{plan.texto}</span>
      {real?.ok ? (
        <>
          {" · "}
          Descontado <span className="font-mono text-ink tabular-nums">{real.texto}</span>
        </>
      ) : null}
    </p>
  );
}

export function AgregarComponenteForm({
  proyectoId,
  componenteId,
}: {
  proyectoId: string;
  componenteId: string;
}) {
  const [state, formAction, pending] = useActionState(agregarComponente, lineaInicial);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={formAction} className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
      <input type="hidden" name="proyectoId" value={proyectoId} />
      <input type="hidden" name="componenteId" value={componenteId} />
      <div className="w-full space-y-1 sm:w-auto">
        <label htmlFor={`agregar-${componenteId}`} className="block text-xs font-medium text-muted">
          Cantidad
        </label>
        <input
          id={`agregar-${componenteId}`}
          name="cantidad"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          defaultValue={1}
          required
          className={`${fieldClass} w-full sm:w-24`}
        />
      </div>
      <button type="submit" className={`${secondaryButtonClass} w-full sm:w-auto`} disabled={pending}>
        {pending ? "Agregando…" : "Agregar al plan"}
      </button>
    </form>
  );
}

function CantidadForm({ proyectoId, linea }: { proyectoId: string; linea: LineaVista }) {
  const [state, formAction, pending] = useActionState(guardarCantidad, lineaInicial);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={formAction} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-end">
      <input type="hidden" name="proyectoId" value={proyectoId} />
      <input type="hidden" name="componenteId" value={linea.componenteId} />
      <div className="w-full space-y-1 sm:w-auto">
        <label htmlFor={`plan-${linea.id}`} className="block text-xs font-medium text-muted">
          Cambiar planificado
        </label>
        <input
          id={`plan-${linea.id}`}
          name="cantidad"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          defaultValue={linea.planificado}
          required
          className={`${fieldClass} w-full sm:w-28`}
        />
      </div>
      <button type="submit" className={`${secondaryButtonClass} w-full sm:w-auto`} disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}

function DevolverForm({ proyectoId, linea }: { proyectoId: string; linea: LineaVista }) {
  const [state, formAction, pending] = useActionState(devolverComponente, lineaInicial);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={formAction} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-end">
      <input type="hidden" name="proyectoId" value={proyectoId} />
      <input type="hidden" name="componenteId" value={linea.componenteId} />
      <div className="w-full space-y-1 sm:w-auto">
        <label htmlFor={`devolver-${linea.id}`} className="block text-xs font-medium text-muted">
          Devolver al stock
        </label>
        <input
          id={`devolver-${linea.id}`}
          name="cantidad"
          type="number"
          inputMode="numeric"
          min={1}
          max={linea.descontado}
          step={1}
          defaultValue={linea.descontado}
          required
          className={`${fieldClass} w-full sm:w-28`}
        />
      </div>
      <button type="submit" className={`${secondaryButtonClass} w-full sm:w-auto`} disabled={pending}>
        {pending ? "Devolviendo…" : "Devolver"}
      </button>
    </form>
  );
}

function QuitarForm({ proyectoId, linea }: { proyectoId: string; linea: LineaVista }) {
  const [state, formAction, pending] = useActionState(quitarComponente, lineaInicial);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={formAction} className="flex w-full sm:w-auto">
      <input type="hidden" name="proyectoId" value={proyectoId} />
      <input type="hidden" name="componenteId" value={linea.componenteId} />
      <button type="submit" className={`${quietDangerClass} w-full sm:w-auto`} disabled={pending}>
        {pending ? "Quitando…" : "Quitar"}
      </button>
    </form>
  );
}

function Stat({ label, value, danger = false }: { label: string; value: number; danger?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`font-mono text-sm tabular-nums ${danger ? "text-danger-text" : ""}`}>
        {formatCantidad(value)}
      </dd>
    </div>
  );
}
