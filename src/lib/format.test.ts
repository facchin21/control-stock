import assert from "node:assert/strict";
import test from "node:test";
import { formatArs, formatDelta, formatFechaHora, precioParaInput, textoListado } from "./format";

test("el precio de edición conserva dos decimales", () => {
  assert.equal(precioParaInput("150.50"), "150,50");
  assert.equal(precioParaInput("23229.00"), "23229,00");
  assert.equal(precioParaInput(null), "");
});

test("el listado muestra pesos argentinos", () => {
  const formatted = formatArs("150.50");
  assert.match(formatted, /150,50/);
  assert.doesNotMatch(formatted, /US\$/);
});

test("el texto del listado no pagina si entra en una página", () => {
  assert.equal(
    textoListado({ shown: 32, total: 32, matched: 32, filtered: false, page: 1, pageSize: 50 }),
    "32 componentes",
  );
  assert.equal(
    textoListado({ shown: 3, total: 32, matched: 3, filtered: true, page: 1, pageSize: 50 }),
    "3 de 32 componentes",
  );
});

test("el delta y la fecha se leen en es-AR", () => {
  assert.equal(formatDelta(4), "+4");
  assert.equal(formatDelta(-2), "−2");
  assert.equal(formatDelta(0), "0");
  const texto = formatFechaHora(new Date("2026-12-02T15:00:00.000Z"));
  assert.match(texto, /2\/12\/26/);
  assert.match(texto, /12:00/);
});

test("el texto del listado sirve para movimientos", () => {
  assert.equal(
    textoListado({
      shown: 1,
      total: 1,
      matched: 1,
      filtered: false,
      page: 1,
      pageSize: 50,
      singular: "movimiento",
      plural: "movimientos",
    }),
    "1 movimiento",
  );
});

test("el texto del listado indica el rango cuando hay más de una página", () => {
  assert.equal(
    textoListado({ shown: 50, total: 120, matched: 120, filtered: false, page: 1, pageSize: 50 }),
    "Mostrando 1–50 de 120 componentes",
  );
  assert.equal(
    textoListado({ shown: 20, total: 120, matched: 120, filtered: false, page: 3, pageSize: 50 }),
    "Mostrando 101–120 de 120 componentes",
  );
  assert.equal(
    textoListado({ shown: 50, total: 200, matched: 80, filtered: true, page: 1, pageSize: 50 }),
    "Mostrando 1–50 de 80 coincidencias",
  );
});
