import assert from "node:assert/strict";
import test from "node:test";
import { escribirAviso, leerAviso } from "./aviso";
import { MAX_CANTIDAD, conAviso } from "./movimientos";

const id = "a1b2c3d4";

test("un alta, una edición, una baja y el logout tienen texto propio", () => {
  assert.deepEqual(leerAviso(escribirAviso({ code: "creado" }, id) ?? ""), {
    id,
    message: "Componente creado.",
  });
  assert.equal(leerAviso(`actualizado.${id}`)?.message, "Componente actualizado.");
  assert.equal(leerAviso(`eliminado.${id}`)?.message, "Componente eliminado.");
  assert.equal(leerAviso(`sesion.${id}`)?.message, "Cerraste la sesión.");
  assert.equal(leerAviso(`descontado.${id}`)?.message, "Se descontó el faltante del stock.");
  assert.equal(leerAviso(`devuelto.${id}`)?.message, "Las unidades volvieron al stock.");
  assert.equal(leerAviso(`proyecto-creado.${id}`)?.message, "Proyecto creado.");
  assert.equal(leerAviso(`sugerencias.${id}`)?.message, "Listo. Mirá las ideas. El stock no cambió.");
  assert.equal(
    leerAviso(`proyecto-sugerido.${id}`)?.message,
    "Proyecto creado en planificado. El stock no cambió.",
  );
  assert.equal(leerAviso(`almacen-creado.${id}`)?.message, "Almacén creado.");
  assert.equal(leerAviso(`bom.${id}`)?.message, "Lista importada al plan. El stock no cambió.");
  assert.equal(leerAviso(`ubicacion.${id}`)?.message, "Ubicación guardada. El stock no cambió.");
  assert.equal(
    leerAviso(`ubicacion-sin.${id}`)?.message,
    "Ubicación guardada. Queda cantidad sin ubicar. El stock no cambió.",
  );
  assert.equal(
    leerAviso(`ubicacion-exceso.${id}`)?.message,
    "Ubicación guardada. Las ubicaciones superan el stock, que no se modificó.",
  );
});

test("el movimiento dice el tipo y el stock nuevo", () => {
  assert.equal(
    leerAviso(escribirAviso({ code: "movimiento", movimiento: "entrada", stock: 12 }, id) ?? "")?.message,
    "Ingreso registrado. Stock: 12.",
  );
  assert.equal(leerAviso(`salida.0.${id}`)?.message, "Egreso registrado. Stock: 0.");
  assert.equal(leerAviso(`ajuste.8.${id}`)?.message, "Ajuste registrado. Stock: 8.");
});

test("el aviso viaja en el query y se puede leer de vuelta", () => {
  const token = escribirAviso({ code: "movimiento", movimiento: "salida", stock: 3 }, id);
  const href = conAviso("/componentes?q=esp", token ?? "");
  assert.equal(href, `/componentes?q=esp&aviso=salida.3.${id}`);
  const params = new URL(href, "http://taller.local").searchParams;
  assert.equal(leerAviso(params.get("aviso") ?? "")?.message, "Egreso registrado. Stock: 3.");
});

test("cada aviso nuevo trae un id distinto", () => {
  const primero = escribirAviso({ code: "creado" });
  const segundo = escribirAviso({ code: "creado" });
  assert.ok(primero && segundo && primero !== segundo);
});

test("un aviso mal formado no se muestra", () => {
  assert.equal(leerAviso(""), null);
  assert.equal(leerAviso("guardado"), null);
  assert.equal(leerAviso("movimiento"), null);
  assert.equal(leerAviso("creado.NOTHEX!!"), null);
  assert.equal(leerAviso("entrada.-1.a1b2c3d4"), null);
  assert.equal(leerAviso("entrada.03.a1b2c3d4"), null);
  assert.equal(leerAviso("entrada.1.a1b2c3d4.extra"), null);
  assert.equal(leerAviso("hola.a1b2c3d4"), null);
  assert.equal(escribirAviso({ code: "movimiento", movimiento: "entrada", stock: -1 }, id), null);
  assert.equal(escribirAviso({ code: "movimiento", movimiento: "entrada", stock: 1.5 }, id), null);
});

test("el tope del aviso es el del stock", () => {
  assert.ok(escribirAviso({ code: "movimiento", movimiento: "ajuste", stock: MAX_CANTIDAD }, id));
  assert.equal(
    escribirAviso({ code: "movimiento", movimiento: "ajuste", stock: MAX_CANTIDAD + 1 }, id),
    null,
  );
});
