import { Suspense } from "react";
import Link from "next/link";
import { ComponenteList } from "@/components/componente-list";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { avisoDe, firstParam, listHref, pageNumber } from "@/lib/search";
import { primaryButtonClass } from "@/lib/styles";
import { listComponentes } from "@/server/componentes";

export const metadata = {
  title: "Componentes",
};

type Search = {
  q?: string | string[];
  categoria?: string | string[];
  estado?: string | string[];
  pagina?: string | string[];
  aviso?: string | string[];
};

export default function ComponentesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventario"
        title="Componentes"
        description="Lo que está en el banco, lo que falta comprar y lo que se descartó."
        action={
          <Link href="/componentes/nuevo" className={primaryButtonClass}>
            Nuevo componente
          </Link>
        }
      />
      <Suspense fallback={<ListFallback />}>
        <Listado searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Listado({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = firstParam(params.q);
  const categoria = firstParam(params.categoria);
  const estado = firstParam(params.estado);
  const result = await listComponentes({
    q,
    categoria,
    estado,
    pagina: String(pageNumber(firstParam(params.pagina))),
  });

  return (
    <ComponenteList
      items={result.items}
      total={result.total}
      matched={result.matched}
      page={result.page}
      pageSize={result.pageSize}
      categorias={mergeCategorias(result.categorias)}
      q={q}
      categoria={categoria}
      estado={estado}
      aviso={avisoDe(firstParam(params.aviso))}
      volver={listHref({ q, categoria, estado, page: result.page })}
    />
  );
}
