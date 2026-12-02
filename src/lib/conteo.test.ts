import assert from "node:assert/strict";
import test from "node:test";
import { ajusteDeConteo } from "./conteo";

test("contar lo mismo no cambia el stock", () => {
  assert.deepEqual(ajusteDeConteo(10, 4, 4), { ok: true, cambia: false, posterior: 10, lugar: 4 });
});

test("lo que falta o sobra en el compartimento mueve el stock", () => {
  assert.deepEqual(ajusteDeConteo(10, 4, 2), { ok: true, cambia: true, posterior: 8, lugar: 2 });
  assert.deepEqual(ajusteDeConteo(10, 4, 6), { ok: true, cambia: true, posterior: 12, lugar: 6 });
});

test("no deja el stock negativo", () => {
  const falta = ajusteDeConteo(3, 4, 0);
  assert.equal(falta.ok, false);
});
