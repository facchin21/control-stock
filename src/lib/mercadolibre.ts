/**
 * Publicaciones e imágenes de Mercado Libre, sin red.
 * El fetch está en mercadolibre-resolver.ts para no mandarlo al cliente.
 */

export type PublicacionMl = {
  tipo: "item" | "producto" | "user_product";
  id: string;
  /** Ítem de la compra (parámetro wid) cuando la URL es de catálogo. */
  itemId: string | null;
  pagina: string;
};

export type EnlaceFoto =
  | { tipo: "vacio" }
  | { tipo: "imagen"; url: string }
  | { tipo: "publicacion"; url: string; publicacion: PublicacionMl }
  | { tipo: "invalido"; mensaje: string };

export const MENSAJE_FOTO_ML =
  "No pude leer la foto de Mercado Libre. Pegá el enlace directo de la imagen.";

export const MENSAJE_FOTO_LISTA = "Foto lista. Se guarda con el componente.";

const ITEM_ID = /^MLA\d+$/;
const USER_PRODUCT_ID = /^MLAU\d+$/;

export function esHostMercadoLibre(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return (
    host === "mercadolibre.com" ||
    host.endsWith(".mercadolibre.com") ||
    host === "mercadolibre.com.ar" ||
    host.endsWith(".mercadolibre.com.ar")
  );
}

export function esHostMlstatic(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return host === "mlstatic.com" || host.endsWith(".mlstatic.com");
}

export function parsePublicacionMl(raw: string): PublicacionMl | null {
  const texto = raw.trim();
  if (!texto) return null;
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!esHostMercadoLibre(url.hostname)) return null;

  const host = url.hostname.toLowerCase();
  const path = url.pathname;
  let tipo: PublicacionMl["tipo"] | null = null;
  let id: string | null = null;

  const userProduct = path.match(/\/up\/(MLAU\d+)/i);
  const producto = path.match(/\/p\/(MLA\d+)/i);
  const articulo = path.match(/\/MLA-(\d{5,})/i);
  const itemSuelto = path.match(/\/(MLA\d{5,})(?:\/|$)/i);
  const itemApi = path.match(/^\/items\/(MLA\d+)\/?$/i);

  if (userProduct?.[1] && USER_PRODUCT_ID.test(userProduct[1].toUpperCase())) {
    tipo = "user_product";
    id = userProduct[1].toUpperCase();
  } else if (producto?.[1] && ITEM_ID.test(producto[1].toUpperCase())) {
    tipo = "producto";
    id = producto[1].toUpperCase();
  } else if (host === "api.mercadolibre.com" && itemApi?.[1] && ITEM_ID.test(itemApi[1].toUpperCase())) {
    tipo = "item";
    id = itemApi[1].toUpperCase();
  } else if (articulo?.[1]) {
    tipo = "item";
    id = `MLA${articulo[1]}`;
  } else if (itemSuelto?.[1] && ITEM_ID.test(itemSuelto[1].toUpperCase()) && !path.includes("/p/") && !path.includes("/up/")) {
    tipo = "item";
    id = itemSuelto[1].toUpperCase();
  }

  if (!tipo || !id) return null;

  const wid = url.searchParams.get("wid") ?? url.searchParams.get("item_id");
  const itemId = wid && ITEM_ID.test(wid.toUpperCase()) ? wid.toUpperCase() : tipo === "item" ? id : null;

  url.protocol = "https:";
  url.hash = "";
  return { tipo, id, itemId, pagina: url.toString() };
}

export function clasificarEnlaceFoto(raw: string): EnlaceFoto {
  const texto = raw.trim();
  if (!texto) return { tipo: "vacio" };
  if (texto.length > 2000) {
    return { tipo: "invalido", mensaje: "El enlace de la foto es demasiado largo." };
  }

  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return { tipo: "invalido", mensaje: "El enlace de la foto tiene que empezar con http:// o https://." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { tipo: "invalido", mensaje: "El enlace de la foto tiene que empezar con http:// o https://." };
  }
  if (url.username || url.password) {
    return { tipo: "invalido", mensaje: "El enlace de la foto no puede incluir usuario ni contraseña." };
  }

  const publicacion = parsePublicacionMl(texto);
  if (publicacion) return { tipo: "publicacion", url: publicacion.pagina, publicacion };

  if (esHostMercadoLibre(url.hostname)) {
    return {
      tipo: "invalido",
      mensaje: "Ese enlace de Mercado Libre no es una publicación. Pegá la ficha del producto o la URL de la foto.",
    };
  }

  if (url.protocol === "http:" && esHostMlstatic(url.hostname)) url.protocol = "https:";
  return { tipo: "imagen", url: url.toString() };
}

export function urlDeImagenGuardada(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const clase = clasificarEnlaceFoto(raw);
  return clase.tipo === "imagen" ? clase.url : null;
}

export function leerFotoMl(data: unknown): string | null {
  const record = desarmar(data);
  if (!record) return null;
  const deFotos = urlDeFotos(record.pictures);
  if (deFotos) return deFotos;
  const thumb = primerString(record.secure_thumbnail, record.thumbnail);
  if (!thumb) return null;
  const normal = normalizarFotoProducto(thumb);
  return normal ? ampliarMiniaturaMl(normal) : null;
}

export type FichaMl = {
  titulo: string | null;
  precio: string | null;
  vendedor: string | null;
  imagen: string | null;
};

/** Título, precio y vendedor de la API pública. Si falta un dato, queda null. */
export function leerFichaMl(data: unknown): FichaMl {
  const record = desarmar(data);
  if (!record) return { titulo: null, precio: null, vendedor: null, imagen: null };
  const titulo = primerString(record.title, record.name);
  const vendedor = nickname(record.seller);
  return {
    titulo: titulo ? titulo.replace(/\s+/g, " ").trim().slice(0, 200) : null,
    precio: precioDeApi(record.price),
    vendedor: vendedor ? vendedor.slice(0, 80) : null,
    imagen: leerFotoMl(data),
  };
}

export function tituloDesdeHtml(html: string): string | null {
  const candidatos = contenidosMeta(html, "og:title");
  const titulo = candidatos.find((item) => item.trim());
  if (!titulo) return null;
  return titulo.replace(/\s+/g, " ").replace(/\s*\|\s*Mercado Libre.*$/i, "").trim().slice(0, 200) || null;
}

export function itemIdDesdeBusqueda(data: unknown): string | null {
  if (!data || typeof data !== "object" || !("results" in data)) return null;
  const results = (data as { results: unknown }).results;
  if (!Array.isArray(results)) return null;
  for (const result of results) {
    if (!result || typeof result !== "object" || !("id" in result)) continue;
    const id = (result as { id: unknown }).id;
    if (typeof id === "string" && ITEM_ID.test(id)) return id;
  }
  return null;
}

export function itemIdDesdeHtml(html: string): string | null {
  const patrones = [
    /"item_id"\s*:\s*"(MLA\d+)"/,
    /"itemId"\s*:\s*"(MLA\d+)"/,
    /articulo\.mercadolibre\.com\.ar\/MLA-(\d+)/,
  ];
  for (const patron of patrones) {
    const match = html.match(patron);
    if (!match?.[1]) continue;
    const id = match[1].startsWith("MLA") ? match[1] : `MLA${match[1]}`;
    if (ITEM_ID.test(id)) return id;
  }
  return null;
}

export function imagenDesdeHtml(html: string): string | null {
  const candidatos = [
    ...contenidosMeta(html, "og:image"),
    ...contenidosMeta(html, "twitter:image"),
    ...urlsEnJson(html),
  ];
  for (const candidato of candidatos) {
    const foto = normalizarFotoProducto(candidato);
    if (foto) return foto;
  }
  return null;
}

export type FilaBackfill = {
  id: string;
  nombre: string;
  url: string | null;
  imagenUrl: string | null;
};

export function publicacionesParaCompletar(
  filas: readonly FilaBackfill[],
  nombresSemilla: ReadonlySet<string>,
): Array<{ id: string; url: string }> {
  const pendientes: Array<{ id: string; url: string }> = [];
  for (const fila of filas) {
    if (fila.imagenUrl) continue;
    if (!nombresSemilla.has(fila.nombre)) continue;
    if (!fila.url || !parsePublicacionMl(fila.url)) continue;
    pendientes.push({ id: fila.id, url: fila.url });
  }
  return pendientes;
}

export function adjuntarImagenes<T extends { url: string | null }>(
  items: readonly T[],
  fotos: ReadonlyMap<string, string | null>,
): Array<T & { imagenUrl: string | null }> {
  return items.map((item) => ({
    ...item,
    imagenUrl: item.url ? (fotos.get(item.url) ?? null) : null,
  }));
}

function desarmar(data: unknown): Record<string, unknown> | null {
  if (Array.isArray(data)) {
    for (const entry of data) {
      if (!entry || typeof entry !== "object" || !("body" in entry)) continue;
      const found = desarmar((entry as { body: unknown }).body);
      if (found) return found;
    }
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.results)) {
    for (const result of record.results) {
      const found = desarmar(result);
      if (found && (urlDeFotos(found.pictures) || primerString(found.secure_thumbnail, found.thumbnail))) {
        return found;
      }
    }
  }
  return record;
}

function urlDeFotos(pictures: unknown): string | null {
  if (!Array.isArray(pictures)) return null;
  for (const picture of pictures) {
    if (!picture || typeof picture !== "object") continue;
    const foto = picture as { secure_url?: unknown; url?: unknown };
    const cruda = primerString(foto.secure_url, foto.url);
    if (!cruda) continue;
    const normal = normalizarFotoProducto(cruda);
    if (normal) return normal;
  }
  return null;
}

function normalizarFotoProducto(raw: string): string | null {
  const texto = raw.trim().replace(/\\u002F/g, "/").replace(/\\\//g, "/");
  if (!texto || texto.startsWith("data:")) return null;
  let url: URL;
  try {
    url = texto.startsWith("//") ? new URL(`https:${texto}`) : new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.protocol === "http:" && (esHostMlstatic(url.hostname) || esHostMercadoLibre(url.hostname))) {
    url.protocol = "https:";
  }
  if (!esFotoDeProducto(url)) return null;
  url.hash = "";
  return url.toString();
}

function esFotoDeProducto(url: URL): boolean {
  const path = url.pathname.toLowerCase();
  if (path.endsWith(".css") || path.endsWith(".js") || path.endsWith(".svg")) return false;
  if (esHostMlstatic(url.hostname)) {
    if (path.includes("frontend-assets") || path.includes("/resources/") || path.includes("cookie")) return false;
    return /\.(jpe?g|png|webp|gif|avif)$/.test(path) || path.includes("/d_");
  }
  return /\.(jpe?g|png|webp|gif|avif)$/.test(path);
}

/** La miniatura de ML termina en `-I`. `-O` es la misma foto, más grande. */
export function ampliarMiniaturaMl(url: string): string {
  try {
    const parsed = new URL(url);
    if (!esHostMlstatic(parsed.hostname)) return url;
    parsed.pathname = parsed.pathname.replace(/-I(\.[a-z0-9]+)$/i, "-O$1");
    return parsed.toString();
  } catch {
    return url;
  }
}

function contenidosMeta(html: string, propiedad: string): string[] {
  const escapada = propiedad.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patrones = [
    new RegExp(`(?:property|name)=["']${escapada}["'][^>]*content=["']([^"']+)["']`, "gi"),
    new RegExp(`content=["']([^"']+)["'][^>]*(?:property|name)=["']${escapada}["']`, "gi"),
  ];
  const encontrados: string[] = [];
  for (const patron of patrones) {
    for (const match of html.matchAll(patron)) {
      if (match[1]) encontrados.push(decodeHtml(match[1]));
    }
  }
  return encontrados;
}

function urlsEnJson(html: string): string[] {
  const encontrados: string[] = [];
  const patron = /"(?:secure_url|image)"\s*:\s*"(https?:[^"]+|\/\/[^"]+)"/g;
  for (const match of html.matchAll(patron)) {
    if (match[1]) encontrados.push(decodeHtml(match[1]));
  }
  return encontrados;
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#x2F;/gi, "/")
    .replace(/&#47;/g, "/")
    .replace(/&quot;/g, '"');
}

function nickname(seller: unknown): string | null {
  if (!seller || typeof seller !== "object" || !("nickname" in seller)) return null;
  const valor = (seller as { nickname: unknown }).nickname;
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}

function precioDeApi(value: unknown): string | null {
  const numero = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(numero) || numero < 0 || numero > 99_999_999.99) return null;
  return (Math.round(numero * 100) / 100).toFixed(2);
}

function primerString(...valores: unknown[]): string | null {
  for (const valor of valores) {
    if (typeof valor === "string" && valor.trim()) return valor;
  }
  return null;
}
