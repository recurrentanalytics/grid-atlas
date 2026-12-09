---
title: The night Europe split in three
subtitle: A planned switching action for a passing ship turned into the largest disturbance the continental grid had seen.
when: 4 November 2006
where: Continental Europe, starting in north-western Germany
kind: Blackout
order: 2
chapters: [3, 7, 8]
hook: "One line was switched off to let a ship pass. Within minutes the synchronous grid of Continental Europe broke into three islands, and more than 15 million households lost power [@ucte2006]."
needs:
  - "Chapter 3: frequency, inertia and what happens when generation and load do not match."
  - "Chapter 8: the N-1 rule, contingency analysis and cascades."
further:
  - src: ucte2006
    note: The official investigation. Its executive summary is short and clear, and its sequence of events is the model for every blackout report since.
  - src: bialek2007
    note: A presentation by a power-systems professor that puts the numbers of the event into a few slides, with a focus on coordination between operators.
  - src: sogl2017
    note: "The rules that grew partly out of events like this one: how operators must coordinate and assess security today."
---

On the evening of Saturday, 4 November 2006, the synchronous grid of Continental Europe split into three parts [@ucte2006]. The western part was short of generation; its frequency fell to about 49 Hz, and automatic load shedding disconnected customers to stop the fall [@ucte2006]. More than 15 million households lost power, in many countries at once [@ucte2006]. In the investigators' words, it was the most severe disturbance in the history of the interconnected system, measured by the number of operators involved and the frequency deviation [@ucte2006].

Nothing was damaged by weather. Nothing exploded. The trigger was a routine switching action, done for a routine reason. That is what makes this case so instructive: it shows the mechanisms of chapter 8 in pure form.

## The system before the event

At the time, the grid of Continental Europe was run by the transmission operators of its member countries, coordinated through UCTE, the predecessor of ENTSO-E (chapter 7) [@ucte2006]. Each operator was responsible for security in its own control area, with agreements on how to inform each other.

That Saturday evening, wind power in northern Germany was feeding into a grid that also carried large flows across borders [@ucte2006]. The grid was secure, but with less margin than the operators believed.

On the river Ems in northern Germany, a 380 kV double-circuit line, Conneforde to Diele, crosses the water high enough for ordinary traffic, but not for the largest cruise ships. A shipyard upstream had a new ship to bring out to sea. For such passages, the line was routinely switched off [@ucte2006].

## What happened

::timeline
Days before | The shipyard asks for the line to be switched off from 01:00 on 5 November; the operator agrees and informs its neighbours [@ucte2006].
Evening, 4 Nov | At short notice, the passage is brought forward. The operator agrees, assuming N-1 will still hold, without a new calculation [@ucte2006].
21:38 | The first circuit of the Conneforde to Diele line is switched off, then the second [@ucte2006].
Next half hour | Flows move onto neighbouring lines, and some of them are loaded close to their limits.
Around 22:10 | A further line trips on overload, and a cascade of trips follows within seconds [@ucte2006].
Seconds later | The continental grid splits into three areas: West, North-East and South-East [@ucte2006].
Immediately | In the West, short of generation, the frequency falls to about 49 Hz, and automatic load shedding disconnects customers [@ucte2006].
Within about 20 minutes | Reserves and load shedding restore normal frequency in the under-frequency areas [@ucte2006].
Later that night | The islands are resynchronised step by step, and customers are reconnected.
::

## Why it happened

The investigation named two main causes: the N-1 criterion was not met after the switching, and coordination between operators was insufficient [@ucte2006].

The first is a failure of the rule in chapter 8. Before switching off a major line, an operator should check that the remaining grid could still survive the loss of any further element. That evening the check was not done for the new timing [@ucte2006]. After the line was out, the grid was running without a safety net: the next problem, whatever it was, could start a cascade.

The second is a failure of the institutions in chapter 7. The line affected flows in neighbouring control areas, so its outage was not one operator's business alone. Each operator saw its own area; nobody had the whole picture in time to act on it [@ucte2006].

Where exactly did the flow go? Not where anyone told it to. When the Ems crossing was switched off, its power spread over every remaining path between the same regions, each taking a share set by its reactance, as the [deep dive on loop flows](#/deep/loopflows) works out by hand. Some of those paths ran through the areas of other operators, who had not planned for the extra load. That is why one company's routine switching was everyone's problem.

::explore ch08:trip | The mechanism in miniature, from chapter 8: one line trips and its flow moves onto the next, beyond its limit.

:::steps From one switching to three islands
1. A planned outage removes one path; the flow redistributes over the remaining paths (chapter 2).
2. The grid is now not N-1 secure, but nobody has checked (chapter 8).
3. Flows rise on the remaining lines until one of them trips.
4. Its flow moves to others, which trip in turn.
5. The meshed grid separates along the weakest cuts into islands.
6. Each island now has its own balance: too little generation in one, too much in another (chapter 3).
7. Frequency moves in each island, and automatic defences act.
:::

## Three islands, three frequencies

Once the grid had split, each island had to balance itself. The western island had been importing from the east, and the German wind power in the north now belonged to the north-eastern island [@ucte2006]. The West was short by about 8.9 GW [@bialek2007].

Chapter 3 explains what happens next. The missing power comes first out of the rotating masses, so the frequency falls. Frequency containment reserves respond, but a deficit this large exceeds them. The frequency kept falling, and the fall itself tripped about 10.7 GW of generation [@bialek2007]. That made the deficit larger.

The last line of defence is automatic under-frequency load shedding: relays disconnect blocks of customers at fixed frequency thresholds. At about 49 Hz they did, and the fall stopped [@ucte2006].

The north-eastern island had the opposite problem: too much generation, much of it wind. Its frequency rose, and generators were reduced or disconnected to bring it down.

::explore ch03:nocontrol | Chapter 3's simulator without control: what a large deficit does to the frequency when nothing catches it.

:::engineer Why distributed generation made it worse
Many small generators, including wind turbines, used to be set to disconnect quickly when the frequency left a narrow band, to protect the local grid. In a small disturbance that is harmless. In a large one, thousands of them disconnecting at the same threshold remove gigawatts at the worst moment. Modern grid codes therefore require generators to ride through frequency deviations instead of disconnecting, so that they help hold the system instead of deserting it.
:::

:::steps How big was the hole?
1. Primary reserves in Continental Europe are dimensioned for a reference incident of 3,000 MW, the sudden loss of that much generation anywhere in the synchronous area [@sogl2017] [@entsoe-fcr-note].
2. The western island was short by about 8.9 GW at the moment of the split [@bialek2007]. That is about three times the reference incident [@derived].
3. The falling frequency then tripped about 10.7 GW more [@bialek2007]. Together, about 19.6 GW were missing, more than six times the reference incident [@derived].
4. And the reserves dimensioned for that reference incident belonged to the whole continent; the western island held only its own share of them.
5. So reserves could never have caught this. The defence that did was designed for exactly this case: automatic load shedding, which trades some customers for the survival of the rest.
:::

The [deep dive on staying in step](#/deep/synchronism) explains the split itself in physical terms: the lines between regions are what hold their generators together, and once the last of them opened, each island was free to find its own frequency.

:::confusion Four wrong lessons
- **"A ship caused the blackout."** The ship caused a switching action that was routine and had been done safely before [@ucte2006]. The cause was doing it without checking N-1 at the new time, and without coordination [@ucte2006].
- **"Wind power caused it."** Wind power determined which island had too much and which too little, because it sat in the north [@ucte2006]. It did not start the cascade. Its behaviour during the event, disconnecting at fixed thresholds, did make the deficit larger.
- **"More lines would have prevented it."** The grid had enough lines that evening to be secure. What was missing was the check that it still was, after one of them was taken out.
- **"Load shedding was a failure."** It was the system working as designed. Without it, the western island's frequency would have kept falling until power stations protected themselves and the whole island went dark.
:::

## What changed afterwards

The investigation made recommendations on N-1 assessment and on coordination between operators [@ucte2006]. The European rules that grew out of this and later events require operators to assess security together, across borders, on common grid models (chapter 8) [@sogl2017].

The lesson for anyone running the grid: a system can look calm right up to the moment it fails, and the margin that matters is not the one on the screen now, but the one after the next failure.

:::connects What the chapters say about this
- **Chapter 3** explains why the frequency fell in the West and rose in the North-East.
- **Chapter 7** explains the control areas and why coordination between operators matters.
- **Chapter 8** explains the N-1 rule, contingency analysis and how cascades unfold.
- **[Staying in step](#/deep/synchronism)** explains why the grid tore into islands and how islands are rejoined.
- **[Power takes every path](#/deep/loopflows)** explains where the flow of the switched-off line went.
:::

## What a model would have seen

:::model PyPSA-Eur and the 2006 split
A PyPSA-Eur run of that evening would have shown a feasible dispatch: flows within limits, prices at each bus, nothing unusual. Its lines run at only 70 % of their rating, as a blanket stand-in for N-1 security [@pypsaeur-config]. It would not have noticed that a specific line was out, unless told; it could not have represented the switching that made things worse; and it has no frequency, so the islanding, the fall to 49 Hz and the tripping of distributed generation are outside it [@pypsa-optvars].

What a model can do is the first step of the chain: given a set of lines out of service, compute the flows on the rest, and flag which lines would be overloaded. PyPSA's contingency analysis does exactly that [@pypsa-sclopf]. For a hazard study, running that check for each damage scenario is the cheapest way to see where a cascade could start.
:::
