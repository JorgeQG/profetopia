import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LEVELS, MODALITY_LABELS, SUBJECTS, VERIFICATION_LABELS, type Modality } from "@profetopia/shared";
import { PhotoUpload } from "@/components/photo-upload";
import { requireRole } from "@/lib/auth";
import { dateCl, getOwnProvider } from "@/lib/provider";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mi panel" };

const subjectName = new Map(SUBJECTS.map((s) => [s.code as string, s.name]));
const levelName = new Map(LEVELS.map((l) => [l.code as string, l.name]));

export default function PanelPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <Suspense fallback={<p className="font-display text-2xl font-bold text-ink-strong">Abriendo tu panel…</p>}>
        <Panel />
      </Suspense>
    </main>
  );
}

async function Panel() {
  const user = await requireRole("provider", "/panel");
  const provider = await getOwnProvider(user.id);
  if (!provider) redirect("/panel/postular");
  const supabase = await createClient();
  const [{ data: requests }, { data: offerings }] = await Promise.all([
    supabase.from("provider_subject_requests").select("subject_code, status").eq("provider_id", provider.id),
    supabase.from("offerings").select("id, title, subject_code, levels, modalities, published").eq("provider_id", provider.id),
  ]);
  const reqs = (requests ?? []) as { subject_code: string; status: string }[];
  const classes = (offerings ?? []) as { id: string; title: string; subject_code: string; levels: string[]; modalities: Modality[]; published: boolean }[];
  const s = provider.verification_status;
  const firstName = provider.display_name.split(" ")[0];

  return (
    <>
      <p className="text-sm font-bold text-muted">Estado: {VERIFICATION_LABELS[s]}</p>
      <h1 className="mt-1 font-display text-4xl font-bold text-ink-strong">Hola, {firstName}</h1>
      <div className="mt-5 rounded-2xl border border-paper-line bg-sheet p-4">
        <PhotoUpload providerId={provider.id} name={provider.display_name} currentPath={provider.photo_path} />
      </div>

      {s === "unsubmitted" && (
        <StatusCard tone="ink" title="Completa tu postulación">
          <p>Son tres hojas: tu título, qué y dónde enseñas, y cuatro documentos. Los documentos que subas quedan guardados aunque salgas.</p>
          <Link href="/panel/postular" className="btn btn-primary mt-4">
            Postular como profe
          </Link>
        </StatusCard>
      )}

      {s === "pending" && (
        <StatusCard tone="ink" title="Tu postulación está en revisión">
          <p>
            La enviaste el {provider.submitted_at ? dateCl.format(new Date(provider.submitted_at)) : "—"}. El equipo revisa tu
            título, tus certificados y las materias que pediste. El resultado aparece aquí.
          </p>
          <SubjectList reqs={reqs} />
        </StatusCard>
      )}

      {s === "rejected" && (
        <StatusCard tone="danger" title="Tu postulación necesita cambios">
          {provider.review_note && <p className="font-bold">“{provider.review_note}”</p>}
          <p className="mt-2">Corrige lo que te pidieron y vuelve a enviarla.</p>
          <Link href="/panel/postular" className="btn btn-primary mt-4">
            Corregir y volver a enviar
          </Link>
        </StatusCard>
      )}

      {s === "suspended" && (
        <StatusCard tone="danger" title="Tu cuenta está suspendida">
          {provider.review_note && <p className="font-bold">“{provider.review_note}”</p>}
          <p className="mt-2">Mientras tanto no apareces en las búsquedas. El equipo se pondrá en contacto contigo.</p>
        </StatusCard>
      )}

      {s === "verified" && (
        <>
          <StatusCard tone="ok" title="Estás verificado/a">
            <p>
              Apareces en las búsquedas desde el {provider.verified_at ? dateCl.format(new Date(provider.verified_at)) : "—"}.
              Tus certificados valen hasta el{" "}
              <strong>{provider.credentials_valid_until ? dateCl.format(new Date(provider.credentials_valid_until)) : "—"}</strong>.
            </p>
            <SubjectList reqs={reqs} />
          </StatusCard>
          <section aria-labelledby="clases" className="mt-8">
            <h2 id="clases" className="font-display text-2xl font-bold text-text">
              Tus clases
            </h2>
            {classes.length === 0 ? (
              <p className="mt-2 text-muted">Todavía no publicas clases.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {classes.map((c) => (
                  <li key={c.id} className="rounded-2xl border border-paper-line bg-sheet p-4">
                    <p className="text-lg font-bold text-text">{c.title}</p>
                    <p className="text-muted">
                      {subjectName.get(c.subject_code)} · {c.levels.map((l) => levelName.get(l) ?? l).join(", ")} ·{" "}
                      {c.modalities.map((m) => MODALITY_LABELS[m]).join(", ")}
                      {c.published ? "" : " · sin publicar"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-sm text-muted">Crear y editar clases, precios y horario llega en la Fase 4.</p>
          </section>
        </>
      )}
    </>
  );
}

function StatusCard({ tone, title, children }: { tone: "ink" | "ok" | "danger"; title: string; children: React.ReactNode }) {
  const border = tone === "ok" ? "border-ok/50" : tone === "danger" ? "border-danger/50" : "border-ink/40";
  return (
    <section className={`mt-6 rounded-2xl border-2 ${border} bg-sheet p-5 leading-relaxed text-text`}>
      <h2 className="font-display text-2xl font-bold text-text">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

const REQ_LABEL: Record<string, string> = { pending: "por revisar", approved: "aprobada", rejected: "no aprobada" };

function SubjectList({ reqs }: { reqs: { subject_code: string; status: string }[] }) {
  if (reqs.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {reqs.map((r) => (
        <li key={r.subject_code} className="rounded-lg border border-edge px-3 py-1 text-sm">
          {subjectName.get(r.subject_code) ?? r.subject_code}: <strong>{REQ_LABEL[r.status] ?? r.status}</strong>
        </li>
      ))}
    </ul>
  );
}
