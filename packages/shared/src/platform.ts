export const APP_NAME = "Profetopía";

/** Toda fecha y hora del negocio se interpreta en esta zona. Espejo SQL: app_tz(). */
export const APP_TIME_ZONE = "America/Santiago";

export const APP_LOCALE = "es-CL";

/** Formatea pesos chilenos enteros: 35000 → "$35.000". */
export function formatClp(amountClp: number): string {
  if (!Number.isSafeInteger(amountClp)) {
    throw new RangeError(`formatClp espera un entero, recibió ${amountClp}`);
  }
  const sign = amountClp < 0 ? "-" : "";
  const digits = Math.abs(amountClp)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}$${digits}`;
}
