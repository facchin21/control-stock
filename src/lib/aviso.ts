import { TIPO_MOVIMIENTO_LABEL, type TipoMovimiento } from "@/lib/estados";
import { formatCantidad } from "@/lib/format";

/**
 * Resultado de una acción que redirige.
 * Viaja en el query `aviso` (código corto, no texto libre) y el toaster lo lee una vez.
 * Mismo tope de stock que `MAX_CANTIDAD`: el test de avisos los mantiene juntos.
 */
const MAX_STOCK = 1_000_000;
const ID = /^[0-9a-f]{8}$/;
const STOCK = /^(0|[1-9]\d{0,6})$/;

const MENSAJE = {
  creado: "Componente creado.",
  actualizado: "Componente actualizado.",
  eliminado: "Componente eliminado.",
  sesion: "Cerraste la sesión.",
  "proyecto-creado": "Proyecto creado.",
  "proyecto-actualizado": "Proyecto actualizado.",
  "proyecto-eliminado": "Proyecto eliminado.",
  linea: "Componente agregado al plan. El stock no cambió.",
  plan: "Cantidad del plan actualizada.",
  "linea-quitada": "Componente quitado del plan.",
  descontado: "Se descontó el faltante del stock.",
  devuelto: "Las unidades volvieron al stock.",
  sugerencias: "Listo. Mirá las ideas. El stock no cambió.",
  "proyecto-sugerido": "Proyecto creado en planificado. El stock no cambió.",
  "almacen-creado": "Almacén creado.",
  "almacen-actualizado": "Almacén actualizado.",
  "almacen-eliminado": "Almacén eliminado.",
  bom: "Lista importada al plan. El stock no cambió.",
  ubicacion: "Ubicación guardada. El stock no cambió.",
  "ubicacion-sin": "Ubicación guardada. Queda cantidad sin ubicar. El stock no cambió.",
  "ubicacion-exceso": "Ubicación guardada. Las ubicaciones superan el stock, que no se modificó.",
  "bobina-creada": "Bobina cargada.",
  "bobina-actualizada": "Bobina actualizada.",
  "bobina-eliminada": "Bobina eliminada.",
  "trabajo-creado": "Trabajo en la cola. El filamento no cambió.",
  "trabajo-imprimiendo": "El trabajo pasó a imprimiendo.",
  "trabajo-cola": "El trabajo volvió a la cola.",
  "trabajo-listo": "Trabajo listo. Se descontaron los gramos.",
  "trabajo-listo-stock": "Trabajo listo. La pieza entró al stock.",
  "trabajo-fallido": "Trabajo fallido. Se descontó lo perdido.",
  "trabajo-eliminado": "Trabajo quitado de la cola.",
  "compra-importada": "Compra cargada. El stock sumó los ingresos.",
  conteo: "Conteo guardado. Lo que cambió quedó como ajuste.",
  "impresora-creada": "Impresora cargada.",
  mantenimiento: "Mantenimiento anotado.",
} as const;

type AvisoSimple = keyof typeof MENSAJE;

export type Aviso =
  | { code: AvisoSimple }
  | { code: "movimiento"; movimiento: TipoMovimiento; stock: number };

export type AvisoVisible = {
  id: string;
  message: string;
};

export function escribirAviso(aviso: Aviso, id = nuevoId()): string | null {
  if (!ID.test(id)) return null;
  if (aviso.code === "movimiento") {
    if (!Number.isInteger(aviso.stock) || aviso.stock < 0 || aviso.stock > MAX_STOCK) return null;
    return `${aviso.movimiento}.${aviso.stock}.${id}`;
  }
  return `${aviso.code}.${id}`;
}

export function leerAviso(raw: string): AvisoVisible | null {
  const parts = raw.split(".");
  const id = parts.at(-1);
  if (!id || !ID.test(id)) return null;

  if (parts.length === 2) {
    const code = parts[0];
    if (code && Object.hasOwn(MENSAJE, code)) {
      return { id, message: MENSAJE[code as AvisoSimple] };
    }
    return null;
  }

  if (parts.length === 3) {
    const [tipo, stockRaw] = parts;
    if (tipo !== "entrada" && tipo !== "salida" && tipo !== "ajuste") return null;
    if (!STOCK.test(stockRaw)) return null;
    const stock = Number(stockRaw);
    if (stock > MAX_STOCK) return null;
    return {
      id,
      message: `${TIPO_MOVIMIENTO_LABEL[tipo]} registrado. Stock: ${formatCantidad(stock)}.`,
    };
  }

  return null;
}

function nuevoId(): string {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 8);
}
