import assert from "node:assert/strict";
import test from "node:test";
import { parseImpresora, parseMantenimiento } from "./mantenimiento";

test("la impresora pide nombre", () => {
  assert.equal(parseImpresora(datos({ nombre: "" })).ok, false);
  const ok = parseImpresora(datos({ nombre: "Ender", modelo: "3 V2" }));
  assert.equal(ok.ok && ok.nombre, "Ender");
});

test("el mantenimiento pide tipo y un destino", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(parseMantenimiento(datos({ tipo: "limpieza" })).ok, false);
  const ok = parseMantenimiento(datos({ tipo: "nozzle", impresoraId: id, proximoEn: "2026-12-20" }));
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.tipo, "nozzle");
    assert.equal(ok.proximoEn?.toISOString().slice(0, 10), "2026-12-20");
  }
});

function datos(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
