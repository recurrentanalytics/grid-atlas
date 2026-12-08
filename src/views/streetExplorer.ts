// Chapter 13 explorer: a real low-voltage benchmark grid as a map with its voltage profile, one day at the transformer, and a hosting-capacity sweep.
import {
  FEEDERS, LV_PRESETS, LV_STATE, RISE, V_MAX, V_MIN,
  dayStats, dist, feeder, firstViolation, has, hosting, houses, lv, parentOf, runDay,
  type Day, type HostTech, type LvMode, type LvState,
} from '../sim/lvgrid';
import type { Stage } from './sectionChapter';

const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const C = { base: '#6b7a8e', hp: '#ff8a5c', ev: '#5b9dff', pv: '#f0c94a', net: '#e8eef5', bad: '#ff6b4a', ok: '#4cc38a', lim: '#ff6b4a', rise: '#b48cf2' };
const FEED = ['#5b9dff', '#4cc38a', '#f0c94a', '#ff8a5c', '#b48cf2', '#7fd1e0'];
const lerp = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
/** Voltage colour: blue below 1.0, grey at 1.0, red above; saturated at 0.9 and 1.1. */
const vColor = (v: number) => { const t = Math.max(-1, Math.min(1, (v - 1) / 0.1)); const c = t < 0 ? lerp([150, 160, 175], [70, 140, 255], -t) : lerp([150, 160, 175], [255, 90, 60], t); return `rgb(${c.join(',')})`; };
const lColor = (l: number) => { const c = l < 0.7 ? lerp([76, 195, 138], [240, 201, 74], l / 0.7) : lerp([240, 201, 74], [255, 90, 60], Math.min(1, (l - 0.7) / 0.3)); return `rgb(${c.join(',')})`; };

export function createStreetExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ox sx">
      <div class="fs-top">
        <span class="seg sx-modes" role="group" aria-label="View"><button data-mode="map">Street</button><button data-mode="day">One day</button><button data-mode="host">How much fits</button></span>
        <div class="fs-readouts" id="sx-readouts"></div>
      </div>
      <div class="ox-main" id="sx-main"></div>
      <div class="ox-controls mx-controls" id="sx-controls"></div>
      <p class="fs-note" id="sx-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: LvState = structuredClone(LV_STATE);
  let built: LvMode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.sx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as LvMode; render(); }));

  const slider = (id: string, label: string, min: number, max: number, step: number) => `<label class="ox-wind">${label} <output id="o-${id}"></output><input type="range" id="c-${id}" min="${min}" max="${max}" step="${step}"></label>`;
  const toggle = (id: string, label: string) => `<label class="switch"><input type="checkbox" id="t-${id}"><span>${label}</span></label>`;
  const bind = (id: string, set: (v: number) => void) => $<HTMLInputElement>(`#c-${id}`).addEventListener('input', (e) => { set(+(e.target as HTMLInputElement).value); render(); });
  const show = (id: string, v: number, txt: string) => { const el = host.querySelector<HTMLInputElement>(`#c-${id}`); if (!el) return; el.value = String(v); $(`#o-${id}`).textContent = txt; };
  const TOGGLES: [keyof LvState['c'], string][] = [['ront', 'Regulated transformer'], ['qp', 'PV reactive power'], ['dim', 'Dimming (§14a)'], ['cable', 'Parallel cable, longest feeder'], ['bigTrafo', '400 kVA transformer']];
  const toggles = () => `<div class="fs-toggles">${TOGGLES.map(([k, l]) => toggle(k, l)).join('')}</div>`;
  const bindToggles = () => TOGGLES.forEach(([k]) => $<HTMLInputElement>(`#t-${k}`).addEventListener('change', (e) => { (st.c[k] as boolean) = (e.target as HTMLInputElement).checked; render(); }));
  const showToggles = () => TOGGLES.forEach(([k]) => ($<HTMLInputElement>(`#t-${k}`).checked = st.c[k] as boolean));
  const daySeg = `<span class="seg sx-days" role="group" aria-label="Day"><button data-day="winter">Winter day</button><button data-day="summer">Summer day</button></span>`;
  const bindDays = () => host.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((b) => b.addEventListener('click', () => { st.c.day = b.dataset.day as Day; render(); }));
  const markDays = () => host.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((b) => b.classList.toggle('active', b.dataset.day === st.c.day));
  const shares = () => slider('pv', 'Houses with rooftop PV', 0, 1, 0.05) + slider('hp', 'Houses with a heat pump', 0, 1, 0.05) + slider('ev', 'Houses with an electric car', 0, 1, 0.05);
  const bindShares = () => { bind('pv', (v) => (st.c.pv = v)); bind('hp', (v) => (st.c.hp = v)); bind('ev', (v) => (st.c.ev = v)); };
  const showShares = () => { show('pv', st.c.pv, `${fmt(st.c.pv * 100)} % · ${fmt(st.c.pv * st.c.kwp * houses.length)} kWp`); show('hp', st.c.hp, `${fmt(st.c.hp * 100)} %`); show('ev', st.c.ev, `${fmt(st.c.ev * 100)} %`); };
  const legend = (id: string, items: [string, string][]) => { $(id).innerHTML = items.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join(''); };
  const dateOf = (d: Day) => new Date(lv.profiles[d].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  function build() {
    built = st.mode;
    const main = $('#sx-main'), ctl = $('#sx-controls'), note = $('#sx-note');
    const src = `SimBench grid ${lv.code}: ${lv.buses.length} buses, ${fmt(lv.lines.reduce((a, l) => a + l.len, 0))} m of NAYY 4×150 cable in ${FEEDERS} feeders, ${houses.length} houses and ${lv.loads.length - houses.length} small businesses, a ${lv.trafo.sn} kVA transformer; household and PV profiles of ${dateOf('winter')} and ${dateOf('summer')}.`;
    if (st.mode === 'map') {
      main.className = 'ox-main sx-map';
      main.innerHTML = `<div class="sx-svgwrap"><div class="sx-cap" id="sx-cap"></div><svg id="sx-svg" role="img" aria-label="Map of the low-voltage grid"></svg><div class="sx-mlegend" id="sx-ml"></div></div><div class="fs-chart" id="sx-c1"><div class="fs-legend" id="sx-l1"></div><svg></svg></div>`;
      ctl.innerHTML = daySeg + slider('h', 'Hour', 0, 23, 1) + shares() + toggles();
      bindDays(); bind('h', (v) => (st.c.hour = v)); bindShares(); bindToggles();
      note.textContent = `${src} New PV: 10 kWp per house. Heat pumps, cars and the measures are assumed, as the text explains. Power flow: balanced, one phase representing three; voltage at the medium-voltage side fixed at the SimBench value of ${lv.vm_mv} p.u.`;
    } else if (st.mode === 'day') {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="sx-c1"><div class="fs-legend" id="sx-l1"></div><svg></svg></div><div class="fs-chart" id="sx-c2"><div class="fs-legend" id="sx-l2"></div><svg></svg></div>`;
      ctl.innerHTML = daySeg + shares() + toggles();
      bindDays(); bindShares(); bindToggles();
      note.textContent = `${src} Each hour is a separate power flow. Cars plug in between 16:00 and 22:00 and need 10 kWh each; with dimming they charge at 4.2 kW and finish later.`;
    } else {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="sx-c1"><div class="fs-legend" id="sx-l1"></div><svg></svg></div><div class="fs-chart" id="sx-c2"><div class="fs-legend" id="sx-l2"></div><svg></svg></div>`;
      ctl.innerHTML = `<span class="seg sx-tech" role="group" aria-label="Technology"><button data-tech="pv">Rooftop PV, summer day</button><button data-tech="hpev">Heat pumps and cars, winter day</button></span>` + toggles();
      host.querySelectorAll<HTMLButtonElement>('[data-tech]').forEach((b) => b.addEventListener('click', () => { st.tech = b.dataset.tech as HostTech; render(); }));
      bindToggles();
      note.textContent = `${src} The share of houses with the technology rises from 0 to 100 % in steps of 5 %; for each step the whole day is simulated and its worst hour recorded. The hosting capacity is the last step before any limit is crossed.`;
    }
  }

  function frame(id: string) { const svg = $<SVGSVGElement>(`${id} svg`); const W = svg.clientWidth, Hh = svg.clientHeight; return W && Hh ? { svg, W, H: Hh } : null; }
  /** A simple x-y chart with lines, areas, limit lines and an optional vertical marker. */
  function chart(id: string, o: { xs: number[]; xmin: number; xmax: number; ymin: number; ymax: number; ylabel: string; xticks: [number, string][]; lines?: { v: number[]; color: string; w?: number; dash?: string; step?: boolean }[]; areas?: { lo: number[]; hi: number[]; color: string; op?: number; step?: boolean }[]; hl?: { y: number; color: string; label: string }[]; vl?: { x: number; color: string; label: string }; dots?: { x: number; y: number; color: string; r?: number }[]; segs?: { x1: number; y1: number; x2: number; y2: number; color: string }[]; ytick?: (v: number) => string }) {
    const f = frame(id); if (!f) return;
    const { svg, W, H } = f, L = 52, R = 18, T = 28, B = 30;
    const x = (v: number) => L + ((v - o.xmin) / (o.xmax - o.xmin)) * (W - L - R);
    const y = (v: number) => T + ((o.ymax - Math.max(o.ymin, Math.min(o.ymax, v))) / (o.ymax - o.ymin)) * (H - T - B);
    const path = (v: number[], step?: boolean) => v.map((yy, i) => step ? `${i ? 'L' : 'M'}${x(o.xs[i])},${y(yy)}L${x(o.xs[i] + 1)},${y(yy)}` : `${i ? 'L' : 'M'}${x(o.xs[i])},${y(yy)}`).join('');
    const span = o.ymax - o.ymin, raw = span / 5, mag = 10 ** Math.floor(Math.log10(raw)), nice = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
    const ticks: number[] = []; for (let v = Math.ceil(o.ymin / nice - 1e-9) * nice; v <= o.ymax + 1e-9; v += nice) ticks.push(+v.toFixed(6));
    const area = (a: { lo: number[]; hi: number[]; step?: boolean }) => { const top = path(a.hi, a.step); const xsr = [...o.xs].reverse(), lor = [...a.lo].reverse(); const bot = xsr.map((xx, i) => a.step ? `L${x(xx + 1)},${y(lor[i])}L${x(xx)},${y(lor[i])}` : `L${x(xx)},${y(lor[i])}`).join(''); return `${top}${bot}Z`; };
    svg.innerHTML = `${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${o.ytick ? o.ytick(v) : fmt(v)}</text>`).join('')}
      ${o.xticks.map(([v, l]) => `<text x="${x(v)}" y="${H - B + 15}" class="tick">${l}</text>`).join('')}
      ${o.ymin < 0 && o.ymax > 0 ? `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#4a5a6e"/>` : ''}
      ${(o.areas ?? []).map((a) => `<path d="${area(a)}" fill="${a.color}" fill-opacity="${a.op ?? 0.85}"/>`).join('')}
      ${(o.segs ?? []).map((s) => `<line x1="${x(s.x1)}" y1="${y(s.y1)}" x2="${x(s.x2)}" y2="${y(s.y2)}" stroke="${s.color}" stroke-width="1.2" stroke-opacity="0.8"/>`).join('')}
      ${(o.lines ?? []).map((l) => `<path d="${path(l.v, l.step)}" fill="none" stroke="${l.color}" stroke-width="${l.w ?? 2}" ${l.dash ? `stroke-dasharray="${l.dash}"` : ''}/>`).join('')}
      ${(o.dots ?? []).map((d) => `<circle cx="${x(d.x)}" cy="${y(d.y)}" r="${d.r ?? 2.6}" fill="${d.color}"/>`).join('')}
      ${(o.hl ?? []).map((h) => `<line x1="${L}" x2="${W - R}" y1="${y(h.y)}" y2="${y(h.y)}" stroke="${h.color}" stroke-dasharray="6 4" stroke-width="1.3"/><text x="${W - R - 4}" y="${y(h.y) - 5}" class="tx-hl" fill="${h.color}">${h.label}</text>`).join('')}
      ${o.vl ? `<line x1="${x(o.vl.x)}" x2="${x(o.vl.x)}" y1="${T}" y2="${H - B}" stroke="${o.vl.color}" stroke-width="1.5"/><text x="${x(o.vl.x) + 5}" y="${T + 12}" class="tx-hl" fill="${o.vl.color}" style="text-anchor:start">${o.vl.label}</text>` : ''}
      <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">${o.ylabel}</text>`;
  }
  const hourTicks: [number, string][] = [0, 6, 12, 18, 24].map((h) => [h, `${String(h).padStart(2, '0')}:00`]);
  const vLimits = () => [{ y: V_MAX, color: C.lim, label: 'EN 50160 upper limit' }, { y: V_MIN, color: C.lim, label: 'EN 50160 lower limit' }];

  function readouts(h: { loadTr: number; v: number[]; loadLine: number[]; rise: number; tap: number }, extra = '') {
    const vmin = Math.min(...h.v), vmax = Math.max(...h.v), line = Math.max(...h.loadLine);
    $('#sx-readouts').innerHTML = `
      <div class="${h.loadTr > 1 ? 'warn' : 'ok'}"><span>Transformer</span><b>${fmt(h.loadTr * 100)} %</b><small>of ${st.c.bigTrafo ? 400 : lv.trafo.sn} kVA${st.c.ront ? ` · tap ${h.tap > 0 ? '+' : ''}${h.tap}` : ''}</small></div>
      <div class="${vmax > V_MAX || vmin < V_MIN ? 'warn' : h.rise > RISE && !st.c.ront ? 'warn' : 'ok'}"><span>Voltage range</span><b>${fmt(vmin * 100, 1)} to ${fmt(vmax * 100, 1)} %</b><small>rise from PV ${fmt(h.rise * 100, 1)} %${st.c.ront ? '' : ' (planning limit 3 %)'}</small></div>
      <div class="${line > 1 ? 'warn' : 'ok'}"><span>Fullest cable</span><b>${fmt(line * 100)} %</b>${extra}</div>`;
  }

  function drawMap() {
    const d = runDay(st.c), h = d[st.c.hour];
    const svg = $<SVGSVGElement>('#sx-svg'), W = svg.clientWidth, H = svg.clientHeight;
    if (W && H) {
      const bx0 = lv.buses.map((b) => b.x), by0 = lv.buses.map((b) => b.y);
      const rot = Math.max(...by0) - Math.min(...by0) > Math.max(...bx0) - Math.min(...bx0) && W > H; // lay a tall grid on its side
      const PX = (b: number) => (rot ? by0[b] : bx0[b]), PY = (b: number) => (rot ? -bx0[b] : by0[b]);
      const xs = lv.buses.map((b) => PX(b.id)), ys = lv.buses.map((b) => PY(b.id));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 22;
      const sc = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad - 20) / (y1 - y0));
      const ox = (W - sc * (x1 - x0)) / 2, oy = (H - 20 - sc * (y1 - y0)) / 2;
      const X = (b: number) => ox + (PX(b) - x0) * sc, Y = (b: number) => oy + (PY(b) - y0) * sc;
      const lines = lv.lines.map((l, k) => `<line x1="${X(l.f)}" y1="${Y(l.f)}" x2="${X(l.t)}" y2="${Y(l.t)}" stroke="${lColor(h.loadLine[k])}" stroke-width="${1.6 + 3 * Math.min(1.2, h.loadLine[k])}" stroke-linecap="round"><title>${fmt(l.len)} m of cable, ${fmt(h.iLine[k])} A, ${fmt(h.loadLine[k] * 100)} % of its rating</title></line>`).join('');
      const dev: string[] = [];
      houses.forEach((hs, k) => {
        const b = hs.bus, items: string[] = [];
        if (has('pv', k, st.c.pv)) items.push(C.pv); if (has('hp', k, st.c.hp)) items.push(C.hp); if (has('ev', k, st.c.ev)) items.push(C.ev);
        items.forEach((c, j) => dev.push(`<rect x="${X(b) + 5 + j * 5}" y="${Y(b) - 9}" width="4" height="4" fill="${c}"/>`));
      });
      const buses = lv.buses.map((b) => b.id === lv.trafo.lv ? '' : `<circle cx="${X(b.id)}" cy="${Y(b.id)}" r="3.6" fill="${vColor(h.v[b.id])}" stroke="#0d1520" stroke-width="0.8"><title>${b.name}: ${fmt(h.v[b.id] * 100, 1)} % of nominal, ${fmt(dist[b.id])} m from the transformer</title></circle>`).join('');
      const t = lv.trafo.lv;
      svg.innerHTML = `${lines}${buses}${dev.join('')}<rect x="${X(t) - 9}" y="${Y(t) - 9}" width="18" height="18" rx="3" fill="#1f2a38" stroke="${h.loadTr > 1 ? C.bad : '#9aa8b9'}" stroke-width="2"/><text x="${X(t)}" y="${Y(t) + 4}" class="tick" style="font-weight:600">T</text>
        <text x="${X(t)}" y="${Y(t) + 24}" class="tick">${fmt(h.loadTr * 100)} %</text>
        <line x1="${W - pad - 30 - 100 * sc}" x2="${W - pad - 30}" y1="${H - 12}" y2="${H - 12}" stroke="#9aa8b9" stroke-width="2"/><text x="${W - pad - 30 - 50 * sc}" y="${H - 18}" class="tick">100 m</text>`;
    }
    $('#sx-cap').textContent = `${String(st.c.hour).padStart(2, '0')}:00, ${st.c.day} day · ${fmt(h.pvKw)} kW PV · ${fmt(h.baseKw + h.hpKw + h.evKw)} kW demand`;
    $('#sx-ml').innerHTML = `<span><i style="background:${vColor(0.92)}"></i>low voltage</span><span><i style="background:${vColor(1.08)}"></i>high voltage</span><span><i style="background:${lColor(0.2)}"></i>lightly loaded cable</span><span><i style="background:${lColor(1)}"></i>full cable</span><span><i style="background:${C.pv}"></i>PV</span><span><i style="background:${C.hp}"></i>heat pump</span><span><i style="background:${C.ev}"></i>car</span>`;
    // voltage profile along the feeders
    const segs = lv.buses.filter((b) => parentOf(b.id) >= 0).map((b) => ({ x1: dist[parentOf(b.id)], y1: h.v[parentOf(b.id)] * 100, x2: dist[b.id], y2: h.v[b.id] * 100, color: FEED[Math.max(0, feeder[b.id]) % FEED.length] }));
    const vals = h.v.map((v) => v * 100), lo = Math.min(88, Math.floor(Math.min(...vals) - 1)), hi = Math.max(112, Math.ceil(Math.max(...vals) + 1));
    chart('#sx-c1', { xs: [], xmin: 0, xmax: Math.ceil(Math.max(...dist) / 100) * 100, ymin: lo, ymax: hi, ylabel: '% of nominal voltage', xticks: [0, 100, 200, 300, 400, 500].filter((v) => v <= Math.max(...dist) + 50).map((v) => [v, `${v} m`]), segs, dots: lv.buses.map((b) => ({ x: dist[b.id], y: h.v[b.id] * 100, color: FEED[Math.max(0, feeder[b.id]) % FEED.length] })), hl: [{ y: 110, color: C.lim, label: 'upper limit 110 %' }, { y: 90, color: C.lim, label: 'lower limit 90 %' }, { y: 100, color: '#4a5a6e', label: '' }] });
    legend('#sx-l1', Array.from({ length: FEEDERS }, (_, i) => [FEED[i], `Feeder ${i + 1}`] as [string, string]));
    markDays(); show('h', st.c.hour, `${String(st.c.hour).padStart(2, '0')}:00`); showShares(); showToggles();
    readouts(h, h.dimmed ? '<small>heat pumps and cars dimmed</small>' : '');
  }

  function drawDay() {
    const d = runDay(st.c), hrs = d.map((x) => x.h), s = dayStats(d), sn = st.c.bigTrafo ? 400 : lv.trafo.sn;
    const base = d.map((x) => x.baseKw), hp = d.map((x) => x.hpKw), ev = d.map((x) => x.evKw), pv = d.map((x) => -x.pvKw), net = d.map((x) => x.pTr);
    const top = Math.max(sn * 1.15, ...d.map((x) => x.baseKw + x.hpKw + x.evKw)) , bot = Math.min(-sn * 1.15, ...pv);
    chart('#sx-c1', { xs: hrs, xmin: 0, xmax: 24, ymin: bot, ymax: top, ylabel: 'kW', xticks: hourTicks,
      areas: [{ lo: hrs.map(() => 0), hi: base, color: C.base, step: true }, { lo: base, hi: base.map((v, i) => v + hp[i]), color: C.hp, step: true }, { lo: base.map((v, i) => v + hp[i]), hi: base.map((v, i) => v + hp[i] + ev[i]), color: C.ev, step: true }, { lo: hrs.map(() => 0), hi: pv, color: C.pv, step: true }],
      lines: [{ v: net, color: C.net, step: true }], hl: [{ y: sn, color: C.lim, label: `transformer rating ${sn} kVA` }, { y: -sn, color: C.lim, label: 'rating, reverse flow' }] });
    legend('#sx-l1', [[C.base, 'Households and businesses'], [C.hp, 'Heat pumps'], [C.ev, 'Cars'], [C.pv, 'PV (down)'], [C.net, 'Flow through the transformer']]);
    const vmin = d.map((x) => Math.min(...x.v) * 100), vmax = d.map((x) => Math.max(...x.v) * 100);
    const lo = Math.min(88, Math.floor(Math.min(...vmin) - 1)), hi = Math.max(112, Math.ceil(Math.max(...vmax) + 1));
    chart('#sx-c2', { xs: hrs, xmin: 0, xmax: 24, ymin: lo, ymax: hi, ylabel: '% of nominal voltage', xticks: hourTicks, areas: [{ lo: vmin, hi: vmax, color: '#5b9dff', op: 0.35, step: true }], lines: [{ v: vmax, color: C.bad, step: true, w: 1.6 }, { v: vmin, color: '#5b9dff', step: true, w: 1.6 }], hl: vLimits().map((l) => ({ ...l, y: l.y * 100 })) });
    legend('#sx-l2', [[C.bad, 'Highest voltage in the street'], ['#5b9dff', 'Lowest voltage in the street']]);
    markDays(); showShares(); showToggles();
    $('#sx-readouts').innerHTML = `
      <div class="${s.tr > 1 ? 'warn' : 'ok'}"><span>Peak transformer loading</span><b>${fmt(s.tr * 100)} %</b><small>${s.violHours} ${s.violHours === 1 ? 'hour' : 'hours'} outside a limit</small></div>
      <div class="${s.vmax > V_MAX || s.vmin < V_MIN || s.rise > RISE ? 'warn' : 'ok'}"><span>Voltage over the day</span><b>${fmt(s.vmin * 100, 1)} to ${fmt(s.vmax * 100, 1)} %</b><small>rise from PV up to ${fmt(s.rise * 100, 1)} %</small></div>
      <div><span>Energy through the transformer</span><b>${fmt(d.reduce((a, x) => a + Math.max(0, x.pTr), 0))} kWh in · ${fmt(-d.reduce((a, x) => a + Math.min(0, x.pTr), 0))} out</b><small>${st.c.dim ? `${s.dimmedHours} ${s.dimmedHours === 1 ? 'hour' : 'hours'} dimmed` : 'no dimming'}</small></div>`;
  }

  function drawHost() {
    const rows = hosting(st.c, st.tech), i = firstViolation(rows, st.tech, st.c), xs = rows.map((r) => r.s * 100);
    const cap = i < 0 ? 100 : i === 0 ? 0 : rows[i - 1].s * 100;
    const r = i >= 0 ? rows[i] : null;
    const why = !r ? 'no limit reached' : r.tr > 1 ? 'transformer overloaded' : r.line > 1 ? 'cable overloaded' : r.vmax > V_MAX ? 'voltage above 110 %' : r.vmin < V_MIN ? 'voltage below 90 %' : 'voltage rise above 3 %';
    const vl = i >= 0 ? { x: cap, color: C.ok, label: `hosting capacity ${fmt(cap)} %` } : undefined;
    const xt: [number, string][] = [0, 25, 50, 75, 100].map((v) => [v, `${v} %`]);
    const lmax = Math.max(120, ...rows.map((q) => Math.max(q.tr, q.line) * 100 + 10));
    chart('#sx-c1', { xs, xmin: 0, xmax: 100, ymin: 0, ymax: lmax, ylabel: '% of rating', xticks: xt, lines: [{ v: rows.map((q) => q.tr * 100), color: C.net }, { v: rows.map((q) => q.line * 100), color: C.ev }], hl: [{ y: 100, color: C.lim, label: 'rating' }], vl });
    legend('#sx-l1', [[C.net, 'Transformer, worst hour'], [C.ev, 'Fullest cable, worst hour']]);
    if (st.tech === 'pv') {
      const v = rows.map((q) => q.vmax * 100), rs = rows.map((q) => q.rise * 100);
      chart('#sx-c2', { xs, xmin: 0, xmax: 100, ymin: 0, ymax: Math.max(12, Math.ceil(Math.max(...v) - 100 + 2)), ylabel: '% above nominal / % rise', xticks: xt, lines: [{ v: v.map((x) => x - 100), color: C.bad }, { v: rs, color: C.rise }], hl: [{ y: 10, color: C.lim, label: 'EN 50160 limit, 110 %' }, ...(st.c.ront ? [] : [{ y: 3, color: C.rise, label: 'planning limit for rise, 3 %' }])], vl });
      legend('#sx-l2', [[C.bad, 'Highest voltage, above 100 %'], [C.rise, 'Voltage rise caused by PV']]);
    } else {
      const v = rows.map((q) => 100 - q.vmin * 100);
      chart('#sx-c2', { xs, xmin: 0, xmax: 100, ymin: 0, ymax: Math.max(12, Math.ceil(Math.max(...v) + 2)), ylabel: '% below nominal', xticks: xt, lines: [{ v, color: '#5b9dff' }], hl: [{ y: 10, color: C.lim, label: 'EN 50160 limit, 90 %' }], vl });
      legend('#sx-l2', [['#5b9dff', 'Lowest voltage, below 100 %']]);
    }
    host.querySelectorAll<HTMLButtonElement>('[data-tech]').forEach((b) => b.classList.toggle('active', b.dataset.tech === st.tech));
    showToggles();
    $('#sx-readouts').innerHTML = `
      <div class="${cap < 50 ? 'warn' : 'ok'}"><span>Hosting capacity</span><b>${fmt(cap)} % of houses</b><small>${st.tech === 'pv' ? `${fmt((cap / 100) * houses.length * st.c.kwp)} kWp` : `${fmt((cap / 100) * houses.length)} heat pumps and cars`}</small></div>
      <div><span>First limit</span><b>${why}</b><small>${r ? `at ${fmt(r.s * 100)} %` : ''}</small></div>`;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.sx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'map') drawMap(); else if (st.mode === 'day') drawDay(); else drawHost();
  }
  const ro = new ResizeObserver(() => render());
  ro.observe($('#sx-main'));
  render();
  return {
    applyPreset(name) { st = (LV_PRESETS[name] || ((s: LvState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
