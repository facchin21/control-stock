import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { secondaryButtonClass } from "@/lib/styles";
import { logout } from "@/server/actions";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/componentes" className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent font-mono text-sm font-semibold text-on-accent">
            T
          </span>
          <span className="min-w-0">
            <span className="block text-base font-semibold leading-tight">Taller</span>
            <span className="block truncate text-xs text-muted">Stock de componentes</span>
          </span>
        </Link>
        <Suspense fallback={<span className="text-sm text-muted">Cargando sesión…</span>}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}

async function UserMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <span className="max-w-32 truncate text-sm text-muted sm:max-w-none">{user.nombre}</span>
      <form action={logout}>
        <button type="submit" className={secondaryButtonClass}>
          Salir
        </button>
      </form>
    </div>
  );
}
