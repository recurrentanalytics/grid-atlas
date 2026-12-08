import './style.css';
import { renderHome } from './views/home';
import { renderChapter1 } from './views/chapter1';
import { renderSectionChapter, lazyStage } from './views/sectionChapter';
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
  const key = parts[0] === 'ch' && ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'].includes(parts[1]) ? `ch${parts[1]}` : parts[0] || 'home';
  const nav = /^ch\d+$/.test(key) ? key : ['glossary', 'sources', 'about'].includes(key) ? key : 'home';
  document.querySelectorAll<HTMLAnchorElement>('#mainnav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));

  if (current && current.key === key && current.handle.update) { current.handle.update(parts.slice(key.startsWith('ch') ? 2 : 1)); return; }
  current?.handle.destroy?.();
  view.className = '';
  view.innerHTML = '';
  window.scrollTo(0, 0);
  let handle: ViewHandle = {};
  if (key === 'ch1') handle = renderChapter1(view, parts.slice(2));
  else if (key === 'ch2') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch02', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/phasorExplorer').then((x) => x.createPhasorExplorer)) });
  else if (key === 'ch3') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch03', stageLabel: 'Simulator', createStage: lazyStage(() => import('./views/freqSim').then((x) => x.createFreqSim)) });
  else if (key === 'ch4') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch04', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/genExplorer').then((x) => x.createGenExplorer)) });
  else if (key === 'ch5') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch05', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/substationExplorer').then((x) => x.createSubstationExplorer)) });
  else if (key === 'ch6') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch06', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/lineExplorer').then((x) => x.createLineExplorer)) });
  else if (key === 'ch7') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch07', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/whoExplorer').then((x) => x.createWhoExplorer)) });
  else if (key === 'ch8') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch08', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/opsExplorer').then((x) => x.createOpsExplorer)) });
  else if (key === 'ch9') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch09', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/marketExplorer').then((x) => x.createMarketExplorer)) });
  else if (key === 'ch10') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch10', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/transitionExplorer').then((x) => x.createTransitionExplorer)) });
  else if (key === 'ch11') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch11', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/networkExplorer').then((x) => x.createNetworkExplorer)) });
  else if (key === 'ch12') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch12', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/reportExplorer').then((x) => x.createReportExplorer)) });
  else if (key === 'ch13') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch13', stageLabel: 'Explorer', createStage: lazyStage(() => import('./views/streetExplorer').then((x) => x.createStreetExplorer)) });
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
