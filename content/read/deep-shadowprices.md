---
title: What a constraint is worth
subtitle: "Shadow prices from first principles: why a full line splits one price into two, why a price can be higher than every generator's cost, and how to read the numbers a model reports."
kind: Economics
order: 4
chapters: [9, 11]
hook: "In a three-bus network with generators costing 20 and 50 €/MWh, the price at the third bus comes out at 80 [@derived]. That is not an error. This text works it out by hand and shows what every shadow price in a PyPSA result means."
needs:
  - "Chapter 9: merit order and marginal price."
  - "The third deep dive: how power splits over parallel paths."
further:
  - src: schweppe1988
    note: The book that founded nodal pricing. Its first chapters are readable without the mathematics.
  - src: pypsa-duals
    note: The short function in PyPSA that turns the solver's duals into prices; worth reading once to see the signs.
---

## The puzzle

An optimisation model of an electricity system reports two kinds of number. The first kind is obvious: how much each plant generates, how much each line carries. The second kind is strange: a price for every bus, a value for every full line, a price for the carbon cap. Nobody typed those prices in. Where do they come from, and what do they mean?

They are [[shadow-price|shadow prices]], and they answer a single question for every rule in the model: if this rule were loosened by one unit, how much cheaper would the whole system become? This text builds that idea from a market with two buses up to one where the answer is surprising.

## The price of a rule

Start where chapter 9 started. A single bus, many generators, one demand. The cheapest way to meet demand is to run plants in order of cost, the merit order, until demand is met. The price is the cost of the last plant needed [@schweppe1988].

Now ask the shadow price question about the rule "supply must equal demand at this bus". Loosen it by one unit: let demand be one MWh higher. The cheapest way to serve it is to run the last plant a little harder. So the shadow price of the balance rule is the cost of the last plant. The market price and the shadow price are the same number, seen from two sides [@schweppe1988].

That is the key move. A price is not something the model sets; it is the answer to "what would one more unit cost?". Every rule in an optimisation has such an answer, and the solver computes all of them at once, as the duals of its constraints [@pypsa-duals].

:::confusion Four wrong pictures
- **"The price is what the generators charge."** In a cleared market each generator is paid the price at its bus, which can be far above its own cost. The price measures the cost of the next unit, not of the average one.
- **"A high price at a bus means the line to it is expensive."** The line's cost does not appear. A high price means the line is full and cheap power cannot get through.
- **"A shadow price is money someone pays."** It is a rate of change. It becomes money only when a market pays at those prices, and then the payments differ from the costs by exactly the congestion rent.
- **"A negative shadow price must be an error."** Signs depend on how the rule is written. PyPSA reports the value of a full line with a negative sign [@pypsa-duals]. Learn the convention once.
:::

## Two buses, by hand

A north with cheap wind at 20 €/MWh and a south with gas at 80 €/MWh are joined by one line of 500 MW [@assume]. The south needs more than 500 MW [@assume].

:::steps Two buses and a full line
1. The cheapest dispatch sends as much northern wind south as the line allows: 500 MW [@assume].
2. The rest of the southern demand is met by gas.
3. One more MWh of demand in the north would come from wind: the northern price is 20 €/MWh [@derived].
4. One more MWh in the south cannot come over the full line, so it comes from gas: the southern price is 80 €/MWh [@derived].
5. One more MW of line would let one MWh of wind replace one of gas every hour: the line's shadow price is 80 − 20 = 60 €/MWh [@derived].
6. If a market pays these prices, the southern buyers pay 80 €/MWh for power that the northern sellers sell for 20 €/MWh [@derived]. The difference, 60 €/MWh times 500 MW, is a [[congestion-rent|congestion rent]] of 30,000 € per hour [@derived].
:::

So when a line is full, one price splits into two, and the gap between them is the value of the line. This is the two-node explorer of chapter 9.

::explore ch09:nodal | Two nodes: when the line is full, one price becomes two.

The gap also tells you something useful for planning. If a stronger line would cost less per year than the line's shadow price earns over the hours it is full, the system would be cheaper with the stronger line. A capacity expansion model does exactly this sum: at its optimum, the shadow prices of an extendable line over the year add up to the cost of one more MW of it.

## Three buses: a price above every cost

Now the surprise. Take the triangle from the previous deep dive: three buses A, B and C, joined by three lines of equal reactance [@assume]. Bus A has a generator at 20 €/MWh, bus B one at 50 €/MWh, and bus C has 300 MW of demand and no generator [@assume]. Only line A-C has a limit, 160 MW [@assume].

Without the limit, the cheap generator would supply all 300 MW, two thirds of it, 200 MW, flowing on line A-C [@derived]. That breaks the limit, so the cheap generator must give way.

:::steps The dispatch
1. Power from bus A to bus C takes line A-C with two thirds and the detour through bus B with one third. Power from bus B to bus C takes line A-C (through bus A) with one third [@derived].
2. So the flow on line A-C is 2/3 × *g*<sub>A</sub> + 1/3 × *g*<sub>B</sub>, where *g*<sub>A</sub> and *g*<sub>B</sub> are the two outputs [@derived].
3. Demand: *g*<sub>A</sub> + *g*<sub>B</sub> = 300 MW [@assume].
4. Line A-C full: 2/3 × *g*<sub>A</sub> + 1/3 × *g*<sub>B</sub> = 160 MW [@assume].
5. Solving the two equations: *g*<sub>A</sub> = 180 MW and *g*<sub>B</sub> = 120 MW [@derived].
6. The flows are 160 MW on line A-C, 140 MW on line B-C and 20 MW from bus A to bus B [@derived].
:::

The prices at buses A and B are what their own generators cost: 20 and 50 €/MWh, because each of them can serve one more MWh locally [@derived]. Now ask about bus C.

:::steps The price at bus C
1. One more MWh at bus C must not add flow to line A-C, which is full.
2. Raising *g*<sub>B</sub> alone would add one third of a MWh to line A-C, so *g*<sub>A</sub> must fall at the same time [@derived].
3. The combination that serves one more MWh with no change on line A-C is: raise *g*<sub>B</sub> by 2, lower *g*<sub>A</sub> by 1 [@derived].
4. Cost: 2 × 50 − 1 × 20 = 80 €/MWh [@derived].
:::

The price at bus C is 80 €/MWh, higher than either generator's cost [@derived]. No plant anywhere costs 80 €/MWh [@derived]. The price is the cost of a manoeuvre: to serve one more unit at bus C, the system must run more of the expensive plant and less of the cheap one, and that swap costs more than either plant alone. Kirchhoff's laws, through the loop flow, make the swap necessary.

:::engineer Checking the line's value
The shadow price of line A-C, written μ, can be read from any pair of prices. Moving one MWh of output from bus A to bus B changes the flow on line A-C by 2/3 − 1/3 = 1/3 MWh and saves 50 − 20 = 30 € [@derived]. So one MW of line is worth μ = 30 ÷ 1/3 = 90 €/MWh [@derived]. The congestion rent is then μ times the limit, 90 × 160 = 14,400 € per hour [@derived]. Cross-check with the payments: buyers at bus C pay 300 × 80 = 24,000 €, sellers receive 180 × 20 + 120 × 50 = 9,600 €, and the difference is again 14,400 € [@derived].
:::

The lesson is general. In a meshed network, nodal prices can lie outside the range of generator costs, both above and below, and a full line can raise the price at a bus that is not at either of its ends [@schweppe1988].

## Rules that are not lines

Any rule has a shadow price. A carbon cap in a model has one: how much cheaper the system would be if one more tonne of CO₂ were allowed. That is the carbon price the cap implies, without anyone having set it. A rule that a reserve margin must be met has one, a rule on minimum renewable share has one. Whenever a model has a cap or a target, its shadow price says what the target costs at the margin.

And a shadow price of zero means something too: the rule is not binding. A line with spare capacity, a cap that would be met anyway, has no value at the margin, and loosening it would change nothing.

## The idea at work: the atlas's own model

Chapter 11 walks through a small PyPSA network of six German regions, solved for one winter week [@de6]. Its results show every pattern of this text.

On a windy morning, the price in the north is 1.9 €/MWh and in the south 101.7 €/MWh, with two lines at their limit [@de6]. That is the two-bus case: a full corridor, one price split in two. Over the whole week, the mean price is 68 €/MWh in the northernmost region and 116 €/MWh in the south [@de6], and prices differ between buses in 97 of the 168 hours [@de6].

In the tightest hour, on a still evening, the price is about 1,321 €/MWh at every bus at once [@de6]. No line is full, so there is one price. It is so high because the binding rule is no longer a line but the shortage of capacity itself: one more MWh would need one more MW of gas turbine, and the price includes the cost of building it. The week's carbon cap has a shadow price of −59.7 €/t, negative by PyPSA's sign convention [@de6].

::explore ch11:mu | Line shadow prices: the value of one more MW on each full line.

## Where real markets stand

The theory in this text is nodal pricing, as set out by Schweppe and colleagues [@schweppe1988]. Several American markets use it, with a price for every node. Europe chose zones instead: one price for each [[bidding-zone|bidding zone]], with congestion inside a zone handled afterwards by [[redispatch|redispatch]] (chapter 8). A zonal price is, in effect, a price that pretends the lines inside the zone have no limits, which is why the shadow prices of those lines show up instead as redispatch costs.

## What a model sees

Here a model sees more than a market. PyPSA stores the dual of each bus's balance rule as its marginal price, the duals of line limits as `mu_upper` and `mu_lower`, and the duals of global rules such as a carbon cap in the global constraints table [@pypsa-duals].

:::model Reading shadow prices in a result
- Divide by the snapshot weighting where PyPSA has not already done so. Bus prices are divided for you; line duals are not [@pypsa-duals] [@de6].
- A price difference between two buses is not a property of the line between them. In a mesh, it comes from all the full lines together.
- A price that sits above every generator's cost is not a bug; look for a full line in a loop nearby.
- A price that equals a technology's full cost, including capital, in a few hours of the year is how an expansion model pays for the capacity it builds. Those hours are not noise; they are the investment signal.
:::

:::connects Connects to
- **[Chapter 9](#/ch/9/read)** for merit order, prices and the two-node explorer.
- **[Chapter 11](#/ch/11/read)** for the six-region model and its duals.
- **[The third deep dive](#/deep/loopflows)** for why a full line raises prices at a bus it does not touch.
- **[All deep dives](#/deep)** for the other hard ideas.
:::
