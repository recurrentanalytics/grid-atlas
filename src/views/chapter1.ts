// Chapter 1 "Follow a kilowatt-hour": three tabs (Journey, Transformer, Check) sharing one stage + side panel.
import { store } from '../ui/store';
// Routes: #/ch/1, #/ch/1/stop/<id>, #/ch/1/transformer[/<part>], #/ch/1/check
import { content, LEVELS, OWNERS, MODEL_STATE, type Layer, type Stop } from '../content';
import { createCrossSection, type CrossSection } from './crossSection';
import { renderQuiz } from './quiz';

const LAYER_KEY = 'grid-atlas.layer';
const MODELVIEW_KEY = 'grid-atlas.modelview';
const LAYER_LABEL: Record<Layer, string> = { simple: 'Simple', engineer: 'Engineer', model: 'Model' };

export function getLayer(): Layer {
  const l = store.get(LAYER_KEY);
  return l === 'engineer' || l === 'model' ? l : 'simple';
}
function setLayer(l: Layer) { store.set(LAYER_KEY, l); }

type Tab = 'journey' | 'transformer' | 'check';

export function renderChapter1(root: HTMLElement, parts: string[]) {
  const ch = content.ch01;
  const stops = ch.stops;
  root.className = 'chapter';
  root.innerHTML = `
    <div class="ch-head">
      <div class="ch-title"><span class="ch-num">Chapter 1</span><h1>${ch.title}</h1><p class="ch-sub">${ch.subtitle}</p></div>
      <div class="tabs" role="tablist">
        <a role="tab" href="#/ch/1/read">Read</a>
        <a role="tab" data-tab="journey" href="#/ch/1">Journey</a>
        <a role="tab" data-tab="transformer" href="#/ch/1/transformer">Transformer</a>
        <a role="tab" data-tab="check" href="#/ch/1/check">Check</a>
      </div>
    </div>
    <div class="ch-body">
      <section class="stage" id="stage"></section>
      <aside class="side" id="side"></aside>
    </div>`;
  const stage = root.querySelector('#stage') as HTMLElement;
  const side = root.querySelector('#side') as HTMLElement;

  let tab: Tab | null = null;
  let xs: CrossSection | null = null;
  let t3d: { select(id: string | null): void; destroy(): void } | null = null;
  let quizCleanup: (() => void) | null = null;
  let stopId: string | null = null;
  let partId: string | null = null;

  // ---------------------------------------------------------------- journey
  function mountJourney() {
    stage.innerHTML = `
      <div class="stage-tools">
        <button class="btn primary" id="tour">Start at the kettle</button>
        <label class="switch" title="Grey out everything PyPSA-Eur does not represent">
          <input type="checkbox" id="modelview"><span>Model view</span>
        </label>
        <span class="legend-inline">
          ${(['ehv', 'hv', 'mv', 'lv'] as const).map((l) => `<span><i style="background:${LEVELS[l].color}"></i>${LEVELS[l].label.split(',')[1]}</span>`).join('')}
        </span>
        <span class="zoom"><button class="btn icon" id="zout" title="Show more of the path" aria-label="Zoom out">&#8722;</button><button class="btn icon" id="zin" title="Show more detail" aria-label="Zoom in">+</button></span>
        <span class="hint">Drag or scroll sideways · click a stop</span>
      </div>
      <div class="xs-host"></div>`;
    xs = createCrossSection(stage.querySelector('.xs-host') as HTMLElement, (id) => { location.hash = `#/ch/1/stop/${id}`; });
    const mv = stage.querySelector('#modelview') as HTMLInputElement;
    mv.checked = store.get(MODELVIEW_KEY) === '1';
    xs.setModelView(mv.checked);
    mv.addEventListener('change', () => { store.set(MODELVIEW_KEY, mv.checked ? '1' : '0'); xs!.setModelView(mv.checked); });
    (stage.querySelector('#zout') as HTMLButtonElement).addEventListener('click', () => xs!.zoom(-1));
    (stage.querySelector('#zin') as HTMLButtonElement).addEventListener('click', () => xs!.zoom(1));
    (stage.querySelector('#tour') as HTMLButtonElement).addEventListener('click', () => { location.hash = `#/ch/1/stop/${stops[stops.length - 1].id}`; });
  }

  function introPanel() {
    side.innerHTML = `
      <div class="panel-scroll">
        <h2>What you will be able to do</h2>
        <ul class="objectives">${content.chapters[0].objectives.map((o) => `<li>${o}</li>`).join('')}</ul>
        <div class="prose">${ch.intro}</div>
        <div class="note why">${ch.why}</div>
        <h3>The model in one paragraph</h3>
        <div class="prose">${ch.modelSummary}</div>
        <div class="stop-list">
          <h3>The twelve stops</h3>
          <ol>${stops.map((s) => `<li><a href="#/ch/1/stop/${s.id}"><i style="background:${LEVELS[s.level].color}"></i>${s.name}</a></li>`).join('')}</ol>
        </div>
      </div>`;
  }

  function stopPanel(s: Stop) {
    const layer = getLayer();
    const i = stops.indexOf(s);
    const prev = stops[i - 1];
    const next = stops[i + 1];
    const ms = MODEL_STATE[s.inModel as 'yes' | 'partly' | 'no'];
    side.innerHTML = `
      <div class="panel-scroll">
        <a class="back" href="#/ch/1">Chapter overview</a>
        <div class="stop-head">
          <span class="stop-n" style="border-color:${LEVELS[s.level].color}">${s.n}</span>
          <div><h2>${s.name}</h2><div class="de">${s.de}</div></div>
        </div>
        <div class="chips">
          <span class="chip" style="--c:${LEVELS[s.level].color}">${LEVELS[s.level].label}</span>
          <span class="chip">${OWNERS[s.owner].label}</span>
          <span class="chip model-${ms.cls}">${ms.label}</span>
        </div>
        <p class="lede">${s.lede}</p>
        <div class="layer-tabs" role="tablist">
          ${(['simple', 'engineer', 'model'] as Layer[]).map((l) => `<button role="tab" data-layer="${l}" class="${l === layer ? 'active' : ''}">${LAYER_LABEL[l]}</button>`).join('')}
        </div>
        <div class="prose layer-body">${s.layers[layer]}</div>
      </div>
      <div class="stop-nav">
        ${prev ? `<a class="btn" href="#/ch/1/stop/${prev.id}" title="Towards the power station">&#8592; ${prev.n}. ${prev.name}</a>` : '<span></span>'}
        ${next ? `<a class="btn" href="#/ch/1/stop/${next.id}" title="Towards the kettle">${next.n}. ${next.name} &#8594;</a>` : `<a class="btn primary" href="#/ch/1/check">Check your understanding &#8594;</a>`}
      </div>`;
    side.querySelectorAll<HTMLButtonElement>('.layer-tabs button').forEach((b) =>
      b.addEventListener('click', () => {
        setLayer(b.dataset.layer as Layer);
        stopPanel(s);
      }));
  }

  // ---------------------------------------------------------------- transformer
  async function mountTransformer() {
    stage.innerHTML = `<div class="t3d-host"><div class="loading">Loading 3D model</div></div>`;
    const mod = await import('./transformer3d');
    if (tab !== 'transformer') return;
    t3d = mod.createTransformer3D(stage.querySelector('.t3d-host') as HTMLElement, (id) => {
      location.hash = id ? `#/ch/1/transformer/${id}` : '#/ch/1/transformer';
    });
    t3d.select(partId);
  }

  function transformerPanel() {
    const tr = content.transformer;
    const p = tr.parts.find((x) => x.id === partId);
    if (!p) {
      side.innerHTML = `<div class="panel-scroll">
        <h2>${tr.title}</h2><p class="ch-sub">${tr.subtitle}</p>
        <div class="prose">${tr.intro}</div>
        <h3>Parts</h3>
        <ul class="part-list">${tr.parts.map((x) => `<li><a href="#/ch/1/transformer/${x.id}">${x.name}</a> <span class="de">${x.de}</span></li>`).join('')}</ul>
      </div>`;
      return;
    }
    const layer = getLayer() === 'simple' ? 'simple' : 'engineer';
    const i = tr.parts.indexOf(p);
    side.innerHTML = `<div class="panel-scroll">
        <a class="back" href="#/ch/1/transformer">All parts</a>
        <h2>${p.name}</h2><div class="de">${p.de}</div>
        <div class="layer-tabs">
          <button data-layer="simple" class="${layer === 'simple' ? 'active' : ''}">Simple</button>
          <button data-layer="engineer" class="${layer === 'engineer' ? 'active' : ''}">Engineer</button>
        </div>
        <div class="prose layer-body">${p[layer]}</div>
      </div>
      <div class="stop-nav">
        ${i > 0 ? `<a class="btn" href="#/ch/1/transformer/${tr.parts[i - 1].id}">&#8592; ${tr.parts[i - 1].name}</a>` : '<span></span>'}
        ${i < tr.parts.length - 1 ? `<a class="btn" href="#/ch/1/transformer/${tr.parts[i + 1].id}">${tr.parts[i + 1].name} &#8594;</a>` : '<span></span>'}
      </div>`;
    side.querySelectorAll<HTMLButtonElement>('.layer-tabs button').forEach((b) =>
      b.addEventListener('click', () => { setLayer(b.dataset.layer as Layer); transformerPanel(); }));
  }

  // ---------------------------------------------------------------- tabs
  function teardownStage() {
    xs?.destroy(); xs = null;
    t3d?.destroy(); t3d = null;
    quizCleanup?.(); quizCleanup = null;
  }

  function update(p: string[]) {
    const nextTab: Tab = p[0] === 'transformer' ? 'transformer' : p[0] === 'check' ? 'check' : 'journey';
    stopId = p[0] === 'stop' && stops.some((s) => s.id === p[1]) ? p[1] : null;
    partId = nextTab === 'transformer' ? p[1] || null : null;
    root.classList.toggle('quiz-mode', nextTab === 'check');
    if (nextTab !== tab) {
      teardownStage();
      tab = nextTab;
      root.querySelectorAll<HTMLAnchorElement>('.tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
      if (tab === 'journey') mountJourney();
      else if (tab === 'transformer') void mountTransformer();
      else { stage.innerHTML = ''; side.innerHTML = ''; quizCleanup = renderQuiz(stage); }
    }
    if (tab === 'journey') {
      xs?.select(stopId);
      const s = stops.find((x) => x.id === stopId);
      if (s) stopPanel(s); else introPanel();
      side.querySelector('.panel-scroll')?.scrollTo(0, 0);
    } else if (tab === 'transformer') {
      t3d?.select(partId);
      transformerPanel();
    }
    root.classList.toggle('has-selection', !!(stopId || partId));
  }

  update(parts);
  return { update, destroy: teardownStage };
}
