// Content compiler and house-rule checker for "Anatomy of a Grid".
//
// Reads the YAML files in content/, checks them against the editorial rules, compiles the
// Markdown fields to HTML (equations to MathML with Temml, citations and glossary links to
// anchors) and writes src/generated/content.json for the app.
//
// Rules enforced (the build fails on any violation):
//   1. No em dash or en dash anywhere in content/, src/ or index.html.
//   2. Every sentence that states a number carries a citation in the same sentence:
//      [@sourceKey], or [@derived] for a value computed in the text from cited inputs,
//      or [@assume] for a stated assumption of a worked example.
//   3. Every citation key and every glossary link [[term]] resolves.
//   4. Every glossary term has a German equivalent; every stop and part has all its layers.
//
// Usage: node scripts/build-content.mjs [--check-only]

import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { marked } from 'marked';
import temml from 'temml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const C = (p) => path.join(ROOT, 'content', p);
const load = (p) => yaml.load(fs.readFileSync(C(p), 'utf8'));
const checkOnly = process.argv.includes('--check-only');

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

// ---------------------------------------------------------------- load
const sources = load('sources.yaml');
const glossary = load('glossary.yaml');
const chapters = load('chapters.yaml');
const ch01 = load('ch01/chapter.yaml');
const transformer = load('ch01/transformer.yaml');
// chapters built as a stage (simulator or explorer) plus explained sections, with the scenario presets the stage knows
const SECTION_CHAPTERS = {
  ch02: ['resistive', 'inductive', 'capacitive', 'motor', 'three', 'unbalanced'],
  ch03: ['base', 'nocontrol', 'restore', 'lowinertia'],
  ch05: ['free', 'maintenance', 'transfer', 'fault', 'nointerlock'],
  ch06: ['tower', 'conductor', 'insulator', 'earthwire', 'rating', 'winter', 'hot', 'cable'],
  ch07: ['roles', 'unbundling', 'germany', 'dso', 'balance', 'money', 'regulator', 'europe', 'before'],
  ch08: ['ladder', 'ace', 'noafrr', 'market', 'n1', 'trip', 'redispatch', 'calm', 'restart'],
  ch10: ['today', 'newloads', 'cold', 'smart', 'summer', 'battery', 'dunkel', 'flex', 'corridor', 'suedlink'],
  ch13: ['street', 'feeder', 'noon', 'pvhost', 'evening', 'hpday', 'hphost', 'ront', 'qp', 'dim', 'reinforce', 'model'],
  ch12: ['mc', 'lole', 'heat', 'short', 'imports', 'worst', 'battery', 'scenario', 'market', 'measures', 'confirm', 'build'],
  ch11: ['overview', 'bus', 'generators', 'weather', 'loads', 'line', 'link', 'stores', 'prices', 'scarcity', 'mu', 'co2'],
  ch09: ['merit', 'windy', 'gasprice', 'co2', 'spring', 'nosupport', 'scarcity', 'storm', 'cap', 'nodal'],
  ch04: ['wind', 'betz', 'windlow', 'summer', 'winter', 'chain-thermal', 'chain-hydro', 'chain-wind', 'chain-pv'],
};
const sectionSrc = Object.fromEntries(Object.keys(SECTION_CHAPTERS).map((k) => [k, load(`${k}/chapter.yaml`)]));
const quizzes = { ch01: load('ch01/quiz.yaml'), ch02: load('ch02/quiz.yaml'), ch03: load('ch03/quiz.yaml'), ch04: load('ch04/quiz.yaml'), ch05: load('ch05/quiz.yaml'), ch06: load('ch06/quiz.yaml'), ch07: load('ch07/quiz.yaml'), ch08: load('ch08/quiz.yaml'), ch09: load('ch09/quiz.yaml'), ch10: load('ch10/quiz.yaml'), ch11: load('ch11/quiz.yaml'), ch12: load('ch12/quiz.yaml'), ch13: load('ch13/quiz.yaml') };

const PSEUDO = { derived: 'calc', assume: 'assumption' };
const srcIndex = new Map();
sources.forEach((s, i) => {
  if (srcIndex.has(s.id)) err('sources', `duplicate id ${s.id}`);
  srcIndex.set(s.id, i + 1);
  for (const f of ['id', 'type', 'title', 'year', 'status', 'supports']) if (s[f] == null) err(`sources/${s.id}`, `missing ${f}`);
  if (s.status === 'corroborated' && !s.checkNote) err(`sources/${s.id}`, 'corroborated needs a checkNote saying what agreed and what was not seen');
  if (!['checked', 'excerpt', 'corroborated', 'to-check'].includes(s.status)) err(`sources/${s.id}`, `bad status ${s.status}`);
  if (!s.url && !s.doi && !['book', 'standard'].includes(s.type)) err(`sources/${s.id}`, 'needs url or doi');
});
const glossIds = new Set();
for (const g of glossary) {
  if (glossIds.has(g.id)) err('glossary', `duplicate id ${g.id}`);
  glossIds.add(g.id);
  for (const f of ['id', 'en', 'de', 'short']) if (!g[f]) err(`glossary/${g.id}`, `missing ${f}`);
}

// ---------------------------------------------------------------- rule 1: dashes
const DASH = /[–—]/;
function scanDashes(dir, exts) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'generated') scanDashes(p, exts); continue; }
    if (!exts.some((x) => p.endsWith(x))) continue;
    fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      if (DASH.test(line)) err(`${path.relative(ROOT, p)}:${i + 1}`, `em or en dash: "${line.trim().slice(0, 80)}"`);
    });
  }
}
scanDashes(path.join(ROOT, 'content'), ['.yaml', '.md']);
scanDashes(path.join(ROOT, 'src'), ['.ts', '.css']);
scanDashes(path.join(ROOT, 'public'), ['.js', '.webmanifest']);
for (const f of ['index.html', 'README.md']) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p) && DASH.test(fs.readFileSync(p, 'utf8'))) err(f, 'em or en dash');
}

// ---------------------------------------------------------------- rule 2: numbers need sources
// Tokens that contain digits but are names, not quantities.
const ALLOW = [
  /\b380\/110\s?kV\b/g,
  /\bL[123]\b/g, /\bN-1\b/g, /\b(IEC|EN|ISO|DIN|VDE)(\s+(VDE|EN|IEC|AR-N))*[\s-]+[\d][\d.\-:/ ]*\d?/g,
  /\b50Hertz\b/g, /\bv\d+(\.\d+)+\b/g, /\b[Cc]hapter \d+\b/g, /\b[Ss]top \d+\b/g, /§\s?\d+[a-z]?/g,
  // names of the standard voltage levels, used as labels once the level has been introduced with a source
  /\b(380|220|110|20)\s?kV\b/g, /\b230\/400\s?V\b/g, /\b(230|400)\sV\b/g,
  // the nominal frequency, introduced with its source in chapters 1 and 3
  /\b50\s?Hz\b/g,
  /\b[A-Z]{2}\d \d+\b/g, /\b3D\b/g, /\bPyPSA-Eur\b/g, /\bV112\b/g, /\bQ\d\b/g, /\b(BB|T)[12]\b/g, /\bSF6\b/g, /\b[Bb]usbar [12]\b/g, /\bCO2\b/g, /\bAl\/St \d+\/\d+\b/g, /\b\d+-bundle\b/g, /#\d+/g,
];
const UNIT_IN_MATH = /\d[\d.,]*\s*(\\[,;:! ]\s*|~)*\\(text|mathrm)\{[^}]*\}/g;

function numberCheck(where, raw) {
  // a display equation belongs to the sentence that introduces it
  let t = raw.replace(/^(\s*)\d+\.\s/gm, '$1- ').replace(/\n\s*\n(\s*\$\$)/g, ' $1').replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ');
  // glossary links: keep the visible label only
  t = t.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, 'term');
  // markdown links: drop the target
  t = t.replace(/\]\([^)]*\)/g, ']');
  // maths: keep only numbers that carry a unit; formula constants and exponents are not claims
  t = t.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g, (_, a, b) => ' ' + ((a || b).match(UNIT_IN_MATH) || []).join(' ') + ' ');
  const sentences = t.split(/(?<=[.!?])\s+(?=[A-Z0-9*_\[(])|\n\s*\n|\n\s*[-*]\s+/);
  for (const s of sentences) {
    let probe = s.replace(/\[@[^\]]+\]/g, ' ');
    for (const a of ALLOW) probe = probe.replace(a, ' ');
    if (/\d/.test(probe) && !/\[@[^\]]+\]/.test(s)) {
      err(where, `number without citation: "${s.trim().replace(/\s+/g, ' ').slice(0, 120)}"`);
    }
  }
}

// ---------------------------------------------------------------- compile markdown
const usedSources = new Set();
const citedIn = new Map();
// Sidenotes are written ^[text]; brackets inside (citations, glossary links) are matched by depth.
function extractSidenotes(raw) {
  const notes = [];
  let out = '', i = 0;
  while (i < raw.length) {
    if (raw[i] === '^' && raw[i + 1] === '[') {
      let d = 0, j = i + 1;
      for (; j < raw.length; j++) { if (raw[j] === '[') d++; else if (raw[j] === ']' && --d === 0) break; }
      notes.push(raw.slice(i + 2, j));
      out += '@@SN@@';
      i = j + 1;
    } else out += raw[i++];
  }
  return { host: out, notes };
}
let sidenoteCounter = 0;

function compile(where, raw, { inline = false, noCheck = false } = {}) {
  if (raw == null) return raw;
  raw = String(raw);
  const { host, notes } = extractSidenotes(raw);
  if (!noCheck) { numberCheck(where, host); notes.forEach((nt) => numberCheck(`${where} (sidenote)`, nt)); }
  const stash = [];
  const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`;
  let t = host;
  t = t.replace(/@@SN@@/g, () => {
    const k = ++sidenoteCounter;
    const body = compile(`${where} (sidenote)`, notes.shift(), { inline: true, noCheck: true });
    return keep(`<span class="sn"><button class="sn-ref" type="button" aria-label="Note ${k}" aria-expanded="false">${k}</button><span class="sn-note" role="note"><span class="sn-k">${k}</span> ${body}</span></span>`);
  });
  // code blocks first so their contents stay literal
  t = t.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
    keep(`<pre class="code" data-lang="${lang}"><code>${code.replace(/&/g, '&amp;').replace(/</g, '&lt;').trimEnd()}</code></pre>`));
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => keep(`<div class="math-display">${temml.renderToString(m.trim(), { displayMode: true, throwOnError: true })}</div>`));
  t = t.replace(/\$([^$\n]+)\$/g, (_, m) => keep(temml.renderToString(m.trim(), { throwOnError: true })));
  t = t.replace(/\[@([^\]]+)\]/g, (_, inner) => {
    const keys = inner.split(/;\s*/).map((k) => k.replace(/^@/, '').trim());
    const parts = keys.map((k) => {
      if (PSEUDO[k]) return `<span class="cite-pseudo ${k}" data-pseudo="${k}">${PSEUDO[k]}</span>`;
      if (!srcIndex.has(k)) { err(where, `unknown source ${k}`); return '?'; }
      usedSources.add(k);
      if (!citedIn.has(k)) citedIn.set(k, new Set());
      citedIn.get(k).add(where.replace(/\.(objectives)?\[?\d*\]?$/, '').replace(/\.(short|body|lede|q|explain|options\[\d+\])$/, ''));
      return `<a class="cite-link" href="#/sources/${k}" data-src="${k}">${srcIndex.get(k)}</a>`;
    });
    return keep(`<sup class="cite">${parts.join(',')}</sup>`);
  });
  t = t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => {
    id = id.trim();
    if (!glossIds.has(id)) err(where, `unknown glossary term ${id}`);
    const g = glossary.find((x) => x.id === id);
    return keep(`<a class="gl" href="#/glossary/${id}" data-term="${id}">${label || (g ? g.en : id)}</a>`);
  });
  let html = inline ? marked.parseInline(t) : marked.parse(t);
  html = html.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[+i]);
  // block elements must not sit inside paragraphs
  html = html.replace(/<p>\s*(<(div class="math-display"|pre class="code")[\s\S]*?<\/(div|pre)>)\s*<\/p>/g, '$1');
  return html.trim();
}

// ---------------------------------------------------------------- walk content
const outGlossary = glossary.map((g) => ({
  ...g,
  short: compile(`glossary/${g.id}.short`, g.short, { inline: true }),
  body: compile(`glossary/${g.id}.body`, g.body),
}));
for (const g of glossary) for (const s of g.see || []) if (!glossIds.has(s)) err(`glossary/${g.id}`, `see: unknown ${s}`);

const outChapters = chapters.map((c) => {
  for (const f of ['n', 'id', 'title', 'question', 'status', 'objectives', 'space', 'time']) if (c[f] == null) err(`chapters/${c.id}`, `missing ${f}`);
  return { ...c, objectives: c.objectives.map((o, i) => compile(`chapters/${c.id}.objectives[${i}]`, o, { inline: true })) };
});

const LAYERS = ['simple', 'engineer', 'model'];
const outCh01 = {
  ...ch01,
  intro: compile('ch01.intro', ch01.intro),
  why: compile('ch01.why', ch01.why),
  modelSummary: compile('ch01.modelSummary', ch01.modelSummary),
  stops: ch01.stops.map((s) => {
    for (const f of ['id', 'name', 'de', 'level', 'owner', 'inModel', 'layers']) if (s[f] == null) err(`ch01/stop ${s.id}`, `missing ${f}`);
    const layers = {};
    for (const l of LAYERS) {
      if (!s.layers?.[l]) err(`ch01/stop ${s.id}`, `missing layer ${l}`);
      layers[l] = compile(`ch01/stop ${s.id}.${l}`, s.layers?.[l] || '');
    }
    return { ...s, lede: compile(`ch01/stop ${s.id}.lede`, s.lede, { inline: true }), layers };
  }),
};
const outTransformer = {
  ...transformer,
  intro: compile('transformer.intro', transformer.intro),
  parts: transformer.parts.map((p) => {
    for (const f of ['id', 'name', 'de', 'simple', 'engineer', 'model']) if (!p[f]) err(`transformer/${p.id}`, `missing ${f}`);
    return { ...p, simple: compile(`transformer/${p.id}.simple`, p.simple), engineer: compile(`transformer/${p.id}.engineer`, p.engineer), model: compile(`transformer/${p.id}.model`, p.model) };
  }),
};
const outQuizzes = {};
for (const [ch, quiz] of Object.entries(quizzes)) {
  outQuizzes[ch] = quiz.map((q, i) => {
    const w = `${ch}/quiz[${i}]`;
    if (!Array.isArray(q.options) || q.answer == null || q.answer >= q.options.length) err(w, 'bad options/answer');
    return {
      ...q,
      q: compile(`${w}.q`, q.q),
      options: q.options.map((o, j) => compile(`${w}.options[${j}]`, String(o), { inline: true, noCheck: true })),
      explain: compile(`${w}.explain`, q.explain),
    };
  });
}

const outSections = {};
for (const [key, scenarios] of Object.entries(SECTION_CHAPTERS)) {
  const ch = sectionSrc[key];
  outSections[key] = {
    ...ch,
    intro: compile(`${key}.intro`, ch.intro),
    why: compile(`${key}.why`, ch.why),
    modelSummary: compile(`${key}.modelSummary`, ch.modelSummary),
    sections: ch.sections.map((s) => {
      const w = `${key}/section ${s.id}`;
      for (const f of ['id', 'title', 'lede', 'layers']) if (s[f] == null) err(w, `missing ${f}`);
      if (s.scenario && !scenarios.includes(s.scenario.preset)) err(w, `unknown scenario ${s.scenario.preset}`);
      const layers = {};
      for (const l of LAYERS) {
        if (!s.layers?.[l]) err(w, `missing layer ${l}`);
        layers[l] = compile(`${w}.${l}`, s.layers?.[l] || '');
      }
      return { ...s, lede: compile(`${w}.lede`, s.lede, { inline: true }), layers };
    }),
  };
}

// ---------------------------------------------------------------- map tours (content/maptours.yaml)
const mapTours = load('maptours.yaml');
const tourIds = new Set(mapTours.map((t) => t.id));
for (const t of mapTours) {
  if (!['voltage', 'areas', 'clusters', 'nep'].includes(t.mode)) err('maptours', `${t.id}: bad mode ${t.mode}`);
  if (!Array.isArray(t.view) || t.view.length !== 3) err('maptours', `${t.id}: view must be [lon, lat, km]`);
  if (t.focus && !/^(border:[A-Z]{2}-[A-Z]{2}(,[A-Z]{2}-[A-Z]{2})*|cut:\d+(\.\d+)?|bridges(:\d+)?|double)$/.test(t.focus)) err('maptours', `${t.id}: bad focus ${t.focus}`);
}

// ---------------------------------------------------------------- reading texts (content/read/*.md)
// Front matter (YAML between --- lines): title, subtitle, needs (list), further (list of { src, note }).
// Blocks:  :::kind Title ... :::   with kind one of BOX below;  ::explore preset | caption   (an explorer figure).
const BOX = { why: 'Why it is like this', steps: 'Step by step', confusion: 'A common confusion', connects: 'How it connects', engineer: "The engineer's view", model: 'In the model', history: 'A little history' };
const slug = (h) => h.replace(/<[^>]+>/g, '').toLowerCase().replace(/&#?\w+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const outReads = {};
const READ_DIR = C('read');
for (const file of fs.existsSync(READ_DIR) ? fs.readdirSync(READ_DIR).filter((f) => f.endsWith('.md')).sort() : []) {
  const key = file.replace(/\.md$/, '');
  const where = `read/${key}`;
  const rawAll = fs.readFileSync(path.join(READ_DIR, file), 'utf8');
  const fm = rawAll.match(/^---\n([\s\S]*?)\n---\n/);
  const front = fm ? yaml.load(fm[1]) : {};
  const body = fm ? rawAll.slice(fm[0].length) : rawAll;
  if (!front.title) err(where, 'missing title');
  const html = [];
  const toc = [];
  let words = 0;
  let chunk = [];
  let section = 'start';
  const flush = () => {
    if (!chunk.length) return;
    const md = chunk.join('\n');
    chunk = [];
    if (!md.trim()) return;
    html.push(compile(`${where}#${section}`, md));
  };
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    words += line.split(/\s+/).filter(Boolean).length;
    const h2 = line.match(/^## (.+)$/);
    if (h2) {
      flush();
      const title = compile(`${where}.heading`, h2[1], { inline: true, noCheck: true });
      const id = slug(title);
      if (toc.some((t) => t.id === id)) err(where, `duplicate heading ${id}`);
      toc.push({ id, title: title.replace(/<sup[\s\S]*?<\/sup>/g, '') });
      section = id;
      html.push(`<h2 id="r-${id}" tabindex="-1">${title}</h2>`);
      continue;
    }
    const box = line.match(/^:::(\w+)\s*(.*)$/);
    if (box) {
      flush();
      const kind = box[1];
      if (!BOX[kind]) err(where, `unknown box kind ${kind}`);
      const inner = [];
      for (i++; i < lines.length && lines[i].trim() !== ':::'; i++) { inner.push(lines[i]); words += lines[i].split(/\s+/).filter(Boolean).length; }
      if (i >= lines.length) err(where, `unclosed box ${kind}`);
      const head = box[2] ? `<span class="rbox-kind">${BOX[kind]}</span><span class="rbox-title">${compile(`${where}#${section}`, box[2], { inline: true, noCheck: true })}</span>` : `<span class="rbox-kind">${BOX[kind]}</span>`;
      html.push(`<aside class="rbox rbox-${kind}"><div class="rbox-h">${head}</div>${compile(`${where}#${section}`, inner.join('\n'))}</aside>`);
      continue;
    }
    if (line.trim() === '::timeline') {
      flush();
      const items = [];
      for (i++; i < lines.length && lines[i].trim() !== '::'; i++) {
        if (!lines[i].trim()) continue;
        const m = lines[i].match(/^\s*([^|]+?)\s*\|\s*(.+)$/);
        if (!m) { err(where, `bad timeline line: ${lines[i]}`); continue; }
        words += m[2].split(/\s+/).length;
        items.push(`<li><span class="tl-when">${m[1]}</span><div class="tl-what">${compile(`${where}#${section}`, m[2], { inline: true })}</div></li>`);
      }
      if (i >= lines.length) err(where, 'unclosed timeline');
      html.push(`<ol class="timeline">${items.join('')}</ol>`);
      continue;
    }
    const mp = line.match(/^::map\s+([\w-]+)\s*\|\s*(.+)$/);
    if (mp) {
      flush();
      if (!tourIds.has(mp[1])) err(where, `unknown map tour ${mp[1]}`);
      html.push(`<figure class="rfig rmap" data-tour="${mp[1]}"><div class="rfig-host"></div><figcaption><button class="btn rfig-open" type="button">Open the map here</button><span class="rfig-cap">${compile(`${where}#${section}`, mp[2], { inline: true })}</span></figcaption></figure>`);
      continue;
    }
    const ex = line.match(/^::explore\s+(?:(ch\d\d):)?([\w-]+)\s*\|\s*(.+)$/);
    if (ex) {
      flush();
      const [, chKey, preset, caption] = ex;
      const stageKey = chKey || key;
      const pre = SECTION_CHAPTERS[stageKey];
      if (!pre) err(where, `no explorer presets for ${stageKey}`);
      else if (!pre.includes(preset)) err(where, `unknown explorer preset ${stageKey}:${preset}`);
      html.push(`<figure class="rfig" data-stage="${stageKey}" data-preset="${preset}"><div class="rfig-host"></div><figcaption><button class="btn rfig-open" type="button">Open the explorer here</button><span class="rfig-cap">${compile(`${where}#${section}`, caption, { inline: true })}</span></figcaption></figure>`);
      continue;
    }
    chunk.push(line);
  }
  flush();
  const further = (front.further || []).map((f, i) => {
    if (!srcIndex.has(f.src)) err(where, `further: unknown source ${f.src}`);
    usedSources.add(f.src);
    if (!citedIn.has(f.src)) citedIn.set(f.src, new Set());
    citedIn.get(f.src).add(`${where}#further`);
    return { src: f.src, note: compile(`${where}.further[${i}]`, f.note || '', { inline: true }) };
  });
  outReads[key] = {
    title: front.title, subtitle: front.subtitle || '',
    needs: (front.needs || []).map((x, i) => compile(`${where}.needs[${i}]`, x, { inline: true })),
    html: html.join('\n'), toc, minutes: Math.max(1, Math.round(words / 200)), further,
    ...(key.startsWith('case-') || key.startsWith('deep-') ? { meta: { when: front.when || '', where: front.where || '', kind: front.kind || '', order: front.order ?? 99, chapters: front.chapters || [], hook: compile(`${where}.hook`, front.hook || '', { inline: true }) } } : {}),
  };
}

// ---------------------------------------------------------------- concept map (content/concepts.yaml)
const conceptsRaw = load('concepts.yaml');
const layerIds = new Set(conceptsRaw.layers.map((l) => l.id));
const nodeIds = new Set();
for (const n of conceptsRaw.nodes) {
  if (!glossIds.has(n.id)) err('concepts', `node ${n.id} is not a glossary term`);
  if (!layerIds.has(n.layer)) err('concepts', `node ${n.id}: unknown layer ${n.layer}`);
  if (nodeIds.has(n.id)) err('concepts', `node ${n.id} twice`);
  nodeIds.add(n.id);
}
for (const [f, label, t] of conceptsRaw.links) {
  if (!nodeIds.has(f) || !nodeIds.has(t)) err('concepts', `link ${f} -> ${t}: unknown node`);
  if (/\d/.test(label)) err('concepts', `link ${f} -> ${t}: numbers need a citation, keep them out of link labels`);
}
const outConcepts = { layers: conceptsRaw.layers, nodes: conceptsRaw.nodes, links: conceptsRaw.links.map(([from, label, to]) => ({ from, label, to })) };

const outSources = sources.map((s, i) => ({ ...s, n: i + 1, used: usedSources.has(s.id), citedIn: [...(citedIn.get(s.id) || [])], supports: compile(`sources/${s.id}.supports`, s.supports, { inline: true, noCheck: true }) }));
for (const s of sources) if (!usedSources.has(s.id) && !s.reading) warnings.push(`source ${s.id} is never cited (mark reading: true if it is further reading)`);
const toCheck = sources.filter((s) => s.status === 'to-check').length;

// ---------------------------------------------------------------- report
if (warnings.length) console.warn(warnings.map((w) => '  warn  ' + w).join('\n'));
if (errors.length) {
  console.error(errors.map((e) => '  ERROR ' + e).join('\n'));
  console.error(`\n${errors.length} rule violation(s). Build stopped.`);
  process.exit(1);
}
console.log(`content ok: ${outCh01.stops.length} stops, ${outTransformer.parts.length} transformer parts, ${Object.values(outSections).map((c) => c.sections.length).join(' + ')} chapter sections, ${outGlossary.length} glossary terms, ${Object.values(outQuizzes).flat().length} quiz items, ${Object.keys(outReads).length} reading texts (${Object.values(outReads).reduce((a, r) => a + r.minutes, 0)} min), ${sources.length} sources (${toCheck} still to check against the original)`);

if (!checkOnly) {
  // reading texts are the bulk of the content: their HTML goes into one file each, loaded when opened
  const readDir = path.join(ROOT, 'src/generated/reads');
  fs.rmSync(readDir, { recursive: true, force: true });
  fs.mkdirSync(readDir, { recursive: true });
  const readsIndex = {};
  for (const [k, r] of Object.entries(outReads)) {
    const { html, ...rest } = r;
    readsIndex[k] = rest;
    fs.writeFileSync(path.join(readDir, `${k}.json`), JSON.stringify(html));
  }
  const out = { chapters: outChapters, ch01: outCh01, ...outSections, transformer: outTransformer, quizzes: outQuizzes, concepts: outConcepts, mapTours, reads: readsIndex, glossary: outGlossary, sources: outSources, meta: { built: new Date().toISOString().slice(0, 10), toCheck } };
  fs.mkdirSync(path.join(ROOT, 'src/generated'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'src/generated/content.json'), JSON.stringify(out));
}
