import { Suspense } from "react";
import { BobinaForm } from "@/components/bobina-form";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { opcionesImpresion } from "@/server/impresion";

export const metadata = { title: "Nueva bobina" };

export default function NuevaBobinaPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Impresión" title="Nueva bobina" description="Material, color, marca y cuántos gramos quedan." />
      <Suspense fallback={<FormFallback />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  const opciones = await opcionesImpresion();
  return <BobinaForm almacenes={opciones.almacenes} submitLabel="Cargar bobina" cancelHref="/impresion" />;
}
