"""Build and solve a small PyPSA network in PyPSA-Eur's structure, then export it for chapter 11.

Six regions of Germany, one winter week, 2030-like capacities (assumed), costs from technology-data costs_2025.csv.
"""
import json, math, sys, csv
import numpy as np, pandas as pd, pypsa

TD = sys.argv[1]; OUT = sys.argv[2]; GEO = sys.argv[3]
costs = {}
for row in csv.reader(open(TD)):
    if len(row) > 2 and row[0] != 'technology':
        try: costs[(row[0], row[1])] = float(row[2])
        except ValueError: pass
def ann(r, n): return r / (1 - (1 + r) ** -n)
def capex(tech, per_kwh=False):
    inv = costs[(tech, 'investment')] * 1000  # EUR/MW or EUR/MWh
    return inv * (ann(0.07, costs[(tech, 'lifetime')]) + costs.get((tech, 'FOM'), 0) / 100)

H = 168
weekday = [48, 46, 45, 45, 46, 50, 57, 63, 66, 67, 67, 67, 66, 65, 64, 63, 63, 65, 67, 66, 62, 58, 54, 50]
def interp(a, h):
    x = (h / 24) % 7; i = int(x); f = x - i; return a[i] * (1 - f) + a[min(6, i + 1)] * f
def sun(h, peak, rise=8.5, sett=16):
    t = h % 24 + 0.5; x = (t - rise) / (sett - rise); return 0 if x <= 0 or x >= 1 else peak * math.sin(math.pi * x) ** 1.3
load_tot = np.array([weekday[h % 24] * 1.2 * (0.88 if h // 24 >= 5 else 1) for h in range(H)]) * 1000  # MW
wind_base = np.array([max(0.02, interp([0.55, 0.45, 0.12, 0.05, 0.06, 0.25, 0.45], h) + 0.04 * math.sin(h / 24 * 2 * math.pi)) for h in range(H)])
solar_base = np.array([sun(h, [0.1, 0.06, 0.08, 0.05, 0.07, 0.12, 0.1][h // 24]) for h in range(H)])

REG = [  # name, lon, lat, load share, onwind share, solar share, wind factor, solar factor, label
    ('DE0 0', 8.6, 53.2, 0.10, 0.30, 0.10, 1.25, 0.9, 'North-west'),
    ('DE0 1', 12.9, 53.0, 0.10, 0.30, 0.12, 1.15, 0.95, 'North-east'),
    ('DE0 2', 7.2, 51.3, 0.24, 0.10, 0.15, 0.85, 0.95, 'West'),
    ('DE0 3', 10.3, 50.8, 0.16, 0.15, 0.15, 0.9, 1.0, 'Centre'),
    ('DE0 4', 9.0, 48.6, 0.18, 0.07, 0.22, 0.6, 1.15, 'South-west'),
    ('DE0 5', 11.9, 48.6, 0.22, 0.08, 0.26, 0.6, 1.15, 'South-east'),
]
n = pypsa.Network()
n.set_snapshots(pd.date_range('2030-01-14', periods=H, freq='h'))
n.snapshot_weightings = n.snapshot_weightings.astype(float) * 0 + 8760 / H
for c, co2, col in [('AC', 0, '#70af1d'), ('DC', 0, '#8a1caf'), ('onwind', 0, '#235ebc'), ('offwind-ac', 0, '#6895dd'), ('solar', 0, '#f9d002'), ('ror', 0, '#3dbfb0'),
                    ('lignite', 0.4069, '#9e5a01'), ('coal', 0.3361, '#545454'), ('CCGT', 0.198, '#a85522'), ('OCGT', 0.198, '#e0986c'), ('load', 0, '#dd2e23'),
                    ('battery', 0, '#ace37f'), ('H2', 0, '#bf13a0'), ('battery charger', 0, '#ace37f'), ('battery discharger', 0, '#ace37f'), ('H2 Electrolysis', 0, '#ff29d9'), ('H2 Fuel Cell', 0, '#c251ae')]:
    n.add('Carrier', c, co2_emissions=co2, color=col)
for name, x, y, *_r, label in REG:
    n.add('Bus', name, v_nom=380, x=x, y=y, carrier='AC', country='DE')
    n.buses.loc[name, 'location'] = name

def hav(a, b):
    (x1, y1), (x2, y2) = [(n.buses.at[k, 'x'], n.buses.at[k, 'y']) for k in (a, b)]
    p = math.pi / 180; d = math.sin((y2 - y1) * p / 2) ** 2 + math.cos(y1 * p) * math.cos(y2 * p) * math.sin((x2 - x1) * p / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(d))
LINES = [(0, 1, 3), (0, 2, 4), (0, 3, 3), (1, 3, 4), (1, 5, 2), (2, 3, 4), (2, 4, 4), (3, 4, 3), (3, 5, 3), (4, 5, 3)]
for i, (a, b, par) in enumerate(LINES):
    A, B = REG[a][0], REG[b][0]; length = round(hav(A, B) * 1.25, 1)
    n.add('Line', str(i), bus0=A, bus1=B, type='Al/St 240/40 4-bundle 380.0', num_parallel=par, length=length,
          s_nom=round(math.sqrt(3) * 380 * 2.58 * par, 1), s_max_pu=0.7, x=0.246 * length / par, r=0.03 * length / par, carrier='AC')
for i, (a, b, l) in enumerate([(0, 4, 'Brunsbüttel to Großgartach'), (0, 5, 'Wilster to Bergrheinfeld')]):
    A, B = REG[a][0], REG[b][0]
    n.add('Link', f'DC {i}', bus0=A, bus1=B, p_nom=2000, p_min_pu=-1, carrier='DC', length=round(hav(A, B) * 1.25, 1), efficiency=1)

mc = lambda t: costs[(t, 'VOM')] + costs.get((t if t not in ('CCGT', 'OCGT') else 'gas', 'fuel'), 0) / costs[(t, 'efficiency')] if t not in ('lignite', 'coal') else costs[(t, 'VOM')] + costs[(t, 'fuel')] / costs[(t, 'efficiency')]
for name, x, y, ls, ws, ss, wf, sf, label in REG:
    n.add('Load', name, bus=name, p_set=load_tot * ls, carrier='load')
    n.add('Generator', f'{name} onwind', bus=name, carrier='onwind', p_nom=round(115000 * ws), p_max_pu=np.clip(wind_base * wf, 0, 1), marginal_cost=costs[('onwind', 'VOM')], capital_cost=capex('onwind'))
    n.add('Generator', f'{name} solar', bus=name, carrier='solar', p_nom=round(215000 * ss), p_max_pu=np.clip(solar_base * sf, 0, 1), marginal_cost=0.01, capital_cost=capex('solar-utility'))
    n.add('Generator', f'{name} CCGT', bus=name, carrier='CCGT', p_nom=round(30000 * ls), efficiency=costs[('CCGT', 'efficiency')], marginal_cost=round(mc('CCGT'), 2), capital_cost=capex('CCGT'))
    n.add('Generator', f'{name} OCGT', bus=name, carrier='OCGT', p_nom_extendable=True, efficiency=costs[('OCGT', 'efficiency')], marginal_cost=round(mc('OCGT'), 2), capital_cost=capex('OCGT'))
for name, share in [('DE0 0', 0.7), ('DE0 1', 0.3)]:
    n.add('Generator', f'{name} offwind-ac', bus=name, carrier='offwind-ac', p_nom=round(30000 * share), p_max_pu=np.clip(wind_base * 1.4 + 0.08, 0, 1), marginal_cost=costs[('offwind', 'VOM')], capital_cost=capex('offwind'))
for name, cap in [('DE0 1', 4000), ('DE0 2', 4000)]:
    n.add('Generator', f'{name} lignite', bus=name, carrier='lignite', p_nom=cap, efficiency=costs[('lignite', 'efficiency')], marginal_cost=round(mc('lignite'), 2))
for name, cap in [('DE0 0', 2000), ('DE0 2', 3000)]:
    n.add('Generator', f'{name} coal', bus=name, carrier='coal', p_nom=cap, efficiency=costs[('coal', 'efficiency')], marginal_cost=round(mc('coal'), 2))
for name, cap in [('DE0 4', 1600), ('DE0 5', 2400)]:
    n.add('Generator', f'{name} ror', bus=name, carrier='ror', p_nom=cap, p_max_pu=0.55, marginal_cost=0)

# stores as in PyPSA-Eur's attach_stores: a bus per carrier and location, a store, a charger and a discharger link
for name, *_ in REG:
    for car, store, ch, dis, chn, disn in [('battery', 'battery storage', 'battery inverter', 'battery inverter', 'charger', 'discharger'),
                                            ('H2', 'hydrogen storage underground', 'electrolysis', 'fuel cell', 'Electrolysis', 'Fuel Cell')]:
        b = f'{name} {car}'
        n.add('Bus', b, carrier=car, x=n.buses.at[name, 'x'], y=n.buses.at[name, 'y'], v_nom=1)
        n.buses.loc[b, 'location'] = name
        n.add('Store', b, bus=b, carrier=car, e_cyclic=True, e_nom_extendable=True, capital_cost=capex(store))
        n.add('Link', f'{b} {chn}', bus0=name, bus1=b, carrier=f'{car} {chn}', p_nom_extendable=True, efficiency=costs[(ch, 'efficiency')], capital_cost=capex(ch))
        n.add('Link', f'{b} {disn}', bus0=b, bus1=name, carrier=f'{car} {disn}', p_nom_extendable=True, efficiency=costs[(dis, 'efficiency')],
              capital_cost=0 if car == 'battery' else capex(dis) * costs[(dis, 'efficiency')])

limit = float(sys.argv[4]) if len(sys.argv) > 4 else None
if limit:
    n.add('GlobalConstraint', 'CO2Limit', type='primary_energy', carrier_attribute='co2_emissions', sense='<=', constant=limit)
status = n.optimize(solver_name='highs', assign_all_duals=True)
print(status, 'obj', n.objective / 1e9)
w = n.snapshot_weightings.generators
gen = n.generators_t.p.mul(w, axis=0).sum()
em = sum(gen[g] / n.generators.at[g, 'efficiency'] * n.carriers.at[n.generators.at[g, 'carrier'], 'co2_emissions'] for g in n.generators.index)
print('emissions t/a', round(em), 'gc mu', n.global_constraints.mu.to_dict() if len(n.global_constraints) else None)
ac = n.buses.index[n.buses.carrier == 'AC']
print(n.buses_t.marginal_price[ac].describe().round(1).T[['mean', 'min', 'max']])
print('lines max loading', (n.lines_t.p0.abs().max() / n.lines.s_nom / 0.7).round(2).to_dict())
print('lines_t keys', list(n.lines_t.keys()), {k: int((v.abs()>1e-3).sum().sum()) for k, v in n.lines_t.items() if k.startswith('mu')})
print('OCGT', n.generators.p_nom_opt.filter(like='OCGT').round().to_dict())
print('stores', n.stores.e_nom_opt.round().to_dict())
print('links', n.links.p_nom_opt.round().to_dict())
n.export_to_netcdf(OUT)
print("objective EUR", n.objective)
