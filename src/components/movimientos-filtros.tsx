"use client";

import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/lib/styles";
import type { ComponenteOpcion } from "@/server/movimientos";

const tipos = [
  { value: "ingreso", label: "Ingreso" },
  { value: "egreso", label: "Egreso" },
  { value: "ajuste", label: "Ajuste" },
];

export function MovimientosFiltros({
  tipo,
  componente,
  desde,
  hasta,
  componentes,
}: {
  tipo: string;
  componente: string;
  desde: string;
  hasta: string;
  componentes: ComponenteOpcion[];
}) {
  const active = Boolean(tipo || componente || desde || hasta);
  const conocido = componentes.some((item) => item.id === componente);

  return (
    <form
      action="/movimientos"
      method="get"
      className="grid gap-3 md:grid-cols-2 xl:grid-cols-[10rem_minmax(0,1fr)_10rem_10rem_auto] xl:items-end"
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
      }}
    >
      <div className="space-y-1.5">
        <label htmlFor="filtro-tipo" className="block text-sm font-medium">
          Tipo
        </label>
        <select id="filtro-tipo" name="tipo" defaultValue={tipo} className={fieldClass}>
          <option value="">Todos</option>
          {tipos.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="filtro-componente" className="block text-sm font-medium">
          Componente
        </label>
        <select id="filtro-componente" name="componente" defaultValue={componente} className={fieldClass}>
          <option value="">Todos</option>
          {componente && !conocido ? <option value={componente}>Componente que ya no está</option> : null}
          {componentes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="filtro-desde" className="block text-sm font-medium">
          Desde
        </label>
        <input id="filtro-desde" name="desde" type="date" defaultValue={desde} className={fieldClass} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="filtro-hasta" className="block text-sm font-medium">
          Hasta
        </label>
        <input id="filtro-hasta" name="hasta" type="date" defaultValue={hasta} className={fieldClass} />
      </div>
      <div className="flex gap-2">
        <button type="submit" className={primaryButtonClass}>
          Aplicar
        </button>
        {active ? (
          <a href="/movimientos" className={secondaryButtonClass}>
            Limpiar
          </a>
        ) : null}
      </div>
    </form>
  );
}
