import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { componentes, movimientos, ubicacionesComponente } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ajusteDeConteo } from "@/lib/conteo";
import { isUuid } from "@/lib/validators";

export type LineaConteo = {
  componenteId: string;
  compartimentoId: string;
  cantidad: number;
};

export async function guardarConteoLugares(
  lineas: readonly LineaConteo[],
): Promise<{ ok: true; ajustados: number } | { ok: false; error: string }> {
  await requireUser();
  if (lineas.length === 0) return { ok: false, error: "Marcá al menos una línea como contada." };
  if (lineas.length > 200) return { ok: false, error: "Hay demasiadas líneas en este conteo." };
  for (const linea of lineas) {
    if (!isUuid(linea.componenteId) || !isUuid(linea.compartimentoId)) {
      return { ok: false, error: "Una línea del conteo no es válida." };
    }
  }

  try {
    return await getDb().transaction(async (tx) => {
      let ajustados = 0;
      for (const linea of lineas) {
        const [row] = await tx
          .select({
            id: componentes.id,
            cantidad: componentes.cantidad,
            estado: componentes.estado,
          })
          .from(componentes)
          .where(eq(componentes.id, linea.componenteId))
          .limit(1)
          .for("update");
        if (!row) return { ok: false as const, error: "Un componente del conteo ya no está." };
        if (row.estado === "descartado") {
          return { ok: false as const, error: "No se cuenta un componente descartado." };
        }

        const [lugar] = await tx
          .select({ cantidad: ubicacionesComponente.cantidad })
          .from(ubicacionesComponente)
          .where(
            and(
              eq(ubicacionesComponente.componenteId, linea.componenteId),
              eq(ubicacionesComponente.compartimentoId, linea.compartimentoId),
            ),
          )
          .limit(1);
        const enLugar = lugar?.cantidad ?? 0;
        const ajuste = ajusteDeConteo(row.cantidad, enLugar, linea.cantidad);
        if (!ajuste.ok) return ajuste;

        if (ajuste.lugar === 0) {
          if (lugar) {
            await tx
              .delete(ubicacionesComponente)
              .where(
                and(
                  eq(ubicacionesComponente.componenteId, linea.componenteId),
                  eq(ubicacionesComponente.compartimentoId, linea.compartimentoId),
                ),
              );
          }
        } else if (lugar) {
          await tx
            .update(ubicacionesComponente)
            .set({ cantidad: ajuste.lugar })
            .where(
              and(
                eq(ubicacionesComponente.componenteId, linea.componenteId),
                eq(ubicacionesComponente.compartimentoId, linea.compartimentoId),
              ),
            );
        } else {
          await tx.insert(ubicacionesComponente).values({
            componenteId: linea.componenteId,
            compartimentoId: linea.compartimentoId,
            cantidad: ajuste.lugar,
          });
        }

        if (ajuste.posterior !== row.cantidad) {
          await tx.update(componentes).set({ cantidad: ajuste.posterior }).where(eq(componentes.id, row.id));
          await tx.insert(movimientos).values({
            componenteId: row.id,
            tipo: "ajuste",
            cantidad: Math.abs(ajuste.posterior - row.cantidad),
            cantidadAnterior: row.cantidad,
            cantidadPosterior: ajuste.posterior,
            nota: "Conteo físico",
          });
          ajustados += 1;
        }
      }
      return { ok: true as const, ajustados };
    });
  } catch (error) {
    console.error("No se pudo guardar el conteo", error instanceof Error ? error.name : "error");
    return { ok: false, error: "No se pudo guardar el conteo. Probá de nuevo." };
  }
}

export async function guardarConteoComponente(
  componenteId: string,
  cantidad: number,
): Promise<{ ok: true; ajustados: number } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(componenteId)) return { ok: false, error: "Ese componente no está." };
  try {
    return await getDb().transaction(async (tx) => {
      const [row] = await tx
        .select({ id: componentes.id, cantidad: componentes.cantidad, estado: componentes.estado })
        .from(componentes)
        .where(eq(componentes.id, componenteId))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "Ese componente ya no está." };
      const ajuste = ajusteDeConteo(row.cantidad, row.cantidad, cantidad);
      if (!ajuste.ok) return ajuste;
      if (ajuste.posterior === row.cantidad) return { ok: true as const, ajustados: 0 };
      await tx.update(componentes).set({ cantidad: ajuste.posterior }).where(eq(componentes.id, row.id));
      await tx.insert(movimientos).values({
        componenteId: row.id,
        tipo: "ajuste",
        cantidad: Math.abs(ajuste.posterior - row.cantidad),
        cantidadAnterior: row.cantidad,
        cantidadPosterior: ajuste.posterior,
        nota: "Conteo físico",
      });
      return { ok: true as const, ajustados: 1 };
    });
  } catch (error) {
    console.error("No se pudo guardar el conteo", error instanceof Error ? error.name : "error");
    return { ok: false, error: "No se pudo guardar el conteo. Probá de nuevo." };
  }
}
