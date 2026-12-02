import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonImprimir } from "@/components/boton-imprimir";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { rutaBobina, urlDeRuta } from "@/lib/etiquetas";
import { textoGramos } from "@/lib/impresion";
import { secondaryButtonClass } from "@/lib/styles";
import { getBobina } from "@/server/impresion";
import { origenDePedido, qrSvg } from "@/server/qr";

export const metadata = { title: "Etiqueta de bobina" };

export default function EtiquetaBobinaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Etiqueta params={params} />
    </Suspense>
  );
}

async function Etiqueta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [bobina, origen] = await Promise.all([getBobina(id), origenDePedido()]);
  if (!bobina) notFound();
  const url = urlDeRuta(origen, rutaBobina(bobina.id));
  const svg = url ? await qrSvg(url) : null;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow={bobina.marca}
          title={`${bobina.material} ${bobina.color}`}
          description="Para pegar en la bobina. El QR abre esta ficha."
          action={
            <>
              <Link href={`/impresion/bobinas/${bobina.id}`} className={secondaryButtonClass}>
                Volver
              </Link>
              <BotonImprimir />
            </>
          }
        />
      </div>
      <article className="etiqueta mx-auto max-w-xl space-y-4">
        <p className="text-sm tracking-wide text-neutral-600 uppercase">Taller de Fermín</p>
        <h1 className="text-3xl font-semibold">{bobina.material} {bobina.color}</h1>
        <p className="text-lg">{bobina.marca}</p>
        <p className="font-mono text-lg">{textoGramos(bobina.pesoRestanteG)} restantes</p>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          {svg ? (
            <div className="etiqueta-qr h-40 w-40 shrink-0" role="img" aria-label={`Código QR de ${bobina.material} ${bobina.color}`} dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <p className="text-sm text-neutral-700">No se pudo armar el QR.</p>
          )}
          {url ? <p className="font-mono text-xs break-all text-neutral-700">{url}</p> : null}
        </div>
      </article>
    </div>
  );
}
