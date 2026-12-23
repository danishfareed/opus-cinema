---
name: ledger
feels: exact, grave, then suddenly personal
for: data stories, annual reports, journalism, climate, money, science, any number that people have stopped hearing
method: one chart drawn to scale in 3D space, one continuous camera, a counter in plain HTML
film: How long does a billion take? World population from 1804 to 2022
---

# Ledger

One chart, one line, one camera that never cuts. The numerals are not decoration: each is exactly one billion people tall and stands on the billion before it, so they *are* the value axis. The viewer first lives inside the chart and only at the end sees it whole.

**Why it works.** The film runs at a constant forty years per second. The second billion takes three long seconds of almost level line; after that they come faster than you can say them. Nobody has to explain acceleration. Then the turn: a red dot that was planted in passing at 1927 draws a line of its own, and the whole climb from two billion to eight fits inside it. Somebody born in 1927 turned 95 in 2022. One life.

| Dial | Setting |
|---|---|
| World | a ledger page: every second billion tinted, a hairline for each decade, all on one plane, nothing rescaled |
| Camera | 40 mm. Close on a numeral, at a grazing angle along the wait, from below on the climb, square to the page at the end |
| Colour | ledger green and green-black ink. Red belongs to one life and touches nothing else |
| Type | a fat face for numbers (Abril Fatface), its thinner cousin for labels (Bodoni Moda 600) |
| Motion | history at one speed; only the camera eases. A full stop at eight, then the pull back |
| Sound | an adding machine ticks each decade, one note joins for each billion, a heartbeat starts at the red dot and is all that is left at the stop |

**Make it yours.** Put your own milestones into `REACHED` in `timeline.js`; the shots, the cues, the notes and the ticks follow from it. Then look for the length in your data that a person can feel: a life, a childhood, a working day, a walk home. That is your red line, and it should be hidden in the chart from the start.

**Never.** A second axis, a rescaled axis, a curve through points you do not have. A number without a source on screen. Red for anything else.

**Watch out.** Between two milestones the line is straight because the source gives no more than the milestones; do not smooth it. Moving numerals pass close to the counter: keep the counter left and the climb right, and check with `oc strip`.

**Sources.** Years for one to six billion: United Nations, *The World at Six Billion*, 1999. Seven and eight billion: United Nations, *World Population Prospects 2022*. The date for the first billion, 1804, is an estimate. The last gap is eleven years between the days the UN itself marked, 31 October 2011 and 15 November 2022; some UN texts say twelve, counting from an estimate for 2010.
