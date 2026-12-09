---
title: Texas freezes
subtitle: In February 2021, cold weather took out almost half of Texas's power plants, and the grid came within minutes of collapse.
when: February 2021
where: Texas, United States (ERCOT)
kind: Cold
order: 4
chapters: [3, 4, 8, 9, 12]
hook: "A cold wave raised demand while freezing gas wells and power plants. Operators shed 20 GW of load to save the system, and millions of people went days without power [@ferc-nerc2021]."
needs:
  - "Chapter 3: frequency and what happens when generation suddenly falls short."
  - "Chapter 12: adequacy, firm capacity and why correlated failures matter."
further:
  - src: ferc-nerc2021
    note: The joint federal investigation. Long, but its executive summary and its chapter on causes are the clearest account of how a cold wave becomes a supply crisis.
  - src: spglobal-ercot2021
    note: Contemporary reporting on the minutes when the grid nearly collapsed, with the frequency numbers.
  - src: eraa2024
    note: For comparison, how the European adequacy assessment treats cold spells and plant outages.
---

In mid-February 2021, an outbreak of Arctic air brought days of extreme cold to Texas and the south-central United States [@ferc-nerc2021]. Demand for heating soared. At the same time, power plants of every kind failed: frozen instruments and water lines, frozen gas wells and pipelines that starved gas plants of fuel, and wind turbines without cold-weather packages [@ferc-nerc2021].

In the early hours of 15 February, the Texas grid came close to collapse [@spglobal-ercot2021]. Its operator, ERCOT, ordered rolling blackouts that peaked at about 20,000 MW of shed load [@ferc-nerc2021]. More than 4.5 million people in Texas lost power, some for as long as four days, in freezing temperatures [@ferc-nerc2021].

This case shows adequacy failing, the subject of chapter 12, and the reason it failed is the one that adequacy studies find hardest to capture: many plants failing for the same reason at the same time.

## The system before the event

Texas is unusual. Most of the state is served by its own synchronous grid, run by ERCOT, with only small DC links to the rest of North America. Its nominal frequency is 60 Hz, the North American value [@spglobal-ercot2021], but the physics of chapter 3 is the same. In a crisis, Texas can import very little.

Its generation was dominated by gas, with large amounts of wind, coal and some nuclear and solar. Winter peaks were usually lower than summer peaks, and much of the fleet had been built and operated with hot summers in mind.

## What happened

::timeline
Early February | Cold air moves south. Forecasts warn of an extreme cold spell.
13 to 14 Feb | Temperatures fall far below freezing across Texas. Demand rises to winter records.
14 to 15 Feb, night | Plants trip one after another as equipment freezes and gas supply falls. On average about 34,000 MW is out over two days [@ferc-nerc2021].
15 Feb, night | ERCOT orders load shedding in large blocks as the frequency falls.
15 Feb, early hours | The frequency reaches a low of 59.302 Hz and stays below 59.4 Hz for 4 minutes 23 seconds [@spglobal-ercot2021].
15 Feb, morning | Shed load peaks at about 20,000 MW [@ferc-nerc2021].
15 to 18 Feb | Rolling blackouts become long outages for many customers. Some are without power for up to four days [@ferc-nerc2021].
Days later | Load shedding ends as temperatures rise and plants return.
::

## Minutes from collapse

The most dramatic moment came in the early hours of 15 February [@spglobal-ercot2021]. As plants tripped, the frequency fell (chapter 3). At its lowest it reached 59.302 Hz, almost 0.7 Hz below nominal [@spglobal-ercot2021] [@derived].

Generators in ERCOT are protected against running at low frequency: if the frequency stays below 59.4 Hz for nine minutes, they disconnect automatically [@spglobal-ercot2021]. That night it stayed below that level for 4 minutes 23 seconds [@spglobal-ercot2021]. Had it stayed there a few minutes longer, generators would have tripped on their own, the deficit would have grown, and the whole Texas grid could have collapsed. A black start of a system that size, in freezing weather, would have taken far longer than rolling blackouts did.

Operators prevented that by shedding load, deliberately disconnecting customers in large blocks. It is the last tool of chapter 8, and it worked: the frequency recovered.

::explore ch03:nocontrol | From chapter 3: a sudden deficit with no response. In Texas, only shedding load stopped the fall.

:::confusion Load shedding is the system working
Controlled load shedding sounds like failure, and for the customers it was. For the system it is a defence. Disconnecting part of the demand on purpose keeps the rest of the grid alive. The alternative was an uncontrolled collapse in which everyone would have lost power, and restoration would have started from black.
:::

## Why so many plants failed together

The investigation counted 1,045 generating units with 4,124 outages, derates or failures to start [@ferc-nerc2021]. Natural gas units made up 58 % of the units affected [@ferc-nerc2021]. The causes were mostly two: equipment freezing at the plants, and fuel supply problems because gas production and pipelines froze too [@ferc-nerc2021].

The key finding: 81 % of the freeze-related outages happened at temperatures above the units' own stated design temperature [@ferc-nerc2021]. The plants were not overwhelmed by cold beyond their design. They failed within it, because winterisation was not done or not maintained.

At its worst, ERCOT had about 52,277 MW of generation unavailable, about 48.6 % of its capacity [@spglobal-ercot2021].

:::steps Why the failures were correlated
1. One weather event covers the whole region at once.
2. Cold raises demand, especially electric heating, at the same time as it threatens supply.
3. The same cold freezes equipment at many plants of every type.
4. Gas production and pipelines freeze, so gas plants lose fuel even if they are ready to run.
5. Gas is also needed for heating homes, which competes with power plants for the same supply.
6. Every failure makes the deficit larger, and the region cannot import enough to fill it.
:::

## Independence, by hand

How unlikely is losing half a fleet if outages are independent? A small calculation shows why adequacy models could not see Uri coming.

:::steps Losing half the fleet by chance
1. Take a fleet of 400 equal units [@assume], each unavailable 5 % of the time, independently of the others [@assume].
2. On average 20 units are out, 5 % of the fleet [@derived].
3. The spread around that average, one standard deviation of the binomial distribution, is about 4.4 units, about 1.1 % of the fleet [@derived].
4. Losing 48.6 % of capacity, as ERCOT did [@spglobal-ercot2021], means about 194 units out [@derived]. That is about 40 standard deviations above the average [@derived].
5. Under independence, an event that far out has a probability so small it has no practical meaning. A model built on that assumption says it cannot happen.
:::

:::engineer Adding correlation to the calculation
For *n* units, each out with probability *p*, the number out has standard deviation $\sqrt{n p (1-p)}$ if the outages are independent [@derived]. If every pair of units has the same correlation ρ, the variance grows by a factor of $1 + (n-1)\rho$ [@derived]:

$$\sigma = \sqrt{n p (1-p)\,\bigl(1 + (n-1)\rho\bigr)}$$

With the fleet above and a modest correlation of 0.1 [@assume], the factor is about 41 and the standard deviation grows from about 4.4 units to about 28 [@derived]. Losing 194 units is then about 6 standard deviations above the average, not 40 [@derived]. Still rare, but now an event a careful planner can put a probability on. A small, shared common cause changes the tail by orders of magnitude, and that is why correlation, not the outage rate, is the number to estimate.
:::

It happened because the outages were not independent: one cold wave was the common cause behind most of them. Correlation, not the outage rate, is what turns a rare event into a likely one. This is the core lesson for anyone building hazard into a grid model.

:::confusion Three wrong lessons
- **"Frozen wind turbines caused it."** Wind did fail, but natural gas units made up 58 % of the units affected, and frozen gas supply starved many more [@ferc-nerc2021]. Every type of plant failed in some way.
- **"No plant could have survived that cold."** 81 % of the freeze-related outages happened at temperatures above the units' own design temperature [@ferc-nerc2021]. The failure was winterisation, not physics.
- **"Texas should simply have imported."** Its grid is a synchronous island with only small DC links to its neighbours, and those neighbours were cold too. A region that cannot import must be adequate on its own, as the [geography of the grid](#/geography) shows for Iberia.
:::

## What changed afterwards

The federal investigation made 28 recommendations, centred on winterisation of generators and gas infrastructure, and on coordination between the electricity and gas sectors [@ferc-nerc2021]. Mandatory cold-weather standards for generators followed.

:::connects What the chapters say about this
- **Chapter 3** explains the frequency fall and why minutes mattered.
- **Chapter 4** explains the different plant types, all of which failed in some way.
- **Chapter 8** explains load shedding as the last line of defence.
- **Chapter 9** explains why prices went to their cap during the shortage.
- **Chapter 12** explains adequacy, and why correlated outages break its usual assumptions.
:::

::explore ch12:short | From chapter 12: removing firm capacity makes shortfalls rise steeply. In Texas almost half of it vanished at once.

## What a model would have seen

:::model Adequacy models and Uri
The adequacy studies of chapter 12 draw plant outages independently: each unit has a forced outage rate, and outages at different plants are uncorrelated [@eraa2024]. Uri broke that assumption. The cold caused outages at hundreds of plants at once, and also cut the gas supply that many of them depended on [@ferc-nerc2021]. A model with independent outages would have assigned a very small probability to losing half the fleet.

A capacity-expansion model like PyPSA-Eur has no forced outages at all by default [@pypsaeur-config], and it treats gas supply as unlimited at a price. It would have seen the high demand, but not the failing supply.

For a climate-risk modeller, this is the natural extension: make plant availability depend on the weather, just as wind and solar output already do. A temperature-dependent derating, or a correlated outage probability for each plant type, turns a hazard into an adequacy input.
:::
