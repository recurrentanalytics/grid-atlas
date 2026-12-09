---
title: The grid on a map
subtitle: "Europe's transmission grid line by line, and what a model keeps of it when it merges substations into clusters."
needs:
  - "Chapter 6: what a line is and what limits it."
  - "Chapter 7: synchronous areas and transmission operators."
  - "Chapter 11: buses, lines and links as tables."
further:
  - src: gridkit-pypsaeur
    note: The data behind this map. The README in the folder lists what the extract gets wrong; read it before you trust any single line.
  - src: pypsaeur-cluster
    note: The script that merges substations into clusters. Reading it is the fastest way to understand what a clustered network has lost.
---

## What you are looking at

The map draws the European transmission grid as it appeared on the interactive map of ENTSO-E in March 2022, in the form PyPSA-Eur ships it as a data set [@gridkit-pypsaeur]. Every line on the map is one row of a table: two substations at its ends, a voltage, a number of circuits, a length, and flags for underground cable and for under construction [@gridkit-pypsaeur]. Every dot is a substation, which appears only when you zoom in. Coastlines and borders come from Natural Earth [@naturalearth].

It is not a surveyor's map. The ENTSO-E map favours a clear picture of what connects to what over exact positions, so a line may run a few kilometres away from its real route [@gridkit-pypsaeur]. Where ENTSO-E gives a range of voltages, the data keeps the lowest [@gridkit-pypsaeur]. Use the map to understand the shape of the grid, not to find a tower.

:::why Why look at the real grid
Every chapter so far used small examples: three buses, one line, one feeder. The real network has the same parts, but thousands of them, and its shape explains things no small example can: why the north of Germany exports wind power south, why Spain and Portugal sit at the end of a thin bridge to France, why the Nordic countries run on their own frequency.
:::

## Voltage classes

In the voltage view, orange lines run at 380 to 400 kV, green at 220 to 330 kV, and grey lines below 220 kV; the few pink lines in the east run at 500 kV or more [@gridkit-pypsaeur]. In this data, about 148,000 km of line run at 380 kV and above, and about 157,000 km at 220 to 330 kV [@derived]. Lines below 220 kV appear only where the ENTSO-E map shows them; the 110 kV networks that carry most regional power are missing almost entirely [@gridkit-pypsaeur]. PyPSA-Eur models lines from 220 kV up, plus all direct current links [@pypsaeur-docs].

Look at Germany and France. The 380 kV network forms a mesh: rings and parallel paths, so that a single lost line does not cut anyone off. That is the N-1 principle of chapter 8 made visible. The purple lines are HVDC links. Most cross the sea, because a cable under water cannot carry alternating current over long distances.

:::connects Connects to
[Chapter 6](#/ch/6/read/what-limits-the-current) explains why a 380 kV line carries about three and a half times the current times voltage of a 220 kV line, with its four-conductor bundle against two. [Chapter 10](#/ch/10/read/why-build-hvdc) explains why the new long north to south lines in Germany are HVDC.
:::

## Synchronous areas

Switch to the synchronous areas view. Each colour is one machine: all generators inside it turn at the same frequency, and a deficit anywhere pulls the frequency down everywhere, as chapter 3 showed. Continental Europe is the largest area; the Nordic countries, Great Britain and Ireland each run their own. Between areas, power crosses only through HVDC links, which is why the links at the edges of each colour matter so much [@derived].

The colours on this map are assigned by country, not computed from the network, and they show the state of 2025 [@derived]. The Baltic states left the IPS/UPS system and joined the continental area in February 2025 [@entsoe-baltic2025]; the 2022 data still draws their old links to the east.

## What a model keeps: clusters

A model of Europe cannot carry thousands of substations through a year of hourly time steps and still solve in a day. PyPSA-Eur therefore merges substations into clusters; its default configuration uses 50 for the whole of Europe [@pypsaeur-config]. Each cluster becomes one bus. Inside it, power moves without limit: a copper plate. Between clusters, the lines are added up into one connection with the summed capacity.

The clusters view shows this at four sizes. Red lines lie inside a cluster: in the model, they no longer exist. Blue lines join cluster centres, and their width grows with the summed rating. Clusters never cross a border or a synchronous area [@pypsaeur-cluster].

:::steps How the clustering on this map was made
1. Take every substation that touches an AC line of 220 kV or more in the 34 countries PyPSA-Eur models by default [@pypsaeur-config].
2. Share out the clusters among countries and areas in proportion to the number of substations in each. PyPSA-Eur shares them by electricity demand instead; this map uses substation counts, which is an assumption [@assume].
3. Within each country, group substations by k-means on their positions, the method PyPSA-Eur uses by default [@pypsaeur-cluster].
4. Count the line length whose two ends fall into the same cluster.
:::

:::engineer What k-means minimises
k-means splits a set of points into *k* groups so that the sum of squared distances from each point to the centre of its group is as small as possible:

$$\min_{C_1,\dots,C_k} \sum_{j=1}^{k} \sum_{x \in C_j} \lVert x - \mu_j \rVert^2$$

where $\mu_j$ is the mean position of group $C_j$. The usual algorithm alternates two steps until nothing changes: assign each point to its nearest centre, then move each centre to the mean of its points. It finds a good split, not always the best one, so implementations restart it from several random starting points. PyPSA-Eur applies it to substation positions within each country [@pypsaeur-cluster]. Note what the objective ignores: line ratings, impedances and where congestion happens. Two substations joined by a weak, often congested line can land in one cluster simply because they are close together, which is exactly how a real bottleneck disappears into a copper plate.
:::

The result is the number to remember. With 50 clusters, about 91 % of the line length in scope lies inside a cluster [@derived]. With 100 clusters it is about 80 %, with 200 about 68 %, and even with 400 clusters about 53 % [@derived]. A clustered model sees only the remaining fraction of the grid. Everything else, every bottleneck inside a cluster, is invisible to it.

:::confusion More clusters is not simply more accurate
A finer clustering keeps more lines, but it also needs more data that does not exist at that level, such as demand for each small region, and it takes much longer to solve. A coarse model is not wrong; it answers a different question. It can say how much transmission Europe needs between regions. It cannot say whether a particular 380 kV line near Hamburg will be overloaded.
:::

:::model What the clusters do to your results
Congestion that happens inside a cluster disappears from the prices: every node in a cluster gets the same price, so the model underestimates redispatch and the value of lines inside regions. If you study a hazard such as a storm that cuts specific lines, cluster finely around the area you care about, or keep the lines you will fail as their own branches. The rating PyPSA-Eur gives each line follows from its voltage and the number of circuits: for a 380 kV circuit, about 1,700 MVA from the standard line type [@pypsa-linetypes] [@derived], of which only 70 % may be used, to leave room for N-1 [@pypsaeur-config].
:::

:::steps What a copper plate hides, by hand
1. Take the triangle of the [deep dive on loop flows](#/deep/loopflows): three buses, three equal lines of 150 MW each [@assume]. The real network can move 225 MW from one corner to another, because power splits two thirds to one third [@derived].
2. Merge two of its buses into one cluster [@assume]. The line between them vanishes; the other two lines now run in parallel between the cluster and the third bus.
3. In the clustered model, the two parallel lines carry up to 300 MW together [@derived].
4. The clustered model therefore believes the network can move a third more than it really can [@derived]. The limit that bound in reality sat on a line that is now inside a cluster.
5. A finer clustering keeps more of these lines, but whatever lies inside a cluster is gone, and with it every limit that would have bound there.
:::

## Planned lines

The last view shows German projects from the grid development plan, as PyPSA-Eur includes them [@pypsaeur-nep]. They are drawn as straight lines between their end points, not along a route. The long purple ones are the HVDC corridors from the north to the south, the yellow dashed ones are AC reinforcements. Chapter 12 explains how a project gets onto this list and how long it takes to build.

:::history Where this data came from
ENTSO-E publishes its grid map for viewing, not as a data set. GridKit, a tool written for the PyPSA project, extracted the lines and stations from the map and joined them into a connected network [@gridkit-pypsaeur]. For years this extract was the standard base network of PyPSA-Eur. Newer versions build their network from OpenStreetMap instead [@xiong2024osm], which follows the real routes more closely. This map uses the older extract because it is small, complete for Europe, and has a clean voltage and circuit count for every line.
:::

:::connects Where to go from here
- **[The geography of the grid](#/geography)** reads this map with questions: how dense the grid is in each country, how thin the borders are, how many circuits cross Germany from north to south, and where single routes carry whole regions. Its guided tours open this map at the right place.
- **[Power takes every path](#/deep/loopflows)** explains why the lines on this map share every transfer between them.
- **[The case studies](#/cases)** put real events onto places on this map: the Ems crossing in northern Germany, the Pyrenees, the Münsterland's regional lines that the map does not show.
:::
