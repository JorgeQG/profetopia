/**
 * Catálogos cerrados de Profetopía. Espejo de supabase/migrations (núcleo:
 * 20261220120000_core.sql): tablas `subjects` y `levels`, y las funciones
 * `modality_codes`, `provider_feature_codes`, `allowed_durations`,
 * `party_size_limit` y `modality_group`. `sql-parity.test.ts` las compara.
 *
 * Las comunas (`areas`) no se copian aquí: la interfaz las lee de la base.
 */

export const SUBJECTS = [
  { code: "matematica", name: "Matemática" },
  { code: "lenguaje", name: "Lenguaje y Comunicación" },
  { code: "ingles", name: "Inglés" },
  { code: "historia", name: "Historia y Ciencias Sociales" },
  { code: "ciencias", name: "Ciencias Naturales" },
  { code: "biologia", name: "Biología" },
  { code: "fisica", name: "Física" },
  { code: "quimica", name: "Química" },
  { code: "filosofia", name: "Filosofía" },
  { code: "calculo", name: "Cálculo" },
  { code: "algebra", name: "Álgebra" },
  { code: "estadistica", name: "Estadística" },
  { code: "programacion", name: "Programación" },
] as const;

export type SubjectCode = (typeof SUBJECTS)[number]["code"];

export const LEVELS = [
  { code: "basica", name: "Educación básica" },
  { code: "media", name: "Educación media" },
  { code: "paes", name: "PAES" },
  { code: "universidad", name: "Universidad" },
] as const;

export type LevelCode = (typeof LEVELS)[number]["code"];

/** online · a domicilio · en el espacio del profesor. */
export const MODALITIES = ["online", "at_client", "at_provider"] as const;
export type Modality = (typeof MODALITIES)[number];

/** Cómo se llama cada modalidad en todo el sitio (docs/convenciones.md). */
export const MODALITY_LABELS: Readonly<Record<Modality, string>> = {
  online: "Online",
  at_client: "A domicilio",
  at_provider: "Donde el profe",
};

export type ModalityGroup = "online" | "in_person";

/** Un solo valor presencial: a domicilio y donde el profe comparten tramo. */
export function modalityGroup(modality: Modality): ModalityGroup {
  return modality === "online" ? "online" : "in_person";
}

/** Rasgos del profesor que filtran la búsqueda (hoy: experiencia en NEE). */
export const PROVIDER_FEATURES = ["nee"] as const;
export type ProviderFeature = (typeof PROVIDER_FEATURES)[number];

/** Duraciones de clase permitidas, en minutos. */
export const ALLOWED_DURATIONS = [60, 90, 120] as const;
export type DurationMin = (typeof ALLOWED_DURATIONS)[number];

/** Máximo de alumnos en una clase (individual o grupo pequeño). */
export const PARTY_SIZE_LIMIT = 4;
