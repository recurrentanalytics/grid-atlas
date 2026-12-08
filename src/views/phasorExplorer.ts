// Chapter 2 phasor explorer: rotating phasors, the waves they draw, instantaneous power and the power triangle.
import { AC_DEFAULTS, AC_PRESETS, F, I_MAX, V_PH, angles, instant, nPhases, totals, type AcParams } from '../sim/ac';
import type { Stage } from './sectionChapter';

const COL = { v: '#f5b131', i: '#2fc4b2', p: '#ff8a5c', neg: '#5b9dff', N: '#5b9dff', P: '#f5b131', Q: '#b48cf2', S: '#dbe4ee' };
const PH = ['#f5b131', '#2fc4b2', '#b48cf2']; // L1, L2, L3
const SLOW = 100; // one 20 ms cycle takes 2 s on screen
const WINDOW = 2 / F; // two cycles in the wave charts
const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const kfmt = (w: number) => `${fmt(w / 1000, 2)}`;

export function createPhasorExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="pe">
      <div class="fs-top">
        <button class="btn primary" id="pe-play">Pause</button>
        <span class="pe-slow">slowed down ${SLOW}&times;</span>
        <div class="fs-readouts" id="pe-readouts"></div>
      </div>
      <div class="pe-main">
        <div class="pe-left">
          <div class="pe-box" id="pe-phasor"><div class="pe-cap">Phasors <small>tip height = value now</small></div><svg viewBox="-110 -110 220 220"></svg></div>
          <div class="pe-box" id="pe-tri"><div class="pe-cap">Power triangle</div><svg></svg></div>
        </div>
        <div class="fs-charts">
          <div class="fs-chart" id="pe-wave"><div class="fs-legend" id="pe-wlegend"></div><svg></svg></div>
          <div class="fs-chart small" id="pe-power"><div class="fs-legend" id="pe-plegend"></div><svg></svg></div>
        </div>
      </div>
      <div class="pe-controls">
        <div class="pe-mode"><span class="seg" role="group" aria-label="System"><button data-three="0">Single phase</button><button data-three="1">Three-phase</button></span>
          <button class="btn small" id="pe-reset">Defaults</button></div>
        <label class="pe-phi">Phase angle <output id="o-phi"></output>
          <input type="range" id="c-phi" min="-90" max="90" step="1">
          <span class="pe-scale"><span>leading (capacitor)</span><span>in step (resistor)</span><span>lagging (coil)</span></span></label>
        <div class="pe-currents" id="pe-currents"></div>
      </div>
      <p class="fs-note">Teaching model: an ideal 230 V, 50 Hz supply per phase and loads set by their current and a common phase angle. Values are RMS unless marked as peak.</p>
    </div>`;

  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let params: AcParams = structuredClone(AC_DEFAULTS);
  let t = 0.004; // seconds of model time; starts a fifth of a cycle in, so the arrows are visible
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = 0;
  let raf = 0;

  // ------------------------------------------------------------------ controls
  const phi = $<HTMLInputElement>('#c-phi');
  function buildCurrents() {
    const n = nPhases(params);
    $('#pe-currents').innerHTML = Array.from({ length: n }, (_, k) => `
      <label>${n === 1 ? 'Load current' : `Current L${k + 1}`} <output id="o-i${k}"></output>
        <input type="range" id="c-i${k}" min="0" max="${I_MAX}" step="0.5" style="accent-color:${n === 1 ? 'var(--accent)' : PH[k]}"></label>`).join('');
    host.querySelectorAll<HTMLInputElement>('#pe-currents input').forEach((el, k) => el.addEventListener('input', () => {
      params.I[k] = +el.value;
      if (!params.three) params.I = [params.I[0], params.I[0], params.I[0]];
      changed();
    }));
  }
  function syncControls() {
    phi.value = String(Math.round(params.phiDeg));
    const pf = Math.cos((params.phiDeg * Math.PI) / 180);
    const a = Math.round(Math.abs(params.phiDeg));
    $('#o-phi').textContent = `${a}°${a ? (params.phiDeg > 0 ? ' lagging' : ' leading') : ''}, power factor ${fmt(pf, 2)}`;
    host.querySelectorAll<HTMLInputElement>('#pe-currents input').forEach((el, k) => {
      el.value = String(params.I[k]);
      $(`#o-i${k}`).textContent = `${fmt(params.I[k], 1)} A`;
    });
    host.querySelectorAll<HTMLButtonElement>('.pe-mode .seg button').forEach((b) => b.classList.toggle('active', (b.dataset.three === '1') === params.three));
    $('#pe-play').textContent = playing ? 'Pause' : 'Play';
  }
  phi.addEventListener('input', () => { params.phiDeg = +phi.value; changed(); });
  host.querySelectorAll<HTMLButtonElement>('.pe-mode .seg button').forEach((b) => b.addEventListener('click', () => {
    params.three = b.dataset.three === '1';
    if (!params.three) params.I = [params.I[0], params.I[0], params.I[0]];
    buildCurrents(); changed();
  }));
  $('#pe-reset').addEventListener('click', () => { params = structuredClone(AC_DEFAULTS); buildCurrents(); changed(); });
  $('#pe-play').addEventListener('click', () => { playing = !playing; syncControls(); if (playing) loop(); });

  // ------------------------------------------------------------------ drawing
  const phSvg = $<SVGSVGElement>('#pe-phasor svg');
  const triSvg = $<SVGSVGElement>('#pe-tri svg');
  const wSvg = $<SVGSVGElement>('#pe-wave svg');
  const pSvg = $<SVGSVGElement>('#pe-power svg');
  let wStatic = '', pStatic = '';
  let wGeom = { L: 0, R: 0, T: 0, B: 0, W: 0, H: 0, vMax: 1, iMax: 1 };
  let pGeom = { L: 0, R: 0, T: 0, B: 0, W: 0, H: 0, lo: 0, hi: 1 };

  const arrow = (x: number, y: number, col: string, w = 2.4, cls = '') => {
    const len = Math.hypot(x, y);
    if (len < 1) return '';
    const ux = x / len, uy = y / len, h = Math.min(9, len * 0.45);
    const bx = x - ux * h, by = y - uy * h;
    return `<g class="${cls}"><line x1="0" y1="0" x2="${bx}" y2="${by}" stroke="${col}" stroke-width="${w}"/>
      <path d="M${x},${y} L${bx - uy * h * 0.45},${by + ux * h * 0.45} L${bx + uy * h * 0.45},${by - ux * h * 0.45}Z" fill="${col}"/></g>`;
  };

  function drawPhasors() {
    const R = 92, n = nPhases(params);
    let out = `<circle r="${R}" class="pe-ring"/><line x1="-${R + 8}" x2="${R + 8}" y1="0" y2="0" class="pe-axis"/><line y1="-${R + 8}" y2="${R + 8}" x1="0" x2="0" class="pe-axis"/>`;
    let nx = 0, ny = 0;
    for (let k = 0; k < n; k++) {
      const a = angles(params, k, t);
      const vc = n === 1 ? COL.v : PH[k], ic = n === 1 ? COL.i : PH[k];
      const vx = R * Math.cos(a.v), vy = -R * Math.sin(a.v);
      const li = (R * 0.92 * params.I[k]) / I_MAX;
      const ix = li * Math.cos(a.i), iy = -li * Math.sin(a.i);
      nx += ix; ny += iy;
      out += arrow(vx, vy, vc, n === 1 ? 2.6 : 1.4, n === 1 ? '' : 'pe-faint');
      out += `<line x1="${vx}" y1="${vy}" x2="0" y2="${vy}" class="pe-proj" stroke="${vc}"/><circle cx="0" cy="${vy}" r="3" fill="${vc}"/>`;
      out += arrow(ix, iy, ic, 2.6);
      if (n === 1) out += `<line x1="${ix}" y1="${iy}" x2="0" y2="${iy}" class="pe-proj" stroke="${ic}"/><circle cx="0" cy="${iy}" r="3" fill="${ic}"/>`;
    }
    if (n === 1 && Math.abs(params.phiDeg) >= 3) {
      const a = angles(params, 0, t), r = 30;
      const sweep = params.phiDeg > 0 ? 1 : 0;
      out += `<path d="M${r * Math.cos(a.v)},${-r * Math.sin(a.v)} A${r},${r} 0 0 ${sweep} ${r * Math.cos(a.i)},${-r * Math.sin(a.i)}" class="pe-arc"/>`;
      const m = (a.v + a.i) / 2;
      out += `<text x="${(r + 11) * Math.cos(m)}" y="${-(r + 11) * Math.sin(m) + 4}" class="pe-phi-label">φ</text>`;
    }
    if (n === 3 && Math.hypot(nx, ny) > 1) out += arrow(nx, ny, COL.N, 3.2);
    phSvg.innerHTML = out;
  }

  function drawTriangle() {
    const W = triSvg.clientWidth, H = triSvg.clientHeight;
    if (!W || !H) return;
    triSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const tot = totals(params);
    const sRef = Math.max(tot.S, 0.3 * V_PH * I_MAX * nPhases(params));
    const x0 = 16, y0 = H / 2, sc = Math.min(W - 120, H / 2 - 10) / sRef;
    const px = x0 + tot.P * sc, qy = y0 - tot.Q * sc;
    const lab = (x: number, y: number, col: string, txt: string, anchor = 'start') => `<text x="${x}" y="${y}" fill="${col}" class="pe-tri-label" text-anchor="${anchor}">${txt}</text>`;
    const tag = (i: number, col: string, txt: string) => lab(W - 4, 14 + i * 16, col, txt, 'end');
    triSvg.innerHTML = `<line x1="${x0}" x2="${W - 6}" y1="${y0}" y2="${y0}" class="pe-axis"/>
      <polygon points="${x0},${y0} ${px},${y0} ${px},${qy}" class="pe-tri-fill"/>
      <line x1="${x0}" y1="${y0}" x2="${px}" y2="${y0}" stroke="${COL.P}" stroke-width="3"/>
      <line x1="${px}" y1="${y0}" x2="${px}" y2="${qy}" stroke="${COL.Q}" stroke-width="3"/>
      <line x1="${x0}" y1="${y0}" x2="${px}" y2="${qy}" stroke="${COL.S}" stroke-width="2"/>
      ${tag(0, COL.P, `P ${kfmt(tot.P)} kW`)}${tag(1, COL.Q, `Q ${kfmt(tot.Q)} kvar`)}${tag(2, COL.S, `S ${kfmt(tot.S)} kVA`)}`;
  }

  function layoutWave() {
    const W = wSvg.clientWidth, H = wSvg.clientHeight;
    if (!W || !H) return false;
    const L = 46, R = 46, T = 28, B = 22;
    const vMax = 400, iMax = Math.SQRT2 * I_MAX * 1.08;
    wGeom = { L, R, T, B, W, H, vMax, iMax };
    const x = (s: number) => L + (s / WINDOW) * (W - L - R);
    const yv = (v: number) => T + ((vMax - v) / (2 * vMax)) * (H - T - B);
    const yi = (i: number) => T + ((iMax - i) / (2 * iMax)) * (H - T - B);
    const N = 240, n = nPhases(params);
    const series: { d: string; col: string; w: number; cls?: string }[] = [];
    const paths = Array.from({ length: 2 * n + 1 }, () => '');
    for (let s = 0; s <= N; s++) {
      const tt = (s / N) * WINDOW, val = instant(params, tt);
      for (let k = 0; k < n; k++) {
        paths[k] += (s ? 'L' : 'M') + x(tt).toFixed(1) + ',' + yv(val.v[k]).toFixed(1);
        paths[n + k] += (s ? 'L' : 'M') + x(tt).toFixed(1) + ',' + yi(val.i[k]).toFixed(1);
      }
      paths[2 * n] += (s ? 'L' : 'M') + x(tt).toFixed(1) + ',' + yi(val.iN).toFixed(1);
    }
    for (let k = 0; k < n; k++) series.push({ d: paths[k], col: n === 1 ? COL.v : PH[k], w: n === 1 ? 2.2 : 1.1, cls: n === 1 ? '' : 'pe-dash' });
    for (let k = 0; k < n; k++) series.push({ d: paths[n + k], col: n === 1 ? COL.i : PH[k], w: 2.2 });
    if (n === 3) series.push({ d: paths[2 * n], col: COL.N, w: 3 });
    const vt = [-400, -200, 0, 200, 400], it = [-20, -10, 0, 10, 20];
    const xt = W < 560 ? [0, 10, 20, 30, 40] : [0, 5, 10, 15, 20, 25, 30, 35, 40];
    wStatic = `
      ${xt.map((ms) => `<line x1="${x(ms / 1000)}" x2="${x(ms / 1000)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(ms / 1000)}" y="${H - B + 15}" class="tick">${ms} ms</text>`).join('')}
      ${vt.map((v) => `<line x1="${L}" x2="${W - R}" y1="${yv(v)}" y2="${yv(v)}" class="grid"/><text x="${L - 6}" y="${yv(v) + 4}" class="tick" text-anchor="end" fill="${COL.v}">${v}</text>`).join('')}
      ${it.map((i) => `<text x="${W - R + 6}" y="${yi(i) + 4}" class="tick" text-anchor="start">${i}</text>`).join('')}
      <line x1="${L}" x2="${W - R}" y1="${yv(Math.SQRT2 * V_PH)}" y2="${yv(Math.SQRT2 * V_PH)}" class="pe-peak"/>
      <line x1="${L}" x2="${W - R}" y1="${yv(V_PH)}" y2="${yv(V_PH)}" class="pe-rms"/>
      <text x="${W - R - 4}" y="${yv(Math.SQRT2 * V_PH) - 4}" class="pe-mark" text-anchor="end">peak 325 V</text>
      <text x="${W - R - 4}" y="${yv(V_PH) - 4}" class="pe-mark" text-anchor="end">RMS 230 V</text>
      <text x="12" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 12 ${(H - B + T) / 2})">Voltage (V)</text>
      <text x="${W - 10}" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(90 ${W - 10} ${(H - B + T) / 2})">Current (A)</text>
      ${series.map((s) => `<path d="${s.d}" stroke="${s.col}" stroke-width="${s.w}" class="pline ${s.cls || ''}"/>`).join('')}`;
    $('#pe-wlegend').innerHTML = (n === 1
      ? [{ c: COL.v, l: 'Voltage v(t)' }, { c: COL.i, l: 'Current i(t)' }]
      : [{ c: PH[0], l: 'L1' }, { c: PH[1], l: 'L2' }, { c: PH[2], l: 'L3' }, { c: COL.N, l: 'Neutral current' }]
    ).map((s) => `<span><i style="background:${s.c}"></i>${s.l}</span>`).join('') + (n === 3 ? '<span class="pe-hint">dashed: voltages, solid: currents</span>' : '');
    return true;
  }

  function layoutPower() {
    const W = pSvg.clientWidth, H = pSvg.clientHeight;
    if (!W || !H) return false;
    const L = 46, R = 46, T = 28, B = 22, n = nPhases(params);
    const N = 240;
    const vals: { tt: number; p: number[]; tot: number }[] = [];
    for (let s = 0; s <= N; s++) { const tt = (s / N) * WINDOW, v = instant(params, tt); vals.push({ tt, p: v.p, tot: v.pTot }); }
    const peak = 2 * V_PH * I_MAX * n;
    const lo = -peak * (n === 1 ? 0.5 : 0.25), hi = peak * 1.02;
    pGeom = { L, R, T, B, W, H, lo, hi };
    const x = (s: number) => L + (s / WINDOW) * (W - L - R);
    const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    const tot = totals(params);
    const step = n === 1 ? 2000 : 5000;
    const yt: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v);
    const line = (f: (q: typeof vals[0]) => number) => vals.map((q, s) => (s ? 'L' : 'M') + x(q.tt).toFixed(1) + ',' + y(f(q)).toFixed(1)).join('');
    let curves = '';
    if (n === 1) {
      const d = line((q) => q.tot);
      const area = `${d}L${x(WINDOW)},${y(0)}L${x(0)},${y(0)}Z`;
      curves = `<clipPath id="pe-pos"><rect x="${L}" y="0" width="${W}" height="${y(0)}"/></clipPath><clipPath id="pe-neg"><rect x="${L}" y="${y(0)}" width="${W}" height="${H}"/></clipPath>
        <path d="${area}" fill="${COL.p}" opacity="0.22" clip-path="url(#pe-pos)"/><path d="${area}" fill="${COL.neg}" opacity="0.35" clip-path="url(#pe-neg)"/>
        <path d="${d}" stroke="${COL.p}" stroke-width="2.2" class="pline"/>`;
    } else {
      for (let k = 0; k < 3; k++) curves += `<path d="${line((q) => q.p[k])}" stroke="${PH[k]}" stroke-width="1.2" class="pline" opacity="0.8"/>`;
      curves += `<path d="${line((q) => q.tot)}" stroke="${COL.p}" stroke-width="3.2" class="pline"/>`;
    }
    pStatic = `
      ${(W < 560 ? [0, 10, 20, 30, 40] : [0, 5, 10, 15, 20, 25, 30, 35, 40]).map((ms) => `<line x1="${x(ms / 1000)}" x2="${x(ms / 1000)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(ms / 1000)}" y="${H - B + 15}" class="tick">${ms} ms</text>`).join('')}
      ${yt.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${fmt(v / 1000)}</text>`).join('')}
      <line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="pe-zero"/>
      ${curves}
      <line x1="${L}" x2="${W - R}" y1="${y(tot.P)}" y2="${y(tot.P)}" class="pe-mean"/>
      <text x="${W - R - 4}" y="${y(tot.P) - 5}" class="pe-mark" text-anchor="end">average = P = ${kfmt(tot.P)} kW</text>
      <text x="12" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 12 ${(H - B + T) / 2})">kW</text>`;
    $('#pe-plegend').innerHTML = (n === 1
      ? [{ c: COL.p, l: 'Power p(t) = v·i' }, { c: COL.neg, l: 'flowing back to the grid' }]
      : [{ c: PH[0], l: 'p L1' }, { c: PH[1], l: 'p L2' }, { c: PH[2], l: 'p L3' }, { c: COL.p, l: 'total' }]
    ).map((s) => `<span><i style="background:${s.c}"></i>${s.l}</span>`).join('');
    return true;
  }

  function drawCursor() {
    const tc = t % WINDOW, val = instant(params, tc), n = nPhases(params);
    {
      const { L, R, T, B, W, H, vMax, iMax } = wGeom;
      const x = L + (tc / WINDOW) * (W - L - R);
      const yv = (v: number) => T + ((vMax - v) / (2 * vMax)) * (H - T - B);
      const yi = (i: number) => T + ((iMax - i) / (2 * iMax)) * (H - T - B);
      let dots = '';
      for (let k = 0; k < n; k++) {
        if (n === 1) dots += `<circle cx="${x}" cy="${yv(val.v[k])}" r="4" fill="${COL.v}"/>`;
        dots += `<circle cx="${x}" cy="${yi(val.i[k])}" r="4" fill="${n === 1 ? COL.i : PH[k]}"/>`;
      }
      if (n === 3) dots += `<circle cx="${x}" cy="${yi(val.iN)}" r="4.5" fill="${COL.N}"/>`;
      wSvg.innerHTML = wStatic + `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" class="pe-cursor"/>${dots}`;
    }
    {
      const { L, R, T, B, W, H, lo, hi } = pGeom;
      const x = L + (tc / WINDOW) * (W - L - R);
      const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
      pSvg.innerHTML = pStatic + `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" class="pe-cursor"/><circle cx="${x}" cy="${y(val.pTot)}" r="4.5" fill="${COL.p}"/>`;
    }
  }

  function drawReadouts() {
    const tot = totals(params), three = params.three;
    const a = Math.round(Math.abs(params.phiDeg));
    $('#pe-readouts').innerHTML = `
      <div><span>${three ? 'Voltage, phase / line' : 'Voltage'}</span><b>${three ? '230 / 400 V' : '230 V'}</b><small>peak 325 V</small></div>
      <div><span>Phase angle</span><b>${a}°</b><small>${a ? (params.phiDeg > 0 ? 'current lags' : 'current leads') : 'in step'}, cos φ ${fmt(tot.pf, 2)}</small></div>
      <div><span>Active P</span><b style="color:${COL.P}">${kfmt(tot.P)} kW</b></div>
      <div><span>Reactive Q</span><b style="color:${COL.Q}">${kfmt(tot.Q)} kvar</b></div>
      <div><span>Apparent S</span><b>${kfmt(tot.S)} kVA</b></div>
      ${three ? `<div class="${tot.IN > 0.05 ? 'warn' : 'ok'}"><span>Neutral current</span><b style="color:${COL.N}">${fmt(tot.IN, 1)} A</b></div>` : ''}`;
  }

  function changed() {
    syncControls();
    const ok = layoutWave() && layoutPower();
    drawTriangle(); drawReadouts(); drawPhasors();
    if (ok) drawCursor();
  }

  function frame() { drawPhasors(); drawCursor(); }
  function loop() {
    cancelAnimationFrame(raf);
    last = performance.now();
    const step = (now: number) => {
      if (!playing) return;
      t += Math.min(0.1, (now - last) / 1000) / SLOW;
      last = now;
      if (t > 1000) t -= 1000; // whole number of cycles, keeps the phase
      frame();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  const ro = new ResizeObserver(() => changed());
  ro.observe($('#pe-wave')); ro.observe($('#pe-power')); ro.observe($('#pe-tri'));
  buildCurrents();
  changed();
  if (playing) loop();

  return {
    applyPreset(name) {
      params = { ...structuredClone(AC_DEFAULTS), ...structuredClone(AC_PRESETS[name] || {}) };
      buildCurrents();
      changed();
    },
    destroy() { playing = false; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
