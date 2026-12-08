// Chapter 7 explorer: market roles and their flows, German control areas, European synchronous areas over time.
import {
  ACTORS, AREAS, COUNTRIES, DC_LINKS, EDGES, ERAS, STATES, TSOS, WHO_DEFAULTS, WHO_PRESETS, areaOf,
  type Area, type Flow, type Tso, type WhoMode, type WhoState,
} from '../sim/actors';
import type { Stage } from './sectionChapter';

const FLOW: Record<Flow, { name: string; color: string }> = {
  power: { name: 'Power', color: '#f0c94a' },
  money: { name: 'Money', color: '#4cc38a' },
  data: { name: 'Data and rules', color: '#8cc4ff' },
};

export function createWhoExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="wx">
      <div class="fs-top">
        <span class="seg wx-modes" role="group" aria-label="View"><button data-mode="roles">Roles</button><button data-mode="germany">Germany</button><button data-mode="europe">Europe</button></span>
        <div class="fs-readouts" id="wx-readouts"></div>
      </div>
      <div class="wx-main">
        <div class="wx-canvas"><svg id="wx-svg"></svg></div>
        <div class="lx-part" id="wx-info"></div>
      </div>
      <div class="wx-controls" id="wx-controls"></div>
      <p class="fs-note" id="wx-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: WhoState = structuredClone(WHO_DEFAULTS);
  host.querySelectorAll<HTMLButtonElement>('.wx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as WhoMode; render(); }));
  const svg = $<SVGSVGElement>('#wx-svg');
  svg.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<SVGElement>('[data-id]');
    if (st.mode === 'roles') st.actor = t ? (st.actor === t.dataset.id ? null : t.dataset.id!) : null;
    else if (st.mode === 'germany') st.state = t ? t.dataset.id! : null;
    else st.country = t ? t.dataset.id! : null;
    render();
  });

  // ------------------------------------------------------------------ roles
  function drawRoles() {
    const tall = svg.parentElement!.clientWidth < 560;
    svg.setAttribute('viewBox', tall ? '0 0 560 850' : '0 10 890 520');
    $('.wx-canvas').classList.toggle('tall', tall);
    const place = (a: (typeof ACTORS)[number]) => (tall ? { ...a, x: a.y * 0.95 + 18, y: a.x + 10 } : a);
    const pos = Object.fromEntries(ACTORS.map((a) => [a.id, place(a)]));
    const W = 164, H = 60;
    const edges = EDGES.filter((e) => e.flow === st.flow);
    const hot = (e: { from: string; to: string }) => !st.actor || e.from === st.actor || e.to === st.actor;
    const col = FLOW[st.flow].color;
    const path = (a: { x: number; y: number }, b: { x: number; y: number }, bend: number) => {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const clip = (ux2: number, uy2: number) => Math.min(Math.abs((W / 2 + 4) / (ux2 || 1e-9)), Math.abs((H / 2 + 4) / (uy2 || 1e-9)));
      const s = clip(ux, uy);
      const x1 = a.x + ux * s, y1 = a.y + uy * s, x2 = b.x - ux * s, y2 = b.y - uy * s;
      const mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
      return { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, lx: (x1 + 2 * mx + x2) / 4, ly: (y1 + 2 * my + y2) / 4 };
    };
    const seen = new Map<string, number>();
    const edgeSvg = edges.map((e) => {
      const k = [e.from, e.to].sort().join('-'); const n = seen.get(k) || 0; seen.set(k, n + 1);
      const p = path(pos[e.from], pos[e.to], n ? 26 : 0);
      const on = hot(e);
      return `<g class="wx-edge${on ? '' : ' dim'}"><path d="${p.d}" stroke="${col}" marker-end="url(#wx-arr)"/><text x="${p.lx}" y="${p.ly - 6}" class="wx-elabel">${e.label}</text></g>`;
    }).join('');
    const linked = new Set(st.actor ? edges.filter(hot).flatMap((e) => [e.from, e.to]) : []);
    const nodes = ACTORS.map((a0) => {
      const a = pos[a0.id];
      const cls = st.actor === a.id ? ' sel' : st.actor && !linked.has(a.id) ? ' dim' : '';
      const group = a.y < 150 ? 'market' : a.y > 380 ? 'rules' : 'grid';
      return `<g class="wx-node ${group}${cls}" data-id="${a.id}"><rect x="${a.x - W / 2}" y="${a.y - H / 2}" width="${W}" height="${H}" rx="9"/><text x="${a.x}" y="${a.y - 4}" class="wx-name">${tall && a.id === 'brp' ? 'Balance resp. party' : a.name}</text><text x="${a.x}" y="${a.y + 16}" class="wx-de">${a.de.split(' (')[0].split(' / ')[0]}</text></g>`;
    }).join('');
    svg.innerHTML = `<defs><marker id="wx-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${col}"/></marker></defs>
      ${tall ? '<text x="94" y="40" class="wx-band" text-anchor="middle">MARKET</text><text x="284" y="40" class="wx-band" text-anchor="middle">GRID</text><text x="464" y="40" class="wx-band" text-anchor="middle">RULES</text>' : '<text x="14" y="30" class="wx-band">MARKET</text><text x="14" y="225" class="wx-band">GRID</text><text x="14" y="415" class="wx-band">RULES AND OVERSIGHT</text>'}
      ${edgeSvg}${nodes}`;
    const a = st.actor ? pos[st.actor] : null;
    $('#wx-info').innerHTML = a ? `<h4>${a.name}</h4><div class="de">${a.de}</div><p>${a.text}</p>` : `<h4>Who does what</h4><p>The grid in the middle is a regulated monopoly. The market on one side is competitive; rules and oversight sit on the other. Choose a flow and click any role.</p>`;
    $('#wx-readouts').innerHTML = `<div><span>Showing</span><b style="color:${col}">${FLOW[st.flow].name}</b><small>${edges.length} flows</small></div>`;
    host.querySelectorAll<HTMLButtonElement>('.wx-flows button').forEach((b) => b.classList.toggle('active', b.dataset.flow === st.flow));
  }

  // ------------------------------------------------------------------ germany
  function drawGermany() {
    svg.setAttribute('viewBox', '-10 -10 560 520');
    const S = 100, G = 6;
    const sel = st.state ? STATES.find((s) => s.id === st.state)! : null;
    svg.innerHTML = STATES.map((s) => {
      const x = s.c * S + G / 2, y = s.r * S + G / 2, w = S - G, main = TSOS[s.tso[0]];
      const other = s.tso.slice(1).map((t, i) => `<rect x="${x + w - 22 - i * 20}" y="${y + w - 22}" width="16" height="16" rx="3" fill="${TSOS[t].color}" stroke="#0b0f14" stroke-width="1.5"/>`).join('');
      return `<g class="wx-tile${sel && sel.id !== s.id ? ' dim' : ''}${sel?.id === s.id ? ' sel' : ''}" data-id="${s.id}"><rect x="${x}" y="${y}" width="${w}" height="${w}" rx="8" fill="${main.color}" fill-opacity="0.82"/>
        <text x="${x + 10}" y="${y + 26}" class="wx-tid">${s.id}</text><text x="${x + 10}" y="${y + 44}" class="wx-tname">${s.name.length > 14 ? s.name.slice(0, 13) + '.' : s.name}</text>${other}</g>`;
    }).join('') + `<text x="300" y="452" class="wx-elabel" style="text-anchor:start">small squares: another TSO</text><text x="300" y="468" class="wx-elabel" style="text-anchor:start">also operates part of the state</text>`;
    if (sel) {
      $('#wx-info').innerHTML = `<h4>${sel.name}</h4>${sel.tso.map((t, i) => `<p><b style="color:${TSOS[t].color}">${TSOS[t].name}</b>${i ? ' (part of the state)' : sel.tso.length > 1 ? ' (most of the state)' : ''}: ${i ? '' : TSOS[t].text}</p>`).join('')}<p class="muted">Below the transmission grid, every town is served by a local distribution operator, often the Stadtwerk.</p>`;
    } else {
      $('#wx-info').innerHTML = `<h4>Four control areas</h4>${(Object.keys(TSOS) as Tso[]).map((t) => `<p><b style="color:${TSOS[t].color}">${TSOS[t].name}</b>: ${TSOS[t].text}</p>`).join('')}`;
    }
    $('#wx-readouts').innerHTML = `<div><span>Transmission operators</span><b>4</b></div><div><span>Distribution operators</span><b>851</b><small>2024, Bundesnetzagentur</small></div>`;
  }

  // ------------------------------------------------------------------ europe
  function drawEurope() {
    svg.setAttribute('viewBox', '-6 -6 870 760');
    const S = 92, G = 6;
    const byId = Object.fromEntries(COUNTRIES.map((c) => [c.id, c]));
    const ctr = (id: string) => ({ x: byId[id].c * S + S / 2, y: byId[id].r * S + S / 2 });
    const sel = st.country ? byId[st.country] : null;
    const links = st.dc ? DC_LINKS.map(([a, b, n]) => {
      const p = ctr(a), q = ctr(b), on = !sel || sel.id === a || sel.id === b;
      return `<g class="wx-dc${on ? '' : ' dim'}"><line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>${sel && on ? (() => { const [o, f] = sel.id === a ? [q, p] : [p, q]; return `<text x="${f.x + 0.75 * (o.x - f.x)}" y="${f.y + 0.75 * (o.y - f.y) + 4}" class="wx-dclabel">${n}</text>`; })() : ''}</g>`;
    }).join('') : '';
    const tiles = COUNTRIES.map((c) => {
      const x = c.c * S + G / 2, y = c.r * S + G / 2, w = S - G, area = areaOf(c, st.era);
      const changed = Array.isArray(c.area) && new Set(c.area).size > 1;
      return `<g class="wx-tile${sel && sel.id !== c.id ? ' dim' : ''}${sel?.id === c.id ? ' sel' : ''}" data-id="${c.id}"><rect x="${x}" y="${y}" width="${w}" height="${w}" rx="8" fill="${AREAS[area].color}" fill-opacity="${c.model ? 0.85 : 0.45}"/>
        <text x="${x + 9}" y="${y + 24}" class="wx-tid">${c.id}</text>${changed ? `<circle cx="${x + w - 12}" cy="${y + 14}" r="5" class="wx-changed"/>` : ''}${c.model ? '' : `<text x="${x + 9}" y="${y + w - 10}" class="wx-tname">not in model</text>`}</g>`;
    }).join('');
    svg.innerHTML = tiles + links;
    if (sel) {
      const hist = Array.isArray(sel.area) ? `<p>${ERAS.map((e, i) => `${e}: <b style="color:${AREAS[(sel.area as Area[])[i]].color}">${AREAS[(sel.area as Area[])[i]].name}</b>`).join('<br>')}</p>` : '';
      const dc = DC_LINKS.filter(([a, b]) => a === sel.id || b === sel.id).map(([a, b, n]) => `${n} (${a === sel.id ? b : a})`);
      $('#wx-info').innerHTML = `<h4>${sel.name}</h4><p>Synchronous area: <b style="color:${AREAS[areaOf(sel, st.era)].color}">${AREAS[areaOf(sel, st.era)].name}</b></p>${hist}${dc.length ? `<p>DC links: ${dc.join(', ')}</p>` : ''}<p class="muted">${sel.model ? 'Included in the default PyPSA-Eur country list.' : 'Not in the default PyPSA-Eur country list.'}</p>`;
    } else {
      $('#wx-info').innerHTML = `<h4>Synchronous areas</h4><p>Within each colour, every generator turns in step at the same frequency. Between colours, power can only flow through DC links (lines on the map) or back-to-back converters.</p>${(Object.keys(AREAS) as Area[]).map((a) => `<div class="wx-key"><i style="background:${AREAS[a].color}"></i>${AREAS[a].name}</div>`).join('')}<p class="muted">Dot: changed area since 2022. Faded: outside the default PyPSA-Eur model.</p>`;
    }
    const n = COUNTRIES.filter((c) => areaOf(c, st.era) === 'ce').length;
    $('#wx-readouts').innerHTML = `<div><span>Period</span><b>${ERAS[st.era]}</b></div><div><span>Tiles in Continental Europe</span><b>${n}</b><small>of ${COUNTRIES.length}</small></div>`;
    host.querySelectorAll<HTMLButtonElement>('.wx-eras button').forEach((b) => b.classList.toggle('active', +b.dataset.era! === st.era));
    $<HTMLInputElement>('#c-dc').checked = st.dc;
  }

  let built: WhoMode | null = null;
  function build() {
    built = st.mode;
    const ctl = $('#wx-controls'), note = $('#wx-note');
    if (st.mode === 'roles') {
      ctl.innerHTML = `<span class="seg wx-flows" role="group" aria-label="Flow">${(Object.keys(FLOW) as Flow[]).map((f) => `<button data-flow="${f}"><i style="background:${FLOW[f].color}"></i>${FLOW[f].name}</button>`).join('')}</span>`;
      ctl.querySelectorAll<HTMLButtonElement>('[data-flow]').forEach((b) => b.addEventListener('click', () => { st.flow = b.dataset.flow as Flow; render(); }));
      note.textContent = 'German market roles, simplified. Many companies hold several roles at once, for example a Stadtwerk that is supplier, balance responsible party and, through a separate subsidiary, distribution operator.';
    } else if (st.mode === 'germany') {
      ctl.innerHTML = '';
      note.textContent = 'Tile map, one square per federal state, coloured by the TSO that runs most of its extra-high-voltage grid. Control areas follow the networks, not state borders.';
    } else {
      ctl.innerHTML = `<span class="seg wx-eras" role="group" aria-label="Period">${ERAS.map((e, i) => `<button data-era="${i}">${e}</button>`).join('')}</span>
        <label class="switch"><input type="checkbox" id="c-dc"><span>DC links</span></label>`;
      ctl.querySelectorAll<HTMLButtonElement>('[data-era]').forEach((b) => b.addEventListener('click', () => { st.era = +b.dataset.era!; render(); }));
      $<HTMLInputElement>('#c-dc').addEventListener('change', (e) => { st.dc = (e.target as HTMLInputElement).checked; render(); });
      note.textContent = 'Tile map, one square per country (Denmark in two parts), not to scale. DC links shown are a selection of well-known interconnectors.';
    }
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.wx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode !== 'roles') $('.wx-canvas').classList.remove('tall');
    if (st.mode === 'roles') drawRoles(); else if (st.mode === 'germany') drawGermany(); else drawEurope();
  }
  let wasTall: boolean | null = null;
  const ro = new ResizeObserver(() => { const t = svg.parentElement!.clientWidth < 560; if (st.mode === 'roles' && t !== wasTall) { wasTall = t; render(); } });
  ro.observe($('.wx-canvas'));
  render();
  return {
    applyPreset(name) { st = (WHO_PRESETS[name] || ((s: WhoState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
