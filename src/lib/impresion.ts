import { isUuid } from "./validators";

/**
 * Filamento y trabajos de impresión, sin hablar con la impresora.
 * El costo de una pieza es precio de la bobina / peso neto × gramos usados.
 * Los gramos se descuentan recién al marcar el trabajo listo o fallido.
 */

export const ESTADOS_BOBINA = ["activa", "agotada", "archivada"] as const;
export const ESTADOS_TRABAJO = ["en_cola", "imprimiendo", "listo", "fallido"] as const;
export const MATERIALES_SUGERIDOS = ["PLA", "PETG", "ABS", "TPU", "ASA", "Nylon"] as const;

export type EstadoBobina = (typeof ESTADOS_BOBINA)[number];
export type EstadoTrabajo = (typeof ESTADOS_TRABAJO)[number];

export const ESTADO_BOBINA_LABEL: Record<EstadoBobina, string> = {
  activa: "Activa",
  agotada: "Agotada",
  archivada: "Archivada",
};

export const ESTADO_TRABAJO_LABEL: Record<EstadoTrabajo, string> = {
  en_cola: "En cola",
  imprimiendo: "Imprimiendo",
  listo: "Listo",
  fallido: "Fallido",
};

const MAX_TEXTO = 80;
const MAX_NOTAS = 2000;
const MAX_GRAMOS = 100_000;
const DECIMAL = /^\d+(\.\d{1,2})?$/;

export type BobinaCampo =
  | "marca"
  | "material"
  | "color"
  | "diametroMm"
  | "pesoNetoInicialG"
  | "pesoVacioG"
  | "pesoRestanteG"
  | "precioArs"
  | "umbralAlertaG"
  | "almacenId"
  | "url"
  | "fotoUrl"
  | "notas"
  | "estado";

export type BobinaInput = {
  marca: string;
  material: string;
  color: string;
  diametroMm: string;
  pesoNetoInicialG: string;
  pesoVacioG: string | null;
  pesoRestanteG: string;
  precioArs: string | null;
  umbralAlertaG: string;
  almacenId: string | null;
  url: string | null;
  fotoUrl: string | null;
  notas: string | null;
  estado: EstadoBobina;
};

export type BobinaFormValues = {
  marca: string;
  material: string;
  color: string;
  diametroMm: string;
  pesoNetoInicialG: string;
  pesoVacioG: string;
  pesoRestanteG: string;
  precioArs: string;
  umbralAlertaG: string;
  almacenId: string;
  url: string;
  fotoUrl: string;
  notas: string;
  estado: string;
};

export type TrabajoCampo =
  | "nombre"
  | "bobinaId"
  | "proyectoId"
  | "gramosUsados"
  | "cantidadPiezas"
  | "stlUrl"
  | "notas"
  | "estado"
  | "componenteId";

export type TrabajoInput = {
  nombre: string;
  bobinaId: string;
  proyectoId: string | null;
  gramosUsados: string;
  cantidadPiezas: number;
  stlUrl: string | null;
  notas: string | null;
  estado: "en_cola" | "imprimiendo";
};

export type CierreInput = {
  estado: "listo" | "fallido";
  gramosUsados: string;
  cantidadPiezas: number;
  guardarStock: boolean;
  componenteId: string | null;
  fotoUrl: string | null;
};

export type ImpresionFormState = {
  formError?: string;
  fieldErrors?: Partial<Record<BobinaCampo | TrabajoCampo, string>>;
  tick?: string;
};

export function emptyBobinaValues(): BobinaFormValues {
  return {
    marca: "",
    material: "PLA",
    color: "",
    diametroMm: "1,75",
    pesoNetoInicialG: "1000",
    pesoVacioG: "",
    pesoRestanteG: "",
    precioArs: "",
    umbralAlertaG: "50",
    almacenId: "",
    url: "",
    fotoUrl: "",
    notas: "",
    estado: "activa",
  };
}

export function isEstadoBobina(value: string): value is EstadoBobina {
  return (ESTADOS_BOBINA as readonly string[]).includes(value);
}

export function isEstadoTrabajo(value: string): value is EstadoTrabajo {
  return (ESTADOS_TRABAJO as readonly string[]).includes(value);
}

export function trabajoAbierto(estado: string): boolean {
  return estado === "en_cola" || estado === "imprimiendo";
}

/** Centésimas para comparar gramos y pesos sin flotantes. */
export function aUnidades(raw: string): number | null {
  if (!DECIMAL.test(raw)) return null;
  const [entero, frac = ""] = raw.split(".");
  const value = Number(entero) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(value)) return null;
  return value;
}

export function textoUnidades(value: number): string {
  const signo = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const entero = Math.trunc(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${signo}${entero}.${frac}`;
}

export function normalizarDecimal(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s/g, "");
  if (!trimmed) return null;
  if (trimmed.includes(",") && trimmed.includes(".")) return null;
  const canonical = trimmed.replace(",", ".");
  if (!DECIMAL.test(canonical)) return null;
  const unidades = aUnidades(canonical);
  if (unidades === null) return null;
  return textoUnidades(unidades);
}

export function costoArs(input: {
  precio: string | null;
  pesoNetoG: string;
  gramos: string;
}): string | null {
  if (!input.precio) return null;
  const precio = aUnidades(input.precio);
  const neto = aUnidades(input.pesoNetoG);
  const gramos = aUnidades(input.gramos);
  if (precio === null || neto === null || gramos === null || neto <= 0 || precio < 0 || gramos < 0) {
    return null;
  }
  const centavos = Math.round((precio * gramos) / neto);
  return textoUnidades(centavos);
}

export function precioUnitarioPieza(costo: string | null, cantidad: number): string | null {
  if (!costo || !Number.isInteger(cantidad) || cantidad < 1) return null;
  const total = aUnidades(costo);
  if (total === null) return null;
  return textoUnidades(Math.round(total / cantidad));
}

export function descontarGramos(
  restante: string,
  usados: string,
): { ok: true; restante: string; agotada: boolean } | { ok: false; error: string } {
  const hay = aUnidades(restante);
  const gasta = aUnidades(usados);
  if (hay === null || gasta === null) {
    return { ok: false, error: "Los gramos de la bobina no son válidos." };
  }
  if (gasta <= 0) return { ok: false, error: "Los gramos usados tienen que ser mayores a cero." };
  if (gasta > hay) {
    return { ok: false, error: "No alcanzan los gramos de la bobina. Ajustá el restante o los usados." };
  }
  const queda = hay - gasta;
  return { ok: true, restante: textoUnidades(queda), agotada: queda === 0 };
}

export function filamentoBajo(estado: string, restante: string, umbral: string): boolean {
  if (estado !== "activa") return false;
  const hay = aUnidades(restante);
  const piso = aUnidades(umbral);
  if (hay === null || piso === null) return false;
  return hay <= piso;
}

export function gramosPorMaterial(
  bobinas: readonly { material: string; color: string; restante: string; estado: string }[],
): { material: string; color: string; restante: string }[] {
  const grupos = new Map<string, { material: string; color: string; unidades: number }>();
  for (const bobina of bobinas) {
    if (bobina.estado === "archivada") continue;
    const unidades = aUnidades(bobina.restante);
    if (unidades === null) continue;
    const clave = `${bobina.material.toLocaleLowerCase("es")}\u0000${bobina.color.toLocaleLowerCase("es")}`;
    const actual = grupos.get(clave);
    if (actual) actual.unidades += unidades;
    else grupos.set(clave, { material: bobina.material, color: bobina.color, unidades });
  }
  return [...grupos.values()]
    .sort((a, b) => a.material.localeCompare(b.material, "es") || a.color.localeCompare(b.color, "es"))
    .map((grupo) => ({
      material: grupo.material,
      color: grupo.color,
      restante: textoUnidades(grupo.unidades),
    }));
}

export function parseBobinaForm(
  formData: FormData,
): { ok: true; data: BobinaInput } | { ok: false; fieldErrors: Partial<Record<BobinaCampo, string>> } {
  const fieldErrors: Partial<Record<BobinaCampo, string>> = {};
  const marca = textoCorto(formData, "marca", "La marca", fieldErrors);
  const material = textoCorto(formData, "material", "El material", fieldErrors);
  const color = textoCorto(formData, "color", "El color", fieldErrors);
  const diametro = decimalObligatorio(formData, "diametroMm", "El diámetro", fieldErrors, { min: 1, max: 500 });
  const neto = decimalObligatorio(formData, "pesoNetoInicialG", "El peso neto", fieldErrors, {
    min: 1,
    max: MAX_GRAMOS * 100,
  });
  const vacio = decimalOpcional(formData, "pesoVacioG", "El peso de la bobina vacía", fieldErrors);
  const restanteRaw = String(formData.get("pesoRestanteG") ?? "").trim();
  const restante = restanteRaw
    ? decimalObligatorio(formData, "pesoRestanteG", "El peso restante", fieldErrors, {
        min: 0,
        max: MAX_GRAMOS * 100,
      })
    : neto;
  const precio = decimalOpcional(formData, "precioArs", "El precio", fieldErrors);
  const umbralRaw = String(formData.get("umbralAlertaG") ?? "").trim();
  const umbral = umbralRaw
    ? decimalObligatorio(formData, "umbralAlertaG", "La alerta", fieldErrors, { min: 0, max: MAX_GRAMOS * 100 })
    : "50.00";
  const almacen = uuidOpcional(formData, "almacenId", fieldErrors);
  const url = enlaceOpcional(formData, "url", "El enlace", fieldErrors);
  const foto = enlaceOpcional(formData, "fotoUrl", "La foto", fieldErrors);
  const notas = notasDe(formData, fieldErrors, "notas");
  const estadoRaw = String(formData.get("estado") ?? "activa");
  if (!isEstadoBobina(estadoRaw)) fieldErrors.estado = "Elegí un estado válido.";

  if (Object.keys(fieldErrors).length > 0 || !marca || !material || !color || !diametro || !neto || !restante) {
    return { ok: false, fieldErrors };
  }
  if (!isEstadoBobina(estadoRaw)) return { ok: false, fieldErrors };

  return {
    ok: true,
    data: {
      marca,
      material,
      color,
      diametroMm: diametro,
      pesoNetoInicialG: neto,
      pesoVacioG: vacio,
      pesoRestanteG: restante,
      precioArs: precio,
      umbralAlertaG: umbral ?? "50.00",
      almacenId: almacen,
      url,
      fotoUrl: foto,
      notas,
      estado: aUnidades(restante) === 0 && estadoRaw === "activa" ? "agotada" : estadoRaw,
    },
  };
}

export function parseTrabajoForm(
  formData: FormData,
): { ok: true; data: TrabajoInput } | { ok: false; fieldErrors: Partial<Record<TrabajoCampo, string>> } {
  const fieldErrors: Partial<Record<TrabajoCampo, string>> = {};
  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) fieldErrors.nombre = "El nombre es obligatorio.";
  else if (nombre.length > 200) fieldErrors.nombre = "El nombre es demasiado largo.";

  const bobinaId = String(formData.get("bobinaId") ?? "").trim();
  if (!isUuid(bobinaId)) fieldErrors.bobinaId = "Elegí una bobina.";

  const proyectoRaw = String(formData.get("proyectoId") ?? "").trim();
  if (proyectoRaw && !isUuid(proyectoRaw)) fieldErrors.proyectoId = "Ese proyecto no existe.";

  const gramosRaw = String(formData.get("gramosUsados") ?? "").trim();
  const gramos = gramosRaw ? normalizarDecimal(gramosRaw) : "0.00";
  if (!gramos || (aUnidades(gramos) ?? -1) < 0 || (aUnidades(gramos) ?? 0) > MAX_GRAMOS * 100) {
    fieldErrors.gramosUsados = "Los gramos tienen que ser un número de 0 o más, con hasta 2 decimales.";
  }

  const piezas = parsePiezas(String(formData.get("cantidadPiezas") ?? "1"));
  if (!piezas.ok) fieldErrors.cantidadPiezas = piezas.error;

  const stl = enlaceOpcional(formData, "stlUrl", "El STL", fieldErrors);
  const notas = notasDe(formData, fieldErrors, "notas");
  const estadoRaw = String(formData.get("estado") ?? "en_cola");
  if (estadoRaw !== "en_cola" && estadoRaw !== "imprimiendo") {
    fieldErrors.estado = "Un trabajo nuevo arranca en cola o imprimiendo.";
  }

  if (
    Object.keys(fieldErrors).length > 0 ||
    !nombre ||
    !isUuid(bobinaId) ||
    !gramos ||
    !piezas.ok ||
    (estadoRaw !== "en_cola" && estadoRaw !== "imprimiendo")
  ) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      nombre,
      bobinaId: bobinaId.toLowerCase(),
      proyectoId: proyectoRaw ? proyectoRaw.toLowerCase() : null,
      gramosUsados: gramos,
      cantidadPiezas: piezas.value,
      stlUrl: stl,
      notas,
      estado: estadoRaw,
    },
  };
}

export function parseCierreForm(
  formData: FormData,
): { ok: true; data: CierreInput } | { ok: false; error: string } {
  const estado = String(formData.get("estado") ?? "");
  if (estado !== "listo" && estado !== "fallido") {
    return { ok: false, error: "Elegí si salió bien o falló." };
  }
  const gramos = normalizarDecimal(String(formData.get("gramosUsados") ?? ""));
  if (!gramos || (aUnidades(gramos) ?? 0) <= 0) {
    return { ok: false, error: "Indicá los gramos usados, mayores a cero." };
  }
  const piezas = parsePiezas(String(formData.get("cantidadPiezas") ?? "1"));
  if (!piezas.ok) return { ok: false, error: piezas.error };
  const componenteRaw = String(formData.get("componenteId") ?? "").trim();
  if (componenteRaw && !isUuid(componenteRaw)) {
    return { ok: false, error: "Ese componente no existe." };
  }
  const fotoRaw = String(formData.get("fotoUrl") ?? "").trim();
  if (fotoRaw && (fotoRaw.length > 2000 || !/^https?:\/\/\S+$/i.test(fotoRaw))) {
    return { ok: false, error: "La foto tiene que ser un enlace http:// o https://." };
  }
  return {
    ok: true,
    data: {
      estado,
      gramosUsados: gramos,
      cantidadPiezas: piezas.value,
      guardarStock: formData.get("guardarStock") === "on",
      componenteId: componenteRaw ? componenteRaw.toLowerCase() : null,
      fotoUrl: fotoRaw || null,
    },
  };
}

export function textoGramos(value: string | null): string {
  if (!value) return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  const formatted = new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted} g`;
}

function textoCorto(
  formData: FormData,
  campo: "marca" | "material" | "color",
  etiqueta: string,
  errors: Partial<Record<BobinaCampo, string>>,
): string | null {
  const value = String(formData.get(campo) ?? "").trim();
  if (!value) {
    errors[campo] = `${etiqueta} es obligatorio.`;
    return null;
  }
  if (value.length > MAX_TEXTO) {
    errors[campo] = `${etiqueta} es demasiado largo.`;
    return null;
  }
  return value;
}

function decimalObligatorio(
  formData: FormData,
  campo: BobinaCampo,
  etiqueta: string,
  errors: Partial<Record<BobinaCampo, string>>,
  rango: { min: number; max: number },
): string | null {
  const canonical = normalizarDecimal(String(formData.get(campo) ?? ""));
  if (!canonical) {
    errors[campo] = `${etiqueta} tiene que ser un número de 0 o más, con hasta 2 decimales.`;
    return null;
  }
  const unidades = aUnidades(canonical);
  if (unidades === null || unidades < rango.min || unidades > rango.max) {
    errors[campo] = `${etiqueta} está fuera de rango.`;
    return null;
  }
  return canonical;
}

function decimalOpcional(
  formData: FormData,
  campo: BobinaCampo,
  etiqueta: string,
  errors: Partial<Record<BobinaCampo, string>>,
): string | null {
  const raw = String(formData.get(campo) ?? "").trim();
  if (!raw) return null;
  const canonical = normalizarDecimal(raw);
  if (!canonical || (aUnidades(canonical) ?? 0) > 99_999_999_99) {
    errors[campo] = `${etiqueta} tiene que ser un número de 0 o más, con hasta 2 decimales.`;
    return null;
  }
  return canonical;
}

function uuidOpcional(
  formData: FormData,
  campo: "almacenId",
  errors: Partial<Record<BobinaCampo, string>>,
): string | null {
  const raw = String(formData.get(campo) ?? "").trim();
  if (!raw) return null;
  if (!isUuid(raw)) {
    errors[campo] = "Ese almacén no existe.";
    return null;
  }
  return raw.toLowerCase();
}

function enlaceOpcional(
  formData: FormData,
  campo: "url" | "fotoUrl" | "stlUrl",
  etiqueta: string,
  errors: Partial<Record<string, string>>,
): string | null {
  const raw = String(formData.get(campo) ?? "").trim();
  if (!raw) return null;
  if (raw.length > 2000 || !/^https?:\/\/\S+$/i.test(raw)) {
    errors[campo] = `${etiqueta} tiene que ser un enlace http:// o https://.`;
    return null;
  }
  return raw;
}

function notasDe(
  formData: FormData,
  errors: Partial<Record<string, string>>,
  campo: "notas",
): string | null {
  const raw = String(formData.get(campo) ?? "").trim();
  if (!raw) return null;
  if (raw.length > MAX_NOTAS) {
    errors[campo] = "Las notas son demasiado largas.";
    return null;
  }
  return raw;
}

function parsePiezas(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!/^[1-9]\d{0,3}$/.test(trimmed)) {
    return { ok: false, error: "La cantidad de piezas tiene que ser un entero de 1 a 9999." };
  }
  return { ok: true, value: Number(trimmed) };
}
