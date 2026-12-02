import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormFallback } from "@/components/fallbacks";
import { ESTADO_BOBINA_LABEL, ESTADO_TRABAJO_LABEL, textoGramos } from "@/lib/impresion";
import { enlaceSeguro, formatArs } from "@/lib/format";
import { secondaryButtonClass, stackActionsClass } from "@/lib/styles";
import { getBobina, trabajosDeBobina } from "@/server/impresion";

export const metadata = { title: "Bobina" };

export default function BobinaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Ficha params={params} />
    </Suspense>
  );
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [bobina, trabajos] = await Promise.all([getBobina(id), trabajosDeBobina(id)]);
  if (!bobina) notFound();
  const foto = enlaceSeguro(bobina.fotoUrl);
  const url = enlaceSeguro(bobina.url);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted">{ESTADO_BOBINA_LABEL[bobina.estado]}</p>
          <h1 className="text-2xl font-semibold tracking-tight break-words">
            {bobina.material} {bobina.color}
          </h1>
          <p className="text-sm text-muted">{bobina.marca}</p>
        </div>
        <div className={stackActionsClass}>
          <Link href={`/impresion/bobinas/${bobina.id}/etiqueta`} className={secondaryButtonClass}>
            Etiqueta
          </Link>
          <Link href={`/impresion/trabajos/nuevo?bobina=${bobina.id}`} className={secondaryButtonClass}>
            Nuevo trabajo
          </Link>
          <Link href={`/impresion/bobinas/${bobina.id}/editar`} className={secondaryButtonClass}>
            Editar
          </Link>
        </div>
      </div>
      {bobina.baja ? (
        <p className="rounded-2xl bg-copper-bg px-3 py-2 text-sm text-copper">
          Queda poco filamento: {textoGramos(bobina.pesoRestanteG)}.
        </p>
      ) : null}
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt={`Foto de la bobina ${bobina.material} ${bobina.color}`} className="max-h-56 w-full rounded-3xl border border-line object-cover" referrerPolicy="no-referrer" />
      ) : null}
      <dl className="grid gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 sm:p-6">
        <Dato etiqueta="Restante" valor={textoGramos(bobina.pesoRestanteG)} />
        <Dato etiqueta="Peso neto" valor={textoGramos(bobina.pesoNetoInicialG)} />
        <Dato etiqueta="Diámetro" valor={`${bobina.diametroMm} mm`} />
        <Dato etiqueta="Precio" valor={formatArs(bobina.precioArs)} />
        <Dato etiqueta="Costo por gramo" valor={bobina.costoPorGramo ? formatArs(bobina.costoPorGramo) : "Falta el precio"} />
        <Dato etiqueta="Alerta" valor={textoGramos(bobina.umbralAlertaG)} />
        <Dato etiqueta="Lugar" valor={bobina.almacenCodigo ? `${bobina.almacenCodigo}${bobina.almacenNombre ? ` · ${bobina.almacenNombre}` : ""}` : "—"} />
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">Enlace</dt>
          <dd className="mt-1 text-sm">
            {url ? (
              <a href={url} target="_blank" rel="noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">
                Abrir
              </a>
            ) : (
              "—"
            )}
          </dd>
        </div>
        {bobina.notas ? (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Notas</dt>
            <dd className="mt-1 text-sm leading-6 break-words">{bobina.notas}</dd>
          </div>
        ) : null}
      </dl>
      <section aria-labelledby="trabajos-bobina" className="space-y-3">
        <h2 id="trabajos-bobina" className="text-lg font-semibold">
          Trabajos
        </h2>
        {trabajos.length === 0 ? (
          <p className="text-sm text-muted">Esta bobina todavía no imprimió nada.</p>
        ) : (
          <ul className="space-y-2">
            {trabajos.map((item) => (
              <li key={item.id}>
                <Link href={`/impresion/trabajos/${item.id}`} className="block rounded-2xl border border-line bg-surface px-4 py-3">
                  <p className="font-medium">{item.nombre}</p>
                  <p className="text-sm text-muted">
                    {ESTADO_TRABAJO_LABEL[item.estado]} · {textoGramos(item.gramosUsados)}
                    {item.costoArs ? ` · ${formatArs(item.costoArs)}` : ""}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className="mt-1 font-mono text-sm">{valor}</dd>
    </div>
  );
}
