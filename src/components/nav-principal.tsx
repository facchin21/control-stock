"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { quietButtonClass } from "@/lib/styles";

const enlaces = [
  { href: "/componentes", label: "Componentes" },
  { href: "/almacenes", label: "Almacenes" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/movimientos", label: "Movimientos" },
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

export function NavPrincipal() {
  const pathname = usePathname();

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
          </Link>
        );
      })}
    </nav>
  );
}
