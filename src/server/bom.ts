import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { asignaciones, componentes, proyectos } from "@/db/schema";
import type { FilaImportar, PiezaBom } from "@/lib/bom";
import { requireUser } from "@/lib/auth";
import { MAX_CANTIDAD } from "@/lib/movimientos";
import { COMPONENTES_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";

export async function catalogoBom(): Promise<PiezaBom[]> {
  await requireUser();
  return loadCatalogo();
}

async function loadCatalogo(): Promise<PiezaBom[]> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  return getDb()
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      url: componentes.url,
      cantidad: componentes.cantidad,
    })
    .from(componentes)
    .where(ne(componentes.estado, "descartado"))
    .orderBy(asc(componentes.nombre), asc(componentes.id));
}

export async function importarFilasBom(input: {
  proyectoId: string;
  filas: FilaImportar[];
}): Promise<{ ok: true; asignadas: number; creadas: number } | { ok: false; error: string }> {
  if (!isUuid(input.proyectoId)) return { ok: false, error: "Ese proyecto no está." };

  try {
    return await getDb().transaction(async (tx) => {
      const [proyecto] = await tx
        .select({ id: proyectos.id, estado: proyectos.estado })
        .from(proyectos)
        .where(eq(proyectos.id, input.proyectoId))
        .limit(1);
      if (!proyecto) return { ok: false, error: "Ese proyecto no está." };
      if (proyecto.estado === "terminado") {
        return { ok: false, error: "Un proyecto terminado no recibe una lista nueva." };
      }

      let asignadas = 0;
      let creadas = 0;
      for (const fila of input.filas) {
        if (fila.accion === "omitir") continue;
        let componenteId = fila.componenteId;
        if (fila.accion === "crear") {
          const [creado] = await tx
            .insert(componentes)
            .values({
              nombre: fila.nombre,
              categoria: fila.categoria || "importado",
              descripcion: fila.notas || null,
              cantidad: 0,
              estado: "pendiente",
              url: fila.url,
            })
            .returning({ id: componentes.id });
          if (!creado) return { ok: false, error: "No se pudo crear un componente." };
          componenteId = creado.id;
          creadas += 1;
        } else {
          if (!isUuid(componenteId)) return { ok: false, error: "Hay un componente que no está." };
          const [existe] = await tx
            .select({ id: componentes.id })
            .from(componentes)
            .where(eq(componentes.id, componenteId))
            .limit(1);
          if (!existe) return { ok: false, error: `«${fila.nombre}» ya no está en el inventario.` };
        }

        const [linea] = await tx
          .select({ id: asignaciones.id, cantidad: asignaciones.cantidad })
          .from(asignaciones)
          .where(and(eq(asignaciones.proyectoId, input.proyectoId), eq(asignaciones.componenteId, componenteId)))
          .limit(1);
        if (linea) {
          const suma = linea.cantidad + fila.cantidad;
          if (suma > MAX_CANTIDAD) {
            return { ok: false, error: `«${fila.nombre}» supera el tope del plan.` };
          }
          await tx.update(asignaciones).set({ cantidad: suma }).where(eq(asignaciones.id, linea.id));
        } else {
          await tx.insert(asignaciones).values({
            proyectoId: input.proyectoId,
            componenteId,
            cantidad: fila.cantidad,
            notas: fila.notas || null,
          });
        }
        asignadas += 1;
      }

      if (asignadas === 0) return { ok: false, error: "No quedó ninguna fila para importar." };
      return { ok: true, asignadas, creadas };
    });
  } catch (error) {
    console.error("No se pudo importar la lista", error instanceof Error ? error.name : "error");
    return { ok: false, error: "No se pudo importar la lista." };
  }
}
