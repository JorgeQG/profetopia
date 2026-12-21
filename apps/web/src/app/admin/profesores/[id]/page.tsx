import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import {
  MODALITY_LABELS,
  PROVIDER_DOCUMENT_KINDS,
  PROVIDER_DOCUMENT_LABELS,
  SUBJECTS,
  VERIFICATION_LABELS,
  type Modality,
  type ProviderDocumentKind,
  type VerificationStatus,
} from "@profetopia/shared";
import { ReviewForms } from "@/components/review-forms";
import { requireRole } from "@/lib/auth";
import { dateCl } from "@/lib/provider";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ficha del profesor" };

const subjectName = new Map(SUBJECTS.map((s) => [s.code as string, s.name]));
const ACTION_LABEL: Record<string, string> = {
  provider_verify: "Verificó",
  provider_reject: "Rechazó",
  provider_suspend: "Suspendió",
};

interface Detail {
  id: string;
  display_name: string;
  bio: string | null;
  verification_status: VerificationStatus;
  verified_at: string | null;
  credentials_valid_until: string | null;
  modalities: Modality[];
  features: string[];
  home_area_code: string | null;
  degree_title: string | null;
  degree_institution: string | null;
  submitted_at: string | null;
  review_note: string | null;
  profile_id: string;
}

export default function ProviderDetailPage({ params }: PageProps<"/admin/profesores/[id]">) {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <Link href="/admin" className="inline-flex min-h-11 items-center font-bold text-ink underline">
        Volver a la lista
      </Link>
      <Suspense fallback={<p className="mt-4 text-muted">Cargando la ficha…</p>}>
        <ProviderDetail params={params} />
      </Suspense>
    </main>
  );
}

async function ProviderDetail({ params }: { params: PageProps<"/admin/profesores/[id]">["params"] }) {
  await requireRole("admin", "/admin");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("providers")
    .select(
      "id, display_name, bio, verification_status, verified_at, credentials_valid_until, modalities, features, home_area_code, degree_title, degree_institution, submitted_at, review_note, profile_id",
    )
    .eq("id", id)
    .maybeSingle<Detail>();
  if (!p) notFound();

  const [{ data: profile }, { data: reqs }, { data: docs }, { data: actions }, { data: area }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", p.profile_id).maybeSingle<{ full_name: string | null; phone: string | null }>(),
    supabase.from("provider_subject_requests").select("subject_code, status").eq("provider_id", p.id).order("subject_code"),
    supabase.from("provider_documents").select("kind, storage_path, file_name, uploaded_at").eq("provider_id", p.id).order("uploaded_at"),
    supabase.from("admin_actions").select("action, note, created_at").eq("target_id", p.id).order("created_at", { ascending: false }),
    p.home_area_code
      ? supabase.from("areas").select("name").eq("code", p.home_area_code).maybeSingle<{ name: string }>()
      : Promise.resolve({ data: null }),
  ]);
  const requested = (reqs ?? []) as { subject_code: string; status: string }[];

  // El más reciente de cada tipo, con un enlace firmado por 10 minutos (bucket privado).
  const latest = new Map<ProviderDocumentKind, { storage_path: string; file_name: string; uploaded_at: string }>();
  for (const d of (docs ?? []) as { kind: ProviderDocumentKind; storage_path: string; file_name: string; uploaded_at: string }[]) {
    latest.set(d.kind, d);
  }
  const links = new Map<ProviderDocumentKind, string | null>();
  await Promise.all(
    [...latest].map(async ([kind, d]) => {
      const { data } = await supabase.storage.from("provider-documents").createSignedUrl(d.storage_path, 600);
      links.set(kind, data?.signedUrl ?? null);
    }),
  );

  return (
    <>
      <p className="mt-4 text-sm font-bold text-muted">{VERIFICATION_LABELS[p.verification_status]}</p>
      <h1 className="font-display text-4xl font-bold text-ink-strong">{p.display_name}</h1>
      <p className="mt-1 text-muted">
        {profile?.full_name ?? ""}
        {profile?.phone ? ` · ${profile.phone}` : ""}
      </p>

      <section aria-labelledby="titulo" className="mt-6 rounded-2xl border border-paper-line bg-sheet p-5">
        <h2 id="titulo" className="font-display text-xl font-bold text-text">
          Título y clases
        </h2>
        <dl className="mt-3 grid gap-x-4 gap-y-2 text-text sm:grid-cols-[auto_1fr]">
          <dt className="font-bold">Título</dt>
          <dd>{p.degree_title ?? "—"}</dd>
          <dt className="font-bold">Institución</dt>
          <dd>{p.degree_institution ?? "—"}</dd>
          <dt className="font-bold">Modalidades</dt>
          <dd>{p.modalities.map((m) => MODALITY_LABELS[m]).join(", ") || "—"}</dd>
          <dt className="font-bold">Comuna</dt>
          <dd>{area?.name ?? "—"}</dd>
          <dt className="font-bold">NEE</dt>
          <dd>{p.features.includes("nee") ? "Dice tener experiencia" : "No"}</dd>
          <dt className="font-bold">Enviada</dt>
          <dd>{p.submitted_at ? dateCl.format(new Date(p.submitted_at)) : "Sin enviar"}</dd>
          {p.credentials_valid_until && (
            <>
              <dt className="font-bold">Certificados</dt>
              <dd>Valen hasta el {dateCl.format(new Date(p.credentials_valid_until))}</dd>
            </>
          )}
        </dl>
        {p.bio && <p className="mt-4 leading-relaxed whitespace-pre-line text-text">{p.bio}</p>}
        {requested.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Materias pedidas">
            {requested.map((r) => (
              <li key={r.subject_code} className="rounded-lg border border-edge px-3 py-1 text-sm">
                {subjectName.get(r.subject_code) ?? r.subject_code}: <strong>{r.status === "approved" ? "aprobada" : r.status === "rejected" ? "no aprobada" : "por revisar"}</strong>
              </li>
            ))}
          </ul>
        )}
        {p.review_note && <p className="mt-4 text-text">Última nota del equipo: “{p.review_note}”</p>}
      </section>

      <section aria-labelledby="docs" className="mt-6">
        <h2 id="docs" className="font-display text-xl font-bold text-text">
          Documentos
        </h2>
        <ul className="mt-3 space-y-2">
          {PROVIDER_DOCUMENT_KINDS.map((k) => {
            const d = latest.get(k);
            const url = links.get(k);
            return (
              <li key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-line bg-sheet p-4">
                <span className="min-w-0">
                  <span className="block font-bold text-text">{PROVIDER_DOCUMENT_LABELS[k].title}</span>
                  <span className="block text-sm break-all text-muted">
                    {d ? `${d.file_name} · ${dateCl.format(new Date(d.uploaded_at))}` : "No lo ha subido"}
                  </span>
                </span>
                {d &&
                  (url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary min-h-11">
                      Abrir documento
                    </a>
                  ) : (
                    <span className="text-sm text-muted">Archivo de muestra: no existe en Storage</span>
                  ))}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="decidir" className="mt-8">
        <h2 id="decidir" className="mb-3 font-display text-2xl font-bold text-text">
          Decisión
        </h2>
        <ReviewForms providerId={p.id} status={p.verification_status} requested={requested} />
      </section>

      {(actions ?? []).length > 0 && (
        <section aria-labelledby="historial" className="mt-8">
          <h2 id="historial" className="font-display text-xl font-bold text-text">
            Historial
          </h2>
          <ul className="mt-3 space-y-2 text-text">
            {((actions ?? []) as { action: string; note: string | null; created_at: string }[]).map((a) => (
              <li key={a.created_at}>
                {dateCl.format(new Date(a.created_at))}: {ACTION_LABEL[a.action] ?? a.action}
                {a.note ? `. “${a.note}”` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
