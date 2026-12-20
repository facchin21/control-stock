"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { useAvisoError } from "@/components/use-aviso-error";
import { alcanzaStock, coincidir, parsearBom, type FilaBom, type PiezaBom } from "@/lib/bom";
import { formatCantidad } from "@/lib/format";
import { fieldClass, primaryButtonClass, secondaryButtonClass, selectClass, textareaClass } from "@/lib/styles";
import { importarBom, type BomState } from "@/server/bom-actions";

const inicial: BomState = {};
const TOPE_ARCHIVO = 100_000;

type Accion = "asignar" | "crear" | "omitir";

type Vista = {
  fila: FilaBom;
  pieza: { id: string; nombre: string; cantidad: number } | null;
  accion: Accion;
};

export function ImportarBom({ proyectoId, catalogo }: { proyectoId: string; catalogo: PiezaBom[] }) {
  const [state, formAction, pending] = useActionState(importarBom, inicial);
  useAvisoError(pending, state.error, state.tick);
  const [texto, setTexto] = useState("");
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [vistas, setVistas] = useState<Vista[] | null>(null);

  const payload = useMemo(() => {
    if (!vistas) return "[]";
    return JSON.stringify(
      vistas.map((vista) => ({
        nombre: vista.fila.nombre,
        cantidad: vista.fila.cantidad,
        categoria: vista.fila.categoria,
        notas: vista.fila.notas,
        url: vista.fila.url,
        componenteId: vista.accion === "asignar" ? (vista.pieza?.id ?? "") : "",
        accion: vista.accion,
      })),
    );
  }, [vistas]);

  function previsualizar(origen: string) {
    const parsed = parsearBom(origen);
    if (!parsed.ok) {
      setVistas(null);
      setErrorLocal(parsed.error);
      return;
    }
    setErrorLocal(null);
    setVistas(
      parsed.filas.map((fila) => {
        const pieza = coincidir(fila, catalogo);
        return { fila, pieza, accion: pieza ? "asignar" : "crear" };
      }),
    );
  }

  function onArchivo(event: ChangeEvent<HTMLInputElement>) {
    const archivo = event.target.files?.[0];
    event.target.value = "";
    if (!archivo) return;
    if (archivo.size > TOPE_ARCHIVO) {
      setErrorLocal("El archivo es demasiado grande.");
      setVistas(null);
      return;
    }
    const lector = new FileReader();
    lector.onload = () => {
      const leido = typeof lector.result === "string" ? lector.result : "";
      setTexto(leido);
      previsualizar(leido);
    };
    lector.readAsText(archivo);
  }

  const sinStock = (vistas ?? []).filter(
    (vista) => vista.accion !== "omitir" && !alcanzaStock(vista.fila.cantidad, vista.pieza?.cantidad ?? 0),
  );

  return (
    <form action={formAction} className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-card">
      <input type="hidden" name="proyectoId" value={proyectoId} />
      <input type="hidden" name="filas" value={payload} />
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Importar lista</h2>
        <p className="text-sm leading-6 text-muted">
          Pegá un CSV o subilo. Sirve una planilla genérica o la de KiCad (columna Value y Qty). No descuenta stock.
        </p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="bom-texto" className="block text-sm font-medium">
          Lista
        </label>
        <textarea
          id="bom-texto"
          value={texto}
          onChange={(event) => setTexto(event.target.value)}
          placeholder={"nombre,cantidad\nESP32,1"}
          className={textareaClass}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={() => previsualizar(texto)}>
          Previsualizar
        </button>
        <label className={`${secondaryButtonClass} w-full cursor-pointer sm:w-auto`}>
          Subir CSV
          <input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={onArchivo} />
        </label>
      </div>
      {errorLocal ? <p className="text-sm text-danger-text">{errorLocal}</p> : null}
      {vistas && vistas.length > 0 ? (
        <div className="space-y-3">
          <ul className="space-y-2">
            {vistas.map((vista, indice) => {
              const cubre = vista.accion !== "omitir" && alcanzaStock(vista.fila.cantidad, vista.pieza?.cantidad ?? 0);
              return (
                <li key={`${vista.fila.nombre}-${indice}`} className="space-y-2 rounded-2xl border border-line px-3 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-medium">{vista.fila.nombre}</p>
                    <span className="font-mono text-sm tabular-nums">{formatCantidad(vista.fila.cantidad)}</span>
                  </div>
                  <p className="text-sm text-muted">
                    {vista.pieza ? `Coincide con ${vista.pieza.nombre}` : "Sin coincidencia"}
                    {vista.accion === "omitir" ? "" : cubre ? " · Alcanza" : " · No alcanza"}
                  </p>
                  <label className="block space-y-1">
                    <span className="text-xs text-muted">Qué hacer</span>
                    <select
                      value={vista.accion}
                      className={selectClass}
                      onChange={(event) => {
                        const accion = event.target.value as Accion;
                        setVistas((actual) =>
                          actual?.map((item, itemIndex) => {
                            if (itemIndex !== indice) return item;
                            if (accion === "asignar" && !item.pieza) return item;
                            return { ...item, accion };
                          }) ?? null,
                        );
                      }}
                    >
                      <option value="asignar" disabled={!vista.pieza}>
                        Asignar al plan
                      </option>
                      <option value="crear">Crear componente pendiente</option>
                      <option value="omitir">Dejar sin asignar</option>
                    </select>
                  </label>
                </li>
              );
            })}
          </ul>
          {sinStock.length > 0 ? (
            <p className="text-sm text-danger-text">
              {sinStock.length === 1 ? "1 línea no alcanza." : `${formatCantidad(sinStock.length)} líneas no alcanzan.`}{" "}
              <Link href="/reposicion" className="font-medium underline underline-offset-2">
                Ver reposición
              </Link>
            </p>
          ) : (
            <p className="text-sm text-muted">Con el stock de hoy, la lista alcanza.</p>
          )}
          <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={pending}>
            {pending ? "Importando…" : "Confirmar importación"}
          </button>
        </div>
      ) : null}
    </form>
  );
}
