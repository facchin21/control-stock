import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, gt, lt, ne, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { componentes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import type { EstadoComponente } from "@/lib/estados";
import { COMPONENTES_TAG } from "@/lib/tags";

export type ItemReposicion = {
  id: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  stockMinimo: number;
  estado: EstadoComponente;
  url: string | null;
  aComprar: number;
};

/** `cantidad < stock_minimo`, con mínimo positivo, sin descartados. */
export function condicionReposicion(): SQL | undefined {
  return and(
    ne(componentes.estado, "descartado"),
    gt(componentes.stockMinimo, 0),
    lt(componentes.cantidad, componentes.stockMinimo),
  );
}

export async function listReposicion(): Promise<ItemReposicion[]> {
  await requireUser();
  return loadReposicion();
}

export async function contarReposicion(): Promise<number> {
  await requireUser();
  return loadConteoReposicion();
}

async function loadReposicion(): Promise<ItemReposicion[]> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  return getDb()
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      categoria: componentes.categoria,
      cantidad: componentes.cantidad,
      stockMinimo: componentes.stockMinimo,
      estado: componentes.estado,
      url: componentes.url,
      aComprar: sql<number>`(${componentes.stockMinimo} - ${componentes.cantidad})::int`,
    })
    .from(componentes)
    .where(condicionReposicion())
    .orderBy(desc(sql`${componentes.stockMinimo} - ${componentes.cantidad}`), asc(componentes.nombre));
}

async function loadConteoReposicion(): Promise<number> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const [row] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(componentes)
    .where(condicionReposicion());
  return Number(row?.total ?? 0);
}
