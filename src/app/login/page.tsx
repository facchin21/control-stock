import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { Marca } from "@/components/marca";

export const metadata: Metadata = {
  title: "Ingresar",
};

export default function LoginPage() {
  return (
    <main id="contenido" className="flex flex-1 items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-8">
        <div className="mb-6 space-y-3">
          <Marca className="h-12 w-12" />
          <div aria-hidden="true" className="h-[3px] w-8 rounded-full bg-accent" />
          <div className="space-y-2">
            <h1 className="text-[1.75rem] font-extrabold tracking-tight break-words sm:text-3xl">Taller de Fermín</h1>
            <p className="text-base font-medium">Stock de componentes</p>
            <p className="text-sm leading-6 text-muted">
              Entrá con el usuario del banco. No hay registro: el acceso es solo para vos.
            </p>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
