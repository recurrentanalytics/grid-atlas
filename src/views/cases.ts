// Case studies: real events told step by step, each tying several chapters together.
// Route: #/cases (this index); each case is a reading text at #/case/<id>.
import { content } from '../content';
import { CASE_ORDER, DEEP_ORDER, readHref } from './reading';

const KIND_CLASS: Record<string, string> = { Blackout: 'k-blackout', Storm: 'k-storm', Ice: 'k-storm', Typhoon: 'k-storm', Cold: 'k-cold', Market: 'k-market' };

export function renderCases(root: HTMLElement) {
  root.className = 'cases-page';
  const keys = CASE_ORDER();
  root.innerHTML = `
    <div class="ch-head"><div class="ch-title"><span class="ch-num">Case studies</span><h1>Anatomy of an event</h1>
      <p class="ch-sub">Real events, told step by step. Each one pulls physics, operations, markets and institutions into a single story, and points back to the chapters that explain each step.</p></div></div>
    <div class="cases-wrap">
      <p class="cases-intro">Every case follows the same pattern: the system before the event, what happened minute by minute or day by day, why it happened, how the grid recovered, and what changed afterwards. A last section asks what a model like PyPSA-Eur would and would not have seen. Read the chapters listed on each card first, or read the case first and follow its links back.</p>
      <div class="cards case-cards">
        ${keys.map((k) => {
          const r = content.reads[k], m = r.meta!;
          return `<article class="card case-card">
            <div class="case-top"><span class="case-kind ${KIND_CLASS[m.kind] || ''}">${m.kind}</span><span class="case-when">${m.when}</span></div>
            <h3><a href="${readHref(k)}">${r.title}</a></h3>
            <div class="case-where">${m.where}</div>
            <p class="case-hook">${m.hook}</p>
            <div class="card-foot case-foot"><a class="btn primary" href="${readHref(k)}">Read, about ${r.minutes} min</a><span class="case-chs">Chapters ${m.chapters.join(', ')}</span></div>
          </article>`;
        }).join('')}
      </div>
    </div>`;
}

/** Deep dives: the hard ideas of the atlas, each explained slowly from several angles. Route: #/deep */
export function renderDeepDives(root: HTMLElement) {
  root.className = 'cases-page';
  const keys = DEEP_ORDER();
  root.innerHTML = `
    <div class="ch-head"><div class="ch-title"><span class="ch-num">Deep dives</span><h1>Hard ideas, slowly</h1>
      <p class="ch-sub">A few ideas carry most of the field, and they are the ones people half-understand for years. Each gets a long text of its own.</p></div></div>
    <div class="cases-wrap">
      <p class="cases-intro">Every deep dive takes one idea and comes at it from several sides: the question that makes it puzzling, an intuition and where it breaks, a calculation done by hand with real numbers, the wrong mental models people usually hold, the idea at work in a real event, and how a model such as PyPSA represents it. Read the chapters listed on each card first; the deep dive picks up where they stop.</p>
      <div class="cards case-cards">
        ${keys.map((k, i) => {
          const r = content.reads[k], m = r.meta!;
          return `<article class="card case-card">
            <div class="case-top"><span class="case-kind k-deep">${m.kind}</span><span class="case-when">Deep dive ${i + 1}</span></div>
            <h3><a href="${readHref(k)}">${r.title}</a></h3>
            <p class="case-hook">${m.hook}</p>
            <div class="card-foot case-foot"><a class="btn primary" href="${readHref(k)}">Read, about ${r.minutes} min</a><span class="case-chs">Builds on chapters ${m.chapters.join(', ')}</span></div>
          </article>`;
        }).join('')}
      </div>
    </div>`;
}
