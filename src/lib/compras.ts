import { parsePublicacionMl } from "./mercadolibre";
import { isUuid } from "./validators";

/**
 * Una compra pegada, sin OAuth.
 * Acepta URLs sueltas, CSV o el JSON del inventario.
 * Al confirmar, cada línea que suma stock genera un ingreso.
 */

export const MAX_LINEAS = 20;
export const MAX_PEGADO = 50_000;

export type OrigenCompra = "mercadolibre" | "manual";
export type ModoLinea = "sumar" | "pendiente";

export type LineaBorrador = {
  nombre: string;
  cantidad: number;
  precio: string | null;
  vendedor: string | null;
  url: string | null;
};

export type LineaPreview = LineaBorrador & {
  imagenUrl: string | null;
  componenteId: string | null;
  modo: ModoLinea;
  aviso: string | null;
};

export type ComponenteParaMatchear = {
  id: string;
  nombre: string;
  url: string | null;
};

const DECIMAL = /^\d+(\.\d{1,2})?$/;

export function parsePegado(
  raw: string,
): { ok: true; origen: OrigenCompra; lineas: LineaBorrador[] } | { ok: false; error: string } {
  const texto = raw.trim();
  if (!texto) return { ok: false, error: "Pegá las publicaciones o el CSV." };
  if (texto.length > MAX_PEGADO) return { ok: false, error: "El texto es demasiado largo." };

  let lineas: LineaBorrador[];
  if (texto.startsWith("{") || texto.startsWith("[")) {
    const json = parseJson(texto);
    if (!json.ok) return json;
    lineas = json.lineas;
  } else if (pareceCsv(texto)) {
    lineas = parseCsv(texto);
  } else {
    lineas = parseLineas(texto);
  }

  lineas = lineas.filter((linea) => linea.nombre || linea.url);
  if (lineas.length === 0) return { ok: false, error: "No encontré publicaciones ni filas." };
  if (lineas.length > MAX_LINEAS) {
    return { ok: false, error: `Como máximo ${MAX_LINEAS} líneas por compra.` };
  }
  const origen = lineas.some((linea) => linea.url && parsePublicacionMl(linea.url))
    ? "mercadolibre"
    : "manual";
  return { ok: true, origen, lineas };
}

export function completarLinea(
  linea: LineaBorrador,
  ficha: { titulo: string | null; precio: string | null; vendedor: string | null; imagen: string | null } | null,
  componentes: readonly ComponenteParaMatchear[],
): LineaPreview {
  const nombre = linea.nombre || ficha?.titulo || "";
  const precio = linea.precio ?? ficha?.precio ?? null;
  const vendedor = linea.vendedor ?? ficha?.vendedor ?? null;
  const imagenUrl = ficha?.imagen ?? null;
  const componenteId = sugerirComponente({ ...linea, nombre }, componentes);
  const aviso = !nombre ? "Falta el nombre. Completalo a mano." : ficha && !ficha.titulo && linea.url ? "Mercado Libre no respondió. Completá a mano." : null;
  return {
    nombre,
    cantidad: linea.cantidad,
    precio,
    vendedor,
    url: linea.url,
    imagenUrl,
    componenteId,
    modo: "sumar",
    aviso,
  };
}

export function sugerirComponente(
  linea: { nombre: string; url: string | null },
  componentes: readonly ComponenteParaMatchear[],
): string | null {
  if (linea.url) {
    const porUrl = componentes.find((item) => item.url && mismaPublicacion(item.url, linea.url));
    if (porUrl) return porUrl.id;
  }
  const nombre = normalizarNombre(linea.nombre);
  if (!nombre) return null;
  return componentes.find((item) => normalizarNombre(item.nombre) === nombre)?.id ?? null;
}

export function normalizarNombre(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es")
    .replace(/\s+/g, " ")
    .trim();
}

export function referenciaDeLineas(lineas: readonly { url: string | null; nombre: string; cantidad: number }[]): string {
  const canon = lineas
    .map((linea) => `${linea.url ?? ""}|${normalizarNombre(linea.nombre)}|${linea.cantidad}`)
    .sort()
    .join("\n");
  let hash = 0;
  for (let i = 0; i < canon.length; i += 1) hash = (hash * 33 + canon.charCodeAt(i)) >>> 0;
  return `c${hash.toString(16).padStart(8, "0")}${canon.length.toString(16)}`;
}

export function totalCompra(lineas: readonly { cantidad: number; precio: string | null }[]): string | null {
  let centavos = 0;
  let alguno = false;
  for (const linea of lineas) {
    if (!linea.precio || !DECIMAL.test(linea.precio)) continue;
    const [entero, frac = ""] = linea.precio.split(".");
    const unitario = Number(entero) * 100 + Number(frac.padEnd(2, "0"));
    if (!Number.isSafeInteger(unitario) || !Number.isInteger(linea.cantidad)) continue;
    centavos += unitario * linea.cantidad;
    alguno = true;
  }
  if (!alguno) return null;
  const entero = Math.trunc(centavos / 100);
  const frac = String(centavos % 100).padStart(2, "0");
  return `${entero}.${frac}`;
}

export function leerLineasConfirmadas(
  raw: string,
): { ok: true; lineas: LineaPreview[] } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "La vista previa no se pudo leer. Volvé a pegar la compra." };
  }
  if (!Array.isArray(data) || data.length === 0 || data.length > MAX_LINEAS) {
    return { ok: false, error: "La compra no tiene líneas válidas." };
  }
  const lineas: LineaPreview[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") return { ok: false, error: "Una línea no se pudo leer." };
    const row = item as Record<string, unknown>;
    const nombre = typeof row.nombre === "string" ? row.nombre.replace(/\s+/g, " ").trim().slice(0, 200) : "";
    if (!nombre) return { ok: false, error: "Cada línea necesita un nombre." };
    const cantidad = typeof row.cantidad === "number" ? row.cantidad : Number(row.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 1_000_000) {
      return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
    }
    const precio = precioOpcional(row.precio);
    if (precio === undefined) return { ok: false, error: "Hay un precio que no se puede leer." };
    const componenteId = typeof row.componenteId === "string" && isUuid(row.componenteId) ? row.componenteId.toLowerCase() : null;
    const modo = row.modo === "pendiente" ? "pendiente" : "sumar";
    lineas.push({
      nombre,
      cantidad,
      precio,
      vendedor: textoOpcional(row.vendedor, 80),
      url: enlaceOpcional(row.url),
      imagenUrl: enlaceOpcional(row.imagenUrl),
      componenteId,
      modo: componenteId ? "sumar" : modo,
      aviso: null,
    });
  }
  return { ok: true, lineas };
}

function parseJson(texto: string): { ok: true; lineas: LineaBorrador[] } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(texto);
  } catch {
    return { ok: false, error: "El JSON no se pudo leer." };
  }
  const items = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)
      ? (data as { items: unknown[] }).items
      : null;
  if (!items) return { ok: false, error: "El JSON no tiene una lista de ítems." };
  return { ok: true, lineas: items.map(lineaDesdeRegistro) };
}

function lineaDesdeRegistro(item: unknown): LineaBorrador {
  if (!item || typeof item !== "object") return vacia();
  const row = item as Record<string, unknown>;
  const nombre = texto(row.nombre ?? row.name ?? row.title ?? row.titulo);
  const url = texto(row.url ?? row.link ?? row.enlace);
  return {
    nombre: nombre.slice(0, 200),
    cantidad: cantidadDe(row.cantidad ?? row.quantity ?? row.qty),
    precio: precioDe(row.precio_unitario_ars ?? row.precio ?? row.price),
    vendedor: texto(row.vendedor ?? row.seller).slice(0, 80) || null,
    url: url && /^https?:\/\/\S+$/i.test(url) ? url : null,
  };
}

function pareceCsv(texto: string): boolean {
  const primera = texto.split(/\r?\n/).find((linea) => linea.trim());
  if (!primera || !primera.includes(",")) return false;
  const cabecera = primera.toLocaleLowerCase("es");
  return cabecera.includes("nombre") || cabecera.includes("url") || cabecera.includes("link");
}

function parseCsv(texto: string): LineaBorrador[] {
  const filas = partirCsv(texto);
  if (filas.length === 0) return [];
  const cabecera = filas[0]?.map((celda) => celda.toLocaleLowerCase("es").trim()) ?? [];
  const indice = (nombres: string[]) => cabecera.findIndex((celda) => nombres.includes(celda));
  const iNombre = indice(["nombre", "name", "titulo", "título"]);
  const iCantidad = indice(["cantidad", "qty", "quantity"]);
  const iPrecio = indice(["precio", "precio_unitario_ars", "price"]);
  const iVendedor = indice(["vendedor", "seller"]);
  const iUrl = indice(["url", "link", "enlace"]);
  return filas.slice(1).map((fila) => ({
    nombre: (fila[iNombre] ?? "").trim().slice(0, 200),
    cantidad: cantidadDe(fila[iCantidad] ?? ""),
    precio: precioDe(fila[iPrecio] ?? ""),
    vendedor: (fila[iVendedor] ?? "").trim().slice(0, 80) || null,
    url: /^https?:\/\/\S+$/i.test((fila[iUrl] ?? "").trim()) ? (fila[iUrl] ?? "").trim() : null,
  }));
}

function parseLineas(texto: string): LineaBorrador[] {
  return texto
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter(Boolean)
    .map((linea) => {
      const partes = linea.split(/\s+/);
      const url = partes.find((parte) => /^https?:\/\//i.test(parte)) ?? null;
      const numeros = partes.filter((parte) => parte !== url);
      return {
        nombre: url ? "" : linea.slice(0, 200),
        cantidad: cantidadDe(numeros[0] ?? ""),
        precio: precioDe(numeros[1] ?? ""),
        vendedor: null,
        url,
      };
    });
}

function mismaPublicacion(a: string, b: string | null): boolean {
  if (!b) return false;
  const pa = parsePublicacionMl(a);
  const pb = parsePublicacionMl(b);
  if (pa && pb) return pa.tipo === pb.tipo && pa.id === pb.id;
  return a.trim() === b.trim();
}

function vacia(): LineaBorrador {
  return { nombre: "", cantidad: 1, precio: null, vendedor: null, url: null };
}

function texto(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cantidadDe(value: unknown): number {
  const numero = typeof value === "number" ? value : Number(String(value ?? "").trim().replace(",", "."));
  if (!Number.isInteger(numero) || numero < 1 || numero > 1_000_000) return 1;
  return numero;
}

function precioDe(value: unknown): string | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return null;
    return (Math.round(value * 100) / 100).toFixed(2);
  }
  const raw = String(value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!raw) return null;
  if (!DECIMAL.test(raw)) return null;
  return raw.includes(".") ? raw : `${raw}.00`;
}

function precioOpcional(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const precio = precioDe(value);
  return precio ?? undefined;
}

function textoOpcional(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const texto = value.trim();
  return texto ? texto.slice(0, max) : null;
}

function enlaceOpcional(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const texto = value.trim();
  return /^https?:\/\/\S+$/i.test(texto) && texto.length <= 2000 ? texto : null;
}

function partirCsv(texto: string): string[][] {
  return texto
    .split(/\r?\n/)
    .filter((linea) => linea.trim())
    .map((linea) => {
      const celdas: string[] = [];
      let actual = "";
      let comillas = false;
      for (let i = 0; i < linea.length; i += 1) {
        const char = linea[i];
        if (char === '"') {
          if (comillas && linea[i + 1] === '"') {
            actual += '"';
            i += 1;
          } else comillas = !comillas;
        } else if (char === "," && !comillas) {
          celdas.push(actual);
          actual = "";
        } else actual += char;
      }
      celdas.push(actual);
      return celdas;
    });
}
