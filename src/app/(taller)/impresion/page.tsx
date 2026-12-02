import { Suspense } from "react";
import Link from "next/link";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { ESTADO_BOBINA_LABEL, ESTADO_TRABAJO_LABEL, textoGramos } from "@/lib/impresion";
import { formatArs } from "@/lib/format";
import { primaryButtonClass, secondaryButtonClass } from "@/lib/styles";
import { resumenImpresion } from "@/server/impresion";

export const metadata = { title: "Impresión 3D" };

export default function ImpresionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taller"
        title="Impresión 3D"
        description="Bobinas, cola de trabajos y piezas que entran al stock. La impresora no se conecta: los gramos se cargan a mano."
        action={
          <>
            <Link href="/impresion/mantenimiento" className={secondaryButtonClass}>
              Mantenimiento
            </Link>
            <Link href="/impresion/trabajos/nuevo" className={secondaryButtonClass}>
              Nuevo trabajo
            </Link>
            <Link href="/impresion/bobinas/nueva" className={primaryButtonClass}>
              Nueva bobina
            </Link>
          </>
        }
      />
      <Suspense fallback={<ListFallback />}>
        <Panel />
      </Suspense>
    </div>
  );
}

async function Panel() {
  const resumen = await resumenImpresion();
  return (
    <div className="space-y-8">
      {resumen.bajas.length > 0 ? (
        <section aria-labelledby="filamento-bajo" className="space-y-3">
          <h2 id="filamento-bajo" className="text-lg font-semibold">
            Filamento bajo
          </h2>
          <ul className="space-y-2">
            {resumen.bajas.map((item) => (
              <li key={item.id}>
                <Link href={`/impresion/bobinas/${item.id}`} className="block rounded-2xl bg-copper-bg px-4 py-3 text-sm text-copper">
                  {item.material} {item.color} · {item.marca}: quedan {textoGramos(item.pesoRestanteG)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="gramos-material" className="space-y-3">
        <h2 id="gramos-material" className="text-lg font-semibold">
          Gramos por material
        </h2>
        {resumen.porMaterial.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay bobinas.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {resumen.porMaterial.map((item) => (
              <li key={`${item.material}-${item.color}`} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <p className="font-medium">{item.material} {item.color}</p>
                <p className="font-mono text-sm text-muted">{textoGramos(item.restante)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="cola" className="space-y-3">
        <h2 id="cola" className="text-lg font-semibold">
          Cola
        </h2>
        {resumen.cola.length === 0 ? (
          <p className="text-sm text-muted">No hay trabajos en cola.</p>
        ) : (
          <ListaTrabajos items={resumen.cola} />
        )}
      </section>

      <section aria-labelledby="bobinas" className="space-y-3">
        <h2 id="bobinas" className="text-lg font-semibold">
          Bobinas
        </h2>
        {resumen.bobinas.length === 0 ? (
          <p className="text-sm text-muted">Cargá la primera bobina con marca, color y peso.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {resumen.bobinas.map((item) => (
              <li key={item.id}>
                <Link href={`/impresion/bobinas/${item.id}`} className="block space-y-1 rounded-3xl border border-line bg-surface p-4 shadow-card">
                  <p className="text-xs text-muted">{ESTADO_BOBINA_LABEL[item.estado]}{item.almacenCodigo ? ` · ${item.almacenCodigo}` : ""}</p>
                  <p className="font-medium break-words">{item.material} {item.color}</p>
                  <p className="text-sm text-muted">{item.marca}</p>
                  <p className="font-mono text-sm">{textoGramos(item.pesoRestanteG)} de {textoGramos(item.pesoNetoInicialG)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {resumen.recientes.length > 0 ? (
        <section aria-labelledby="recientes" className="space-y-3">
          <h2 id="recientes" className="text-lg font-semibold">
            Últimos trabajos
          </h2>
          <ListaTrabajos items={resumen.recientes} />
        </section>
      ) : null}
    </div>
  );
}

function ListaTrabajos({
  items,
}: {
  items: {
    id: string;
    nombre: string;
    estado: keyof typeof ESTADO_TRABAJO_LABEL;
    gramosUsados: string;
    costoArs: string | null;
    bobina: string;
  }[];
}) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={`/impresion/trabajos/${item.id}`} className="block rounded-2xl border border-line bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{item.nombre}</span>
              <span className="text-xs text-muted">{ESTADO_TRABAJO_LABEL[item.estado]}</span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {item.bobina} · {textoGramos(item.gramosUsados)}
              {item.costoArs ? ` · ${formatArs(item.costoArs)}` : ""}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
