import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth-forms";
import { HOME_BY_ROLE, getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function SignUpPage({ searchParams }: PageProps<"/registro">) {
  return (
    <main className="mx-auto max-w-md px-5 pt-8 pb-16">
      <div className="sheet" data-state="current">
        <h1 className="font-display text-3xl font-bold text-ink-strong">Crear cuenta</h1>
        <p className="mt-1 mb-6 text-muted">Gratis. Después agregas a tus alumnos o postulas como profe.</p>
        <Suspense>
          <SignUpSection searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function SignUpSection({ searchParams }: { searchParams: PageProps<"/registro">["searchParams"] }) {
  const user = await getSessionUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);
  const sp = await searchParams;
  const kind = sp.como === "profe" ? "provider" : sp.como === "alumno" ? "adult_learner" : "guardian";
  return <SignUpForm defaultKind={kind} />;
}
