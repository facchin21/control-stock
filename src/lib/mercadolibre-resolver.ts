import {
  imagenDesdeHtml,
  itemIdDesdeBusqueda,
  itemIdDesdeHtml,
  leerFichaMl,
  leerFotoMl,
  parsePublicacionMl,
  tituloDesdeHtml,
  type FichaMl,
  type PublicacionMl,
} from "./mercadolibre";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const API = "https://api.mercadolibre.com";
const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8_000;

export type ResolverOpciones = {
  fetcher?: typeof fetch;
  pausaMs?: number;
};

/**
 * Busca la foto principal de una publicación.
 * Prueba la API pública y, si no alcanza, el og:image de la ficha.
 * Si Mercado Libre no responde, devuelve null: no tira la operación.
 */
export async function resolverImagenDeEnlace(
  raw: string,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  const pub = parsePublicacionMl(raw);
  if (!pub) return null;
  try {
    return await resolverPublicacion(pub, fetcher);
  } catch {
    return null;
  }
}

const FICHA_VACIA: FichaMl = { titulo: null, precio: null, vendedor: null, imagen: null };

/**
 * Lee título, precio, vendedor y foto de una publicación.
 * Si Mercado Libre no responde, devuelve la ficha vacía: la compra se carga a mano.
 */
export async function resolverFichaDeEnlace(
  raw: string,
  fetcher: typeof fetch = fetch,
): Promise<FichaMl> {
  const pub = parsePublicacionMl(raw);
  if (!pub) return FICHA_VACIA;
  try {
    if (pub.tipo === "item" || pub.itemId) {
      const id = pub.tipo === "item" ? pub.id : pub.itemId;
      if (id) {
        const data = await traerJson(`${API}/items/${id}`, fetcher);
        const ficha = data ? leerFichaMl(data) : FICHA_VACIA;
        if (ficha.titulo || ficha.imagen) return ficha;
      }
    }
    if (pub.tipo === "producto") {
      const data = await traerJson(`${API}/products/${pub.id}`, fetcher);
      const ficha = data ? leerFichaMl(data) : FICHA_VACIA;
      if (ficha.titulo || ficha.imagen) return ficha;
    }
    const html = await traer(pub.pagina, "pagina", fetcher);
    if (!html || html.status !== 200 || !html.body) return FICHA_VACIA;
    return {
      titulo: tituloDesdeHtml(html.body),
      precio: null,
      vendedor: null,
      imagen: imagenDesdeHtml(html.body),
    };
  } catch {
    return FICHA_VACIA;
  }
}

/** Una entrada por URL pedida. Las publicaciones repetidas se consultan una sola vez. */
export async function resolverPublicaciones(
  urls: readonly string[],
  opciones: ResolverOpciones = {},
): Promise<Map<string, string | null>> {
  const fetcher = opciones.fetcher ?? fetch;
  const pausaMs = opciones.pausaMs ?? 0;
  const grupos = new Map<string, { pub: PublicacionMl; urls: string[] }>();

  for (const raw of urls) {
    const pub = parsePublicacionMl(raw);
    if (!pub) continue;
    const clave = `${pub.tipo}:${pub.id}`;
    const grupo = grupos.get(clave);
    if (grupo) grupo.urls.push(raw);
    else grupos.set(clave, { pub, urls: [raw] });
  }

  const salida = new Map<string, string | null>();
  let primero = true;
  for (const grupo of grupos.values()) {
    if (!primero && pausaMs > 0) await esperar(pausaMs);
    primero = false;
    const imagen = await resolverImagenDeEnlace(grupo.pub.pagina, fetcher);
    for (const url of grupo.urls) {
      salida.set(url, imagen);
      salida.set(url.trim(), imagen);
    }
  }
  return salida;
}

async function resolverPublicacion(pub: PublicacionMl, fetcher: typeof fetch): Promise<string | null> {
  if (pub.tipo === "item") {
    const foto = await fotoDeItem(pub.id, fetcher);
    if (foto) return foto;
  } else if (pub.tipo === "producto") {
    const foto = await fotoDeProducto(pub.id, fetcher);
    if (foto) return foto;
    if (pub.itemId && pub.itemId !== pub.id) {
      const deItem = await fotoDeItem(pub.itemId, fetcher);
      if (deItem) return deItem;
    }
  } else {
    const foto = await fotoDeUserProduct(pub.id, fetcher);
    if (foto) return foto;
  }

  let pagina: URL;
  try {
    pagina = new URL(pub.pagina);
  } catch {
    return null;
  }
  if (pagina.hostname.toLowerCase() === "api.mercadolibre.com") return null;

  const html = await traer(pub.pagina, "pagina", fetcher);
  if (!html || html.status !== 200 || !html.body) return null;
  const desdeHtml = imagenDesdeHtml(html.body);
  if (desdeHtml) return desdeHtml;

  const itemId = itemIdDesdeHtml(html.body);
  if (itemId && itemId !== pub.id && itemId !== pub.itemId) {
    return fotoDeItem(itemId, fetcher);
  }
  return null;
}

async function fotoDeItem(id: string, fetcher: typeof fetch): Promise<string | null> {
  const data = await traerJson(`${API}/items/${id}`, fetcher);
  return data ? leerFotoMl(data) : null;
}

async function fotoDeProducto(id: string, fetcher: typeof fetch): Promise<string | null> {
  const producto = await traerJson(`${API}/products/${id}`, fetcher);
  const fotoProducto = producto ? leerFotoMl(producto) : null;
  if (fotoProducto) return fotoProducto;

  const busqueda = await traerJson(`${API}/sites/MLA/search?catalog_product_id=${id}&limit=1`, fetcher);
  const itemId = busqueda ? itemIdDesdeBusqueda(busqueda) : null;
  if (itemId && itemId !== id) {
    const deItem = await fotoDeItem(itemId, fetcher);
    if (deItem) return deItem;
  }
  return busqueda ? leerFotoMl(busqueda) : null;
}

async function fotoDeUserProduct(id: string, fetcher: typeof fetch): Promise<string | null> {
  const data = await traerJson(`${API}/user-products/${id}`, fetcher);
  return data ? leerFotoMl(data) : null;
}

async function traerJson(url: string, fetcher: typeof fetch): Promise<unknown | null> {
  const respuesta = await traer(url, "api", fetcher);
  if (!respuesta || respuesta.status !== 200 || !respuesta.body) return null;
  try {
    return JSON.parse(respuesta.body) as unknown;
  } catch {
    return null;
  }
}

type Destino = "api" | "pagina";

async function traer(
  urlInicial: string,
  tipo: Destino,
  fetcher: typeof fetch,
): Promise<{ status: number; body: string } | null> {
  let actual = urlInicial;
  for (let salto = 0; salto < 4; salto++) {
    let url: URL;
    try {
      url = new URL(actual);
    } catch {
      return null;
    }
    if (url.username || url.password) return null;
    if (url.protocol === "http:" && hostPermitido(url.hostname, tipo)) url.protocol = "https:";
    if (url.protocol !== "https:") return null;
    if (!hostPermitido(url.hostname, tipo)) return null;

    let response: Response;
    try {
      response = await fetcher(url.toString(), {
        redirect: "manual",
        headers: {
          accept: tipo === "api" ? "application/json" : "text/html,application/xhtml+xml",
          "accept-language": "es-AR,es;q=0.9",
          "user-agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return null;
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => undefined);
      if (!location) return null;
      actual = new URL(location, url).toString();
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return { status: response.status, body: "" };
    }
    const body = (await response.text()).slice(0, MAX_BYTES);
    return { status: response.status, body };
  }
  return null;
}

function hostPermitido(hostname: string, tipo: Destino): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (tipo === "api") return host === "api.mercadolibre.com";
  if (host === "api.mercadolibre.com") return false;
  return (
    host === "mercadolibre.com" ||
    host.endsWith(".mercadolibre.com") ||
    host === "mercadolibre.com.ar" ||
    host.endsWith(".mercadolibre.com.ar")
  );
}

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
