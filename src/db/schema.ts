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
  primaryKey,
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
 * Modelo del taller. La interfaz usa componentes, movimientos, proyectos y almacenes.
 * `asignaciones.cantidad` es el plan: no descuenta stock hasta Armar.
 * El lugar físico es almacén → compartimento → `ubicaciones_componente`.
 * La suma de esas cantidades se compara con el stock del componente y no lo modifica.
 * La tabla `ubicaciones` queda sin uso en la interfaz.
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
    datasheetUrl: text("datasheet_url"),
    encapsulado: text("encapsulado"),
    sku: text("sku"),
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

/** Tupper, caja o cajón. `numero` es el contador humano (T-01) y no se reutiliza. */
export const almacenes = pgTable(
  "almacenes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    numero: integer("numero")
      .generatedAlwaysAsIdentity({
        name: "almacenes_numero_seq",
        startWith: 1,
        increment: 1,
        minValue: 1,
      })
      .notNull(),
    nombre: text("nombre").notNull(),
    descripcion: text("descripcion"),
    color: text("color"),
    fotoUrl: text("foto_url"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("almacenes_numero_uq").on(table.numero),
    check("almacenes_numero_ck", sql`${table.numero} > 0`),
    check(
      "almacenes_color_ck",
      sql`${table.color} is null or ${table.color} in ('amarillo', 'cobre', 'verde', 'azul', 'rojo', 'violeta', 'piedra')`,
    ),
  ],
);

/** Espacio numerado 1..N dentro de un almacén. El número no se reordena. */
export const compartimentos = pgTable(
  "compartimentos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    almacenId: uuid("almacen_id")
      .notNull()
      .references(() => almacenes.id, { onDelete: "cascade" }),
    numero: integer("numero").notNull(),
    etiqueta: text("etiqueta"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("compartimentos_almacen_numero_uq").on(table.almacenId, table.numero),
    index("compartimentos_almacen_idx").on(table.almacenId),
    check("compartimentos_numero_ck", sql`${table.numero} >= 1`),
  ],
);

/**
 * Cuánto de un componente hay en un compartimento.
 * Borrar el componente borra sus lugares. Borrar el compartimento se rechaza si hay filas.
 */
export const ubicacionesComponente = pgTable(
  "ubicaciones_componente",
  {
    componenteId: uuid("componente_id")
      .notNull()
      .references(() => componentes.id, { onDelete: "cascade" }),
    compartimentoId: uuid("compartimento_id")
      .notNull()
      .references(() => compartimentos.id, { onDelete: "restrict" }),
    cantidad: integer("cantidad").notNull(),
    ...timestamps(),
  },
  (table) => [
    primaryKey({
      name: "ubicaciones_componente_pk",
      columns: [table.componenteId, table.compartimentoId],
    }),
    index("ubicaciones_componente_compartimento_idx").on(table.compartimentoId),
    check("ubicaciones_componente_cantidad_ck", sql`${table.cantidad} > 0`),
  ],
);

/** Bobina de filamento. Los pesos van en gramos, con decimales. */
export const bobinas = pgTable(
  "bobinas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    marca: text("marca").notNull(),
    material: text("material").notNull(),
    color: text("color").notNull(),
    diametroMm: numeric("diametro_mm", { precision: 4, scale: 2 }).notNull().default("1.75"),
    pesoNetoInicialG: numeric("peso_neto_inicial_g", { precision: 10, scale: 2 }).notNull(),
    pesoVacioG: numeric("peso_vacio_g", { precision: 10, scale: 2 }),
    pesoRestanteG: numeric("peso_restante_g", { precision: 10, scale: 2 }).notNull(),
    precioArs: numeric("precio_ars", { precision: 12, scale: 2 }),
    almacenId: uuid("almacen_id").references(() => almacenes.id, { onDelete: "set null" }),
    url: text("url"),
    fotoUrl: text("foto_url"),
    notas: text("notas"),
    umbralAlertaG: numeric("umbral_alerta_g", { precision: 10, scale: 2 }).notNull().default("50.00"),
    estado: text("estado").notNull().default("activa"),
    ...timestamps(),
  },
  (table) => [
    index("bobinas_estado_idx").on(table.estado),
    index("bobinas_material_idx").on(table.material),
    index("bobinas_almacen_idx").on(table.almacenId),
    check("bobinas_diametro_ck", sql`${table.diametroMm} > 0 and ${table.diametroMm} <= 5`),
    check(
      "bobinas_pesos_ck",
      sql`${table.pesoNetoInicialG} > 0 and ${table.pesoRestanteG} >= 0 and (${table.pesoVacioG} is null or ${table.pesoVacioG} >= 0) and ${table.umbralAlertaG} >= 0`,
    ),
    check(
      "bobinas_precio_ck",
      sql`${table.precioArs} is null or ${table.precioArs} >= 0`,
    ),
    check(
      "bobinas_estado_ck",
      sql`${table.estado} in ('activa', 'agotada', 'archivada')`,
    ),
  ],
);

/** Trabajo de impresión. Los gramos se descuentan al marcarlo listo o fallido. */
export const trabajosImpresion = pgTable(
  "trabajos_impresion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull(),
    bobinaId: uuid("bobina_id")
      .notNull()
      .references(() => bobinas.id, { onDelete: "restrict" }),
    proyectoId: uuid("proyecto_id").references(() => proyectos.id, { onDelete: "set null" }),
    gramosUsados: numeric("gramos_usados", { precision: 10, scale: 2 }).notNull().default("0"),
    costoArs: numeric("costo_ars", { precision: 12, scale: 2 }),
    estado: text("estado").notNull().default("en_cola"),
    componenteId: uuid("componente_id").references(() => componentes.id, { onDelete: "set null" }),
    cantidadPiezas: integer("cantidad_piezas").notNull().default(1),
    stlUrl: text("stl_url"),
    notas: text("notas"),
    ...timestamps(),
  },
  (table) => [
    index("trabajos_impresion_bobina_idx").on(table.bobinaId),
    index("trabajos_impresion_estado_idx").on(table.estado),
    index("trabajos_impresion_proyecto_idx").on(table.proyectoId),
    index("trabajos_impresion_componente_idx").on(table.componenteId),
    check("trabajos_impresion_gramos_ck", sql`${table.gramosUsados} >= 0`),
    check("trabajos_impresion_piezas_ck", sql`${table.cantidadPiezas} >= 1`),
    check(
      "trabajos_impresion_costo_ck",
      sql`${table.costoArs} is null or ${table.costoArs} >= 0`,
    ),
    check(
      "trabajos_impresion_estado_ck",
      sql`${table.estado} in ('en_cola', 'imprimiendo', 'listo', 'fallido')`,
    ),
  ],
);

/** Compra pegada (Mercado Libre o manual). La referencia evita cargar dos veces el mismo pegado. */
export const compras = pgTable(
  "compras",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    origen: text("origen").notNull(),
    referencia: text("referencia"),
    totalArs: numeric("total_ars", { precision: 12, scale: 2 }),
    compradaEn: timestamp("comprada_en", { withTimezone: true }).notNull().defaultNow(),
    notas: text("notas"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("compras_referencia_uq").on(table.referencia),
    index("compras_fecha_idx").on(table.compradaEn),
    check("compras_origen_ck", sql`${table.origen} in ('mercadolibre', 'manual')`),
    check("compras_total_ck", sql`${table.totalArs} is null or ${table.totalArs} >= 0`),
  ],
);

export const compraItems = pgTable(
  "compra_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    compraId: uuid("compra_id")
      .notNull()
      .references(() => compras.id, { onDelete: "cascade" }),
    componenteId: uuid("componente_id").references(() => componentes.id, { onDelete: "set null" }),
    nombreRaw: text("nombre_raw").notNull(),
    cantidad: integer("cantidad").notNull(),
    precioUnitarioArs: numeric("precio_unitario_ars", { precision: 12, scale: 2 }),
    url: text("url"),
    imagenUrl: text("imagen_url"),
    vendedor: text("vendedor"),
    ...timestamps(),
  },
  (table) => [
    index("compra_items_compra_idx").on(table.compraId),
    index("compra_items_componente_idx").on(table.componenteId),
    check("compra_items_cantidad_ck", sql`${table.cantidad} > 0`),
    check(
      "compra_items_precio_ck",
      sql`${table.precioUnitarioArs} is null or ${table.precioUnitarioArs} >= 0`,
    ),
  ],
);

/** La máquina del taller. No hay telemetría: solo la ficha y la bitácora. */
export const impresoras = pgTable("impresoras", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: text("nombre").notNull(),
  modelo: text("modelo"),
  llegada: timestamp("llegada", { withTimezone: true }),
  notas: text("notas"),
  ...timestamps(),
});

export const mantenimientos = pgTable(
  "mantenimientos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    impresoraId: uuid("impresora_id").references(() => impresoras.id, { onDelete: "cascade" }),
    componenteId: uuid("componente_id").references(() => componentes.id, { onDelete: "cascade" }),
    tipo: text("tipo").notNull(),
    hechoEn: timestamp("hecho_en", { withTimezone: true }).notNull().defaultNow(),
    proximoEn: timestamp("proximo_en", { withTimezone: true }),
    notas: text("notas"),
    ...timestamps(),
  },
  (table) => [
    index("mantenimientos_impresora_idx").on(table.impresoraId),
    index("mantenimientos_componente_idx").on(table.componenteId),
    index("mantenimientos_proximo_idx").on(table.proximoEn),
    check(
      "mantenimientos_tipo_ck",
      sql`${table.tipo} in ('limpieza', 'nozzle', 'lubricacion', 'reparacion', 'firmware', 'otro')`,
    ),
    check(
      "mantenimientos_destino_ck",
      sql`${table.impresoraId} is not null or ${table.componenteId} is not null`,
    ),
  ],
);
