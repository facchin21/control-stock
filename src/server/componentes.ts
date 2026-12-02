import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq, exists, ilike, or, sql, type SQL } from "drizzle-orm";
import { condicionReposicion } from "@/server/reposicion";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { asignaciones, compartimentos, componentes, proyectos, ubicacionesComponente } from "@/db/schema";
import type { UbicacionVisible } from "@/lib/almacenes";
import { isEstadoComponente, type EstadoComponente } from "@/lib/estados";
import { clampPage, pageNumber } from "@/lib/search";
import { ALMACENES_TAG, COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { expresionReservado } from "@/server/reservas";
import { isUuid } from "@/lib/validators";
import { mapaUbicaciones } from "@/server/almacenes";

export { COMPONENTES_TAG };
export const PAGE_SIZE = 50;

export type ComponenteListItem = {
  id: string;
  nombre: string;
  categoria: string;
  descripcion: string | null;
  cantidad: number;
  stockMinimo: number;
  precioUnitarioArs: string | null;
  vendedor: string | null;
  url: string | null;
  imagenUrl: string | null;
  datasheetUrl: string | null;
  encapsulado: string | null;
  sku: string | null;
  estado: EstadoComponente;
  reservado: number;
  proyectos: { id: string; nombre: string }[];
  ubicaciones: UbicacionVisible[];
};

export type ComponenteDetalle = Omit<ComponenteListItem, "proyectos" | "ubicaciones">;

type ListFilters = {
  q?: string;
  categoria?: string;
  estado?: string;
  bajo?: string;
  libre?: string;
  pagina?: string;
  almacen?: string;
  ubicacion?: string;
};

type NormalizedFilters = {
  q: string;
  categoria: string;
  estado: EstadoComponente | "";
  bajo: boolean;
  sinLibre: boolean;
  requestedPage: number;
  almacen: string;
  sinUbicar: boolean;
};

export async function listComponentes(filters: ListFilters): Promise<{
  items: ComponenteListItem[];
  total: number;
  matched: number;
  page: number;
  pageSize: number;
  categorias: string[];
}> {
  await requireUser();
  return loadComponentes(normalize(filters));
}

async function loadComponentes(filters: NormalizedFilters) {
  "use cache: private";
  cacheTag(COMPONENTES_TAG, PROYECTOS_TAG, ALMACENES_TAG, MOVIMIENTOS_TAG);
  // 30s en el cliente: volver al mismo listado no dispara otra función.
  // No se guarda en una caché compartida de Vercel (eso sería de pago).
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const db = getDb();
  const where = listWhere(db, filters);
  const counts = db
    .select({
      total: sql<number>`count(*)::int`,
      matched: where ? sql<number>`count(*) filter (where ${where})::int` : sql<number>`count(*)::int`,
    })
    .from(componentes);
  const categorias = db
    .selectDistinct({ categoria: componentes.categoria })
    .from(componentes)
    .orderBy(asc(componentes.categoria));
  const firstPage = selectPage(db, where, (filters.requestedPage - 1) * PAGE_SIZE);

  const [countRows, categoryRows, pageRows] = await Promise.all([counts, categorias, firstPage]);
  const total = Number(countRows[0]?.total ?? 0);
  const matched = Number(countRows[0]?.matched ?? 0);
  const page = clampPage(filters.requestedPage, matched, PAGE_SIZE);
  const rows =
    page === filters.requestedPage || matched === 0
      ? pageRows
      : await selectPage(db, where, (page - 1) * PAGE_SIZE);

  return {
    items: await conUbicaciones(groupRows(rows)),
    total,
    matched,
    page,
    pageSize: PAGE_SIZE,
    categorias: categoryRows.map((row) => row.categoria),
  };
}

export async function listCategorias(): Promise<string[]> {
  await requireUser();
  return loadCategorias();
}

async function loadCategorias(): Promise<string[]> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const rows = await getDb()
    .selectDistinct({ categoria: componentes.categoria })
    .from(componentes)
    .orderBy(asc(componentes.categoria));
  return rows.map((row) => row.categoria);
}

export async function getComponente(id: string): Promise<ComponenteDetalle | null> {
  await requireUser();
  if (!isUuid(id)) return null;
  return loadComponente(id);
}

async function loadComponente(id: string): Promise<ComponenteDetalle | null> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG, PROYECTOS_TAG, MOVIMIENTOS_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const [row] = await getDb()
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      categoria: componentes.categoria,
      descripcion: componentes.descripcion,
      cantidad: componentes.cantidad,
      stockMinimo: componentes.stockMinimo,
      precioUnitarioArs: componentes.precioUnitarioArs,
      vendedor: componentes.vendedor,
      url: componentes.url,
      imagenUrl: componentes.imagenUrl,
      datasheetUrl: componentes.datasheetUrl,
      encapsulado: componentes.encapsulado,
      sku: componentes.sku,
      estado: componentes.estado,
      reservado: expresionReservado(),
    })
    .from(componentes)
    .where(eq(componentes.id, id))
    .limit(1);
  return row ?? null;
}

function normalize(filters: ListFilters): NormalizedFilters {
  const estado = filters.estado && isEstadoComponente(filters.estado) ? filters.estado : "";
  return {
    q: filters.q?.trim() ?? "",
    categoria: filters.categoria?.trim() ?? "",
    estado,
    bajo: filters.bajo === "1",
    sinLibre: filters.libre === "0",
    requestedPage: pageNumber(filters.pagina?.trim() ?? ""),
    almacen: filters.almacen && isUuid(filters.almacen) ? filters.almacen : "",
    sinUbicar: filters.ubicacion === "sin",
  };
}

function listWhere(
  db: ReturnType<typeof getDb>,
  filters: NormalizedFilters,
): SQL | undefined {
  const conditions: SQL[] = [];
  if (filters.q) {
    const pattern = `%${filters.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const search = or(
      ilike(componentes.nombre, pattern),
      ilike(componentes.vendedor, pattern),
      ilike(componentes.descripcion, pattern),
      exists(
        db
          .select({ id: asignaciones.id })
          .from(asignaciones)
          .innerJoin(proyectos, eq(proyectos.id, asignaciones.proyectoId))
          .where(
            and(eq(asignaciones.componenteId, componentes.id), ilike(proyectos.nombre, pattern)),
          ),
      ),
    );
    if (search) conditions.push(search);
  }
  if (filters.categoria) conditions.push(eq(componentes.categoria, filters.categoria));
  if (filters.estado) conditions.push(eq(componentes.estado, filters.estado));
  if (filters.almacen) {
    conditions.push(
      exists(
        db
          .select({ id: ubicacionesComponente.componenteId })
          .from(ubicacionesComponente)
          .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
          .where(
            and(
              eq(ubicacionesComponente.componenteId, componentes.id),
              eq(compartimentos.almacenId, filters.almacen),
            ),
          ),
      ),
    );
  }
  if (filters.sinUbicar) {
    conditions.push(sql`${componentes.cantidad} > coalesce((
      select sum(${ubicacionesComponente.cantidad})::int
      from ${ubicacionesComponente}
      where ${ubicacionesComponente.componenteId} = ${componentes.id}
    ), 0)`);
  }
  if (filters.bajo) {
    const bajo = condicionReposicion();
    if (bajo) conditions.push(bajo);
  }
  if (filters.sinLibre) {
    const reservado = expresionReservado();
    conditions.push(sql`${componentes.estado} <> 'descartado'`);
    conditions.push(sql`${reservado} > 0`);
    conditions.push(sql`${componentes.cantidad} <= ${reservado}`);
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}

async function conUbicaciones(items: ComponenteListItem[]): Promise<ComponenteListItem[]> {
  const mapa = await mapaUbicaciones(items.map((item) => item.id));
  return items.map((item) => ({ ...item, ubicaciones: mapa.get(item.id) ?? [] }));
}

function selectPage(db: ReturnType<typeof getDb>, where: SQL | undefined, offset: number) {
  const pagina = db
    .select({ id: componentes.id })
    .from(componentes)
    .where(where)
    .orderBy(asc(componentes.nombre), asc(componentes.id))
    .limit(PAGE_SIZE)
    .offset(offset)
    .as("pagina");

  return db
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      categoria: componentes.categoria,
      descripcion: componentes.descripcion,
      cantidad: componentes.cantidad,
      stockMinimo: componentes.stockMinimo,
      precioUnitarioArs: componentes.precioUnitarioArs,
      vendedor: componentes.vendedor,
      url: componentes.url,
      imagenUrl: componentes.imagenUrl,
      datasheetUrl: componentes.datasheetUrl,
      encapsulado: componentes.encapsulado,
      sku: componentes.sku,
      estado: componentes.estado,
      reservado: expresionReservado(),
      proyectoId: proyectos.id,
      proyectoNombre: proyectos.nombre,
    })
    .from(pagina)
    .innerJoin(componentes, eq(componentes.id, pagina.id))
    .leftJoin(asignaciones, eq(asignaciones.componenteId, componentes.id))
    .leftJoin(proyectos, eq(proyectos.id, asignaciones.proyectoId))
    .orderBy(asc(componentes.nombre), asc(componentes.id), asc(proyectos.nombre));
}

function groupRows(
  rows: Array<ComponenteDetalle & { proyectoId: string | null; proyectoNombre: string | null }>,
): ComponenteListItem[] {
  const grouped = new Map<string, ComponenteListItem>();
  for (const row of rows) {
    const current = grouped.get(row.id);
    const proyecto =
      row.proyectoId && row.proyectoNombre ? { id: row.proyectoId, nombre: row.proyectoNombre } : null;
    if (!current) {
      grouped.set(row.id, {
        id: row.id,
        nombre: row.nombre,
        categoria: row.categoria,
        descripcion: row.descripcion,
        cantidad: row.cantidad,
        stockMinimo: row.stockMinimo,
        precioUnitarioArs: row.precioUnitarioArs,
        vendedor: row.vendedor,
        url: row.url,
        imagenUrl: row.imagenUrl,
        datasheetUrl: row.datasheetUrl,
        encapsulado: row.encapsulado,
        sku: row.sku,
        estado: row.estado,
        reservado: row.reservado,
        proyectos: proyecto ? [proyecto] : [],
        ubicaciones: [],
      });
      continue;
    }
    if (proyecto && !current.proyectos.some((item) => item.id === proyecto.id)) {
      current.proyectos.push(proyecto);
    }
  }
  return [...grouped.values()];
}
