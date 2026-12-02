CREATE TABLE "almacenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" integer GENERATED ALWAYS AS IDENTITY (sequence name "almacenes_numero_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	"descripcion" text,
	"color" text,
	"foto_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "almacenes_numero_ck" CHECK ("almacenes"."numero" > 0),
	CONSTRAINT "almacenes_color_ck" CHECK ("almacenes"."color" is null or "almacenes"."color" in ('amarillo', 'cobre', 'verde', 'azul', 'rojo', 'violeta', 'piedra'))
);
--> statement-breakpoint
CREATE TABLE "compartimentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"almacen_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"etiqueta" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compartimentos_numero_ck" CHECK ("compartimentos"."numero" >= 1)
);
--> statement-breakpoint
CREATE TABLE "ubicaciones_componente" (
	"componente_id" uuid NOT NULL,
	"compartimento_id" uuid NOT NULL,
	"cantidad" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ubicaciones_componente_pk" PRIMARY KEY("componente_id","compartimento_id"),
	CONSTRAINT "ubicaciones_componente_cantidad_ck" CHECK ("ubicaciones_componente"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "compartimentos" ADD CONSTRAINT "compartimentos_almacen_id_almacenes_id_fk" FOREIGN KEY ("almacen_id") REFERENCES "public"."almacenes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ubicaciones_componente" ADD CONSTRAINT "ubicaciones_componente_componente_id_componentes_id_fk" FOREIGN KEY ("componente_id") REFERENCES "public"."componentes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ubicaciones_componente" ADD CONSTRAINT "ubicaciones_componente_compartimento_id_compartimentos_id_fk" FOREIGN KEY ("compartimento_id") REFERENCES "public"."compartimentos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "almacenes_numero_uq" ON "almacenes" USING btree ("numero");--> statement-breakpoint
CREATE UNIQUE INDEX "compartimentos_almacen_numero_uq" ON "compartimentos" USING btree ("almacen_id","numero");--> statement-breakpoint
CREATE INDEX "compartimentos_almacen_idx" ON "compartimentos" USING btree ("almacen_id");--> statement-breakpoint
CREATE INDEX "ubicaciones_componente_compartimento_idx" ON "ubicaciones_componente" USING btree ("compartimento_id");--> statement-breakpoint
CREATE TRIGGER almacenes_set_updated_at
BEFORE UPDATE ON almacenes
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER compartimentos_set_updated_at
BEFORE UPDATE ON compartimentos
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();--> statement-breakpoint
CREATE TRIGGER ubicaciones_componente_set_updated_at
BEFORE UPDATE ON ubicaciones_componente
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();