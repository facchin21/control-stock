import assert from "node:assert/strict";
import test from "node:test";
import { completarLinea, parsePegado, sugerirComponente, totalCompra } from "./compras";
import { leerFichaMl } from "./mercadolibre";

const URL =
  "https://www.mercadolibre.com.ar/placa-de-desarrollo-esp32-s3-n16r8-devkitc-1-wroom-1-wifi/p/MLA2069410538";

test("pega URLs, CSV y el JSON del inventario", () => {
  const urls = parsePegado(`${URL} 2 1500,50\nhttps://ejemplo.com/cable`);
  assert.equal(urls.ok, true);
  if (urls.ok) {
    assert.equal(urls.origen, "mercadolibre");
    assert.equal(urls.lineas[0]?.cantidad, 2);
    assert.equal(urls.lineas[0]?.precio, "1500.50");
    assert.equal(urls.lineas[1]?.url, "https://ejemplo.com/cable");
  }

  const csv = parsePegado("nombre,cantidad,precio,url\nCable,3,100,https://ejemplo.com/cable");
  assert.equal(csv.ok && csv.lineas[0]?.nombre, "Cable");
  assert.equal(csv.ok && csv.lineas[0]?.cantidad, 3);

  const json = parsePegado(
    JSON.stringify({ items: [{ nombre: "ESP32", cantidad: 1, precio_unitario_ars: 10, url: URL }] }),
  );
  assert.equal(json.ok && json.lineas[0]?.nombre, "ESP32");
  assert.equal(json.ok && json.lineas[0]?.precio, "10.00");
});

test("matchea por publicación o por nombre y suma el total", () => {
  const componentes = [
    { id: "11111111-1111-4111-8111-111111111111", nombre: "ESP32 S3", url: URL },
    { id: "22222222-2222-4222-8222-222222222222", nombre: "Cable dupont", url: null },
  ];
  assert.equal(sugerirComponente({ nombre: "", url: `${URL}?sid=1` }, componentes), componentes[0]?.id);
  assert.equal(sugerirComponente({ nombre: "cable dúpont", url: null }, componentes), componentes[1]?.id);
  const lista = completarLinea(
    { nombre: "", cantidad: 1, precio: null, vendedor: null, url: URL },
    { titulo: "ESP32", precio: "20.00", vendedor: "FULL", imagen: null },
    componentes,
  );
  assert.equal(lista.nombre, "ESP32");
  assert.equal(lista.componenteId, componentes[0]?.id);
  assert.equal(totalCompra([{ cantidad: 2, precio: "10.50" }, { cantidad: 1, precio: null }]), "21.00");
});

test("la ficha pública lee título, precio y vendedor", () => {
  const ficha = leerFichaMl({
    title: "Módulo ESP32",
    price: 1999.5,
    seller: { nickname: "CANDY-HO" },
    pictures: [{ secure_url: "https://http2.mlstatic.com/D_1-F.jpg" }],
  });
  assert.equal(ficha.titulo, "Módulo ESP32");
  assert.equal(ficha.precio, "1999.50");
  assert.equal(ficha.vendedor, "CANDY-HO");
  assert.equal(ficha.imagen, "https://http2.mlstatic.com/D_1-F.jpg");
});
