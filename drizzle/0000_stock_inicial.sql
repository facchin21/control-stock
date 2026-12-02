CREATE TYPE "public"."estado_componente" AS ENUM('en_stock', 'pendiente', 'descartado');--> statement-breakpoint
CREATE TYPE "public"."estado_proyecto" AS ENUM('idea', 'activo', 'pausado', 'terminado');--> statement-breakpoint
CREATE TYPE "public"."tipo_movimiento" AS ENUM('entrada', 'salida', 'ajuste');--> statement-breakpoint
CREATE TYPE "public"."tipo_ubicacion" AS ENUM('caja', 'cajon');--> statement-breakpoint
CREATE TABLE "asignaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"componente_id" uuid NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"cantidad" integer NOT NULL,
	"notas" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asignaciones_cantidad_ck" CHECK ("asignaciones"."cantidad" > 0)
);
--> statement-breakpoint
CREATE TABLE "componentes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"categoria" text NOT NULL,
	"descripcion" text,
	"cantidad" integer DEFAULT 0 NOT NULL,
	"stock_minimo" integer DEFAULT 0 NOT NULL,
	"precio_unitario_ars" numeric(12, 2),
	"vendedor" text,
	"url" text,
	"estado" "estado_componente" DEFAULT 'en_stock' NOT NULL,
	"ubicacion_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "componentes_cantidad_ck" CHECK ("componentes"."cantidad" >= 0),
	CONSTRAINT "componentes_stock_minimo_ck" CHECK ("componentes"."stock_minimo" >= 0),
	CONSTRAINT "componentes_precio_ck" CHECK ("componentes"."precio_unitario_ars" is null or "componentes"."precio_unitario_ars" >= 0)
);
--> statement-breakpoint
CREATE TABLE "movimientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"componente_id" uuid NOT NULL,
	"proyecto_id" uuid,
	"tipo" "tipo_movimiento" NOT NULL,
	"cantidad" integer NOT NULL,
	"cantidad_anterior" integer NOT NULL,
	"cantidad_posterior" integer NOT NULL,
	"nota" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movimientos_cantidad_ck" CHECK ("movimientos"."cantidad" > 0),
	CONSTRAINT "movimientos_stock_ck" CHECK ("movimientos"."cantidad_anterior" >= 0 and "movimientos"."cantidad_posterior" >= 0)
);
--> statement-breakpoint
CREATE TABLE "proyectos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"estado" "estado_proyecto" DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ubicaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"tipo" "tipo_ubicacion" NOT NULL,
	"descripcion" text,
	"ubicacion_padre_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "asignaciones" ADD CONSTRAINT "asignaciones_componente_id_componentes_id_fk" FOREIGN KEY ("componente_id") REFERENCES "public"."componentes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignaciones" ADD CONSTRAINT "asignaciones_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "componentes" ADD CONSTRAINT "componentes_ubicacion_id_ubicaciones_id_fk" FOREIGN KEY ("ubicacion_id") REFERENCES "public"."ubicaciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_componente_id_componentes_id_fk" FOREIGN KEY ("componente_id") REFERENCES "public"."componentes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ubicaciones" ADD CONSTRAINT "ubicaciones_ubicacion_padre_id_ubicaciones_id_fk" FOREIGN KEY ("ubicacion_padre_id") REFERENCES "public"."ubicaciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "asignaciones_componente_proyecto_uq" ON "asignaciones" USING btree ("componente_id","proyecto_id");--> statement-breakpoint
CREATE INDEX "asignaciones_proyecto_idx" ON "asignaciones" USING btree ("proyecto_id");--> statement-breakpoint
CREATE INDEX "componentes_categoria_idx" ON "componentes" USING btree ("categoria");--> statement-breakpoint
CREATE INDEX "componentes_estado_idx" ON "componentes" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "componentes_nombre_idx" ON "componentes" USING btree ("nombre");--> statement-breakpoint
CREATE INDEX "componentes_ubicacion_idx" ON "componentes" USING btree ("ubicacion_id");--> statement-breakpoint
CREATE INDEX "movimientos_componente_fecha_idx" ON "movimientos" USING btree ("componente_id","created_at");--> statement-breakpoint
CREATE INDEX "movimientos_proyecto_idx" ON "movimientos" USING btree ("proyecto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proyectos_nombre_uq" ON "proyectos" USING btree ("nombre");--> statement-breakpoint
CREATE INDEX "ubicaciones_padre_idx" ON "ubicaciones" USING btree ("ubicacion_padre_id");--> statement-breakpoint
CREATE INDEX "ubicaciones_tipo_idx" ON "ubicaciones" USING btree ("tipo");--> statement-breakpoint
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER asignaciones_set_updated_at
BEFORE UPDATE ON asignaciones
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER componentes_set_updated_at
BEFORE UPDATE ON componentes
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER proyectos_set_updated_at
BEFORE UPDATE ON proyectos
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER ubicaciones_set_updated_at
BEFORE UPDATE ON ubicaciones
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();