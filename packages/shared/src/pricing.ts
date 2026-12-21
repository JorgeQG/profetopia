/**
 * Dinero y plazos: constantes y fórmulas, espejo exacto de las funciones SQL de
 * supabase/migrations (núcleo: 20261220120000_core.sql): `vat_bp`,
 * `div_round_half_up`, `net_of_vat_clp`, `commission_of_clp`,
 * `lesson_subtotal_clp`, `listing_score`, `booking_blocked_range` y las
 * constantes de plazos y del programa de lanzamiento.
 *
 * Reglas:
 * - Montos enteros en pesos chilenos (CLP no tiene decimales).
 * - Redondeo con aritmética entera, mitad hacia arriba, igual que en SQL.
 * - Nada de esto se calcula con datos del cliente: el servidor lo hace en
 *   cada cotización y reserva, y la reserva lo guarda congelado.
 */

import type { ModalityGroup } from "./catalog";

/**
 * IVA en puntos base (1900 = 19%). SUPUESTO hasta confirmarlo con el contador
 * (docs/pendientes.md): si las clases están exentas, pasa a 0 aquí y en SQL.
 */
export const VAT_BP = 1900;
export const COMMISSION_MIN_PCT = 15;
export const COMMISSION_MAX_PCT = 30;
export const COMMISSION_DEFAULT_PCT = 20;
export const CHECKOUT_HOLD_MINUTES = 30;
export const QUOTE_TTL_DAYS = 7;

/** El profesor acusa recibo dentro de 12 h desde el pago o antes del inicio, lo que ocurra primero. */
export const ACK_WINDOW_HOURS = 12;
/** Hasta cuántos días adelante se puede reservar. */
export const BOOKING_HORIZON_DAYS = 90;
/** El cliente cancela con reembolso si faltan más de 48 h. */
export const FREE_CANCELLATION_HOURS = 48;

/** Programa de lanzamiento: 7% en las 3 primeras clases, durante los 3 primeros meses. */
export const LAUNCH_COMMISSION_PCT = 7;
export const LAUNCH_PROGRAM_BOOKINGS = 3;
export const LAUNCH_PROGRAM_MONTHS = 3;

/** Pesos del posicionamiento: calificación y puja de comisión. */
export const LISTING_WEIGHT_RATING = 0.65;
export const LISTING_WEIGHT_COMMISSION = 0.35;
/** Escala de notas chilena (pedido del usuario, 2026-12-22): de 1,0 a 7,0, con un decimal. */
export const RATING_MIN = 1;
export const RATING_MAX = 7;
/** Desde 4,0 la nota es azul (aprobada); bajo 4,0, roja. */
export const PASSING_RATING = 4;
/** La nota se normaliza sobre 4,0–7,0: las notas reales viven ahí. */
export const RATING_FLOOR = 4;
export const RATING_CEILING = 7;
/** Un profesor sin reseñas cuenta como 5,5, para no quedar sepultado. */
export const NO_REVIEWS_RATING = 5.5;

function assertNonNegativeInt(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} debe ser un entero no negativo (recibí ${value})`);
  }
}

/** round(n / d), mitad hacia arriba, solo con enteros. Igual a `div_round_half_up` en SQL. */
export function divRoundHalfUp(n: number, d: number): number {
  assertNonNegativeInt(n, "n");
  if (!Number.isSafeInteger(d) || d <= 0) throw new RangeError(`d debe ser un entero positivo (recibí ${d})`);
  const q = 2 * n + d;
  return (q - (q % (2 * d))) / (2 * d);
}

/** Total con IVA → neto. */
export function netOfVatClp(totalClp: number, vatBp: number = VAT_BP): number {
  assertNonNegativeInt(totalClp, "totalClp");
  return divRoundHalfUp(totalClp * 10_000, 10_000 + vatBp);
}

export function commissionOfClp(netClp: number, commissionPct: number): number {
  assertNonNegativeInt(netClp, "netClp");
  assertNonNegativeInt(commissionPct, "commissionPct");
  return divRoundHalfUp(netClp * commissionPct, 100);
}

/** Valor por alumno-hora × alumnos × minutos / 60. Igual a `lesson_subtotal_clp` en SQL. */
export function lessonSubtotalClp(perLearnerHourClp: number, partySize: number, durationMin: number): number {
  assertNonNegativeInt(perLearnerHourClp, "perLearnerHourClp");
  assertNonNegativeInt(partySize, "partySize");
  assertNonNegativeInt(durationMin, "durationMin");
  return divRoundHalfUp(perLearnerHourClp * partySize * durationMin, 60);
}

export interface PriceTier {
  modalityGroup: ModalityGroup;
  /** Desde cuántos alumnos aplica. */
  minParty: number;
  perLearnerHourClp: number;
}

/**
 * El tramo que aplica: el de mayor `minParty ≤ partySize` dentro del grupo de
 * modalidad. `null` si no hay (la clase no se ofrece). Igual a `offering_subtotal_clp`.
 */
export function tierFor(tiers: readonly PriceTier[], group: ModalityGroup, partySize: number): PriceTier | null {
  let best: PriceTier | null = null;
  for (const t of tiers) {
    if (t.modalityGroup !== group || t.minParty > partySize) continue;
    if (best === null || t.minParty > best.minParty) best = t;
  }
  return best;
}

export interface PriceSplit {
  totalClp: number;
  netTotalClp: number;
  saleVatClp: number;
  commissionClp: number;
  providerPayoutClp: number;
}

/**
 * Reparto de una venta con IVA incluido (modelo "Profetopía vende la clase").
 * Las partes siempre suman el total.
 */
export function priceSplit(totalClp: number, commissionPct: number, vatBp: number = VAT_BP): PriceSplit {
  const netTotalClp = netOfVatClp(totalClp, vatBp);
  const commissionClp = commissionOfClp(netTotalClp, commissionPct);
  return {
    totalClp,
    netTotalClp,
    saleVatClp: totalClp - netTotalClp,
    commissionClp,
    providerPayoutClp: netTotalClp - commissionClp,
  };
}

/**
 * Tasa de una reserva. El lanzamiento REEMPLAZA la tasa (no se suma al
 * recargo); si no, puja + recargo vigente. Se congela en la reserva.
 */
export function effectiveCommissionPct(
  bidPct: number,
  surchargePct: number,
  surchargeActive: boolean,
  launchProgram = false,
): number {
  if (launchProgram) return LAUNCH_COMMISSION_PCT;
  return bidPct + (surchargeActive ? surchargePct : 0);
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

/**
 * Puntaje del catálogo. Se calcula sobre la PUJA, nunca sobre la tasa
 * efectiva: recargos, lanzamiento y descuentos no mueven el orden.
 */
export function listingScore(ratingAvg: number | null, ratingCount: number, bidPct: number): number {
  const rating = ratingCount > 0 && ratingAvg !== null ? ratingAvg : NO_REVIEWS_RATING;
  const ratingNorm = clamp01((rating - RATING_FLOOR) / (RATING_CEILING - RATING_FLOOR));
  const commissionNorm = clamp01((bidPct - COMMISSION_MIN_PCT) / (COMMISSION_MAX_PCT - COMMISSION_MIN_PCT));
  return LISTING_WEIGHT_RATING * ratingNorm + LISTING_WEIGHT_COMMISSION * commissionNorm;
}

/**
 * Minutos que aparta una clase en la agenda: el margen de traslado se suma
 * antes y después solo si es a domicilio. Igual a `booking_blocked_range`.
 */
export function blockedRange(
  startsAt: Date,
  durationMin: number,
  modality: "online" | "at_client" | "at_provider",
  travelBufferMin: number,
): { from: Date; to: Date } {
  const buffer = modality === "at_client" ? travelBufferMin : 0;
  return {
    from: new Date(startsAt.getTime() - buffer * 60_000),
    to: new Date(startsAt.getTime() + (durationMin + buffer) * 60_000),
  };
}

/** Plazo para acusar recibo: 12 h desde el pago o el inicio, lo que ocurra primero. */
export function ackDeadline(paidAt: Date, startsAt: Date): Date {
  const window = new Date(paidAt.getTime() + ACK_WINDOW_HOURS * 3_600_000);
  return window < startsAt ? window : startsAt;
}

/** Nota redondeada a un decimal (mitad hacia arriba), como en el colegio. */
export function roundRating(avg: number): number {
  return Math.round(avg * 10 + 1e-9) / 10;
}

/** 6.85 → "6,9"; 7 → "7,0". */
export function formatRating(avg: number): string {
  return roundRating(avg).toFixed(1).replace(".", ",");
}

/** Azul si aprueba (≥ 4,0), roja si no. */
export function ratingIsPassing(avg: number): boolean {
  return roundRating(avg) >= PASSING_RATING;
}
