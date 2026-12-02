import { formatCantidad } from "./format";
import { MAX_CANTIDAD } from "./movimientos";
import { isUuid } from "./validators";

/**
 * Lugar físico de un componente.
 * Las cantidades por compartimento se suman y se comparan con el stock.
 * Ninguna de estas funciones devuelve un stock nuevo: el desvío es un aviso.
 */

export const MAX_COMPARTIMENTOS = 48;
export const MAX_NOMBRE_ALMACEN = 80;
export const MAX_DESCRIPCION_ALMACEN = 500;
export const MAX_ETIQUETA = 40;
export const MAX_COMPARTIMENTO_CODIGO = 999;

export const COLORES_ALMACEN = [
  { id: "amarillo", nombre: "Amarillo", hex: "#facc15" },
  { id: "cobre", nombre: "Cobre", hex: "#e8a87c" },
  { id: "verde", nombre: "Verde", hex: "#86efac" },
  { id: "azul", nombre: "Azul", hex: "#93c5fd" },
  { id: "rojo", nombre: "Rojo", hex: "#fca5a5" },
  { id: "violeta", nombre: "Violeta", hex: "#d8b4fe" },
  { id: "piedra", nombre: "Piedra", hex: "#d4d4d8" },
] as const;

export type ColorAlmacenId = (typeof COLORES_ALMACEN)[number]["id"];

const IDS_COLOR = new Set<string>(COLORES_ALMACEN.map((color) => color.id));

export function colorAlmacen(id: string | null | undefined) {
  return COLORES_ALMACEN.find((color) => color.id === id) ?? null;
}

export function isColorAlmacen(value: string): value is ColorAlmacenId {
  return IDS_COLOR.has(value);
}

export type UbicacionVisible = {
  compartimentoId: string;
  almacenId: string;
  numeroCompartimento: number;
  codigo: string;
  cantidad: number;
  etiqueta: string | null;
};

export type BalanceUbicacion = {
  stock: number;
  ubicado: number;
  sinUbicar: number;
  exceso: number;
};

export type LineaUbicacion = {
  compartimentoId: string;
  cantidad: number;
};

export type CodigoParseado = {
  numero: number;
  compartimento: number | null;
};

export type AlmacenCampo =
  | "nombre"
  | "descripcion"
  | "color"
  | "fotoUrl"
  | "compartimentos"
  | "agregar";

export type AlmacenFormValues = {
  nombre: string;
  descripcion: string;
  color: string;
  fotoUrl: string;
  compartimentos: string;
  agregar: string;
};

export type AlmacenInput = {
  nombre: string;
  descripcion: string | null;
  color: ColorAlmacenId | null;
  fotoUrl: string | null;
};

export type AlmacenFormState = {
  formError?: string;
  fieldErrors?: Partial<Record<AlmacenCampo, string>>;
  tick?: string;
};

export type UbicacionState = {
  error?: string;
  tick?: string;
};

export type DeleteAlmacenState = {
  error?: string;
  tick?: string;
};

const CODIGO = /^t-(\d{1,7})(?:\s*\/\s*(\d{1,4}))?$/i;

export function emptyAlmacenValues(): AlmacenFormValues {
  return {
    nombre: "",
    descripcion: "",
    color: "",
    fotoUrl: "",
    compartimentos: "6",
    agregar: "0",
  };
}

/** T-01, T-12, T-100. El número visible del tupper. */
export function codigoAlmacen(numero: number): string {
  return `T-${String(numero).padStart(2, "0")}`;
}

/** Código que se muestra en la ficha y en la tarjeta: `T-03 / 5`. */
export function codigoUbicacion(numeroAlmacen: number, numeroCompartimento: number): string {
  return `${codigoAlmacen(numeroAlmacen)} / ${numeroCompartimento}`;
}

export function hrefAlmacen(id: string, compartimento?: number | null): string {
  if (!compartimento) return `/almacenes/${id}`;
  return `/almacenes/${id}?compartimento=${compartimento}`;
}

/**
 * Acepta `T-03`, `T-3`, `T-03/5` y `T-03 / 5`.
 * El texto completo tiene que ser el código: no recorta una frase.
 */
export function parseCodigoUbicacion(raw: string): CodigoParseado | null {
  const match = raw.trim().match(CODIGO);
  if (!match?.[1]) return null;
  const numero = Number(match[1]);
  if (!Number.isSafeInteger(numero) || numero < 1 || numero > 1_000_000) return null;
  if (match[2] === undefined) return { numero, compartimento: null };
  const compartimento = Number(match[2]);
  if (
    !Number.isSafeInteger(compartimento) ||
    compartimento < 1 ||
    compartimento > MAX_COMPARTIMENTO_CODIGO
  ) {
    return null;
  }
  return { numero, compartimento };
}

export function numeroCompartimentoPedido(raw: string): number | null {
  if (!/^[1-9]\d{0,2}$/.test(raw)) return null;
  const numero = Number(raw);
  return numero <= MAX_COMPARTIMENTO_CODIGO ? numero : null;
}

/**
 * Compara la suma de las ubicaciones con el stock.
 * `sinUbicar` y `exceso` no se corrigen acá: el stock queda como estaba.
 */
export function balanceUbicacion(stock: number, cantidades: readonly number[]): BalanceUbicacion {
  const stockSeguro = enteroNoNegativo(stock) ? stock : 0;
  const ubicado = cantidades.reduce((total, cantidad) => {
    if (!enteroNoNegativo(cantidad)) return total;
    return total + cantidad;
  }, 0);
  return {
    stock: stockSeguro,
    ubicado,
    sinUbicar: Math.max(0, stockSeguro - ubicado),
    exceso: Math.max(0, ubicado - stockSeguro),
  };
}

export function ubicacionConsistente(balance: BalanceUbicacion): boolean {
  return balance.sinUbicar === 0 && balance.exceso === 0;
}

export function mensajeInconsistencia(balance: BalanceUbicacion): string | null {
  if (balance.exceso > 0) {
    return `Las ubicaciones suman ${formatCantidad(balance.ubicado)} y el stock es ${formatCantidad(balance.stock)}. El stock no se modifica solo.`;
  }
  if (balance.sinUbicar > 0) {
    return `Quedan ${formatCantidad(balance.sinUbicar)} sin ubicar. El stock no se modifica solo.`;
  }
  return null;
}

export function codigoAvisoUbicacion(
  balance: BalanceUbicacion,
): "ubicacion" | "ubicacion-sin" | "ubicacion-exceso" {
  if (balance.exceso > 0) return "ubicacion-exceso";
  if (balance.sinUbicar > 0) return "ubicacion-sin";
  return "ubicacion";
}

export function normalizarLineas(
  lineas: readonly LineaUbicacion[],
): { ok: true; lineas: LineaUbicacion[] } | { ok: false; error: string } {
  const vistos = new Set<string>();
  const limpias: LineaUbicacion[] = [];
  for (const linea of lineas) {
    if (linea.cantidad === 0) continue;
    if (!isUuid(linea.compartimentoId)) {
      return { ok: false, error: "Elegí un compartimento." };
    }
    if (!cantidadPositiva(linea.cantidad)) {
      return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
    }
    if (vistos.has(linea.compartimentoId)) {
      return { ok: false, error: "Cada compartimento va una sola vez." };
    }
    vistos.add(linea.compartimentoId);
    limpias.push({ compartimentoId: linea.compartimentoId, cantidad: linea.cantidad });
  }
  return { ok: true, lineas: limpias };
}

/** Reemplaza la cantidad de un compartimento. Cero lo quita. No mira el stock. */
export function fijarCantidad(
  actuales: readonly LineaUbicacion[],
  compartimentoId: string,
  cantidad: number,
): { ok: true; lineas: LineaUbicacion[] } | { ok: false; error: string } {
  if (!isUuid(compartimentoId)) return { ok: false, error: "Elegí un compartimento." };
  if (cantidad !== 0 && !cantidadPositiva(cantidad)) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 0 o más." };
  }
  const resto = actuales.filter((linea) => linea.compartimentoId !== compartimentoId);
  if (cantidad === 0) return { ok: true, lineas: resto };
  return { ok: true, lineas: [...resto, { compartimentoId, cantidad }] };
}

/**
 * Pasa unidades de un compartimento a otro.
 * La suma ubicada no cambia, así que el desvío contra el stock tampoco.
 */
export function moverCantidad(
  actuales: readonly LineaUbicacion[],
  origenId: string,
  destinoId: string,
  cantidad: number,
): { ok: true; lineas: LineaUbicacion[] } | { ok: false; error: string } {
  if (origenId === destinoId) return { ok: false, error: "Elegí otro compartimento." };
  if (!cantidadPositiva(cantidad)) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  const origen = actuales.find((linea) => linea.compartimentoId === origenId);
  if (!origen || origen.cantidad < cantidad) {
    return { ok: false, error: "En ese compartimento no hay tantas unidades." };
  }
  const sinOrigen = fijarCantidad(actuales, origenId, origen.cantidad - cantidad);
  if (!sinOrigen.ok) return sinOrigen;
  const destino = sinOrigen.lineas.find((linea) => linea.compartimentoId === destinoId);
  return fijarCantidad(sinOrigen.lineas, destinoId, (destino?.cantidad ?? 0) + cantidad);
}

export function parseAlmacenForm(
  formData: FormData,
  modo: "crear" | "editar",
):
  | { ok: true; data: AlmacenInput; compartimentos: number; agregar: number }
  | { ok: false; fieldErrors: Partial<Record<AlmacenCampo, string>> } {
  const fieldErrors: Partial<Record<AlmacenCampo, string>> = {};
  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) fieldErrors.nombre = "El nombre es obligatorio.";
  else if (nombre.length > MAX_NOMBRE_ALMACEN) fieldErrors.nombre = "El nombre es demasiado largo.";

  const descripcion = String(formData.get("descripcion") ?? "").trim();
  if (descripcion.length > MAX_DESCRIPCION_ALMACEN) {
    fieldErrors.descripcion = "La descripción es demasiado larga.";
  }

  const color = String(formData.get("color") ?? "").trim();
  if (color && !isColorAlmacen(color)) fieldErrors.color = "Elegí un color de la lista.";

  const foto = parseFoto(String(formData.get("fotoUrl") ?? ""));
  if (!foto.ok) fieldErrors.fotoUrl = foto.error;

  let compartimentos = 0;
  let agregar = 0;
  if (modo === "crear") {
    const conteo = parseConteo(
      String(formData.get("compartimentos") ?? ""),
      "La cantidad de compartimentos",
      1,
      MAX_COMPARTIMENTOS,
    );
    if (!conteo.ok) fieldErrors.compartimentos = conteo.error;
    else compartimentos = conteo.value;
  } else {
    const extra = parseConteo(String(formData.get("agregar") ?? "0"), "Los compartimentos nuevos", 0, MAX_COMPARTIMENTOS);
    if (!extra.ok) fieldErrors.agregar = extra.error;
    else agregar = extra.value;
  }

  if (Object.keys(fieldErrors).length > 0 || !foto.ok) return { ok: false, fieldErrors };
  if (!isColorAlmacen(color) && color) return { ok: false, fieldErrors };

  return {
    ok: true,
    data: {
      nombre,
      descripcion: descripcion || null,
      color: isColorAlmacen(color) ? color : null,
      fotoUrl: foto.value,
    },
    compartimentos,
    agregar,
  };
}

export function parseEtiquetas(
  formData: FormData,
  numeros: readonly number[],
): { ok: true; etiquetas: { numero: number; etiqueta: string | null }[] } | { ok: false; error: string } {
  const etiquetas = numeros.map((numero) => {
    const etiqueta = String(formData.get(`etiqueta-${numero}`) ?? "").trim();
    return { numero, etiqueta: etiqueta || null };
  });
  if (etiquetas.some((item) => (item.etiqueta?.length ?? 0) > MAX_ETIQUETA)) {
    return { ok: false, error: "La etiqueta de un compartimento es demasiado larga." };
  }
  return { ok: true, etiquetas };
}

export function parseLineasUbicacion(
  formData: FormData,
): { ok: true; lineas: LineaUbicacion[] } | { ok: false; error: string } {
  const ids = formData.getAll("compartimentoId").map((value) => String(value).trim());
  const cantidades = formData.getAll("cantidad").map((value) => String(value).trim());
  if (ids.length !== cantidades.length) {
    return { ok: false, error: "No se pudieron leer las ubicaciones." };
  }
  const lineas: LineaUbicacion[] = [];
  for (let index = 0; index < ids.length; index += 1) {
    const compartimentoId = ids[index] ?? "";
    const raw = cantidades[index] ?? "";
    if (!compartimentoId && !raw) continue;
    if (!isUuid(compartimentoId)) return { ok: false, error: "Elegí un compartimento." };
    const cantidad = parseEntero(raw, true);
    if (!cantidad.ok) return { ok: false, error: cantidad.error };
    if (cantidad.value === 0) continue;
    lineas.push({ compartimentoId, cantidad: cantidad.value });
  }
  return normalizarLineas(lineas);
}

export function parseAsignacion(
  formData: FormData,
):
  | { ok: true; componenteId: string; compartimentoId: string; cantidad: number }
  | { ok: false; error: string } {
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  const compartimentoId = String(formData.get("compartimentoId") ?? "").trim();
  if (!isUuid(componenteId) || !isUuid(compartimentoId)) {
    return { ok: false, error: "Elegí un componente y un compartimento." };
  }
  const cantidad = parseEntero(String(formData.get("cantidad") ?? ""), true);
  if (!cantidad.ok) return { ok: false, error: cantidad.error };
  return { ok: true, componenteId, compartimentoId, cantidad: cantidad.value };
}

export function parseMovimientoUbicacion(
  formData: FormData,
):
  | { ok: true; componenteId: string; origenId: string; destinoId: string; cantidad: number }
  | { ok: false; error: string } {
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  const origenId = String(formData.get("origenId") ?? "").trim();
  const destinoId = String(formData.get("destinoId") ?? "").trim();
  if (!isUuid(componenteId) || !isUuid(origenId) || !isUuid(destinoId)) {
    return { ok: false, error: "Elegí de dónde a dónde mover." };
  }
  const cantidad = parseEntero(String(formData.get("cantidad") ?? ""), false);
  if (!cantidad.ok) return { ok: false, error: cantidad.error };
  return { ok: true, componenteId, origenId, destinoId, cantidad: cantidad.value };
}

export function sumaLineas(lineas: readonly LineaUbicacion[]): number {
  return lineas.reduce((total, linea) => total + linea.cantidad, 0);
}

function enteroNoNegativo(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_CANTIDAD;
}

function cantidadPositiva(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= MAX_CANTIDAD;
}

function parseEntero(
  raw: string,
  permitirCero: boolean,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      error: permitirCero
        ? "La cantidad tiene que ser un número entero de 0 o más."
        : "La cantidad tiene que ser un entero de 1 o más.",
    };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad es demasiado grande." };
  }
  if (!permitirCero && value < 1) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  return { ok: true, value };
}

function parseConteo(
  raw: string,
  label: string,
  min: number,
  max: number,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: `${label} tiene que ser un número entero.` };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    return { ok: false, error: `${label} tiene que estar entre ${min} y ${max}.` };
  }
  return { ok: true, value };
}

function parseFoto(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > 2000 || !/^https?:\/\/\S+$/i.test(trimmed)) {
    return { ok: false, error: "La foto tiene que ser un enlace http:// o https://." };
  }
  return { ok: true, value: trimmed };
}
