import { isEstadoProyecto, type EstadoProyecto } from "./estados";
import { formatCantidad } from "./format";
import { MAX_CANTIDAD } from "./movimientos";

/**
 * El plan vive en `asignaciones` y no mueve stock.
 * Descontado es la suma de egresos del proyecto menos los ingresos
 * de devolución. Un ajuste no entra en esa cuenta.
 * Armar descuenta el faltante de todas las líneas o de ninguna.
 */

export type ProyectoCampo = "nombre" | "descripcion" | "estado" | "notas";

export type ProyectoFormValues = {
  nombre: string;
  descripcion: string;
  estado: string;
  notas: string;
};

export type ProyectoInput = {
  nombre: string;
  descripcion: string | null;
  estado: EstadoProyecto;
  notas: string | null;
};

export type FaltaStock = {
  componenteId: string;
  nombre: string;
  faltante: number;
  stock: number;
};

export type LineaDescuento = {
  componenteId: string;
  nombre: string;
  cantidad: number;
};

export type LineaParaDescontar = {
  componenteId: string;
  nombre: string;
  planificado: number;
  entradas: number;
  salidas: number;
  stock: number;
};

export type PlanDescuento =
  | { ok: true; lineas: LineaDescuento[] }
  | { ok: false; error: string; faltan: FaltaStock[] };

export type ProyectoFormState = {
  formError?: string;
  fieldErrors?: Partial<Record<ProyectoCampo, string>>;
  tick?: string;
};

export type LineaState = {
  error?: string;
  tick?: string;
};

export type ArmarState = {
  error?: string;
  faltan?: FaltaStock[];
  tick?: string;
};

export type DeleteProyectoState = {
  error?: string;
  tick?: string;
};

const TOPE_TEXTO = 2000;

export function emptyProyectoValues(): ProyectoFormValues {
  return {
    nombre: "",
    descripcion: "",
    estado: "planificado",
    notas: "",
  };
}

export function notaConsumo(nombre: string): string {
  return `Proyecto ${nombre.trim()}`;
}

export function notaDevolucion(nombre: string): string {
  return `Devolución Proyecto ${nombre.trim()}`;
}

/** Egresos del proyecto menos devoluciones. Nunca negativo. */
export function saldoAsignado(entradas: number, salidas: number): number {
  if (!enteroSeguro(entradas) || !enteroSeguro(salidas)) return 0;
  return Math.max(0, salidas - entradas);
}

export function faltanteDe(planificado: number, descontado: number): number {
  if (!enteroSeguro(planificado) || !enteroSeguro(descontado)) return 0;
  return Math.max(0, planificado - descontado);
}

export function resumenLinea(input: {
  planificado: number;
  entradas: number;
  salidas: number;
}): { descontado: number; faltante: number } {
  const descontado = saldoAsignado(input.entradas, input.salidas);
  return { descontado, faltante: faltanteDe(input.planificado, descontado) };
}

export function planDescuento(lineas: readonly LineaParaDescontar[]): PlanDescuento {
  if (lineas.length === 0) {
    return { ok: false, error: "Agregá componentes al plan antes de armar.", faltan: [] };
  }

  const vistos = new Set<string>();
  for (const linea of lineas) {
    if (vistos.has(linea.componenteId)) {
      return { ok: false, error: "Hay un componente repetido en el plan.", faltan: [] };
    }
    vistos.add(linea.componenteId);
    if (!lineaValida(linea)) {
      return { ok: false, error: "El plan del proyecto no es válido.", faltan: [] };
    }
  }

  const pendientes: Array<LineaParaDescontar & { faltante: number }> = [];
  for (const linea of lineas) {
    const { faltante } = resumenLinea(linea);
    if (faltante > 0) pendientes.push({ ...linea, faltante });
  }

  if (pendientes.length === 0) {
    return { ok: false, error: "No hay faltantes para descontar.", faltan: [] };
  }

  const faltan = pendientes
    .filter((linea) => linea.stock < linea.faltante)
    .map((linea) => ({
      componenteId: linea.componenteId,
      nombre: linea.nombre,
      faltante: linea.faltante,
      stock: linea.stock,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  if (faltan.length > 0) {
    return { ok: false, error: mensajeFaltantes(faltan), faltan };
  }

  return {
    ok: true,
    lineas: pendientes
      .map((linea) => ({
        componenteId: linea.componenteId,
        nombre: linea.nombre,
        cantidad: linea.faltante,
      }))
      .sort((a, b) => a.componenteId.localeCompare(b.componenteId)),
  };
}

export function mensajeFaltantes(faltan: readonly FaltaStock[]): string {
  if (faltan.length === 0) return "No se descontó nada.";
  const detalle = faltan.map((falta) => {
    const verbo = falta.faltante === 1 ? "hace falta" : "hacen falta";
    return `${falta.nombre} (${verbo} ${formatCantidad(falta.faltante)}, hay ${formatCantidad(falta.stock)})`;
  });
  return `No se descontó nada. Falta stock en ${detalle.join("; ")}.`;
}

export function planDevolucion(input: {
  descontado: number;
  cantidad: number;
}): { ok: true; cantidad: number } | { ok: false; error: string } {
  if (!Number.isInteger(input.cantidad) || input.cantidad < 1 || input.cantidad > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  if (!Number.isInteger(input.descontado) || input.descontado < 1) {
    return { ok: false, error: "Este componente no tiene unidades descontadas en el proyecto." };
  }
  if (input.cantidad > input.descontado) {
    const unidad = input.descontado === 1 ? "descontada" : "descontadas";
    return {
      ok: false,
      error: `Solo hay ${formatCantidad(input.descontado)} ${unidad} en el proyecto.`,
    };
  }
  return { ok: true, cantidad: input.cantidad };
}

export function validarPlanificado(input: {
  cantidad: number;
  descontado: number;
}): { ok: true } | { ok: false; error: string } {
  if (!Number.isInteger(input.cantidad) || input.cantidad < 1 || input.cantidad > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  if (!Number.isInteger(input.descontado) || input.descontado < 0) {
    return { ok: false, error: "El plan del proyecto no es válido." };
  }
  if (input.cantidad < input.descontado) {
    return {
      ok: false,
      error: `Ya descontaste ${formatCantidad(input.descontado)}. Devolvé unidades antes de bajar el plan.`,
    };
  }
  return { ok: true };
}

export function puedeQuitarLinea(descontado: number): { ok: true } | { ok: false; error: string } {
  if (!Number.isInteger(descontado) || descontado < 0) {
    return { ok: false, error: "El plan del proyecto no es válido." };
  }
  if (descontado > 0) {
    return { ok: false, error: "Devolvé las unidades descontadas antes de quitar el componente." };
  }
  return { ok: true };
}

export function puedeEliminarProyecto(
  descontados: readonly number[],
): { ok: true } | { ok: false; error: string } {
  if (descontados.some((valor) => !Number.isInteger(valor) || valor < 0)) {
    return { ok: false, error: "El plan del proyecto no es válido." };
  }
  if (descontados.some((valor) => valor > 0)) {
    return {
      ok: false,
      error: "Todavía hay unidades descontadas. Devolvé las unidades antes de eliminar el proyecto.",
    };
  }
  return { ok: true };
}

export function parseCantidadPositiva(
  raw: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value > MAX_CANTIDAD) {
    return { ok: false, error: "La cantidad es demasiado grande." };
  }
  if (value < 1) {
    return { ok: false, error: "La cantidad tiene que ser un entero de 1 o más." };
  }
  return { ok: true, value };
}

export function parseProyectoForm(
  formData: FormData,
): { ok: true; data: ProyectoInput } | { ok: false; fieldErrors: Partial<Record<ProyectoCampo, string>> } {
  const fieldErrors: Partial<Record<ProyectoCampo, string>> = {};
  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) fieldErrors.nombre = "El nombre es obligatorio.";
  else if (nombre.length > 200) fieldErrors.nombre = "El nombre es demasiado largo.";

  const descripcion = String(formData.get("descripcion") ?? "").trim();
  if (descripcion.length > TOPE_TEXTO) fieldErrors.descripcion = "La descripción es demasiado larga.";

  const notas = String(formData.get("notas") ?? "").trim();
  if (notas.length > TOPE_TEXTO) fieldErrors.notas = "Las notas son demasiado largas.";

  const estado = String(formData.get("estado") ?? "");
  if (!isEstadoProyecto(estado)) fieldErrors.estado = "Elegí un estado válido.";

  if (Object.keys(fieldErrors).length > 0 || !isEstadoProyecto(estado)) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      nombre,
      descripcion: descripcion || null,
      estado,
      notas: notas || null,
    },
  };
}

function lineaValida(linea: LineaParaDescontar): boolean {
  return (
    enteroSeguro(linea.planificado) &&
    linea.planificado >= 1 &&
    enteroSeguro(linea.entradas) &&
    enteroSeguro(linea.salidas) &&
    enteroSeguro(linea.stock) &&
    linea.nombre.trim().length > 0
  );
}

function enteroSeguro(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_CANTIDAD;
}
