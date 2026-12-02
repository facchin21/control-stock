"use client";

import { useState } from "react";
import Image from "next/image";
import { urlDeImagenGuardada } from "@/lib/mercadolibre";

const marco = {
  mini: "h-12 w-12 shrink-0 rounded-xl",
  previa: "h-28 w-28 shrink-0 rounded-2xl",
  grande: "mx-auto aspect-square w-full max-w-64 rounded-3xl sm:max-w-sm",
} as const;

const tamanos = {
  mini: "48px",
  previa: "112px",
  grande: "(min-width: 640px) 384px, 256px",
} as const;

export function ComponenteImagen({
  src,
  alt,
  size,
}: {
  src: string | null;
  alt: string;
  size: keyof typeof marco;
}) {
  const segura = urlDeImagenGuardada(src);
  return <Foto key={segura ?? "sin-foto"} src={segura} alt={alt} size={size} />;
}

function Foto({
  src,
  alt,
  size,
}: {
  src: string | null;
  alt: string;
  size: keyof typeof marco;
}) {
  const [fallo, setFallo] = useState(false);
  const mostrar = Boolean(src) && !fallo;

  return (
    <span
      className={`relative flex items-center justify-center overflow-hidden border border-line bg-stone-bg ${marco[size]}`}
    >
      {mostrar && src ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          sizes={tamanos[size]}
          loading={size === "mini" ? "lazy" : "eager"}
          referrerPolicy="no-referrer"
          onError={() => setFallo(true)}
          className={size === "grande" ? "object-contain" : "object-cover"}
        />
      ) : (
        <span className="flex flex-col items-center gap-1 px-2 text-center text-muted">
          <IconoFoto className="h-5 w-5" />
          <span className={size === "grande" ? "text-sm" : "sr-only"}>Sin foto</span>
        </span>
      )}
    </span>
  );
}

function IconoFoto({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="9" cy="10" r="1.2" fill="currentColor" />
      <path
        d="M4.8 16.2 9 12.4l2.4 2.3 2.8-3.2 4.8 4.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
