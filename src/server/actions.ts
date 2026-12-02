"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { safeEqual } from "@/lib/safe-equal";
import { createSession, deleteSession } from "@/lib/session";
import { authConfigured } from "@/lib/session-token";
import {
  conAviso,
  parseMovimientoForm,
  rutaDeVuelta,
  type MovimientoCampo,
} from "@/lib/movimientos";
import { isUuid, parseComponenteForm, type FieldErrors } from "@/lib/validators";
import { getDb } from "@/db";
import { componentes } from "@/db/schema";
import { COMPONENTES_TAG } from "@/server/componentes";
import { aplicarMovimiento, MOVIMIENTOS_TAG } from "@/server/movimientos";

export type LoginState = {
  error?: string;
  username?: string;
};

export type FormState = {
  formError?: string;
  fieldErrors?: FieldErrors;
};

export type DeleteState = {
  error?: string;
};

export type MovimientoState = {
  error?: string;
  fieldErrors?: Partial<Record<MovimientoCampo, string>>;
};

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Ingresá usuario y contraseña.", username };
  }
  if (!authConfigured()) {
    return {
      error: "El acceso no está configurado. Revisá AUTH_USERNAME, AUTH_PASSWORD y AUTH_SECRET.",
      username,
    };
  }

  const userOk = safeEqual(username, process.env.AUTH_USERNAME ?? "");
  const passOk = safeEqual(password, process.env.AUTH_PASSWORD ?? "");
  if (!userOk || !passOk) {
    return { error: "Usuario o contraseña incorrectos.", username };
  }

  await createSession(username);
  redirect("/componentes");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

export async function saveComponente(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = parseComponenteForm(formData);
  if (!parsed.ok) {
    return { fieldErrors: parsed.fieldErrors, formError: "Revisá los campos marcados." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const datos = {
    nombre: parsed.data.nombre,
    categoria: parsed.data.categoria,
    descripcion: parsed.data.descripcion,
    stockMinimo: parsed.data.stockMinimo,
    precioUnitarioArs: parsed.data.precioUnitarioArs,
    vendedor: parsed.data.vendedor,
    url: parsed.data.url,
    estado: parsed.data.estado,
  };

  try {
    if (id) {
      if (!isUuid(id)) return { formError: "Ese componente no existe." };
      // El stock de uno que ya existe solo cambia con un movimiento.
      const updated = await getDb()
        .update(componentes)
        .set(datos)
        .where(eq(componentes.id, id))
        .returning({ id: componentes.id });
      if (updated.length === 0) return { formError: "Ese componente ya no está." };
    } else {
      await getDb().insert(componentes).values({ ...datos, cantidad: parsed.data.cantidad });
    }
  } catch (error) {
    console.error("No se pudo guardar el componente", errorCode(error));
    return { formError: "No se pudo guardar el componente." };
  }

  updateTag(COMPONENTES_TAG);
  revalidatePath("/componentes");
  redirect("/componentes?aviso=guardado");
}

export async function deleteComponente(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return { error: "Ese componente no existe." };

  try {
    const deleted = await getDb()
      .delete(componentes)
      .where(eq(componentes.id, id))
      .returning({ id: componentes.id });
    if (deleted.length === 0) return { error: "Ese componente ya no está." };
  } catch (error) {
    if (errorCode(error) === "23503") {
      return { error: "No se puede eliminar porque tiene movimientos de stock." };
    }
    console.error("No se pudo eliminar el componente", errorCode(error));
    return { error: "No se pudo eliminar el componente." };
  }

  updateTag(COMPONENTES_TAG);
  revalidatePath("/componentes");
  redirect("/componentes?aviso=eliminado");
}

export async function registrarMovimiento(
  _prev: MovimientoState,
  formData: FormData,
): Promise<MovimientoState> {
  await requireUser();
  const parsed = parseMovimientoForm(formData);
  if (!parsed.ok) {
    return {
      fieldErrors: parsed.fieldErrors,
      error: parsed.formError ?? "Revisá los campos marcados.",
    };
  }

  const fallback = `/componentes/${parsed.data.componenteId}/editar`;
  try {
    const result = await aplicarMovimiento(parsed.data);
    if (!result.ok) return { error: result.error };
  } catch (error) {
    console.error("No se pudo registrar el movimiento", errorCode(error) ?? "sin-codigo");
    if (errorCode(error) === "23514") {
      return { error: "El stock no puede quedar negativo." };
    }
    return { error: "No se pudo registrar el movimiento." };
  }

  updateTag(COMPONENTES_TAG);
  updateTag(MOVIMIENTOS_TAG);
  revalidatePath("/componentes");
  revalidatePath("/movimientos");
  revalidatePath(fallback);
  redirect(conAviso(rutaDeVuelta(String(formData.get("volver") ?? ""), fallback), "movimiento"));
}

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error) return errorCode(error.cause);
  return undefined;
}
