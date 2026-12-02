import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompartimentoPanel } from "@/components/compartimento-panel";
import { DeleteAlmacenButton } from "@/components/delete-almacen-button";
import { FormFallback } from "@/components/fallbacks";
import { ResaltarCompartimento } from "@/components/resaltar-compartimento";
import { colorAlmacen, numeroCompartimentoPedido } from "@/lib/almacenes";
import { firstParam } from "@/lib/search";
import { secondaryButtonClass, stackActionsClass } from "@/lib/styles";
import { getAlmacen, listComponentesParaUbicar, listDestinos } from "@/server/almacenes";

export const metadata = {
  title: "Almacén",
};

type Search = { compartimento?: string | string[] };

export default function AlmacenPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Detalle params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Detalle({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const [almacen, componentes, destinos] = await Promise.all([
    getAlmacen(id),
    listComponentesParaUbicar(),
    listDestinos(),
  ]);
  if (!almacen) notFound();

  const pedido = numeroCompartimentoPedido(firstParam(query.compartimento));
  const existe = pedido !== null && almacen.compartimentos.some((item) => item.numero === pedido);
  const color = colorAlmacen(almacen.color);

  return (
    <div className="space-y-6">
      <ResaltarCompartimento numero={existe ? pedido : null} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="text-sm text-muted">Almacén</p>
          <div className="flex items-center gap-3">
            {color ? (
              <span
                className="h-5 w-5 shrink-0 rounded-full border border-line"
                style={{ backgroundColor: color.hex }}
                title={color.nombre}
              />
            ) : null}
            <h1 className="font-mono text-5xl font-semibold tracking-tight">{almacen.codigo}</h1>
          </div>
          <p className="text-lg font-medium break-words">{almacen.nombre}</p>
          {almacen.descripcion ? (
            <p className="max-w-2xl text-sm leading-6 break-words text-muted">{almacen.descripcion}</p>
          ) : null}
        </div>
        <div className={stackActionsClass}>
          <Link href={`/almacenes/${almacen.id}/contar`} className={secondaryButtonClass}>
            Contar
          </Link>
          <Link href={`/almacenes/${almacen.id}/etiqueta`} className={secondaryButtonClass}>
            Etiqueta
          </Link>
          <Link href={`/etiquetas?almacen=${almacen.id}`} className={secondaryButtonClass}>
            Hoja
          </Link>
          <Link href={`/almacenes/${almacen.id}/editar`} className={secondaryButtonClass}>
            Editar
          </Link>
          {almacen.vacio ? (
            <DeleteAlmacenButton id={almacen.id} nombre={almacen.nombre} codigo={almacen.codigo} />
          ) : null}
        </div>
      </div>
      {almacen.fotoUrl && /^https?:\/\//i.test(almacen.fotoUrl) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={almacen.fotoUrl}
          alt={`Foto de ${almacen.nombre}`}
          className="max-h-56 w-full rounded-3xl border border-line object-cover"
          referrerPolicy="no-referrer"
        />
      ) : null}
      {!almacen.vacio ? (
        <p className="text-sm text-muted">No se puede eliminar: hay componentes adentro.</p>
      ) : null}
      {pedido !== null && !existe ? (
        <p role="status" className="rounded-2xl bg-copper-bg px-3 py-2 text-sm text-copper">
          El compartimento {pedido} no está en este almacén.
        </p>
      ) : null}
      {almacen.compartimentos.length === 0 ? (
        <p className="text-sm text-muted">Este almacén no tiene compartimentos.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {almacen.compartimentos.map((compartimento) => (
            <CompartimentoPanel
              key={compartimento.id}
              compartimento={compartimento}
              resaltar={existe && compartimento.numero === pedido}
              componentes={componentes}
              destinos={destinos}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
