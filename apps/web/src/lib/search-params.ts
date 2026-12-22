// Copia de apps/demo/src/lib/params.ts (la demo es un proyecto aparte y no se toca).
import {
  ALLOWED_DURATIONS,
  LEVELS,
  MODALITIES,
  PARTY_SIZE_LIMIT,
  SUBJECTS,
  type DurationMin,
  type LevelCode,
  type Modality,
  type SubjectCode,
} from "@profetopia/shared";

export const TZ = "America/Santiago";

export const TIMES = [
  "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
  "15:00", "16:00", "17:00", "18:00", "19:00", "20:00",
] as const;

export interface SearchInput {
  subject: SubjectCode;
  level: LevelCode;
  modality: Modality;
  area: string | null;
  day: string; // YYYY-MM-DD, hora de Chile
  time: string; // HH:MM
  duration: DurationMin;
  party: number;
  nee: boolean;
}

export interface DayOption {
  value: string;
  weekday: string;
  date: string;
}

type Params = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Fecha de hoy en Chile, como YYYY-MM-DD. */
function todayInChile(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function addDays(isoDay: string, n: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

/** Los próximos días que se pueden elegir: desde mañana y hasta el horizonte de 3 meses (90 días). */
export function upcomingDays(count = 90): DayOption[] {
  const today = todayInChile();
  const weekday = new Intl.DateTimeFormat("es-CL", { weekday: "short", timeZone: "UTC" });
  const date = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
  return Array.from({ length: count }, (_, i) => {
    const value = addDays(today, i + 1);
    const asDate = new Date(`${value}T12:00:00Z`);
    return { value, weekday: weekday.format(asDate).replace(".", ""), date: date.format(asDate).replace(".", "") };
  });
}

/** Primer día hábil con al menos 2 días de anticipación: calza con la agenda de los profesores de prueba. */
function defaultDay(days: DayOption[]): string {
  for (const d of days.slice(1)) {
    const dow = new Date(`${d.value}T12:00:00Z`).getUTCDay();
    if (dow >= 1 && dow <= 5) return d.value;
  }
  return days[1]!.value;
}

function oneOf<T extends string | number>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  const hit = allowed.find((a) => String(a) === value);
  return hit ?? fallback;
}

export function parseSearch(sp: Params, days: DayOption[], areaCodes: readonly string[]): SearchInput {
  const modality = oneOf(first(sp.modalidad), MODALITIES, "online");
  const rawArea = first(sp.comuna);
  const area = modality === "online" ? null : areaCodes.includes(rawArea ?? "") ? rawArea! : "nunoa";
  return {
    subject: oneOf(first(sp.materia), SUBJECTS.map((s) => s.code), "matematica"),
    level: oneOf(first(sp.nivel), LEVELS.map((l) => l.code), "media"),
    modality,
    area,
    day: oneOf(first(sp.dia), days.map((d) => d.value), defaultDay(days)),
    time: oneOf(first(sp.hora), TIMES, "16:00"),
    duration: Number(oneOf(first(sp.duracion), ALLOWED_DURATIONS.map(String), "60")) as DurationMin,
    party: Number(oneOf(first(sp.alumnos), Array.from({ length: PARTY_SIZE_LIMIT }, (_, i) => String(i + 1)), "1")),
    nee: first(sp.nee) === "si",
  };
}

/** Desfase de la zona horaria de Chile en un instante (ms), leyendo "GMT-03:00". */
function chileOffsetMs(instant: number): number {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" })
    .formatToParts(new Date(instant))
    .find((p) => p.type === "timeZoneName")?.value;
  const m = part?.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3])) * 60_000;
}

/** Fecha y hora de Chile → instante ISO (UTC). Respeta el horario de verano. */
export function chileToIso(day: string, time: string): string {
  const [y, mo, d] = day.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const naive = Date.UTC(y!, mo! - 1, d!, h!, mi!);
  const firstGuess = naive - chileOffsetMs(naive);
  return new Date(naive - chileOffsetMs(firstGuess)).toISOString();
}
