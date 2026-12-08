import { content, formatSource, describeLocation, STATUS_INFO } from '../content';

export function renderSources(root: HTMLElement, focus?: string) {
  root.className = 'page';
  const counts = { checked: 0, excerpt: 0, corroborated: 0, 'to-check': 0 } as Record<string, number>;
  content.sources.forEach((s) => counts[s.status]++);
  root.innerHTML = `<div class="page-inner">
    <h1>Sources</h1>
    <p class="page-lede">Every number in the atlas carries a citation. Each source shows how far its use here has been verified, and where it is cited.</p>
    <div class="status-legend">${(['checked', 'excerpt', 'corroborated', 'to-check'] as const).map((k) => `<div><span class="status s-${k}">${STATUS_INFO[k].label}</span> ${counts[k]} · ${STATUS_INFO[k].text}</div>`).join('')}
      <div><span class="cite-pseudo derived">calc</span> Calculated in the text from cited inputs.</div>
      <div><span class="cite-pseudo assume">assumption</span> A value chosen for a worked example.</div>
    </div>
    <ol class="sources">${content.sources.map((s) => `
      <li id="s-${s.id}" value="${s.n}">
        <div class="s-ref">${formatSource(s)}${s.doi ? ` doi:<a href="https://doi.org/${s.doi}" target="_blank" rel="noopener">${s.doi}</a>` : ''}${s.url && !s.doi ? ` <a href="${s.url}" target="_blank" rel="noopener">Link</a>` : ''}${s.accessed ? ` <span class="muted">accessed ${s.accessed}</span>` : ''}</div>
        <div class="s-meta"><span class="status s-${s.status}">${STATUS_INFO[s.status].label}</span>${s.reading ? '<span class="status s-reading">Further reading</span>' : ''} <span class="muted">Cited for:</span> ${s.supports}${s.checkNote ? `<div class="s-check muted">How it was checked: ${s.checkNote}</div>` : ''}</div>
        ${s.citedIn.length ? `<details><summary>Cited in ${s.citedIn.length} place${s.citedIn.length > 1 ? 's' : ''}</summary><ul>${s.citedIn.map((w) => { const d = describeLocation(w); return `<li><a href="${d.href}">${d.label}</a></li>`; }).join('')}</ul></details>` : ''}
      </li>`).join('')}
    </ol></div>`;
  function update(parts: string[]) {
    const id = parts[0];
    root.querySelectorAll('.sources li').forEach((e) => e.classList.toggle('focus', e.id === `s-${id}`));
    if (id) root.querySelector(`#s-${CSS.escape(id)}`)?.scrollIntoView({ block: 'center' });
  }
  update(focus ? [focus] : []);
  return { update };
}
