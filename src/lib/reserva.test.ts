import assert from "node:assert/strict";
import test from "node:test";
import { disponibleDe, otraReservaCompite } from "./reserva";

test("disponible es el stock menos lo reservado, con piso cero", () => {
  assert.equal(disponibleDe(5, 2), 3);
  assert.equal(disponibleDe(2, 5), 0);
  assert.equal(disponibleDe(2, 0), 2);
  assert.equal(disponibleDe(2, -1), 2);
  assert.equal(disponibleDe(1.5, 1), 0);
});

test("avisa si otra reserva compite y el stock solo alcanzaría", () => {
  assert.equal(otraReservaCompite({ stock: 2, faltante: 2, reservadoOtros: 1 }), true);
  assert.equal(otraReservaCompite({ stock: 4, faltante: 2, reservadoOtros: 1 }), false);
  assert.equal(otraReservaCompite({ stock: 1, faltante: 2, reservadoOtros: 1 }), true);
  assert.equal(otraReservaCompite({ stock: 2, faltante: 0, reservadoOtros: 2 }), false);
  assert.equal(otraReservaCompite({ stock: 2, faltante: 1, reservadoOtros: 0 }), false);
});
