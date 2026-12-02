import { Suspense } from "react";
import Link from "next/link";
import { CopiarReposicion } from "@/components/copiar-reposicion";
import { EstadoBadge } from "@/components/estado-badge";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { enlaceSeguro, formatCantidad } from "@/lib/format";
import { textoReposicion } from "@/lib/reposicion";
import { secondaryButtonClass } from "@/lib/styles";
import { listReposicion } from "@/server/reposicion";

export const metadata = {
  title: "Reposición",
};

export default function ReposicionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Compras"
        title="Reposición"
        description="Partes por debajo del mínimo. Descartadas no entran. La cantidad a comprar llega justo al mínimo."
      />
      <Suspense fallback={<ListFallback />}>
        <Lista />
      </Suspense>
    </div>
  );
}

async function Lista() {
  const items = await listReposicion();
  const texto = textoReposicion(
    items.map((item) => ({
      nombre: item.nombre,
      aComprar: item.aComprar,
      url: item.url,
    })),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <CopiarReposicion texto={texto} disabled={items.length === 0} />
        {/* El archivo se descarga: un Link de Next lo trataría como página. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/exportar/archivo/reposicion" className={`${secondaryButtonClass} w-full sm:w-auto`}>
          Descargar CSV
        </a>
        <Link href="/componentes?bajo=1" className={`${secondaryButtonClass} w-full sm:w-auto`}>
          Ver en el listado
        </Link>
      </div>
      <p className="text-sm text-muted">
        {items.length === 1 ? "1 parte para reponer" : `${formatCantidad(items.length)} partes para reponer`}
      </p>
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
          <p className="font-medium">Nada por debajo del mínimo.</p>
          <p className="mt-1 text-sm text-muted">
            El mínimo se carga en cada componente. Con 0 no hay aviso.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const publicacion = enlaceSeguro(item.url);
            return (
              <li key={item.id} className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <EstadoBadge estado={item.estado} />
                  <span className="text-xs text-muted">{item.categoria}</span>
                </div>
                <div className="space-y-1">
                  <Link
                    href={`/componentes/${item.id}`}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {item.nombre}
                  </Link>
                  {publicacion ? (
                    <a
                      href={publicacion}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-sm font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Ver publicación
                    </a>
                  ) : null}
                </div>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted">Hay</dt>
                    <dd className="font-mono tabular-nums">{formatCantidad(item.cantidad)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Mínimo</dt>
                    <dd className="font-mono tabular-nums">{formatCantidad(item.stockMinimo)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Comprar</dt>
                    <dd className="font-mono font-medium text-danger-text tabular-nums">
                      {formatCantidad(item.aComprar)}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
