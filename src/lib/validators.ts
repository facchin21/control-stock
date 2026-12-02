import { isEstadoComponente, type EstadoComponente } from "./estados";
import { clasificarEnlaceFoto } from "./mercadolibre";

export type ComponenteFormValues = {
  nombre: string;
  categoria: string;
  descripcion: string;
  cantidad: string;
  stockMinimo: string;
  precioUnitarioArs: string;
  vendedor: string;
  url: string;
  imagenUrl: string;
  datasheetUrl: string;
  encapsulado: string;
  sku: string;
  estado: string;
};

export type ComponenteInput = {
  nombre: string;
  categoria: string;
  descripcion: string | null;
  cantidad: number;
  stockMinimo: number;
  precioUnitarioArs: string | null;
  vendedor: string | null;
  url: string | null;
  imagenUrl: string | null;
  datasheetUrl: string | null;
  encapsulado: string | null;
  sku: string | null;
  estado: EstadoComponente;
};

export type FieldErrors = Partial<Record<keyof ComponenteFormValues, string>>;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function emptyComponenteValues(): ComponenteFormValues {
  return {
    nombre: "",
    categoria: "",
    descripcion: "",
    cantidad: "1",
    stockMinimo: "0",
    precioUnitarioArs: "",
    vendedor: "",
    url: "",
    imagenUrl: "",
    datasheetUrl: "",
    encapsulado: "",
    sku: "",
    estado: "en_stock",
  };
}

export function readComponenteForm(formData: FormData): ComponenteFormValues {
  return {
    nombre: String(formData.get("nombre") ?? ""),
    categoria: String(formData.get("categoria") ?? ""),
    descripcion: String(formData.get("descripcion") ?? ""),
    cantidad: String(formData.get("cantidad") ?? ""),
    stockMinimo: String(formData.get("stockMinimo") ?? ""),
    precioUnitarioArs: String(formData.get("precioUnitarioArs") ?? ""),
    vendedor: String(formData.get("vendedor") ?? ""),
    url: String(formData.get("url") ?? ""),
    imagenUrl: String(formData.get("imagenUrl") ?? ""),
    datasheetUrl: String(formData.get("datasheetUrl") ?? ""),
    encapsulado: String(formData.get("encapsulado") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    estado: String(formData.get("estado") ?? ""),
  };
}

export function parseComponenteForm(formData: FormData):
  | { ok: true; data: ComponenteInput }
  | { ok: false; fieldErrors: FieldErrors } {
  const values = readComponenteForm(formData);
  const fieldErrors: FieldErrors = {};

  const nombre = values.nombre.trim();
  if (!nombre) fieldErrors.nombre = "El nombre es obligatorio.";
  else if (nombre.length > 200) fieldErrors.nombre = "El nombre es demasiado largo.";

  const categoria = values.categoria.trim().toLocaleLowerCase("es-AR");
  if (!categoria) fieldErrors.categoria = "La categoría es obligatoria.";
  else if (categoria.length > 80) fieldErrors.categoria = "La categoría es demasiado larga.";

  const descripcion = values.descripcion.trim();
  if (descripcion.length > 2000) {
    fieldErrors.descripcion = "La descripción es demasiado larga.";
  }

  const cantidad = parseEntero(values.cantidad, "La cantidad");
  if (!cantidad.ok) fieldErrors.cantidad = cantidad.error;

  const stockMinimo = parseEntero(values.stockMinimo, "El stock mínimo");
  if (!stockMinimo.ok) fieldErrors.stockMinimo = stockMinimo.error;

  const precio = parsePrecio(values.precioUnitarioArs);
  if (!precio.ok) fieldErrors.precioUnitarioArs = precio.error;

  const vendedor = values.vendedor.trim();
  if (vendedor.length > 200) fieldErrors.vendedor = "El vendedor es demasiado largo.";

  const url = parseUrl(values.url);
  if (!url.ok) fieldErrors.url = url.error;

  const datasheet = parseUrl(values.datasheetUrl);
  if (!datasheet.ok) fieldErrors.datasheetUrl = "La ficha técnica tiene que ser un enlace http:// o https://.";

  const encapsulado = values.encapsulado.trim();
  if (encapsulado.length > 80) fieldErrors.encapsulado = "El encapsulado es demasiado largo.";

  const sku = values.sku.trim();
  if (sku.length > 80) fieldErrors.sku = "El código es demasiado largo.";

  const foto = clasificarEnlaceFoto(values.imagenUrl);
  if (foto.tipo === "invalido") fieldErrors.imagenUrl = foto.mensaje;
  else if (foto.tipo === "publicacion") {
    fieldErrors.imagenUrl = "Ese enlace es una publicación, no una imagen.";
  }

  if (!isEstadoComponente(values.estado)) {
    fieldErrors.estado = "Elegí un estado válido.";
  }

  if (
    Object.keys(fieldErrors).length > 0 ||
    !cantidad.ok ||
    !stockMinimo.ok ||
    !precio.ok ||
    !url.ok ||
    !datasheet.ok
  ) {
    return { ok: false, fieldErrors };
  }

  if (!isEstadoComponente(values.estado)) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      nombre,
      categoria,
      descripcion: descripcion || null,
      cantidad: cantidad.value,
      stockMinimo: stockMinimo.value,
      precioUnitarioArs: precio.value,
      vendedor: vendedor || null,
      url: url.value,
      imagenUrl: foto.tipo === "imagen" ? foto.url : null,
      datasheetUrl: datasheet.value,
      encapsulado: encapsulado || null,
      sku: sku || null,
      estado: values.estado,
    },
  };
}

function parseEntero(
  raw: string,
  label: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: `${label} tiene que ser un número entero de 0 o más.` };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value > 1_000_000) {
    return { ok: false, error: `${label} es demasiado grande.` };
  }
  return { ok: true, value };
}

function parsePrecio(
  raw: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim().replace(/\s/g, "");
  if (!trimmed) return { ok: true, value: null };
  const comma = trimmed.includes(",");
  const dot = trimmed.includes(".");
  if (comma && dot) {
    return { ok: false, error: "El precio tiene que usar un solo separador decimal." };
  }
  const canonical = comma ? trimmed.replace(",", ".") : trimmed;
  if (!/^\d+(\.\d{1,2})?$/.test(canonical)) {
    return {
      ok: false,
      error: "El precio tiene que ser un número de 0 o más, con hasta 2 decimales.",
    };
  }
  const amount = Number(canonical);
  if (amount > 99_999_999.99) {
    return { ok: false, error: "El precio es demasiado grande." };
  }
  return { ok: true, value: amount.toFixed(2) };
}

function parseUrl(
  raw: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > 2000 || !/^https?:\/\/\S+$/i.test(trimmed)) {
    return { ok: false, error: "El enlace tiene que empezar con http:// o https://." };
  }
  return { ok: true, value: trimmed };
}
