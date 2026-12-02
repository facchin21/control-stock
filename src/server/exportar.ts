import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  almacenes,
  asignaciones,
  bobinas,
  compraItems,
  compras,
  compartimentos,
  componentes,
  impresoras,
  mantenimientos,
  movimientos,
  proyectos,
  sugerenciasGeneraciones,
  trabajosImpresion,
  ubicacionesComponente,
} from "@/db/schema";
import { codigoAlmacen, codigoUbicacion } from "@/lib/almacenes";
import {
  backupJson,
  csvAlmacenes,
  csvAsignaciones,
  csvBobinas,
  csvCompraItems,
  csvCompartimentos,
  csvComponentes,
  csvCompras,
  csvImpresoras,
  csvMantenimientos,
  csvMovimientos,
  csvProyectos,
  csvReposicion,
  csvSugerencias,
  csvTrabajos,
  csvUbicaciones,
  reposicionDe,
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
import { ALMACENES_TAG, COMPONENTES_TAG, COMPRAS_TAG, IMPRESION_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG, SUGERENCIAS_TAG } from "@/lib/tags";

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
    case "compras":
      return csvCompras(datos.compras);
    case "compra_items":
      return csvCompraItems(datos.compra_items);
    case "bobinas":
      return csvBobinas(datos.bobinas);
    case "trabajos":
      return csvTrabajos(datos.trabajos_impresion);
    case "piezas":
      return csvComponentes(datos.piezas_impresas);
    case "conteos":
      return csvMovimientos(datos.conteos);
    case "impresoras":
      return csvImpresoras(datos.impresoras);
    case "mantenimientos":
      return csvMantenimientos(datos.mantenimientos);
    case "sugerencias":
      return csvSugerencias(datos.sugerencias_generaciones);
    case "reposicion":
      return csvReposicion(datos.reposicion);
    case "backup":
      return backupJson(datos);
  }
}

async function loadExportacion(): Promise<BackupTaller> {
  "use cache: private";
  cacheTag(COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG, ALMACENES_TAG, COMPRAS_TAG, IMPRESION_TAG, SUGERENCIAS_TAG);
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
    datasheet_url: fila.datasheetUrl,
    encapsulado: fila.encapsulado,
    sku: fila.sku,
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

  const [filasCompras, filasItems, filasBobinas, filasTrabajos, filasImpresoras, filasMantenimientos, filasSugerencias] =
    await Promise.all([
      loadCompras(db),
      loadCompraItems(db),
      loadBobinas(db),
      loadTrabajos(db),
      loadImpresoras(db),
      loadMantenimientos(db),
      loadSugerencias(db),
    ]);

  return {
    version: 2,
    generado_en: new Date().toISOString(),
    componentes: filasComponentes,
    movimientos: filasMovimientos,
    proyectos: filasProyectos,
    asignaciones: filasAsignaciones,
    almacenes: filasAlmacenes,
    compartimentos: filasCompartimentos,
    ubicaciones_componente: filasUbicaciones,
    compras: filasCompras,
    compra_items: filasItems,
    bobinas: filasBobinas,
    trabajos_impresion: filasTrabajos,
    piezas_impresas: filasComponentes.filter((fila) => fila.categoria === "pieza_impresa"),
    conteos: filasMovimientos.filter((fila) => fila.nota === "Conteo físico"),
    impresoras: filasImpresoras,
    mantenimientos: filasMantenimientos,
    sugerencias_generaciones: filasSugerencias,
    reposicion: reposicionDe(filasComponentes),
  };
}

function loadCompras(db: ReturnType<typeof getDb>): Promise<BackupTaller["compras"]> {
  return db
    .select()
    .from(compras)
    .orderBy(desc(compras.compradaEn), asc(compras.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        origen: fila.origen,
        referencia: fila.referencia,
        total_ars: fila.totalArs,
        comprada_en: iso(fila.compradaEn),
        notas: fila.notas,
        creado: iso(fila.createdAt),
        actualizado: iso(fila.updatedAt),
      })),
    );
}

function loadCompraItems(db: ReturnType<typeof getDb>): Promise<BackupTaller["compra_items"]> {
  return db
    .select()
    .from(compraItems)
    .orderBy(asc(compraItems.compraId), asc(compraItems.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        compra_id: fila.compraId,
        componente_id: fila.componenteId,
        nombre_raw: fila.nombreRaw,
        cantidad: fila.cantidad,
        precio_unitario_ars: fila.precioUnitarioArs,
        url: fila.url,
        imagen_url: fila.imagenUrl,
        vendedor: fila.vendedor,
        creado: iso(fila.createdAt),
        actualizado: iso(fila.updatedAt),
      })),
    );
}

function loadBobinas(db: ReturnType<typeof getDb>): Promise<BackupTaller["bobinas"]> {
  return db
    .select()
    .from(bobinas)
    .orderBy(asc(bobinas.material), asc(bobinas.color), asc(bobinas.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        marca: fila.marca,
        material: fila.material,
        color: fila.color,
        diametro_mm: fila.diametroMm,
        peso_neto_inicial_g: fila.pesoNetoInicialG,
        peso_vacio_g: fila.pesoVacioG,
        peso_restante_g: fila.pesoRestanteG,
        precio_ars: fila.precioArs,
        almacen_id: fila.almacenId,
        url: fila.url,
        foto_url: fila.fotoUrl,
        notas: fila.notas,
        umbral_alerta_g: fila.umbralAlertaG,
        estado: fila.estado,
        creado: iso(fila.createdAt),
        actualizado: iso(fila.updatedAt),
      })),
    );
}

function loadTrabajos(db: ReturnType<typeof getDb>): Promise<BackupTaller["trabajos_impresion"]> {
  return db
    .select()
    .from(trabajosImpresion)
    .orderBy(desc(trabajosImpresion.createdAt), asc(trabajosImpresion.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        nombre: fila.nombre,
        bobina_id: fila.bobinaId,
        proyecto_id: fila.proyectoId,
        gramos_usados: fila.gramosUsados,
        costo_ars: fila.costoArs,
        estado: fila.estado,
        componente_id: fila.componenteId,
        cantidad_piezas: fila.cantidadPiezas,
        stl_url: fila.stlUrl,
        notas: fila.notas,
        creado: iso(fila.createdAt),
        actualizado: iso(fila.updatedAt),
      })),
    );
}

function loadImpresoras(db: ReturnType<typeof getDb>): Promise<BackupTaller["impresoras"]> {
  return db
    .select()
    .from(impresoras)
    .orderBy(asc(impresoras.nombre), asc(impresoras.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        nombre: fila.nombre,
        modelo: fila.modelo,
        llegada: fila.llegada ? iso(fila.llegada) : null,
        notas: fila.notas,
        creado: iso(fila.createdAt),
        actualizado: iso(fila.updatedAt),
      })),
    );
}

function loadMantenimientos(db: ReturnType<typeof getDb>): Promise<BackupTaller["mantenimientos"]> {
  return db
    .select()
    .from(mantenimientos)
    .orderBy(desc(mantenimientos.hechoEn), asc(mantenimientos.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        impresora_id: fila.impresoraId,
        componente_id: fila.componenteId,
        tipo: fila.tipo,
        hecho_en: iso(fila.hechoEn),
        proximo_en: fila.proximoEn ? iso(fila.proximoEn) : null,
        notas: fila.notas,
        creado: iso(fila.createdAt),
        actualizado: iso(fila.updatedAt),
      })),
    );
}

function loadSugerencias(db: ReturnType<typeof getDb>): Promise<BackupTaller["sugerencias_generaciones"]> {
  return db
    .select()
    .from(sugerenciasGeneraciones)
    .orderBy(desc(sugerenciasGeneraciones.createdAt), asc(sugerenciasGeneraciones.id))
    .then((filas) =>
      filas.map((fila) => ({
        id: fila.id,
        ganas: fila.ganas,
        incluir_pendientes: fila.incluirPendientes,
        sugerencias: JSON.stringify(fila.sugerencias),
        creado: iso(fila.createdAt),
      })),
    );
}

function iso(value: Date): string {
  return value.toISOString();
}
