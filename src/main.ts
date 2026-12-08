import './style.css';
import { renderHome } from './views/home';
import { renderChapter1 } from './views/chapter1';
import { renderSectionChapter } from './views/sectionChapter';
import { createFreqSim } from './views/freqSim';
import { createPhasorExplorer } from './views/phasorExplorer';
import { createGenExplorer } from './views/genExplorer';
import { createSubstationExplorer } from './views/substationExplorer';
import { createLineExplorer } from './views/lineExplorer';
import { createWhoExplorer } from './views/whoExplorer';
import { createOpsExplorer } from './views/opsExplorer';
import { createMarketExplorer } from './views/marketExplorer';
import { createTransitionExplorer } from './views/transitionExplorer';
import { createNetworkExplorer } from './views/networkExplorer';
import { createReportExplorer } from './views/reportExplorer';
import { createStreetExplorer } from './views/streetExplorer';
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
  else if (key === 'ch2') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch02', stageLabel: 'Explorer', createStage: createPhasorExplorer });
  else if (key === 'ch3') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch03', stageLabel: 'Simulator', createStage: createFreqSim });
  else if (key === 'ch4') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch04', stageLabel: 'Explorer', createStage: createGenExplorer });
  else if (key === 'ch5') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch05', stageLabel: 'Explorer', createStage: createSubstationExplorer });
  else if (key === 'ch6') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch06', stageLabel: 'Explorer', createStage: createLineExplorer });
  else if (key === 'ch7') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch07', stageLabel: 'Explorer', createStage: createWhoExplorer });
  else if (key === 'ch8') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch08', stageLabel: 'Explorer', createStage: createOpsExplorer });
  else if (key === 'ch9') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch09', stageLabel: 'Explorer', createStage: createMarketExplorer });
  else if (key === 'ch10') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch10', stageLabel: 'Explorer', createStage: createTransitionExplorer });
  else if (key === 'ch11') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch11', stageLabel: 'Explorer', createStage: createNetworkExplorer });
  else if (key === 'ch12') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch12', stageLabel: 'Explorer', createStage: createReportExplorer });
  else if (key === 'ch13') handle = renderSectionChapter(view, parts.slice(2), { key: 'ch13', stageLabel: 'Explorer', createStage: createStreetExplorer });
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
