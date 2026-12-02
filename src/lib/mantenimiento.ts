import { isUuid } from "./validators";

export const TIPOS_MANTENIMIENTO = [
  "limpieza",
  "nozzle",
  "lubricacion",
  "reparacion",
  "firmware",
  "otro",
] as const;

export type TipoMantenimiento = (typeof TIPOS_MANTENIMIENTO)[number];

export const TIPO_MANTENIMIENTO_LABEL: Record<TipoMantenimiento, string> = {
  limpieza: "Limpieza",
  nozzle: "Nozzle",
  lubricacion: "Lubricación",
  reparacion: "Reparación",
  firmware: "Firmware",
  otro: "Otro",
};

export function isTipoMantenimiento(value: string): value is TipoMantenimiento {
  return (TIPOS_MANTENIMIENTO as readonly string[]).includes(value);
}

export function parseImpresora(formData: FormData):
  | { ok: true; nombre: string; modelo: string | null; notas: string | null }
  | { ok: false; error: string } {
  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) return { ok: false, error: "El nombre es obligatorio." };
  if (nombre.length > 80) return { ok: false, error: "El nombre es demasiado largo." };
  const modelo = String(formData.get("modelo") ?? "").trim();
  const notas = String(formData.get("notas") ?? "").trim();
  if (modelo.length > 80) return { ok: false, error: "El modelo es demasiado largo." };
  if (notas.length > 2000) return { ok: false, error: "Las notas son demasiado largas." };
  return { ok: true, nombre, modelo: modelo || null, notas: notas || null };
}

export function parseMantenimiento(formData: FormData):
  | {
      ok: true;
      tipo: TipoMantenimiento;
      impresoraId: string | null;
      componenteId: string | null;
      notas: string | null;
      proximoEn: Date | null;
    }
  | { ok: false; error: string } {
  const tipo = String(formData.get("tipo") ?? "");
  if (!isTipoMantenimiento(tipo)) return { ok: false, error: "Elegí un tipo de mantenimiento." };
  const impresoraId = String(formData.get("impresoraId") ?? "").trim();
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  if (impresoraId && !isUuid(impresoraId)) return { ok: false, error: "Esa impresora no está." };
  if (componenteId && !isUuid(componenteId)) return { ok: false, error: "Esa herramienta no está." };
  if (!impresoraId && !componenteId) return { ok: false, error: "Elegí la impresora o una herramienta." };
  const notas = String(formData.get("notas") ?? "").trim();
  if (notas.length > 2000) return { ok: false, error: "Las notas son demasiado largas." };
  const proximo = String(formData.get("proximoEn") ?? "").trim();
  let proximoEn: Date | null = null;
  if (proximo) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(proximo)) return { ok: false, error: "La próxima fecha no es válida." };
    proximoEn = new Date(`${proximo}T15:00:00.000Z`);
    if (Number.isNaN(proximoEn.getTime())) return { ok: false, error: "La próxima fecha no es válida." };
  }
  return {
    ok: true,
    tipo,
    impresoraId: impresoraId ? impresoraId.toLowerCase() : null,
    componenteId: componenteId ? componenteId.toLowerCase() : null,
    notas: notas || null,
    proximoEn,
  };
}
