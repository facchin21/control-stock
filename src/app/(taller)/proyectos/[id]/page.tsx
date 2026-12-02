import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteProyectoButton } from "@/components/delete-proyecto-button";
import { ComponenteImagen } from "@/components/componente-imagen";
import { EstadoBadge } from "@/components/estado-badge";
import { EstadoProyectoBadge } from "@/components/estado-proyecto-badge";
import { FormFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { ImportarBom } from "@/components/importar-bom";
import { AgregarComponenteForm, ArmarForm, LineaProyecto } from "@/components/proyecto-lineas";
import { costoDe } from "@/lib/costos";
import { formatCantidad } from "@/lib/format";
import { notaConsumo, planDescuento } from "@/lib/proyectos";
import { firstParam } from "@/lib/search";
import { fieldClass, quietButtonClass, secondaryButtonClass } from "@/lib/styles";
import { catalogoBom } from "@/server/bom";
import { BUSQUEDA_TOPE, buscarComponentes, getProyecto, lineasDeProyecto } from "@/server/proyectos";

export const metadata = {
  title: "Proyecto",
};

type Search = {
  q?: string | string[];
};

export default function ProyectoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<FormFallback />}>
      <Detalle params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Detalle({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const q = firstParam(query.q).slice(0, 80);
  const [proyecto, lineas, busqueda, catalogo] = await Promise.all([
    getProyecto(id),
    lineasDeProyecto(id),
    q ? buscarComponentes(q) : Promise.resolve([]),
    catalogoBom(),
  ]);
  if (!proyecto) notFound();

  const asignados = new Set(lineas.map((linea) => linea.componenteId));
  const plan = planDescuento(
    lineas.map((linea) => ({
      componenteId: linea.componenteId,
      nombre: linea.nombre,
      planificado: linea.planificado,
      entradas: 0,
      salidas: linea.descontado,
      stock: linea.disponible,
    })),
  );
  const nota = notaConsumo(proyecto.nombre);
  const planificado = costoDe(lineas.map((linea) => ({ cantidad: linea.planificado, precio: linea.precioUnitarioArs })));
  const descontado = costoDe(lineas.map((linea) => ({ cantidad: linea.descontado, precio: linea.precioUnitarioArs })));
  const huboDescuento = lineas.some((linea) => linea.descontado > 0);
  const sinCobertura = lineas.filter((linea) => linea.faltante > linea.disponible);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Proyectos"
        title={proyecto.nombre}
        description={proyecto.descripcion ?? "Plan de componentes. El stock se descuenta al armar."}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/movimientos?proyecto=${proyecto.id}`} className={quietButtonClass}>
              Movimientos
            </Link>
            <Link href={`/proyectos/${proyecto.id}/editar`} className={secondaryButtonClass}>
              Editar
            </Link>
            <DeleteProyectoButton id={proyecto.id} nombre={proyecto.nombre} />
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <EstadoProyectoBadge estado={proyecto.estado} />
        <span className="text-sm text-muted">
          {formatCantidad(lineas.length)} {lineas.length === 1 ? "componente" : "componentes"}
        </span>
      </div>
      {proyecto.notas ? (
        <section aria-labelledby="titulo-notas" className="space-y-1">
          <h2 id="titulo-notas" className="text-sm font-medium">
            Notas
          </h2>
          <p className="max-w-2xl text-sm leading-6 whitespace-pre-wrap text-muted">{proyecto.notas}</p>
        </section>
      ) : null}

      <section aria-label="Costo" className="grid grid-cols-2 gap-3">
        <Costo
          etiqueta="Costo planificado"
          valor={planificado.texto}
          nota={
            planificado.sinPrecio > 0
              ? `${formatCantidad(planificado.sinPrecio)} sin precio`
              : "Con el precio de hoy"
          }
          alerta={planificado.sinPrecio > 0}
        />
        <Costo
          etiqueta="Costo descontado"
          valor={huboDescuento ? descontado.texto : "—"}
          nota={
            huboDescuento
              ? descontado.sinPrecio > 0
                ? `${formatCantidad(descontado.sinPrecio)} sin precio`
                : "Lo que ya salió del stock"
              : "Todavía no se descontó"
          }
          alerta={huboDescuento && descontado.sinPrecio > 0}
        />
      </section>

      {sinCobertura.length > 0 ? (
        <p className="rounded-2xl bg-danger-bg px-3 py-2 text-sm leading-6 text-danger-text">
          {sinCobertura.length === 1 ? "1 línea no alcanza" : `${formatCantidad(sinCobertura.length)} líneas no alcanzan`}{" "}
          con el stock de hoy.{" "}
          <Link href="/reposicion" className="font-medium underline underline-offset-2">
            Ver reposición
          </Link>
        </p>
      ) : lineas.length > 0 ? (
        <p className="text-sm text-muted">El plan alcanza con el stock de hoy.</p>
      ) : null}
      {proyecto.estado !== "terminado" ? <ImportarBom proyectoId={proyecto.id} catalogo={catalogo} /> : null}

      <ArmarForm
        proyectoId={proyecto.id}
        nota={nota}
        puede={plan.ok}
        cantidades={plan.ok ? plan.lineas.length : 0}
        faltan={plan.ok ? [] : plan.faltan}
        sinFaltante={!plan.ok && plan.faltan.length === 0 && lineas.length > 0}
      />

      <section aria-labelledby="titulo-plan" className="space-y-3">
        <div className="space-y-1">
          <h2 id="titulo-plan" className="text-lg font-semibold">
            Plan
          </h2>
          <p className="max-w-2xl text-sm leading-6 text-muted">
            Planificado es lo que va a usar. Descontado ya salió del stock. Faltante es la diferencia.
            Disponible es lo que queda en el banco.
          </p>
        </div>
        {lineas.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-8 text-center">
            <p className="font-medium">El plan está vacío.</p>
            <p className="mt-1 text-sm text-muted">Buscá un componente y agregalo. Eso no mueve el stock.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {lineas.map((linea) => (
              <li key={linea.id}>
                <LineaProyecto proyectoId={proyecto.id} linea={linea} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-buscar" className="space-y-3">
        <div className="space-y-1">
          <h2 id="titulo-buscar" className="text-lg font-semibold">
            Agregar componente
          </h2>
          <p className="max-w-2xl text-sm leading-6 text-muted">
            Podés planear más de lo que hay. El stock se descuenta recién al armar.
          </p>
        </div>
        <form action={`/proyectos/${proyecto.id}`} method="get" className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <label htmlFor="buscar-componente" className="block text-sm font-medium">
              Buscar en el inventario
            </label>
            <input
              id="buscar-componente"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Nombre o categoría"
              maxLength={80}
              className={fieldClass}
            />
          </div>
          <button type="submit" className={secondaryButtonClass}>
            Buscar
          </button>
          {q ? (
            <Link href={`/proyectos/${proyecto.id}`} className={secondaryButtonClass}>
              Limpiar
            </Link>
          ) : null}
        </form>
        {q && busqueda.length === 0 ? (
          <p className="text-sm text-muted">Ningún componente coincide con «{q}».</p>
        ) : null}
        {busqueda.length > 0 ? (
          <ul className="space-y-3">
            {busqueda.map((item) => (
              <li
                key={item.id}
                className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <ComponenteImagen src={item.imagenUrl} alt="" size="mini" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium">{item.nombre}</p>
                      <p className="text-xs text-muted">
                        {item.categoria}
                        {" · "}
                        Disponible{" "}
                        <span className="font-mono text-ink tabular-nums">{formatCantidad(item.disponible)}</span>
                      </p>
                    </div>
                  </div>
                  <EstadoBadge estado={item.estado} />
                </div>
                {asignados.has(item.id) ? (
                  <p className="text-sm text-muted">Ya está en el plan.</p>
                ) : (
                  <AgregarComponenteForm proyectoId={proyecto.id} componenteId={item.id} />
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {busqueda.length === BUSQUEDA_TOPE ? (
          <p className="text-sm text-muted">Si no aparece, afiná la búsqueda.</p>
        ) : null}
      </section>
    </div>
  );
}

function Costo({
  etiqueta,
  valor,
  nota,
  alerta,
}: {
  etiqueta: string;
  valor: string;
  nota: string;
  alerta?: boolean;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-card">
      <p className="text-xs text-muted">{etiqueta}</p>
      <p className="mt-1 font-mono text-xl leading-none tabular-nums">{valor}</p>
      <p className={`mt-2 text-xs leading-5 ${alerta ? "text-danger-text" : "text-muted"}`}>{nota}</p>
    </div>
  );
}
