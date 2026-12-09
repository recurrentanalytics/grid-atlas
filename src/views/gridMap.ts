// The real-grid map: the European transmission grid from the GridKit extract of the ENTSO-E map
// (via PyPSA-Eur), drawn on a canvas with pan and zoom, with layers for voltage, synchronous areas,
// a clustering in the style of PyPSA-Eur and the NEP projects. Data: src/data/gridmap.json,
// built by scripts/build-gridmap.py.
// Route: #/map[/<mode>[/<clusters>]]  with mode voltage | areas | clusters | nep
import gridUrl from '../data/gridmap.json?url';
import { content, loadReadHtml } from '../content';
import { depthControlHtml, wireDepth } from './reading';

export type Mode = 'voltage' | 'areas' | 'clusters' | 'nep';
const MODES: { id: Mode; label: string }[] = [
  { id: 'voltage', label: 'Voltage' },
  { id: 'areas', label: 'Synchronous areas' },
  { id: 'clusters', label: 'Model clusters' },
  { id: 'nep', label: 'Planned lines' },
];
const NS = [50, 100, 200, 400];

interface Raw {
  meta: { q: number; areas: string[]; countries: string[]; km: Record<string, number>; nLines: number; nSub: number };
  buses: [number, number, number, number, number, number, string][];
  lines: [number, number, number, number, number, number, number[], number][];
  links: [number, number, number, number, string, number[]][];
  clusters: Record<string, { centres: [number, number, string, number][]; busmap: number[]; insideKm: number; scopeKm: number }>;
  nep: { id: string; kind: 'AC' | 'DC'; a: string; b: string; year: number | null; status: string; v: number | null; p: number[] }[];
  land: number[][];
  iNom: Record<string, number>;
}
interface Line { b0: number; b1: number; v: number; n: number; km: number; ug: boolean; uc: boolean; cut: number; xy: Float32Array; box: [number, number, number, number] }
interface Data {
  raw: Raw; land: Float32Array[]; lines: Line[]; links: Line[];
  bx: Float32Array; by: Float32Array;
}

const AREA_COL = ['#8cc4ff', '#4cc38a', '#f0c94a', '#ff9f6b', '#ff6fae', '#9fe0c4', '#5b6878'];
const vCol = (v: number) => (v >= 500 ? '#ff5d8f' : v >= 380 ? '#ff8a5c' : v >= 220 ? '#4cc3a0' : '#7d8ca3');
const vLabel = (v: number) => (v >= 500 ? '500 kV and above' : v >= 380 ? '380 to 400 kV' : v >= 220 ? '220 to 330 kV' : 'below 220 kV');
const DC_COL = '#b48cf2';
const hue = (i: number) => `hsl(${(i * 137.508) % 360} 65% 62%)`;

let cache: Promise<Data> | null = null;
function load(): Promise<Data> {
  cache ??= fetch(gridUrl).then((r) => r.json()).then((raw: Raw) => {
    const q = raw.meta.q;
    const dec = (a: number[]) => {
      const out = new Float32Array(a.length);
      let x = 0, y = 0;
      for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out[i] = x / q; out[i + 1] = y / q; }
      return out;
    };
    const box = (xy: Float32Array): [number, number, number, number] => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < xy.length; i += 2) { x0 = Math.min(x0, xy[i]); x1 = Math.max(x1, xy[i]); y0 = Math.min(y0, xy[i + 1]); y1 = Math.max(y1, xy[i + 1]); }
      return [x0, y0, x1, y1];
    };
    const lines = raw.lines.map(([b0, b1, v, n, km, f, g, cut]) => { const xy = dec(g); return { b0, b1, v, n, km, ug: !!(f & 1), uc: !!(f & 2), cut: cut ?? 0, xy, box: box(xy) }; });
    const links = raw.links.map(([b0, b1, km, uc, , g]) => { const xy = dec(g); return { b0, b1, v: 0, n: 1, km, ug: false, uc: !!uc, cut: 0, xy, box: box(xy) }; });
    return {
      raw, land: raw.land.map(dec), lines, links,
      bx: Float32Array.from(raw.buses, (b) => b[0] / q), by: Float32Array.from(raw.buses, (b) => b[1] / q),
    };
  });
  return cache;
}

/** Thermal rating of a line as PyPSA-Eur would set it from its standard line type, in MVA. */
function rating(raw: Raw, v: number, n: number) {
  const t = v >= 750 ? 750 : v >= 380 ? 380 : v >= 300 ? 300 : 220;
  return Math.sqrt(3) * v * raw.iNom[String(t)] * n;
}
const fmt = (x: number, d = 0) => x.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });

export interface Tour { id: string; mode: Mode; n?: number; view: [number, number, number]; focus?: string; label?: string }
const tours = () => (content.mapTours ?? []) as Tour[];
export const tourById = (id: string) => tours().find((t) => t.id === id);

/** Forward Lambert azimuthal equal-area projection, centred on 10E 52N, as in scripts/build-gridmap.py. */
function project(lon: number, lat: number): [number, number] {
  const R = 6371, l0 = (10 * Math.PI) / 180, p0 = (52 * Math.PI) / 180, l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0)));
  return [R * k * Math.cos(p) * Math.sin(l - l0), R * k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0))];
}
/** Latitude of a projected point (inverse of the projection above). */
function latitude(x: number, y: number) {
  const R = 6371, p0 = (52 * Math.PI) / 180, rho = Math.hypot(x, y);
  if (rho < 1e-9) return 52;
  const c = 2 * Math.asin(rho / (2 * R));
  return (Math.asin(Math.cos(c) * Math.sin(p0) + (y * Math.sin(c) * Math.cos(p0)) / rho) * 180) / Math.PI;
}

export function renderGridMap(root: HTMLElement, parts: string[]) {
  root.className = 'map-page';
  const read = content.reads['map'];
  root.innerHTML = `
    <div class="ch-head"><div class="ch-title"><span class="ch-num">Map · the real grid</span><h1>${read?.title ?? 'The grid on a map'}</h1>${read?.subtitle ? `<p class="ch-sub">${read.subtitle}</p>` : ''}</div>
      <div class="map-head-links">${content.reads['geography'] ? '<a class="btn" href="#/geography">Read: the geography of the grid</a>' : ''}</div></div>
    <div class="map-mount"></div>
    ${read ? `<div class="map-read"><div class="map-depth">${depthControlHtml()}</div><article class="read-article prose map-article"></article></div>` : ''}`;
  if (read) {
    const a = root.querySelector('.map-article') as HTMLElement;
    wireDepth(root.querySelector('.map-read') as HTMLElement, a);
    loadReadHtml('map').then((h) => { a.innerHTML = h; }).catch(() => {});
  }
  const mode = MODES.find((m) => m.id === parts[0])?.id ?? 'voltage';
  return mountGridMap(root.querySelector('.map-mount') as HTMLElement, {
    mode, n: NS.includes(+parts[1]) ? +parts[1] : 100,
    onMode: (m, n) => history.replaceState(null, '', `#/map/${m}${m === 'clusters' ? `/${n}` : ''}`),
  });
}

export interface MapOpts { mode: Mode; n?: number; tour?: Tour; onMode?: (m: Mode, n: number) => void }

/** Mount the map (controls, legend, info panel and canvas) into a host element. */
export function mountGridMap(host: HTMLElement, opts: MapOpts) {
  let mode: Mode = opts.mode;
  let N = opts.tour?.n ?? opts.n ?? 100;
  const tour = opts.tour;
  host.innerHTML = `
    <div class="map-grid${tour ? ' embedded' : ''}">
      <aside class="map-side">
        <div class="seg map-modes" role="group" aria-label="What to show">${MODES.map((m) => `<button type="button" data-mode="${m.id}">${m.label}</button>`).join('')}</div>
        <div class="map-ncl" hidden><span>Clusters</span><div class="seg">${NS.map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div></div>
        ${tour?.focus ? `<label class="map-focus"><input type="checkbox" checked> Highlight: ${tour.label ?? 'the lines this text is about'}</label>` : ''}
        <div class="map-legend" aria-live="polite"></div>
        <div class="map-info" aria-live="polite"><p class="muted">Click a line, a substation or a cluster to read it. Drag to pan, scroll or pinch to zoom.</p></div>
      </aside>
      <div class="map-stage">
        <canvas class="map-canvas" role="img" aria-label="Map of the European transmission grid"></canvas>
        <div class="map-zoom"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&#8722;</button>${tour ? '<button type="button" data-z="tour">Back</button>' : ''}<button type="button" data-z="eu">Europe</button><button type="button" data-z="de">Germany</button></div>
        <p class="map-loading">Loading the grid&#8230;</p>
        <p class="map-credit">Grid: GridKit extract of the ENTSO-E map, March 2022, via PyPSA-Eur (CC-BY-4.0). Coastlines: Natural Earth.</p>
      </div>
    </div>`;
  const root = host;
  const canvas = root.querySelector('canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const stage = root.querySelector('.map-stage') as HTMLElement;
  const legend = root.querySelector('.map-legend') as HTMLElement;
  const info = root.querySelector('.map-info') as HTMLElement;
  const nBox = root.querySelector('.map-ncl') as HTMLElement;
  let data: Data | null = null;
  // view: centre in km (projected) and scale in px per km
  const view = { cx: 250, cy: 0, s: 0.25 };
  let W = 0, H = 0, dpr = 1;
  let sel: { kind: 'line' | 'link' | 'bus' | 'cluster' | 'nep'; i: number } | null = null;
  let agg: { a: number; b: number; s: number; n: number }[] = [];
  // tour highlight: a set of lines and links drawn bright over a dimmed map, and optionally a parallel
  let focusOn = !!tour?.focus;
  const fLines = new Set<number>(), fLinks = new Set<number>();
  let fCut: number | null = null, fCol = '#ffffff', fThin = false;
  function computeFocus() {
    if (!data || !tour?.focus) return;
    const raw = data.raw, C = raw.meta.countries, cOf = (b: number) => C[raw.buses[b][4]];
    const [kind, arg] = tour.focus.split(':');
    if (kind === 'border') {
      const pairs = new Set(arg.split(',').flatMap((p) => { const [a, b] = p.split('-'); return [`${a}-${b}`, `${b}-${a}`]; }));
      data.lines.forEach((l, i) => { if (!l.uc && pairs.has(`${cOf(l.b0)}-${cOf(l.b1)}`)) fLines.add(i); });
      data.links.forEach((l, i) => { if (pairs.has(`${cOf(l.b0)}-${cOf(l.b1)}`)) fLinks.add(i); });
    } else if (kind === 'cut') {
      fCut = +arg; fCol = '#f0c94a';
      data.lines.forEach((l, i) => {
        if (l.uc || l.v < 220 || cOf(l.b0) !== 'DE' || cOf(l.b1) !== 'DE') return;
        const a = latitude(data!.bx[l.b0], data!.by[l.b0]) - fCut!, b = latitude(data!.bx[l.b1], data!.by[l.b1]) - fCut!;
        if (a * b < 0) fLines.add(i);
      });
    } else if (kind === 'bridges') {
      const min = +(arg || 1); fCol = '#ff5d5d';
      data.lines.forEach((l, i) => { if (!l.uc && l.v >= 220 && l.cut >= min) fLines.add(i); });
    } else if (kind === 'double') {
      fCol = '#f0c94a'; fThin = true;
      data.lines.forEach((l, i) => { if (!l.uc && l.v >= 220 && l.n >= 2) fLines.add(i); });
    }
  }

  const sx = (x: number) => (x - view.cx) * view.s + W / 2;
  const sy = (y: number) => H / 2 - (y - view.cy) * view.s;
  const toData = (px: number, py: number) => [(px - W / 2) / view.s + view.cx, (H / 2 - py) / view.s + view.cy];

  function fit(which: 'eu' | 'de' | 'tour') {
    if (which === 'tour' && tour) { const [x, y] = project(tour.view[0], tour.view[1]); view.cx = x; view.cy = y; view.s = Math.min(W, H) / tour.view[2]; return; }
    if (which === 'de') { view.cx = 10; view.cy = -95; view.s = Math.min(W / 820, H / 1060); }
    else { view.cx = 250; view.cy = -150; view.s = Math.min(W / 3900, H / 3700); }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = stage.getBoundingClientRect();
    const first = W === 0;
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    if (first) fit(tour ? 'tour' : 'eu');
    draw();
  }

  function aggregate() {
    if (!data) return;
    const cl = data.raw.clusters[String(N)];
    const m = new Map<string, { a: number; b: number; s: number; n: number }>();
    for (const l of data.lines) {
      if (l.uc || l.v < 220) continue;
      const a = cl.busmap[l.b0], b = cl.busmap[l.b1];
      if (a < 0 || b < 0 || a === b) continue;
      const k = a < b ? `${a},${b}` : `${b},${a}`;
      const e = m.get(k) ?? { a: Math.min(a, b), b: Math.max(a, b), s: 0, n: 0 };
      e.s += rating(data.raw, l.v, l.n); e.n += 1;
      m.set(k, e);
    }
    agg = [...m.values()];
  }

  function path(xy: Float32Array) {
    ctx.moveTo(sx(xy[0]), sy(xy[1]));
    for (let i = 2; i < xy.length; i += 2) ctx.lineTo(sx(xy[i]), sy(xy[i + 1]));
  }
  const visible = (b: [number, number, number, number]) => sx(b[2]) >= -20 && sx(b[0]) <= W + 20 && sy(b[1]) >= -20 && sy(b[3]) <= H + 20;

  let raf = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
  function paint() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0a0e13'; ctx.fillRect(0, 0, W, H);
    if (!data) return;
    const raw = data.raw;
    // land
    ctx.fillStyle = '#131b26'; ctx.strokeStyle = '#2b3a4f'; ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (const r of data.land) { path(r); ctx.closePath(); }
    ctx.fill('evenodd'); ctx.stroke();
    const zw = Math.max(0.6, Math.min(2.4, view.s * 2.2));
    const cl = raw.clusters[String(N)];
    // lines, batched by colour and dash
    const groups = new Map<string, Line[]>();
    const keyOf = (l: Line): string => {
      if (mode === 'areas') return `${AREA_COL[raw.buses[l.b0][5]]}|${l.uc ? 1 : 0}`;
      if (mode === 'clusters') {
        const a = cl.busmap[l.b0], b = cl.busmap[l.b1];
        return `${a >= 0 && a === b ? '#ff7a6b' : '#3a4a60'}|${l.uc ? 1 : 0}`;
      }
      if (mode === 'nep') return `#3a4a60|${l.uc ? 1 : 0}`;
      return `${vCol(l.v)}|${l.uc ? 1 : l.ug ? 2 : 0}`;
    };
    for (const l of data.lines) {
      if (!visible(l.box)) continue;
      const k = keyOf(l);
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(l);
    }
    const order = [...groups.keys()].sort((a, b) => (a.startsWith('#3a4a60') ? -1 : b.startsWith('#3a4a60') ? 1 : 0));
    for (const k of order) {
      const [col, dash] = k.split('|');
      ctx.strokeStyle = col;
      ctx.globalAlpha = mode === 'clusters' && col === '#ff7a6b' ? 0.85 : 1;
      ctx.setLineDash(dash === '1' ? [4, 4] : dash === '2' ? [1.5, 2.5] : []);
      for (const thick of [false, true]) {
        ctx.lineWidth = thick ? zw * 1.6 : zw;
        ctx.beginPath();
        for (const l of groups.get(k)!) if ((l.v >= 380) === thick) path(l.xy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    // DC links
    ctx.strokeStyle = mode === 'nep' ? '#55657c' : DC_COL; ctx.lineWidth = zw * 1.4;
    for (const dash of [false, true]) {
      ctx.setLineDash(dash ? [5, 4] : []);
      ctx.beginPath();
      for (const l of data.links) if (l.uc === dash && visible(l.box)) path(l.xy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // substations
    if (view.s > 0.55 && mode !== 'clusters' && mode !== 'nep') {
      const r = Math.min(3.2, 0.9 + view.s * 0.9);
      for (let i = 0; i < raw.buses.length; i++) {
        const b = raw.buses[i];
        if (b[3] & 1) continue;
        const x = sx(data.bx[i]), y = sy(data.by[i]);
        if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
        ctx.fillStyle = mode === 'areas' ? AREA_COL[b[5]] : b[3] & 2 ? DC_COL : '#dbe4ee';
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
    }
    // clusters: aggregated lines and centres
    if (mode === 'clusters') {
      const C = cl.centres;
      ctx.strokeStyle = '#8cc4ff'; ctx.globalAlpha = 0.9;
      for (const e of agg) {
        ctx.lineWidth = Math.max(1, Math.sqrt(e.s) / 18) * Math.min(1.6, 0.6 + view.s);
        ctx.beginPath(); ctx.moveTo(sx(C[e.a][0] / raw.meta.q), sy(C[e.a][1] / raw.meta.q)); ctx.lineTo(sx(C[e.b][0] / raw.meta.q), sy(C[e.b][1] / raw.meta.q)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const count = new Array(C.length).fill(0);
      cl.busmap.forEach((c) => { if (c >= 0) count[c]++; });
      if (view.s > 0.55) {
        for (let i = 0; i < raw.buses.length; i++) {
          const c = cl.busmap[i]; if (c < 0 || raw.buses[i][3] & 1) continue;
          ctx.fillStyle = hue(c); ctx.beginPath(); ctx.arc(sx(data.bx[i]), sy(data.by[i]), 1.6, 0, 7); ctx.fill();
        }
      }
      for (let i = 0; i < C.length; i++) {
        const x = sx(C[i][0] / raw.meta.q), y = sy(C[i][1] / raw.meta.q);
        ctx.fillStyle = '#f0c94a'; ctx.strokeStyle = '#0a0e13'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, Math.max(2.5, Math.sqrt(count[i]) * 0.9 * Math.min(1.5, 0.5 + view.s)), 0, 7); ctx.fill(); ctx.stroke();
      }
    }
    // tour highlight
    if (focusOn && (fLines.size || fLinks.size || fCut != null)) {
      ctx.fillStyle = 'rgba(10, 14, 19, 0.62)'; ctx.fillRect(0, 0, W, H);
      ctx.lineCap = 'round';
      for (const [set, arr, isLink] of [[fLines, data.lines, false], [fLinks, data.links, true]] as const) {
        for (const i of set) {
          const l = arr[i]; if (!visible(l.box)) continue;
          ctx.strokeStyle = isLink ? DC_COL : fCol === '#ffffff' ? vCol(l.v) : fCol;
          ctx.lineWidth = fThin ? Math.max(1.4, zw * 1.2) : Math.max(2.4, zw * 2.2) + (l.n >= 2 ? 1 : 0);
          ctx.setLineDash(isLink && l.uc ? [5, 4] : []);
          ctx.beginPath(); path(l.xy); ctx.stroke();
        }
      }
      ctx.setLineDash([]); ctx.lineCap = 'butt';
      if (fCut != null) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]); ctx.beginPath();
        for (let lon = 4; lon <= 17; lon += 0.25) { const [x, y] = project(lon, fCut); if (lon === 4) ctx.moveTo(sx(x), sy(y)); else ctx.lineTo(sx(x), sy(y)); }
        ctx.stroke(); ctx.setLineDash([]);
        const [lx, ly] = project(4.2, fCut); ctx.fillStyle = '#ffffff'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText(`${fCut}\u00b0 N`, sx(lx), sy(ly) - 6);
      }
    }
    // planned lines
    if (mode === 'nep') {
      ctx.font = '600 11px system-ui, sans-serif';
      for (const p of raw.nep) {
        const [x0, y0, x1, y1] = p.p.map((v) => v / raw.meta.q);
        ctx.strokeStyle = p.kind === 'DC' ? DC_COL : '#f0c94a';
        ctx.lineWidth = p.kind === 'DC' ? 3 : 2.4;
        ctx.setLineDash(p.kind === 'DC' ? [] : [6, 4]);
        ctx.beginPath(); ctx.moveTo(sx(x0), sy(y0)); ctx.lineTo(sx(x1), sy(y1)); ctx.stroke();
        if (view.s > 0.9) { ctx.fillStyle = '#dbe4ee'; ctx.fillText(p.id, (sx(x0) + sx(x1)) / 2 + 4, (sy(y0) + sy(y1)) / 2 - 4); }
      }
      ctx.setLineDash([]);
    }
    // selection
    if (sel) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.setLineDash([]);
      if (sel.kind === 'line' || sel.kind === 'link') { const l = (sel.kind === 'line' ? data.lines : data.links)[sel.i]; ctx.beginPath(); path(l.xy); ctx.stroke(); }
      else if (sel.kind === 'bus') { ctx.beginPath(); ctx.arc(sx(data.bx[sel.i]), sy(data.by[sel.i]), 7, 0, 7); ctx.stroke(); }
      else if (sel.kind === 'cluster') { const c = cl.centres[sel.i]; ctx.beginPath(); ctx.arc(sx(c[0] / raw.meta.q), sy(c[1] / raw.meta.q), 10, 0, 7); ctx.stroke(); }
      else if (sel.kind === 'nep') { const [x0, y0, x1, y1] = raw.nep[sel.i].p.map((v) => v / raw.meta.q); ctx.beginPath(); ctx.moveTo(sx(x0), sy(y0)); ctx.lineTo(sx(x1), sy(y1)); ctx.stroke(); }
    }
  }

  // ------------------------------------------------------------ legend and info
  function renderLegend() {
    if (!data) return;
    const raw = data.raw;
    const sw = (c: string, dash = false) => `<i class="sw${dash ? ' dash' : ''}" style="--c:${c}"></i>`;
    if (mode === 'voltage') legend.innerHTML = `<h3>Voltage</h3><ul>${[750, 380, 220, 110].map((v) => `<li>${sw(vCol(v))}${vLabel(v)}</li>`).join('')}<li>${sw(DC_COL)}HVDC link</li><li>${sw('#8b9aad', true)}under construction (dashed)</li></ul><p class="muted">Lines from the March 2022 extract: about ${fmt(raw.meta.km['>=380'] / 1000)} thousand km at 380 kV and above, about ${fmt(raw.meta.km['220-330'] / 1000)} thousand km at 220 to 330 kV in this view. Zoom in to see substations.</p>`;
    else if (mode === 'areas') {
      const used = new Set(raw.buses.map((b) => b[5]));
      const name = (a: string, i: number) => (i === raw.meta.areas.length - 1 ? 'not classified on this map' : a);
      legend.innerHTML = `<h3>Synchronous areas</h3><ul>${raw.meta.areas.map((a, i) => (used.has(i) ? `<li>${sw(AREA_COL[i])}${name(a, i)}</li>` : '')).join('')}<li>${sw(DC_COL)}HVDC link</li></ul><p class="muted">Areas as of 2025, assigned by country, not computed from the lines. Between areas, power flows only through HVDC links. Grey countries lie outside the PyPSA-Eur scope; Turkey and the Maghreb in fact run in step with Continental Europe.</p>`;
    }
    else if (mode === 'clusters') {
      const c = raw.clusters[String(N)];
      legend.innerHTML = `<h3>${N} clusters</h3><ul><li>${sw('#f0c94a')}cluster centre (a model bus)</li><li>${sw('#8cc4ff')}line between clusters</li><li>${sw('#ff7a6b')}line inside a cluster: gone in the model</li></ul><p class="stat"><strong>${Math.round((100 * c.insideKm) / c.scopeKm)} %</strong> of the line length in the 34 PyPSA-Eur countries lies inside a cluster at ${N} clusters.</p>`;
    } else legend.innerHTML = `<h3>Planned lines (NEP)</h3><ul><li>${sw(DC_COL)}HVDC project</li><li>${sw('#f0c94a', true)}AC project</li></ul><p class="muted">German projects from the grid development plan as PyPSA-Eur lists them, drawn as straight lines between their end points. Today's grid is shown in grey.</p>`;
  }
  function showInfo() {
    if (!data || !sel) { info.innerHTML = '<p class="muted">Click a line, a substation or a cluster to read it. Drag to pan, scroll or pinch to zoom.</p>'; return; }
    const raw = data.raw;
    const bname = (i: number) => raw.buses[i][6] || `substation no. ${i}`;
    if (sel.kind === 'line') {
      const l = data.lines[sel.i];
      const s = rating(raw, l.v, l.n);
      info.innerHTML = `<h3>${l.ug ? 'Cable' : 'Overhead line'}, ${l.v} kV</h3><dl>
        <dt>Between</dt><dd>${bname(l.b0)} and ${bname(l.b1)}</dd>
        <dt>Circuits</dt><dd>${l.n}</dd><dt>Length</dt><dd>${fmt(l.km, 1)} km</dd>
        <dt>Rating in PyPSA-Eur</dt><dd>about ${fmt(s)} MVA, of which ${fmt(s * 0.7)} MVA usable at the 70 % limit</dd>
        ${l.uc ? '<dt>Status</dt><dd>under construction in 2022</dd>' : ''}</dl>
        <p class="muted">The rating uses the standard line type PyPSA-Eur assigns to this voltage. Read more: <a href="#/ch/6/read">chapter 6</a> on line limits, <a href="#/ch/11/read/lines-are-impedances-with-a-limit">chapter 11</a> on the line table.</p>`;
    } else if (sel.kind === 'link') {
      const l = data.links[sel.i]; const name = raw.links[sel.i][4];
      info.innerHTML = `<h3>HVDC link${name ? `: ${name}` : ''}</h3><dl><dt>Between</dt><dd>${bname(l.b0)} and ${bname(l.b1)}</dd><dt>Length</dt><dd>${fmt(l.km, 1)} km</dd>${l.uc ? '<dt>Status</dt><dd>under construction in 2022</dd>' : ''}</dl><p class="muted">A link carries the power it is told to. Read more: <a href="#/ch/10/read/why-build-hvdc">chapter 10</a>, <a href="#/ch/11/read/links-are-controllable-branches">chapter 11</a>.</p>`;
    } else if (sel.kind === 'bus') {
      const b = raw.buses[sel.i]; const c = raw.clusters[String(N)].busmap[sel.i];
      info.innerHTML = `<h3>${bname(sel.i)}</h3><dl><dt>Voltage</dt><dd>${b[2]} kV${b[3] & 2 ? ', HVDC terminal' : ''}</dd><dt>Country</dt><dd>${raw.meta.countries[b[4]]}</dd><dt>Synchronous area</dt><dd>${raw.meta.areas[b[5]]}</dd>${c >= 0 ? `<dt>Model cluster (${N})</dt><dd>${c}</dd>` : ''}</dl><p class="muted">The extract gives substations no names, only numbers. Read more: <a href="#/ch/5/read">chapter 5</a> on substations.</p>`;
    } else if (sel.kind === 'cluster') {
      const cl = raw.clusters[String(N)]; const members = cl.busmap.flatMap((c, i) => (c === sel!.i && !(raw.buses[i][3] & 1) ? [i] : []));
      const inside = data.lines.filter((l) => !l.uc && cl.busmap[l.b0] === sel!.i && cl.busmap[l.b1] === sel!.i);
      const km = inside.reduce((a, l) => a + l.km, 0);
      const out = agg.filter((e) => e.a === sel!.i || e.b === sel!.i);
      info.innerHTML = `<h3>Cluster ${sel.i} (${cl.centres[sel.i][2]})</h3><dl><dt>Substations merged</dt><dd>${members.length}</dd><dt>Lines inside</dt><dd>${inside.length}, ${fmt(km)} km: no flow limits in the model</dd><dt>Connections to other clusters</dt><dd>${out.length}, together about ${fmt(out.reduce((a, e) => a + e.s, 0) / 1000, 1)} GVA</dd></dl><p class="muted">In the model, everything inside this cluster is one bus: a copper plate. Read more: <a href="#/ch/11/read/buses-are-regions">chapter 11</a>.</p>`;
    } else {
      const p = raw.nep[sel.i];
      info.innerHTML = `<h3>${p.id}: ${p.a} to ${p.b}</h3><dl><dt>Type</dt><dd>${p.kind === 'DC' ? 'HVDC' : `AC${p.v ? `, ${p.v} kV` : ''}`}</dd>${p.year ? `<dt>Planned year</dt><dd>${p.year}</dd>` : ''}${p.status ? `<dt>Status</dt><dd>${p.status}</dd>` : ''}</dl><p class="muted">Read more: <a href="#/ch/12/read/measures-nova-and-ids">chapter 12</a> on the grid development plan.</p>`;
    }
  }

  function setMode(m: Mode, push = true) {
    mode = m; sel = null;
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    root.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => b.classList.toggle('active', +b.dataset.n! === N));
    nBox.hidden = m !== 'clusters';
    if (m === 'nep' && push && !tour) fit('de');
    aggregate(); renderLegend(); showInfo(); draw();
    if (push) opts.onMode?.(m, N);
  }
  root.querySelector<HTMLInputElement>('.map-focus input')?.addEventListener('change', (e) => { focusOn = (e.target as HTMLInputElement).checked; draw(); });
  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode as Mode)));
  root.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => b.addEventListener('click', () => { N = +b.dataset.n!; setMode('clusters'); }));
  root.querySelectorAll<HTMLButtonElement>('[data-z]').forEach((b) => b.addEventListener('click', () => {
    const z = b.dataset.z!;
    if (z === 'in' || z === 'out') zoomAt(W / 2, H / 2, z === 'in' ? 1.6 : 1 / 1.6);
    else { fit(z as 'eu' | 'de' | 'tour'); draw(); }
  }));

  // ------------------------------------------------------------ pan, zoom, pick
  function zoomAt(px: number, py: number, f: number) {
    const [x, y] = toData(px, py);
    view.s = Math.max(0.12, Math.min(40, view.s * f));
    view.cx = x - (px - W / 2) / view.s; view.cy = y + (py - H / 2) / view.s;
    draw();
  }
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0, pinch0 = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) {
      view.cx -= (e.clientX - p.x) / view.s; view.cy += (e.clientY - p.y) / view.s;
      moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
      p.x = e.clientX; p.y = e.clientY; draw();
    } else if (pts.size === 2) {
      p.x = e.clientX; p.y = e.clientY;
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = canvas.getBoundingClientRect();
      if (pinch0 > 0) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch0);
      pinch0 = d; moved = 99;
    }
  });
  const up = (e: PointerEvent) => {
    const single = pts.size === 1;
    pts.delete(e.pointerId);
    if (single && moved < 6 && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(); pick(e.clientX - r.left, e.clientY - r.top); }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function segDist(px: number, py: number, xy: Float32Array) {
    let best = Infinity;
    for (let i = 0; i + 3 < xy.length; i += 2) {
      const ax = sx(xy[i]), ay = sy(xy[i + 1]), bx = sx(xy[i + 2]), by = sy(xy[i + 3]);
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
      best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
    }
    return best;
  }
  function pick(px: number, py: number) {
    if (!data) return;
    const raw = data.raw; const tol = 7;
    let best: typeof sel = null, bd = tol;
    if (mode === 'clusters') {
      raw.clusters[String(N)].centres.forEach((c, i) => { const d = Math.hypot(sx(c[0] / raw.meta.q) - px, sy(c[1] / raw.meta.q) - py); if (d < bd + 4) { bd = d - 4; best = { kind: 'cluster', i }; } });
    }
    if (mode === 'nep') {
      raw.nep.forEach((p, i) => { const xy = Float32Array.from(p.p.map((v) => v / raw.meta.q)); const d = segDist(px, py, xy); if (d < bd) { bd = d; best = { kind: 'nep', i }; } });
    }
    if (!best && view.s > 0.55) {
      for (let i = 0; i < raw.buses.length; i++) { if (raw.buses[i][3] & 1) continue; const d = Math.hypot(sx(data.bx[i]) - px, sy(data.by[i]) - py); if (d < bd) { bd = d; best = { kind: 'bus', i }; } }
    }
    if (!best) {
      const [x, y] = toData(px, py); const m = tol / view.s;
      const near = (b: [number, number, number, number]) => x >= b[0] - m && x <= b[2] + m && y >= b[1] - m && y <= b[3] + m;
      data.links.forEach((l, i) => { if (near(l.box)) { const d = segDist(px, py, l.xy); if (d < bd) { bd = d; best = { kind: 'link', i }; } } });
      data.lines.forEach((l, i) => { if (near(l.box)) { const d = segDist(px, py, l.xy); if (d < bd) { bd = d; best = { kind: 'line', i }; } } });
    }
    sel = best; showInfo(); draw();
  }

  // ------------------------------------------------------------ start
  const ro = new ResizeObserver(() => resize());
  ro.observe(stage);
  load().then((d) => {
    data = d;
    (root.querySelector('.map-loading') as HTMLElement).remove();
    setMode(mode, false);
    if (mode === 'nep' && !tour) fit('de');
    computeFocus();
    draw();
  }).catch(() => { (root.querySelector('.map-loading') as HTMLElement).textContent = 'The map data could not be loaded.'; });

  return {
    update(p: string[]) { const m = MODES.find((x) => x.id === p[0])?.id; if (NS.includes(+p[1])) N = +p[1]; if (m) setMode(m, false); },
    destroy() { ro.disconnect(); cancelAnimationFrame(raf); },
  };
}
