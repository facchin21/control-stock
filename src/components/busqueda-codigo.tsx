import { fieldClass, secondaryButtonClass } from "@/lib/styles";

export function BusquedaCodigo() {
  return (
    <form action="/almacenes/ir" method="get" role="search" className="flex min-w-0 items-center gap-2">
      <label htmlFor="codigo-almacen" className="sr-only">
        Buscar almacén por código
      </label>
      <input
        id="codigo-almacen"
        name="q"
        type="search"
        placeholder="T-03 o T-03/5"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        className={`${fieldClass} min-w-0`}
      />
      <button type="submit" className={`${secondaryButtonClass} shrink-0`}>
        Ir
      </button>
    </form>
  );
}
