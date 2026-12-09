import './style.css';
import { renderHome } from './views/home';
import { renderChapter1 } from './views/chapter1';
import { renderSectionChapter, lazyStage, type SectionChapterConfig } from './views/sectionChapter';
import { renderReading } from './views/reading';
import { renderCases, renderDeepDives } from './views/cases';
import { renderConcepts } from './views/concepts';
import { STAGES } from './stages';
import { renderGlossary } from './views/glossary';
import { renderSources } from './views/sources';
import { renderAbout } from './views/about';
import { initPopover } from './ui/popover';

const view = document.getElementById('view') as HTMLElement;

/** A view may keep itself alive across hash changes that stay within it (chapter tabs, stop selection). */
export interface ViewHandle { update?: (parts: string[]) => void; destroy?: () => void }
let current: { key: string; handle: ViewHandle } | null = null;

const CHAPTERS = Array.from({ length: 14 }, (_, i) => String(i));

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/').filter(Boolean).map(decodeURIComponent);
  const isCh = parts[0] === 'ch' && CHAPTERS.includes(parts[1]);
  const n = isCh ? +parts[1] : -1;
  const reading = isCh && (n === 0 || parts[2] === 'read');
  // a chapter's reading text is its own view; the explorer, journey and check tabs share another
  const key = reading ? `read${n}` : isCh ? `ch${n}` : parts[0] || 'home';
  const nav = isCh ? `ch${n}` : key === 'case' ? 'cases' : key === 'deep' ? 'deep' : key === 'geography' ? 'map' : ['glossary', 'sources', 'about', 'story', 'cases', 'map', 'concepts', 'geography'].includes(key) ? key : 'home';
  document.querySelectorAll<HTMLAnchorElement>('#mainnav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));

  const sub = reading ? parts.slice(n === 0 ? 2 : 3) : isCh ? parts.slice(2) : key === 'case' || (key === 'deep' && parts[1]) ? parts.slice(2) : parts.slice(1);
  const viewKey = key === 'case' || (key === 'deep' && parts[1]) ? `${key}/${parts[1]}` : key;
  if (current && current.key === viewKey && current.handle.update) { current.handle.update(sub); return; }
  current?.handle.destroy?.();
  view.className = '';
  view.innerHTML = '';
  window.scrollTo(0, 0);
  let handle: ViewHandle = {};
  const ck = `ch${String(n).padStart(2, '0')}`;
  if (reading) handle = renderReading(view, ck, sub);
  else if (key === 'story') handle = renderReading(view, 'story', sub);
  else if (key === 'case') handle = renderReading(view, `case-${parts[1]}`, sub);
  else if (key === 'cases') renderCases(view);
  else if (key === 'deep' && parts[1]) handle = renderReading(view, `deep-${parts[1]}`, sub);
  else if (key === 'deep') renderDeepDives(view);
  else if (key === 'geography') handle = renderReading(view, 'geography', sub);
  else if (key === 'concepts') handle = renderConcepts(view, parts[1]);
  else if (key === 'map') {
    let inner: ViewHandle | null = null, gone = false;
    import('./views/gridMap').then((m) => { if (!gone) inner = m.renderGridMap(view, sub); });
    handle = { update: (p: string[]) => inner?.update?.(p), destroy: () => { gone = true; inner?.destroy?.(); } };
  }
  else if (n === 1) handle = renderChapter1(view, sub);
  else if (isCh && STAGES[ck]) handle = renderSectionChapter(view, sub, { key: ck as SectionChapterConfig['key'], stageLabel: STAGES[ck].label, createStage: lazyStage(STAGES[ck].load) });
  else if (key === 'glossary') handle = renderGlossary(view, parts[1]);
  else if (key === 'sources') handle = renderSources(view, parts[1]);
  else if (key === 'about') renderAbout(view);
  else renderHome(view);
  current = { key: viewKey, handle };
}

window.addEventListener('hashchange', route);
initPopover();
route();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
