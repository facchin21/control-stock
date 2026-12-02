import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { buildSeedPlan, parseInventario } from "./inventario";

const inventario = JSON.parse(
  readFileSync(resolve(process.cwd(), "data/inventario.json"), "utf8"),
) as unknown;

test("el carrito se siembra como pendiente y los sacados como descartado", () => {
  const items = parseInventario(inventario);
  const plan = buildSeedPlan(items);

  assert.equal(items.length, 32);
  assert.equal(items.filter((item) => item.estado === "pendiente").length, 29);
  assert.equal(items.filter((item) => item.estado === "descartado").length, 3);
  assert.equal(plan.componentes.length, 32);
  assert.ok(plan.proyectos.some((proyecto) => proyecto.nombre === "Troko" && proyecto.estado === "activo"));
  assert.ok(plan.proyectos.some((proyecto) => proyecto.estado === "idea"));

  const drv = plan.componentes.find((item) => item.nombre.includes("DRV8825"));
  assert.ok(drv);
  assert.equal(drv.estado, "descartado");
  assert.equal(drv.proyecto, null);
  assert.equal(drv.stockMinimo, 0);

  const sinUrl = plan.componentes.find((item) => item.nombre.startsWith("Kit RFID"));
  assert.ok(sinUrl);
  assert.equal(sinUrl.url, null);
  assert.match(sinUrl.precioUnitarioArs, /^\d+\.\d{2}$/);

  const esp32 = plan.componentes.find((item) => item.nombre.includes("N16R8 2 USB-C"));
  assert.equal(esp32?.estado, "pendiente");
  assert.equal(esp32?.proyecto, "Troko");
  assert.equal(esp32?.cantidad, 1);
});

test("un estado desconocido del inventario corta la semilla", () => {
  assert.throws(
    () =>
      parseInventario({
        items: [
          {
            nombre: "Resistencia",
            categoria: "pasivo",
            cantidad: 1,
            precio_unitario_ars: 10,
            vendedor: "Full",
            url: "",
            estado: "comprado",
            proyecto: "Troko",
          },
        ],
      }),
    /no reconocido/,
  );
});
