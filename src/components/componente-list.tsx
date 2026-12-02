import Link from "next/link";
import { ComponenteImagen } from "@/components/componente-imagen";
import { DeleteComponenteButton } from "@/components/delete-componente-button";
import { EstadoBadge } from "@/components/estado-badge";
import { FiltrosForm } from "@/components/filtros-form";
import { StockStepper } from "@/components/stock-stepper";
import { CodigosUbicacion } from "@/components/ubicacion-marca";
import { subtotal } from "@/lib/costos";
import { enlaceSeguro, formatArs, formatCantidad, textoListado } from "@/lib/format";
import { disponibleDe } from "@/lib/reserva";
import { estaBajoMinimo } from "@/lib/reposicion";
import { listHref } from "@/lib/search";
import { quietButtonClass, secondaryButtonClass } from "@/lib/styles";
import type { ComponenteListItem } from "@/server/componentes";

export function ComponenteList({
  items,
  total,
  matched,
  page,
  pageSize,
  categorias,
  almacenes,
  q,
  categoria,
  estado,
  bajo,
  libre,
  almacen,
  ubicacion,
  volver,
}: {
  items: ComponenteListItem[];
  total: number;
  matched: number;
  page: number;
  pageSize: number;
  categorias: string[];
  almacenes: { id: string; codigo: string; nombre: string }[];
  q: string;
  categoria: string;
  estado: string;
  bajo: boolean;
  libre: boolean;
  almacen: string;
  ubicacion: string;
  volver: string;
}) {
  const filtered = Boolean(q || categoria || estado || bajo || libre || almacen || ubicacion);
  const pageCount = Math.max(1, Math.ceil(matched / pageSize));
  const filters = { q, categoria, estado, bajo, libre, almacen, ubicacion };

  return (
    <div className="space-y-4">
      <FiltrosForm
        q={q}
        categoria={categoria}
        estado={estado}
        bajo={bajo}
        libre={libre}
        categorias={categorias}
        almacenes={almacenes}
        almacen={almacen}
        ubicacion={ubicacion}
      />
      <p className="text-sm text-muted">
        {textoListado({
          shown: items.length,
          total,
          matched,
          filtered,
          page,
          pageSize,
        })}
      </p>
      {items.length === 0 ? (
        <EmptyState
          filtered={filtered}
          total={total}
          soloBajo={bajo && !libre && !q && !categoria && !estado && !almacen && !ubicacion}
        />
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {items.map((item) => (
              <ComponenteCard key={item.id} item={item} volver={volver} />
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-3xl border border-line bg-surface shadow-card lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Listado de componentes</caption>
              <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Componente
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Categoría
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Cantidad
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Precio
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Estado
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-line last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium">
                      <ItemTitle item={item} />
                    </th>
                    <td className="px-4 py-3 text-muted">
                      {item.categoria}
                      {item.encapsulado ? ` · ${item.encapsulado}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span className="font-mono tabular-nums">
                          <Cantidad item={item} />
                        </span>
                        <StockStepper
                          key={`${item.id}-${item.cantidad}-${item.estado}`}
                          id={item.id}
                          nombre={item.nombre}
                          volver={volver}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <Precio item={item} />
                    </td>
                    <td className="px-4 py-3">
                      <EstadoBadge estado={item.estado} />
                    </td>
                    <td className="px-4 py-3">
                      <ItemActions item={item} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {matched > pageSize ? (
        <nav aria-label="Páginas del listado" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={listHref({ ...filters, page: page - 1 })} className={secondaryButtonClass}>
              Anterior
            </Link>
          ) : (
            <span className={`${secondaryButtonClass} pointer-events-none opacity-40`} aria-disabled="true">
              Anterior
            </span>
          )}
          <p className="text-sm text-muted">
            Página {formatCantidad(page)} de {formatCantidad(pageCount)}
          </p>
          {page < pageCount ? (
            <Link href={listHref({ ...filters, page: page + 1 })} className={secondaryButtonClass}>
              Siguiente
            </Link>
          ) : (
            <span className={`${secondaryButtonClass} pointer-events-none opacity-40`} aria-disabled="true">
              Siguiente
            </span>
          )}
        </nav>
      ) : null}
    </div>
  );
}

function ComponenteCard({ item, volver }: { item: ComponenteListItem; volver: string }) {
  return (
    <article className="min-w-0 space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <EstadoBadge estado={item.estado} />
        <span className="text-xs text-muted">
          {item.categoria}
          {item.encapsulado ? ` · ${item.encapsulado}` : ""}
        </span>
      </div>
      <ItemTitle item={item} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm tabular-nums">
          <Cantidad item={item} />
          <span className="text-muted"> · </span>
          <Precio item={item} />
        </p>
        <StockStepper
          key={`${item.id}-${item.cantidad}-${item.estado}`}
          id={item.id}
          nombre={item.nombre}
          volver={volver}
        />
      </div>
      <ItemActions item={item} />
    </article>
  );
}

function ItemTitle({ item }: { item: ComponenteListItem }) {
  const href = enlaceSeguro(item.url);
  return (
    <div className="flex items-start gap-3">
      <Link
        href={`/componentes/${item.id}`}
        aria-label={`Ver ${item.nombre}`}
        className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ComponenteImagen src={item.imagenUrl} alt="" size="mini" />
      </Link>
      <div className="min-w-0 space-y-1">
        <p className="font-medium leading-6 break-words" title={item.descripcion ?? undefined}>
          <Link
            href={`/componentes/${item.id}`}
            className="rounded-md underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {item.nombre}
          </Link>
        </p>
        <CodigosUbicacion ubicaciones={item.ubicaciones} stock={item.cantidad} />
        <p className="text-xs leading-5 text-muted">
          {item.proyectos.length > 0 ? (
            <>
              <span className="sr-only">{item.proyectos.length === 1 ? "Proyecto: " : "Proyectos: "}</span>
              {item.proyectos.map((proyecto, index) => (
                <span key={proyecto.id}>
                  {index > 0 ? " · " : null}
                  <Link href={`/proyectos/${proyecto.id}`} className="underline-offset-2 hover:underline">
                    {proyecto.nombre}
                  </Link>
                </span>
              ))}
            </>
          ) : null}
          {item.proyectos.length > 0 && item.vendedor ? " · " : null}
          {item.vendedor}
        </p>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="text-xs font-medium text-accent underline-offset-2 hover:underline">
            Ver publicación
          </a>
        ) : null}
      </div>
    </div>
  );
}

function Precio({ item }: { item: ComponenteListItem }) {
  const total = subtotal(item.cantidad, item.precioUnitarioArs);
  if (!total.ok) return <span className="font-sans text-xs font-medium text-danger-text">Falta precio</span>;
  return (
    <span>
      {formatArs(item.precioUnitarioArs)}
      <span className="text-muted"> · </span>
      {total.texto}
    </span>
  );
}

function Cantidad({ item }: { item: ComponenteListItem }) {
  const bajo = estaBajoMinimo(item);
  return (
    <span>
      {formatCantidad(item.cantidad)}
      {bajo ? (
        <span className="ml-2 whitespace-nowrap font-sans text-xs font-medium text-danger-text">Bajo mínimo</span>
      ) : null}
      {item.reservado > 0 ? (
        <span className="ml-2 whitespace-nowrap font-sans text-xs text-muted">
          libre {formatCantidad(disponibleDe(item.cantidad, item.reservado))}
        </span>
      ) : null}
    </span>
  );
}

function ItemActions({ item }: { item: ComponenteListItem }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Link href={`/componentes/${item.id}/editar`} className={quietButtonClass}>
        Editar
      </Link>
      <DeleteComponenteButton id={item.id} nombre={item.nombre} />
    </div>
  );
}

function EmptyState({
  filtered,
  total,
  soloBajo,
}: {
  filtered: boolean;
  total: number;
  soloBajo: boolean;
}) {
  if (soloBajo) {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
        <p className="font-medium">Ningún componente está por debajo del mínimo.</p>
        <p className="mt-1 text-sm text-muted">El mínimo se carga al editar. Con 0 no hay aviso.</p>
      </div>
    );
  }
  if (total === 0 && !filtered) {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
        <p className="font-medium">Todavía no hay componentes.</p>
        <p className="mt-1 text-sm text-muted">Cargá el primero o corré la semilla del carrito.</p>
      </div>
    );
  }
  return (
    <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
      <p className="font-medium">Ningún componente coincide con la búsqueda.</p>
      <p className="mt-1 text-sm text-muted">Probá con otro texto o limpiá los filtros.</p>
    </div>
  );
}
