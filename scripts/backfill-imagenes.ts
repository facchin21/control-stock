import { config } from "dotenv";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Pool } from "pg";
import { directDatabaseUrl } from "../src/db/direct-url";
import { parseInventario } from "../src/db/inventario";
import { parsePublicacionMl, publicacionesParaCompletar } from "../src/lib/mercadolibre";
import { resolverPublicaciones } from "../src/lib/mercadolibre-resolver";
import * as schema from "../src/db/schema";

config({ path: ".env" });
config({ path: ".env.local", override: true });

/**
 * Completa imagen_url de los componentes de la semilla cuando sigue vacía.
 * No pisa una foto ya cargada. Se puede correr más de una vez.
 * Correlo en tu máquina, contra la URL directa. No lo uses en el build de Vercel.
 */
async function main() {
  const pool = new Pool({ connectionString: directDatabaseUrl(), max: 1 });
  const db = drizzle(pool, { schema });

  const raw = JSON.parse(readFileSync(resolve(process.cwd(), "data/inventario.json"), "utf8")) as unknown;
  const nombres = new Set(parseInventario(raw).map((item) => item.nombre));

  try {
    const filas = await db
      .select({
        id: schema.componentes.id,
        nombre: schema.componentes.nombre,
        url: schema.componentes.url,
        imagenUrl: schema.componentes.imagenUrl,
      })
      .from(schema.componentes);

    const deLaSemilla = filas.filter((fila) => nombres.has(fila.nombre));
    const yaTenian = deLaSemilla.filter((fila) => fila.imagenUrl).length;
    const sinPublicacion = deLaSemilla.filter((fila) => !fila.imagenUrl && !parsePublicacionMl(fila.url ?? "")).length;
    const pendientes = publicacionesParaCompletar(filas, nombres);

    const fotos = await resolverPublicaciones(
      pendientes.map((fila) => fila.url),
      { pausaMs: 200 },
    );

    let actualizadas = 0;
    let sinFoto = 0;
    for (const fila of pendientes) {
      const imagenUrl = fotos.get(fila.url) ?? null;
      if (!imagenUrl) {
        sinFoto += 1;
        continue;
      }
      const updated = await db
        .update(schema.componentes)
        .set({ imagenUrl })
        .where(and(eq(schema.componentes.id, fila.id), isNull(schema.componentes.imagenUrl)))
        .returning({ id: schema.componentes.id });
      if (updated.length > 0) actualizadas += 1;
    }

    console.log(
      `Backfill de fotos: ${actualizadas} actualizadas, ${yaTenian} ya tenían foto, ${sinPublicacion} sin publicación de Mercado Libre, ${sinFoto} publicaciones sin foto legible.`,
    );
  } catch (error) {
    if (codigo(error) === "42703") {
      throw new Error("Falta la columna imagen_url. Corré npm run db:migrate primero.");
    }
    throw error;
  } finally {
    await pool.end();
  }
}

function codigo(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error) return codigo(error.cause);
  return undefined;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "No se pudieron completar las fotos.";
  console.error(message);
  process.exit(1);
});
