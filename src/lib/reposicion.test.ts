import assert from "node:assert/strict";
import test from "node:test";
import { cantidadAComprar, estaBajoMinimo, textoReposicion } from "./reposicion";

test("alerta si la cantidad queda por debajo del mínimo", () => {
  assert.equal(estaBajoMinimo({ cantidad: 1, stockMinimo: 3, estado: "en_stock" }), true);
  assert.equal(estaBajoMinimo({ cantidad: 0, stockMinimo: 1, estado: "pendiente" }), true);
  assert.equal(estaBajoMinimo({ cantidad: 3, stockMinimo: 3, estado: "en_stock" }), false);
  assert.equal(estaBajoMinimo({ cantidad: 4, stockMinimo: 3, estado: "en_stock" }), false);
});

test("el mínimo en cero y lo descartado no entran en reposición", () => {
  assert.equal(estaBajoMinimo({ cantidad: 0, stockMinimo: 0, estado: "en_stock" }), false);
  assert.equal(estaBajoMinimo({ cantidad: 0, stockMinimo: 5, estado: "descartado" }), false);
  assert.equal(estaBajoMinimo({ cantidad: 1.5, stockMinimo: 3, estado: "en_stock" }), false);
  assert.equal(estaBajoMinimo({ cantidad: 1, stockMinimo: -1, estado: "en_stock" }), false);
});

test("la cantidad a comprar es la diferencia hasta el mínimo", () => {
  assert.equal(cantidadAComprar(1, 4), 3);
  assert.equal(cantidadAComprar(4, 4), 0);
  assert.equal(cantidadAComprar(8, 4), 0);
  assert.equal(cantidadAComprar(1.2, 4), 0);
});

test("el texto para copiar nombra la compra y el enlace", () => {
  assert.equal(textoReposicion([]), "Nada para reponer.");
  assert.equal(
    textoReposicion([
      { nombre: "ESP32", aComprar: 2, url: "https://ejemplo.test/esp" },
      { nombre: "Resistencia 10k", aComprar: 8, url: null },
      { nombre: "Nota", aComprar: 1, url: "javascript:alert(1)" },
    ]),
    [
      "Reposición",
      "ESP32 — comprar 2 — https://ejemplo.test/esp",
      "Resistencia 10k — comprar 8",
      "Nota — comprar 1",
    ].join("\n"),
  );
});
