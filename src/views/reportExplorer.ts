// Chapter 12 explorer: a Monte Carlo adequacy assessment, one simulated year inside it, and the grid development plan step by step.
import {
  ADEQ_PRESETS, ADEQ_STATE, CLIMATE_YEARS, OUTAGE_DRAWS, PLAN,
  runAdequacy, simulateYear, type AdeqMode, type AdeqState,
} from '../sim/adequacy';
import type { Stage } from './sectionChapter';

const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const C = { re: '#4cc38a', firm: '#6b7a8e', imp: '#5b9dff', bat: '#b48cf2', dsr: '#f0c94a', short: '#ff6b4a', load: '#e8eef5', ok: '#4cc38a', ref: '#f0c94a' };
const BINS: [number, number, string][] = [[0, 0, '0'], [1, 2, '1-2'], [3, 5, '3-5'], [6, 10, '6-10'], [11, 20, '11-20'], [21, 50, '21-50'], [51, 100, '51-100'], [101, 1e9, '>100']];
const STANDARD = 3; // h/yr, an example reliability standard (Belgium, Poland)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function createReportExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ox rx">
      <div class="fs-top">
        <span class="seg rx-modes" role="group" aria-label="View"><button data-mode="mc">Many years</button><button data-mode="year">One year</button><button data-mode="plan">Grid plan</button></span>
        <div class="fs-readouts" id="rx-readouts"></div>
      </div>
      <div class="ox-main" id="rx-main"></div>
      <div class="ox-controls mx-controls" id="rx-controls"></div>
      <p class="fs-note" id="rx-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: AdeqState = structuredClone(ADEQ_STATE);
  let built: AdeqMode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.rx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as AdeqMode; render(); }));

  const slider = (id: string, label: string, min: number, max: number, step: number) => `<label class="ox-wind">${label} <output id="o-${id}"></output><input type="range" id="c-${id}" min="${min}" max="${max}" step="${step}"></label>`;
  const bind = (id: string, set: (v: number) => void) => $<HTMLInputElement>(`#c-${id}`).addEventListener('input', (e) => { set(+(e.target as HTMLInputElement).value); render(); });
  const show = (id: string, v: number, txt: string) => { $<HTMLInputElement>(`#c-${id}`).value = String(v); $(`#o-${id}`).textContent = txt; };
  const legend = (id: string, items: [string, string][]) => { $(id).innerHTML = items.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join(''); };
  const commonSliders = () => slider('firm', 'Firm capacity', 50, 95, 1) + slider('imp', 'Imports at most', 0, 30, 1) + slider('bp', 'Batteries', 0, 60, 5) + slider('dsr', 'Demand response', 0, 15, 1) + slider('hs', 'Heating sensitivity', 0.5, 3, 0.1);
  const bindCommon = () => {
    bind('firm', (v) => (st.c.firm = v)); bind('imp', (v) => (st.c.imports = v)); bind('bp', (v) => (st.c.batP = v)); bind('dsr', (v) => (st.c.dsr = v)); bind('hs', (v) => (st.c.heatSens = v));
  };
  const showCommon = () => {
    const c = st.c;
    show('firm', c.firm, `${fmt(c.firm)} GW`); show('imp', c.imports, `${fmt(c.imports)} GW`); show('bp', c.batP, `${fmt(c.batP)} GW · ${fmt(c.batP * c.batH)} GWh`); show('dsr', c.dsr, `${fmt(c.dsr)} GW`); show('hs', c.heatSens, `${fmt(c.heatSens, 1)} GW/K`);
  };

  function build() {
    built = st.mode;
    const main = $('#rx-main'), ctl = $('#rx-controls'), note = $('#rx-note');
    if (st.mode === 'mc') {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="rx-c1"><div class="fs-legend" id="rx-l1"></div><svg></svg></div><div class="fs-chart" id="rx-c2"><div class="fs-legend" id="rx-l2"></div><svg></svg></div>`;
      ctl.innerHTML = commonSliders();
      bindCommon();
      note.textContent = `A stylised country with Germany-like demand and 2030-like wind and solar, simulated hour by hour for ${CLIMATE_YEARS} synthetic climate years, each combined with ${OUTAGE_DRAWS} random draws of forced outages: ${CLIMATE_YEARS * OUTAGE_DRAWS} Monte Carlo years. Cold spells raise demand through heating and tend to be calm. Imports shrink when the whole region is calm. Every parameter is assumed; the method, not the numbers, follows ERAA.`;
    } else if (st.mode === 'year') {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="rx-c1"><div class="fs-legend" id="rx-l1"></div><svg></svg></div><div class="fs-chart" id="rx-c2"><div class="fs-legend" id="rx-l2"></div><svg></svg></div>`;
      ctl.innerHTML = slider('cy', 'Climate year', 0, CLIMATE_YEARS, 1) + commonSliders();
      bind('cy', (v) => (st.sample = v === 0 ? null : v - 1)); bindCommon();
      note.textContent = 'One Monte Carlo year from the same model, with the first outage draw. "Worst" picks the climate year with the most unserved energy for the current settings. The top chart shows the two weeks around the worst hour; the bottom chart sorts all 8760 hours of residual demand, demand minus wind and solar, from highest to lowest.';
    } else {
      main.className = 'ox-main rx-plan';
      main.innerHTML = `<ol class="rx-steps" id="rx-steps">${PLAN.map((p, i) => `<li><button data-step="${i}"><span class="rx-n">${i + 1}</span>${p.title}</button></li>`).join('')}</ol><div class="lx-part rx-detail" id="rx-detail"></div>`;
      ctl.innerHTML = `<span class="seg"><button id="rx-prev">← Previous</button><button id="rx-next">Next →</button></span>`;
      host.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => { st.step = +b.dataset.step!; render(); }));
      $('#rx-prev').addEventListener('click', () => { st.step = Math.max(0, st.step - 1); render(); });
      $('#rx-next').addEventListener('click', () => { st.step = Math.min(PLAN.length - 1, st.step + 1); render(); });
      note.textContent = 'The German grid development plan for the transmission grid, as set out in the Energy Industry Act (EnWG, from section 12a) and the federal requirements plan act (BBPlG). Offshore connections follow the same steps in the same plan.';
    }
  }

  function frame(id: string) { const svg = $<SVGSVGElement>(`${id} svg`); const W = svg.clientWidth, Hh = svg.clientHeight; return W && Hh ? { svg, W, H: Hh } : null; }
  const niceTicks = (vmax: number) => { const step = vmax / 4, nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => s >= step) ?? step; const t: number[] = []; for (let v = 0; v <= vmax + 1e-9; v += nice) t.push(v); return t; };

  function bars(id: string, vals: number[], labels: string[], colors: string[], unit: string, xlabel: string, hline?: { y: number; label: string; color: string }, every = 1) {
    const f = frame(id); if (!f) return;
    const { svg, W, H } = f, L = 46, R = 16, T = 26, B = 40, n = vals.length;
    const vmax = Math.max(4, ...vals, hline ? hline.y * 1.2 : 0) * 1.08;
    const x = (i: number) => L + (i / n) * (W - L - R), bw = (W - L - R) / n;
    const y = (v: number) => T + (1 - v / vmax) * (H - T - B);
    svg.innerHTML = `${niceTicks(vmax).map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${fmt(v)}</text>`).join('')}
      ${vals.map((v, i) => `<rect x="${x(i) + bw * 0.12}" y="${y(v)}" width="${bw * 0.76}" height="${Math.max(0, y(0) - y(v))}" fill="${colors[i]}" rx="2"/>${i % every === 0 ? `<text x="${x(i) + bw / 2}" y="${H - B + 15}" class="tick"${bw < 46 ? ' style="font-size:9px"' : ''}>${labels[i]}</text>` : ''}`).join('')}
      ${hline ? `<line x1="${L}" x2="${W - R}" y1="${y(hline.y)}" y2="${y(hline.y)}" stroke="${hline.color}" stroke-dasharray="6 4" stroke-width="1.4"/><text x="${W - R - 4}" y="${y(hline.y) - 5}" class="tx-hl" fill="${hline.color}">${hline.label}</text>` : ''}
      <text x="${(L + W - R) / 2}" y="${H - 6}" class="tick">${xlabel}</text>
      <text x="13" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 13 ${(H - B + T) / 2})">${unit}</text>`;
  }

  function drawMC() {
    const r = runAdequacy(st.c);
    const counts = BINS.map(([a, b]) => r.samples.filter((s) => s.lld >= a && s.lld <= b).length);
    bars('#rx-c1', counts, BINS.map((b) => b[2]), BINS.map(([a]) => (a === 0 ? C.ok : a <= 2 ? C.ref : C.short)), 'Monte Carlo years', 'hours with unserved energy in the year');
    legend('#rx-l1', [[C.ok, 'Years with no shortfall'], [C.ref, 'A few hours'], [C.short, 'Many hours']]);
    bars('#rx-c2', r.byClimate, r.byClimate.map((_, i) => String(i + 1)), r.byClimate.map((v) => (v > STANDARD ? C.short : v > 0 ? C.ref : C.ok)), 'hours per year', 'climate year', { y: r.lole, label: `LOLE ${fmt(r.lole, 1)} h`, color: C.load }, 5);
    legend('#rx-l2', [[C.short, 'Climate years above 3 h'], [C.load, 'Mean over all years = LOLE']]);
    showCommon();
    $('#rx-readouts').innerHTML = `
      <div class="${r.lole > STANDARD ? 'warn' : 'ok'}"><span>LOLE</span><b>${fmt(r.lole, 1)} h/yr</b><small>example standard ${STANDARD} h</small></div>
      <div><span>EENS</span><b>${fmt(r.eens, 1)} GWh/yr</b><small>mean over ${r.n} years</small></div>
      <div><span>P95 year</span><b>${fmt(r.p95)} h</b><small>${r.zero} of ${r.n} years without any</small></div>`;
  }

  function drawYear() {
    const r = runAdequacy(st.c), y = st.sample ?? r.worst.climate;
    const s = simulateYear(st.c, y, 0, true), rec = s.rec!;
    const centre = s.worst >= 0 ? s.worst : rec.load.indexOf(Math.max(...rec.load));
    const a = Math.max(0, Math.min(8760 - 336, centre - 168)), n = 336;
    const sl = (v: Float32Array) => Array.from(v.subarray(a, a + n));
    const f = frame('#rx-c1');
    if (f) {
      const { svg, W, H } = f, L = 46, R = 16, T = 26, B = 30;
      const load = sl(rec.load), vmax = Math.ceil((Math.max(...load) * 1.1) / 20) * 20;
      const x = (t: number) => L + (t / n) * (W - L - R), yy = (v: number) => T + (1 - Math.min(v, vmax) / vmax) * (H - T - B);
      // stack: RE, firm, imports, battery, DSR, shortfall, each capped to what demand needs
      const parts: number[][] = [[], [], [], [], [], []];
      for (let i = 0; i < n; i++) {
        let rest = load[i];
        const take = (k: number, v: number) => { const u = Math.max(0, Math.min(rest, v)); parts[k][i] = u; rest -= u; };
        take(0, rec.re[a + i]); take(1, rec.firm[a + i]); take(2, rec.imp[a + i]); take(3, Math.max(0, rec.bat[a + i])); take(4, rec.dsr[a + i]); take(5, rec.short[a + i]);
      }
      const cols = [C.re, C.firm, C.imp, C.bat, C.dsr, C.short], base = Array(n).fill(0);
      let areas = '';
      parts.forEach((p, k) => {
        if (p.every((v) => v < 1e-6)) return;
        let d = ''; const top = p.map((v, i) => base[i] + v);
        for (let i = 0; i < n; i++) d += `${i ? 'L' : 'M'}${x(i)},${yy(top[i])}L${x(i + 1)},${yy(top[i])}`;
        for (let i = n - 1; i >= 0; i--) d += `L${x(i + 1)},${yy(base[i])}L${x(i)},${yy(base[i])}`;
        areas += `<path d="${d}Z" fill="${cols[k]}" fill-opacity="${k === 5 ? 1 : 0.85}"/>`;
        for (let i = 0; i < n; i++) base[i] = top[i];
      });
      let ld = ''; for (let i = 0; i < n; i++) ld += `${i ? 'L' : 'M'}${x(i)},${yy(load[i])}L${x(i + 1)},${yy(load[i])}`;
      const days = Array.from({ length: 14 }, (_, d) => d).filter((d) => d % 2 === 0);
      const date = (h: number) => { const doy = Math.floor(h / 24), cum = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; let m = 0, dd = doy; while (dd >= cum[m]) { dd -= cum[m]; m++; } return `${dd + 1} ${MONTHS[m]}`; };
      svg.innerHTML = `${niceTicks(vmax).map((v) => `<line x1="${L}" x2="${W - R}" y1="${yy(v)}" y2="${yy(v)}" class="grid"/><text x="${L - 6}" y="${yy(v) + 4}" class="tick" style="text-anchor:end">${fmt(v)}</text>`).join('')}
        ${days.map((d) => `<line x1="${x(d * 24)}" x2="${x(d * 24)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(d * 24 + 12)}" y="${H - B + 15}" class="tick">${date(a + d * 24)}</text>`).join('')}
        ${areas}<path d="${ld}" fill="none" stroke="${C.load}" stroke-width="1.6"/>
        <text x="13" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 13 ${(H - B + T) / 2})">GW</text>`;
    }
    legend('#rx-l1', [[C.re, 'Wind and solar'], [C.firm, 'Firm plants'], [C.imp, 'Imports'], [C.bat, 'Batteries'], [C.dsr, 'Demand response'], [C.short, 'Unserved'], [C.load, 'Demand']]);
    // duration curve of residual demand
    const f2 = frame('#rx-c2');
    const resid = Array.from(rec.load, (l, i) => l - rec.re[i]).sort((p, q) => q - p);
    const meanFirm = rec.firm.reduce((p, q) => p + q, 0) / 8760;
    if (f2) {
      const { svg, W, H } = f2, L = 46, R = 16, T = 26, B = 30;
      const vmax = Math.ceil((resid[0] * 1.1) / 20) * 20, vmin = Math.max(-60, Math.floor(resid[8759] / 20) * 20);
      const x = (t: number) => L + (t / 8760) * (W - L - R), yy = (v: number) => T + ((vmax - Math.max(vmin, v)) / (vmax - vmin)) * (H - T - B);
      let d = `M${x(0)},${yy(0)}`; for (let i = 0; i < 8760; i += 8) d += `L${x(i)},${yy(resid[i])}`; d += `L${x(8760)},${yy(resid[8759])}L${x(8760)},${yy(0)}Z`;
      const lv = [{ v: meanFirm, c: C.firm, l: `firm plants, mean available ${fmt(meanFirm)} GW`, below: true }, { v: meanFirm + st.c.imports + st.c.dsr, c: C.imp, l: '+ imports at most + demand response', below: false }];
      const step = (vmax - vmin) / 5, nice = [10, 20, 25, 50].find((q) => q >= step) ?? 50, ticks: number[] = []; for (let v = Math.ceil(vmin / nice) * nice; v <= vmax; v += nice) ticks.push(v);
      svg.innerHTML = `${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${yy(v)}" y2="${yy(v)}" class="grid"/><text x="${L - 6}" y="${yy(v) + 4}" class="tick" style="text-anchor:end">${fmt(v)}</text>`).join('')}
        ${[0, 2000, 4000, 6000, 8000].map((h) => `<text x="${x(h)}" y="${H - B + 15}" class="tick">${fmt(h)} h</text>`).join('')}
        <line x1="${L}" x2="${W - R}" y1="${yy(0)}" y2="${yy(0)}" stroke="#4a5a6e"/>
        <path d="${d}" fill="${C.load}" fill-opacity="0.18" stroke="${C.load}" stroke-width="1.4"/>
        ${lv.map((q) => `<line x1="${L}" x2="${W - R}" y1="${yy(q.v)}" y2="${yy(q.v)}" stroke="${q.c}" stroke-dasharray="6 4" stroke-width="1.4"/><text x="${W - R - 4}" y="${yy(q.v) + (q.below ? 14 : -5)}" class="tx-hl" fill="${q.c}">${q.l}</text>`).join('')}
        <text x="13" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 13 ${(H - B + T) / 2})">GW</text>`;
    }
    legend('#rx-l2', [[C.load, 'Residual demand (demand minus wind and solar), hours sorted from highest to lowest']]);
    show('cy', st.sample === null ? 0 : st.sample + 1, st.sample === null ? `worst (${y + 1})` : String(y + 1));
    showCommon();
    $('#rx-readouts').innerHTML = `
      <div class="${s.lld > STANDARD ? 'warn' : 'ok'}"><span>Hours short</span><b>${s.lld} h</b><small>climate year ${y + 1}</small></div>
      <div><span>Unserved energy</span><b>${fmt(s.ens, 1)} GWh</b></div>
      <div><span>Peak residual demand</span><b>${fmt(resid[0], 1)} GW</b><small>${fmt(resid[0] - meanFirm, 1)} GW above mean firm</small></div>`;
  }

  function drawPlan() {
    const p = PLAN[st.step];
    host.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => { const i = +b.dataset.step!; b.classList.toggle('active', i === st.step); b.classList.toggle('done', i < st.step); });
    $('#rx-detail').innerHTML = `<div class="ox-stepn">Step ${st.step + 1} of ${PLAN.length} · ${p.who}</div><h4>${p.title}</h4><p>${p.text}</p><div class="rx-read"><b>What to read here</b><p>${p.read}</p></div>`;
    $('#rx-readouts').innerHTML = `<div><span>Step</span><b>${st.step + 1} of ${PLAN.length}</b></div><div><span>Who</span><b class="rx-who">${p.who}</b></div>`;
    $<HTMLButtonElement>('#rx-prev').disabled = st.step === 0; $<HTMLButtonElement>('#rx-next').disabled = st.step === PLAN.length - 1;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.rx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'mc') drawMC(); else if (st.mode === 'year') drawYear(); else drawPlan();
  }
  const ro = new ResizeObserver(() => render());
  ro.observe($('#rx-main'));
  render();
  return {
    applyPreset(name) { st = (ADEQ_PRESETS[name] || ((s: AdeqState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
