// Chapter 3 simulator view: frequency curve, power contributions, frequency gauge and controls.
import { simulate, DEFAULTS, PRESETS, F0, type SimParams, type SimResult } from '../sim/frequency';
import { LEVELS } from '../content';

const COL = { f: '#dbe4ee', inertia: LEVELS.gen.color, load: '#9aa8b9', fcr: '#f0c94a', afrr: LEVELS.mv.color, ghost: '#5b9dff', loss: '#ff6b4a' };
const fmt = (x: number, d = 0) => x.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });

export interface FreqSim { applyPreset(name: string, play?: boolean): void; destroy(): void }

export function createFreqSim(host: HTMLElement): FreqSim {
  host.innerHTML = `
    <div class="fs">
      <div class="fs-top">
        <button class="btn primary" id="fs-play">Trip a power station</button>
        <button class="btn" id="fs-keep" title="Keep the current curve to compare with the next run">Keep as comparison</button>
        <button class="btn" id="fs-clear" hidden>Clear comparison</button>
        <div class="fs-readouts" id="fs-readouts"></div>
      </div>
      <div class="fs-main">
        <div class="fs-charts">
          <div class="fs-chart" id="fs-fchart"><svg></svg></div>
          <div class="fs-chart small" id="fs-pchart"><div class="fs-legend" id="fs-legend"></div><svg></svg></div>
        </div>
        <div class="fs-gauge"><svg viewBox="0 0 200 150" id="fs-gauge"></svg>
          <div class="fs-rpm"><span id="fs-rpm">3,000</span> rpm<br><small>two-pole generator</small></div>
        </div>
      </div>
      <div class="fs-controls">
        <label>Lost generation <output id="o-loss"></output><input type="range" id="c-loss" min="500" max="3000" step="100"></label>
        <label>Inverter share <output id="o-inv"></output><input type="range" id="c-inv" min="0" max="0.9" step="0.05"></label>
        <label>Inertia constant H <output id="o-h"></output><input type="range" id="c-h" min="2" max="8" step="0.5"></label>
        <div class="fs-toggles">
          <label class="switch"><input type="checkbox" id="c-fcr"><span>FCR</span></label>
          <label class="switch"><input type="checkbox" id="c-self"><span>Load self-regulation</span></label>
          <label class="switch"><input type="checkbox" id="c-afrr"><span>aFRR</span></label>
          <span class="seg" role="group" aria-label="Time window"><button data-t="60">1 min</button><button data-t="600">10 min</button></span>
          <button class="btn small" id="fs-reset">Defaults</button>
        </div>
      </div>
      <p class="fs-note">Teaching model: 300 GW demand, one lumped machine, FCR ramping to full output in 30 s, aFRR as an integral controller. The European rules are cited in the text; the system size is an assumption.</p>
    </div>`;

  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let params: SimParams = { ...DEFAULTS };
  let res: SimResult = simulate(params);
  let ghost: { f: Float64Array; t: Float64Array; label: string } | null = null;
  let cursor = 1; // fraction of the window shown
  let raf = 0;

  // ------------------------------------------------------------------ controls
  const ctl = {
    loss: $<HTMLInputElement>('#c-loss'), inv: $<HTMLInputElement>('#c-inv'), h: $<HTMLInputElement>('#c-h'),
    fcr: $<HTMLInputElement>('#c-fcr'), self: $<HTMLInputElement>('#c-self'), afrr: $<HTMLInputElement>('#c-afrr'),
  };
  function syncControls() {
    ctl.loss.value = String(params.lossMW); ctl.inv.value = String(params.invShare); ctl.h.value = String(params.H);
    ctl.fcr.checked = params.fcr; ctl.self.checked = params.selfReg; ctl.afrr.checked = params.afrr;
    $('#o-loss').textContent = `${fmt(params.lossMW)} MW`;
    $('#o-inv').textContent = `${Math.round(params.invShare * 100)} %`;
    $('#o-h').textContent = `${fmt(params.H, 1)} s`;
    host.querySelectorAll<HTMLButtonElement>('.seg button').forEach((b) => b.classList.toggle('active', +b.dataset.t! === params.T));
  }
  function readControls() {
    params = { ...params, lossMW: +ctl.loss.value, invShare: +ctl.inv.value, H: +ctl.h.value, fcr: ctl.fcr.checked, selfReg: ctl.self.checked, afrr: ctl.afrr.checked };
    if (params.afrr && params.T < 600) params.T = 600; // restoration needs minutes
    run(false);
  }
  for (const el of Object.values(ctl)) el.addEventListener('input', readControls);
  host.querySelectorAll<HTMLButtonElement>('.seg button').forEach((b) => b.addEventListener('click', () => { params.T = +b.dataset.t!; run(false); }));
  $('#fs-reset').addEventListener('click', () => { params = { ...DEFAULTS }; run(false); });
  $('#fs-play').addEventListener('click', () => run(true));
  $('#fs-keep').addEventListener('click', () => {
    ghost = { f: res.f.slice(), t: res.t.slice(), label: `${Math.round(params.invShare * 100)} % inverters, H ${fmt(params.H, 1)} s${params.fcr ? '' : ', no FCR'}` };
    ($('#fs-clear') as HTMLElement).hidden = false;
    draw();
  });
  $('#fs-clear').addEventListener('click', () => { ghost = null; ($('#fs-clear') as HTMLElement).hidden = true; draw(); });

  function run(animate: boolean) {
    syncControls();
    res = simulate(params);
    cancelAnimationFrame(raf);
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { cursor = 1; draw(); return; }
    const duration = params.T > 120 ? 15000 : 12000;
    const start = performance.now();
    const step = (now: number) => {
      cursor = Math.min(1, (now - start) / duration);
      draw();
      if (cursor < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------ drawing
  const fSvg = $<SVGSVGElement>('#fs-fchart svg');
  const pSvg = $<SVGSVGElement>('#fs-pchart svg');
  const gauge = $<SVGSVGElement>('#fs-gauge');

  function lastIndex() { return Math.max(1, Math.round(cursor * (res.t.length - 1))); }

  function axisX(W: number, L: number, R: number, H: number, B: number) {
    const ticks = params.T > 120 ? [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600] : [0, 10, 20, 30, 40, 50, 60];
    const x = (t: number) => L + (t / params.T) * (W - L - R);
    return ticks.map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="8" y2="${H - B}" class="grid"/><text x="${x(t)}" y="${H - B + 15}" class="tick">${params.T > 120 ? `${t / 60} min` : `${t} s`}</text>`).join('');
  }

  function drawF() {
    const W = fSvg.clientWidth, H = fSvg.clientHeight;
    if (!W || !H) return;
    const L = 58, R = 14, T = 10, B = 24;
    const lo = Math.min(49.75, res.nadir - 0.05, ghost ? Math.min(...ghost.f) - 0.05 : 50);
    const hi = 50.08;
    const x = (t: number) => L + (t / params.T) * (W - L - R);
    const y = (f: number) => T + ((hi - f) / (hi - lo)) * (H - T - B);
    const n = lastIndex();
    const path = (tt: Float64Array, ff: Float64Array, upto: number) => {
      let d = '';
      for (let i = 0; i <= upto && i < tt.length; i++) { if (tt[i] > params.T) break; d += (i ? 'L' : 'M') + x(tt[i]).toFixed(1) + ',' + y(ff[i]).toFixed(1); }
      return d;
    };
    const yTicks: number[] = [];
    const stepHz = hi - lo > 0.8 ? 0.2 : 0.1;
    for (let v = Math.ceil(lo / stepHz) * stepHz; v <= hi + 1e-9; v += stepHz) yTicks.push(+v.toFixed(2));
    const limit = (f: number, label: string, cls: string) => f > lo && f < hi
      ? `<line x1="${L}" x2="${W - R}" y1="${y(f)}" y2="${y(f)}" class="${cls}"/><text x="${W - R - 4}" y="${y(f) - 4}" class="lim-label" text-anchor="end">${label}</text>` : '';
    const tNow = res.t[n];
    const fNow = res.f[n];
    const rocofLen = Math.min(params.T * 0.12, 8);
    fSvg.innerHTML = `
      <rect x="${L}" y="${y(50.05)}" width="${W - L - R}" height="${y(49.95) - y(50.05)}" class="band-ok"/>
      ${axisX(W, L, R, H, B)}
      ${yTicks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${v.toFixed(2)}</text>`).join('')}
      <text x="${L + 6}" y="${y(50.05) + 12}" class="lim-label ok">standard range ±50 mHz</text>
      ${limit(49.8, 'steady-state limit, 200 mHz', 'lim')}
      ${limit(49.2, 'maximum instantaneous deviation, 800 mHz', 'lim hard')}
      <text x="14" y="${(H - B) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B) / 2})">Frequency (Hz)</text>
      ${ghost ? `<path d="${path(ghost.t, ghost.f, ghost.t.length)}" class="ghost"/><text x="${W - R - 4}" y="${H - B - 8}" class="ghost-label" text-anchor="end">comparison: ${ghost.label}</text>` : ''}
      <line x1="${x(0)}" y1="${y(F0)}" x2="${x(rocofLen)}" y2="${y(F0 + res.rocof0 * rocofLen)}" class="rocof"/>
      <path d="${path(res.t, res.f, n)}" class="fline"/>
      ${cursor >= 1 || tNow >= res.tNadir ? `<circle cx="${x(res.tNadir)}" cy="${y(res.nadir)}" r="5" class="nadir"/><text x="${x(res.tNadir) + 8}" y="${y(res.nadir) + 16}" class="nadir-label">nadir ${res.nadir.toFixed(3)} Hz</text>` : ''}
      ${cursor < 1 ? `<circle cx="${x(tNow)}" cy="${y(fNow)}" r="4" class="head"/>` : ''}`;
  }

  function drawP() {
    const W = pSvg.clientWidth, H = pSvg.clientHeight;
    if (!W || !H) return;
    const L = 58, R = 14, T = 30, B = 24;
    const series = [
      { k: 'inertia', label: 'Inertia', col: COL.inertia, on: true },
      { k: 'load', label: 'Load self-regulation', col: COL.load, on: params.selfReg },
      { k: 'fcr', label: 'FCR', col: COL.fcr, on: params.fcr },
      { k: 'afrr', label: 'aFRR', col: COL.afrr, on: params.afrr },
    ] as const;
    let lo = 0, hi = params.lossMW * 1.08;
    for (const s of series) if (s.on) for (const v of res[s.k]) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    lo = Math.min(lo, -params.lossMW * 0.1);
    const x = (t: number) => L + (t / params.T) * (W - L - R);
    const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    const n = lastIndex();
    const path = (arr: Float64Array) => { let d = ''; for (let i = 0; i <= n; i++) d += (i ? 'L' : 'M') + x(res.t[i]).toFixed(1) + ',' + y(arr[i]).toFixed(1); return d; };
    const step = hi - lo > 3000 ? 1000 : 500;
    const yt: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v);
    pSvg.innerHTML = `
      ${axisX(W, L, R, H, B)}
      ${yt.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${fmt(v || 0)}</text>`).join('')}
      <line x1="${L}" x2="${W - R}" y1="${y(params.lossMW)}" y2="${y(params.lossMW)}" class="loss-line"/>
      <text x="14" y="${(H - B) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B) / 2})">MW</text>
      ${series.filter((s) => s.on).map((s) => `<path d="${path(res[s.k])}" stroke="${s.col}" class="pline"/>`).join('')}
`;
    $('#fs-legend').innerHTML = [{ label: 'Lost generation', col: COL.loss, on: true }, ...series].filter((x) => x.on).map((x) => `<span><i style="background:${x.col}"></i>${x.label}</span>`).join('');
  }

  function drawGauge() {
    const n = lastIndex();
    const f = cursor < 1 ? res.f[n] : res.f[res.f.length - 1];
    const fmin = 49, fmax = 50.2;
    const ang = (v: number) => Math.PI * (1 - (clamp(v, fmin, fmax) - fmin) / (fmax - fmin));
    const cx = 100, cy = 110, r = 80;
    const pt = (v: number, rr: number) => [cx + rr * Math.cos(ang(v)), cy - rr * Math.sin(ang(v))];
    const arc = (a: number, b: number, cls: string) => { const [x1, y1] = pt(a, r); const [x2, y2] = pt(b, r); return `<path d="M${x1},${y1} A${r},${r} 0 0 1 ${x2},${y2}" class="${cls}"/>`; };
    const ticks = [49, 49.2, 49.4, 49.6, 49.8, 50, 50.2].map((v) => { const [a, b] = pt(v, r - 8); const [c, d] = pt(v, r + 2); const [tx, ty] = pt(v, r - 22); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="g-tick"/><text x="${tx}" y="${ty + 4}" class="g-label">${v.toFixed(1)}</text>`; }).join('');
    const [nx, ny] = pt(f, r - 6);
    gauge.innerHTML = `${arc(fmin, 49.2, 'g-arc hard')}${arc(49.2, 49.8, 'g-arc warn')}${arc(49.8, 49.95, 'g-arc mid')}${arc(49.95, 50.05, 'g-arc ok')}${arc(50.05, fmax, 'g-arc mid')}
      ${ticks}<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" class="g-needle"/><circle cx="${cx}" cy="${cy}" r="6" class="g-hub"/>
      <text x="${cx}" y="${cy + 30}" class="g-value">${f.toFixed(3)} Hz</text>`;
    $('#fs-rpm').textContent = fmt(60 * f);
  }

  function drawReadouts() {
    const ok = (v: boolean) => (v ? 'ok' : 'warn');
    const settle = params.afrr ? res.fEnd : res.fQuasi;
    $('#fs-readouts').innerHTML = `
      <div><span>Initial RoCoF</span><b>${res.rocof0.toFixed(3)} Hz/s</b></div>
      <div class="${ok(F0 - res.nadir <= 0.8)}"><span>Nadir</span><b>${res.nadir.toFixed(3)} Hz</b><small>after ${res.tNadir.toFixed(0)} s</small></div>
      <div class="${ok(Number.isFinite(settle) && F0 - settle <= 0.2)}"><span>Settles at</span><b>${Number.isFinite(settle) ? settle.toFixed(3) + ' Hz' : 'no control'}</b></div>
      <div><span>Kinetic energy</span><b>${fmt(res.kineticMWs / 1000)} GW s</b><small>${fmt(res.kineticMWs / 3600)} MWh</small></div>`;
  }

  function draw() { drawF(); drawP(); drawGauge(); drawReadouts(); }

  const ro = new ResizeObserver(() => draw());
  ro.observe($('#fs-fchart')); ro.observe($('#fs-pchart'));
  run(false);

  return {
    applyPreset(name, play = true) {
      params = { ...DEFAULTS, ...(PRESETS[name] || {}) };
      run(play);
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); },
  };
}

function clamp(x: number, a: number, b: number) { return Math.max(a, Math.min(b, x)); }
