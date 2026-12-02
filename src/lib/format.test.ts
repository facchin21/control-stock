import assert from "node:assert/strict";
import test from "node:test";
import { formatArs, precioParaInput } from "./format";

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
