-- Los estados viejos no se usaban en la app. activo pasa a en_armado.
-- idea, pausado y cualquier otro valor pasan a planificado.
ALTER TABLE "proyectos" ALTER COLUMN "estado" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "proyectos" ALTER COLUMN "estado" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."estado_proyecto";--> statement-breakpoint
CREATE TYPE "public"."estado_proyecto" AS ENUM('planificado', 'en_armado', 'terminado');--> statement-breakpoint
ALTER TABLE "proyectos" ALTER COLUMN "estado" SET DATA TYPE "public"."estado_proyecto" USING (
  CASE "estado"
    WHEN 'activo' THEN 'en_armado'
    WHEN 'en_armado' THEN 'en_armado'
    WHEN 'terminado' THEN 'terminado'
    WHEN 'planificado' THEN 'planificado'
    ELSE 'planificado'
  END
)::"public"."estado_proyecto";--> statement-breakpoint
ALTER TABLE "proyectos" ALTER COLUMN "estado" SET DEFAULT 'planificado';--> statement-breakpoint
ALTER TABLE "proyectos" ALTER COLUMN "estado" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "proyectos" ADD COLUMN "notas" text;
