"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { safeEqual } from "@/lib/safe-equal";
import { createSession, deleteSession } from "@/lib/session";
import { authConfigured } from "@/lib/session-token";
import { escribirAviso, type Aviso } from "@/lib/aviso";
import { MENSAJE_FOTO_ML, clasificarEnlaceFoto } from "@/lib/mercadolibre";
import { resolverImagenDeEnlace } from "@/lib/mercadolibre-resolver";
import {
  conAviso,
  parseMovimientoForm,
  rutaDeVuelta,
  type MovimientoCampo,
} from "@/lib/movimientos";
import { isUuid, parseComponenteForm, type FieldErrors } from "@/lib/validators";
import { getDb } from "@/db";
import { componentes } from "@/db/schema";
import { PROYECTOS_TAG } from "@/lib/tags";
import { COMPONENTES_TAG } from "@/server/componentes";
import { aplicarMovimiento, MOVIMIENTOS_TAG } from "@/server/movimientos";

export type LoginState = {
  error?: string;
  username?: string;
  tick?: string;
};

export type FormState = {
  formError?: string;
  fieldErrors?: FieldErrors;
  tick?: string;
};

export type DeleteState = {
  error?: string;
  tick?: string;
};

export type MovimientoState = {
  error?: string;
  fieldErrors?: Partial<Record<MovimientoCampo, string>>;
  tick?: string;
};

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return fallo({ error: "Ingresá usuario y contraseña.", username });
  }
  if (!authConfigured()) {
    return fallo({
      error: "El acceso no está configurado. Revisá AUTH_USERNAME, AUTH_PASSWORD y AUTH_SECRET.",
      username,
    });
  }

  const userOk = safeEqual(username, process.env.AUTH_USERNAME ?? "");
  const passOk = safeEqual(password, process.env.AUTH_PASSWORD ?? "");
  if (!userOk || !passOk) {
    return fallo({ error: "Usuario o contraseña incorrectos.", username });
  }

  await createSession(username);
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirigirConAviso("/login", { code: "sesion" });
}

export async function saveComponente(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const foto = clasificarEnlaceFoto(String(formData.get("imagenUrl") ?? ""));
  if (foto.tipo === "publicacion") {
    const imagen = await resolverImagenDeEnlace(foto.url);
    if (!imagen) {
      return fallo({
        fieldErrors: { imagenUrl: MENSAJE_FOTO_ML },
        formError: MENSAJE_FOTO_ML,
      });
    }
    formData.set("imagenUrl", imagen);
  }

  const parsed = parseComponenteForm(formData);
  if (!parsed.ok) {
    return fallo({ fieldErrors: parsed.fieldErrors, formError: "Revisá los campos marcados." });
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
    imagenUrl: parsed.data.imagenUrl,
    datasheetUrl: parsed.data.datasheetUrl,
    encapsulado: parsed.data.encapsulado,
    sku: parsed.data.sku,
    estado: parsed.data.estado,
  };

  try {
    if (id) {
      if (!isUuid(id)) return fallo({ formError: "Ese componente no existe." });
      // El stock de uno que ya existe solo cambia con un movimiento.
      const updated = await getDb()
        .update(componentes)
        .set(datos)
        .where(eq(componentes.id, id))
        .returning({ id: componentes.id });
      if (updated.length === 0) return fallo({ formError: "Ese componente ya no está." });
    } else {
      await getDb().insert(componentes).values({ ...datos, cantidad: parsed.data.cantidad });
    }
  } catch (error) {
    console.error("No se pudo guardar el componente", errorCode(error));
    return fallo({ formError: "No se pudo guardar el componente." });
  }

  updateTag(COMPONENTES_TAG);
  revalidatePath("/componentes");
  redirigirConAviso("/componentes", { code: id ? "actualizado" : "creado" });
}

export async function deleteComponente(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return fallo({ error: "Ese componente no existe." });

  try {
    const deleted = await getDb()
      .delete(componentes)
      .where(eq(componentes.id, id))
      .returning({ id: componentes.id });
    if (deleted.length === 0) return fallo({ error: "Ese componente ya no está." });
  } catch (error) {
    if (errorCode(error) === "23503") {
      return fallo({ error: "No se puede eliminar porque tiene movimientos de stock." });
    }
    console.error("No se pudo eliminar el componente", errorCode(error));
    return fallo({ error: "No se pudo eliminar el componente." });
  }

  updateTag(COMPONENTES_TAG);
  updateTag(PROYECTOS_TAG);
  revalidatePath("/componentes");
  revalidatePath("/proyectos");
  redirigirConAviso("/componentes", { code: "eliminado" });
}

export async function registrarMovimiento(
  _prev: MovimientoState,
  formData: FormData,
): Promise<MovimientoState> {
  await requireUser();
  const parsed = parseMovimientoForm(formData);
  if (!parsed.ok) {
    return fallo({
      fieldErrors: parsed.fieldErrors,
      error: parsed.formError ?? "Revisá los campos marcados.",
    });
  }

  const fallback = `/componentes/${parsed.data.componenteId}/editar`;
  let stock = 0;
  try {
    const result = await aplicarMovimiento(parsed.data);
    if (!result.ok) return fallo({ error: result.error });
    stock = result.posterior;
  } catch (error) {
    console.error("No se pudo registrar el movimiento", errorCode(error) ?? "sin-codigo");
    if (errorCode(error) === "23514") {
      return fallo({ error: "El stock no puede quedar negativo." });
    }
    return fallo({ error: "No se pudo registrar el movimiento." });
  }

  updateTag(COMPONENTES_TAG);
  updateTag(MOVIMIENTOS_TAG);
  revalidatePath("/componentes");
  revalidatePath("/movimientos");
  revalidatePath(fallback);
  redirigirConAviso(rutaDeVuelta(String(formData.get("volver") ?? ""), fallback), {
    code: "movimiento",
    movimiento: parsed.data.tipo,
    stock,
  });
}

function redirigirConAviso(path: string, aviso: Aviso): never {
  const token = escribirAviso(aviso);
  redirect(token ? conAviso(path, token) : path);
}

function fallo<T extends object>(state: T): T & { tick: string } {
  return { ...state, tick: crypto.randomUUID() };
}

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error) return errorCode(error.cause);
  return undefined;
}
