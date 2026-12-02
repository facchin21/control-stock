import { Suspense } from "react";
import Link from "next/link";
import { BotonImprimir } from "@/components/boton-imprimir";
import { FormFallback } from "@/components/fallbacks";
import { MiniEtiqueta } from "@/components/mini-etiqueta";
import { PageHeader } from "@/components/page-header";
import { hrefEtiquetas, filtroEtiquetas, urlDeRuta, type TipoEtiqueta } from "@/lib/etiquetas";
import { firstParam } from "@/lib/search";
import { quietButtonClass, secondaryButtonClass } from "@/lib/styles";
import { listarEtiquetas, type EtiquetaLista } from "@/server/etiquetas";
import { origenDePedido, qrSvg } from "@/server/qr";

export const metadata = {
  title: "Etiquetas",
};

type Search = { tipo?: string | string[]; almacen?: string | string[] };

const FILTROS: { tipo: TipoEtiqueta | ""; label: string }[] = [
  { tipo: "", label: "Todas" },
  { tipo: "almacenes", label: "Tuppers" },
  { tipo: "compartimentos", label: "Compartimentos" },
  { tipo: "componentes", label: "Componentes" },
  { tipo: "bobinas", label: "Bobinas" },
];

export default function EtiquetasPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Hoja searchParams={searchParams} />
    </Suspense>
  );
}

async function Hoja({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const filtro = filtroEtiquetas(firstParam(params.tipo), firstParam(params.almacen));
  const [{ items, recortado }, origen] = await Promise.all([listarEtiquetas(filtro), origenDePedido()]);
  const conQr = await Promise.all(
    items.map(async (item) => {
      const url = urlDeRuta(origen, item.ruta);
      return { ...item, url, svg: url ? await qrSvg(url) : null };
    }),
  );

  return (
    <div className="space-y-6">
      <div className="no-print space-y-4">
        <PageHeader
          eyebrow="Taller"
          title="Etiquetas"
          description="Hoja clara para el tóner. Cada QR abre la ficha en el teléfono."
          action={
            <>
              <Link href="/escanear" className={secondaryButtonClass}>
                Escanear
              </Link>
              <BotonImprimir />
            </>
          }
        />
        <nav aria-label="Tipo de etiqueta" className="flex flex-wrap gap-1">
          {FILTROS.map((item) => {
            const actual = filtro.tipo === item.tipo;
            return (
              <Link
                key={item.label}
                href={hrefEtiquetas(filtro, item.tipo)}
                aria-current={actual ? "page" : undefined}
                className={actual ? `${quietButtonClass} bg-line/70` : quietButtonClass}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        {recortado ? (
          <p role="status" className="text-sm text-copper">
            Hay más etiquetas que las que entran en esta hoja. Mostramos las primeras 300.
          </p>
        ) : null}
      </div>
      {conQr.length === 0 ? (
        <p className="text-sm text-muted">Nada para imprimir con este filtro.</p>
      ) : (
        <Secciones items={conQr} />
      )}
    </div>
  );
}

function Secciones({ items }: { items: Array<EtiquetaLista & { svg: string | null; url: string | null }> }) {
  const grupos: { titulo: string; tipo: EtiquetaLista["tipo"] }[] = [
    { titulo: "Tuppers", tipo: "almacen" },
    { titulo: "Compartimentos", tipo: "compartimento" },
    { titulo: "Componentes", tipo: "componente" },
    { titulo: "Bobinas", tipo: "bobina" },
  ];
  return (
    <div className="space-y-8">
      {grupos.map((grupo) => {
        const filas = items.filter((item) => item.tipo === grupo.tipo);
        if (filas.length === 0) return null;
        return (
          <section key={grupo.tipo} aria-labelledby={`etiquetas-${grupo.tipo}`} className="space-y-3">
            <h2 id={`etiquetas-${grupo.tipo}`} className="text-sm font-medium text-muted">
              {grupo.titulo}
            </h2>
            <div className="hoja-etiquetas">
              {filas.map((item) => (
                <MiniEtiqueta
                  key={item.clave}
                  titulo={item.titulo}
                  detalle={item.detalle}
                  svg={item.svg}
                  url={item.url}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
