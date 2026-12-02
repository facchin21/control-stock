import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConteoAlmacen } from "@/components/conteo-almacen";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { codigoUbicacion } from "@/lib/almacenes";
import { secondaryButtonClass } from "@/lib/styles";
import { getAlmacen } from "@/server/almacenes";

export const metadata = { title: "Contar almacén" };

export default function ContarAlmacenPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Conteo params={params} />
    </Suspense>
  );
}

async function Conteo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const almacen = await getAlmacen(id);
  if (!almacen) notFound();
  const lineas = almacen.compartimentos.flatMap((compartimento) =>
    compartimento.componentes.map((item) => ({
      compartimentoId: compartimento.id,
      componenteId: item.componenteId,
      codigo: codigoUbicacion(almacen.numero, compartimento.numero),
      nombre: item.nombre,
      esperado: item.cantidad,
    })),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow={almacen.codigo}
        title="Contar"
        description="Marcá lo que contaste y anotá cuánto hay. El resto no se toca. La diferencia queda como ajuste."
        action={
          <Link href={`/almacenes/${almacen.id}`} className={secondaryButtonClass}>
            Volver
          </Link>
        }
      />
      <ConteoAlmacen almacenId={almacen.id} lineas={lineas} />
    </div>
  );
}
