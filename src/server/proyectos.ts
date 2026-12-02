import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgTransaction } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { asignaciones, componentes, movimientos, proyectos } from "@/db/schema";
import type { EstadoComponente, EstadoProyecto } from "@/lib/estados";
import { calcularMovimiento } from "@/lib/movimientos";
import {
  notaConsumo,
  notaDevolucion,
  planDescuento,
  planDevolucion,
  puedeEliminarProyecto,
  puedeQuitarLinea,
  resumenLinea,
  saldoAsignado,
  validarPlanificado,
  type FaltaStock,
  type LineaParaDescontar,
} from "@/lib/proyectos";
import { requireUser } from "@/lib/auth";
import { COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import { expresionReservado } from "@/server/reservas";

export const BUSQUEDA_TOPE = 8;

type Tx = PgTransaction<
  NodePgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

type Querier = Pick<Tx, "select">;

export type ProyectoListItem = {
  id: string;
  nombre: string;
  descripcion: string | null;
  estado: EstadoProyecto;
  lineas: number;
};

export type ProyectoDetalle = {
  id: string;
  nombre: string;
  descripcion: string | null;
  notas: string | null;
  estado: EstadoProyecto;
};

export type LineaVista = {
  id: string;
  componenteId: string;
  nombre: string;
  categoria: string;
  estado: EstadoComponente;
  imagenUrl: string | null;
  planificado: number;
  descontado: number;
  faltante: number;
  disponible: number;
  reservado: number;
  precioUnitarioArs: string | null;
};

export type ComponenteBuscable = {
  id: string;
  nombre: string;
  categoria: string;
  estado: EstadoComponente;
  imagenUrl: string | null;
  disponible: number;
};

export type UsoEnProyecto = {
  id: string;
  nombre: string;
  estado: EstadoProyecto;
  planificado: number;
  descontado: number;
  faltante: number;
};

export type ProyectoOpcion = {
  id: string;
  nombre: string;
};

export class ConsumoIncompleto extends Error {
  readonly faltan: FaltaStock[];

  constructor(message: string, faltan: FaltaStock[] = []) {
    super(message);
    this.name = "ConsumoIncompleto";
    this.faltan = faltan;
  }
}

export async function listProyectos(): Promise<ProyectoListItem[]> {
  await requireUser();
  return loadProyectos();
}

export async function getProyecto(id: string): Promise<ProyectoDetalle | null> {
  await requireUser();
  if (!isUuid(id)) return null;
  return loadProyecto(id);
}

export async function lineasDeProyecto(id: string): Promise<LineaVista[]> {
  await requireUser();
  if (!isUuid(id)) return [];
  return loadLineas(id);
}

export async function buscarComponentes(q: string): Promise<ComponenteBuscable[]> {
  await requireUser();
  const texto = q.trim().slice(0, 80);
  if (!texto) return [];
  return loadBusqueda(texto);
}

export async function usosDeComponente(componenteId: string): Promise<UsoEnProyecto[]> {
  await requireUser();
  if (!isUuid(componenteId)) return [];
  return loadUsos(componenteId);
}

export async function listProyectosParaFiltro(): Promise<ProyectoOpcion[]> {
  await requireUser();
  return loadOpciones();
}

export async function agregarLinea(input: {
  proyectoId: string;
  componenteId: string;
  cantidad: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    return await getDb().transaction(async (tx) => {
      const proyecto = await lockProyecto(tx, input.proyectoId);
      if (!proyecto) return { ok: false, error: "Ese proyecto no está." };
      const componente = await componenteExiste(tx, input.componenteId);
      if (!componente) return { ok: false, error: "Ese componente no está." };
      await tx.insert(asignaciones).values({
        proyectoId: input.proyectoId,
        componenteId: input.componenteId,
        cantidad: input.cantidad,
      });
      return { ok: true };
    });
  } catch (error) {
    if (dbErrorInfo(error).code === "23505") {
      return { ok: false, error: "Ese componente ya está en el proyecto." };
    }
    throw error;
  }
}

export async function actualizarPlan(input: {
  proyectoId: string;
  componenteId: string;
  cantidad: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return getDb().transaction(async (tx) => {
    const proyecto = await lockProyecto(tx, input.proyectoId);
    if (!proyecto) return { ok: false, error: "Ese proyecto no está." };
    const [linea] = await tx
      .select({ id: asignaciones.id })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.proyectoId, input.proyectoId),
          eq(asignaciones.componenteId, input.componenteId),
        ),
      )
      .limit(1);
    if (!linea) return { ok: false, error: "Esa línea ya no está." };

    const saldos = await saldosDe(tx, input.proyectoId);
    const saldo = saldos.get(input.componenteId);
    const descontado = saldoAsignado(saldo?.entradas ?? 0, saldo?.salidas ?? 0);
    const valido = validarPlanificado({ cantidad: input.cantidad, descontado });
    if (!valido.ok) return { ok: false, error: valido.error };

    await tx
      .update(asignaciones)
      .set({ cantidad: input.cantidad })
      .where(eq(asignaciones.id, linea.id));
    return { ok: true };
  });
}

export async function quitarLinea(input: {
  proyectoId: string;
  componenteId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return getDb().transaction(async (tx) => {
    const proyecto = await lockProyecto(tx, input.proyectoId);
    if (!proyecto) return { ok: false, error: "Ese proyecto no está." };
    const saldos = await saldosDe(tx, input.proyectoId);
    const saldo = saldos.get(input.componenteId);
    const permitido = puedeQuitarLinea(saldoAsignado(saldo?.entradas ?? 0, saldo?.salidas ?? 0));
    if (!permitido.ok) return { ok: false, error: permitido.error };

    const deleted = await tx
      .delete(asignaciones)
      .where(
        and(
          eq(asignaciones.proyectoId, input.proyectoId),
          eq(asignaciones.componenteId, input.componenteId),
        ),
      )
      .returning({ id: asignaciones.id });
    if (deleted.length === 0) return { ok: false, error: "Esa línea ya no está." };
    return { ok: true };
  });
}

export async function descontarProyecto(
  proyectoId: string,
): Promise<{ ok: true; lineas: number } | { ok: false; error: string; faltan: FaltaStock[] }> {
  try {
    return await getDb().transaction(async (tx) => {
      const proyecto = await lockProyecto(tx, proyectoId);
      if (!proyecto) return { ok: false, error: "Ese proyecto no está.", faltan: [] };

      const filas = await tx
        .select({
          componenteId: asignaciones.componenteId,
          nombre: componentes.nombre,
          planificado: asignaciones.cantidad,
        })
        .from(asignaciones)
        .innerJoin(componentes, eq(componentes.id, asignaciones.componenteId))
        .where(eq(asignaciones.proyectoId, proyectoId));

      if (filas.length === 0) {
        return { ok: false, error: "Agregá componentes al plan antes de armar.", faltan: [] };
      }

      const ids = filas.map((fila) => fila.componenteId).sort();
      const locked = await tx
        .select({
          id: componentes.id,
          cantidad: componentes.cantidad,
          estado: componentes.estado,
        })
        .from(componentes)
        .where(inArray(componentes.id, ids))
        .orderBy(asc(componentes.id))
        .for("update");
      const stock = new Map(locked.map((row) => [row.id, row]));
      const saldos = await saldosDe(tx, proyectoId);
      const paraPlan: LineaParaDescontar[] = filas.map((fila) => {
        const saldo = saldos.get(fila.componenteId);
        return {
          componenteId: fila.componenteId,
          nombre: fila.nombre,
          planificado: fila.planificado,
          entradas: saldo?.entradas ?? 0,
          salidas: saldo?.salidas ?? 0,
          stock: stock.get(fila.componenteId)?.cantidad ?? -1,
        };
      });
      const plan = planDescuento(paraPlan);
      if (!plan.ok) return plan;

      const nota = notaConsumo(proyecto.nombre);
      for (const linea of plan.lineas) {
        const actual = stock.get(linea.componenteId);
        if (!actual) throw new ConsumoIncompleto("Un componente del plan ya no está.");
        const escrito = await escribirMovimiento(tx, {
          componenteId: linea.componenteId,
          proyectoId,
          tipo: "salida",
          cantidad: linea.cantidad,
          nota,
          cantidadActual: actual.cantidad,
          estado: actual.estado,
        });
        if (!escrito.ok) throw new ConsumoIncompleto(escrito.error);
        stock.set(linea.componenteId, {
          id: linea.componenteId,
          cantidad: escrito.posterior,
          estado: escrito.estado,
        });
      }

      return { ok: true, lineas: plan.lineas.length };
    });
  } catch (error) {
    if (error instanceof ConsumoIncompleto) {
      return { ok: false, error: error.message, faltan: error.faltan };
    }
    throw error;
  }
}

export async function devolverAlStock(input: {
  proyectoId: string;
  componenteId: string;
  cantidad: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return getDb().transaction(async (tx) => {
    const proyecto = await lockProyecto(tx, input.proyectoId);
    if (!proyecto) return { ok: false, error: "Ese proyecto no está." };

    const [linea] = await tx
      .select({ id: asignaciones.id })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.proyectoId, input.proyectoId),
          eq(asignaciones.componenteId, input.componenteId),
        ),
      )
      .limit(1);
    if (!linea) return { ok: false, error: "Ese componente no está en el proyecto." };

    const [actual] = await tx
      .select({
        id: componentes.id,
        cantidad: componentes.cantidad,
        estado: componentes.estado,
      })
      .from(componentes)
      .where(eq(componentes.id, input.componenteId))
      .limit(1)
      .for("update");
    if (!actual) return { ok: false, error: "Ese componente no está." };

    const saldos = await saldosDe(tx, input.proyectoId);
    const saldo = saldos.get(input.componenteId);
    const devolver = planDevolucion({
      descontado: saldoAsignado(saldo?.entradas ?? 0, saldo?.salidas ?? 0),
      cantidad: input.cantidad,
    });
    if (!devolver.ok) return devolver;

    const escrito = await escribirMovimiento(tx, {
      componenteId: input.componenteId,
      proyectoId: input.proyectoId,
      tipo: "entrada",
      cantidad: devolver.cantidad,
      nota: notaDevolucion(proyecto.nombre),
      cantidadActual: actual.cantidad,
      estado: actual.estado,
    });
    if (!escrito.ok) return { ok: false, error: escrito.error };
    return { ok: true };
  });
}

export async function borrarProyecto(
  proyectoId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  return getDb().transaction(async (tx) => {
    const proyecto = await lockProyecto(tx, proyectoId);
    if (!proyecto) return { ok: false, error: "Ese proyecto ya no está." };
    const saldos = await saldosDe(tx, proyectoId);
    const descontados = [...saldos.values()].map((saldo) =>
      saldoAsignado(saldo.entradas, saldo.salidas),
    );
    const permitido = puedeEliminarProyecto(descontados);
    if (!permitido.ok) return permitido;
    await tx.delete(proyectos).where(eq(proyectos.id, proyectoId));
    return { ok: true };
  });
}

async function loadProyectos(): Promise<ProyectoListItem[]> {
  "use cache: private";
  cacheTag(PROYECTOS_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const rows = await getDb()
    .select({
      id: proyectos.id,
      nombre: proyectos.nombre,
      descripcion: proyectos.descripcion,
      estado: proyectos.estado,
      lineas: sql<number>`count(${asignaciones.id})::int`,
    })
    .from(proyectos)
    .leftJoin(asignaciones, eq(asignaciones.proyectoId, proyectos.id))
    .groupBy(proyectos.id, proyectos.nombre, proyectos.descripcion, proyectos.estado)
    .orderBy(asc(proyectos.nombre), asc(proyectos.id));

  return rows.map((row) => ({
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    estado: row.estado,
    lineas: comoEntero(row.lineas) || 0,
  }));
}

async function loadProyecto(id: string): Promise<ProyectoDetalle | null> {
  "use cache: private";
  cacheTag(PROYECTOS_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const [row] = await getDb()
    .select({
      id: proyectos.id,
      nombre: proyectos.nombre,
      descripcion: proyectos.descripcion,
      notas: proyectos.notas,
      estado: proyectos.estado,
    })
    .from(proyectos)
    .where(eq(proyectos.id, id))
    .limit(1);
  return row ?? null;
}

async function loadLineas(id: string): Promise<LineaVista[]> {
  "use cache: private";
  cacheTag(PROYECTOS_TAG, COMPONENTES_TAG, MOVIMIENTOS_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const db = getDb();
  const [filas, saldos] = await Promise.all([
    db
      .select({
        id: asignaciones.id,
        componenteId: asignaciones.componenteId,
        nombre: componentes.nombre,
        categoria: componentes.categoria,
        estado: componentes.estado,
        imagenUrl: componentes.imagenUrl,
        planificado: asignaciones.cantidad,
        disponible: componentes.cantidad,
        reservado: expresionReservado(),
        precioUnitarioArs: componentes.precioUnitarioArs,
      })
      .from(asignaciones)
      .innerJoin(componentes, eq(componentes.id, asignaciones.componenteId))
      .where(eq(asignaciones.proyectoId, id))
      .orderBy(asc(componentes.nombre), asc(componentes.id)),
    saldosDe(db, id),
  ]);

  return filas.map((fila) => {
    const saldo = saldos.get(fila.componenteId);
    const { descontado, faltante } = resumenLinea({
      planificado: fila.planificado,
      entradas: saldo?.entradas ?? 0,
      salidas: saldo?.salidas ?? 0,
    });
    return {
      id: fila.id,
      componenteId: fila.componenteId,
      nombre: fila.nombre,
      categoria: fila.categoria,
      estado: fila.estado,
      imagenUrl: fila.imagenUrl,
      planificado: fila.planificado,
      descontado,
      faltante,
      disponible: fila.disponible,
      reservado: fila.reservado,
      precioUnitarioArs: fila.precioUnitarioArs,
    };
  });
}

async function loadBusqueda(q: string): Promise<ComponenteBuscable[]> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const pattern = `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  const where = or(ilike(componentes.nombre, pattern), ilike(componentes.categoria, pattern));
  return getDb()
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      categoria: componentes.categoria,
      estado: componentes.estado,
      imagenUrl: componentes.imagenUrl,
      disponible: componentes.cantidad,
    })
    .from(componentes)
    .where(where)
    .orderBy(asc(componentes.nombre), asc(componentes.id))
    .limit(BUSQUEDA_TOPE);
}

async function loadUsos(componenteId: string): Promise<UsoEnProyecto[]> {
  "use cache: private";
  cacheTag(PROYECTOS_TAG, COMPONENTES_TAG, MOVIMIENTOS_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const db = getDb();
  const [filas, saldos] = await Promise.all([
    db
      .select({
        id: proyectos.id,
        nombre: proyectos.nombre,
        estado: proyectos.estado,
        planificado: asignaciones.cantidad,
      })
      .from(asignaciones)
      .innerJoin(proyectos, eq(proyectos.id, asignaciones.proyectoId))
      .where(eq(asignaciones.componenteId, componenteId))
      .orderBy(asc(proyectos.nombre), asc(proyectos.id)),
    saldosPorComponente(db, componenteId),
  ]);

  return filas.map((fila) => {
    const saldo = saldos.get(fila.id);
    const { descontado, faltante } = resumenLinea({
      planificado: fila.planificado,
      entradas: saldo?.entradas ?? 0,
      salidas: saldo?.salidas ?? 0,
    });
    return {
      id: fila.id,
      nombre: fila.nombre,
      estado: fila.estado,
      planificado: fila.planificado,
      descontado,
      faltante,
    };
  });
}

async function loadOpciones(): Promise<ProyectoOpcion[]> {
  "use cache: private";
  cacheTag(PROYECTOS_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  return getDb()
    .select({ id: proyectos.id, nombre: proyectos.nombre })
    .from(proyectos)
    .orderBy(asc(proyectos.nombre), asc(proyectos.id));
}

async function lockProyecto(tx: Tx, id: string) {
  const [row] = await tx
    .select({ id: proyectos.id, nombre: proyectos.nombre })
    .from(proyectos)
    .where(eq(proyectos.id, id))
    .limit(1)
    .for("update");
  return row ?? null;
}

async function componenteExiste(tx: Tx, id: string) {
  const [row] = await tx
    .select({ id: componentes.id })
    .from(componentes)
    .where(eq(componentes.id, id))
    .limit(1);
  return row ?? null;
}

async function saldosDe(db: Querier, proyectoId: string) {
  const rows = await db
    .select({
      componenteId: movimientos.componenteId,
      entradas: sql<number>`coalesce(sum(case when ${movimientos.tipo} = 'entrada' then ${movimientos.cantidad} else 0 end), 0)::int`,
      salidas: sql<number>`coalesce(sum(case when ${movimientos.tipo} = 'salida' then ${movimientos.cantidad} else 0 end), 0)::int`,
    })
    .from(movimientos)
    .where(eq(movimientos.proyectoId, proyectoId))
    .groupBy(movimientos.componenteId);

  return new Map(
    rows.map((row) => [
      row.componenteId,
      { entradas: comoEntero(row.entradas), salidas: comoEntero(row.salidas) },
    ]),
  );
}

async function saldosPorComponente(db: Querier, componenteId: string) {
  const rows = await db
    .select({
      proyectoId: movimientos.proyectoId,
      entradas: sql<number>`coalesce(sum(case when ${movimientos.tipo} = 'entrada' then ${movimientos.cantidad} else 0 end), 0)::int`,
      salidas: sql<number>`coalesce(sum(case when ${movimientos.tipo} = 'salida' then ${movimientos.cantidad} else 0 end), 0)::int`,
    })
    .from(movimientos)
    .where(and(eq(movimientos.componenteId, componenteId), isNotNull(movimientos.proyectoId)))
    .groupBy(movimientos.proyectoId);

  const map = new Map<string, { entradas: number; salidas: number }>();
  for (const row of rows) {
    if (!row.proyectoId) continue;
    map.set(row.proyectoId, {
      entradas: comoEntero(row.entradas),
      salidas: comoEntero(row.salidas),
    });
  }
  return map;
}

async function escribirMovimiento(
  tx: Tx,
  input: {
    componenteId: string;
    proyectoId: string;
    tipo: "entrada" | "salida";
    cantidad: number;
    nota: string;
    cantidadActual: number;
    estado: EstadoComponente;
  },
): Promise<
  | { ok: true; posterior: number; estado: EstadoComponente }
  | { ok: false; error: string }
> {
  const calculo = calcularMovimiento({
    tipo: input.tipo,
    modoAjuste: "absoluto",
    cantidad: input.cantidad,
    cantidadActual: input.cantidadActual,
    estado: input.estado,
  });
  if (!calculo.ok) return calculo;

  await tx
    .update(componentes)
    .set({ cantidad: calculo.cantidadPosterior, estado: calculo.estado })
    .where(eq(componentes.id, input.componenteId));

  await tx.insert(movimientos).values({
    componenteId: input.componenteId,
    proyectoId: input.proyectoId,
    tipo: calculo.tipo,
    cantidad: calculo.cantidad,
    cantidadAnterior: calculo.cantidadAnterior,
    cantidadPosterior: calculo.cantidadPosterior,
    nota: input.nota,
  });

  return { ok: true, posterior: calculo.cantidadPosterior, estado: calculo.estado };
}

function comoEntero(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value);
  return Number.NaN;
}

export function dbErrorInfo(error: unknown): { code?: string; constraint?: string } {
  if (!error || typeof error !== "object") return {};
  const record = error as { code?: unknown; constraint?: unknown; cause?: unknown };
  const code = typeof record.code === "string" ? record.code : undefined;
  const constraint = typeof record.constraint === "string" ? record.constraint : undefined;
  if (code || constraint) return { code, constraint };
  if ("cause" in record) return dbErrorInfo(record.cause);
  return {};
}
