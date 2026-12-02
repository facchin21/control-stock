import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AlmacenForm } from "@/components/almacen-form";
import { DeleteAlmacenButton } from "@/components/delete-almacen-button";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { getAlmacen } from "@/server/almacenes";

export const metadata = {
  title: "Editar almacén",
};

export default function EditarAlmacenPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<FormFallback />}>
        <Formulario params={params} />
      </Suspense>
    </div>
  );
}

async function Formulario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const almacen = await getAlmacen(id);
  if (!almacen) notFound();

  return (
    <>
      <PageHeader
        eyebrow={almacen.codigo}
        title="Editar almacén"
        description="El número no cambia. Los compartimentos nuevos se agregan al final."
      />
      <AlmacenForm
        almacenId={almacen.id}
        submitLabel="Guardar cambios"
        cancelHref={`/almacenes/${almacen.id}`}
        compartimentos={almacen.compartimentos.map((item) => ({
          numero: item.numero,
          etiqueta: item.etiqueta ?? "",
        }))}
        initial={{
          nombre: almacen.nombre,
          descripcion: almacen.descripcion ?? "",
          color: almacen.color ?? "",
          fotoUrl: almacen.fotoUrl ?? "",
          compartimentos: String(almacen.compartimentos.length),
          agregar: "0",
        }}
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {almacen.vacio ? (
          <DeleteAlmacenButton id={almacen.id} nombre={almacen.nombre} codigo={almacen.codigo} />
        ) : (
          <p className="text-sm text-muted">No se puede eliminar: hay componentes adentro.</p>
        )}
      </div>
    </>
  );
}
