import { normalizeConnectionString } from "./connection-string";

/**
 * URL para drizzle-kit y la semilla. En Neon tiene que ser la conexión directa:
 * el pooler (PgBouncer en modo transaction) no mantiene el advisory lock de las migraciones.
 * Si no hay URL directa, se usa DATABASE_URL (Postgres local).
 */
export function directDatabaseUrl(): string {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Falta DATABASE_URL. Para migrar contra Neon, definí DATABASE_URL_UNPOOLED con la URL directa, sin -pooler.",
    );
  }
  return normalizeConnectionString(url);
}
