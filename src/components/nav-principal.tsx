"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { quietButtonClass } from "@/lib/styles";

const enlaces = [
  { href: "/componentes", label: "Componentes" },
  { href: "/almacenes", label: "Almacenes" },
  { href: "/impresion", label: "Impresión" },
  { href: "/reposicion", label: "Reposición" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/movimientos", label: "Movimientos" },
  { href: "/compras", label: "Compras" },
  { href: "/exportar", label: "Exportar" },
];

export function NavEstatica() {
  return (
    <nav aria-label="Secciones" className="flex flex-wrap items-center gap-1">
      {enlaces.map((enlace) => (
        <Link key={enlace.href} href={enlace.href} className={quietButtonClass}>
          {enlace.label}
        </Link>
      ))}
    </nav>
  );
}

export function NavPrincipal({ reposicion = 0 }: { reposicion?: number }) {
  const pathname = usePathname();
  const aviso = reposicion > 99 ? "99+" : String(reposicion);

  return (
    <nav aria-label="Secciones" className="flex flex-wrap items-center gap-1">
      {enlaces.map((enlace) => {
        const actual = pathname === enlace.href || pathname.startsWith(`${enlace.href}/`);
        return (
          <Link
            key={enlace.href}
            href={enlace.href}
            aria-current={actual ? "page" : undefined}
            className={actual ? `${quietButtonClass} bg-line/70` : quietButtonClass}
          >
            {enlace.label}
            {enlace.href === "/reposicion" && reposicion > 0 ? (
              <span
                className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-danger-bg px-1.5 text-xs font-medium text-danger-text tabular-nums"
                aria-label={reposicion === 1 ? "1 parte bajo mínimo" : `${reposicion} partes bajo mínimo`}
              >
                {aviso}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
