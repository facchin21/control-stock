import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { ProyectoForm } from "@/components/proyecto-form";
import { getProyecto } from "@/server/proyectos";

export const metadata = {
  title: "Editar proyecto",
};

export default function EditarProyectoPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Proyectos" title="Editar proyecto" />
      <Suspense fallback={<FormFallback />}>
        <Editor params={params} />
      </Suspense>
    </div>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const proyecto = await getProyecto(id);
  if (!proyecto) notFound();

  return (
    <ProyectoForm
      proyectoId={proyecto.id}
      initial={{
        nombre: proyecto.nombre,
        descripcion: proyecto.descripcion ?? "",
        estado: proyecto.estado,
        notas: proyecto.notas ?? "",
      }}
      submitLabel="Guardar cambios"
      cancelHref={`/proyectos/${proyecto.id}`}
    />
  );
}
