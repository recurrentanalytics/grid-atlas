// Typed access to the compiled content (src/generated/content.json, written by scripts/build-content.mjs).
import raw from './generated/content.json';

export type Layer = 'simple' | 'engineer' | 'model';
export type Level = 'gen' | 'ehv' | 'hv' | 'mv' | 'lv';
export type Owner = 'generator' | 'tso' | 'dso' | 'msb' | 'customer';

export interface Stop {
  id: string; n: number; name: string; de: string; level: Level; owner: Owner;
  inModel: 'yes' | 'partly' | 'no' | boolean; lede: string; layers: Record<Layer, string>;
}
export interface Part { id: string; name: string; de: string; simple: string; engineer: string; model: string }
export interface QuizItem { q: string; options: string[]; answer: number; explain: string }
export interface Term { id: string; en: string; de: string; short: string; body?: string; see?: string[] }
export interface Source {
  id: string; n: number; type: string; authors?: string; year: number; title: string; publisher?: string;
  edition?: string; url?: string; doi?: string; accessed?: string; status: 'checked' | 'excerpt' | 'corroborated' | 'to-check'; checkNote?: string;
  supports: string; used: boolean; citedIn: string[]; reading?: boolean;
}
export interface Section {
  id: string; title: string; lede: string; scenario?: { label: string; preset: string }; layers: Record<Layer, string>;
}
export interface Chapter {
  n: number; id: string; title: string; question: string; status: 'built' | 'planned';
  space: [number, number]; time: [number, number]; objectives: string[];
}

/** A long-form reading text (content/read/<key>.md). */
export interface Reading {
  title: string; subtitle: string; needs: string[]; minutes: number;
  toc: { id: string; title: string }[]; further: { src: string; note: string }[];
  meta?: { when: string; where: string; kind: string; order: number; chapters: number[]; hook: string };
}

export interface SectionChapter { n: number; title: string; subtitle: string; intro: string; why: string; modelSummary: string; sections: Section[] }

interface Content {
  chapters: Chapter[];
  ch01: { title: string; subtitle: string; intro: string; why: string; modelSummary: string; stops: Stop[] };
  transformer: { title: string; subtitle: string; intro: string; parts: Part[] };
  ch02: SectionChapter;
  ch03: SectionChapter;
  ch04: SectionChapter;
  ch05: SectionChapter;
  ch06: SectionChapter;
  ch07: SectionChapter;
  ch08: SectionChapter;
  ch09: SectionChapter;
  ch10: SectionChapter;
  ch11: SectionChapter;
  ch12: SectionChapter;
  ch13: SectionChapter;
  quizzes: Record<string, QuizItem[]>;
  mapTours: { id: string; mode: 'voltage' | 'areas' | 'clusters' | 'nep'; n?: number; view: [number, number, number]; focus?: string; label?: string }[];
  concepts: { layers: { id: string; label: string }[]; nodes: { id: string; layer: string; ch: number; label?: string }[]; links: { from: string; label: string; to: string }[] };
  reads: Record<string, Reading>;
  glossary: Term[];
  sources: Source[];
  meta: { built: string; toCheck: number };
}

export const content = raw as unknown as Content;

// YAML reads a bare `yes` as true; normalise.
for (const s of content.ch01.stops) if (s.inModel === true) s.inModel = 'yes';

export const LEVELS: Record<Level, { label: string; de: string; color: string }> = {
  gen: { label: 'Generator voltage', de: 'Generatorspannung', color: '#b48cf2' },
  ehv: { label: 'Extra-high voltage, 380 kV', de: 'Höchstspannung', color: '#ff6b4a' },
  hv: { label: 'High voltage, 110 kV', de: 'Hochspannung', color: '#f5b131' },
  mv: { label: 'Medium voltage, 20 kV', de: 'Mittelspannung', color: '#2fc4b2' },
  lv: { label: 'Low voltage, 230/400 V', de: 'Niederspannung', color: '#5b9dff' },
};

export const OWNERS: Record<Owner, { label: string; de: string }> = {
  generator: { label: 'Power station operator', de: 'Kraftwerksbetreiber' },
  tso: { label: 'Transmission system operator', de: 'Übertragungsnetzbetreiber' },
  dso: { label: 'Distribution system operator', de: 'Verteilnetzbetreiber' },
  msb: { label: 'Metering point operator', de: 'Messstellenbetreiber' },
  customer: { label: 'Building owner', de: 'Anschlussnehmer' },
};

export const MODEL_STATE = {
  yes: { label: 'In PyPSA-Eur', cls: 'in' },
  partly: { label: 'Partly in PyPSA-Eur', cls: 'partly' },
  no: { label: 'Not in PyPSA-Eur', cls: 'out' },
} as const;

export const STATUS_INFO: Record<Source['status'], { label: string; text: string }> = {
  checked: { label: 'Checked', text: 'The cited statement was confirmed against the source text itself.' },
  excerpt: { label: 'Excerpt', text: 'Confirmed against excerpts of the source, or against code or documents that quote it, not yet against the full original.' },
  corroborated: { label: 'Corroborated', text: 'The original was not available here; the cited statement agrees with independent secondary sources, named in the note.' },
  'to-check': { label: 'To check', text: 'Mostly textbooks and standards cited from knowledge; page and wording still to be checked in a library copy.' },
};

export const glossaryById = new Map(content.glossary.map((t) => [t.id, t]));
export const sourceById = new Map(content.sources.map((s) => [s.id, s]));

/** Turn a build-time location key such as "ch01/stop ehv-line.engineer" into a readable label. */
export function describeLocation(where: string): { label: string; href: string } {
  const stop = where.match(/^ch01\/stop ([\w-]+)\.(\w+)$/);
  if (stop) {
    const s = content.ch01.stops.find((x) => x.id === stop[1]);
    const layer = stop[2] === 'model' ? 'Model' : stop[2] === 'engineer' ? 'Engineer' : stop[2] === 'simple' ? 'Simple' : '';
    return { label: `Ch. 1, stop ${s?.n}: ${s?.name}${layer ? ` (${layer})` : ''}`, href: `#/ch/1/stop/${stop[1]}` };
  }
  const part = where.match(/^transformer\/([\w-]+)/);
  if (part) {
    const p = content.transformer.parts.find((x) => x.id === part[1]);
    return { label: `Ch. 1, transformer: ${p?.name}`, href: `#/ch/1/transformer/${part[1]}` };
  }
  if (where.startsWith('transformer')) return { label: 'Ch. 1, transformer introduction', href: '#/ch/1/transformer' };
  const sec = where.match(/^ch(0[2-9]|1\d)\/section ([\w-]+)\.(\w+)$/);
  if (sec) {
    const s = content[`ch${sec[1]}` as 'ch02' | 'ch03' | 'ch04' | 'ch05' | 'ch06' | 'ch07' | 'ch08' | 'ch09' | 'ch10' | 'ch11' | 'ch12' | 'ch13'].sections.find((x) => x.id === sec[2]);
    const layer = { simple: 'Simple', engineer: 'Engineer', model: 'Model' }[sec[3]] || '';
    return { label: `Ch. ${+sec[1]}: ${s?.title}${layer ? ` (${layer})` : ''}`, href: `#/ch/${+sec[1]}/s/${sec[2]}` };
  }
  const q = where.match(/^ch(\d\d)\/quiz\[(\d+)\]/);
  if (q) return { label: `Ch. ${+q[1]}, check question ${+q[2] + 1}`, href: `#/ch/${+q[1]}/check` };
  const intro = where.match(/^ch(0[2-9]|1\d)\./);
  if (intro) return { label: `Ch. ${+intro[1]}, introduction`, href: `#/ch/${+intro[1]}` };
  const rd = where.match(/^read\/(ch(\d\d)|story|map|geography|case-[\w-]+|deep-[\w-]+)(?:#([\w-]+))?/);
  if (rd) {
    const r = content.reads[rd[1]];
    const sec = rd[3] && rd[3] !== 'start' && rd[3] !== 'further' ? r?.toc.find((t) => t.id === rd[3]) : null;
    const isCase = rd[1].startsWith('case-');
    const isMap = rd[1] === 'map';
    const isDeep = rd[1].startsWith('deep-');
    const isGeo = rd[1] === 'geography';
    const base = isMap ? '#/map' : isGeo ? '#/geography' : rd[1] === 'story' ? '#/story' : isCase ? `#/case/${rd[1].slice(5)}` : isDeep ? `#/deep/${rd[1].slice(5)}` : `#/ch/${+rd[2]}/read`;
    const name = isMap ? 'Map' : isGeo ? 'Geography of the grid' : rd[1] === 'story' ? 'The whole story' : isCase ? `Case: ${r?.title}` : isDeep ? `Deep dive: ${r?.title}` : `Ch. ${+rd[2]}, reading`;
    return { label: `${name}${sec ? `: ${sec.title.replace(/<[^>]+>/g, '')}` : rd[3] === 'further' ? ': read further' : ''}`, href: sec && !isMap ? `${base}/${sec.id}` : base };
  }
  const g = where.match(/^glossary\/([\w-]+)/);
  if (g) return { label: `Glossary: ${glossaryById.get(g[1])?.en}`, href: `#/glossary/${g[1]}` };
  if (where.startsWith('ch01')) return { label: 'Ch. 1, introduction', href: '#/ch/1' };
  return { label: where, href: '#/' };
}

export function formatSource(s: Source): string {
  const bits = [s.authors, `(${s.year})`, `<em>${s.title}</em>`, s.edition, s.publisher].filter(Boolean);
  return bits.join('. ').replace(/\.\./g, '.');
}

// The HTML of each reading text is its own chunk (src/generated/reads/<key>.json), loaded when opened.
const readLoaders = import.meta.glob<string>('./generated/reads/*.json', { import: 'default' });
/** The compiled HTML of a reading text. */
export function loadReadHtml(key: string): Promise<string> {
  const f = readLoaders[`./generated/reads/${key}.json`];
  return f ? f() : Promise.reject(new Error(`no reading text ${key}`));
}
