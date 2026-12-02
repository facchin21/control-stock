import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

type Database = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { tallerDb?: Database };

export function getDb(): Database {
  if (globalForDb.tallerDb) return globalForDb.tallerDb;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Falta DATABASE_URL.");
  }

  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client, { schema });
  globalForDb.tallerDb = db;
  return db;
}
