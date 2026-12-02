import { Suspense } from "react";
import { AlmacenForm } from "@/components/almacen-form";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { codigoAlmacen } from "@/lib/almacenes";
import { proximoNumeroAlmacen } from "@/server/almacenes";

export const metadata = {
  title: "Nuevo almacén",
};

export default function NuevoAlmacenPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Almacenes"
        title="Nuevo almacén"
        description="El número sale solo y no se vuelve a usar, aunque borres uno."
      />
      <Suspense fallback={<FormFallback />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  const numero = await proximoNumeroAlmacen();
  return (
    <div className="space-y-4">
      <p className="font-mono text-5xl font-semibold tracking-tight">{codigoAlmacen(numero)}</p>
      <p className="text-sm text-muted">Este es el próximo número. Se confirma al guardar.</p>
      <AlmacenForm submitLabel="Crear almacén" cancelHref="/almacenes" />
    </div>
  );
}
