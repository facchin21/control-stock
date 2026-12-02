import { formatArs } from "./format";

/** Precio guardado como `1234.50`. Devuelve centavos, o null si no hay precio. */
export function precioACentavos(precio: string | null | undefined): number | null {
  if (!precio) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(precio)) return null;
  const [entero, frac = ""] = precio.split(".");
  const centavos = Number(entero) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(centavos)) return null;
  return centavos;
}

export function subtotal(
  cantidad: number,
  precio: string | null | undefined,
): { ok: true; texto: string } | { ok: false } {
  const unitario = precioACentavos(precio);
  if (unitario == null) return { ok: false };
  if (!Number.isInteger(cantidad) || cantidad < 0) return { ok: false };
  const total = unitario * cantidad;
  if (!Number.isSafeInteger(total)) return { ok: false };
  return { ok: true, texto: formatArs((total / 100).toFixed(2)) };
}

export type ResumenCosto = {
  texto: string;
  sinPrecio: number;
  conPrecio: number;
};

/** Suma cantidad × precio. Las líneas sin precio no entran en el total. */
export function costoDe(
  lineas: readonly { cantidad: number; precio: string | null | undefined }[],
): ResumenCosto {
  let centavos = 0;
  let sinPrecio = 0;
  let conPrecio = 0;
  for (const linea of lineas) {
    if (!Number.isInteger(linea.cantidad) || linea.cantidad <= 0) continue;
    const unitario = precioACentavos(linea.precio);
    if (unitario == null) {
      sinPrecio += 1;
      continue;
    }
    const total = unitario * linea.cantidad;
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(centavos + total)) {
      sinPrecio += 1;
      continue;
    }
    centavos += total;
    conPrecio += 1;
  }
  if (conPrecio === 0) return { texto: "—", sinPrecio, conPrecio };
  return { texto: formatArs((centavos / 100).toFixed(2)), sinPrecio, conPrecio };
}
