"use client";

import { useActionState, useState, type ChangeEvent, type ReactNode } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import { textoGramos, type ImpresionFormState } from "@/lib/impresion";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass, selectClass, textareaClass } from "@/lib/styles";
import { saveTrabajo } from "@/server/impresion-actions";

const initialState: ImpresionFormState = {};

export function TrabajoForm({
  bobinas,
  proyectos,
  bobinaId,
  cancelHref,
}: {
  bobinas: { id: string; etiqueta: string; restante: string }[];
  proyectos: { id: string; nombre: string }[];
  bobinaId?: string;
  cancelHref: string;
}) {
  const [state, action, pending] = useActionState(saveTrabajo, initialState);
  useAvisoError(pending, state.formError, state.tick);
  const [values, setValues] = useState({
    nombre: "",
    bobinaId: bobinaId ?? bobinas[0]?.id ?? "",
    proyectoId: "",
    gramosUsados: "",
    cantidadPiezas: "1",
    stlUrl: "",
    notas: "",
    estado: "en_cola",
  });
  const errors = state.fieldErrors ?? {};

  function update(field: keyof typeof values) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  return (
    <form action={action} className={`${panelClass} space-y-5`} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="nombre" label="Nombre de la pieza" error={errors.nombre} className="sm:col-span-2">
          <input id="nombre" name="nombre" value={values.nombre} onChange={update("nombre")} required maxLength={200} className={fieldClass} />
        </Field>
        <Field id="bobinaId" label="Bobina" error={errors.bobinaId} className="sm:col-span-2">
          <select id="bobinaId" name="bobinaId" value={values.bobinaId} onChange={update("bobinaId")} required className={selectClass}>
            {bobinas.length === 0 ? <option value="">No hay bobinas activas</option> : null}
            {bobinas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.etiqueta} · {textoGramos(item.restante)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="proyectoId" label="Proyecto" error={errors.proyectoId}>
          <select id="proyectoId" name="proyectoId" value={values.proyectoId} onChange={update("proyectoId")} className={selectClass}>
            <option value="">Sin proyecto</option>
            {proyectos.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nombre}
              </option>
            ))}
          </select>
        </Field>
        <Field id="gramosUsados" label="Gramos estimados" error={errors.gramosUsados} hint="Se descuentan al marcar listo o fallido.">
          <input id="gramosUsados" name="gramosUsados" inputMode="decimal" value={values.gramosUsados} onChange={update("gramosUsados")} aria-describedby="gramosUsados-hint" className={fieldClass} />
        </Field>
        <Field id="cantidadPiezas" label="Piezas" error={errors.cantidadPiezas}>
          <input id="cantidadPiezas" name="cantidadPiezas" inputMode="numeric" value={values.cantidadPiezas} onChange={update("cantidadPiezas")} className={fieldClass} />
        </Field>
        <Field id="estado" label="Estado" error={errors.estado}>
          <select id="estado" name="estado" value={values.estado} onChange={update("estado")} className={selectClass}>
            <option value="en_cola">En cola</option>
            <option value="imprimiendo">Imprimiendo</option>
          </select>
        </Field>
        <Field id="stlUrl" label="STL o enlace" error={errors.stlUrl} hint="Un link al archivo. No se sube nada." className="sm:col-span-2">
          <input id="stlUrl" name="stlUrl" type="url" value={values.stlUrl} onChange={update("stlUrl")} placeholder="https://" aria-describedby="stlUrl-hint" className={fieldClass} />
        </Field>
        <Field id="notas" label="Notas" error={errors.notas} className="sm:col-span-2">
          <textarea id="notas" name="notas" value={values.notas} onChange={update("notas")} className={textareaClass} />
        </Field>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={`${secondaryButtonClass} w-full sm:w-auto`}>
          Cancelar
        </Link>
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={pending || bobinas.length === 0}>
          {pending ? "Guardando…" : "Crear trabajo"}
        </button>
      </div>
    </form>
  );
}

function Field({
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
    <div className={`min-w-0 space-y-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint ? <p id={`${id}-hint`} className="text-xs leading-5 text-muted">{hint}</p> : null}
      {error ? <p id={`${id}-error`} className="text-sm text-danger-text">{error}</p> : null}
    </div>
  );
}
