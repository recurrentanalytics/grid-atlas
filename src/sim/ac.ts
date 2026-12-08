// Chapter 2 teaching model: an ideal sinusoidal supply feeding one or three loads.
//
// Each load is set by its RMS current and a common phase angle phi (positive: current lags, as for a coil).
// Phase k of a three-phase system is shifted by k times 120 degrees. All quantities follow the textbook
// sinusoidal steady state: v = sqrt2 V sin(wt - shift), i = sqrt2 I sin(wt - shift - phi).

export const F = 50; // Hz
export const OMEGA = 2 * Math.PI * F;
export const V_PH = 230; // RMS phase voltage, V
export const I_MAX = 20; // slider limit, A
const SQ2 = Math.SQRT2;
const SHIFT = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];

export interface AcParams { three: boolean; phiDeg: number; I: [number, number, number] }

export const AC_DEFAULTS: AcParams = { three: false, phiDeg: 0, I: [10, 10, 10] };

export const AC_PRESETS: Record<string, Partial<AcParams>> = {
  resistive: {},
  inductive: { phiDeg: 90 },
  capacitive: { phiDeg: -90 },
  motor: { phiDeg: (Math.acos(0.8) * 180) / Math.PI }, // power factor 0.8, lagging
  three: { three: true },
  unbalanced: { three: true, I: [10, 6, 2] },
};

export const nPhases = (p: AcParams) => (p.three ? 3 : 1);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Phase angles (radians) of the voltage and current phasors of phase k at time t. */
export function angles(p: AcParams, k: number, t: number) {
  const a = OMEGA * t - SHIFT[k];
  return { v: a, i: a - rad(p.phiDeg) };
}

/** Instantaneous values at time t (seconds). */
export function instant(p: AcParams, t: number) {
  const n = nPhases(p);
  const v: number[] = [], i: number[] = [], pw: number[] = [];
  for (let k = 0; k < n; k++) {
    const a = angles(p, k, t);
    v.push(SQ2 * V_PH * Math.sin(a.v));
    i.push(SQ2 * p.I[k] * Math.sin(a.i));
    pw.push(v[k] * i[k]);
  }
  return { v, i, p: pw, iN: i.reduce((s, x) => s + x, 0), pTot: pw.reduce((s, x) => s + x, 0) };
}

/** RMS totals: active, reactive and apparent power, power factor, neutral current. */
export function totals(p: AcParams) {
  const n = nPhases(p);
  const c = Math.cos(rad(p.phiDeg)), s = Math.sin(rad(p.phiDeg));
  let P = 0, Q = 0, S = 0, re = 0, im = 0;
  for (let k = 0; k < n; k++) {
    P += V_PH * p.I[k] * c;
    Q += V_PH * p.I[k] * s;
    S += V_PH * p.I[k];
    re += p.I[k] * Math.cos(-SHIFT[k] - rad(p.phiDeg));
    im += p.I[k] * Math.sin(-SHIFT[k] - rad(p.phiDeg));
  }
  return { P, Q, S, pf: c, IN: n === 3 ? Math.hypot(re, im) : p.I[0] };
}
