---
title: The geography of the grid
subtitle: "Where the lines are dense and where they are thin, which borders are bottlenecks, and which places hang on a single line."
needs:
  - "Chapter 6: what a line is, what limits it, and the N-1 rule."
  - "Chapter 7: synchronous areas and borders."
  - "The map page: what the data is and what it leaves out."
further:
  - src: gridkit-pypsaeur
    note: The data behind every number in this text. Its README lists what the extract gets wrong; the warnings matter more here than anywhere else, because this text reads the shape of the network.
  - src: pypsaeur-nep
    note: The list of German projects used for the north to south comparison.
---

## Reading a grid as a landscape

A grid has a geography, as a river network or a road network does. Its shape records where coal was mined, where rivers could be dammed, where cities grew and where borders ran when the lines were built. It also decides what happens when something fails: a region served from three directions rides out a storm that cuts one line, a region at the end of a single line does not.

This text reads that shape from the same data as the map: the European grid as the ENTSO-E map showed it in March 2022, in the extract PyPSA-Eur ships [@gridkit-pypsaeur]. Every number below was computed from that data by the script that builds the map, unless a source says otherwise [@derived].

:::confusion The data is a sketch, not a survey
The ENTSO-E map draws lines for clarity, not for exact position, and it leaves out almost all of the 110 kV networks [@gridkit-pypsaeur]. Those regional networks often give a second path where the map shows only one. So the map is good for questions of shape (where is the grid dense, which borders have few lines) and weak for questions about one particular place (would this town really lose power). Keep that distinction in mind through every section below.
:::

::map europe | The whole grid, coloured by voltage; purple lines are direct current links.

## Dense and thin

Divide the length of the 220 kV and higher lines in a country by its land area, and the countries spread out widely. Switzerland has about 90 km of line per 1,000 km² of land, the highest in the PyPSA-Eur countries; Luxembourg follows with about 86 km [@derived]. Portugal, Spain and France sit at about 60 to 70 km, Germany at about 47 km [@derived]. Greece, Latvia and Finland have about 20 km or less [@derived].

Three things make a grid dense. Demand: industry and cities need many substations close together. Generation far from demand: Alpine hydro power and Iberian wind and solar need lines to carry it away. Transit: Switzerland sits between Germany, France and Italy, so power between them crosses its grid. A thin grid, as in Finland or northern Sweden, usually means long distances between few large stations, not a weak country.

:::engineer How the density was measured
Each line counts half to each country at its ends, so a cross-border line is split. Land area comes from the Natural Earth outlines, measured in the equal-area projection of the map [@naturalearth]. Only lines at 220 kV and above count, because the extract covers lower voltages so unevenly [@gridkit-pypsaeur]. Line sections between two nodes are short: half of all 380 kV sections are shorter than about 30 km, and nine in ten shorter than about 104 km [@derived].
:::

## Borders are bottlenecks

Most of the grid was built by national companies for national demand. Lines to the neighbours came later and fewer. Count the circuits that cross a border, and the map of Europe looks different.

Between Spain and France, the data shows four AC circuits across the Pyrenees, with a combined thermal rating of about 4,400 MVA, plus one direct current link [@derived]. Between Spain and Portugal, it shows eleven circuits rated about 15,000 MVA together [@derived]. The Iberian peninsula is well connected inside and thinly connected to the rest of Europe. In the Iberian blackout of April 2025, the lines to France opened, and Spain and Portugal collapsed as a system on their own [@entsoe-iberia2026].

::map pyrenees | The Pyrenees: few circuits to France, many between Spain and Portugal.

The Alps are the second great barrier. Every line from the north into Italy has to cross a mountain range. The data shows ten circuits from Switzerland into Italy, rated about 11,000 MVA together, four from France rated about 5,600 MVA, two from Slovenia and a single circuit from Austria [@derived]. Most of them follow passes and high valleys.

::map alps | Into Italy: the circuits across the Alps, most of them through Switzerland.

:::confusion A thermal rating is not a trading capacity
The ratings above add up what each circuit could carry before it overheats, using the standard line types PyPSA-Eur assigns by voltage [@pypsa-linetypes]. The capacity the operators actually offer to the market across a border is far lower. Some margin must stay free for the loss of the largest element (N-1), and power does not split evenly over parallel paths, so one circuit reaches its limit while the others still have room. PyPSA-Eur approximates this by allowing only 70 % of each line's rating [@pypsaeur-config]. Use the numbers here to compare borders with each other, not to read off how much can be traded.
:::

## North and south

Inside Germany, the most discussed boundary is not a border but a direction. Wind power is built mostly in the north and at sea; much of the industrial demand is in the south and west. Draw a line along 51 degrees north, roughly from Cologne through Erfurt to Dresden, and count the circuits of 220 kV and above that cross it [@derived]. The data shows 45 circuits: 35 at 380 kV and 10 at 220 kV, with a combined thermal rating of about 64,000 MVA [@derived]. At the 70 % that PyPSA-Eur allows, that leaves about 45,000 MVA [@derived].

The grid development plan answers with direct current. Of the German projects PyPSA-Eur includes, ten HVDC links cross that parallel, each listed at 2 GW, 20 GW in all [@pypsaeur-nep] [@derived]. Two of them are SuedLink, from Brunsbüttel and Wilster to Baden-Württemberg and Bavaria [@suedlink]. Direct current is chosen because these links run hundreds of kilometres from coast to south, and because their flow can be set, rather than following the impedances of the AC grid.

::map germany-cut | The cut across Germany: today's circuits crossing it (yellow) and the planned HVDC links (purple).

:::steps From a sum of ratings to a transfer, by hand
1. The circuits crossing the parallel add up to about 64,000 MVA of thermal rating [@derived].
2. Leave room for the loss of any one element: PyPSA-Eur's blanket margin of 70 % gives about 45,000 MVA [@pypsaeur-config] [@derived].
3. Power does not share itself evenly over the circuits. In the triangle of the [deep dive on loop flows](#/deep/loopflows), uneven sharing cost a quarter of the capacity on paper [@derived]. If the same happened here [@assume], about 34,000 MW would remain [@derived].
4. The planned direct current links add 20 GW [@pypsaeur-nep] [@derived], and because their flow is set rather than shared, they can run close to full [@brown2018pypsa]. One of them can still fail, so a secure plan must survive the loss of a 2 GW link as well [@pypsaeur-nep].
5. The steps are rough and the third one is an assumption, not a measurement. The point is the order of magnitude: the corridor carries far less than its thermal sum, and the direct current links add a large share of what it can really move.
:::

:::model A cut in a model
In a clustered PyPSA-Eur network, the circuits crossing this parallel are merged into a handful of connections between clusters, each with the summed rating. Congestion on the north to south axis shows up in the model as a price difference between northern and southern buses. With one price zone for Germany in reality, the same congestion appears instead as redispatch cost (chapter 8).
:::

## Places that hang on one line

In graph theory, a connection whose loss splits a network in two is called a bridge. For a grid, a bridge is a line that is the only way in or out of something: a power plant, a substation, an island, a valley.

In the 34 PyPSA-Eur countries, 1,087 lines of 220 kV and above are bridges in this data [@derived]. Most of them are short spurs: 918 cut off a single substation, typically the connection of one power plant or one large industrial customer [@derived]. Only 169 cut off two or more substations, and 15 cut off five or more [@derived]. Apart from an island network in the Balearics, the largest runs along the Belgian coast, where in this data a double-circuit 380 kV line is the only connection for eleven substations [@derived].

::map weak-points | In red: lines that are the only connection to something, at 220 kV and above.

Read this with the warning from the start of the text. The extract leaves out the 110 kV networks, which often run in parallel and can carry part of the load when a bridge fails [@gridkit-pypsaeur]. A bridge in this data is a candidate for a weak point, not proof of one. For a real study, the next step is a network that includes the regional grid, such as an operator's own model.

::map belgian-coast | The Belgian coast: a chain of substations on one route.

## Two circuits, one row of towers

The N-1 rule asks whether the grid survives the loss of any one element. For lines, an element is usually a circuit. But many routes carry two circuits on the same towers: in the PyPSA-Eur countries, 2,634 of the 6,397 line sections at 220 kV and above carry two or more circuits, about 41 % [@derived]. Among the bridges, about half are such shared routes [@derived].

Weather does not fail one circuit. It fails a tower, and with it every circuit the tower carries. In November 2005, wet snow and wind brought down more than 80 pylons in the Münsterland, most of them on the 110 kV level that this map leaves out [@tagesspiegel2005], and more than 250,000 people lost power, some for days [@wetteronline2005]. No rule built on the loss of one element covers that: the event was many elements at once.

::map shared-towers | Routes with two or more circuits, in Germany and its western neighbours.

:::model Failing by route, not by circuit
In a PyPSA network, a line with two circuits is usually one row in the line table, with its parameters scaled for the circuits it carries. If you remove circuits one at a time, you test N-1. If you want to test what a storm does, remove whole routes, and remove neighbouring routes together when they cross the same exposed ground. For a hazard model, the useful unit is the row of towers and the area it crosses, which is a geographic question, not an electrical one.
:::

:::connects Connects to
- **[The Münsterland case](#/case/muensterland)** tells the ice storm step by step.
- **[The Iberian case](#/case/iberia2025)** shows what a thin border means on the day it matters.
- **[Chapter 6](#/ch/6/read)** explains what limits a line, and **[chapter 8](#/ch/8/read)** the N-1 rule.
- **[Chapter 11](#/ch/11/read)** reads the line table that a cut or a failed route changes.
- **[Power takes every path](#/deep/loopflows)** explains why a corridor of many circuits carries less than their sum.
- **[The night Europe split in three](#/case/split2006)** began with one route taken out in the north of Germany.
:::
