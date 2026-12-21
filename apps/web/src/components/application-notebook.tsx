"use client";

import { useActionState, useState } from "react";
import {
  MODALITIES,
  MODALITY_LABELS,
  PROVIDER_BIO_MIN_CHARS,
  PROVIDER_DOCUMENT_KINDS,
  SUBJECTS,
  type ProviderDocumentKind,
} from "@profetopia/shared";
import { submitApplication, type ApplicationState } from "@/app/actions/provider";
import { ChipGroup } from "./chips";
import { DocumentUpload } from "./document-upload";
import { Field, TextArea } from "./field";
import { Notebook } from "./notebook";
import { PhotoUpload } from "./photo-upload";

export interface ApplicationDefaults {
  providerId: string;
  displayName: string;
  degreeTitle: string;
  degreeInstitution: string;
  bio: string;
  subjects: string[];
  modalities: string[];
  homeAreaCode: string | null;
  nee: boolean;
  documents: Partial<Record<ProviderDocumentKind, string>>;
  photoPath: string | null;
}

const initial: ApplicationState = {};

export function ApplicationNotebook({
  defaults,
  areas,
}: {
  defaults: ApplicationDefaults;
  areas: readonly { code: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(submitApplication, initial);
  const [uploaded, setUploaded] = useState<Set<ProviderDocumentKind>>(
    () => new Set(PROVIDER_DOCUMENT_KINDS.filter((k) => defaults.documents[k])),
  );
  const missing = PROVIDER_DOCUMENT_KINDS.length - uploaded.size;

  return (
    <form action={action}>
      <Notebook
        label="Postulación de profesor en tres hojas"
        pages={[
          {
            title: "Tu título",
            note: (f) => String(f.get("degreeTitle") ?? "").trim() || null,
            hint: "Así te presentamos a los apoderados.",
            content: (
              <>
                <PhotoUpload providerId={defaults.providerId} name={defaults.displayName} currentPath={defaults.photoPath} />
                <Field label="Nombre que verán los apoderados" name="displayName" defaultValue={defaults.displayName} minLength={3} maxLength={60} required />
                <Field
                  label="Título profesional"
                  name="degreeTitle"
                  placeholder="Profesora de Educación Media en Matemática"
                  defaultValue={defaults.degreeTitle}
                  minLength={5}
                  maxLength={120}
                  required
                />
                <Field
                  label="Institución que lo entregó"
                  name="degreeInstitution"
                  defaultValue={defaults.degreeInstitution}
                  minLength={3}
                  maxLength={120}
                  required
                />
                <TextArea
                  label={`Cómo haces clases (mínimo ${PROVIDER_BIO_MIN_CHARS} letras)`}
                  name="bio"
                  defaultValue={defaults.bio}
                  minLength={PROVIDER_BIO_MIN_CHARS}
                  maxLength={2000}
                  rows={5}
                  required
                />
              </>
            ),
          },
          {
            title: "Qué y dónde enseñas",
            note: (f) => {
              const n = f.getAll("subjects").length;
              return n ? `${n} ${n === 1 ? "materia" : "materias"}` : null;
            },
            hint: "El equipo aprueba cada materia según tu título.",
            content: (
              <>
                <ChipGroup
                  legend="Materias"
                  name="subjects"
                  multiple
                  minOneMessage="Elige al menos una materia."
                  selected={defaults.subjects}
                  options={SUBJECTS.map((s) => ({ value: s.code, label: s.name }))}
                />
                <ChipGroup
                  legend="Modalidades"
                  name="modalities"
                  multiple
                  minOneMessage="Elige al menos una modalidad."
                  selected={defaults.modalities}
                  options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABELS[m] }))}
                />
                <fieldset className="solo-presencial-profe">
                  <legend className="mb-1 font-bold text-text">Tu comuna</legend>
                  <p className="mb-2 text-sm text-muted">
                    Donde está tu espacio o desde donde sales a domicilio. Las comunas a las que vas las eliges después.
                  </p>
                  <div className="max-h-52 overflow-y-auto rounded-xl border border-paper-line bg-paper/60 p-2">
                    <div className="flex flex-wrap gap-2">
                      {areas.map((a) => (
                        <label key={a.code} className="chip">
                          <input type="radio" name="homeAreaCode" value={a.code} defaultChecked={a.code === defaults.homeAreaCode} />
                          {a.name}
                        </label>
                      ))}
                    </div>
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-1 font-bold text-text">Experiencia NEE</legend>
                  <p className="mb-2 text-sm text-muted">Los apoderados que buscan apoyo NEE solo ven a profes que lo marcan.</p>
                  <label className="chip">
                    <input type="checkbox" name="nee" value="si" defaultChecked={defaults.nee} />
                    Tengo experiencia con alumnos con NEE
                  </label>
                </fieldset>
              </>
            ),
          },
          {
            title: "Tus documentos",
            hint: "Solo los ve el equipo de Profetopía. PDF o foto, hasta 10 MB cada uno.",
            content: (
              <>
                <div className="space-y-3">
                  {PROVIDER_DOCUMENT_KINDS.map((k) => (
                    <DocumentUpload
                      key={k}
                      kind={k}
                      providerId={defaults.providerId}
                      existing={defaults.documents[k] ?? null}
                      onChange={(kind) => setUploaded((s) => new Set(s).add(kind))}
                    />
                  ))}
                </div>
                {state.errors && state.errors.length > 0 && (
                  <div role="alert" className="rounded-xl border border-danger/40 bg-sheet px-4 py-3 text-danger">
                    <p className="font-bold">Revisa esto antes de enviar:</p>
                    <ul className="mt-1 list-disc pl-5">
                      {state.errors.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ),
          },
        ]}
        submit={
          <div className="flex grow flex-col gap-2">
            <button type="submit" className="btn btn-primary" disabled={pending || missing > 0}>
              {pending ? "Enviando…" : "Enviar a revisión"}
            </button>
            {missing > 0 && (
              <p className="text-sm text-muted">
                {missing === 1 ? "Falta 1 documento." : `Faltan ${missing} documentos.`}
              </p>
            )}
          </div>
        }
      />
    </form>
  );
}
