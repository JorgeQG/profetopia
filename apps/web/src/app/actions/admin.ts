"use server";

import { revalidatePath } from "next/cache";
import { adminReviewSchema } from "@profetopia/shared";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface ReviewState {
  ok?: string;
  error?: string;
}

const DONE: Record<string, string> = {
  verify: "Profesor verificado. Ya puede publicar clases de sus materias aprobadas.",
  reject: "Postulación rechazada. El profesor ve el motivo en su panel.",
  suspend: "Profesor suspendido. Ya no aparece en las búsquedas.",
};

export async function reviewProvider(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  await requireRole("admin", "/admin");
  const providerId = String(form.get("providerId") ?? "");
  const parsed = adminReviewSchema.safeParse({
    decision: form.get("decision"),
    approvedSubjects: form.getAll("approvedSubjects").map(String),
    validMonths: form.get("validMonths") ?? undefined,
    note: String(form.get("note") ?? "") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const r = parsed.data;
  const supabase = await createClient();
  // La base vuelve a exigir el permiso verify_providers y deja el registro en admin_actions.
  const { error } = await supabase.rpc("admin_review_provider", {
    p_provider_id: providerId,
    p_decision: r.decision,
    p_approved_subjects: r.decision === "verify" ? r.approvedSubjects : [],
    p_valid_months: r.decision === "verify" ? r.validMonths : null,
    p_note: r.note ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin");
  revalidatePath(`/admin/profesores/${providerId}`);
  return { ok: DONE[r.decision] };
}
