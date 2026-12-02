export function MiniEtiqueta({
  titulo,
  detalle,
  svg,
  url,
}: {
  titulo: string;
  detalle: string;
  svg: string | null;
  url: string | null;
}) {
  return (
    <article className="mini-etiqueta">
      {svg ? (
        <div
          className="etiqueta-qr h-20 w-20 shrink-0"
          role="img"
          aria-label={`Código QR de ${titulo}`}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <p className="flex h-20 w-20 shrink-0 items-center text-center text-[10px] leading-4 text-neutral-600">
          Sin QR
        </p>
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[10px] tracking-wide text-neutral-500 uppercase">Taller de Fermín</p>
        <h2 className="text-sm leading-5 font-semibold break-words">{titulo}</h2>
        <p className="text-xs leading-4 break-words text-neutral-700">{detalle}</p>
        {url ? <p className="font-mono text-[10px] leading-4 break-all text-neutral-500">{url}</p> : null}
      </div>
    </article>
  );
}
