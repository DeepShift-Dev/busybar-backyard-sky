// Positions of the Sun, the Moon and the five naked-eye planets, worked out on the bar with no network.
//
// Method: Paul Schlyter, "How to compute planetary positions" (stjarnhimlen.se/comp/ppcomp.html): Keplerian
// orbital elements of the date with their linear drift, the Moon's twelve largest longitude perturbations and
// five latitude ones, and the great Jupiter-Saturn terms. Stated accuracy: about 1-2 arcminutes. The test script
// tools/test_accuracy.ts checks it against NASA JPL Horizons.
//
// This file has no device imports, so Node can run it in tests as it is.

export const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export type Planet = "mercury" | "venus" | "mars" | "jupiter" | "saturn";
export type Body = "sun" | "moon" | Planet;
export const PLANETS: Planet[] = ["mercury", "venus", "mars", "jupiter", "saturn"];

export function isPlanet(body: Body): body is Planet {
  return body !== "sun" && body !== "moon";
}

/** A place on Earth in degrees: latitude north positive, longitude east positive. */
export type Place = { lat: number; lon: number };

/** Where something is in the sky: degrees. Azimuth from north through east. */
export type Seen = { alt: number; az: number };

/** Right ascension and declination of the date, degrees, and distance (AU, Earth radii for the Moon). */
export type Equatorial = { ra: number; dec: number; dist: number };

const sin = (x: number) => Math.sin(x * DEG);
const cos = (x: number) => Math.cos(x * DEG);
const atan2 = (y: number, x: number) => Math.atan2(y, x) * RAD;

/** An angle in 0..360. */
export function rev(x: number): number {
  return x - Math.floor(x / 360) * 360;
}

/** Schlyter's day number: days since 2000 Jan 0.0 UT (JD 2451543.5). */
export function dayNumber(ms: number): number {
  return ms / 86400000 - 10956;
}

type Elements = { N: number; i: number; w: number; a: number; e: number; M: number };

function elements(body: Body, d: number): Elements {
  switch (body) {
    case "sun":
      return { N: 0, i: 0, w: 282.9404 + 4.70935e-5 * d, a: 1, e: 0.016709 - 1.151e-9 * d, M: 356.047 + 0.9856002585 * d };
    case "moon":
      return {
        N: 125.1228 - 0.0529538083 * d,
        i: 5.1454,
        w: 318.0634 + 0.1643573223 * d,
        a: 60.2666,
        e: 0.0549,
        M: 115.3654 + 13.0649929509 * d,
      };
    case "mercury":
      return {
        N: 48.3313 + 3.24587e-5 * d,
        i: 7.0047 + 5.0e-8 * d,
        w: 29.1241 + 1.01444e-5 * d,
        a: 0.387098,
        e: 0.205635 + 5.59e-10 * d,
        M: 168.6562 + 4.0923344368 * d,
      };
    case "venus":
      return {
        N: 76.6799 + 2.4659e-5 * d,
        i: 3.3946 + 2.75e-8 * d,
        w: 54.891 + 1.38374e-5 * d,
        a: 0.72333,
        e: 0.006773 - 1.302e-9 * d,
        M: 48.0052 + 1.6021302244 * d,
      };
    case "mars":
      return {
        N: 49.5574 + 2.11081e-5 * d,
        i: 1.8497 - 1.78e-8 * d,
        w: 286.5016 + 2.92961e-5 * d,
        a: 1.523688,
        e: 0.093405 + 2.516e-9 * d,
        M: 18.6021 + 0.5240207766 * d,
      };
    case "jupiter":
      return {
        N: 100.4542 + 2.76854e-5 * d,
        i: 1.303 - 1.557e-7 * d,
        w: 273.8777 + 1.64505e-5 * d,
        a: 5.20256,
        e: 0.048498 + 4.469e-9 * d,
        M: 19.895 + 0.0830853001 * d,
      };
    case "saturn":
      return {
        N: 113.6634 + 2.3898e-5 * d,
        i: 2.4886 - 1.081e-7 * d,
        w: 339.3939 + 2.97661e-5 * d,
        a: 9.55475,
        e: 0.055546 - 9.499e-9 * d,
        M: 316.967 + 0.0334442282 * d,
      };
  }
}

/** True anomaly (deg) and distance from Kepler's equation. */
function orbit(el: Elements): { v: number; r: number } {
  const M = rev(el.M);
  const e = el.e;
  let E = M + e * RAD * sin(M) * (1 + e * cos(M));
  for (let k = 0; k < 8; k++) {
    const dE = (E - e * RAD * sin(E) - M) / (1 - e * cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-6) break;
  }
  const xv = el.a * (cos(E) - e);
  const yv = el.a * Math.sqrt(1 - e * e) * sin(E);
  return { v: atan2(yv, xv), r: Math.sqrt(xv * xv + yv * yv) };
}

/** Ecliptic position from elements: x, y, z in the elements' unit. */
function ecliptic(el: Elements): [number, number, number] {
  const { v, r } = orbit(el);
  const vw = v + el.w;
  return [
    r * (cos(el.N) * cos(vw) - sin(el.N) * sin(vw) * cos(el.i)),
    r * (sin(el.N) * cos(vw) + cos(el.N) * sin(vw) * cos(el.i)),
    r * sin(vw) * sin(el.i),
  ];
}

function toSpherical([x, y, z]: [number, number, number]): { lon: number; lat: number; r: number } {
  return { lon: rev(atan2(y, x)), lat: atan2(z, Math.sqrt(x * x + y * y)), r: Math.sqrt(x * x + y * y + z * z) };
}

function fromSpherical(lon: number, lat: number, r: number): [number, number, number] {
  return [r * cos(lon) * cos(lat), r * sin(lon) * cos(lat), r * sin(lat)];
}

function obliquity(d: number): number {
  return 23.4393 - 3.563e-7 * d;
}

/** The Sun's geocentric ecliptic position (AU) and its longitude. */
function sunEcliptic(d: number): { xyz: [number, number, number]; lon: number; r: number } {
  const el = elements("sun", d);
  const { v, r } = orbit(el);
  const lon = rev(v + el.w);
  return { xyz: [r * cos(lon), r * sin(lon), 0], lon, r };
}

/** The Sun's ecliptic longitude referred to the J2000 equinox (degrees), the measure meteor showers are timed by. */
export function sunLongitudeJ2000(ms: number): number {
  const d = dayNumber(ms);
  return rev(sunEcliptic(d).lon - 1.3972 * ((d - 1.5) / 36525));
}

/** The Moon's geocentric ecliptic position with the perturbations: degrees and Earth radii. */
function moonEcliptic(d: number): { lon: number; lat: number; r: number } {
  const m = elements("moon", d);
  const s = elements("sun", d);
  const base = toSpherical(ecliptic(m));
  const Ms = rev(s.M);
  const Mm = rev(m.M);
  const Ls = rev(s.M + s.w);
  const Lm = rev(m.M + m.w + m.N);
  const D = Lm - Ls;
  const F = Lm - m.N;
  const lon =
    base.lon -
    1.274 * sin(Mm - 2 * D) +
    0.658 * sin(2 * D) -
    0.186 * sin(Ms) -
    0.059 * sin(2 * Mm - 2 * D) -
    0.057 * sin(Mm - 2 * D + Ms) +
    0.053 * sin(Mm + 2 * D) +
    0.046 * sin(2 * D - Ms) +
    0.041 * sin(Mm - Ms) -
    0.035 * sin(D) -
    0.031 * sin(Mm + Ms) -
    0.015 * sin(2 * F - 2 * D) +
    0.011 * sin(Mm - 4 * D);
  const lat =
    base.lat -
    0.173 * sin(F - 2 * D) -
    0.055 * sin(Mm - F - 2 * D) -
    0.046 * sin(Mm + F - 2 * D) +
    0.033 * sin(F + 2 * D) +
    0.017 * sin(2 * Mm + F);
  const r = base.r - 0.58 * cos(Mm - 2 * D) - 0.46 * cos(2 * D);
  return { lon: rev(lon), lat, r };
}

/** A planet's heliocentric ecliptic position (AU), with the Jupiter-Saturn perturbations. */
function planetHeliocentric(p: Planet, d: number): { lon: number; lat: number; r: number } {
  const h = toSpherical(ecliptic(elements(p, d)));
  if (p !== "jupiter" && p !== "saturn") return h;
  const Mj = rev(elements("jupiter", d).M);
  const Ms = rev(elements("saturn", d).M);
  if (p === "jupiter") {
    h.lon +=
      -0.332 * sin(2 * Mj - 5 * Ms - 67.6) -
      0.056 * sin(2 * Mj - 2 * Ms + 21) +
      0.042 * sin(3 * Mj - 5 * Ms + 21) -
      0.036 * sin(Mj - 2 * Ms) +
      0.022 * cos(Mj - Ms) +
      0.023 * sin(2 * Mj - 3 * Ms + 52) -
      0.016 * sin(Mj - 5 * Ms - 69);
  } else {
    h.lon +=
      0.812 * sin(2 * Mj - 5 * Ms - 67.6) -
      0.229 * cos(2 * Mj - 4 * Ms - 2) +
      0.119 * sin(Mj - 2 * Ms - 3) +
      0.046 * sin(2 * Mj - 6 * Ms - 69) +
      0.014 * sin(Mj - 3 * Ms + 32);
    h.lat += -0.02 * cos(2 * Mj - 4 * Ms - 2) + 0.018 * sin(2 * Mj - 6 * Ms - 49);
  }
  return h;
}

/** Geocentric ecliptic rectangular position of any body (AU; Earth radii for the Moon). */
function geocentricEcliptic(body: Body, d: number): [number, number, number] {
  if (body === "sun") return sunEcliptic(d).xyz;
  if (body === "moon") {
    const m = moonEcliptic(d);
    return fromSpherical(m.lon, m.lat, m.r);
  }
  const h = planetHeliocentric(body, d);
  const [x, y, z] = fromSpherical(h.lon, h.lat, h.r);
  const s = sunEcliptic(d).xyz;
  return [x + s[0], y + s[1], z + s[2]];
}

function eclipticToEquatorial([x, y, z]: [number, number, number], d: number): Vec {
  const e = obliquity(d);
  return [x, y * cos(e) - z * sin(e), y * sin(e) + z * cos(e)];
}

/** Greenwich mean sidereal time, degrees. */
export function siderealTime(ms: number): number {
  return rev(280.46061837 + 360.98564736629 * (dayNumber(ms) - 1.5));
}

/** Earth radius in AU, for the observer's offset from the Earth's centre. */
const EARTH_RADIUS_AU = 6378.137 / 149597870.7;

/** The observer's geocentric equatorial position, in Earth radii. */
function observer(place: Place, ms: number): [number, number, number] {
  const u = Math.atan(0.99664719 * Math.tan(place.lat * DEG));
  const rhoSin = 0.99664719 * Math.sin(u);
  const rhoCos = Math.cos(u);
  const lst = siderealTime(ms) + place.lon;
  return [rhoCos * cos(lst), rhoCos * sin(lst), rhoSin];
}

export type Vec = [number, number, number];

/** Geocentric equatorial position of the date: AU, or Earth radii for the Moon. */
export function geocentric(body: Body, ms: number): Vec {
  const d = dayNumber(ms);
  return eclipticToEquatorial(geocentricEcliptic(body, d), d);
}

/** Right ascension and declination of the date, as seen from the place (topocentric), or from the Earth's centre. */
export function equatorial(body: Body, ms: number, place?: Place): Equatorial {
  return topocentric(body, geocentric(body, ms), ms, place);
}

/** Right ascension and declination of a geocentric position, moved to the observer's place on the Earth. */
export function topocentric(body: Body, xyz: Vec, ms: number, place?: Place): Equatorial {
  let [x, y, z] = xyz;
  if (place) {
    const [ox, oy, oz] = observer(place, ms);
    const k = body === "moon" ? 1 : EARTH_RADIUS_AU;
    x -= ox * k;
    y -= oy * k;
    z -= oz * k;
  }
  return { ra: rev(atan2(y, x)), dec: atan2(z, Math.sqrt(x * x + y * y)), dist: Math.sqrt(x * x + y * y + z * z) };
}

/** Altitude and azimuth of a position of the date, seen from the place at the time. No refraction. */
export function horizontal(eq: Equatorial, place: Place, ms: number): Seen {
  const ha = siderealTime(ms) + place.lon - eq.ra;
  const altS = sin(place.lat) * sin(eq.dec) + cos(place.lat) * cos(eq.dec) * cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, altS))) * RAD;
  const az = rev(atan2(-sin(ha) * cos(eq.dec), sin(eq.dec) * cos(place.lat) - cos(eq.dec) * sin(place.lat) * cos(ha)));
  return { alt, az };
}

/** Where a body is in the sky from the place at the time (geometric, no refraction). */
export function seen(body: Body, ms: number, place: Place): Seen {
  return horizontal(equatorial(body, ms, place), place, ms);
}

/** Refraction in degrees for an airless altitude (Saemundsson), for display only. */
export function refraction(alt: number): number {
  if (alt < -1.5) return 0;
  return 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * DEG) / 60;
}

/**
 * The altitude a body's centre has at rising and setting: standard refraction (34'), plus the semi-diameter for the
 * Sun and the Moon (upper limb). The Moon's comes from its topocentric distance in Earth radii.
 */
export function horizonAltitude(body: Body, dist: number): number {
  if (body === "sun") return -0.8333;
  if (body === "moon") return -0.5667 - 0.2725 * Math.asin(1 / dist) * RAD;
  return -0.5667;
}

/** Angle between two bodies as seen from the Earth's centre, degrees. */
export function separation(a: Equatorial, b: Equatorial): number {
  const c = sin(a.dec) * sin(b.dec) + cos(a.dec) * cos(b.dec) * cos(a.ra - b.ra);
  return Math.acos(Math.max(-1, Math.min(1, c))) * RAD;
}

/** The Moon's phase: lit fraction 0..1, waxing or waning, and its age as an angle 0..360 (0 new, 180 full). */
export function moonPhase(ms: number): { lit: number; waxing: boolean; angle: number } {
  const d = dayNumber(ms);
  const m = moonEcliptic(d);
  const s = sunEcliptic(d);
  const angle = rev(m.lon - s.lon);
  const elong = Math.acos(cos(m.lat) * cos(m.lon - s.lon)) * RAD;
  return { lit: (1 - cos(elong)) / 2, waxing: angle < 180, angle };
}

/** A planet's visual magnitude (Schlyter's formulas; Saturn with its rings). Lower is brighter. */
export function magnitude(p: Planet, ms: number): number {
  const d = dayNumber(ms);
  const h = planetHeliocentric(p, d);
  const geo = geocentricEcliptic(p, d);
  const g = toSpherical(geo);
  const s = sunEcliptic(d).r;
  const r = h.r;
  const R = g.r;
  const fv = Math.acos(Math.max(-1, Math.min(1, (r * r + R * R - s * s) / (2 * r * R)))) * RAD;
  const base = 5 * Math.log(r * R) / Math.LN10;
  switch (p) {
    case "mercury":
      return -0.36 + base + 0.027 * fv + 2.2e-13 * Math.pow(fv, 6);
    case "venus":
      return -4.34 + base + 0.013 * fv + 4.2e-7 * Math.pow(fv, 3);
    case "mars":
      return -1.51 + base + 0.016 * fv;
    case "jupiter":
      return -9.25 + base + 0.014 * fv;
    case "saturn": {
      const ir = 28.06;
      const Nr = 169.51 + 3.82e-5 * d;
      const B = Math.asin(sin(g.lat) * cos(ir) - cos(g.lat) * sin(ir) * sin(g.lon - Nr)) * RAD;
      const ring = -2.6 * Math.abs(sin(B)) + 1.2 * sin(B) * sin(B);
      return -9.0 + base + 0.044 * fv + ring;
    }
  }
}

/** Angle between a planet and the Sun, seen from Earth: degrees. Small means lost in the Sun's glare. */
export function elongation(p: Planet, ms: number): number {
  return separation(equatorial(p, ms), equatorial("sun", ms));
}
