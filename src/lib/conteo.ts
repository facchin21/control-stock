import { MAX_CANTIDAD } from "./movimientos";

/**
 * El conteo compara lo que hay en la mano con lo que figuraba en ese lugar.
 * La diferencia ajusta el stock. Si no cambia, no hay movimiento.
 */

export function ajusteDeConteo(
  stock: number,
  enLugar: number,
  contado: number,
):
  | { ok: true; cambia: false; posterior: number; lugar: number }
  | { ok: true; cambia: true; posterior: number; lugar: number }
  | { ok: false; error: string } {
  if (!entero(stock) || !entero(enLugar) || !entero(contado)) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 0 o más." };
  }
  if (contado > MAX_CANTIDAD || enLugar > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad es demasiado grande." };
  }
  const posterior = stock + (contado - enLugar);
  if (posterior < 0) {
    return { ok: false, error: `No cierra: el stock quedaría negativo. Hay ${stock} en total.` };
  }
  if (posterior > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad resultante es demasiado grande." };
  }
  return { ok: true, cambia: posterior !== stock || contado !== enLugar, posterior, lugar: contado };
}

function entero(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_CANTIDAD;
}
