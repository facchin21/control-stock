export function ListFallback() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Cargando componentes…</span>
      <div className="h-11 animate-pulse rounded-xl bg-line/80" />
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-24 animate-pulse rounded-3xl bg-line/70" />
      ))}
    </div>
  );
}

export function FormFallback() {
  return (
    <div role="status" className="h-80 animate-pulse rounded-3xl bg-line/70">
      <span className="sr-only">Cargando formulario…</span>
    </div>
  );
}
