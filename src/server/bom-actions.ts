"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso } from "@/lib/aviso";
import { validarImportacion } from "@/lib/bom";
import { requireUser } from "@/lib/auth";
import { conAviso } from "@/lib/movimientos";
import { COMPONENTES_TAG, PROYECTOS_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import { importarFilasBom } from "@/server/bom";

export type BomState = {
  error?: string;
  tick?: string;
};

export async function importarBom(_prev: BomState, formData: FormData): Promise<BomState> {
  await requireUser();
  const proyectoId = String(formData.get("proyectoId") ?? "");
  if (!isUuid(proyectoId)) return fallo("Ese proyecto no está.");

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("filas") ?? ""));
  } catch {
    return fallo("La lista no se puede leer.");
  }
  const parsed = validarImportacion(raw);
  if (!parsed.ok) return fallo(parsed.error);

  const resultado = await importarFilasBom({ proyectoId, filas: parsed.filas });
  if (!resultado.ok) return fallo(resultado.error);

  updateTag(PROYECTOS_TAG);
  updateTag(COMPONENTES_TAG);
  const aviso = escribirAviso({ code: "bom" });
  redirect(aviso ? conAviso(`/proyectos/${proyectoId}`, aviso) : `/proyectos/${proyectoId}`);
}

function fallo(error: string): BomState {
  return { error, tick: crypto.randomUUID() };
}
