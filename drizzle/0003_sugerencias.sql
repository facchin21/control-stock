CREATE TABLE "sugerencias_generaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ganas" text,
	"incluir_pendientes" boolean DEFAULT false NOT NULL,
	"sugerencias" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "sugerencias_generaciones_created_idx" ON "sugerencias_generaciones" USING btree ("created_at");