// Chapter 6 line explorer: a clickable 380 kV tower, the thermal rating and sag of a conductor, cable versus line.
import {
  CONDUCTOR, LINE_DEFAULTS, LINE_PRESETS, SPAN, T_MAX, TYPES, WEATHER_DEFAULTS, ampacity, chargingPerKm, conductorTemp,
  heat, jouleHeat, sag, usable, type LineMode, type LineState,
} from '../sim/lines';
import { LEVELS } from '../content';
import type { Stage } from './sectionChapter';

const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const COL = { line: LEVELS.ehv.color, cable: '#5b9dff', dc: '#4cc38a', temp: '#ff8a5c', ref: '#7d8ca0', joule: '#ff6b4a', sun: '#f5b131', conv: '#5b9dff', rad: '#b48cf2' };
const STD_RATING = 645; // A per sub-conductor, i_nom of the PyPSA type divided by four

const PARTS: Record<string, { name: string; de: string; text: string }> = {
  earthwire: { name: 'Earth wire', de: 'Erdseil', text: 'The wire at the very top carries no load current. It shields the phase conductors from lightning strikes and connects the towers to earth. Most earth wires today contain optical fibres, which carry the grid operator\'s own communication and protection signals.' },
  crossarms: { name: 'Crossarms', de: 'Traversen', text: 'Steel arms that hold the phases apart. This tower shape, with a narrow upper arm and a wide lower arm, is the Danube tower (Donaumast), one of the most widespread tower types on the German 380 kV grid. It carries two circuits, one on each side.' },
  insulators: { name: 'Insulator strings', de: 'Isolatorketten', text: 'Chains of glass, porcelain or composite discs that hold the live conductors while keeping them electrically separate from the earthed tower. Their length grows with voltage, because the creepage path along the surface must be long enough to prevent flashover in rain and dirt.' },
  bundle: { name: 'Bundle conductor', de: 'Bündelleiter', text: 'Each phase is not one wire but four, held apart by spacers. To the electric field the bundle looks like one fat conductor, which lowers the field at the surface (less corona, less noise and loss) and lowers the line\'s reactance. Four wires also share the current and the heat.' },
  circuit: { name: 'Two circuits', de: 'Zwei Stromkreise', text: 'Three phases form one circuit. This tower carries six phases, two independent circuits, one per side. If one circuit fails, the other keeps running: N-1 on a single row of towers. Grid maps count circuits, not towers.' },
  body: { name: 'Lattice tower', de: 'Gittermast', text: 'A lattice of steel angles bolted together: light, strong against wind and ice loads, easy to transport in pieces. Suspension towers carry the weight of the conductors; tension towers, stronger and spaced further apart, take the pull of the conductors at angles and line ends.' },
  foundation: { name: 'Foundations', de: 'Fundamente', text: 'Each leg sits on its own concrete foundation, designed against the uplift and overturning forces of wind on tower and conductors.' },
  corridor: { name: 'Right of way', de: 'Schutzstreifen', text: 'Below and beside the line a corridor is kept free of tall trees and limits buildings, so that the conductors keep their safety distances even when they sag on a hot day or swing in the wind.' },
};

export function createLineExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="lx">
      <div class="fs-top">
        <span class="seg lx-modes" role="group" aria-label="View"><button data-mode="tower">Tower</button><button data-mode="thermal">Heat and sag</button><button data-mode="cable">Cable or line</button></span>
        <div class="fs-readouts" id="lx-readouts"></div>
      </div>
      <div class="lx-main" id="lx-main"></div>
      <div class="lx-controls" id="lx-controls"></div>
      <p class="fs-note" id="lx-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: LineState = structuredClone(LINE_DEFAULTS);
  let built: LineMode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.lx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as LineMode; render(); }));

  function build() {
    built = st.mode;
    const main = $('#lx-main'), ctl = $('#lx-controls'), note = $('#lx-note');
    if (st.mode === 'tower') {
      main.className = 'lx-main tower';
      main.innerHTML = `<div class="lx-tower"><svg viewBox="0 0 600 560" id="lx-svg" role="img" aria-label="A 380 kV Danube tower with two circuits"></svg></div><div class="lx-part" id="lx-part"></div>`;
      ctl.innerHTML = `<div class="lx-chips">${Object.entries(PARTS).map(([k, p]) => `<button class="chip" data-part="${k}">${p.name}</button>`).join('')}</div>`;
      ctl.querySelectorAll<HTMLButtonElement>('[data-part]').forEach((b) => b.addEventListener('click', () => { st.part = b.dataset.part!; render(); }));
      note.textContent = 'Schematic Danube tower, not to scale. Click a part of the tower or a chip below.';
    } else if (st.mode === 'thermal') {
      main.className = 'lx-main thermal';
      main.innerHTML = `<div class="fs-chart" id="lx-c1"><div class="fs-legend" id="lx-l1"></div><svg></svg></div>
        <div class="lx-row"><div class="fs-chart small" id="lx-c2"><div class="fs-legend" id="lx-l2"></div><svg></svg></div><div class="fs-chart small" id="lx-c3"><div class="fs-legend" id="lx-l3"></div><svg></svg></div></div>`;
      ctl.innerHTML = `
        <label>Current per wire <output id="o-i"></output><input type="range" id="c-i" min="0" max="1600" step="10"></label>
        <label>Air temperature <output id="o-ta"></output><input type="range" id="c-ta" min="-10" max="40" step="1"></label>
        <label>Wind across the line <output id="o-w"></output><input type="range" id="c-w" min="0" max="10" step="0.1"></label>
        <label>Sunshine <output id="o-s"></output><input type="range" id="c-s" min="0" max="1000" step="50"></label>
        <button class="btn small" id="lx-reset">Standard conditions</button>`;
      const bind = (id: string, f: (v: number) => void) => $<HTMLInputElement>(id).addEventListener('input', (e) => { f(+(e.target as HTMLInputElement).value); render(); });
      bind('#c-i', (v) => (st.I = v)); bind('#c-ta', (v) => (st.w.Ta = v)); bind('#c-w', (v) => (st.w.wind = v)); bind('#c-s', (v) => (st.w.sun = v));
      $('#lx-reset').addEventListener('click', () => { st.w = { ...WEATHER_DEFAULTS }; render(); });
      note.textContent = `One wire of the ${CONDUCTOR.name} 4-bundle used by PyPSA-Eur for all 380 kV lines. Heat balance after IEEE 738 as implemented in atlite, wind across the line, sun square to the wire. Sag of a ${SPAN.L} m span from thermal expansion only.`;
    } else {
      main.className = 'lx-main cable';
      main.innerHTML = `<div class="fs-chart" id="lx-c1"><div class="fs-legend" id="lx-l1"></div><svg></svg></div><div class="lx-compare" id="lx-compare"></div>`;
      ctl.innerHTML = `<div class="fs-toggles"><label class="switch"><input type="checkbox" id="c-both"><span>Compensate at both ends</span></label></div>`;
      $<HTMLInputElement>('#c-both').addEventListener('change', (e) => { st.bothEnds = (e.target as HTMLInputElement).checked; render(); });
      note.textContent = 'Line types from the PyPSA library at 110 kV. Usable share = active current left within the thermal limit after the charging current, which grows with length.';
    }
  }

  // ------------------------------------------------------------------ tower
  function drawTower() {
    const sel = st.part;
    const cls = (k: string) => `lx-p${sel === k ? ' sel' : ''}${sel && sel !== k ? ' dim' : ''}`;
    const G = 520;
    const legs = `M250,${G} L287,130 L313,130 L350,${G} M268,${G - 80} L332,${G - 80} M276,${G - 190} L324,${G - 190} M281,250 L319,250
      M250,${G} L324,${G - 190} M350,${G} L276,${G - 190} M276,${G - 190} L319,250 M324,${G - 190} L281,250 M287,130 L300,60 L313,130`;
    const bundle = (x: number, y: number) => `<g class="${cls('bundle')}" data-p="bundle"><rect x="${x - 8}" y="${y - 8}" width="16" height="16" class="lx-spacer"/>${[[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="3.2" class="lx-wire"/>`).join('')}</g>`;
    const ins = (x: number, y0: number, y1: number) => `<g class="${cls('insulators')}" data-p="insulators"><line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" class="lx-ins-line"/>${Array.from({ length: 7 }, (_, i) => `<ellipse cx="${x}" cy="${y0 + 6 + i * ((y1 - y0 - 12) / 6)}" rx="7" ry="2.6" class="lx-disc"/>`).join('')}</g>`;
    const phases: [number, number, number][] = [[205, 150, 205], [395, 150, 205], [140, 250, 305], [220, 250, 305], [380, 250, 305], [460, 250, 305]];
    $('#lx-svg').innerHTML = `
      <g class="${cls('corridor')}" data-p="corridor"><rect x="70" y="${G}" width="460" height="22" class="lx-corridor"/><text x="300" y="${G + 16}" class="lx-t" text-anchor="middle">right of way</text></g>
      <line x1="20" y1="${G}" x2="580" y2="${G}" class="lx-ground"/>
      <g class="${cls('foundation')}" data-p="foundation"><rect x="240" y="${G - 4}" width="20" height="14" class="lx-found"/><rect x="340" y="${G - 4}" width="20" height="14" class="lx-found"/></g>
      <g class="${cls('body')}" data-p="body"><path d="${legs}" class="lx-steel"/></g>
      <g class="${cls('crossarms')}" data-p="crossarms"><path d="M195,150 L405,150 L313,140 L287,140 Z M130,250 L470,250 L319,238 L281,238 Z" class="lx-arm"/></g>
      <g class="${cls('earthwire')}" data-p="earthwire"><circle cx="300" cy="60" r="5" class="lx-ew"/><line x1="300" y1="60" x2="300" y2="48" class="lx-steel"/></g>
      ${phases.map(([x, y0, y1]) => ins(x, y0, y1 - 10) + bundle(x, y1)).join('')}
      <g class="${cls('circuit')}" data-p="circuit"><rect x="120" y="190" width="125" height="130" rx="10" class="lx-circ"/><rect x="355" y="190" width="125" height="130" rx="10" class="lx-circ"/>
        <text x="182" y="340" class="lx-t" text-anchor="middle">circuit 1</text><text x="418" y="340" class="lx-t" text-anchor="middle">circuit 2</text></g>
      <text x="560" y="${G - 6}" class="lx-t" text-anchor="end">ground</text>`;
    host.querySelectorAll<SVGGElement>('#lx-svg [data-p]').forEach((g) => g.addEventListener('click', () => { st.part = g.dataset.p!; render(); }));
    const p = sel ? PARTS[sel] : null;
    $('#lx-part').innerHTML = p ? `<h4>${p.name}</h4><div class="de">${p.de}</div><p>${p.text}</p>` : '<h4>A 380 kV Danube tower</h4><p>Two circuits of three phases each, every phase a bundle of four wires on an insulator string, an earth wire on top. Click any part.</p>';
    host.querySelectorAll<HTMLButtonElement>('.lx-chips .chip').forEach((b) => b.classList.toggle('active', b.dataset.part === sel));
    $('#lx-readouts').innerHTML = `<div><span>Phases</span><b>6</b><small>two circuits</small></div><div><span>Wires per phase</span><b>4</b><small>bundle</small></div><div><span>Wires on the tower</span><b>24 + 1</b><small>plus the earth wire</small></div>`;
  }

  // ------------------------------------------------------------------ thermal
  function frame(id: string) { const svg = $<SVGSVGElement>(`${id} svg`); const W = svg.clientWidth, H = svg.clientHeight; return W && H ? { svg, W, H } : null; }

  function drawThermal() {
    const w = st.w, Ts = conductorTemp(w, st.I), amp = ampacity(w), ref = ampacity(WEATHER_DEFAULTS);
    const f1 = frame('#lx-c1');
    if (f1) {
      const { svg, W, H } = f1, L = 50, R = 16, T = 30, B = 32, Imax = 1600, Tmax = 160;
      const x = (i: number) => L + (i / Imax) * (W - L - R);
      const y = (t: number) => T + ((Tmax - t) / (Tmax + 10)) * (H - T - B);
      const curve = (ww: typeof w) => { let d = ''; for (let i = 0; i <= Imax; i += 20) { const t = Math.min(Tmax + 5, conductorTemp(ww, i)); d += `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(t).toFixed(1)}`; } return d; };
      svg.innerHTML = `
        ${[0, 400, 800, 1200, 1600].map((i) => `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(i)}" y="${H - B + 15}" class="tick">${fmt(i)}</text>`).join('')}
        ${[0, 40, 80, 120, 160].map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${L - 6}" y="${y(t) + 4}" class="tick" style="text-anchor:end">${t}</text>`).join('')}
        <rect x="${L}" y="${T}" width="${W - L - R}" height="${y(T_MAX) - T}" fill="rgba(255,107,74,0.07)"/>
        <line x1="${L}" x2="${W - R}" y1="${y(T_MAX)}" y2="${y(T_MAX)}" class="lim hard"/><text x="${W - R - 4}" y="${y(T_MAX) - 5}" class="lim-label" text-anchor="end">design limit ${T_MAX} °C</text>
        <path d="${curve(WEATHER_DEFAULTS)}" stroke="${COL.ref}" stroke-width="1.5" stroke-dasharray="5 4" class="pline"/>
        <path d="${curve(w)}" stroke="${COL.temp}" stroke-width="2.6" class="pline"/>
        <line x1="${x(Math.min(amp, Imax))}" x2="${x(Math.min(amp, Imax))}" y1="${y(T_MAX)}" y2="${H - B}" stroke="${COL.temp}" stroke-dasharray="3 3"/>
        <line x1="${x(STD_RATING)}" x2="${x(STD_RATING)}" y1="${y(T_MAX)}" y2="${H - B}" stroke="${COL.ref}" stroke-dasharray="3 3"/>
        <circle cx="${x(st.I)}" cy="${y(Math.min(Tmax + 5, Ts))}" r="5.5" fill="${COL.temp}" stroke="#0b0f14" stroke-width="2"/>
        <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">Conductor temperature (°C)</text>
        <text x="${(L + W - R) / 2}" y="${H - 3}" class="axis-label">current per wire (A)</text>`;
      $('#lx-l1').innerHTML = [[COL.temp, 'Conductor temperature in this weather'], [COL.ref, 'standard conditions: 35 °C, 0.6 m/s wind, full sun']].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    }
    const f2 = frame('#lx-c2');
    if (f2) {
      const { svg, W, H } = f2, h = heat(w, Ts), qj = jouleHeat(st.I, Ts);
      const gains = [[qj, COL.joule, 'current'], [h.qs, COL.sun, 'sun']] as const, losses = [[h.qc, COL.conv, h.forced ? 'wind' : 'still air'], [h.qr, COL.rad, 'radiation']] as const;
      const total = Math.max(qj + h.qs, h.qc + h.qr, 1), L = 74, R = 14, bw = W - L - R;
      const bar = (y: number, items: readonly (readonly [number, string, string])[], label: string) => {
        let x0 = L, s = `<text x="${L - 8}" y="${y + 16}" class="tick" style="text-anchor:end">${label}</text>`;
        for (const [v, c, l] of items) { const wd = (v / total) * bw; s += `<rect x="${x0}" y="${y}" width="${Math.max(0, wd)}" height="24" fill="${c}" opacity="0.85"/>${wd > 48 ? `<text x="${x0 + 5}" y="${y + 16}" class="lx-bar-t">${l} ${fmt(v)}</text>` : ''}`; x0 += wd; }
        return s;
      };
      svg.innerHTML = bar(H / 2 - 30, gains, 'heat in') + bar(H / 2 + 6, losses, 'heat out') + `<text x="${L}" y="${H - 8}" class="lx-cap">W per metre of wire; in balance at ${fmt(Ts)} °C</text>`;
      $('#lx-l2').innerHTML = '<span>Heat balance of one wire</span>';
    }
    const f3 = frame('#lx-c3');
    if (f3) {
      const { svg, W, H } = f3, Lm = 30, Rm = 14, top = SPAN.attach, hmax = top + 4;
      const x = (m: number) => Lm + (m / SPAN.L) * (W - Lm - Rm);
      const y = (h: number) => 28 + ((hmax - h) / hmax) * (H - 28 - 18);
      const path = (T: number) => { const s = sag(T); let d = ''; for (let m = 0; m <= SPAN.L; m += 5) { const u = m / SPAN.L; d += `${m ? 'L' : 'M'}${x(m).toFixed(1)},${y(top - 4 * s * u * (1 - u)).toFixed(1)}`; } return d; };
      const sNow = sag(Ts), low = top - sNow;
      svg.innerHTML = `
        <line x1="${x(0)}" x2="${x(0)}" y1="${y(0)}" y2="${y(top + 3)}" class="lx-steel"/><line x1="${x(SPAN.L)}" x2="${x(SPAN.L)}" y1="${y(0)}" y2="${y(top + 3)}" class="lx-steel"/>
        <line x1="${Lm - 10}" x2="${W - Rm + 6}" y1="${y(0)}" y2="${y(0)}" class="lx-ground"/>
        <line x1="${x(0)}" x2="${x(SPAN.L)}" y1="${y(SPAN.clearance)}" y2="${y(SPAN.clearance)}" class="lim"/>
        <text x="${x(SPAN.L) - 4}" y="${y(SPAN.clearance) + 14}" class="lim-label" text-anchor="end">minimum clearance (assumed)</text>
        <path d="${path(10)}" stroke="${COL.ref}" stroke-width="1.4" stroke-dasharray="5 4" class="pline"/>
        <path d="${path(Ts)}" stroke="${COL.temp}" stroke-width="2.6" class="pline"/>
        <text x="${x(SPAN.L / 2)}" y="${y(low) + 16}" class="ge-mark" text-anchor="middle">${fmt(low, 1)} m above ground</text>`;
      $('#lx-l3').innerHTML = [[COL.temp, `Sag at ${fmt(Ts)} °C`], [COL.ref, 'at 10 °C']].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    }
    $('#o-i').textContent = `${fmt(st.I)} A`; $('#o-ta').textContent = `${fmt(w.Ta)} °C`; $('#o-w').textContent = `${fmt(w.wind, 1)} m/s`; $('#o-s').textContent = `${fmt(w.sun)} W/m²`;
    $<HTMLInputElement>('#c-i').value = String(st.I); $<HTMLInputElement>('#c-ta').value = String(w.Ta); $<HTMLInputElement>('#c-w').value = String(w.wind); $<HTMLInputElement>('#c-s').value = String(w.sun);
    const mva = (i: number) => (Math.sqrt(3) * 380e3 * CONDUCTOR.bundle * i) / 1e6;
    $('#lx-readouts').innerHTML = `
      <div class="${Ts > T_MAX ? 'warn' : 'ok'}"><span>Conductor</span><b>${fmt(Ts)} °C</b><small>${Ts > T_MAX ? 'too hot' : 'within limit'}</small></div>
      <div><span>Rating in this weather</span><b>${fmt(amp)} A</b><small>${fmt(mva(amp))} MVA per circuit</small></div>
      <div><span>Compared with standard</span><b>${fmt((100 * amp) / ref)} %</b><small>standard ${fmt(ref)} A</small></div>
      <div><span>Sag</span><b>${fmt(sag(Ts), 1)} m</b><small>${SPAN.L} m span</small></div>`;
  }

  // ------------------------------------------------------------------ cable
  function drawCable() {
    const f1 = frame('#lx-c1');
    const kmMax = 400;
    if (f1) {
      const { svg, W, H } = f1, L = 50, R = 16, T = 30, B = 32;
      const x = (k: number) => L + (k / kmMax) * (W - L - R);
      const y = (u: number) => T + (1.05 - u) / 1.05 * (H - T - B);
      const curve = (t: typeof TYPES.line110) => { let d = ''; for (let k = 0; k <= kmMax; k += 2) d += `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(usable(t, k, st.bothEnds)).toFixed(1)}`; return d; };
      const crit = TYPES.cable110.iNom / chargingPerKm(TYPES.cable110) / (st.bothEnds ? 0.5 : 1);
      svg.innerHTML = `
        ${[0, 100, 200, 300, 400].map((k) => `<line x1="${x(k)}" x2="${x(k)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(k)}" y="${H - B + 15}" class="tick">${k}</text>`).join('')}
        ${[0, 0.25, 0.5, 0.75, 1].map((u) => `<line x1="${L}" x2="${W - R}" y1="${y(u)}" y2="${y(u)}" class="grid"/><text x="${L - 6}" y="${y(u) + 4}" class="tick" style="text-anchor:end">${fmt(u * 100)}</text>`).join('')}
        <path d="M${x(0)},${y(1)} L${x(kmMax)},${y(1)}" stroke="${COL.dc}" stroke-width="2" stroke-dasharray="7 4" class="pline"/>
        <path d="${curve(TYPES.line110)}" stroke="${COL.line}" stroke-width="2.6" class="pline"/>
        <path d="${curve(TYPES.cable110)}" stroke="${COL.cable}" stroke-width="2.6" class="pline"/>
        ${crit <= kmMax ? `<circle cx="${x(crit)}" cy="${y(0)}" r="5" fill="${COL.cable}"/><text x="${x(crit) - 6}" y="${y(0) - 10}" class="ge-mark" text-anchor="end">critical length ${fmt(crit)} km</text>` : ''}
        <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">usable share of the thermal limit (%)</text>
        <text x="${(L + W - R) / 2}" y="${H - 3}" class="axis-label">length (km)</text>`;
      $('#lx-l1').innerHTML = [[COL.line, '110 kV overhead line'], [COL.cable, '110 kV AC cable'], [COL.dc, 'DC cable: no charging current']].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    }
    $<HTMLInputElement>('#c-both').checked = st.bothEnds;
    const row = (t: typeof TYPES.line110) => `<tr><td>${t.name}</td><td>${fmt(t.c * 1e9)} nF/km</td><td>${fmt(chargingPerKm(t), 2)} A/km</td><td>${fmt(t.iNom)} A</td></tr>`;
    $('#lx-compare').innerHTML = `<table class="lx-table"><thead><tr><th>Type (PyPSA library)</th><th>Capacitance</th><th>Charging current</th><th>Thermal limit</th></tr></thead><tbody>${row(TYPES.line110)}${row(TYPES.cable110)}</tbody></table>`;
    const ratio = chargingPerKm(TYPES.cable110) / chargingPerKm(TYPES.line110);
    $('#lx-readouts').innerHTML = `
      <div><span>Cable vs line capacitance</span><b>${fmt(ratio)} ×</b></div>
      <div><span>Cable usable at 100 km</span><b>${fmt(100 * usable(TYPES.cable110, 100, st.bothEnds))} %</b></div>
      <div><span>Line usable at 100 km</span><b>${fmt(100 * usable(TYPES.line110, 100, st.bothEnds))} %</b></div>`;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.lx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'tower') drawTower(); else if (st.mode === 'thermal') drawThermal(); else drawCable();
  }
  const ro = new ResizeObserver(() => { if (st.mode !== 'tower') render(); });
  ro.observe($('#lx-main'));
  render();
  return {
    applyPreset(name) { st = (LINE_PRESETS[name] || ((s: LineState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
