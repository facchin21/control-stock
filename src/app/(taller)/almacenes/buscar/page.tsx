import { Suspense } from "react";
import Link from "next/link";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { codigoAlmacen, codigoUbicacion, parseCodigoUbicacion } from "@/lib/almacenes";
import { firstParam } from "@/lib/search";
import { secondaryButtonClass } from "@/lib/styles";

export const metadata = {
  title: "Buscar código",
};

type Search = { q?: string | string[] };

export default function BuscarCodigoPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Resultado searchParams={searchParams} />
    </Suspense>
  );
}

async function Resultado({ searchParams }: { searchParams: Promise<Search> }) {
  const q = firstParam((await searchParams).q);
  const codigo = parseCodigoUbicacion(q);
  const buscado = codigo
    ? codigo.compartimento
      ? codigoUbicacion(codigo.numero, codigo.compartimento)
      : codigoAlmacen(codigo.numero)
    : q;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Almacenes"
        title="No encontré ese código"
        description={
          buscado
            ? `No hay un almacén para «${buscado}». Probá con T-03 o T-03/5.`
            : "Escribí un código como T-03 o T-03/5."
        }
      />
      <Link href="/almacenes" className={secondaryButtonClass}>
        Ver almacenes
      </Link>
    </div>
  );
}
