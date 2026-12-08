// The chapter 1 cross-section: one continuous schematic from the generator (left) to the kettle (right),
// drawn as SVG in code. Every stop is a clickable group; the Model view greys out what PyPSA-Eur omits.
import { content, LEVELS, type Level } from '../content';

const W = 2800;
const H = 600;
const G = 430; // ground line

const NS = 'http://www.w3.org/2000/svg';

// Horizontal extent of each stop, left to right (generation to consumption).
const SPAN: Record<string, [number, number]> = {
  generator: [20, 300],
  'step-up': [300, 410],
  'ehv-line': [410, 940],
  'ehv-substation': [940, 1190],
  'hv-line': [1190, 1520],
  'hv-mv-substation': [1520, 1700],
  'mv-cable': [1700, 1960],
  'secondary-substation': [1960, 2090],
  'lv-network': [2090, 2290],
  'house-connection': [2290, 2410],
  meter: [2410, 2520],
  consumer: [2520, 2790],
};
const SHORT: Record<string, [string, string?]> = {
  generator: ['Generator'],
  'step-up': ['Step-up', 'transformer'],
  'ehv-line': ['380 kV overhead line'],
  'ehv-substation': ['Substation', '380/110 kV'],
  'hv-line': ['110 kV line'],
  'hv-mv-substation': ['Substation', '110/20 kV'],
  'mv-cable': ['20 kV cable'],
  'secondary-substation': ['Local', 'substation'],
  'lv-network': ['Street', 'network'],
  'house-connection': ['House', 'connection'],
  meter: ['Meter'],
  consumer: ['Consumer unit', 'and kettle'],
};

const C = (l: Level) => LEVELS[l].color;
const STROKE = '#9fb0c3';
const FILL = '#18212e';

// ------------------------------------------------------------------ drawing helpers
function sag(x1: number, y1: number, x2: number, y2: number, d = 18) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + d;
  return `M${x1},${y1} Q${mx},${my + d * 0.6} ${x2},${y2}`;
}

/** Lattice tower: tapered body with bracing and crossarms. Returns svg and the conductor attachment points. */
function tower(x: number, top: number, w: number, arms: { y: number; half: number }[]) {
  const base = G;
  const bw = w / 2;
  const tw = w / 8;
  let s = `<path d="M${x - bw},${base} L${x - tw},${top} L${x + tw},${top} L${x + bw},${base}" fill="none" stroke="${STROKE}" stroke-width="2"/>`;
  // bracing
  const n = 7;
  for (let i = 0; i < n; i++) {
    const y1 = base - ((base - top) * i) / n;
    const y2 = base - ((base - top) * (i + 1)) / n;
    const h1 = bw - ((bw - tw) * i) / n;
    const h2 = bw - ((bw - tw) * (i + 1)) / n;
    s += `<path d="M${x - h1},${y1} L${x + h2},${y2} M${x + h1},${y1} L${x - h2},${y2}" stroke="${STROKE}" stroke-width="0.8" opacity="0.7"/>`;
  }
  const pts: [number, number][] = [];
  for (const a of arms) {
    s += `<path d="M${x - a.half},${a.y} L${x + a.half},${a.y} M${x - a.half},${a.y} L${x - tw},${a.y + 14} M${x + a.half},${a.y} L${x + tw},${a.y + 14}" stroke="${STROKE}" stroke-width="1.6" fill="none"/>`;
    for (const sx of [-1, 1]) {
      const ax = x + sx * (a.half - 6);
      s += `<line x1="${ax}" y1="${a.y}" x2="${ax}" y2="${a.y + 16}" stroke="#d7e0ea" stroke-width="2.2"/>`;
      for (let k = 0; k < 4; k++) s += `<line x1="${ax - 3}" y1="${a.y + 3 + k * 4}" x2="${ax + 3}" y2="${a.y + 3 + k * 4}" stroke="#d7e0ea" stroke-width="1"/>`;
      pts.push([ax, a.y + 16]);
    }
  }
  // earth wire peak
  s += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top - 14}" stroke="${STROKE}" stroke-width="1.5"/>`;
  return { svg: s, pts };
}

function transformerIcon(x: number, y: number, w: number, h: number, colorHi: string, colorLo: string) {
  // tank, radiators, conservator, three tall bushings (HV) and three short ones (LV)
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${FILL}" stroke="${STROKE}" stroke-width="1.6"/>`;
  for (let i = 0; i < 4; i++) s += `<line x1="${x - 8}" y1="${y + 8 + i * ((h - 16) / 3)}" x2="${x}" y2="${y + 8 + i * ((h - 16) / 3)}" stroke="${STROKE}" stroke-width="1"/>`;
  s += `<rect x="${x - 10}" y="${y + 6}" width="6" height="${h - 12}" fill="none" stroke="${STROKE}" stroke-width="1"/>`;
  s += `<rect x="${x + w * 0.15}" y="${y - 16}" width="${w * 0.7}" height="9" rx="4.5" fill="${FILL}" stroke="${STROKE}" stroke-width="1.2"/>`;
  for (let i = 0; i < 3; i++) {
    const bx = x + w * 0.2 + i * w * 0.15;
    s += `<rect x="${bx - 2.5}" y="${y - 34}" width="5" height="34" fill="${colorHi}" opacity="0.85"/>`;
    const lx = x + w * 0.65 + i * w * 0.12;
    s += `<rect x="${lx - 2}" y="${y - 14}" width="4" height="14" fill="${colorLo}" opacity="0.85"/>`;
  }
  // winding symbol
  s += `<circle cx="${x + w / 2 - 7}" cy="${y + h / 2 + 4}" r="9" fill="none" stroke="${colorHi}" stroke-width="1.6"/><circle cx="${x + w / 2 + 7}" cy="${y + h / 2 + 4}" r="9" fill="none" stroke="${colorLo}" stroke-width="1.6"/>`;
  return s;
}

function gantry(x: number, top: number, half: number) {
  return `<path d="M${x - half},${G} L${x - half},${top} L${x + half},${top} L${x + half},${G}" fill="none" stroke="${STROKE}" stroke-width="1.6"/>` +
    `<path d="M${x - half},${top + 12} L${x - half + 10},${top} M${x + half},${top + 12} L${x + half - 10},${top}" stroke="${STROKE}" stroke-width="1"/>`;
}

function breaker(x: number, y: number, color: string) {
  return `<rect x="${x - 5}" y="${y - 7}" width="10" height="14" fill="${FILL}" stroke="${color}" stroke-width="1.4"/><line x1="${x}" y1="${y - 13}" x2="${x}" y2="${y - 7}" stroke="${color}"/><line x1="${x}" y1="${y + 7}" x2="${x}" y2="${y + 13}" stroke="${color}"/>`;
}

// ------------------------------------------------------------------ the scene, stop by stop
function drawStops(): Record<string, string> {
  const d: Record<string, string> = {};
  const ehv = C('ehv'), hv = C('hv'), mv = C('mv'), lv = C('lv'), gen = C('gen');

  // 1 generator: cooling tower and turbine hall in cutaway
  d.generator = `
    <path d="M48,${G} C62,360 60,320 52,262 L120,262 C112,320 110,360 124,${G} Z" fill="${FILL}" stroke="${STROKE}" stroke-width="1.6"/>
    <path d="M60,256 q10,-18 0,-34 q-8,-14 4,-28" stroke="#5d6b7c" stroke-width="5" fill="none" opacity="0.5" stroke-linecap="round"/>
    <path d="M140,${G} L140,280 L290,280 L290,${G}" fill="${FILL}" stroke="${STROKE}" stroke-width="1.6"/>
    <path d="M136,280 L215,250 L294,280" fill="none" stroke="${STROKE}" stroke-width="1.6"/>
    <rect x="150" y="320" width="132" height="96" fill="#0e151f" stroke="${STROKE}" stroke-width="0.8" stroke-dasharray="3 3"/>
    <path d="M158,385 L158,350 L205,340 L205,395 Z" fill="#253246" stroke="${STROKE}" stroke-width="1.2"/>
    <line x1="150" y1="368" x2="270" y2="368" stroke="${STROKE}" stroke-width="2"/>
    <circle cx="240" cy="368" r="24" fill="#1d2838" stroke="${gen}" stroke-width="2"/>
    <circle cx="240" cy="368" r="11" fill="none" stroke="${gen}" stroke-width="1.5"/>
    <text x="240" y="372" class="sym" fill="${gen}">G</text>
    <text x="181" y="410" class="tiny">turbine</text>`;

  // 2 generator step-up transformer
  d['step-up'] = transformerIcon(325, 385, 60, 45, ehv, gen) +
    `<path d="M264,368 L300,368 L300,${G - 24} L325,${G - 24}" stroke="${gen}" stroke-width="2.5" fill="none" class="flow"/>`;

  // 3 380 kV line: two lattice towers, conductors from the step-up gantry to the substation gantry
  const t1 = tower(560, 165, 64, [{ y: 200, half: 46 }, { y: 246, half: 58 }]);
  const t2 = tower(800, 165, 64, [{ y: 200, half: 46 }, { y: 246, half: 58 }]);
  let lines = '';
  const startPts: [number, number][] = [[338, 351], [347, 351], [356, 351], [338, 351]];
  const subPts: [number, number][] = [[965, 262], [975, 262], [1000, 262], [1010, 262]];
  for (let i = 0; i < 4; i++) {
    const a = t1.pts[i], b = t2.pts[i];
    lines += `<path d="${sag(startPts[i][0], startPts[i][1], a[0], a[1], 4)}" class="cond" stroke="${ehv}"/>`;
    lines += `<path d="${sag(a[0], a[1], b[0], b[1], 22)}" class="cond" stroke="${ehv}"/>`;
    lines += `<path d="${sag(b[0], b[1], subPts[i][0], subPts[i][1], 14)}" class="cond" stroke="${ehv}"/>`;
  }
  d['ehv-line'] = t1.svg + t2.svg + lines +
    `<path d="${sag(t1.pts[0][0], 250, t2.pts[0][0], 250, 22)}" stroke="${ehv}" stroke-width="3" fill="none" class="flow" opacity="0.9"/>`;

  // 4 380/110 kV substation: gantries, busbar, breakers, transformer
  d['ehv-substation'] = gantry(988, 250, 26) + gantry(1150, 300, 18) +
    `<line x1="962" y1="300" x2="1120" y2="300" stroke="${ehv}" stroke-width="4"/>
     <text x="1040" y="292" class="tiny" fill="${ehv}">busbar</text>` +
    breaker(980, 330, ehv) + breaker(1000, 330, ehv) +
    `<path d="M980,262 L980,${300}" stroke="${ehv}" stroke-width="1.5"/><path d="M1000,262 L1000,300" stroke="${ehv}" stroke-width="1.5"/>
     <path d="M1068,300 L1068,350" stroke="${ehv}" stroke-width="1.5"/>` +
    breaker(1068, 330, ehv) +
    transformerIcon(1040, 385, 64, 45, ehv, hv) +
    `<path d="M1100,372 L1132,372 L1132,320 L1150,320" stroke="${hv}" stroke-width="1.8" fill="none"/>
     <path d="M944,${G} L944,${G - 6} M1180,${G} L1180,${G - 6}" stroke="${STROKE}"/>
     <path d="M944,${G - 3} L1180,${G - 3}" stroke="${STROKE}" stroke-dasharray="2 4" opacity="0.6"/>`;

  // 5 110 kV line
  const t3 = tower(1290, 248, 44, [{ y: 270, half: 32 }, { y: 302, half: 38 }]);
  const t4 = tower(1430, 248, 44, [{ y: 270, half: 32 }, { y: 302, half: 38 }]);
  let l5 = '';
  for (let i = 0; i < 4; i++) {
    const a = t3.pts[i], b = t4.pts[i];
    l5 += `<path d="${sag(1150, 300 + i * 2, a[0], a[1], 6)}" class="cond" stroke="${hv}"/>`;
    l5 += `<path d="${sag(a[0], a[1], b[0], b[1], 16)}" class="cond" stroke="${hv}"/>`;
    l5 += `<path d="${sag(b[0], b[1], 1556, 322 + i * 2, 8)}" class="cond" stroke="${hv}"/>`;
  }
  d['hv-line'] = t3.svg + t4.svg + l5 +
    `<path d="${sag(t3.pts[0][0], 288, t4.pts[0][0], 288, 16)}" stroke="${hv}" stroke-width="3" fill="none" class="flow"/>`;

  // 6 110/20 kV primary substation with indoor MV switchgear
  d['hv-mv-substation'] = gantry(1560, 318, 14) +
    breaker(1560, 352, hv) +
    `<path d="M1560,330 L1560,345 M1560,365 L1560,372 L1585,372 L1585,385" stroke="${hv}" stroke-width="1.5" fill="none"/>` +
    transformerIcon(1580, 395, 46, 35, hv, mv) +
    `<rect x="1640" y="372" width="48" height="58" fill="${FILL}" stroke="${STROKE}" stroke-width="1.4"/>
     <path d="M1636,372 L1664,358 L1692,372" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
     <text x="1664" y="402" class="tiny">MV</text>
     <path d="M1624,410 L1640,410" stroke="${mv}" stroke-width="2"/>
     <path d="M1680,430 L1680,480 L1700,480" stroke="${mv}" stroke-width="2.5" fill="none"/>`;

  // 7 20 kV cable in a trench
  d['mv-cable'] = `<path d="M1700,480 L1985,480" stroke="${mv}" stroke-width="3" fill="none" class="flow"/>
    <g transform="translate(1830,480)"><circle r="16" fill="#111923" stroke="${STROKE}" stroke-width="1"/>
      <circle r="12" fill="none" stroke="#5a6a7e" stroke-width="3"/>
      <circle cx="-4.5" cy="-3" r="3" fill="${mv}"/><circle cx="4.5" cy="-3" r="3" fill="${mv}"/><circle cx="0" cy="4.5" r="3" fill="${mv}"/></g>
    <text x="1830" y="516" class="tiny">cable cross-section</text>
    <path d="M1740,${G} l10,-8 l10,8 M1900,${G} l12,-6 l12,6" stroke="#3b4a5e" fill="none"/>`;

  // 8 local substation (kiosk)
  d['secondary-substation'] = `<rect x="1990" y="368" width="84" height="62" fill="${FILL}" stroke="${STROKE}" stroke-width="1.6"/>
    <path d="M1984,368 L2032,350 L2080,368" fill="none" stroke="${STROKE}" stroke-width="1.6"/>
    <path d="M2006,392 l6,-10 l-3,9 h6 l-6,11" fill="none" stroke="#f5d142" stroke-width="1.4"/>` +
    transformerIcon(2028, 398, 30, 26, mv, lv) +
    `<path d="M1985,480 L1985,${G} " stroke="${mv}" stroke-width="2.5"/>
     <path d="M2074,${G} L2074,490 L2095,490" stroke="${lv}" stroke-width="2.5" fill="none"/>`;

  // 9 low-voltage street network with cable distribution cabinet
  d['lv-network'] = `<path d="M2095,490 L2305,490" stroke="${lv}" stroke-width="3" fill="none" class="flow"/>
    <rect x="2165" y="392" width="40" height="38" rx="2" fill="${FILL}" stroke="${STROKE}" stroke-width="1.4"/>
    <line x1="2185" y1="396" x2="2185" y2="426" stroke="${STROKE}" stroke-width="0.8"/>
    <path d="M2175,${G} L2175,490 M2195,${G} L2195,490" stroke="${lv}" stroke-width="1.2" opacity="0.8"/>
    <g transform="translate(2245,490)"><circle r="13" fill="#111923" stroke="${STROKE}" stroke-width="1"/>
      <circle cx="-4" cy="-4" r="2.6" fill="#8b5a2b"/><circle cx="4" cy="-4" r="2.6" fill="#222"/><circle cx="4" cy="4" r="2.6" fill="#8a8f96"/><circle cx="-4" cy="4" r="2.6" fill="#3b7bd6"/></g>
    <text x="2245" y="520" class="tiny">L1 L2 L3 N</text>`;

  // 10 to 12: the house in cutaway; basement below ground
  const house = `<path d="M2300,${G} L2300,290 L2780,290 L2780,${G}" fill="${FILL}" stroke="${STROKE}" stroke-width="1.6"/>
    <path d="M2288,292 L2540,195 L2792,292" fill="${FILL}" stroke="${STROKE}" stroke-width="1.6"/>
    <rect x="2300" y="${G}" width="480" height="100" fill="#121a25" stroke="${STROKE}" stroke-width="1.6"/>`;

  d['house-connection'] = house + `<path d="M2305,490 L2330,490" stroke="${lv}" stroke-width="3"/>
    <rect x="2330" y="462" width="56" height="50" rx="2" fill="#2a3444" stroke="${STROKE}" stroke-width="1.4"/>
    <path d="M2342,474 v26 M2358,474 v26 M2374,474 v26" stroke="${lv}" stroke-width="3"/>
    <circle cx="2380" cy="466" r="2.5" fill="#e05050"/>
    <path d="M2386,487 L2430,487" stroke="${lv}" stroke-width="2.5" class="flow"/>`;

  d.meter = `<rect x="2432" y="452" width="62" height="64" rx="3" fill="#2a3444" stroke="${STROKE}" stroke-width="1.4"/>
    <rect x="2440" y="462" width="46" height="18" rx="1" fill="#0b1220" stroke="${lv}" stroke-width="0.8"/>
    <text x="2463" y="475" class="digits">00428</text>
    <circle cx="2463" cy="498" r="7" fill="none" stroke="${STROKE}"/><text x="2463" y="501" class="tiny">kWh</text>
    <path d="M2494,487 L2560,487 L2560,350 L2580,350" stroke="${lv}" stroke-width="2.5" fill="none" class="flow"/>`;

  d.consumer = `<rect x="2580" y="318" width="54" height="66" rx="2" fill="#2a3444" stroke="${STROKE}" stroke-width="1.4"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${2586 + i * 9}" y="330" width="7" height="18" fill="#dfe7ef"/>`).join('')}
    <rect x="2586" y="356" width="22" height="18" fill="#dfe7ef"/><text x="2597" y="369" class="tiny" fill="#0b0f14">RCD</text>
    <path d="M2634,360 L2700,360 L2700,388" stroke="${lv}" stroke-width="2" fill="none" class="flow"/>
    <rect x="2690" y="388" width="20" height="20" rx="3" fill="#dfe7ef"/><circle cx="2696" cy="398" r="1.8" fill="#333"/><circle cx="2704" cy="398" r="1.8" fill="#333"/>
    <path d="M2710,398 C2722,398 2722,412 2734,410" stroke="#cfd8e3" stroke-width="1.5" fill="none"/>
    <rect x="2640" y="414" width="130" height="16" fill="#273142" stroke="${STROKE}"/>
    <path d="M2730,412 L2734,372 L2764,372 L2768,412 Z" fill="#cfd8e3" stroke="#8ea0b4"/>
    <path d="M2764,380 q12,2 4,22" stroke="#8ea0b4" stroke-width="3" fill="none"/>
    <path d="M2740,366 q-6,-10 2,-20 q8,-10 0,-22 M2754,366 q-6,-10 2,-20 q8,-10 0,-22" stroke="#9fb0c3" stroke-width="1.5" fill="none" opacity="0.6" class="steam"/>`;
  return d;
}

export interface CrossSection {
  el: HTMLElement;
  select(id: string | null): void;
  setModelView(on: boolean): void;
  resize(): void;
  zoom(delta: number): void;
  destroy(): void;
}

export function createCrossSection(host: HTMLElement, onSelect: (id: string) => void): CrossSection {
  const stops = content.ch01.stops;
  const scroller = document.createElement('div');
  scroller.className = 'xs-scroll';
  host.appendChild(scroller);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'xs');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Cross-section of the electricity grid from power station to kettle');
  scroller.appendChild(svg);

  const drawn = drawStops();

  // voltage and owner bands
  const band = (y: number, h: number, segs: [number, number, string, string][]) =>
    segs.map(([a, b, col, label]) => `<rect x="${a}" y="${y}" width="${b - a - 2}" height="${h}" rx="3" fill="${col}" opacity="0.22"/><text x="${(a + b) / 2}" y="${y + h / 2 + 4}" class="band-label">${label}</text>`).join('');
  const levelBand = band(14, 22, [
    [20, 300, C('gen'), 'Generator voltage'],
    [300, 410, 'url(#gradStep)', 'step-up'],
    [410, 1190, C('ehv'), 'Extra-high voltage 380 kV · Höchstspannung'],
    [1190, 1700, C('hv'), 'High voltage 110 kV · Hochspannung'],
    [1700, 2090, C('mv'), 'Medium voltage 20 kV · Mittelspannung'],
    [2090, 2790, C('lv'), 'Low voltage 230/400 V · Niederspannung'],
  ]);
  const ownerBand = band(40, 18, [
    [20, 410, '#5b6b80', 'Power station operator'],
    [410, 1190, '#7e8ea3', 'TSO · Übertragungsnetzbetreiber'],
    [1190, 2410, '#5b6b80', 'DSO · Verteilnetzbetreiber'],
    [2410, 2520, '#7e8ea3', 'Metering'],
    [2520, 2790, '#5b6b80', 'Building owner'],
  ]);

  const groups = stops.map((s) => {
    const [a, b] = SPAN[s.id];
    const [l1, l2] = SHORT[s.id];
    const cx = (a + b) / 2;
    return `<g class="stop" data-id="${s.id}" tabindex="0" role="button" aria-label="Stop ${s.n}: ${s.name}">
      <rect class="hit" x="${a}" y="64" width="${b - a}" height="${H - 64}" rx="6"/>
      <g class="art">${drawn[s.id]}</g>
      <g class="badge" transform="translate(${cx},86)"><circle r="13"/><text y="5">${s.n}</text></g>
      <text class="stop-label" x="${cx}" y="${l2 ? 556 : 566}">${l1}</text>${l2 ? `<text class="stop-label" x="${cx}" y="574">${l2}</text>` : ''}
    </g>`;
  }).join('');

  // model overlay: what PyPSA-Eur makes of the scene
  const model = `<g class="model-overlay">
    <rect x="1190" y="110" width="1600" height="420" fill="url(#hatch)" opacity="0.55"/>
    <text x="1990" y="140" class="model-text big">One Load at the bus: all demand in the Voronoi cell</text>
    <text x="1990" y="162" class="model-text">one hourly time series, shared out by population and GDP</text>
    <path d="M1990,170 C1700,210 1300,230 1080,292" class="model-link" marker-end="url(#arrow)"/>
    <line x1="400" y1="300" x2="1068" y2="300" class="model-line"/>
    <text x="734" y="324" class="model-text">Line: x, r, s_nom, length</text>
    <circle cx="400" cy="300" r="12" class="model-bus"/><text x="400" y="278" class="model-text big">Bus</text>
    <circle cx="1068" cy="300" r="12" class="model-bus"/><text x="1068" y="278" class="model-text big">Bus</text>
    <path d="M262,352 L390,308" class="model-link"/><text x="215" y="236" class="model-text">Generator: p_nom, cost</text>
  </g>
  <g class="horizon">
    <line x1="1190" y1="64" x2="1190" y2="540" />
    <text x="1200" y="128" class="horizon-text">PyPSA-Eur stops here</text>
    <text x="1200" y="146" class="horizon-text small">default network: 220 kV and above</text>
  </g>`;

  svg.innerHTML = `
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1520"/><stop offset="1" stop-color="#142030"/></linearGradient>
      <linearGradient id="gradStep" x1="0" x2="1"><stop offset="0" stop-color="${C('gen')}"/><stop offset="1" stop-color="${C('ehv')}"/></linearGradient>
      <pattern id="earth" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" stroke="#2a3546" stroke-width="2"/></pattern>
      <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="10" stroke="#f0c94a" stroke-width="1.2" opacity="0.5"/></pattern>
      <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#f0c94a"/></marker>
    </defs>
    <rect width="${W}" height="${G}" fill="url(#sky)"/>
    <rect y="${G}" width="${W}" height="${H - G}" fill="#151d29"/>
    <rect y="${G}" width="${W}" height="${H - G}" fill="url(#earth)"/>
    <line x1="0" y1="${G}" x2="${W}" y2="${G}" stroke="#4b5a6e" stroke-width="2"/>
    <text x="12" y="${G + 16}" class="tiny" style="text-anchor:start">ground</text>
    ${levelBand}${ownerBand}
    ${groups}
    ${model}`;

  const groupEls = new Map<string, SVGGElement>();
  svg.querySelectorAll<SVGGElement>('g.stop').forEach((g) => {
    groupEls.set(g.dataset.id!, g);
    g.addEventListener('click', () => onSelect(g.dataset.id!));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(g.dataset.id!); } });
  });

  // zoom: the share of the whole scene's width that fits the visible stage (1 = everything at once)
  const ZOOMS = [1, 0.6, 0.42, 0.28, 0.18];
  let zoom = host.clientWidth < 700 ? 4 : 2;
  function resize() {
    const avail = Math.max(200, scroller.clientHeight - 4);
    const h = Math.min(avail, (scroller.clientWidth * H) / (W * ZOOMS[zoom]));
    svg.style.height = h + 'px';
    svg.style.width = (h * W) / H + 'px';
  }
  const ro = new ResizeObserver(resize);
  ro.observe(scroller);
  resize();

  // Drag to pan with a mouse (touch already scrolls natively).
  let drag: { x: number; left: number; moved: boolean } | null = null;
  scroller.addEventListener('mousedown', (e) => { drag = { x: e.clientX, left: scroller.scrollLeft, moved: false }; });
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  function onMove(e: MouseEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) { drag.moved = true; scroller.classList.add('dragging'); }
    scroller.scrollLeft = drag.left - dx;
  }
  function onUp() { setTimeout(() => scroller.classList.remove('dragging'), 0); drag = null; }
  // suppress the click that ends a drag
  scroller.addEventListener('click', (e) => { if (scroller.classList.contains('dragging')) { e.stopPropagation(); e.preventDefault(); } }, true);

  return {
    el: scroller,
    select(id) {
      groupEls.forEach((g, k) => g.classList.toggle('selected', k === id));
      if (!id) return;
      const [a, b] = SPAN[id];
      const scale = svg.clientWidth / W;
      const target = ((a + b) / 2) * scale - scroller.clientWidth / 2;
      scroller.scrollTo({ left: target, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    },
    setModelView(on) {
      svg.classList.toggle('model-view', on);
      for (const s of stops) groupEls.get(s.id)!.classList.toggle('omitted', on && s.inModel === 'no');
    },
    resize,
    zoom(delta: number) {
      const centre = (scroller.scrollLeft + scroller.clientWidth / 2) / svg.clientWidth;
      zoom = Math.max(0, Math.min(ZOOMS.length - 1, zoom + delta));
      resize();
      scroller.scrollLeft = centre * svg.clientWidth - scroller.clientWidth / 2;
    },
    destroy() { ro.disconnect(); window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); },
  };
}
