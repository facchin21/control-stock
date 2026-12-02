import { Suspense } from "react";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { TrabajoForm } from "@/components/trabajo-form";
import { firstParam } from "@/lib/search";
import { isUuid } from "@/lib/validators";
import { opcionesImpresion } from "@/server/impresion";

export const metadata = { title: "Nuevo trabajo" };

export default function NuevoTrabajoPage({
  searchParams,
}: {
  searchParams: Promise<{ bobina?: string | string[] }>;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Impresión"
        title="Nuevo trabajo"
        description="Queda en la cola. Los gramos se descuentan cuando lo marcás listo o fallido."
      />
      <Suspense fallback={<FormFallback />}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: Promise<{ bobina?: string | string[] }> }) {
  const params = await searchParams;
  const pedido = firstParam(params.bobina);
  const opciones = await opcionesImpresion();
  return (
    <TrabajoForm
      bobinas={opciones.bobinas}
      proyectos={opciones.proyectos}
      bobinaId={isUuid(pedido) ? pedido.toLowerCase() : undefined}
      cancelHref="/impresion"
    />
  );
}
