"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="contenido" className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">No se pudo cargar esta página</h1>
      <p className="text-sm leading-6 text-muted">Probá de nuevo. Si sigue fallando, revisá la base y las variables de entorno.</p>
      <button
        type="button"
        onClick={() => reset()}
        className="inline-flex h-11 w-fit items-center justify-center rounded-full bg-accent px-4 text-sm font-medium text-on-accent"
      >
        Reintentar
      </button>
    </main>
  );
}
