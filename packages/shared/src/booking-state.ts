/**
 * La máquina de estados de la reserva.
 *
 * Espejo de `public.booking_transition_allowed` en
 * supabase/migrations (núcleo: 20261220120000_core.sql). La base es la que la hace cumplir;
 * esta copia existe para que la interfaz decida qué botones mostrar sin
 * ir a la base.
 *
 * Si cambias una, cambia la otra: `sql-parity.test.ts` falla el build
 * cuando difieren.
 */

export const BOOKING_STATUSES = [
  'pending_payment',
  'expired',
  'confirmed',
  'acknowledged',
  'rejected',
  'in_progress',
  'completed',
  'cancelled',
  'disputed',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const ALLOWED_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
  // Checkout: paga, o pierde el horario.
  pending_payment: ['confirmed', 'expired', 'cancelled'],
  // Pagada. El profesor confirma, o rechaza y recibe la penalización.
  confirmed: ['acknowledged', 'rejected', 'in_progress', 'cancelled', 'disputed'],
  acknowledged: ['in_progress', 'cancelled', 'disputed'],
  in_progress: ['completed', 'disputed'],
  completed: ['disputed'],
  disputed: ['completed', 'cancelled'],
  // Terminales.
  rejected: [],
  expired: [],
  cancelled: [],
};

/**
 * Estados que ocupan la agenda del profesor.
 *
 * 'pending_payment' está a propósito: como el pago es lo que confirma, el
 * horario se toma desde que empieza el checkout, o dos apoderados pagan la
 * misma hora con el mismo profesor.
 */
export const CALENDAR_HOLDING_STATUSES: readonly BookingStatus[] = [
  'pending_payment',
  'confirmed',
  'acknowledged',
  'in_progress',
];

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function isTerminal(status: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}

export function holdsCalendar(status: BookingStatus): boolean {
  return CALENDAR_HOLDING_STATUSES.includes(status);
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: BookingStatus,
    readonly to: BookingStatus,
  ) {
    super(`Transición inválida: ${from} → ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}
