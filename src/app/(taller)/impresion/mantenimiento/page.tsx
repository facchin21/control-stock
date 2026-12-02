import { Suspense } from "react";
import Link from "next/link";
import { FormFallback } from "@/components/fallbacks";
import { BitacoraForm, ImpresoraForm } from "@/components/mantenimiento-forms";
import { PageHeader } from "@/components/page-header";
import { formatFechaHora } from "@/lib/format";
import { TIPO_MANTENIMIENTO_LABEL } from "@/lib/mantenimiento";
import { secondaryButtonClass } from "@/lib/styles";
import { cargarMantenimiento } from "@/server/mantenimiento";

export const metadata = { title: "Mantenimiento" };

export default function MantenimientoPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Impresión"
        title="Mantenimiento"
        description="La bitácora de la impresora y de las herramientas. No se conecta a la máquina."
        action={
          <Link href="/impresion" className={secondaryButtonClass}>
            Volver
          </Link>
        }
      />
      <Suspense fallback={<FormFallback />}>
        <Panel />
      </Suspense>
    </div>
  );
}

async function Panel() {
  const datos = await cargarMantenimiento();
  const proximo = datos.registros
    .filter((item) => item.proximoEn)
    .sort((a, b) => (a.proximoEn ?? "").localeCompare(b.proximoEn ?? ""))[0];
  return (
    <div className="space-y-6">
      {proximo?.proximoEn ? (
        <p className="rounded-2xl bg-copper-bg px-3 py-2 text-sm text-copper">
          Próximo recordatorio: {formatFechaHora(new Date(proximo.proximoEn))}
          {proximo.impresora ? ` · ${proximo.impresora}` : ""}
          {proximo.herramienta ? ` · ${proximo.herramienta}` : ""}
        </p>
      ) : null}
      <ul className="space-y-2">
        {datos.impresoras.map((item) => (
          <li key={item.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
            <p className="font-medium">{item.nombre}</p>
            <p className="text-sm text-muted">{item.modelo ?? "Sin modelo"}</p>
          </li>
        ))}
      </ul>
      <div className="grid gap-6 lg:grid-cols-2">
        <ImpresoraForm />
        <BitacoraForm impresoras={datos.impresoras} herramientas={datos.herramientas} />
      </div>
      <section aria-labelledby="bitacora" className="space-y-3">
        <h2 id="bitacora" className="text-lg font-semibold">
          Bitácora
        </h2>
        {datos.registros.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay anotaciones.</p>
        ) : (
          <ul className="space-y-2">
            {datos.registros.map((item) => (
              <li key={item.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <p className="font-medium">{TIPO_MANTENIMIENTO_LABEL[item.tipo]}</p>
                <p className="text-sm text-muted">
                  {formatFechaHora(new Date(item.hechoEn))}
                  {item.impresora ? ` · ${item.impresora}` : ""}
                  {item.herramienta ? ` · ${item.herramienta}` : ""}
                </p>
                {item.notas ? <p className="mt-1 text-sm break-words">{item.notas}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
