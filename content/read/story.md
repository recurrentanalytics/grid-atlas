---
title: The whole story
subtitle: "The grid in one sitting: what it is, how it holds together, how it is changing, and how a model sees it."
further:
  - src: vonmeier2006
    note: If you read only one book alongside this atlas, read this one. It tells the same story with more physics and no assumption of prior knowledge.
  - src: brown2018pypsa
    note: The paper behind PyPSA. Once you have read this page, its overview of what an energy-system model optimises will read as a summary of the atlas.
  - src: entsoe-members
    note: The European grid operators' own introduction to how the interconnected system is run and shared.
---

This page is the map before the journey. It tells the whole story of the grid in one pass, without stopping for detail, and points to the chapter where each part is explained properly. Read it first to see the shape of the subject. Read it again at the end, and every sentence should open up into a chapter you know.

The story has four parts. **The machine** is the physical grid: what electricity is, how it is made, carried and switched. **The balance** is how that machine is kept running every second. **The institutions** are who owns, operates, trades and regulates it. **The change** is what wind, sun, heat pumps and cars are doing to all of the above, and how a model like PyPSA-Eur sees it.

:::why Why start with the whole
A subject this large is easy to learn as a list of facts: what a transformer does, what a bidding zone is, what N-1 means. The facts only become understanding when you see why each one is there, which other facts it depends on, and what would break without it. This page gives you that scaffolding, so the chapters have somewhere to hang.
:::

## Part one: the machine

### A grid is a machine that cannot store its product

Start with the single most important fact. Electricity on the grid is produced at the same moment it is used. There is no warehouse in the wires. When you switch on a kettle, some generator somewhere has to produce a little more, immediately. Almost everything else in this atlas follows from that one property: the need for balance, the role of frequency, the value of storage, the way prices move hour by hour.

The ideas you need to follow the rest are few: the difference between [[energy|energy]] and [[power|power]], how big a kilowatt is compared with a gigawatt, what a [[sine-wave|sine wave]] and a [[phasor|phasor]] are, why losses grow with the square of current, and what an optimisation model does. [Chapter 0](#/ch/0) collects them in one place.

### From the power station to the socket

Follow one kilowatt-hour. It starts in a generator, a spinning machine or an inverter, at a medium voltage. A [[transformer|transformer]] raises the voltage so that the current, and with it the losses, falls. The power travels on the extra-high-voltage [[tso|transmission grid]], is stepped down in [[substation|substations]] to high, medium and finally low voltage, and arrives at your house through the [[house-connection|house connection]] and the [[meter|meter]].

At each step, someone owns the equipment, and the voltage is chosen for a reason: high for long distances and large powers, low for safety at home. [Chapter 1](#/ch/1/read) walks this path stop by stop.

### Why alternating current, and why three phases

The grid uses [[ac|alternating current]] because transformers only work with it, and transformers are what make high-voltage transmission possible. It uses [[three-phase|three phases]] because three waves offset by a third of a cycle deliver smooth power and save copper.

Alternating current brings a complication: in a line, voltage and current need not peak together. The part of the power that only sloshes back and forth is [[reactive-power|reactive power]]. It does no useful work, yet it loads the wires and it decides the voltage. [Chapter 2](#/ch/2/read) builds this up from a single sine wave to a three-phase system.

### Making electricity

Power stations turn some other form of energy into electricity: heat from fuel, falling water, wind, sunlight. Thermal and hydro plants drive [[synchronous-generator|synchronous generators]] that turn in step with the grid. Wind turbines and solar panels mostly connect through [[inverter|inverters]], power electronics that follow the grid rather than spinning with it.

The difference between the two kinds runs through the whole atlas. One kind can be turned up and down at will; the other follows the weather. One kind adds spinning mass to the system; the other does not, unless it is told to. [Chapter 4](#/ch/4/read) covers how each kind works and how much it produces.

### Switching and carrying

A grid has to be reconfigurable and protected. In a [[substation|substation]], [[busbar|busbars]] connect lines and transformers, [[circuit-breaker|circuit breakers]] interrupt fault currents in a fraction of a second, and [[protection|protection]] relays decide which breaker to open. [Chapter 5](#/ch/5/read) takes a substation apart.

Between substations run the lines: overhead conductors on towers, or cables in the ground. A line's capacity is limited by heat: the more current, the hotter the conductor, the more it sags, until it comes too close to the ground. That is why a line can carry more in cold wind than on a hot still day. [Chapter 6](#/ch/6/read) explains towers, conductors and the limits that matter most for a climate-risk modeller.

## Part two: the balance

### Frequency is the heartbeat

Every synchronous generator in Continental Europe turns in step, at a speed set by the grid's [[frequency|frequency]] of 50 Hz. When demand exceeds supply, the missing energy comes out of the rotating masses, which slow down, and the frequency falls. When supply exceeds demand, it rises.

Frequency is therefore a live readout of the balance across a whole continent. Three layers of reserves respond to it: a fast reflex everywhere, then a controlled restoration in the area that caused the gap, then a slower replacement. [Chapter 3](#/ch/3/read) shows the physics: inertia, the fall, the catch.

### Keeping every line within its limit

Balance in total is not enough. Power flows by physics along every parallel path at once, and each line has a limit. Operators run the grid so that it would survive the loss of any single element, the [[n-1|N-1 rule]]. When the market's preferred dispatch would overload a line, they change it: [[redispatch|redispatch]]. And if the grid does go dark, they restart it from a few [[black-start|black-start]] plants, island by island. [Chapter 8](#/ch/8/read) takes the operator's seat.

:::connects The thread for a climate-risk modeller
Your typhoon model asks what happens when a storm damages towers and lines. Part one tells you what those assets are and why they fail: chapter 6 for lines and towers, chapter 5 for substations. Part two tells you what happens next: whether the remaining grid can carry the rerouted flow (chapter 8), whether the frequency holds (chapter 3), and how long restoration takes. The gap between "an asset is damaged" and "customers lose power" is exactly the content of these chapters.
:::

## Part three: the institutions

### Who owns, who sells, who balances

The physical grid is one machine, but it is run by many organisations. Wires are natural monopolies, so they are regulated; generation and supply are competitive. The two are kept apart by [[unbundling|unbundling]]. Germany has four transmission operators, each responsible for a [[control-area|control area]], and hundreds of distribution operators, many of them municipal [[stadtwerk|Stadtwerke]]. Every point of supply belongs to a [[balancing-group|balancing group]] that must stay in balance for every quarter hour. And above them all sits the regulator, which sets how much the monopolies may earn. [Chapter 7](#/ch/7/read) draws the whole map.

### Markets set the plan

A day ahead, an auction decides which plants will run. Every seller offers its output at its [[marginal-cost|marginal cost]]; the offers are sorted into a [[merit-order|merit order]]; demand cuts the staircase; the last plant needed sets the price that everyone receives. That simple mechanism explains why gas sets the price of wind power in many hours, why prices go negative on sunny Sundays, and why they spike on still winter evenings.

It also explains something deeper. The market price is the same number an optimisation model computes as the [[shadow-price|shadow price]] of its balance equation. That is why a model like PyPSA-Eur can be read as a market. [Chapter 9](#/ch/9/read) builds this from the staircase up to nodal prices.

### Reports that shape the future

Two kinds of report decide what gets built. An [[adequacy|adequacy]] assessment asks whether there will be enough capacity in every hour, by simulating many weather years and random outages. A [[nep|grid development plan]] asks which lines are needed to move the power from where it is made to where it is used. Both are long chains of assumptions with a headline number at the end. [Chapter 12](#/ch/12/read) shows how to read them.

## Part four: the change

### What wind, sun, heat pumps and cars do

The grid was built for a few large plants that could be turned up and down. It is becoming a system of many weather-driven sources and many new, partly flexible loads. Four things change at once: demand grows, most in cold hours; supply follows the weather; generation moves to the coasts and onto roofs; and power electronics replace spinning machines.

The consequences are about particular hours and places, not about energy on average. The [[residual-load|residual load]], demand minus wind and sun, swings from large surplus at noon to large deficit on still evenings. Batteries move energy by hours, long-duration storage and firm plants cover the dark, still weeks, flexible demand shifts consumption in time, and [[hvdc|HVDC]] corridors move wind power from north to south. [Chapter 10](#/ch/10/read) puts these together, week by week.

### The street

Most of the new devices connect at the very bottom of the grid, to a low-voltage cable in a street. There, the limits are different: voltage rises when rooftop PV exports at noon, and transformers overload when heat pumps and cars coincide on a cold evening. The answers range from a regulated transformer to dimming heat pumps and wallboxes to laying more copper. [Chapter 13](#/ch/13/read) stays in one street and measures how much fits.

### How a model sees all of this

A capacity-expansion model like PyPSA-Eur takes the whole story and compresses it into one optimisation: buses that stand for regions, lines with an impedance and a limit, generators with costs and weather profiles, stores, links and loads. It decides what to build and how to run it, for every hour of a year, at least cost. Its prices are shadow prices, its line duals say which wires are worth expanding, and its blind spots are exactly the parts of the story that are not linear: frequency, voltage, protection, cascades and the street. [Chapter 11](#/ch/11/read) opens a solved network and reads it table by table.

:::model What the model keeps and what it drops
Every chapter of the atlas ends with a box like this one, and together they form a list of what PyPSA-Eur represents and what it leaves out. Roughly:

- **Kept:** the transmission network at 220 kV and above, simplified to a linear power flow; generation by technology and weather; storage; the costs of building and running all of it; a carbon cap; nodal prices [@brown2018pypsa].
- **Simplified:** distribution grids, reduced to one link per region; N-1 security, reduced to a margin on every line; reserves, reduced to an optional capacity requirement.
- **Dropped:** frequency dynamics, voltage and reactive power, protection, forced outages, forecast errors and the institutions of chapter 7.

None of this makes the model wrong. It makes it a tool for one question, the cheapest system that meets demand, and it means that every other question needs another tool, or care.
:::

## Part five: four ideas underneath everything

Read the four parts again and four ideas keep returning. They are the hardest parts of the subject, and each has a long text of its own.

**Power flows by angle, and voltage is held by reactive power.** On a transmission line, active power moves from where the voltage wave is ahead to where it lags, and the size of the voltage is set by reactive power, made and absorbed close to where it is needed. That split explains why frequency is the same across a continent while voltage is a local problem. The deep dives on [staying in step](#/deep/synchronism) and on [reactive power](#/deep/reactive) build each half.

**Power takes every path.** No one can send electricity down a chosen line. It spreads over every parallel path in proportion to how easy each is, so a network can carry less than the sum of its lines, and a trade in one country loads lines in another. [Power takes every path](#/deep/loopflows) works this out by hand.

**Every rule has a price.** An optimisation that finds the cheapest system also finds, for every rule it obeys, how much that rule costs at the margin. Those numbers are the prices of a market, the value of a line, the cost of a carbon cap. [What a constraint is worth](#/deep/shadowprices) shows where they come from.

**Failures are correlated.** A grid is designed to survive the loss of any one thing. It fails when many things fail for the same reason: one storm, one cold wave, one still week, one cascade. That is the thread through the six [case studies](#/cases), and the reason why a hazard model and a grid model belong together.

## Part six: when it fails

The case studies are the story told backwards: each starts with a failure and follows it to the chapters that explain it.

- **A switching action in northern Germany** split the continental grid into three islands in 2006, because a line was taken out without checking what the rest could carry [@ucte2006]. [The case](#/case/split2006) is chapter 3, chapter 7 and chapter 8 at work.
- **A cascade of overvoltage** took down Spain and Portugal in 2025, on a mild, sunny day, because not enough of the system was holding the voltage [@entsoe-iberia2026]. [The case](#/case/iberia2025) is chapter 2 and the deep dive on reactive power at work.
- **Wet snow on old steel** brought down more than 80 pylons in the Münsterland in 2005 [@tagesspiegel2005]. [The case](#/case/muensterland) is chapter 6 and the bottom of chapter 1's path.
- **A compact typhoon** broke about 2,000 distribution poles in Chiba in 2019, and that, not the two fallen towers, kept people dark for weeks [@tepco-faxai2019]. [The case](#/case/faxai2019) is chapter 13's radial grid under a storm.
- **A cold wave** took out almost half of Texas's generating capacity at once in 2021 [@spglobal-ercot2021], an event that models with independent outages call impossible. [The case](#/case/uri2021) is chapter 12's adequacy, broken by correlation.
- **A still, dark week** pushed German prices to 936 €/MWh in December 2024 [@bnetza-peaks2025], and nothing broke at all. [The case](#/case/dunkelflaute2024) is chapter 9 and chapter 10 doing what they were designed to do.

And the [map](#/map) with its [geography](#/geography) puts all of this onto the real European grid: where the corridors are, where a peninsula hangs on a few lines, and where a single route carries a whole coast.

## How to read the atlas

There are several good paths through the chapters.

**The full course.** Read [chapter 0](#/ch/0) first, then chapter 1 to chapter 13 in order. Each chapter lists at the top what it assumes from earlier ones, and ends with where it leads.

**The modeller's path.** If your goal is to read and build PyPSA-Eur models well, read chapter 0, chapter 2 and chapter 9, then chapter 11; then go back to chapter 6, chapter 8 and chapter 10 for what the model approximates.

**The climate-risk path.** If your goal is to understand how hazards turn into outages, read chapter 1, chapter 5 and chapter 6 for the assets, then chapter 3 and chapter 8 for what happens after damage, and chapter 12 for how the system's normal margins are measured. Then read the case studies, and the geography of the grid for where the weak points are.

**The understanding path.** If a chapter left you with the feeling that you can use an idea but not explain it, read the deep dive on it. Each one comes at a single idea from several sides: a puzzle, an analogy and where it breaks, a calculation by hand, the usual wrong pictures, a real event, and what a model sees.

In every chapter, the **Read** tab is the long text with explorers embedded where they help, and the **Explorer** tab is the full interactive tool. Use the depth control to hide the deeper boxes on a first reading and switch them on on a second. Every number has a source, and every term in the glossary has its German name, so you can follow the German literature when you need to.
