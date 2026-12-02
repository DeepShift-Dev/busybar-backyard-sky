// Units of time in milliseconds, and an angle helper, shared by the sky maths and the app.

export const MINUTE = 60000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** An angle in degrees brought into -180..180, for differences between two directions or longitudes. */
export function wrap180(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}
