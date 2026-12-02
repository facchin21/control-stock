import type { EstadoComponente, TipoMovimiento } from "./estados";
import { pageNumber } from "./search";
import { isUuid } from "./validators";

/**
 * En la base el enum es entrada / salida / ajuste.
 * En la interfaz: ingreso, egreso y ajuste.
 * La fecha del movimiento es `created_at`.
 */

export const MAX_CANTIDAD = 1_000_000;

export const MODOS_AJUSTE = ["absoluto", "delta"] as const;

export type ModoAjuste = (typeof MODOS_AJUSTE)[number];

const TIPO_POR_ALIAS: Record<string, TipoMovimiento> = {
  ingreso: "entrada",
  entrada: "entrada",
  egreso: "salida",
  salida: "salida",
  ajuste: "ajuste",
};

export function mapTipoMovimiento(value: string): TipoMovimiento | null {
  return TIPO_POR_ALIAS[value.trim().toLowerCase()] ?? null;
}

export function aliasTipo(tipo: TipoMovimiento | ""): string {
  if (tipo === "entrada") return "ingreso";
  if (tipo === "salida") return "egreso";
  if (tipo === "ajuste") return "ajuste";
  return "";
}

export function mapModoAjuste(value: string): ModoAjuste | null {
  if (value === "absoluto" || value === "delta") return value;
  return null;
}

/**
 * Un ingreso es la llegada. Si el componente sigue pendiente, pasa a en stock.
 * Un egreso o un ajuste no cambian el estado. en_stock y descartado quedan igual.
 * Si alguien lo vuelve a marcar pendiente, el ingreso siguiente lo pasa otra vez.
 */
export function estadoTrasMovimiento(
  estado: EstadoComponente,
  tipo: TipoMovimiento,
): EstadoComponente {
  if (estado === "pendiente" && tipo === "entrada") return "en_stock";
  return estado;
}

export type CalculoMovimiento =
  | {
      ok: true;
      tipo: TipoMovimiento;
      cantidad: number;
      cantidadAnterior: number;
      cantidadPosterior: number;
      estado: EstadoComponente;
    }
  | { ok: false; error: string };

export function calcularMovimiento(input: {
  tipo: TipoMovimiento;
  modoAjuste: ModoAjuste;
  cantidad: number;
  cantidadActual: number;
  estado: EstadoComponente;
}): CalculoMovimiento {
  const { tipo, modoAjuste, cantidad, cantidadActual, estado } = input;

  if (!Number.isInteger(cantidadActual) || cantidadActual < 0 || cantidadActual > MAX_CANTIDAD) {
    return { ok: false, error: "El stock actual no es válido." };
  }
  if (!Number.isInteger(cantidad)) {
    return { ok: false, error: "La cantidad tiene que ser un número entero." };
  }

  let posterior: number;
  if (tipo === "entrada" || tipo === "salida") {
    if (cantidad < 1 || cantidad > MAX_CANTIDAD) {
      return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
    }
    posterior = tipo === "entrada" ? cantidadActual + cantidad : cantidadActual - cantidad;
  } else if (modoAjuste === "delta") {
    if (cantidad === 0) {
      return { ok: false, error: "La diferencia tiene que ser distinta de cero." };
    }
    if (Math.abs(cantidad) > MAX_CANTIDAD) {
      return { ok: false, error: "La diferencia es demasiado grande." };
    }
    posterior = cantidadActual + cantidad;
  } else {
    if (cantidad < 0 || cantidad > MAX_CANTIDAD) {
      return { ok: false, error: "La cantidad final tiene que ser un entero de 0 o más." };
    }
    posterior = cantidad;
  }

  if (posterior < 0) {
    return { ok: false, error: `No hay suficiente stock. Hay ${cantidadActual}.` };
  }
  if (posterior > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad resultante es demasiado grande." };
  }

  const magnitud = posterior - cantidadActual;
  if (magnitud === 0) {
    return { ok: false, error: "Ese movimiento no cambia el stock." };
  }

  return {
    ok: true,
    tipo,
    cantidad: Math.abs(magnitud),
    cantidadAnterior: cantidadActual,
    cantidadPosterior: posterior,
    estado: estadoTrasMovimiento(estado, tipo),
  };
}

export type VistaMovimiento =
  | { listo: false }
  | { listo: true; ok: true; posterior: number; estado: EstadoComponente }
  | { listo: true; ok: false; error: string };

export function previsualizarMovimiento(input: {
  tipo: string;
  modo: string;
  cantidad: string;
  cantidadActual: number;
  estado: EstadoComponente;
}): VistaMovimiento {
  if (!input.cantidad.trim()) return { listo: false };
  const tipo = mapTipoMovimiento(input.tipo);
  if (!tipo) return { listo: false };
  const modo = mapModoAjuste(input.modo) ?? "absoluto";
  const parsed = parseCantidadTexto(tipo, tipo === "ajuste" ? modo : "absoluto", input.cantidad);
  if (!parsed.ok) return { listo: true, ok: false, error: parsed.error };
  const calculo = calcularMovimiento({
    tipo,
    modoAjuste: modo,
    cantidad: parsed.value,
    cantidadActual: input.cantidadActual,
    estado: input.estado,
  });
  if (!calculo.ok) return { listo: true, ok: false, error: calculo.error };
  return {
    listo: true,
    ok: true,
    posterior: calculo.cantidadPosterior,
    estado: calculo.estado,
  };
}

export type MovimientoCampo = "tipo" | "modo" | "cantidad" | "nota" | "fecha";

export type MovimientoInput = {
  componenteId: string;
  tipo: TipoMovimiento;
  modoAjuste: ModoAjuste;
  cantidad: number;
  nota: string | null;
  fecha: Date;
};

export function parseMovimientoForm(
  formData: FormData,
  ahora = new Date(),
):
  | { ok: true; data: MovimientoInput }
  | { ok: false; fieldErrors: Partial<Record<MovimientoCampo, string>>; formError?: string } {
  const fieldErrors: Partial<Record<MovimientoCampo, string>> = {};
  const tipo = mapTipoMovimiento(String(formData.get("tipo") ?? ""));
  if (!tipo) fieldErrors.tipo = "Elegí un tipo.";

  let modo: ModoAjuste = "absoluto";
  if (tipo === "ajuste") {
    const mapped = mapModoAjuste(String(formData.get("modo") ?? ""));
    if (!mapped) fieldErrors.modo = "Elegí cómo ajustar.";
    else modo = mapped;
  }

  const cantidad = parseCantidadTexto(tipo ?? "entrada", modo, String(formData.get("cantidad") ?? ""));
  if (!cantidad.ok) fieldErrors.cantidad = cantidad.error;

  const nota = String(formData.get("nota") ?? "").trim();
  if (nota.length > 500) fieldErrors.nota = "La nota es demasiado larga.";

  const fecha = fechaMovimiento(String(formData.get("fecha") ?? ""), ahora);
  if (!fecha.ok) fieldErrors.fecha = fecha.error;

  const componenteId = String(formData.get("componenteId") ?? "").trim();
  const componenteOk = isUuid(componenteId);

  if (Object.keys(fieldErrors).length > 0 || !tipo || !cantidad.ok || !fecha.ok || !componenteOk) {
    return {
      ok: false,
      fieldErrors,
      formError: componenteOk ? undefined : "Ese componente no existe.",
    };
  }

  return {
    ok: true,
    data: {
      componenteId,
      tipo,
      modoAjuste: modo,
      cantidad: cantidad.value,
      nota: nota || null,
      fecha: fecha.value,
    },
  };
}

export type FiltrosMovimiento = {
  tipo: TipoMovimiento | "";
  componenteId: string;
  proyectoId: string;
  desde: string;
  hasta: string;
  page: number;
};

export function normalizarFiltrosMovimiento(input: {
  tipo: string;
  componente: string;
  proyecto: string;
  desde: string;
  hasta: string;
  pagina: string;
}): { ok: true; filtros: FiltrosMovimiento } | { ok: false; error: string } {
  const tipoRaw = input.tipo.trim();
  let tipo: TipoMovimiento | "" = "";
  if (tipoRaw) {
    const mapped = mapTipoMovimiento(tipoRaw);
    if (!mapped) return { ok: false, error: "Elegí un tipo válido." };
    tipo = mapped;
  }

  const componenteId = input.componente.trim();
  if (componenteId && !isUuid(componenteId)) {
    return { ok: false, error: "Ese componente no existe." };
  }

  const proyectoId = input.proyecto.trim();
  if (proyectoId && !isUuid(proyectoId)) {
    return { ok: false, error: "Ese proyecto no existe." };
  }

  const rango = rangoFechas(input.desde, input.hasta);
  if (!rango.ok) return rango;

  return {
    ok: true,
    filtros: {
      tipo,
      componenteId,
      proyectoId,
      desde: input.desde.trim(),
      hasta: input.hasta.trim(),
      page: pageNumber(input.pagina.trim()),
    },
  };
}

export function movimientosHref(input: {
  tipo?: string;
  componente?: string;
  proyecto?: string;
  desde?: string;
  hasta?: string;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (input.tipo) params.set("tipo", input.tipo);
  if (input.componente) params.set("componente", input.componente);
  if (input.proyecto) params.set("proyecto", input.proyecto);
  if (input.desde) params.set("desde", input.desde);
  if (input.hasta) params.set("hasta", input.hasta);
  if (input.page && input.page > 1) params.set("pagina", String(input.page));
  const query = params.toString();
  return query ? `/movimientos?${query}` : "/movimientos";
}

const ORIGEN_VUELTA = "http://taller.local";

export function rutaDeVuelta(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return fallback;

  let url: URL;
  try {
    url = new URL(trimmed, ORIGEN_VUELTA);
  } catch {
    return fallback;
  }
  if (url.origin !== ORIGEN_VUELTA || url.username || url.password) return fallback;

  const editar =
    /^\/componentes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/editar$/i;
  if (url.pathname !== "/componentes" && url.pathname !== "/movimientos" && !editar.test(url.pathname)) {
    return fallback;
  }

  url.searchParams.delete("aviso");
  const query = url.searchParams.toString();
  return query ? `${url.pathname}?${query}` : url.pathname;
}

export function conAviso(path: string, aviso: string): string {
  const url = new URL(path, ORIGEN_VUELTA);
  url.searchParams.set("aviso", aviso);
  const query = url.searchParams.toString();
  return query ? `${url.pathname}?${query}` : url.pathname;
}

// Argentina está en UTC−3 todo el año desde 2009.
const MEDIODIA_ART_UTC = 15;
const MEDIANOCHE_ART_UTC = 3;

export function fechaMovimiento(
  valor: string,
  ahora = new Date(),
): { ok: true; value: Date } | { ok: false; error: string } {
  const trimmed = valor.trim();
  if (!trimmed) return { ok: true, value: ahora };
  const noon = instanteDiaART(trimmed, MEDIODIA_ART_UTC);
  if (!noon) return { ok: false, error: "La fecha tiene que ser un día válido." };
  return { ok: true, value: noon };
}

export function rangoFechas(
  desde: string,
  hasta: string,
): { ok: true; desde: Date | null; hastaExclusivo: Date | null } | { ok: false; error: string } {
  const desdeTrim = desde.trim();
  const hastaTrim = hasta.trim();
  const inicio = desdeTrim ? instanteDiaART(desdeTrim, MEDIANOCHE_ART_UTC) : null;
  const fin = hastaTrim ? instanteDiaART(hastaTrim, MEDIANOCHE_ART_UTC) : null;
  if (desdeTrim && !inicio) return { ok: false, error: "La fecha desde no es válida." };
  if (hastaTrim && !fin) return { ok: false, error: "La fecha hasta no es válida." };
  if (inicio && fin && inicio.getTime() > fin.getTime()) {
    return { ok: false, error: "La fecha desde tiene que ser anterior o igual a la hasta." };
  }
  return {
    ok: true,
    desde: inicio,
    hastaExclusivo: fin ? new Date(fin.getTime() + 24 * 60 * 60 * 1000) : null,
  };
}

function parseCantidadTexto(
  tipo: TipoMovimiento,
  modo: ModoAjuste,
  raw: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim().replace(/\s/g, "").replace("−", "-");
  if (!trimmed) return { ok: false, error: "La cantidad es obligatoria." };

  if (tipo === "ajuste" && modo === "delta") {
    if (!/^[+-]?\d+$/.test(trimmed)) {
      return { ok: false, error: "La diferencia tiene que ser un entero, como +5 o -2." };
    }
    const value = Number(trimmed);
    if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_CANTIDAD) {
      return { ok: false, error: "La diferencia es demasiado grande." };
    }
    if (value === 0) return { ok: false, error: "La diferencia tiene que ser distinta de cero." };
    return { ok: true, value };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      error:
        tipo === "ajuste"
          ? "La cantidad final tiene que ser un entero de 0 o más."
          : "La cantidad tiene que ser un entero de 1 o más.",
    };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad es demasiado grande." };
  }
  if (tipo !== "ajuste" && value < 1) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  return { ok: true, value };
}

function instanteDiaART(isoDate: string, hourUTC: number): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  if (year < 2000 || year > 2100) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return new Date(Date.UTC(year, month - 1, day, hourUTC, 0, 0));
}
