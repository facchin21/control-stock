import { documentoCsv } from "./csv";

/**
 * Filas planas, listas para CSV o JSON. Las fechas van en UTC (ISO).
 * Los nombres de columna no llevan tilde para que se puedan reimportar.
 */

export type FilaComponente = {
  id: string;
  nombre: string;
  categoria: string;
  descripcion: string | null;
  cantidad: number;
  stock_minimo: number;
  precio_unitario_ars: string | null;
  vendedor: string | null;
  url: string | null;
  imagen_url: string | null;
  estado: string;
  ubicacion_id: string | null;
  creado: string;
  actualizado: string;
};

export type FilaMovimiento = {
  id: string;
  componente_id: string;
  componente: string;
  proyecto_id: string | null;
  tipo: string;
  cantidad: number;
  cantidad_anterior: number;
  cantidad_posterior: number;
  nota: string | null;
  fecha: string;
};

export type FilaProyecto = {
  id: string;
  nombre: string;
  descripcion: string | null;
  estado: string;
  notas: string | null;
  creado: string;
  actualizado: string;
};

export type FilaAsignacion = {
  id: string;
  proyecto_id: string;
  proyecto: string;
  componente_id: string;
  componente: string;
  cantidad: number;
  notas: string | null;
  creado: string;
  actualizado: string;
};

export type FilaAlmacen = {
  id: string;
  numero: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  color: string | null;
  foto_url: string | null;
  creado: string;
  actualizado: string;
};

export type FilaCompartimento = {
  id: string;
  almacen_id: string;
  almacen_numero: number;
  codigo: string;
  numero: number;
  etiqueta: string | null;
  creado: string;
  actualizado: string;
};

export type FilaUbicacionComponente = {
  componente_id: string;
  componente: string;
  compartimento_id: string;
  codigo: string;
  cantidad: number;
  creado: string;
  actualizado: string;
};

export type BackupTaller = {
  version: 1;
  generado_en: string;
  componentes: FilaComponente[];
  movimientos: FilaMovimiento[];
  proyectos: FilaProyecto[];
  asignaciones: FilaAsignacion[];
  almacenes: FilaAlmacen[];
  compartimentos: FilaCompartimento[];
  ubicaciones_componente: FilaUbicacionComponente[];
};

const COLUMNAS_COMPONENTES = [
  "id",
  "nombre",
  "categoria",
  "descripcion",
  "cantidad",
  "stock_minimo",
  "precio_unitario_ars",
  "vendedor",
  "url",
  "imagen_url",
  "estado",
  "ubicacion_id",
  "creado",
  "actualizado",
] as const;

const COLUMNAS_MOVIMIENTOS = [
  "id",
  "componente_id",
  "componente",
  "proyecto_id",
  "tipo",
  "cantidad",
  "cantidad_anterior",
  "cantidad_posterior",
  "nota",
  "fecha",
] as const;

const COLUMNAS_PROYECTOS = ["id", "nombre", "descripcion", "estado", "notas", "creado", "actualizado"] as const;

const COLUMNAS_ASIGNACIONES = [
  "id",
  "proyecto_id",
  "proyecto",
  "componente_id",
  "componente",
  "cantidad",
  "notas",
  "creado",
  "actualizado",
] as const;

const COLUMNAS_ALMACENES = [
  "id",
  "numero",
  "codigo",
  "nombre",
  "descripcion",
  "color",
  "foto_url",
  "creado",
  "actualizado",
] as const;

const COLUMNAS_COMPARTIMENTOS = [
  "id",
  "almacen_id",
  "almacen_numero",
  "codigo",
  "numero",
  "etiqueta",
  "creado",
  "actualizado",
] as const;

const COLUMNAS_UBICACIONES = [
  "componente_id",
  "componente",
  "compartimento_id",
  "codigo",
  "cantidad",
  "creado",
  "actualizado",
] as const;

export function csvComponentes(filas: readonly FilaComponente[]): string {
  return documentoCsv(
    COLUMNAS_COMPONENTES,
    filas.map((fila) => [
      fila.id,
      fila.nombre,
      fila.categoria,
      fila.descripcion,
      fila.cantidad,
      fila.stock_minimo,
      fila.precio_unitario_ars,
      fila.vendedor,
      fila.url,
      fila.imagen_url,
      fila.estado,
      fila.ubicacion_id,
      fila.creado,
      fila.actualizado,
    ]),
  );
}

export function csvMovimientos(filas: readonly FilaMovimiento[]): string {
  return documentoCsv(
    COLUMNAS_MOVIMIENTOS,
    filas.map((fila) => [
      fila.id,
      fila.componente_id,
      fila.componente,
      fila.proyecto_id,
      fila.tipo,
      fila.cantidad,
      fila.cantidad_anterior,
      fila.cantidad_posterior,
      fila.nota,
      fila.fecha,
    ]),
  );
}

export function csvProyectos(filas: readonly FilaProyecto[]): string {
  return documentoCsv(
    COLUMNAS_PROYECTOS,
    filas.map((fila) => [fila.id, fila.nombre, fila.descripcion, fila.estado, fila.notas, fila.creado, fila.actualizado]),
  );
}

export function csvAsignaciones(filas: readonly FilaAsignacion[]): string {
  return documentoCsv(
    COLUMNAS_ASIGNACIONES,
    filas.map((fila) => [
      fila.id,
      fila.proyecto_id,
      fila.proyecto,
      fila.componente_id,
      fila.componente,
      fila.cantidad,
      fila.notas,
      fila.creado,
      fila.actualizado,
    ]),
  );
}

export function csvAlmacenes(filas: readonly FilaAlmacen[]): string {
  return documentoCsv(
    COLUMNAS_ALMACENES,
    filas.map((fila) => [
      fila.id,
      fila.numero,
      fila.codigo,
      fila.nombre,
      fila.descripcion,
      fila.color,
      fila.foto_url,
      fila.creado,
      fila.actualizado,
    ]),
  );
}

export function csvCompartimentos(filas: readonly FilaCompartimento[]): string {
  return documentoCsv(
    COLUMNAS_COMPARTIMENTOS,
    filas.map((fila) => [
      fila.id,
      fila.almacen_id,
      fila.almacen_numero,
      fila.codigo,
      fila.numero,
      fila.etiqueta,
      fila.creado,
      fila.actualizado,
    ]),
  );
}

export function csvUbicaciones(filas: readonly FilaUbicacionComponente[]): string {
  return documentoCsv(
    COLUMNAS_UBICACIONES,
    filas.map((fila) => [
      fila.componente_id,
      fila.componente,
      fila.compartimento_id,
      fila.codigo,
      fila.cantidad,
      fila.creado,
      fila.actualizado,
    ]),
  );
}

export function backupJson(backup: BackupTaller): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

export const ARCHIVOS_EXPORTACION = {
  componentes: { nombre: "componentes.csv", tipo: "text/csv; charset=utf-8" },
  movimientos: { nombre: "movimientos.csv", tipo: "text/csv; charset=utf-8" },
  proyectos: { nombre: "proyectos.csv", tipo: "text/csv; charset=utf-8" },
  asignaciones: { nombre: "asignaciones.csv", tipo: "text/csv; charset=utf-8" },
  almacenes: { nombre: "almacenes.csv", tipo: "text/csv; charset=utf-8" },
  compartimentos: { nombre: "compartimentos.csv", tipo: "text/csv; charset=utf-8" },
  ubicaciones: { nombre: "ubicaciones.csv", tipo: "text/csv; charset=utf-8" },
  backup: { nombre: "taller-backup.json", tipo: "application/json; charset=utf-8" },
} as const;

export type ArchivoExportacion = keyof typeof ARCHIVOS_EXPORTACION;

export function esArchivoExportacion(value: string): value is ArchivoExportacion {
  return Object.prototype.hasOwnProperty.call(ARCHIVOS_EXPORTACION, value);
}
