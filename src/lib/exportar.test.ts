import assert from "node:assert/strict";
import test from "node:test";
import { celdaCsv, documentoCsv } from "./csv";
import { backupJson, csvComponentes, esArchivoExportacion, type FilaComponente } from "./exportar";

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
  assert.match(csv, /"Display, TFT",display,,2,3,1500\.50,,https:\/\/ejemplo\.test\/a,,pendiente,,/);
});

test("el backup es json con version y las mismas tablas", () => {
  const texto = backupJson({
    version: 1,
    generado_en: "2026-12-02T03:00:00.000Z",
    componentes: [],
    movimientos: [],
    proyectos: [],
    asignaciones: [],
    almacenes: [],
    compartimentos: [],
    ubicaciones_componente: [],
  });
  const data = JSON.parse(texto) as { version: number; componentes: unknown[] };
  assert.equal(data.version, 1);
  assert.deepEqual(data.componentes, []);
  assert.equal(texto.endsWith("\n"), true);
});

test("solo acepta los archivos de exportacion conocidos", () => {
  assert.equal(esArchivoExportacion("componentes"), true);
  assert.equal(esArchivoExportacion("backup"), true);
  assert.equal(esArchivoExportacion("secretos"), false);
  assert.equal(esArchivoExportacion("__proto__"), false);
});
