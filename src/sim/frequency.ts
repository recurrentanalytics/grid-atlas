// Lumped frequency model of one synchronous area: the aggregated swing equation with
// frequency containment (FCR, droop with ramp limit), load self-regulation and an optional
// integral restoration controller standing in for aFRR. Teaching model, not a replica of
// Continental Europe: the control rules are the European ones, the system size is assumed.

export interface SimParams {
  demandMW: number;      // system demand, sets load self-regulation and synchronous capacity
  H: number;             // inertia constant of synchronous machines, s
  invShare: number;      // share of demand supplied through inverters (no inertia), 0..1
  lossMW: number;        // size of the generation loss at t = 0
  fcr: boolean;
  fcrMW: number;         // FCR capacity, fully activated at fullDev
  fullDev: number;       // Hz, deviation for full FCR activation
  fat: number;           // s, FCR full activation time (sets the ramp limit)
  selfReg: boolean;
  kLoad: number;         // 1/Hz, load self-regulation as share of demand per Hz
  afrr: boolean;
  afrrFat: number;       // s, aFRR full activation time (sets the ramp limit)
  afrrTi: number;        // s, integral time of the restoration controller
  T: number;             // s, simulated window
}

export const F0 = 50;

export const DEFAULTS: SimParams = {
  demandMW: 300_000, H: 5, invShare: 0.3, lossMW: 3000,
  fcr: true, fcrMW: 3000, fullDev: 0.2, fat: 30,
  selfReg: true, kLoad: 0.01,
  afrr: false, afrrFat: 300, afrrTi: 50,
  T: 60,
};

export const PRESETS: Record<string, Partial<SimParams>> = {
  base: {},
  nocontrol: { fcr: false, afrr: false },
  restore: { afrr: true, T: 600 },
  lowinertia: { invShare: 0.7 },
};

export interface SimResult {
  t: Float64Array; f: Float64Array;
  inertia: Float64Array; load: Float64Array; fcr: Float64Array; afrr: Float64Array;
  kineticMWs: number; rocof0: number;
  nadir: number; tNadir: number; fEnd: number; fQuasi: number;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function simulate(p: SimParams): SimResult {
  const dt = 0.01;
  const every = p.T > 120 ? 50 : 10; // store every 0.5 s or 0.1 s
  const n = Math.floor(p.T / dt / every) + 1;
  const out = {
    t: new Float64Array(n), f: new Float64Array(n), inertia: new Float64Array(n),
    load: new Float64Array(n), fcr: new Float64Array(n), afrr: new Float64Array(n),
  };
  const Ek = p.H * p.demandMW * (1 - p.invShare); // MW s
  const lamFcr = p.fcr ? p.fcrMW / p.fullDev : 0;   // MW/Hz
  const lamLoad = p.selfReg ? p.kLoad * p.demandMW : 0;
  const fcrRamp = p.fcrMW / p.fat;                  // MW/s
  const afrrRamp = Math.max(p.lossMW, 1) / p.afrrFat;
  let df = 0, pF = 0, pA = 0, k = 0;
  let nadir = F0, tNadir = 0;
  const steps = Math.round(p.T / dt);
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const pL = -lamLoad * df;
    const target = p.fcr ? clamp(-df / p.fullDev, -1, 1) * p.fcrMW : 0;
    pF += clamp(target - pF, -fcrRamp * dt, fcrRamp * dt);
    if (p.afrr) pA += clamp((-(lamFcr + lamLoad) * df / p.afrrTi) * dt, -afrrRamp * dt, afrrRamp * dt);
    const imbalance = pF + pL + pA - p.lossMW;      // MW, negative while generation is short
    const dfdt = (F0 * imbalance) / (2 * Ek);
    if (i % every === 0 && k < n) {
      out.t[k] = t; out.f[k] = F0 + df;
      out.inertia[k] = -imbalance; out.load[k] = pL; out.fcr[k] = pF; out.afrr[k] = pA;
      k++;
    }
    df += dfdt * dt;
    if (F0 + df < nadir) { nadir = F0 + df; tNadir = t; }
  }
  return {
    ...out, kineticMWs: Ek,
    rocof0: -(p.lossMW * F0) / (2 * Ek),
    nadir, tNadir, fEnd: out.f[k - 1],
    fQuasi: lamFcr + lamLoad > 0 ? F0 - p.lossMW / (lamFcr + lamLoad) : NaN,
  };
}
