"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso, type Aviso } from "@/lib/aviso";
import {
  parseBobinaForm,
  parseCierreForm,
  parseTrabajoForm,
  type ImpresionFormState,
} from "@/lib/impresion";
import { conAviso } from "@/lib/movimientos";
import { requireUser } from "@/lib/auth";
import { COMPONENTES_TAG, IMPRESION_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import {
  actualizarBobina,
  avanzarTrabajo,
  cerrarTrabajo,
  crearBobina,
  crearTrabajo,
  eliminarBobina,
  eliminarTrabajo,
} from "@/server/impresion";

export async function saveBobina(
  _prev: ImpresionFormState,
  formData: FormData,
): Promise<ImpresionFormState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (id && !isUuid(id)) return fallo({ formError: "Esa bobina no está." });
  const parsed = parseBobinaForm(formData);
  if (!parsed.ok) return fallo({ fieldErrors: parsed.fieldErrors, formError: "Revisá los campos marcados." });

  if (!id) {
    const creado = await crearBobina(parsed.data);
    if (!creado.ok) return fallo({ formError: creado.error });
    invalidar();
    redirigirConAviso(`/impresion/bobinas/${creado.id}`, { code: "bobina-creada" });
  }

  const guardado = await actualizarBobina(id, parsed.data);
  if (!guardado.ok) return fallo({ formError: guardado.error });
  invalidar();
  redirigirConAviso(`/impresion/bobinas/${id}`, { code: "bobina-actualizada" });
}

export async function deleteBobina(
  _prev: ImpresionFormState,
  formData: FormData,
): Promise<ImpresionFormState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return fallo({ formError: "Esa bobina no está." });
  const resultado = await eliminarBobina(id);
  if (!resultado.ok) return fallo({ formError: resultado.error });
  invalidar();
  redirigirConAviso("/impresion", { code: "bobina-eliminada" });
}

export async function saveTrabajo(
  _prev: ImpresionFormState,
  formData: FormData,
): Promise<ImpresionFormState> {
  await requireUser();
  const parsed = parseTrabajoForm(formData);
  if (!parsed.ok) return fallo({ fieldErrors: parsed.fieldErrors, formError: "Revisá los campos marcados." });
  const creado = await crearTrabajo(parsed.data);
  if (!creado.ok) return fallo({ formError: creado.error });
  invalidar();
  redirigirConAviso(`/impresion/trabajos/${creado.id}`, { code: "trabajo-creado" });
}

export async function moverTrabajo(
  _prev: ImpresionFormState,
  formData: FormData,
): Promise<ImpresionFormState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  const estado = String(formData.get("estado") ?? "");
  if (!isUuid(id) || (estado !== "en_cola" && estado !== "imprimiendo")) {
    return fallo({ formError: "Ese trabajo no está." });
  }
  const resultado = await avanzarTrabajo(id, estado);
  if (!resultado.ok) return fallo({ formError: resultado.error });
  invalidar();
  redirigirConAviso(`/impresion/trabajos/${id}`, {
    code: estado === "imprimiendo" ? "trabajo-imprimiendo" : "trabajo-cola",
  });
}

export async function deleteTrabajo(
  _prev: ImpresionFormState,
  formData: FormData,
): Promise<ImpresionFormState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return fallo({ formError: "Ese trabajo no está." });
  const resultado = await eliminarTrabajo(id);
  if (!resultado.ok) return fallo({ formError: resultado.error });
  invalidar();
  redirigirConAviso("/impresion", { code: "trabajo-eliminado" });
}

export async function finishTrabajo(
  _prev: ImpresionFormState,
  formData: FormData,
): Promise<ImpresionFormState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return fallo({ formError: "Ese trabajo no está." });
  const parsed = parseCierreForm(formData);
  if (!parsed.ok) return fallo({ formError: parsed.error });
  const resultado = await cerrarTrabajo(id, parsed.data);
  if (!resultado.ok) return fallo({ formError: resultado.error });
  invalidar();
  if (resultado.componenteId) updateTag(COMPONENTES_TAG);
  updateTag(MOVIMIENTOS_TAG);
  revalidatePath("/componentes");
  revalidatePath("/movimientos");
  redirigirConAviso(`/impresion/trabajos/${id}`, {
    code:
      parsed.data.estado === "fallido"
        ? "trabajo-fallido"
        : resultado.componenteId
          ? "trabajo-listo-stock"
          : "trabajo-listo",
  });
}

function invalidar() {
  updateTag(IMPRESION_TAG);
  updateTag(PROYECTOS_TAG);
  revalidatePath("/impresion");
}

function redirigirConAviso(path: string, aviso: Aviso): never {
  const token = escribirAviso(aviso);
  redirect(token ? conAviso(path, token) : path);
}

function fallo(state: ImpresionFormState): ImpresionFormState {
  return { ...state, tick: crypto.randomUUID() };
}
