export const ESTADOS_COMPONENTE = ["en_stock", "pendiente", "descartado"] as const;

export type EstadoComponente = (typeof ESTADOS_COMPONENTE)[number];

export const ESTADO_LABEL: Record<EstadoComponente, string> = {
  en_stock: "En stock",
  pendiente: "Pendiente",
  descartado: "Descartado",
};

export function isEstadoComponente(value: string): value is EstadoComponente {
  return (ESTADOS_COMPONENTE as readonly string[]).includes(value);
}

export const ESTADOS_PROYECTO = ["planificado", "en_armado", "terminado"] as const;

export type EstadoProyecto = (typeof ESTADOS_PROYECTO)[number];

export const ESTADO_PROYECTO_LABEL: Record<EstadoProyecto, string> = {
  planificado: "Planificado",
  en_armado: "En armado",
  terminado: "Terminado",
};

export function isEstadoProyecto(value: string): value is EstadoProyecto {
  return (ESTADOS_PROYECTO as readonly string[]).includes(value);
}

export const TIPOS_UBICACION = ["caja", "cajon"] as const;

export type TipoUbicacion = (typeof TIPOS_UBICACION)[number];

export const TIPOS_MOVIMIENTO = ["entrada", "salida", "ajuste"] as const;

export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const TIPO_MOVIMIENTO_LABEL: Record<TipoMovimiento, string> = {
  entrada: "Ingreso",
  salida: "Egreso",
  ajuste: "Ajuste",
};

export const TIPO_MOVIMIENTO_DETALLE: Record<TipoMovimiento, string> = {
  entrada: "Compra o llegada",
  salida: "Uso o consumo",
  ajuste: "Corrección de conteo",
};
