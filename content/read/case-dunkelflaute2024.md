---
title: The dark, still week
subtitle: In November and December 2024, Germany saw days with almost no wind or sun, and the day-ahead price climbed to 936 euros per megawatt hour.
when: November and December 2024
where: Germany and its neighbours
kind: Market
order: 5
chapters: [4, 9, 10, 12]
hook: "Nothing broke and nobody lost power. Yet a few still, dark days drove prices to many times their average, and showed in real numbers what chapters 9, 10 and 12 describe [@bnetza-peaks2025]."
needs:
  - "Chapter 9: the merit order and scarcity prices."
  - "Chapter 10: residual load and the dark doldrums."
further:
  - src: bnetza-peaks2025
    note: The joint study by the regulator and the competition authority. Its central question, whether the prices were caused by scarcity or by abuse, is exactly the question this case asks.
  - src: bnetza-vsm2025
    note: The regulator's report on security of supply, which uses events like these to size the need for new firm capacity.
---

A [[dunkelflaute|Dunkelflaute]] is not a disaster. Nothing falls over, nobody loses power. It is a stretch of days in winter when a high-pressure system brings calm air, cloud and fog over much of Europe, so that wind turbines stand still and solar panels produce little, just when it is cold and demand is high.

Germany had two such episodes at the end of 2024: from 5 to 7 November, and on 11 and 12 December [@bnetza-peaks2025]. In the hour from 17:00 to 18:00 on 12 December, the day-ahead price reached 936 €/MWh [@bnetza-peaks2025]. The average price over all of 2024 was about 79 €/MWh [@bnetza-peaks2025].

The episode is useful precisely because nothing went wrong. It shows the system of chapter 10 under the stress it was built to absorb, and the market of chapter 9 setting prices exactly as its rules say.

## The system before the event

By the end of that year Germany had large fleets of wind and solar. Coal and lignite plants were still in the market, together with gas plants, some reservoirs and pumped storage, biomass, and growing numbers of batteries. And it was connected to all its neighbours through interconnectors.

On an ordinary winter day, wind provides a large share of German electricity. During a Dunkelflaute, that share collapses, and the [[residual-load|residual load]], demand minus wind and solar, rises to nearly the full demand.

## What happened

::timeline
5 to 7 Nov | A first calm, grey spell; wind and solar output stay low for days, and prices rise to their first peaks [@bnetza-peaks2025].
11 Dec | A second Dunkelflaute begins. Day-ahead prices rise through the evening peaks.
12 Dec, 17:00 to 18:00 | The day-ahead price reaches 936 €/MWh for this hour [@bnetza-peaks2025].
12 Dec, peak hour | All available lignite and hard coal plants are running; about 3.4 GW of capacity on the market is left unused [@bnetza-peaks2025].
Following days | Wind returns and prices fall back.
Oct 2025 | The regulator and the competition authority publish their study: the prices reflected scarcity, not abuse [@bnetza-peaks2025].
::

## Reading the price

Chapter 9 explains how such a price arises. On a normal day, cheap wind and solar fill much of the merit order, and the price is set by a coal or gas plant. During a Dunkelflaute, wind and solar nearly vanish from the bottom of the staircase. Demand now cuts the merit order far to the right, where only the most expensive plants are left: old gas turbines, oil-fired units, and finally consumers willing to stop for a price.

That is a [[scarcity-price|scarcity price]]. It is not a sign of failure. It is the signal that every available plant should run, every battery should discharge and every flexible consumer should pause. And, as chapter 9 says, it is how plants that run only a few hours a year earn back their cost.

::explore ch09:scarcity | From chapter 9: on a still winter day, the peak hours are set by the last plants and by demand response.

:::steps How the peak hour was priced
1. Wind and solar produced little, so the residual load was close to total demand.
2. Every available lignite and hard coal plant was already running [@bnetza-peaks2025].
3. Gas plants, including expensive older units, filled most of the rest.
4. Imports helped, but neighbours faced the same weather and had little to spare.
5. The last offers needed in the evening peak set a price far above the average.
6. A small amount of offered capacity, about 3.4 GW, was left unused at that price [@bnetza-peaks2025].
:::

## Two calculations by hand

The first asks what the peak hour paid a gas turbine that runs only in such hours. The second asks why batteries could not have flattened the episode.

:::steps What the peak hour paid a gas turbine
1. An open-cycle gas turbine turns gas into electricity with an efficiency of about 0.405 [@techdata2025].
2. With gas at 42.90 €/MWh of heat [@techdata2025], fuel costs about 106 € per MWh of electricity, plus about 6 € of other variable costs [@techdata2025] [@derived].
3. The gas emits 0.198 t of CO₂ per MWh of heat [@techdata2025], about 0.49 t per MWh of electricity [@derived]. At an allowance price of 70 €/t [@assume], that adds about 34 €/MWh [@ets-price] [@derived].
4. Its marginal cost is therefore about 146 €/MWh [@derived].
5. In the hour at 936 €/MWh [@bnetza-peaks2025], it earned about 790 € per MWh above its running costs [@derived]. Every MW of turbine earned about 790 € in that single hour [@derived].
:::

:::engineer The marginal cost of a gas turbine as a formula
With fuel price $c_f$ per MWh of heat, efficiency $\eta$, other variable cost $c_v$, emission factor $e$ in tonnes of CO₂ per MWh of heat and allowance price $c_{\text{CO}_2}$, the marginal cost per MWh of electricity is

$$c = \frac{c_f + e\, c_{\text{CO}_2}}{\eta} + c_v$$

The efficiency divides both the fuel and the carbon term, which is why an old, inefficient turbine reacts more strongly to a rise in gas or carbon prices than a modern combined-cycle plant with an efficiency of 0.57 [@techdata2025]. At the same prices as above, the combined-cycle plant's marginal cost is about 105 €/MWh instead of about 146 €/MWh [@derived].
:::

Those few hours are where such a plant earns its fixed costs: the capital, the staff, the maintenance of a machine that stands idle most of the year. This is the logic of chapter 9 and of the [deep dive on shadow prices](#/deep/shadowprices): in a model that builds capacity, the price in the scarcest hours includes the cost of building one more MW.

:::steps Why batteries could not fill the gap
1. Suppose a battery fleet of 20 GWh [@assume] and a gap between demand and wind, solar and firm plants of 10 GW [@assume].
2. The fleet covers that gap for two hours [@derived].
3. A gap of the same size over three days needs 720 GWh [@derived], 36 times the fleet [@derived].
4. And the batteries cannot refill in between: there is no surplus wind or sun to charge from. Short-term storage shifts energy within a day; a Dunkelflaute needs energy across days, which is why chapter 10 separates the two.
:::

## Was it scarcity or abuse?

High prices always raise the suspicion that someone held capacity back to drive them up. The regulator and the competition authority examined 1,464 delivery hours around the two episodes [@bnetza-peaks2025]. Of those hours, 35 exceeded 300 €/MWh, and 34 of these fell within the two Dunkelflaute spells [@bnetza-peaks2025]. They found no evidence of anti-competitive behaviour: the available coal and lignite plants were fully used in the expensive hours, and the prices reflected genuine scarcity [@bnetza-peaks2025].

That answer matters for the debate of chapter 12. If the market prices scarcity honestly, the question becomes whether those prices are high enough, and frequent enough, to pay for the firm capacity that will be needed as coal plants close.

:::confusion Households did not pay 936 euros
Very few customers saw these prices directly. Most households pay a fixed price per kWh agreed for months or years, and the wholesale price is only part of their bill (chapter 7). Those on dynamic tariffs did see the spike, and those who could shift their use away from the evening peak saved money by doing so.
:::

:::connects What the chapters say about this
- **Chapter 4** explains why wind and solar output fall together in such weather.
- **Chapter 9** explains how the merit order produces a scarcity price.
- **Chapter 10** explains residual load and why batteries alone cannot bridge several days.
- **Chapter 12** explains adequacy, firm capacity and the debate about capacity mechanisms.
- **[What a constraint is worth](#/deep/shadowprices)** explains why a model's price in the scarcest hours includes the cost of capacity.
:::

::explore ch10:dunkel | From chapter 10: a winter week with three still days. The battery is empty after the first evening.

## What a model would have seen

:::model PyPSA-Eur and the Dunkelflaute
This is the kind of event a capacity-expansion model handles well, if its weather data contain it. PyPSA-Eur takes wind and solar availability from reanalysis weather for each region and hour (chapter 4) [@pypsaeur-addelec], so a model year with a Dunkelflaute shows exactly this pattern: high residual load for days, storage running empty, and firm plants or imports covering the gap. Its nodal prices in those hours are scarcity prices (chapter 11).

Two cautions. By default PyPSA-Eur uses a single weather year, 2013 [@pypsaeur-config]; a model run on a mild year may contain no Dunkelflaute at all, and will build too little firm capacity. And the model's prices reflect perfect foresight and perfect competition, so they are the scarcity prices of an ideal market, which this study suggests the real one came close to [@bnetza-peaks2025].
:::
