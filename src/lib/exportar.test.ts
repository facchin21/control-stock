import assert from "node:assert/strict";
import test from "node:test";
import { celdaCsv, documentoCsv } from "./csv";
import { backupJson, csvComponentes, csvReposicion, esArchivoExportacion, reposicionDe, type FilaComponente } from "./exportar";

test("una celda con coma o comillas se entrecomilla", () => {
  assert.equal(celdaCsv("ESP32"), "ESP32");
  assert.equal(celdaCsv(null), "");
  assert.equal(celdaCsv(undefined), "");
  assert.equal(celdaCsv('Resistencia 10k, "1%"'), '"Resistencia 10k, ""1%"""');
  assert.equal(celdaCsv("linea\n2"), '"linea\n2"');
});

test("el csv abre con BOM y cierra cada fila", () => {
  const csv = documentoCsv(["id", "nombre"], [["1", "Cables, Dupont"]]);
  assert.equal(csv.startsWith("\uFEFFid,nombre\r\n"), true);
  assert.equal(csv.endsWith("\r\n"), true);
  assert.equal(csv.includes('"Cables, Dupont"'), true);
});

test("el csv de componentes conserva id, precio y un nombre con coma", () => {
  const fila: FilaComponente = {
    id: "11111111-1111-4111-8111-111111111111",
    nombre: "Display, TFT",
    categoria: "display",
    descripcion: null,
    cantidad: 2,
    stock_minimo: 3,
    precio_unitario_ars: "1500.50",
    vendedor: null,
    url: "https://ejemplo.test/a",
    imagen_url: null,
    datasheet_url: null,
    encapsulado: null,
    sku: null,
    estado: "pendiente",
    ubicacion_id: null,
    creado: "2026-12-02T03:00:00.000Z",
    actualizado: "2026-12-02T03:00:00.000Z",
  };
  const csv = csvComponentes([fila]);
  assert.equal(
    csv.startsWith("\uFEFFid,nombre,categoria,descripcion,cantidad,stock_minimo,"),
    true,
  );
  assert.match(csv, /"Display, TFT",display,,2,3,1500\.50,,https:\/\/ejemplo\.test\/a,,,,,pendiente,,/);
  assert.match(csv, /datasheet_url,encapsulado,sku/);
});

test("el backup es json con version y las mismas tablas", () => {
  const texto = backupJson({
    version: 2,
    generado_en: "2026-12-02T03:00:00.000Z",
    componentes: [],
    movimientos: [],
    proyectos: [],
    asignaciones: [],
    almacenes: [],
    compartimentos: [],
    ubicaciones_componente: [],
    compras: [],
    compra_items: [],
    bobinas: [],
    trabajos_impresion: [],
    piezas_impresas: [],
    conteos: [],
    impresoras: [],
    mantenimientos: [],
    sugerencias_generaciones: [],
    reposicion: [],
  });
  const data = JSON.parse(texto) as { version: number; componentes: unknown[]; bobinas: unknown[] };
  assert.equal(data.version, 2);
  assert.deepEqual(data.componentes, []);
  assert.deepEqual(data.bobinas, []);
  assert.equal(texto.endsWith("\n"), true);
});

test("la reposicion es lo que está por debajo del mínimo", () => {
  const base = {
    id: "1",
    nombre: "ESP32",
    categoria: "microcontrolador",
    descripcion: null,
    cantidad: 1,
    stock_minimo: 3,
    precio_unitario_ars: null,
    vendedor: null,
    url: "https://ejemplo.test/esp",
    imagen_url: null,
    datasheet_url: null,
    encapsulado: null,
    sku: null,
    estado: "en_stock",
    ubicacion_id: null,
    creado: "2026-12-02T03:00:00.000Z",
    actualizado: "2026-12-02T03:00:00.000Z",
  } satisfies FilaComponente;
  const filas = reposicionDe([
    base,
    { ...base, id: "2", nombre: "Cable", cantidad: 4, stock_minimo: 1 },
    { ...base, id: "3", estado: "descartado", cantidad: 0 },
  ]);
  assert.deepEqual(filas, [
    {
      id: "1",
      nombre: "ESP32",
      categoria: "microcontrolador",
      cantidad: 1,
      stock_minimo: 3,
      a_comprar: 2,
      estado: "en_stock",
      url: "https://ejemplo.test/esp",
    },
  ]);
  assert.match(csvReposicion(filas), /ESP32,microcontrolador,1,3,2,en_stock/);
});

test("solo acepta los archivos de exportacion conocidos", () => {
  assert.equal(esArchivoExportacion("componentes"), true);
  assert.equal(esArchivoExportacion("backup"), true);
  assert.equal(esArchivoExportacion("reposicion"), true);
  assert.equal(esArchivoExportacion("sugerencias"), true);
  assert.equal(esArchivoExportacion("secretos"), false);
  assert.equal(esArchivoExportacion("__proto__"), false);
});
