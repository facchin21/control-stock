"use client";

import { fieldClass, primaryButtonClass, secondaryButtonClass, selectClass } from "@/lib/styles";
import type { ComponenteOpcion } from "@/server/movimientos";
import type { ProyectoOpcion } from "@/server/proyectos";

const tipos = [
  { value: "ingreso", label: "Ingreso" },
  { value: "egreso", label: "Egreso" },
  { value: "ajuste", label: "Ajuste" },
];

export function MovimientosFiltros({
  tipo,
  componente,
  proyecto,
  desde,
  hasta,
  componentes,
  proyectos,
}: {
  tipo: string;
  componente: string;
  proyecto: string;
  desde: string;
  hasta: string;
  componentes: ComponenteOpcion[];
  proyectos: ProyectoOpcion[];
}) {
  const active = Boolean(tipo || componente || proyecto || desde || hasta);
  const conocido = componentes.some((item) => item.id === componente);
  const proyectoConocido = proyectos.some((item) => item.id === proyecto);

  return (
    <form
      action="/movimientos"
      method="get"
      className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3 xl:items-end"
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
      }}
    >
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="filtro-tipo" className="block text-sm font-medium">
          Tipo
        </label>
        <select id="filtro-tipo" name="tipo" defaultValue={tipo} className={selectClass}>
          <option value="">Todos</option>
          {tipos.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="filtro-componente" className="block text-sm font-medium">
          Componente
        </label>
        <select id="filtro-componente" name="componente" defaultValue={componente} className={selectClass}>
          <option value="">Todos</option>
          {componente && !conocido ? <option value={componente}>Componente que ya no está</option> : null}
          {componentes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="filtro-proyecto" className="block text-sm font-medium">
          Proyecto
        </label>
        <select id="filtro-proyecto" name="proyecto" defaultValue={proyecto} className={selectClass}>
          <option value="">Todos</option>
          {proyecto && !proyectoConocido ? <option value={proyecto}>Proyecto que ya no está</option> : null}
          {proyectos.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="filtro-desde" className="block text-sm font-medium">
          Desde
        </label>
        <input id="filtro-desde" name="desde" type="date" defaultValue={desde} className={fieldClass} />
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="filtro-hasta" className="block text-sm font-medium">
          Hasta
        </label>
        <input id="filtro-hasta" name="hasta" type="date" defaultValue={hasta} className={fieldClass} />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`}>
          Aplicar
        </button>
        {active ? (
          <a href="/movimientos" className={`${secondaryButtonClass} w-full sm:w-auto`}>
            Limpiar
          </a>
        ) : null}
      </div>
    </form>
  );
}
