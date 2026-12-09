---
title: When the pylons fell
subtitle: Wet snow, wind and old steel cut power to a quarter of a million people in western Germany.
when: November 2005
where: Münsterland, North Rhine-Westphalia, Germany
kind: Ice
order: 1
chapters: [1, 5, 6, 7, 13]
hook: "More than 80 pylons collapsed under snow and ice [@tagesspiegel2005]. The physics of chapter 6, the age of the steel, and the shape of a radial grid decided who sat in the dark, and for how long."
needs:
  - "Chapter 6: towers, conductors and the loads a line is designed for."
  - "Chapter 1: the voltage levels between the transmission grid and the house."
further:
  - src: tagesspiegel2005
    note: Contemporary reporting on the collapse and the regulator's review. Useful for the sense of surprise at the time.
  - src: bz-thomasstahl
    note: The finding on Thomas steel. A short piece, and a reminder that the age and material of assets matter as much as the weather.
  - src: wetteronline2005
    note: A weather service's retrospective, with the meteorology of the day.
---

On 25 November 2005, a band of heavy, wet snow moved across north-western Germany, driven by a strong wind [@wetteronline2005]. By the evening, more than 80 high-voltage pylons in the Münsterland had collapsed [@tagesspiegel2005]. More than 250,000 people lost power, in what was described as the largest blackout in the history of the Federal Republic [@wetteronline2005]. Some of them were without electricity for days, in cold weather [@wetteronline2005].

This case belongs at the start of the series because it is the clearest example of the chain a climate-risk modeller cares about: a weather hazard, a structural failure, a network that loses parts of itself, and customers who lose supply. Each link in the chain is explained in an earlier chapter.

:::why Why this case matters for a hazard model
Most hazard models of the grid assume a fragility curve: the probability that a tower fails as a function of wind speed or ice load. Münsterland shows what sits behind such a curve. The weather was severe. What made it a disaster was the combination of a specific kind of load, wet snow that sticks, with a specific kind of asset, old towers of a brittle steel. A curve fitted only on wind speed would have missed both.
:::

## The system before the event

The Münsterland is a rural region with towns spread across farmland. Its supply came through a network typical of Germany: the 380 kV and 220 kV transmission grid, then 110 kV lines to the regional substations, then medium-voltage lines to villages and farms (chapter 1).

The collapsed pylons were mostly on the 110 kV level and in the regional networks below it, run by the integrated utility RWE and its neighbours [@tagesspiegel2005]. In a rural region these networks are often close to radial: a town or a cluster of villages depends on one or two lines. Unlike the meshed transmission grid of chapter 8, there is little room to reroute power if those lines go. The atlas map shows only the transmission grid, not these regional lines; [the geography of the grid](#/geography/two-circuits-one-row-of-towers) explains what that gap means for spotting weak points.

Many of the towers were old. The operators acknowledged that a large part of the steel pylons in the region had been built before 1940 [@tagesspiegel2005].

## What happened

::timeline
25 Nov, morning | A low-pressure system brings heavy, wet snow to north-western Germany, with strong wind from the south-west.
Afternoon | Snow and ice build up on conductors and towers, and lines begin to trip.
Later that day | Pylons collapse under the combined load. More than 80 fall in the Münsterland [@tagesspiegel2005].
Evening | More than 250,000 people are without power [@wetteronline2005]. Roads are blocked by snow, which slows repair crews.
Following days | Supply returns region by region through temporary lines and generators; the last customers wait several days [@wetteronline2005].
Weeks later | The Bundesnetzagentur examines the causes and asks the operator for detailed analyses [@tagesspiegel2005].
::

## Why the pylons fell

A transmission tower is designed for a set of load cases: the weight of conductors and insulators, wind on the conductors and the tower, and a specified ice load (chapter 6). The standards add safety factors on top. A tower does not fail because one load is exceeded slightly; it fails when the combination exceeds what its weakest member can carry.

Wet snow at temperatures around freezing is one of the worst cases. It sticks to conductors and builds up into thick, heavy sleeves. The weight of the conductor rises several times over. Wind then acts on a much larger cross-section. And if the ice is uneven, or one span sheds its ice before the next, the tower is pulled harder from one side than the other.

:::steps From snow to collapse
1. Wet snow accretes on the conductors, which grow heavier and thicker.
2. The added weight increases the sag and the vertical load on each tower.
3. Wind on the thicker conductors adds a large horizontal load.
4. Uneven ice between neighbouring spans pulls the tower sideways and twists it.
5. A brittle member fails. The load moves to the remaining members, which fail in turn.
6. The tower falls, often pulling its neighbours with it through the conductors.
:::

The material made it worse. Many of the old towers were built from Thomas steel, a steel made by an early process and used for pylons until the 1970s [@bz-thomasstahl]. Over decades it can become brittle. The analysis afterwards found that this embrittlement contributed substantially to the outage: once one diagonal broke, further members broke and the tower toppled under one-sided tension and torsion from the ice [@bz-thomasstahl]. The same analysis found no culpable misconduct by the operator [@bz-thomasstahl].

:::steps How heavy is a sleeve of wet snow?
1. Take the conductor type Al/St 240/40: 240 mm² of aluminium around 40 mm² of steel, 21.8 mm across [@kiessling2003] [@pypsaeur-dlr].
2. With textbook densities of 2,700 kg/m³ for aluminium and 7,850 kg/m³ for steel [@assume], the bare conductor weighs about 0.96 kg per metre [@derived].
3. Now let wet snow build a sleeve 5 cm thick all around it [@assume], with a density of 500 kg/m³ [@assume]. The sleeve's cross-section is about 113 cm², and it weighs about 5.6 kg per metre [@derived].
4. The conductor now weighs almost seven times what it did, about 6.6 kg per metre [@derived].
5. Over a span of 300 m [@assume], the snow alone adds about 1.7 tonnes per conductor [@derived]. A tower with two circuits of three conductors each carries that six times over, about 10 tonnes on each side [@derived].
6. The diameter has grown from 21.8 mm to about 12 cm, almost six times [@derived]. The wind load per metre grows in the same proportion.
:::

The numbers are illustrative, not measurements from the Münsterland. They show why wet snow is in a class of its own: it multiplies the vertical load and the area exposed to wind together, and it does so on every span of a region at the same time.

::explore ch06:tower | The parts of a tower, from chapter 6: crossarms, members, foundations and the conductors they carry.

:::engineer Why ice is worse than wind alone
The wind load on a conductor grows with its diameter. Ice can multiply the diameter several times over, so the wind load grows with it, and the weight grows with the cross-section, faster still. A line that is comfortable in a gale with bare conductors can be overloaded by a moderate wind with heavy ice. Design standards therefore specify an ice load that depends on region and altitude, and an event that exceeds the specified load for a region tests every tower in it at once.

Galloping, a slow, large oscillation of iced conductors in wind, adds dynamic loads and can make phases touch, tripping the line before anything breaks.
:::

:::confusion Three wrong lessons
- **"It was a freak storm, so there is nothing to learn."** The weather was severe, but heavy wet snow on a strong wind is a known load case that standards specify [@kiessling2003]. What turned it into a collapse was the combination with old, brittle steel [@bz-thomasstahl].
- **"The answer is to bury every line."** Cables are immune to snow but cost far more, are harder to repair and bring their own reactive power problems (chapter 6, and the [deep dive on reactive power](#/deep/reactive)). Targeted replacement of the weakest towers is the cheaper lesson.
- **"Fragility depends on wind speed."** Here it depended on wind, ice, temperature near freezing, and the age and material of each tower together. A hazard curve that knows only wind speed would have rated these towers as safe.
:::

## Why it took so long to restore

A tripped line can be switched back in seconds. A fallen tower cannot. Restoration needed crews to reach sites through snow-blocked roads, clear the wreckage, and put up temporary structures or lay cables to bridge the gaps.

Meanwhile, operators fed what they could from other directions and brought in mobile generators for critical sites. But a network that is close to radial offers few other directions. This is the opposite of the transmission grid's N-1 rule (chapter 8): at the lower voltage levels, the loss of one line can be the loss of supply.

Life without power for days revealed dependencies that are easy to forget. Water pumps, heating systems, farms and mobile phone masts all needed electricity, and communication became one of the hardest problems of the response.

:::connects What the chapters say about this
- **Chapter 6** explains towers, conductors and the loads they are designed for.
- **Chapter 1** shows where the 110 kV level sits on the path to the house.
- **Chapter 5** explains why a substation can switch around a fault, but not around a missing line.
- **Chapter 7** explains why the regional operator, not the transmission operator, was responsible.
- **Chapter 13** shows why grids near the house are radial, and what that means for resilience.
:::

## What changed afterwards

The finding on Thomas steel turned attention to the age and material of towers across Germany, not only in the Münsterland [@bz-thomasstahl]. It also fed a lasting debate about the resilience of supply in rural regions: about how much redundancy a radial network should have, about emergency power for critical infrastructure, and about how to communicate with people when the phones are dead.

## What a model would have seen

:::model PyPSA-Eur and the Münsterland
PyPSA-Eur represents the grid from 220 kV upwards [@pypsaeur-config]. The 110 kV lines that fell are not in it, and the regional distribution networks are reduced to one link per region (chapter 13). A PyPSA-Eur run of that day would have seen nothing: the transmission grid stayed intact, and the lost load sat inside a bus.

To study an event like this, a model needs the lower voltage levels and a way to map hazards onto individual towers: a fragility function for each tower type that depends on ice and wind together, and on the age and material of the tower. That is a distribution-grid model with a structural layer, not an energy-system model. The lesson for a hazard study built on PyPSA-Eur is to be clear about what it cannot see.
:::
