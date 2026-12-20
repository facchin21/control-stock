"use client";

import { useActionState, useState, type ChangeEvent, type ReactNode } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import {
  COLORES_ALMACEN,
  emptyAlmacenValues,
  MAX_COMPARTIMENTOS,
  MAX_DESCRIPCION_ALMACEN,
  MAX_ETIQUETA,
  MAX_NOMBRE_ALMACEN,
  type AlmacenFormState,
  type AlmacenFormValues,
} from "@/lib/almacenes";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass, selectClass, textareaClass } from "@/lib/styles";
import { saveAlmacen } from "@/server/almacen-actions";

const initialState: AlmacenFormState = {};

export function AlmacenForm({
  initial = emptyAlmacenValues(),
  almacenId,
  compartimentos = [],
  submitLabel,
  cancelHref,
}: {
  initial?: AlmacenFormValues;
  almacenId?: string;
  compartimentos?: { numero: number; etiqueta: string }[];
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(saveAlmacen, initialState);
  useAvisoError(pending, state.formError, state.tick);
  const [values, setValues] = useState(initial);
  const [etiquetas, setEtiquetas] = useState<Record<number, string>>(() =>
    Object.fromEntries(compartimentos.map((item) => [item.numero, item.etiqueta])),
  );
  const errors = state.fieldErrors ?? {};
  const lugares = MAX_COMPARTIMENTOS - compartimentos.length;

  function update(field: keyof AlmacenFormValues) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const next = event.target.value;
      setValues((current) => ({ ...current, [field]: next }));
    };
  }

  return (
    <form action={formAction} className={`${panelClass} space-y-5`} noValidate>
      {almacenId ? <input type="hidden" name="id" value={almacenId} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="nombre" label="Nombre" error={errors.nombre} className="sm:col-span-2">
          <input
            id="nombre"
            name="nombre"
            type="text"
            value={values.nombre}
            onChange={update("nombre")}
            maxLength={MAX_NOMBRE_ALMACEN}
            required
            autoFocus={!almacenId}
            aria-invalid={Boolean(errors.nombre)}
            aria-describedby={errors.nombre ? "nombre-error" : undefined}
            className={fieldClass}
          />
        </Field>
        <Field
          id="descripcion"
          label="Descripción"
          error={errors.descripcion}
          hint="Opcional. Qué guardás ahí."
          className="sm:col-span-2"
        >
          <textarea
            id="descripcion"
            name="descripcion"
            value={values.descripcion}
            onChange={update("descripcion")}
            maxLength={MAX_DESCRIPCION_ALMACEN}
            aria-invalid={Boolean(errors.descripcion)}
            aria-describedby={describedBy("descripcion", true, errors.descripcion)}
            className={textareaClass}
          />
        </Field>
        <Field id="color" label="Color" error={errors.color} hint="Opcional. Para distinguirlo en la estantería.">
          <select
            id="color"
            name="color"
            value={values.color}
            onChange={update("color")}
            aria-invalid={Boolean(errors.color)}
            aria-describedby={describedBy("color", true, errors.color)}
            className={selectClass}
          >
            <option value="">Sin color</option>
            {COLORES_ALMACEN.map((color) => (
              <option key={color.id} value={color.id}>
                {color.nombre}
              </option>
            ))}
          </select>
        </Field>
        <Field id="fotoUrl" label="Foto" error={errors.fotoUrl} hint="Opcional. Un enlace http o https.">
          <input
            id="fotoUrl"
            name="fotoUrl"
            type="url"
            inputMode="url"
            value={values.fotoUrl}
            onChange={update("fotoUrl")}
            placeholder="https://"
            aria-invalid={Boolean(errors.fotoUrl)}
            aria-describedby={describedBy("fotoUrl", true, errors.fotoUrl)}
            className={fieldClass}
          />
        </Field>
        {almacenId ? (
          <Field
            id="agregar"
            label="Compartimentos nuevos"
            error={errors.agregar}
            hint={
              lugares > 0
                ? `Se agregan vacíos al final. Podés sumar hasta ${lugares}. Los números que ya están no cambian.`
                : "Este almacén ya tiene el máximo de compartimentos."
            }
            className="sm:col-span-2"
          >
            <input
              id="agregar"
              name="agregar"
              type="number"
              inputMode="numeric"
              min={0}
              max={Math.max(0, lugares)}
              step={1}
              value={values.agregar}
              onChange={update("agregar")}
              disabled={lugares <= 0}
              aria-invalid={Boolean(errors.agregar)}
              aria-describedby={describedBy("agregar", true, errors.agregar)}
              className={fieldClass}
            />
          </Field>
        ) : (
          <Field
            id="compartimentos"
            label="Compartimentos"
            error={errors.compartimentos}
            hint={`De 1 a ${MAX_COMPARTIMENTOS}. Se numeran del 1 en adelante.`}
            className="sm:col-span-2"
          >
            <input
              id="compartimentos"
              name="compartimentos"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_COMPARTIMENTOS}
              step={1}
              required
              value={values.compartimentos}
              onChange={update("compartimentos")}
              aria-invalid={Boolean(errors.compartimentos)}
              aria-describedby={describedBy("compartimentos", true, errors.compartimentos)}
              className={fieldClass}
            />
          </Field>
        )}
      </div>
      {compartimentos.length > 0 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Etiquetas</legend>
          <p className="text-xs leading-5 text-muted">Opcional. Por ejemplo, «LEDs rojos».</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {compartimentos.map((item) => (
              <div key={item.numero} className="space-y-1.5">
                <label htmlFor={`etiqueta-${item.numero}`} className="block font-mono text-sm">
                  {item.numero}
                </label>
                <input
                  id={`etiqueta-${item.numero}`}
                  name={`etiqueta-${item.numero}`}
                  type="text"
                  value={etiquetas[item.numero] ?? ""}
                  onChange={(event) =>
                    setEtiquetas((current) => ({ ...current, [item.numero]: event.target.value }))
                  }
                  maxLength={MAX_ETIQUETA}
                  className={fieldClass}
                />
              </div>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={`${secondaryButtonClass} w-full sm:w-auto`}>
          Cancelar
        </Link>
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={pending}>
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
    <div className={`min-w-0 space-y-1.5 ${className ?? ""}`}>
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
