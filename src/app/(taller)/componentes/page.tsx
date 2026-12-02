import { Suspense } from "react";
import Link from "next/link";
import { ComponenteList } from "@/components/componente-list";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { firstParam, listHref, pageNumber } from "@/lib/search";
import { primaryButtonClass, secondaryButtonClass } from "@/lib/styles";
import { listAlmacenesBreve } from "@/server/almacenes";
import { listComponentes } from "@/server/componentes";

export const metadata = {
  title: "Componentes",
};

type Search = {
  q?: string | string[];
  categoria?: string | string[];
  estado?: string | string[];
  bajo?: string | string[];
  pagina?: string | string[];
  almacen?: string | string[];
  ubicacion?: string | string[];
};

export default function ComponentesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventario"
        title="Componentes"
        description="Lo que está en el banco, lo que falta comprar y lo que se descartó."
        action={
          <>
            <Link href="/etiquetas?tipo=componentes" className={secondaryButtonClass}>
              Etiquetas
            </Link>
            <Link href="/componentes/nuevo" className={primaryButtonClass}>
              Nuevo componente
            </Link>
          </>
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
  const bajo = firstParam(params.bajo) === "1";
  const almacen = firstParam(params.almacen);
  const ubicacion = firstParam(params.ubicacion);
  const [result, almacenes] = await Promise.all([
    listComponentes({
      q,
      categoria,
      estado,
      bajo: bajo ? "1" : "",
      almacen,
      ubicacion,
      pagina: String(pageNumber(firstParam(params.pagina))),
    }),
    listAlmacenesBreve(),
  ]);

  return (
    <ComponenteList
      items={result.items}
      total={result.total}
      matched={result.matched}
      page={result.page}
      pageSize={result.pageSize}
      categorias={mergeCategorias(result.categorias)}
      almacenes={almacenes}
      q={q}
      categoria={categoria}
      estado={estado}
      bajo={bajo}
      almacen={almacen}
      ubicacion={ubicacion}
      volver={listHref({ q, categoria, estado, bajo, almacen, ubicacion, page: result.page })}
    />
  );
}
