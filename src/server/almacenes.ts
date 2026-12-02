import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { almacenes, compartimentos, componentes, ubicacionesComponente } from "@/db/schema";
import {
  balanceUbicacion,
  codigoAlmacen,
  codigoUbicacion,
  fijarCantidad,
  hrefAlmacen,
  MAX_COMPARTIMENTOS,
  moverCantidad,
  normalizarLineas,
  type AlmacenInput,
  type BalanceUbicacion,
  type CodigoParseado,
  type LineaUbicacion,
  type UbicacionVisible,
} from "@/lib/almacenes";
import { requireUser } from "@/lib/auth";
import { ALMACENES_TAG, COMPONENTES_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";

export type ContadoresAlmacen = {
  tuppers: number;
  compartimentos: number;
  ubicados: number;
  sinUbicar: number;
};

export type AlmacenListItem = {
  id: string;
  numero: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  color: string | null;
  fotoUrl: string | null;
  compartimentos: number;
  componentes: number;
};

export type AlmacenBreve = {
  id: string;
  codigo: string;
  nombre: string;
};

export type ComponenteOpcion = {
  id: string;
  nombre: string;
  cantidad: number;
};

export type DestinoCompartimento = {
  id: string;
  almacenId: string;
  numeroAlmacen: number;
  numero: number;
  codigo: string;
  etiqueta: string | null;
  nombreAlmacen: string;
};

export type ContenidoCompartimento = {
  componenteId: string;
  nombre: string;
  cantidad: number;
  stock: number;
  ubicadoTotal: number;
};

export type CompartimentoDetalle = {
  id: string;
  numero: number;
  etiqueta: string | null;
  componentes: ContenidoCompartimento[];
};

export type AlmacenDetalle = {
  id: string;
  numero: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  color: string | null;
  fotoUrl: string | null;
  compartimentos: CompartimentoDetalle[];
  vacio: boolean;
};

export type ResultadoUbicacion =
  | { ok: true; balance: BalanceUbicacion }
  | { ok: false; error: string };

const VIDA = { stale: 30, revalidate: 30, expire: 60 };

export async function resumenAlmacenes(): Promise<{
  contadores: ContadoresAlmacen;
  almacenes: AlmacenListItem[];
}> {
  await requireUser();
  return loadResumen();
}

async function loadResumen() {
  "use cache: private";
  cacheTag(ALMACENES_TAG, COMPONENTES_TAG);
  cacheLife(VIDA);

  const db = getDb();
  const [tuppers, espacios, ubicados, sinUbicar, lista] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(almacenes),
    db.select({ n: sql<number>`count(*)::int` }).from(compartimentos),
    db
      .select({ n: sql<number>`count(distinct ${ubicacionesComponente.componenteId})::int` })
      .from(ubicacionesComponente),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(componentes)
      .where(sql`${componentes.cantidad} > coalesce((
        select sum(${ubicacionesComponente.cantidad})::int
        from ${ubicacionesComponente}
        where ${ubicacionesComponente.componenteId} = ${componentes.id}
      ), 0)`),
    db
      .select({
        id: almacenes.id,
        numero: almacenes.numero,
        nombre: almacenes.nombre,
        descripcion: almacenes.descripcion,
        color: almacenes.color,
        fotoUrl: almacenes.fotoUrl,
        compartimentos: sql<number>`count(distinct ${compartimentos.id})::int`,
        componentes: sql<number>`count(distinct ${ubicacionesComponente.componenteId})::int`,
      })
      .from(almacenes)
      .leftJoin(compartimentos, eq(compartimentos.almacenId, almacenes.id))
      .leftJoin(ubicacionesComponente, eq(ubicacionesComponente.compartimentoId, compartimentos.id))
      .groupBy(
        almacenes.id,
        almacenes.numero,
        almacenes.nombre,
        almacenes.descripcion,
        almacenes.color,
        almacenes.fotoUrl,
      )
      .orderBy(asc(almacenes.numero)),
  ]);

  return {
    contadores: {
      tuppers: Number(tuppers[0]?.n ?? 0),
      compartimentos: Number(espacios[0]?.n ?? 0),
      ubicados: Number(ubicados[0]?.n ?? 0),
      sinUbicar: Number(sinUbicar[0]?.n ?? 0),
    },
    almacenes: lista.map((fila) => ({
      id: fila.id,
      numero: fila.numero,
      codigo: codigoAlmacen(fila.numero),
      nombre: fila.nombre,
      descripcion: fila.descripcion,
      color: fila.color,
      fotoUrl: fila.fotoUrl,
      compartimentos: Number(fila.compartimentos ?? 0),
      componentes: Number(fila.componentes ?? 0),
    })),
  };
}

export async function listAlmacenesBreve(): Promise<AlmacenBreve[]> {
  await requireUser();
  return loadAlmacenesBreve();
}

async function loadAlmacenesBreve(): Promise<AlmacenBreve[]> {
  "use cache: private";
  cacheTag(ALMACENES_TAG);
  cacheLife(VIDA);

  const filas = await getDb()
    .select({ id: almacenes.id, numero: almacenes.numero, nombre: almacenes.nombre })
    .from(almacenes)
    .orderBy(asc(almacenes.numero));
  return filas.map((fila) => ({
    id: fila.id,
    codigo: codigoAlmacen(fila.numero),
    nombre: fila.nombre,
  }));
}

export async function getAlmacen(id: string): Promise<AlmacenDetalle | null> {
  await requireUser();
  if (!isUuid(id)) return null;
  return loadAlmacen(id);
}

async function loadAlmacen(id: string): Promise<AlmacenDetalle | null> {
  "use cache: private";
  cacheTag(ALMACENES_TAG, COMPONENTES_TAG);
  cacheLife(VIDA);

  const db = getDb();
  const [almacen] = await db
    .select({
      id: almacenes.id,
      numero: almacenes.numero,
      nombre: almacenes.nombre,
      descripcion: almacenes.descripcion,
      color: almacenes.color,
      fotoUrl: almacenes.fotoUrl,
    })
    .from(almacenes)
    .where(eq(almacenes.id, id))
    .limit(1);
  if (!almacen) return null;

  const espacios = await db
    .select({
      id: compartimentos.id,
      numero: compartimentos.numero,
      etiqueta: compartimentos.etiqueta,
    })
    .from(compartimentos)
    .where(eq(compartimentos.almacenId, id))
    .orderBy(asc(compartimentos.numero));

  const contenidos = await db
    .select({
      compartimentoId: ubicacionesComponente.compartimentoId,
      componenteId: componentes.id,
      nombre: componentes.nombre,
      cantidad: ubicacionesComponente.cantidad,
      stock: componentes.cantidad,
    })
    .from(ubicacionesComponente)
    .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
    .innerJoin(componentes, eq(componentes.id, ubicacionesComponente.componenteId))
    .where(eq(compartimentos.almacenId, id))
    .orderBy(asc(componentes.nombre));

  const ids = [...new Set(contenidos.map((fila) => fila.componenteId))];
  const totales = new Map<string, number>();
  if (ids.length > 0) {
    const sumas = await db
      .select({
        componenteId: ubicacionesComponente.componenteId,
        ubicado: sql<number>`coalesce(sum(${ubicacionesComponente.cantidad}), 0)::int`,
      })
      .from(ubicacionesComponente)
      .where(inArray(ubicacionesComponente.componenteId, ids))
      .groupBy(ubicacionesComponente.componenteId);
    for (const suma of sumas) totales.set(suma.componenteId, Number(suma.ubicado ?? 0));
  }

  const porCompartimento = new Map<string, ContenidoCompartimento[]>();
  for (const fila of contenidos) {
    const lista = porCompartimento.get(fila.compartimentoId) ?? [];
    lista.push({
      componenteId: fila.componenteId,
      nombre: fila.nombre,
      cantidad: fila.cantidad,
      stock: fila.stock,
      ubicadoTotal: totales.get(fila.componenteId) ?? fila.cantidad,
    });
    porCompartimento.set(fila.compartimentoId, lista);
  }

  return {
    id: almacen.id,
    numero: almacen.numero,
    codigo: codigoAlmacen(almacen.numero),
    nombre: almacen.nombre,
    descripcion: almacen.descripcion,
    color: almacen.color,
    fotoUrl: almacen.fotoUrl,
    vacio: contenidos.length === 0,
    compartimentos: espacios.map((espacio) => ({
      id: espacio.id,
      numero: espacio.numero,
      etiqueta: espacio.etiqueta,
      componentes: porCompartimento.get(espacio.id) ?? [],
    })),
  };
}

export async function lineasDeComponente(id: string): Promise<UbicacionVisible[]> {
  await requireUser();
  if (!isUuid(id)) return [];
  return loadLineas(id);
}

async function loadLineas(id: string): Promise<UbicacionVisible[]> {
  "use cache: private";
  cacheTag(ALMACENES_TAG, COMPONENTES_TAG);
  cacheLife(VIDA);
  const mapa = await mapaUbicaciones([id]);
  return mapa.get(id) ?? [];
}

export async function mapaUbicaciones(ids: string[]): Promise<Map<string, UbicacionVisible[]>> {
  const mapa = new Map<string, UbicacionVisible[]>();
  if (ids.length === 0) return mapa;
  const filas = await getDb()
    .select({
      componenteId: ubicacionesComponente.componenteId,
      compartimentoId: compartimentos.id,
      almacenId: almacenes.id,
      numeroAlmacen: almacenes.numero,
      numeroCompartimento: compartimentos.numero,
      etiqueta: compartimentos.etiqueta,
      cantidad: ubicacionesComponente.cantidad,
    })
    .from(ubicacionesComponente)
    .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
    .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId))
    .where(inArray(ubicacionesComponente.componenteId, ids))
    .orderBy(asc(almacenes.numero), asc(compartimentos.numero));

  for (const fila of filas) {
    const lista = mapa.get(fila.componenteId) ?? [];
    lista.push({
      compartimentoId: fila.compartimentoId,
      almacenId: fila.almacenId,
      numeroCompartimento: fila.numeroCompartimento,
      codigo: codigoUbicacion(fila.numeroAlmacen, fila.numeroCompartimento),
      cantidad: fila.cantidad,
      etiqueta: fila.etiqueta,
    });
    mapa.set(fila.componenteId, lista);
  }
  return mapa;
}

export async function listDestinos(): Promise<DestinoCompartimento[]> {
  await requireUser();
  return loadDestinos();
}

async function loadDestinos(): Promise<DestinoCompartimento[]> {
  "use cache: private";
  cacheTag(ALMACENES_TAG);
  cacheLife(VIDA);

  const filas = await getDb()
    .select({
      id: compartimentos.id,
      almacenId: almacenes.id,
      numeroAlmacen: almacenes.numero,
      numero: compartimentos.numero,
      etiqueta: compartimentos.etiqueta,
      nombreAlmacen: almacenes.nombre,
    })
    .from(compartimentos)
    .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId))
    .orderBy(asc(almacenes.numero), asc(compartimentos.numero));

  return filas.map((fila) => ({
    id: fila.id,
    almacenId: fila.almacenId,
    numeroAlmacen: fila.numeroAlmacen,
    numero: fila.numero,
    codigo: codigoUbicacion(fila.numeroAlmacen, fila.numero),
    etiqueta: fila.etiqueta,
    nombreAlmacen: fila.nombreAlmacen,
  }));
}

export async function listComponentesParaUbicar(): Promise<ComponenteOpcion[]> {
  await requireUser();
  return loadComponentesParaUbicar();
}

async function loadComponentesParaUbicar(): Promise<ComponenteOpcion[]> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife(VIDA);
  return getDb()
    .select({ id: componentes.id, nombre: componentes.nombre, cantidad: componentes.cantidad })
    .from(componentes)
    .orderBy(asc(componentes.nombre), asc(componentes.id));
}

export async function proximoNumeroAlmacen(): Promise<number> {
  await requireUser();
  const db = getDb();
  try {
    const resultado = await db.execute<{ last_value: number | string; is_called: boolean }>(sql`
      select last_value, is_called from almacenes_numero_seq
    `);
    const fila = resultado.rows[0];
    const ultimo = Number(fila?.last_value);
    if (Number.isInteger(ultimo) && ultimo > 0) {
      return fila?.is_called ? ultimo + 1 : ultimo;
    }
  } catch (error) {
    console.error("No se pudo leer el próximo número de almacén", codigoError(error) ?? "sin-codigo");
  }
  const [maximo] = await db
    .select({ n: sql<number>`coalesce(max(${almacenes.numero}), 0)::int` })
    .from(almacenes);
  return Number(maximo?.n ?? 0) + 1;
}

export async function destinoDeCodigo(codigo: CodigoParseado): Promise<string | null> {
  await requireUser();
  const [almacen] = await getDb()
    .select({ id: almacenes.id })
    .from(almacenes)
    .where(eq(almacenes.numero, codigo.numero))
    .limit(1);
  if (!almacen) return null;
  return hrefAlmacen(almacen.id, codigo.compartimento);
}

export async function numerosDeAlmacen(id: string): Promise<number[] | null> {
  const db = getDb();
  const [almacen] = await db.select({ id: almacenes.id }).from(almacenes).where(eq(almacenes.id, id)).limit(1);
  if (!almacen) return null;
  const filas = await db
    .select({ numero: compartimentos.numero })
    .from(compartimentos)
    .where(eq(compartimentos.almacenId, id))
    .orderBy(asc(compartimentos.numero));
  return filas.map((fila) => fila.numero);
}

export async function lugarDeCompartimento(
  id: string,
): Promise<{ almacenId: string; numero: number } | null> {
  if (!isUuid(id)) return null;
  const [fila] = await getDb()
    .select({ almacenId: compartimentos.almacenId, numero: compartimentos.numero })
    .from(compartimentos)
    .where(eq(compartimentos.id, id))
    .limit(1);
  return fila ?? null;
}

export async function crearAlmacen(
  input: AlmacenInput,
  cantidadCompartimentos: number,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (
    !Number.isInteger(cantidadCompartimentos) ||
    cantidadCompartimentos < 1 ||
    cantidadCompartimentos > MAX_COMPARTIMENTOS
  ) {
    return { ok: false, error: "La cantidad de compartimentos no es válida." };
  }
  try {
    const id = await getDb().transaction(async (tx) => {
      const [creado] = await tx
        .insert(almacenes)
        .values({
          nombre: input.nombre,
          descripcion: input.descripcion,
          color: input.color,
          fotoUrl: input.fotoUrl,
        })
        .returning({ id: almacenes.id });
      if (!creado) throw new Error("sin-id");
      await tx.insert(compartimentos).values(
        Array.from({ length: cantidadCompartimentos }, (_, index) => ({
          almacenId: creado.id,
          numero: index + 1,
        })),
      );
      return creado.id;
    });
    return { ok: true, id };
  } catch (error) {
    console.error("No se pudo crear el almacén", codigoError(error) ?? "sin-codigo");
    return { ok: false, error: "No se pudo crear el almacén." };
  }
}

export async function actualizarAlmacen(
  id: string,
  input: AlmacenInput,
  etiquetas: { numero: number; etiqueta: string | null }[],
  agregar: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isInteger(agregar) || agregar < 0) {
    return { ok: false, error: "La cantidad de compartimentos no es válida." };
  }
  try {
    return await getDb().transaction(async (tx) => {
      const [existente] = await tx
        .select({ id: almacenes.id })
        .from(almacenes)
        .where(eq(almacenes.id, id))
        .limit(1);
      if (!existente) return { ok: false, error: "Ese almacén ya no está." };

      const [conteo] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(compartimentos)
        .where(eq(compartimentos.almacenId, id));
      if (Number(conteo?.n ?? 0) + agregar > MAX_COMPARTIMENTOS) {
        return {
          ok: false,
          error: `Un almacén puede tener hasta ${MAX_COMPARTIMENTOS} compartimentos.`,
        };
      }

      await tx
        .update(almacenes)
        .set({
          nombre: input.nombre,
          descripcion: input.descripcion,
          color: input.color,
          fotoUrl: input.fotoUrl,
        })
        .where(eq(almacenes.id, id));

      for (const etiqueta of etiquetas) {
        await tx
          .update(compartimentos)
          .set({ etiqueta: etiqueta.etiqueta })
          .where(and(eq(compartimentos.almacenId, id), eq(compartimentos.numero, etiqueta.numero)));
      }

      if (agregar > 0) {
        const [maximo] = await tx
          .select({ n: sql<number>`coalesce(max(${compartimentos.numero}), 0)::int` })
          .from(compartimentos)
          .where(eq(compartimentos.almacenId, id));
        const inicio = Number(maximo?.n ?? 0);
        await tx.insert(compartimentos).values(
          Array.from({ length: agregar }, (_, index) => ({
            almacenId: id,
            numero: inicio + index + 1,
          })),
        );
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("No se pudo guardar el almacén", codigoError(error) ?? "sin-codigo");
    return { ok: false, error: "No se pudo guardar el almacén." };
  }
}

export async function eliminarAlmacen(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    return await getDb().transaction(async (tx) => {
      const [uso] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(ubicacionesComponente)
        .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
        .where(eq(compartimentos.almacenId, id));
      if (Number(uso?.n ?? 0) > 0) {
        return { ok: false, error: "No se puede eliminar porque tiene componentes adentro." };
      }
      const deleted = await tx.delete(almacenes).where(eq(almacenes.id, id)).returning({ id: almacenes.id });
      if (deleted.length === 0) return { ok: false, error: "Ese almacén ya no está." };
      return { ok: true as const };
    });
  } catch (error) {
    if (codigoError(error) === "23503") {
      return { ok: false, error: "No se puede eliminar porque tiene componentes adentro." };
    }
    console.error("No se pudo eliminar el almacén", codigoError(error) ?? "sin-codigo");
    return { ok: false, error: "No se pudo eliminar el almacén." };
  }
}

/** Reemplaza lugares. Lee el stock para el aviso y no lo escribe. */
export function guardarUbicaciones(
  componenteId: string,
  lineas: LineaUbicacion[],
): Promise<ResultadoUbicacion> {
  const normal = normalizarLineas(lineas);
  if (!normal.ok) return Promise.resolve(normal);
  return reemplazarUbicaciones(componenteId, () => normal);
}

export function fijarEnCompartimento(
  componenteId: string,
  compartimentoId: string,
  cantidad: number,
): Promise<ResultadoUbicacion> {
  return reemplazarUbicaciones(componenteId, (actuales) => fijarCantidad(actuales, compartimentoId, cantidad));
}

export function moverEntreCompartimentos(
  componenteId: string,
  origenId: string,
  destinoId: string,
  cantidad: number,
): Promise<ResultadoUbicacion> {
  return reemplazarUbicaciones(componenteId, (actuales) =>
    moverCantidad(actuales, origenId, destinoId, cantidad),
  );
}

async function reemplazarUbicaciones(
  componenteId: string,
  aplicar: (actuales: LineaUbicacion[]) => { ok: true; lineas: LineaUbicacion[] } | { ok: false; error: string },
): Promise<ResultadoUbicacion> {
  try {
    return await getDb().transaction(async (tx) => {
      const [comp] = await tx
        .select({ cantidad: componentes.cantidad })
        .from(componentes)
        .where(eq(componentes.id, componenteId))
        .limit(1)
        .for("update");
      if (!comp) return { ok: false, error: "Ese componente ya no está." };

      const actuales = await tx
        .select({
          compartimentoId: ubicacionesComponente.compartimentoId,
          cantidad: ubicacionesComponente.cantidad,
        })
        .from(ubicacionesComponente)
        .where(eq(ubicacionesComponente.componenteId, componenteId));

      const siguiente = aplicar(actuales);
      if (!siguiente.ok) return siguiente;

      const ids = siguiente.lineas.map((linea) => linea.compartimentoId);
      if (ids.length > 0) {
        const encontrados = await tx
          .select({ id: compartimentos.id })
          .from(compartimentos)
          .where(inArray(compartimentos.id, ids));
        if (encontrados.length !== ids.length) {
          return { ok: false, error: "Ese compartimento ya no está." };
        }
      }

      await tx
        .delete(ubicacionesComponente)
        .where(eq(ubicacionesComponente.componenteId, componenteId));
      if (siguiente.lineas.length > 0) {
        await tx.insert(ubicacionesComponente).values(
          siguiente.lineas.map((linea) => ({
            componenteId,
            compartimentoId: linea.compartimentoId,
            cantidad: linea.cantidad,
          })),
        );
      }

      return {
        ok: true as const,
        balance: balanceUbicacion(
          comp.cantidad,
          siguiente.lineas.map((linea) => linea.cantidad),
        ),
      };
    });
  } catch (error) {
    console.error("No se pudo guardar la ubicación", codigoError(error) ?? "sin-codigo");
    return { ok: false, error: "No se pudo guardar la ubicación." };
  }
}

function codigoError(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error) return codigoError(error.cause);
  return undefined;
}
