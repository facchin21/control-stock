export function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return value?.trim() ?? "";
}

const AVISOS = {
  guardado: "Componente guardado.",
  eliminado: "Componente eliminado.",
  movimiento: "Movimiento registrado.",
} as const;

export function avisoDe(value: string): string | null {
  if (value in AVISOS) return AVISOS[value as keyof typeof AVISOS];
  return null;
}

export function pageNumber(value: string): number {
  if (!/^[1-9]\d{0,5}$/.test(value)) return 1;
  return Number(value);
}

export function clampPage(requested: number, matched: number, pageSize: number): number {
  if (pageSize < 1) return 1;
  const pages = Math.max(1, Math.ceil(Math.max(0, matched) / pageSize));
  if (!Number.isInteger(requested) || requested < 1) return 1;
  return Math.min(requested, pages);
}

export function listHref(input: {
  q?: string;
  categoria?: string;
  estado?: string;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  if (input.categoria) params.set("categoria", input.categoria);
  if (input.estado) params.set("estado", input.estado);
  if (input.page && input.page > 1) params.set("pagina", String(input.page));
  const query = params.toString();
  return query ? `/componentes?${query}` : "/componentes";
}
