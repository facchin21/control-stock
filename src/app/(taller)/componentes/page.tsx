import { Suspense } from "react";
import Link from "next/link";
import { ComponenteList } from "@/components/componente-list";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { firstParam, listHref, pageNumber } from "@/lib/search";
import { primaryButtonClass, secondaryButtonClass } from "@/lib/styles";
import { resumenValor } from "@/lib/tablero";
import { listAlmacenesBreve } from "@/server/almacenes";
import { listComponentes } from "@/server/componentes";
import { valorInventario, type ValorEstado } from "@/server/costos";

export const metadata = {
  title: "Componentes",
};

type Search = {
  q?: string | string[];
  categoria?: string | string[];
  estado?: string | string[];
  bajo?: string | string[];
  libre?: string | string[];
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
  const libre = firstParam(params.libre) === "0";
  const almacen = firstParam(params.almacen);
  const ubicacion = firstParam(params.ubicacion);
  const [result, almacenes, valores] = await Promise.all([
    listComponentes({
      q,
      categoria,
      estado,
      bajo: bajo ? "1" : "",
      libre: libre ? "0" : "",
      almacen,
      ubicacion,
      pagina: String(pageNumber(firstParam(params.pagina))),
    }),
    listAlmacenesBreve(),
    valorInventario(),
  ]);

  return (
    <div className="space-y-4">
    <ValorInventario enStock={valores.enStock} pendiente={valores.pendiente} />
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
      libre={libre}
      almacen={almacen}
      ubicacion={ubicacion}
      volver={listHref({ q, categoria, estado, bajo, libre, almacen, ubicacion, page: result.page })}
    />
    </div>
  );
}

function ValorInventario({ enStock, pendiente }: { enStock: ValorEstado; pendiente: ValorEstado }) {
  const stock = resumenValor(enStock);
  const compra = resumenValor(pendiente);
  return (
    <section aria-label="Valor del inventario" className="grid grid-cols-2 gap-3">
      <Tarjeta etiqueta="Valor en stock" valor={stock.texto} nota={stock.aviso ?? "Lo que ya está en el banco"} />
      <Tarjeta etiqueta="Valor pendiente" valor={compra.texto} nota={compra.aviso ?? "Lo que falta llegar"} />
    </section>
  );
}

function Tarjeta({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota: string }) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-card">
      <p className="text-xs text-muted">{etiqueta}</p>
      <p className="mt-1 font-mono text-xl leading-none tabular-nums">{valor}</p>
      <p className={`mt-2 text-xs leading-5 ${nota === "Falta el precio" ? "text-danger-text" : "text-muted"}`}>{nota}</p>
    </div>
  );
}
