"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { signIn, signUp, type FormState } from "@/app/actions/auth";
import { Field, FormError } from "./field";

const initial: FormState = {};

export function SignInForm({ next, testAccounts }: { next: string; testAccounts: readonly { email: string; label: string }[] }) {
  const [state, action, pending] = useActionState(signIn, initial);
  const emailRef = useRef<HTMLInputElement>(null);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="siguiente" value={next} />
      <FormError message={state.error} />
      <Field
        ref={emailRef}
        label="Correo"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={state.fieldErrors?.email}
      />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-text">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="inline-flex min-h-11 items-center font-bold text-ink underline">
          Crea una
        </Link>
      </p>

      {testAccounts.length > 0 && (
        <section aria-labelledby="cuentas-prueba" className="rounded-xl border border-dashed border-edge p-4">
          <h2 id="cuentas-prueba" className="font-bold text-text">
            Cuentas de prueba
          </h2>
          <p className="mt-1 text-sm text-muted">
            Toca una para escribir su correo. La contraseña común está al comienzo de supabase/seed.sql en el repositorio.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {testAccounts.map((a) => (
              <button
                key={a.email}
                type="button"
                className="chip"
                onClick={() => {
                  if (emailRef.current) emailRef.current.value = a.email;
                  document.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        </section>
      )}
    </form>
  );
}

const KINDS = [
  { value: "guardian", label: "Soy apoderado/a", hint: "Busco clases para mis hijos." },
  { value: "adult_learner", label: "Soy alumno/a", hint: "Mayor de 18, busco clases para mí." },
  { value: "provider", label: "Soy profe titulado/a", hint: "Quiero hacer clases en Profetopía." },
] as const;

export function SignUpForm({ defaultKind }: { defaultKind: string }) {
  const [state, action, pending] = useActionState(signUp, initial);
  if (state.checkEmail) {
    return (
      <div role="status" className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-ink-strong">Revisa tu correo</h2>
        <p className="text-text">
          Te enviamos un enlace para confirmar tu cuenta. Ábrelo desde este teléfono y entrarás directo.
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      <fieldset>
        <legend className="mb-2 font-bold text-text">¿Cómo vas a usar Profetopía?</legend>
        <div className="grid gap-2">
          {KINDS.map((k) => (
            <label key={k.value} className="chip justify-start text-left">
              <input type="radio" name="kind" value={k.value} defaultChecked={k.value === defaultKind} required />
              <span className="flex flex-col">
                <span className="font-bold">{k.label}</span>
                <span className="text-sm opacity-85">{k.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {state.fieldErrors?.kind && <p className="mt-1 text-sm font-bold text-danger">{state.fieldErrors.kind}</p>}
      </fieldset>
      <Field label="Tu nombre y apellido" name="fullName" autoComplete="name" required error={state.fieldErrors?.fullName} />
      <Field
        label="Correo"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={state.fieldErrors?.email}
      />
      <Field
        label="Contraseña (mínimo 8 caracteres)"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        error={state.fieldErrors?.password}
      />
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Creando tu cuenta…" : "Crear mi cuenta"}
      </button>
      <p className="text-center text-text">
        ¿Ya tienes cuenta?{" "}
        <Link href="/entrar" className="inline-flex min-h-11 items-center font-bold text-ink underline">
          Entra
        </Link>
      </p>
    </form>
  );
}
