import { Suspense } from "react";
import Link from "next/link";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { TipoMovimientoBadge } from "@/components/tipo-movimiento-badge";
import { formatCantidad, formatDelta, formatFechaHora } from "@/lib/format";
import { primaryButtonClass, secondaryButtonClass } from "@/lib/styles";
import { textoGramos } from "@/lib/impresion";
import { resumenValor } from "@/lib/tablero";
import { resumenImpresion } from "@/server/impresion";
import { getTablero } from "@/server/tablero";

export const metadata = {
  title: "Taller",
};

export default function TableroPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Hoy"
        title="Taller"
        description="Qué hay en el banco, qué falta comprar y qué está en armado."
      />
      <div className="grid grid-cols-2 gap-2">
        <Link href="/componentes/nuevo" className={`${primaryButtonClass} w-full`}>
          Nuevo componente
        </Link>
        <Link href="/componentes" className={`${secondaryButtonClass} w-full`}>
          Cargar movimiento
        </Link>
        <Link href="/reposicion" className={`${secondaryButtonClass} w-full`}>
          Ver reposición
        </Link>
        <Link href="/escanear" className={`${secondaryButtonClass} w-full`}>
          Escanear
        </Link>
      </div>
      <Suspense fallback={<ListFallback />}>
        <Resumen />
      </Suspense>
    </div>
  );
}

async function Resumen() {
  const [tablero, impresion] = await Promise.all([getTablero(), resumenImpresion()]);
  const valor = resumenValor({
    componentes: tablero.componentesEnStock,
    sinPrecio: tablero.sinPrecio,
    valor: tablero.valor,
  });

  return (
    <div className="space-y-6">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          href="/componentes?estado=en_stock"
          etiqueta="En stock"
          valor={formatCantidad(tablero.componentesEnStock)}
          nota={`${formatCantidad(tablero.piezas)} ${tablero.piezas === 1 ? "pieza" : "piezas"}`}
        />
        <Stat href="/componentes?estado=en_stock" etiqueta="Valor en stock" valor={valor.texto} nota={valor.aviso} />
        <Stat
          href="/reposicion"
          etiqueta="Bajo mínimo"
          valor={formatCantidad(tablero.bajoMinimo)}
          nota={tablero.bajoMinimo === 1 ? "parte para comprar" : "partes para comprar"}
          alerta={tablero.bajoMinimo > 0}
        />
        <Stat
          href="/componentes?estado=pendiente"
          etiqueta="Pendientes"
          valor={formatCantidad(tablero.pendientes)}
          nota="todavía sin llegar"
        />
      </section>

      <section aria-labelledby="titulo-lugares" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-lugares" className="text-lg font-semibold">
            Almacenes
          </h2>
          <Link href="/almacenes" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            Ver
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Stat etiqueta="Tuppers" valor={formatCantidad(tablero.tuppers)} />
          <Stat etiqueta="Ocupados" valor={formatCantidad(tablero.ocupados)} />
          <Stat etiqueta="Vacíos" valor={formatCantidad(tablero.vacios)} />
        </div>
      </section>

      <section aria-labelledby="titulo-filamento" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-filamento" className="text-lg font-semibold">
            Filamento
          </h2>
          <Link href="/impresion" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            Impresión
          </Link>
        </div>
        {impresion.porMaterial.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay bobinas cargadas.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {impresion.porMaterial.map((item) => (
              <li key={`${item.material}-${item.color}`} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <p className="font-medium">
                  {item.material} {item.color}
                </p>
                <p className="font-mono text-sm text-muted">{textoGramos(item.restante)}</p>
              </li>
            ))}
          </ul>
        )}
        {impresion.bajas.length > 0 ? (
          <p className="rounded-2xl bg-copper-bg px-3 py-2 text-sm text-copper">
            {impresion.bajas.length === 1
              ? "Una bobina está por debajo del aviso."
              : `${impresion.bajas.length} bobinas están por debajo del aviso.`}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="titulo-armado" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-armado" className="text-lg font-semibold">
            En armado
          </h2>
          <Link href="/proyectos" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            Ver proyectos
          </Link>
        </div>
        {tablero.proyectos.length === 0 ? (
          <p className="text-sm text-muted">Ningún proyecto está en armado.</p>
        ) : (
          <ul className="space-y-2">
            {tablero.proyectos.map((proyecto) => (
              <li key={proyecto.id}>
                <Link
                  href={`/proyectos/${proyecto.id}`}
                  className="block rounded-2xl border border-line bg-surface px-4 py-3 font-medium underline-offset-2 hover:underline"
                >
                  {proyecto.nombre}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {tablero.enArmado > tablero.proyectos.length ? (
          <p className="text-sm text-muted">Y {formatCantidad(tablero.enArmado - tablero.proyectos.length)} más.</p>
        ) : null}
      </section>

      <section aria-labelledby="titulo-reposicion" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-reposicion" className="text-lg font-semibold">
            Reposición
          </h2>
          <Link href="/reposicion" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            Lista completa
          </Link>
        </div>
        {tablero.reposicion.length === 0 ? (
          <p className="text-sm text-muted">Nada por debajo del mínimo.</p>
        ) : (
          <ul className="space-y-2">
            {tablero.reposicion.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/componentes/${item.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3"
                >
                  <span className="min-w-0 font-medium">{item.nombre}</span>
                  <span className="shrink-0 font-mono text-sm text-danger-text tabular-nums">
                    comprar {formatCantidad(item.aComprar)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-movimientos" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-movimientos" className="text-lg font-semibold">
            Últimos movimientos
          </h2>
          <Link href="/movimientos" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            Historial
          </Link>
        </div>
        {tablero.movimientos.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay movimientos.</p>
        ) : (
          <ul className="space-y-2">
            {tablero.movimientos.map((movimiento) => (
              <li key={movimiento.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <TipoMovimientoBadge tipo={movimiento.tipo} />
                  <span className="font-mono text-sm tabular-nums">{formatDelta(movimiento.delta)}</span>
                </div>
                <Link
                  href={`/componentes/${movimiento.componenteId}`}
                  className="mt-1 block font-medium underline-offset-2 hover:underline"
                >
                  {movimiento.componente}
                </Link>
                <p className="text-xs text-muted">{formatFechaHora(movimiento.fecha)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({
  etiqueta,
  valor,
  nota,
  href,
  alerta,
}: {
  etiqueta: string;
  valor: string;
  nota?: string | null;
  href?: string;
  alerta?: boolean;
}) {
  const cuerpo = (
    <>
      <p className="text-xs text-muted">{etiqueta}</p>
      <p className={`mt-1 font-mono text-2xl leading-none tabular-nums ${alerta ? "text-danger-text" : ""}`}>{valor}</p>
      {nota ? <p className="mt-2 text-xs leading-5 text-muted">{nota}</p> : null}
    </>
  );
  const clase = "block min-h-24 rounded-3xl border border-line bg-surface p-4 shadow-card";
  if (!href) return <div className={clase}>{cuerpo}</div>;
  return (
    <Link href={href} className={`${clase} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}>
      {cuerpo}
    </Link>
  );
}
