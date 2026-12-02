import { formatArs, formatCantidad } from "./format";

/** Valor de lo que está en stock. Si ninguna pieza tiene precio, no inventa un número. */
export function resumenValor(input: {
  componentes: number;
  sinPrecio: number;
  valor: string | null;
}): { texto: string; aviso: string | null } {
  if (!Number.isInteger(input.componentes) || input.componentes < 1) {
    return { texto: "—", aviso: null };
  }
  if (!Number.isInteger(input.sinPrecio) || input.sinPrecio < 0) {
    return { texto: "—", aviso: null };
  }
  if (input.sinPrecio >= input.componentes || !input.valor) {
    return { texto: "—", aviso: "Falta el precio" };
  }
  const aviso =
    input.sinPrecio > 0
      ? `${formatCantidad(input.sinPrecio)} sin precio`
      : null;
  return { texto: formatArs(input.valor), aviso };
}

export function compartimentosVacios(total: number, ocupados: number): number {
  if (!Number.isInteger(total) || !Number.isInteger(ocupados)) return 0;
  return Math.max(0, total - ocupados);
}
