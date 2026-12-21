"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { PROVIDER_DOCUMENT_KINDS, providerProfileSchema, type ProviderDocumentKind } from "@profetopia/shared";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** La foto ya está en el bucket público (la subió el navegador); aquí se guarda su ruta. */
export async function setProviderPhoto(path: string): Promise<{ error?: string }> {
  const user = await requireRole("provider", "/panel");
  const supabase = await createClient();
  // El CHECK de la base exige que la ruta esté en la carpeta del propio profesor.
  const { error } = await supabase.from("providers").update({ photo_path: path }).eq("profile_id", user.id);
  if (error) return { error: "No pudimos guardar la foto. Vuelve a intentar." };
  revalidatePath("/panel");
  revalidatePath("/");
  return {};
}

export interface ApplicationState {
  errors?: string[];
}

/** El archivo ya está en Storage (lo subió el navegador); aquí se registra. RLS revisa la carpeta y el estado. */
export async function registerDocument(kind: string, storagePath: string, fileName: string): Promise<{ error?: string }> {
  await requireRole("provider", "/panel/postular");
  if (!(PROVIDER_DOCUMENT_KINDS as readonly string[]).includes(kind)) return { error: "Tipo de documento desconocido." };
  const supabase = await createClient();
  const { error } = await supabase.from("provider_documents").insert({
    provider_id: storagePath.split("/")[0],
    kind: kind as ProviderDocumentKind,
    storage_path: storagePath,
    file_name: fileName.slice(0, 200),
  });
  if (error) return { error: "No pudimos registrar el documento. Vuelve a subirlo." };
  revalidatePath("/panel/postular");
  return {};
}

export async function submitApplication(_prev: ApplicationState, form: FormData): Promise<ApplicationState> {
  const user = await requireRole("provider", "/panel/postular");
  const modalities = form.getAll("modalities").map(String);
  const parsed = providerProfileSchema.safeParse({
    displayName: form.get("displayName"),
    degreeTitle: form.get("degreeTitle"),
    degreeInstitution: form.get("degreeInstitution"),
    bio: form.get("bio"),
    subjects: form.getAll("subjects").map(String),
    modalities,
    homeAreaCode: modalities.some((m) => m !== "online") ? String(form.get("homeAreaCode") ?? "") || null : null,
    features: form.get("nee") === "si" ? ["nee"] : [],
  });
  if (!parsed.success) return { errors: [...new Set(parsed.error.issues.map((i) => i.message))] };
  const p = parsed.data;
  if (p.modalities.some((m) => m !== "online") && !p.homeAreaCode) {
    return { errors: ["Elige tu comuna para las clases presenciales."] };
  }

  const supabase = await createClient();
  const { error: updateError } = await supabase
    .from("providers")
    .update({
      display_name: p.displayName,
      degree_title: p.degreeTitle,
      degree_institution: p.degreeInstitution,
      bio: p.bio,
      modalities: p.modalities,
      features: p.features,
      home_area_code: p.homeAreaCode,
    })
    .eq("profile_id", user.id);
  if (updateError) return { errors: ["No pudimos guardar tus datos. Vuelve a intentar."] };

  const { error } = await supabase.rpc("submit_provider_application", { p_subjects: p.subjects });
  // Los mensajes de la base ya están escritos para el profesor (español, sin detalles internos).
  if (error) return { errors: [error.message] };
  revalidatePath("/panel");
  redirect("/panel");
}
