"use client";

import { useActionState, useEffect, useRef } from "react";
import { LEVELS } from "@profetopia/shared";
import { addLearner, updatePhone, type AccountFormState } from "@/app/actions/account";
import { ChipGroup } from "./chips";
import { Field, FormError, TextArea } from "./field";

const initial: AccountFormState = {};

export function PhoneForm({ phone }: { phone: string | null }) {
  const [state, action, pending] = useActionState(updatePhone, initial);
  return (
    <form action={action} className="space-y-3" noValidate>
      <Field
        label="Celular (para avisos de tus clases)"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="9 1234 5678"
        defaultValue={phone ? phone.replace("+56", "") : ""}
        error={state.fieldErrors?.phone}
      />
      <FormError message={state.error} />
      {state.ok && (
        <p role="status" className="font-bold text-ok">
          {state.ok}
        </p>
      )}
      <button type="submit" className="btn btn-secondary" disabled={pending}>
        {pending ? "Guardando…" : "Guardar celular"}
      </button>
    </form>
  );
}

export function LearnerForm({ defaultName, defaultLevel }: { defaultName?: string; defaultLevel?: string }) {
  const [state, action, pending] = useActionState(addLearner, initial);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="space-y-5" noValidate>
      <Field
        label="Nombre del alumno"
        name="fullName"
        autoComplete="off"
        defaultValue={defaultName}
        required
        error={state.fieldErrors?.fullName}
      />
      <ChipGroup
        legend="Nivel"
        name="levelCode"
        selected={defaultLevel ?? "media"}
        options={LEVELS.map((l) => ({ value: l.code, label: l.name }))}
      />
      <fieldset className="nee-toggle space-y-3">
        <legend className="mb-1 font-bold text-text">¿Necesita apoyo NEE?</legend>
        <label className="chip">
          <input type="checkbox" name="needsNee" value="si" />
          Sí, tiene necesidades educativas especiales
        </label>
        <div className="nee-notes">
          <TextArea
            label="Qué le ayuda (opcional, solo lo verá su profe)"
            name="neeNotes"
            maxLength={1000}
            rows={3}
            error={state.fieldErrors?.neeNotes}
          />
        </div>
      </fieldset>
      <FormError message={state.error} />
      {state.ok && (
        <p role="status" className="font-bold text-ok">
          {state.ok}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Agregando…" : "Agregar alumno"}
      </button>
    </form>
  );
}
