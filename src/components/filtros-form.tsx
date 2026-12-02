"use client";

import Link from "next/link";
import { ESTADO_LABEL, ESTADOS_COMPONENTE } from "@/lib/estados";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/lib/styles";

export function FiltrosForm({
  q,
  categoria,
  estado,
  categorias,
}: {
  q: string;
  categoria: string;
  estado: string;
  categorias: string[];
}) {
  const active = Boolean(q || categoria || estado);

  return (
    <form
      action="/componentes"
      method="get"
      className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_12rem_auto] lg:items-end"
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
      }}
    >
      <div className="min-w-0 space-y-1.5 md:col-span-2 lg:col-span-1">
        <label htmlFor="q" className="block text-sm font-medium">
          Buscar
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Nombre, vendedor o proyecto"
          className={fieldClass}
        />
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="categoria" className="block text-sm font-medium">
          Categoría
        </label>
        <select id="categoria" name="categoria" defaultValue={categoria} className={fieldClass}>
          <option value="">Todas</option>
          {categorias.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="estado" className="block text-sm font-medium">
          Estado
        </label>
        <select id="estado" name="estado" defaultValue={estado} className={fieldClass}>
          <option value="">Todos</option>
          {ESTADOS_COMPONENTE.map((item) => (
            <option key={item} value={item}>
              {ESTADO_LABEL[item]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`}>
          Aplicar
        </button>
        {active ? (
          <Link href="/componentes" className={`${secondaryButtonClass} w-full sm:w-auto`}>
            Limpiar
          </Link>
        ) : null}
      </div>
    </form>
  );
}
