import { content, LEVELS } from '../content';

export function renderAbout(root: HTMLElement) {
  root.className = 'page';
  root.innerHTML = `<div class="page-inner prose">
    <h1>About this atlas</h1>
    <p class="page-lede">Anatomy of a Grid teaches how electricity grids work, from flipping a switch to reading a grid operator's report and a PyPSA model. It is a learning resource by Recurrent Analytics, in the spirit of <em>Anatomy of an Aircraft</em>.</p>
    <h2>Three layers</h2>
    <p><strong>Simple</strong> explains what a thing is and why it is there, without equations. <strong>Engineer</strong> gives the numbers and the physics. <strong>Model</strong> says how PyPSA and PyPSA-Eur represent it, or that they leave it out. Your choice of layer is remembered.</p>
    <h2>House rules</h2>
    <ul>
      <li>Every sentence that states a number carries a citation in the same sentence. Values computed in the text are marked <span class="cite-pseudo derived">calc</span>; values chosen for a worked example are marked <span class="cite-pseudo assume">assumption</span>.</li>
      <li>Each source shows how far it has been verified: <span class="status s-checked">Checked</span>, <span class="status s-excerpt">Excerpt</span>, <span class="status s-corroborated">Corroborated</span> or <span class="status s-to-check">To check</span>. ${content.meta.toCheck} sources are still to be checked against the original.</li>
      <li>These rules are enforced by the build: content that breaks them does not compile.</li>
    </ul>
    <h2>Visual conventions</h2>
    <p>Voltage levels have fixed colours throughout the atlas. These colours are the atlas's own choice, not an official convention.</p>
    <ul class="swatches">${Object.values(LEVELS).map((l) => `<li><i style="background:${l.color}"></i>${l.label} <span class="de">${l.de}</span></li>`).join('')}</ul>
    <p>Conductors inside buildings use the colours of IEC 60445: brown, black and grey for the phases, blue for neutral, green-and-yellow for protective earth. Animated dashes show the direction of energy flow, not moving electrons. The Engineer layer of the last stop in chapter 1 explains why.</p>
    <h2>Offline use</h2>
    <p>The atlas can be installed as an app from the browser menu (Install, or Add to Home Screen) and then works offline.</p>
    <h2>Scope</h2>
    <p>Normal operation only. Hazards, failures and their modelling will follow later as a separate layer.</p>
    <p class="muted">Content build ${content.meta.built}.</p>
  </div>`;
}
