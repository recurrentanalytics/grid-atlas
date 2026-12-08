// Chapter 10 teaching models: new loads on a winter day, a week of residual load with storage, and a north-south corridor.
//
// Heat pump COP: Staffell et al. (2012) air-source regression as used by PyPSA-Eur, with a 55 degC sink.
// EV charge rate (11 kW) and battery size (50 kWh) follow PyPSA-Eur's defaults. Everything else is assumed and stylised.

// ------------------------------------------------------------------ new loads on a winter day
export const BASE_LOAD = [48, 46, 45, 45, 46, 50, 57, 63, 66, 67, 67, 67, 66, 65, 64, 63, 63, 65, 67, 66, 62, 58, 54, 50]; // GW, assumed working day
export const HP_SINK = 55; // degC
export const copAir = (tOut: number) => { const dt = HP_SINK - tOut; return 6.81 - 0.121 * dt + 0.00063 * dt * dt; };
export const HP_LOSS = 0.2; // kW heat per K per heated home (assumed)
export const HP_THRESHOLD = 15; // degC, heating starts below (assumed)
const HP_SHAPE = [0.9, 0.85, 0.85, 0.85, 0.9, 1.05, 1.25, 1.3, 1.15, 1.0, 0.95, 0.9, 0.88, 0.88, 0.9, 0.95, 1.05, 1.15, 1.2, 1.15, 1.05, 1.0, 0.95, 0.92]; // mean 1
export const EV_RATE = 11; // kW per charging point (PyPSA-Eur bev_charge_rate)
export const EV_DAILY = 6; // kWh per car per day from the grid (assumed, about 30 km)
const ARRIVE = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.01, 0.01, 0.02, 0.03, 0.03, 0.04, 0.06, 0.1, 0.16, 0.18, 0.14, 0.09, 0.06, 0.04, 0.03]; // share of cars plugging in each hour (assumed)

export interface LoadCase { temp: number; hp: number; ev: number; smart: boolean; hpFlex: boolean } // degC, millions, millions
export const LOAD_DEFAULTS: LoadCase = { temp: -5, hp: 6, ev: 15, smart: false, hpFlex: false };

export function heatPumpLoad(c: LoadCase) {
  const heat = HP_LOSS * Math.max(0, HP_THRESHOLD - c.temp); // kW per home, daily mean
  const el = heat / copAir(c.temp); // kW electric per home
  return BASE_LOAD.map((_, h) => (c.hp * el * (c.hpFlex ? 1 : HP_SHAPE[h]))); // GW (million x kW)
}
/** EV charging in GW: unmanaged charges at full rate on arrival; smart fills the valleys of the other load. */
export function evLoad(c: LoadCase, other: number[]) {
  const energy = c.ev * EV_DAILY; // GWh per day
  const out = Array(24).fill(0);
  if (!c.smart) {
    const hoursNeeded = EV_DAILY / EV_RATE; // < 1 h at 11 kW
    for (let a = 0; a < 24; a++) {
      let rest = ARRIVE[a] * c.ev * EV_DAILY; // GWh arriving in hour a
      for (let k = 0; rest > 1e-9 && k < 24; k++) { const q = Math.min(rest, ARRIVE[a] * c.ev * EV_RATE * Math.min(1, hoursNeeded)); out[(a + k) % 24] += q; rest -= q; }
    }
    return out;
  }
  // valley filling between 20:00 and 07:00 (cars must be charged by morning)
  const win = [20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6];
  let lo = Math.min(...win.map((h) => other[h])), hi = lo + energy + 1;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; const e = win.reduce((s, h) => s + Math.max(0, mid - other[h]), 0); if (e > energy) hi = mid; else lo = mid; }
  for (const h of win) out[h] = Math.max(0, lo - other[h]);
  return out;
}
export function dayLoads(c: LoadCase) {
  const hp = heatPumpLoad(c), other = BASE_LOAD.map((b, h) => b + hp[h]), ev = evLoad(c, other);
  const total = other.map((o, h) => o + ev[h]);
  return { base: BASE_LOAD, hp, ev, total, peak: Math.max(...total), basePeak: Math.max(...BASE_LOAD), energy: total.reduce((a, b) => a + b, 0), cop: copAir(c.temp) };
}

// ------------------------------------------------------------------ a week of residual load
export interface WeekCase { id: string; name: string; load: number[]; wind: number[]; solar: number[] }
const H = 168;
const interp = (anchors: number[], h: number) => { const x = (h / 24) % 7, i = Math.floor(x), f = x - i; return anchors[i] * (1 - f) + anchors[Math.min(6, i + 1)] * f; };
const sun = (h: number, peak: number, rise: number, set: number) => { const t = (h % 24) + 0.5, x = (t - rise) / (set - rise); return x <= 0 || x >= 1 ? 0 : peak * Math.sin(Math.PI * x) ** 1.3; };
const weekLoad = (f: number, weekend: number) => Array.from({ length: H }, (_, h) => BASE_LOAD[h % 24] * f * (Math.floor(h / 24) >= 5 ? weekend : 1));
export const WEEKS: WeekCase[] = [
  {
    id: 'winter', name: 'Winter week with a dark doldrums',
    load: weekLoad(1.2, 0.88),
    wind: Array.from({ length: H }, (_, h) => Math.max(0.02, interp([0.55, 0.45, 0.12, 0.05, 0.06, 0.25, 0.45], h) + 0.04 * Math.sin((h / 24) * 2 * Math.PI))),
    solar: Array.from({ length: H }, (_, h) => sun(h, [0.1, 0.06, 0.08, 0.05, 0.07, 0.12, 0.1][Math.floor(h / 24)], 8.5, 16)),
  },
  {
    id: 'summer', name: 'Sunny summer week',
    load: weekLoad(0.95, 0.85),
    wind: Array.from({ length: H }, (_, h) => interp([0.2, 0.12, 0.08, 0.15, 0.25, 0.18, 0.1], h)),
    solar: Array.from({ length: H }, (_, h) => sun(h, [0.62, 0.65, 0.4, 0.6, 0.66, 0.64, 0.5][Math.floor(h / 24)], 5.5, 21)),
  },
]; // GW and availability shares (assumed)

export interface StoreCase { week: string; solar: number; wind: number; batP: number; batH: number; flexShare: number }
export const STORE_DEFAULTS: StoreCase = { week: 'winter', solar: 215, wind: 145, batP: 20, batH: 4, flexShare: 0 };
export const BAT_EFF = 0.9; // round trip (assumed)
export function runWeek(c: StoreCase) {
  const w = WEEKS.find((x) => x.id === c.week)!;
  const re = w.load.map((_, h) => c.solar * w.solar[h] + c.wind * w.wind[h]);
  // flexible demand: shift a share of each day's load within the day towards hours with more renewables (simple valley filling)
  const load = w.load.slice();
  if (c.flexShare > 0) for (let d = 0; d < 7; d++) {
    const hs = Array.from({ length: 24 }, (_, i) => d * 24 + i), shift = hs.reduce((s, h) => s + load[h] * c.flexShare, 0);
    const resid = hs.map((h) => load[h] * (1 - c.flexShare) - re[h]);
    let lo = Math.min(...resid), hi = Math.max(...resid) + shift;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; const e = resid.reduce((s, r) => s + Math.max(0, m - r), 0); if (e > shift) hi = m; else lo = m; }
    hs.forEach((h, i) => (load[h] = load[h] * (1 - c.flexShare) + Math.max(0, lo - resid[i])));
  }
  const E = c.batP * c.batH, eta = Math.sqrt(BAT_EFF);
  let soc = E / 2;
  const out = { re, load, charge: [] as number[], discharge: [] as number[], soc: [] as number[], backup: [] as number[], curtail: [] as number[] };
  for (let h = 0; h < H; h++) {
    const net = re[h] - load[h];
    let ch = 0, dis = 0, bk = 0, cu = 0;
    if (net >= 0) { ch = Math.min(net, c.batP, (E - soc) / eta); soc += ch * eta; cu = net - ch; }
    else { dis = Math.min(-net, c.batP, soc * eta); soc -= dis / eta; bk = -net - dis; }
    out.charge.push(ch); out.discharge.push(dis); out.soc.push(soc); out.backup.push(bk); out.curtail.push(cu);
  }
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  const demand = sum(load);
  return { ...out, E, backupE: sum(out.backup), backupPeak: Math.max(...out.backup), curtailE: sum(out.curtail), demand, reShare: 1 - sum(out.backup) / demand, peakResid: Math.max(...load.map((l, h) => l - re[h])) };
}

// ------------------------------------------------------------------ north and south
export interface CorridorCase { week: string; hvdc: number; ac: number }
export const CORRIDOR_DEFAULTS: CorridorCase = { week: 'winter', hvdc: 0, ac: 8 };
export const NORTH = { wind: 0.8, solar: 0.3, load: 0.35 }; // shares in the north (assumed)
export function runCorridor(c: CorridorCase, cap = { solar: STORE_DEFAULTS.solar, wind: STORE_DEFAULTS.wind }) {
  const w = WEEKS.find((x) => x.id === c.week)!;
  const lim = c.ac + c.hvdc;
  const r = { surplusN: [] as number[], flow: [] as number[], hvdc: [] as number[], curtailN: [] as number[], backupS: [] as number[], backupN: [] as number[], curtailS: [] as number[], needS: [] as number[] };
  for (let h = 0; h < H; h++) {
    const reN = cap.wind * w.wind[h] * NORTH.wind + cap.solar * w.solar[h] * NORTH.solar, reS = cap.wind * w.wind[h] * (1 - NORTH.wind) + cap.solar * w.solar[h] * (1 - NORTH.solar);
    const netN = reN - w.load[h] * NORTH.load, netS = reS - w.load[h] * (1 - NORTH.load);
    // transfer surplus to deficit, up to the limit; the HVDC link is loaded after the AC grid (order is a display choice)
    let f = 0;
    if (netN > 0 && netS < 0) f = Math.min(netN, -netS, lim);
    else if (netS > 0 && netN < 0) f = -Math.min(netS, -netN, lim);
    r.flow.push(f); r.hvdc.push(Math.sign(f) * Math.max(0, Math.abs(f) - c.ac)); r.surplusN.push(netN);
    r.curtailN.push(Math.max(0, netN - Math.max(0, f))); r.curtailS.push(Math.max(0, netS + Math.min(0, f)));
    r.backupS.push(Math.max(0, -netS - Math.max(0, f))); r.backupN.push(Math.max(0, -netN + Math.min(0, f))); r.needS.push(-netS);
  }
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  const full = r.flow.filter((f) => Math.abs(f) >= lim - 1e-6 && lim > 0).length;
  return { ...r, lim, curtail: sum(r.curtailN) + sum(r.curtailS), backup: sum(r.backupS) + sum(r.backupN), hvdcE: sum(r.hvdc.map(Math.abs)), hvdcHours: c.hvdc > 0 ? sum(r.hvdc.map(Math.abs)) / c.hvdc : 0, fullHours: full };
}

// ------------------------------------------------------------------ explorer state
export type TransMode = 'loads' | 'week' | 'corridor';
export interface TransState { mode: TransMode; loads: LoadCase; store: StoreCase; corridor: CorridorCase }
export const TRANS_DEFAULTS: TransState = { mode: 'loads', loads: { ...LOAD_DEFAULTS }, store: { ...STORE_DEFAULTS }, corridor: { ...CORRIDOR_DEFAULTS } };
export const TRANS_PRESETS: Record<string, (s: TransState) => TransState> = {
  today: (s) => ({ ...s, mode: 'loads', loads: { temp: -5, hp: 0, ev: 0, smart: false, hpFlex: false } }),
  newloads: (s) => ({ ...s, mode: 'loads', loads: { ...LOAD_DEFAULTS } }),
  cold: (s) => ({ ...s, mode: 'loads', loads: { ...LOAD_DEFAULTS, temp: -12 } }),
  smart: (s) => ({ ...s, mode: 'loads', loads: { ...LOAD_DEFAULTS, smart: true, hpFlex: true } }),
  summer: (s) => ({ ...s, mode: 'week', store: { ...STORE_DEFAULTS, week: 'summer', batP: 0 } }),
  battery: (s) => ({ ...s, mode: 'week', store: { ...STORE_DEFAULTS, week: 'summer', batP: 40, batH: 4 } }),
  dunkel: (s) => ({ ...s, mode: 'week', store: { ...STORE_DEFAULTS, week: 'winter', batP: 40, batH: 4 } }),
  flex: (s) => ({ ...s, mode: 'week', store: { ...STORE_DEFAULTS, week: 'summer', batP: 0, flexShare: 0.15 } }),
  corridor: (s) => ({ ...s, mode: 'corridor', corridor: { week: 'winter', hvdc: 0, ac: 8 } }),
  suedlink: (s) => ({ ...s, mode: 'corridor', corridor: { week: 'winter', hvdc: 4, ac: 8 } }),
};
