"use client";

import { useActionState } from "react";
import { CREDENTIAL_VALIDITY_OPTIONS, SUBJECTS, type VerificationStatus } from "@profetopia/shared";
import { reviewProvider, type ReviewState } from "@/app/actions/admin";
import { ChipGroup } from "./chips";
import { FormError, TextArea } from "./field";

const initial: ReviewState = {};
const subjectName = new Map(SUBJECTS.map((s) => [s.code as string, s.name]));

export function ReviewForms({
  providerId,
  status,
  requested,
}: {
  providerId: string;
  status: VerificationStatus;
  requested: { subject_code: string; status: string }[];
}) {
  const [state, action, pending] = useActionState(reviewProvider, initial);
  const canVerify = status === "pending" || status === "suspended";

  if (state.ok) {
    return (
      <p role="status" className="rounded-xl border-2 border-ok/50 bg-sheet px-4 py-3 font-bold text-ok">
        {state.ok}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <FormError message={state.error} />

      {canVerify && (
        <form action={action} className="space-y-5 rounded-2xl border-2 border-ok/50 bg-sheet p-5">
          <input type="hidden" name="providerId" value={providerId} />
          <input type="hidden" name="decision" value="verify" />
          <h3 className="font-display text-xl font-bold text-text">Verificar</h3>
          <ChipGroup
            legend="Materias que apruebas"
            hint="Solo las que el título respalda."
            name="approvedSubjects"
            multiple
            selected={requested.filter((r) => r.status !== "rejected").map((r) => r.subject_code)}
            options={requested.map((r) => ({ value: r.subject_code, label: subjectName.get(r.subject_code) ?? r.subject_code }))}
          />
          <ChipGroup
            legend="Los certificados valen"
            hint="Desde hoy."
            name="validMonths"
            selected="12"
            options={CREDENTIAL_VALIDITY_OPTIONS.map((m) => ({ value: String(m), label: `${m} meses` }))}
          />
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Guardando…" : "Verificar profesor"}
          </button>
        </form>
      )}

      {status === "pending" && (
        <form action={action} className="space-y-4 rounded-2xl border-2 border-danger/40 bg-sheet p-5">
          <input type="hidden" name="providerId" value={providerId} />
          <input type="hidden" name="decision" value="reject" />
          <h3 className="font-display text-xl font-bold text-text">Rechazar</h3>
          <TextArea label="Motivo (el profesor lo leerá)" name="note" minLength={5} maxLength={1000} rows={3} required />
          <button type="submit" className="btn btn-danger" disabled={pending}>
            Rechazar postulación
          </button>
        </form>
      )}

      {status === "verified" && (
        <form action={action} className="space-y-4 rounded-2xl border-2 border-danger/40 bg-sheet p-5">
          <input type="hidden" name="providerId" value={providerId} />
          <input type="hidden" name="decision" value="suspend" />
          <h3 className="font-display text-xl font-bold text-text">Suspender</h3>
          <p className="text-muted">Deja de aparecer en las búsquedas. Se puede volver a verificar.</p>
          <TextArea label="Motivo (el profesor lo leerá)" name="note" minLength={5} maxLength={1000} rows={3} required />
          <button type="submit" className="btn btn-danger" disabled={pending}>
            Suspender profesor
          </button>
        </form>
      )}

      {(status === "unsubmitted" || status === "rejected") && (
        <p className="text-muted">No hay nada que decidir hasta que el profesor envíe su postulación.</p>
      )}
    </div>
  );
}
