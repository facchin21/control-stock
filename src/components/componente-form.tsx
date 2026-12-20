"use client";

import { useActionState, useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ComponenteImagen } from "@/components/componente-imagen";
import { useAvisoError } from "@/components/use-aviso-error";
import { ESTADO_LABEL, ESTADOS_COMPONENTE } from "@/lib/estados";
import { MENSAJE_FOTO_LISTA, clasificarEnlaceFoto } from "@/lib/mercadolibre";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass, selectClass, stackActionsClass, textareaClass } from "@/lib/styles";
import { saveComponente, type FormState } from "@/server/actions";
import { buscarFotoPublicacion } from "@/server/imagenes";
import type { ComponenteFormValues } from "@/lib/validators";

const initialState: FormState = {};

export function ComponenteForm({
  initial,
  categorias,
  submitLabel,
  cancelHref,
  stockSoloLectura = false,
}: {
  initial: ComponenteFormValues & { id?: string };
  categorias: string[];
  submitLabel: string;
  cancelHref: string;
  stockSoloLectura?: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveComponente, initialState);
  useAvisoError(pending, state.formError, state.tick);
  const [values, setValues] = useState(initial);
  const firmaServidor = `${initial.estado}:${initial.cantidad}`;
  const [firmaVista, setFirmaVista] = useState(firmaServidor);
  if (stockSoloLectura && firmaVista !== firmaServidor) {
    setFirmaVista(firmaServidor);
    setValues((current) => ({
      ...current,
      estado: initial.estado,
      cantidad: initial.cantidad,
    }));
  }
  const [buscandoFoto, setBuscandoFoto] = useState(false);
  const [avisoFoto, setAvisoFoto] = useState<string | null>(null);
  const errors = state.fieldErrors ?? {};
  const cantidadValor = stockSoloLectura ? initial.cantidad : values.cantidad;
  const pedidoFoto = useRef(0);
  const timerFoto = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imagenRef = useRef(initial.imagenUrl);
  const claseFoto = clasificarEnlaceFoto(values.imagenUrl);
  const previa = claseFoto.tipo === "imagen" ? claseFoto.url : null;

  useEffect(() => {
    return () => {
      if (timerFoto.current) clearTimeout(timerFoto.current);
    };
  }, []);

  async function buscarPublicacion(url: string) {
    const id = ++pedidoFoto.current;
    setBuscandoFoto(true);
    setAvisoFoto(null);
    const result = await buscarFotoPublicacion(url);
    if (pedidoFoto.current !== id) return;
    setBuscandoFoto(false);
    if (clasificarEnlaceFoto(imagenRef.current).tipo === "imagen") return;
    if (result.ok) {
      imagenRef.current = result.imagenUrl;
      setValues((current) => ({ ...current, imagenUrl: result.imagenUrl }));
      toast.success(MENSAJE_FOTO_LISTA, { id: "foto-publicacion" });
      return;
    }
    setAvisoFoto(result.mensaje);
    toast.error(result.mensaje, { id: "foto-publicacion", duration: 8000 });
  }

  function programarBusqueda(url: string) {
    if (timerFoto.current) clearTimeout(timerFoto.current);
    timerFoto.current = setTimeout(() => {
      if (clasificarEnlaceFoto(imagenRef.current).tipo !== "publicacion") return;
      void buscarPublicacion(url);
    }, 400);
  }

  function onFotoChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    imagenRef.current = next;
    setValues((current) => ({ ...current, imagenUrl: next }));
    setAvisoFoto(null);
    const clase = clasificarEnlaceFoto(next);
    if (clase.tipo === "publicacion") programarBusqueda(clase.url);
    else if (timerFoto.current) clearTimeout(timerFoto.current);
  }

  function onFotoPaste(event: ClipboardEvent<HTMLInputElement>) {
    const clase = clasificarEnlaceFoto(event.clipboardData.getData("text"));
    if (clase.tipo !== "publicacion") return;
    imagenRef.current = clase.url;
    if (timerFoto.current) clearTimeout(timerFoto.current);
    void buscarPublicacion(clase.url);
  }

  function update(field: keyof ComponenteFormValues) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const next = event.target.value;
      setValues((current) => ({ ...current, [field]: next }));
    };
  }

  return (
    <form
      action={formAction}
      className={`${panelClass} min-w-0 space-y-5`}
      noValidate
      onReset={(event) => {
        // Al enviar, React llama a form.reset(). En el select eso elige la
        // primera opción (en stock) si la acción vuelve con un error.
        event.preventDefault();
      }}
    >
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="nombre" label="Nombre" error={errors.nombre} className="sm:col-span-2">
          <input
            id="nombre"
            name="nombre"
            type="text"
            value={values.nombre}
            onChange={update("nombre")}
            maxLength={200}
            required
            autoFocus={!initial.id}
            aria-invalid={Boolean(errors.nombre)}
            aria-describedby={errors.nombre ? "nombre-error" : undefined}
            className={fieldClass}
          />
        </Field>
        <Field id="categoria" label="Categoría" error={errors.categoria} hint="En minúsculas. Podés elegir una existente o escribir otra.">
          <input
            id="categoria"
            name="categoria"
            type="text"
            list="categorias"
            value={values.categoria}
            onChange={update("categoria")}
            maxLength={80}
            required
            aria-invalid={Boolean(errors.categoria)}
            aria-describedby={describedBy("categoria", true, errors.categoria)}
            className={fieldClass}
          />
          <datalist id="categorias">
            {categorias.map((categoria) => (
              <option key={categoria} value={categoria} />
            ))}
          </datalist>
        </Field>
        <Field id="estado" label="Estado" error={errors.estado}>
          <select
            id="estado"
            name="estado"
            value={values.estado}
            onChange={update("estado")}
            aria-invalid={Boolean(errors.estado)}
            aria-describedby={errors.estado ? "estado-error" : undefined}
            className={selectClass}
          >
            {ESTADOS_COMPONENTE.map((estado) => (
              <option key={estado} value={estado}>
                {ESTADO_LABEL[estado]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="cantidad"
          label="Cantidad"
          error={errors.cantidad}
          hint={
            stockSoloLectura
              ? "Se cambia con un movimiento, más abajo."
              : "Stock inicial. Después, cada cambio queda en el historial."
          }
        >
          <input
            id="cantidad"
            name="cantidad"
            type="text"
            inputMode="numeric"
            value={cantidadValor}
            onChange={stockSoloLectura ? undefined : update("cantidad")}
            readOnly={stockSoloLectura}
            aria-invalid={Boolean(errors.cantidad)}
            aria-describedby={describedBy("cantidad", true, errors.cantidad)}
            className={stockSoloLectura ? `${fieldClass} bg-line/40 font-mono` : `${fieldClass} font-mono`}
          />
        </Field>
        <Field
          id="stockMinimo"
          label="Stock mínimo"
          error={errors.stockMinimo}
          hint="Si la cantidad queda por debajo, entra en Reposición. Con 0 no hay aviso."
        >
          <input
            id="stockMinimo"
            name="stockMinimo"
            type="text"
            inputMode="numeric"
            value={values.stockMinimo}
            onChange={update("stockMinimo")}
            aria-invalid={Boolean(errors.stockMinimo)}
            aria-describedby={describedBy("stockMinimo", true, errors.stockMinimo)}
            className={`${fieldClass} font-mono`}
          />
        </Field>
        <Field id="precioUnitarioArs" label="Precio unitario (ARS)" error={errors.precioUnitarioArs}>
          <input
            id="precioUnitarioArs"
            name="precioUnitarioArs"
            type="text"
            inputMode="decimal"
            value={values.precioUnitarioArs}
            onChange={update("precioUnitarioArs")}
            placeholder="0,00"
            aria-invalid={Boolean(errors.precioUnitarioArs)}
            aria-describedby={errors.precioUnitarioArs ? "precioUnitarioArs-error" : undefined}
            className={`${fieldClass} font-mono`}
          />
        </Field>
        <Field id="vendedor" label="Vendedor" error={errors.vendedor}>
          <input
            id="vendedor"
            name="vendedor"
            type="text"
            value={values.vendedor}
            onChange={update("vendedor")}
            maxLength={200}
            aria-invalid={Boolean(errors.vendedor)}
            aria-describedby={errors.vendedor ? "vendedor-error" : undefined}
            className={fieldClass}
          />
        </Field>
        <Field id="datasheetUrl" label="Ficha técnica" error={errors.datasheetUrl} hint="Enlace http(s). No se adjunta el PDF." className="sm:col-span-2">
          <input
            id="datasheetUrl"
            name="datasheetUrl"
            type="url"
            inputMode="url"
            value={values.datasheetUrl}
            onChange={update("datasheetUrl")}
            placeholder="https://"
            aria-invalid={Boolean(errors.datasheetUrl)}
            aria-describedby={describedBy("datasheetUrl", true, errors.datasheetUrl)}
            className={fieldClass}
          />
        </Field>
        <Field id="encapsulado" label="Encapsulado" error={errors.encapsulado} hint="Por ejemplo DIP-8, TO-220 o módulo.">
          <input
            id="encapsulado"
            name="encapsulado"
            type="text"
            value={values.encapsulado}
            onChange={update("encapsulado")}
            list="encapsulados"
            maxLength={80}
            aria-invalid={Boolean(errors.encapsulado)}
            aria-describedby={describedBy("encapsulado", true, errors.encapsulado)}
            className={fieldClass}
          />
          <datalist id="encapsulados">
            {["DIP-8", "SOP-8", "SOT-23", "TO-220", "TO-92", "QFN", "axial", "módulo"].map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <Field id="sku" label="Código" error={errors.sku} hint="SKU o código interno. Opcional.">
          <input
            id="sku"
            name="sku"
            type="text"
            value={values.sku}
            onChange={update("sku")}
            maxLength={80}
            aria-invalid={Boolean(errors.sku)}
            className={fieldClass}
          />
        </Field>
        <Field id="url" label="Enlace" error={errors.url} className="sm:col-span-2">
          <input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            value={values.url}
            onChange={update("url")}
            placeholder="https://"
            aria-invalid={Boolean(errors.url)}
            aria-describedby={errors.url ? "url-error" : undefined}
            className={fieldClass}
          />
        </Field>
        <Field
          id="imagenUrl"
          label="Foto"
          error={errors.imagenUrl ?? avisoFoto ?? undefined}
          hint="Pegá la URL de una imagen. Si pegás la publicación de Mercado Libre, buscamos la foto principal."
          className="sm:col-span-2"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <ComponenteImagen src={previa} alt={values.nombre ? `Vista previa de ${values.nombre}` : "Vista previa"} size="previa" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <input
                id="imagenUrl"
                name="imagenUrl"
                type="url"
                inputMode="url"
                value={values.imagenUrl}
                onChange={onFotoChange}
                onPaste={onFotoPaste}
                placeholder="https://"
                aria-invalid={Boolean(errors.imagenUrl || avisoFoto)}
                aria-describedby={describedBy("imagenUrl", true, errors.imagenUrl ?? avisoFoto ?? undefined)}
                className={fieldClass}
              />
              {buscandoFoto ? (
                <p role="status" className="text-xs text-muted">
                  Buscando la foto de la publicación…
                </p>
              ) : null}
            </div>
          </div>
        </Field>
        <Field id="descripcion" label="Descripción" error={errors.descripcion} className="sm:col-span-2">
          <textarea
            id="descripcion"
            name="descripcion"
            value={values.descripcion}
            onChange={update("descripcion")}
            maxLength={2000}
            aria-invalid={Boolean(errors.descripcion)}
            aria-describedby={errors.descripcion ? "descripcion-error" : undefined}
            className={textareaClass}
          />
        </Field>
      </div>
      <div className={stackActionsClass}>
        <Link href={cancelHref} className={secondaryButtonClass}>
          Cancelar
        </Link>
        <button type="submit" className={primaryButtonClass} disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint: boolean, error?: string) {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}
