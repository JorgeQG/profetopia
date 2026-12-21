/**
 * Cumple la promesa que un comentario no puede cumplir: "las reglas viven en
 * la base y en packages/shared; si cambias una, cambia la otra".
 *
 * Lee las migraciones y falla apenas TypeScript y SQL difieren en un estado,
 * una transición, una constante, un peso o un catálogo cerrado. Una lista
 * cerrada nueva (motivos, permisos, enlaces reservados) se agrega aquí.
 *
 * Si una prueba falla, no edites la expectativa: reconcilia las dos
 * definiciones y decide cuál tenía razón.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALLOWED_TRANSITIONS, BOOKING_STATUSES, CALENDAR_HOLDING_STATUSES } from "./booking-state";
import {
  ALLOWED_DURATIONS,
  LEVELS,
  MODALITIES,
  PARTY_SIZE_LIMIT,
  PROVIDER_FEATURES,
  SUBJECTS,
} from "./catalog";
import {
  ACK_WINDOW_HOURS,
  BOOKING_HORIZON_DAYS,
  CHECKOUT_HOLD_MINUTES,
  COMMISSION_DEFAULT_PCT,
  COMMISSION_MAX_PCT,
  COMMISSION_MIN_PCT,
  FREE_CANCELLATION_HOURS,
  LAUNCH_COMMISSION_PCT,
  LAUNCH_PROGRAM_BOOKINGS,
  LAUNCH_PROGRAM_MONTHS,
  LISTING_WEIGHT_COMMISSION,
  LISTING_WEIGHT_RATING,
  NO_REVIEWS_RATING,
  RATING_CEILING,
  RATING_FLOOR,
  QUOTE_TTL_DAYS,
  VAT_BP,
} from "./pricing";
import {
  ADMIN_PERMISSIONS,
  CL_MOBILE_REGEX,
  CREDENTIAL_VALIDITY_MAX_MONTHS,
  CREDENTIAL_VALIDITY_MIN_MONTHS,
  PROVIDER_BIO_MIN_CHARS,
  PROVIDER_DOCUMENT_KINDS,
  VERIFICATION_STATUSES,
} from "./registration";

const MIGRATIONS_DIR = process.env.MIGRATIONS_DIR ?? join(import.meta.dirname, "../../../supabase/migrations");

/** Todas las migraciones, en orden: una definición posterior reemplaza a la anterior. */
const sql = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(MIGRATIONS_DIR, f), "utf8"))
  .join("\n");

/** Cuerpo de la ÚLTIMA definición de una función (`create [or replace] function public.<name>`). */
function lastFunctionBody(name: string): string {
  const re = new RegExp(`create (?:or replace )?function public\\.${name}\\s*\\([\\s\\S]*?\\$\\$([\\s\\S]*?)\\$\\$`, "gi");
  const matches = [...sql.matchAll(re)];
  if (matches.length === 0) throw new Error(`No encontré la función ${name} en las migraciones`);
  return matches[matches.length - 1]![1]!;
}

function constantFunction(name: string): number {
  const m = lastFunctionBody(name).match(/select\s+(-?[\d.]+)/i);
  if (!m) throw new Error(`${name} no devuelve una constante`);
  return Number(m[1]);
}

function quotedList(text: string): string[] {
  return [...text.matchAll(/'([a-z_-]+)'/g)].map((m) => m[1]!);
}

/** Filas (code, name) del ÚLTIMO insert de catálogo en una tabla. */
function catalogRows(table: string): { code: string; name: string }[] {
  const re = new RegExp(`insert into public\\.${table} \\(code, name, sort\\) values([\\s\\S]*?);`, "gi");
  const matches = [...sql.matchAll(re)];
  if (matches.length === 0) throw new Error(`No encontré el catálogo ${table}`);
  return [...matches[matches.length - 1]![1]!.matchAll(/\('([^']+)', '([^']+)', \d+\)/g)].map((m) => ({
    code: m[1]!,
    name: m[2]!,
  }));
}

describe("estados de la reserva", () => {
  it("el enum de la base tiene los mismos estados", () => {
    const m = sql.match(/create type public\.booking_status as enum \(([\s\S]*?)\)/i);
    expect(m, "falta el enum booking_status").toBeTruthy();
    expect(new Set(quotedList(m![1]!))).toEqual(new Set(BOOKING_STATUSES));
  });

  it("las transiciones son las mismas", () => {
    const body = lastFunctionBody("booking_transition_allowed");
    const fromSql: Record<string, string[]> = {};
    for (const m of body.matchAll(/when '([a-z_]+)'\s+then\s+to_status in \(([^)]*)\)/gi)) {
      fromSql[m[1]!] = quotedList(m[2]!);
    }
    for (const status of BOOKING_STATUSES) {
      expect(new Set(fromSql[status] ?? []), `transiciones desde ${status}`).toEqual(
        new Set(ALLOWED_TRANSITIONS[status]),
      );
    }
  });

  it("los estados que ocupan la agenda son los de la restricción EXCLUDE", () => {
    const constraints = [...sql.matchAll(/constraint bookings_no_overlap exclude[\s\S]*?where \(status in \(([^)]*)\)\)/gi)];
    expect(constraints.length, "falta bookings_no_overlap").toBeGreaterThan(0);
    const last = constraints[constraints.length - 1]![1]!;
    expect(new Set(quotedList(last))).toEqual(new Set(CALENDAR_HOLDING_STATUSES));
  });

  it("y los mismos que revisa la elegibilidad", () => {
    const body = lastFunctionBody("offering_is_eligible");
    const m = body.match(/b\.status in \(([^)]*)\)/i);
    expect(m, "offering_is_eligible no revisa los estados").toBeTruthy();
    expect(new Set(quotedList(m![1]!))).toEqual(new Set(CALENDAR_HOLDING_STATUSES));
  });
});

describe("constantes", () => {
  it("IVA, checkout, cotización y plazos", () => {
    expect(constantFunction("vat_bp")).toBe(VAT_BP);
    expect(constantFunction("checkout_hold_minutes")).toBe(CHECKOUT_HOLD_MINUTES);
    expect(constantFunction("quote_ttl_days")).toBe(QUOTE_TTL_DAYS);
    expect(constantFunction("ack_window_hours")).toBe(ACK_WINDOW_HOURS);
    expect(constantFunction("booking_horizon_days")).toBe(BOOKING_HORIZON_DAYS);
    expect(constantFunction("free_cancellation_hours")).toBe(FREE_CANCELLATION_HOURS);
  });

  it("programa de lanzamiento", () => {
    expect(constantFunction("launch_commission_pct")).toBe(LAUNCH_COMMISSION_PCT);
    expect(constantFunction("launch_program_bookings")).toBe(LAUNCH_PROGRAM_BOOKINGS);
    expect(constantFunction("launch_program_months")).toBe(LAUNCH_PROGRAM_MONTHS);
  });

  it("rango y valor por defecto de la comisión", () => {
    const m = sql.match(/commission_pct smallint not null default (\d+) check \(commission_pct between (\d+) and (\d+)\)/i);
    expect(m, "falta el check de commission_pct").toBeTruthy();
    expect(Number(m![1])).toBe(COMMISSION_DEFAULT_PCT);
    expect(Number(m![2])).toBe(COMMISSION_MIN_PCT);
    expect(Number(m![3])).toBe(COMMISSION_MAX_PCT);
  });

  it("pesos del posicionamiento", () => {
    const weights = [...lastFunctionBody("listing_score").matchAll(/(0\.\d+)\s*\*/g)].map((m) => Number(m[1]));
    expect(weights).toEqual([LISTING_WEIGHT_RATING, LISTING_WEIGHT_COMMISSION]);
    const m = lastFunctionBody("listing_score").match(/else ([\d.]+) end\) - ([\d.]+)\) \/ ([\d.]+)\)/);
    expect(m && [Number(m[1]), Number(m[2]), Number(m[3])]).toEqual([
      NO_REVIEWS_RATING,
      RATING_FLOOR,
      RATING_CEILING - RATING_FLOOR,
    ]);
  });
});

describe("catálogos cerrados", () => {
  it("modalidades", () => {
    expect(quotedList(lastFunctionBody("modality_codes"))).toEqual([...MODALITIES]);
  });

  it("rasgos del profesor", () => {
    expect(quotedList(lastFunctionBody("provider_feature_codes"))).toEqual([...PROVIDER_FEATURES]);
  });

  it("duraciones y máximo de alumnos", () => {
    const durations = [...lastFunctionBody("allowed_durations").matchAll(/\d+/g)].map((m) => Number(m[0]));
    expect(durations).toEqual([...ALLOWED_DURATIONS]);
    expect(constantFunction("party_size_limit")).toBe(PARTY_SIZE_LIMIT);
  });

  it("materias (código y nombre)", () => {
    expect(catalogRows("subjects")).toEqual(SUBJECTS.map(({ code, name }) => ({ code, name })));
  });

  it("niveles (código y nombre)", () => {
    expect(catalogRows("levels")).toEqual(LEVELS.map(({ code, name }) => ({ code, name })));
  });
});

describe("registro y verificación", () => {
  it("documentos del profesor", () => {
    expect(quotedList(lastFunctionBody("provider_document_kinds"))).toEqual([...PROVIDER_DOCUMENT_KINDS]);
  });

  it("estados de verificación", () => {
    const m = sql.match(/verification_status in \(([^)]*)\)\)/);
    expect(m && quotedList(m[1]!)).toEqual([...VERIFICATION_STATUSES]);
  });

  it("permisos del equipo", () => {
    const m = sql.match(/permission in \(([^)]*)\)\)/);
    expect(m && quotedList(m[1]!)).toEqual([...ADMIN_PERMISSIONS]);
  });

  it("celular chileno", () => {
    const m = sql.match(/phone ~ '([^']+)'/);
    expect(m?.[1]).toBe(CL_MOBILE_REGEX.source);
  });

  it("vigencia de certificados y largo de la presentación", () => {
    const body = lastFunctionBody("admin_review_provider");
    const m = body.match(/p_valid_months not between (\d+) and (\d+)/);
    expect([Number(m?.[1]), Number(m?.[2])]).toEqual([CREDENTIAL_VALIDITY_MIN_MONTHS, CREDENTIAL_VALIDITY_MAX_MONTHS]);
    expect(lastFunctionBody("submit_provider_application")).toContain(`< ${PROVIDER_BIO_MIN_CHARS}`);
  });
});
