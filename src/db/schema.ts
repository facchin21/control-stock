import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  ESTADOS_COMPONENTE,
  ESTADOS_PROYECTO,
  TIPOS_MOVIMIENTO,
  TIPOS_UBICACION,
} from "../lib/estados";
import type { Sugerencia } from "../lib/sugerencias";

/**
 * Modelo del taller. La interfaz usa componentes, movimientos y proyectos.
 * `asignaciones.cantidad` es el plan: no descuenta stock hasta Armar.
 * Ubicaciones quedan para el lugar físico.
 */

export const estadoComponente = pgEnum("estado_componente", [...ESTADOS_COMPONENTE]);
export const estadoProyecto = pgEnum("estado_proyecto", [...ESTADOS_PROYECTO]);
export const tipoUbicacion = pgEnum("tipo_ubicacion", [...TIPOS_UBICACION]);
export const tipoMovimiento = pgEnum("tipo_movimiento", [...TIPOS_MOVIMIENTO]);

function timestamps() {
  return {
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  };
}

export const ubicaciones = pgTable(
  "ubicaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull(),
    tipo: tipoUbicacion("tipo").notNull(),
    descripcion: text("descripcion"),
    ubicacionPadreId: uuid("ubicacion_padre_id").references((): AnyPgColumn => ubicaciones.id, {
      onDelete: "set null",
    }),
    ...timestamps(),
  },
  (table) => [
    index("ubicaciones_padre_idx").on(table.ubicacionPadreId),
    index("ubicaciones_tipo_idx").on(table.tipo),
  ],
);

export const componentes = pgTable(
  "componentes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull(),
    categoria: text("categoria").notNull(),
    descripcion: text("descripcion"),
    cantidad: integer("cantidad").notNull().default(0),
    stockMinimo: integer("stock_minimo").notNull().default(0),
    precioUnitarioArs: numeric("precio_unitario_ars", { precision: 12, scale: 2 }),
    vendedor: text("vendedor"),
    url: text("url"),
    imagenUrl: text("imagen_url"),
    estado: estadoComponente("estado").notNull().default("en_stock"),
    ubicacionId: uuid("ubicacion_id").references(() => ubicaciones.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [
    index("componentes_categoria_idx").on(table.categoria),
    index("componentes_estado_idx").on(table.estado),
    index("componentes_nombre_idx").on(table.nombre),
    index("componentes_ubicacion_idx").on(table.ubicacionId),
    check("componentes_cantidad_ck", sql`${table.cantidad} >= 0`),
    check("componentes_stock_minimo_ck", sql`${table.stockMinimo} >= 0`),
    check(
      "componentes_precio_ck",
      sql`${table.precioUnitarioArs} is null or ${table.precioUnitarioArs} >= 0`,
    ),
  ],
);

export const proyectos = pgTable(
  "proyectos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull(),
    descripcion: text("descripcion"),
    estado: estadoProyecto("estado").notNull().default("planificado"),
    notas: text("notas"),
    ...timestamps(),
  },
  (table) => [uniqueIndex("proyectos_nombre_uq").on(table.nombre)],
);

export const asignaciones = pgTable(
  "asignaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    componenteId: uuid("componente_id")
      .notNull()
      .references(() => componentes.id, { onDelete: "cascade" }),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    cantidad: integer("cantidad").notNull(),
    notas: text("notas"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("asignaciones_componente_proyecto_uq").on(table.componenteId, table.proyectoId),
    index("asignaciones_proyecto_idx").on(table.proyectoId),
    check("asignaciones_cantidad_ck", sql`${table.cantidad} > 0`),
  ],
);

export const movimientos = pgTable(
  "movimientos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    componenteId: uuid("componente_id")
      .notNull()
      .references(() => componentes.id, { onDelete: "restrict" }),
    proyectoId: uuid("proyecto_id").references(() => proyectos.id, { onDelete: "set null" }),
    tipo: tipoMovimiento("tipo").notNull(),
    cantidad: integer("cantidad").notNull(),
    cantidadAnterior: integer("cantidad_anterior").notNull(),
    cantidadPosterior: integer("cantidad_posterior").notNull(),
    nota: text("nota"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("movimientos_componente_fecha_idx").on(table.componenteId, table.createdAt),
    index("movimientos_proyecto_idx").on(table.proyectoId),
    check("movimientos_cantidad_ck", sql`${table.cantidad} > 0`),
    check(
      "movimientos_stock_ck",
      sql`${table.cantidadAnterior} >= 0 and ${table.cantidadPosterior} >= 0`,
    ),
  ],
);

/** Cada fila es una tanda pedida a propósito. Volver a la página lee la última y no llama al modelo. */
export const sugerenciasGeneraciones = pgTable(
  "sugerencias_generaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ganas: text("ganas"),
    incluirPendientes: boolean("incluir_pendientes").notNull().default(false),
    sugerencias: jsonb("sugerencias").$type<Sugerencia[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("sugerencias_generaciones_created_idx").on(table.createdAt)],
);
