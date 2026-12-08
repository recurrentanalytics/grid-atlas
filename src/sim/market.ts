// Chapter 9 teaching models: a merit order for one bidding zone, a day of hourly clearing, and two nodes with a line limit.
//
// Marginal cost = VOM + fuel / efficiency + CO2 price x CO2 intensity / efficiency, with VOM, fuel price, efficiency
// and CO2 intensity from PyPSA's technology-data (costs_2025.csv). The fleet is stylised and assumed, loosely
// shaped like Germany's; there is no trade with neighbours.

export interface Tech { id: string; name: string; color: string; cap: number; vom: number; fuel: number; eff: number; co2: number; bid?: number }
// cap in GW (assumed); vom EUR/MWh_e; fuel EUR/MWh_th; co2 tCO2/MWh_th. `bid` overrides the cost for price-taking blocks.
export const TECHS: Tech[] = [
  { id: 'mustrun', name: 'Must-run (CHP, system services)', color: '#556270', cap: 8, vom: 0, fuel: 0, eff: 1, co2: 0, bid: -30 },
  { id: 'solar', name: 'Solar', color: '#f5b131', cap: 100, vom: 0.01, fuel: 0, eff: 1, co2: 0 },
  { id: 'wind', name: 'Wind', color: '#4cc38a', cap: 72, vom: 1.9, fuel: 0, eff: 1, co2: 0 },
  { id: 'hydro', name: 'Hydro and biomass', color: '#3fa7a0', cap: 8, vom: 2.8, fuel: 0, eff: 1, co2: 0 },
  { id: 'lignite', name: 'Lignite', color: '#a0785a', cap: 15, vom: 4.1, fuel: 7.94, eff: 0.33, co2: 0.4069 },
  { id: 'coal', name: 'Hard coal', color: '#94a3b8', cap: 12, vom: 4.1, fuel: 7.82, eff: 0.356, co2: 0.3361 },
  { id: 'ccgt', name: 'Gas, combined cycle', color: '#ff8a5c', cap: 25, vom: 5.74, fuel: 42.9, eff: 0.57, co2: 0.198 },
  { id: 'ocgt', name: 'Gas turbine and oil', color: '#e0567a', cap: 10, vom: 6.01, fuel: 42.9, eff: 0.405, co2: 0.198 },
  { id: 'dr', name: 'Demand response', color: '#b48cf2', cap: 3, vom: 0, fuel: 0, eff: 1, co2: 0, bid: 600 },
];
export const PRICE_CAP = 4000, PRICE_FLOOR = -500; // EUR/MWh, harmonised day-ahead limits

export interface Prices { gas: number; co2: number; support: boolean } // EUR/MWh_th, EUR/t, market premium paid at negative prices
export const PRICE_DEFAULTS: Prices = { gas: 42.9, co2: 70, support: true };
// With a market premium, wind and solar keep producing until the price falls below minus their premium (assumed premiums).
export const PREMIUM: Record<string, number> = { solar: 15, wind: 10 };
export function marginalCost(t: Tech, p: Prices) {
  if (t.bid !== undefined) return t.bid;
  if (p.support && PREMIUM[t.id] !== undefined) return t.vom - PREMIUM[t.id];
  const fuel = t.fuel === 42.9 ? p.gas : t.fuel;
  return t.vom + fuel / t.eff + (p.co2 * t.co2) / t.eff;
}
export const emissionRate = (t: Tech) => t.co2 / t.eff; // tCO2 per MWh_e

export interface Avail { solar: number; wind: number } // 0..1 of capacity
export interface Block { tech: Tech; cap: number; cost: number }
export function supplyCurve(a: Avail, p: Prices): Block[] {
  return TECHS.map((t) => ({ tech: t, cap: t.cap * (t.id === 'solar' ? a.solar : t.id === 'wind' ? a.wind : 1), cost: marginalCost(t, p) }))
    .filter((b) => b.cap > 1e-6).sort((x, y) => x.cost - y.cost);
}
export interface Clearing { price: number; marginal: string; dispatch: Record<string, number>; shortfall: number; emissions: number; spill: number }
/** Uniform-price clearing against inelastic demand (GW). */
export function clear(blocks: Block[], demand: number): Clearing {
  let rest = demand; const dispatch: Record<string, number> = {}; let price = PRICE_FLOOR, marginal = '';
  for (const b of blocks) {
    const q = Math.max(0, Math.min(b.cap, rest));
    dispatch[b.tech.id] = (dispatch[b.tech.id] || 0) + q;
    if (q > 0) { price = b.cost; marginal = b.tech.id; }
    rest -= q;
  }
  const shortfall = Math.max(0, rest);
  if (shortfall > 1e-9) { price = PRICE_CAP; marginal = 'scarcity'; }
  // if the marginal block is a price-taker bidding below zero, the price is negative
  const emissions = blocks.reduce((s, b) => s + (dispatch[b.tech.id] || 0) * emissionRate(b.tech), 0); // kt per h (GW x t/MWh)
  const spill = blocks.filter((b) => (b.tech.id === 'wind' || b.tech.id === 'solar')).reduce((s, b) => s + b.cap - (dispatch[b.tech.id] || 0), 0);
  return { price, marginal, dispatch, shortfall, emissions, spill };
}

// ------------------------------------------------------------------ a day
export interface DayCase { id: string; name: string; load: number[]; solar: number[]; wind: number[] }
const LOAD_WORK = [48, 46, 45, 45, 46, 50, 57, 63, 66, 67, 67, 67, 66, 65, 64, 63, 63, 65, 67, 66, 62, 58, 54, 50];
const sunShape = (peak: number, rise: number, set: number) => Array.from({ length: 24 }, (_, h) => { const x = (h + 0.5 - rise) / (set - rise); return x <= 0 || x >= 1 ? 0 : peak * Math.sin(Math.PI * x) ** 1.3; });
export const DAYS: DayCase[] = [
  { id: 'spring', name: 'Sunny spring Sunday', load: LOAD_WORK.map((l) => l * 0.8), solar: sunShape(0.62, 6, 20), wind: Array(24).fill(0.18) },
  { id: 'winter', name: 'Still winter weekday', load: LOAD_WORK.map((l) => l * 1.24), solar: sunShape(0.1, 8.5, 16), wind: Array(24).fill(0.04) },
  { id: 'storm', name: 'Stormy winter weekday', load: LOAD_WORK.map((l) => l * 1.05), solar: sunShape(0.08, 8.5, 16), wind: Array.from({ length: 24 }, (_, h) => 0.62 + 0.12 * Math.sin((h / 24) * 2 * Math.PI)) },
]; // GW and availability shares (assumed)
export function clearDay(d: DayCase, p: Prices) {
  return d.load.map((l, h) => clear(supplyCurve({ solar: d.solar[h], wind: d.wind[h] }, p), l));
}

// ------------------------------------------------------------------ two nodes
export interface NodalCase { loadN: number; loadS: number; limit: number }
export const NODAL_DEFAULTS: NodalCase = { loadN: 15, loadS: 45, limit: 12 };
// North: wind, lignite, must-run share; south: solar, coal, gas, demand response (assumed split)
const SPLIT: Record<string, number> = { mustrun: 0.5, solar: 0.3, wind: 0.85, hydro: 0.3, lignite: 0.6, coal: 0.4, ccgt: 0.3, ocgt: 0.3, dr: 0.3 };
export function nodalBlocks(a: Avail, p: Prices, north: boolean): Block[] {
  return supplyCurve(a, p).map((b) => ({ ...b, cap: b.cap * (north ? SPLIT[b.tech.id] : 1 - SPLIT[b.tech.id]) })).filter((b) => b.cap > 1e-6);
}
export function clearNodal(c: NodalCase, a: Avail, p: Prices) {
  const N = nodalBlocks(a, p, true), S = nodalBlocks(a, p, false);
  const zonal = clear([...N, ...S].sort((x, y) => x.cost - y.cost), c.loadN + c.loadS);
  const genN = Object.entries(zonal.dispatch).reduce((s, [id, q]) => { const total = [...N, ...S].filter((b) => b.tech.id === id).reduce((u, b) => u + b.cap, 0); const nCap = N.find((b) => b.tech.id === id)?.cap || 0; return s + (total ? (q * nCap) / total : 0); }, 0);
  const flowZonal = genN - c.loadN; // north to south
  if (Math.abs(flowZonal) <= c.limit + 1e-9) return { congested: false, flow: flowZonal, pN: zonal.price, pS: zonal.price, cN: zonal, cS: zonal, zonal, flowZonal };
  const f = Math.sign(flowZonal) * c.limit;
  const cN = clear(N, c.loadN + f), cS = clear(S, c.loadS - f);
  return { congested: true, flow: f, pN: cN.price, pS: cS.price, cN, cS, zonal, flowZonal };
}

// ------------------------------------------------------------------ explorer state
export type MarketMode = 'merit' | 'day' | 'nodal';
export interface MarketState { mode: MarketMode; demand: number; avail: Avail; prices: Prices; day: string; hour: number; nodal: NodalCase }
export const MARKET_DEFAULTS: MarketState = { mode: 'merit', demand: 60, avail: { solar: 0.2, wind: 0.3 }, prices: { ...PRICE_DEFAULTS }, day: 'spring', hour: 13, nodal: { ...NODAL_DEFAULTS } };
export const MARKET_PRESETS: Record<string, (s: MarketState) => MarketState> = {
  merit: (s) => ({ ...s, mode: 'merit', demand: 60, avail: { solar: 0.2, wind: 0.3 }, prices: { ...PRICE_DEFAULTS } }),
  windy: (s) => ({ ...s, mode: 'merit', demand: 60, avail: { solar: 0.05, wind: 0.7 }, prices: { ...PRICE_DEFAULTS } }),
  gasprice: (s) => ({ ...s, mode: 'merit', demand: 60, avail: { solar: 0.2, wind: 0.3 }, prices: { gas: 120, co2: 80, support: true } }),
  co2: (s) => ({ ...s, mode: 'merit', demand: 60, avail: { solar: 0.2, wind: 0.3 }, prices: { gas: 30, co2: 150, support: true } }),
  spring: (s) => ({ ...s, mode: 'day', day: 'spring', hour: 13, prices: { ...PRICE_DEFAULTS } }),
  nosupport: (s) => ({ ...s, mode: 'day', day: 'spring', hour: 13, prices: { ...PRICE_DEFAULTS, support: false } }),
  scarcity: (s) => ({ ...s, mode: 'day', day: 'winter', hour: 18, prices: { ...PRICE_DEFAULTS } }),
  storm: (s) => ({ ...s, mode: 'day', day: 'storm', hour: 3, prices: { ...PRICE_DEFAULTS } }),
  cap: (s) => ({ ...s, mode: 'merit', demand: 86, avail: { solar: 0, wind: 0.04 }, prices: { ...PRICE_DEFAULTS } }),
  nodal: (s) => ({ ...s, mode: 'nodal', avail: { solar: 0.1, wind: 0.6 }, prices: { ...PRICE_DEFAULTS }, nodal: { ...NODAL_DEFAULTS } }),
};
