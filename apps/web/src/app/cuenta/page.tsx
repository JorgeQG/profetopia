import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LEVELS } from "@profetopia/shared";
import { removeLearner } from "@/app/actions/account";
import { LearnerForm, PhoneForm } from "@/components/account-forms";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mi cuenta" };

interface Learner {
  id: string;
  full_name: string;
  level_code: string;
  needs_nee: boolean;
  nee_notes: string | null;
}

export default function AccountPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <Suspense fallback={<p className="font-display text-2xl font-bold text-ink-strong">Abriendo tu cuenta…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const user = await requireRole("client", "/cuenta");
  const supabase = await createClient();
  const { data } = await supabase
    .from("learners")
    .select("id, full_name, level_code, needs_nee, nee_notes")
    .order("created_at");
  const learners = (data ?? []) as Learner[];
  const firstName = user.fullName?.split(" ")[0] ?? "";
  const isAdultLearner = user.intendedKind === "adult_learner";
  const levelName = new Map(LEVELS.map((l) => [l.code as string, l.name]));

  return (
    <>
      <h1 className="font-display text-4xl font-bold text-ink-strong">Hola{firstName ? `, ${firstName}` : ""}</h1>
      <p className="mt-2 text-lg text-text">
        {learners.length === 0
          ? isAdultLearner
            ? "Agrégate como alumno para reservar tus clases."
            : "Agrega a tus hijos o alumnos a cargo: así reservas en un toque."
          : "Tus alumnos y tus datos."}
      </p>

      <section aria-labelledby="alumnos" className="mt-8">
        <h2 id="alumnos" className="font-display text-2xl font-bold text-text">
          Alumnos
        </h2>
        {learners.length === 0 ? (
          <p className="mt-2 text-muted">Todavía no hay alumnos en tu cuenta.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {learners.map((l) => (
              <li key={l.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-paper-line bg-sheet p-4">
                <div className="min-w-0">
                  <p className="text-lg font-bold text-text">{l.full_name}</p>
                  <p className="text-muted">
                    {levelName.get(l.level_code) ?? l.level_code}
                    {l.needs_nee ? " · apoyo NEE" : ""}
                  </p>
                  {l.nee_notes && <p className="mt-1 text-sm text-text">{l.nee_notes}</p>}
                </div>
                <form action={removeLearner}>
                  <input type="hidden" name="id" value={l.id} />
                  <button type="submit" className="btn btn-danger min-h-11 px-3 text-sm" aria-label={`Quitar a ${l.full_name}`}>
                    Quitar
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <details className="mt-5 rounded-2xl border border-paper-line bg-sheet p-4" open={learners.length === 0}>
          <summary className="min-h-11 content-center font-bold text-ink">Agregar alumno</summary>
          <div className="mt-4">
            <LearnerForm
              defaultName={learners.length === 0 && isAdultLearner ? (user.fullName ?? undefined) : undefined}
              defaultLevel={isAdultLearner ? "universidad" : undefined}
            />
          </div>
        </details>
      </section>

      <section aria-labelledby="datos" className="mt-10">
        <h2 id="datos" className="font-display text-2xl font-bold text-text">
          Tus datos
        </h2>
        <p className="mt-2 text-muted">{user.email}</p>
        <div className="mt-4">
          <PhoneForm phone={user.phone} />
        </div>
      </section>

      <Link href="/" className="btn btn-primary mt-10">
        Buscar un profe
      </Link>
    </>
  );
}
