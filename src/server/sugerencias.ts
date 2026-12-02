import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { asignaciones, bobinas, componentes, proyectos, sugerenciasGeneraciones } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { formatFechaHora } from "@/lib/format";
import { crearClienteSugerencias } from "@/lib/openai-sugerencias";
import {
  generarSugerenciasConCliente,
  inicioDelDia,
  leerSugerenciasGuardadas,
  MAX_GENERACIONES_POR_DIA,
  modeloConfigurado,
  proyectoDesdeSugerencia,
  type BobinaParaModelo,
  type PiezaEntrada,
  type ResumenSugerencias,
  type UltimaGeneracion,
} from "@/lib/sugerencias";
import { COMPONENTES_TAG, SUGERENCIAS_TAG } from "@/lib/tags";
import { expresionReservado } from "@/server/reservas";
import { isUuid } from "@/lib/validators";
import { dbErrorInfo } from "@/server/proyectos";

export async function resumenSugerencias(): Promise<ResumenSugerencias> {
  await requireUser();
  const desde = inicioDelDia(new Date()).toISOString();
  const datos = await loadResumen(desde);
  return {
    ...datos,
    configurada: Boolean(process.env.OPENAI_API_KEY?.trim()),
    ultima: datos.ultima
      ? {
          ...datos.ultima,
          generadaLabel: formatFechaHora(new Date(datos.ultima.createdAt)),
        }
      : null,
  };
}

export async function generarYGuardar(input: {
  incluirPendientes: boolean;
  ganas: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, error: "Falta OPENAI_API_KEY en el servidor." };
  }

  const db = getDb();
  const desde = inicioDelDia(new Date());
  const [conteo, piezas, filamento] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(sugerenciasGeneraciones)
      .where(gte(sugerenciasGeneraciones.createdAt, desde)),
    leerPiezas(input.incluirPendientes),
    leerBobinas(),
  ]);

  // Opcional. Si no está, el SDK usa la API oficial.
  const baseURL = process.env.OPENAI_BASE_URL?.trim();
  const resultado = await generarSugerenciasConCliente(
    crearClienteSugerencias(apiKey, baseURL ? { baseURL } : undefined),
    {
      piezas,
      incluirPendientes: input.incluirPendientes,
      ganas: input.ganas,
      modelo: modeloConfigurado(process.env.OPENAI_MODEL),
      generadasHoy: comoEntero(conteo[0]?.total),
      bobinas: filamento,
    },
  );
  if (!resultado.ok) return resultado;

  await db.insert(sugerenciasGeneraciones).values({
    ganas: input.ganas,
    incluirPendientes: input.incluirPendientes,
    sugerencias: resultado.sugerencias,
  });
  return { ok: true };
}

export async function crearDesdeSugerencia(
  generacionId: string,
  indice: number,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireUser();
  if (!isUuid(generacionId)) {
    return { ok: false, error: "Esa sugerencia ya no está. Pedí ideas de nuevo." };
  }

  try {
    return await getDb().transaction(async (tx) => {
      const [generacion] = await tx
        .select({
          id: sugerenciasGeneraciones.id,
          sugerencias: sugerenciasGeneraciones.sugerencias,
        })
        .from(sugerenciasGeneraciones)
        .where(eq(sugerenciasGeneraciones.id, generacionId))
        .limit(1);
      if (!generacion) {
        return { ok: false, error: "Esa sugerencia ya no está. Pedí ideas de nuevo." };
      }

      const sugerencias = leerSugerenciasGuardadas(generacion.sugerencias);
      const sugerencia = sugerencias?.[indice];
      if (!sugerencia) {
        return { ok: false, error: "Esa sugerencia no está en la lista." };
      }

      const ids = [...new Set(sugerencia.componentesUsados.map((linea) => linea.componenteId))];
      const vigentes = ids.length
        ? await tx
            .select({ id: componentes.id })
            .from(componentes)
            .where(inArray(componentes.id, ids))
        : [];
      const nombres = await tx.select({ nombre: proyectos.nombre }).from(proyectos);
      const plan = proyectoDesdeSugerencia({
        sugerencia,
        nombresOcupados: nombres.map((fila) => fila.nombre),
        idsVigentes: new Set(vigentes.map((fila) => fila.id)),
      });
      if (!plan.ok) return plan;

      const [creado] = await tx
        .insert(proyectos)
        .values({
          nombre: plan.nombre,
          descripcion: plan.descripcion,
          estado: plan.estado,
          notas: plan.notas,
        })
        .returning({ id: proyectos.id });
      if (!creado) return { ok: false, error: "No se pudo crear el proyecto." };

      await tx.insert(asignaciones).values(
        plan.lineas.map((linea) => ({
          proyectoId: creado.id,
          componenteId: linea.componenteId,
          cantidad: linea.cantidad,
        })),
      );

      return { ok: true, id: creado.id };
    });
  } catch (error) {
    if (dbErrorInfo(error).code === "23505") {
      return { ok: false, error: "Ya hay un proyecto con ese nombre." };
    }
    throw error;
  }
}

async function loadResumen(
  desdeIso: string,
): Promise<Omit<ResumenSugerencias, "configurada" | "ultima"> & {
  ultima: (Omit<UltimaGeneracion, "generadaLabel"> & { createdAt: string }) | null;
}> {
  "use cache: private";
  cacheTag(SUGERENCIAS_TAG, COMPONENTES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const desde = new Date(desdeIso);
  const db = getDb();
  const [conteos, generadas, ultima] = await Promise.all([
    db
      .select({
        estado: componentes.estado,
        total: sql<number>`count(*)::int`,
      })
      .from(componentes)
      .where(and(inArray(componentes.estado, ["en_stock", "pendiente"]), sql`${componentes.cantidad} >= 1`))
      .groupBy(componentes.estado),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(sugerenciasGeneraciones)
      .where(gte(sugerenciasGeneraciones.createdAt, desde)),
    db
      .select({
        id: sugerenciasGeneraciones.id,
        ganas: sugerenciasGeneraciones.ganas,
        incluirPendientes: sugerenciasGeneraciones.incluirPendientes,
        sugerencias: sugerenciasGeneraciones.sugerencias,
        createdAt: sugerenciasGeneraciones.createdAt,
      })
      .from(sugerenciasGeneraciones)
      .orderBy(desc(sugerenciasGeneraciones.createdAt))
      .limit(1),
  ]);

  const porEstado = new Map(conteos.map((fila) => [fila.estado, comoEntero(fila.total)]));
  const fila = ultima[0];
  const leidas = fila ? leerSugerenciasGuardadas(fila.sugerencias) : null;

  return {
    generadasHoy: comoEntero(generadas[0]?.total),
    maxPorDia: MAX_GENERACIONES_POR_DIA,
    piezasEnStock: porEstado.get("en_stock") ?? 0,
    piezasPendientes: porEstado.get("pendiente") ?? 0,
    lecturaInvalida: Boolean(fila) && !leidas,
    ultima:
      fila && leidas
        ? {
            id: fila.id,
            ganas: fila.ganas,
            incluirPendientes: fila.incluirPendientes,
            createdAt: fila.createdAt.toISOString(),
            sugerencias: leidas,
          }
        : null,
  };
}

async function leerPiezas(incluirPendientes: boolean): Promise<PiezaEntrada[]> {
  const estados = incluirPendientes
    ? (["en_stock", "pendiente"] as const)
    : (["en_stock"] as const);
  const filas = await getDb()
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      categoria: componentes.categoria,
      cantidad: componentes.cantidad,
      estado: componentes.estado,
      stockMinimo: componentes.stockMinimo,
      reservado: expresionReservado(),
    })
    .from(componentes)
    .where(inArray(componentes.estado, [...estados]))
    .orderBy(asc(componentes.nombre), asc(componentes.id));

  return filas.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    categoria: fila.categoria,
    cantidad: fila.cantidad,
    estado: fila.estado,
    stockMinimo: fila.stockMinimo,
    reservado: Number(fila.reservado) || 0,
  }));
}

async function leerBobinas(): Promise<BobinaParaModelo[]> {
  const filas = await getDb()
    .select({
      material: bobinas.material,
      color: bobinas.color,
      restante: bobinas.pesoRestanteG,
      estado: bobinas.estado,
    })
    .from(bobinas)
    .orderBy(asc(bobinas.material), asc(bobinas.color));
  return filas
    .filter((fila) => fila.estado !== "archivada")
    .map((fila) => ({
      material: fila.material,
      color: fila.color,
      restanteG: fila.restante,
    }));
}

function comoEntero(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value);
  return 0;
}
