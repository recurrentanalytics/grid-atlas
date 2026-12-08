// Chapter 9 explorer: merit order, a day of hourly clearing, two nodes with a line limit.
import {
  DAYS, MARKET_DEFAULTS, MARKET_PRESETS, TECHS,
  clear, clearDay, clearNodal, nodalBlocks, supplyCurve, type Block, type MarketMode, type MarketState,
} from '../sim/market';
import type { Stage } from './sectionChapter';

const fmt = (x: number, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const tech = Object.fromEntries(TECHS.map((t) => [t.id, t]));
const nameOf = (id: string) => (id === 'scarcity' ? 'Nobody: demand exceeds supply' : tech[id]?.name ?? id);
const eur = (p: number) => `${fmt(p, Math.abs(p) < 10 ? 1 : 0)} €/MWh`;
const SHORT: Record<string, string> = { mustrun: 'must-run', solar: 'solar', wind: 'wind', hydro: 'hydro', lignite: 'lignite', coal: 'coal', ccgt: 'CCGT', ocgt: 'OCGT', dr: 'DR' };
const Y_MIN = -50, Y_MAX = 300; // EUR/MWh shown; higher bids are drawn clipped

/** Stepped supply curve with demand and price, in pixel space. */
function stepChart(blocks: Block[], demand: number, price: number, W: number, H: number, xmax: number, opt: { served?: Record<string, number>; label?: string } = {}) {
  const L = 52, R = 14, T = 26, B = 32;
  const x = (q: number) => L + (q / xmax) * (W - L - R);
  const y = (p: number) => T + ((Y_MAX - Math.max(Y_MIN, Math.min(Y_MAX, p))) / (Y_MAX - Y_MIN)) * (H - T - B);
  let q0 = 0, bars = '', labels = '', clipN = 0;
  for (const b of blocks) {
    const q1 = q0 + b.cap, used = opt.served ? (opt.served[b.tech.id] ?? 0) : Math.max(0, Math.min(b.cap, demand - q0));
    const top = y(b.cost), base = y(Math.min(0, b.cost) < 0 ? b.cost : 0), zero = y(0);
    const y1 = Math.min(top, zero), h = Math.max(2, Math.abs(zero - top));
    bars += `<rect x="${x(q0)}" y="${b.cost >= 0 ? y1 : zero}" width="${Math.max(1, x(q1) - x(q0) - 1)}" height="${b.cost >= 0 ? h : Math.max(2, base - zero)}" fill="${b.tech.color}" fill-opacity="${used > 1e-6 ? 0.9 : 0.28}"/>`;
    if (b.cost > Y_MAX) labels += `<text x="${(x(q0) + x(q1)) / 2}" y="${T - 6 + 14 * clipN++}" class="mx-clip">${fmt(b.cost)} ↑</text>`;
    if (x(q1) - x(q0) > 34 && b.cost <= Y_MAX) labels += `<text x="${(x(q0) + x(q1)) / 2}" y="${Math.min(H - B - 6, (b.cost >= 0 ? y1 : zero) - 5)}" class="mx-blabel">${SHORT[b.tech.id] ?? b.tech.id}</text>`;
    q0 = q1;
  }
  const ticksY = [0, 50, 100, 150, 200, 250, 300].map((p) => `<line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}" class="grid"/><text x="${L - 6}" y="${y(p) + 4}" class="tick" style="text-anchor:end">${p}</text>`).join('');
  const step = xmax > 150 ? 50 : xmax > 60 ? 20 : 10;
  const ticksX = Array.from({ length: Math.floor(xmax / step) + 1 }, (_, i) => i * step).map((q) => `<text x="${x(q)}" y="${H - B + 15}" class="tick">${q}</text>`).join('');
  const dx = x(Math.min(demand, xmax)), py = y(price);
  const priceTxt = price > Y_MAX ? `${eur(price)} ↑` : eur(price);
  return `${ticksY}${ticksX}<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#4a5a6e"/>${bars}${labels}
    <line x1="${dx}" x2="${dx}" y1="${T - 4}" y2="${H - B}" class="mx-demand"/><text x="${dx + 5}" y="${T + 10}" class="mx-dlabel">${opt.label ?? 'demand'} ${fmt(demand, 1)} GW</text>
    <line x1="${L}" x2="${W - R}" y1="${py}" y2="${py}" class="mx-price"/><circle cx="${dx}" cy="${py}" r="5" class="mx-dot"/>
    <text x="${W - R - 4}" y="${py + (py < T + 30 ? 16 : -7)}" class="mx-plabel">${priceTxt}</text>
    <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">€/MWh</text>
    <text x="${(L + W - R) / 2}" y="${H - 3}" class="axis-label">GW offered, cheapest first</text>`;
}

export function createMarketExplorer(host: HTMLElement): Stage {
  host.innerHTML = `
    <div class="ox mx">
      <div class="fs-top">
        <span class="seg mx-modes" role="group" aria-label="View"><button data-mode="merit">Merit order</button><button data-mode="day">A day</button><button data-mode="nodal">Two nodes</button></span>
        <div class="fs-readouts" id="mx-readouts"></div>
      </div>
      <div class="ox-main" id="mx-main"></div>
      <div class="ox-controls mx-controls" id="mx-controls"></div>
      <p class="fs-note" id="mx-note"></p>
    </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  let st: MarketState = structuredClone(MARKET_DEFAULTS);
  let built: MarketMode | null = null;
  host.querySelectorAll<HTMLButtonElement>('.mx-modes button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as MarketMode; render(); }));

  const slider = (id: string, label: string, min: number, max: number, stepv: number) => `<label class="ox-wind">${label} <output id="o-${id}"></output><input type="range" id="c-${id}" min="${min}" max="${max}" step="${stepv}"></label>`;
  const bind = (id: string, set: (v: number) => void) => $<HTMLInputElement>(`#c-${id}`).addEventListener('input', (e) => { set(+(e.target as HTMLInputElement).value); render(); });
  const show = (id: string, v: number, txt: string) => { $<HTMLInputElement>(`#c-${id}`).value = String(v); $(`#o-${id}`).textContent = txt; };
  const supportToggle = `<label class="switch"><input type="checkbox" id="t-sup"><span>Market premium for wind and solar</span></label>`;

  function build() {
    built = st.mode;
    const main = $('#mx-main'), ctl = $('#mx-controls'), note = $('#mx-note');
    if (st.mode === 'merit') {
      main.className = 'ox-main split';
      main.innerHTML = `<div class="fs-chart" id="mx-c1"><svg></svg></div><div class="lx-part" id="mx-side" tabindex="0" role="region" aria-label="Market details"></div>`;
      ctl.innerHTML = slider('d', 'Demand', 30, 90, 1) + slider('w', 'Wind', 0, 1, 0.05) + slider('s', 'Solar', 0, 0.8, 0.05) + slider('g', 'Gas price', 10, 150, 1) + slider('co2', 'CO₂ price', 0, 200, 5) + `<div class="fs-toggles">${supportToggle}</div>`;
      bind('d', (v) => (st.demand = v)); bind('w', (v) => (st.avail.wind = v)); bind('s', (v) => (st.avail.solar = v));
      bind('g', (v) => (st.prices.gas = v)); bind('co2', (v) => (st.prices.co2 = v));
      note.textContent = 'One bidding zone, no trade with neighbours, demand that does not react to price. Fleet sizes are assumed and loosely shaped like Germany; costs, efficiencies and emission factors are from PyPSA technology-data. Must-run and demand-response bids are assumed.';
    } else if (st.mode === 'day') {
      main.className = 'ox-main charts mx-day';
      main.innerHTML = `<div class="fs-chart" id="mx-c1"><div class="fs-legend" id="mx-l1"></div><svg></svg></div><div class="fs-chart" id="mx-c2"><svg></svg></div>`;
      ctl.innerHTML = `<span class="seg mx-days" role="group" aria-label="Day">${DAYS.map((d) => `<button data-day="${d.id}">${d.name}</button>`).join('')}</span>` + slider('h', 'Hour', 0, 23, 1) + `<div class="fs-toggles">${supportToggle}</div><span class="ox-hint">Click a chart to pick an hour.</span>`;
      ctl.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((b) => b.addEventListener('click', () => { st.day = b.dataset.day!; render(); }));
      bind('h', (v) => (st.hour = v));
      for (const id of ['#mx-c1', '#mx-c2']) $(id).addEventListener('click', (e) => { const svg = $<SVGSVGElement>(`${id} svg`), r = svg.getBoundingClientRect(); const fx = ((e as MouseEvent).clientX - r.left - 52) / (r.width - 76); st.hour = Math.max(0, Math.min(23, Math.floor(fx * 24))); render(); });
      note.textContent = 'Each hour is cleared on its own against the same fleet as in the merit-order view. Load, solar and wind profiles are assumed. Real day-ahead auctions clear all hours, and since recently quarter-hours, in one run with bids that can link hours together.';
    } else {
      main.className = 'ox-main split';
      main.innerHTML = `<div class="mx-nodes"><div class="fs-chart" id="mx-cN"><svg></svg></div><div class="mx-link" id="mx-link"></div><div class="fs-chart" id="mx-cS"><svg></svg></div></div><div class="lx-part" id="mx-side" tabindex="0" role="region" aria-label="Market details"></div>`;
      ctl.innerHTML = slider('lim', 'Line limit north to south', 0, 30, 0.5) + slider('w', 'Wind', 0, 1, 0.05) + slider('ls', 'Load in the south', 25, 60, 1);
      bind('lim', (v) => (st.nodal.limit = v)); bind('w', (v) => (st.avail.wind = v)); bind('ls', (v) => (st.nodal.loadS = v));
      note.textContent = 'Two nodes and one line, with the same fleet split between them by assumed shares: most wind and lignite in the north, most solar, coal and gas in the south. Each node then clears its own merit order given what the line can carry.';
    }
    const sup = host.querySelector<HTMLInputElement>('#t-sup');
    sup?.addEventListener('change', () => { st.prices.support = sup.checked; render(); });
  }

  function frame(id: string) { const svg = $<SVGSVGElement>(`${id} svg`); const W = svg.clientWidth, H = svg.clientHeight; return W && H ? { svg, W, H } : null; }

  // ------------------------------------------------------------------ merit order
  function drawMerit() {
    const blocks = supplyCurve(st.avail, st.prices), c = clear(blocks, st.demand);
    const total = blocks.reduce((s, b) => s + b.cap, 0);
    const f = frame('#mx-c1');
    if (f) f.svg.innerHTML = stepChart(blocks, st.demand, c.price, f.W, f.H, Math.ceil(Math.max(total, st.demand) / 10) * 10);
    $('#mx-side').innerHTML = `<h4>${c.marginal === 'scarcity' ? 'Scarcity: the price hits the cap' : `Price set by ${nameOf(c.marginal).toLowerCase()}`}</h4>
      <table class="lx-table"><thead><tr><th>Unit</th><th>Bid €/MWh</th><th>Runs GW</th></tr></thead><tbody>${blocks.map((b) => `<tr class="${b.tech.id === c.marginal ? 'mx-marg' : ''}"><td><i class="ox-dot" style="background:${b.tech.color}"></i>${b.tech.name}</td><td>${fmt(b.cost, 1)}</td><td>${fmt(c.dispatch[b.tech.id] ?? 0, 1)} / ${fmt(b.cap, 1)}</td></tr>`).join('')}</tbody></table>
      <p>${c.marginal === 'scarcity' ? `Every offer is accepted and ${fmt(c.shortfall, 1)} GW is still missing. The auction stops at the harmonised maximum price; in reality demand bids that do fall away at high prices, and the system operator steps in if they are not enough.` : `Every unit that runs is paid ${eur(c.price)}, the bid of the last unit needed. Units further left earn the difference to their own cost; that margin pays back their capital.`}</p>`;
    show('d', st.demand, `${fmt(st.demand)} GW`); show('w', st.avail.wind, `${fmt(st.avail.wind * 100)} % of ${tech.wind.cap} GW`); show('s', st.avail.solar, `${fmt(st.avail.solar * 100)} % of ${tech.solar.cap} GW`);
    show('g', st.prices.gas, `${fmt(st.prices.gas)} €/MWh`); show('co2', st.prices.co2, `${fmt(st.prices.co2)} €/t`);
    $<HTMLInputElement>('#t-sup').checked = st.prices.support;
    $('#mx-readouts').innerHTML = `
      <div class="${c.price >= 300 || c.price < 0 ? 'warn' : 'ok'}"><span>Clearing price</span><b>${eur(c.price)}</b><small>${c.marginal === 'scarcity' ? 'price cap' : nameOf(c.marginal)}</small></div>
      <div><span>CO₂</span><b>${fmt(c.emissions * 1000)} t per hour</b><small>${fmt(c.emissions * 1000 / st.demand)} g per kWh</small></div>
      <div><span>Wind and solar not used</span><b>${fmt(c.spill, 1)} GW</b></div>`;
  }

  // ------------------------------------------------------------------ a day
  const STACK = ['mustrun', 'hydro', 'wind', 'solar', 'lignite', 'coal', 'ccgt', 'ocgt', 'dr'];
  function drawDay() {
    const d = DAYS.find((x) => x.id === st.day)!, res = clearDay(d, st.prices), h = st.hour, c = res[h];
    const xAxis = (x: (t: number) => number, H: number, B: number) => [0, 6, 12, 18, 24].map((t) => `<text x="${x(t)}" y="${H - B + 15}" class="tick">${String(t).padStart(2, '0')}:00</text>`).join('');
    const f1 = frame('#mx-c1');
    if (f1) {
      const { svg, W, H } = f1, L = 52, R = 24, T = 28, B = 30;
      const x = (t: number) => L + (t / 24) * (W - L - R);
      const vmax = 100, y = (v: number) => T + ((vmax - v) / vmax) * (H - T - B);
      let areas = '';
      const base = Array(24).fill(0);
      for (const id of STACK) {
        const top = res.map((r, i) => base[i] + (r.dispatch[id] ?? 0));
        if (top.every((v, i) => v - base[i] < 1e-6)) continue;
        let p = '';
        for (let i = 0; i < 24; i++) p += `${i ? 'L' : 'M'}${x(i)},${y(top[i])}L${x(i + 1)},${y(top[i])}`;
        for (let i = 23; i >= 0; i--) p += `L${x(i + 1)},${y(base[i])}L${x(i)},${y(base[i])}`;
        areas += `<path d="${p}Z" fill="${tech[id].color}" fill-opacity="0.85"/>`;
        for (let i = 0; i < 24; i++) base[i] = top[i];
      }
      let ld = '';
      for (let i = 0; i < 24; i++) ld += `${i ? 'L' : 'M'}${x(i)},${y(d.load[i])}L${x(i + 1)},${y(d.load[i])}`;
      svg.innerHTML = `${xAxis(x, H, B)}${[0, 25, 50, 75, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${v}</text>`).join('')}
        ${areas}<path d="${ld}" class="mx-load"/><rect x="${x(h)}" y="${T - 4}" width="${x(h + 1) - x(h)}" height="${H - B - T + 4}" class="mx-hour"/>
        <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">GW</text>`;
      $('#mx-l1').innerHTML = STACK.filter((id) => res.some((r) => (r.dispatch[id] ?? 0) > 1e-6)).map((id) => `<span><i style="background:${tech[id].color}"></i>${tech[id].name}</span>`).join('') + `<span><i style="background:#e8eef5"></i>Load</span>`;
    }
    const f2 = frame('#mx-c2');
    if (f2) {
      const { svg, W, H } = f2, L = 52, R = 24, T = 14, B = 30, pmin = -50, pmax = 200;
      const x = (t: number) => L + (t / 24) * (W - L - R);
      const y = (p: number) => T + ((pmax - Math.max(pmin, Math.min(pmax, p))) / (pmax - pmin)) * (H - T - B);
      const bars = res.map((r, i) => { const col = r.price < 0 ? '#5b9dff' : r.price > pmax ? '#ff6b4a' : '#f0c94a'; return `<rect x="${x(i) + 1}" y="${Math.min(y(0), y(r.price))}" width="${x(i + 1) - x(i) - 2}" height="${Math.max(1.5, Math.abs(y(r.price) - y(0)))}" fill="${col}" fill-opacity="${i === h ? 1 : 0.6}"/>${r.price > pmax ? `<text x="${(x(i) + x(i + 1)) / 2}" y="${T + 10}" class="mx-clip">${fmt(r.price)}</text>` : ''}`; }).join('');
      svg.innerHTML = `${xAxis(x, H, B)}${[-50, 0, 50, 100, 150, 200].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" style="text-anchor:end">${v}</text>`).join('')}
        <line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#4a5a6e"/>${bars}
        <text x="14" y="${(H - B + T) / 2}" class="axis-label" transform="rotate(-90 14 ${(H - B + T) / 2})">€/MWh</text>`;
    }
    host.querySelectorAll<HTMLButtonElement>('.mx-days button').forEach((b) => b.classList.toggle('active', b.dataset.day === st.day));
    show('h', h, `${String(h).padStart(2, '0')}:00 to ${String(h + 1).padStart(2, '0')}:00`);
    $<HTMLInputElement>('#t-sup').checked = st.prices.support;
    const neg = res.filter((r) => r.price < 0).length, avg = res.reduce((s, r, i) => s + r.price * d.load[i], 0) / d.load.reduce((a, b) => a + b, 0);
    $('#mx-readouts').innerHTML = `
      <div class="${c.price < 0 || c.price >= 300 ? 'warn' : 'ok'}"><span>Price at ${String(h).padStart(2, '0')}:00</span><b>${eur(c.price)}</b><small>${c.marginal === 'scarcity' ? 'price cap' : nameOf(c.marginal)}</small></div>
      <div><span>Load-weighted day average</span><b>${eur(avg)}</b><small>${neg} negative hour${neg === 1 ? '' : 's'}</small></div>
      <div><span>Wind and solar not used</span><b>${fmt(c.spill, 1)} GW</b><small>at that hour</small></div>`;
  }

  // ------------------------------------------------------------------ two nodes
  function drawNodal() {
    const r = clearNodal(st.nodal, st.avail, st.prices);
    const N = nodalBlocks(st.avail, st.prices, true), S = nodalBlocks(st.avail, st.prices, false);
    const xmax = Math.ceil(Math.max(N.reduce((s, b) => s + b.cap, 0), S.reduce((s, b) => s + b.cap, 0), st.nodal.loadS + 5) / 10) * 10;
    const share = (side: Block[], id: string, all: number) => { const tot = [...N, ...S].filter((b) => b.tech.id === id).reduce((u, b) => u + b.cap, 0); const mine = side.find((b) => b.tech.id === id)?.cap ?? 0; return tot ? (all * mine) / tot : 0; };
    const servedOf = (side: Block[], cl: typeof r.cN) => (r.congested ? cl.dispatch : Object.fromEntries(side.map((b) => [b.tech.id, share(side, b.tech.id, r.zonal.dispatch[b.tech.id] ?? 0)])));
    const genN = st.nodal.loadN + r.flow, genS = st.nodal.loadS - r.flow;
    const fN = frame('#mx-cN'), fS = frame('#mx-cS');
    if (fN) fN.svg.innerHTML = `<text x="58" y="16" class="mx-ntitle">North · load ${fmt(st.nodal.loadN)} GW</text>` + stepChart(N, genN, r.pN, fN.W, fN.H, xmax, { served: servedOf(N, r.cN), label: 'local generation' });
    if (fS) fS.svg.innerHTML = `<text x="58" y="16" class="mx-ntitle">South · load ${fmt(st.nodal.loadS)} GW</text>` + stepChart(S, genS, r.pS, fS.W, fS.H, xmax, { served: servedOf(S, r.cS), label: 'local generation' });
    const dir = r.flow >= 0 ? 'north to south' : 'south to north';
    $('#mx-link').innerHTML = `<div class="mx-arrow ${r.congested ? 'full' : ''}"><b>${fmt(Math.abs(r.flow), 1)} GW</b><span>${dir}</span><span>limit ${fmt(st.nodal.limit, 1)} GW${r.congested ? ', full' : ''}</span></div>`;
    const rent = (r.pS - r.pN) * r.flow * 1000; // EUR per hour
    $('#mx-side').innerHTML = r.congested ? `<h4>The line is full, so the prices split</h4>
      <p>Without the limit, ${fmt(Math.abs(r.flowZonal), 1)} GW would flow ${dir}. The line carries only ${fmt(st.nodal.limit, 1)} GW.</p>
      <p><b>Shadow price.</b> One more MWh of load in the south cannot come over the full line; the next southern unit must make it, so it costs <b>${eur(r.pS)}</b>. One more MWh in the north is met by the cheapest unused northern unit: <b>${eur(r.pN)}</b>. These marginal costs are the dual values of each node's balance constraint, and they are exactly the prices that clear each node.</p>
      <p>The line's own constraint has a shadow price too: ${eur(r.pS - r.pN)}, the saving from one more MW of capacity for one hour. The buyers in the south pay more than the sellers in the north receive; the difference, <b>${fmt(Math.abs(rent) / 1000)} thousand euros per hour</b>, is the congestion rent.</p>`
      : `<h4>The line is not full: one price everywhere</h4>
      <p>The cheapest dispatch sends ${fmt(Math.abs(r.flow), 1)} GW ${dir}, within the limit of ${fmt(st.nodal.limit, 1)} GW. An extra MWh anywhere is met by the same marginal unit (${nameOf(r.zonal.marginal).toLowerCase()}), so both nodal balance constraints have the same shadow price, <b>${eur(r.pN)}</b>.</p>
      <p>Lower the line limit or raise the wind to see the prices separate.</p>`;
    show('lim', st.nodal.limit, `${fmt(st.nodal.limit, 1)} GW`); show('w', st.avail.wind, `${fmt(st.avail.wind * 100)} % of ${tech.wind.cap} GW`); show('ls', st.nodal.loadS, `${fmt(st.nodal.loadS)} GW`);
    $('#mx-readouts').innerHTML = `
      <div><span>North price</span><b>${eur(r.pN)}</b></div>
      <div class="${r.congested ? 'warn' : 'ok'}"><span>South price</span><b>${eur(r.pS)}</b></div>
      <div><span>Congestion rent</span><b>${fmt(Math.abs(rent) / 1000)} k€ per hour</b><small>${r.congested ? 'price gap × flow' : 'no congestion'}</small></div>`;
  }

  function render() {
    if (built !== st.mode) build();
    host.querySelectorAll<HTMLButtonElement>('.mx-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
    if (st.mode === 'merit') drawMerit(); else if (st.mode === 'day') drawDay(); else drawNodal();
  }
  const ro = new ResizeObserver(() => render());
  ro.observe($('#mx-main'));
  render();
  return {
    applyPreset(name) { st = (MARKET_PRESETS[name] || ((s: MarketState) => s))(structuredClone(st)); render(); },
    destroy() { ro.disconnect(); },
  };
}
