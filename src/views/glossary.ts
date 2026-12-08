import { content, glossaryById } from '../content';

export function renderGlossary(root: HTMLElement, focus?: string) {
  root.className = 'page';
  const terms = [...content.glossary].sort((a, b) => a.en.localeCompare(b.en));
  root.innerHTML = `<div class="page-inner">
    <h1>Glossary</h1>
    <p class="page-lede">English terms with their German equivalents. Hover over a term anywhere in the atlas for its definition.</p>
    <input type="search" id="gsearch" placeholder="Search English or German" aria-label="Search the glossary">
    <dl class="glossary">${terms.map((t) => `
      <div class="g-entry" id="g-${t.id}" data-text="${(t.en + ' ' + t.de).toLowerCase()}">
        <dt>${t.en} <span class="de">${t.de}</span></dt>
        <dd>${t.short}${t.body ? `<div class="prose">${t.body}</div>` : ''}
        ${t.see?.length ? `<div class="see">See also: ${t.see.map((s) => `<a href="#/glossary/${s}">${glossaryById.get(s)?.en}</a>`).join(', ')}</div>` : ''}</dd>
      </div>`).join('')}
    </dl></div>`;
  const input = root.querySelector('#gsearch') as HTMLInputElement;
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    root.querySelectorAll<HTMLElement>('.g-entry').forEach((e) => { e.hidden = !!q && !e.dataset.text!.includes(q); });
  });
  function update(parts: string[]) {
    const id = parts[0];
    root.querySelectorAll('.g-entry').forEach((e) => e.classList.toggle('focus', e.id === `g-${id}`));
    if (id) root.querySelector(`#g-${CSS.escape(id)}`)?.scrollIntoView({ block: 'center' });
  }
  update(focus ? [focus] : []);
  return { update };
}
