// Chapter 12 teaching model: a probabilistic adequacy assessment in the spirit of ERAA and the German monitoring.
//
// Many "climate years" of hourly demand, wind and solar, combined with random forced outages of firm plants,
// give a distribution of hours with unserved energy. LOLE is its mean, EENS the mean unserved energy.
// Every parameter is assumed and stylised; the structure, not the numbers, is the point.

export function rng(seed: number) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = (r: () => number) => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const DAILY = [48, 46, 45, 45, 46, 50, 57, 63, 66, 67, 67, 67, 66, 65, 64, 63, 63, 65, 67, 66, 62, 58, 54, 50].map((v, _, a) => v / (a.reduce((s, x) => s + x, 0) / 24));
const sunShape = (doy: number, h: number) => {
  const daylen = 12 + 4 * Math.sin((2 * Math.PI * (doy - 80)) / 365), rise = 12.5 - daylen / 2, x = (h + 0.5 - rise) / daylen;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 1.3;
};

export interface Weather { load: Float32Array; wind: Float32Array; solar: Float32Array; calm: Float32Array }
export const CLIMATE_YEARS = 30, OUTAGE_DRAWS = 4, H = 8760;
export const HEAT_SENS_DEFAULT = 1.2; // GW per K below 15 degC (assumed, heat pumps)

/** One climate year: daily temperature anomaly and wind latent are AR(1), correlated so that cold days tend to be calm. */
export function climateYear(seed: number, heatSens: number): Weather {
  const r = rng(seed * 7919 + 17);
  const load = new Float32Array(H), wind = new Float32Array(H), solar = new Float32Array(H), calm = new Float32Array(H);
  let tA = 0, wA = 0;
  for (let d = 0; d < 365; d++) {
    const e1 = gauss(r), e2 = gauss(r);
    tA = 0.8 * tA + 0.6 * 3.2 * e1; // K, stationary sd about 3.2
    wA = 0.75 * wA + 0.66 * (0.5 * e1 + 0.87 * e2); // cold anomalies (e1 < 0) push wind down
    const season = Math.cos((2 * Math.PI * (d - 15)) / 365); // +1 mid-January
    const temp = 9.5 - 9 * season + tA; // degC daily mean
    const cloud = 0.35 + 0.65 * r();
    const weekend = d % 7 >= 5 ? 0.9 : 1;
    const mean = 62 * weekend + heatSens * Math.max(0, 15 - temp); // GW
    const wLatent = wA + 0.5 * season - 0.2; // windier in winter
    const cf = 1 / (1 + Math.exp(-1.6 * (wLatent - 0.1))) * 0.62; // daily wind capacity factor, 0..0.62
    for (let h = 0; h < 24; h++) {
      const i = d * 24 + h;
      load[i] = mean * DAILY[h];
      wind[i] = Math.max(0.01, cf * (0.9 + 0.2 * Math.sin((2 * Math.PI * (h + d)) / 24)));
      solar[i] = (0.72 - 0.2 * season) * cloud * sunShape(d, h);
      calm[i] = 1 / (1 + Math.exp(-1.6 * wLatent)); // 0 calm across the region .. 1 windy
    }
  }
  return { load, wind, solar, calm };
}

export interface AdequacyCase { firm: number; wind: number; solar: number; batP: number; batH: number; imports: number; heatSens: number; dsr: number }
export const ADEQ_DEFAULTS: AdequacyCase = { firm: 72, wind: 160, solar: 230, batP: 25, batH: 3, imports: 15, heatSens: HEAT_SENS_DEFAULT, dsr: 5 };
export const UNIT = 0.5, FOR = 0.06; // GW per firm unit, forced outage rate (assumed)

export interface Sample { climate: number; draw: number; lld: number; ens: number; worstHour: number }
let cache: { key: number; years: Weather[] } | null = null;
function years(heatSens: number) {
  if (!cache || cache.key !== heatSens) cache = { key: heatSens, years: Array.from({ length: CLIMATE_YEARS }, (_, y) => climateYear(y + 1, heatSens)) };
  return cache.years;
}

/** Simulate one Monte Carlo year; optionally record hourly series. */
export function simulateYear(c: AdequacyCase, y: number, draw: number, record = false) {
  const w = years(c.heatSens)[y], r = rng((y + 1) * 1000 + draw * 31 + 5);
  const nUnits = Math.round(c.firm / UNIT);
  const E = c.batP * c.batH; let soc = E;
  let lld = 0, ens = 0, worst = -1, worstV = 0;
  const rec = record ? { load: new Float32Array(H), re: new Float32Array(H), firm: new Float32Array(H), imp: new Float32Array(H), bat: new Float32Array(H), dsr: new Float32Array(H), short: new Float32Array(H) } : null;
  let avail = c.firm;
  for (let i = 0; i < H; i++) {
    if (i % 24 === 0) {
      // daily forced outages (normal approximation of a binomial) and summer maintenance
      const d = i / 24, maint = 0.08 * Math.max(0, Math.cos((2 * Math.PI * (d - 196)) / 365));
      const mean = nUnits * (1 - FOR), sd = Math.sqrt(nUnits * FOR * (1 - FOR));
      avail = Math.max(0, Math.min(nUnits, mean + sd * gauss(r))) * UNIT * (1 - maint);
    }
    const re = c.wind * w.wind[i] + c.solar * w.solar[i];
    const imp = c.imports * (0.35 + 0.65 * w.calm[i]); // neighbours have less to spare when the whole region is calm
    let net = w.load[i] - re - avail - imp;
    let b = 0, dsr = 0, sh = 0;
    if (net < 0) { const ch = Math.min(-net, c.batP, (E - soc) / 0.92); soc += ch * 0.92; b = -ch; }
    else {
      b = Math.min(net, c.batP, soc); soc -= b; net -= b;
      dsr = Math.min(net, c.dsr); net -= dsr;
      if (net > 1e-6) { sh = net; lld++; ens += net; if (net > worstV) { worstV = net; worst = i; } }
    }
    if (rec) { rec.load[i] = w.load[i]; rec.re[i] = re; rec.firm[i] = avail; rec.imp[i] = imp; rec.bat[i] = b; rec.dsr[i] = dsr; rec.short[i] = sh; }
  }
  return { lld, ens, worst, rec };
}

export function runAdequacy(c: AdequacyCase) {
  const samples: Sample[] = [];
  for (let y = 0; y < CLIMATE_YEARS; y++) for (let d = 0; d < OUTAGE_DRAWS; d++) { const s = simulateYear(c, y, d); samples.push({ climate: y, draw: d, lld: s.lld, ens: s.ens, worstHour: s.worst }); }
  const n = samples.length, sorted = samples.map((s) => s.lld).sort((a, b) => a - b);
  const lole = samples.reduce((a, s) => a + s.lld, 0) / n, eens = samples.reduce((a, s) => a + s.ens, 0) / n;
  const p95 = sorted[Math.min(n - 1, Math.ceil(0.95 * n) - 1)];
  const zero = samples.filter((s) => s.lld === 0).length;
  const worst = samples.reduce((a, s) => (s.ens > a.ens ? s : a), samples[0]);
  const byClimate = Array.from({ length: CLIMATE_YEARS }, (_, y) => samples.filter((s) => s.climate === y).reduce((a, s) => a + s.lld, 0) / OUTAGE_DRAWS);
  return { samples, lole, eens, p95, zero, worst, byClimate, n };
}

// ------------------------------------------------------------------ the grid development plan, step by step
export interface PlanStep { id: string; title: string; who: string; text: string; read: string }
export const PLAN: PlanStep[] = [
  { id: 'scenario', title: 'Scenario framework', who: 'TSOs draft, Bundesnetzagentur approves', text: 'The transmission operators describe several possible futures: how much wind, solar, demand, heat pumps, electrolysers and power plants there will be, and where. The regulator consults the public and approves the framework.', read: 'Read the scenario table first. Every later result is conditional on it: a plan for a future with much offshore wind and southern demand will propose north-south links.' },
  { id: 'market', title: 'Market simulation', who: 'TSOs', text: 'For each scenario and target year, a European market model dispatches every hour of a weather year, with trade between bidding zones. Its output is where power is produced and consumed in each hour.', read: 'Look for the weather year and the assumptions on flexibility and curtailment. They decide how many extreme hours the grid must carry.' },
  { id: 'grid', title: 'Grid analysis', who: 'TSOs', text: 'The hourly injections are run through a power-flow model of the planned grid, with N-1 checks. Lines that are overloaded in many hours show where the grid is too weak.', read: 'Overloads are counted in hours and in severity. A line overloaded in a few hours may be fixed by operation; one overloaded for thousands of hours needs a measure.' },
  { id: 'measures', title: 'Measures', who: 'TSOs', text: 'Each bottleneck gets a measure, chosen by the NOVA rule: optimise operation first, then reinforce existing lines, and build new ones only as a last resort. Projects and measures carry numbers, such as P215 M748; HVDC links carry DC numbers.', read: 'Distinguish the start grid (already decided or under construction) from the additional grid proposed in this plan. Only the latter is up for decision.' },
  { id: 'confirm', title: 'Consultation and confirmation', who: 'Bundesnetzagentur', text: 'The regulator consults the drafts, checks every measure for need and confirms those it finds necessary. It can reject measures the operators proposed.', read: 'The confirmation document lists which measures survived and why. Its numbers, not the draft’s, are the ones to quote.' },
  { id: 'law', title: 'Federal requirements plan', who: 'Bundestag', text: 'Confirmed measures enter the federal requirements plan act. Its list makes the energy-economic need for each project legally binding, so later approval procedures no longer argue about whether the line is needed.', read: 'A project in the act is needed by law; the remaining questions are where exactly it runs and how.' },
  { id: 'build', title: 'Approval and construction', who: 'Bundesnetzagentur or federal states, then TSOs', text: 'Route corridors and exact routes are approved in planning procedures, with environmental assessment and public participation. Then construction starts, often years after the first plan.', read: 'Compare the plan’s commissioning dates with the progress reports. Delays move the bottlenecks, and the costs of redispatch, forward in time.' },
];

export type AdeqMode = 'mc' | 'year' | 'plan';
export interface AdeqState { mode: AdeqMode; c: AdequacyCase; step: number; sample: number | null }
export const ADEQ_STATE: AdeqState = { mode: 'mc', c: { ...ADEQ_DEFAULTS }, step: 0, sample: null };
export const ADEQ_PRESETS: Record<string, (s: AdeqState) => AdeqState> = {
  mc: (s) => ({ ...s, mode: 'mc', c: { ...ADEQ_DEFAULTS }, sample: null }),
  lole: (s) => ({ ...s, mode: 'mc', c: { ...ADEQ_DEFAULTS }, sample: null }),
  short: (s) => ({ ...s, mode: 'mc', c: { ...ADEQ_DEFAULTS, firm: 62 }, sample: null }),
  imports: (s) => ({ ...s, mode: 'mc', c: { ...ADEQ_DEFAULTS, imports: 0 }, sample: null }),
  heat: (s) => ({ ...s, mode: 'mc', c: { ...ADEQ_DEFAULTS, heatSens: 2.4 }, sample: null }),
  worst: (s) => ({ ...s, mode: 'year', c: { ...ADEQ_DEFAULTS }, sample: null }),
  battery: (s) => ({ ...s, mode: 'year', c: { ...ADEQ_DEFAULTS, batP: 50, batH: 3 }, sample: null }),
  scenario: (s) => ({ ...s, mode: 'plan', step: 0 }),
  market: (s) => ({ ...s, mode: 'plan', step: 1 }),
  measures: (s) => ({ ...s, mode: 'plan', step: 3 }),
  confirm: (s) => ({ ...s, mode: 'plan', step: 4 }),
  build: (s) => ({ ...s, mode: 'plan', step: 6 }),
};
