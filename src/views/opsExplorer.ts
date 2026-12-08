// Chapter 8 explorer: reserves relay across two control areas, congestion with N-1 and redispatch, black start.
import {
  GAS, LINES, NODES, OPS_DEFAULTS, OPS_PRESETS, PLANTS, RESTART,
  dcFlow, injections, loadings, meritOrder, redispatch, simulateLfc, type NodeId, type OpsMode, type OpsState,
} from '../sim/operations';
import type { Stage } from './sectionChapter';

const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const C = { f: '#e8eef5', fcrA: '#f0c94a', fcrB: '#b48cf2', afrrA: '#5b9dff', afrrB: '#8cc4ff', mfrr: '#4cc38a', tie: '#ff8a5c' };
const loadColor = (u: number) => (u > 1.0001 ? '#ff6b4a' : u > 0.7 ? '#f5b131' : '#4cc38a');

export function createOpsExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ox">
      <div class="fs-top">
        <span class="seg ox-modes" role="group" aria-label="View"><button data-mode="reserves">Reserves</button><button data-mode="grid">Congestion</button><button data-mode="restart">Black start</button></span>
        <div class="fs-readouts" id="ox-readouts"></div>
      </div>
      <div class="ox-main" id="ox-main"></div>
      <div class="ox-controls" id="ox-controls"></div>
      <p class="fs-note" id="ox-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: OpsState = structuredClone(OPS_DEFAULTS);
  let built: OpsMode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.ox-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as OpsMode; render(); }));

  function build() {
    built = st.mode;
    const main = $('#ox-main'), ctl = $('#ox-controls'), note = $('#ox-note');
    if (st.mode === 'reserves') {
      main.className = 'ox-main charts';
      main.innerHTML = `<div class="fs-chart" id="ox-c1"><div class="fs-legend" id="ox-l1"></div><svg></svg></div><div class="fs-chart" id="ox-c2"><div class="fs-legend" id="ox-l2"></div><svg></svg></div>`;
      ctl.innerHTML = `<div class="fs-toggles">
        <label class="switch"><input type="checkbox" id="t-fcr"><span>FCR (both areas)</span></label>
        <label class="switch"><input type="checkbox" id="t-afrr"><span>aFRR (each area on its own ACE)</span></label>
        <label class="switch"><input type="checkbox" id="t-mfrr"><span>mFRR in area A</span></label></div>
        <span class="seg ox-T" role="group" aria-label="Window"><button data-T="600">10 min</button><button data-T="1200">20 min</button></span>`;
      for (const k of ['fcr', 'afrr', 'mfrr'] as const) $<HTMLInputElement>(`#t-${k}`).addEventListener('change', (e) => { st.lfc[k] = (e.target as HTMLInputElement).checked; if (k === 'mfrr' && st.lfc.mfrr) st.lfc.T = 1200; render(); });
      ctl.querySelectorAll<HTMLButtonElement>('[data-T]').forEach((b) => b.addEventListener('click', () => { st.lfc.T = +b.dataset.T!; render(); }));
      note.textContent = `A 3,000 MW plant trips in area A at t = 0. Area A is assumed to be one fifth of the synchronous area. FCR is shared in proportion to size, aFRR follows each area's control error with the 5 min full activation time, mFRR is requested after 2 min and reaches full output 12.5 min later. Teaching model.`;
    } else if (st.mode === 'grid') {
      main.className = 'ox-main split';
      main.innerHTML = `<div class="ox-net"><svg viewBox="10 20 580 470" id="ox-svg" role="img" aria-label="Four-node grid with line loadings"></svg></div><div class="lx-part" id="ox-side"></div>`;
      ctl.innerHTML = `<label class="ox-wind">Wind in the north <output id="o-w"></output><input type="range" id="c-w" min="0" max="1" step="0.05"></label>
        <div class="fs-toggles"><label class="switch"><input type="checkbox" id="t-n1"><span>N-1 check</span></label><label class="switch"><input type="checkbox" id="t-rd"><span>Redispatch</span></label></div>
        <span class="ox-hint">Click a line to trip it.</span>`;
      $<HTMLInputElement>('#c-w').addEventListener('input', (e) => { st.wind = +(e.target as HTMLInputElement).value; render(); });
      $<HTMLInputElement>('#t-n1').addEventListener('change', (e) => { st.n1 = (e.target as HTMLInputElement).checked; render(); });
      $<HTMLInputElement>('#t-rd').addEventListener('change', (e) => { st.redisp = (e.target as HTMLInputElement).checked; render(); });
      $('#ox-svg').addEventListener('click', (e) => { const l = (e.target as Element).closest<SVGElement>('[data-line]'); if (l) { st.trip = st.trip === l.dataset.line ? null : l.dataset.line!; render(); } });
      note.textContent = 'Four nodes, one bidding zone, DC power flow. Loads, plant sizes, costs and line limits are assumed. The market dispatches by merit order as if there were no grid; redispatch then lowers wind in the north and raises gas in the south until no line is overloaded.';
    } else {
      main.className = 'ox-main split';
      main.innerHTML = `<div class="ox-net"><svg viewBox="10 20 580 470" id="ox-svg" role="img" aria-label="Grid during a black start"></svg></div><div class="lx-part" id="ox-side"></div>`;
      ctl.innerHTML = `<button class="btn small" id="b-prev">← Back</button><span class="ox-step" id="ox-step"></span><button class="btn small primary" id="b-next">Next step →</button>`;
      $('#b-prev').addEventListener('click', () => { st.step = Math.max(0, st.step - 1); render(); });
      $('#b-next').addEventListener('click', () => { st.step = Math.min(RESTART.length - 1, st.step + 1); render(); });
      note.textContent = 'A typical restoration sequence, simplified, on the same four-node grid. Real restoration plans are written in advance by each TSO and rehearsed with the plants and distribution operators involved.';
    }
  }

  // ------------------------------------------------------------------ reserves
  function frame(id: string) { const svg = $<SVGSVGElement>(`${id} svg`); const W = svg.clientWidth, H = svg.clientHeight; return W && H ? { svg, W, H } : null; }
  function drawReserves() {
    const r = simulateLfc(st.lfc), T = st.lfc.T, mins = T / 60;
    const tickMin = mins > 12 ? [0, 5, 10, 15, 20] : [0, 2, 4, 6, 8, 10];
    const xAxis = (x: (t: number) => number, H: number, B: number) => tickMin.map((m) => `<line x1="${x(m * 60)}" x2="${x(m * 60)}" y1="28" y2="${H - B}" class="grid"/><text x="${x(m * 60)}" y="${H - B + 15}" class="tick">${m}</text>`).join('');
    const line = (x: (t: number) => number, y: (v: number) => number, arr: Float64Array, col: string, w = 2.2, dash = '') => { let d = ''; for (let i = 0; i < r.t.length; i++) d += `${i ? 'L' : 'M'}${x(r.t[i]).toFixed(1)},${y(arr[i]).toFixed(1)}`; return `<path d="${d}" stroke="${col}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''} class="pline"/>`; };
    const f1 = frame('#ox-c1');
    if (f1) {
      const { svg, W, H } = f1, L = 54, R = 14, B = 30;
      const x = (t: number) => L + (t / T) * (W - L - R);
      const fmin = 49.5, fmax = 50.1, y = (f: number) => 28 + ((fmax - f) / (fmax - fmin)) * (H - 28 - B);
      svg.innerHTML = `${xAxis(x, H, B)}${[49.5, 49.7, 49.9, 50.1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(f)}" y2="${y(f)}" class="grid"/><text x="${L - 6}" y="${y(f) + 4}" class="tick" style="text-anchor:end">${f.toFixed(1)}</text>`).join('')}
        <line x1="${L}" x2="${W - R}" y1="${y(50)}" y2="${y(50)}" class="lim" style="stroke:#4a5a6e"/>${line(x, y, r.f, C.f, 2.4)}
        <text x="14" y="${(H - B + 28) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + 28) / 2})">Hz</text>`;
      $('#ox-l1').innerHTML = `<span><i style="background:${C.f}"></i>Frequency, shared by both areas</span>`;
    }
    const f2 = frame('#ox-c2');
    if (f2) {
      const { svg, W, H } = f2, L = 54, R = 14, B = 32;
      const x = (t: number) => L + (t / T) * (W - L - R);
      const vmax = 3300, vmin = -300, y = (v: number) => 28 + ((vmax - v) / (vmax - vmin)) * (H - 28 - B);
      const series: [Float64Array, string, string, string][] = [[r.tie, C.tie, 'Help flowing from B to A over the tie lines', '6 4']];
      if (st.lfc.fcr) series.push([r.fcrA, C.fcrA, 'FCR in A', ''], [r.fcrB, C.fcrB, 'FCR in B', '']);
      if (st.lfc.afrr) series.push([r.afrrA, C.afrrA, 'aFRR in A', ''], [r.afrrB, C.afrrB, 'aFRR in B', '']);
      if (st.lfc.mfrr) series.push([r.mfrrA, C.mfrr, 'mFRR in A', '']);
      svg.innerHTML = `${xAxis(x, H, B)}${[0, 1000, 2000, 3000].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${fmt(v)}</text>`).join('')}
        ${series.map(([a, c, , d]) => line(x, y, a, c, d ? 1.8 : 2.4, d)).join('')}
        <text x="14" y="${(H - B + 28) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + 28) / 2})">MW</text>
        <text x="${(L + W - R) / 2}" y="${H - 3}" class="axis-label">minutes after the trip</text>`;
      $('#ox-l2').innerHTML = series.map(([, c, l, d]) => `<span><i style="background:${c}${d ? ';opacity:0.7' : ''}"></i>${l}</span>`).join('');
    }
    const at = (t: number) => r.t.findIndex((v) => v >= t);
    const i30 = at(30), iEnd = r.t.length - 1;
    for (const k of ['fcr', 'afrr', 'mfrr'] as const) $<HTMLInputElement>(`#t-${k}`).checked = st.lfc[k];
    host.querySelectorAll<HTMLButtonElement>('.ox-T button').forEach((b) => b.classList.toggle('active', +b.dataset.T! === T));
    $('#ox-readouts').innerHTML = `
      <div class="${r.nadir < 49.2 ? 'warn' : 'ok'}"><span>Lowest frequency</span><b>${fmt(r.nadir, 3)} Hz</b></div>
      <div><span>Help from B at 30 s</span><b>${fmt(r.tie[i30])} MW</b><small>FCR and load response</small></div>
      <div class="${Math.abs(r.tie[iEnd]) > 100 ? 'warn' : 'ok'}"><span>Help from B at the end</span><b>${fmt(r.tie[iEnd])} MW</b><small>${Math.abs(r.tie[iEnd]) > 100 ? 'A still leans on B' : 'A has restored its own balance'}</small></div>`;
  }

  // ------------------------------------------------------------------ grid drawing (shared)
  const pos = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, (typeof NODES)[number]>;
  const plantAt = (node: NodeId) => PLANTS.filter((p) => p.node === node);
  function drawNet(opts: { flows?: Record<string, number>; util?: Record<string, { load: number; case: string }>; dispatch?: Record<string, number>; live?: NodeId[]; lines?: string[]; plants?: string[]; loadShare?: Record<NodeId, number>; trip?: string | null }) {
    const lines = LINES.map((l) => {
      const a = pos[l.a], b = pos[l.b];
      const dead = opts.lines ? !opts.lines.includes(l.id) : l.id === opts.trip;
      const fl = opts.flows?.[l.id] ?? 0, u = opts.util?.[l.id];
      const col = dead ? '#3a4758' : opts.util ? loadColor(u!.load) : '#f0c94a';
      const w = dead ? 2 : opts.flows ? 3 + Math.min(9, Math.abs(fl) * 1.1) : 4;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dir = fl >= 0 ? 1 : -1;
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + (dir < 0 ? 180 : 0);
      const label = opts.util && !dead ? `${fmt(Math.abs(fl), 1)} GW · ${fmt(100 * u!.load)} %${u!.case !== 'base' ? ` if ${u!.case} fails` : ''}` : dead && !opts.lines ? 'tripped' : '';
      return `<g class="ox-line${dead ? ' dead' : ''}" data-line="${l.id}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${w}" ${dead ? 'stroke-dasharray="6 6"' : ''}/>
        <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="ox-hit"/>
        ${opts.flows && !dead && Math.abs(fl) > 0.05 ? `<path d="M-7,-6 L7,0 L-7,6 z" fill="${col}" transform="translate(${a.x + 0.3 * (b.x - a.x)},${a.y + 0.3 * (b.y - a.y)}) rotate(${ang})"/>` : ''}
        ${label ? `<text x="${mx}" y="${my + (l.id === 'WE' ? -14 : 22)}" class="ox-llabel">${label}</text>` : ''}<text x="${mx + (l.id === 'WE' ? 0 : a.x < b.x ? 14 : -14)}" y="${my - 10 + (l.id === 'WE' ? 34 : 0)}" class="ox-lid">${l.id}</text></g>`;
    }).join('');
    const nodes = NODES.map((n) => {
      const live = opts.live ? opts.live.includes(n.id) : true;
      const ps = plantAt(n.id).map((p, i) => {
        const on = opts.plants ? opts.plants.includes(p.id) : true;
        const v = opts.dispatch?.[p.id];
        return `<g transform="translate(${n.x + (n.x < 300 ? -110 : 30)},${n.y - 26 + i * 30})"><rect width="80" height="24" rx="5" fill="${p.color}" fill-opacity="${on ? 0.9 : 0.2}"/><text x="40" y="16" class="ox-ptext">${p.name}${v !== undefined ? ` ${fmt(v, 1)}` : ''}</text></g>`;
      }).join('');
      const ld = opts.loadShare ? n.load * opts.loadShare[n.id] : n.load;
      return `<g class="ox-node${live ? '' : ' dead'}"><circle cx="${n.x}" cy="${n.y}" r="20"/><text x="${n.x}" y="${n.y + 5}" class="ox-nid">${n.id}</text>
        <text x="${n.x}" y="${n.y + (n.id === 'S' ? 40 : n.id === 'N' ? -30 : 40)}" class="ox-nname">${n.name} · load ${fmt(ld, 1)} GW</text>${ps}</g>`;
    }).join('');
    $('#ox-svg').innerHTML = lines + nodes;
  }

  function drawGrid() {
    const market = meritOrder(st.wind);
    const rd = st.redisp ? redispatch(market, st.n1) : null;
    const d = rd ? rd.d : market;
    const inj = injections(d);
    const flows = st.trip ? dcFlow(inj, [st.trip])! : dcFlow(inj)!;
    const util: Record<string, { load: number; case: string }> = {};
    if (st.trip) for (const l of LINES) util[l.id] = { load: Math.abs(flows[l.id]) / l.limit, case: 'base' };
    else Object.assign(util, loadings(d, st.n1).worst);
    drawNet({ flows, util, dispatch: d, trip: st.trip });
    const worst = Math.max(...Object.values(util).map((u) => u.load)) - 1e-4;
    const cost = (dd: Record<string, number>) => PLANTS.reduce((s, p) => s + dd[p.id] * p.cost, 0) * 1000; // EUR per hour, GW x EUR/MWh x 1000
    const extra = rd ? cost(rd.d) - cost(market) : 0;
    $('#ox-side').innerHTML = `<h4>${st.trip ? `Line ${st.trip} has tripped` : st.redisp ? 'After redispatch' : 'Market result'}</h4>
      <table class="lx-table"><thead><tr><th>Plant</th><th>Market</th><th>Actual</th></tr></thead><tbody>${PLANTS.map((p) => `<tr><td><i class="ox-dot" style="background:${p.color}"></i>${p.name} (${p.node})</td><td>${fmt(market[p.id], 1)} GW</td><td>${fmt(d[p.id], 1)} GW</td></tr>`).join('')}</tbody></table>
      <p>${st.trip ? `The flow has moved to the remaining lines at once, following their reactances. ${worst > 1 ? 'A line is now overloaded: without fast action, protection would trip it too, and the next line after that. That is how cascades start.' : 'No line is overloaded: the grid was operated with enough margin.'}` : st.n1 ? (worst > 1 ? 'The red lines would be overloaded if the named line failed. The grid is not N-1 secure in this state.' : 'Every line stays within its limit even if any single other line fails.') : worst > 1 ? 'Some lines are overloaded already.' : 'All lines are within their limits in normal operation. Switch on the N-1 check.'}</p>
      ${rd ? `<p>Redispatch lowers wind by <b>${fmt(rd.mw, 1)} GW</b> and raises gas in the south by the same amount, at an extra cost of about <b>${fmt(extra / 1000)} thousand euros per hour</b>.</p>` : ''}`;
    $<HTMLInputElement>('#c-w').value = String(st.wind); $('#o-w').textContent = `${fmt(st.wind * 100)} % of ${PLANTS[0].cap} GW`;
    $<HTMLInputElement>('#t-n1').checked = st.n1; $<HTMLInputElement>('#t-rd').checked = st.redisp;
    $('#ox-readouts').innerHTML = `
      <div class="${worst > 1.0001 ? 'warn' : 'ok'}"><span>${st.n1 && !st.trip ? 'Worst loading under N-1' : 'Highest loading'}</span><b>${fmt(worst * 100)} %</b></div>
      <div><span>Redispatch</span><b>${rd ? fmt(rd.mw, 1) : '0'} GW</b><small>${rd ? `${fmt(extra / 1000)} k EUR per hour` : 'off'}</small></div>
      <div><span>Gas plant</span><b>${fmt(d.gas, 1)} of ${GAS.cap} GW</b><small>south</small></div>`;
  }

  function drawRestart() {
    const s = RESTART[st.step];
    drawNet({ live: s.live, lines: s.lines, plants: s.plants, loadShare: s.loadShare });
    $('#ox-side').innerHTML = `<div class="ox-stepn">Step ${st.step + 1} of ${RESTART.length}</div><h4>${s.title}</h4><p>${s.text}</p>`;
    $('#ox-step').textContent = `${st.step + 1} / ${RESTART.length}`;
    $<HTMLButtonElement>('#b-prev').disabled = st.step === 0; $<HTMLButtonElement>('#b-next').disabled = st.step === RESTART.length - 1;
    const served = NODES.reduce((a, n) => a + n.load * s.loadShare[n.id], 0), total = NODES.reduce((a, n) => a + n.load, 0);
    $('#ox-readouts').innerHTML = `<div class="${served < total ? 'warn' : 'ok'}"><span>Load supplied</span><b>${fmt((100 * served) / total)} %</b></div><div><span>Live nodes</span><b>${s.live.length} of ${NODES.length}</b></div>`;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.ox-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'reserves') drawReserves(); else if (st.mode === 'grid') drawGrid(); else drawRestart();
  }
  const ro = new ResizeObserver(() => { if (st.mode === 'reserves') render(); });
  ro.observe($('#ox-main'));
  render();
  return {
    applyPreset(name) { st = (OPS_PRESETS[name] || ((s: OpsState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
