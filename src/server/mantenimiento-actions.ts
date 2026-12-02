"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso } from "@/lib/aviso";
import { parseImpresora, parseMantenimiento } from "@/lib/mantenimiento";
import { conAviso } from "@/lib/movimientos";
import { requireUser } from "@/lib/auth";
import { IMPRESION_TAG } from "@/lib/tags";
import { crearImpresora, registrarMantenimiento } from "@/server/mantenimiento";

export type MantenimientoState = { error?: string; tick?: string };

export async function saveImpresora(_prev: MantenimientoState, formData: FormData): Promise<MantenimientoState> {
  await requireUser();
  const parsed = parseImpresora(formData);
  if (!parsed.ok) return fallo(parsed.error);
  const creado = await crearImpresora(parsed);
  if (!creado.ok) return fallo(creado.error);
  invalidar();
  const token = escribirAviso({ code: "impresora-creada" });
  redirect(token ? conAviso("/impresion/mantenimiento", token) : "/impresion/mantenimiento");
}

export async function saveMantenimiento(
  _prev: MantenimientoState,
  formData: FormData,
): Promise<MantenimientoState> {
  await requireUser();
  const parsed = parseMantenimiento(formData);
  if (!parsed.ok) return fallo(parsed.error);
  const creado = await registrarMantenimiento(parsed);
  if (!creado.ok) return fallo(creado.error);
  invalidar();
  const token = escribirAviso({ code: "mantenimiento" });
  redirect(token ? conAviso("/impresion/mantenimiento", token) : "/impresion/mantenimiento");
}

function invalidar() {
  updateTag(IMPRESION_TAG);
  revalidatePath("/impresion");
  revalidatePath("/impresion/mantenimiento");
}

function fallo(error: string): MantenimientoState {
  return { error, tick: crypto.randomUUID() };
}
