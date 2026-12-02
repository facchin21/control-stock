"use client";

import { useActionState, useState, type ReactNode } from "react";
import { TIPO_MOVIMIENTO_DETALLE } from "@/lib/estados";
import { formatCantidad } from "@/lib/format";
import { previsualizarMovimiento } from "@/lib/movimientos";
import { fieldClass, panelClass, primaryButtonClass } from "@/lib/styles";
import { registrarMovimiento, type MovimientoState } from "@/server/actions";
import type { EstadoComponente } from "@/lib/estados";

const initialState: MovimientoState = {};

const tipos = [
  { value: "ingreso", label: "Ingreso", detalle: TIPO_MOVIMIENTO_DETALLE.entrada },
  { value: "egreso", label: "Egreso", detalle: TIPO_MOVIMIENTO_DETALLE.salida },
  { value: "ajuste", label: "Ajuste", detalle: TIPO_MOVIMIENTO_DETALLE.ajuste },
] as const;

export function MovimientoForm({
  componenteId,
  cantidadActual,
  estado,
  volver,
}: {
  componenteId: string;
  cantidadActual: number;
  estado: EstadoComponente;
  volver: string;
}) {
  const [state, formAction, pending] = useActionState(registrarMovimiento, initialState);
  const [tipo, setTipo] = useState<(typeof tipos)[number]["value"]>("ingreso");
  const [modo, setModo] = useState<"absoluto" | "delta">("absoluto");
  const [cantidad, setCantidad] = useState("");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState("");
  const errors = state.fieldErrors ?? {};
  const vista = previsualizarMovimiento({ tipo, modo, cantidad, cantidadActual, estado });
  const errorCantidad = errors.cantidad ?? (vista.listo && !vista.ok ? vista.error : undefined);
  const etiqueta =
    tipo === "ajuste" && modo === "delta" ? "Diferencia" : tipo === "ajuste" ? "Cantidad final" : "Cantidad";
  const ayuda =
    tipo === "ajuste" && modo === "delta"
      ? "Un entero con signo, como +5 o -2."
      : tipo === "ajuste"
        ? "El stock queda en este número."
        : tipo === "egreso"
          ? "Unidades que salen."
          : "Unidades que entran.";

  return (
    <form action={formAction} className={`${panelClass} space-y-5`}>
      <input type="hidden" name="componenteId" value={componenteId} />
      <input type="hidden" name="volver" value={volver} />
      {state.error ? (
        <p role="alert" className="rounded-2xl bg-danger-bg px-3 py-2 text-sm text-danger-text">
          {state.error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="movimiento-tipo" label="Tipo" error={errors.tipo}>
          <select
            id="movimiento-tipo"
            name="tipo"
            value={tipo}
            onChange={(event) => setTipo(event.target.value as (typeof tipos)[number]["value"])}
            aria-invalid={Boolean(errors.tipo)}
            aria-describedby={describedBy("movimiento-tipo", true, errors.tipo)}
            className={fieldClass}
          >
            {tipos.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <p id="movimiento-tipo-hint" className="text-xs leading-5 text-muted">
            {tipos.find((item) => item.value === tipo)?.detalle}
          </p>
        </Campo>
        <Campo id="movimiento-cantidad" label={etiqueta} error={errorCantidad} hint={ayuda}>
          <input
            id="movimiento-cantidad"
            name="cantidad"
            type="text"
            inputMode={tipo === "ajuste" && modo === "delta" ? "text" : "numeric"}
            value={cantidad}
            onChange={(event) => setCantidad(event.target.value)}
            placeholder={tipo === "ajuste" && modo === "delta" ? "+5 o -2" : "1"}
            aria-invalid={Boolean(errorCantidad)}
            aria-describedby={describedBy("movimiento-cantidad", true, errorCantidad)}
            className={`${fieldClass} font-mono`}
          />
        </Campo>
        {tipo === "ajuste" ? (
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">Cómo ajustar</legend>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="modo"
                  value="absoluto"
                  checked={modo === "absoluto"}
                  onChange={() => setModo("absoluto")}
                  className="h-4 w-4 accent-accent"
                />
                Fijar cantidad
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="modo"
                  value="delta"
                  checked={modo === "delta"}
                  onChange={() => setModo("delta")}
                  className="h-4 w-4 accent-accent"
                />
                Sumar o restar
              </label>
            </div>
            {errors.modo ? (
              <p id="movimiento-modo-error" className="text-sm text-danger-text">
                {errors.modo}
              </p>
            ) : null}
          </fieldset>
        ) : null}
        <Campo id="movimiento-fecha" label="Fecha" error={errors.fecha} hint="Si la dejás vacía, se usa ahora. Un día elegido queda al mediodía de Argentina.">
          <input
            id="movimiento-fecha"
            name="fecha"
            type="date"
            value={fecha}
            onChange={(event) => setFecha(event.target.value)}
            aria-invalid={Boolean(errors.fecha)}
            aria-describedby={describedBy("movimiento-fecha", true, errors.fecha)}
            className={fieldClass}
          />
        </Campo>
        <Campo id="movimiento-nota" label="Nota" error={errors.nota} hint="Opcional.">
          <input
            id="movimiento-nota"
            name="nota"
            type="text"
            value={nota}
            onChange={(event) => setNota(event.target.value)}
            maxLength={500}
            aria-invalid={Boolean(errors.nota)}
            aria-describedby={describedBy("movimiento-nota", true, errors.nota)}
            className={fieldClass}
          />
        </Campo>
      </div>
      {vista.listo && vista.ok ? (
        <p className="text-sm text-muted">
          Quedarían {formatCantidad(vista.posterior)}.
          {estado === "pendiente" && vista.estado === "en_stock" ? " Pasa a en stock." : null}
        </p>
      ) : null}
      <div className="flex justify-end">
        <button type="submit" className={primaryButtonClass} disabled={pending}>
          {pending ? "Registrando…" : "Registrar movimiento"}
        </button>
      </div>
    </form>
  );
}

function Campo({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint: boolean, error?: string) {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}
