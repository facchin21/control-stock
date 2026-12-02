"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import { DIFICULTAD_LABEL, type Dificultad } from "@/lib/dificultad";
import { formatCantidad } from "@/lib/format";
import type { ResumenSugerencias, Sugerencia, SugerenciaActionState } from "@/lib/sugerencias";
import { panelClass, primaryButtonClass, textareaClass } from "@/lib/styles";
import { crearProyectoSugerido, pedirSugerencias } from "@/server/sugerencia-actions";

const tono: Record<Dificultad, string> = {
  facil: "bg-ok-bg text-ok",
  media: "bg-copper-bg text-copper",
  dificil: "bg-stone-bg text-stone",
};

const initialState: SugerenciaActionState = {};

export function SugerenciasPanel({ resumen }: { resumen: ResumenSugerencias }) {
  const [ganas, setGanas] = useState(resumen.ultima?.ganas ?? "");
  const [incluir, setIncluir] = useState(resumen.ultima?.incluirPendientes ?? false);
  const [state, action, pending] = useActionState(pedirSugerencias, initialState);
  useAvisoError(pending, state.error, state.tick);

  const mirar = resumen.piezasEnStock + (incluir ? resumen.piezasPendientes : 0);
  const sinCupo = resumen.generadasHoy >= resumen.maxPorDia;
  const sinPiezas = mirar === 0;
  const quedan = Math.max(0, resumen.maxPorDia - resumen.generadasHoy);

  return (
    <div className="space-y-6">
      {resumen.configurada ? (
        <form action={action} className={`${panelClass} space-y-5`} aria-busy={pending}>
          <div className="space-y-1.5">
            <label htmlFor="ganas" className="block text-sm font-medium">
              Qué tengo ganas de armar
            </label>
            <textarea
              id="ganas"
              name="ganas"
              value={ganas}
              onChange={(event) => setGanas(event.target.value)}
              maxLength={500}
              placeholder="Por ejemplo, un medidor de temperatura con el ESP32"
              aria-describedby="ganas-hint"
              className={textareaClass}
              disabled={pending}
            />
            <p id="ganas-hint" className="text-xs leading-5 text-muted">
              Opcional. Si lo dejás vacío, las ideas salen solo del inventario.
            </p>
          </div>

          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="incluirPendientes"
              checked={incluir}
              onChange={(event) => setIncluir(event.target.checked)}
              disabled={pending}
              className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
            />
            <span>
              <span className="font-medium">Incluir pendientes</span>
              <span className="mt-0.5 block text-muted">
                También cuenta lo que pediste y todavía no llegó. Lo descartado no entra.
              </span>
            </span>
          </label>

          <p className="text-sm leading-6 text-muted">
            {textoInventario(resumen.piezasEnStock, incluir, resumen.piezasPendientes)}{" "}
            {sinCupo
              ? `Hoy ya pediste ${resumen.maxPorDia}. Mañana podés volver a pedir.`
              : `Hoy te quedan ${quedan} de ${resumen.maxPorDia}. El tope cuida el gasto de OpenAI.`}
          </p>
          <p className="text-xs leading-5 text-muted">
            A OpenAI se manda el nombre, la categoría, el disponible, si está bajo mínimo y el filamento que queda. No se manda el precio ni la clave.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="text-sm text-muted">
              {pending ? "Pidiendo ideas… puede tardar un poco." : ""}
            </p>
            <button
              type="submit"
              className={`${primaryButtonClass} w-full sm:w-auto`}
              disabled={pending || sinCupo || sinPiezas}
            >
              {pending ? "Pidiendo ideas…" : resumen.ultima ? "Regenerar" : "Sugerir proyectos"}
            </button>
          </div>
        </form>
      ) : (
        <div className={panelClass}>
          <p className="font-medium">Falta la clave de OpenAI</p>
          <p className="mt-1 text-sm leading-6 text-muted">
            Agregá <span className="font-mono text-ink">OPENAI_API_KEY</span> en el servidor. La clave no viaja al
            navegador. Sin ella no se piden ideas. Los proyectos se siguen creando a mano.
          </p>
        </div>
      )}

      {resumen.lecturaInvalida ? (
        <p className="text-sm text-muted">Había una lista guardada, pero no se pudo leer. Pedí ideas de nuevo.</p>
      ) : null}

      {resumen.ultima ? (
        <Lista ultima={resumen.ultima} />
      ) : resumen.configurada && !resumen.lecturaInvalida ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
          <p className="font-medium">Todavía no hay sugerencias.</p>
          <p className="mt-1 text-sm text-muted">Cuando quieras, pedí ideas con lo que tenés en stock.</p>
        </div>
      ) : null}
    </div>
  );
}

function Lista({ ultima }: { ultima: NonNullable<ResumenSugerencias["ultima"]> }) {
  return (
    <section className="space-y-3" aria-labelledby="ultima-sugerencia">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ultima-sugerencia" className="text-sm font-medium">
          Última tanda
        </h2>
        <p className="text-xs break-words text-muted">Pedidas el {ultima.generadaLabel}. No se volvió a llamar.</p>
      </div>
      <ul className="space-y-3">
        {ultima.sugerencias.map((sugerencia, indice) => (
          <li key={`${sugerencia.titulo}-${indice}`}>
            <Tarjeta generacionId={ultima.id} indice={indice} sugerencia={sugerencia} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tarjeta({
  generacionId,
  indice,
  sugerencia,
}: {
  generacionId: string;
  indice: number;
  sugerencia: Sugerencia;
}) {
  return (
    <article className="min-w-0 space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${tono[sugerencia.dificultad]}`}
        >
          {DIFICULTAD_LABEL[sugerencia.dificultad]}
        </span>
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold leading-6 break-words">{sugerencia.titulo}</h3>
        {sugerencia.descripcion ? (
          <p className="text-sm leading-6 break-words text-muted">{sugerencia.descripcion}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <h4 className="text-sm font-medium">Con lo que tenés</h4>
        <ul className="space-y-1 text-sm">
          {sugerencia.componentesUsados.map((linea) => (
            <li key={linea.componenteId} className="flex flex-wrap items-baseline justify-between gap-2">
              <Link
                href={`/componentes/${linea.componenteId}`}
                className="min-w-0 break-words underline-offset-2 hover:underline"
              >
                {linea.nombre}
              </Link>
              <span className="text-muted">{unidades(linea.cantidad)}</span>
            </li>
          ))}
        </ul>
      </div>
      {sugerencia.componentesFaltantes.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Te faltaría</h4>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {sugerencia.componentesFaltantes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Link href="/reposicion" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            Ver reposición
          </Link>
        </div>
      ) : null}
      {sugerencia.impresion ? (
        <p className="text-sm text-muted">
          Impresión: {sugerencia.impresion.material} {sugerencia.impresion.color}, unos {sugerencia.impresion.gramos} g.
        </p>
      ) : null}
      {sugerencia.pasos.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Pasos</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-6">
            {sugerencia.pasos.map((paso) => (
              <li key={paso}>{paso}</li>
            ))}
          </ol>
        </div>
      ) : null}
      <CrearProyecto generacionId={generacionId} indice={indice} />
    </article>
  );
}

function CrearProyecto({ generacionId, indice }: { generacionId: string; indice: number }) {
  const [state, action, pending] = useActionState(crearProyectoSugerido, initialState);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={action}>
      <input type="hidden" name="generacionId" value={generacionId} />
      <input type="hidden" name="indice" value={String(indice)} />
      <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={pending}>
        {pending ? "Creando…" : "Crear proyecto"}
      </button>
    </form>
  );
}

function textoInventario(enStock: number, incluir: boolean, pendientes: number): string {
  const stock = enStock === 1 ? "1 componente en stock" : `${formatCantidad(enStock)} componentes en stock`;
  if (!incluir) return `Se miran ${stock}.`;
  const pedidos =
    pendientes === 1 ? "1 pendiente" : `${formatCantidad(pendientes)} pendientes`;
  return `Se miran ${stock} y ${pedidos}.`;
}

function unidades(cantidad: number): string {
  return cantidad === 1 ? "1 unidad" : `${formatCantidad(cantidad)} unidades`;
}
