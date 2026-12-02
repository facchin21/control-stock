"use server";

import { requireUser } from "@/lib/auth";
import { MENSAJE_FOTO_ML, parsePublicacionMl } from "@/lib/mercadolibre";
import { resolverImagenDeEnlace } from "@/lib/mercadolibre-resolver";

export async function buscarFotoPublicacion(
  url: string,
): Promise<{ ok: true; imagenUrl: string } | { ok: false; mensaje: string }> {
  await requireUser();
  if (!parsePublicacionMl(url)) {
    return { ok: false, mensaje: "Ese enlace no es una publicación de Mercado Libre." };
  }
  const imagenUrl = await resolverImagenDeEnlace(url);
  if (!imagenUrl) {
    return {
      ok: false,
      mensaje: MENSAJE_FOTO_ML,
    };
  }
  return { ok: true, imagenUrl };
}
