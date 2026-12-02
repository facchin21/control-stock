export const CATEGORIAS_SUGERIDAS = [
  "alimentacion",
  "actuador",
  "consumible",
  "display",
  "herramienta",
  "microcontrolador",
  "modulo",
  "pasivo",
  "pieza_impresa",
  "sensor",
] as const;

export function mergeCategorias(fromDb: readonly string[]): string[] {
  return [...new Set([...CATEGORIAS_SUGERIDAS, ...fromDb])].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
}
