"use client";

import { useActionState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import { TIPO_MANTENIMIENTO_LABEL, TIPOS_MANTENIMIENTO } from "@/lib/mantenimiento";
import { fieldClass, panelClass, primaryButtonClass, selectClass, textareaClass } from "@/lib/styles";
import { saveImpresora, saveMantenimiento, type MantenimientoState } from "@/server/mantenimiento-actions";

const initial: MantenimientoState = {};

export function ImpresoraForm() {
  const [state, action, pending] = useActionState(saveImpresora, initial);
  useAvisoError(pending, state.error, state.tick);
  return (
    <form action={action} className={`${panelClass} space-y-4`}>
      <h2 className="text-lg font-semibold">Nueva impresora</h2>
      <label className="block space-y-1 text-sm">
        Nombre
        <input name="nombre" required maxLength={80} className={fieldClass} />
      </label>
      <label className="block space-y-1 text-sm">
        Modelo
        <input name="modelo" maxLength={80} className={fieldClass} />
      </label>
      <label className="block space-y-1 text-sm">
        Notas
        <textarea name="notas" className={textareaClass} />
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Guardando…" : "Guardar impresora"}
      </button>
    </form>
  );
}

export function BitacoraForm({
  impresoras,
  herramientas,
}: {
  impresoras: { id: string; nombre: string }[];
  herramientas: { id: string; nombre: string }[];
}) {
  const [state, action, pending] = useActionState(saveMantenimiento, initial);
  useAvisoError(pending, state.error, state.tick);
  return (
    <form action={action} className={`${panelClass} space-y-4`}>
      <h2 className="text-lg font-semibold">Anotar mantenimiento</h2>
      <label className="block space-y-1 text-sm">
        Tipo
        <select name="tipo" className={selectClass} defaultValue="limpieza">
          {TIPOS_MANTENIMIENTO.map((tipo) => (
            <option key={tipo} value={tipo}>
              {TIPO_MANTENIMIENTO_LABEL[tipo]}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        Impresora
        <select name="impresoraId" className={selectClass} defaultValue={impresoras[0]?.id ?? ""}>
          <option value="">Sin impresora</option>
          {impresoras.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        Herramienta
        <select name="componenteId" className={selectClass} defaultValue="">
          <option value="">Sin herramienta</option>
          {herramientas.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        Próxima vez
        <input name="proximoEn" type="date" className={fieldClass} />
      </label>
      <label className="block space-y-1 text-sm">
        Notas
        <textarea name="notas" className={textareaClass} />
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
