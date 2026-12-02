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
    const [proyectosCount] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(schema.proyectos);
    const existentes = Number(componentesCount?.total ?? 0) + Number(proyectosCount?.total ?? 0);

    if (!force && existentes > 0) {
      console.log(
        `Ya hay datos (${componentesCount?.total ?? 0} componentes, ${proyectosCount?.total ?? 0} proyectos). No se volvió a sembrar. Usá --force para reemplazar componentes, proyectos, asignaciones y movimientos.`,
      );
      return;
    }

    await db.transaction(async (tx) => {
      if (force) {
        await tx.execute(
          sql`truncate table movimientos, asignaciones, componentes, proyectos restart identity cascade`,
        );
      }

      const proyectosInsertados = await tx
        .insert(schema.proyectos)
        .values(
          plan.proyectos.map((proyecto) => ({
            nombre: proyecto.nombre,
            descripcion: proyecto.descripcion,
            estado: proyecto.estado,
          })),
        )
        .returning({ id: schema.proyectos.id, nombre: schema.proyectos.nombre });

      const proyectoId = new Map(proyectosInsertados.map((row) => [row.nombre, row.id]));
      const componentesInsertados = await tx
        .insert(schema.componentes)
        .values(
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
        )
        .returning({ id: schema.componentes.id, nombre: schema.componentes.nombre });

      const componenteId = new Map(componentesInsertados.map((row) => [row.nombre, row.id]));
      const links = plan.componentes.flatMap((item) => {
        if (!item.proyecto || item.cantidad < 1) return [];
        const componente = componenteId.get(item.nombre);
        const proyecto = proyectoId.get(item.proyecto);
        if (!componente || !proyecto) {
          throw new Error(`No se pudo asignar «${item.nombre}» a «${item.proyecto}».`);
        }
        return [{ componenteId: componente, proyectoId: proyecto, cantidad: item.cantidad }];
      });

      if (links.length > 0) {
        await tx.insert(schema.asignaciones).values(links);
      }
    });

    const pendientes = plan.componentes.filter((item) => item.estado === "pendiente").length;
    const descartados = plan.componentes.filter((item) => item.estado === "descartado").length;
    console.log(
      `Semilla lista: ${plan.componentes.length} componentes (${pendientes} pendientes, ${descartados} descartados) y ${plan.proyectos.length} proyectos.`,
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
