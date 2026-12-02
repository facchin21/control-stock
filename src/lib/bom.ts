import { MAX_CANTIDAD } from "./movimientos";

export const TOPE_FILAS_BOM = 200;

export type FilaBom = {
  nombre: string;
  cantidad: number;
  categoria: string;
  notas: string;
  url: string;
  id: string;
};

export type PiezaBom = {
  id: string;
  nombre: string;
  url: string | null;
  cantidad: number;
};

export type Coincidencia = {
  id: string;
  nombre: string;
  cantidad: number;
};

const ALIAS_NOMBRE = ["nombre", "name", "part", "parte", "componente", "value", "valor", "designator", "referencia"];
const ALIAS_VALOR = ["value", "valor"];
const ALIAS_CANTIDAD = ["cantidad", "qty", "quantity", "cant", "q"];
const ALIAS_CATEGORIA = ["categoria", "category", "cat"];
const ALIAS_NOTAS = ["notas", "notes", "note", "comentario", "comment"];
const ALIAS_URL = ["url", "link", "enlace"];
const ALIAS_ID = ["id", "componente_id"];

export function normalizarNombre(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("es-AR")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function parsearBom(texto: string): { ok: true; filas: FilaBom[] } | { ok: false; error: string } {
  const limpio = texto.replace(/^\uFEFF/, "").trim();
  if (!limpio) return { ok: false, error: "Pegá una lista o subí un CSV." };
  const lineas = limpio.split(/\r?\n/).filter((linea) => linea.trim() !== "");
  if (lineas.length === 0) return { ok: false, error: "Pegá una lista o subí un CSV." };

  const delimitador = detectarDelimitador(lineas[0] ?? "");
  const tabla = lineas.map((linea) => partirLinea(linea, delimitador));
  const encabezado = esEncabezado(tabla[0] ?? []);
  const datos = encabezado ? tabla.slice(1) : tabla;
  if (datos.length === 0) return { ok: false, error: "El archivo no tiene filas." };
  if (datos.length > TOPE_FILAS_BOM) {
    return { ok: false, error: `La lista tiene más de ${TOPE_FILAS_BOM} filas.` };
  }

  const columnas = encabezado ? indices(tabla[0] ?? []) : { nombre: 0, cantidad: 1, categoria: -1, notas: -1, url: -1, id: -1 };
  if (columnas.nombre < 0) return { ok: false, error: "No encuentro la columna del nombre." };

  const filas: FilaBom[] = [];
  for (const [indice, celdas] of datos.entries()) {
    const nombre = (celdas[columnas.nombre] ?? "").trim();
    if (!nombre) continue;
    const cruda = columnas.cantidad >= 0 ? (celdas[columnas.cantidad] ?? "").trim() : "1";
    const cantidad = parsearCantidad(cruda || "1");
    if (!cantidad.ok) {
      return { ok: false, error: `La fila ${indice + 1} tiene una cantidad inválida.` };
    }
    filas.push({
      nombre: nombre.slice(0, 200),
      cantidad: cantidad.value,
      categoria: leer(celdas, columnas.categoria, 80),
      notas: leer(celdas, columnas.notas, 2000),
      url: leer(celdas, columnas.url, 2000),
      id: leer(celdas, columnas.id, 80),
    });
  }

  if (filas.length === 0) return { ok: false, error: "No hay filas con nombre." };
  return { ok: true, filas };
}

export function coincidir(fila: FilaBom, catalogo: readonly PiezaBom[]): Coincidencia | null {
  if (fila.id) {
    const porId = catalogo.find((pieza) => pieza.id === fila.id);
    if (porId) return { id: porId.id, nombre: porId.nombre, cantidad: porId.cantidad };
  }
  if (fila.url) {
    const porUrl = catalogo.filter((pieza) => pieza.url && pieza.url === fila.url);
    if (porUrl.length === 1) {
      const pieza = porUrl[0];
      if (pieza) return { id: pieza.id, nombre: pieza.nombre, cantidad: pieza.cantidad };
    }
  }

  const buscado = normalizarNombre(fila.nombre);
  if (!buscado) return null;
  const exactos = catalogo.filter((pieza) => normalizarNombre(pieza.nombre) === buscado);
  if (exactos.length === 1) {
    const pieza = exactos[0];
    if (pieza) return { id: pieza.id, nombre: pieza.nombre, cantidad: pieza.cantidad };
  }
  if (exactos.length > 1) return null;

  if (buscado.length < 4) return null;
  const parecidos = catalogo.filter((pieza) => {
    const nombre = normalizarNombre(pieza.nombre);
    return nombre.length >= 4 && (nombre.includes(buscado) || buscado.includes(nombre));
  });
  if (parecidos.length !== 1) return null;
  const pieza = parecidos[0];
  if (!pieza) return null;
  return { id: pieza.id, nombre: pieza.nombre, cantidad: pieza.cantidad };
}

export function alcanzaStock(necesario: number, disponible: number): boolean {
  return Number.isInteger(necesario) && Number.isInteger(disponible) && disponible >= necesario;
}

export type FilaImportar = {
  nombre: string;
  cantidad: number;
  categoria: string;
  notas: string;
  url: string | null;
  componenteId: string;
  accion: "asignar" | "crear" | "omitir";
};

export function validarImportacion(
  raw: unknown,
): { ok: true; filas: FilaImportar[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: "No hay filas para importar." };
  }
  if (raw.length > TOPE_FILAS_BOM) {
    return { ok: false, error: `La lista tiene más de ${TOPE_FILAS_BOM} filas.` };
  }
  const filas: FilaImportar[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return { ok: false, error: "La lista no se puede leer." };
    const fila = item as Record<string, unknown>;
    const accion = fila.accion;
    if (accion !== "asignar" && accion !== "crear" && accion !== "omitir") {
      return { ok: false, error: "Hay una fila con una acción inválida." };
    }
    const nombre = typeof fila.nombre === "string" ? fila.nombre.trim().slice(0, 200) : "";
    const cantidad = fila.cantidad;
    if (accion !== "omitir") {
      if (!nombre) return { ok: false, error: "Hay una fila sin nombre." };
      if (!Number.isInteger(cantidad) || Number(cantidad) < 1 || Number(cantidad) > MAX_CANTIDAD) {
        return { ok: false, error: "Hay una cantidad inválida." };
      }
    }
    const componenteId = typeof fila.componenteId === "string" ? fila.componenteId : "";
    if (accion === "asignar" && !/^[0-9a-f-]{36}$/i.test(componenteId)) {
      return { ok: false, error: "Hay una fila asignada sin componente." };
    }
    const categoria = typeof fila.categoria === "string" ? fila.categoria.trim().slice(0, 80) : "";
    const notas = typeof fila.notas === "string" ? fila.notas.trim().slice(0, 2000) : "";
    const url = urlHttp(typeof fila.url === "string" ? fila.url.trim() : "");
    filas.push({
      nombre,
      cantidad: accion === "omitir" ? 0 : Number(cantidad),
      categoria: categoria.toLocaleLowerCase("es-AR"),
      notas,
      url,
      componenteId,
      accion,
    });
  }
  if (!filas.some((fila) => fila.accion !== "omitir")) {
    return { ok: false, error: "No quedó ninguna fila para importar." };
  }
  return { ok: true, filas };
}

function urlHttp(value: string): string | null {
  if (!value) return null;
  if (value.length > 2000 || !/^https?:\/\/\S+$/i.test(value)) return null;
  return value;
}

function leer(celdas: string[], indice: number, tope: number): string {
  if (indice < 0) return "";
  return (celdas[indice] ?? "").trim().slice(0, tope);
}

function parsearCantidad(raw: string): { ok: true; value: number } | { ok: false } {
  const limpio = raw.trim().replace(",", ".");
  if (!/^\d+(\.0+)?$/.test(limpio)) return { ok: false };
  const value = Number(limpio);
  if (!Number.isInteger(value) || value < 1 || value > MAX_CANTIDAD) return { ok: false };
  return { ok: true, value };
}

function esEncabezado(celdas: string[]): boolean {
  return celdas.some((celda) => aliasDe(celda) !== "");
}

function indices(celdas: string[]) {
  const mapa = { nombre: -1, cantidad: -1, categoria: -1, notas: -1, url: -1, id: -1 };
  celdas.forEach((celda, indice) => {
    const alias = aliasDe(celda);
    if (alias === "valor") mapa.nombre = indice;
    else if (alias === "nombre" && mapa.nombre < 0) mapa.nombre = indice;
    else if (alias === "cantidad" && mapa.cantidad < 0) mapa.cantidad = indice;
    else if (alias === "categoria" && mapa.categoria < 0) mapa.categoria = indice;
    else if (alias === "notas" && mapa.notas < 0) mapa.notas = indice;
    else if (alias === "url" && mapa.url < 0) mapa.url = indice;
    else if (alias === "id" && mapa.id < 0) mapa.id = indice;
  });
  return mapa;
}

function aliasDe(celda: string): string {
  const clave = normalizarNombre(celda).replace(/ /g, "");
  if (ALIAS_VALOR.includes(clave)) return "valor";
  if (ALIAS_NOMBRE.includes(clave)) return "nombre";
  if (ALIAS_CANTIDAD.includes(clave)) return "cantidad";
  if (ALIAS_CATEGORIA.includes(clave)) return "categoria";
  if (ALIAS_NOTAS.includes(clave)) return "notas";
  if (ALIAS_URL.includes(clave)) return "url";
  if (ALIAS_ID.includes(clave)) return "id";
  return "";
}

function detectarDelimitador(linea: string): string {
  const conteo = (separador: string) => {
    let total = 0;
    let comillas = false;
    for (const char of linea) {
      if (char === '"') comillas = !comillas;
      else if (char === separador && !comillas) total += 1;
    }
    return total;
  };
  const tab = conteo("\t");
  const puntoYComa = conteo(";");
  const coma = conteo(",");
  if (tab >= coma && tab >= puntoYComa && tab > 0) return "\t";
  if (puntoYComa > coma) return ";";
  return ",";
}

function partirLinea(linea: string, delimitador: string): string[] {
  const celdas: string[] = [];
  let actual = "";
  let comillas = false;
  for (let i = 0; i < linea.length; i += 1) {
    const char = linea[i] ?? "";
    if (comillas) {
      if (char === '"') {
        if (linea[i + 1] === '"') {
          actual += '"';
          i += 1;
        } else comillas = false;
      } else actual += char;
      continue;
    }
    if (char === '"') comillas = true;
    else if (char === delimitador) {
      celdas.push(actual.trim());
      actual = "";
    } else actual += char;
  }
  celdas.push(actual.trim());
  return celdas;
}
