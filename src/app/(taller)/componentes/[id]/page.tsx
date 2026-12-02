import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComponenteImagen } from "@/components/componente-imagen";
import { DeleteComponenteButton } from "@/components/delete-componente-button";
import { EstadoBadge } from "@/components/estado-badge";
import { EstadoProyectoBadge } from "@/components/estado-proyecto-badge";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { BannerUbicacion, CodigosUbicacion } from "@/components/ubicacion-marca";
import { ConteoComponente } from "@/components/conteo-componente";
import { UbicacionesForm } from "@/components/ubicaciones-form";
import { subtotal } from "@/lib/costos";
import { enlaceSeguro, formatArs, formatCantidad } from "@/lib/format";
import { disponibleDe } from "@/lib/reserva";
import { cantidadAComprar, estaBajoMinimo } from "@/lib/reposicion";
import { primaryButtonClass, secondaryButtonClass, stackActionsClass } from "@/lib/styles";
import { lineasDeComponente, listDestinos } from "@/server/almacenes";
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
  const [row, usos, lineas, destinos] = await Promise.all([
    getComponente(id),
    usosDeComponente(id),
    lineasDeComponente(id),
    listDestinos(),
  ]);
  if (!row) notFound();
  const publicacion = enlaceSeguro(row.url);
  const bajoMinimo = estaBajoMinimo(row);
  const aComprar = cantidadAComprar(row.cantidad, row.stockMinimo);
  const total = subtotal(row.cantidad, row.precioUnitarioArs);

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
          {bajoMinimo ? (
            <p className="rounded-2xl bg-danger-bg px-3 py-2 text-sm leading-6 text-danger-text">
              Por debajo del mínimo. {aComprar === 1 ? "Falta" : "Faltan"} {formatCantidad(aComprar)}.{" "}
              <Link href="/reposicion" className="font-medium underline underline-offset-2">
                Ver reposición
              </Link>
            </p>
          ) : null}
          <dl className="grid gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 sm:p-6">
            <Dato etiqueta="Cantidad" valor={formatCantidad(row.cantidad)} mono />
            <Dato etiqueta="Reservado" valor={formatCantidad(row.reservado)} mono />
            <Dato etiqueta="Disponible" valor={formatCantidad(disponibleDe(row.cantidad, row.reservado))} mono />
            <Dato etiqueta="Stock mínimo" valor={formatCantidad(row.stockMinimo)} mono />
            <Dato
              etiqueta="Precio unitario"
              valor={row.precioUnitarioArs ? formatArs(row.precioUnitarioArs) : "Falta precio"}
              mono={Boolean(row.precioUnitarioArs)}
              alerta={!row.precioUnitarioArs}
            />
            <Dato etiqueta="Subtotal" valor={total.ok ? total.texto : "—"} mono />
            <Dato etiqueta="Vendedor" valor={row.vendedor || "—"} />
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Lugar</dt>
              <dd className="mt-1">
                {lineas.length === 0 && row.cantidad === 0 ? (
                  "—"
                ) : (
                  <CodigosUbicacion ubicaciones={lineas} stock={row.cantidad} compacto={false} aviso={false} />
                )}
              </dd>
            </div>
            <Dato etiqueta="Encapsulado" valor={row.encapsulado || "—"} />
            <Dato etiqueta="Código" valor={row.sku || "—"} />
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Ficha técnica</dt>
              <dd className="mt-1 text-sm">
                {enlaceSeguro(row.datasheetUrl) ? (
                  <a
                    href={enlaceSeguro(row.datasheetUrl) ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-accent underline-offset-2 hover:underline"
                  >
                    Abrir ficha técnica
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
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
              <Link href={`/componentes/${row.id}/etiqueta`} className={secondaryButtonClass}>
                Etiqueta
              </Link>
              <Link href={`/componentes/${row.id}/editar`} className={primaryButtonClass}>
                Editar
              </Link>
            </div>
          </div>
        </div>
      </div>
      <section aria-labelledby="titulo-lugar" className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="space-y-1">
          <h2 id="titulo-lugar" className="text-lg font-semibold">
            Dónde está
          </h2>
          <p className="text-sm text-muted">
            Asigná cada cantidad a un compartimento. Si no cierra con el stock, queda el aviso y el stock no se toca.
          </p>
        </div>
        <BannerUbicacion stock={row.cantidad} cantidades={lineas.map((linea) => linea.cantidad)} />
        <UbicacionesForm componenteId={row.id} lineas={lineas} destinos={destinos} />
        <div className="space-y-2 border-t border-line pt-4">
          <h3 className="text-sm font-medium">Contar este componente</h3>
          <p className="text-sm text-muted">La cantidad real reemplaza el stock. Los compartimentos no se mueven solos.</p>
          <ConteoComponente id={row.id} cantidad={row.cantidad} />
        </div>
      </section>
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

function Dato({
  etiqueta,
  valor,
  mono,
  alerta,
}: {
  etiqueta: string;
  valor: string;
  mono?: boolean;
  alerta?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className={`mt-1 text-sm ${mono ? "font-mono tabular-nums" : ""} ${alerta ? "text-danger-text" : ""}`}>
        {valor}
      </dd>
    </div>
  );
}
