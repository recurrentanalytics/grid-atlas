// One shared popover for glossary terms and citations. Hover shows it on desktop; a tap or click pins it
// (so it also works on touch screens), with a link to the full entry.
import { glossaryById, sourceById, formatSource, STATUS_INFO } from '../content';

const PSEUDO_TEXT: Record<string, string> = {
  derived: '<strong>Calculated.</strong> Derived in the text from the stated formula and the cited inputs.',
  assume: '<strong>Assumption.</strong> A value chosen for the worked example, not a claim about the real system.',
};

let pop: HTMLElement;
let pinned: Element | null = null;

function contentFor(el: Element): string | null {
  const term = (el as HTMLElement).dataset.term;
  if (term) {
    const t = glossaryById.get(term);
    if (!t) return null;
    return `<div class="pop-title">${t.en} <span class="de">${t.de}</span></div><div class="pop-body">${t.short}</div><a class="pop-more" href="#/glossary/${t.id}">Glossary entry</a>`;
  }
  const src = (el as HTMLElement).dataset.src;
  if (src) {
    const s = sourceById.get(src);
    if (!s) return null;
    return `<div class="pop-title">[${s.n}] <span class="status s-${s.status}">${STATUS_INFO[s.status].label}</span></div><div class="pop-body">${formatSource(s)}</div><a class="pop-more" href="#/sources/${s.id}">In the library</a>`;
  }
  const pseudo = (el as HTMLElement).dataset.pseudo;
  if (pseudo) return `<div class="pop-body">${PSEUDO_TEXT[pseudo]}</div>`;
  return null;
}

function show(el: Element) {
  const html = contentFor(el);
  if (!html) return;
  pop.innerHTML = html;
  pop.hidden = false;
  const r = el.getBoundingClientRect();
  const w = Math.min(340, window.innerWidth - 16);
  pop.style.width = w + 'px';
  let left = r.left + r.width / 2 - w / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  pop.style.left = left + 'px';
  const below = r.bottom + 8;
  pop.style.top = '0px';
  const h = pop.offsetHeight;
  pop.style.top = (below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : below) + 'px';
}
function hide() { pop.hidden = true; pinned = null; }

const SEL = '.gl, .cite-link, .cite-pseudo';

export function initPopover() {
  pop = document.getElementById('popover') as HTMLElement;
  document.addEventListener('mouseover', (e) => {
    if (pinned) return;
    const el = (e.target as Element).closest?.(SEL);
    if (el) show(el); else if (!(e.target as Element).closest?.('#popover')) hide();
  });
  document.addEventListener('click', (e) => {
    const target = e.target as Element;
    if (target.closest('#popover')) { if (target.closest('a')) hide(); return; }
    const el = target.closest(SEL);
    if (el) {
      e.preventDefault();
      if (pinned === el) { hide(); return; }
      show(el); pinned = el;
      return;
    }
    hide();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  window.addEventListener('hashchange', hide);
  window.addEventListener('scroll', () => { if (!pinned) hide(); }, true);
}
