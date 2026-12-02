import { formatCantidad } from "./format";

/**
 * Un componente está bajo mínimo cuando la cantidad no llega al umbral
 * y no está descartado. El mínimo 0 no alerta: es el valor de la semilla.
 * Igualar el mínimo no alerta: hace falta quedar por debajo.
 */
export function estaBajoMinimo(input: {
  cantidad: number;
  stockMinimo: number;
  estado: string;
}): boolean {
  if (input.estado === "descartado") return false;
  if (!Number.isInteger(input.cantidad) || input.cantidad < 0) return false;
  if (!Number.isInteger(input.stockMinimo) || input.stockMinimo <= 0) return false;
  return input.cantidad < input.stockMinimo;
}

/** Unidades que faltan para volver al mínimo. Nunca negativo. */
export function cantidadAComprar(cantidad: number, stockMinimo: number): number {
  if (!Number.isInteger(cantidad) || !Number.isInteger(stockMinimo)) return 0;
  return Math.max(0, stockMinimo - cantidad);
}

export function textoReposicion(
  items: readonly { nombre: string; aComprar: number; url?: string | null }[],
): string {
  if (items.length === 0) return "Nada para reponer.";
  const lineas = items.map((item) => {
    const url = item.url && /^https?:\/\//i.test(item.url) ? ` — ${item.url}` : "";
    return `${item.nombre} — comprar ${formatCantidad(item.aComprar)}${url}`;
  });
  return ["Reposición", ...lineas].join("\n");
}
