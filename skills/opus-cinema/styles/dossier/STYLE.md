---
name: dossier
feels: grave, patient, dry; funny because nobody smiles
for: investigations, explainers built on evidence, product comparisons, year reviews, true crime, small complaints taken seriously
method: 3D set of paper sheets with typed and drawn layers, one hard lamp, macro lenses; props that write, strike out and stamp
film: The Last Slice, the inquiry into a missing piece of cake, led by the person who ate it
---

# Dossier

A case file on a desk, read under one lamp. Every fact is an object: a typed line, a photograph with tape, a red ring. The pencil is the detective. When it reaches the last page it starts a ring, sees what it is ringing, and stops.

**Why it works.** The form is so strict that the smallest thing looks like evidence, so the case can be tiny. The audience gets the scar on the thumb a second and a half before the pencil does, which makes them the better detective. The cover-up is told by handwriting: one straight line for the name, a scribble for the print.

| Dial | Setting |
|---|---|
| Light | one lamp, 4000 K, low from the upper left at about 35 degrees, falling off inside the frame; a very weak blue from behind |
| Camera | 74 to 85 mm on a set ten times life size, f/0.4 to f/1.2. Low over the pages (34 to 38 degrees), high over the exhibits (60), and the last shot wider, because it is a verdict |
| Colour | cream, brown, black. Red belongs to the pencil and the stamp |
| Type | Special Elite struck letter by letter, each a little off; Courier Prime for the stamp. Lines short enough to read in one look |
| Motion | the camera slides like a hand moving a page. Tools move fast, then rest |
| Sound | every key, every stroke, a clock, a walking bass. All of it stops with the pencil |

**Make it yours.** Write your own file in `pages.js`: a `Sheet` takes typed lines, rules and drawings in page coordinates (one unit is ten centimetres). `sheet.stroke()` gives a line that can be drawn on and a tip to put a pencil at. Photographs are taken on the spot by `evidence.js`, so put your product on that table. Keep four or five exhibits and one reversal.

**Never.** A joke in the text: the sheets must be typed by somebody without humour. Real names, real cases, real seals. Fake documents that could be taken for real ones.

**Watch out.** Wide aperture eats small print, so focus on the line that matters and let the others go. A sheet that lies exactly on the desk shadows itself in stripes; keep it a millimetre up. Marks need an order: paper, type, wax, marker, stamp.
