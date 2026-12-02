/**
 * pg trata `sslmode=prefer|require|verify-ca` como `verify-full` y emite un aviso.
 * Dejar `verify-full` explícito conserva ese comportamiento (también en el pooler
 * de Neon) y calla el warning. Una URL sin sslmode, como Postgres local, no se toca.
 * Si ya viene `uselibpqcompat=true`, el modo es intencional y se deja igual.
 */
export function normalizeConnectionString(connectionString: string): string {
  if (/(?:^|[?&\s])uselibpqcompat=true(?=$|[&\s])/i.test(connectionString)) {
    return connectionString;
  }

  return connectionString.replace(
    /((?:^|[?&\s])sslmode=)(prefer|require|verify-ca)(?=$|[&\s])/gi,
    "$1verify-full",
  );
}
