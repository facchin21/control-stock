import assert from "node:assert/strict";
import test from "node:test";
import { clampPage, listHref, pageNumber } from "./search";

test("la página del listado arranca en 1", () => {
  assert.equal(pageNumber(""), 1);
  assert.equal(pageNumber("0"), 1);
  assert.equal(pageNumber("-3"), 1);
  assert.equal(pageNumber("2"), 2);
  assert.equal(pageNumber("0002"), 1);
});

test("una página de más se recorta a la última", () => {
  assert.equal(clampPage(9, 32, 50), 1);
  assert.equal(clampPage(3, 120, 50), 3);
  assert.equal(clampPage(4, 120, 50), 3);
  assert.equal(clampPage(2, 0, 50), 1);
});

test("el enlace del listado conserva los filtros y omite la página 1", () => {
  assert.equal(listHref({}), "/componentes");
  assert.equal(listHref({ q: "esp", page: 1 }), "/componentes?q=esp");
  assert.equal(
    listHref({ q: "esp", categoria: "sensor", estado: "pendiente", page: 2 }),
    "/componentes?q=esp&categoria=sensor&estado=pendiente&pagina=2",
  );
  assert.equal(
    listHref({ almacen: "11111111-1111-4111-8111-111111111111", ubicacion: "sin" }),
    "/componentes?almacen=11111111-1111-4111-8111-111111111111&ubicacion=sin",
  );
  assert.equal(listHref({ bajo: true }), "/componentes?bajo=1");
  assert.equal(listHref({ libre: true }), "/componentes?libre=0");
});
