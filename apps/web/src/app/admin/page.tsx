import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { VERIFICATION_LABELS, VERIFICATION_STATUSES, type VerificationStatus } from "@profetopia/shared";
import { requireRole } from "@/lib/auth";
import { dateCl } from "@/lib/provider";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Equipo" };

interface Row {
  id: string;
  display_name: string;
  verification_status: VerificationStatus;
  submitted_at: string | null;
  degree_title: string | null;
}

// Primero lo que espera una decisión.
const ORDER: VerificationStatus[] = ["pending", "verified", "rejected", "suspended", "unsubmitted"];

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <h1 className="font-display text-4xl font-bold text-ink-strong">Equipo</h1>
      <p className="mt-2 text-lg text-text">Verificación de profesores.</p>
      <Suspense fallback={<p className="mt-6 text-muted">Cargando profesores…</p>}>
        <ProviderList />
      </Suspense>
    </main>
  );
}

async function ProviderList() {
  await requireRole("admin", "/admin");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("providers")
    .select("id, display_name, verification_status, submitted_at, degree_title")
    .order("submitted_at", { ascending: true, nullsFirst: false });
  if (error) {
    return (
      <p role="alert" className="mt-6 font-bold text-danger">
        No pudimos cargar los profesores. Recarga la página.
      </p>
    );
  }
  const rows = (data ?? []) as Row[];
  const counts = new Map(VERIFICATION_STATUSES.map((s) => [s, rows.filter((r) => r.verification_status === s).length]));

  return (
    <>
      <p className="mt-6 flex flex-wrap gap-2" aria-label="Resumen">
        {ORDER.map((s) => (
          <span key={s} className="rounded-lg border border-edge bg-sheet px-3 py-1 text-sm">
            {VERIFICATION_LABELS[s]}: <strong>{counts.get(s)}</strong>
          </span>
        ))}
      </p>
      {ORDER.map((s) => {
        const group = rows.filter((r) => r.verification_status === s);
        if (group.length === 0) return null;
        return (
          <section key={s} aria-labelledby={`g-${s}`} className="mt-8">
            <h2 id={`g-${s}`} className="font-display text-2xl font-bold text-text">
              {VERIFICATION_LABELS[s]}
            </h2>
            <ul className="mt-3 space-y-2">
              {group.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/admin/profesores/${r.id}`}
                    className={`block rounded-2xl border bg-sheet p-4 hover:border-ink ${s === "pending" ? "border-2 border-ink/50" : "border-paper-line"}`}
                  >
                    <span className="block text-lg font-bold text-ink-strong">{r.display_name}</span>
                    <span className="block text-sm text-muted">
                      {r.degree_title ?? "Sin título informado"}
                      {r.submitted_at ? ` · enviada el ${dateCl.format(new Date(r.submitted_at))}` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
