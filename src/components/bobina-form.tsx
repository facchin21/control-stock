"use client";

import { useActionState, useState, type ChangeEvent, type ReactNode } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import {
  emptyBobinaValues,
  ESTADO_BOBINA_LABEL,
  ESTADOS_BOBINA,
  MATERIALES_SUGERIDOS,
  type BobinaFormValues,
  type ImpresionFormState,
} from "@/lib/impresion";
import { fieldClass, panelClass, primaryButtonClass, quietDangerClass, secondaryButtonClass, selectClass, textareaClass } from "@/lib/styles";
import { deleteBobina, saveBobina } from "@/server/impresion-actions";

const initialState: ImpresionFormState = {};

export function BobinaForm({
  initial = emptyBobinaValues(),
  bobinaId,
  almacenes,
  submitLabel,
  cancelHref,
}: {
  initial?: BobinaFormValues;
  bobinaId?: string;
  almacenes: { id: string; codigo: string; nombre: string }[];
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, action, pending] = useActionState(saveBobina, initialState);
  useAvisoError(pending, state.formError, state.tick);
  const [values, setValues] = useState(initial);
  const errors = state.fieldErrors ?? {};

  function update(field: keyof BobinaFormValues) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  return (
    <form action={action} className={`${panelClass} space-y-5`} noValidate>
      {bobinaId ? <input type="hidden" name="id" value={bobinaId} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="marca" label="Marca" error={errors.marca}>
          <input id="marca" name="marca" value={values.marca} onChange={update("marca")} required maxLength={80} className={fieldClass} />
        </Field>
        <Field id="material" label="Material" error={errors.material}>
          <input id="material" name="material" value={values.material} onChange={update("material")} required list="materiales-filamento" maxLength={80} className={fieldClass} />
          <datalist id="materiales-filamento">
            {MATERIALES_SUGERIDOS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <Field id="color" label="Color" error={errors.color}>
          <input id="color" name="color" value={values.color} onChange={update("color")} required maxLength={80} className={fieldClass} />
        </Field>
        <Field id="diametroMm" label="Diámetro (mm)" error={errors.diametroMm}>
          <input id="diametroMm" name="diametroMm" inputMode="decimal" value={values.diametroMm} onChange={update("diametroMm")} required className={fieldClass} />
        </Field>
        <Field id="pesoNetoInicialG" label="Peso neto inicial (g)" error={errors.pesoNetoInicialG}>
          <input id="pesoNetoInicialG" name="pesoNetoInicialG" inputMode="decimal" value={values.pesoNetoInicialG} onChange={update("pesoNetoInicialG")} required className={fieldClass} />
        </Field>
        <Field id="pesoRestanteG" label="Peso restante (g)" error={errors.pesoRestanteG} hint="Si lo dejás vacío, usa el peso neto. Sirve para corregir con la balanza.">
          <input id="pesoRestanteG" name="pesoRestanteG" inputMode="decimal" value={values.pesoRestanteG} onChange={update("pesoRestanteG")} aria-describedby="pesoRestanteG-hint" className={fieldClass} />
        </Field>
        <Field id="pesoVacioG" label="Peso de la bobina vacía (g)" error={errors.pesoVacioG} hint="Opcional.">
          <input id="pesoVacioG" name="pesoVacioG" inputMode="decimal" value={values.pesoVacioG} onChange={update("pesoVacioG")} className={fieldClass} />
        </Field>
        <Field id="precioArs" label="Precio (ARS)" error={errors.precioArs}>
          <input id="precioArs" name="precioArs" inputMode="decimal" value={values.precioArs} onChange={update("precioArs")} className={fieldClass} />
        </Field>
        <Field id="umbralAlertaG" label="Avisar cuando queden (g)" error={errors.umbralAlertaG}>
          <input id="umbralAlertaG" name="umbralAlertaG" inputMode="decimal" value={values.umbralAlertaG} onChange={update("umbralAlertaG")} className={fieldClass} />
        </Field>
        <Field id="estado" label="Estado" error={errors.estado}>
          <select id="estado" name="estado" value={values.estado} onChange={update("estado")} className={selectClass}>
            {ESTADOS_BOBINA.map((estado) => (
              <option key={estado} value={estado}>
                {ESTADO_BOBINA_LABEL[estado]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="almacenId" label="Almacén" error={errors.almacenId} className="sm:col-span-2">
          <select id="almacenId" name="almacenId" value={values.almacenId} onChange={update("almacenId")} className={selectClass}>
            <option value="">Sin ubicar</option>
            {almacenes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.codigo} · {item.nombre}
              </option>
            ))}
          </select>
        </Field>
        <Field id="url" label="Enlace" error={errors.url} className="sm:col-span-2">
          <input id="url" name="url" type="url" value={values.url} onChange={update("url")} placeholder="https://" className={fieldClass} />
        </Field>
        <Field id="fotoUrl" label="Foto" error={errors.fotoUrl} hint="Un enlace a la imagen, no un archivo." className="sm:col-span-2">
          <input id="fotoUrl" name="fotoUrl" type="url" value={values.fotoUrl} onChange={update("fotoUrl")} placeholder="https://" aria-describedby="fotoUrl-hint" className={fieldClass} />
        </Field>
        <Field id="notas" label="Notas" error={errors.notas} className="sm:col-span-2">
          <textarea id="notas" name="notas" value={values.notas} onChange={update("notas")} className={textareaClass} />
        </Field>
      </div>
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

export function EliminarBobina({ id }: { id: string }) {
  const [state, action, pending] = useActionState(deleteBobina, initialState);
  useAvisoError(pending, state.formError, state.tick);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={quietDangerClass} disabled={pending}>
        {pending ? "Eliminando…" : "Eliminar bobina"}
      </button>
      <p className="text-xs text-muted">Solo si no tiene trabajos. Si tiene, archivala.</p>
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
