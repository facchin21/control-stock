import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonImprimir } from "@/components/boton-imprimir";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { colorAlmacen } from "@/lib/almacenes";
import { secondaryButtonClass } from "@/lib/styles";
import { getAlmacen } from "@/server/almacenes";
import { origenDePedido, qrSvg } from "@/server/qr";

export const metadata = {
  title: "Etiqueta",
};

export default function EtiquetaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Etiqueta params={params} />
    </Suspense>
  );
}

async function Etiqueta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const almacen = await getAlmacen(id);
  if (!almacen) notFound();

  const origen = await origenDePedido();
  const url = origen ? `${origen}/almacenes/${almacen.id}` : null;
  const svg = url ? await qrSvg(url) : null;
  const color = colorAlmacen(almacen.color);

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow={almacen.nombre}
          title={`Etiqueta ${almacen.codigo}`}
          description="Para pegar en el tupper. El QR abre este almacén."
          action={
            <>
              <Link href={`/almacenes/${almacen.id}`} className={secondaryButtonClass}>
                Volver
              </Link>
              <BotonImprimir />
            </>
          }
        />
      </div>
      <article className="etiqueta mx-auto max-w-3xl space-y-6">
        <div
          className="h-3 rounded-full"
          style={{ backgroundColor: color?.hex ?? "#0a0a0a" }}
          aria-hidden="true"
        />
        <header className="space-y-1">
          <p className="text-sm tracking-wide text-neutral-600 uppercase">Taller de Fermín</p>
          <h1 className="font-mono text-7xl leading-none font-semibold tracking-tight sm:text-8xl">
            {almacen.codigo}
          </h1>
          <p className="text-xl font-medium break-words">{almacen.nombre}</p>
          {almacen.descripcion ? <p className="text-sm leading-6 text-neutral-700">{almacen.descripcion}</p> : null}
        </header>
        <section aria-labelledby="compartimentos-etiqueta">
          <h2 id="compartimentos-etiqueta" className="text-sm font-medium text-neutral-600">
            Compartimentos
          </h2>
          <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
            {almacen.compartimentos.map((item) => (
              <li key={item.id} className="flex min-w-0 gap-2 text-sm">
                <span className="w-6 shrink-0 text-right font-mono">{item.numero}</span>
                <span className="min-w-0 break-words">{item.etiqueta ?? "—"}</span>
              </li>
            ))}
          </ol>
        </section>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          {svg ? (
            <div
              className="etiqueta-qr h-40 w-40 shrink-0"
              role="img"
              aria-label={`Código QR de ${almacen.codigo}`}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <p className="text-sm text-neutral-700">No se pudo armar el QR.</p>
          )}
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">Escaneá para abrir este almacén</p>
            {url ? <p className="font-mono text-xs break-all text-neutral-700">{url}</p> : null}
          </div>
        </div>
      </article>
    </div>
  );
}
