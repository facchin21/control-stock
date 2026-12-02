import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BobinaForm, EliminarBobina } from "@/components/bobina-form";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { precioParaInput } from "@/lib/format";
import { getBobina, opcionesImpresion } from "@/server/impresion";

export const metadata = { title: "Editar bobina" };

export default function EditarBobinaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Formulario params={params} />
    </Suspense>
  );
}

async function Formulario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [bobina, opciones] = await Promise.all([getBobina(id), opcionesImpresion()]);
  if (!bobina) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Impresión" title={`Editar ${bobina.material} ${bobina.color}`} description="El restante se puede corregir con la balanza. El stock de piezas no cambia." />
      <BobinaForm
        bobinaId={bobina.id}
        almacenes={opciones.almacenes}
        submitLabel="Guardar"
        cancelHref={`/impresion/bobinas/${bobina.id}`}
        initial={{
          marca: bobina.marca,
          material: bobina.material,
          color: bobina.color,
          diametroMm: precioParaInput(bobina.diametroMm),
          pesoNetoInicialG: precioParaInput(bobina.pesoNetoInicialG),
          pesoVacioG: precioParaInput(bobina.pesoVacioG),
          pesoRestanteG: precioParaInput(bobina.pesoRestanteG),
          precioArs: precioParaInput(bobina.precioArs),
          umbralAlertaG: precioParaInput(bobina.umbralAlertaG),
          almacenId: bobina.almacenId ?? "",
          url: bobina.url ?? "",
          fotoUrl: bobina.fotoUrl ?? "",
          notas: bobina.notas ?? "",
          estado: bobina.estado,
        }}
      />
      <EliminarBobina id={bobina.id} />
    </div>
  );
}
