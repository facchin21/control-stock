import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { compraItems, compras, componentes, movimientos } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import {
  completarLinea,
  referenciaDeLineas,
  totalCompra,
  type LineaBorrador,
  type LineaPreview,
  type OrigenCompra,
} from "@/lib/compras";
import { calcularMovimiento } from "@/lib/movimientos";
import { resolverFichaDeEnlace } from "@/lib/mercadolibre-resolver";
import { COMPONENTES_TAG, COMPRAS_TAG } from "@/lib/tags";
import { dbErrorInfo } from "@/server/proyectos";

const VIDA = { stale: 30, revalidate: 30, expire: 60 };

export type CompraLista = {
  id: string;
  origen: OrigenCompra;
  totalArs: string | null;
  compradaEn: string;
  notas: string | null;
  lineas: number;
};

export async function listarCompras(): Promise<CompraLista[]> {
  await requireUser();
  return loadCompras();
}

export async function previsualizarCompra(lineas: readonly LineaBorrador[]): Promise<LineaPreview[]> {
  await requireUser();
  const existentes = await loadComponentes();
  const salida: LineaPreview[] = [];
  for (const linea of lineas) {
    const ficha = linea.url ? await resolverFichaDeEnlace(linea.url) : null;
    salida.push(completarLinea(linea, ficha, existentes));
  }
  return salida;
}

export async function confirmarCompra(input: {
  origen: OrigenCompra;
  notas: string | null;
  lineas: LineaPreview[];
  forzar: boolean;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireUser();
  const referencia = input.forzar ? null : referenciaDeLineas(input.lineas);
  try {
    return await getDb().transaction(async (tx) => {
      if (referencia) {
        const [ya] = await tx
          .select({ id: compras.id })
          .from(compras)
          .where(eq(compras.referencia, referencia))
          .limit(1);
        if (ya) return { ok: false as const, error: "Esta compra ya está cargada." };
      }

      const [compra] = await tx
        .insert(compras)
        .values({
          origen: input.origen,
          referencia,
          totalArs: totalCompra(input.lineas),
          notas: input.notas,
        })
        .returning({ id: compras.id });
      if (!compra) return { ok: false as const, error: "No se pudo guardar la compra." };

      for (const linea of input.lineas) {
        const componenteId = await aplicarLinea(tx, linea);
        if (!componenteId.ok) return componenteId;
        await tx.insert(compraItems).values({
          compraId: compra.id,
          componenteId: componenteId.id,
          nombreRaw: linea.nombre,
          cantidad: linea.cantidad,
          precioUnitarioArs: linea.precio,
          url: linea.url,
          imagenUrl: linea.imagenUrl,
          vendedor: linea.vendedor,
        });
      }
      return { ok: true as const, id: compra.id };
    });
  } catch (error) {
    if (dbErrorInfo(error).code === "23505") {
      return { ok: false, error: "Esta compra ya está cargada." };
    }
    console.error("No se pudo importar la compra", error instanceof Error ? error.name : "error");
    return { ok: false, error: "No se pudo importar la compra. Probá de nuevo." };
  }
}

async function aplicarLinea(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  linea: LineaPreview,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (linea.componenteId) {
    const [row] = await tx
      .select({
        id: componentes.id,
        cantidad: componentes.cantidad,
        estado: componentes.estado,
        precioUnitarioArs: componentes.precioUnitarioArs,
        url: componentes.url,
        imagenUrl: componentes.imagenUrl,
        vendedor: componentes.vendedor,
      })
      .from(componentes)
      .where(eq(componentes.id, linea.componenteId))
      .limit(1)
      .for("update");
    if (!row) return { ok: false, error: `«${linea.nombre}» ya no está en el stock.` };
    if (row.estado === "descartado") {
      return { ok: false, error: `«${linea.nombre}» está descartado.` };
    }
    const calculo = calcularMovimiento({
      tipo: "entrada",
      modoAjuste: "absoluto",
      cantidad: linea.cantidad,
      cantidadActual: row.cantidad,
      estado: row.estado,
    });
    if (!calculo.ok) return calculo;
    await tx
      .update(componentes)
      .set({
        cantidad: calculo.cantidadPosterior,
        estado: calculo.estado,
        precioUnitarioArs: linea.precio ?? row.precioUnitarioArs,
        url: linea.url ?? row.url,
        imagenUrl: linea.imagenUrl ?? row.imagenUrl,
        vendedor: linea.vendedor ?? row.vendedor,
      })
      .where(eq(componentes.id, row.id));
    await tx.insert(movimientos).values({
      componenteId: row.id,
      tipo: "entrada",
      cantidad: calculo.cantidad,
      cantidadAnterior: calculo.cantidadAnterior,
      cantidadPosterior: calculo.cantidadPosterior,
      nota: "Compra importada",
    });
    return { ok: true, id: row.id };
  }

  const [creado] = await tx
    .insert(componentes)
    .values({
      nombre: linea.nombre,
      categoria: "modulo",
      cantidad: linea.modo === "pendiente" ? 0 : linea.cantidad,
      precioUnitarioArs: linea.precio,
      vendedor: linea.vendedor,
      url: linea.url,
      imagenUrl: linea.imagenUrl,
      estado: linea.modo === "pendiente" ? "pendiente" : "en_stock",
    })
    .returning({ id: componentes.id });
  if (!creado) return { ok: false, error: "No se pudo crear un componente." };
  if (linea.modo !== "pendiente") {
    await tx.insert(movimientos).values({
      componenteId: creado.id,
      tipo: "entrada",
      cantidad: linea.cantidad,
      cantidadAnterior: 0,
      cantidadPosterior: linea.cantidad,
      nota: "Compra importada",
    });
  }
  return { ok: true, id: creado.id };
}

async function loadCompras(): Promise<CompraLista[]> {
  "use cache: private";
  cacheTag(COMPRAS_TAG);
  cacheLife(VIDA);
  const filas = await getDb()
    .select({
      id: compras.id,
      origen: compras.origen,
      totalArs: compras.totalArs,
      compradaEn: compras.compradaEn,
      notas: compras.notas,
    })
    .from(compras)
    .orderBy(desc(compras.compradaEn))
    .limit(30);
  const conteos = new Map<string, number>();
  const todas = await getDb().select({ compraId: compraItems.compraId }).from(compraItems);
  for (const item of todas) conteos.set(item.compraId, (conteos.get(item.compraId) ?? 0) + 1);
  return filas.map((fila) => ({
    id: fila.id,
    origen: fila.origen === "manual" ? "manual" : "mercadolibre",
    totalArs: fila.totalArs,
    compradaEn: fila.compradaEn.toISOString(),
    notas: fila.notas,
    lineas: conteos.get(fila.id) ?? 0,
  }));
}

async function loadComponentes() {
  "use cache: private";
  cacheTag(COMPONENTES_TAG);
  cacheLife(VIDA);
  return getDb()
    .select({ id: componentes.id, nombre: componentes.nombre, url: componentes.url })
    .from(componentes)
    .orderBy(asc(componentes.nombre));
}
