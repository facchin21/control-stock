import assert from "node:assert/strict";
import test from "node:test";
import { resolverImagenDeEnlace, resolverPublicaciones } from "./mercadolibre-resolver";
import {
  adjuntarImagenes,
  ampliarMiniaturaMl,
  clasificarEnlaceFoto,
  imagenDesdeHtml,
  itemIdDesdeHtml,
  leerFotoMl,
  parsePublicacionMl,
  publicacionesParaCompletar,
} from "./mercadolibre";

const FOTO = "https://http2.mlstatic.com/D_NQ_NP_2X_601246-MLA74896010821_032024-F.webp";
const MINI = "https://http2.mlstatic.com/D_NQ_NP_2X_601246-MLA74896010821_032024-I.jpg";
const PRODUCTO =
  "https://www.mercadolibre.com.ar/placa-de-desarrollo-esp32-s3-n16r8-devkitc-1-wroom-1-wifi/p/MLA2069410538";
const USER_PRODUCT =
  "https://www.mercadolibre.com.ar/display-hd-color-tft-13-240x240-st7789-arduino-nodo/up/MLAU330467879";

test("reconoce catálogo, user product y artículo", () => {
  const producto = parsePublicacionMl(PRODUCTO);
  assert.equal(producto?.tipo, "producto");
  assert.equal(producto?.id, "MLA2069410538");

  const up = parsePublicacionMl(USER_PRODUCT);
  assert.equal(up?.tipo, "user_product");
  assert.equal(up?.id, "MLAU330467879");

  const articulo = parsePublicacionMl(
    "https://articulo.mercadolibre.com.ar/MLA-1234567890-modulo-esp32-_JM",
  );
  assert.equal(articulo?.tipo, "item");
  assert.equal(articulo?.id, "MLA1234567890");

  const conWid = parsePublicacionMl(`${PRODUCTO}?wid=MLA999`);
  assert.equal(conWid?.itemId, "MLA999");
  assert.equal(parsePublicacionMl("https://www.mercadolibre.com.ar/gz/cart"), null);
});

test("clasifica foto, publicación y enlaces que no sirven", () => {
  assert.equal(clasificarEnlaceFoto("  ").tipo, "vacio");
  assert.equal(clasificarEnlaceFoto(FOTO).tipo, "imagen");
  const httpMl = clasificarEnlaceFoto("http://http2.mlstatic.com/D_a.jpg");
  assert.equal(httpMl.tipo, "imagen");
  if (httpMl.tipo === "imagen") assert.match(httpMl.url, /^https:\/\//);

  assert.equal(clasificarEnlaceFoto(PRODUCTO).tipo, "publicacion");
  assert.equal(clasificarEnlaceFoto("javascript:alert(1)").tipo, "invalido");
  assert.equal(clasificarEnlaceFoto("https://user:pass@http2.mlstatic.com/D_a.jpg").tipo, "invalido");
  assert.equal(clasificarEnlaceFoto("https://www.mercadolibre.com.ar/gz/cart").tipo, "invalido");
});

test("lee la foto principal y agranda la miniatura", () => {
  assert.equal(
    leerFotoMl({
      pictures: [{ url: "http://http2.mlstatic.com/D_chica.jpg", secure_url: FOTO }],
      thumbnail: MINI,
    }),
    FOTO,
  );
  assert.equal(leerFotoMl({ thumbnail: MINI }), ampliarMiniaturaMl(MINI));
  assert.match(ampliarMiniaturaMl(MINI), /-O\.jpg$/);
  assert.equal(leerFotoMl({ message: "forbidden", status: 403 }), null);
  assert.equal(
    leerFotoMl({ results: [{ id: "MLA1", thumbnail: MINI }] }),
    ampliarMiniaturaMl(MINI),
  );
});

test("el html ignora el logo del challenge y toma og:image", () => {
  const html = `
    <meta property="og:image" content="https://http2.mlstatic.com/frontend-assets/logo.svg">
    <meta content="${FOTO}" property="og:image">
    <script>{"item_id":"MLA555","secure_url":"https://http2.mlstatic.com/frontend-assets/x.jpg"}</script>
  `;
  assert.equal(imagenDesdeHtml(html), FOTO);
  assert.equal(itemIdDesdeHtml(html), "MLA555");
  assert.equal(imagenDesdeHtml("<html>sin foto</html>"), null);
});

test("la api de ítems gana y, si falla, usa og:image", async () => {
  const item = "https://articulo.mercadolibre.com.ar/MLA-1234567890-modulo-_JM";
  const { fetcher, pedidos } = mock({
    "https://api.mercadolibre.com/items/MLA1234567890": {
      status: 200,
      body: JSON.stringify({ pictures: [{ secure_url: FOTO }] }),
    },
  });
  assert.equal(await resolverImagenDeEnlace(item, fetcher), FOTO);
  assert.deepEqual(pedidos, ["https://api.mercadolibre.com/items/MLA1234567890"]);

  const bloqueado = mock({
    "https://api.mercadolibre.com/user-products/MLAU330467879": { status: 401, body: "{}" },
    [new URL(USER_PRODUCT).toString()]: {
      status: 200,
      body: `<meta property="og:image" content="${FOTO}">`,
    },
  });
  assert.equal(await resolverImagenDeEnlace(USER_PRODUCT, bloqueado.fetcher), FOTO);
});

test("no sigue un redirect fuera de Mercado Libre", async () => {
  const item = "https://articulo.mercadolibre.com.ar/MLA-1234567890-modulo-_JM";
  const { fetcher, pedidos } = mock({
    "https://api.mercadolibre.com/items/MLA1234567890": {
      status: 302,
      location: "http://169.254.169.254/latest/meta-data",
    },
    "https://articulo.mercadolibre.com.ar/MLA-1234567890-modulo-_JM": { status: 403, body: "" },
  });
  assert.equal(await resolverImagenDeEnlace(item, fetcher), null);
  assert.equal(pedidos.includes("http://169.254.169.254/latest/meta-data"), false);
  assert.equal(pedidos.includes("https://169.254.169.254/latest/meta-data"), false);
});

test("dos fichas del mismo producto se consultan una vez", async () => {
  const otra =
    "https://www.mercadolibre.com.ar/placa-desarrollo-esp32-s3-devkitc1-n16r8-wifi-bluetooth-16mb/p/MLA2069410538";
  const { fetcher, pedidos } = mock({
    "https://api.mercadolibre.com/products/MLA2069410538": {
      status: 200,
      body: JSON.stringify({ pictures: [{ secure_url: FOTO }] }),
    },
  });
  const fotos = await resolverPublicaciones([PRODUCTO, otra], { fetcher });
  assert.equal(fotos.get(PRODUCTO), FOTO);
  assert.equal(fotos.get(otra), FOTO);
  assert.equal(pedidos.length, 1);
});

test("el backfill no pisa una foto y solo toca la semilla", () => {
  const nombres = new Set(["ESP32", "Cable"]);
  const pendientes = publicacionesParaCompletar(
    [
      { id: "1", nombre: "ESP32", url: PRODUCTO, imagenUrl: null },
      { id: "2", nombre: "ESP32 copia", url: PRODUCTO, imagenUrl: null },
      { id: "3", nombre: "Cable", url: PRODUCTO, imagenUrl: FOTO },
      { id: "4", nombre: "Kit RFID", url: null, imagenUrl: null },
      { id: "5", nombre: "Cable", url: "https://ejemplo.com/no-es-ml", imagenUrl: null },
    ],
    nombres,
  );
  assert.deepEqual(pendientes, [{ id: "1", url: PRODUCTO }]);

  const conFoto = adjuntarImagenes(
    [
      { nombre: "ESP32", url: PRODUCTO },
      { nombre: "Kit", url: null },
    ],
    new Map([[PRODUCTO, FOTO]]),
  );
  assert.equal(conFoto[0]?.imagenUrl, FOTO);
  assert.equal(conFoto[1]?.imagenUrl, null);
});

function mock(
  handlers: Record<string, { status: number; body?: string; location?: string }>,
): { fetcher: typeof fetch; pedidos: string[] } {
  const pedidos: string[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    pedidos.push(url);
    const handler = handlers[url];
    if (!handler) return new Response("no", { status: 404 });
    const headers = new Headers();
    if (handler.location) headers.set("location", handler.location);
    return new Response(handler.body ?? "", { status: handler.status, headers });
  };
  return { fetcher, pedidos };
}
