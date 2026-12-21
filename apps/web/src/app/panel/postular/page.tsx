import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { ProviderDocumentKind } from "@profetopia/shared";
import { ApplicationNotebook } from "@/components/application-notebook";
import { requireRole } from "@/lib/auth";
import { getOwnProvider } from "@/lib/provider";
import { listAreas } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Postular como profe" };

export default function ApplyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <Link href="/panel" className="inline-flex min-h-11 items-center font-bold text-ink underline">
        Volver al panel
      </Link>
      <h1 className="mt-2 mb-6 font-display text-4xl font-bold text-ink-strong">Postular como profe</h1>
      <Suspense fallback={<p className="font-display text-2xl font-bold text-ink-strong">Abriendo el cuaderno…</p>}>
        <Apply />
      </Suspense>
    </main>
  );
}

async function Apply() {
  const user = await requireRole("provider", "/panel/postular");
  let provider = await getOwnProvider(user.id);
  const supabase = await createClient();
  if (!provider) {
    // Cuenta de profesor sin ficha (registro interrumpido): se crea ahora.
    await supabase.rpc("become_provider", { p_display_name: user.fullName ?? "Profe" });
    provider = await getOwnProvider(user.id);
    if (!provider) redirect("/panel");
  }
  if (provider.verification_status !== "unsubmitted" && provider.verification_status !== "rejected") redirect("/panel");

  const [areas, { data: docs }, { data: reqs }] = await Promise.all([
    listAreas().catch(() => []),
    supabase.from("provider_documents").select("kind, file_name, uploaded_at").order("uploaded_at"),
    supabase.from("provider_subject_requests").select("subject_code").eq("provider_id", provider.id),
  ]);
  const documents: Partial<Record<ProviderDocumentKind, string>> = {};
  for (const d of (docs ?? []) as { kind: ProviderDocumentKind; file_name: string }[]) documents[d.kind] = d.file_name;

  return (
    <ApplicationNotebook
      areas={areas}
      defaults={{
        providerId: provider.id,
        displayName: provider.display_name,
        degreeTitle: provider.degree_title ?? "",
        degreeInstitution: provider.degree_institution ?? "",
        bio: provider.bio ?? "",
        subjects: ((reqs ?? []) as { subject_code: string }[]).map((r) => r.subject_code),
        modalities: provider.modalities.length ? provider.modalities : ["online"],
        homeAreaCode: provider.home_area_code,
        nee: provider.features.includes("nee"),
        documents,
        photoPath: provider.photo_path,
      }}
    />
  );
}
