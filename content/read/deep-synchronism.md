---
title: Staying in step
subtitle: "Why every large generator from Portugal to Turkey turns at exactly the same rhythm, what holds them together, and what happens when the bond snaps."
kind: Physics
order: 2
chapters: [2, 3, 8]
hook: "Hundreds of machines across a continent turn in lockstep with no cable telling them to. This text explains the invisible spring that couples them, why power flows from one angle to another, and how a continent can tear into islands in seconds."
needs:
  - "Chapter 2: phasors and the phase angle."
  - "Chapter 3: frequency, inertia and the swing equation."
further:
  - src: kundur1994
    note: The chapters on synchronous machines and on rotor angle stability are where this text comes from. Read the one on transient stability after this.
  - src: glover2017
    note: The chapter on transient stability derives the power-angle curve and the equal-area criterion in a few pages.
  - src: ucte2006
    note: The final report on the split of the continental grid reads like a thriller once you know what an angle is.
---

## The puzzle

A synchronous generator in Portugal and another in Romania are thousands of kilometres apart. Nobody sends them a clock signal. And yet, as long as both are connected to the Continental European grid, their rotors turn at exactly the same electrical speed, and neither ever gains a single turn on the other.

What holds them together? And if something holds them together, what makes the bond fail, as it did on 4 November 2006, when the continent tore into three islands within seconds [@ucte2006]?

The answer is an idea that is easy to state and hard to feel: power between two synchronous machines flows because one of them is slightly ahead of the other, and that same lead is what keeps them together. This text builds that idea in five steps.

## Being ahead

Chapter 2 drew the voltage at a bus as a [[phasor|phasor]], an arrow turning fifty times a second. Two buses on the same grid turn at the same rate, but their arrows need not point the same way. The angle between them is the [[phase-angle|phase angle]] difference, written δ (delta).

Now the central fact. On a line that is mostly reactance, active power flows from the bus whose voltage leads to the bus whose voltage lags, and the amount depends on the angle between them [@glover2017]:

$$P = \frac{V_1 V_2}{X}\,\sin\delta$$

There is no pump and no valve. A power station that pushes more steam into its turbine speeds its rotor up very slightly, its voltage arrow creeps ahead of its neighbours', the angle grows, and more power flows out of it. Within a fraction of a second, the extra power flowing out brakes the rotor back to the common speed, but now a little further ahead than before. The new angle is the new flow.

So the angle is not a by-product of power flow. It is power flow, written in geometry.

## The invisible spring

That gives the bond between machines. Suppose a rotor slips back a little. Its angle to the rest shrinks, so less power flows out of it, while its turbine still pushes the same amount in. The surplus accelerates it forward again. Suppose it runs ahead: more power flows out, and it is braked. Every deviation is pushed back.

The grid acts as a spring between the rotors. A heavy rotor on a spring overshoots and swings back, and real generators do exactly this after a disturbance: they swing against each other, the oscillation dying away as damping removes its energy. Large groups of machines in different regions can swing against each other too. These are the inter-area oscillations that operators watch on the continental grid.

:::engineer How fast does the spring swing?
For one machine against a strong grid, the swing equation in per unit reads [@kundur1994]

$$\frac{2H}{\omega_s}\,\frac{\mathrm{d}^2\delta}{\mathrm{d}t^2} = P_m - P_\text{max}\sin\delta$$

For small swings around an operating angle $\delta_0$, the right-hand side behaves like a spring with stiffness $K = P_\text{max}\cos\delta_0$, the synchronising coefficient, and the rotor oscillates with natural angular frequency $\omega_n = \sqrt{\omega_s K / 2H}$ [@kundur1994].

Take *H* = 5 s and *K* = 1.5 per unit [@assume], with $\omega_s$ = 2π × 50 ≈ 314 rad/s [@derived]. Then $\omega_n$ ≈ 6.9 rad/s, a swing of about 1.1 Hz, one cycle in a little under a second [@derived]. A heavier rotor (larger *H*) swings more slowly; a stiffer connection (larger *K*) faster. Whole regions, with far more inertia behind a weaker link, swing against each other more slowly still, which is what makes inter-area oscillations slow and hard to damp.
:::

:::confusion Four wrong pictures
- **"Synchronous means every rotor turns at the same speed in revolutions per minute."** Not quite. A two-pole machine at 50 Hz turns at 3,000 rpm and a hydro machine with many poles far slower; they share the same electrical frequency, not the same mechanical speed [@kundur1994].
- **"Power flows from high voltage to low voltage."** On transmission lines, active power follows the angle, not the voltage magnitude. Differences in magnitude move reactive power, as the first deep dive showed [@kundur1994].
- **"The frequency is the same everywhere because it is measured centrally."** It is the same because the machines are coupled by physics. During the swings after a disturbance, frequencies in different places differ slightly for a few seconds.
- **"A stronger line holds more."** Partly. A lower reactance makes a stiffer spring and allows more power at a given angle. But the spring has a limit, and that limit is about geometry, not heat.
:::

## Where the spring breaks: a calculation by hand

A spring that is stretched too far breaks. Look at the formula again: power grows with the sine of the angle, and a sine never exceeds one. The largest power a line can carry between two firmly held voltages is reached at 90°, and beyond that, more angle brings less power [@glover2017].

Take the same line as in the first deep dive: 100 km of 380 kV with the standard conductor type, reactance 24.6 Ω [@pypsa-linetypes] [@derived]. Hold both ends at 380 kV [@assume].

:::steps The power-angle curve of one line, by hand
1. Largest possible transfer: 380 kV² / 24.6 Ω ≈ 5,870 MW, at an angle of 90° [@derived].
2. To send 1,000 MW: sin δ = 1,000 / 5,870 ≈ 0.17, so δ ≈ 9.8° [@derived].
3. To send 3,000 MW: sin δ ≈ 0.51, so δ ≈ 30.7° [@derived].
4. The thermal limit of the same circuit is about 1,700 MVA [@pypsa-linetypes] [@derived], so on a 100 km line the conductors get hot long before the angle gets dangerous.
5. Now make the line 400 km long [@assume]. The reactance quadruples to 98.4 Ω, and the largest transfer falls to about 1,467 MW [@derived].
6. That is below the thermal limit of the same conductor [@derived]. On a long line, the spring snaps before the wire gets warm. In practice operators keep well away from 90°, because a fault can swing the angle beyond the point of no return, so the usable limit is lower still [@glover2017].
:::

This is the limit the first deep dive mentioned without explaining: why long AC lines are limited by stability rather than heat [@glover2017]. It is also why the grid in Europe is a dense mesh of many parallel paths, with no single long line carrying a large share of the transfer.

:::why What "the point of no return" means
Imagine a fault near a generator. For a tenth of a second the generator cannot push power out, but its turbine still pushes power in, so the rotor accelerates and its angle runs ahead. When the fault is cleared, power flows again and brakes the rotor. If the brake has enough work to do before the angle passes the top of the sine curve, the machine swings back. If not, the angle passes the point where more angle means less braking, and the machine slips a pole and falls out of step. Protection then disconnects it. Engineers judge this with the equal-area criterion, which compares the energy gained during the fault with the braking energy available afterwards [@glover2017]. Fast protection exists largely to keep the first area small.
:::

## The linear model, and what it throws away

For small angles, sin δ is close to δ itself, measured in radians. Replace the sine by the angle and the power-angle relation becomes a straight line:

$$P \approx \frac{V^2}{X}\,\delta$$

That is the [[linear-power-flow|linear power flow]] of chapter 2, the heart of most planning models [@brown2018pypsa]. How good is it? At 30°, the sine is 0.5 and the angle in radians is 0.524, an error of about 5 % [@derived]. At 10°, the error is well under 1 % [@derived]. Real transmission lines in normal operation sit at modest angles, so the linear model is usually a fine description of where power goes.

But note what it removes. In the linear model, power keeps rising with the angle forever. There is no top of the curve, no point of no return, no swing. The model knows each line's thermal limit [@pypsa-optvars], but not the stability limit that bites on long lines, and nothing about how machines move in the seconds after a fault.

## The common heartbeat

So far, two machines and one line. Now the whole synchronous area. If the angle between any two machines is held by springs, the whole group turns together, and its common speed is the frequency. Chapter 3 is about what sets that speed: the balance between all power put in and all power taken out, with the spinning mass of every rotor acting as a buffer [@kundur1994].

The buffer is the stored [[kinetic-energy|kinetic energy]], measured by the [[inertia|inertia]] constant *H*. Chapter 3's simulator assumes 210 GW of synchronous machines with *H* = 5 s [@assume], which stores 1,050 GW s of energy [@derived].

:::steps How long does inertia alone buy?
1. Kinetic energy grows with the square of the speed. Falling from 50 Hz to 49.2 Hz, the deepest dip the rules allow in Continental Europe [@sogl2017], releases 1 − (49.2/50)² ≈ 3.2 % of the stored energy [@derived].
2. That is about 33,000 MW s, or 33,000 MJ [@derived].
3. The reference incident for Continental Europe is the loss of 3,000 MW [@sogl2017]. If nothing but inertia acted, the store would hit that limit after about 11 s [@derived].
4. Primary control (FCR) must be fully active within 30 s [@sogl2017]. It starts much earlier, so the race is won, but not by a large margin.
5. Halve the inertia [@assume] and the same loss reaches the limit in about 5.5 s [@derived]. That is the whole worry about low-inertia grids in one line.
:::

::explore ch03:lowinertia | The same loss with 70 % of generation through inverters: the frequency falls faster and deeper [@assume].

Inverters do not take part in this by nature. They are electronics that follow the grid's rhythm, with no rotor and no spring [@milano2018]. A [[grid-forming|grid-forming]] inverter can be programmed to behave like one, holding its own voltage angle and answering a change of frequency within moments, but only within its current rating [@milano2018].

## The idea at work: 4 November 2006

On the evening of 4 November 2006, a 380 kV double-circuit line in northern Germany was switched off so that a ship could pass beneath it [@ucte2006]. The power it had been carrying shifted onto parallel lines, as the next deep dive will explain. Lines tripped in a cascade, and around 22:10 the Continental European grid tore into three areas [@ucte2006].

In the language of this text: the springs between regions snapped. Once the last line between two regions opened, the two halves were no longer held together, and each found its own frequency according to its own balance. The western area was short of about 8.9 GW, because the German wind power it had been importing from the north now belonged to the north-eastern island [@bialek2007] [@ucte2006]. Its frequency fell to about 49 Hz and automatic load shedding cut supply to customers [@ucte2006]. The north-eastern island had too much generation, and its frequency rose instead.

More than 15 million households lost power [@ucte2006]. Normal frequency in the under-frequency areas was restored within about 20 minutes [@ucte2006]. Joining the islands back together took longer, because two islands can only be reconnected when their frequencies and angles match. Closing a breaker between two islands that are out of step would send a huge surge of power through the line, the spring snapping back all at once.

The same rule shapes deliberate joins. When the Baltic states left the Russian-led system on 8 February 2025, they ran as an island for a day and joined Continental Europe on 9 February 2025 [@entsoe-baltic2025]. Joining an island means first steering its frequency and angle onto those of the larger grid, then closing the breaker at the right moment. Ukraine and Moldova were synchronised with Continental Europe in an emergency trial on 16 March 2022 [@entsoe-ukraine2022].

## What a model sees

PyPSA-Eur's linear power flow keeps the angle as its central variable, through the linearised Kirchhoff voltage constraints [@pypsa-optvars]. So it knows the first half of this text: power flows according to angles, and parallel paths share the load. It knows none of the second half. There is no inertia, no swing, no frequency and no stability limit in the optimisation [@pypsaeur-solve].

:::model When you need stability in a study
A capacity expansion model will happily build a system with almost no synchronous machines, because nothing in it asks for inertia [@pypsaeur-solve]. If your scenario runs at very high shares of inverter-based generation, check the hours with the fewest synchronous machines online. Count the inertia they provide, apply the swing equation for the reference incident, and compare the result with the limits on the rate of change of frequency. If the hours fail, the scenario needs synchronous condensers, grid-forming inverters or a constraint on inertia that the model did not have.
:::

:::connects Connects to
- **[Chapter 3](#/ch/3/read)** for frequency, inertia and the simulator.
- **[Chapter 2](#/ch/2/read)** for phasors and the linear power flow.
- **[The first deep dive](#/deep/reactive)** for the other half of the decoupling: voltage and reactive power.
- **[The case of the European split](#/case/split2006)** for the event, minute by minute.
- **[The next deep dive](#/deep/loopflows)** for why the power of that switched-off line went where it did.
:::
