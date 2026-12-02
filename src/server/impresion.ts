import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { almacenes, bobinas, componentes, movimientos, proyectos, trabajosImpresion } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { codigoAlmacen } from "@/lib/almacenes";
import {
  costoArs,
  descontarGramos,
  filamentoBajo,
  gramosPorMaterial,
  precioUnitarioPieza,
  trabajoAbierto,
  type BobinaInput,
  type CierreInput,
  type EstadoBobina,
  type EstadoTrabajo,
  type TrabajoInput,
} from "@/lib/impresion";
import { calcularMovimiento } from "@/lib/movimientos";
import { ALMACENES_TAG, COMPONENTES_TAG, IMPRESION_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import { dbErrorInfo } from "@/server/proyectos";

const VIDA = { stale: 30, revalidate: 30, expire: 60 };

export type BobinaLista = {
  id: string;
  marca: string;
  material: string;
  color: string;
  diametroMm: string;
  pesoNetoInicialG: string;
  pesoRestanteG: string;
  precioArs: string | null;
  umbralAlertaG: string;
  estado: EstadoBobina;
  fotoUrl: string | null;
  almacenCodigo: string | null;
  baja: boolean;
  costoPorGramo: string | null;
};

export type BobinaDetalle = BobinaLista & {
  pesoVacioG: string | null;
  almacenId: string | null;
  almacenNombre: string | null;
  url: string | null;
  notas: string | null;
};

export type TrabajoLista = {
  id: string;
  nombre: string;
  estado: EstadoTrabajo;
  gramosUsados: string;
  costoArs: string | null;
  bobinaId: string;
  bobina: string;
  proyectoNombre: string | null;
  componenteId: string | null;
};

export type ResumenImpresion = {
  bobinas: BobinaLista[];
  bajas: BobinaLista[];
  porMaterial: { material: string; color: string; restante: string }[];
  cola: TrabajoLista[];
  recientes: TrabajoLista[];
};

export async function resumenImpresion(): Promise<ResumenImpresion> {
  await requireUser();
  return loadResumen();
}

export async function getBobina(id: string): Promise<BobinaDetalle | null> {
  await requireUser();
  if (!isUuid(id)) return null;
  return loadBobina(id);
}

export async function trabajosDeBobina(id: string): Promise<TrabajoLista[]> {
  await requireUser();
  if (!isUuid(id)) return [];
  return loadTrabajosDeBobina(id);
}

export async function getTrabajo(id: string): Promise<(TrabajoLista & {
  notas: string | null;
  stlUrl: string | null;
  cantidadPiezas: number;
  proyectoId: string | null;
  pesoRestanteG: string;
  pesoNetoInicialG: string;
  precioArs: string | null;
}) | null> {
  await requireUser();
  if (!isUuid(id)) return null;
  return loadTrabajo(id);
}

export async function opcionesImpresion(): Promise<{
  bobinas: { id: string; etiqueta: string; estado: EstadoBobina; restante: string }[];
  proyectos: { id: string; nombre: string }[];
  componentes: { id: string; nombre: string }[];
  almacenes: { id: string; codigo: string; nombre: string }[];
}> {
  await requireUser();
  return loadOpciones();
}

export async function crearBobina(input: BobinaInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireUser();
  try {
    const [row] = await getDb()
      .insert(bobinas)
      .values(valoresBobina(input))
      .returning({ id: bobinas.id });
    if (!row) return { ok: false, error: "No se pudo cargar la bobina." };
    return { ok: true, id: row.id };
  } catch (error) {
    return { ok: false, error: mensajeDb(error, "No se pudo cargar la bobina.") };
  }
}

export async function actualizarBobina(
  id: string,
  input: BobinaInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(id)) return { ok: false, error: "Esa bobina no está." };
  try {
    const [row] = await getDb()
      .update(bobinas)
      .set(valoresBobina(input))
      .where(eq(bobinas.id, id))
      .returning({ id: bobinas.id });
    if (!row) return { ok: false, error: "Esa bobina ya no está." };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: mensajeDb(error, "No se pudo guardar la bobina.") };
  }
}

export async function eliminarBobina(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(id)) return { ok: false, error: "Esa bobina no está." };
  const [uso] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(trabajosImpresion)
    .where(eq(trabajosImpresion.bobinaId, id));
  if (Number(uso?.n ?? 0) > 0) {
    return { ok: false, error: "Tiene trabajos. Archivala en vez de eliminarla." };
  }
  const [row] = await getDb().delete(bobinas).where(eq(bobinas.id, id)).returning({ id: bobinas.id });
  if (!row) return { ok: false, error: "Esa bobina ya no está." };
  return { ok: true };
}

export async function crearTrabajo(input: TrabajoInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireUser();
  const bobina = await getDb()
    .select({ id: bobinas.id, estado: bobinas.estado })
    .from(bobinas)
    .where(eq(bobinas.id, input.bobinaId))
    .limit(1);
  if (!bobina[0]) return { ok: false, error: "Esa bobina no está." };
  if (bobina[0].estado === "archivada") return { ok: false, error: "Esa bobina está archivada." };
  if (input.proyectoId) {
    const proyecto = await getDb()
      .select({ id: proyectos.id })
      .from(proyectos)
      .where(eq(proyectos.id, input.proyectoId))
      .limit(1);
    if (!proyecto[0]) return { ok: false, error: "Ese proyecto no está." };
  }
  const [row] = await getDb()
    .insert(trabajosImpresion)
    .values({
      nombre: input.nombre,
      bobinaId: input.bobinaId,
      proyectoId: input.proyectoId,
      gramosUsados: input.gramosUsados,
      cantidadPiezas: input.cantidadPiezas,
      stlUrl: input.stlUrl,
      notas: input.notas,
      estado: input.estado,
    })
    .returning({ id: trabajosImpresion.id });
  if (!row) return { ok: false, error: "No se pudo crear el trabajo." };
  return { ok: true, id: row.id };
}

export async function avanzarTrabajo(
  id: string,
  estado: "en_cola" | "imprimiendo",
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(id)) return { ok: false, error: "Ese trabajo no está." };
  const [row] = await getDb()
    .update(trabajosImpresion)
    .set({ estado })
    .where(and(eq(trabajosImpresion.id, id), inArray(trabajosImpresion.estado, ["en_cola", "imprimiendo"])))
    .returning({ id: trabajosImpresion.id });
  if (!row) return { ok: false, error: "Ese trabajo ya se cerró." };
  return { ok: true };
}

export async function eliminarTrabajo(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(id)) return { ok: false, error: "Ese trabajo no está." };
  const [row] = await getDb()
    .select({ estado: trabajosImpresion.estado })
    .from(trabajosImpresion)
    .where(eq(trabajosImpresion.id, id))
    .limit(1);
  if (!row) return { ok: false, error: "Ese trabajo ya no está." };
  if (!trabajoAbierto(row.estado)) {
    return { ok: false, error: "Un trabajo cerrado se queda en el historial." };
  }
  await getDb().delete(trabajosImpresion).where(eq(trabajosImpresion.id, id));
  return { ok: true };
}

export async function cerrarTrabajo(
  id: string,
  cierre: CierreInput,
): Promise<{ ok: true; componenteId: string | null } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(id)) return { ok: false, error: "Ese trabajo no está." };

  try {
    return await getDb().transaction(async (tx) => {
      const [trabajo] = await tx
        .select()
        .from(trabajosImpresion)
        .where(eq(trabajosImpresion.id, id))
        .limit(1)
        .for("update");
      if (!trabajo) return { ok: false as const, error: "Ese trabajo ya no está." };
      if (!trabajoAbierto(trabajo.estado)) {
        return { ok: false as const, error: "Ese trabajo ya se cerró." };
      }

      const [bobina] = await tx
        .select()
        .from(bobinas)
        .where(eq(bobinas.id, trabajo.bobinaId))
        .limit(1)
        .for("update");
      if (!bobina) return { ok: false as const, error: "La bobina ya no está." };

      const descuento = descontarGramos(bobina.pesoRestanteG, cierre.gramosUsados);
      if (!descuento.ok) return descuento;

      const costo = costoArs({
        precio: bobina.precioArs,
        pesoNetoG: bobina.pesoNetoInicialG,
        gramos: cierre.gramosUsados,
      });

      let estadoBobina = bobina.estado;
      if (descuento.agotada && estadoBobina !== "archivada") estadoBobina = "agotada";
      else if (!descuento.agotada && estadoBobina === "agotada") estadoBobina = "activa";

      await tx
        .update(bobinas)
        .set({ pesoRestanteG: descuento.restante, estado: estadoBobina })
        .where(eq(bobinas.id, bobina.id));

      let componenteId: string | null = null;
      if (cierre.estado === "listo" && cierre.guardarStock) {
        const pieza = await guardarPieza(tx, {
          nombre: trabajo.nombre,
          cantidad: cierre.cantidadPiezas,
          costo,
          stlUrl: trabajo.stlUrl,
          fotoUrl: cierre.fotoUrl,
          componenteId: cierre.componenteId,
        });
        if (!pieza.ok) return pieza;
        componenteId = pieza.id;
      }

      await tx
        .update(trabajosImpresion)
        .set({
          estado: cierre.estado,
          gramosUsados: cierre.gramosUsados,
          costoArs: costo,
          cantidadPiezas: cierre.cantidadPiezas,
          componenteId,
        })
        .where(eq(trabajosImpresion.id, trabajo.id));

      return { ok: true as const, componenteId };
    });
  } catch (error) {
    console.error("No se pudo cerrar el trabajo", error instanceof Error ? error.name : "error");
    return { ok: false, error: "No se pudo cerrar el trabajo. Probá de nuevo." };
  }
}

async function guardarPieza(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  input: {
    nombre: string;
    cantidad: number;
    costo: string | null;
    stlUrl: string | null;
    fotoUrl: string | null;
    componenteId: string | null;
  },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const unitario = precioUnitarioPieza(input.costo, input.cantidad);
  const nota = `Impresión: ${input.nombre}`.slice(0, 500);

  if (input.componenteId) {
    const [row] = await tx
      .select({
        id: componentes.id,
        cantidad: componentes.cantidad,
        estado: componentes.estado,
        imagenUrl: componentes.imagenUrl,
      })
      .from(componentes)
      .where(eq(componentes.id, input.componenteId))
      .limit(1)
      .for("update");
    if (!row) return { ok: false, error: "Ese componente ya no está." };
    if (row.estado === "descartado") {
      return { ok: false, error: "Ese componente está descartado." };
    }

    const calculo = calcularMovimiento({
      tipo: "entrada",
      modoAjuste: "absoluto",
      cantidad: input.cantidad,
      cantidadActual: row.cantidad,
      estado: row.estado,
    });
    if (!calculo.ok) return calculo;

    await tx
      .update(componentes)
      .set({
        cantidad: calculo.cantidadPosterior,
        estado: calculo.estado,
        ...(unitario ? { precioUnitarioArs: unitario } : {}),
        ...(input.fotoUrl && !row.imagenUrl ? { imagenUrl: input.fotoUrl } : {}),
      })
      .where(eq(componentes.id, row.id));
    await tx.insert(movimientos).values({
      componenteId: row.id,
      tipo: "entrada",
      cantidad: calculo.cantidad,
      cantidadAnterior: calculo.cantidadAnterior,
      cantidadPosterior: calculo.cantidadPosterior,
      nota,
    });
    return { ok: true, id: row.id };
  }

  const [creado] = await tx
    .insert(componentes)
    .values({
      nombre: input.nombre.slice(0, 200),
      categoria: "pieza_impresa",
      descripcion: input.stlUrl ? `STL: ${input.stlUrl}`.slice(0, 2000) : null,
      cantidad: input.cantidad,
      precioUnitarioArs: unitario,
      imagenUrl: input.fotoUrl,
      estado: "en_stock",
    })
    .returning({ id: componentes.id });
  if (!creado) return { ok: false, error: "No se pudo guardar la pieza." };
  await tx.insert(movimientos).values({
    componenteId: creado.id,
    tipo: "entrada",
    cantidad: input.cantidad,
    cantidadAnterior: 0,
    cantidadPosterior: input.cantidad,
    nota,
  });
  return { ok: true, id: creado.id };
}

function valoresBobina(input: BobinaInput) {
  return {
    marca: input.marca,
    material: input.material,
    color: input.color,
    diametroMm: input.diametroMm,
    pesoNetoInicialG: input.pesoNetoInicialG,
    pesoVacioG: input.pesoVacioG,
    pesoRestanteG: input.pesoRestanteG,
    precioArs: input.precioArs,
    umbralAlertaG: input.umbralAlertaG,
    almacenId: input.almacenId,
    url: input.url,
    fotoUrl: input.fotoUrl,
    notas: input.notas,
    estado: input.estado,
  };
}

async function loadResumen(): Promise<ResumenImpresion> {
  "use cache: private";
  cacheTag(IMPRESION_TAG, ALMACENES_TAG);
  cacheLife(VIDA);

  const db = getDb();
  const [filas, trabajos] = await Promise.all([
    db
      .select({
        id: bobinas.id,
        marca: bobinas.marca,
        material: bobinas.material,
        color: bobinas.color,
        diametroMm: bobinas.diametroMm,
        pesoNetoInicialG: bobinas.pesoNetoInicialG,
        pesoRestanteG: bobinas.pesoRestanteG,
        precioArs: bobinas.precioArs,
        umbralAlertaG: bobinas.umbralAlertaG,
        estado: bobinas.estado,
        fotoUrl: bobinas.fotoUrl,
        numeroAlmacen: almacenes.numero,
      })
      .from(bobinas)
      .leftJoin(almacenes, eq(almacenes.id, bobinas.almacenId))
      .orderBy(asc(bobinas.material), asc(bobinas.color), asc(bobinas.marca)),
    db
      .select({
        id: trabajosImpresion.id,
        nombre: trabajosImpresion.nombre,
        estado: trabajosImpresion.estado,
        gramosUsados: trabajosImpresion.gramosUsados,
        costoArs: trabajosImpresion.costoArs,
        bobinaId: trabajosImpresion.bobinaId,
        marca: bobinas.marca,
        material: bobinas.material,
        color: bobinas.color,
        proyectoNombre: proyectos.nombre,
        componenteId: trabajosImpresion.componenteId,
        createdAt: trabajosImpresion.createdAt,
      })
      .from(trabajosImpresion)
      .innerJoin(bobinas, eq(bobinas.id, trabajosImpresion.bobinaId))
      .leftJoin(proyectos, eq(proyectos.id, trabajosImpresion.proyectoId))
      .orderBy(desc(trabajosImpresion.createdAt))
      .limit(80),
  ]);

  const lista = filas.map(mapBobina);
  const trabajosLista = trabajos.map(mapTrabajo);
  return {
    bobinas: lista,
    bajas: lista.filter((item) => item.baja),
    porMaterial: gramosPorMaterial(
      lista.map((item) => ({
        material: item.material,
        color: item.color,
        restante: item.pesoRestanteG,
        estado: item.estado,
      })),
    ),
    cola: trabajosLista.filter((item) => trabajoAbierto(item.estado)),
    recientes: trabajosLista.filter((item) => !trabajoAbierto(item.estado)).slice(0, 8),
  };
}

async function loadBobina(id: string): Promise<BobinaDetalle | null> {
  "use cache: private";
  cacheTag(IMPRESION_TAG, ALMACENES_TAG);
  cacheLife(VIDA);
  const [fila] = await getDb()
    .select({
      id: bobinas.id,
      marca: bobinas.marca,
      material: bobinas.material,
      color: bobinas.color,
      diametroMm: bobinas.diametroMm,
      pesoNetoInicialG: bobinas.pesoNetoInicialG,
      pesoVacioG: bobinas.pesoVacioG,
      pesoRestanteG: bobinas.pesoRestanteG,
      precioArs: bobinas.precioArs,
      umbralAlertaG: bobinas.umbralAlertaG,
      estado: bobinas.estado,
      fotoUrl: bobinas.fotoUrl,
      almacenId: bobinas.almacenId,
      numeroAlmacen: almacenes.numero,
      nombreAlmacen: almacenes.nombre,
      url: bobinas.url,
      notas: bobinas.notas,
    })
    .from(bobinas)
    .leftJoin(almacenes, eq(almacenes.id, bobinas.almacenId))
    .where(eq(bobinas.id, id))
    .limit(1);
  if (!fila || !esEstadoBobina(fila.estado)) return null;
  return {
    ...mapBobina(fila),
    pesoVacioG: fila.pesoVacioG,
    almacenId: fila.almacenId,
    almacenNombre: fila.nombreAlmacen,
    url: fila.url,
    notas: fila.notas,
  };
}

async function loadTrabajosDeBobina(id: string): Promise<TrabajoLista[]> {
  "use cache: private";
  cacheTag(IMPRESION_TAG, PROYECTOS_TAG);
  cacheLife(VIDA);
  const filas = await getDb()
    .select({
      id: trabajosImpresion.id,
      nombre: trabajosImpresion.nombre,
      estado: trabajosImpresion.estado,
      gramosUsados: trabajosImpresion.gramosUsados,
      costoArs: trabajosImpresion.costoArs,
      bobinaId: trabajosImpresion.bobinaId,
      marca: bobinas.marca,
      material: bobinas.material,
      color: bobinas.color,
      proyectoNombre: proyectos.nombre,
      componenteId: trabajosImpresion.componenteId,
    })
    .from(trabajosImpresion)
    .innerJoin(bobinas, eq(bobinas.id, trabajosImpresion.bobinaId))
    .leftJoin(proyectos, eq(proyectos.id, trabajosImpresion.proyectoId))
    .where(eq(trabajosImpresion.bobinaId, id))
    .orderBy(desc(trabajosImpresion.createdAt));
  return filas.map(mapTrabajo);
}

async function loadTrabajo(id: string) {
  "use cache: private";
  cacheTag(IMPRESION_TAG, PROYECTOS_TAG);
  cacheLife(VIDA);
  const [fila] = await getDb()
    .select({
      id: trabajosImpresion.id,
      nombre: trabajosImpresion.nombre,
      estado: trabajosImpresion.estado,
      gramosUsados: trabajosImpresion.gramosUsados,
      costoArs: trabajosImpresion.costoArs,
      bobinaId: trabajosImpresion.bobinaId,
      marca: bobinas.marca,
      material: bobinas.material,
      color: bobinas.color,
      proyectoNombre: proyectos.nombre,
      proyectoId: trabajosImpresion.proyectoId,
      componenteId: trabajosImpresion.componenteId,
      notas: trabajosImpresion.notas,
      stlUrl: trabajosImpresion.stlUrl,
      cantidadPiezas: trabajosImpresion.cantidadPiezas,
      pesoRestanteG: bobinas.pesoRestanteG,
      pesoNetoInicialG: bobinas.pesoNetoInicialG,
      precioArs: bobinas.precioArs,
    })
    .from(trabajosImpresion)
    .innerJoin(bobinas, eq(bobinas.id, trabajosImpresion.bobinaId))
    .leftJoin(proyectos, eq(proyectos.id, trabajosImpresion.proyectoId))
    .where(eq(trabajosImpresion.id, id))
    .limit(1);
  if (!fila || !esEstadoTrabajo(fila.estado)) return null;
  return { ...mapTrabajo(fila), ...fila, estado: fila.estado };
}

async function loadOpciones() {
  "use cache: private";
  cacheTag(IMPRESION_TAG, PROYECTOS_TAG, COMPONENTES_TAG, ALMACENES_TAG);
  cacheLife(VIDA);
  const db = getDb();
  const [spools, planes, partes, lugares] = await Promise.all([
    db
      .select({
        id: bobinas.id,
        marca: bobinas.marca,
        material: bobinas.material,
        color: bobinas.color,
        estado: bobinas.estado,
        pesoRestanteG: bobinas.pesoRestanteG,
      })
      .from(bobinas)
      .where(ne(bobinas.estado, "archivada"))
      .orderBy(asc(bobinas.material), asc(bobinas.color)),
    db.select({ id: proyectos.id, nombre: proyectos.nombre }).from(proyectos).orderBy(asc(proyectos.nombre)),
    db
      .select({ id: componentes.id, nombre: componentes.nombre })
      .from(componentes)
      .where(ne(componentes.estado, "descartado"))
      .orderBy(asc(componentes.nombre))
      .limit(300),
    db
      .select({ id: almacenes.id, numero: almacenes.numero, nombre: almacenes.nombre })
      .from(almacenes)
      .orderBy(asc(almacenes.numero)),
  ]);
  return {
    bobinas: spools.flatMap((item) =>
      esEstadoBobina(item.estado)
        ? [{
            id: item.id,
            etiqueta: `${item.material} ${item.color} · ${item.marca}`,
            estado: item.estado,
            restante: item.pesoRestanteG,
          }]
        : [],
    ),
    proyectos: planes,
    componentes: partes,
    almacenes: lugares.map((item) => ({
      id: item.id,
      codigo: codigoAlmacen(item.numero),
      nombre: item.nombre,
    })),
  };
}

function mapBobina(fila: {
  id: string;
  marca: string;
  material: string;
  color: string;
  diametroMm: string;
  pesoNetoInicialG: string;
  pesoRestanteG: string;
  precioArs: string | null;
  umbralAlertaG: string;
  estado: string;
  fotoUrl: string | null;
  numeroAlmacen: number | null;
}): BobinaLista {
  const estado: EstadoBobina = esEstadoBobina(fila.estado) ? fila.estado : "activa";
  const neto = Number(fila.pesoNetoInicialG);
  const precio = fila.precioArs === null ? null : Number(fila.precioArs);
  const costoPorGramo =
    precio !== null && Number.isFinite(precio) && Number.isFinite(neto) && neto > 0
      ? costoArs({ precio: fila.precioArs, pesoNetoG: fila.pesoNetoInicialG, gramos: "1.00" })
      : null;
  return {
    id: fila.id,
    marca: fila.marca,
    material: fila.material,
    color: fila.color,
    diametroMm: fila.diametroMm,
    pesoNetoInicialG: fila.pesoNetoInicialG,
    pesoRestanteG: fila.pesoRestanteG,
    precioArs: fila.precioArs,
    umbralAlertaG: fila.umbralAlertaG,
    estado,
    fotoUrl: fila.fotoUrl,
    almacenCodigo: fila.numeroAlmacen ? codigoAlmacen(fila.numeroAlmacen) : null,
    baja: filamentoBajo(estado, fila.pesoRestanteG, fila.umbralAlertaG),
    costoPorGramo,
  };
}

function mapTrabajo(fila: {
  id: string;
  nombre: string;
  estado: string;
  gramosUsados: string;
  costoArs: string | null;
  bobinaId: string;
  marca: string;
  material: string;
  color: string;
  proyectoNombre: string | null;
  componenteId: string | null;
}): TrabajoLista {
  return {
    id: fila.id,
    nombre: fila.nombre,
    estado: esEstadoTrabajo(fila.estado) ? fila.estado : "en_cola",
    gramosUsados: fila.gramosUsados,
    costoArs: fila.costoArs,
    bobinaId: fila.bobinaId,
    bobina: `${fila.material} ${fila.color} · ${fila.marca}`,
    proyectoNombre: fila.proyectoNombre,
    componenteId: fila.componenteId,
  };
}

function mensajeDb(error: unknown, fallback: string): string {
  const info = dbErrorInfo(error);
  if (info.code === "23503") return "Ese almacén o proyecto ya no está.";
  if (info.code === "23514") return "Algún valor no entra en los límites.";
  console.error("Error de impresión", error instanceof Error ? error.name : "error");
  return fallback;
}

function esEstadoBobina(value: string): value is EstadoBobina {
  return value === "activa" || value === "agotada" || value === "archivada";
}

function esEstadoTrabajo(value: string): value is EstadoTrabajo {
  return value === "en_cola" || value === "imprimiendo" || value === "listo" || value === "fallido";
}
