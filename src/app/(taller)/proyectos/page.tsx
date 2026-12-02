import { Suspense } from "react";
import Link from "next/link";
import { DeleteProyectoButton } from "@/components/delete-proyecto-button";
import { EstadoProyectoBadge } from "@/components/estado-proyecto-badge";
import { PageHeader } from "@/components/page-header";
import { formatCantidad } from "@/lib/format";
import { primaryButtonClass, quietButtonClass, secondaryButtonClass } from "@/lib/styles";
import { listProyectos } from "@/server/proyectos";

export const metadata = {
  title: "Proyectos",
};

export default function ProyectosPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taller de Fermín"
        title="Proyectos"
        description="El plan de cada proyecto no toca el stock. Se descuenta recién cuando lo armás."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/proyectos/sugerencias" className={secondaryButtonClass}>
              Sugerencias
            </Link>
            <Link href="/proyectos/nuevo" className={primaryButtonClass}>
              Nuevo proyecto
            </Link>
          </div>
        }
      />
      <Suspense fallback={<Cargando />}>
        <Listado />
      </Suspense>
    </div>
  );
}

async function Listado() {
  const proyectos = await listProyectos();

  return (
    <div className="space-y-4">
      {proyectos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface px-4 py-10 text-center">
          <p className="font-medium">Todavía no hay proyectos.</p>
          <p className="mt-1 text-sm text-muted">
            Cuando lleguen las piezas, creá el proyecto y armá el plan. La semilla no crea ninguno.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {proyectos.map((proyecto) => (
            <li key={proyecto.id}>
              <article className="min-w-0 space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <EstadoProyectoBadge estado={proyecto.estado} />
                  <span className="text-xs text-muted">
                    {formatCantidad(proyecto.lineas)}{" "}
                    {proyecto.lineas === 1 ? "componente" : "componentes"}
                  </span>
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold leading-6 break-words">
                    <Link href={`/proyectos/${proyecto.id}`} className="underline-offset-2 hover:underline">
                      {proyecto.nombre}
                    </Link>
                  </h2>
                  {proyecto.descripcion ? (
                    <p className="line-clamp-2 text-sm leading-6 text-muted">{proyecto.descripcion}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Link href={`/proyectos/${proyecto.id}`} className={quietButtonClass}>
                    Ver plan
                  </Link>
                  <Link href={`/proyectos/${proyecto.id}/editar`} className={quietButtonClass}>
                    Editar
                  </Link>
                  <DeleteProyectoButton id={proyecto.id} nombre={proyecto.nombre} />
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Cargando() {
  return (
    <div role="status" className="h-40 animate-pulse rounded-3xl bg-line/70">
      <span className="sr-only">Cargando proyectos…</span>
    </div>
  );
}
