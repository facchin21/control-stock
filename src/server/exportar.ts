import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  almacenes,
  asignaciones,
  compartimentos,
  componentes,
  movimientos,
  proyectos,
  ubicacionesComponente,
} from "@/db/schema";
import { codigoAlmacen, codigoUbicacion } from "@/lib/almacenes";
import {
  backupJson,
  csvAlmacenes,
  csvAsignaciones,
  csvCompartimentos,
  csvComponentes,
  csvMovimientos,
  csvProyectos,
  csvUbicaciones,
  type ArchivoExportacion,
  type BackupTaller,
  type FilaAlmacen,
  type FilaAsignacion,
  type FilaCompartimento,
  type FilaComponente,
  type FilaMovimiento,
  type FilaProyecto,
  type FilaUbicacionComponente,
} from "@/lib/exportar";
import { requireUser } from "@/lib/auth";
import { ALMACENES_TAG, COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG } from "@/lib/tags";

export async function contenidoExportacion(
  archivo: ArchivoExportacion,
): Promise<{ cuerpo: string; generadoEn: string }> {
  await requireUser();
  const datos = await loadExportacion();
  return { cuerpo: render(archivo, datos), generadoEn: datos.generado_en };
}

function render(archivo: ArchivoExportacion, datos: BackupTaller): string {
  switch (archivo) {
    case "componentes":
      return csvComponentes(datos.componentes);
    case "movimientos":
      return csvMovimientos(datos.movimientos);
    case "proyectos":
      return csvProyectos(datos.proyectos);
    case "asignaciones":
      return csvAsignaciones(datos.asignaciones);
    case "almacenes":
      return csvAlmacenes(datos.almacenes);
    case "compartimentos":
      return csvCompartimentos(datos.compartimentos);
    case "ubicaciones":
      return csvUbicaciones(datos.ubicaciones_componente);
    case "backup":
      return backupJson(datos);
  }
}

async function loadExportacion(): Promise<BackupTaller> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG, ALMACENES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });

  const db = getDb();
  const [comps, movs, proys, asigs, alms, compsmtos, lugares] = await Promise.all([
    db
      .select()
      .from(componentes)
      .orderBy(asc(componentes.nombre), asc(componentes.id)),
    db
      .select({
        id: movimientos.id,
        componenteId: movimientos.componenteId,
        componente: componentes.nombre,
        proyectoId: movimientos.proyectoId,
        tipo: movimientos.tipo,
        cantidad: movimientos.cantidad,
        cantidadAnterior: movimientos.cantidadAnterior,
        cantidadPosterior: movimientos.cantidadPosterior,
        nota: movimientos.nota,
        fecha: movimientos.createdAt,
      })
      .from(movimientos)
      .innerJoin(componentes, eq(componentes.id, movimientos.componenteId))
      .orderBy(desc(movimientos.createdAt), desc(movimientos.id)),
    db.select().from(proyectos).orderBy(asc(proyectos.nombre), asc(proyectos.id)),
    db
      .select({
        id: asignaciones.id,
        proyectoId: asignaciones.proyectoId,
        proyecto: proyectos.nombre,
        componenteId: asignaciones.componenteId,
        componente: componentes.nombre,
        cantidad: asignaciones.cantidad,
        notas: asignaciones.notas,
        creado: asignaciones.createdAt,
        actualizado: asignaciones.updatedAt,
      })
      .from(asignaciones)
      .innerJoin(proyectos, eq(proyectos.id, asignaciones.proyectoId))
      .innerJoin(componentes, eq(componentes.id, asignaciones.componenteId))
      .orderBy(asc(proyectos.nombre), asc(componentes.nombre), asc(asignaciones.id)),
    db.select().from(almacenes).orderBy(asc(almacenes.numero)),
    db
      .select({
        id: compartimentos.id,
        almacenId: compartimentos.almacenId,
        almacenNumero: almacenes.numero,
        numero: compartimentos.numero,
        etiqueta: compartimentos.etiqueta,
        creado: compartimentos.createdAt,
        actualizado: compartimentos.updatedAt,
      })
      .from(compartimentos)
      .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId))
      .orderBy(asc(almacenes.numero), asc(compartimentos.numero)),
    db
      .select({
        componenteId: ubicacionesComponente.componenteId,
        componente: componentes.nombre,
        compartimentoId: ubicacionesComponente.compartimentoId,
        almacenNumero: almacenes.numero,
        compartimentoNumero: compartimentos.numero,
        cantidad: ubicacionesComponente.cantidad,
        creado: ubicacionesComponente.createdAt,
        actualizado: ubicacionesComponente.updatedAt,
      })
      .from(ubicacionesComponente)
      .innerJoin(componentes, eq(componentes.id, ubicacionesComponente.componenteId))
      .innerJoin(compartimentos, eq(compartimentos.id, ubicacionesComponente.compartimentoId))
      .innerJoin(almacenes, eq(almacenes.id, compartimentos.almacenId))
      .orderBy(asc(componentes.nombre), asc(almacenes.numero), asc(compartimentos.numero)),
  ]);

  const filasComponentes: FilaComponente[] = comps.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    categoria: fila.categoria,
    descripcion: fila.descripcion,
    cantidad: fila.cantidad,
    stock_minimo: fila.stockMinimo,
    precio_unitario_ars: fila.precioUnitarioArs,
    vendedor: fila.vendedor,
    url: fila.url,
    imagen_url: fila.imagenUrl,
    estado: fila.estado,
    ubicacion_id: fila.ubicacionId,
    creado: iso(fila.createdAt),
    actualizado: iso(fila.updatedAt),
  }));
  const filasMovimientos: FilaMovimiento[] = movs.map((fila) => ({
    id: fila.id,
    componente_id: fila.componenteId,
    componente: fila.componente,
    proyecto_id: fila.proyectoId,
    tipo: fila.tipo,
    cantidad: fila.cantidad,
    cantidad_anterior: fila.cantidadAnterior,
    cantidad_posterior: fila.cantidadPosterior,
    nota: fila.nota,
    fecha: iso(fila.fecha),
  }));
  const filasProyectos: FilaProyecto[] = proys.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    estado: fila.estado,
    notas: fila.notas,
    creado: iso(fila.createdAt),
    actualizado: iso(fila.updatedAt),
  }));
  const filasAsignaciones: FilaAsignacion[] = asigs.map((fila) => ({
    id: fila.id,
    proyecto_id: fila.proyectoId,
    proyecto: fila.proyecto,
    componente_id: fila.componenteId,
    componente: fila.componente,
    cantidad: fila.cantidad,
    notas: fila.notas,
    creado: iso(fila.creado),
    actualizado: iso(fila.actualizado),
  }));
  const filasAlmacenes: FilaAlmacen[] = alms.map((fila) => ({
    id: fila.id,
    numero: fila.numero,
    codigo: codigoAlmacen(fila.numero),
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    color: fila.color,
    foto_url: fila.fotoUrl,
    creado: iso(fila.createdAt),
    actualizado: iso(fila.updatedAt),
  }));
  const filasCompartimentos: FilaCompartimento[] = compsmtos.map((fila) => ({
    id: fila.id,
    almacen_id: fila.almacenId,
    almacen_numero: fila.almacenNumero,
    codigo: codigoUbicacion(fila.almacenNumero, fila.numero),
    numero: fila.numero,
    etiqueta: fila.etiqueta,
    creado: iso(fila.creado),
    actualizado: iso(fila.actualizado),
  }));
  const filasUbicaciones: FilaUbicacionComponente[] = lugares.map((fila) => ({
    componente_id: fila.componenteId,
    componente: fila.componente,
    compartimento_id: fila.compartimentoId,
    codigo: codigoUbicacion(fila.almacenNumero, fila.compartimentoNumero),
    cantidad: fila.cantidad,
    creado: iso(fila.creado),
    actualizado: iso(fila.actualizado),
  }));

  return {
    version: 1,
    generado_en: new Date().toISOString(),
    componentes: filasComponentes,
    movimientos: filasMovimientos,
    proyectos: filasProyectos,
    asignaciones: filasAsignaciones,
    almacenes: filasAlmacenes,
    compartimentos: filasCompartimentos,
    ubicaciones_componente: filasUbicaciones,
  };
}

function iso(value: Date): string {
  return value.toISOString();
}
