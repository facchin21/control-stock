import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { componentes, impresoras, mantenimientos } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import type { TipoMantenimiento } from "@/lib/mantenimiento";
import { IMPRESION_TAG } from "@/lib/tags";

const VIDA = { stale: 30, revalidate: 30, expire: 60 };

export type ImpresoraItem = {
  id: string;
  nombre: string;
  modelo: string | null;
  notas: string | null;
};

export type MantenimientoItem = {
  id: string;
  tipo: TipoMantenimiento;
  hechoEn: string;
  proximoEn: string | null;
  notas: string | null;
  impresora: string | null;
  herramienta: string | null;
};

export async function cargarMantenimiento(): Promise<{
  impresoras: ImpresoraItem[];
  registros: MantenimientoItem[];
  herramientas: { id: string; nombre: string }[];
}> {
  await requireUser();
  return load();
}

export async function crearImpresora(input: {
  nombre: string;
  modelo: string | null;
  notas: string | null;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireUser();
  const [row] = await getDb()
    .insert(impresoras)
    .values(input)
    .returning({ id: impresoras.id });
  if (!row) return { ok: false, error: "No se pudo guardar la impresora." };
  return { ok: true, id: row.id };
}

export async function registrarMantenimiento(input: {
  tipo: TipoMantenimiento;
  impresoraId: string | null;
  componenteId: string | null;
  notas: string | null;
  proximoEn: Date | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  await getDb().insert(mantenimientos).values({
    tipo: input.tipo,
    impresoraId: input.impresoraId,
    componenteId: input.componenteId,
    notas: input.notas,
    proximoEn: input.proximoEn,
  });
  return { ok: true };
}

async function load() {
  "use cache: private";
  cacheTag(IMPRESION_TAG);
  cacheLife(VIDA);
  const db = getDb();
  const [maquinas, registros, herramientas] = await Promise.all([
    db
      .select({
        id: impresoras.id,
        nombre: impresoras.nombre,
        modelo: impresoras.modelo,
        notas: impresoras.notas,
      })
      .from(impresoras)
      .orderBy(asc(impresoras.nombre)),
    db
      .select({
        id: mantenimientos.id,
        tipo: mantenimientos.tipo,
        hechoEn: mantenimientos.hechoEn,
        proximoEn: mantenimientos.proximoEn,
        notas: mantenimientos.notas,
        impresora: impresoras.nombre,
        herramienta: componentes.nombre,
      })
      .from(mantenimientos)
      .leftJoin(impresoras, eq(impresoras.id, mantenimientos.impresoraId))
      .leftJoin(componentes, eq(componentes.id, mantenimientos.componenteId))
      .orderBy(desc(mantenimientos.hechoEn))
      .limit(40),
    db
      .select({ id: componentes.id, nombre: componentes.nombre })
      .from(componentes)
      .where(eq(componentes.categoria, "herramienta"))
      .orderBy(asc(componentes.nombre))
      .limit(40),
  ]);
  return {
    impresoras: maquinas,
    herramientas,
    registros: registros.flatMap((fila) => {
      if (!esTipo(fila.tipo)) return [];
      return [{
        id: fila.id,
        tipo: fila.tipo,
        hechoEn: fila.hechoEn.toISOString(),
        proximoEn: fila.proximoEn ? fila.proximoEn.toISOString() : null,
        notas: fila.notas,
        impresora: fila.impresora,
        herramienta: fila.herramienta,
      }];
    }),
  };
}

function esTipo(value: string): value is TipoMantenimiento {
  return (
    value === "limpieza" ||
    value === "nozzle" ||
    value === "lubricacion" ||
    value === "reparacion" ||
    value === "firmware" ||
    value === "otro"
  );
}
