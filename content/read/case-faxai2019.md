---
title: Typhoon Faxai and the long outage
subtitle: Two towers fell, but it was thousands of broken poles and fallen trees that kept Chiba dark for weeks.
when: September 2019
where: Chiba Prefecture, Japan
kind: Typhoon
order: 3
chapters: [1, 6, 8, 13]
hook: "A compact typhoon brought record gusts to the Tokyo region. Two transmission towers collapsed, but the outage lasted weeks because of what happened in the distribution grid [@tepco-faxai2019]."
needs:
  - "Chapter 6: towers, conductors and their design loads."
  - "Chapter 13: the radial distribution grid near the house."
further:
  - src: enecho-typhoon2020
    note: The Japanese energy agency's own explanation of why the outage lasted so long, and what it changed. In Japanese, but with clear figures.
  - src: tepco-faxai2019
    note: The grid operator's account of the restoration, in Japanese. The photographs alone tell much of the story.
  - src: afp-faxai2019
    note: Contemporary reporting on the slow restoration and the frustration it caused.
---

In the early hours of 9 September 2019, Typhoon Faxai made landfall near Chiba, just east of Tokyo [@enecho-typhoon2020]. It was a compact storm with very strong winds near its centre. Chiba city recorded a gust of 57.5 m/s, and many stations measured their highest wind speeds on record [@enecho-typhoon2020].

At the peak, about 930,000 customers were without power [@tepco-faxai2019]. Two transmission towers collapsed, and about 2,000 distribution poles were broken [@tepco-faxai2019]. Restoration took about 280 hours, far longer than other recent outages in Japan [@enecho-typhoon2020]. A week after landfall, about 78,700 households in Chiba were still without power [@afp-faxai2019].

This is the case closest to a typhoon model, and its lesson is uncomfortable: the dramatic damage, the collapsed towers, was not what made the outage long.

:::why The lesson for a typhoon model
A model that maps wind speed to tower failures and then asks which transmission lines are lost will find two towers. It would conclude that the impact was limited. In reality, most customers lost power because of damage in the distribution grid: poles snapped, trees fell onto lines, and the sheer number of small faults overwhelmed the repair crews. The duration of an outage depends less on the biggest failure than on the number of small ones, and on how quickly crews can reach them.
:::

## The system before the event

The Tokyo region is supplied by TEPCO, whose grid company runs transmission and distribution in one area. The structure is the same as in chapter 1: a high-voltage backbone, regional substations, and below them a dense network of overhead distribution lines on poles, with transformers on the poles feeding houses.

The Bōsō peninsula south of Chiba city is hilly and forested. Many distribution lines run along roads lined with trees, and many villages are fed by a single line, a radial network in the sense of chapter 13.

## What happened

::timeline
8 Sep, night | Faxai approaches Tokyo Bay with very strong winds near its compact centre.
9 Sep, early morning | Landfall near Chiba. Gusts of 57.5 m/s in Chiba city [@enecho-typhoon2020].
9 Sep, morning | About 930,000 customers are without power [@tepco-faxai2019]. Two 66 kV towers have collapsed, and about 2,000 poles are broken [@tepco-faxai2019].
Following days | The operator announces restoration dates, then has to postpone them: the damage is worse than the first estimate [@afp-faxai2019].
About a week later | About 78,700 households in Chiba are still without power [@afp-faxai2019].
After about 280 hours | Restoration is essentially complete [@enecho-typhoon2020].
::

## Why a record gust is so much worse

Wind load does not grow in proportion to wind speed. It grows with its square, because the force of moving air on a surface is set by the dynamic pressure, half the air density times the speed squared.

:::steps The square law, by hand
1. Take air at a density of 1.25 kg/m³ [@assume].
2. At 40 m/s, a gust a structure might be designed for [@assume], the dynamic pressure is about 1,000 Pa [@derived].
3. At 57.5 m/s, the gust measured in Chiba city [@enecho-typhoon2020], it is about 2,070 Pa [@derived].
4. A gust about 44 % faster pushes about twice as hard [@derived].
:::

That is why a compact storm with an extreme core does damage out of proportion to its size: everything in the core is loaded at a level far above what the same structures meet in ordinary storms, and the step from "bent" to "broken" is crossed in many places at once.

## Two kinds of damage

The two collapsed towers carried 66 kV lines in the Chiba area [@tepco-faxai2019]. Like the pylons of the Münsterland case, they failed when the wind load exceeded what the structures could carry, and when they fell they took their lines out of service.

But towers are few and well mapped. Once the transmission lines were bypassed or restored, power could reach the substations again. What remained was the distribution grid: about 2,000 broken poles and an unknown number of lines brought down by trees [@tepco-faxai2019]. Each one was a separate repair. Many were on narrow roads blocked by the same fallen trees.

:::steps Why distribution damage takes so long
1. **Finding it:** a fault on a radial line darkens everything downstream, but does not say where it is. Crews must patrol the line.
2. **Reaching it:** the same storm that broke the pole has blocked the road to it.
3. **Clearing it:** trees must be cut away before work on the line can start.
4. **Repairing it:** a new pole, new conductors, a new transformer. Each site is small, but there are thousands.
5. **Discovering more:** when power returns to one section, the next fault downstream appears.
:::

The last point explains the repeated postponements. Damage assessment in a distribution grid is incremental: you cannot see the next fault until the one before it is fixed. The operator's first estimate, based on what it could see, was too optimistic [@afp-faxai2019].

:::steps Restoration arithmetic
1. About 2,000 poles were broken [@tepco-faxai2019], and restoration took about 280 hours [@enecho-typhoon2020], almost twelve days [@derived].
2. That is on average about 170 poles a day, without counting lines brought down by trees [@derived].
3. If one crew rebuilds one pole site a day, including reaching it and clearing it [@assume], that needs about 170 crews at work every day of the restoration [@derived].
4. Crews are a finite resource, shared with every other repair, and must be brought in from other regions. The duration of an outage like this is set as much by the number of crews as by the damage.
:::

::explore ch13:street | A radial low-voltage grid from chapter 13: every house hangs on one path, so one fault darkens everything beyond it.

:::engineer Why towers and poles differ
Transmission towers are engineered structures, designed individually for wind, ice and conductor loads, with safety factors (chapter 6). Distribution poles are standardised and numerous, designed for typical loads, and much more exposed to falling trees. A tower fails rarely and dramatically; poles fail often and in large numbers. Their fragility curves, as a function of wind speed, are different, and a third mechanism, trees, adds damage that depends on the vegetation along the line, not only on the wind.
:::

:::confusion Three wrong lessons
- **"The towers were the weak point."** They were the most visible failure. The duration came from the distribution grid [@enecho-typhoon2020].
- **"Customers without power measure the damage."** At the start, the count measures how many radial lines were cut somewhere upstream. A single fault near a substation can darken thousands of customers; a thousand faults on small branches can darken few each. Two storms with the same count can need very different repairs.
- **"A stronger grid would have restored faster."** Stronger poles help, but the restoration was limited by finding, reaching and clearing each site. Tree clearance, damage reporting and crew logistics matter as much as structural strength [@enecho-typhoon2020].
:::

## What changed afterwards

The Japanese government and the grid operators reviewed the response. The energy agency's analysis pointed to the large number of distribution faults, damage from fallen trees, and the difficulty of assessing damage quickly [@enecho-typhoon2020]. Measures discussed since include clearing trees along lines in advance, sharing damage information faster with local authorities, deploying mobile generators, and burying more distribution lines in vulnerable areas.

:::connects What the chapters say about this
- **Chapter 1** shows the path from the backbone to the house, and where poles sit on it.
- **Chapter 6** explains tower design and wind loads.
- **Chapter 8** explains restoration, which for a transmission grid takes hours.
- **Chapter 13** explains why distribution grids are radial, and so why one fault darkens a whole street.
:::

## What a model would have seen

:::model PyPSA and Faxai
A transmission-level model of Japan, built like PyPSA-Eur, would start at 220 kV, above the 66 kV towers that fell, and would have no distribution grid at all [@pypsaeur-config] [@tepco-faxai2019]. It would have seen almost nothing of Faxai. Even a model that included the 66 kV level [@tepco-faxai2019] would have captured the dramatic part of the damage and missed the part that decided the duration.

For a typhoon study this suggests a two-layer approach. A network model, such as PyPSA, tells you which substations lose supply when transmission assets fail, and whether the remaining grid can reroute power to them (chapter 8). A separate distribution layer, built on pole counts, line lengths, tree cover and crew capacity, tells you how many customers are affected below each substation and how long they wait. The first layer answers "where", the second "how long", and for customers the second usually matters more.
:::
