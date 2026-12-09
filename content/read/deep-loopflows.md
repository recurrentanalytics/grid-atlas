---
title: Power takes every path
subtitle: "Why you cannot send electricity down a chosen wire, why a trade in one country loads lines in another, and why a network's capacity is less than the sum of its lines."
kind: Networks
order: 3
chapters: [2, 7, 9]
hook: "A contract says Hamburg sells to Munich. The physics does not read contracts: the power spreads over every parallel path, some of them through Poland and Czechia. This text works out by hand how power splits, and why that makes grids so hard to trade on."
needs:
  - "Chapter 2: Kirchhoff's laws and the linear power flow."
  - "The second deep dive: power flows along angle differences."
further:
  - src: glover2017
    note: The chapter on power flow covers the DC power flow and the sensitivity factors used here.
  - src: acer-70pct
    note: ACER's opinion shows how loop flows became a question of European law.
---

## The puzzle

A wind farm near Hamburg sells 300 MW to a factory near Munich [@assume]. A parcel would go by one route, a train on one track. Which line does the electricity take?

All of them. Every path between Hamburg and Munich carries a share, including paths that run east through Poland and Czechia or west through the Netherlands and Belgium [@entsoe-pst]. No one chose this, and no one can stop it without special equipment. This text explains why, works out the split by hand, and follows the consequences all the way to European law.

## Water, and where the picture breaks

The usual picture is water in pipes. Two pipes run side by side from a tank to a drain; water flows through both, more through the wider pipe. That is right as far as it goes: flow divides between parallel paths, and the easier path takes more.

It breaks in two places. First, water in a pipe network can be steered with valves, while an AC line has no valve: closing it means switching it off entirely, which sends its whole flow onto the others. Second, and more subtle, electricity does not split by the paths' widths alone but by their reactances, and those add up along a path. A detour made of two lines is twice as hard as either line on its own, so it takes half as much.

:::why Why "every path"
Chapter 2 introduced [[kirchhoff-laws|Kirchhoff's laws]]. The current law says that what flows into a bus flows out. The voltage law says that around any closed loop, the angle differences add up to zero. The second law is what forces the split. If all the power took the direct line, the angle drop along it would be large, while the detour would have no drop at all; but both paths connect the same two buses, so both must show the same angle difference. Power redistributes until they do.
:::

## A triangle, by hand

Take three buses, A, B and C, joined in a triangle by three identical lines [@assume]. Each line has the same reactance and can carry 150 MW [@assume]. A sells 300 MW to B [@assume].

:::steps How the power splits
1. There are two paths from A to B: the direct line A-B, and the detour A-C-B, made of two lines.
2. The detour has twice the reactance of the direct line [@derived].
3. Power splits in inverse proportion to reactance: two thirds take the direct line and one third the detour [@derived].
4. So 200 MW flows on A-B, and 100 MW flows on A-C and then on C-B [@derived].
5. The direct line is rated 150 MW [@assume]. It is overloaded by 50 MW, while the detour has 50 MW to spare on each of its lines [@derived].
:::

The obvious answer, "the network has 300 MW of capacity between A and B, 150 direct and 150 round the side", is wrong [@derived]. Shrink the trade until the direct line is exactly full:

:::steps The real transfer capacity
1. The direct line carries two thirds of any transfer A to B [@derived].
2. It is full at 150 MW, so the largest transfer is 150 ÷ 2/3 = 225 MW [@derived].
3. At that point the detour carries 75 MW on each of its lines, half of what they could take [@derived].
4. The network can move 225 MW, not 300 MW [@derived]. A quarter of the capacity on paper cannot be used, because the physics will not route power to it [@derived].
:::

This is the first lesson of the text: a network's transfer capacity is not the sum of its lines' ratings. It is set by whichever line fills first, given how power splits.

## Someone else's trade

Now add a second deal. A generator at C sells 90 MW to B at the same time [@assume]. Its power splits too: two thirds on C-B directly and one third round through A, which means along A-B [@derived].

:::steps What the second trade does to the first
1. The trade from C adds 30 MW to line A-B, in the same direction as the trade from A [@derived].
2. Line A-B now has 150 − 30 = 120 MW left for the trade from A [@derived].
3. The trade from A can therefore be at most 120 ÷ 2/3 = 180 MW, down from 225 MW [@derived].
:::

The deal between C and B, which has nothing to do with A, has taken 45 MW of A's capacity [@derived]. That is a [[loop-flow|loop flow]]: power that a transaction sends through lines that are not on its intended path. Inside one company's network it is an engineering detail. When A and C are in one country and the line A-B crosses a border, it becomes a political issue.

:::engineer Sensitivity factors (PTDFs)
The fractions above, two thirds and one third, are power transfer distribution factors: the share of a transfer from one bus to another that appears on a given line. In the linear power flow they depend only on the network's reactances and topology, not on how much is sent, so they can be computed once and used for every trade [@glover2017]. A line's flow is then a sum over all injections, each times its factor. Every European flow-based market calculation and every redispatch study rests on tables of these numbers.
:::

:::confusion Four wrong pictures
- **"Power takes the shortest path."** It takes every path. The shortest, in the sense of the lowest reactance, takes the largest share, but never all of it.
- **"The contract decides where the power goes."** Contracts decide who pays whom. Injections and withdrawals decide the flows, through the network's reactances, whoever has signed with whom.
- **"A new line always adds capacity."** Usually it does. But a new line changes how every transfer splits, and it can draw more flow towards a line that was already the first to fill. In meshed networks, adding a branch can in rare cases lower the transfer capacity, which is why planners check every new line against the whole network rather than on its own.
- **"A DC link is just a bigger line."** It is a different kind of thing: its flow is set by its controls, not shared by physics. That is why it can relieve a congested AC corridor directly, and why chapter 10 treats it separately.
:::

## Steering power: the phase shifter

Is there no valve at all? There is one kind. A [[phase-shifter|phase shifting transformer]] adds an angle between its two sides [@entsoe-pst]. Since flow follows angle, the extra angle pushes power along its line or holds it back, as if the line were longer or shorter. It does not create capacity; it makes a circulating flow around the loop, which is added to the natural flows.

Put one in the direct line of the triangle and set it to circulate 50 MW against the direction of the trade, back along A-B and forward along the detour [@assume].

:::steps The triangle with a phase shifter
1. For a transfer *T*, the direct line now carries 2*T*/3 − 50 MW, the detour *T*/3 + 50 MW [@derived].
2. Both are full at 150 MW when *T* = 300 MW [@derived].
3. With the phase shifter, the network reaches the 300 MW its lines could carry on paper [@derived].
:::

That is why phase shifters stand at some of the most contested borders in Europe. As wind power grew in northern Germany, flows from the north to the south of Germany increasingly took routes through Poland and Czechia and strained their grids [@entsoe-pst]. Poland installed four phase shifters at Mikułowa, on the lines to Hagenwerder in Germany, and more were placed on the German side at Vierraden [@entsoe-pst]. They let those countries refuse part of the loop flow, which pushes it back into the German grid.

## The idea at work: the bidding zone and the law

Loop flows are the reason European electricity markets are drawn the way they are. A market zone that ignores its internal lines will sometimes schedule trades that the lines cannot carry, and the excess spills into neighbours.

The common German and Austrian price zone was split on 1 October 2018, with the border between the two now limiting trade between them [@epex-split2018].

The European rule that followed works the other way round. Since 1 January 2020, grid operators must offer at least 70 % of the capacity of each critical line for trade across zone borders, so that internal flows and loop flows cannot fill the lines first [@acer-70pct]. The target was meant to be reached gradually, by the end of 2025, and ACER's monitoring finds most member states still far from it [@acer-70pct]. In the language of the triangle: a country may not let its own trade between A and C eat the capacity of line A-B that its neighbours need.

Two other moments in this atlas are loop flows in disguise. In 2006, when a line in northern Germany was switched off to let a ship pass, its flow did not vanish; it moved onto the parallel lines, which overloaded and tripped one after another [@ucte2006]. And in Germany's own redispatch, the operators move generation not because the country is short of power but because the power would take paths that cannot hold it (chapter 8).

## What a model sees

PyPSA-Eur's network is nodal: every bus is its own market and every line obeys Kirchhoff's voltage law through linearised constraints [@pypsa-optvars]. So loop flows are built in. When the model sends power from a cluster in the north to one in the south, it sends it over every path, and a line in Poland can limit a transfer inside Germany, just as in the triangle.

:::model Reading a model's flows
- A line at its limit in a model is the line that fills first, not necessarily the line on the "route" you had in mind. Look at the binding lines before reasoning about corridors.
- The model's HVDC links are different: a link carries exactly what the optimiser sets, like a pipe with a valve [@brown2018pypsa]. That controllability is a large part of their value, and part of why the German plans add long DC corridors rather than more AC lines (chapter 10).
- PyPSA-Eur's line ratings are reduced by a safety margin for N-1 [@pypsaeur-config], which also reduces the available transfer, often by more than the loop flows do.
:::

:::connects Connects to
- **[Chapter 2](#/ch/2/read)** for Kirchhoff's laws and the linear power flow.
- **[Chapter 9](#/ch/9/read)** for bidding zones and market coupling.
- **[The second deep dive](#/deep/synchronism)** for why power follows the angle.
- **[The geography of the grid](#/geography)** for the cut across Germany and the borders that loop flows cross.
- **[The next deep dive](#/deep/shadowprices)** for what a congested line is worth, and why one line can make a price higher than any generator's cost.
:::
