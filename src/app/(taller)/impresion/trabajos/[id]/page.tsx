import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CerrarTrabajo } from "@/components/cerrar-trabajo";
import { FormFallback } from "@/components/fallbacks";
import { ESTADO_TRABAJO_LABEL, textoGramos, trabajoAbierto } from "@/lib/impresion";
import { enlaceSeguro, formatArs } from "@/lib/format";
import { secondaryButtonClass } from "@/lib/styles";
import { getTrabajo, opcionesImpresion } from "@/server/impresion";

export const metadata = { title: "Trabajo de impresión" };

export default function TrabajoPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Ficha params={params} />
    </Suspense>
  );
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trabajo = await getTrabajo(id);
  if (!trabajo) notFound();
  const opciones = trabajoAbierto(trabajo.estado) ? await opcionesImpresion() : null;
  const stl = enlaceSeguro(trabajo.stlUrl);
  const abierto = trabajo.estado === "en_cola" || trabajo.estado === "imprimiendo" ? trabajo.estado : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <p className="text-sm text-muted">{ESTADO_TRABAJO_LABEL[trabajo.estado]}</p>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{trabajo.nombre}</h1>
      </div>
      <dl className="grid gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 sm:p-6">
        <div>
          <dt className="text-xs text-muted">Bobina</dt>
          <dd className="mt-1 text-sm">
            <Link href={`/impresion/bobinas/${trabajo.bobinaId}`} className="font-medium underline-offset-2 hover:underline">
              {trabajo.bobina}
            </Link>
          </dd>
        </div>
        <Dato etiqueta="Gramos" valor={textoGramos(trabajo.gramosUsados)} />
        <Dato etiqueta="Costo" valor={trabajo.costoArs ? formatArs(trabajo.costoArs) : "Falta el precio de la bobina"} />
        <Dato etiqueta="Piezas" valor={String(trabajo.cantidadPiezas)} />
        <Dato etiqueta="Proyecto" valor={trabajo.proyectoNombre ?? "—"} />
        <div>
          <dt className="text-xs text-muted">En el stock</dt>
          <dd className="mt-1 text-sm">
            {trabajo.componenteId ? (
              <Link href={`/componentes/${trabajo.componenteId}`} className="font-medium text-accent underline-offset-2 hover:underline">
                Ver componente
              </Link>
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">STL</dt>
          <dd className="mt-1 text-sm break-all">
            {stl ? (
              <a href={stl} target="_blank" rel="noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">
                {stl}
              </a>
            ) : (
              "—"
            )}
          </dd>
        </div>
        {trabajo.notas ? (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Notas</dt>
            <dd className="mt-1 text-sm leading-6 break-words">{trabajo.notas}</dd>
          </div>
        ) : null}
      </dl>
      {abierto && opciones ? (
        <CerrarTrabajo
          id={trabajo.id}
          estado={abierto}
          gramos={trabajo.gramosUsados}
          cantidad={trabajo.cantidadPiezas}
          restante={trabajo.pesoRestanteG}
          componentes={opciones.componentes}
        />
      ) : (
        <Link href="/impresion" className={secondaryButtonClass}>
          Volver
        </Link>
      )}
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className="mt-1 text-sm">{valor}</dd>
    </div>
  );
}
