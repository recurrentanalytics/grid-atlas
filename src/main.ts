import './style.css';
import { renderHome } from './views/home';
import { renderChapter1 } from './views/chapter1';
import { renderChapter3 } from './views/chapter3';
import { renderGlossary } from './views/glossary';
import { renderSources } from './views/sources';
import { renderAbout } from './views/about';
import { initPopover } from './ui/popover';

const view = document.getElementById('view') as HTMLElement;

/** A view may keep itself alive across hash changes that stay within it (chapter tabs, stop selection). */
export interface ViewHandle { update?: (parts: string[]) => void; destroy?: () => void }
let current: { key: string; handle: ViewHandle } | null = null;

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/').filter(Boolean).map(decodeURIComponent);
  const key = parts[0] === 'ch' && (parts[1] === '1' || parts[1] === '3') ? `ch${parts[1]}` : parts[0] || 'home';
  const nav = key === 'ch1' || key === 'ch3' ? key : ['glossary', 'sources', 'about'].includes(key) ? key : 'home';
  document.querySelectorAll<HTMLAnchorElement>('#mainnav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));

  if (current && current.key === key && current.handle.update) { current.handle.update(parts.slice(key.startsWith('ch') ? 2 : 1)); return; }
  current?.handle.destroy?.();
  view.className = '';
  view.innerHTML = '';
  window.scrollTo(0, 0);
  let handle: ViewHandle = {};
  if (key === 'ch1') handle = renderChapter1(view, parts.slice(2));
  else if (key === 'ch3') handle = renderChapter3(view, parts.slice(2));
  else if (key === 'glossary') handle = renderGlossary(view, parts[1]);
  else if (key === 'sources') handle = renderSources(view, parts[1]);
  else if (key === 'about') renderAbout(view);
  else renderHome(view);
  current = { key, handle };
}

window.addEventListener('hashchange', route);
initPopover();
route();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
