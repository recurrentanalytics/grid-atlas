// Reading view: the long-form text of a chapter (content/read/<key>.md), with a table of contents,
// sidenotes, a depth control and explorers embedded as figures.
// Routes: #/ch/<n>/read[/<heading>], #/ch/0[/<heading>], #/story[/<heading>], #/case/<id>[/<heading>]
import { content, sourceById, formatSource, loadReadHtml } from '../content';
import { store } from '../ui/store';
import { STAGES } from '../stages';
import { lazyStage, type Stage } from './sectionChapter';

type Depth = 'story' | 'engineer' | 'model';
const DEPTH_KEY = 'grid-atlas.depth';
const POS_KEY = 'grid-atlas.readpos.';
export const LAST_KEY = 'grid-atlas.lastread';
const DEPTHS: { id: Depth; label: string; title: string }[] = [
  { id: 'story', label: 'Main text', title: 'Only the main text and its explanation boxes' },
  { id: 'engineer', label: '+ Engineer', title: "Add the engineer's view: more physics and more maths" },
  { id: 'model', label: '+ Model', title: 'Add how PyPSA and PyPSA-Eur represent it' },
];
const getDepth = (): Depth => { const d = store.get(DEPTH_KEY); return d === 'story' || d === 'engineer' ? d : 'model'; };

/** The depth control's markup; shared by every page that shows a reading text. */
export const depthControlHtml = () => `<div class="depth" role="group" aria-label="Reading depth">
            <span class="depth-label">Depth</span>
            ${DEPTHS.map((d) => `<button type="button" data-depth="${d.id}" title="${d.title}">${d.label}</button>`).join('')}
          </div>`;

/** Wire the depth buttons inside root to an article; the choice is remembered across pages. */
export function wireDepth(root: HTMLElement, article: HTMLElement) {
  const setDepth = (d: Depth) => {
    store.set(DEPTH_KEY, d);
    article.dataset.depth = d;
    root.querySelectorAll<HTMLButtonElement>('.depth button').forEach((b) => b.classList.toggle('active', b.dataset.depth === d));
  };
  setDepth(getDepth());
  root.querySelectorAll<HTMLButtonElement>('.depth button').forEach((b) => b.addEventListener('click', () => setDepth(b.dataset.depth as Depth)));
}

/** The reading order: the whole story, then chapters 0 to 13. */
export const READ_ORDER = ['story', ...Array.from({ length: 14 }, (_, i) => `ch${String(i).padStart(2, '0')}`)];
/** Case studies, in their own order. */
const seriesOrder = (prefix: string) => Object.keys(content.reads).filter((k) => k.startsWith(prefix)).sort((a, b) => content.reads[a].meta!.order - content.reads[b].meta!.order);
export const CASE_ORDER = () => seriesOrder('case-');
/** Deep dives: one hard idea per text, in their own order. */
export const DEEP_ORDER = () => seriesOrder('deep-');
export const readHref = (key: string, anchor?: string) => {
  const base = key === 'story' ? '#/story' : key === 'geography' ? '#/geography' : key.startsWith('case-') ? `#/case/${key.slice(5)}` : key.startsWith('deep-') ? `#/deep/${key.slice(5)}` : key === 'ch00' ? '#/ch/0' : `#/ch/${+key.slice(2)}/read`;
  return anchor ? `${base}/${anchor}` : base;
};
export const readTitle = (key: string) => content.reads[key]?.title ?? '';

function tabsFor(n: number) {
  if (n === 1) return `<a role="tab" class="active" href="#/ch/1/read">Read</a><a role="tab" href="#/ch/1">Journey</a><a role="tab" href="#/ch/1/transformer">Transformer</a><a role="tab" href="#/ch/1/check">Check</a>`;
  const key = `ch${String(n).padStart(2, '0')}`;
  const st = STAGES[key];
  return `<a role="tab" class="active" href="#/ch/${n}/read">Read</a>${st ? `<a role="tab" href="#/ch/${n}">${st.label}</a>` : ''}<a role="tab" href="#/ch/${n}/check">Check</a>`;
}

export function renderReading(root: HTMLElement, key: string, parts: string[]) {
  const r = content.reads[key];
  root.className = 'reading';
  if (!r) { root.innerHTML = '<p class="loading">This reading text is not written yet.</p>'; return {}; }
  const isCase = key.startsWith('case-');
  const isGeo = key === 'geography';
  const isDeep = key.startsWith('deep-');
  const n = /^ch\d\d$/.test(key) ? +key.slice(2) : null;
  const order = isCase ? CASE_ORDER() : isDeep ? DEEP_ORDER() : READ_ORDER;
  const idx = order.indexOf(key);
  const prev = idx < 0 ? undefined : order[idx - 1], next = idx < 0 ? undefined : order[idx + 1];
  const kicker = key === 'story' ? 'Overview' : isGeo ? 'Map companion' : isDeep ? `Deep dive ${order.indexOf(key) + 1} · ${r.meta!.kind}` : isCase ? `Case study · ${r.meta!.when}` : `Chapter ${n}`;
  const caseHead = isDeep ? `<div class="case-meta"><span class="case-chs">Builds on chapters: ${r.meta!.chapters.map((c) => `<a href="${readHref(`ch${String(c).padStart(2, '0')}`)}">${c}</a>`).join(' ')}</span></div>` : isCase ? `<div class="case-meta"><span>${r.meta!.where}</span><span class="case-kind">${r.meta!.kind}</span><span class="case-chs">Chapters involved: ${r.meta!.chapters.map((c) => `<a href="${readHref(`ch${String(c).padStart(2, '0')}`)}">${c}</a>`).join(' ')}</span></div>` : '';
  store.set(LAST_KEY, key);

  root.innerHTML = `
    <div class="ch-head read-head">
      <div class="ch-title"><span class="ch-num">${kicker} · reading, about ${r.minutes} min</span><h1>${r.title}</h1>${r.subtitle ? `<p class="ch-sub">${r.subtitle}</p>` : ''}${caseHead}</div>
      ${n && n > 0 ? `<div class="tabs" role="tablist">${tabsFor(n)}</div>` : ''}
    </div>
    <div class="read-grid">
      <nav class="read-toc" aria-label="Contents of this text">
        <div class="read-toc-inner">
          ${depthControlHtml()}
          <ol>${r.toc.map((t) => `<li><a href="${readHref(key, t.id)}" data-id="${t.id}">${t.title}</a></li>`).join('')}${r.further.length ? `<li><a href="${readHref(key, 'read-further')}" data-id="read-further">Read further</a></li>` : ''}</ol>
        </div>
      </nav>
      <article class="read-article prose">
        ${r.needs.length ? `<aside class="read-needs"><strong>Before you start.</strong> This text builds on:<ul>${r.needs.map((x) => `<li>${x}</li>`).join('')}</ul></aside>` : ''}
        <div class="read-body"><p class="loading">Loading the text&#8230;</p></div>
        ${r.further.length ? `<h2 id="r-read-further" tabindex="-1">Read further</h2><ul class="further">${r.further.map((f) => { const s = sourceById.get(f.src)!; return `<li><div class="further-ref"><a href="#/sources/${s.id}">[${s.n}]</a> ${formatSource(s)}${s.url ? ` <a class="ext" href="${s.url}" target="_blank" rel="noopener">link</a>` : ''}</div><div class="further-note">${f.note}</div></li>`; }).join('')}</ul>` : ''}
        <nav class="read-next" aria-label="Reading order">
          ${prev ? `<a class="btn" href="${readHref(prev)}">&#8592; ${readTitle(prev)}</a>` : '<span></span>'}
          ${next ? `<a class="btn primary" href="${readHref(next)}">${readTitle(next)} &#8594;</a>` : isCase ? '<a class="btn" href="#/cases">All case studies</a>' : isGeo ? '<a class="btn" href="#/map">Open the full map</a>' : isDeep ? '<a class="btn" href="#/deep">All deep dives</a>' : '<a class="btn" href="#/">Back to the atlas</a>'}
        </nav>
      </article>
    </div>`;

  const article = root.querySelector('.read-article') as HTMLElement;
  wireDepth(root, article);

  let gone = false;
  let live: { fig: HTMLElement; stage: Pick<Stage, 'destroy'> } | null = null;
  const close = () => {
    if (!live) return;
    live.stage.destroy();
    live.fig.classList.remove('live');
    (live.fig.querySelector('.rfig-host') as HTMLElement).innerHTML = '';
    (live.fig.querySelector('.rfig-open') as HTMLButtonElement).textContent = live.fig.classList.contains('rmap') ? 'Open the map here' : 'Open the explorer here';
    live = null;
  };
  const links = new Map([...root.querySelectorAll<HTMLAnchorElement>('.read-toc a')].map((a) => [a.dataset.id!, a]));
  let heads: HTMLElement[] = [];
  const onScroll = () => {
    let cur = heads[0]?.id;
    for (const h of heads) if (h.getBoundingClientRect().top < 140) cur = h.id;
    links.forEach((a, id) => a.classList.toggle('active', `r-${id}` === cur));
    if (heads.length) store.set(POS_KEY + key, String(Math.round(window.scrollY)));
  };
  let ticking = false;
  const scrollListener = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } };
  window.addEventListener('scroll', scrollListener, { passive: true });

  function hydrate(html: string) {
    const body = article.querySelector('.read-body') as HTMLElement;
    body.outerHTML = html;
    // sidenotes: on narrow screens a tap opens the note below the line
    article.querySelectorAll<HTMLButtonElement>('.sn-ref').forEach((b) => b.addEventListener('click', () => {
      const open = b.parentElement!.classList.toggle('open');
      b.setAttribute('aria-expanded', String(open));
    }));

    // explorer figures: one live explorer at a time
    article.querySelectorAll<HTMLElement>('.rfig').forEach((fig) => {
      const btn = fig.querySelector('.rfig-open') as HTMLButtonElement;
      btn.addEventListener('click', () => {
        if (live?.fig === fig) { close(); return; }
        close();
        const host = fig.querySelector('.rfig-host') as HTMLElement;
        if (fig.classList.contains('rmap')) {
          // a map tour: the real-grid map, loaded on demand, opened on one view
          const slot = { destroy: () => {} };
          host.className = 'rfig-host';
          fig.classList.add('live');
          btn.textContent = 'Close the map';
          live = { fig, stage: { destroy: () => slot.destroy() } };
          import('./gridMap').then((m) => {
            if (live?.fig !== fig) return;
            const t = m.tourById(fig.dataset.tour!)!;
            slot.destroy = m.mountGridMap(host, { mode: t.mode, tour: t }).destroy;
          });
          return;
        }
        const sk = fig.dataset.stage || key;
        host.className = `rfig-host sec-chapter ch${+sk.slice(2)}`;
        host.innerHTML = '<section class="stage"></section>';
        const stage = lazyStage(STAGES[sk].load)(host.firstElementChild as HTMLElement);
        stage.applyPreset(fig.dataset.preset!);
        fig.classList.add('live');
        btn.textContent = 'Close the explorer';
        live = { fig, stage };
      });
    });
    heads = [...article.querySelectorAll<HTMLElement>('h2[id^="r-"]')];
  }

  function update(p: string[]) {
    const anchor = p[0];
    const target = anchor ? root.querySelector<HTMLElement>(`#r-${CSS.escape(anchor)}`) : null;
    if (target) { target.scrollIntoView({ block: 'start' }); target.focus({ preventScroll: true }); }
    else {
      const pos = +(store.get(POS_KEY + key) || 0);
      window.scrollTo(0, pos);
    }
    onScroll();
  }
  let pending: string[] | null = parts;
  loadReadHtml(key).then((html) => {
    if (gone) return;
    hydrate(html);
    requestAnimationFrame(() => { if (!gone && pending) update(pending); pending = null; });
  }).catch(() => { const b = article.querySelector('.read-body'); if (b) b.innerHTML = '<p class="loading">The text could not be loaded. Check the connection and reload.</p>'; });
  return {
    update(p: string[]) { if (pending) pending = p; else update(p); },
    destroy() { gone = true; close(); window.removeEventListener('scroll', scrollListener); },
  };
}
