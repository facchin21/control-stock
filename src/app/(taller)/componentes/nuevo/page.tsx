import { Suspense } from "react";
import { ComponenteForm } from "@/components/componente-form";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { mergeCategorias } from "@/lib/categorias";
import { emptyComponenteValues } from "@/lib/validators";
import { listCategorias } from "@/server/componentes";

export const metadata = {
  title: "Nuevo componente",
};

export default function NuevoComponentePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Componentes"
        title="Nuevo componente"
        description="Para algo que ya tenés en el banco. Los pendientes del carrito se cargan con la semilla."
      />
      <Suspense fallback={<FormFallback />}>
        <NuevoForm />
      </Suspense>
    </div>
  );
}

async function NuevoForm() {
  const categorias = await listCategorias();
  return (
    <ComponenteForm
      initial={emptyComponenteValues()}
      categorias={mergeCategorias(categorias)}
      submitLabel="Guardar componente"
      cancelHref="/componentes"
    />
  );
}
