import { z } from "zod";
import { DIFICULTADES, DIFICULTAD_LABEL, type Dificultad } from "./dificultad";
import type { EstadoComponente } from "./estados";
import { MAX_CANTIDAD } from "./movimientos";
import { estaBajoMinimo } from "./reposicion";
import { disponibleDe } from "./reserva";

/**
 * Las sugerencias salen del inventario y no mueven stock.
 * El modelo ve un ref corto (c1, c2). Acá se vuelve al id real.
 * Descartado no entra. Pendiente entra solo si se pide.
 * El día del cupo es el de Argentina (UTC−3, sin horario de verano),
 * igual que las fechas de movimientos.
 */

export const MAX_GENERACIONES_POR_DIA = 8;
export const MAX_PIEZAS = 120;
export const MAX_SUGERENCIAS = 6;
export const MODELO_POR_DEFECTO = "gpt-4o-mini";
export const TIMEOUT_MODELO_MS = 50_000;
export const TOPE_GANAS = 500;
export const TOPE_NOMBRE = 200;
export const TOPE_NOTAS = 2000;

const ART_OFFSET_MS = 3 * 60 * 60 * 1000;
const MEDIANOCHE_ART_UTC = 3;

export type PiezaEntrada = {
  id: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  estado: EstadoComponente;
  stockMinimo?: number;
  reservado?: number;
};

export type BobinaParaModelo = {
  material: string;
  color: string;
  restanteG: string;
};

export type ImpresionSugerida = {
  material: string;
  color: string;
  gramos: number;
};

export type PiezaParaModelo = {
  id: string;
  ref: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  disponible: number;
  bajoMinimo: boolean;
  estado: "en_stock" | "pendiente";
};

export type ComponenteUsado = {
  componenteId: string;
  nombre: string;
  cantidad: number;
};

export type Sugerencia = {
  titulo: string;
  descripcion: string;
  dificultad: Dificultad;
  componentesUsados: ComponenteUsado[];
  componentesFaltantes: string[];
  pasos: string[];
  impresion: ImpresionSugerida | null;
};

export type ClienteSugerencias = {
  generar(pedido: { model: string; system: string; user: string }): Promise<unknown>;
};

export type SugerenciaActionState = {
  error?: string;
  tick?: string;
};

export type UltimaGeneracion = {
  id: string;
  ganas: string | null;
  incluirPendientes: boolean;
  generadaLabel: string;
  sugerencias: Sugerencia[];
};

export type ResumenSugerencias = {
  configurada: boolean;
  generadasHoy: number;
  maxPorDia: number;
  piezasEnStock: number;
  piezasPendientes: number;
  lecturaInvalida: boolean;
  ultima: UltimaGeneracion | null;
};

export type ProyectoDesdeSugerencia = {
  ok: true;
  nombre: string;
  descripcion: string | null;
  estado: "planificado";
  notas: string;
  lineas: { componenteId: string; cantidad: number }[];
};

const DIFICULTAD_ALIASES: Record<string, Dificultad> = {
  facil: "facil",
  fácil: "facil",
  baja: "facil",
  media: "media",
  intermedio: "media",
  dificil: "dificil",
  difícil: "dificil",
  alta: "dificil",
};

const itemModelo = z.object({
  titulo: z.string(),
  descripcion: z.string(),
  dificultad: z.string(),
  componentesUsados: z.array(
    z.object({
      ref: z.string(),
      cantidad: z.number(),
    }),
  ),
  componentesFaltantes: z.array(z.string()),
  pasos: z.array(z.string()),
  impresion: z
    .object({
      material: z.string(),
      color: z.string(),
      gramos: z.number(),
    })
    .nullable()
    .optional(),
});

/** Esquema que ve el modelo. El ref se traduce a id después. */
export const respuestaModeloSchema = z.object({
  sugerencias: z
    .array(
      z.object({
        titulo: z.string(),
        descripcion: z.string(),
        dificultad: z.enum(DIFICULTADES),
        componentesUsados: z.array(
          z.object({
            ref: z.string(),
            cantidad: z.number().int(),
          }),
        ),
        componentesFaltantes: z.array(z.string()),
        pasos: z.array(z.string()),
        impresion: z
          .object({
            material: z.string(),
            color: z.string(),
            gramos: z.number(),
          })
          .nullable(),
      }),
    )
    .min(3)
    .max(6),
});

const sugerenciaGuardada = z.object({
  titulo: z.string().trim().min(1).max(TOPE_NOMBRE),
  descripcion: z.string().max(TOPE_NOTAS),
  dificultad: z.enum(DIFICULTADES),
  componentesUsados: z
    .array(
      z.object({
        componenteId: z.uuid(),
        nombre: z.string().trim().min(1).max(TOPE_NOMBRE),
        cantidad: z.number().int().min(1).max(MAX_CANTIDAD),
      }),
    )
    .max(40),
  componentesFaltantes: z.array(z.string().trim().min(1).max(160)).max(16),
  pasos: z.array(z.string().trim().min(1).max(240)).max(6),
  impresion: z
    .object({
      material: z.string().trim().min(1).max(40),
      color: z.string().trim().min(1).max(40),
      gramos: z.number().positive().max(100_000),
    })
    .nullable()
    .optional(),
});

const MODELO_RE = /^[A-Za-z0-9._:-]{1,64}$/;

export function modeloConfigurado(valor: string | undefined): string {
  const modelo = valor?.trim() ?? "";
  if (!MODELO_RE.test(modelo)) return MODELO_POR_DEFECTO;
  return modelo;
}

export function textoGanas(raw: string): string | null {
  const texto = raw.replace(/\s+/g, " ").trim();
  if (!texto) return null;
  return texto.slice(0, TOPE_GANAS);
}

export function pedidoDesdeFormulario(formData: FormData): {
  incluirPendientes: boolean;
  ganas: string | null;
} {
  return {
    incluirPendientes: formData.get("incluirPendientes") === "on",
    ganas: textoGanas(String(formData.get("ganas") ?? "")),
  };
}

export function indiceSugerencia(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null;
  const value = Number(raw.trim());
  if (!Number.isSafeInteger(value) || value >= MAX_SUGERENCIAS) return null;
  return value;
}

/** Medianoche del día de Argentina que contiene `ahora`, en UTC. */
export function inicioDelDia(ahora: Date): Date {
  const wall = new Date(ahora.getTime() - ART_OFFSET_MS);
  return new Date(
    Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), MEDIANOCHE_ART_UTC),
  );
}

export function puedePedir(
  generadasHoy: number,
  max = MAX_GENERACIONES_POR_DIA,
): { ok: true } | { ok: false; error: string } {
  if (!Number.isInteger(max) || max < 1) {
    return { ok: false, error: "No pude revisar el cupo de hoy. Probá de nuevo." };
  }
  if (!Number.isInteger(generadasHoy) || generadasHoy < 0) {
    return { ok: false, error: "No pude revisar el cupo de hoy. Probá de nuevo." };
  }
  if (generadasHoy >= max) {
    return {
      ok: false,
      error: `Hoy ya pediste ${max} sugerencias. Mañana podés volver a pedir.`,
    };
  }
  return { ok: true };
}

export function piezasParaSugerir(
  piezas: readonly PiezaEntrada[],
  incluirPendientes: boolean,
): { piezas: PiezaParaModelo[]; recortado: boolean } {
  const validas: PiezaEntrada[] = [];
  for (const pieza of piezas) {
    if (pieza.estado === "descartado") continue;
    if (pieza.estado === "pendiente" && !incluirPendientes) continue;
    if (pieza.estado !== "en_stock" && pieza.estado !== "pendiente") continue;
    const stockMinimo = Number.isInteger(pieza.stockMinimo) ? pieza.stockMinimo ?? 0 : 0;
    const reservado = Number.isInteger(pieza.reservado) ? pieza.reservado ?? 0 : 0;
    if (!Number.isInteger(pieza.cantidad) || pieza.cantidad < 0 || pieza.cantidad > MAX_CANTIDAD) {
      continue;
    }
    const bajo = estaBajoMinimo({ cantidad: pieza.cantidad, stockMinimo, estado: pieza.estado });
    if (pieza.cantidad < 1 && !bajo) continue;
    const nombre = pieza.nombre.trim();
    const categoria = pieza.categoria.trim();
    if (!nombre || !categoria || !pieza.id) continue;
    validas.push({
      ...pieza,
      nombre,
      categoria,
      stockMinimo,
      reservado,
    });
  }

  validas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));
  const recortado = validas.length > MAX_PIEZAS;
  return {
    recortado,
    piezas: validas.slice(0, MAX_PIEZAS).map((pieza, index) => ({
      id: pieza.id,
      ref: `c${index + 1}`,
      nombre: pieza.nombre,
      categoria: pieza.categoria,
      cantidad: pieza.cantidad,
      disponible: disponibleDe(pieza.cantidad, pieza.reservado ?? 0),
      bajoMinimo: estaBajoMinimo({
        cantidad: pieza.cantidad,
        stockMinimo: pieza.stockMinimo ?? 0,
        estado: pieza.estado,
      }),
      estado: pieza.estado as "en_stock" | "pendiente",
    })),
  };
}

export function armarMensajes(input: {
  piezas: readonly PiezaParaModelo[];
  ganas: string | null;
  recortado: boolean;
  bobinas?: readonly BobinaParaModelo[];
}): { system: string; user: string } {
  const inventario = input.piezas.map((pieza) => ({
    ref: pieza.ref,
    nombre: pieza.nombre.slice(0, 120),
    categoria: pieza.categoria.slice(0, 80),
    disponible: pieza.disponible,
    bajo_minimo: pieza.bajoMinimo,
    estado: pieza.estado === "en_stock" ? "en stock" : "pendiente",
  }));
  const filamento = (input.bobinas ?? [])
    .filter((bobina) => bobina.material.trim() && bobina.color.trim())
    .slice(0, 40)
    .map((bobina) => ({
      material: bobina.material.slice(0, 40),
      color: bobina.color.slice(0, 40),
      restante_g: bobina.restanteG,
    }));

  const ganas = input.ganas
    ? `Qué tiene ganas de armar: ${JSON.stringify(input.ganas)}`
    : "No dijo qué quiere armar. Proponé a partir del inventario.";

  const recorte = input.recortado
    ? `Hay más piezas; estas son las primeras ${MAX_PIEZAS} por nombre.`
    : "";

  return {
    system: [
      "Sos el ayudante del taller de Fermín, un hobbista de electrónica (ESP32-S3, Arduino, sensores).",
      "Proponé entre 3 y 6 proyectos que se puedan armar sobre todo con el inventario.",
      "Respondé en español rioplatense, corto y concreto.",
      "Reglas:",
      "- componentesUsados.ref tiene que ser un ref del inventario, tal cual (c1, c2, …). No inventes refs ni uses otro id.",
      "- cantidad es un entero mayor a 0 y no supera el disponible de esa pieza. El disponible ya descuenta lo reservado por otros proyectos.",
      "- Si hace falta más que el disponible, o la pieza está bajo mínimo, el resto va en componentesFaltantes para reponer.",
      "- componentesFaltantes es texto libre: piezas que no están o no alcanzan.",
      "- Si una carcasa o soporte se puede imprimir con el filamento listado, impresion lleva material, color y gramos estimados. Si no, impresion es null.",
      "- No inventes filamento que no está en la lista.",
      "- dificultad es facil, media o dificil.",
      "- pasos son de 3 a 6 frases cortas.",
      "- No repitas proyectos.",
      "- Es un plan: no descuenta stock ni filamento.",
    ].join("\n"),
    user: [
      "Inventario (JSON):",
      JSON.stringify(inventario),
      filamento.length > 0 ? `Filamento restante (JSON): ${JSON.stringify(filamento)}` : "No hay filamento cargado.",
      ganas,
      recorte,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export function mensajeDeFallo(error: unknown): string {
  const name =
    error && typeof error === "object" && "name" in error ? String((error as { name: unknown }).name) : "";
  const message = error instanceof Error ? error.message : "";
  if (
    name === "APIConnectionTimeoutError" ||
    name === "TimeoutError" ||
    name === "APIUserAbortError" ||
    name === "AbortError" ||
    /timeout|timed out|aborted|abort/i.test(message)
  ) {
    return "La sugerencia tardó demasiado. Probá de nuevo.";
  }
  return "No se pudieron pedir sugerencias. Probá de nuevo en un rato.";
}

export async function generarSugerenciasConCliente(
  cliente: ClienteSugerencias,
  input: {
    piezas: readonly PiezaEntrada[];
    incluirPendientes: boolean;
    ganas: string | null;
    modelo: string;
    generadasHoy: number;
    bobinas?: readonly BobinaParaModelo[];
  },
): Promise<{ ok: true; sugerencias: Sugerencia[] } | { ok: false; error: string }> {
  const cupo = puedePedir(input.generadasHoy);
  if (!cupo.ok) return cupo;

  const seleccion = piezasParaSugerir(input.piezas, input.incluirPendientes);
  if (seleccion.piezas.length === 0) {
    return {
      ok: false,
      error: "No hay componentes para sugerir. Cargá stock o incluí los pendientes.",
    };
  }

  const mensajes = armarMensajes({
    piezas: seleccion.piezas,
    ganas: input.ganas,
    recortado: seleccion.recortado,
    bobinas: input.bobinas,
  });

  let crudo: unknown;
  try {
    crudo = await cliente.generar({
      model: input.modelo,
      system: mensajes.system,
      user: mensajes.user,
    });
  } catch (error) {
    return { ok: false, error: mensajeDeFallo(error) };
  }

  return normalizarSugerencias(crudo, seleccion.piezas);
}

export function normalizarSugerencias(
  crudo: unknown,
  piezas: readonly PiezaParaModelo[],
): { ok: true; sugerencias: Sugerencia[] } | { ok: false; error: string } {
  const sobre = z.object({ sugerencias: z.array(z.unknown()).max(12) }).safeParse(crudo);
  if (!sobre.success) {
    return { ok: false, error: "La respuesta no sirvió. Probá regenerar." };
  }

  const porRef = new Map(piezas.map((pieza) => [pieza.ref, pieza]));
  const porId = new Map(piezas.map((pieza) => [pieza.id, pieza]));
  const sugerencias: Sugerencia[] = [];
  const titulos = new Set<string>();

  for (const item of sobre.data.sugerencias) {
    const parsed = itemModelo.safeParse(item);
    if (!parsed.success) continue;
    const sugerencia = armarSugerencia(parsed.data, porRef, porId);
    if (!sugerencia) continue;
    const clave = sugerencia.titulo.toLocaleLowerCase("es");
    if (titulos.has(clave)) continue;
    titulos.add(clave);
    sugerencias.push(sugerencia);
    if (sugerencias.length === MAX_SUGERENCIAS) break;
  }

  if (sugerencias.length === 0) {
    return { ok: false, error: "La respuesta no sirvió. Probá regenerar." };
  }
  return { ok: true, sugerencias };
}

export function leerSugerenciasGuardadas(raw: unknown): Sugerencia[] | null {
  const parsed = z.array(sugerenciaGuardada).max(MAX_SUGERENCIAS).safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data.map((item) => ({ ...item, impresion: item.impresion ?? null }));
}

export function proyectoDesdeSugerencia(input: {
  sugerencia: Sugerencia;
  nombresOcupados: readonly string[];
  idsVigentes: ReadonlySet<string>;
}): ProyectoDesdeSugerencia | { ok: false; error: string } {
  const lineas: { componenteId: string; cantidad: number }[] = [];
  const ausentes: ComponenteUsado[] = [];
  const vistos = new Set<string>();

  for (const usado of input.sugerencia.componentesUsados) {
    if (vistos.has(usado.componenteId)) continue;
    vistos.add(usado.componenteId);
    if (!input.idsVigentes.has(usado.componenteId)) {
      ausentes.push(usado);
      continue;
    }
    if (!Number.isInteger(usado.cantidad) || usado.cantidad < 1 || usado.cantidad > MAX_CANTIDAD) {
      continue;
    }
    lineas.push({ componenteId: usado.componenteId, cantidad: usado.cantidad });
  }

  if (lineas.length === 0) {
    return { ok: false, error: "Esos componentes ya no están. Pedí sugerencias de nuevo." };
  }

  const notas = acotar(notasDeSugerencia(input.sugerencia, ausentes), TOPE_NOTAS);
  const descripcion = input.sugerencia.descripcion.trim();

  return {
    ok: true,
    nombre: nombreLibre(input.sugerencia.titulo, input.nombresOcupados),
    descripcion: descripcion ? acotar(descripcion, TOPE_NOTAS) : null,
    estado: "planificado",
    notas,
    lineas,
  };
}

export function nombreLibre(base: string, ocupados: readonly string[]): string {
  const limpio = base.replace(/\s+/g, " ").trim().slice(0, TOPE_NOMBRE) || "Proyecto sugerido";
  const usados = new Set(ocupados.map((nombre) => nombre.trim()));
  if (!usados.has(limpio)) return limpio;
  for (let n = 2; n < 100; n += 1) {
    const sufijo = ` (${n})`;
    const candidato = `${limpio.slice(0, TOPE_NOMBRE - sufijo.length)}${sufijo}`;
    if (!usados.has(candidato)) return candidato;
  }
  return `${limpio.slice(0, TOPE_NOMBRE - 4)} (${ocupados.length + 2})`.slice(0, TOPE_NOMBRE);
}

function armarSugerencia(
  item: z.infer<typeof itemModelo>,
  porRef: ReadonlyMap<string, PiezaParaModelo>,
  porId: ReadonlyMap<string, PiezaParaModelo>,
): Sugerencia | null {
  const titulo = item.titulo.replace(/\s+/g, " ").trim().slice(0, TOPE_NOMBRE);
  if (!titulo) return null;

  const usados = new Map<string, { pieza: PiezaParaModelo; cantidad: number; pedido: number }>();
  for (const linea of item.componentesUsados) {
    const ref = linea.ref.trim();
    const pieza = porRef.get(ref) ?? porId.get(ref);
    if (!pieza) continue;
    const pedido = cantidadPedida(linea.cantidad);
    if (pedido === null) continue;
    const tope = pieza.disponible;
    const actual = usados.get(pieza.id);
    if (actual) {
      actual.pedido += pedido;
      actual.cantidad = Math.min(actual.pedido, tope);
    } else {
      usados.set(pieza.id, {
        pieza,
        pedido,
        cantidad: Math.min(pedido, tope),
      });
    }
  }

  if ([...usados.values()].every((usado) => usado.cantidad < 1)) return null;

  const faltantes = textos(item.componentesFaltantes, 160, 12);
  for (const usado of usados.values()) {
    const extra = usado.pedido - usado.cantidad;
    if (extra < 1) continue;
    const aviso = extra === 1 ? `1 más de ${usado.pieza.nombre}` : `${extra} más de ${usado.pieza.nombre}`;
    if (!faltantes.some((texto) => texto.toLocaleLowerCase("es") === aviso.toLocaleLowerCase("es"))) {
      faltantes.push(aviso);
    }
  }

  return {
    titulo,
    descripcion: item.descripcion.replace(/\s+/g, " ").trim().slice(0, TOPE_NOTAS),
    dificultad: DIFICULTAD_ALIASES[item.dificultad.trim().toLocaleLowerCase("es")] ?? "media",
    componentesUsados: [...usados.values()]
      .filter((usado) => usado.cantidad >= 1)
      .map((usado) => ({
        componenteId: usado.pieza.id,
        nombre: usado.pieza.nombre,
        cantidad: usado.cantidad,
      })),
    componentesFaltantes: faltantes.slice(0, 16),
    pasos: textos(item.pasos, 240, 6),
    impresion: impresionDe(item.impresion),
  };
}

function notasDeSugerencia(sugerencia: Sugerencia, ausentes: readonly ComponenteUsado[]): string {
  const lineas = [`Dificultad: ${DIFICULTAD_LABEL[sugerencia.dificultad]}.`, "", "Pasos:"];
  if (sugerencia.pasos.length === 0) {
    lineas.push("1. Revisá el plan y armá cuando estén las piezas.");
  } else {
    sugerencia.pasos.forEach((paso, index) => {
      lineas.push(`${index + 1}. ${paso}`);
    });
  }
  if (sugerencia.componentesFaltantes.length > 0) {
    lineas.push("", "Falta:", ...sugerencia.componentesFaltantes.map((item) => `- ${item}`));
  }
  if (sugerencia.impresion) {
    lineas.push(
      "",
      `Impresión: ${sugerencia.impresion.material} ${sugerencia.impresion.color}, unos ${sugerencia.impresion.gramos} g.`,
    );
  }
  if (ausentes.length > 0) {
    lineas.push("", "Ya no están en el inventario:", ...ausentes.map((item) => `- ${item.nombre}`));
  }
  return lineas.join("\n").trim();
}

function textos(valores: readonly string[], tope: number, max: number): string[] {
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const valor of valores) {
    const texto = valor.replace(/\s+/g, " ").trim().slice(0, tope);
    if (!texto) continue;
    const clave = texto.toLocaleLowerCase("es");
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push(texto);
    if (salida.length === max) break;
  }
  return salida;
}

function impresionDe(
  valor: { material: string; color: string; gramos: number } | null | undefined,
): ImpresionSugerida | null {
  if (!valor) return null;
  const material = valor.material.replace(/\s+/g, " ").trim().slice(0, 40);
  const color = valor.color.replace(/\s+/g, " ").trim().slice(0, 40);
  if (!material || !color || !Number.isFinite(valor.gramos) || valor.gramos <= 0 || valor.gramos > 100_000) {
    return null;
  }
  return { material, color, gramos: Math.round(valor.gramos * 100) / 100 };
}

function cantidadPedida(valor: number): number | null {
  if (!Number.isFinite(valor)) return null;
  const entero = Math.trunc(valor);
  if (entero < 1) return null;
  return Math.min(entero, MAX_CANTIDAD);
}

function acotar(texto: string, tope: number): string {
  if (texto.length <= tope) return texto;
  return `${texto.slice(0, tope - 1).trimEnd()}…`;
}
