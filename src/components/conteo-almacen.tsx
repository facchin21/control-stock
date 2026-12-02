"use client";

import { useActionState, useState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import { fieldClass, panelClass, primaryButtonClass } from "@/lib/styles";
import { contarAlmacen, type ConteoState } from "@/server/conteo-actions";

const initial: ConteoState = {};

export type LineaConteoVisible = {
  compartimentoId: string;
  componenteId: string;
  codigo: string;
  nombre: string;
  esperado: number;
};

export function ConteoAlmacen({
  almacenId,
  lineas,
}: {
  almacenId: string;
  lineas: LineaConteoVisible[];
}) {
  const [state, action, pending] = useActionState(contarAlmacen, initial);
  useAvisoError(pending, state.error, state.tick);
  const [marcadas, setMarcadas] = useState<Record<string, string>>({});

  function clave(linea: LineaConteoVisible) {
    return `${linea.compartimentoId}|${linea.componenteId}`;
  }

  const payload = Object.entries(marcadas)
    .map(([id, cantidad]) => {
      const [compartimentoId, componenteId] = id.split("|");
      return `${compartimentoId}|${componenteId}|${cantidad}`;
    })
    .join("\n");
  const contadas = Object.keys(marcadas).length;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="almacenId" value={almacenId} />
      <input type="hidden" name="lineas" value={payload} />
      {lineas.length === 0 ? (
        <p className="text-sm text-muted">Este almacén no tiene componentes para contar.</p>
      ) : (
        <ul className="space-y-3">
          {lineas.map((linea) => {
            const id = clave(linea);
            const activa = id in marcadas;
            return (
              <li key={id} className={`${panelClass} space-y-3`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium break-words">{linea.nombre}</p>
                  <p className="font-mono text-sm text-muted">{linea.codigo}</p>
                </div>
                <p className="text-sm text-muted">Debería haber {linea.esperado}.</p>
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={activa}
                    onChange={(event) => {
                      setMarcadas((actual) => {
                        const next = { ...actual };
                        if (event.target.checked) next[id] = String(linea.esperado);
                        else delete next[id];
                        return next;
                      });
                    }}
                    className="h-4 w-4 accent-accent"
                  />
                  Contado
                </label>
                {activa ? (
                  <label className="block space-y-1 text-sm">
                    Hay
                    <input
                      inputMode="numeric"
                      value={marcadas[id] ?? ""}
                      onChange={(event) =>
                        setMarcadas((actual) => ({ ...actual, [id]: event.target.value.replace(/\D/g, "") }))
                      }
                      className={`${fieldClass} font-mono`}
                    />
                  </label>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm text-muted">
        {contadas === 0 ? "Nada marcado." : `${contadas} marcada${contadas === 1 ? "" : "s"}. Lo que no marques no se toca.`}
      </p>
      <button type="submit" className={primaryButtonClass} disabled={pending || contadas === 0}>
        {pending ? "Guardando…" : "Guardar conteo"}
      </button>
    </form>
  );
}
