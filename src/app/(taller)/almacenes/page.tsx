import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { colorAlmacen } from "@/lib/almacenes";
import { formatCantidad } from "@/lib/format";
import { primaryButtonClass, quietButtonClass, secondaryButtonClass } from "@/lib/styles";
import { resumenAlmacenes } from "@/server/almacenes";

export const metadata = {
  title: "Almacenes",
};

export default function AlmacenesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taller"
        title="Almacenes"
        description="Tuppers, cajas y cajones. Cada uno tiene un número, y cada compartimento dice qué hay adentro."
        action={
          <>
            <Link href="/etiquetas?tipo=almacenes" className={secondaryButtonClass}>
              Etiquetas
            </Link>
            <Link href="/almacenes/nuevo" className={primaryButtonClass}>
              Nuevo almacén
            </Link>
          </>
        }
      />
      <Suspense fallback={<Cargando />}>
        <Listado />
      </Suspense>
    </div>
  );
}

async function Listado() {
  const { contadores, almacenes } = await resumenAlmacenes();

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Contador etiqueta="Tuppers" valor={contadores.tuppers} />
        <Contador etiqueta="Compartimentos" valor={contadores.compartimentos} />
        <Contador etiqueta="Componentes ubicados" valor={contadores.ubicados} />
        <Contador etiqueta="Sin ubicar" valor={contadores.sinUbicar} href="/componentes?ubicacion=sin" />
      </dl>
      <p className="text-sm leading-6 text-muted">
        Sin ubicar cuenta componentes con unidades que no están en un compartimento. Ubicar no cambia el stock.
      </p>
      {almacenes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
          <p className="font-medium">Todavía no hay almacenes.</p>
          <p className="mt-1 text-sm text-muted">Creá el primero para saber dónde está cada cosa.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {almacenes.map((almacen) => {
            const color = colorAlmacen(almacen.color);
            return (
              <li key={almacen.id}>
                <article className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card">
                  <div className="flex items-center gap-3">
                    {color ? (
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-line"
                        style={{ backgroundColor: color.hex }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <h2 className="font-mono text-3xl leading-none font-semibold tracking-tight">
                      <Link href={`/almacenes/${almacen.id}`} className="underline-offset-2 hover:underline">
                        {almacen.codigo}
                      </Link>
                    </h2>
                  </div>
                  <div className="space-y-1">
                    <p className="font-medium break-words">{almacen.nombre}</p>
                    {almacen.descripcion ? (
                      <p className="line-clamp-2 text-sm leading-6 text-muted">{almacen.descripcion}</p>
                    ) : null}
                    <p className="text-xs text-muted">
                      {formatCantidad(almacen.compartimentos)}{" "}
                      {almacen.compartimentos === 1 ? "compartimento" : "compartimentos"}
                      {" · "}
                      {formatCantidad(almacen.componentes)}{" "}
                      {almacen.componentes === 1 ? "componente" : "componentes"}
                    </p>
                  </div>
                  {almacen.fotoUrl && /^https?:\/\//i.test(almacen.fotoUrl) ? (
                    // La URL la elige el usuario y no está en los hosts del optimizador.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={almacen.fotoUrl}
                      alt=""
                      className="h-24 w-full rounded-2xl border border-line object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1">
                    <Link href={`/almacenes/${almacen.id}`} className={quietButtonClass}>
                      Ver
                    </Link>
                    <Link href={`/almacenes/${almacen.id}/editar`} className={quietButtonClass}>
                      Editar
                    </Link>
                    <Link href={`/almacenes/${almacen.id}/etiqueta`} className={quietButtonClass}>
                      Etiqueta
                    </Link>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Contador({ etiqueta, valor, href }: { etiqueta: string; valor: number; href?: string }) {
  const numero = <span className="font-mono text-2xl tabular-nums">{formatCantidad(valor)}</span>;
  return (
    <div className="rounded-3xl border border-line bg-surface px-4 py-3 shadow-card">
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className="mt-1">
        {href ? (
          <Link href={href} className="underline-offset-2 hover:underline">
            {numero}
          </Link>
        ) : (
          numero
        )}
      </dd>
    </div>
  );
}

function Cargando() {
  return (
    <div role="status" className="h-40 animate-pulse rounded-3xl bg-line/70">
      <span className="sr-only">Cargando almacenes…</span>
    </div>
  );
}
