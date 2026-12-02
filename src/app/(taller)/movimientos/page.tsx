import { Suspense } from "react";
import Link from "next/link";
import { ListFallback } from "@/components/fallbacks";
import { MovimientoHistorial } from "@/components/movimiento-historial";
import { MovimientosFiltros } from "@/components/movimientos-filtros";
import { PageHeader } from "@/components/page-header";
import { formatCantidad, textoListado } from "@/lib/format";
import { aliasTipo, movimientosHref, normalizarFiltrosMovimiento } from "@/lib/movimientos";
import { firstParam } from "@/lib/search";
import { secondaryButtonClass } from "@/lib/styles";
import { listComponentesParaFiltro, listMovimientos } from "@/server/movimientos";
import { listProyectosParaFiltro } from "@/server/proyectos";

export const metadata = {
  title: "Movimientos",
};

type Search = {
  tipo?: string | string[];
  componente?: string | string[];
  proyecto?: string | string[];
  desde?: string | string[];
  hasta?: string | string[];
  pagina?: string | string[];
};

export default function MovimientosPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventario"
        title="Movimientos"
        description="Ingresos, egresos y ajustes, del más nuevo al más viejo."
      />
      <Suspense fallback={<ListFallback />}>
        <Listado searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Listado({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const tipo = firstParam(params.tipo);
  const componente = firstParam(params.componente);
  const proyecto = firstParam(params.proyecto);
  const desde = firstParam(params.desde);
  const hasta = firstParam(params.hasta);
  const pagina = firstParam(params.pagina);
  const parsed = normalizarFiltrosMovimiento({ tipo, componente, proyecto, desde, hasta, pagina });
  const [resultado, componentes, proyectos] = await Promise.all([
    parsed.ok ? listMovimientos(parsed.filtros) : Promise.resolve(null),
    listComponentesParaFiltro(),
    listProyectosParaFiltro(),
  ]);
  const filtrosVisibles = {
    tipo: parsed.ok ? aliasTipo(parsed.filtros.tipo) : tipo,
    componente: parsed.ok ? parsed.filtros.componenteId : componente,
    proyecto: parsed.ok ? parsed.filtros.proyectoId : proyecto,
    desde: parsed.ok ? parsed.filtros.desde : desde,
    hasta: parsed.ok ? parsed.filtros.hasta : hasta,
  };

  return (
    <div className="space-y-4">
      {!parsed.ok ? (
        <p role="alert" className="rounded-2xl bg-danger-bg px-3 py-2 text-sm text-danger-text">
          {parsed.error}
        </p>
      ) : null}
      <MovimientosFiltros
        key={`${filtrosVisibles.tipo}|${filtrosVisibles.componente}|${filtrosVisibles.proyecto}|${filtrosVisibles.desde}|${filtrosVisibles.hasta}`}
        tipo={filtrosVisibles.tipo}
        componente={filtrosVisibles.componente}
        proyecto={filtrosVisibles.proyecto}
        desde={filtrosVisibles.desde}
        hasta={filtrosVisibles.hasta}
        componentes={componentes}
        proyectos={proyectos}
      />
      {resultado ? (
        <>
          <p className="text-sm text-muted">
            {textoListado({
              shown: resultado.items.length,
              total: resultado.total,
              matched: resultado.matched,
              filtered: Boolean(
                filtrosVisibles.tipo ||
                  filtrosVisibles.componente ||
                  filtrosVisibles.proyecto ||
                  filtrosVisibles.desde ||
                  filtrosVisibles.hasta,
              ),
              page: resultado.page,
              pageSize: resultado.pageSize,
              singular: "movimiento",
              plural: "movimientos",
            })}
          </p>
          <MovimientoHistorial
            items={resultado.items}
            mostrarComponente
            vacio={
              resultado.total === 0
                ? "Todavía no hay movimientos."
                : "Ningún movimiento coincide con los filtros."
            }
          />
          <Paginacion
            page={resultado.page}
            pageCount={Math.max(1, Math.ceil(resultado.matched / resultado.pageSize))}
            hrefFor={(page) => movimientosHref({ ...filtrosVisibles, page })}
          />
        </>
      ) : null}
    </div>
  );
}

function Paginacion({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Páginas del historial" className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={secondaryButtonClass}>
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
        <Link href={hrefFor(page + 1)} className={secondaryButtonClass}>
          Siguiente
        </Link>
      ) : (
        <span className={`${secondaryButtonClass} pointer-events-none opacity-40`} aria-disabled="true">
          Siguiente
        </span>
      )}
    </nav>
  );
}
