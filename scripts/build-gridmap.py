"""Build the data file for the real-grid map (public/data/gridmap.json).

Inputs (not stored in this repository):
  1. PyPSA-Eur's copy of the GridKit extract of the ENTSO-E interactive map (March 2022),
     data/entsoegridkit/*.csv, CC-BY-4.0, The PyPSA-Eur Authors.
  2. PyPSA-Eur's list of NEP transmission projects, data/transmission_projects/nep/*.csv, CC-BY-4.0.
  3. Natural Earth admin-0 countries at 1:50m (public domain), converted to GeoJSON from the
     world-atlas package (countries-50m.json).

Usage:
  python scripts/build-gridmap.py <pypsa-eur checkout> <countries GeoJSON> public/data/gridmap.json

What it does:
  - keeps the European part of the network (a bounding box) and drops synthetic stations from the substation layer
  - assigns each substation to a synchronous area by country
  - projects everything to a Lambert azimuthal equal-area projection centred on 10 E, 52 N
  - simplifies line geometry and stores it delta-encoded in units of 100 m
  - clusters the substations of the 34 PyPSA-Eur countries with k-means, per country and synchronous area,
    in the style of PyPSA-Eur (see the map's notes for what differs)
"""
import csv, json, math, re, sys
from collections import defaultdict
import numpy as np

csv.field_size_limit(10**8)
EUR, GEO, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
GK = f"{EUR}/data/entsoegridkit"
BBOX = (-12.0, 34.0, 42.0, 72.0)  # lon0, lat0, lon1, lat1
LON0, LAT0, R = math.radians(10), math.radians(52), 6371.0
Q = 10  # coordinates in units of 100 m
PYPSA_EUR = "AL AT BA BE BG CH CZ DE DK EE ES FI FR GB GR HR HU IE IT LT LU LV ME MK NL NO PL PT RO RS SE SI SK XK".split()
I_NOM = {220: 1.29, 300: 1.935, 380: 2.58, 750: 4.16}  # kA per circuit, PyPSA standard types used by PyPSA-Eur


def proj(lon, lat):
    l, p = math.radians(lon), math.radians(lat)
    k = math.sqrt(2 / (1 + math.sin(LAT0) * math.sin(p) + math.cos(LAT0) * math.cos(p) * math.cos(l - LON0)))
    x = R * k * math.cos(p) * math.sin(l - LON0)
    y = R * k * (math.cos(LAT0) * math.sin(p) - math.sin(LAT0) * math.cos(p) * math.cos(l - LON0))
    return x, y


def inside(lon, lat):
    return BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]


def rows(name):
    with open(f"{GK}/{name}", newline="", encoding="utf8") as f:
        yield from csv.DictReader(f, quotechar="'")


def tag(tags, key):
    m = re.search(rf'"{key}"=>"([^"]*)"', tags or "")
    return m.group(1) if m else ""


def wkt(s):
    return [tuple(map(float, p.split())) for p in re.findall(r"[-\d.]+ [-\d.]+", s)]


def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    a, b = np.array(pts[0]), np.array(pts[-1])
    ab = b - a
    n = np.hypot(*ab) or 1e-9
    d = [abs(ab[0] * (p[1] - a[1]) - ab[1] * (p[0] - a[0])) / n for p in pts[1:-1]]
    i = int(np.argmax(d))
    if d[i] <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[: i + 2], tol)[:-1] + simplify(pts[i + 1 :], tol)


def simplify_ring(pts, tol):
    """A closed ring starts and ends at the same point: simplify its two halves separately."""
    m = len(pts) // 2
    return simplify(pts[: m + 1], tol)[:-1] + simplify(pts[m:], tol)


def enc(pts):
    out, px, py = [], 0, 0
    for x, y in pts:
        qx, qy = round(x * Q), round(y * Q)
        out += [qx - px, qy - py]
        px, py = qx, qy
    return out


# ---------------------------------------------------------------- buses
buses, bidx, raw_lonlat = [], {}, []
for r in rows("buses.csv"):
    lon, lat = float(r["x"]), float(r["y"])
    if not inside(lon, lat):
        continue
    c = tag(r["tags"], "country").replace("UK", "GB")
    bidx[r["bus_id"]] = len(buses)
    raw_lonlat.append((lon, lat))
    x, y = proj(lon, lat)
    buses.append(dict(id=r["bus_id"], station=r["station_id"], x=x, y=y, v=int(float(r["voltage"] or 0)), dc=r["dc"] == "t",
                      joint=r["symbol"] == "joint", uc=r["under_construction"] == "t", c=c,
                      name=tag(r["tags"], "name_all") or tag(r["tags"], "name")))

# ---------------------------------------------------------------- lines, links
lines = []
for r in rows("lines.csv"):
    if r["bus0"] not in bidx or r["bus1"] not in bidx:
        continue
    pts = [proj(*p) for p in wkt(r["geometry"])]
    lines.append(dict(b0=bidx[r["bus0"]], b1=bidx[r["bus1"]], v=int(float(r["voltage"])), n=int(float(r["circuits"] or 1)),
                      km=float(r["length"]) / 1000, ug=r["underground"] in ("t", "True"), uc=r["under_construction"] in ("t", "True"),
                      pts=simplify(pts, 0.4)))
links = []
for r in rows("links.csv"):
    if r["bus0"] not in bidx or r["bus1"] not in bidx:
        continue
    pts = [proj(*p) for p in wkt(r["geometry"])]
    links.append(dict(b0=bidx[r["bus0"]], b1=bidx[r["bus1"]], km=float(r["length"]) / 1000,
                      uc=r["under_construction"] in ("t", "True"), name=tag(r["tags"], "text_").strip().replace("None", ""), pts=simplify(pts, 0.4)))
print(f"{len(buses)} buses, {len(lines)} lines, {len(links)} links in the box")

# country of joints: nearest real bus
real = [i for i, b in enumerate(buses) if not b["joint"] and b["c"]]
rx = np.array([[buses[i]["x"], buses[i]["y"]] for i in real])
for b in buses:
    if not b["c"]:
        j = int(np.argmin(np.hypot(rx[:, 0] - b["x"], rx[:, 1] - b["y"])))
        b["c"] = buses[real[j]]["c"]

# ---------------------------------------------------------------- synchronous areas
# Assigned by country membership as of 2025 (Ukraine and Moldova since 2022, the Baltic states since 2025),
# not derived from the topology: back-to-back converters sit inside substations and the extract does not
# separate them reliably. Denmark is split at the Great Belt, the island of Ireland is one area.
AREAS = ["Continental Europe", "Nordic", "Great Britain", "Ireland and Northern Ireland", "IPS/UPS", "Iceland", "Outside ENTSO-E areas"]
NORDIC, IPS = {"NO", "SE", "FI"}, {"RU", "BY"}
CONT = set(PYPSA_EUR) - NORDIC - {"GB", "IE"} | {"UA", "MD", "XK", "LU"}
for b, r in zip(buses, raw_lonlat):
    c, lon, lat = b["c"], r[0], r[1]
    if c == "DK":
        a = "Nordic" if lon > 11.0 else "Continental Europe"
    elif c == "GB" and lon < -5.3 and 54.0 < lat < 55.4:
        a = "Ireland and Northern Ireland"
    elif c in NORDIC: a = "Nordic"
    elif c == "GB": a = "Great Britain"
    elif c == "IE": a = "Ireland and Northern Ireland"
    elif c in IPS: a = "IPS/UPS"
    elif c == "IS": a = "Iceland"
    elif c in CONT: a = "Continental Europe"
    else: a = "Outside ENTSO-E areas"
    b["area"] = AREAS.index(a)
sizes = defaultdict(int)
for b in buses:
    sizes[AREAS[b["area"]]] += 1
print("areas", dict(sizes))

# ---------------------------------------------------------------- clustering in the style of PyPSA-Eur
def kmeans(X, k, seed=0, it=60):
    rng = np.random.default_rng(seed)
    C = [X[rng.integers(len(X))]]
    for _ in range(1, k):
        d = np.min(((X[:, None, :] - np.array(C)[None]) ** 2).sum(-1), axis=1)
        C.append(X[rng.choice(len(X), p=d / d.sum())] if d.sum() > 0 else X[rng.integers(len(X))])
    C = np.array(C)
    for _ in range(it):
        lab = np.argmin(((X[:, None, :] - C[None]) ** 2).sum(-1), axis=1)
        C2 = np.array([X[lab == j].mean(0) if (lab == j).any() else C[j] for j in range(k)])
        if np.allclose(C, C2):
            break
        C = C2
    return C, lab

ac_in = {i for l in lines if not l["uc"] and l["v"] >= 220 for i in (l["b0"], l["b1"])}
scope = [i for i, b in enumerate(buses) if b["c"] in PYPSA_EUR and i in ac_in]
groups = defaultdict(list)
for i in scope:
    groups[(buses[i]["c"], buses[i]["area"])].append(i)
groups = {k: v for k, v in groups.items() if len(v) >= 3 or k[1] == 0}
print(f"{len(scope)} buses in the clustering scope, {len(groups)} country and area groups")
clusterings = {}
for N in (50, 100, 200, 400):
    keys = sorted(groups)
    w = np.array([len(groups[k]) for k in keys], float)
    n = np.ones(len(keys), int)
    while n.sum() < N:  # largest remainder by weight
        n[np.argmax(w / (n + 1))] += 1  # D'Hondt: the next cluster goes to the group with most buses per cluster
    busmap = [-1] * len(buses)
    centres = []
    for k, kk in zip(keys, n):
        idx = groups[k]
        X = np.array([[buses[i]["x"], buses[i]["y"]] for i in idx])
        kk = min(kk, len({(round(p[0], 1), round(p[1], 1)) for p in X}))
        C, lab = kmeans(X, kk, seed=len(idx))
        base = len(centres)
        for i, j in zip(idx, lab):
            busmap[i] = base + int(j)
        for c in C:
            centres.append([round(c[0] * Q), round(c[1] * Q), k[0], k[1]])
    clusterings[N] = dict(centres=centres, busmap=busmap)
    inside_km = sum(l["km"] for l in lines if not l["uc"] and busmap[l["b0"]] >= 0 and busmap[l["b0"]] == busmap[l["b1"]])
    total_km = sum(l["km"] for l in lines if not l["uc"] and busmap[l["b0"]] >= 0 and busmap[l["b1"]] >= 0)
    clusterings[N]["insideKm"], clusterings[N]["scopeKm"] = round(inside_km), round(total_km)
    print(f"N={N}: {len(centres)} clusters, {inside_km:.0f} of {total_km:.0f} km inside a cluster ({100 * inside_km / total_km:.0f} %)")

# ---------------------------------------------------------------- NEP projects
nep = []
for kind in ("lines", "links"):
    p = f"{EUR}/data/transmission_projects/nep/new_{kind}.csv"
    with open(p, newline="", encoding="utf8") as f:
        for r in csv.DictReader(f):
            x0, y0 = proj(float(r["x0"]), float(r["y0"]))
            x1, y1 = proj(float(r["x1"]), float(r["y1"]))
            pid = r.get("") or r.get("Unnamed: 0") or ""
            nep.append(dict(id=pid, kind="DC" if kind == "links" else "AC", a=r["bus0"].split("/")[0], b=r["bus1"].split("/")[0],
                            year=int(float(r["build_year"])) if r.get("build_year") else None, status=r.get("project_status", ""),
                            v=float(r["v_nom"]) if r.get("v_nom") else None, p=[round(x0 * Q), round(y0 * Q), round(x1 * Q), round(y1 * Q)]))
print(f"{len(nep)} NEP projects")

# ---------------------------------------------------------------- base map
geo = geo_all = json.load(open(GEO))
land = []
for f in geo["features"]:
    g = f["geometry"]
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    for poly in polys:
        ring = poly[0]
        if not any(BBOX[0] - 8 <= lon <= BBOX[2] + 8 and BBOX[1] - 6 <= lat <= BBOX[3] + 4 for lon, lat in ring):
            continue
        pts = simplify_ring([proj(lon, lat) for lon, lat in ring], 1.5)
        if len(pts) >= 4:
            land.append(enc(pts))

# ---------------------------------------------------------------- geography of the grid (numbers for the Geography text)
import networkx as nx
from shapely.geometry import shape, box
from shapely.ops import transform as shp_transform

def rating(v, n):
    t = 750 if v >= 750 else 380 if v >= 380 else 300 if v >= 300 else 220
    return math.sqrt(3) * v * I_NOM[t] * n

stations = [b["station"] or f"j{i}" for i, b in enumerate(buses)]
G = nx.Graph()
G.add_nodes_from(range(len(buses)))
mult = defaultdict(int)
for i, l in enumerate(lines):
    if l["uc"] or l["b0"] == l["b1"]:
        continue
    k = (min(l["b0"], l["b1"]), max(l["b0"], l["b1"]))
    mult[k] += 1
    G.add_edge(*k)
for r in rows("transformers.csv"):
    if r["bus0"] in bidx and r["bus1"] in bidx:
        k = (min(bidx[r["bus0"]], bidx[r["bus1"]]), max(bidx[r["bus0"]], bidx[r["bus1"]]))
        mult[k] += 99; G.add_edge(*k)
for l in links:
    if not l["uc"] and l["b0"] != l["b1"]:
        k = (min(l["b0"], l["b1"]), max(l["b0"], l["b1"]))
        mult[k] += 99; G.add_edge(*k)
# buses of one station are one place: join them so a station never counts as cut off from itself
by_station = defaultdict(list)
for i, st in enumerate(stations):
    by_station[st].append(i)
for members in by_station.values():
    for j in members[1:]:
        k = (min(members[0], j), max(members[0], j)); mult[k] += 99; G.add_edge(*k)
main = max(nx.connected_components(G), key=len)
bridge_cut = {}  # line index -> number of stations cut off
H = G.subgraph(main).copy()
real_station = lambda i: not buses[i]["joint"]
for u, v in nx.bridges(H):
    if mult[(min(u, v), max(u, v))] != 1:
        continue
    H.remove_edge(u, v)
    side = min(nx.node_connected_component(H, u), nx.node_connected_component(H, v), key=len)
    H.add_edge(u, v)
    n_st = len({stations[i] for i in side if real_station(i)})
    for li, l in enumerate(lines):
        if not l["uc"] and {l["b0"], l["b1"]} == {u, v}:
            bridge_cut[li] = (n_st, side)
big = sorted(((n, li, side) for li, (n, side) in bridge_cut.items() if n >= 5), reverse=True)
def lonlat_of(idx):
    return raw_lonlat[idx]
stats = dict(
    note="Computed by scripts/build-gridmap.py from the GridKit extract (March 2022). In-service lines only.",
    components=len(list(nx.connected_components(G))),
    mainStations=len({stations[i] for i in main if real_station(i)}),
    bridges=len(bridge_cut),
    bridges220=sum(1 for li in bridge_cut if lines[li]["v"] >= 220),
    bridgesSingleCircuit=sum(1 for li in bridge_cut if lines[li]["n"] == 1),
    bridgesDouble=sum(1 for li in bridge_cut if lines[li]["n"] >= 2),
    bridgesCut5=len(big),
    biggest=[dict(stations=n, line=li, v=lines[li]["v"], circuits=lines[li]["n"], country=buses[lines[li]["b0"]]["c"],
                  lonlat=[round(sum(lonlat_of(i)[0] for i in side) / len(side), 2), round(sum(lonlat_of(i)[1] for i in side) / len(side), 2)])
             for n, li, side in big[:15]],
)
# cross-border AC capacity (thermal, PyPSA standard types) and DC links
xb = defaultdict(lambda: dict(circuits=0, mva=0.0, lines=0, low=0))
for l in lines:
    if l["uc"]:
        continue
    a, c = buses[l["b0"]]["c"], buses[l["b1"]]["c"]
    if a == c:
        continue
    e = xb["-".join(sorted((a, c)))]
    if l["v"] >= 220:
        e["circuits"] += l["n"]; e["mva"] += rating(l["v"], l["n"]); e["lines"] += 1
    else:
        e["low"] += 1
xdc = defaultdict(int)
for l in links:
    a, c = buses[l["b0"]]["c"], buses[l["b1"]]["c"]
    if a != c and not l["uc"]:
        xdc["-".join(sorted((a, c)))] += 1
stats["crossBorder"] = {k: dict(v, mva=round(v["mva"])) for k, v in sorted(xb.items())}
stats["crossBorderDC"] = dict(xdc)
# Germany north to south: circuits crossing the parallel 51 N with both ends in Germany
CUT = 51.0
ns = dict(circuits=0, mva=0.0, lines=0, byV=defaultdict(int))
for l in lines:
    if l["uc"] or buses[l["b0"]]["c"] != "DE" or buses[l["b1"]]["c"] != "DE" or l["v"] < 220:
        continue
    if (raw_lonlat[l["b0"]][1] - CUT) * (raw_lonlat[l["b1"]][1] - CUT) < 0:
        ns["circuits"] += l["n"]; ns["mva"] += rating(l["v"], l["n"]); ns["lines"] += 1; ns["byV"][l["v"]] += l["n"]
nep_cross = []
for kind in ("lines", "links"):
    with open(f"{EUR}/data/transmission_projects/nep/new_{kind}.csv", newline="", encoding="utf8") as f:
        for r in csv.DictReader(f):
            if (float(r["y0"]) - CUT) * (float(r["y1"]) - CUT) < 0:
                nep_cross.append(dict(id=r.get("") or "", kind=kind, p_nom=float(r["p_nom"]) if r.get("p_nom") else None, year=r.get("build_year")))
stats["northSouth"] = dict(lat=CUT, circuits=ns["circuits"], mva=round(ns["mva"]), lines=ns["lines"], byV=dict(ns["byV"]),
                           nepCrossing=nep_cross, nepDCmw=sum(x["p_nom"] or 0 for x in nep_cross if x["kind"] == "links"))
# line density by country: km of in-service AC lines >= 220 kV per 1000 km2 of land (ends in two countries: half each)
NAME2ISO = {"Albania": "AL", "Austria": "AT", "Bosnia and Herz.": "BA", "Belgium": "BE", "Bulgaria": "BG", "Switzerland": "CH", "Czechia": "CZ",
            "Germany": "DE", "Denmark": "DK", "Estonia": "EE", "Spain": "ES", "Finland": "FI", "France": "FR", "United Kingdom": "GB", "Greece": "GR",
            "Croatia": "HR", "Hungary": "HU", "Ireland": "IE", "Italy": "IT", "Lithuania": "LT", "Luxembourg": "LU", "Latvia": "LV", "Montenegro": "ME",
            "Macedonia": "MK", "North Macedonia": "MK", "Netherlands": "NL", "Norway": "NO", "Poland": "PL", "Portugal": "PT", "Romania": "RO",
            "Serbia": "RS", "Sweden": "SE", "Slovenia": "SI", "Slovakia": "SK", "Kosovo": "XK"}
clip = box(BBOX[0], BBOX[1], BBOX[2], BBOX[3])
area = {}
for f in geo_all["features"]:
    iso = NAME2ISO.get(f["properties"].get("name"))
    if iso:
        g = shape(f["geometry"]).intersection(clip)
        area[iso] = area.get(iso, 0) + shp_transform(lambda x, y, z=None: proj(x, y), g).area
ckm = defaultdict(float)
for l in lines:
    if l["uc"] or l["v"] < 220:
        continue
    a, c = buses[l["b0"]]["c"], buses[l["b1"]]["c"]
    ckm[a] += l["km"] / 2; ckm[c] += l["km"] / 2
stats["density"] = {k: dict(km=round(ckm[k]), areaKm2=round(area[k]), per1000=round(1000 * ckm[k] / area[k], 1)) for k in sorted(area) if ckm[k] > 0}
lens = defaultdict(list)
for l in lines:
    if not l["uc"]:
        lens[">=380" if l["v"] >= 380 else "220-330" if l["v"] >= 220 else "<220"].append(l["km"])
stats["lineLength"] = {k: dict(n=len(v), median=round(float(np.median(v)), 1), p90=round(float(np.percentile(v, 90)), 1)) for k, v in lens.items()}
inP = lambda i: buses[i]["c"] in PYPSA_EUR
scope = [(i, l) for i, l in enumerate(lines) if not l["uc"] and l["v"] >= 220 and inP(l["b0"]) and inP(l["b1"])]
sb = [(i, l) for i, l in scope if i in bridge_cut]
stats["scope"] = dict(
    note="AC lines >= 220 kV in service with both ends in the 34 PyPSA-Eur countries",
    lines=len(scope), multiCircuit=sum(1 for _, l in scope if l["n"] >= 2),
    bridges=len(sb), bridgesMultiCircuit=sum(1 for _, l in sb if l["n"] >= 2),
    bridgesCut={str(k): sum(1 for i, _ in sb if bridge_cut[i][0] >= k) for k in (1, 2, 5, 10)},
)
json.dump(stats, open(OUT.replace("gridmap.json", "gridstats.json"), "w"), indent=1, ensure_ascii=False, default=list)

# ---------------------------------------------------------------- stats and output
km = defaultdict(float)
for l in lines:
    if not l["uc"]:
        km["cable" if l["ug"] else (">=380" if l["v"] >= 380 else "220-330" if l["v"] >= 220 else "<220")] += l["km"]
countries = sorted({b["c"] for b in buses})
out = dict(
    meta=dict(source="GridKit extract of the ENTSO-E interactive map, March 2022, via PyPSA-Eur (CC-BY-4.0)", q=Q,
              proj="Lambert azimuthal equal-area, 10E 52N", bbox=BBOX, areas=AREAS, countries=countries,
              pypsaEur=PYPSA_EUR, km={k: round(v) for k, v in km.items()},
              nLines=sum(1 for l in lines if not l["uc"]), nSub=sum(1 for b in buses if not b["joint"])),
    buses=[[round(b["x"] * Q), round(b["y"] * Q), b["v"], (b["joint"] << 0) | (b["dc"] << 1) | (b["uc"] << 2), countries.index(b["c"]), b["area"], b["name"]] for b in buses],
    lines=[[l["b0"], l["b1"], l["v"], l["n"], round(l["km"], 1), (l["ug"] << 0) | (l["uc"] << 1), enc(l["pts"]), bridge_cut.get(i, (0,))[0]] for i, l in enumerate(lines)],
    links=[[l["b0"], l["b1"], round(l["km"], 1), int(l["uc"]), l["name"], enc(l["pts"])] for l in links],
    clusters={str(N): c for N, c in clusterings.items()},
    nep=nep, land=land, iNom=I_NOM,
)
json.dump(out, open(OUT, "w"), separators=(",", ":"), ensure_ascii=False)
import os
print("written", OUT, os.path.getsize(OUT) // 1024, "KB", "km", out["meta"]["km"])
