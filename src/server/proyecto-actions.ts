"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { proyectos } from "@/db/schema";
import { escribirAviso, type Aviso } from "@/lib/aviso";
import { requireUser } from "@/lib/auth";
import { conAviso } from "@/lib/movimientos";
import {
  parseCantidadPositiva,
  parseProyectoForm,
  type ArmarState,
  type DeleteProyectoState,
  type LineaState,
  type ProyectoFormState,
} from "@/lib/proyectos";
import { COMPONENTES_TAG, MOVIMIENTOS_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import {
  actualizarPlan,
  agregarLinea,
  borrarProyecto,
  ConsumoIncompleto,
  dbErrorInfo,
  descontarProyecto,
  devolverAlStock,
  quitarLinea,
} from "@/server/proyectos";

export async function saveProyecto(
  _prev: ProyectoFormState,
  formData: FormData,
): Promise<ProyectoFormState> {
  await requireUser();
  const parsed = parseProyectoForm(formData);
  if (!parsed.ok) {
    return fallo({ fieldErrors: parsed.fieldErrors, formError: "Revisá los campos marcados." });
  }

  const id = String(formData.get("id") ?? "").trim();
  let proyectoId = id;

  try {
    if (id) {
      if (!isUuid(id)) return fallo({ formError: "Ese proyecto no existe." });
      const updated = await getDb()
        .update(proyectos)
        .set(parsed.data)
        .where(eq(proyectos.id, id))
        .returning({ id: proyectos.id });
      if (updated.length === 0) return fallo({ formError: "Ese proyecto ya no está." });
    } else {
      const [created] = await getDb()
        .insert(proyectos)
        .values(parsed.data)
        .returning({ id: proyectos.id });
      if (!created) return fallo({ formError: "No se pudo crear el proyecto." });
      proyectoId = created.id;
    }
  } catch (error) {
    const info = dbErrorInfo(error);
    if (info.code === "23505") {
      return fallo({
        fieldErrors: { nombre: "Ya hay un proyecto con ese nombre." },
        formError: "Revisá los campos marcados.",
      });
    }
    console.error("No se pudo guardar el proyecto", info.code ?? "sin-codigo");
    return fallo({ formError: "No se pudo guardar el proyecto." });
  }

  updateTag(PROYECTOS_TAG);
  updateTag(COMPONENTES_TAG);
  revalidatePath("/proyectos");
  revalidatePath(`/proyectos/${proyectoId}`);
  revalidatePath("/componentes");
  redirigirConAviso(`/proyectos/${proyectoId}`, {
    code: id ? "proyecto-actualizado" : "proyecto-creado",
  });
}

export async function deleteProyecto(
  _prev: DeleteProyectoState,
  formData: FormData,
): Promise<DeleteProyectoState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return fallo({ error: "Ese proyecto no existe." });

  try {
    const result = await borrarProyecto(id);
    if (!result.ok) return fallo({ error: result.error });
  } catch (error) {
    console.error("No se pudo eliminar el proyecto", dbErrorInfo(error).code ?? "sin-codigo");
    return fallo({ error: "No se pudo eliminar el proyecto." });
  }

  updateTag(PROYECTOS_TAG);
  updateTag(COMPONENTES_TAG);
  updateTag(MOVIMIENTOS_TAG);
  revalidatePath("/proyectos");
  revalidatePath("/componentes");
  revalidatePath("/movimientos");
  redirigirConAviso("/proyectos", { code: "proyecto-eliminado" });
}

export async function agregarComponente(
  _prev: LineaState,
  formData: FormData,
): Promise<LineaState> {
  await requireUser();
  const proyectoId = String(formData.get("proyectoId") ?? "").trim();
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  if (!isUuid(proyectoId) || !isUuid(componenteId)) {
    return fallo({ error: "No se pudo agregar el componente." });
  }
  const cantidad = parseCantidadPositiva(String(formData.get("cantidad") ?? ""));
  if (!cantidad.ok) return fallo({ error: cantidad.error });

  try {
    const result = await agregarLinea({ proyectoId, componenteId, cantidad: cantidad.value });
    if (!result.ok) return fallo({ error: result.error });
  } catch (error) {
    console.error("No se pudo agregar la línea", dbErrorInfo(error).code ?? "sin-codigo");
    return fallo({ error: "No se pudo agregar el componente." });
  }

  invalidarPlan(proyectoId);
  redirigirConAviso(`/proyectos/${proyectoId}`, { code: "linea" });
}

export async function guardarCantidad(
  _prev: LineaState,
  formData: FormData,
): Promise<LineaState> {
  await requireUser();
  const proyectoId = String(formData.get("proyectoId") ?? "").trim();
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  if (!isUuid(proyectoId) || !isUuid(componenteId)) {
    return fallo({ error: "No se pudo guardar la cantidad." });
  }
  const cantidad = parseCantidadPositiva(String(formData.get("cantidad") ?? ""));
  if (!cantidad.ok) return fallo({ error: cantidad.error });

  try {
    const result = await actualizarPlan({ proyectoId, componenteId, cantidad: cantidad.value });
    if (!result.ok) return fallo({ error: result.error });
  } catch (error) {
    console.error("No se pudo actualizar el plan", dbErrorInfo(error).code ?? "sin-codigo");
    return fallo({ error: "No se pudo guardar la cantidad." });
  }

  invalidarPlan(proyectoId);
  redirigirConAviso(`/proyectos/${proyectoId}`, { code: "plan" });
}

export async function quitarComponente(
  _prev: LineaState,
  formData: FormData,
): Promise<LineaState> {
  await requireUser();
  const proyectoId = String(formData.get("proyectoId") ?? "").trim();
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  if (!isUuid(proyectoId) || !isUuid(componenteId)) {
    return fallo({ error: "No se pudo quitar el componente." });
  }

  try {
    const result = await quitarLinea({ proyectoId, componenteId });
    if (!result.ok) return fallo({ error: result.error });
  } catch (error) {
    console.error("No se pudo quitar la línea", dbErrorInfo(error).code ?? "sin-codigo");
    return fallo({ error: "No se pudo quitar el componente." });
  }

  invalidarPlan(proyectoId);
  redirigirConAviso(`/proyectos/${proyectoId}`, { code: "linea-quitada" });
}

export async function armarProyecto(_prev: ArmarState, formData: FormData): Promise<ArmarState> {
  await requireUser();
  const proyectoId = String(formData.get("proyectoId") ?? "").trim();
  if (!isUuid(proyectoId)) return fallo({ error: "Ese proyecto no existe." });

  try {
    const result = await descontarProyecto(proyectoId);
    if (!result.ok) return fallo({ error: result.error, faltan: result.faltan });
  } catch (error) {
    if (error instanceof ConsumoIncompleto) {
      return fallo({ error: error.message, faltan: error.faltan });
    }
    const code = dbErrorInfo(error).code;
    console.error("No se pudo armar el proyecto", code ?? "sin-codigo");
    if (code === "23514") return fallo({ error: "El stock no puede quedar negativo." });
    return fallo({ error: "No se pudo descontar el stock." });
  }

  invalidarStock(proyectoId);
  redirigirConAviso(`/proyectos/${proyectoId}`, { code: "descontado" });
}

export async function devolverComponente(
  _prev: LineaState,
  formData: FormData,
): Promise<LineaState> {
  await requireUser();
  const proyectoId = String(formData.get("proyectoId") ?? "").trim();
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  if (!isUuid(proyectoId) || !isUuid(componenteId)) {
    return fallo({ error: "No se pudo devolver el componente." });
  }
  const cantidad = parseCantidadPositiva(String(formData.get("cantidad") ?? ""));
  if (!cantidad.ok) return fallo({ error: cantidad.error });

  try {
    const result = await devolverAlStock({ proyectoId, componenteId, cantidad: cantidad.value });
    if (!result.ok) return fallo({ error: result.error });
  } catch (error) {
    const code = dbErrorInfo(error).code;
    console.error("No se pudo devolver stock", code ?? "sin-codigo");
    if (code === "23514") return fallo({ error: "El stock no puede quedar negativo." });
    return fallo({ error: "No se pudo devolver el componente." });
  }

  invalidarStock(proyectoId);
  redirigirConAviso(`/proyectos/${proyectoId}`, { code: "devuelto" });
}

function redirigirConAviso(path: string, aviso: Aviso): never {
  const token = escribirAviso(aviso);
  redirect(token ? conAviso(path, token) : path);
}

function fallo<T extends object>(state: T): T & { tick: string } {
  return { ...state, tick: crypto.randomUUID() };
}

function invalidarPlan(proyectoId: string) {
  updateTag(PROYECTOS_TAG);
  updateTag(COMPONENTES_TAG);
  revalidatePath("/proyectos");
  revalidatePath(`/proyectos/${proyectoId}`);
  revalidatePath("/componentes");
}

function invalidarStock(proyectoId: string) {
  invalidarPlan(proyectoId);
  updateTag(MOVIMIENTOS_TAG);
  revalidatePath("/movimientos");
}
