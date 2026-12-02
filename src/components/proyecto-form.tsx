"use client";

import { useActionState, useState, type ChangeEvent, type ReactNode } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import { ESTADO_PROYECTO_LABEL, ESTADOS_PROYECTO } from "@/lib/estados";
import {
  emptyProyectoValues,
  type ProyectoFormState,
  type ProyectoFormValues,
} from "@/lib/proyectos";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass, textareaClass } from "@/lib/styles";
import { saveProyecto } from "@/server/proyecto-actions";

const initialState: ProyectoFormState = {};

export function ProyectoForm({
  initial = emptyProyectoValues(),
  proyectoId,
  submitLabel,
  cancelHref,
}: {
  initial?: ProyectoFormValues;
  proyectoId?: string;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(saveProyecto, initialState);
  useAvisoError(pending, state.formError, state.tick);
  const [values, setValues] = useState(initial);
  const errors = state.fieldErrors ?? {};

  function update(field: keyof ProyectoFormValues) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const next = event.target.value;
      setValues((current) => ({ ...current, [field]: next }));
    };
  }

  return (
    <form action={formAction} className={`${panelClass} space-y-5`} noValidate>
      {proyectoId ? <input type="hidden" name="id" value={proyectoId} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="nombre" label="Nombre" error={errors.nombre} className="sm:col-span-2">
          <input
            id="nombre"
            name="nombre"
            type="text"
            value={values.nombre}
            onChange={update("nombre")}
            maxLength={200}
            required
            autoFocus={!proyectoId}
            aria-invalid={Boolean(errors.nombre)}
            aria-describedby={errors.nombre ? "nombre-error" : undefined}
            className={fieldClass}
          />
        </Field>
        <Field id="estado" label="Estado" error={errors.estado}>
          <select
            id="estado"
            name="estado"
            value={values.estado}
            onChange={update("estado")}
            aria-invalid={Boolean(errors.estado)}
            aria-describedby={errors.estado ? "estado-error" : undefined}
            className={fieldClass}
          >
            {ESTADOS_PROYECTO.map((estado) => (
              <option key={estado} value={estado}>
                {ESTADO_PROYECTO_LABEL[estado]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="descripcion"
          label="Descripción"
          error={errors.descripcion}
          hint="Qué es. Por ejemplo, un robot o una placa."
          className="sm:col-span-2"
        >
          <textarea
            id="descripcion"
            name="descripcion"
            value={values.descripcion}
            onChange={update("descripcion")}
            maxLength={2000}
            aria-invalid={Boolean(errors.descripcion)}
            aria-describedby={describedBy("descripcion", true, errors.descripcion)}
            className={textareaClass}
          />
        </Field>
        <Field
          id="notas"
          label="Notas"
          error={errors.notas}
          hint="Recordatorios o links. No forman parte del plan de componentes."
          className="sm:col-span-2"
        >
          <textarea
            id="notas"
            name="notas"
            value={values.notas}
            onChange={update("notas")}
            maxLength={2000}
            aria-invalid={Boolean(errors.notas)}
            aria-describedby={describedBy("notas", true, errors.notas)}
            className={textareaClass}
          />
        </Field>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={secondaryButtonClass}>
          Cancelar
        </Link>
        <button type="submit" className={primaryButtonClass} disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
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
