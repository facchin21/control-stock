import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonImprimir } from "@/components/boton-imprimir";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { rutaComponente, urlDeRuta } from "@/lib/etiquetas";
import { secondaryButtonClass } from "@/lib/styles";
import { lineasDeComponente } from "@/server/almacenes";
import { getComponente } from "@/server/componentes";
import { origenDePedido, qrSvg } from "@/server/qr";

export const metadata = {
  title: "Etiqueta",
};

export default function EtiquetaComponentePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Etiqueta params={params} />
    </Suspense>
  );
}

async function Etiqueta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, lineas, origen] = await Promise.all([
    getComponente(id),
    lineasDeComponente(id),
    origenDePedido(),
  ]);
  if (!row) notFound();

  const ruta = rutaComponente(row.id);
  const url = urlDeRuta(origen, ruta);
  const svg = url ? await qrSvg(url) : null;
  const lugares = lineas.map((linea) => linea.codigo);

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow={row.categoria}
          title={`Etiqueta de ${row.nombre}`}
          description="Para pegar en la bolsa o el compartimento. El QR abre este componente."
          action={
            <>
              <Link href={`/componentes/${row.id}`} className={secondaryButtonClass}>
                Volver
              </Link>
              <BotonImprimir />
            </>
          }
        />
      </div>
      <article className="etiqueta mx-auto max-w-xl space-y-4">
        <p className="text-sm tracking-wide text-neutral-600 uppercase">Taller de Fermín</p>
        <h1 className="text-3xl leading-tight font-semibold break-words">{row.nombre}</h1>
        <p className="text-sm text-neutral-700">{row.categoria}</p>
        <p className="font-mono text-lg">{lugares.length > 0 ? lugares.join(" · ") : "Sin ubicar"}</p>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          {svg ? (
            <div
              className="etiqueta-qr h-40 w-40 shrink-0"
              role="img"
              aria-label={`Código QR de ${row.nombre}`}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <p className="text-sm text-neutral-700">No se pudo armar el QR.</p>
          )}
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">Escaneá para abrir este componente</p>
            {url ? <p className="font-mono text-xs break-all text-neutral-700">{url}</p> : null}
          </div>
        </div>
      </article>
    </div>
  );
}
