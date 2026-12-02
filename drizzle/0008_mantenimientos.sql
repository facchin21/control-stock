CREATE TABLE "impresoras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"modelo" text,
	"llegada" timestamp with time zone,
	"notas" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mantenimientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"impresora_id" uuid,
	"componente_id" uuid,
	"tipo" text NOT NULL,
	"hecho_en" timestamp with time zone DEFAULT now() NOT NULL,
	"proximo_en" timestamp with time zone,
	"notas" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mantenimientos_tipo_ck" CHECK ("mantenimientos"."tipo" in ('limpieza', 'nozzle', 'lubricacion', 'reparacion', 'firmware', 'otro')),
	CONSTRAINT "mantenimientos_destino_ck" CHECK ("mantenimientos"."impresora_id" is not null or "mantenimientos"."componente_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "mantenimientos" ADD CONSTRAINT "mantenimientos_impresora_id_impresoras_id_fk" FOREIGN KEY ("impresora_id") REFERENCES "public"."impresoras"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mantenimientos" ADD CONSTRAINT "mantenimientos_componente_id_componentes_id_fk" FOREIGN KEY ("componente_id") REFERENCES "public"."componentes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mantenimientos_impresora_idx" ON "mantenimientos" USING btree ("impresora_id");--> statement-breakpoint
CREATE INDEX "mantenimientos_componente_idx" ON "mantenimientos" USING btree ("componente_id");--> statement-breakpoint
CREATE INDEX "mantenimientos_proximo_idx" ON "mantenimientos" USING btree ("proximo_en");--> statement-breakpoint
CREATE TRIGGER impresoras_set_updated_at
BEFORE UPDATE ON impresoras
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER mantenimientos_set_updated_at
BEFORE UPDATE ON mantenimientos
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();