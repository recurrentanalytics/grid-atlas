import json, sys, math, csv
import pypsa, numpy as np
n = pypsa.Network(sys.argv[1]); out = sys.argv[2]; geo = json.load(open(sys.argv[3]))
import os; attrdir = os.path.join(os.path.dirname(pypsa.__file__), 'data', 'component_attrs')
COLS = {
  'buses': ['v_nom', 'carrier', 'x', 'y', 'location', 'country', 'control'],
  'carriers': ['co2_emissions', 'color'],
  'generators': ['bus', 'carrier', 'p_nom', 'p_nom_extendable', 'p_nom_opt', 'p_max_pu', 'efficiency', 'marginal_cost', 'capital_cost'],
  'loads': ['bus', 'carrier', 'p_set'],
  'lines': ['bus0', 'bus1', 'type', 'num_parallel', 'length', 'x', 'r', 's_nom', 's_max_pu', 's_nom_opt', 'carrier'],
  'links': ['bus0', 'bus1', 'carrier', 'p_nom', 'p_nom_extendable', 'p_nom_opt', 'p_min_pu', 'efficiency', 'capital_cost', 'length'],
  'stores': ['bus', 'carrier', 'e_nom_extendable', 'e_nom_opt', 'e_cyclic', 'capital_cost'],
  'global_constraints': ['type', 'carrier_attribute', 'sense', 'constant', 'mu'],
}
TS = {'buses': ['marginal_price'], 'generators': ['p', 'p_max_pu'], 'loads': ['p_set'], 'lines': ['p0', 'mu_upper'], 'links': ['p0'], 'stores': ['e']}
def clean(v):
    if isinstance(v, (bool, np.bool_)): return bool(v)
    if isinstance(v, (float, np.floating)):
        v = float(v)
        if math.isnan(v): return None
        return round(v, 4) if abs(v) < 10 else round(v, 2)
    if isinstance(v, (int, np.integer)): return int(v)
    return v
comps = {}; docs = {}
for c, cols in COLS.items():
    df = getattr(n, c)
    tsd = getattr(n, c + '_t')
    rows = []
    for name, r in df.iterrows():
        row = {'name': name}
        for col in cols:
            if col in tsd and name in tsd[col].columns and col in ('p_max_pu', 'p_set', 's_max_pu', 'p_min_pu'):
                row[col] = 'series'
            else:
                row[col] = clean(r.get(col))
        rows.append(row)
    comps[c] = {'columns': ['name'] + cols, 'rows': rows}
    attrs = {}
    for a in csv.DictReader(open(os.path.join(attrdir, c + '.csv'))):
        attrs[a['attribute']] = a
    docs[c] = {k: {'unit': attrs[k]['unit'], 'type': attrs[k]['type'], 'desc': attrs[k]['description'], 'status': attrs[k]['status'], 'default': attrs[k]['default']} for k in ['name'] + cols + TS.get(c, []) if k in attrs}
ts = {}
for c, keys in TS.items():
    tsd = getattr(n, c + '_t')
    for k in keys:
        df = tsd[k]
        if df.empty or (df.abs().to_numpy().max() < 1e-6 and k != 'mu_upper'): continue
        d = 2 if k in ('p_max_pu',) else 1 if k in ('marginal_price', 'mu_upper') else 0
        ts[f'{c}_t.{k}'] = {col: [round(float(v), d) if d else int(round(float(v))) for v in df[col]] for col in df.columns}
# outline: largest polygon, RDP simplify
poly = max(geo['features'][0]['geometry']['coordinates'], key=lambda p: len(p[0]))[0]
def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        x0, y0 = pts[i]
        num = abs((y2 - y1) * x0 - (x2 - x1) * y0 + x2 * y1 - y2 * x1); den = math.hypot(y2 - y1, x2 - x1) or 1e-9
        if num / den > dmax: dmax, idx = num / den, i
    if dmax > eps: return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]
half = len(poly) // 2
outline = [[round(x, 3), round(y, 3)] for x, y in rdp(poly[:half + 1], 0.03)[:-1] + rdp(poly[half:], 0.03)]
w = float(n.snapshot_weightings.objective.iloc[0])
data = {'snapshots': [str(s)[:16] for s in n.snapshots], 'weight': round(w, 4), 'objective': round(float(n.objective)), 'components': comps, 'docs': docs, 'ts': ts, 'outline': outline,
        'pypsa': pypsa.__version__}
json.dump(data, open(out, 'w'), separators=(',', ':'))
print('outline pts', len(outline), 'size', os.path.getsize(out), 'ts keys', list(ts))
