"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso, type Aviso } from "@/lib/aviso";
import { requireUser } from "@/lib/auth";
import { conAviso } from "@/lib/movimientos";
import {
  indiceSugerencia,
  mensajeDeFallo,
  pedidoDesdeFormulario,
  type SugerenciaActionState,
} from "@/lib/sugerencias";
import { COMPONENTES_TAG, PROYECTOS_TAG, SUGERENCIAS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import { crearDesdeSugerencia, generarYGuardar } from "@/server/sugerencias";

export async function pedirSugerencias(
  _prev: SugerenciaActionState,
  formData: FormData,
): Promise<SugerenciaActionState> {
  await requireUser();
  const pedido = pedidoDesdeFormulario(formData);

  try {
    const result = await generarYGuardar(pedido);
    if (!result.ok) return fallo({ error: result.error });
  } catch (error) {
    console.error("No se pudieron pedir sugerencias", resumenError(error));
    return fallo({ error: mensajeDeFallo(error) });
  }

  updateTag(SUGERENCIAS_TAG);
  revalidatePath("/proyectos/sugerencias");
  redirigirConAviso("/proyectos/sugerencias", { code: "sugerencias" });
}

export async function crearProyectoSugerido(
  _prev: SugerenciaActionState,
  formData: FormData,
): Promise<SugerenciaActionState> {
  await requireUser();
  const generacionId = String(formData.get("generacionId") ?? "").trim();
  const indice = indiceSugerencia(String(formData.get("indice") ?? ""));
  if (!isUuid(generacionId) || indice === null) {
    return fallo({ error: "Esa sugerencia no está en la lista." });
  }

  let proyectoId = "";
  try {
    const result = await crearDesdeSugerencia(generacionId, indice);
    if (!result.ok) return fallo({ error: result.error });
    proyectoId = result.id;
  } catch (error) {
    console.error("No se pudo crear el proyecto sugerido", resumenError(error));
    return fallo({ error: "No se pudo crear el proyecto." });
  }

  updateTag(PROYECTOS_TAG);
  updateTag(COMPONENTES_TAG);
  updateTag(SUGERENCIAS_TAG);
  revalidatePath("/proyectos");
  revalidatePath(`/proyectos/${proyectoId}`);
  revalidatePath("/componentes");
  redirigirConAviso(`/proyectos/${proyectoId}`, { code: "proyecto-sugerido" });
}

function redirigirConAviso(path: string, aviso: Aviso): never {
  const token = escribirAviso(aviso);
  redirect(token ? conAviso(path, token) : path);
}

function fallo(state: { error: string }): SugerenciaActionState {
  return { ...state, tick: crypto.randomUUID() };
}

function resumenError(error: unknown): string {
  if (!error || typeof error !== "object") return "desconocido";
  const record = error as { name?: unknown; status?: unknown; code?: unknown };
  const name = typeof record.name === "string" ? record.name : "Error";
  const status = typeof record.status === "number" ? String(record.status) : "";
  const code = typeof record.code === "string" ? record.code : "";
  return [name, status, code].filter(Boolean).join(" ");
}
