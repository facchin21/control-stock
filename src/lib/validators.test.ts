import assert from "node:assert/strict";
import test from "node:test";
import { safeEqual } from "./safe-equal";
import { parseComponenteForm } from "./validators";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const valid = {
  nombre: "ESP32",
  categoria: "Microcontrolador",
  descripcion: "",
  cantidad: "2",
  stockMinimo: "1",
  precioUnitarioArs: "1234,5",
  vendedor: "CANDY-HO",
  url: "https://www.mercadolibre.com.ar/ejemplo",
  estado: "en_stock",
};

test("la ficha técnica tiene que ser http y el encapsulado se guarda", () => {
  const ok = parseComponenteForm(
    form({ ...valid, datasheetUrl: "https://ejemplo.com/hoja.pdf", encapsulado: "TO-220", sku: "ESP32-S3" }),
  );
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.datasheetUrl, "https://ejemplo.com/hoja.pdf");
    assert.equal(ok.data.encapsulado, "TO-220");
    assert.equal(ok.data.sku, "ESP32-S3");
  }
  const mala = parseComponenteForm(form({ ...valid, datasheetUrl: "ftp://ejemplo.com/hoja.pdf" }));
  assert.equal(mala.ok, false);
});

test("acepta un componente válido y normaliza categoría y precio", () => {
  const parsed = parseComponenteForm(form(valid));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.categoria, "microcontrolador");
  assert.equal(parsed.data.precioUnitarioArs, "1234.50");
  assert.equal(parsed.data.cantidad, 2);
  assert.equal(parsed.data.descripcion, null);
});

test("rechaza precio, enlace y cantidad inválidos", () => {
  const parsed = parseComponenteForm(
    form({
      ...valid,
      nombre: " ",
      cantidad: "1.5",
      precioUnitarioArs: "12.345,67",
      url: "javascript:alert(1)",
      estado: "otro",
    }),
  );
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.fieldErrors.nombre ?? "", /obligatorio/);
  assert.match(parsed.fieldErrors.cantidad ?? "", /entero/);
  assert.match(parsed.fieldErrors.precioUnitarioArs ?? "", /separador/);
  assert.match(parsed.fieldErrors.url ?? "", /http/);
  assert.match(parsed.fieldErrors.estado ?? "", /estado/);
});

test("la foto vacía queda nula y una publicación no se guarda como imagen", () => {
  const vacia = parseComponenteForm(form({ ...valid, imagenUrl: "" }));
  assert.equal(vacia.ok, true);
  if (!vacia.ok) return;
  assert.equal(vacia.data.imagenUrl, null);

  const imagen = parseComponenteForm(
    form({ ...valid, imagenUrl: "https://http2.mlstatic.com/D_NQ_NP_2X_1-MLA1-F.webp" }),
  );
  assert.equal(imagen.ok, true);
  if (!imagen.ok) return;
  assert.match(imagen.data.imagenUrl ?? "", /^https:\/\/http2\.mlstatic\.com\//);

  const publicacion = parseComponenteForm(
    form({
      ...valid,
      imagenUrl: "https://www.mercadolibre.com.ar/placa/p/MLA2069410538",
    }),
  );
  assert.equal(publicacion.ok, false);
  if (publicacion.ok) return;
  assert.match(publicacion.fieldErrors.imagenUrl ?? "", /publicación/);
});

test("el precio vacío se guarda como nulo", () => {
  const parsed = parseComponenteForm(form({ ...valid, precioUnitarioArs: "" }));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.precioUnitarioArs, null);
});

test("la comparación de credenciales no depende del largo", () => {
  assert.equal(safeEqual("fermin", "fermin"), true);
  assert.equal(safeEqual("fermin", "Fermín"), false);
  assert.equal(safeEqual("a", "aa"), false);
});
