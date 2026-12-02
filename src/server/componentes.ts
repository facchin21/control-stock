import "server-only";
import { and, asc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { asignaciones, componentes, proyectos } from "@/db/schema";
import { isEstadoComponente, type EstadoComponente } from "@/lib/estados";
import { isUuid } from "@/lib/validators";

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
  estado: EstadoComponente;
  proyectos: string[];
};

type ListFilters = {
  q?: string;
  categoria?: string;
  estado?: string;
};

export async function listComponentes(filters: ListFilters): Promise<{
  items: ComponenteListItem[];
  total: number;
  categorias: string[];
}> {
  await requireUser();
  const db = getDb();
  const q = filters.q?.trim() ?? "";
  const categoria = filters.categoria?.trim() ?? "";
  const estado = filters.estado && isEstadoComponente(filters.estado) ? filters.estado : "";
  const conditions: SQL[] = [];

  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const search = or(
      ilike(componentes.nombre, pattern),
      ilike(componentes.vendedor, pattern),
      ilike(componentes.descripcion, pattern),
      ilike(proyectos.nombre, pattern),
    );
    if (search) conditions.push(search);
  }
  if (categoria) conditions.push(eq(componentes.categoria, categoria));
  if (estado) conditions.push(eq(componentes.estado, estado));

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [rows, categoryRows, totalRows] = await Promise.all([
    db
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
        estado: componentes.estado,
        proyectoNombre: proyectos.nombre,
      })
      .from(componentes)
      .leftJoin(asignaciones, eq(asignaciones.componenteId, componentes.id))
      .leftJoin(proyectos, eq(proyectos.id, asignaciones.proyectoId))
      .where(where)
      .orderBy(asc(componentes.nombre), asc(proyectos.nombre)),
    db
      .selectDistinct({ categoria: componentes.categoria })
      .from(componentes)
      .orderBy(asc(componentes.categoria)),
    db.select({ total: sql<number>`count(*)::int` }).from(componentes),
  ]);

  return {
    items: groupRows(rows),
    total: Number(totalRows[0]?.total ?? 0),
    categorias: categoryRows.map((row) => row.categoria),
  };
}

export async function listCategorias(): Promise<string[]> {
  await requireUser();
  const rows = await getDb()
    .selectDistinct({ categoria: componentes.categoria })
    .from(componentes)
    .orderBy(asc(componentes.categoria));
  return rows.map((row) => row.categoria);
}

export async function getComponente(id: string) {
  await requireUser();
  if (!isUuid(id)) return null;
  const [row] = await getDb().select().from(componentes).where(eq(componentes.id, id)).limit(1);
  return row ?? null;
}

function groupRows(
  rows: Array<{
    id: string;
    nombre: string;
    categoria: string;
    descripcion: string | null;
    cantidad: number;
    stockMinimo: number;
    precioUnitarioArs: string | null;
    vendedor: string | null;
    url: string | null;
    estado: EstadoComponente;
    proyectoNombre: string | null;
  }>,
): ComponenteListItem[] {
  const grouped = new Map<string, ComponenteListItem>();
  for (const row of rows) {
    const current = grouped.get(row.id);
    if (!current) {
      const { proyectoNombre, ...item } = row;
      grouped.set(row.id, { ...item, proyectos: proyectoNombre ? [proyectoNombre] : [] });
      continue;
    }
    if (row.proyectoNombre && !current.proyectos.includes(row.proyectoNombre)) {
      current.proyectos.push(row.proyectoNombre);
    }
  }
  return [...grouped.values()];
}
