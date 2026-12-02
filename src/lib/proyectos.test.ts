import assert from "node:assert/strict";
import test from "node:test";
import {
  faltanteDe,
  mensajeFaltantes,
  notaConsumo,
  notaDevolucion,
  parseCantidadPositiva,
  parseProyectoForm,
  planDescuento,
  planDevolucion,
  puedeEliminarProyecto,
  puedeQuitarLinea,
  resumenLinea,
  saldoAsignado,
  validarPlanificado,
  type LineaParaDescontar,
} from "./proyectos";

const esp = "11111111-1111-4111-8111-111111111111";
const resistencia = "22222222-2222-4222-8222-222222222222";

function linea(partial: Partial<LineaParaDescontar> & Pick<LineaParaDescontar, "componenteId" | "nombre">): LineaParaDescontar {
  return {
    planificado: 2,
    entradas: 0,
    salidas: 0,
    stock: 10,
    ...partial,
  };
}

test("el descontado es egresos menos devoluciones, nunca negativo", () => {
  assert.equal(saldoAsignado(0, 4), 4);
  assert.equal(saldoAsignado(1, 4), 3);
  assert.equal(saldoAsignado(5, 4), 0);
  assert.equal(saldoAsignado(1.5, 4), 0);
});

test("el faltante es el plan que todavía no se descontó", () => {
  assert.deepEqual(resumenLinea({ planificado: 5, entradas: 1, salidas: 3 }), {
    descontado: 2,
    faltante: 3,
  });
  assert.equal(faltanteDe(2, 5), 0);
  assert.equal(faltanteDe(2, 2), 0);
});

test("armar descuenta solo el faltante y deja afuera lo ya descontado", () => {
  const plan = planDescuento([
    linea({ componenteId: resistencia, nombre: "Resistencia", planificado: 4, salidas: 4, stock: 0 }),
    linea({ componenteId: esp, nombre: "ESP32-S3", planificado: 2, salidas: 0, stock: 2 }),
  ]);
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.deepEqual(plan.lineas, [{ componenteId: esp, nombre: "ESP32-S3", cantidad: 2 }]);
});

test("si a una línea le falta stock no se descuenta ninguna", () => {
  const plan = planDescuento([
    linea({ componenteId: esp, nombre: "ESP32-S3", planificado: 2, stock: 0 }),
    linea({ componenteId: resistencia, nombre: "Resistencia", planificado: 4, stock: 10 }),
  ]);
  assert.equal(plan.ok, false);
  if (plan.ok) return;
  assert.equal(plan.faltan.length, 1);
  assert.equal(plan.faltan[0]?.componenteId, esp);
  assert.equal(plan.faltan[0]?.faltante, 2);
  assert.equal(plan.faltan[0]?.stock, 0);
  assert.match(plan.error, /ESP32-S3/);
  assert.equal(plan.error, mensajeFaltantes(plan.faltan));
  assert.doesNotMatch(plan.error, /Resistencia/);
});

test("lista cada línea sin stock y no arma si falta más de una", () => {
  const plan = planDescuento([
    linea({ componenteId: resistencia, nombre: "Resistencia", planificado: 4, stock: 1 }),
    linea({ componenteId: esp, nombre: "ESP32-S3", planificado: 2, stock: 1 }),
  ]);
  assert.equal(plan.ok, false);
  if (plan.ok) return;
  assert.deepEqual(
    plan.faltan.map((falta) => falta.nombre),
    ["ESP32-S3", "Resistencia"],
  );
  assert.match(plan.error, /hacen falta 2, hay 1/);
  assert.match(plan.error, /hacen falta 4, hay 1/);
});

test("una devolución baja el descontado y vuelve a haber faltante", () => {
  const antes = resumenLinea({ planificado: 2, entradas: 0, salidas: 2 });
  assert.equal(antes.faltante, 0);
  const despues = resumenLinea({ planificado: 2, entradas: 1, salidas: 2 });
  assert.equal(despues.descontado, 1);
  assert.equal(despues.faltante, 1);

  const plan = planDescuento([
    linea({
      componenteId: esp,
      nombre: "ESP32-S3",
      planificado: 2,
      entradas: 1,
      salidas: 2,
      stock: 1,
    }),
  ]);
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.lineas[0]?.cantidad, 1);
});

test("sin líneas o sin faltante no hay nada para descontar", () => {
  const vacio = planDescuento([]);
  assert.equal(vacio.ok, false);
  if (vacio.ok) return;
  assert.deepEqual(vacio.faltan, []);

  const completo = planDescuento([
    linea({ componenteId: esp, nombre: "ESP32-S3", planificado: 2, salidas: 2, stock: 0 }),
  ]);
  assert.equal(completo.ok, false);
  if (completo.ok) return;
  assert.equal(completo.error, "No hay faltantes para descontar.");
  assert.deepEqual(completo.faltan, []);
});

test("un plan inválido o repetido no se descuenta", () => {
  const repetido = planDescuento([
    linea({ componenteId: esp, nombre: "ESP32-S3" }),
    linea({ componenteId: esp, nombre: "ESP32-S3" }),
  ]);
  assert.equal(repetido.ok, false);

  const raro = planDescuento([
    linea({ componenteId: esp, nombre: "ESP32-S3", stock: -1 }),
  ]);
  assert.equal(raro.ok, false);
  if (raro.ok) return;
  assert.equal(raro.error, "El plan del proyecto no es válido.");
});

test("devolver no pasa de lo descontado", () => {
  assert.deepEqual(planDevolucion({ descontado: 3, cantidad: 2 }), { ok: true, cantidad: 2 });
  assert.equal(planDevolucion({ descontado: 3, cantidad: 3 }).ok, true);
  const deMas = planDevolucion({ descontado: 2, cantidad: 3 });
  assert.equal(deMas.ok, false);
  if (deMas.ok) return;
  assert.match(deMas.error, /Solo hay 2/);
  assert.equal(planDevolucion({ descontado: 0, cantidad: 1 }).ok, false);
  assert.equal(planDevolucion({ descontado: 2, cantidad: 0 }).ok, false);
  assert.equal(planDevolucion({ descontado: 2, cantidad: 1.5 }).ok, false);
});

test("el plan no baja de lo ya descontado y no se quita ni se borra con unidades afuera", () => {
  assert.equal(validarPlanificado({ cantidad: 4, descontado: 2 }).ok, true);
  assert.equal(validarPlanificado({ cantidad: 2, descontado: 2 }).ok, true);
  const bajo = validarPlanificado({ cantidad: 1, descontado: 2 });
  assert.equal(bajo.ok, false);
  if (bajo.ok) return;
  assert.match(bajo.error, /Devolvé/);

  assert.equal(puedeQuitarLinea(0).ok, true);
  assert.equal(puedeQuitarLinea(1).ok, false);
  assert.equal(puedeEliminarProyecto([0, 0]).ok, true);
  assert.equal(puedeEliminarProyecto([0, 2]).ok, false);
});

test("las notas del movimiento nombran al proyecto", () => {
  assert.equal(notaConsumo(" Troko "), "Proyecto Troko");
  assert.equal(notaDevolucion("Troko"), "Devolución Proyecto Troko");
});

test("la cantidad del plan es un entero de 1 o más", () => {
  assert.deepEqual(parseCantidadPositiva("2"), { ok: true, value: 2 });
  assert.equal(parseCantidadPositiva("0").ok, false);
  assert.equal(parseCantidadPositiva("-1").ok, false);
  assert.equal(parseCantidadPositiva("1.5").ok, false);
  assert.equal(parseCantidadPositiva("").ok, false);
});

test("el formulario de proyecto exige nombre y un estado conocido", () => {
  const ok = parseProyectoForm(
    new FormDataBuilder()
      .set("nombre", "  Troko ")
      .set("descripcion", "Robot de voz")
      .set("estado", "en_armado")
      .set("notas", "x2")
      .build(),
  );
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.equal(ok.data.nombre, "Troko");
  assert.equal(ok.data.estado, "en_armado");
  assert.equal(ok.data.notas, "x2");

  const malo = parseProyectoForm(
    new FormDataBuilder().set("nombre", " ").set("estado", "activo").build(),
  );
  assert.equal(malo.ok, false);
  if (malo.ok) return;
  assert.equal(malo.fieldErrors.nombre, "El nombre es obligatorio.");
  assert.equal(malo.fieldErrors.estado, "Elegí un estado válido.");
});

class FormDataBuilder {
  private readonly data = new FormData();

  set(key: string, value: string) {
    this.data.set(key, value);
    return this;
  }

  build() {
    return this.data;
  }
}
