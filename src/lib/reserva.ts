/** Lo que queda si se cumplen los planes. Nunca negativo. */
export function disponibleDe(cantidad: number, reservado: number): number {
  if (!Number.isInteger(cantidad) || !Number.isInteger(reservado)) return 0;
  return Math.max(0, cantidad - Math.max(0, reservado));
}

/**
 * Otro plan también pide este componente y, entre los dos, no alcanza.
 * No decide el descuento: Armar sigue mirando el stock físico.
 */
export function otraReservaCompite(input: {
  stock: number;
  faltante: number;
  reservadoOtros: number;
}): boolean {
  if (!Number.isInteger(input.stock) || !Number.isInteger(input.faltante) || !Number.isInteger(input.reservadoOtros)) {
    return false;
  }
  if (input.faltante <= 0 || input.reservadoOtros <= 0) return false;
  return input.stock - input.reservadoOtros < input.faltante;
}
