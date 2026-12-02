import { hrefAlmacen, parseCodigoUbicacion } from "./almacenes";
import { isUuid } from "./validators";

/**
 * Rutas que un QR del taller puede abrir.
 * El escáner se queda con el path: el host impreso no manda, y no sale del sitio.
 * Bobinas y otras fichas se suman acá cuando existan.
 */

export const MAX_ETIQUETAS = 300;

export const TIPOS_ETIQUETA = ["componentes", "almacenes", "compartimentos", "bobinas"] as const;

export type TipoEtiqueta = (typeof TIPOS_ETIQUETA)[number];

export type FiltroEtiquetas = {
  tipo: TipoEtiqueta | "";
  almacenId: string;
};

const UUID = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const COMPONENTE = new RegExp(`^/componentes/${UUID}/?$`, "i");
const ALMACEN = new RegExp(`^/almacenes/${UUID}/?$`, "i");
const BOBINA = new RegExp(`^/impresion/bobinas/${UUID}/?$`, "i");

export function rutaComponente(id: string): string {
  return `/componentes/${id}`;
}

export function rutaAlmacen(id: string): string {
  return hrefAlmacen(id);
}

export function rutaCompartimento(almacenId: string, numero: number): string {
  return hrefAlmacen(almacenId, numero);
}

export function rutaBobina(id: string): string {
  return `/impresion/bobinas/${id}`;
}

export function urlDeRuta(origen: string | null, ruta: string): string | null {
  if (!origen) return null;
  try {
    return new URL(ruta, origen).toString();
  } catch {
    return null;
  }
}

export function filtroEtiquetas(tipoRaw: string, almacenRaw: string): FiltroEtiquetas {
  const tipo = (TIPOS_ETIQUETA as readonly string[]).includes(tipoRaw) ? (tipoRaw as TipoEtiqueta) : "";
  const almacenId = isUuid(almacenRaw) ? almacenRaw.toLowerCase() : "";
  return { tipo, almacenId };
}

export function hrefEtiquetas(filtro: FiltroEtiquetas, tipo: TipoEtiqueta | "" = filtro.tipo): string {
  const params = new URLSearchParams();
  if (tipo) params.set("tipo", tipo);
  if (filtro.almacenId) params.set("almacen", filtro.almacenId);
  const query = params.toString();
  return query ? `/etiquetas?${query}` : "/etiquetas";
}

/**
 * Path interno a partir de lo que leyó la cámara o pegó Fermín.
 * Acepta la URL absoluta del QR, el path, o un código T-03 / 5.
 * Rechaza otros hosts como destino: navega siempre dentro de la app.
 */
export function destinoDeLectura(texto: string): string | null {
  const raw = texto.trim();
  if (!raw || raw.length > 2000) return null;

  const url = urlInterna(raw);
  if (url) {
    const path = url.pathname;
    if (path.includes("..") || path.includes("\\") || path.includes("//")) return null;

    const componente = path.match(COMPONENTE);
    if (componente?.[1] && isUuid(componente[1]) && !url.search) {
      return rutaComponente(componente[1].toLowerCase());
    }

    const bobina = path.match(BOBINA);
    if (bobina?.[1] && isUuid(bobina[1]) && !url.search) {
      return rutaBobina(bobina[1].toLowerCase());
    }

    const almacen = path.match(ALMACEN);
    if (almacen?.[1] && isUuid(almacen[1])) {
      const id = almacen[1].toLowerCase();
      const pedido = url.searchParams.get("compartimento");
      if (pedido === null) return rutaAlmacen(id);
      if (!/^[1-9]\d{0,2}$/.test(pedido)) return rutaAlmacen(id);
      const numero = Number(pedido);
      if (numero > 999) return rutaAlmacen(id);
      return rutaCompartimento(id, numero);
    }
  }

  const codigo = parseCodigoUbicacion(raw);
  if (!codigo) return null;
  return `/almacenes/ir?q=${encodeURIComponent(raw)}`;
}

function urlInterna(raw: string): URL | null {
  if (raw.startsWith("//") || raw.includes("\\")) return null;
  try {
    if (raw.startsWith("/")) return new URL(raw, "https://taller.local");
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}
