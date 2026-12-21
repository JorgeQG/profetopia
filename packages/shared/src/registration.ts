/**
 * Registro por rol y verificación del profesor (Fase 2). Espejo de
 * supabase/migrations/20261221120000_registro.sql; sql-parity.test.ts compara
 * las listas cerradas y los límites. Los esquemas Zod validan cada entrada en el
 * servidor antes de llegar a la base, que vuelve a validar.
 */

import { z } from "zod";
import { LEVELS, MODALITIES, PROVIDER_FEATURES, SUBJECTS } from "./catalog";

/** Documentos que todo profesor sube para postular. */
export const PROVIDER_DOCUMENT_KINDS = ["id_card", "degree", "inhabilidades", "antecedentes"] as const;
export type ProviderDocumentKind = (typeof PROVIDER_DOCUMENT_KINDS)[number];

export const PROVIDER_DOCUMENT_LABELS: Readonly<Record<ProviderDocumentKind, { title: string; hint: string }>> = {
  id_card: { title: "Cédula de identidad", hint: "Foto o PDF de ambos lados." },
  degree: { title: "Título profesional", hint: "Copia del título o certificado de título." },
  inhabilidades: {
    title: "Inhabilidades para trabajar con menores",
    hint: "Certificado del Registro Civil, gratis en línea.",
  },
  antecedentes: { title: "Certificado de antecedentes", hint: "Para fines especiales, del Registro Civil." },
};

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic"] as const;

/** Estados de verificación (columna providers.verification_status del núcleo). */
export const VERIFICATION_STATUSES = ["unsubmitted", "pending", "verified", "rejected", "suspended"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const VERIFICATION_LABELS: Readonly<Record<VerificationStatus, string>> = {
  unsubmitted: "Sin enviar",
  pending: "En revisión",
  verified: "Verificado",
  rejected: "Rechazado",
  suspended: "Suspendido",
};

/** Permisos del equipo ('all' concede todos). */
export const ADMIN_PERMISSIONS = ["all", "verify_providers"] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ADMIN_DECISIONS = ["verify", "reject", "suspend"] as const;
export type AdminDecision = (typeof ADMIN_DECISIONS)[number];

/** Meses de vigencia de los certificados que el equipo puede fijar al verificar. */
export const CREDENTIAL_VALIDITY_MIN_MONTHS = 1;
export const CREDENTIAL_VALIDITY_MAX_MONTHS = 24;
export const CREDENTIAL_VALIDITY_OPTIONS = [3, 6, 12, 24] as const;

/** Mínimo de letras de la presentación del profesor para postular. */
export const PROVIDER_BIO_MIN_CHARS = 40;

/** Celular chileno en formato E.164: +569 y 8 dígitos. */
export const CL_MOBILE_REGEX = /^\+569[0-9]{8}$/;

/** "9 1234 5678", "+56 9 1234 5678" o "912345678" → "+56912345678" (o null si no calza). */
export function normalizeChileanMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("56") ? digits.slice(2) : digits;
  const phone = `+56${local}`;
  return CL_MOBILE_REGEX.test(phone) ? phone : null;
}

const subjectCodes = SUBJECTS.map((s) => s.code) as [string, ...string[]];
const levelCodes = LEVELS.map((l) => l.code) as [string, ...string[]];

const email = z.string().trim().toLowerCase().email("Escribe un correo válido.");
const password = z.string().min(8, "La contraseña necesita al menos 8 caracteres.").max(72);
const fullName = z.string().trim().min(2, "Escribe tu nombre.").max(80);

export const signInSchema = z.object({ email, password: z.string().min(1, "Escribe tu contraseña.") });

export const ACCOUNT_KINDS = ["guardian", "adult_learner", "provider"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const signUpSchema = z.object({
  kind: z.enum(ACCOUNT_KINDS, { message: "Elige cómo vas a usar Profetopía." }),
  fullName,
  email,
  password,
});

export const phoneSchema = z
  .string()
  .transform((v, ctx) => {
    const phone = normalizeChileanMobile(v);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Escribe un celular chileno: 9 y 8 dígitos." });
      return z.NEVER;
    }
    return phone;
  });

export const learnerSchema = z.object({
  fullName: z.string().trim().min(2, "Escribe el nombre del alumno.").max(80),
  levelCode: z.enum(levelCodes, { message: "Elige el nivel." }),
  needsNee: z.boolean(),
  neeNotes: z.string().trim().max(1000, "Máximo 1.000 caracteres.").optional(),
});

export const providerProfileSchema = z.object({
  displayName: z.string().trim().min(3, "Escribe tu nombre como lo verán los apoderados.").max(60),
  degreeTitle: z.string().trim().min(5, "Escribe tu título.").max(120),
  degreeInstitution: z.string().trim().min(3, "Escribe la institución.").max(120),
  bio: z
    .string()
    .trim()
    .min(PROVIDER_BIO_MIN_CHARS, `Cuéntales cómo haces clases (al menos ${PROVIDER_BIO_MIN_CHARS} letras).`)
    .max(2000),
  subjects: z.array(z.enum(subjectCodes)).min(1, "Elige al menos una materia."),
  modalities: z.array(z.enum(MODALITIES)).min(1, "Elige al menos una modalidad."),
  homeAreaCode: z.string().trim().min(1).nullable(),
  features: z.array(z.enum(PROVIDER_FEATURES)),
});

export const adminReviewSchema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("verify"),
    approvedSubjects: z.array(z.enum(subjectCodes)).min(1, "Aprueba al menos una materia."),
    validMonths: z.coerce
      .number()
      .int()
      .min(CREDENTIAL_VALIDITY_MIN_MONTHS)
      .max(CREDENTIAL_VALIDITY_MAX_MONTHS, "Elige la vigencia de los certificados."),
    note: z.string().trim().max(1000).optional(),
  }),
  z.object({
    decision: z.enum(["reject", "suspend"]),
    note: z.string().trim().min(5, "Escribe el motivo: el profesor lo leerá.").max(1000),
  }),
]);
