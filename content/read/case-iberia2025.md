---
title: The Iberian blackout
subtitle: On a sunny spring day, the grids of Spain and Portugal collapsed in seconds. The weak point was voltage, not frequency.
when: 28 April 2025
where: Spain and Portugal
kind: Blackout
order: 6
chapters: [2, 3, 4, 8]
hook: "Two whole countries went dark in seconds on a mild, sunny day. The investigation found a chain that began with voltage, the quantity of chapter 2 that most energy models leave out [@entsoe-iberia2026]."
needs:
  - "Chapter 2: reactive power and why it decides the voltage."
  - "Chapter 3: frequency, inertia and reserves."
  - "Chapter 8: protection, cascades and black start."
further:
  - src: entsoe-iberia2026
    note: The final report of the European expert panel. Start with its summary and its list of root causes; the sequence of events chapter is the most detailed account of a modern blackout available.
  - src: carbonbrief2025
    note: A careful explainer written while the investigation was still running, useful for separating what was known from what was speculated.
  - src: pvmag2026
    note: A summary of the final report's findings, with the numbers of the first disconnections.
---

At 12:33 on Monday, 28 April 2025, the electricity systems of continental Spain and Portugal collapsed [@entsoe-iberia2026]. Within seconds, tens of millions of people lost power: trains stopped in tunnels, traffic lights went out, phones lost signal. In some regions supply did not return for up to 16 hours [@entsoe-iberia2026].

It was a mild spring day. There was no storm, no heat wave, no cold snap. The sun was shining, and solar power supplied a large share of Spain's electricity at that moment [@heise2025].

The final report of the European expert panel found that several factors combined, and that the system's inability to control overvoltage was a key one [@entsoe-iberia2026]. This case is the clearest modern example of a failure in the part of grid physics that energy-system models ignore: voltage and reactive power.

:::why Why this case matters
After the blackout, a fierce debate broke out about whether solar power was to blame. The investigation's answer is more interesting than yes or no. The problem was not the source of the energy, but whether anyone was controlling the voltage, and with what. Large synchronous plants used to do that as a matter of course. Inverter-based plants can do it too, but only if the rules ask them to and the operator uses them [@entsoe-iberia2026].
:::

## The system before the event

Around midday, solar generation was high and demand moderate. About 69 % of Spain's generation was renewable, about 59 % from solar and about 10 % from wind [@heise2025]. Much of the remaining generation came from nuclear and other plants, but fewer large synchronous machines were running than on a typical winter evening.

Spain and Portugal are part of the Continental European synchronous area (chapter 7), but connected to France only through a few lines across the Pyrenees. In a crisis they can draw only limited help from the rest of the continent.

::map pyrenees | The Pyrenees on the real grid: few circuits to France, many between Spain and Portugal.

That morning and in the half hour before the collapse, operators had seen unusual voltage fluctuations and power oscillations in the system, and had taken measures to damp them [@entsoe-iberia2026].

## What happened

::timeline
Before noon | Voltage fluctuations and oscillations are observed; operators act to damp them [@entsoe-iberia2026].
12:32:00 | The start of the incident in the investigators' account: the 400 kV voltage is below 420 kV but begins to rise [@entsoe-iberia2026].
12:32:57 | Generation trips in southern Spain begin; about 2.2 GW is lost over the next 20 seconds, and the frequency drops [@carbonbrief2025].
By 12:33:16 | Disconnections in the Badajoz region have removed 727 MW of solar generation; a further 928 MW disconnects in five provinces within two seconds [@pvmag2026].
Seconds later | Voltage rises sharply. Plants disconnect on overvoltage, which raises the voltage further: a cascade [@entsoe-iberia2026].
12:33 | The lines to France open, and the Iberian system collapses [@entsoe-iberia2026].
Afternoon and night | Restoration starts within the hour, from plants that can start on their own and from neighbouring grids. Some regions wait up to 16 hours [@entsoe-iberia2026].
March 2026 | The expert panel publishes its final report [@entsoe-iberia2026].
::

## A cascade of overvoltage

Chapter 2 explains the mechanism. In a transmission grid, voltage is held up or pulled down by reactive power. Lightly loaded high-voltage lines and cables produce reactive power and raise the voltage, especially at midday, when much of the generation is close to the load and the long lines carry little. Something must absorb that reactive power to keep the voltage in its band: synchronous generators with voltage control, shunt reactors, or inverters configured to do it.

On 28 April, not enough of that absorption was active [@entsoe-iberia2026]. The investigation found that shunt reactors were available but not switched in, and that voltage control was too weak to stop a rapid rise [@entsoe-iberia2026].

When plants tripped in the south, they removed both power and voltage support. Lines became even more lightly loaded and the voltage rose further. Plants are protected against overvoltage: when the voltage at their terminals exceeds a limit, they disconnect. Each disconnection pushed the voltage higher still, which disconnected more plants. That is a cascade, and the existing defence plan was not designed to stop one driven by overvoltage [@entsoe-iberia2026].

## Why a trip raises the voltage: the arithmetic

The step from "plants trip" to "the voltage rises" sounds backwards: surely losing generation should pull voltages down? On a heavily meshed grid at midday it does the opposite, and the [deep dive on reactive power](#/deep/reactive) works out why on a single line.

:::steps One line, before and after the trips
1. Take 100 km of 380 kV line with PyPSA-Eur's standard conductor [@assume]. Its capacitance produces about 63 Mvar whatever it carries [@pypsa-linetypes] [@derived].
2. Its reactance consumes reactive power in proportion to the square of the current. Carrying 2,000 A, it consumes about 295 Mvar, so it absorbs more than it makes [@derived].
3. Now plants trip and the flow on the line falls to 300 A [@assume]. Consumption drops to about 7 Mvar, and the line turns into a net source of about 56 Mvar [@derived].
4. Every line whose flow drops makes the same switch. Across a whole network, the surplus adds up, and with nothing absorbing it, the voltage rises everywhere at once.
5. Higher voltage makes the capacitance produce even more, because its output grows with the square of the voltage [@glover2017]. The loop closes.
:::

:::engineer Why the loop runs away
Write the line's net reactive output as production by its susceptance minus consumption in its reactance [@glover2017]:

$$Q_\text{net} = V^2 B - 3 I^2 X$$

The first term grows with the square of the voltage, so its sensitivity is $\partial Q / \partial V = 2 V B$: the higher the voltage, the faster each further kilovolt adds reactive power [@derived]. The second term shrinks as flows fall. A trip moves both terms the wrong way at once. Stability needs something whose absorption also grows as the voltage rises: a shunt reactor, whose absorption grows with $V^2$ just as the lines' production does and so can cancel it, or a generator or inverter in voltage control, which absorbs more the higher the voltage goes [@kundur1994]. When too few of those are active, nothing bends the curve back.
:::

The numbers are for one illustrative line, not the Spanish grid. The point is the shape: reactive power consumption collapses with the square of the current, while production stays. A grid that loses flow suddenly gains reactive power suddenly.

As generation vanished, the frequency fell too, and automatic load shedding acted, but against a cascade of this speed it could not save the system.

::explore ch02:capacitive | From chapter 2: a capacitive load raises the voltage. A lightly loaded high-voltage grid at midday behaves like one.

:::steps From oscillation to collapse
1. Oscillations and voltage swings in the morning weaken the margins.
2. The voltage starts to rise, with too little reactive power absorption active.
3. Generation in the south trips, removing power and voltage control at once.
4. With less flow on the lines, the voltage rises further.
5. Overvoltage protection disconnects more plants, and the voltage rises again.
6. The frequency falls as generation vanishes; load shedding cannot keep up.
7. The interconnection with France opens, and the isolated system collapses.
:::

:::confusion Was it the solar plants?
Many of the plants that disconnected were solar, because solar was most of what was running. But ENTSO-E's conclusion was that renewables did not initiate the blackout; the weakness was voltage control [@entsoe-iberia2026]. Inverters can absorb reactive power and hold voltage. Many were not operating in a mode that did so, and one of the report's recommendations is that solar plants should help control voltage in future [@entsoe-iberia2026].
:::

:::confusion Three more wrong lessons
- **"It was an inertia problem."** Much of the early public debate was about inertia, because spinning machines were few that day. The panel's central finding was about voltage control [@entsoe-iberia2026]. Frequency fell as a consequence of the cascade, not as its start.
- **"Inverters cannot hold voltage."** They can, within their current rating, if their settings and the grid code ask them to [@entsoe-iberia2026]. The question is a rule and a setting, not a law of physics.
- **"An interconnected grid should have caught it."** The ties to France are few, and in a cascade of this speed they opened rather than held. A weakly connected peninsula is close to an island in a crisis, which is what the map of the Pyrenees shows.
:::

## Restoring two countries

Chapter 8 describes black start: islands built from a few plants that can start without the grid. Spain and Portugal restarted from plants that could start on their own, and used the interconnections to neighbouring grids that were still running to energise parts of the system from outside [@entsoe-iberia2026]. Island by island, the grid was rebuilt, with care at each step to keep the voltage of lightly loaded lines under control: the same problem that had brought it down.

::explore ch08:restart | From chapter 8: black start, island by island.

## What changed afterwards

The expert panel's recommendations cover voltage control, protection settings and monitoring [@entsoe-iberia2026]. Three stand out for anyone thinking about the grid of the future. Inverter-based plants should provide voltage control, as synchronous machines do. Operators need better visibility: distribution operators had no access to actual output data from generators below 1 MW, mostly rooftop solar [@pvmag2026]. And defence plans need to consider overvoltage cascades, not only frequency.

:::connects What the chapters say about this
- **Chapter 2** explains reactive power and why lightly loaded lines raise the voltage.
- **Chapter 3** explains the frequency fall and load shedding.
- **Chapter 4** explains inverter-based generation and what it can be asked to do.
- **Chapter 8** explains cascades, protection and black start.
- **[Reactive power](#/deep/reactive)** builds the idea of reactive power from scratch, with the same line as above.
:::

## What a model would have seen

:::model The blind spot of linear models
PyPSA-Eur's linear optimisation fixes every voltage at its nominal value and ignores reactive power [@pypsa-optvars]. In such a model, the day of the blackout was a sunny day with cheap power and a feasible dispatch [@pypsa-optvars]. The cause of the blackout lies entirely outside it.

That is not a reason to stop using such models, but it is a reason to read their results with care. A future system that a model finds cheap and feasible may need investment the model cannot see: reactive power devices, grid-forming inverters, synchronous condensers. A study of a high-renewable future that reports only energy and capacity has answered half the question. The other half needs AC power-flow and dynamic studies, which tools like pandapower or PyPSA's own non-linear power flow can begin [@pandapower].
:::
