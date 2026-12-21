"use server";

import { revalidatePath } from "next/cache";
import { learnerSchema, phoneSchema } from "@profetopia/shared";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface AccountFormState {
  ok?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function updatePhone(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const user = await requireRole("client", "/cuenta");
  const parsed = phoneSchema.safeParse(String(form.get("phone") ?? ""));
  if (!parsed.success) return { fieldErrors: { phone: parsed.error.issues[0]!.message } };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ phone: parsed.data }).eq("id", user.id);
  if (error) return { error: "No pudimos guardar el teléfono. Vuelve a intentar." };
  revalidatePath("/cuenta");
  return { ok: "Teléfono guardado." };
}

export async function addLearner(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const user = await requireRole("client", "/cuenta");
  const needsNee = form.get("needsNee") === "si";
  const parsed = learnerSchema.safeParse({
    fullName: form.get("fullName"),
    levelCode: form.get("levelCode"),
    needsNee,
    neeNotes: needsNee ? String(form.get("neeNotes") ?? "") : undefined,
  });
  if (!parsed.success) {
    const fe: Record<string, string> = {};
    for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
    return { fieldErrors: fe };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("learners").insert({
    account_id: user.id,
    full_name: parsed.data.fullName,
    level_code: parsed.data.levelCode,
    needs_nee: parsed.data.needsNee,
    nee_notes: parsed.data.needsNee ? parsed.data.neeNotes || null : null,
  });
  if (error) return { error: "No pudimos agregar al alumno. Vuelve a intentar." };
  revalidatePath("/cuenta");
  return { ok: `${parsed.data.fullName} quedó agregado.` };
}

export async function removeLearner(form: FormData): Promise<void> {
  await requireRole("client", "/cuenta");
  const id = String(form.get("id") ?? "");
  const supabase = await createClient();
  // RLS: solo borra alumnos de esta cuenta.
  await supabase.from("learners").delete().eq("id", id);
  revalidatePath("/cuenta");
}
