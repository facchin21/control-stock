import assert from "node:assert/strict";
import test from "node:test";
import {
  costoArs,
  descontarGramos,
  filamentoBajo,
  gramosPorMaterial,
  parseBobinaForm,
  parseCierreForm,
  precioUnitarioPieza,
} from "./impresion";

test("el costo es precio de la bobina sobre el neto, por los gramos", () => {
  assert.equal(costoArs({ precio: "10000.00", pesoNetoG: "1000.00", gramos: "25.00" }), "250.00");
  assert.equal(costoArs({ precio: "8000.00", pesoNetoG: "1000.00", gramos: "1.50" }), "12.00");
  assert.equal(costoArs({ precio: null, pesoNetoG: "1000.00", gramos: "10.00" }), null);
  assert.equal(costoArs({ precio: "1000.00", pesoNetoG: "0.00", gramos: "10.00" }), null);
});

test("el precio de cada pieza reparte el costo", () => {
  assert.equal(precioUnitarioPieza("100.00", 3), "33.33");
  assert.equal(precioUnitarioPieza(null, 1), null);
});

test("no se puede dejar la bobina en negativo", () => {
  assert.deepEqual(descontarGramos("12.50", "2.25"), { ok: true, restante: "10.25", agotada: false });
  assert.deepEqual(descontarGramos("2.00", "2.00"), { ok: true, restante: "0.00", agotada: true });
  const falta = descontarGramos("2.00", "2.01");
  assert.equal(falta.ok, false);
});

test("la alerta es para una bobina activa en el umbral o debajo", () => {
  assert.equal(filamentoBajo("activa", "50.00", "50.00"), true);
  assert.equal(filamentoBajo("activa", "50.01", "50.00"), false);
  assert.equal(filamentoBajo("agotada", "0.00", "50.00"), false);
  assert.equal(filamentoBajo("archivada", "10.00", "50.00"), false);
});

test("los gramos se suman por material y color, sin las archivadas", () => {
  assert.deepEqual(
    gramosPorMaterial([
      { material: "PLA", color: "Negro", restante: "100.00", estado: "activa" },
      { material: "pla", color: "negro", restante: "50.50", estado: "agotada" },
      { material: "PLA", color: "Blanco", restante: "20.00", estado: "archivada" },
      { material: "PETG", color: "Rojo", restante: "200.00", estado: "activa" },
    ]),
    [
      { material: "PETG", color: "Rojo", restante: "200.00" },
      { material: "PLA", color: "Negro", restante: "150.50" },
    ],
  );
});

test("una bobina sin restante copia el peso neto y se agota en cero", () => {
  const alta = parseBobinaForm(formulario({ marca: "Grilon", material: "PLA", color: "Negro" }));
  assert.equal(alta.ok, true);
  if (alta.ok) {
    assert.equal(alta.data.pesoRestanteG, "1000.00");
    assert.equal(alta.data.diametroMm, "1.75");
    assert.equal(alta.data.umbralAlertaG, "50.00");
  }

  const vacia = parseBobinaForm(
    formulario({ marca: "Grilon", material: "PLA", color: "Negro", pesoRestanteG: "0" }),
  );
  assert.equal(vacia.ok && vacia.data.estado, "agotada");
});

test("cerrar un trabajo pide gramos y puede guardar la pieza", () => {
  const cierre = parseCierreForm(
    datos({
      estado: "listo",
      gramosUsados: "18,5",
      cantidadPiezas: "2",
      guardarStock: "on",
    }),
  );
  assert.equal(cierre.ok, true);
  if (cierre.ok) {
    assert.equal(cierre.data.gramosUsados, "18.50");
    assert.equal(cierre.data.cantidadPiezas, 2);
    assert.equal(cierre.data.guardarStock, true);
  }
  assert.equal(parseCierreForm(datos({ estado: "listo", gramosUsados: "0" })).ok, false);
});

function formulario(extra: Record<string, string>) {
  return datos({
    marca: "",
    material: "",
    color: "",
    diametroMm: "1,75",
    pesoNetoInicialG: "1000",
    precioArs: "",
    umbralAlertaG: "",
    estado: "activa",
    ...extra,
  });
}

function datos(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
