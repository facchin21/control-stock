/** Arma un CSV en UTF-8 con BOM, para que una planilla abra los acentos. */

export function celdaCsv(value: string | number | null | undefined): string {
  if (value == null) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function documentoCsv(
  columnas: readonly string[],
  filas: readonly (readonly (string | number | null | undefined)[])[],
): string {
  const lineas = [columnas, ...filas].map((fila) => fila.map(celdaCsv).join(","));
  return `\uFEFF${lineas.join("\r\n")}\r\n`;
}
