// Chapter 8 teaching models.
//
// 1. Two control areas sharing one frequency: FCR in both, aFRR in each area acting on its own
//    area control error (ACE = tie-line deviation + frequency bias x frequency deviation), and an
//    optional manual mFRR activation that replaces aFRR. Sizes are assumed; the control rules and
//    activation times are the European ones.
// 2. A four-node grid with a DC power flow: market dispatch by merit order in one bidding zone,
//    line loadings, single-line contingencies (N-1) and the cheapest redispatch between two plants.
// 3. Black start as a sequence of steps on the same grid.

// ------------------------------------------------------------------ 1. two control areas
export interface LfcParams {
  lossMW: number; fcr: boolean; afrr: boolean; mfrr: boolean; T: number;
}
export const LFC_DEFAULTS: LfcParams = { lossMW: 3000, fcr: true, afrr: true, mfrr: false, T: 600 };
export const AREA = {
  A: { name: 'Area A', share: 0.2 }, // the area where the plant trips (assumed share of the synchronous area)
  B: { name: 'Rest of the synchronous area', share: 0.8 },
};
const DEMAND = 300_000, H = 5, INV = 0.3, FCR_MW = 3000, FULL_DEV = 0.2, FCR_FAT = 30, K_LOAD = 0.01;
export const AFRR_FAT = 300, MFRR_FAT = 750, MFRR_START = 120; // s: aFRR 5 min, mFRR 12.5 min, operator decision after 2 min (assumed)
const AFRR_TI = 60; // s, integral time of the area controller (assumed)

export interface LfcResult {
  t: Float64Array; f: Float64Array; tie: Float64Array;
  fcrA: Float64Array; fcrB: Float64Array; afrrA: Float64Array; afrrB: Float64Array; mfrrA: Float64Array;
  nadir: number;
}
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function simulateLfc(p: LfcParams): LfcResult {
  const dt = 0.05, every = p.T > 900 ? 40 : 20;
  const n = Math.floor(p.T / dt / every) + 1;
  const o = { t: new Float64Array(n), f: new Float64Array(n), tie: new Float64Array(n), fcrA: new Float64Array(n), fcrB: new Float64Array(n), afrrA: new Float64Array(n), afrrB: new Float64Array(n), mfrrA: new Float64Array(n) };
  const Ek = H * DEMAND * (1 - INV);
  const lam = { A: AREA.A.share * (FCR_MW / FULL_DEV + K_LOAD * DEMAND), B: AREA.B.share * (FCR_MW / FULL_DEV + K_LOAD * DEMAND) }; // frequency bias, MW/Hz
  const ramp = FCR_MW / FCR_FAT;
  let df = 0, fA = 0, fB = 0, aA = 0, aB = 0, m = 0, k = 0, nadir = 50;
  const steps = Math.round(p.T / dt);
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const tgt = p.fcr ? clamp(-df / FULL_DEV, -1, 1) * FCR_MW : 0;
    fA += clamp(AREA.A.share * tgt - fA, -ramp * AREA.A.share * dt, ramp * AREA.A.share * dt);
    fB += clamp(AREA.B.share * tgt - fB, -ramp * AREA.B.share * dt, ramp * AREA.B.share * dt);
    const lA = -K_LOAD * DEMAND * AREA.A.share * df, lB = -K_LOAD * DEMAND * AREA.B.share * df;
    if (p.mfrr && t >= MFRR_START) m = Math.min(p.lossMW, m + (p.lossMW / MFRR_FAT) * dt);
    const exportB = fB + lB + aB;                       // B's net help to A over the tie lines
    const aceA = (fA + lA + aA + m - p.lossMW) + lam.A * df; // A's export deviation plus bias
    const aceB = exportB + lam.B * df;
    if (p.afrr) {
      const r = (p.lossMW / AFRR_FAT) * dt;
      aA += clamp((-aceA / AFRR_TI) * dt, -r, r);
      aB += clamp((-aceB / AFRR_TI) * dt, -r, r);
    }
    const imb = fA + fB + lA + lB + aA + aB + m - p.lossMW;
    if (i % every === 0 && k < n) {
      o.t[k] = t; o.f[k] = 50 + df; o.tie[k] = exportB; o.fcrA[k] = fA; o.fcrB[k] = fB; o.afrrA[k] = aA; o.afrrB[k] = aB; o.mfrrA[k] = m; k++;
    }
    df += (50 * imb) / (2 * Ek) * dt;
    nadir = Math.min(nadir, 50 + df);
  }
  return { ...o, nadir };
}

// ------------------------------------------------------------------ 2. four-node grid
export type NodeId = 'N' | 'W' | 'E' | 'S';
export const NODES: { id: NodeId; name: string; x: number; y: number; load: number }[] = [
  { id: 'N', name: 'North coast', x: 300, y: 70, load: 2 },
  { id: 'W', name: 'West', x: 120, y: 250, load: 6 },
  { id: 'E', name: 'East', x: 480, y: 250, load: 3 },
  { id: 'S', name: 'South', x: 300, y: 430, load: 9 },
]; // loads in GW (assumed)
export interface Plant { id: string; node: NodeId; name: string; cap: number; cost: number; color: string }
export const PLANTS: Plant[] = [
  { id: 'wind', node: 'N', name: 'Wind', cap: 12, cost: 0, color: '#4cc38a' },
  { id: 'lignite', node: 'E', name: 'Lignite', cap: 5, cost: 40, color: '#a0785a' },
  { id: 'coal', node: 'W', name: 'Hard coal', cap: 6, cost: 60, color: '#7d8ca0' },
  { id: 'gas', node: 'S', name: 'Gas', cap: 10, cost: 90, color: '#ff8a5c' },
]; // GW and EUR/MWh (assumed)
export const LINES: { id: string; a: NodeId; b: NodeId; x: number; limit: number }[] = [
  { id: 'NW', a: 'N', b: 'W', x: 1, limit: 6 },
  { id: 'NE', a: 'N', b: 'E', x: 1, limit: 6 },
  { id: 'WS', a: 'W', b: 'S', x: 1, limit: 5.5 },
  { id: 'ES', a: 'E', b: 'S', x: 1, limit: 5.5 },
  { id: 'WE', a: 'W', b: 'E', x: 1.5, limit: 3 },
]; // reactance per unit, thermal limit in GW (assumed)
const IDX: Record<NodeId, number> = { N: 0, W: 1, E: 2, S: 3 };

/** DC power flow: flows (GW, positive from a to b) for nodal injections, with some lines out of service. */
export function dcFlow(inj: Record<NodeId, number>, out: string[] = []): Record<string, number> | null {
  const live = LINES.filter((l) => !out.includes(l.id));
  const n = 3; // node S is the reference (slack)
  const B = Array.from({ length: n }, () => new Array(n).fill(0));
  for (const l of live) {
    const i = IDX[l.a], j = IDX[l.b], b = 1 / l.x;
    if (i < n) B[i][i] += b; if (j < n) B[j][j] += b;
    if (i < n && j < n) { B[i][j] -= b; B[j][i] -= b; }
  }
  const P = (['N', 'W', 'E'] as NodeId[]).map((k) => inj[k]);
  // Gaussian elimination
  const M = B.map((r, i) => [...r, P[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-9) return null; // islanded
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const th = [...Array.from({ length: n }, (_, i) => M[i][n] / M[i][i]), 0];
  const f: Record<string, number> = {};
  for (const l of LINES) f[l.id] = out.includes(l.id) ? 0 : (th[IDX[l.a]] - th[IDX[l.b]]) / l.x;
  return f;
}

/** Merit-order dispatch for one bidding zone (no grid), for a given wind availability 0..1. */
export function meritOrder(windAvail: number): Record<string, number> {
  const demand = NODES.reduce((s, n) => s + n.load, 0);
  let rest = demand; const d: Record<string, number> = {};
  for (const p of [...PLANTS].sort((a, b) => a.cost - b.cost)) {
    const cap = p.id === 'wind' ? p.cap * windAvail : p.cap;
    d[p.id] = Math.min(cap, rest); rest -= d[p.id];
  }
  return d;
}
export function injections(d: Record<string, number>): Record<NodeId, number> {
  const inj = { N: 0, W: 0, E: 0, S: 0 } as Record<NodeId, number>;
  for (const n of NODES) inj[n.id] -= n.load;
  for (const p of PLANTS) inj[p.node] += d[p.id];
  return inj;
}
/** Worst loading (share of limit) on each line, before and after every single-line outage. */
export function loadings(d: Record<string, number>, contingencies: boolean) {
  const inj = injections(d);
  const base = dcFlow(inj)!;
  const worst: Record<string, { load: number; case: string }> = {};
  for (const l of LINES) worst[l.id] = { load: Math.abs(base[l.id]) / l.limit, case: 'base' };
  if (contingencies) for (const o of LINES) {
    const f = dcFlow(inj, [o.id]); if (!f) continue;
    for (const l of LINES) if (l.id !== o.id) { const v = Math.abs(f[l.id]) / l.limit; if (v > worst[l.id].load) worst[l.id] = { load: v, case: o.id }; }
  }
  return { base, worst };
}
/** Cheapest redispatch here: lower wind in the north, raise gas in the south, just enough to remove overloads. */
export function redispatch(d: Record<string, number>, contingencies: boolean) {
  const gasRoom = PLANTS.find((p) => p.id === 'gas')!.cap - d.gas;
  let lo = 0, hi = Math.min(d.wind, gasRoom);
  const ok = (x: number) => Object.values(loadings({ ...d, wind: d.wind - x, gas: d.gas + x }, contingencies).worst).every((w) => w.load <= 1 + 1e-6);
  if (ok(0)) return { mw: 0, feasible: true, d };
  if (!ok(hi)) return { mw: hi, feasible: false, d: { ...d, wind: d.wind - hi, gas: d.gas + hi } };
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
  return { mw: hi, feasible: true, d: { ...d, wind: d.wind - hi, gas: d.gas + hi } };
}
export const GAS = PLANTS.find((p) => p.id === 'gas')!;

// ------------------------------------------------------------------ 3. black start
export interface RestartStep { title: string; text: string; live: NodeId[]; lines: string[]; plants: string[]; loadShare: Record<NodeId, number> }
export const RESTART: RestartStep[] = [
  { title: 'Blackout', text: 'Everything has tripped. No plant can restart from the grid, because there is no grid voltage, and most thermal plants need external power for their pumps, fans and controls.', live: [], lines: [], plants: [], loadShare: { N: 0, W: 0, E: 0, S: 0 } },
  { title: 'Start a black-start unit', text: 'A plant that can start without the grid, here the gas turbine in the south with its own diesel generator, starts up and energises its local substation. It now controls voltage and frequency on its own small island.', live: ['S'], lines: [], plants: ['gas'], loadShare: { N: 0, W: 0, E: 0, S: 0 } },
  { title: 'Pick up the first loads', text: 'The operator reconnects load in small blocks. Each block makes the frequency dip, so blocks must be small compared with the island\'s capacity. Priority goes to supplying power plants\' auxiliaries and critical loads.', live: ['S'], lines: [], plants: ['gas'], loadShare: { N: 0, W: 0, E: 0, S: 0.25 } },
  { title: 'Energise a line', text: 'An unloaded transmission line is switched on from the live island. Its charging current (chapter 6) raises the voltage at the far end, so operators energise lines carefully, often at reduced voltage or with reactors connected.', live: ['S', 'W'], lines: ['WS'], plants: ['gas'], loadShare: { N: 0, W: 0, E: 0, S: 0.25 } },
  { title: 'Restart a large plant', text: 'The hard-coal plant in the west receives cranking power over the line and can start its auxiliaries. Starting a large thermal unit from cold takes hours. The island grows: more generation, more load blocks.', live: ['S', 'W'], lines: ['WS'], plants: ['gas', 'coal'], loadShare: { N: 0, W: 0.3, E: 0, S: 0.5 } },
  { title: 'Build out and resynchronise', text: 'Further lines and plants are added. Where an island meets another island or a neighbouring grid that kept running, the two must be synchronised: same voltage, same frequency, same phase angle, before the breaker closes. Interconnection with neighbours speeds this up greatly.', live: ['S', 'W', 'E'], lines: ['WS', 'ES', 'WE'], plants: ['gas', 'coal', 'lignite'], loadShare: { N: 0, W: 0.7, E: 0.6, S: 0.8 } },
  { title: 'Reconnect the wind', text: 'Wind and solar plants reconnect last: they need a stable grid voltage to follow (chapter 4) and add variable output. Finally all load is restored.', live: ['S', 'W', 'E', 'N'], lines: ['WS', 'ES', 'WE', 'NW', 'NE'], plants: ['gas', 'coal', 'lignite', 'wind'], loadShare: { N: 1, W: 1, E: 1, S: 1 } },
];

// ------------------------------------------------------------------ explorer state
export type OpsMode = 'reserves' | 'grid' | 'restart';
export interface OpsState { mode: OpsMode; lfc: LfcParams; wind: number; n1: boolean; redisp: boolean; trip: string | null; step: number }
export const OPS_DEFAULTS: OpsState = { mode: 'reserves', lfc: { ...LFC_DEFAULTS }, wind: 0.9, n1: false, redisp: false, trip: null, step: 0 };
export const OPS_PRESETS: Record<string, (s: OpsState) => OpsState> = {
  ladder: (s) => ({ ...s, mode: 'reserves', lfc: { ...LFC_DEFAULTS, mfrr: true, T: 1200 } }),
  ace: (s) => ({ ...s, mode: 'reserves', lfc: { ...LFC_DEFAULTS } }),
  noafrr: (s) => ({ ...s, mode: 'reserves', lfc: { ...LFC_DEFAULTS, afrr: false } }),
  market: (s) => ({ ...s, mode: 'grid', wind: 0.9, n1: false, redisp: false, trip: null }),
  n1: (s) => ({ ...s, mode: 'grid', wind: 0.9, n1: true, redisp: false, trip: null }),
  trip: (s) => ({ ...s, mode: 'grid', wind: 0.9, n1: false, redisp: false, trip: 'NE' }),
  redispatch: (s) => ({ ...s, mode: 'grid', wind: 0.9, n1: true, redisp: true, trip: null }),
  calm: (s) => ({ ...s, mode: 'grid', wind: 0.3, n1: true, redisp: false, trip: null }),
  restart: (s) => ({ ...s, mode: 'restart', step: 0 }),
};
