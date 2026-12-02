CREATE TABLE "bobinas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"marca" text NOT NULL,
	"material" text NOT NULL,
	"color" text NOT NULL,
	"diametro_mm" numeric(4, 2) DEFAULT '1.75' NOT NULL,
	"peso_neto_inicial_g" numeric(10, 2) NOT NULL,
	"peso_vacio_g" numeric(10, 2),
	"peso_restante_g" numeric(10, 2) NOT NULL,
	"precio_ars" numeric(12, 2),
	"almacen_id" uuid,
	"url" text,
	"foto_url" text,
	"notas" text,
	"umbral_alerta_g" numeric(10, 2) DEFAULT '50.00' NOT NULL,
	"estado" text DEFAULT 'activa' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bobinas_diametro_ck" CHECK ("bobinas"."diametro_mm" > 0 and "bobinas"."diametro_mm" <= 5),
	CONSTRAINT "bobinas_pesos_ck" CHECK ("bobinas"."peso_neto_inicial_g" > 0 and "bobinas"."peso_restante_g" >= 0 and ("bobinas"."peso_vacio_g" is null or "bobinas"."peso_vacio_g" >= 0) and "bobinas"."umbral_alerta_g" >= 0),
	CONSTRAINT "bobinas_precio_ck" CHECK ("bobinas"."precio_ars" is null or "bobinas"."precio_ars" >= 0),
	CONSTRAINT "bobinas_estado_ck" CHECK ("bobinas"."estado" in ('activa', 'agotada', 'archivada'))
);
--> statement-breakpoint
CREATE TABLE "trabajos_impresion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"bobina_id" uuid NOT NULL,
	"proyecto_id" uuid,
	"gramos_usados" numeric(10, 2) DEFAULT '0' NOT NULL,
	"costo_ars" numeric(12, 2),
	"estado" text DEFAULT 'en_cola' NOT NULL,
	"componente_id" uuid,
	"cantidad_piezas" integer DEFAULT 1 NOT NULL,
	"stl_url" text,
	"notas" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trabajos_impresion_gramos_ck" CHECK ("trabajos_impresion"."gramos_usados" >= 0),
	CONSTRAINT "trabajos_impresion_piezas_ck" CHECK ("trabajos_impresion"."cantidad_piezas" >= 1),
	CONSTRAINT "trabajos_impresion_costo_ck" CHECK ("trabajos_impresion"."costo_ars" is null or "trabajos_impresion"."costo_ars" >= 0),
	CONSTRAINT "trabajos_impresion_estado_ck" CHECK ("trabajos_impresion"."estado" in ('en_cola', 'imprimiendo', 'listo', 'fallido'))
);
--> statement-breakpoint
ALTER TABLE "bobinas" ADD CONSTRAINT "bobinas_almacen_id_almacenes_id_fk" FOREIGN KEY ("almacen_id") REFERENCES "public"."almacenes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos_impresion" ADD CONSTRAINT "trabajos_impresion_bobina_id_bobinas_id_fk" FOREIGN KEY ("bobina_id") REFERENCES "public"."bobinas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos_impresion" ADD CONSTRAINT "trabajos_impresion_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos_impresion" ADD CONSTRAINT "trabajos_impresion_componente_id_componentes_id_fk" FOREIGN KEY ("componente_id") REFERENCES "public"."componentes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bobinas_estado_idx" ON "bobinas" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "bobinas_material_idx" ON "bobinas" USING btree ("material");--> statement-breakpoint
CREATE INDEX "bobinas_almacen_idx" ON "bobinas" USING btree ("almacen_id");--> statement-breakpoint
CREATE INDEX "trabajos_impresion_bobina_idx" ON "trabajos_impresion" USING btree ("bobina_id");--> statement-breakpoint
CREATE INDEX "trabajos_impresion_estado_idx" ON "trabajos_impresion" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "trabajos_impresion_proyecto_idx" ON "trabajos_impresion" USING btree ("proyecto_id");--> statement-breakpoint
CREATE INDEX "trabajos_impresion_componente_idx" ON "trabajos_impresion" USING btree ("componente_id");--> statement-breakpoint
CREATE TRIGGER bobinas_set_updated_at
BEFORE UPDATE ON bobinas
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER trabajos_impresion_set_updated_at
BEFORE UPDATE ON trabajos_impresion
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();