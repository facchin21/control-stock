import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postgres from "postgres";
import { buildSeedPlan, parseInventario } from "../src/db/inventario";
import * as schema from "../src/db/schema";

config({ path: ".env" });
config({ path: ".env.local", override: true });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL.");

  const force = process.argv.includes("--force");
  const raw = JSON.parse(readFileSync(resolve(process.cwd(), "data/inventario.json"), "utf8")) as unknown;
  const plan = buildSeedPlan(parseInventario(raw));
  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client, { schema });

  try {
    const [componentesCount] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(schema.componentes);

    if (!force && Number(componentesCount?.total ?? 0) > 0) {
      console.log(
        `Ya hay ${componentesCount?.total ?? 0} componentes. No se volvió a sembrar. Usá --force para reemplazar los componentes y vaciar proyectos, asignaciones y movimientos.`,
      );
      return;
    }

    await db.transaction(async (tx) => {
      if (force) {
        await tx.execute(
          sql`truncate table movimientos, asignaciones, componentes, proyectos restart identity cascade`,
        );
      }

      await tx.insert(schema.componentes).values(
        plan.componentes.map((item) => ({
          nombre: item.nombre,
          categoria: item.categoria,
          descripcion: item.descripcion,
          cantidad: item.cantidad,
          stockMinimo: item.stockMinimo,
          precioUnitarioArs: item.precioUnitarioArs,
          vendedor: item.vendedor,
          url: item.url,
          estado: item.estado,
        })),
      );
    });

    const pendientes = plan.componentes.filter((item) => item.estado === "pendiente").length;
    const descartados = plan.componentes.filter((item) => item.estado === "descartado").length;
    console.log(
      `Semilla lista: ${plan.componentes.length} componentes (${pendientes} pendientes, ${descartados} descartados), sin proyectos ni asignaciones.`,
    );
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "No se pudo sembrar la base.";
  console.error(message);
  process.exit(1);
});
