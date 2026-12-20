"use client";

import Link from "next/link";
import { ESTADO_LABEL, ESTADOS_COMPONENTE } from "@/lib/estados";
import { fieldClass, primaryButtonClass, secondaryButtonClass, selectClass } from "@/lib/styles";

export function FiltrosForm({
  q,
  categoria,
  estado,
  bajo,
  libre,
  categorias,
  almacenes,
  almacen,
  ubicacion,
}: {
  q: string;
  categoria: string;
  estado: string;
  bajo: boolean;
  libre: boolean;
  categorias: string[];
  almacenes: { id: string; codigo: string; nombre: string }[];
  almacen: string;
  ubicacion: string;
}) {
  const active = Boolean(q || categoria || estado || bajo || libre || almacen || ubicacion);

  return (
    <form
      key={`${q}|${categoria}|${estado}|${bajo ? "1" : "0"}|${libre ? "0" : "1"}|${almacen}|${ubicacion}`}
      action="/componentes"
      method="get"
      className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
      }}
    >
      <div className="min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-3">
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
        <select id="categoria" name="categoria" defaultValue={categoria} className={selectClass}>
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
        <select id="estado" name="estado" defaultValue={estado} className={selectClass}>
          <option value="">Todos</option>
          {ESTADOS_COMPONENTE.map((item) => (
            <option key={item} value={item}>
              {ESTADO_LABEL[item]}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="almacen" className="block text-sm font-medium">
          Almacén
        </label>
        <select id="almacen" name="almacen" defaultValue={almacen} className={selectClass}>
          <option value="">Todos</option>
          {almacenes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.codigo} · {item.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <label htmlFor="ubicacion" className="block text-sm font-medium">
          Ubicación
        </label>
        <select id="ubicacion" name="ubicacion" defaultValue={ubicacion} className={selectClass}>
          <option value="">Todas</option>
          <option value="sin">Sin ubicar</option>
        </select>
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-3">
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`}>
          Aplicar
        </button>
        {active ? (
          <Link href="/componentes" className={`${secondaryButtonClass} w-full sm:w-auto`}>
            Limpiar
          </Link>
        ) : null}
      </div>
      <label className="flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface px-3 text-sm sm:col-span-2 lg:col-span-3">
        <input
          type="checkbox"
          name="bajo"
          value="1"
          defaultChecked={bajo}
          className="h-5 w-5 accent-accent"
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        />
        Por debajo del mínimo
      </label>
      <label className="flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface px-3 text-sm sm:col-span-2 lg:col-span-3">
        <input
          type="checkbox"
          name="libre"
          value="0"
          defaultChecked={libre}
          className="h-5 w-5 accent-accent"
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        />
        Sin disponible
      </label>
    </form>
  );
}
