import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq, exists, ne, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { almacenes, bobinas, compartimentos, componentes, ubicacionesComponente } from "@/db/schema";
import { codigoAlmacen, codigoUbicacion } from "@/lib/almacenes";
import {
  MAX_ETIQUETAS,
  rutaAlmacen,
  rutaBobina,
  rutaCompartimento,
  rutaComponente,
  type FiltroEtiquetas,
} from "@/lib/etiquetas";
import { requireUser } from "@/lib/auth";
import { ALMACENES_TAG, COMPONENTES_TAG, IMPRESION_TAG } from "@/lib/tags";

export type EtiquetaLista = {
  clave: string;
  tipo: "componente" | "almacen" | "compartimento" | "bobina";
  titulo: string;
  detalle: string;
  ruta: string;
};

const VIDA = { stale: 30, revalidate: 30, expire: 60 };

export async function listarEtiquetas(filtro: FiltroEtiquetas): Promise<{
  items: EtiquetaLista[];
  recortado: boolean;
}> {
  await requireUser();
  return loadEtiquetas(filtro.tipo, filtro.almacenId);
}

async function loadEtiquetas(tipo: FiltroEtiquetas["tipo"], almacenId: string) {
  "use cache: private";
  cacheTag(COMPONENTES_TAG, ALMACENES_TAG, IMPRESION_TAG);
  cacheLife(VIDA);

  const db = getDb();
  const quiereComponentes = tipo === "" || tipo === "componentes";
  const quiereAlmacenes = tipo === "" || tipo === "almacenes";
  const quiereCompartimentos = tipo === "" || tipo === "compartimentos";
  const quiereBobinas = (tipo === "" || tipo === "bobinas") && !almacenId;

  const [filasComponentes, filasAlmacenes, filasCompartimentos, lugares, filasBobinas] = await Promise.all([
    quiereComponentes ? componentesDe(db, almacenId) : Promise.resolve([]),
    quiereAlmacenes ? almacenesDe(db, almacenId) : Promise.resolve([]),
    quiereCompartimentos ? compartimentosDe(db, almacenId) : Promise.resolve([]),
    quiereComponentes ? lugaresDe(db) : Promise.resolve([]),
    quiereBobinas ? bobinasDe(db) : Promise.resolve([]),
  ]);

  const porComponente = new Map<string, string[]>();
  for (const lugar of lugares) {
    const codigo = codigoUbicacion(lugar.numeroAlmacen, lugar.numero);
    const lista = porComponente.get(lugar.componenteId) ?? [];
    lista.push(codigo);
    porComponente.set(lugar.componenteId, lista);
  }

  const items: EtiquetaLista[] = [
    ...filasAlmacenes.map((fila) => ({
      clave: `almacen-${fila.id}`,
      tipo: "almacen" as const,
      titulo: codigoAlmacen(fila.numero),
      detalle: fila.nombre,
      ruta: rutaAlmacen(fila.id),
    })),
    ...filasCompartimentos.map((fila) => ({
      clave: `compartimento-${fila.id}`,
      tipo: "compartimento" as const,
      titulo: codigoUbicacion(fila.numeroAlmacen, fila.numero),
      detalle: fila.etiqueta?.trim() || fila.nombreAlmacen,
      ruta: rutaCompartimento(fila.almacenId, fila.numero),
    })),
    ...filasBobinas.map((fila) => ({
      clave: `bobina-${fila.id}`,
      tipo: "bobina" as const,
      titulo: `${fila.material} ${fila.color}`,
      detalle: `${fila.marca} · ${fila.pesoRestanteG} g`,
      ruta: rutaBobina(fila.id),
    })),
    ...filasComponentes.map((fila) => {
      const codigos = porComponente.get(fila.id) ?? [];
      return {
        clave: `componente-${fila.id}`,
        tipo: "componente" as const,
        titulo: fila.nombre,
        detalle: codigos.length > 0 ? codigos.join(" · ") : fila.categoria,
        ruta: rutaComponente(fila.id),
      };
    }),
  ];

  return {
    items: items.slice(0, MAX_ETIQUETAS),
    recortado: items.length > MAX_ETIQUETAS,
  };
}

function componentesDe(db: ReturnType<typeof getDb>, almacenId: string) {
  const conditions: SQL[] = [ne(componentes.estado, "descartado")];
  if (almacenId) {
    conditions.push(
      exists(
        db
          .select({ id: ubicacionesComponente.componenteId })
          .from(ubicacionesComponente)
          .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
          .where(
            and(
              eq(ubicacionesComponente.componenteId, componentes.id),
              eq(compartimentos.almacenId, almacenId),
            ),
          ),
      ),
    );
  }
  return db
    .select({
      id: componentes.id,
      nombre: componentes.nombre,
      categoria: componentes.categoria,
    })
    .from(componentes)
    .where(and(...conditions))
    .orderBy(asc(componentes.nombre), asc(componentes.id))
    .limit(MAX_ETIQUETAS + 1);
}

function almacenesDe(db: ReturnType<typeof getDb>, almacenId: string) {
  const query = db
    .select({
      id: almacenes.id,
      numero: almacenes.numero,
      nombre: almacenes.nombre,
    })
    .from(almacenes)
    .orderBy(asc(almacenes.numero))
    .limit(MAX_ETIQUETAS + 1);
  if (!almacenId) return query;
  return db
    .select({
      id: almacenes.id,
      numero: almacenes.numero,
      nombre: almacenes.nombre,
    })
    .from(almacenes)
    .where(eq(almacenes.id, almacenId))
    .orderBy(asc(almacenes.numero))
    .limit(1);
}

function compartimentosDe(db: ReturnType<typeof getDb>, almacenId: string) {
  const base = db
    .select({
      id: compartimentos.id,
      numero: compartimentos.numero,
      etiqueta: compartimentos.etiqueta,
      almacenId: almacenes.id,
      numeroAlmacen: almacenes.numero,
      nombreAlmacen: almacenes.nombre,
    })
    .from(compartimentos)
    .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId))
    .orderBy(asc(almacenes.numero), asc(compartimentos.numero))
    .limit(MAX_ETIQUETAS + 1);
  if (!almacenId) return base;
  return db
    .select({
      id: compartimentos.id,
      numero: compartimentos.numero,
      etiqueta: compartimentos.etiqueta,
      almacenId: almacenes.id,
      numeroAlmacen: almacenes.numero,
      nombreAlmacen: almacenes.nombre,
    })
    .from(compartimentos)
    .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId))
    .where(eq(almacenes.id, almacenId))
    .orderBy(asc(almacenes.numero), asc(compartimentos.numero))
    .limit(MAX_ETIQUETAS + 1);
}

function bobinasDe(db: ReturnType<typeof getDb>) {
  return db
    .select({
      id: bobinas.id,
      marca: bobinas.marca,
      material: bobinas.material,
      color: bobinas.color,
      pesoRestanteG: bobinas.pesoRestanteG,
    })
    .from(bobinas)
    .where(ne(bobinas.estado, "archivada"))
    .orderBy(asc(bobinas.material), asc(bobinas.color), asc(bobinas.marca))
    .limit(MAX_ETIQUETAS + 1);
}

function lugaresDe(db: ReturnType<typeof getDb>) {
  return db
    .select({
      componenteId: ubicacionesComponente.componenteId,
      numeroAlmacen: almacenes.numero,
      numero: compartimentos.numero,
    })
    .from(ubicacionesComponente)
    .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
    .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId));
}
