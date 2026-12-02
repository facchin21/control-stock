"use client";

import { useActionState } from "react";
import { useAvisoError } from "@/components/use-aviso-error";
import { fieldClass, primaryButtonClass } from "@/lib/styles";
import { login, type LoginState } from "@/server/actions";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  useAvisoError(pending, state.error, state.tick);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="username" className="block text-sm font-medium">
          Usuario
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          defaultValue={state.username ?? ""}
          className={fieldClass}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </div>
      <button type="submit" className={`${primaryButtonClass} w-full`} disabled={pending}>
        {pending ? "Ingresando…" : "Entrar"}
      </button>
    </form>
  );
}
