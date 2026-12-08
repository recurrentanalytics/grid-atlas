// Concept map: the core ideas of the atlas in five layers, from physics to models, with labelled
// links that read as sentences. Data: content/concepts.yaml. Route: #/concepts[/<term>]
import { content, glossaryById } from '../content';

interface Node { id: string; layer: string; ch: number; label?: string }
interface Link { from: string; label: string; to: string }

const W = 1240, ROW = 128, TOP = 40, LEFT = 190;
const LAYER_COL: Record<string, string> = { physics: '#8cc4ff', equipment: '#f0c94a', operation: '#4cc38a', markets: '#ff9f6b', models: '#c9a8ff' };
const name = (id: string) => (glossaryById.get(id)?.en ?? id).replace(/\s*\([^)]*\)/g, '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const readHref = (ch: number) => (ch === 0 ? '#/ch/0' : `#/ch/${ch}/read`);

/** Split a label into at most two lines of roughly equal length. */
function lines(label: string): string[] {
  if (label.length <= 13 || !label.includes(' ')) return [label];
  const words = label.split(' ');
  let best = [label], score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const s = Math.max(a.length, b.length);
    if (s < score) { score = s; best = [a, b]; }
  }
  return best;
}

export function renderConcepts(root: HTMLElement, focus?: string) {
  const { layers, nodes, links } = content.concepts as { layers: { id: string; label: string }[]; nodes: Node[]; links: Link[] };
  root.className = 'page concepts-page';
  const pos = new Map<string, { x: number; y: number }>();
  layers.forEach((l, li) => {
    const row = nodes.filter((n) => n.layer === l.id);
    const step = (W - LEFT - 40) / row.length;
    row.forEach((n, i) => pos.set(n.id, { x: LEFT + step * (i + 0.5), y: TOP + li * ROW + ROW / 2 }));
  });
  const H = TOP + layers.length * ROW + 20;
  const path = (l: Link) => {
    const a = pos.get(l.from)!, b = pos.get(l.to)!;
    if (Math.abs(a.y - b.y) < 1) { const h = Math.min(60, 18 + Math.abs(b.x - a.x) * 0.18); return `M${a.x},${a.y - 16} C${a.x},${a.y - 16 - h} ${b.x},${b.y - 16 - h} ${b.x},${b.y - 16}`; }
    const my = (a.y + b.y) / 2;
    return `M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y}`;
  };

  root.innerHTML = `<div class="page-inner wide">
    <h1>How the ideas connect</h1>
    <p class="page-lede">The core ideas of the atlas in five layers, from the physics at the top to the models at the bottom. Each link reads as a sentence. Click an idea to see every link into it and out of it, then follow it to the chapter that explains it.</p>
    <div class="cmap-wrap">
      <div class="cmap-scroll">
        <svg class="cmap" viewBox="0 0 ${W} ${H}" role="group" aria-label="Concept map">
          ${layers.map((l, i) => `<g class="cmap-layer"><rect x="0" y="${TOP + i * ROW + 4}" width="${W}" height="${ROW - 8}" rx="10"/><text x="16" y="${TOP + i * ROW + ROW / 2 + 5}" fill="${LAYER_COL[l.id]}">${l.label}</text></g>`).join('')}
          <g class="cmap-links">${links.map((l, i) => `<path d="${path(l)}" data-i="${i}" data-from="${l.from}" data-to="${l.to}" marker-end="url(#cmap-arrow)"/>`).join('')}</g>
          <defs><marker id="cmap-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>
          <g class="cmap-nodes">${nodes.map((n) => {
            const p = pos.get(n.id)!; const ls = lines(n.label ?? name(n.id));
            const w = Math.max(...ls.map((s) => s.length)) * 7.4 + 22, h = ls.length * 16 + 14;
            return `<g class="cmap-node" data-id="${n.id}" tabindex="0" role="button" aria-label="${esc(name(n.id))}" transform="translate(${p.x},${p.y})">
              <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" style="--c:${LAYER_COL[n.layer]}"/>
              ${ls.map((s, i) => `<text y="${(i - (ls.length - 1) / 2) * 16 + 5}">${esc(s)}</text>`).join('')}</g>`;
          }).join('')}</g>
        </svg>
      </div>
      <aside class="cmap-panel" aria-live="polite"></aside>
    </div>
  </div>`;

  const svg = root.querySelector('svg')!;
  const panel = root.querySelector('.cmap-panel') as HTMLElement;
  const short = (id: string) => nodes.find((n) => n.id === id)?.label ?? name(id);
  const sentence = (l: Link, self: string) => {
    const part = (id: string) => (id === self ? `<strong>${esc(short(id))}</strong>` : `<a href="#/concepts/${id}" data-go="${id}">${esc(short(id))}</a>`);
    return `${part(l.from)} ${esc(l.label)} ${part(l.to)}.`;
  };
  function select(id: string | null, push = true) {
    svg.classList.toggle('has-sel', !!id);
    const near = new Set<string>(id ? [id] : []);
    svg.querySelectorAll<SVGPathElement>('.cmap-links path').forEach((p) => {
      const on = !!id && (p.dataset.from === id || p.dataset.to === id);
      p.classList.toggle('on', on);
      if (on) { near.add(p.dataset.from!); near.add(p.dataset.to!); }
    });
    svg.querySelectorAll<SVGGElement>('.cmap-node').forEach((g) => { g.classList.toggle('near', near.has(g.dataset.id!)); g.classList.toggle('sel', g.dataset.id === id); });
    if (push) history.replaceState(null, '', id ? `#/concepts/${id}` : '#/concepts');
    if (!id) {
      panel.innerHTML = `<h2>Start anywhere</h2><p class="muted">A good first path: <a href="#/concepts/frequency" data-go="frequency">frequency</a>, then <a href="#/concepts/inertia" data-go="inertia">inertia</a>, then <a href="#/concepts/fcr" data-go="fcr">frequency containment reserve</a>. Or start at the bottom with <a href="#/concepts/nodal-price" data-go="nodal-price">nodal prices</a> and climb up to the physics they rest on.</p><ul class="cmap-key">${layers.map((l) => `<li><i style="--c:${LAYER_COL[l.id]}"></i>${l.label}</li>`).join('')}</ul>`;
    } else {
      const n = nodes.find((x) => x.id === id)!; const g = glossaryById.get(id);
      const out = links.filter((l) => l.from === id), inn = links.filter((l) => l.to === id);
      panel.innerHTML = `<p class="cmap-layer-tag" style="--c:${LAYER_COL[n.layer]}">${layers.find((l) => l.id === n.layer)!.label}</p>
        <h2>${esc(g?.en ?? id)}${g?.de ? ` <span class="de">${g.de}</span>` : ''}</h2>
        <p>${g?.short ?? ''}</p>
        ${inn.length ? `<h3>Linked from</h3><ul>${inn.map((l) => `<li>${sentence(l, id)}</li>`).join('')}</ul>` : ''}
        ${out.length ? `<h3>Leads to</h3><ul>${out.map((l) => `<li>${sentence(l, id)}</li>`).join('')}</ul>` : ''}
        <p class="cmap-go"><a class="btn primary" href="${readHref(n.ch)}">Read chapter ${n.ch}</a> <a class="btn" href="#/glossary/${id}">Glossary</a></p>`;
    }
    panel.querySelectorAll<HTMLAnchorElement>('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); select(a.dataset.go!); }));
  }
  svg.querySelectorAll<SVGGElement>('.cmap-node').forEach((g) => {
    const go = () => select(g.classList.contains('sel') ? null : g.dataset.id!);
    g.addEventListener('click', go);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  select(focus && nodes.some((n) => n.id === focus) ? focus : null, false);
  return { update: (p: string[]) => select(p[0] && nodes.some((n) => n.id === p[0]) ? p[0] : null, false) };
}
