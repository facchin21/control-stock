import assert from "node:assert/strict";
import test from "node:test";
import {
  balanceUbicacion,
  codigoAlmacen,
  codigoAvisoUbicacion,
  codigoUbicacion,
  fijarCantidad,
  mensajeInconsistencia,
  moverCantidad,
  normalizarLineas,
  parseAsignacion,
  parseCodigoUbicacion,
  parseLineasUbicacion,
  sumaLineas,
  ubicacionConsistente,
} from "./almacenes";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";

test("el código visible es T-01 y el lugar es T-03 / 5", () => {
  assert.equal(codigoAlmacen(1), "T-01");
  assert.equal(codigoAlmacen(12), "T-12");
  assert.equal(codigoAlmacen(100), "T-100");
  assert.equal(codigoUbicacion(3, 5), "T-03 / 5");
});

test("la búsqueda entiende el código con o sin espacios", () => {
  assert.deepEqual(parseCodigoUbicacion("T-03"), { numero: 3, compartimento: null });
  assert.deepEqual(parseCodigoUbicacion("t-3"), { numero: 3, compartimento: null });
  assert.deepEqual(parseCodigoUbicacion("T-03/5"), { numero: 3, compartimento: 5 });
  assert.deepEqual(parseCodigoUbicacion("  T-03 / 5  "), { numero: 3, compartimento: 5 });
  assert.deepEqual(parseCodigoUbicacion("T-12/02"), { numero: 12, compartimento: 2 });
  assert.equal(parseCodigoUbicacion("esp32"), null);
  assert.equal(parseCodigoUbicacion("T-03 / 5 extra"), null);
  assert.equal(parseCodigoUbicacion("T-00"), null);
  assert.equal(parseCodigoUbicacion("T-03/0"), null);
  assert.equal(parseCodigoUbicacion(""), null);
});

test("si falta ubicar, el aviso dice cuánto y el stock queda igual", () => {
  const balance = balanceUbicacion(10, [4, 2]);
  assert.equal(balance.stock, 10);
  assert.equal(balance.ubicado, 6);
  assert.equal(balance.sinUbicar, 4);
  assert.equal(balance.exceso, 0);
  assert.equal(ubicacionConsistente(balance), false);
  assert.equal(codigoAvisoUbicacion(balance), "ubicacion-sin");
  assert.equal(mensajeInconsistencia(balance), "Quedan 4 sin ubicar. El stock no se modifica solo.");
});

test("si las ubicaciones superan el stock, no se propone bajarlo", () => {
  const balance = balanceUbicacion(3, [2, 2]);
  assert.equal(balance.stock, 3);
  assert.equal(balance.ubicado, 4);
  assert.equal(balance.sinUbicar, 0);
  assert.equal(balance.exceso, 1);
  assert.equal(codigoAvisoUbicacion(balance), "ubicacion-exceso");
  assert.equal(
    mensajeInconsistencia(balance),
    "Las ubicaciones suman 4 y el stock es 3. El stock no se modifica solo.",
  );
});

test("stock y ubicaciones iguales no avisan", () => {
  const balance = balanceUbicacion(5, [5]);
  assert.equal(ubicacionConsistente(balance), true);
  assert.equal(mensajeInconsistencia(balance), null);
  assert.equal(codigoAvisoUbicacion(balance), "ubicacion");
});

test("sin stock y sin lugares no queda nada sin ubicar", () => {
  const balance = balanceUbicacion(0, []);
  assert.equal(balance.sinUbicar, 0);
  assert.equal(balance.exceso, 0);
  assert.equal(mensajeInconsistencia(balance), null);
});

test("stock sin ningún compartimento queda entero sin ubicar", () => {
  const balance = balanceUbicacion(5, []);
  assert.equal(balance.sinUbicar, 5);
  assert.equal(balance.exceso, 0);
});

test("ubicar más que el stock se guarda como aviso y no como corrección", () => {
  const fijado = fijarCantidad([], A, 8);
  assert.equal(fijado.ok, true);
  if (!fijado.ok) return;
  const balance = balanceUbicacion(3, fijado.lineas.map((linea) => linea.cantidad));
  assert.equal(balance.stock, 3);
  assert.equal(balance.ubicado, 8);
  assert.equal(balance.exceso, 5);
  assert.equal(sumaLineas(fijado.lineas), 8);
});

test("quitar un lugar aumenta lo sin ubicar y no toca el stock", () => {
  const actuales = [
    { compartimentoId: A, cantidad: 4 },
    { compartimentoId: B, cantidad: 2 },
  ];
  const quitado = fijarCantidad(actuales, A, 0);
  assert.equal(quitado.ok, true);
  if (!quitado.ok) return;
  assert.deepEqual(quitado.lineas, [{ compartimentoId: B, cantidad: 2 }]);
  const balance = balanceUbicacion(6, quitado.lineas.map((linea) => linea.cantidad));
  assert.equal(balance.stock, 6);
  assert.equal(balance.sinUbicar, 4);
});

test("mover entre compartimentos conserva la suma ubicada", () => {
  const actuales = [
    { compartimentoId: A, cantidad: 4 },
    { compartimentoId: B, cantidad: 1 },
  ];
  const movido = moverCantidad(actuales, A, B, 3);
  assert.equal(movido.ok, true);
  if (!movido.ok) return;
  assert.equal(sumaLineas(movido.lineas), sumaLineas(actuales));
  assert.equal(sumaLineas(actuales), 5);
  const destino = movido.lineas.find((linea) => linea.compartimentoId === B);
  const origen = movido.lineas.find((linea) => linea.compartimentoId === A);
  assert.equal(destino?.cantidad, 4);
  assert.equal(origen?.cantidad, 1);
  const balance = balanceUbicacion(5, movido.lineas.map((linea) => linea.cantidad));
  assert.equal(balance.stock, 5);
  assert.equal(balance.sinUbicar, 0);
  assert.equal(balance.exceso, 0);
});

test("mover a un compartimento nuevo tampoco cambia la suma", () => {
  const actuales = [{ compartimentoId: A, cantidad: 4 }];
  const movido = moverCantidad(actuales, A, C, 4);
  assert.equal(movido.ok, true);
  if (!movido.ok) return;
  assert.equal(sumaLineas(movido.lineas), 4);
  assert.deepEqual(movido.lineas, [{ compartimentoId: C, cantidad: 4 }]);
  const balance = balanceUbicacion(10, movido.lineas.map((linea) => linea.cantidad));
  assert.equal(balance.sinUbicar, 6);
  assert.equal(balance.stock, 10);
});

test("no se puede mover de más ni al mismo compartimento", () => {
  const actuales = [{ compartimentoId: A, cantidad: 2 }];
  const deMas = moverCantidad(actuales, A, B, 3);
  assert.equal(deMas.ok, false);
  if (!deMas.ok) assert.match(deMas.error, /no hay tantas/);
  const mismo = moverCantidad(actuales, A, A, 1);
  assert.equal(mismo.ok, false);
  assert.equal(sumaLineas(actuales), 2);
});

test("un compartimento repetido no se suma en silencio", () => {
  const repetido = normalizarLineas([
    { compartimentoId: A, cantidad: 2 },
    { compartimentoId: A, cantidad: 3 },
  ]);
  assert.equal(repetido.ok, false);
});

test("el formulario de la ficha ignora cantidades en cero y rechaza duplicados", () => {
  const form = new FormData();
  form.append("compartimentoId", A);
  form.append("cantidad", "2");
  form.append("compartimentoId", B);
  form.append("cantidad", "0");
  const limpio = parseLineasUbicacion(form);
  assert.equal(limpio.ok, true);
  if (limpio.ok) assert.deepEqual(limpio.lineas, [{ compartimentoId: A, cantidad: 2 }]);

  const duplicado = new FormData();
  duplicado.append("compartimentoId", A);
  duplicado.append("cantidad", "1");
  duplicado.append("compartimentoId", A);
  duplicado.append("cantidad", "1");
  assert.equal(parseLineasUbicacion(duplicado).ok, false);
});

test("asignar de más no se rechaza en el formulario: el aviso queda para después", () => {
  const form = new FormData();
  form.set("componenteId", C);
  form.set("compartimentoId", A);
  form.set("cantidad", "9");
  const parsed = parseAsignacion(form);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const balance = balanceUbicacion(2, [parsed.cantidad]);
  assert.equal(balance.stock, 2);
  assert.equal(balance.exceso, 7);
});
