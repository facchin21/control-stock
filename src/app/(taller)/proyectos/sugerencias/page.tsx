import { Suspense } from "react";
import Link from "next/link";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { SugerenciasPanel } from "@/components/sugerencias-panel";
import { secondaryButtonClass } from "@/lib/styles";
import { resumenSugerencias } from "@/server/sugerencias";

export const metadata = {
  title: "Sugerencias",
};

/**
 * Tope de la ruta, dentro del máximo de Hobby (300 s).
 * La llamada a OpenAI corta a los 50 s para poder avisar si se cuelga.
 */
export const maxDuration = 90;

export default function SugerenciasPage() {
  return (
    <Suspense fallback={<FormFallback />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const resumen = await resumenSugerencias();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Proyectos"
        title="Sugerencias"
        description="Ideas para armar con lo que ya tenés. Se piden cuando apretás el botón. Crear el proyecto no descuenta stock."
        action={
          <Link href="/proyectos" className={secondaryButtonClass}>
            Ver proyectos
          </Link>
        }
      />
      <SugerenciasPanel resumen={resumen} />
    </div>
  );
}
