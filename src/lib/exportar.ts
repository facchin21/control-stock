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
  datasheet_url: string | null;
  encapsulado: string | null;
  sku: string | null;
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

export type FilaCompra = {
  id: string;
  origen: string;
  referencia: string | null;
  total_ars: string | null;
  comprada_en: string;
  notas: string | null;
  creado: string;
  actualizado: string;
};

export type FilaCompraItem = {
  id: string;
  compra_id: string;
  componente_id: string | null;
  nombre_raw: string;
  cantidad: number;
  precio_unitario_ars: string | null;
  url: string | null;
  imagen_url: string | null;
  vendedor: string | null;
  creado: string;
  actualizado: string;
};

export type FilaBobina = {
  id: string;
  marca: string;
  material: string;
  color: string;
  diametro_mm: string;
  peso_neto_inicial_g: string;
  peso_vacio_g: string | null;
  peso_restante_g: string;
  precio_ars: string | null;
  almacen_id: string | null;
  url: string | null;
  foto_url: string | null;
  notas: string | null;
  umbral_alerta_g: string;
  estado: string;
  creado: string;
  actualizado: string;
};

export type FilaTrabajoImpresion = {
  id: string;
  nombre: string;
  bobina_id: string;
  proyecto_id: string | null;
  gramos_usados: string;
  costo_ars: string | null;
  estado: string;
  componente_id: string | null;
  cantidad_piezas: number;
  stl_url: string | null;
  notas: string | null;
  creado: string;
  actualizado: string;
};

export type FilaImpresora = {
  id: string;
  nombre: string;
  modelo: string | null;
  llegada: string | null;
  notas: string | null;
  creado: string;
  actualizado: string;
};

export type FilaMantenimiento = {
  id: string;
  impresora_id: string | null;
  componente_id: string | null;
  tipo: string;
  hecho_en: string;
  proximo_en: string | null;
  notas: string | null;
  creado: string;
  actualizado: string;
};

export type FilaSugerencia = {
  id: string;
  ganas: string | null;
  incluir_pendientes: boolean;
  sugerencias: string;
  creado: string;
};

export type FilaReposicion = {
  id: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  stock_minimo: number;
  a_comprar: number;
  estado: string;
  url: string | null;
};

export type BackupTaller = {
  version: 2;
  generado_en: string;
  componentes: FilaComponente[];
  movimientos: FilaMovimiento[];
  proyectos: FilaProyecto[];
  asignaciones: FilaAsignacion[];
  almacenes: FilaAlmacen[];
  compartimentos: FilaCompartimento[];
  ubicaciones_componente: FilaUbicacionComponente[];
  compras: FilaCompra[];
  compra_items: FilaCompraItem[];
  bobinas: FilaBobina[];
  trabajos_impresion: FilaTrabajoImpresion[];
  piezas_impresas: FilaComponente[];
  conteos: FilaMovimiento[];
  impresoras: FilaImpresora[];
  mantenimientos: FilaMantenimiento[];
  sugerencias_generaciones: FilaSugerencia[];
  reposicion: FilaReposicion[];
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
  "datasheet_url",
  "encapsulado",
  "sku",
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
      fila.datasheet_url,
      fila.encapsulado,
      fila.sku,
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

export function csvCompras(filas: readonly FilaCompra[]): string {
  return csvFilas(
    ["id", "origen", "referencia", "total_ars", "comprada_en", "notas", "creado", "actualizado"],
    filas,
  );
}

export function csvCompraItems(filas: readonly FilaCompraItem[]): string {
  return csvFilas(
    [
      "id",
      "compra_id",
      "componente_id",
      "nombre_raw",
      "cantidad",
      "precio_unitario_ars",
      "url",
      "imagen_url",
      "vendedor",
      "creado",
      "actualizado",
    ],
    filas,
  );
}

export function csvBobinas(filas: readonly FilaBobina[]): string {
  return csvFilas(
    [
      "id",
      "marca",
      "material",
      "color",
      "diametro_mm",
      "peso_neto_inicial_g",
      "peso_vacio_g",
      "peso_restante_g",
      "precio_ars",
      "almacen_id",
      "url",
      "foto_url",
      "notas",
      "umbral_alerta_g",
      "estado",
      "creado",
      "actualizado",
    ],
    filas,
  );
}

export function csvTrabajos(filas: readonly FilaTrabajoImpresion[]): string {
  return csvFilas(
    [
      "id",
      "nombre",
      "bobina_id",
      "proyecto_id",
      "gramos_usados",
      "costo_ars",
      "estado",
      "componente_id",
      "cantidad_piezas",
      "stl_url",
      "notas",
      "creado",
      "actualizado",
    ],
    filas,
  );
}

export function csvImpresoras(filas: readonly FilaImpresora[]): string {
  return csvFilas(["id", "nombre", "modelo", "llegada", "notas", "creado", "actualizado"], filas);
}

export function csvMantenimientos(filas: readonly FilaMantenimiento[]): string {
  return csvFilas(
    ["id", "impresora_id", "componente_id", "tipo", "hecho_en", "proximo_en", "notas", "creado", "actualizado"],
    filas,
  );
}

export function csvSugerencias(filas: readonly FilaSugerencia[]): string {
  return csvFilas(["id", "ganas", "incluir_pendientes", "sugerencias", "creado"], filas);
}

export function csvReposicion(filas: readonly FilaReposicion[]): string {
  return csvFilas(
    ["id", "nombre", "categoria", "cantidad", "stock_minimo", "a_comprar", "estado", "url"],
    filas,
  );
}

export function reposicionDe(filas: readonly FilaComponente[]): FilaReposicion[] {
  return filas
    .filter((fila) => fila.estado !== "descartado" && fila.stock_minimo > 0 && fila.cantidad < fila.stock_minimo)
    .map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      categoria: fila.categoria,
      cantidad: fila.cantidad,
      stock_minimo: fila.stock_minimo,
      a_comprar: fila.stock_minimo - fila.cantidad,
      estado: fila.estado,
      url: fila.url,
    }));
}

export function backupJson(backup: BackupTaller): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

function csvFilas<K extends string>(
  columnas: readonly K[],
  filas: readonly Record<K, string | number | boolean | null>[],
): string {
  return documentoCsv(
    columnas,
    filas.map((fila) =>
      columnas.map((columna): string | number | null => {
        const valor = fila[columna];
        if (typeof valor === "boolean") return valor ? "si" : "no";
        return valor;
      }),
    ),
  );
}

export const ARCHIVOS_EXPORTACION = {
  componentes: { nombre: "componentes.csv", tipo: "text/csv; charset=utf-8" },
  movimientos: { nombre: "movimientos.csv", tipo: "text/csv; charset=utf-8" },
  proyectos: { nombre: "proyectos.csv", tipo: "text/csv; charset=utf-8" },
  asignaciones: { nombre: "asignaciones.csv", tipo: "text/csv; charset=utf-8" },
  almacenes: { nombre: "almacenes.csv", tipo: "text/csv; charset=utf-8" },
  compartimentos: { nombre: "compartimentos.csv", tipo: "text/csv; charset=utf-8" },
  ubicaciones: { nombre: "ubicaciones.csv", tipo: "text/csv; charset=utf-8" },
  compras: { nombre: "compras.csv", tipo: "text/csv; charset=utf-8" },
  compra_items: { nombre: "compra-items.csv", tipo: "text/csv; charset=utf-8" },
  bobinas: { nombre: "bobinas.csv", tipo: "text/csv; charset=utf-8" },
  trabajos: { nombre: "trabajos-impresion.csv", tipo: "text/csv; charset=utf-8" },
  piezas: { nombre: "piezas-impresas.csv", tipo: "text/csv; charset=utf-8" },
  conteos: { nombre: "conteos.csv", tipo: "text/csv; charset=utf-8" },
  impresoras: { nombre: "impresoras.csv", tipo: "text/csv; charset=utf-8" },
  mantenimientos: { nombre: "mantenimientos.csv", tipo: "text/csv; charset=utf-8" },
  sugerencias: { nombre: "sugerencias.csv", tipo: "text/csv; charset=utf-8" },
  reposicion: { nombre: "reposicion.csv", tipo: "text/csv; charset=utf-8" },
  backup: { nombre: "taller-backup.json", tipo: "application/json; charset=utf-8" },
} as const;

export type ArchivoExportacion = keyof typeof ARCHIVOS_EXPORTACION;

export function esArchivoExportacion(value: string): value is ArchivoExportacion {
  return Object.prototype.hasOwnProperty.call(ARCHIVOS_EXPORTACION, value);
}
