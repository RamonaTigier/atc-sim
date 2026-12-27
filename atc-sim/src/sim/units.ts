/** Unit conversion. Only for the edges of the simulation and the format layer; the simulation itself uses SI throughout. */
export const KT = 0.514444; // 1 kt -> m/s
export const NM = 1852; // 1 NM -> m
export const FT = 0.3048; // 1 ft -> m
export const FPM = 0.00508; // 1 ft/min -> m/s

export const kt = (v: number) => v * KT;
export const toKt = (v: number) => v / KT;
export const nm = (v: number) => v * NM;
export const toNm = (v: number) => v / NM;
export const ft = (v: number) => v * FT;
export const toFt = (v: number) => v / FT;
export const fpm = (v: number) => v * FPM;
export const toFpm = (v: number) => v / FPM;

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

/** Normalise to [0, 360) */
export function norm360(deg: number): number {
  const d = deg % 360;
  return d < 0 ? d + 360 : d;
}

/** Signed angle difference a-b in (-180, 180] */
export function angleDiff(a: number, b: number): number {
  let d = norm360(a - b);
  if (d > 180) d -= 360;
  return d;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Descent gradient of a 3° glide path (m/m) */
export const GLIDE_SLOPE = Math.tan(3 * DEG);
