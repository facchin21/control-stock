import assert from "node:assert/strict";
import test from "node:test";
import { compartimentosVacios, resumenValor } from "./tablero";

test("sin piezas o sin ningún precio el valor no se inventa", () => {
  assert.deepEqual(resumenValor({ componentes: 0, sinPrecio: 0, valor: "0" }), {
    texto: "—",
    aviso: null,
  });
  assert.equal(resumenValor({ componentes: 4, sinPrecio: 4, valor: "0" }).texto, "—");
  assert.equal(resumenValor({ componentes: 4, sinPrecio: 4, valor: "0" }).aviso, "Falta el precio");
  assert.equal(resumenValor({ componentes: 2, sinPrecio: 0, valor: null }).texto, "—");
});

test("el valor suma solo lo que tiene precio y avisa el resto", () => {
  const resumen = resumenValor({ componentes: 3, sinPrecio: 1, valor: "1500.50" });
  assert.match(resumen.texto, /1\.500,50/);
  assert.equal(resumen.aviso, "1 sin precio");
  assert.equal(resumenValor({ componentes: 2, sinPrecio: 0, valor: "10" }).aviso, null);
});

test("los compartimentos vacíos no bajan de cero", () => {
  assert.equal(compartimentosVacios(8, 3), 5);
  assert.equal(compartimentosVacios(3, 3), 0);
  assert.equal(compartimentosVacios(1, 4), 0);
  assert.equal(compartimentosVacios(1.5, 0), 0);
});
