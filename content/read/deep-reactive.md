---
title: Reactive power
subtitle: "Power that does no work, yet decides the voltage, fills the wires and helped bring down a peninsula. What it is, from several sides."
kind: Physics
order: 1
chapters: [2, 6, 8]
hook: "Reactive power does no work on average, yet without it motors stop and voltages drift. This text builds the idea slowly: energy that sloshes, a line that makes and eats it, and why it cannot be sent far."
needs:
  - "Chapter 2: alternating current, phase, and the power triangle of active, reactive and apparent power."
  - "Chapter 6: what a line is made of and what limits it."
further:
  - src: glover2017
    note: The chapters on power and on transmission lines give the formulas used here, with derivations. Read the one on line loadability after this text.
  - src: kundur1994
    note: The chapter on reactive power and voltage control is the standard reference for how operators manage it.
---

## The puzzle

Every introduction says the same thing: reactive power does no work. It does not heat the kettle, turn the motor or light the room. On average over a cycle, it delivers nothing.

And yet grid operators spend a great deal of effort on it. Power plants are required to produce it on demand. Substations are full of equipment whose only job is to make it or to absorb it. The Iberian blackout of April 2025 is described, in part, as a failure to control voltage, and voltage control is reactive power control [@entsoe-iberia2026].

How can something that does no work matter so much? This text answers that in five steps: what reactive power is, what the wrong pictures of it are, how a single line produces and consumes it, why it moves voltage, and why it cannot travel far.

## Energy that sloshes

Start with two devices that store energy instead of using it.

A coil stores energy in its magnetic field. When current flows through it, the field builds up; when the current falls, the field collapses and gives the energy back. A capacitor stores energy in its electric field. When the voltage across it rises, it fills; when the voltage falls, it empties.

With direct current, a coil fills once and stays full, a capacitor charges once and stays charged. With alternating current, both fill and empty a hundred times a second, twice in every cycle at 50 Hz [@en50160]. Energy flows in, energy flows out, and over a full cycle the net is zero. That back-and-forth flow is what reactive power measures: not energy used, but the size of the energy that sloshes between the grid and the fields of coils and capacitors [@glover2017].

Every real device has some of both. A motor needs a magnetic field to turn, so it is largely a coil, and it draws current that runs late compared with the voltage. A transformer needs a magnetic field in its core. An overhead line is a long coil (its conductors) and a long capacitor at the same time (conductors against the earth and against each other). A buried cable is mostly capacitor.

:::why Why a coil makes the current run late
A coil resists changes of current, because a changing current changes its field, and the changing field pushes back. So when the voltage rises, the current follows only after a delay. In a pure coil the delay is a quarter of a cycle: the current peaks exactly when the voltage passes through zero. A capacitor does the opposite. It draws the most current when the voltage changes fastest, so its current runs a quarter of a cycle ahead. Chapter 2 shows both on the phasor explorer.
:::

## Two pictures, and where each one breaks

**The barge on the canal.** A horse walks on the towpath and pulls a barge by a rope. Because the path is beside the canal, the rope runs at an angle. Only the part of the pull along the canal moves the barge; the sideways part does nothing useful. But the rope must carry the whole pull, and the horse must produce it. That is the power triangle: active power is the pull along the canal, reactive power the sideways pull, apparent power the tension in the rope. Wires, like the rope, must be sized for the whole.

Where it breaks: the sideways pull on the barge is pure waste. Reactive power is not waste. A motor cannot turn without the magnetic field that its reactive power builds. And the barge picture says nothing about voltage, which is where reactive power matters most.

**The water and the rubber sheet.** Imagine a pipe with a rubber sheet stretched across it. Push water back and forth, and the sheet bulges one way and then the other. No water passes through, yet water moves in the pipe all the time, and the pipe must carry that flow. The sheet stores energy as it stretches and gives it back as it relaxes.

Where it breaks: it suggests that reactive power is a thing that flows somewhere, like water. It is better understood as a property of how current and voltage line up at each point. That is why it can be produced and consumed along the way, by the line itself, which no amount of water can do.

:::confusion Four wrong pictures
**"Reactive power is wasted power."** It is not consumed at all. It does cause real losses, but indirectly: its current heats the wires like any current, so the resistive loss of a line carrying reactive power is higher (chapter 2).

**"It is the foam on the beer."** A popular image: the beer is active power, the foam reactive, and the glass must hold both. It captures the capacity point and nothing else. Foam can be skimmed off; the magnetic field of a motor cannot.

**"It flows from power plants to consumers, like active power."** It is produced and absorbed everywhere: by generators, by every line, every cable, every transformer and every motor. A single line can produce it at night and consume it in the afternoon, as the next section shows.

**"It does not matter for the bill, so it does not matter."** Households are not billed for it, but large customers often are, and grid codes require plants and wind farms to provide it.
:::

## A line that makes and eats reactive power

Take a real piece of the grid: a 380 kV overhead line, 100 km long [@assume], built with the standard conductor type that PyPSA-Eur assigns to that voltage. Per kilometre, that type has a reactance of 0.246 Ω, a resistance of 0.03 Ω and a capacitance of 13.8 nF [@pypsa-linetypes]. Over 100 km, that is 24.6 Ω of reactance and 3 Ω of resistance [@derived].

The line's capacitance produces reactive power all the time, in proportion to the square of the voltage. The line's reactance consumes reactive power in proportion to the square of the current [@glover2017]. Which one wins depends on how much the line carries.

:::steps The line's own reactive power balance, by hand
1. Capacitance of the whole line: 13.8 nF/km × 100 km = 1.38 µF per phase [@derived].
2. Its susceptance at 50 Hz: 2π × 50 × 1.38 µF ≈ 0.43 mS [@derived].
3. Reactive power produced by the capacitance, at 380 kV: 380 kV² × 0.43 mS ≈ 63 Mvar, whatever the line carries [@derived].
4. Reactive power consumed by the reactance: 3 × I² × 24.6 Ω, with I the current in each phase [@glover2017].
5. At night, with 300 A [@assume]: 3 × 300² × 24.6 Ω ≈ 7 Mvar consumed [@derived]. The line produces about 56 Mvar more than it uses [@derived].
6. In the afternoon, with 2,000 A [@assume]: 3 × 2,000² × 24.6 Ω ≈ 295 Mvar consumed [@derived]. Now the line uses about 233 Mvar more than it produces [@derived].
:::

The same line flips from a source to a sink. Lightly loaded, it pushes reactive power into the substations at its ends and the voltage there rises. Heavily loaded, it pulls reactive power in and the voltage sags.

The point where production and consumption cancel has a name: the surge impedance loading. For this conductor type, it is about 606 MW, carried at about 920 A [@derived]. The thermal limit of the same circuit is about 1,700 MVA [@pypsa-linetypes] [@derived]. So for most of its working range, a long line is far from that balance point, and it either makes or eats reactive power in large amounts.

:::engineer Surge impedance
The surge impedance of a lossless line is $Z_c = \sqrt{L/C}$, the same for every length [@glover2017]. With the reactance and susceptance per kilometre:

$$Z_c = \sqrt{\frac{x}{b}} = \sqrt{\frac{0.246\ \Omega/\text{km}}{4.34\ \mu\text{S/km}}} \approx 238\ \Omega$$

and the surge impedance loading $P_\text{SIL} = V^2 / Z_c \approx 380^2 / 238 \approx 606$ MW [@derived]. At that loading the line's reactive production and consumption cancel exactly, and the voltage profile along the line is flat [@glover2017].
:::

## Why reactive power moves the voltage

Chapter 2 gave the approximate voltage drop along a line [@glover2017]:

$$\Delta V \approx \frac{R P + X Q}{V}$$

Put in the numbers of the same line. Sending 200 MW of active power drops the voltage by about 1.6 kV; sending 200 Mvar of reactive power drops it by about 12.9 kV, about 3.4 % of 380 kV [@derived]. Per unit sent, reactive power moves the voltage about eight times as much as active power, because the line's reactance is about eight times its resistance [@derived].

That is the heart of it. On transmission lines, where reactance dominates, voltage differences are made by reactive power, and active power is moved by differences in angle instead [@kundur1994]. Chapter 2 calls this the decoupling. In practice it means two separate control problems: frequency and active power for the whole synchronous area, voltage and reactive power for each region.

:::steps What an operator does on a quiet night
1. Demand is low, lines carry little current, and every line is producing more reactive power than it uses, as in the night-time example above.
2. That surplus has nowhere to go, so voltages across the region creep upwards.
3. The operator switches in shunt reactors, large coils in substations that absorb reactive power, and asks generators to absorb reactive power as well [@kundur1994].
4. In the morning, as the lines fill up, the operator switches the reactors out again, and by evening may ask generators to produce reactive power instead.
:::

## Why it does not travel

If a region needs reactive power, why not send it from a power plant far away, as active power is sent? Because the trip costs too much of the thing being sent.

First, sending reactive power through a line's reactance consumes reactive power in that same reactance, in proportion to the square of the current. Second, as the formula above shows, sending it pulls the voltage down along the way: to push reactive power from A to B, the voltage at A must be noticeably higher than at B. Over a long line, the voltage difference needed becomes larger than the band operators allow. So reactive power has to be made close to where it is needed [@kundur1994].

This is why voltage is local and frequency is global. One overloaded region can have low voltage while its neighbour has high voltage, and both have exactly the same frequency.

:::history Long lines and the limit nobody sees on a map
A short line is limited by heat: it can carry current up to its thermal rating. A long line often reaches a different limit first. As its loading rises, the voltage at the receiving end sags and the angle between its ends grows, and the line runs out of stable operating room before its conductors get hot [@glover2017]. Engineers learned this as the grids of the mid twentieth century grew longer, and it is one reason long-distance transmission moved to higher voltages, series compensation and, eventually, direct current, which has no reactance to fight (chapter 10).
:::

## Who makes it, who eats it

| Device | Reactive power | Notes |
|---|---|---|
| Synchronous generator | Makes or eats, on command | Its excitation current sets which, within limits [@kundur1994] |
| Overhead line | Makes when lightly loaded, eats when heavily loaded | As calculated above |
| Underground cable | Makes, a lot | Its conductors sit close to earthed screens, so its capacitance is high (chapter 6) |
| Shunt reactor | Eats | Switched in at low load [@kundur1994] |
| Capacitor bank | Makes | Switched in at high load |
| Motor, transformer | Eats | Needs a magnetic field |
| Inverter (wind, solar, battery, HVDC) | Makes or eats, on command | Limited by its current rating |

Notice the shift that the energy transition brings. Large synchronous generators were the main controllable source and sink, and they were spread across the grid where the big plants stood. Wind and solar farms connect through inverters that can do the same job, but only if their settings and grid codes ask them to, and often at different places. More underground cable adds reactive power that has to be absorbed. Fewer large machines in operation at midday removes some of the means to absorb it.

## The idea at work: Iberia, 28 April 2025

The Iberian blackout started, in the words of the ENTSO-E expert panel, with an inability to control overvoltage, among several factors [@entsoe-iberia2026]. The panel noted that shunt reactor capacity was available but not activated, and that protection then tripped generating plants [@entsoe-iberia2026]. Each trip removed equipment that had been helping to hold the voltage, which pushed the voltage further up.

The [Iberian case](#/case/iberia2025) tells the sequence step by step. With this text in hand, read it again and look for each place where reactive power is made, absorbed, or no longer absorbed.

## What a model sees

The linear power flow behind most PyPSA-Eur studies keeps only active power. It fixes every voltage magnitude at its nominal value and has no reactive power at all [@brown2018pypsa]. The optimisation has variables for active power and line flows, but none for reactive power or voltage magnitude [@pypsa-optvars].

So a PyPSA-Eur run cannot see an overvoltage, a voltage collapse or a shortage of reactors. It sees each line's thermal limit, reduced by a margin to stand in for security [@pypsaeur-config]. For planning the amount of transmission and generation, that is a reasonable trade. For anything about voltage, it is blind.

:::model When you need reactive power in a study
PyPSA can also run a full AC power flow on a given network, which computes reactive power and voltage magnitudes for each bus [@brown2018pypsa]. A sensible workflow is to optimise with the linear model, then check selected hours with the full power flow: the hour of lowest load with the highest solar output, and the hour of highest load. If voltages leave their band in those hours, the linear result needs reactive power equipment that it did not pay for.
:::

:::connects Connects to
- **[Chapter 2](#/ch/2/read)** for the power triangle and the phasor explorer.
- **[Chapter 6](#/ch/6/read)** for lines, cables and what limits them.
- **[The Iberian case](#/case/iberia2025)** for the event in which voltage control failed.
- **The next deep dive** asks how generators stay in step, which is the other half of the decoupling: active power and angle.
:::
