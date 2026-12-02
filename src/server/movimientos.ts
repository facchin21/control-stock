import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, gte, lt, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { componentes, movimientos } from "@/db/schema";
import type { EstadoComponente, TipoMovimiento } from "@/lib/estados";
import {
  calcularMovimiento,
  rangoFechas,
  type FiltrosMovimiento,
  type ModoAjuste,
} from "@/lib/movimientos";
import { clampPage } from "@/lib/search";
import { isUuid } from "@/lib/validators";
import { requireUser } from "@/lib/auth";
import { PAGE_SIZE } from "@/server/componentes";
import { COMPONENTES_TAG, MOVIMIENTOS_TAG } from "@/lib/tags";

export { MOVIMIENTOS_TAG };
const HISTORIAL_EN_FICHA = 50;

export type MovimientoItem = {
  id: string;
  componenteId: string;
  componenteNombre: string | null;
  tipo: TipoMovimiento;
  cantidad: number;
  cantidadAnterior: number;
  cantidadPosterior: number;
  nota: string | null;
  fecha: string;
};

export type ComponenteOpcion = {
  id: string;
  nombre: string;
};

export async function listMovimientos(filtros: FiltrosMovimiento): Promise<{
  items: MovimientoItem[];
  total: number;
  matched: number;
  page: number;
  pageSize: number;
}> {
  await requireUser();
  return loadMovimientos(filtros);
}

export async function listComponentesParaFiltro(): Promise<ComponenteOpcion[]> {
  await requireUser();
  return loadComponentesParaFiltro();
}

export async function historialComponente(
  componenteId: string,
): Promise<{ items: MovimientoItem[]; hayMas: boolean }> {
  await requireUser();
  if (!isUuid(componenteId)) return { items: [], hayMas: false };
  return loadHistorial(componenteId);
}

// El saldo y el movimiento se escriben en la misma transacción.
// for update toma la fila para que dos altas no usen el mismo saldo.
export async function aplicarMovimiento(input: {
  componenteId: string;
  tipo: TipoMovimiento;
  modoAjuste: ModoAjuste;
  cantidad: number;
  nota: string | null;
  fecha: Date;
}): Promise<{ ok: true; posterior: number } | { ok: false; error: string }> {
  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: componentes.id,
        cantidad: componentes.cantidad,
        estado: componentes.estado,
      })
      .from(componentes)
      .where(eq(componentes.id, input.componenteId))
      .limit(1)
      .for("update");

    if (!row) return { ok: false as const, error: "Ese componente no está." };

    const calculo = calcularMovimiento({
      tipo: input.tipo,
      modoAjuste: input.modoAjuste,
      cantidad: input.cantidad,
      cantidadActual: row.cantidad,
      estado: row.estado,
    });
    if (!calculo.ok) return calculo;

    const estado: EstadoComponente = calculo.estado;
    await tx
      .update(componentes)
      .set({ cantidad: calculo.cantidadPosterior, estado })
      .where(eq(componentes.id, row.id));

    await tx.insert(movimientos).values({
      componenteId: row.id,
      tipo: calculo.tipo,
      cantidad: calculo.cantidad,
      cantidadAnterior: calculo.cantidadAnterior,
      cantidadPosterior: calculo.cantidadPosterior,
      nota: input.nota,
      createdAt: input.fecha,
    });

    return { ok: true as const, posterior: calculo.cantidadPosterior };
  });
}

async function loadMovimientos(filtros: FiltrosMovimiento) {
  "use cache: private";
  cacheTag(MOVIMIENTOS_TAG, COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const db = getDb();
  const where = whereMovimientos(filtros);
  const counts = db
    .select({
      total: sql<number>`count(*)::int`,
      matched: where ? sql<number>`count(*) filter (where ${where})::int` : sql<number>`count(*)::int`,
    })
    .from(movimientos);
  const firstPage = selectMovimientos(db, where, (filtros.page - 1) * PAGE_SIZE);
  const [countRows, pageRows] = await Promise.all([counts, firstPage]);
  const total = Number(countRows[0]?.total ?? 0);
  const matched = Number(countRows[0]?.matched ?? 0);
  const page = clampPage(filtros.page, matched, PAGE_SIZE);
  const rows =
    page === filtros.page || matched === 0
      ? pageRows
      : await selectMovimientos(db, where, (page - 1) * PAGE_SIZE);

  return {
    items: rows.map(mapRow),
    total,
    matched,
    page,
    pageSize: PAGE_SIZE,
  };
}

async function loadHistorial(componenteId: string) {
  "use cache: private";
  cacheTag(MOVIMIENTOS_TAG, COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const rows = await getDb()
    .select({
      id: movimientos.id,
      componenteId: movimientos.componenteId,
      tipo: movimientos.tipo,
      cantidad: movimientos.cantidad,
      cantidadAnterior: movimientos.cantidadAnterior,
      cantidadPosterior: movimientos.cantidadPosterior,
      nota: movimientos.nota,
      fecha: movimientos.createdAt,
    })
    .from(movimientos)
    .where(eq(movimientos.componenteId, componenteId))
    .orderBy(desc(movimientos.createdAt), desc(movimientos.id))
    .limit(HISTORIAL_EN_FICHA + 1);

  return {
    items: rows.slice(0, HISTORIAL_EN_FICHA).map((row) =>
      mapRow({ ...row, componenteNombre: null }),
    ),
    hayMas: rows.length > HISTORIAL_EN_FICHA,
  };
}

async function loadComponentesParaFiltro(): Promise<ComponenteOpcion[]> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  return getDb()
    .select({ id: componentes.id, nombre: componentes.nombre })
    .from(componentes)
    .orderBy(asc(componentes.nombre), asc(componentes.id));
}

function whereMovimientos(filtros: FiltrosMovimiento): SQL | undefined {
  const rango = rangoFechas(filtros.desde, filtros.hasta);
  const conditions: SQL[] = [];
  if (filtros.tipo) conditions.push(eq(movimientos.tipo, filtros.tipo));
  if (filtros.componenteId) conditions.push(eq(movimientos.componenteId, filtros.componenteId));
  if (filtros.proyectoId) conditions.push(eq(movimientos.proyectoId, filtros.proyectoId));
  if (rango.ok && rango.desde) conditions.push(gte(movimientos.createdAt, rango.desde));
  if (rango.ok && rango.hastaExclusivo) conditions.push(lt(movimientos.createdAt, rango.hastaExclusivo));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

function selectMovimientos(db: ReturnType<typeof getDb>, where: SQL | undefined, offset: number) {
  return db
    .select({
      id: movimientos.id,
      componenteId: movimientos.componenteId,
      componenteNombre: componentes.nombre,
      tipo: movimientos.tipo,
      cantidad: movimientos.cantidad,
      cantidadAnterior: movimientos.cantidadAnterior,
      cantidadPosterior: movimientos.cantidadPosterior,
      nota: movimientos.nota,
      fecha: movimientos.createdAt,
    })
    .from(movimientos)
    .innerJoin(componentes, eq(componentes.id, movimientos.componenteId))
    .where(where)
    .orderBy(desc(movimientos.createdAt), desc(movimientos.id))
    .limit(PAGE_SIZE)
    .offset(offset);
}

function mapRow(row: {
  id: string;
  componenteId: string;
  componenteNombre: string | null;
  tipo: TipoMovimiento;
  cantidad: number;
  cantidadAnterior: number;
  cantidadPosterior: number;
  nota: string | null;
  fecha: Date | string;
}): MovimientoItem {
  const fecha = row.fecha instanceof Date ? row.fecha : new Date(row.fecha);
  return {
    id: row.id,
    componenteId: row.componenteId,
    componenteNombre: row.componenteNombre,
    tipo: row.tipo,
    cantidad: row.cantidad,
    cantidadAnterior: row.cantidadAnterior,
    cantidadPosterior: row.cantidadPosterior,
    nota: row.nota,
    fecha: fecha.toISOString(),
  };
}
