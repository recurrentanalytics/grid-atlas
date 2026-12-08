// Chapter 5 substation explorer: a clickable single-line diagram with interlocking, protection and switching tasks.
import { BAYS, SWITCHES, EARTH, TASKS, energised, judge, normalState, protect, swById, type State, type TaskId, type Sw } from '../sim/substation';
import { LEVELS } from '../content';
import type { Stage } from './sectionChapter';

const C = { ehv: LEVELS.ehv.color, hv: LEVELS.hv.color, dead: '#4a5668', earth: '#4cc38a', fault: '#ff3b3b' };
const BB1 = 70, BB2 = 110, X0 = 60, X1 = 910;
type Msg = { kind: 'info' | 'ok' | 'warn' | 'bad'; text: string };

// geometry of every switch symbol: position and orientation
interface Geo { x: number; y: number; vertical: boolean }
const GEO: Record<string, Geo> = {};
for (const b of BAYS) {
  if (b.type === 'coupler') {
    GEO[`${b.id}.Q1`] = { x: b.x - 30, y: 150, vertical: true };
    GEO[`${b.id}.Q0`] = { x: b.x, y: 200, vertical: false };
    GEO[`${b.id}.Q2`] = { x: b.x + 30, y: 160, vertical: true };
    continue;
  }
  GEO[`${b.id}.Q1`] = { x: b.x - 22, y: 140, vertical: true };
  GEO[`${b.id}.Q2`] = { x: b.x + 22, y: 140, vertical: true };
  GEO[`${b.id}.Q0`] = { x: b.x, y: 215, vertical: true };
  GEO[`${b.id}.Q8`] = { x: b.x + 34, y: 262, vertical: false };
  GEO[`${b.id}.Q9`] = { x: b.x, y: 300, vertical: true };
  if (b.type === 'trafo') GEO[`${b.id}.QL`] = { x: b.x, y: 440, vertical: true };
}

export function createSubstationExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="sx">
      <div class="fs-top">
        <span class="seg sx-tasks" role="group" aria-label="Task">${(Object.keys(TASKS) as TaskId[]).map((t) => `<button data-task="${t}">${t === 'free' ? 'Free switching' : t === 'maintenance' ? 'Task: maintenance' : 'Task: busbar change'}</button>`).join('')}</span>
        <div class="fs-readouts" id="sx-readouts"></div>
      </div>
      <div class="sx-main">
        <div class="sx-diagram"><svg viewBox="0 8 960 540" id="sx-svg" role="group" aria-label="Single-line diagram of a 380/110 kV substation"></svg></div>
        <div class="sx-side">
          <div class="sx-task" id="sx-task"></div>
          <div class="sx-log" id="sx-log"></div>
        </div>
      </div>
      <div class="sx-controls">
        <label class="switch"><input type="checkbox" id="sx-interlock"><span>Interlocking</span></label>
        <button class="btn" id="sx-fault">Lightning strikes Line South</button>
        <button class="btn small" id="sx-reset">Reset to normal operation</button>
        <span class="sx-legend"><i style="background:${C.ehv}"></i>380 kV live <i style="background:${C.hv}"></i>110 kV live <i style="background:${C.dead}"></i>dead <i style="background:${C.earth}"></i>earthed</span>
      </div>
      <p class="fs-note">Teaching model of a double-busbar substation. Click a breaker (square) or a disconnector (blade) to operate it. Switching is judged by what lies on either side of a switch; no currents are computed.</p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: State = normalState();
  let task: TaskId = 'free';
  let log: Msg[] = [];
  let lost = false; // the 110 kV network lost supply during the current task
  let timers: number[] = [];
  const say = (m: Msg) => { log = [m, ...log].slice(0, 7); };

  // ------------------------------------------------------------------ operation
  function operate(id: string) {
    const s = swById.get(id)!;
    const closing = !st.closed[id];
    const v = judge(st, id);
    const name = `${BAYS.find((b) => b.id === s.bay)!.name}, ${s.kind === 'cb' ? 'breaker' : s.kind === 'es' ? 'earthing switch' : 'disconnector'} ${s.label}${s.id.endsWith('QL') ? ' (110 kV side)' : ''}`;
    if (!v.ok && st.interlock) { say({ kind: 'warn', text: `Blocked by interlocking: ${name}. ${v.reason}` }); render(); return; }
    const before = energised(st).citySupplied;
    st.closed[id] = closing;
    if (!v.ok) {
      const tripped = protect(st, [s.a, s.b].filter((n) => n !== EARTH));
      say({ kind: 'bad', text: `${name} ${closing ? 'closed' : 'opened'} without interlocking. ${v.reason.split('.')[0]}. Protection tripped ${tripped.length} breaker${tripped.length === 1 ? '' : 's'}${tripped.length ? ': ' + tripped.map(label).join(', ') : ''}.` });
      flash(id);
    } else say({ kind: 'info', text: `${name} ${closing ? 'closed' : 'opened'}.` });
    afterChange(before);
  }

  function afterChange(before: boolean) {
    const now = energised(st).citySupplied;
    if (before && !now) { say({ kind: 'bad', text: 'The 110 kV network has lost its supply.' }); lost = true; }
    if (!before && now) say({ kind: 'ok', text: 'The 110 kV network is supplied again.' });
    render();
  }

  const label = (id: string) => { const s = swById.get(id)!; return `${s.bay} ${s.label}${id.endsWith('QL') ? ' (110 kV)' : ''}`; };

  function lightning() {
    if (!st.lineOn.L2) { say({ kind: 'info', text: 'Line South is out of service already.' }); render(); return; }
    clearTimers();
    const before = energised(st).citySupplied;
    say({ kind: 'bad', text: 'Lightning causes a flashover on Line South. Distance protection at both ends sees a fault in zone 1.' });
    const tripped = protect(st, ['L2.X']);
    say({ kind: 'warn', text: `Breakers open within a few cycles: ${tripped.map(label).join(', ') || 'none in this substation'} and the breaker at the far end.` });
    afterChange(before);
    timers.push(window.setTimeout(() => {
      if (!tripped.length) return;
      const b2 = energised(st).citySupplied;
      st.lineOn.L2 = true;
      for (const id of tripped) st.closed[id] = true;
      say({ kind: 'ok', text: 'After a short dead time the arc has gone out. Automatic reclosing closes the breakers again: Line South is back in service.' });
      afterChange(b2);
    }, 2200));
  }
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  function flash(id: string) {
    const g = host.querySelector(`[data-sw="${id}"]`);
    g?.classList.add('sx-flash');
  }

  // ------------------------------------------------------------------ drawing
  function render() {
    const { live } = energised(st);
    const col = (node: string) => {
      if (earthedNodes().has(node)) return C.earth;
      if (!live.has(node)) return C.dead;
      return node === 'B110' || node.endsWith('.L') ? C.hv : C.ehv;
    };
    const line = (x1: number, y1: number, x2: number, y2: number, node: string, w = 3) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col(node)}" stroke-width="${w}" stroke-linecap="round"/>`;
    let g = '';
    // busbars
    g += `<line x1="${X0}" y1="${BB1}" x2="${X1}" y2="${BB1}" stroke="${col('BB1')}" stroke-width="6"/><text x="${X0 - 6}" y="${BB1 + 4}" class="sx-lbl" text-anchor="end">BB1</text>`;
    g += `<line x1="${X0}" y1="${BB2}" x2="${X1}" y2="${BB2}" stroke="${col('BB2')}" stroke-width="6"/><text x="${X0 - 6}" y="${BB2 + 4}" class="sx-lbl" text-anchor="end">BB2</text>`;
    g += `<text x="${X1}" y="${BB1 - 14}" class="sx-lbl" text-anchor="end">380 kV double busbar</text>`;
    // 110 kV side
    const t1 = BAYS.find((b) => b.id === 'T1')!.x, t2 = BAYS.find((b) => b.id === 'T2')!.x;
    g += `<line x1="${t1 - 40}" y1="490" x2="${t2 + 40}" y2="490" stroke="${col('B110')}" stroke-width="6"/><text x="${t1 - 46}" y="494" class="sx-lbl" text-anchor="end">110 kV busbar</text>`;
    const mid = (t1 + t2) / 2;
    g += line(mid, 490, mid, 528, 'B110') + `<path d="M${mid - 8},522 L${mid},536 L${mid + 8},522" fill="${col('B110')}"/><text x="${mid + 14}" y="534" class="sx-lbl">110 kV network: towns, industry, distribution</text>`;

    for (const b of BAYS) {
      const x = b.x;
      g += `<text x="${x}" y="30" class="sx-bay" text-anchor="middle">${b.name}</text>`;
      if (b.type === 'coupler') {
        g += line(x - 30, BB1, x - 30, 200, 'BC.A') + line(x - 30, 200, x - 12, 200, 'BC.A');
        g += line(x + 12, 200, x + 30, 200, 'BC.B') + line(x + 30, 200, x + 30, BB2, 'BC.B');
        continue;
      }
      const J = `${b.id}.J`, M = `${b.id}.M`, X = `${b.id}.X`;
      g += line(x - 22, BB1, x - 22, 175, J) + line(x + 22, BB2, x + 22, 175, J) + line(x - 22, 175, x + 22, 175, J) + line(x, 175, x, 200, J);
      g += line(x, 230, x, 285, M) + line(x, 262, x + 20, 262, M);
      g += `<path d="M${x + 50},${252} v20 M${x + 54},${256} v12 M${x + 58},${259} v6" stroke="#7d8ca0" stroke-width="2"/>`;
      g += line(x, 315, x, b.type === 'line' ? 400 : 345, X);
      if (b.type === 'line') {
        const on = st.lineOn[b.id];
        g += `<path d="M${x - 9},392 L${x},410 L${x + 9},392" fill="${col(X)}"/>`;
        g += `<text x="${x}" y="430" class="sx-lbl" text-anchor="middle">to the next substation</text><text x="${x}" y="446" class="sx-sub" text-anchor="middle">${on ? 'far end in service' : 'far end open'}</text>`;
        g += `<text x="${x + 12}" y="372" class="sx-sub">CT, VT</text><circle cx="${x}" cy="365" r="5" fill="none" stroke="#9aa8b9" stroke-width="1.4"/>`;
      } else {
        const L = `${b.id}.L`;
        g += `<circle cx="${x}" cy="362" r="17" fill="none" stroke="${col(X)}" stroke-width="3"/><circle cx="${x}" cy="384" r="17" fill="none" stroke="${col(L)}" stroke-width="3"/>`;
        g += `<text x="${x + 26}" y="376" class="sx-sub">380/110 kV</text>`;
        g += line(x, 401, x, 425, L) + line(x, 455, x, 490, 'B110');
      }
    }
    // switches on top
    for (const s of SWITCHES) if (s.kind !== 'tr') g += switchSymbol(s, col);
    const svg = $<SVGSVGElement>('#sx-svg');
    svg.innerHTML = g;
    svg.querySelectorAll<SVGGElement>('[data-sw]').forEach((el) => el.addEventListener('click', () => operate(el.dataset.sw!)));
    svg.querySelectorAll<SVGGElement>('[data-sw]').forEach((el) => el.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); operate(el.dataset.sw!); } }));
    drawSide();
  }

  function earthedNodes() {
    const set = new Set<string>();
    for (const s of SWITCHES) if (s.kind === 'es' && st.closed[s.id]) set.add(s.a);
    return set;
  }

  function switchSymbol(s: Sw, col: (n: string) => string) {
    const g0 = GEO[s.id];
    const closed = st.closed[s.id];
    const c = col(s.kind === 'es' ? s.a : closed ? s.a : s.a);
    const cb = col(s.b === EARTH ? s.a : s.b);
    const title = `${label(s.id)}: ${s.kind === 'cb' ? 'circuit breaker' : s.kind === 'es' ? 'earthing switch' : 'disconnector'}, ${closed ? 'closed' : 'open'}`;
    let body = '';
    const { x, y, vertical } = g0;
    if (s.kind === 'cb') {
      body = `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="3" fill="${closed ? c : '#0b0f14'}" stroke="${closed ? c : '#c4d0de'}" stroke-width="2.4"/>`;
      if (vertical) body += line2(x, y - 15, x, y - 12, c) + line2(x, y + 12, x, y + 15, cb);
    } else {
      // blade: fixed contact at one end, the blade hinged at the other
      const L = 16;
      if (vertical) {
        body = line2(x, y - L - 6, x, y - L, c) + line2(x, y + L, x, y + L + 6, cb);
        body += closed ? line2(x, y - L, x, y + L, c, 3) : line2(x, y + L, x - 13, y - L + 6, '#c4d0de', 3);
        body += `<line x1="${x - 6}" y1="${y - L}" x2="${x + 6}" y2="${y - L}" stroke="#c4d0de" stroke-width="2"/>`;
      } else {
        const ce = s.kind === 'es' ? (closed ? C.earth : '#c4d0de') : c;
        body = closed ? line2(x - L, y, x + L, y, ce, 3) : line2(x - L, y, x + L - 6, y - 13, '#c4d0de', 3);
        body += `<line x1="${x + L}" y1="${y - 6}" x2="${x + L}" y2="${y + 6}" stroke="#c4d0de" stroke-width="2"/>`;
      }
    }
    const tx = vertical ? x + 16 : x - 2, ty = vertical ? y + 4 : y + 22;
    return `<g class="sx-sw ${closed ? 'closed' : 'open'}" data-sw="${s.id}" tabindex="0" role="button" aria-label="${title}"><title>${title}</title>
      <rect x="${x - 22}" y="${y - 24}" width="44" height="48" fill="transparent"/>${body}<text x="${tx}" y="${ty}" class="sx-swl"${vertical ? '' : ' text-anchor="middle"'}>${s.label}</text></g>`;
  }
  const line2 = (x1: number, y1: number, x2: number, y2: number, c: string, w = 3) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;

  function drawSide() {
    const e = energised(st);
    const t = TASKS[task];
    const checks = t.checks.map((c) => ({ ...c, done: c.test(st) }));
    if (task === 'maintenance' && lost) checks[3].done = false;
    const all = checks.length && checks.every((c) => c.done);
    $('#sx-task').innerHTML = `<h4>${t.title}</h4><p>${t.goal}</p>${checks.length ? `<ul>${checks.map((c) => `<li class="${c.done ? 'done' : ''}">${c.label}</li>`).join('')}</ul>` : ''}
      ${all ? '<p class="sx-done">Done. This is the sequence an operator would follow, and the interlocking would have stopped every wrong step.</p>' : ''}
      ${task === 'maintenance' && lost ? '<p class="sx-lost">The 110 kV network lost supply during this task. Reset and try again: which breaker should open first?</p>' : ''}`;
    $('#sx-log').innerHTML = `<h4>Event log</h4>${log.length ? log.map((m) => `<p class="${m.kind}">${m.text}</p>`).join('') : '<p class="info">No events yet.</p>'}`;
    const linesIn = (['L1', 'L2'] as const).filter((l) => st.lineOn[l] && st.closed[`${l}.Q0`] && st.closed[`${l}.Q9`]).length;
    const trafosIn = (['T1', 'T2'] as const).filter((t2) => st.closed[`${t2}.Q0`] && st.closed[`${t2}.QL`] && st.closed[`${t2}.Q9`] && e.live.has(`${t2}.X`)).length;
    $('#sx-readouts').innerHTML = `
      <div class="${e.citySupplied ? 'ok' : 'warn'}"><span>110 kV network</span><b>${e.citySupplied ? 'supplied' : 'no supply'}</b></div>
      <div><span>Lines in service</span><b>${linesIn} of 2</b></div>
      <div><span>Transformers in service</span><b>${trafosIn} of 2</b></div>`;
    $<HTMLInputElement>('#sx-interlock').checked = st.interlock;
    host.querySelectorAll<HTMLButtonElement>('.sx-tasks button').forEach((b) => b.classList.toggle('active', b.dataset.task === task));
  }

  // ------------------------------------------------------------------ controls
  function setTask(t: TaskId, keepInterlock = false) {
    clearTimers();
    const il = st.interlock;
    st = normalState();
    if (keepInterlock) st.interlock = il;
    task = t; lost = false; log = [];
    say({ kind: 'info', text: t === 'free' ? 'Normal operation: Line North and transformer 1 on busbar 1, transformer 2 and Line South on busbar 2, bus coupler closed.' : `Task: ${TASKS[t].title}.` });
    render();
  }
  host.querySelectorAll<HTMLButtonElement>('.sx-tasks button').forEach((b) => b.addEventListener('click', () => setTask(b.dataset.task as TaskId, true)));
  $('#sx-interlock').addEventListener('change', (ev) => {
    st.interlock = (ev.target as HTMLInputElement).checked;
    say({ kind: st.interlock ? 'ok' : 'warn', text: st.interlock ? 'Interlocking on: unsafe operations are blocked.' : 'Interlocking off: unsafe operations will now be carried out, with the consequences.' });
    render();
  });
  $('#sx-fault').addEventListener('click', lightning);
  $('#sx-reset').addEventListener('click', () => setTask(task, true));

  setTask('free');

  return {
    applyPreset(name) {
      if (name === 'maintenance' || name === 'transfer') setTask(name);
      else if (name === 'fault') { setTask('free'); lightning(); }
      else if (name === 'nointerlock') {
        setTask('free');
        st.interlock = false;
        say({ kind: 'warn', text: 'Interlocking off. Try opening disconnector Q1 of transformer 1 while its breaker is closed.' });
        render();
      } else setTask('free');
    },
    destroy() { clearTimers(); },
  };
}
