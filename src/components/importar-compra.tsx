"use client";

import { useActionState, useMemo, useState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import type { LineaPreview } from "@/lib/compras";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass, textareaClass } from "@/lib/styles";
import { importarCompra, previsualizar, type CompraState } from "@/server/compra-actions";

const initial: CompraState = {};

export function ImportarCompra() {
  const [previo, previa, preparando] = useActionState(previsualizar, initial);
  const [estado, confirmar, guardando] = useActionState(importarCompra, initial);
  useAvisoError(preparando, previo.error, previo.tick);
  useAvisoError(guardando, estado.error, estado.tick);
  const base = estado.lineas ?? previo.lineas ?? [];
  const [lineas, setLineas] = useState<LineaPreview[] | null>(null);
  const [tickVisto, setTickVisto] = useState(previo.tick);
  if (previo.tick !== tickVisto) {
    setTickVisto(previo.tick);
    setLineas(null);
  }
  const visibles = lineas ?? base;
  const json = useMemo(() => JSON.stringify(visibles), [visibles]);

  return (
    <div className="space-y-6">
      <form action={previa} className={`${panelClass} space-y-4`}>
        <div className="space-y-1.5">
          <label htmlFor="pegado" className="block text-sm font-medium">
            Publicaciones, CSV o JSON
          </label>
          <textarea
            id="pegado"
            name="pegado"
            required
            className={textareaClass}
            placeholder={"https://www.mercadolibre.com.ar/...\nhttps://articulo.mercadolibre.com.ar/MLA-...\n\no un CSV con nombre, cantidad, precio y url"}
          />
          <p className="text-xs leading-5 text-muted">
            Hasta 20 líneas. Si Mercado Libre no responde, completás título y precio a mano.
          </p>
        </div>
        <button type="submit" className={primaryButtonClass} disabled={preparando}>
          {preparando ? "Leyendo…" : "Previsualizar"}
        </button>
      </form>

      {visibles.length > 0 ? (
        <form
          action={confirmar}
          className={`${panelClass} space-y-4`}
          onSubmit={() => setLineas(visibles)}
        >
          <input type="hidden" name="origen" value={estado.origen ?? previo.origen ?? "manual"} />
          <input type="hidden" name="lineas" value={json} />
          <ul className="space-y-4">
            {visibles.map((linea, index) => (
              <li key={`${linea.url ?? linea.nombre}-${index}`} className="space-y-3 rounded-2xl border border-line p-3">
                <p className="text-sm font-medium break-words">{linea.nombre || "Sin nombre"}</p>
                {linea.aviso ? <p className="text-sm text-copper">{linea.aviso}</p> : null}
                {linea.componenteId ? (
                  <p className="text-xs text-muted">Coincide con un componente. Se suma al stock.</p>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    Nombre
                    <input
                      value={linea.nombre}
                      onChange={(event) => editar(index, { nombre: event.target.value })}
                      className={fieldClass}
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Cantidad
                    <input
                      inputMode="numeric"
                      value={String(linea.cantidad)}
                      onChange={(event) => editar(index, { cantidad: Number(event.target.value) || 1 })}
                      className={fieldClass}
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Precio unitario
                    <input
                      inputMode="decimal"
                      value={linea.precio ?? ""}
                      onChange={(event) => editar(index, { precio: event.target.value || null })}
                      className={fieldClass}
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Vendedor
                    <input
                      value={linea.vendedor ?? ""}
                      onChange={(event) => editar(index, { vendedor: event.target.value || null })}
                      className={fieldClass}
                    />
                  </label>
                </div>
                {linea.componenteId ? null : (
                  <label className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={linea.modo === "pendiente"}
                      onChange={(event) => editar(index, { modo: event.target.checked ? "pendiente" : "sumar" })}
                      className="mt-0.5 h-4 w-4 accent-accent"
                    />
                    <span>Dejarlo pendiente, sin sumar al stock. Si no, entra como ingreso.</span>
                  </label>
                )}
              </li>
            ))}
          </ul>
          <label className="space-y-1 text-sm">
            Notas
            <input name="notas" className={fieldClass} placeholder="Opcional" />
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="forzar" className="mt-0.5 h-4 w-4 accent-accent" />
            <span>Cargarla aunque ya haya importado este mismo pegado.</span>
          </label>
          <button type="submit" className={secondaryButtonClass} disabled={guardando}>
            {guardando ? "Guardando…" : "Confirmar compra"}
          </button>
        </form>
      ) : null}
    </div>
  );

  function editar(index: number, cambio: Partial<LineaPreview>) {
    const actual = lineas ?? base;
    setLineas(actual.map((linea, i) => (i === index ? { ...linea, ...cambio } : linea)));
  }
}
