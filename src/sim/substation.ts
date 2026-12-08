// Chapter 5 teaching model: a 380/110 kV substation with a double busbar, two line bays, two transformer bays and
// a bus coupler. Switching is topological: a part is live if a closed path connects it to a line whose remote end is
// in service. "Current" through a switch is judged from what lies on either side of it (a source, a load, earth).

export type Kind = 'cb' | 'ds' | 'es' | 'tr';
export interface Sw { id: string; kind: Kind; a: string; b: string; bay: string; label: string }
export const EARTH = 'EARTH';

export interface BayDef { id: string; type: 'line' | 'trafo' | 'coupler'; name: string; x: number }
export const BAYS: BayDef[] = [
  { id: 'L1', type: 'line', name: 'Line North', x: 140 },
  { id: 'T1', type: 'trafo', name: 'Transformer 1', x: 320 },
  { id: 'BC', type: 'coupler', name: 'Bus coupler', x: 490 },
  { id: 'T2', type: 'trafo', name: 'Transformer 2', x: 660 },
  { id: 'L2', type: 'line', name: 'Line South', x: 830 },
];

export const SWITCHES: Sw[] = [];
for (const b of BAYS) {
  const add = (s: Omit<Sw, 'bay'>) => SWITCHES.push({ ...s, bay: b.id });
  if (b.type === 'coupler') {
    add({ id: `${b.id}.Q1`, kind: 'ds', a: 'BB1', b: `${b.id}.A`, label: 'Q1' });
    add({ id: `${b.id}.Q0`, kind: 'cb', a: `${b.id}.A`, b: `${b.id}.B`, label: 'Q0' });
    add({ id: `${b.id}.Q2`, kind: 'ds', a: 'BB2', b: `${b.id}.B`, label: 'Q2' });
    continue;
  }
  add({ id: `${b.id}.Q1`, kind: 'ds', a: 'BB1', b: `${b.id}.J`, label: 'Q1' });
  add({ id: `${b.id}.Q2`, kind: 'ds', a: 'BB2', b: `${b.id}.J`, label: 'Q2' });
  add({ id: `${b.id}.Q0`, kind: 'cb', a: `${b.id}.J`, b: `${b.id}.M`, label: 'Q0' });
  add({ id: `${b.id}.Q8`, kind: 'es', a: `${b.id}.M`, b: EARTH, label: 'Q8' });
  add({ id: `${b.id}.Q9`, kind: 'ds', a: `${b.id}.M`, b: `${b.id}.X`, label: 'Q9' });
  if (b.type === 'trafo') {
    add({ id: `${b.id}.TR`, kind: 'tr', a: `${b.id}.X`, b: `${b.id}.L`, label: '' });
    add({ id: `${b.id}.QL`, kind: 'cb', a: `${b.id}.L`, b: 'B110', label: 'Q0' });
  }
}
export const swById = new Map(SWITCHES.map((s) => [s.id, s]));

export interface State { closed: Record<string, boolean>; lineOn: Record<string, boolean>; interlock: boolean }

export function normalState(): State {
  const closed: Record<string, boolean> = {};
  for (const s of SWITCHES) closed[s.id] = s.kind === 'tr' || (s.kind !== 'es' && !s.id.endsWith('.Q2') && !s.id.endsWith('.Q1'));
  // line North and transformer 1 on busbar 1, transformer 2 and line South on busbar 2, coupler closed
  Object.assign(closed, { 'L1.Q1': true, 'T1.Q1': true, 'T2.Q2': true, 'L2.Q2': true, 'BC.Q1': true, 'BC.Q2': true });
  return { closed, lineOn: { L1: true, L2: true }, interlock: true };
}

const SOURCES = (st: State) => (['L1', 'L2'] as const).filter((l) => st.lineOn[l]).map((l) => `${l}.X`);
const LOADS = ['B110'];

function adjacency(st: State, skip?: string, viaTransformers = true) {
  const adj = new Map<string, string[]>();
  const link = (a: string, b: string) => { (adj.get(a) || adj.set(a, []).get(a)!).push(b); (adj.get(b) || adj.set(b, []).get(b)!).push(a); };
  for (const s of SWITCHES) if (st.closed[s.id] && s.id !== skip && (viaTransformers || s.kind !== 'tr')) link(s.a, s.b);
  return adj;
}
function reach(adj: Map<string, string[]>, from: string[]) {
  const seen = new Set(from), q = [...from];
  while (q.length) { const n = q.pop()!; for (const m of adj.get(n) || []) if (!seen.has(m)) { seen.add(m); q.push(m); } }
  return seen;
}

/** Live nodes (connected to an in-service line), and whether earth is touched by a live part. */
export function energised(st: State) {
  const live = reach(adjacency(st), SOURCES(st));
  return { live, faulted: live.has(EARTH), citySupplied: live.has('B110') };
}

interface Side { src: boolean; load: boolean; earth: boolean }
function side(set: Set<string>, st: State): Side {
  return { src: SOURCES(st).some((s) => set.has(s)), load: LOADS.some((l) => set.has(l)), earth: set.has(EARTH) };
}

export type Verdict = { ok: true } | { ok: false; reason: string; fault: boolean };

/** Would operating switch s now be safe? Breakers may always open; everything else is judged by what it would do. */
export function judge(st: State, id: string): Verdict {
  const s = swById.get(id)!;
  const closing = !st.closed[id];
  // a parallel path through busbars and switches (not through transformers, whose impedance is high) means that
  // no current is made or broken: it merely moves to the other path
  if (reach(adjacency(st, id, false), [s.a]).has(s.b)) return { ok: true };
  const adj = adjacency(st, id);
  const A = reach(adj, [s.a]);
  const B = reach(adj, [s.b]);
  const a = side(A, st), b = side(B, st);
  if (s.kind === 'cb') {
    if (!closing) return { ok: true };
    if ((a.src && b.earth) || (b.src && a.earth)) return { ok: false, reason: 'Closing this breaker would connect a live part to earth.', fault: true };
    return { ok: true };
  }
  if (s.kind === 'es') {
    if (!closing) return { ok: true };
    if (A.size > 1 || a.src) return { ok: false, reason: 'An earthing switch may only close on a part that is isolated on both sides: open the breaker and the disconnectors first.', fault: a.src };
    return { ok: true };
  }
  // disconnector
  if (closing) {
    if ((a.src && b.earth) || (b.src && a.earth)) return { ok: false, reason: 'Closing this disconnector would connect a live part to earth.', fault: true };
    if ((a.src && (b.src || b.load)) || (b.src && a.load)) return { ok: false, reason: 'Closing this disconnector would make load current. Close it with the breaker open, then close the breaker.', fault: true };
    return { ok: true };
  }
  if ((a.src && (b.src || b.load)) || (b.src && a.load)) return { ok: false, reason: 'This disconnector is carrying current. Opening it would draw an arc: open the breaker first.', fault: true };
  return { ok: true };
}

/** Protection: trip every closed breaker bordering the zone that contains the fault nodes. Returns the tripped ids. */
export function protect(st: State, faultNodes: string[]): string[] {
  const adj = new Map<string, string[]>();
  for (const s of SWITCHES) if (st.closed[s.id] && s.kind !== 'cb') {
    (adj.get(s.a) || adj.set(s.a, []).get(s.a)!).push(s.b); (adj.get(s.b) || adj.set(s.b, []).get(s.b)!).push(s.a);
  }
  const zone = reach(adj, faultNodes);
  const tripped: string[] = [];
  for (const s of SWITCHES) if (s.kind === 'cb' && st.closed[s.id] && (zone.has(s.a) || zone.has(s.b))) { st.closed[s.id] = false; tripped.push(s.id); }
  for (const l of ['L1', 'L2']) if (zone.has(`${l}.X`)) st.lineOn[l] = false; // the remote end trips as well
  return tripped;
}

// ------------------------------------------------------------------ tasks
export type TaskId = 'free' | 'maintenance' | 'transfer';
export const TASKS: Record<TaskId, { title: string; goal: string; checks: { label: string; test: (st: State) => boolean }[] }> = {
  free: { title: 'Free switching', goal: 'Operate any switch by clicking it.', checks: [] },
  maintenance: {
    title: 'Release transformer 1 for maintenance',
    goal: 'Take transformer 1 out of service, isolate it and earth it, without interrupting the supply to the 110 kV network.',
    checks: [
      { label: 'Both breakers of transformer 1 open', test: (s) => !s.closed['T1.Q0'] && !s.closed['T1.QL'] },
      { label: 'Disconnectors Q1, Q2 and Q9 open', test: (s) => !s.closed['T1.Q1'] && !s.closed['T1.Q2'] && !s.closed['T1.Q9'] },
      { label: 'Earthing switch Q8 closed', test: (s) => s.closed['T1.Q8'] },
      { label: '110 kV network still supplied', test: (s) => energised(s).citySupplied },
    ],
  },
  transfer: {
    title: 'Move Line North to busbar 2',
    goal: 'Connect Line North to busbar 2 instead of busbar 1, without ever interrupting its flow.',
    checks: [
      { label: 'Bus coupler closed, so both busbars are at the same voltage', test: (s) => s.closed['BC.Q0'] && s.closed['BC.Q1'] && s.closed['BC.Q2'] },
      { label: 'Line North connected to busbar 2 (Q2 closed)', test: (s) => s.closed['L1.Q2'] },
      { label: 'Line North released from busbar 1 (Q1 open)', test: (s) => !s.closed['L1.Q1'] },
      { label: 'Line North in service throughout (breaker closed)', test: (s) => s.closed['L1.Q0'] && s.closed['L1.Q9'] && s.lineOn.L1 },
    ],
  },
};
