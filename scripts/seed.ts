import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Pool } from "pg";
import { directDatabaseUrl } from "../src/db/direct-url";
import { buildSeedPlan, parseInventario } from "../src/db/inventario";
import { adjuntarImagenes, parsePublicacionMl } from "../src/lib/mercadolibre";
import { resolverPublicaciones } from "../src/lib/mercadolibre-resolver";
import * as schema from "../src/db/schema";

config({ path: ".env" });
config({ path: ".env.local", override: true });

async function main() {
  const pool = new Pool({ connectionString: directDatabaseUrl(), max: 1 });
  const db = drizzle(pool, { schema });

  const force = process.argv.includes("--force");
  const raw = JSON.parse(readFileSync(resolve(process.cwd(), "data/inventario.json"), "utf8")) as unknown;
  const plan = buildSeedPlan(parseInventario(raw));

  try {
    const [componentesCount] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(schema.componentes);

    if (!force && Number(componentesCount?.total ?? 0) > 0) {
      console.log(
        `Ya hay ${componentesCount?.total ?? 0} componentes. No se volvió a sembrar. Usá --force para reemplazar los componentes y vaciar proyectos, asignaciones, movimientos y sugerencias.`,
      );
      return;
    }

    const fotos = await resolverPublicaciones(
      plan.componentes.flatMap((item) => (item.url && parsePublicacionMl(item.url) ? [item.url] : [])),
      { pausaMs: 200 },
    );
    const conFoto = adjuntarImagenes(plan.componentes, fotos);

    await db.transaction(async (tx) => {
      if (force) {
        await tx.execute(
          sql`truncate table sugerencias_generaciones, movimientos, asignaciones, ubicaciones_componente, componentes, proyectos restart identity cascade`,
        );
      }

      await tx.insert(schema.componentes).values(
        conFoto.map((item) => ({
          nombre: item.nombre,
          categoria: item.categoria,
          descripcion: item.descripcion,
          cantidad: item.cantidad,
          stockMinimo: item.stockMinimo,
          precioUnitarioArs: item.precioUnitarioArs,
          vendedor: item.vendedor,
          url: item.url,
          imagenUrl: item.imagenUrl,
          estado: item.estado,
        })),
      );
    });

    const pendientes = conFoto.filter((item) => item.estado === "pendiente").length;
    const descartados = conFoto.filter((item) => item.estado === "descartado").length;
    const conImagen = conFoto.filter((item) => item.imagenUrl).length;
    console.log(
      `Semilla lista: ${conFoto.length} componentes (${pendientes} pendientes, ${descartados} descartados, ${conImagen} con foto), sin proyectos ni asignaciones.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "No se pudo sembrar la base.";
  console.error(message);
  process.exit(1);
});
