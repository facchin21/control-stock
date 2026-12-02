"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso } from "@/lib/aviso";
import { leerLineasConfirmadas, parsePegado, type LineaPreview, type OrigenCompra } from "@/lib/compras";
import { conAviso } from "@/lib/movimientos";
import { requireUser } from "@/lib/auth";
import { COMPONENTES_TAG, COMPRAS_TAG, MOVIMIENTOS_TAG } from "@/lib/tags";
import { confirmarCompra, previsualizarCompra } from "@/server/compras";

export type CompraState = {
  error?: string;
  origen?: OrigenCompra;
  lineas?: LineaPreview[];
  tick?: string;
};

export async function previsualizar(_prev: CompraState, formData: FormData): Promise<CompraState> {
  await requireUser();
  const parsed = parsePegado(String(formData.get("pegado") ?? ""));
  if (!parsed.ok) return { error: parsed.error, tick: crypto.randomUUID() };
  const lineas = await previsualizarCompra(parsed.lineas);
  return { origen: parsed.origen, lineas, tick: crypto.randomUUID() };
}

export async function importarCompra(_prev: CompraState, formData: FormData): Promise<CompraState> {
  await requireUser();
  const origen = formData.get("origen") === "manual" ? "manual" : "mercadolibre";
  const parsed = leerLineasConfirmadas(String(formData.get("lineas") ?? ""));
  if (!parsed.ok) return { error: parsed.error, origen, tick: crypto.randomUUID() };
  const notas = String(formData.get("notas") ?? "").trim().slice(0, 500) || null;
  const resultado = await confirmarCompra({
    origen,
    notas,
    lineas: parsed.lineas,
    forzar: formData.get("forzar") === "on",
  });
  if (!resultado.ok) return { error: resultado.error, origen, lineas: parsed.lineas, tick: crypto.randomUUID() };
  updateTag(COMPRAS_TAG);
  updateTag(COMPONENTES_TAG);
  updateTag(MOVIMIENTOS_TAG);
  revalidatePath("/compras");
  revalidatePath("/componentes");
  revalidatePath("/movimientos");
  revalidatePath("/");
  const token = escribirAviso({ code: "compra-importada" });
  redirect(token ? conAviso("/compras", token) : "/compras");
}
