"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso } from "@/lib/aviso";
import { conAviso } from "@/lib/movimientos";
import { requireUser } from "@/lib/auth";
import { ALMACENES_TAG, COMPONENTES_TAG, MOVIMIENTOS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import { guardarConteoComponente, guardarConteoLugares } from "@/server/conteo";

export type ConteoState = { error?: string; tick?: string };

export async function contarAlmacen(_prev: ConteoState, formData: FormData): Promise<ConteoState> {
  await requireUser();
  const almacenId = String(formData.get("almacenId") ?? "");
  if (!isUuid(almacenId)) return fallo("Ese almacén no está.");
  const lineas: { componenteId: string; compartimentoId: string; cantidad: number }[] = [];
  const crudo = String(formData.get("lineas") ?? "");
  for (const fila of crudo.split("\n")) {
    const [compartimentoId, componenteId, cantidadRaw] = fila.split("|");
    if (!compartimentoId || !componenteId) continue;
    if (!/^\d+$/.test(cantidadRaw ?? "")) return fallo("La cantidad tiene que ser un entero de 0 o más.");
    lineas.push({
      compartimentoId,
      componenteId,
      cantidad: Number(cantidadRaw),
    });
  }
  const resultado = await guardarConteoLugares(lineas);
  if (!resultado.ok) return fallo(resultado.error);
  invalidar();
  revalidatePath(`/almacenes/${almacenId}`);
  const token = escribirAviso({ code: "conteo" });
  redirect(token ? conAviso(`/almacenes/${almacenId}`, token) : `/almacenes/${almacenId}`);
}

export async function contarComponente(_prev: ConteoState, formData: FormData): Promise<ConteoState> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  const raw = String(formData.get("cantidad") ?? "").trim();
  if (!/^\d+$/.test(raw)) return fallo("La cantidad tiene que ser un entero de 0 o más.");
  const resultado = await guardarConteoComponente(id, Number(raw));
  if (!resultado.ok) return fallo(resultado.error);
  invalidar();
  revalidatePath(`/componentes/${id}`);
  const token = escribirAviso({ code: "conteo" });
  redirect(token ? conAviso(`/componentes/${id}`, token) : `/componentes/${id}`);
}

function invalidar() {
  updateTag(COMPONENTES_TAG);
  updateTag(MOVIMIENTOS_TAG);
  updateTag(ALMACENES_TAG);
  revalidatePath("/componentes");
  revalidatePath("/almacenes");
  revalidatePath("/movimientos");
}

function fallo(error: string): ConteoState {
  return { error, tick: crypto.randomUUID() };
}
