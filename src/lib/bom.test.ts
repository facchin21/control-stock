import assert from "node:assert/strict";
import test from "node:test";
import { alcanzaStock, coincidir, normalizarNombre, parsearBom, type PiezaBom } from "./bom";

const catalogo: PiezaBom[] = [
  { id: "11111111-1111-4111-8111-111111111111", nombre: "ESP32 DevKit", url: "https://ejemplo.test/esp", cantidad: 2 },
  { id: "22222222-2222-4222-8222-222222222222", nombre: "Resistencia 10k", url: null, cantidad: 0 },
  { id: "33333333-3333-4333-8333-333333333333", nombre: "Display TFT", url: null, cantidad: 1 },
];

test("normaliza tildes y espacios", () => {
  assert.equal(normalizarNombre("  Resistencia   10K "), "resistencia 10k");
  assert.equal(normalizarNombre("Módulo"), "modulo");
});

test("lee un csv de kicad y se queda con el valor, no con la referencia", () => {
  const parsed = parsearBom(["Reference,Value,Qty", "R1,Resistencia 10k,4", 'U1,"ESP32 DevKit",1'].join("\n"));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.filas.length, 2);
  assert.equal(parsed.filas[0]?.nombre, "Resistencia 10k");
  assert.equal(parsed.filas[0]?.cantidad, 4);
  assert.equal(parsed.filas[1]?.nombre, "ESP32 DevKit");
});

test("sin encabezado toma nombre y cantidad, y rechaza una cantidad rota", () => {
  const simple = parsearBom("Sensor\t3");
  assert.equal(simple.ok, true);
  if (!simple.ok) return;
  assert.equal(simple.filas[0]?.nombre, "Sensor");
  assert.equal(simple.filas[0]?.cantidad, 3);
  assert.equal(parsearBom("Led\tno").ok, false);
  assert.equal(parsearBom("").ok, false);
});

test("matchea por id, url, nombre y un solo parecido", () => {
  const esp = catalogo[0];
  if (!esp) return;
  assert.equal(coincidir(fila({ id: esp.id, nombre: "otro" }), catalogo)?.id, esp.id);
  assert.equal(coincidir(fila({ url: "https://ejemplo.test/esp", nombre: "otro" }), catalogo)?.nombre, "ESP32 DevKit");
  assert.equal(coincidir(fila({ nombre: "resistencia 10k" }), catalogo)?.id, catalogo[1]?.id);
  assert.equal(coincidir(fila({ nombre: "Display" }), catalogo)?.nombre, "Display TFT");
  assert.equal(coincidir(fila({ nombre: "LED rojo" }), catalogo), null);
});

test("la cobertura compara contra el stock", () => {
  assert.equal(alcanzaStock(2, 2), true);
  assert.equal(alcanzaStock(3, 2), false);
  assert.equal(alcanzaStock(1.2, 4), false);
});

function fila(partial: Partial<{ nombre: string; cantidad: number; url: string; id: string }>) {
  return {
    nombre: partial.nombre ?? "",
    cantidad: partial.cantidad ?? 1,
    categoria: "",
    notas: "",
    url: partial.url ?? "",
    id: partial.id ?? "",
  };
}
