"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { escribirAviso, type Aviso } from "@/lib/aviso";
import {
  codigoAvisoUbicacion,
  hrefAlmacen,
  parseAlmacenForm,
  parseAsignacion,
  parseEtiquetas,
  parseLineasUbicacion,
  parseMovimientoUbicacion,
  type AlmacenFormState,
  type DeleteAlmacenState,
  type UbicacionState,
} from "@/lib/almacenes";
import { requireUser } from "@/lib/auth";
import { conAviso } from "@/lib/movimientos";
import { ALMACENES_TAG, COMPONENTES_TAG } from "@/lib/tags";
import { isUuid } from "@/lib/validators";
import {
  actualizarAlmacen,
  crearAlmacen,
  eliminarAlmacen,
  fijarEnCompartimento,
  guardarUbicaciones,
  lugarDeCompartimento,
  moverEntreCompartimentos,
  numerosDeAlmacen,
} from "@/server/almacenes";

export async function saveAlmacen(
  _prev: AlmacenFormState,
  formData: FormData,
): Promise<AlmacenFormState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  const modo = id ? "editar" : "crear";
  if (id && !isUuid(id)) return fallo({ formError: "Ese almacén no existe." });

  const parsed = parseAlmacenForm(formData, modo);
  if (!parsed.ok) {
    return fallo({ fieldErrors: parsed.fieldErrors, formError: "Revisá los campos marcados." });
  }

  if (!id) {
    const creado = await crearAlmacen(parsed.data, parsed.compartimentos);
    if (!creado.ok) return fallo({ formError: creado.error });
    invalidar();
    redirigirConAviso(`/almacenes/${creado.id}`, { code: "almacen-creado" });
  }

  const numeros = await numerosDeAlmacen(id);
  if (!numeros) return fallo({ formError: "Ese almacén ya no está." });
  const etiquetas = parseEtiquetas(formData, numeros);
  if (!etiquetas.ok) return fallo({ formError: etiquetas.error });

  const guardado = await actualizarAlmacen(id, parsed.data, etiquetas.etiquetas, parsed.agregar);
  if (!guardado.ok) return fallo({ formError: guardado.error });

  invalidar();
  revalidatePath(`/almacenes/${id}`);
  revalidatePath(`/almacenes/${id}/etiqueta`);
  redirigirConAviso(`/almacenes/${id}`, { code: "almacen-actualizado" });
}

export async function deleteAlmacen(
  _prev: DeleteAlmacenState,
  formData: FormData,
): Promise<DeleteAlmacenState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return fallo({ error: "Ese almacén no existe." });

  const resultado = await eliminarAlmacen(id);
  if (!resultado.ok) return fallo({ error: resultado.error });

  invalidar();
  redirigirConAviso("/almacenes", { code: "almacen-eliminado" });
}

export async function guardarUbicacionesComponente(
  _prev: UbicacionState,
  formData: FormData,
): Promise<UbicacionState> {
  await requireUser();
  const componenteId = String(formData.get("componenteId") ?? "").trim();
  if (!isUuid(componenteId)) return fallo({ error: "Ese componente no existe." });

  const parsed = parseLineasUbicacion(formData);
  if (!parsed.ok) return fallo({ error: parsed.error });

  const resultado = await guardarUbicaciones(componenteId, parsed.lineas);
  if (!resultado.ok) return fallo({ error: resultado.error });

  invalidar();
  revalidatePath(`/componentes/${componenteId}`);
  redirigirConAviso(`/componentes/${componenteId}`, { code: codigoAvisoUbicacion(resultado.balance) });
}

export async function asignarUbicacion(
  _prev: UbicacionState,
  formData: FormData,
): Promise<UbicacionState> {
  await requireUser();
  const parsed = parseAsignacion(formData);
  if (!parsed.ok) return fallo({ error: parsed.error });

  const resultado = await fijarEnCompartimento(
    parsed.componenteId,
    parsed.compartimentoId,
    parsed.cantidad,
  );
  if (!resultado.ok) return fallo({ error: resultado.error });

  const lugar = await lugarDeCompartimento(parsed.compartimentoId);
  const href =
    String(formData.get("destino") ?? "") === "ficha" || !lugar
      ? `/componentes/${parsed.componenteId}`
      : hrefAlmacen(lugar.almacenId, lugar.numero);
  invalidar();
  revalidatePath(href);
  revalidatePath(`/componentes/${parsed.componenteId}`);
  redirigirConAviso(href, { code: codigoAvisoUbicacion(resultado.balance) });
}

export async function moverUbicacion(
  _prev: UbicacionState,
  formData: FormData,
): Promise<UbicacionState> {
  await requireUser();
  const parsed = parseMovimientoUbicacion(formData);
  if (!parsed.ok) return fallo({ error: parsed.error });

  const resultado = await moverEntreCompartimentos(
    parsed.componenteId,
    parsed.origenId,
    parsed.destinoId,
    parsed.cantidad,
  );
  if (!resultado.ok) return fallo({ error: resultado.error });

  const lugar = await lugarDeCompartimento(parsed.destinoId);
  const href = lugar
    ? hrefAlmacen(lugar.almacenId, lugar.numero)
    : `/componentes/${parsed.componenteId}`;
  invalidar();
  revalidatePath(href);
  revalidatePath(`/componentes/${parsed.componenteId}`);
  redirigirConAviso(href, { code: codigoAvisoUbicacion(resultado.balance) });
}

function invalidar() {
  updateTag(ALMACENES_TAG);
  updateTag(COMPONENTES_TAG);
  revalidatePath("/almacenes");
  revalidatePath("/componentes");
}

function redirigirConAviso(path: string, aviso: Aviso): never {
  const token = escribirAviso(aviso);
  redirect(token ? conAviso(path, token) : path);
}

function fallo<T extends object>(state: T): T & { tick: string } {
  return { ...state, tick: crypto.randomUUID() };
}
