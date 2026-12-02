import { Suspense } from "react";
import Link from "next/link";
import { BusquedaCodigo } from "@/components/busqueda-codigo";
import { Marca } from "@/components/marca";
import { NavEstatica, NavPrincipal } from "@/components/nav-principal";
import { requireUser } from "@/lib/auth";
import { secondaryButtonClass } from "@/lib/styles";
import { logout } from "@/server/actions";
import { contarReposicion } from "@/server/reposicion";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:gap-x-4 sm:px-6">
        <Link
          href="/componentes"
          className="order-1 flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:gap-3 lg:flex-none"
        >
          <Marca className="h-11 w-11 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold tracking-tight leading-tight">Taller de Fermín</span>
            <span className="block truncate text-xs text-muted">Stock de componentes</span>
          </span>
        </Link>
        <div className="order-2 shrink-0 lg:order-3 lg:ml-auto">
          <Suspense fallback={<span className="text-sm text-muted">Cargando sesión…</span>}>
            <UserMenu />
          </Suspense>
        </div>
        <div className="order-3 w-full min-w-0 lg:order-2 lg:w-auto">
          <Suspense fallback={<NavEstatica />}>
            <NavConAviso />
          </Suspense>
        </div>
        <div className="order-4 flex w-full min-w-0 items-center gap-2">
          <Link href="/escanear" className={`${secondaryButtonClass} shrink-0`}>
            Escanear
          </Link>
          <div className="min-w-0 flex-1">
            <BusquedaCodigo />
          </div>
        </div>
      </div>
    </header>
  );
}

async function NavConAviso() {
  const total = await contarReposicion();
  return <NavPrincipal reposicion={total} />;
}

async function UserMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <span className="hidden max-w-32 truncate text-sm text-muted sm:inline sm:max-w-none">{user.nombre}</span>
      <form action={logout}>
        <button type="submit" className={secondaryButtonClass}>
          Salir
        </button>
      </form>
    </div>
  );
}
