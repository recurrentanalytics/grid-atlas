// Chapter 4 generation explorer: wind power curve and capacity factor, solar day and year, conversion chains.
import {
  V112, GEN_DEFAULTS, GEN_PRESETS, WIND_DEFAULTS, SOLAR_DEFAULTS, turbinePower, betzPower, weibull, windStats,
  pvOutput, dayStats, yearStats, type GenState, type GenMode,
} from '../sim/generation';
import type { Stage } from './sectionChapter';

const COL = { curve: '#f5b131', betz: '#b48cf2', dist: '#5b9dff', energy: '#2fc4b2', sun: '#f5b131', clear: '#c4a35a', sync: '#4cc38a', conv: '#b48cf2' };
const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x: number, d = 0) => `${fmt(100 * x, d)} %`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function dayLabel(n: number) { let m = 0; while (n > MDAYS[m]) { n -= MDAYS[m]; m++; } return `${n} ${MONTHS[m]}`; }
const MONTH_START = MDAYS.reduce<number[]>((a, d, i) => (a.push(i ? a[i - 1] + MDAYS[i - 1] : 1), a), []);

// conversion chains: each step is [label, kind]; kind marks what reaches the grid
type Kind = 'source' | 'mech' | 'sync' | 'conv' | 'dc' | 'grid';
const CHAINS: { id: GenState['chain'] & string; name: string; steps: [string, Kind][]; coupling: 'sync' | 'conv'; note: string }[] = [
  { id: 'thermal', name: 'Thermal plant', coupling: 'sync', steps: [['Fuel or uranium', 'source'], ['Boiler or reactor: heat', 'mech'], ['Steam or gas turbine', 'mech'], ['Synchronous generator', 'sync'], ['Step-up transformer', 'grid'], ['Grid', 'grid']],
    note: 'The turbine and generator share one shaft and turn in step with the grid frequency. Their rotating mass is inertia, and the generator can set voltage and supply reactive power.' },
  { id: 'hydro', name: 'Hydro plant', coupling: 'sync', steps: [['Water at height', 'source'], ['Penstock: pressure', 'mech'], ['Water turbine', 'mech'], ['Synchronous generator, many poles', 'sync'], ['Step-up transformer', 'grid'], ['Grid', 'grid']],
    note: 'Slow-turning but heavy machines. A reservoir stores the energy, so the plant can be started and ramped quickly, which makes hydro the most flexible conventional source.' },
  { id: 'wind', name: 'Wind turbine (full converter)', coupling: 'conv', steps: [['Wind', 'source'], ['Rotor and blades', 'mech'], ['Generator at variable speed', 'mech'], ['Converter AC to DC to AC', 'conv'], ['Transformer', 'grid'], ['Grid', 'grid']],
    note: 'The rotor turns at whatever speed suits the wind. The converter decouples it from the grid, so its rotating mass gives no natural inertia unless the control is designed to release it.' },
  { id: 'pv', name: 'Solar PV', coupling: 'conv', steps: [['Sunlight', 'source'], ['PV modules: direct current', 'dc'], ['Inverter DC to AC', 'conv'], ['Transformer', 'grid'], ['Grid', 'grid']],
    note: 'No moving parts at all. The inverter follows the grid voltage and injects current; its output can change within milliseconds, but it has nothing to give in the first instant of a disturbance unless it is grid-forming.' },
];

export function createGenExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ge">
      <div class="fs-top">
        <span class="seg ge-modes" role="group" aria-label="View"><button data-mode="wind">Wind</button><button data-mode="solar">Solar</button><button data-mode="chains">Chains</button></span>
        <div class="fs-readouts" id="ge-readouts"></div>
      </div>
      <div class="ge-main" id="ge-main"></div>
      <div class="ge-controls" id="ge-controls"></div>
      <p class="fs-note" id="ge-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: GenState = structuredClone(GEN_DEFAULTS);
  let builtMode: GenMode | null = null;

  host.querySelectorAll<HTMLButtonElement>('.ge-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as GenMode; render(); }));

  // ------------------------------------------------------------------ layout per mode
  function build() {
    builtMode = st.mode;
    const main = $('#ge-main'), ctl = $('#ge-controls'), note = $('#ge-note');
    if (st.mode === 'wind') {
      main.className = 'ge-main charts2';
      main.innerHTML = `<div class="fs-chart" id="ge-c1"><div class="fs-legend" id="ge-l1"></div><svg></svg></div>
        <div class="fs-chart small" id="ge-c2"><div class="fs-legend" id="ge-l2"></div><svg></svg></div>`;
      ctl.innerHTML = `
        <label>Mean wind speed at hub height <output id="o-mean"></output><input type="range" id="c-mean" min="4" max="10" step="0.1"></label>
        <label>Weibull shape k <output id="o-k"></output><input type="range" id="c-k" min="1.5" max="3" step="0.1"></label>
        <div class="fs-toggles"><label class="switch"><input type="checkbox" id="c-betz"><span>Betz limit for this rotor</span></label>
        <button class="btn small" id="ge-reset">Defaults</button></div>`;
      note.textContent = `Power curve of the ${V112.name} as used by atlite and PyPSA-Eur. Wind speeds follow a Weibull distribution; k = 2 is the Rayleigh case. No losses, downtime or curtailment.`;
      $<HTMLInputElement>('#c-mean').addEventListener('input', (e) => { st.wind.mean = +(e.target as HTMLInputElement).value; render(); });
      $<HTMLInputElement>('#c-k').addEventListener('input', (e) => { st.wind.k = +(e.target as HTMLInputElement).value; render(); });
      $<HTMLInputElement>('#c-betz').addEventListener('change', (e) => { st.betz = (e.target as HTMLInputElement).checked; render(); });
      $('#ge-reset').addEventListener('click', () => { st.wind = { ...WIND_DEFAULTS }; st.betz = false; render(); });
    } else if (st.mode === 'solar') {
      main.className = 'ge-main charts2';
      main.innerHTML = `<div class="fs-chart" id="ge-c1"><div class="fs-legend" id="ge-l1"></div><svg></svg></div>
        <div class="fs-chart small" id="ge-c2"><div class="fs-legend" id="ge-l2"></div><svg></svg></div>`;
      ctl.innerHTML = `
        <label>Latitude <output id="o-lat"></output><input type="range" id="c-lat" min="35" max="70" step="1"></label>
        <label>Day of the year <output id="o-day"></output><input type="range" id="c-day" min="1" max="365" step="1"></label>
        <label>Clear-sky index (cloudiness) <output id="o-kc"></output><input type="range" id="c-kc" min="0.3" max="1" step="0.05"></label>
        <div class="fs-toggles"><span class="seg" role="group" aria-label="Season"><button data-day="172">21 Jun</button><button data-day="80">21 Mar</button><button data-day="355">21 Dec</button></span>
        <button class="btn small" id="ge-reset">Defaults</button></div>`;
      note.textContent = 'Flat panel, clear-sky irradiance after Haurwitz, scaled by the clear-sky index for average cloudiness and a performance ratio of 0.85. Solar time, so noon is when the sun is highest.';
      for (const [id, key] of [['#c-lat', 'lat'], ['#c-day', 'day'], ['#c-kc', 'kc']] as const)
        $<HTMLInputElement>(id).addEventListener('input', (e) => { st.solar[key] = +(e.target as HTMLInputElement).value; render(); });
      host.querySelectorAll<HTMLButtonElement>('.ge-controls .seg button').forEach((b) => b.addEventListener('click', () => { st.solar.day = +b.dataset.day!; render(); }));
      $('#ge-reset').addEventListener('click', () => { st.solar = { ...SOLAR_DEFAULTS }; render(); });
    } else {
      main.className = 'ge-main chains';
      main.innerHTML = `<div class="ge-chains" id="ge-chains"></div><div class="ge-chain-note" id="ge-chain-note"></div>`;
      ctl.innerHTML = `<div class="ge-key"><span><i class="k-sync"></i>Synchronous: rotating mass locked to the grid frequency</span><span><i class="k-conv"></i>Converter: power electronics between machine and grid</span></div>`;
      note.textContent = 'Simplified chains. Click a row to read how that plant meets the grid.';
    }
  }

  // ------------------------------------------------------------------ charts
  function frame(svg: SVGSVGElement) { const W = svg.clientWidth, H = svg.clientHeight; return W && H ? { W, H } : null; }

  function drawWind() {
    const stats = windStats(st.wind);
    const svg1 = $<SVGSVGElement>('#ge-c1 svg'), svg2 = $<SVGSVGElement>('#ge-c2 svg');
    const f1 = frame(svg1), f2 = frame(svg2);
    const vmax = 30;
    if (f1) {
      const { W, H } = f1, L = 48, R = 52, T = 30, B = 34;
      const pmax = st.betz ? 4.5 : 3.5;
      const dmax = 0.25;
      const x = (v: number) => L + (v / vmax) * (W - L - R);
      const y = (p: number) => T + ((pmax - p) / pmax) * (H - T - B);
      const yd = (d: number) => T + ((dmax - d) / dmax) * (H - T - B);
      let curve = '', dist = '', betz = '';
      for (let v = 0; v <= vmax + 1e-9; v += 0.05) {
        curve += `${v ? 'L' : 'M'}${x(v).toFixed(1)},${y(turbinePower(v)).toFixed(1)}`;
        dist += `L${x(v).toFixed(1)},${yd(Math.min(dmax, weibull(v, st.wind))).toFixed(1)}`;
        if (st.betz && betzPower(v) <= pmax) betz += `${betz ? 'L' : 'M'}${x(v).toFixed(1)},${y(betzPower(v)).toFixed(1)}`;
      }
      const marks = [[3, 'cut-in 3 m/s'], [13, 'rated from 13 m/s'], [25, 'cut-out 25 m/s']] as const;
      svg1.innerHTML = `
        ${[0, 5, 10, 15, 20, 25, 30].map((v) => `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(v)}" y="${H - B + 15}" class="tick">${v}</text>`).join('')}
        ${[0, 1, 2, 3, 4].filter((p) => p <= pmax).map((p) => `<line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}" class="grid"/><text x="${L - 6}" y="${y(p) + 4}" class="tick" text-anchor="end">${p}</text>`).join('')}
        ${[0, 0.05, 0.1, 0.15, 0.2].map((d) => `<text x="${W - R + 6}" y="${yd(d) + 4}" class="tick" text-anchor="start" fill="${COL.dist}">${fmt(d * 100)}</text>`).join('')}
        <path d="M${x(0)},${yd(0)}${dist}L${x(vmax)},${yd(0)}Z" fill="${COL.dist}" opacity="0.18"/>
        <path d="M${x(0)},${yd(0)}${dist}" stroke="${COL.dist}" stroke-width="1.5" class="pline"/>
        ${betz ? `<path d="${betz}" stroke="${COL.betz}" stroke-width="2" stroke-dasharray="6 4" class="pline"/>` : ''}
        <path d="${curve}" stroke="${COL.curve}" stroke-width="2.8" class="pline"/>
        <line x1="${x(st.wind.mean)}" x2="${x(st.wind.mean)}" y1="${T}" y2="${H - B}" class="ge-mean"/>
        <text x="${x(st.wind.mean) + 4}" y="${H - B - 6}" class="ge-mark">mean ${fmt(st.wind.mean, 1)} m/s</text>
        ${(W < 560 ? [] : marks).map(([v, l]) => `<text x="${x(v) + (v === 25 ? -4 : 4)}" y="${y(turbinePower(v === 25 ? 24.9 : v)) - (v === 3 ? 22 : 8)}" class="ge-mark" text-anchor="${v === 25 ? 'end' : 'start'}">${l}</text>`).join('')}
        <text x="12" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 12 ${(H - B + T) / 2})">Output (MW)</text>
        <text x="${W - 10}" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(90 ${W - 10} ${(H - B + T) / 2})">Share of time per m/s (%)</text>
        <text x="${(L + W - R) / 2}" y="${H - 2}" class="axis-label">wind speed at hub height (m/s)</text>`;
      $('#ge-l1').innerHTML = [[COL.curve, `Power curve, ${V112.name}`], [COL.dist, 'How often each wind speed occurs'], ...(st.betz ? [[COL.betz, 'Betz limit, 112 m rotor']] : [])].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    }
    if (f2) {
      const { W, H } = f2, L = 48, R = 52, T = 30, B = 28;
      const bins: number[] = [];
      for (let b = 0; b < vmax; b++) { let e = 0; for (let v = b + 0.025; v < b + 1; v += 0.05) e += turbinePower(v) * weibull(v, st.wind) * 0.05; bins.push(e / stats.meanPowerMW); }
      const emax = Math.max(0.2, ...bins) * 1.1;
      const x = (v: number) => L + (v / vmax) * (W - L - R);
      const y = (e: number) => T + ((emax - e) / emax) * (H - T - B);
      const bw = x(1) - x(0);
      const yt = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3].filter((e) => e <= emax);
      svg2.innerHTML = `
        ${[0, 5, 10, 15, 20, 25, 30].map((v) => `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(v)}" y="${H - B + 15}" class="tick">${v}</text>`).join('')}
        ${yt.map((e) => `<line x1="${L}" x2="${W - R}" y1="${y(e)}" y2="${y(e)}" class="grid"/><text x="${L - 6}" y="${y(e) + 4}" class="tick" text-anchor="end">${fmt(e * 100)}</text>`).join('')}
        ${bins.map((e, b) => `<rect x="${x(b) + 1}" y="${y(e)}" width="${Math.max(1, bw - 2)}" height="${y(0) - y(e)}" fill="${COL.energy}" opacity="0.85"/>`).join('')}
        <text x="12" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 12 ${(H - B + T) / 2})">% of energy</text>`;
      $('#ge-l2').innerHTML = `<span><i style="background:${COL.energy}"></i>Share of the year's energy from each 1 m/s band</span>`;
    }
    $('#o-mean').textContent = `${fmt(st.wind.mean, 1)} m/s`;
    $('#o-k').textContent = fmt(st.wind.k, 1);
    $<HTMLInputElement>('#c-mean').value = String(st.wind.mean);
    $<HTMLInputElement>('#c-k').value = String(st.wind.k);
    $<HTMLInputElement>('#c-betz').checked = st.betz;
    $('#ge-readouts').innerHTML = `
      <div class="ok"><span>Capacity factor</span><b>${pct(stats.cf)}</b></div>
      <div><span>Full-load hours</span><b>${fmt(stats.fullLoadHours)} h</b></div>
      <div><span>Energy per year</span><b>${fmt(stats.annualGWh, 1)} GWh</b><small>one ${fmt(V112.rated, 2)} MW turbine</small></div>
      <div><span>Standing still</span><b>${pct(stats.zero)}</b><small>of the time</small></div>
      <div><span>At rated power</span><b>${pct(stats.rated)}</b><small>of the time</small></div>`;
  }

  function drawSolar() {
    const sp = st.solar, day = dayStats(sp), clear = dayStats(sp, 1), year = yearStats(sp);
    const svg1 = $<SVGSVGElement>('#ge-c1 svg'), svg2 = $<SVGSVGElement>('#ge-c2 svg');
    const f1 = frame(svg1), f2 = frame(svg2);
    if (f1) {
      const { W, H } = f1, L = 48, R = 16, T = 30, B = 30, pmax = 1;
      const x = (h: number) => L + (h / 24) * (W - L - R);
      const y = (p: number) => T + ((pmax - p) / pmax) * (H - T - B);
      const curve = (s: typeof sp, kc: number) => { let d = ''; for (let h = 0; h <= 24.001; h += 0.1) d += `${h ? 'L' : 'M'}${x(h).toFixed(1)},${y(pvOutput(s, h, kc)).toFixed(1)}`; return d; };
      const ref = [172, 355].filter((d) => Math.abs(d - sp.day) > 3).map((d) => `<path d="${curve({ ...sp, day: d }, sp.kc)}" stroke="#7d8ca0" stroke-width="1.2" stroke-dasharray="3 4" class="pline"/><text x="${x(12)}" y="${y(pvOutput({ ...sp, day: d }, 12)) - 5}" class="ge-mark muted">${dayLabel(d)}</text>`).join('');
      const main = curve(sp, sp.kc);
      svg1.innerHTML = `
        ${[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => `<line x1="${x(h)}" x2="${x(h)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(h)}" y="${H - B + 15}" class="tick">${String(h).padStart(2, '0')}:00</text>`).join('')}
        ${[0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => `<line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}" class="grid"/><text x="${L - 6}" y="${y(p) + 4}" class="tick" text-anchor="end">${fmt(p, 1)}</text>`).join('')}
        ${ref}
        <path d="${curve(sp, 1)}" stroke="${COL.clear}" stroke-width="1.4" stroke-dasharray="6 4" class="pline"/>
        <path d="${main}L${x(24)},${y(0)}L${x(0)},${y(0)}Z" fill="${COL.sun}" opacity="0.22"/>
        <path d="${main}" stroke="${COL.sun}" stroke-width="2.6" class="pline"/>
        <text x="12" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 12 ${(H - B + T) / 2})">kW per kWp</text>`;
      $('#ge-l1').innerHTML = [[COL.sun, `${dayLabel(sp.day)}, average cloudiness`], [COL.clear, 'same day, clear sky'], ['#7d8ca0', 'midsummer and midwinter for comparison']].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    }
    if (f2) {
      const { W, H } = f2, L = 48, R = 16, T = 30, B = 28;
      const emax = Math.max(4, ...year.days) * 1.1;
      const x = (n: number) => L + ((n - 1) / 364) * (W - L - R);
      const y = (e: number) => T + ((emax - e) / emax) * (H - T - B);
      const d = year.days.map((e, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)},${y(e).toFixed(1)}`).join('');
      svg2.innerHTML = `
        ${MONTH_START.map((n, i) => `<line x1="${x(n)}" x2="${x(n)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(n + 14)}" y="${H - B + 15}" class="tick">${MONTHS[i]}</text>`).join('')}
        ${[0, 2, 4, 6, 8].filter((e) => e <= emax).map((e) => `<line x1="${L}" x2="${W - R}" y1="${y(e)}" y2="${y(e)}" class="grid"/><text x="${L - 6}" y="${y(e) + 4}" class="tick" text-anchor="end">${e}</text>`).join('')}
        <path d="${d}L${x(365)},${y(0)}L${x(1)},${y(0)}Z" fill="${COL.sun}" opacity="0.15"/>
        <path d="${d}" stroke="${COL.sun}" stroke-width="2" class="pline"/>
        <line x1="${x(sp.day)}" x2="${x(sp.day)}" y1="${T}" y2="${H - B}" class="ge-mean"/><circle cx="${x(sp.day)}" cy="${y(day.kWhPerKWp)}" r="4.5" fill="${COL.sun}"/>
        <text x="12" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 12 ${(H - B + T) / 2})">kWh/kWp</text>`;
      $('#ge-l2').innerHTML = `<span><i style="background:${COL.sun}"></i>Energy per day over the year at ${sp.lat}° N</span>`;
    }
    $('#o-lat').textContent = `${sp.lat}° N`;
    $('#o-day').textContent = dayLabel(sp.day);
    $('#o-kc').textContent = fmt(sp.kc, 2);
    $<HTMLInputElement>('#c-lat').value = String(sp.lat);
    $<HTMLInputElement>('#c-day').value = String(sp.day);
    $<HTMLInputElement>('#c-kc').value = String(sp.kc);
    host.querySelectorAll<HTMLButtonElement>('.ge-controls .seg button').forEach((b) => b.classList.toggle('active', +b.dataset.day! === sp.day));
    $('#ge-readouts').innerHTML = `
      <div><span>Daylight</span><b>${fmt(day.dayLength, 1)} h</b></div>
      <div><span>Energy this day</span><b>${fmt(day.kWhPerKWp, 2)} kWh/kWp</b><small>clear sky ${fmt(clear.kWhPerKWp, 2)}</small></div>
      <div><span>Peak this day</span><b>${fmt(day.peak, 2)} kW/kWp</b></div>
      <div><span>Energy per year</span><b>${fmt(year.kWhPerKWp)} kWh/kWp</b></div>
      <div class="ok"><span>Capacity factor</span><b>${pct(year.cf, 1)}</b></div>`;
  }

  function drawChains() {
    const kindCls: Record<Kind, string> = { source: 'src', mech: 'mech', sync: 'sync', conv: 'conv', dc: 'dc', grid: 'grd' };
    $('#ge-chains').innerHTML = CHAINS.map((c) => `
      <button class="ge-chain ${st.chain === c.id ? 'active' : ''}" data-chain="${c.id}">
        <span class="ge-chain-name">${c.name}<small class="${c.coupling}">${c.coupling === 'sync' ? 'synchronous' : 'converter'}</small></span>
        <span class="ge-steps">${c.steps.map(([l, k]) => `<span class="ge-step ${kindCls[k]}">${l}</span>`).join('<span class="ge-arrow">&#8594;</span>')}</span>
      </button>`).join('');
    const sel = CHAINS.find((c) => c.id === st.chain);
    $('#ge-chain-note').innerHTML = sel ? `<b>${sel.name}.</b> ${sel.note}` : 'Choose a chain to see how that plant meets the grid.';
    host.querySelectorAll<HTMLButtonElement>('.ge-chain').forEach((b) => b.addEventListener('click', () => { st.chain = b.dataset.chain as GenState['chain']; render(); }));
    const nSync = CHAINS.filter((c) => c.coupling === 'sync').length;
    $('#ge-readouts').innerHTML = `
      <div><span>Synchronous chains</span><b style="color:${COL.sync}">${nSync} of ${CHAINS.length}</b><small>add inertia</small></div>
      <div><span>Converter chains</span><b style="color:${COL.conv}">${CHAINS.length - nSync} of ${CHAINS.length}</b><small>no natural inertia</small></div>`;
  }

  function render() {
    if (builtMode !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.ge-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'wind') drawWind(); else if (st.mode === 'solar') drawSolar(); else drawChains();
  }

  const ro = new ResizeObserver(() => { if (st.mode !== 'chains') render(); });
  ro.observe($('#ge-main'));
  render();

  return {
    applyPreset(name) { st = (GEN_PRESETS[name] || ((s: GenState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}

