import assert from "node:assert/strict";
import test from "node:test";
import { formatArs, precioParaInput, textoListado } from "./format";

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
