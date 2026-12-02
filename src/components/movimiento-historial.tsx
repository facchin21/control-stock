import Link from "next/link";
import { TipoMovimientoBadge } from "@/components/tipo-movimiento-badge";
import { formatCantidad, formatDelta, formatFechaHora } from "@/lib/format";
import type { MovimientoItem } from "@/server/movimientos";

export function MovimientoHistorial({
  items,
  mostrarComponente,
  vacio,
}: {
  items: MovimientoItem[];
  mostrarComponente: boolean;
  vacio: string;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
        <p className="font-medium">{vacio}</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 lg:hidden">
        {items.map((item) => (
          <article key={item.id} className="min-w-0 space-y-2 rounded-3xl border border-line bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TipoMovimientoBadge tipo={item.tipo} />
              <time dateTime={item.fecha} className="text-xs text-muted">
                {formatFechaHora(new Date(item.fecha))}
              </time>
            </div>
            {mostrarComponente && item.componenteNombre ? (
              <Link href={`/componentes/${item.componenteId}/editar`} className="font-medium break-words hover:underline">
                {item.componenteNombre}
              </Link>
            ) : null}
            <p className="font-mono text-sm tabular-nums">
              <Delta item={item} />
              <span className="text-muted"> · queda </span>
              {formatCantidad(item.cantidadPosterior)}
            </p>
            {item.nota ? <p className="text-sm leading-6 text-muted">{item.nota}</p> : null}
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-3xl border border-line bg-surface shadow-card lg:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Historial de movimientos</caption>
          <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Fecha
              </th>
              {mostrarComponente ? (
                <th scope="col" className="px-4 py-3 font-medium">
                  Componente
                </th>
              ) : null}
              <th scope="col" className="px-4 py-3 font-medium">
                Tipo
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Cambio
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Stock
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Nota
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 whitespace-nowrap">
                  <time dateTime={item.fecha}>{formatFechaHora(new Date(item.fecha))}</time>
                </td>
                {mostrarComponente ? (
                  <th scope="row" className="px-4 py-3 font-medium">
                    {item.componenteNombre ? (
                      <Link href={`/componentes/${item.componenteId}/editar`} className="hover:underline">
                        {item.componenteNombre}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </th>
                ) : null}
                <td className="px-4 py-3">
                  <TipoMovimientoBadge tipo={item.tipo} />
                </td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  <Delta item={item} />
                </td>
                <td className="px-4 py-3 font-mono tabular-nums">{formatCantidad(item.cantidadPosterior)}</td>
                <td className="max-w-xs px-4 py-3 break-words text-muted">{item.nota || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Delta({ item }: { item: MovimientoItem }) {
  const delta = item.cantidadPosterior - item.cantidadAnterior;
  return <span>{formatDelta(delta)}</span>;
}
