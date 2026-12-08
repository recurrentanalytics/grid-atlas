// A chapter built from an interactive stage (simulator or explorer) and explained sections in the side panel.
// Used by chapter 2 (phasor explorer) and chapter 3 (frequency simulator).
// Routes: #/ch/<n>, #/ch/<n>/s/<section>, #/ch/<n>/check
import { store } from '../ui/store';
import { content, type Layer } from '../content';
import { renderQuiz } from './quiz';

/** The interactive part of a chapter: it must accept the scenario presets named in the chapter's sections. */
export interface Stage { applyPreset(name: string, play?: boolean): void; destroy(): void }
/** Wrap a stage whose code is loaded on demand: presets chosen while it loads are applied once it is ready. */
export function lazyStage(load: () => Promise<(host: HTMLElement) => Stage>): (host: HTMLElement) => Stage {
  return (host) => {
    let real: Stage | null = null, pending: [string, boolean | undefined] | null = null, dead = false;
    host.innerHTML = '<p class="stage-loading">Loading the explorer…</p>';
    load().then((create) => {
      if (dead) return;
      host.innerHTML = '';
      real = create(host);
      if (pending) real.applyPreset(pending[0], pending[1]);
    }).catch(() => { host.innerHTML = '<p class="stage-loading">The explorer could not be loaded. Check the connection and reload the page.</p>'; });
    return {
      applyPreset(name, play) { if (real) real.applyPreset(name, play); else pending = [name, play]; },
      destroy() { dead = true; real?.destroy(); },
    };
  };
}

export interface SectionChapterConfig { key: 'ch02' | 'ch03' | 'ch04' | 'ch05' | 'ch06' | 'ch07' | 'ch08' | 'ch09' | 'ch10' | 'ch11' | 'ch12' | 'ch13'; stageLabel: string; createStage: (host: HTMLElement) => Stage }

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

const LAYER_KEY = 'grid-atlas.layer';
const LAYER_LABEL: Record<Layer, string> = { simple: 'Simple', engineer: 'Engineer', model: 'Model' };
const getLayer = (): Layer => { const l = store.get(LAYER_KEY); return l === 'engineer' || l === 'model' ? l : 'simple'; };

export function renderSectionChapter(root: HTMLElement, parts: string[], cfg: SectionChapterConfig) {
  const ch = content[cfg.key];
  const n = ch.n;
  const sections = ch.sections;
  const meta = content.chapters.find((c) => c.n === n)!;
  root.className = `chapter sec-chapter ch${n}`;
  root.innerHTML = `
    <div class="ch-head">
      <div class="ch-title"><span class="ch-num">Chapter ${n}</span><h1>${ch.title}</h1><p class="ch-sub">${ch.subtitle}</p></div>
      <div class="tabs" role="tablist">
        <a role="tab" href="#/ch/${n}/read">Read</a>
        <a role="tab" data-tab="sim" href="#/ch/${n}">${cfg.stageLabel}</a>
        <a role="tab" data-tab="check" href="#/ch/${n}/check">Check</a>
      </div>
    </div>
    <div class="ch-body">
      <section class="stage" id="stage"></section>
      <aside class="side" id="side"></aside>
    </div>`;
  const stage = root.querySelector('#stage') as HTMLElement;
  const side = root.querySelector('#side') as HTMLElement;
  let tab: 'sim' | 'check' | null = null;
  let sim: Stage | null = null;
  let quizCleanup: (() => void) | null = null;

  function introPanel() {
    side.innerHTML = `<div class="panel-scroll">
      <h2>What you will be able to do</h2>
      <ul class="objectives">${meta.objectives.map((o) => `<li>${o}</li>`).join('')}</ul>
      <div class="prose">${ch.intro}</div>
      <div class="stop-list sections">
        <h3>${WORDS[sections.length] ? WORDS[sections.length][0].toUpperCase() + WORDS[sections.length].slice(1) : sections.length} steps</h3>
        <ol>${sections.map((s) => `<li><a href="#/ch/${n}/s/${s.id}">${s.title}</a><div class="sec-lede">${s.lede}</div></li>`).join('')}</ol>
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
        <a class="back" href="#/ch/${n}">Chapter overview</a>
        <div class="stop-head"><span class="stop-n" style="border-color:var(--accent)">${i + 1}</span><div><h2>${s.title}</h2></div></div>
        <p class="lede">${s.lede}</p>
        ${s.scenario ? `<button class="btn primary try" id="try">Try it: ${s.scenario.label}</button>` : ''}
        <div class="layer-tabs" role="tablist">
          ${(['simple', 'engineer', 'model'] as Layer[]).map((l) => `<button role="tab" data-layer="${l}" class="${l === layer ? 'active' : ''}">${LAYER_LABEL[l]}</button>`).join('')}
        </div>
        <div class="prose layer-body">${s.layers[layer]}</div>
      </div>
      <div class="stop-nav">
        ${prev ? `<a class="btn" href="#/ch/${n}/s/${prev.id}">&#8592; ${prev.title}</a>` : '<span></span>'}
        ${next ? `<a class="btn" href="#/ch/${n}/s/${next.id}">${next.title} &#8594;</a>` : '<a class="btn primary" href="#/ch/${n}/check">Check your understanding &#8594;</a>'}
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
      root.querySelectorAll<HTMLAnchorElement>('.tabs a[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
      stage.innerHTML = '';
      if (tab === 'sim') sim = cfg.createStage(stage);
      else { side.innerHTML = ''; quizCleanup = renderQuiz(stage, cfg.key); }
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
