// Chapter 6 teaching models.
//
// Thermal rating: the steady-state heat balance of IEEE 738-2012 as implemented in atlite (convert.py, line_rating)
// and used by PyPSA-Eur's dynamic line rating: Joule heating plus solar gain equals convective plus radiative loss.
// Wind is taken perpendicular to the line and the sun perpendicular to the conductor.
// Sag: a parabolic span whose conductor length grows with thermal expansion (elastic stretch ignored).
// Cable or line: charging current per km from the line types shipped with PyPSA.

const T0 = 273.15;

export const CONDUCTOR = {
  name: 'Al/St 240/40',
  D: 0.0218, // m, as in PyPSA-Eur's build_line_rating
  R20: 0.12e-3, // ohm per m per sub-conductor: 0.03 ohm/km for the 4-bundle type, times 4
  alphaR: 0.00403, // 1/K, temperature coefficient of resistance used by PyPSA-Eur
  eps: 0.8, // emissivity, PyPSA-Eur setting
  absorb: 0.8, // solar absorptivity, PyPSA-Eur setting
  bundle: 4,
  expansion: 19.3e-6, // 1/K, linear thermal expansion of steel-reinforced aluminium (assumption, typical value)
};

export interface Weather { Ta: number; wind: number; sun: number } // degC, m/s, W/m2
export const WEATHER_DEFAULTS: Weather = { Ta: 35, wind: 0.6, sun: 900 };
export const T_MAX = 80; // degC, design temperature

const R = (T: number) => CONDUCTOR.R20 * (1 + CONDUCTOR.alphaR * (T - 20));

/** Heat flows in W per m of one sub-conductor at conductor temperature Ts (degC). */
export function heat(w: Weather, Ts: number) {
  const D = CONDUCTOR.D;
  const ta = w.Ta + T0, ts = Ts + T0, tf = (ta + ts) / 2;
  const mu = (1.458e-6 * tf ** 1.5) / (tf + 383.4 - T0);
  const rho = 1.293 / (1 + 0.00367 * (tf - T0));
  const k = 2.424e-2 + 7.477e-5 * (tf - T0) - 4.407e-9 * (tf - T0) ** 2;
  const re = (D * w.wind * rho) / mu;
  const dT = Math.max(0, ts - ta);
  const qcf = Math.max((1.01 + 1.347 * re ** 0.52) * k * dT, 0.754 * re ** 0.6 * k * dT);
  const qcn = 3.645 * Math.sqrt(rho) * D ** 0.75 * dT ** 1.25;
  const qc = Math.max(qcf, qcn);
  const qr = 17.8 * D * CONDUCTOR.eps * ((ts / 100) ** 4 - (ta / 100) ** 4);
  const qs = CONDUCTOR.absorb * w.sun * D;
  return { qc, qr, qs, forced: qcf >= qcn };
}

/** Largest current (A per sub-conductor) that keeps the conductor at or below Tmax. */
export function ampacity(w: Weather, Tmax = T_MAX) {
  const h = heat(w, Tmax);
  return Math.sqrt(Math.max(0, h.qc + h.qr - h.qs) / R(Tmax));
}

/** Steady conductor temperature (degC) at current I (A per sub-conductor), by bisection. */
export function conductorTemp(w: Weather, I: number) {
  let lo = w.Ta - 5, hi = 400;
  for (let n = 0; n < 60; n++) {
    const m = (lo + hi) / 2, h = heat(w, m);
    if (I * I * R(m) + h.qs > h.qc + h.qr) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

export const jouleHeat = (I: number, Ts: number) => I * I * R(Ts);

// ------------------------------------------------------------------ sag
export const SPAN = { L: 400, sag10: 11, Tref: 10, clearance: 8, attach: 32 }; // m, m at 10 degC, degC, m, m (assumptions)
/** Sag in m at conductor temperature T, from the length change of a parabolic span. */
export function sag(T: number) {
  const { L, sag10, Tref } = SPAN;
  const S0 = L + (8 * sag10 ** 2) / (3 * L);
  const S = S0 * (1 + CONDUCTOR.expansion * (T - Tref));
  return Math.sqrt(Math.max(0, ((S - L) * 3 * L) / 8));
}

// ------------------------------------------------------------------ cable or overhead line (110 kV types from PyPSA)
export const TYPES = {
  line110: { name: 'Overhead line 243-AL1/39-ST1A 110 kV', c: 9e-9, iNom: 645, v: 110e3 },
  cable110: { name: 'Cable N2XS(FL)2Y 1x240 RM/35 64/110 kV', c: 135e-9, iNom: 526, v: 110e3 },
};
/** Charging current per km (A) of one phase. */
export const chargingPerKm = (t: { c: number; v: number }) => (2 * Math.PI * 50 * t.c * t.v) / Math.sqrt(3);
/** Usable active-current share at the sending end after charging current, fed from one end or both ends. */
export function usable(t: { c: number; v: number; iNom: number }, km: number, bothEnds: boolean) {
  const ic = chargingPerKm(t) * km * (bothEnds ? 0.5 : 1);
  return ic >= t.iNom ? 0 : Math.sqrt(t.iNom ** 2 - ic ** 2) / t.iNom;
}

// ------------------------------------------------------------------ explorer state
export type LineMode = 'tower' | 'thermal' | 'cable';
export interface LineState { mode: LineMode; part: string | null; w: Weather; I: number; bothEnds: boolean }
export const LINE_DEFAULTS: LineState = { mode: 'tower', part: null, w: { ...WEATHER_DEFAULTS }, I: 500, bothEnds: false };
export const LINE_PRESETS: Record<string, (s: LineState) => LineState> = {
  tower: (s) => ({ ...s, mode: 'tower', part: null }),
  conductor: (s) => ({ ...s, mode: 'tower', part: 'bundle' }),
  insulator: (s) => ({ ...s, mode: 'tower', part: 'insulators' }),
  earthwire: (s) => ({ ...s, mode: 'tower', part: 'earthwire' }),
  rating: (s) => ({ ...s, mode: 'thermal', w: { ...WEATHER_DEFAULTS }, I: 500 }),
  winter: (s) => ({ ...s, mode: 'thermal', w: { Ta: 0, wind: 4, sun: 0 }, I: 900 }),
  hot: (s) => ({ ...s, mode: 'thermal', w: { Ta: 35, wind: 0.6, sun: 900 }, I: 700 }),
  cable: (s) => ({ ...s, mode: 'cable', bothEnds: false }),
};
