"""Export the SimBench low-voltage grid 1-LV-rural2--0-sw, with two representative days of its profiles, for chapter 13.

Run with: python export_lv.py ../../src/data/lv_rural2.json   (needs simbench and pandapower from PyPI)
Also prints a pandapower reference power flow used to validate the explorer's own solver.
"""
import json, sys, math
import numpy as np, pandas as pd
import simbench as sb, pandapower as pp

CODE = '1-LV-rural2--0-sw'
net = sb.get_simbench_net(CODE)
lv = net.bus.index[net.bus.vn_kv < 1]
tr = net.trafo.iloc[0]
geo = {i: json.loads(g)['coordinates'] for i, g in net.bus.geo.items()}
lat0 = np.mean([geo[i][1] for i in lv])
ids = {b: k for k, b in enumerate(lv)}
xy = {b: ((geo[b][0]) * math.cos(math.radians(lat0)) * 111.32, geo[b][1] * 110.57) for b in lv}  # km
mx, my = min(v[0] for v in xy.values()), max(v[1] for v in xy.values())
buses = [{'id': ids[b], 'name': net.bus.at[b, 'name'], 'x': round((xy[b][0] - mx) * 1000, 1), 'y': round((my - xy[b][1]) * 1000, 1)} for b in lv]
lines = [{'f': ids[r.from_bus], 't': ids[r.to_bus], 'len': round(r.length_km * 1000, 1), 'r': r.r_ohm_per_km * r.length_km, 'x': r.x_ohm_per_km * r.length_km, 'imax': r.max_i_ka * 1000, 'type': r.std_type} for r in net.line.itertuples()]

# two representative days from the profiles (15-min, a full year): the sunniest June day and the January day with the highest household load
prof = net.profiles
load_p = prof['load'].copy(); load_p['time'] = pd.to_datetime(load_p['time'], dayfirst=True)
ren = prof['renewables'].copy(); ren['time'] = pd.to_datetime(ren['time'], dayfirst=True)
pvcol = [c for c in ren.columns if c != 'time']
year = int(load_p['time'].dt.year.mode()[0])
pv_day = ren.set_index('time')[pvcol].resample('D').sum().mean(axis=1)
summer = pv_day[(pv_day.index.month == 6)].idxmax()
h0 = [c for c in load_p.columns if c.startswith('H0') and c.endswith('_pload')]
ld = load_p.set_index('time')[h0].resample('D').sum().mean(axis=1)
jan = ld[(ld.index.month == 1) & (ld.index.dayofweek < 5)]
winter = jan.idxmax()
def hourly(df, day, cols):
    d = df.set_index('time').loc[str(day.date())][cols]
    return d.resample('h').mean()
profiles = {}
for name, day in [('winter', winter), ('summer', summer)]:
    lp = hourly(load_p, day, [c for c in load_p.columns if c.endswith('_pload')])
    rp = hourly(ren, day, pvcol)
    profiles[name] = {'date': str(day.date()), 'load': {c[:-6]: [round(v, 4) for v in lp[c]] for c in lp.columns}, 'pv': {c: [round(v, 4) for v in rp[c]] for c in rp.columns}}
loads = [{'bus': ids[r.bus], 'profile': r.profile, 'p': r.p_mw * 1000, 'q': r.q_mvar * 1000, 'house': r.profile.startswith('H0')} for r in net.load.itertuples()]
sgens = [{'bus': ids[r.bus], 'profile': r.profile, 'p': r.p_mw * 1000} for r in net.sgen.itertuples()]
out = {
    'code': CODE, 'year': year, 'vm_mv': float(net.ext_grid.vm_pu.iloc[0]),
    'trafo': {'name': tr.std_type, 'sn': tr.sn_mva * 1000, 'vk': tr.vk_percent, 'vkr': tr.vkr_percent, 'tapStep': tr.tap_step_percent, 'tapMin': int(tr.tap_min), 'tapMax': int(tr.tap_max), 'lv': ids[tr.lv_bus]},
    'buses': buses, 'lines': lines, 'loads': loads, 'sgens': sgens, 'profiles': profiles,
}
# reference: pandapower AC power flow at the winter day's 18:00 with profile values, for validation of the explorer's solver
h = 18
for i, r in net.load.iterrows():
    v = profiles['winter']['load'][r.profile][h]
    net.load.at[i, 'p_mw'] = r.p_mw * v; net.load.at[i, 'q_mvar'] = r.q_mvar * v
for i, r in net.sgen.iterrows():
    net.sgen.at[i, 'p_mw'] = r.p_mw * profiles['winter']['pv'][r.profile][h]
pp.runpp(net)
out['reference'] = {'case': f'winter {h}:00, profiles only', 'vm': {ids[b]: round(float(net.res_bus.vm_pu[b]), 5) for b in lv}, 'trafo_loading': round(float(net.res_trafo.loading_percent.iloc[0]), 3)}
json.dump(out, open(sys.argv[1], 'w'), separators=(',', ':'))
print(CODE, 'buses', len(buses), 'lines', len(lines), 'loads', len(loads), 'houses', sum(l['house'] for l in loads), 'sgens', len(sgens), 'winter', winter.date(), 'summer', summer.date(), 'year', year)
print('reference vmin', net.res_bus.vm_pu[lv].min(), 'trafo', net.res_trafo.loading_percent.iloc[0])
print('total line km', sum(l['len'] for l in lines) / 1000, 'pv cols', pvcol, 'pv max', max(profiles['summer']['pv'][pvcol[0]]))
