// Chapter 3 "Frequency, the heartbeat": simulator on the stage, explained sections in the side panel.
// Routes: #/ch/3, #/ch/3/s/<section>, #/ch/3/check
import { store } from '../ui/store';
import { content, type Layer } from '../content';
import { createFreqSim, type FreqSim } from './freqSim';
import { renderQuiz } from './quiz';

const LAYER_KEY = 'grid-atlas.layer';
const LAYER_LABEL: Record<Layer, string> = { simple: 'Simple', engineer: 'Engineer', model: 'Model' };
const getLayer = (): Layer => { const l = store.get(LAYER_KEY); return l === 'engineer' || l === 'model' ? l : 'simple'; };

export function renderChapter3(root: HTMLElement, parts: string[]) {
  const ch = content.ch03;
  const sections = ch.sections;
  const meta = content.chapters.find((c) => c.n === 3)!;
  root.className = 'chapter ch3';
  root.innerHTML = `
    <div class="ch-head">
      <div class="ch-title"><span class="ch-num">Chapter 3</span><h1>${ch.title}</h1><p class="ch-sub">${ch.subtitle}</p></div>
      <div class="tabs" role="tablist">
        <a role="tab" data-tab="sim" href="#/ch/3">Simulator</a>
        <a role="tab" data-tab="check" href="#/ch/3/check">Check</a>
      </div>
    </div>
    <div class="ch-body">
      <section class="stage" id="stage"></section>
      <aside class="side" id="side"></aside>
    </div>`;
  const stage = root.querySelector('#stage') as HTMLElement;
  const side = root.querySelector('#side') as HTMLElement;
  let tab: 'sim' | 'check' | null = null;
  let sim: FreqSim | null = null;
  let quizCleanup: (() => void) | null = null;

  function introPanel() {
    side.innerHTML = `<div class="panel-scroll">
      <h2>What you will be able to do</h2>
      <ul class="objectives">${meta.objectives.map((o) => `<li>${o}</li>`).join('')}</ul>
      <div class="prose">${ch.intro}</div>
      <div class="stop-list sections">
        <h3>Eight steps</h3>
        <ol>${sections.map((s) => `<li><a href="#/ch/3/s/${s.id}">${s.title}</a><div class="sec-lede">${s.lede}</div></li>`).join('')}</ol>
      </div>
      <div class="note why">${ch.why}</div>
      <h3>The model in one paragraph</h3>
      <div class="prose">${ch.modelSummary}</div>
    </div>`;
  }

  function sectionPanel(id: string) {
    const i = sections.findIndex((s) => s.id === id);
    const s = sections[i];
    const layer = getLayer();
    const prev = sections[i - 1], next = sections[i + 1];
    side.innerHTML = `<div class="panel-scroll">
        <a class="back" href="#/ch/3">Chapter overview</a>
        <div class="stop-head"><span class="stop-n" style="border-color:var(--accent)">${i + 1}</span><div><h2>${s.title}</h2></div></div>
        <p class="lede">${s.lede}</p>
        ${s.scenario ? `<button class="btn primary try" id="try">Try it: ${s.scenario.label}</button>` : ''}
        <div class="layer-tabs" role="tablist">
          ${(['simple', 'engineer', 'model'] as Layer[]).map((l) => `<button role="tab" data-layer="${l}" class="${l === layer ? 'active' : ''}">${LAYER_LABEL[l]}</button>`).join('')}
        </div>
        <div class="prose layer-body">${s.layers[layer]}</div>
      </div>
      <div class="stop-nav">
        ${prev ? `<a class="btn" href="#/ch/3/s/${prev.id}">&#8592; ${prev.title}</a>` : '<span></span>'}
        ${next ? `<a class="btn" href="#/ch/3/s/${next.id}">${next.title} &#8594;</a>` : '<a class="btn primary" href="#/ch/3/check">Check your understanding &#8594;</a>'}
      </div>`;
    side.querySelector('#try')?.addEventListener('click', () => {
      sim?.applyPreset(s.scenario!.preset);
      if (window.innerWidth <= 980) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    side.querySelectorAll<HTMLButtonElement>('.layer-tabs button').forEach((b) => b.addEventListener('click', () => {
      store.set(LAYER_KEY, b.dataset.layer!);
      sectionPanel(id);
    }));
  }

  function teardown() { sim?.destroy(); sim = null; quizCleanup?.(); quizCleanup = null; }

  function update(p: string[]) {
    const nextTab = p[0] === 'check' ? 'check' : 'sim';
    root.classList.toggle('quiz-mode', nextTab === 'check');
    if (nextTab !== tab) {
      teardown();
      tab = nextTab;
      root.querySelectorAll<HTMLAnchorElement>('.tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
      stage.innerHTML = '';
      if (tab === 'sim') sim = createFreqSim(stage);
      else { side.innerHTML = ''; quizCleanup = renderQuiz(stage, 'ch03'); }
    }
    if (tab === 'sim') {
      const id = p[0] === 's' && sections.some((s) => s.id === p[1]) ? p[1] : null;
      if (id) sectionPanel(id); else introPanel();
      side.querySelector('.panel-scroll')?.scrollTo(0, 0);
    }
  }
  update(parts);
  return { update, destroy: teardown };
}
