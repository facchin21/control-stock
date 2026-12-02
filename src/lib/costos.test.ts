import assert from "node:assert/strict";
import test from "node:test";
import { costoDe, precioACentavos, subtotal } from "./costos";

test("el precio pasa a centavos y rechaza un texto que no es precio", () => {
  assert.equal(precioACentavos("1500.50"), 150050);
  assert.equal(precioACentavos("10"), 1000);
  assert.equal(precioACentavos("10.5"), 1050);
  assert.equal(precioACentavos(null), null);
  assert.equal(precioACentavos(""), null);
  assert.equal(precioACentavos("1,50"), null);
  assert.equal(precioACentavos("-3"), null);
});

test("el subtotal es cantidad por precio y no inventa un cero", () => {
  const dos = subtotal(2, "1500.50");
  const cero = subtotal(0, "10");
  assert.equal(dos.ok, true);
  assert.equal(cero.ok, true);
  if (dos.ok) assert.match(dos.texto, /3\.001,00/);
  if (cero.ok) assert.match(cero.texto, /0,00/);
  assert.deepEqual(subtotal(3, null), { ok: false });
  assert.deepEqual(subtotal(1.5, "10"), { ok: false });
});

test("el costo del plan suma lo que tiene precio y cuenta lo que falta", () => {
  const costo = costoDe([
    { cantidad: 2, precio: "100.00" },
    { cantidad: 1, precio: null },
    { cantidad: 0, precio: null },
    { cantidad: 4, precio: "10.50" },
  ]);
  assert.equal(costo.conPrecio, 2);
  assert.equal(costo.sinPrecio, 1);
  assert.match(costo.texto, /242,00/);
});

test("sin ninguna línea con precio el total queda en blanco", () => {
  assert.deepEqual(costoDe([{ cantidad: 2, precio: null }]), {
    texto: "—",
    sinPrecio: 1,
    conPrecio: 0,
  });
  assert.deepEqual(costoDe([]), { texto: "—", sinPrecio: 0, conPrecio: 0 });
});
