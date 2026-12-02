import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { normalizeConnectionString } from "@/db/connection-string";
import * as schema from "@/db/schema";

type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { tallerDb?: Database };

export function getDb(): Database {
  if (globalForDb.tallerDb) return globalForDb.tallerDb;

  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("Falta DATABASE_URL.");
  }

  const url = normalizeConnectionString(rawUrl);
  warnIfDirectNeonUrl(url);

  const pool = new Pool({
    connectionString: url,
    // Una sola conexión por instancia. Fluid Compute reutiliza la instancia
    // y hay un solo usuario: más conexiones solo acercan el límite de Neon.
    max: 1,
    // Suelta el socket a los pocos segundos. Una conexión abierta mantiene
    // el compute de Neon despierto y, si Vercel congela la instancia, el
    // socket queda viejo. attachDatabasePool espera este idle para cerrarlo
    // antes de suspender la función.
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    application_name: "control-stock",
  });
  attachDatabasePool(pool);

  const db = drizzle(pool, { schema });
  globalForDb.tallerDb = db;
  return db;
}

function warnIfDirectNeonUrl(url: string) {
  if (process.env.NODE_ENV !== "production") return;
  try {
    const host = new URL(url).hostname;
    if (host.endsWith(".neon.tech") && !host.includes("-pooler")) {
      console.warn(
        "DATABASE_URL apunta al endpoint directo de Neon. En Vercel usá la URL pooled (el host incluye -pooler) para no agotar las conexiones del plan gratis.",
      );
    }
  } catch {
    // La URL mal formada falla al conectar; no hace falta otro aviso.
  }
}
