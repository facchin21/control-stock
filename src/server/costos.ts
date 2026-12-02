import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { componentes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { COMPONENTES_TAG } from "@/lib/tags";

export type ValorEstado = {
  componentes: number;
  sinPrecio: number;
  valor: string | null;
};

export async function valorInventario(): Promise<{ enStock: ValorEstado; pendiente: ValorEstado }> {
  await requireUser();
  return loadValorInventario();
}

async function loadValorInventario(): Promise<{ enStock: ValorEstado; pendiente: ValorEstado }> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const [row] = await getDb()
    .select({
      enStock: sql<number>`count(*) filter (where ${componentes.estado} = 'en_stock')::int`,
      sinPrecioStock: sql<number>`count(*) filter (where ${componentes.estado} = 'en_stock' and ${componentes.precioUnitarioArs} is null)::int`,
      valorStock: sql<string | null>`sum(${componentes.cantidad} * ${componentes.precioUnitarioArs}) filter (where ${componentes.estado} = 'en_stock' and ${componentes.precioUnitarioArs} is not null)::text`,
      pendiente: sql<number>`count(*) filter (where ${componentes.estado} = 'pendiente')::int`,
      sinPrecioPendiente: sql<number>`count(*) filter (where ${componentes.estado} = 'pendiente' and ${componentes.precioUnitarioArs} is null)::int`,
      valorPendiente: sql<string | null>`sum(${componentes.cantidad} * ${componentes.precioUnitarioArs}) filter (where ${componentes.estado} = 'pendiente' and ${componentes.precioUnitarioArs} is not null)::text`,
    })
    .from(componentes);

  return {
    enStock: {
      componentes: Number(row?.enStock ?? 0),
      sinPrecio: Number(row?.sinPrecioStock ?? 0),
      valor: row?.valorStock ?? null,
    },
    pendiente: {
      componentes: Number(row?.pendiente ?? 0),
      sinPrecio: Number(row?.sinPrecioPendiente ?? 0),
      valor: row?.valorPendiente ?? null,
    },
  };
}
