// Home: the learning path laid out on two scales, space (house to continent) and time (milliseconds to years).
import { content } from '../content';
import { store } from '../ui/store';
import { LAST_KEY, readHref, readTitle, CASE_ORDER } from './reading';

const SPACE = ['House', 'Street', 'Town', 'Region', 'Country', 'Synchronous area'];
const TIME = ['Milliseconds', 'Seconds', 'Minutes', 'Hours', 'Years'];
const TIME_NOTE = ['protection', 'inertia, FCR', 'aFRR, mFRR', 'markets, PyPSA time step', 'grid expansion'];

export function renderHome(root: HTMLElement) {
  root.className = 'home';
  const last = store.get(LAST_KEY);
  const chapters = content.chapters;
  const W = 760, H = 430, L = 130, T = 20, R = 20, B = 70;
  const cw = (W - L - R) / TIME.length;
  const rh = (H - T - B) / SPACE.length;
  const xOf = (t: number) => L + (t + 0.5) * cw;
  const yOf = (s: number) => H - B - (s + 0.5) * rh;

  // offset chapters that share a cell so their markers do not overlap
  const seen = new Map<string, number>();
  const marks = chapters.map((c) => {
    const t = (c.time[0] + c.time[1]) / 2;
    const s = (c.space[0] + c.space[1]) / 2;
    const key = `${t}|${s}`;
    const k = seen.get(key) ?? 0;
    seen.set(key, k + 1);
    const x0 = xOf(c.time[0]) - cw * 0.42, x1 = xOf(c.time[1]) + cw * 0.42;
    const y0 = yOf(c.space[1]) - rh * 0.42, y1 = yOf(c.space[0]) + rh * 0.42;
    return { c, x: xOf(t) + (k % 3) * 26 - 26 * Math.min(1, k), y: yOf(s) + Math.floor(k / 3) * 26, box: [x0, y0, x1 - x0, y1 - y0] };
  });

  const chart = `<svg viewBox="0 0 ${W} ${H}" class="scales" role="group" aria-label="Chapters placed on a space scale and a time scale">
    ${TIME.map((t, i) => `<rect x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}" class="col ${i % 2 ? 'alt' : ''}"/>
      <text x="${xOf(i)}" y="${H - B + 22}" class="axis">${t}</text><text x="${xOf(i)}" y="${H - B + 38}" class="axis-note">${TIME_NOTE[i]}</text>`).join('')}
    ${SPACE.map((s, i) => `<line x1="${L}" x2="${W - R}" y1="${yOf(i)}" y2="${yOf(i)}" class="row"/><text x="${L - 10}" y="${yOf(i) + 4}" class="axis" text-anchor="end">${s}</text>`).join('')}
    <text x="${L + (W - L - R) / 2}" y="${H - 8}" class="axis-title">Time scale</text>
    <text x="16" y="${T + (H - T - B) / 2}" class="axis-title" transform="rotate(-90 16 ${T + (H - T - B) / 2})">Space scale</text>
    ${marks.map((m) => `<rect class="span ${m.c.status}" data-n="${m.c.n}" x="${m.box[0]}" y="${m.box[1]}" width="${m.box[2]}" height="${m.box[3]}" rx="10"/>`).join('')}
    ${marks.map((m) => `<a href="${m.c.status === 'built' ? `#/ch/${m.c.n}` : `#chapter-${m.c.n}`}" class="mark ${m.c.status}" data-n="${m.c.n}"><circle cx="${m.x}" cy="${m.y}" r="12"/><text x="${m.x}" y="${m.y + 4}">${m.c.n}</text><title>${m.c.n}. ${m.c.title}</title></a>`).join('')}
  </svg>`;

  root.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <h1>Anatomy of a Grid</h1>
        <p class="hero-lede">How electricity gets from a power station to your kettle, how the European system stays in balance every second, and how models such as PyPSA turn all of it into equations.</p>
        <p>Every chapter is a long text to <strong>read</strong>, with an <strong>explorer</strong> to try things out. Each goes from the plain explanation to the engineer's view and to how models such as PyPSA represent it. Every number is sourced.</p>
        <div class="hero-actions">
          ${last && content.reads[last] ? `<a class="btn primary big" href="${readHref(last)}">Continue reading: ${readTitle(last)}</a><a class="btn big" href="#/story">The whole story</a>` : `<a class="btn primary big" href="#/story">Start with the whole story</a><a class="btn big" href="#/ch/0">Chapter 0: Foundations</a>`}
        </div>
      </div>
      <div class="hero-chart">
        ${chart}
        <p class="caption">Each chapter sits where it acts on the two scales. Chapter 1 covers the hourly picture from the house to the country; chapter 3 the seconds and minutes of the whole synchronous area.</p>
      </div>
    </section>
    <section class="chapters">
      <h2>The learning path</h2>
      <div class="cards">
          <article class="card built" id="chapter-0">
            <div class="card-n">0</div>
            <h3><a href="#/ch/0">Foundations</a></h3>
            <p class="q">What do the other chapters quietly assume?</p>
            <ul><li>Energy and power, units and orders of magnitude.</li><li>Sine waves, angles and just enough complex numbers for phasors.</li><li>What an optimisation model is and what it gives back.</li></ul>
            <div class="card-foot"><a class="btn primary" href="#/ch/0">Read</a></div>
          </article>
        ${chapters.map((c) => `
          <article class="card ${c.status}" id="chapter-${c.n}" data-n="${c.n}">
            <div class="card-n">${c.n}</div>
            <h3>${c.status === 'built' ? `<a href="#/ch/${c.n}/read">${c.title}</a>` : c.title}</h3>
            <p class="q">${c.question}</p>
            <ul>${c.objectives.map((o) => `<li>${o}</li>`).join('')}</ul>
            <div class="card-foot">${c.status === 'built' ? `${content.reads[`ch${String(c.n).padStart(2, '0')}`] ? `<a class="btn primary" href="#/ch/${c.n}/read">Read</a> ` : ''}<a class="btn" href="#/ch/${c.n}">${c.n === 1 ? 'Journey' : 'Explorer'}</a>` : '<span class="soon">Planned</span>'}</div>
          </article>`).join('')}
      </div>
    </section>
    <section class="chapters home-cases">
      <h2>Anatomy of an event</h2>
      <p class="muted">Real events told step by step, from an ice storm and a typhoon to a continental blackout, each tying several chapters together. <a href="#/cases">All case studies</a></p>
      <div class="case-strip">${CASE_ORDER().map((k) => { const r = content.reads[k]; return `<a class="case-chip" href="${readHref(k)}"><span class="case-when">${r.meta!.when}</span><strong>${r.title}</strong><span class="case-where">${r.meta!.where}</span></a>`; }).join('')}</div>
    </section>`;

  // link hover between chart and cards
  const hl = (n: string | null) => root.querySelectorAll<SVGElement | HTMLElement>('[data-n]').forEach((e) => e.classList.toggle('hl', e.dataset.n === n));
  root.querySelectorAll<HTMLElement>('[data-n]').forEach((e) => {
    e.addEventListener('mouseenter', () => hl(e.dataset.n!));
    e.addEventListener('mouseleave', () => hl(null));
  });
}
