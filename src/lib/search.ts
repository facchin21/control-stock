export function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return value?.trim() ?? "";
}

const AVISOS = {
  guardado: "Componente guardado.",
  eliminado: "Componente eliminado.",
} as const;

export function avisoDe(value: string): string | null {
  if (value in AVISOS) return AVISOS[value as keyof typeof AVISOS];
  return null;
}
