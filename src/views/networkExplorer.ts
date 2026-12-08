// Chapter 11 explorer: a solved PyPSA network in PyPSA-Eur's structure, as map, tables and time series.
import NET from '../data/de6.json';
import type { Stage } from './sectionChapter';

type Row = Record<string, string | number | boolean | null>;
type Comp = 'buses' | 'carriers' | 'generators' | 'loads' | 'lines' | 'links' | 'stores' | 'global_constraints';
interface Net {
  snapshots: string[]; weight: number; objective: number; pypsa: string; outline: number[][];
  components: Record<Comp, { columns: string[]; rows: Row[] }>;
  docs: Record<Comp, Record<string, { unit: string; type: string; desc: string; status: string; default: string }>>;
  ts: Record<string, Record<string, number[]>>;
}
const net = NET as unknown as Net;
const T = net.snapshots.length;
const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const COMPS: Comp[] = ['buses', 'carriers', 'generators', 'loads', 'lines', 'links', 'stores', 'global_constraints'];
const COMP_LABEL: Record<Comp, string> = { buses: 'buses', carriers: 'carriers', generators: 'generators', loads: 'loads', lines: 'lines', links: 'links', stores: 'stores', global_constraints: 'global_constraints' };
const carrierColor = (c: string) => (net.components.carriers.rows.find((r) => r.name === c)?.color as string) || '#888';
const rows = (c: Comp) => net.components[c].rows;
const row = (c: Comp, name: string) => rows(c).find((r) => r.name === name)!;
const acBuses = rows('buses').filter((b) => b.carrier === 'AC');

/** What each attribute means in grid terms, with the chapter where it is explained. */
const GRID: Partial<Record<Comp, Record<string, string>>> = {
  buses: {
    name: 'PyPSA-Eur names a clustered bus by country, sub-network and number. One bus stands for a whole region of substations (chapter 7).',
    v_nom: 'Nominal voltage in kV. After clustering, every AC bus represents the 380 kV level; storage buses get a dummy value.',
    carrier: 'AC for grid buses; battery or H2 for the buses that hold a store. Energy at a non-AC bus is not electricity on a wire.',
    x: 'Longitude of the bus, for maps only. The power flow uses reactances, not distances.', y: 'Latitude of the bus, for maps only.',
    location: 'The grid bus a storage bus belongs to, so results can be mapped back to a region.',
    country: 'Country code, used for national constraints and reporting.',
    control: 'Power-flow control type (PQ, PV or slack). It matters for the non-linear power flow of chapter 2, not for the optimisation.',
    marginal_price: 'The dual of the bus energy balance: what one more MWh of demand here would cost the system in this hour. This is the nodal price of chapter 9.',
  },
  carriers: {
    name: 'The technology or energy form. Every generator, line, link and store points to one.',
    co2_emissions: 'Tonnes of CO₂ per MWh of primary energy burnt. A CO₂ constraint multiplies it by fuel use, that is output divided by efficiency.',
    color: 'Plot colour, nothing more.',
  },
  generators: {
    bus: 'Where the generator feeds in: the region it was clustered into.',
    carrier: 'Its technology, which links it to emission factors and to reporting.',
    p_nom: 'Installed capacity in MW. Fixed here for existing plants and for the 2030 wind and solar targets (chapter 10).',
    p_nom_extendable: 'If true, the optimiser chooses the capacity, paying capital_cost per MW.',
    p_nom_opt: 'The capacity after optimisation. For fixed plants it equals p_nom.',
    p_max_pu: 'Availability per unit of capacity in each hour: the weather for wind and solar, from atlite in PyPSA-Eur (chapter 4).',
    efficiency: 'Electricity out per unit of fuel in. It converts output into fuel use and emissions.',
    marginal_cost: 'Cost of one more MWh: VOM plus fuel over efficiency (chapter 9). This is the bid in the merit order.',
    capital_cost: 'Annualised investment plus fixed O&M per MW and year. Only used when the capacity is extendable.',
    p: 'Dispatch in each hour, in MW.',
  },
  loads: {
    bus: 'Demand is attached to buses, here as the sum of all consumers in the region (chapter 7).',
    carrier: 'A label for reporting.',
    p_set: 'Demand in each hour, in MW. In PyPSA-Eur it comes from historical national load, distributed to buses by population and GDP.',
  },
  lines: {
    bus0: 'From bus. The sign of p0 is positive when power flows from bus0 to bus1.', bus1: 'To bus.',
    type: 'A standard type: the conductor and tower geometry that fixes resistance, reactance and current limit per km (chapter 6).',
    num_parallel: 'Number of parallel circuits; after clustering, often a fractional equivalent.',
    length: 'Line length in km. PyPSA-Eur takes the straight-line distance times a factor of 1.25.',
    x: 'Series reactance in ohms. In the linear power flow it decides how power splits between parallel paths (chapter 2).',
    r: 'Series resistance in ohms, used for losses.',
    s_nom: 'Thermal rating in MVA, from voltage, current limit and number of circuits (chapter 6).',
    s_max_pu: 'Usable share of the rating. PyPSA-Eur sets 0.7 to leave room for N-1 security (chapter 8).',
    s_nom_opt: 'Rating after optimisation; larger than s_nom only if line expansion is allowed.',
    carrier: 'AC.',
    p0: 'Active power entering the line at bus0, in MW, each hour.',
    mu_upper: 'The shadow price of the line limit: how much one more MW of capacity in this hour would save. Non-zero only when the line is full (chapter 9). PyPSA reports it with a negative sign and, unlike marginal_price, not divided by the snapshot weighting: divide by the weighting to get €/MWh. It then equals the price difference along the line. (The attribute description says non-negative; the solved values in this version are negative.)',
  },
  links: {
    bus0: 'Input bus.', bus1: 'Output bus.',
    carrier: 'What the link is: DC for an HVDC connection, or a converter such as a battery charger or an electrolyser.',
    p_nom: 'Capacity in MW, measured at the input bus0.',
    p_nom_extendable: 'If true, the optimiser sizes it.',
    p_nom_opt: 'Capacity after optimisation.',
    p_min_pu: 'Minimum flow per unit. -1 lets an HVDC link run in both directions; 0 makes a converter one-way.',
    efficiency: 'Output at bus1 per unit of input at bus0: 1 for this lossless DC link, below 1 for chargers and electrolysers.',
    capital_cost: 'Annualised cost per MW of capacity.',
    length: 'Length in km, used for costs and losses.',
    p0: 'Power taken from bus0, in MW, each hour. Positive from bus0 to bus1.',
  },
  stores: {
    bus: 'Its own bus, connected to the grid bus by a charger and a discharger link, as PyPSA-Eur builds it.',
    carrier: 'battery or H2.',
    e_nom_extendable: 'If true, the optimiser chooses the energy capacity.',
    e_nom_opt: 'Energy capacity after optimisation, in MWh. Power is sized separately, by the links (chapter 10).',
    e_cyclic: 'If true, the store must end the period as full as it started, so it cannot empty itself for free.',
    capital_cost: 'Annualised cost per MWh of storage capacity.',
    e: 'Energy in the store each hour, in MWh.',
  },
  global_constraints: {
    type: 'primary_energy: a cap on emissions, summed over all generators via the carrier attribute.',
    carrier_attribute: 'The carrier column that is summed: co2_emissions.',
    sense: 'Less than or equal.', constant: 'The cap, in tonnes of CO₂ per year (the week is weighted to a year).',
    mu: 'The shadow price of the cap, in €/t. Its magnitude is the carbon price that would achieve the same result; PyPSA reports it with a negative sign for a binding upper limit.',
  },
};

// ------------------------------------------------------------------ geometry
const LON0 = 5.6, LAT0 = 55.3, KX = Math.cos((51 * Math.PI) / 180) * 64, KY = 64;
const P = (lon: number, lat: number) => [(lon - LON0) * KX + 20, (LAT0 - lat) * KY + 14];
const priceColor = (p: number) => {
  const stops = [[0, [76, 195, 138]], [80, [240, 201, 74]], [160, [255, 138, 92]], [400, [255, 80, 70]], [1500, [180, 30, 60]]] as const;
  let i = 0; while (i < stops.length - 2 && p > stops[i + 1][0]) i++;
  const [a, ca] = stops[i], [b, cb] = stops[i + 1], f = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return `rgb(${ca.map((v, k) => Math.round(v + (cb[k] - v) * f)).join(',')})`;
};

type Mode = 'map' | 'tables' | 'series';
interface State { mode: Mode; t: number; sel: { c: Comp; name: string } | null; table: Comp; col: string | null; series: string }
const DEFAULTS: State = { mode: 'map', t: 30, sel: null, table: 'buses', col: null, series: 'buses_t.marginal_price' };
const PRESETS: Record<string, (s: State) => State> = {
  overview: (s) => ({ ...s, mode: 'map', t: 30, sel: null }),
  bus: (s) => ({ ...s, mode: 'map', t: 30, sel: { c: 'buses', name: 'DE0 4' } }),
  generators: (s) => ({ ...s, mode: 'tables', table: 'generators', col: 'marginal_cost', sel: null }),
  weather: (s) => ({ ...s, mode: 'series', series: 'generators_t.p_max_pu' }),
  loads: (s) => ({ ...s, mode: 'series', series: 'loads_t.p_set' }),
  line: (s) => ({ ...s, mode: 'map', t: 30, sel: { c: 'lines', name: '3' } }),
  link: (s) => ({ ...s, mode: 'map', t: 30, sel: { c: 'links', name: 'DC 0' } }),
  stores: (s) => ({ ...s, mode: 'tables', table: 'stores', col: 'e_nom_opt', sel: null }),
  prices: (s) => ({ ...s, mode: 'series', series: 'buses_t.marginal_price' }),
  scarcity: (s) => ({ ...s, mode: 'map', t: 90, sel: { c: 'buses', name: 'DE0 4' } }),
  mu: (s) => ({ ...s, mode: 'series', series: 'lines_t.mu_upper' }),
  co2: (s) => ({ ...s, mode: 'tables', table: 'global_constraints', col: 'mu', sel: null }),
};
const SERIES: Record<string, string> = {
  'buses_t.marginal_price': 'Nodal prices (buses_t.marginal_price)',
  'generators_t.p': 'Dispatch by carrier (generators_t.p)',
  'generators_t.p_max_pu': 'Wind and solar availability (generators_t.p_max_pu)',
  'loads_t.p_set': 'Demand (loads_t.p_set)',
  'lines_t.p0': 'Line flows (lines_t.p0)',
  'lines_t.mu_upper': 'Line shadow prices (lines_t.mu_upper)',
  'links_t.p0': 'HVDC flows (links_t.p0)',
};

export function createNetworkExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ox nx">
      <div class="fs-top">
        <span class="seg nx-modes" role="group" aria-label="View"><button data-mode="map">Map</button><button data-mode="tables">Tables</button><button data-mode="series">Time series</button></span>
        <div class="fs-readouts" id="nx-readouts"></div>
      </div>
      <div class="ox-main split nx-main" id="nx-main"></div>
      <div class="ox-controls" id="nx-controls"></div>
      <p class="fs-note">A small network built and solved with PyPSA ${net.pypsa} in PyPSA-Eur's structure: six regions of Germany, one winter week weighted to a year, 2030-like capacities (assumed), costs from technology-data, a CO₂ cap. Every number below is the solver's output, not a drawing.</p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: State = structuredClone(DEFAULTS);
  let built: Mode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.nx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as Mode; render(); }));

  function build() {
    built = st.mode;
    const main = $('#nx-main'), ctl = $('#nx-controls');
    if (st.mode === 'map') {
      main.className = 'ox-main split nx-main';
      main.innerHTML = `<div class="ox-net"><svg viewBox="0 0 440 540" id="nx-svg" role="img" aria-label="Map of the solved network"></svg></div><div class="lx-part nx-side" id="nx-side"></div>`;
      ctl.innerHTML = `<label class="ox-wind nx-time">Snapshot <output id="o-t"></output><input type="range" id="c-t" min="0" max="${T - 1}" step="1"></label><span class="ox-hint">Click a bus, line or HVDC link.</span>`;
      $<HTMLInputElement>('#c-t').addEventListener('input', (e) => { st.t = +(e.target as HTMLInputElement).value; render(); });
      $('#nx-svg').addEventListener('click', (e) => { const g = (e.target as Element).closest<SVGElement>('[data-c]'); st.sel = g ? { c: g.dataset.c as Comp, name: g.dataset.n! } : null; render(); });
    } else if (st.mode === 'tables') {
      main.className = 'ox-main nx-tables';
      main.innerHTML = `<div class="nx-tabs">${COMPS.map((c) => `<button data-t="${c}">n.${COMP_LABEL[c]}</button>`).join('')}</div><div class="nx-doc" id="nx-doc"></div><div class="nx-scroll" id="nx-table"></div>`;
      ctl.innerHTML = '<span class="ox-hint">Click a column header to see what it means.</span>';
      main.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.addEventListener('click', () => { st.table = b.dataset.t as Comp; st.col = null; render(); }));
      $('#nx-table').addEventListener('click', (e) => { const th = (e.target as Element).closest<HTMLElement>('[data-col]'); if (th) { st.col = th.dataset.col!; render(); } });
    } else {
      main.className = 'ox-main charts mx-day nx-series';
      main.innerHTML = `<div class="fs-chart" id="nx-c1"><div class="fs-legend" id="nx-l1"></div><svg></svg></div><div class="lx-part" id="nx-sdoc"></div>`;
      ctl.innerHTML = `<label class="nx-select">Series <select id="c-s">${Object.entries(SERIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>`;
      $<HTMLSelectElement>('#c-s').addEventListener('change', (e) => { st.series = (e.target as HTMLSelectElement).value; render(); });
    }
  }

  const doc = (c: Comp, a: string) => {
    const d = net.docs[c]?.[a], g = GRID[c]?.[a];
    return `<div class="nx-attr"><code>${a}</code>${d ? `<span class="nx-unit">${d.unit !== 'n/a' ? d.unit : ''}</span><span class="nx-status">${d.status}</span>` : '<span class="nx-status">PyPSA-Eur column</span>'}</div>
      ${d ? `<p class="nx-pdesc">PyPSA: ${d.desc.replace(/`/g, '').replace(/\$([^$]*)\$/g, (_, m: string) => m.replace(/\\+leq/g, '≤').replace(/\\+/g, ''))}</p>` : ''}${g ? `<p>${g}</p>` : ''}`;
  };
  const val = (v: unknown) => (typeof v === 'number' ? fmt(v, Math.abs(v) < 10 && v % 1 ? 3 : Math.abs(v) < 1000 && v % 1 ? 1 : 0) : v === null || v === undefined ? '' : String(v));

  // ------------------------------------------------------------------ map
  function drawMap() {
    const t = st.t, mp = net.ts['buses_t.marginal_price'], p0 = net.ts['lines_t.p0'], lp = net.ts['links_t.p0'];
    const outline = `<path d="${net.outline.map((q, i) => `${i ? 'L' : 'M'}${P(q[0], q[1]).map((v) => v.toFixed(1)).join(',')}`).join('')}Z" class="nx-de"/>`;
    const pos = (b: string) => { const r = row('buses', b); return P(r.x as number, r.y as number); };
    const lines = rows('lines').map((l) => {
      const [x1, y1] = pos(l.bus0 as string), [x2, y2] = pos(l.bus1 as string), f = p0[l.name as string][t], lim = (l.s_nom as number) * (l.s_max_pu as number), u = Math.abs(f) / lim;
      const col = u > 0.999 ? '#ff6b4a' : u > 0.7 ? '#f5b131' : '#4cc38a', sel = st.sel?.c === 'lines' && st.sel.name === l.name;
      const a = f >= 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1], ang = (Math.atan2(a[3] - a[1], a[2] - a[0]) * 180) / Math.PI;
      return `<g class="nx-line${sel ? ' sel' : ''}" data-c="lines" data-n="${l.name}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${2 + (l.num_parallel as number) * 1.3}"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ox-hit"/>
        <path d="M-6,-5 L6,0 L-6,5z" fill="${col}" transform="translate(${(x1 + x2) / 2},${(y1 + y2) / 2}) rotate(${ang})"/><text x="${(x1 + x2) / 2 + 8}" y="${(y1 + y2) / 2 - 6}" class="nx-lid">${l.name}</text></g>`;
    }).join('');
    const links = rows('links').filter((l) => l.carrier === 'DC').map((l, i) => {
      const [x1, y1] = pos(l.bus0 as string), [x2, y2] = pos(l.bus1 as string), f = lp[l.name as string][t], sel = st.sel?.c === 'links' && st.sel.name === l.name;
      const mx = (x1 + x2) / 2 - 40 - i * 34, my = (y1 + y2) / 2;
      return `<g class="nx-line nx-dc${sel ? ' sel' : ''}" data-c="links" data-n="${l.name}"><path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" stroke="#8cc4ff" stroke-width="3" stroke-dasharray="7 5" fill="none"/><path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" class="ox-hit" fill="none"/>
        <text x="16" y="${500 + i * 16}" class="nx-dcl">${l.name} (${l.bus0} to ${l.bus1}): ${fmt(Math.abs(f))} MW ${f >= 0 ? 'southwards' : 'northwards'}</text></g>`;
    }).join('');
    const buses = acBuses.map((b) => {
      const [x, y] = pos(b.name as string), p = mp[b.name as string][t], sel = st.sel?.c === 'buses' && st.sel.name === b.name;
      return `<g class="nx-bus${sel ? ' sel' : ''}" data-c="buses" data-n="${b.name}"><circle cx="${x}" cy="${y}" r="16" fill="${priceColor(p)}"/><text x="${x}" y="${y + 32}" class="nx-bname">${b.name}</text><text x="${x}" y="${y + 46}" class="nx-bprice">${fmt(p, p < 10 ? 1 : 0)} €/MWh</text></g>`;
    }).join('');
    $('#nx-svg').innerHTML = outline + lines + links + buses;
    $<HTMLInputElement>('#c-t').value = String(t); $('#o-t').textContent = `${t} · ${net.snapshots[t].replace('T', ' ')}`;
    // side panel
    const side = $('#nx-side');
    if (!st.sel) {
      side.innerHTML = `<h4>A solved network</h4><p>Circles are AC buses coloured by their nodal price at this snapshot; lines are coloured by loading relative to <code>s_nom × s_max_pu</code> (red when full); dashed curves are HVDC links. Click any of them to read its row.</p>
        <table class="lx-table"><thead><tr><th>Table</th><th>Rows</th></tr></thead><tbody>${COMPS.map((c) => `<tr><td><code>n.${c}</code></td><td>${rows(c).length}</td></tr>`).join('')}</tbody></table>`;
    } else {
      const { c, name } = st.sel, r = row(c, name);
      const extra = c === 'buses' ? attached(name) : c === 'lines' ? `<p><b>${fmt(p0[name][t])} MW</b> at this snapshot, limit ${fmt((r.s_nom as number) * (r.s_max_pu as number))} MW; <code>mu_upper</code> ${fmt(net.ts['lines_t.mu_upper'][name][t], 1)}, which is ${fmt(-net.ts['lines_t.mu_upper'][name][t] / net.weight, 1)} €/MWh after dividing by the snapshot weighting of ${fmt(net.weight, 1)}.</p>` : c === 'links' ? `<p><b>${fmt(lp[name][t])} MW</b> at this snapshot.</p>` : '';
      side.innerHTML = `<div class="ox-stepn">n.${c}.loc["${name}"]</div>${extra}<table class="lx-table nx-rowt"><tbody>${net.components[c].columns.filter((k) => k !== 'name').map((k) => `<tr><td><code>${k}</code></td><td>${val(r[k])}</td><td class="nx-u">${net.docs[c]?.[k]?.unit && net.docs[c][k].unit !== 'n/a' ? net.docs[c][k].unit : ''}</td></tr><tr class="nx-exp"><td colspan="3">${GRID[c]?.[k] ?? ''}</td></tr>`).join('')}</tbody></table>`;
    }
    const prices = acBuses.map((b) => mp[b.name as string][t]);
    const full = rows('lines').filter((l) => Math.abs(p0[l.name as string][t]) >= (l.s_nom as number) * (l.s_max_pu as number) - 1).length;
    $('#nx-readouts').innerHTML = `<div><span>Price range</span><b>${fmt(Math.min(...prices), Math.min(...prices) < 10 ? 1 : 0)} to ${fmt(Math.max(...prices))} €/MWh</b></div><div class="${full ? 'warn' : 'ok'}"><span>Full lines</span><b>${full} of ${rows('lines').length}</b></div><div><span>Objective</span><b>${fmt(net.objective / 1e9, 1)} bn €/a</b></div>`;
  }
  function attached(bus: string) {
    const t = st.t, gp = net.ts['generators_t.p'];
    const gens = rows('generators').filter((g) => g.bus === bus && Math.max(...gp[g.name as string]) > 0);
    const load = net.ts['loads_t.p_set'][bus]?.[t] ?? 0;
    return `<p>Price <b>${fmt(net.ts['buses_t.marginal_price'][bus][t], 1)} €/MWh</b>, demand <b>${fmt(load)} MW</b>. Attached generators at this snapshot:</p>
      <table class="lx-table"><tbody>${gens.map((g) => `<tr><td><i class="ox-dot" style="background:${carrierColor(g.carrier as string)}"></i>${g.carrier}</td><td>${fmt(gp[g.name as string][t])} of ${fmt(g.p_nom_opt as number)} MW</td><td>${fmt(g.marginal_cost as number, 1)} €/MWh</td></tr>`).join('')}</tbody></table>`;
  }

  // ------------------------------------------------------------------ tables
  function drawTables() {
    const c = st.table, cols = net.components[c].columns;
    host.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.classList.toggle('active', b.dataset.t === c));
    $('#nx-table').innerHTML = `<table class="lx-table nx-big"><thead><tr>${cols.map((k) => `<th data-col="${k}" class="${k === st.col ? 'on' : ''}">${k}</th>`).join('')}</tr></thead><tbody>${rows(c).map((r) => `<tr>${cols.map((k) => `<td class="${k === st.col ? 'on' : ''}">${val(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('#nx-doc').innerHTML = st.col ? doc(c, st.col) : `<p><code>n.${c}</code> has ${rows(c).length} rows. ${c === 'stores' ? 'All stores were allowed to grow, and the optimiser built none: for one winter week, the gas turbines were cheaper.' : 'Pick a column.'}</p>`;
    const gc = row('global_constraints', 'CO2Limit');
    $('#nx-readouts').innerHTML = `<div><span>Snapshots</span><b>${T} h × ${fmt(net.weight, 1)}</b><small>weighting to a year</small></div><div><span>CO₂ shadow price</span><b>${fmt(-(gc.mu as number), 1)} €/t</b></div><div><span>Objective</span><b>${fmt(net.objective / 1e9, 1)} bn €/a</b></div>`;
  }

  // ------------------------------------------------------------------ series
  function drawSeries() {
    const key = st.series, data = net.ts[key];
    $<HTMLSelectElement>('#c-s').value = key;
    const svg = $<SVGSVGElement>('#nx-c1 svg'), W = svg.clientWidth, H = svg.clientHeight;
    let series: { name: string; v: number[]; color: string }[] = [];
    let stacked = false;
    if (key === 'generators_t.p') {
      stacked = true;
      const by: Record<string, number[]> = {};
      for (const g of rows('generators')) { const k = g.carrier as string; by[k] ||= Array(T).fill(0); data[g.name as string].forEach((v, i) => (by[k][i] += v / 1000)); }
      series = ['ror', 'offwind-ac', 'onwind', 'solar', 'lignite', 'coal', 'CCGT', 'OCGT'].filter((k) => by[k]).map((k) => ({ name: k, v: by[k], color: carrierColor(k) }));
    } else if (key === 'generators_t.p_max_pu') {
      series = Object.entries(data).filter(([k]) => k.startsWith('DE0 0') || k.startsWith('DE0 4')).map(([k, v]) => ({ name: k, v, color: carrierColor(row('generators', k).carrier as string) }));
    } else if (key === 'buses_t.marginal_price') {
      series = acBuses.map((b, i) => ({ name: b.name as string, v: data[b.name as string], color: ['#5b9dff', '#8cc4ff', '#f0c94a', '#4cc38a', '#ff8a5c', '#ff6b4a'][i] }));
    } else {
      const pal = ['#5b9dff', '#8cc4ff', '#f0c94a', '#4cc38a', '#ff8a5c', '#ff6b4a', '#b48cf2', '#3fa7a0', '#e0567a', '#a0785a'];
      series = Object.entries(data).map(([k, v], i) => ({ name: k, v: key.startsWith('loads') || key === 'lines_t.p0' ? v.map((x) => x / 1000) : v, color: pal[i % pal.length] }));
    }
    const unit = key === 'lines_t.mu_upper' ? '€/MW per snapshot' : key === 'buses_t.marginal_price' ? '€/MWh' : key === 'generators_t.p_max_pu' ? 'per unit' : key === 'links_t.p0' ? 'MW' : 'GW';
    if (W && H) {
      const L = key === 'lines_t.mu_upper' ? 70 : 54, R = 16, Tp = 30, B = 30;
      const tops = stacked ? series.reduce((acc, s) => acc.map((a, i) => a + s.v[i]), Array(T).fill(0)) : null;
      let vmax = stacked ? Math.max(...tops!) : Math.max(...series.flatMap((s) => s.v)), vmin = stacked ? 0 : Math.min(0, ...series.flatMap((s) => s.v));
      const clip = key === 'buses_t.marginal_price' ? 300 : Infinity;
      vmax = Math.min(vmax, clip) * 1.05; if (vmax - vmin < 1e-6) vmax = vmin + 1;
      const x = (i: number) => L + (i / T) * (W - L - R), y = (v: number) => Tp + ((vmax - Math.min(v, vmax)) / (vmax - vmin)) * (H - Tp - B);
      let body = '';
      if (stacked) {
        const base = Array(T).fill(0);
        for (const s of series) { const top = base.map((b, i) => b + s.v[i]); let d = ''; for (let i = 0; i < T; i++) d += `${i ? 'L' : 'M'}${x(i)},${y(top[i])}L${x(i + 1)},${y(top[i])}`; for (let i = T - 1; i >= 0; i--) d += `L${x(i + 1)},${y(base[i])}L${x(i)},${y(base[i])}`; body += `<path d="${d}Z" fill="${s.color}" fill-opacity="0.9"/>`; top.forEach((v, i) => (base[i] = v)); }
      } else body = series.map((s) => { let d = ''; for (let i = 0; i < T; i++) d += `${i ? 'L' : 'M'}${x(i)},${y(s.v[i])}L${x(i + 1)},${y(s.v[i])}`; return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="1.8"/>`; }).join('');
      const nt = 4, ticks = Array.from({ length: nt + 1 }, (_, i) => vmin + ((vmax / 1.05 - vmin) * i) / nt);
      svg.innerHTML = `${Array.from({ length: 8 }, (_, d) => `<line x1="${x(d * 24)}" x2="${x(d * 24)}" y1="${Tp}" y2="${H - B}" class="grid"/>${d < 7 ? `<text x="${x(d * 24 + 12)}" y="${H - B + 15}" class="tick">${net.snapshots[d * 24].slice(5, 10)}</text>` : ''}`).join('')}
        ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${fmt(v, vmax - vmin < 3 ? 1 : 0)}</text>`).join('')}
        ${vmin < 0 ? `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#4a5a6e"/>` : ''}${body}
        ${clip < Infinity && Math.max(...series.flatMap((s) => s.v)) > clip ? `<text x="${W - R}" y="${Tp - 8}" class="mx-clip" style="text-anchor:end">peaks above ${clip} clipped: max ${fmt(Math.max(...series.flatMap((s) => s.v)))}</text>` : ''}
        <text x="14" y="${(H - B + Tp) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + Tp) / 2})">${unit}</text>`;
      $('#nx-l1').innerHTML = series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('');
    }
    const [c, a] = key.split('_t.') as [Comp, string];
    $('#nx-sdoc').innerHTML = `<div class="ox-stepn">n.${c}_t.${a}</div>${doc(c, a)}<p class="nx-pdesc">A DataFrame with one row per snapshot and one column per ${c.replace(/s$/, '').replace('buse', 'bus')}.</p>`;
    $('#nx-readouts').innerHTML = `<div><span>Snapshots</span><b>${T}</b><small>${net.snapshots[0].slice(0, 10)} to ${net.snapshots[T - 1].slice(0, 10)}</small></div><div><span>Columns</span><b>${Object.keys(data).length}</b></div>`;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.nx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'map') drawMap(); else if (st.mode === 'tables') drawTables(); else drawSeries();
  }
  const ro = new ResizeObserver(() => { if (st.mode === 'series') render(); });
  ro.observe($('#nx-main'));
  render();
  return {
    applyPreset(name) { st = (PRESETS[name] || ((s: State) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
export const NETWORK_PRESETS = Object.keys(PRESETS);
