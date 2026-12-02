import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Ingresar",
};

export default function LoginPage() {
  return (
    <main id="contenido" className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="mb-6 space-y-2">
          <p className="font-mono text-xs tracking-[0.18em] text-accent uppercase">Taller</p>
          <h1 className="text-2xl font-semibold tracking-tight">Stock de componentes</h1>
          <p className="text-sm leading-6 text-muted">
            Entrá con el usuario del banco. No hay registro: el acceso es solo para vos.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
