// Chapter 13 teaching model: a real German low-voltage benchmark grid (SimBench 1-LV-rural2) with new rooftop PV,
// heat pumps and wallboxes, solved hour by hour with a balanced backward/forward sweep power flow.
// Grid, household and PV profiles come from SimBench; the new devices' profiles and the measures are assumed.
import LV from '../data/lv_rural2.json';

interface LvData {
  code: string; year: number; vm_mv: number;
  trafo: { name: string; sn: number; vk: number; vkr: number; tapStep: number; tapMin: number; tapMax: number; lv: number };
  buses: { id: number; name: string; x: number; y: number }[];
  lines: { f: number; t: number; len: number; r: number; x: number; imax: number; type: string }[];
  loads: { bus: number; profile: string; p: number; q: number; house: boolean }[];
  sgens: { bus: number; profile: string; p: number }[];
  profiles: Record<Day, { date: string; load: Record<string, number[]>; pv: Record<string, number[]> }>;
  reference: { case: string; vm: Record<string, number>; trafo_loading: number };
}
export const lv = LV as unknown as LvData;
export type Day = 'winter' | 'summer';
const NB = lv.buses.length, SB = 1000, VB = 0.4, ZB = (VB * VB) / (SB / 1000); // kVA, kV, ohm
const IBASE = SB / (Math.sqrt(3) * VB); // A per unit of current
export const LARGE_TRAFO = { sn: 400, vk: 6, vkr: 1.2 }; // SimBench 0.4 MVA 20/0.4 kV type, as in 1-LV-semiurb4

// ---------------------------------------------------------------- topology
const children: number[][] = Array.from({ length: NB }, () => []);
const parentLine: number[] = Array(NB).fill(-1);
const order: number[] = [];
{
  const adj: [number, number][][] = Array.from({ length: NB }, () => []);
  lv.lines.forEach((l, k) => { adj[l.f].push([l.t, k]); adj[l.t].push([l.f, k]); });
  const seen = new Set([lv.trafo.lv]); const q = [lv.trafo.lv];
  while (q.length) { const b = q.shift()!; order.push(b); for (const [n, k] of adj[b]) if (!seen.has(n)) { seen.add(n); parentLine[n] = k; children[b].push(n); q.push(n); } }
}
export const parentOf = (b: number) => { const k = parentLine[b]; return k < 0 ? -1 : lv.lines[k].f === b ? lv.lines[k].t : lv.lines[k].f; };
/** Distance from the transformer along the cables, in metres. */
export const dist: number[] = Array(NB).fill(0);
for (const b of order) if (parentLine[b] >= 0) dist[b] = dist[parentOf(b)] + lv.lines[parentLine[b]].len;
/** Feeder index of every bus: which cable leaving the substation it hangs on. */
export const feeder: number[] = Array(NB).fill(-1);
children[lv.trafo.lv].forEach((c, i) => { const st = [c]; while (st.length) { const b = st.pop()!; feeder[b] = i; st.push(...children[b]); } });
export const FEEDERS = children[lv.trafo.lv].length;
const feederLen = Array.from({ length: FEEDERS }, (_, i) => Math.max(...dist.filter((_, b) => feeder[b] === i)));
export const LONG_FEEDER = feederLen.indexOf(Math.max(...feederLen));

// ---------------------------------------------------------------- houses and their new devices
export const houses = lv.loads.map((l, i) => ({ ...l, i })).filter((l) => l.house);
const hash = (n: number) => { let h = (n + 1) * 2654435761; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Adoption order, so a share of 30 % always means the same 30 % of houses; different for each technology. */
const rank = (salt: number) => { const r = houses.map((h, k) => ({ k, v: hash(k * 31 + salt) })).sort((a, b) => a.v - b.v); const out = Array(houses.length); r.forEach((x, j) => (out[x.k] = j)); return out as number[]; };
const RANK = { pv: rank(1), hp: rank(2), ev: rank(3) };
export const has = (tech: 'pv' | 'hp' | 'ev', k: number, share: number) => RANK[tech][k] < Math.round(share * houses.length);

const PV_PU = (day: Day) => { const p = lv.profiles[day].pv, cols = Object.keys(p); return p[cols[0]].map((_, h) => cols.reduce((a, c) => a + p[c][h], 0) / cols.length); };
// Heat pump electric power per house, kW (assumed: a cold January day of about 36 kWh, hot water only in June)
const HP_SHAPE = [1.1, 1.1, 1.1, 1.2, 1.3, 1.6, 2.0, 2.0, 1.7, 1.4, 1.2, 1.1, 1.0, 1.0, 1.0, 1.1, 1.3, 1.6, 1.8, 1.8, 1.6, 1.4, 1.2, 1.1];
const hpKw = (day: Day, h: number) => { const s = HP_SHAPE.reduce((a, b) => a + b, 0); return (day === 'winter' ? 36 : 3) * HP_SHAPE[h] / s; };
export const HP_KWH = { winter: 36, summer: 3 }, EV_KW = 11, EV_KWH = 10, DIM_KW = 4.2;
/** Arrival hour of each car (assumed spread over the evening). */
const arrival = houses.map((_, k) => 16 + Math.floor(hash(k * 7 + 5) * 6));

// ---------------------------------------------------------------- power flow
const LINE_CHILD = lv.lines.map((_, k) => order.find((b) => parentLine[b] === k)!);
const onLong = (k: number) => feeder[LINE_CHILD[k]] === LONG_FEEDER;
interface Grid { z: [number, number][]; imax: number[]; ztr: [number, number]; sn: number }
function grid(c: LvCase): Grid {
  const z = lv.lines.map((l, k) => { const par = c.cable && onLong(k) ? 0.5 : 1; return [(l.r * par) / ZB, (l.x * par) / ZB] as [number, number]; });
  const imax = lv.lines.map((l, k) => (c.cable && onLong(k) ? 2 : 1) * l.imax);
  const t = c.bigTrafo ? LARGE_TRAFO : lv.trafo;
  const zk = (t.vk / 100) * (SB / t.sn), rk = (t.vkr / 100) * (SB / t.sn);
  return { z, imax, ztr: [rk, Math.sqrt(zk * zk - rk * rk)], sn: t.sn };
}
export interface Flow { v: number[]; iLine: number[]; loadLine: number[]; sTr: number; loadTr: number; pTr: number; tap: number }
/** Balanced backward/forward sweep. s: complex bus injections in kW/kvar, positive = consumption. */
export function solve(g: Grid, p: Float64Array, q: Float64Array, tap: number): Flow {
  const vr = new Float64Array(NB).fill(1), vi = new Float64Array(NB);
  const ir = new Float64Array(NB), ii = new Float64Array(NB);
  const v0 = lv.vm_mv / (1 + (tap * lv.trafo.tapStep) / 100);
  let itr = 0, iti = 0;
  for (let it = 0; it < 30; it++) {
    for (let j = order.length - 1; j >= 0; j--) {
      const b = order[j], P = p[b] / SB, Q = q[b] / SB, d = vr[b] * vr[b] + vi[b] * vi[b];
      let cr = (P * vr[b] + Q * vi[b]) / d, ci = (P * vi[b] - Q * vr[b]) / d; // conj(S/V)
      for (const c of children[b]) { cr += ir[c]; ci += ii[c]; }
      ir[b] = cr; ii[b] = ci;
    }
    itr = ir[lv.trafo.lv]; iti = ii[lv.trafo.lv];
    let dmax = 0;
    const nr = v0 - (g.ztr[0] * itr - g.ztr[1] * iti), ni = -(g.ztr[0] * iti + g.ztr[1] * itr);
    dmax = Math.max(dmax, Math.abs(nr - vr[lv.trafo.lv]) + Math.abs(ni - vi[lv.trafo.lv])); vr[lv.trafo.lv] = nr; vi[lv.trafo.lv] = ni;
    for (const b of order) for (const c of children[b]) {
      const [r, x] = g.z[parentLine[c]];
      const cr = vr[b] - (r * ir[c] - x * ii[c]), ci = vi[b] - (r * ii[c] + x * ir[c]);
      dmax = Math.max(dmax, Math.abs(cr - vr[c]) + Math.abs(ci - vi[c])); vr[c] = cr; vi[c] = ci;
    }
    if (dmax < 1e-9) break;
  }
  const v = Array.from(vr, (r, b) => Math.hypot(r, vi[b]));
  const iLine = lv.lines.map((_, k) => Math.hypot(ir[LINE_CHILD[k]], ii[LINE_CHILD[k]]) * IBASE);
  const sTr = Math.hypot(itr, iti) * v0 * SB;
  // power at the transformer's low-voltage terminals, kW (positive = into the street)
  const pTr = (vr[lv.trafo.lv] * itr + vi[lv.trafo.lv] * iti) * SB;
  return { v, iLine, loadLine: iLine.map((a, k) => a / g.imax[k]), sTr, loadTr: (Math.hypot(itr, iti) * SB) / g.sn, pTr, tap };
}

// ---------------------------------------------------------------- one day
export interface LvCase { day: Day; hour: number; pv: number; hp: number; ev: number; kwp: number; ront: boolean; qp: boolean; dim: boolean; cable: boolean; bigTrafo: boolean }
export const LV_DEFAULTS: LvCase = { day: 'summer', hour: 13, pv: 0.1, hp: 0, ev: 0, kwp: 10, ront: false, qp: false, dim: false, cable: false, bigTrafo: false };
export const V_MIN = 0.9, V_MAX = 1.1, RISE = 0.03;
export interface Hour extends Flow { h: number; pvKw: number; hpKw: number; evKw: number; baseKw: number; dimmed: boolean; rise: number; viol: boolean }

export const INV_RATIO = 0.7; // inverter rating per kWp of modules (assumed)
const cosPhiTan = (u: number) => { const cos = u <= 0.5 ? 1 : 1 - (0.05 * (u - 0.5)) / 0.5; return Math.tan(Math.acos(cos)); }; // cos phi(P) to 0.95 at full output

export function runDay(c: LvCase): Hour[] {
  const g = grid(c), pvpu = PV_PU(c.day), prof = lv.profiles[c.day].load;
  const evLeft = houses.map(() => 0);
  const out: Hour[] = [];
  for (let hh = 0; hh < 48; hh++) {
    const h = hh % 24, record = hh >= 24; // simulate the same day twice, so charging that runs past midnight is carried into the morning
    houses.forEach((_, k) => { if (h === arrival[k] && has('ev', k, c.ev)) evLeft[k] = EV_KWH; });
    const build = (dim: boolean, withPv = true) => {
      const p = new Float64Array(NB), q = new Float64Array(NB);
      let pvKw = 0, hpKw = 0, evKw = 0, baseKw = 0;
      lv.loads.forEach((l) => { const f = prof[l.profile][h]; p[l.bus] += l.p * f; q[l.bus] += l.q * f; baseKw += l.p * f; });
      lv.sgens.forEach((s) => { const pv = s.p * lv.profiles[c.day].pv[s.profile][h]; if (withPv) { p[s.bus] -= pv; pvKw += pv; } });
      const evDraw: number[] = [];
      houses.forEach((house, k) => {
        if (has('pv', k, c.pv) && withPv) { const pk = c.kwp * pvpu[h]; p[house.bus] -= pk; pvKw += pk; if (c.qp) q[house.bus] += pk * cosPhiTan(Math.min(1, pvpu[h] / INV_RATIO)); }
        if (has('hp', k, c.hp)) { const x = Math.min(hpKw0(c.day, h), dim ? DIM_KW : Infinity); p[house.bus] += x; q[house.bus] += x * 0.2; hpKw += x; }
        let e = 0;
        const plugged = evLeft[k] > 1e-9;
        if (plugged) { e = Math.min(evLeft[k], dim ? DIM_KW : EV_KW); p[house.bus] += e; evKw += e; }
        evDraw[k] = e;
      });
      return { p, q, pvKw, hpKw, evKw, baseKw, evDraw };
    };
    const flowWithTap = (p: Float64Array, q: Float64Array) => {
      if (!c.ront) return solve(g, p, q, 0);
      let best: Flow | null = null, bestDev = Infinity;
      for (let t = -4; t <= 4; t++) { const f = solve(g, p, q, t); const dev = Math.max(...f.v.map((v) => Math.abs(v - 1))); if (dev < bestDev - 1e-6) { bestDev = dev; best = f; } }
      return best!;
    };
    let inj = build(false), f = flowWithTap(inj.p, inj.q);
    const bad = (x: Flow) => x.loadTr > 1 || x.loadLine.some((l) => l > 1) || Math.min(...x.v) < V_MIN;
    let dimmed = false;
    if (c.dim && bad(f) && (inj.evKw > 0 || inj.hpKw > 0)) { inj = build(true); f = flowWithTap(inj.p, inj.q); dimmed = true; }
    // voltage rise caused by generation: compare with the same hour without any PV, same devices and tap
    let rise = 0;
    if (record) { const noPv = build(dimmed, false), f0 = solve(g, noPv.p, noPv.q, f.tap); rise = Math.max(0, ...f.v.map((v, b) => v - f0.v[b])); }
    inj.evDraw.forEach((e, k) => (evLeft[k] -= e));
    if (!record) continue;
    const viol = f.loadTr > 1 || f.loadLine.some((l) => l > 1) || Math.min(...f.v) < V_MIN || Math.max(...f.v) > V_MAX;
    out[h] = { ...f, h, pvKw: inj.pvKw, hpKw: inj.hpKw, evKw: inj.evKw, baseKw: inj.baseKw, dimmed, rise, viol };
  }
  return out;
}
const hpKw0 = hpKw;

/** Worst values of a day. */
export function dayStats(d: Hour[]) {
  return {
    vmax: Math.max(...d.map((x) => Math.max(...x.v))), vmin: Math.min(...d.map((x) => Math.min(...x.v))),
    tr: Math.max(...d.map((x) => x.loadTr)), line: Math.max(...d.map((x) => Math.max(...x.loadLine))),
    rise: Math.max(...d.map((x) => x.rise)), dimmedHours: d.filter((x) => x.dimmed).length, violHours: d.filter((x) => x.viol).length,
  };
}

/** Sweep the share of one technology group and record the worst values of the day. */
export type HostTech = 'pv' | 'hpev';
export function hosting(c: LvCase, tech: HostTech) {
  const shares = Array.from({ length: 21 }, (_, i) => i / 20);
  return shares.map((s) => {
    const cc: LvCase = tech === 'pv' ? { ...c, day: 'summer', pv: s } : { ...c, day: 'winter', hp: s, ev: s };
    return { s, ...dayStats(runDay(cc)) };
  });
}
/** With a regulated transformer the low-voltage band is decoupled from medium voltage, so the 3 % rise budget is replaced by the full band. */
export const riseApplies = (c: LvCase) => !c.ront;
export const firstViolation = (rows: ReturnType<typeof hosting>, tech: HostTech, c: LvCase) => {
  const lim = (r: (typeof rows)[number]) => r.tr > 1 || r.line > 1 || r.vmax > V_MAX || r.vmin < V_MIN || (tech === 'pv' && riseApplies(c) && r.rise > RISE);
  const i = rows.findIndex(lim); return i;
};

/** Compare the solver with the pandapower reference stored in the data file. */
export function validate() {
  const p = new Float64Array(NB), q = new Float64Array(NB), h = 18, prof = lv.profiles.winter;
  lv.loads.forEach((l) => { p[l.bus] += l.p * prof.load[l.profile][h]; q[l.bus] += l.q * prof.load[l.profile][h]; });
  lv.sgens.forEach((s) => { p[s.bus] -= s.p * prof.pv[s.profile][h]; });
  const f = solve(grid(LV_DEFAULTS), p, q, 0);
  const dv = Math.max(...f.v.map((v, b) => Math.abs(v - lv.reference.vm[String(b)])));
  return { dv, loading: f.loadTr * 100, ref: lv.reference.trafo_loading };
}

// ---------------------------------------------------------------- explorer state
export type LvMode = 'map' | 'day' | 'host';
export interface LvState { mode: LvMode; c: LvCase; tech: HostTech }
export const LV_STATE: LvState = { mode: 'map', c: { ...LV_DEFAULTS }, tech: 'pv' };
const P = (mode: LvMode, c: Partial<LvCase>, tech: HostTech = 'pv') => (s: LvState): LvState => ({ ...s, mode, tech, c: { ...LV_DEFAULTS, ...c } });
export const LV_PRESETS: Record<string, (s: LvState) => LvState> = {
  street: P('map', { day: 'winter', hour: 18, pv: 0.1 }),
  feeder: P('map', { day: 'winter', hour: 18, pv: 0.1 }),
  noon: P('map', { day: 'summer', hour: 13, pv: 0.6 }),
  pvhost: P('host', {}, 'pv'),
  evening: P('map', { day: 'winter', hour: 17, pv: 0.1, hp: 0.6, ev: 0.6 }),
  hpday: P('day', { day: 'winter', hour: 17, pv: 0.1, hp: 0.6, ev: 0.6 }),
  hphost: P('host', { pv: 0.1 }, 'hpev'),
  ront: P('day', { day: 'summer', hour: 13, pv: 0.6, ront: true }),
  qp: P('day', { day: 'summer', hour: 13, pv: 0.6, qp: true }),
  dim: P('day', { day: 'winter', hour: 17, pv: 0.1, hp: 0.6, ev: 0.6, dim: true }),
  reinforce: P('map', { day: 'summer', hour: 13, pv: 0.6, cable: true, bigTrafo: true }),
  model: P('day', { day: 'winter', hour: 18, pv: 0.3, hp: 0.3, ev: 0.3 }),
};
