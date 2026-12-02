CREATE TABLE "compra_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"compra_id" uuid NOT NULL,
	"componente_id" uuid,
	"nombre_raw" text NOT NULL,
	"cantidad" integer NOT NULL,
	"precio_unitario_ars" numeric(12, 2),
	"url" text,
	"imagen_url" text,
	"vendedor" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compra_items_cantidad_ck" CHECK ("compra_items"."cantidad" > 0),
	CONSTRAINT "compra_items_precio_ck" CHECK ("compra_items"."precio_unitario_ars" is null or "compra_items"."precio_unitario_ars" >= 0)
);
--> statement-breakpoint
CREATE TABLE "compras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"origen" text NOT NULL,
	"referencia" text,
	"total_ars" numeric(12, 2),
	"comprada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"notas" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compras_origen_ck" CHECK ("compras"."origen" in ('mercadolibre', 'manual')),
	CONSTRAINT "compras_total_ck" CHECK ("compras"."total_ars" is null or "compras"."total_ars" >= 0)
);
--> statement-breakpoint
ALTER TABLE "compra_items" ADD CONSTRAINT "compra_items_compra_id_compras_id_fk" FOREIGN KEY ("compra_id") REFERENCES "public"."compras"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compra_items" ADD CONSTRAINT "compra_items_componente_id_componentes_id_fk" FOREIGN KEY ("componente_id") REFERENCES "public"."componentes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "compra_items_compra_idx" ON "compra_items" USING btree ("compra_id");--> statement-breakpoint
CREATE INDEX "compra_items_componente_idx" ON "compra_items" USING btree ("componente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "compras_referencia_uq" ON "compras" USING btree ("referencia");--> statement-breakpoint
CREATE INDEX "compras_fecha_idx" ON "compras" USING btree ("comprada_en");--> statement-breakpoint
CREATE TRIGGER compras_set_updated_at
BEFORE UPDATE ON compras
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER compra_items_set_updated_at
BEFORE UPDATE ON compra_items
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();