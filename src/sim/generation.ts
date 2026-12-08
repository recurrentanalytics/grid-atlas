// Chapter 4 teaching models: a wind turbine on a Weibull wind climate, and a flat PV panel under clear sky.
//
// Wind: power curve of the Vestas V112 3 MW as shipped with atlite (the default onshore turbine of PyPSA-Eur),
// linear interpolation between the published points, wind speeds at hub height following a Weibull distribution.
// Solar: sun position from the usual declination and hour-angle formulas, clear-sky irradiance on a horizontal
// surface from the Haurwitz model, scaled by a clear-sky index (cloudiness) and a performance ratio.

// ------------------------------------------------------------------ wind
export const V112 = {
  name: 'Vestas V112 3 MW',
  v: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 25, 25],
  p: [0, 0, 0.005, 0.15, 0.3, 0.525, 0.905, 1.375, 1.95, 2.58, 2.96, 3.05, 3.06, 3.06, 0], // MW
  rated: 3.06, // MW, the curve's maximum
  rotor: 112, // m
};
export const RHO = 1.225; // kg/m3, standard atmosphere at sea level
export const BETZ = 16 / 27;

/** Turbine output in MW at hub-height wind speed v (m/s). */
export function turbinePower(v: number): number {
  const { v: vs, p } = V112;
  if (v >= 25) return 0; // cut-out
  for (let i = 1; i < vs.length; i++) {
    if (v <= vs[i]) return p[i - 1] + ((p[i] - p[i - 1]) * (v - vs[i - 1])) / (vs[i] - vs[i - 1]);
  }
  return 0;
}

/** Power in the wind crossing the rotor, times the Betz limit, in MW. */
export const betzPower = (v: number) => (0.5 * RHO * Math.PI * (V112.rotor / 2) ** 2 * v ** 3 * BETZ) / 1e6;

/** Gamma function (Lanczos), for the Weibull scale from the mean. */
function gamma(z: number): number {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * x;
}

export interface WindParams { mean: number; k: number }
export const WIND_DEFAULTS: WindParams = { mean: 7, k: 2 };

/** Weibull density at v for a given mean wind speed and shape k. */
export function weibull(v: number, { mean, k }: WindParams): number {
  const c = mean / gamma(1 + 1 / k);
  if (v <= 0) return 0;
  return (k / c) * (v / c) ** (k - 1) * Math.exp(-((v / c) ** k));
}

export function windStats(wp: WindParams) {
  const dv = 0.05, vmax = 35;
  let energy = 0, zero = 0, rated = 0, cutout = 0;
  for (let v = dv / 2; v < vmax; v += dv) {
    const f = weibull(v, wp) * dv, p = turbinePower(v);
    energy += p * f;
    if (p <= 0) zero += f;
    if (p >= V112.rated * 0.99) rated += f;
    if (v >= 25) cutout += f;
  }
  const cf = energy / V112.rated;
  return { meanPowerMW: energy, cf, fullLoadHours: cf * 8760, annualGWh: (energy * 8760) / 1000, zero, rated, cutout };
}

// ------------------------------------------------------------------ solar
export interface SolarParams { lat: number; day: number; kc: number; pr: number }
export const SOLAR_DEFAULTS: SolarParams = { lat: 51, day: 172, kc: 0.65, pr: 0.85 };
const D2R = Math.PI / 180;

/** Solar declination in degrees for day of year n (Cooper's formula). */
export const declination = (n: number) => 23.45 * Math.sin(D2R * (360 * (284 + n)) / 365);

/** Cosine of the solar zenith angle at solar time h (hours, 12 = noon). */
export function cosZenith(lat: number, day: number, h: number) {
  const d = declination(day) * D2R, phi = lat * D2R, w = (h - 12) * 15 * D2R;
  return Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(w);
}

/** Haurwitz clear-sky global horizontal irradiance, W/m2. */
export function clearSkyGHI(cz: number) { return cz > 0 ? 1098 * cz * Math.exp(-0.059 / cz) : 0; }

/** PV output per kW of panels (kW/kWp) at solar time h, clear sky scaled by the clear-sky index kc. */
export function pvOutput(sp: SolarParams, h: number, kc = sp.kc) {
  return (clearSkyGHI(cosZenith(sp.lat, sp.day, h)) / 1000) * kc * sp.pr;
}

export function dayStats(sp: SolarParams, kc = sp.kc) {
  const dh = 0.05;
  let e = 0, peak = 0, sunlit = 0;
  for (let h = dh / 2; h < 24; h += dh) {
    const p = pvOutput(sp, h, kc);
    e += p * dh; peak = Math.max(peak, p);
    if (cosZenith(sp.lat, sp.day, h) > 0) sunlit += dh;
  }
  return { kWhPerKWp: e, peak, dayLength: sunlit };
}

export function yearStats(sp: SolarParams) {
  let e = 0;
  const days: number[] = [];
  for (let n = 1; n <= 365; n++) { const d = dayStats({ ...sp, day: n }).kWhPerKWp; days.push(d); e += d; }
  return { kWhPerKWp: e, cf: e / 8760, days };
}

// ------------------------------------------------------------------ presets
export type GenMode = 'wind' | 'solar' | 'chains';
export interface GenState { mode: GenMode; wind: WindParams; betz: boolean; solar: SolarParams; chain: 'thermal' | 'hydro' | 'wind' | 'pv' | null }
export const GEN_DEFAULTS: GenState = { mode: 'wind', wind: { ...WIND_DEFAULTS }, betz: false, solar: { ...SOLAR_DEFAULTS }, chain: null };
export const GEN_PRESETS: Record<string, (s: GenState) => GenState> = {
  wind: (s) => ({ ...s, mode: 'wind', wind: { ...WIND_DEFAULTS }, betz: false }),
  betz: (s) => ({ ...s, mode: 'wind', wind: { ...WIND_DEFAULTS }, betz: true }),
  windlow: (s) => ({ ...s, mode: 'wind', wind: { mean: 5.5, k: 2 }, betz: false }),
  summer: (s) => ({ ...s, mode: 'solar', solar: { ...SOLAR_DEFAULTS, day: 172 } }),
  winter: (s) => ({ ...s, mode: 'solar', solar: { ...SOLAR_DEFAULTS, day: 355 } }),
  'chain-thermal': (s) => ({ ...s, mode: 'chains', chain: 'thermal' }),
  'chain-hydro': (s) => ({ ...s, mode: 'chains', chain: 'hydro' }),
  'chain-wind': (s) => ({ ...s, mode: 'chains', chain: 'wind' }),
  'chain-pv': (s) => ({ ...s, mode: 'chains', chain: 'pv' }),
};
