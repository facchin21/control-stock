import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComponenteForm } from "@/components/componente-form";
import { FormFallback } from "@/components/fallbacks";
import { MovimientoForm } from "@/components/movimiento-form";
import { MovimientoHistorial } from "@/components/movimiento-historial";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { formatCantidad, precioParaInput } from "@/lib/format";
import { avisoDe, firstParam } from "@/lib/search";
import { quietButtonClass } from "@/lib/styles";
import { getComponente, listCategorias } from "@/server/componentes";
import { historialComponente } from "@/server/movimientos";

export const metadata = {
  title: "Editar componente",
};

type Search = {
  aviso?: string | string[];
};

export default function EditarComponentePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Componentes" title="Editar componente" />
      <Suspense fallback={<FormFallback />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Editor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const [query, row, categorias, historial] = await Promise.all([
    searchParams,
    getComponente(id),
    listCategorias(),
    historialComponente(id),
  ]);
  const aviso = avisoDe(firstParam(query.aviso));
  if (!row) notFound();

  const volver = `/componentes/${row.id}/editar`;

  return (
    <div className="space-y-8">
      {aviso ? (
        <p role="status" className="rounded-2xl bg-ok-bg px-3 py-2 text-sm text-ok">
          {aviso}
        </p>
      ) : null}
      <ComponenteForm
        initial={{
          id: row.id,
          nombre: row.nombre,
          categoria: row.categoria,
          descripcion: row.descripcion ?? "",
          cantidad: String(row.cantidad),
          stockMinimo: String(row.stockMinimo),
          precioUnitarioArs: precioParaInput(row.precioUnitarioArs),
          vendedor: row.vendedor ?? "",
          url: row.url ?? "",
          estado: row.estado,
        }}
        categorias={mergeCategorias(categorias)}
        submitLabel="Guardar cambios"
        cancelHref="/componentes"
        stockSoloLectura
      />
      <section aria-labelledby="titulo-movimiento" className="space-y-4">
        <div className="space-y-1">
          <h2 id="titulo-movimiento" className="text-lg font-semibold">
            Movimiento
          </h2>
          <p className="text-sm text-muted">
            Stock actual: <span className="font-mono text-ink tabular-nums">{formatCantidad(row.cantidad)}</span>
            {" · "}
            {row.nombre}
          </p>
          {row.estado === "pendiente" ? (
            <p className="max-w-2xl text-sm leading-6 text-muted">
              Está pendiente. El primer ingreso lo pasa a en stock. La cantidad de arriba ya cuenta: un ingreso suma encima.
            </p>
          ) : null}
        </div>
        <MovimientoForm
          key={`${row.cantidad}-${row.estado}`}
          componenteId={row.id}
          cantidadActual={row.cantidad}
          estado={row.estado}
          volver={volver}
        />
      </section>
      <section aria-labelledby="titulo-historial" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="titulo-historial" className="text-lg font-semibold">
              Historial
            </h2>
            <p className="text-sm text-muted">Los 50 movimientos más nuevos de este componente.</p>
          </div>
          {historial.items.length > 0 ? (
            <Link href={`/movimientos?componente=${row.id}`} className={quietButtonClass}>
              {historial.hayMas ? "Ver los anteriores" : "Ver en el historial"}
            </Link>
          ) : null}
        </div>
        <MovimientoHistorial
          items={historial.items}
          mostrarComponente={false}
          vacio="Todavía no hay movimientos de este componente."
        />
      </section>
    </div>
  );
}
