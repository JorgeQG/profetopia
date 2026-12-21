import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth-forms";
import { HOME_BY_ROLE, getSessionUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Entrar" };

const TEST_ACCOUNTS =
  process.env.ENABLE_TEST_MODE === "true"
    ? [
        { email: "carolina.perez@example.com", label: "Apoderada" },
        { email: "ignacio.vera@example.com", label: "Alumno adulto" },
        { email: "camila.rojas@example.com", label: "Profe verificada" },
        { email: "constanza.lagos@example.com", label: "Profe en revisión" },
        { email: "rodrigo.pizarro@example.com", label: "Profe rechazado" },
        { email: "martina.vidal@example.com", label: "Profe sin enviar" },
        { email: "admin@example.com", label: "Equipo (admin)" },
      ]
    : [];

export default function SignInPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="mx-auto max-w-md px-5 pt-8 pb-16">
      <div className="sheet" data-state="current">
        <h1 className="font-display text-3xl font-bold text-ink-strong">Entrar</h1>
        <p className="mt-1 mb-6 text-muted">Con el correo y la contraseña de tu cuenta.</p>
        <Suspense>
          <SignInSection searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function SignInSection({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const sp = await searchParams;
  const nextParam = typeof sp.siguiente === "string" ? sp.siguiente : null;
  const user = await getSessionUser();
  if (user) redirect(safeNext(nextParam, HOME_BY_ROLE[user.role]));
  return (
    <>
      {sp.error === "enlace" && (
        <p role="alert" className="mb-4 font-bold text-danger">
          El enlace venció o ya se usó. Entra con tu correo y contraseña.
        </p>
      )}
      <SignInForm next={nextParam ?? ""} testAccounts={TEST_ACCOUNTS} />
    </>
  );
}
