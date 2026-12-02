import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComponenteImagen } from "@/components/componente-imagen";
import { DeleteComponenteButton } from "@/components/delete-componente-button";
import { EstadoBadge } from "@/components/estado-badge";
import { EstadoProyectoBadge } from "@/components/estado-proyecto-badge";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { enlaceSeguro, formatArs, formatCantidad } from "@/lib/format";
import { primaryButtonClass, secondaryButtonClass, stackActionsClass } from "@/lib/styles";
import { getComponente } from "@/server/componentes";
import { usosDeComponente } from "@/server/proyectos";

export const metadata = {
  title: "Componente",
};

export default function ComponentePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Ficha params={params} />
    </Suspense>
  );
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, usos] = await Promise.all([getComponente(id), usosDeComponente(id)]);
  if (!row) notFound();
  const publicacion = enlaceSeguro(row.url);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={row.categoria}
        title={row.nombre}
        description={row.descripcion ?? undefined}
        action={<EstadoBadge estado={row.estado} />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr] lg:items-start">
        <ComponenteImagen src={row.imagenUrl} alt={`Foto de ${row.nombre}`} size="grande" />
        <div className="space-y-6">
          <dl className="grid gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 sm:p-6">
            <Dato etiqueta="Cantidad" valor={formatCantidad(row.cantidad)} mono />
            <Dato etiqueta="Stock mínimo" valor={formatCantidad(row.stockMinimo)} mono />
            <Dato etiqueta="Precio unitario" valor={formatArs(row.precioUnitarioArs)} mono />
            <Dato etiqueta="Vendedor" valor={row.vendedor || "—"} />
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Publicación</dt>
              <dd className="mt-1 text-sm">
                {publicacion ? (
                  <a
                    href={publicacion}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-accent underline-offset-2 hover:underline"
                  >
                    Ver en Mercado Libre
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/componentes" className={`${secondaryButtonClass} w-full sm:w-auto`}>
              Volver
            </Link>
            <div className={stackActionsClass}>
              <DeleteComponenteButton id={row.id} nombre={row.nombre} />
              <Link href={`/componentes/${row.id}/editar`} className={primaryButtonClass}>
                Editar
              </Link>
            </div>
          </div>
        </div>
      </div>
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
    </div>
  );
}

function Dato({ etiqueta, valor, mono }: { etiqueta: string; valor: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className={`mt-1 text-sm ${mono ? "font-mono tabular-nums" : ""}`}>{valor}</dd>
    </div>
  );
}
