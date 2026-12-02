import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ComponenteForm } from "@/components/componente-form";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { precioParaInput } from "@/lib/format";
import { getComponente, listCategorias } from "@/server/componentes";

export const metadata = {
  title: "Editar componente",
};

export default function EditarComponentePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Componentes" title="Editar componente" />
      <Suspense fallback={<FormFallback />}>
        <Editor params={params} />
      </Suspense>
    </div>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, categorias] = await Promise.all([getComponente(id), listCategorias()]);
  if (!row) notFound();

  return (
    <ComponenteForm
      initial={{
        id: row.id,
        nombre: row.nombre,
        categoria: row.categoria,
        descripcion: row.descripcion ?? "",
        cantidad: String(row.cantidad),
        stockMinimo: String(row.stockMinimo),
        precioUnitarioArs: precioParaInput(row.precioUnitarioArs),
        vendedor: row.vendedor ?? "",
        url: row.url ?? "",
        estado: row.estado,
      }}
      categorias={mergeCategorias(categorias)}
      submitLabel="Guardar cambios"
      cancelHref="/componentes"
    />
  );
}
