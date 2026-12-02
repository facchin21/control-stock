import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { almacenes, compartimentos, componentes, movimientos, proyectos, ubicacionesComponente } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import type { EstadoProyecto, TipoMovimiento } from "@/lib/estados";
import { compartimentosVacios } from "@/lib/tablero";
import { ALMACENES_TAG, COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { condicionReposicion } from "@/server/reposicion";

const LISTA_CORTA = 5;

export type Tablero = {
  componentesEnStock: number;
  piezas: number;
  valor: string | null;
  sinPrecio: number;
  pendientes: number;
  bajoMinimo: number;
  reposicion: { id: string; nombre: string; aComprar: number }[];
  enArmado: number;
  proyectos: { id: string; nombre: string; estado: EstadoProyecto }[];
  movimientos: {
    id: string;
    componenteId: string;
    componente: string;
    tipo: TipoMovimiento;
    delta: number;
    fecha: Date;
  }[];
  tuppers: number;
  compartimentos: number;
  ocupados: number;
  vacios: number;
};

export async function getTablero(): Promise<Tablero> {
  await requireUser();
  return loadTablero();
}

async function loadTablero(): Promise<Tablero> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG, ALMACENES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const db = getDb();
  const [resumenRows, bajoRows, reposicion, armadoRows, proyectosArmado, recientes, lugaresRows] =
    await Promise.all([
      db
        .select({
          enStock: sql<number>`count(*) filter (where ${componentes.estado} = 'en_stock')::int`,
          piezas: sql<number>`coalesce(sum(${componentes.cantidad}) filter (where ${componentes.estado} = 'en_stock'), 0)::int`,
          valor: sql<string | null>`sum(${componentes.cantidad} * ${componentes.precioUnitarioArs}) filter (where ${componentes.estado} = 'en_stock' and ${componentes.precioUnitarioArs} is not null)::text`,
          sinPrecio: sql<number>`count(*) filter (where ${componentes.estado} = 'en_stock' and ${componentes.precioUnitarioArs} is null)::int`,
          pendientes: sql<number>`count(*) filter (where ${componentes.estado} = 'pendiente')::int`,
        })
        .from(componentes),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(componentes)
        .where(condicionReposicion()),
      db
        .select({
          id: componentes.id,
          nombre: componentes.nombre,
          aComprar: sql<number>`(${componentes.stockMinimo} - ${componentes.cantidad})::int`,
        })
        .from(componentes)
        .where(condicionReposicion())
        .orderBy(desc(sql`${componentes.stockMinimo} - ${componentes.cantidad}`), asc(componentes.nombre))
        .limit(LISTA_CORTA),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(proyectos)
        .where(eq(proyectos.estado, "en_armado")),
      db
        .select({ id: proyectos.id, nombre: proyectos.nombre, estado: proyectos.estado })
        .from(proyectos)
        .where(eq(proyectos.estado, "en_armado"))
        .orderBy(desc(proyectos.updatedAt))
        .limit(LISTA_CORTA),
      db
        .select({
          id: movimientos.id,
          componenteId: movimientos.componenteId,
          componente: componentes.nombre,
          tipo: movimientos.tipo,
          delta: sql<number>`(${movimientos.cantidadPosterior} - ${movimientos.cantidadAnterior})::int`,
          fecha: movimientos.createdAt,
        })
        .from(movimientos)
        .innerJoin(componentes, eq(componentes.id, movimientos.componenteId))
        .orderBy(desc(movimientos.createdAt), desc(movimientos.id))
        .limit(LISTA_CORTA),
      db
        .select({
          tuppers: sql<number>`(select count(*) from ${almacenes})::int`,
          compartimentos: sql<number>`(select count(*) from ${compartimentos})::int`,
          ocupados: sql<number>`(select count(distinct ${ubicacionesComponente.compartimentoId}) from ${ubicacionesComponente})::int`,
        })
        .from(sql`(select 1) as tablero_lugares`),
    ]);

  const resumen = resumenRows[0];
  const lugares = lugaresRows[0];
  const compartimentosTotal = Number(lugares?.compartimentos ?? 0);
  const ocupados = Number(lugares?.ocupados ?? 0);

  return {
    componentesEnStock: Number(resumen?.enStock ?? 0),
    piezas: Number(resumen?.piezas ?? 0),
    valor: resumen?.valor ?? null,
    sinPrecio: Number(resumen?.sinPrecio ?? 0),
    pendientes: Number(resumen?.pendientes ?? 0),
    bajoMinimo: Number(bajoRows[0]?.total ?? 0),
    reposicion,
    enArmado: Number(armadoRows[0]?.total ?? 0),
    proyectos: proyectosArmado,
    movimientos: recientes,
    tuppers: Number(lugares?.tuppers ?? 0),
    compartimentos: compartimentosTotal,
    ocupados,
    vacios: compartimentosVacios(compartimentosTotal, ocupados),
  };
}
