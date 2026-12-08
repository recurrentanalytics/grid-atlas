// The interactive explorer of each chapter, loaded on demand. Shared by the explorer tab and the reading view.
import type { Stage } from './views/sectionChapter';

export type StageLoader = () => Promise<(host: HTMLElement) => Stage>;

export const STAGES: Record<string, { label: string; load: StageLoader }> = {
  ch02: { label: 'Explorer', load: () => import('./views/phasorExplorer').then((x) => x.createPhasorExplorer) },
  ch03: { label: 'Simulator', load: () => import('./views/freqSim').then((x) => x.createFreqSim) },
  ch04: { label: 'Explorer', load: () => import('./views/genExplorer').then((x) => x.createGenExplorer) },
  ch05: { label: 'Explorer', load: () => import('./views/substationExplorer').then((x) => x.createSubstationExplorer) },
  ch06: { label: 'Explorer', load: () => import('./views/lineExplorer').then((x) => x.createLineExplorer) },
  ch07: { label: 'Explorer', load: () => import('./views/whoExplorer').then((x) => x.createWhoExplorer) },
  ch08: { label: 'Explorer', load: () => import('./views/opsExplorer').then((x) => x.createOpsExplorer) },
  ch09: { label: 'Explorer', load: () => import('./views/marketExplorer').then((x) => x.createMarketExplorer) },
  ch10: { label: 'Explorer', load: () => import('./views/transitionExplorer').then((x) => x.createTransitionExplorer) },
  ch11: { label: 'Explorer', load: () => import('./views/networkExplorer').then((x) => x.createNetworkExplorer) },
  ch12: { label: 'Explorer', load: () => import('./views/reportExplorer').then((x) => x.createReportExplorer) },
  ch13: { label: 'Explorer', load: () => import('./views/streetExplorer').then((x) => x.createStreetExplorer) },
};
