import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComponenteForm } from "@/components/componente-form";
import { EstadoProyectoBadge } from "@/components/estado-proyecto-badge";
import { FormFallback } from "@/components/fallbacks";
import { MovimientoForm } from "@/components/movimiento-form";
import { MovimientoHistorial } from "@/components/movimiento-historial";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { formatCantidad, precioParaInput } from "@/lib/format";
import { quietButtonClass } from "@/lib/styles";
import { getComponente, listCategorias } from "@/server/componentes";
import { historialComponente } from "@/server/movimientos";
import { usosDeComponente } from "@/server/proyectos";

export const metadata = {
  title: "Editar componente",
};

export default function EditarComponentePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Componentes" title="Editar componente" />
      <Suspense fallback={<FormFallback />}>
        <Editor params={params} />
      </Suspense>
    </div>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, categorias, historial, usos] = await Promise.all([
    getComponente(id),
    listCategorias(),
    historialComponente(id),
    usosDeComponente(id),
  ]);
  if (!row) notFound();

  const volver = `/componentes/${row.id}/editar`;

  return (
    <div className="space-y-8">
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
          imagenUrl: row.imagenUrl ?? "",
          datasheetUrl: row.datasheetUrl ?? "",
          encapsulado: row.encapsulado ?? "",
          sku: row.sku ?? "",
          estado: row.estado,
        }}
        categorias={mergeCategorias(categorias)}
        submitLabel="Guardar cambios"
        cancelHref="/componentes"
        stockSoloLectura
      />
      <section aria-labelledby="titulo-proyectos" className="space-y-3">
        <div className="space-y-1">
          <h2 id="titulo-proyectos" className="text-lg font-semibold">
            Proyectos
          </h2>
          <p className="text-sm text-muted">Dónde se usa este componente.</p>
        </div>
        {usos.length === 0 ? (
          <p className="text-sm text-muted">Ningún proyecto usa este componente.</p>
        ) : (
          <ul className="space-y-2">
            {usos.map((uso) => (
              <li key={uso.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/proyectos/${uso.id}`} className="font-medium underline-offset-2 hover:underline">
                    {uso.nombre}
                  </Link>
                  <EstadoProyectoBadge estado={uso.estado} />
                </div>
                <p className="mt-1 text-sm text-muted">
                  Planificado {formatCantidad(uso.planificado)}
                  {" · "}
                  Descontado {formatCantidad(uso.descontado)}
                  {" · "}
                  Faltante {formatCantidad(uso.faltante)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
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
