// Chapter 10 explorer: new loads on a winter day, a week with storage, a north-south corridor.
import {
  TRANS_DEFAULTS, TRANS_PRESETS, WEEKS,
  dayLoads, runCorridor, runWeek, type TransMode, type TransState,
} from '../sim/transition';
import type { Stage } from './sectionChapter';

const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const C = { base: '#6b7a8e', hp: '#ff8a5c', ev: '#5b9dff', re: '#4cc38a', bat: '#b48cf2', backup: '#ff6b4a', curt: '#f0c94a', load: '#e8eef5', ac: '#f0c94a', hvdc: '#5b9dff' };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function createTransitionExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ox tx">
      <div class="fs-top">
        <span class="seg tx-modes" role="group" aria-label="View"><button data-mode="loads">New loads</button><button data-mode="week">Storage week</button><button data-mode="corridor">North to south</button></span>
        <div class="fs-readouts" id="tx-readouts"></div>
      </div>
      <div class="ox-main" id="tx-main"></div>
      <div class="ox-controls mx-controls" id="tx-controls"></div>
      <p class="fs-note" id="tx-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: TransState = structuredClone(TRANS_DEFAULTS);
  let built: TransMode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.tx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as TransMode; render(); }));

  const slider = (id: string, label: string, min: number, max: number, step: number) => `<label class="ox-wind">${label} <output id="o-${id}"></output><input type="range" id="c-${id}" min="${min}" max="${max}" step="${step}"></label>`;
  const toggle = (id: string, label: string) => `<label class="switch"><input type="checkbox" id="t-${id}"><span>${label}</span></label>`;
  const bind = (id: string, set: (v: number) => void) => $<HTMLInputElement>(`#c-${id}`).addEventListener('input', (e) => { set(+(e.target as HTMLInputElement).value); render(); });
  const bindT = (id: string, set: (v: boolean) => void) => $<HTMLInputElement>(`#t-${id}`).addEventListener('change', (e) => { set((e.target as HTMLInputElement).checked); render(); });
  const show = (id: string, v: number, txt: string) => { $<HTMLInputElement>(`#c-${id}`).value = String(v); $(`#o-${id}`).textContent = txt; };
  const weekSeg = `<span class="seg tx-weeks" role="group" aria-label="Week">${WEEKS.map((w) => `<button data-week="${w.id}">${w.name}</button>`).join('')}</span>`;
  const bindWeek = (set: (id: string) => void) => host.querySelectorAll<HTMLButtonElement>('[data-week]').forEach((b) => b.addEventListener('click', () => { set(b.dataset.week!); render(); }));
  const markWeek = (id: string) => host.querySelectorAll<HTMLButtonElement>('[data-week]').forEach((b) => b.classList.toggle('active', b.dataset.week === id));

  function build() {
    built = st.mode;
    const main = $('#tx-main'), ctl = $('#tx-controls'), note = $('#tx-note');
    if (st.mode === 'loads') {
      main.className = 'ox-main tx-one';
      main.innerHTML = `<div class="fs-chart" id="tx-c1"><div class="fs-legend" id="tx-l1"></div><svg></svg></div>`;
      ctl.innerHTML = slider('temp', 'Outdoor temperature', -15, 10, 1) + slider('hp', 'Heat pumps', 0, 16, 0.5) + slider('ev', 'Electric cars', 0, 40, 1) + `<div class="fs-toggles">${toggle('smart', 'Smart charging')}${toggle('hpf', 'Flexible heat pumps')}</div>`;
      bind('temp', (v) => (st.loads.temp = v)); bind('hp', (v) => (st.loads.hp = v)); bind('ev', (v) => (st.loads.ev = v));
      bindT('smart', (v) => (st.loads.smart = v)); bindT('hpf', (v) => (st.loads.hpFlex = v));
      note.textContent = 'A winter working day for a country shaped like Germany. Heat pumps: air source, COP from the regression PyPSA-Eur uses, 55 °C supply, an assumed heat loss per home. Cars: 11 kW chargers as in PyPSA-Eur, an assumed 6 kWh per car and day, assumed arrival times. Smart charging fills the night valley; flexible heat pumps use the building as a heat store to flatten their daily profile.';
    } else if (st.mode === 'week') {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="tx-c1"><div class="fs-legend" id="tx-l1"></div><svg></svg></div><div class="fs-chart" id="tx-c2"><div class="fs-legend" id="tx-l2"></div><svg></svg></div>`;
      ctl.innerHTML = weekSeg + slider('sol', 'Solar', 0, 400, 5) + slider('win', 'Wind', 0, 300, 5) + slider('bp', 'Battery power', 0, 100, 5) + slider('bh', 'Battery duration', 1, 72, 1) + slider('fx', 'Flexible demand', 0, 0.3, 0.05);
      bindWeek((id) => (st.store.week = id));
      bind('sol', (v) => (st.store.solar = v)); bind('win', (v) => (st.store.wind = v)); bind('bp', (v) => (st.store.batP = v)); bind('bh', (v) => (st.store.batH = v)); bind('fx', (v) => (st.store.flexShare = v));
      note.textContent = 'One week, one copper plate: no grid limits and no trade. Wind and solar profiles and load are assumed. Defaults are the 2030 targets of 215 GW solar and 115 GW onshore plus 30 GW offshore wind. The battery charges from surplus and discharges into deficits; whatever is still missing comes from firm backup such as gas or hydrogen turbines.';
    } else {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="tx-c1"><div class="fs-legend" id="tx-l1"></div><svg></svg></div><div class="fs-chart" id="tx-c2"><div class="fs-legend" id="tx-l2"></div><svg></svg></div>`;
      ctl.innerHTML = weekSeg + slider('ac', 'AC grid transfer limit', 0, 20, 1) + slider('hv', 'HVDC links', 0, 16, 2);
      bindWeek((id) => (st.corridor.week = id));
      bind('ac', (v) => (st.corridor.ac = v)); bind('hv', (v) => (st.corridor.hvdc = v));
      note.textContent = 'The storage week split into a north and a south. The north is assumed to hold most of the wind and a third of the load; the south most of the solar and the load. Surplus flows south up to the transfer limit; beyond it, the north curtails and the south starts backup plants. The AC limit is assumed; SuedLink adds 4 GW of HVDC.';
    }
  }

  function frame(id: string) { const svg = $<SVGSVGElement>(`${id} svg`); const W = svg.clientWidth, Hh = svg.clientHeight; return W && Hh ? { svg, W, H: Hh } : null; }
  /** Stacked step areas plus optional lines, for n periods. */
  function stack(id: string, n: number, series: { v: number[]; color: string; neg?: boolean }[], lines: { v: number[]; color: string; dash?: string; w?: number }[], vmin: number, vmax: number, unit: string, ticksX: (x: (t: number) => number, H: number, B: number) => string, hlines: { y: number; color: string; label: string }[] = []) {
    const f = frame(id); if (!f) return;
    const { svg, W, H } = f, L = 52, R = 24, T = 28, B = 30;
    const x = (t: number) => L + (t / n) * (W - L - R);
    const y = (v: number) => T + ((vmax - Math.max(vmin, Math.min(vmax, v))) / (vmax - vmin)) * (H - T - B);
    const pos = Array(n).fill(0), neg = Array(n).fill(0);
    let areas = '';
    for (const s of series) {
      const base = s.neg ? neg : pos, top = s.v.map((v, i) => base[i] + (s.neg ? -v : v));
      if (s.v.every((v) => Math.abs(v) < 1e-6)) continue;
      let p = '';
      for (let i = 0; i < n; i++) p += `${i ? 'L' : 'M'}${x(i)},${y(top[i])}L${x(i + 1)},${y(top[i])}`;
      for (let i = n - 1; i >= 0; i--) p += `L${x(i + 1)},${y(base[i])}L${x(i)},${y(base[i])}`;
      areas += `<path d="${p}Z" fill="${s.color}" fill-opacity="0.85"/>`;
      for (let i = 0; i < n; i++) base[i] = top[i];
    }
    const ln = lines.map((l) => { let d = ''; for (let i = 0; i < n; i++) d += `${i ? 'L' : 'M'}${x(i)},${y(l.v[i])}L${x(i + 1)},${y(l.v[i])}`; return `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="${l.w ?? 2}" ${l.dash ? `stroke-dasharray="${l.dash}"` : ''}/>`; }).join('');
    const step = (vmax - vmin) / 4, nice = [1, 2, 2.5, 5, 10, 20, 25, 50, 100].find((s) => s >= step) ?? step;
    const ticks: number[] = []; for (let v = Math.ceil(vmin / nice) * nice; v <= vmax + 1e-9; v += nice) ticks.push(v);
    svg.innerHTML = `${ticksX(x, H, B)}${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${fmt(v)}</text>`).join('')}
      ${vmin < 0 ? `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#4a5a6e"/>` : ''}${areas}${ln}
      ${hlines.map((h) => `<line x1="${L}" x2="${W - R}" y1="${y(h.y)}" y2="${y(h.y)}" stroke="${h.color}" stroke-dasharray="6 4" stroke-width="1.3"/><text x="${W - R - 4}" y="${y(h.y) - 5}" class="tx-hl" fill="${h.color}">${h.label}</text>`).join('')}
      <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">${unit}</text>`;
  }
  const hoursAxis = (x: (t: number) => number, H: number, B: number) => [0, 6, 12, 18, 24].map((t) => `<text x="${x(t)}" y="${H - B + 15}" class="tick">${String(t).padStart(2, '0')}:00</text>`).join('');
  const daysAxis = (x: (t: number) => number, H: number, B: number) => DAYS.map((d, i) => `<line x1="${x(i * 24)}" x2="${x(i * 24)}" y1="28" y2="${H - B}" class="grid"/><text x="${x(i * 24 + 12)}" y="${H - B + 15}" class="tick">${d}</text>`).join('');
  const legend = (id: string, items: [string, string][]) => { $(id).innerHTML = items.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join(''); };

  function drawLoads() {
    const c = st.loads, d = dayLoads(c);
    stack('#tx-c1', 24, [{ v: d.base, color: C.base }, { v: d.hp, color: C.hp }, { v: d.ev, color: C.ev }], [{ v: d.total, color: C.load }], 0, 125, 'GW', hoursAxis, [{ y: d.basePeak, color: '#9aa8b9', label: `today's peak ${fmt(d.basePeak)} GW` }]);
    legend('#tx-l1', [[C.base, 'Existing demand'], [C.hp, 'Heat pumps'], [C.ev, 'Electric cars'], [C.load, 'Total']]);
    show('temp', c.temp, `${fmt(c.temp)} °C`); show('hp', c.hp, `${fmt(c.hp, 1)} million`); show('ev', c.ev, `${fmt(c.ev)} million`);
    $<HTMLInputElement>('#t-smart').checked = c.smart; $<HTMLInputElement>('#t-hpf').checked = c.hpFlex;
    const rise = d.peak - d.basePeak;
    $('#tx-readouts').innerHTML = `
      <div class="${rise > 20 ? 'warn' : 'ok'}"><span>Peak demand</span><b>${fmt(d.peak, 1)} GW</b><small>+${fmt(rise, 1)} GW on today</small></div>
      <div><span>Energy that day</span><b>${fmt(d.energy / 1000, 2)} TWh</b><small>+${fmt((100 * (d.energy - d.base.reduce((a, b) => a + b, 0))) / d.base.reduce((a, b) => a + b, 0))} %</small></div>
      <div><span>Heat pump COP</span><b>${fmt(d.cop, 2)}</b><small>kWh of heat per kWh of electricity</small></div>`;
  }

  function drawWeek() {
    const c = st.store, r = runWeek(c), n = r.load.length;
    const used = r.load.map((l, h) => Math.min(l, r.re[h]));
    const vmax = Math.max(140, Math.ceil(Math.max(...r.re.map((v, h) => Math.max(v, r.load[h]))) / 20) * 20);
    stack('#tx-c1', n, [{ v: used, color: C.re }, { v: r.discharge, color: C.bat }, { v: r.backup, color: C.backup }, { v: r.charge, color: '#7b5fb0' }, { v: r.curtail, color: C.curt }], [{ v: r.load, color: C.load }], 0, vmax, 'GW', daysAxis);
    legend('#tx-l1', [[C.re, 'Wind and solar used'], [C.bat, 'Battery discharging'], [C.backup, 'Firm backup'], ['#7b5fb0', 'Battery charging'], [C.curt, 'Curtailed'], [C.load, 'Demand']]);
    stack('#tx-c2', n, [{ v: r.soc, color: C.bat }], [], 0, Math.max(10, r.E), 'GWh', daysAxis);
    legend('#tx-l2', [[C.bat, `Battery energy, ${fmt(r.E)} GWh capacity`]]);
    markWeek(c.week);
    show('sol', c.solar, `${fmt(c.solar)} GW`); show('win', c.wind, `${fmt(c.wind)} GW`); show('bp', c.batP, `${fmt(c.batP)} GW`); show('bh', c.batH, `${fmt(c.batH)} h · ${fmt(c.batP * c.batH)} GWh`); show('fx', c.flexShare, `${fmt(c.flexShare * 100)} % of daily load`);
    $('#tx-readouts').innerHTML = `
      <div class="ok"><span>Wind and solar share</span><b>${fmt(r.reShare * 100)} %</b></div>
      <div class="${r.backupPeak > 40 ? 'warn' : ''}"><span>Firm backup needed</span><b>${fmt(r.backupPeak, 1)} GW</b><small>${fmt(r.backupE / 1000, 2)} TWh in the week</small></div>
      <div><span>Curtailed</span><b>${fmt(r.curtailE / 1000, 2)} TWh</b><small>${fmt((100 * r.curtailE) / r.re.reduce((a, b) => a + b, 0))} % of wind and solar</small></div>`;
  }

  function drawCorridor() {
    const c = st.corridor, r = runCorridor(c), n = r.flow.length;
    const acPart = r.flow.map((f) => Math.sign(f) * Math.min(Math.abs(f), c.ac));
    const flowMax = Math.max(20, c.ac + c.hvdc + 4);
    stack('#tx-c1', n, [{ v: acPart.map((v) => Math.max(0, v)), color: C.ac }, { v: r.hvdc.map((v) => Math.max(0, v)), color: C.hvdc }, { v: acPart.map((v) => Math.max(0, -v)), color: C.ac, neg: true }, { v: r.hvdc.map((v) => Math.max(0, -v)), color: C.hvdc, neg: true }], [], r.flow.some((f) => f < -0.01) ? -flowMax / 2 : 0, flowMax, 'GW north → south', daysAxis,
      [{ y: c.ac, color: C.ac, label: `AC limit ${fmt(c.ac)} GW` }, ...(c.hvdc > 0 ? [{ y: c.ac + c.hvdc, color: C.hvdc, label: `with HVDC ${fmt(c.ac + c.hvdc)} GW` }] : [])]);
    legend('#tx-l1', [[C.ac, 'Flow over the AC grid'], [C.hvdc, 'Flow over HVDC']]);
    const curt = r.curtailN.map((v, h) => v + r.curtailS[h]), bk = r.backupS.map((v, h) => v + r.backupN[h]);
    stack('#tx-c2', n, [{ v: curt, color: C.curt }, { v: bk, color: C.backup, neg: true }], [], -Math.max(20, Math.ceil(Math.max(...bk) / 20) * 20), Math.max(20, Math.ceil(Math.max(...curt) / 20) * 20), 'GW', daysAxis);
    legend('#tx-l2', [[C.curt, 'Curtailed wind and solar (up)'], [C.backup, 'Firm backup running (down)']]);
    markWeek(c.week);
    show('ac', c.ac, `${fmt(c.ac)} GW`); show('hv', c.hvdc, `${fmt(c.hvdc)} GW${c.hvdc === 4 ? ' (SuedLink)' : ''}`);
    $('#tx-readouts').innerHTML = `
      <div class="${r.fullHours > 40 ? 'warn' : 'ok'}"><span>Hours at the limit</span><b>${r.fullHours} of ${n}</b></div>
      <div><span>Over HVDC</span><b>${fmt(r.hvdcE)} GWh</b><small>${c.hvdc ? `${fmt(r.hvdcHours)} full-load hours this week` : 'no link'}</small></div>
      <div><span>Curtailed / backup</span><b>${fmt(r.curtail / 1000, 2)} / ${fmt(r.backup / 1000, 2)} TWh</b></div>`;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.tx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'loads') drawLoads(); else if (st.mode === 'week') drawWeek(); else drawCorridor();
  }
  const ro = new ResizeObserver(() => render());
  ro.observe($('#tx-main'));
  render();
  return {
    applyPreset(name) { st = (TRANS_PRESETS[name] || ((s: TransState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
