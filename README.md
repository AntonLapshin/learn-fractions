# 🍕 Fraction Adventure

A colorful, interactive web app that teaches fractions to a 3rd grader —
tap, shade, slide and hop your way through ten missions, then take an
FAST PM3-style practice exams with fresh random questions every time.

No build step, no dependencies, no accounts. It works offline.

**▶️ Play it live: https://antonlapshin.github.io/learn-fractions/**

## Run it

Open `index.html` in any browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## The adventure map

The app opens on a start screen: choose **🍕 Math** (missions plus the
FAST Math mocks) or **📖 Reading** (13 reading quests covering every
FAST Reading skill, plus passage-set mocks and drills). The brand
button in the corner always returns to the start screen.

Missions increase in complexity and follow the 3rd-grade fraction standards
(equal parts, unit fractions, number line, equivalence, comparison,
whole numbers as fractions):

1. **🍕 Equal Parts** — shade pizza slices; top number = shaded parts,
   bottom number = all the equal parts. Mission: shade an exact fraction.
2. **🐜 Unit Fractions** — 1/2 vs 1/8 with bar models; the key insight that
   a bigger denominator means a *smaller* piece. Mission: pick the bigger
   unit fraction, 3 rounds.
3. **🐰 Fractions on a Number Line** — split 0–1 into equal jumps and hop
   the bunny to a target fraction, 2 rounds.
4. **🪄 Build & Match Fractions** — numerator/denominator steppers synced to
   a bar model, then equivalent fractions (1/2 = 2/4 = 3/6 = 4/8) shown as
   aligned bars. Mission: find the fraction equal to a given one.
5. **⚖️ Which Is Bigger?** — compare with `<`, `=`, `>` using the three
   detective clues: same denominator, same numerator, and the 1/2 benchmark.
   4 rounds.
6. **🎂 Wholes & Sharing** — 4/4 = 1, whole numbers as fractions (3 = 3/1),
   and fair-sharing word problems.
7. **🎯 Feel the Size** — fraction sense: estimation against the landmarks
   0, 1/2 and 1 with a sliding flag, then "which is closest?" rounds.
   Feeling where a fraction lives comes before calculating with it.
8. **🧠 Fraction Tricks** — the missing-piece trick (7/8 > 5/6 because 1/8
   is the smaller missing piece), the double-the-top half test, and
   simplify-first.
9. **🦋 Tricky Comparisons** — granular pairs like 2/13 vs 3/15 whose bars
   look identical; the butterfly trick (cross-multiplying), explained as
   secretly comparing 30/195 vs 39/195.
10. **🍰 Fraction Math & Groups** — fractions of a set (2/3 of 12 stars:
    split, then take) and adding/subtracting same-denominator pieces.

Extra practice weight is deliberately given to **unit fractions, comparing,
and plotting on a number line** — the skills that are hardest (and most
tested) at this age.

## 🎬 Math Movies

The Math map has a dedicated **Math Movies** section: short animated
video lessons that show a trick slowly, piece by piece, with narration,
captions, chapter buttons, and "your turn" pauses. Clicking a movie
opens the player; your place is saved if you leave mid-movie, finished
movies earn a ⭐ Watched badge (and 3 stars the first time), and each
movie links to the mission where you practice the same trick.

1. **🍕 Fractions That Grow, Shrink, and Change Their Clothes** (4:04) —
   adding fourths up to and past one whole (5/4 = 1 and 1/4, 8/4 = 2),
   subtracting back across a whole, and simplifying by grouping/cutting
   pieces (2/4 = 1/2, ×2/2 = ×1) while the amount never moves.

2. **⚖️ Which Fraction Wins? Bigger Piece Wins** (3:40) — comparing
   fractions three ways: same bottom, count the pieces; same top, the
   bigger bottom means smaller pieces (1/3 beats 1/8); and when nothing
   matches, check against one half — plus the missing-piece secret
   weapon for fractions that are almost a whole.

3. **🔍 Test Detective: Check It Before You Click It** (4:16) — five
   self-checking moves for any test: cover the answers and solve first,
   size-check with rounding, cross out silly options, check backwards
   (undo it / solve a second way), and circle sneaky trap words
   (NOT, each, left). Doubt is a superpower.

4. **🐰 Fractions on the Number Line** (3:59) — every fraction has an
   address: split 0–1 into equal jumps (bottom number), count jumps
   from zero not marks (top number), feel the 0 / 1/2 / 1 landmarks,
   see 1/2 = 2/4 = 4/8 share one point, and compare by position —
   right means bigger, even past one whole.


5. **📐 Geometry: Shapes, Lines, and Square Corners** (5:12) — the ends
   tell the story (segment, line, ray), square corners and angles,
   parallel tracks vs perpendicular crossings, the quadrilateral family
   (a square belongs to all of them), fold-in-half symmetry, and
   fence-around perimeter vs blanket-inside area.

The Reading home has the same section as **🎬 Reading Movies**:

1. **📖 Reading Detective: Prove It With Evidence** (4:30) — read the
   question first, point to the exact words that prove the answer,
   cross out choices the text never said (and true answers to the
   wrong question), word-clue swap tests, and the whole-story check
   for theme. If you can point to it, you can prove it.

To add a movie: drop the `.mp4` and a poster `.jpg` into `videos/`,
then append one entry to the catalog in `movies.js`. The library,
player, badges and deploy checks all read from that catalog.

## 🏠 Build-a-House (Math game)

The Math map also has **🏠 Build-a-House**: a building game where the math
*is* the building. The home screen is a **design studio** with four client
contracts — Tiny Cabin (~600 sq ft), Family House (1,000 sq ft), Big House
(~1,500 sq ft, 5 rooms) and Grand House (2,000 sq ft, 6 rooms). An animal
client states what they want (square feet, room fractions, paint color);
after **Agree**, the builder works through steps with no derived answers
shown anywhere: **plan the squares** (figure out what one 5 ft × 5 ft grid
square is, then how many squares the house needs — the plan is the
builder's own number, editable anytime), draw the outline on the blueprint
canvas (locked once walls stand), split rooms by drawing walls and tap a
room to name it, place doors, then **paint** (drawing locked):
work out the outside-wall length and how many cans to buy (one can covers
50 ft, no part-cans). Only at the end does the **inspector** appear,
asking Socratic proof questions generated from the actual drawing —
including an equation proof (length × width = squares, operator chosen
by the builder) and a skeptical "I don't think the living room is 1/2,
prove it" —
then scoring the design out of 100 with stars. Failures are named only in
the verdict; back-to-drawing and re-inspection keep the best score. Undo/
redo, clear rooms/all, autosave and deep links
(`?view=builder&job=contract4&step=4`) throughout, plus a free **Studio**
mode (live measurements, saved-design gallery). Game data never feeds the
FAST score estimate.

The guided **Training Jobs** (patch #23) remain as secondary practice.
Each job runs 📋 Plan → 🛒 Buy → 🔨 Build → 🔍 Inspect → ⭐ Done, the
budget can never soft-lock (sell back leftovers, extra trader trips, a
client loan), and game decisions are logged with benchmark tags but
never feed the FAST score estimate. Three jobs:

1. **🧱 Foundation** — measure the slab, count unit squares, area as
   rows × columns, square corners and parallel/perpendicular sides,
   buy blocks in packs, lay the rows.
2. **🏠 Brick Wall** — fill each row with fraction bricks (whole, 1/2,
   1/3, 1/4, 1/6, 1/8): unit fractions, equivalence by saw cut
   (1/2 = 2/4 = 4/8), comparing 1/3 vs 1/6 in the gap, counting unit
   pieces past one whole row (5/4), order slips in word form, and a
   tape measure that is a number line. Never adding unlike denominators.
3. **🚧 Fence & Gate** — walk the boundary with a tape (perimeter as
   walking), subtract the gate, unknown gate width, multiples for
   bundle sizes; the trickier second house has an L-shaped yard with
   one unlabeled side to derive from opposite sides.

Every Buy phase goes to the trader: choose packs, compare prices,
estimate by rounding to the nearest 10, then **check the receipt** —
about 40% of receipts are overcharged (wrong multiplication, a price
that doesn't match the shelf tag, or extra items). Tap the wrong line
and enter what it should cost to earn the Sharp Eye star; paying blind
keeps the overcharge. Stars per job: finished / within budget /
Sharp Eye. Finishing the house unlocks a second house with trickier
numbers. Progress autosaves after every decision and deep-links as
`?view=builder&job=wall`.

## 🎓 FAST PM3 Practice (Florida end-of-year style)

Florida's end-of-year Grade 3 Mathematics test is the **FAST PM3**
(Florida Assessment of Student Thinking; "Star" assessments are the K–2
FAST tests). It is computer-adaptive, 35–40 items in up to 100 minutes,
no calculator and no reference sheet in Grade 3, with blank scratch
paper provided. Four reporting categories each make up 23–29% of the
test, covering 34 B.E.S.T. benchmarks. This app mirrors that design:

- **🍕 FAST Fractions Practice (15 items)** — the Fractional Reasoning
  slice: all five fraction benchmarks, weighted toward unit fractions
  and plot/order/compare (MA.3.FR.1.1 and 2.1). Denominators stay inside
  the benchmark limit (2, 3, 4, 5, 6, 8, 10, 12); comparisons use the
  same numerator or the same denominator; equivalence is identified
  with models and number lines at or below one whole (not generated).
  This mode reports a practice score only — a fractions-only test
  cannot estimate a FAST scale score or level.
- **🎓 FAST PM3 Full Mock (36 items)** — 9 items from each reporting
  category, one sitting with a 100-minute countdown, pause/resume if
  life interrupts. All 34 benchmarks are reachable, and item types
  rotate across attempts (least-seen first) so coverage builds over
  time instead of repeating the same templates.
- **🎯 Benchmark Drills (5 items)** — one benchmark at a time, untimed,
  from the parent view (weakest benchmarks first, based on saved
  item-level history) or the drill picker. Missed benchmarks in any
  report link straight to a drill.

The variant bank has **100+ item types** across all benchmarks, in
authentic FAST formats at roughly the released form's mix (~40%
multiple choice, ~27% typed equation-editor entry, ~12% select-all,
plus embedded dropdown sentences, hot-text selection, matching grids,
True/False tables, fraction-model building and shading, number-line
plotting, ordering, grid drawing, and two-part items worth 2 points
with partial credit). Graphics require reading: scaled bar-graph axes
with no values printed on bars, measuring tools with sparse labels,
same-size wholes. Content respects the benchmark clarifications — no
missing rectangle sides, no eighth-cup readings, no measurement
conversions, elapsed time within a.m./p.m., factors within 12.

**The exam is computer-adaptive, like the real FAST.** Difficulty tiers
span the scale (anchors 168–216), so the engine keeps moving at every
level: a student around 206 gets tier-4 items, streaks push to the
hardest tier-5 variants (inverse, two-step, exact-set, scaled
displays), misses ease off. Every item must be answered to move on;
flag questions 🚩 and go back to change answers.

**Results are a FAST-style practice report**: estimated scale score
with a likely range (uncertainty is shown, not hidden), achievement
level, estimated percentile, per-category dot + likely range, progress
across attempts, and an item-by-item benchmark table — printable.
Calibration is deliberately conservative: Level 5 must be earned with
sustained success on the hardest items; a strong run on tier-4 items
estimates Level 4, not 5. It is still a practice-tracking estimate
from generated items, **not** an official FAST score, and no practice
tool can guarantee a real-test level — but the estimate now means
something defensible. An explained review of every item follows, with
drill and mission links for missed skills.

## 📚 FAST ELA Reading PM3 Practice

Florida's Grade 3 reading test is **FAST ELA Reading**: computer-adaptive
**between passage sets** (not item by item like Math), 36–40 items in
90 minutes at PM1/PM2 and 120 minutes at PM3, 50/50 fiction and
informational texts of roughly 100–700 words. Three reporting
categories: Reading Prose and Poetry (25–35%), Reading Informational
Text (25–35%), and Reading Across Genres & Vocabulary (35–50%),
covering 13 B.E.S.T. benchmarks. Full research and build plan:
[`docs/FAST-Grade-3-Reading-Research.md`](docs/FAST-Grade-3-Reading-Research.md).

- **📖 FAST Reading Practice (18–20 items)** — two passage sets, one
  literary and one informational. Practice score only; a half test
  does not estimate a FAST level.
- **📚 FAST Reading PM3 Full Mock (38 items)** — four passage sets
  like the released form (a story, a poem with a story, an article
  with text features, and paired texts by two authors), one sitting
  with a 120-minute countdown, pause/resume. Category mix by
  construction: 10 / 11 / 17, inside the blueprint ranges, with
  extra weight on theme, character perspectives, figurative
  language, comparing two authors, and context clues. Every
  benchmark appears.
- **🎯 Reading Benchmark Drills (5 items)** — one ELA benchmark at a
  time from the parent view (weakest first) or the drill picker;
  each item carries its passage.
- **🗺️ Reading Quests (13 lessons)** — one interactive lesson per
  assessed benchmark, so coverage is 100% of the blueprint, grouped
  by the three reporting categories. Each quest is a trail: a secret
  strategy, three teach-and-check steps with mini-texts (character
  change, theme, perspectives, poem shapes; text features/structure,
  central idea, author's purpose, claim & evidence; figurative
  language, summarizing, comparing authors, roots/affixes, context
  clues), a trap warning naming the classic distractor, and a
  get-3-right mission drawn from the real exam bank for that
  benchmark. Finishing a quest earns stars and a ⭐ on the Reading
  map; progress is saved with everything else.

The bank has **16 original passage sets** (4 slots × difficulty tiers
2–5, tier = text complexity and explicitness following the
achievement-level descriptors) and **152 items** in the released
form's mix: about two-thirds multiple choice A–D, plus multiselect
"select two", table match, two-part evidence-based items (Part A
analysis, Part B evidence), and selectable hot-text evidence items.
No editing dropdowns — those are not part of FAST ELA Reading.
Scoring is **all-or-nothing 1 point per item**, including two-part
and multiselect, like the real test; the review still explains
partial success. Passages render with numbered paragraphs
(continuous across paired texts), numbered poem lines, headings,
captions, charts, timelines, and glossaries, beside the question on
wide screens.

**Adaptivity is at the passage-set level, like the real CAT**: finish
a set and the next set's tier follows your running estimate;
movement inside a set is free, but every item in a set must be
answered before the next set unlocks. Results use the same FAST-style
practice report with reading categories, level bands (Level 3 at
201, Level 4 at 213, Level 5 at 225), and an estimated percentile.
Calibration is conservative — Level 5 must be earned on tier-5 sets —
and it remains a practice estimate, not an official FAST score.

Note the deliberate split: the *lessons* still teach enrichment tricks
(butterfly cross-multiplying, simplifying, benchmark estimation)
because they build fraction sense — but those are beyond the Grade 3
benchmarks, so they do not appear in the exam.

- **Perfect score unlocks an animated gift** 🎁 — bonus stars, a confetti
  celebration, and a glowing, bouncing gift banner that lives on the
  dashboard (adventure map) from then on. Tap it for more confetti.

Sources used for the alignment (Florida Department of Education):
[FAST Mathematics Test Design Summary and Blueprint](https://www.fldoe.org/file/20102/TDS-FAST-Math.pdf),
[Grade 3 Mathematics B.E.S.T. benchmarks](https://www.fldoe.org/core/fileparse.php/7576/urlt/Grade-3.pdf),
the [Statewide Assessments Guide](https://www.fldoe.org/file/20102/K12SAG.pdf)
(item types and adaptivity), and the Spring 2024 released Grade 3
items and sample-item answer key via [flfast.org](https://flfast.org)
(item style and difficulty). This app is independent practice
material, not an official test; always also try the official FAST
sample items.

## Kid-friendly details

- Big touch targets, large rounded type, animated manipulatives
  (clickable pizza slices, hopping bunny, confetti, star bank).
- Progress (finished missions, stars, best quiz score) is saved in
  `localStorage` on the device.
- Every view is a deep link (`?view=lesson&lesson=3`,
  `?view=movie&movie=…`, `?view=exam&mode=full&q=12`), so browser
  Back/Forward move between views. URL state follows
  [use-state-in-url](https://github.com/AntonLapshin/use-state-in-url)
  (typed params, defaults omitted); since that package is a React
  hook and this app is vanilla, its framework-agnostic core is
  vendored as `url-state.js`.
- An ongoing test autosaves on every answer and question change
  (plus every few seconds and on tab hide/close). Leaving mid-test
  asks first; refreshing or coming Back resumes the exact question
  with answers, flags, adaptive state, and elapsed time intact.
- Optional generated sound effects (off by default, toggle top-right).
- Keyboard accessible (focus rings, Enter/Space on pizza slices),
  screen-reader announcements for feedback, and
  `prefers-reduced-motion` support.
- The exam stays inside the Grade 3 benchmark denominator set
  (2, 3, 4, 5, 6, 8, 10, 12); later *lessons* deliberately go more
  granular (up to 15) as enrichment so comparisons can't always be
  settled by eyeballing bar lengths.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell |
| `styles.css` | All styling and animation |
| `app.js` | Lessons, manipulatives, exam engine, and reports |
| `reading.js` | FAST Reading passage bank, blueprint assembly, reading scale |
| `reading-lessons.js` | 13 interactive reading lessons, one per benchmark |
| `movies.js` | Math Movies catalog (add a video = one entry) |
| `builder.js` / `builder.css` | Build-a-House game (canvas contracts, studio, training jobs, trader) |
| `url-state.js` | Deep-link URL state (vanilla adapter of use-state-in-url) |
| `videos/` | Movie `.mp4` files and posters |
| `docs/FAST-Grade-3-Reading-Research.md` | Reading research and build plan |
| `tests/quiz.test.js` | Node tests for the math quiz generator |
| `tests/reading.test.js` | Node tests for the reading bank and assembly |
| `tests/movies.test.js` | Math Movies catalog integrity (files exist, chapters sane) |
| `tests/url-state.test.js` | Deep-link param parsing, defaults, batch updates |
| `tests/builder.test.js` / `tests/canvas.test.js` | Build-a-House generators, trader, economy; canvas kernel, briefs, checker |

## Tests

```sh
node --test
```

The reading tests verify bank integrity (valid keys, distinct
choices, quoted vocabulary actually in the passage, word counts in
the 100–700 envelope), blueprint assembly over hundreds of mocks
(category mix, genre balance, benchmark coverage, format mix,
all-or-nothing scoring), adaptive simulation (simulated students
recover their level; a 211-level student estimates Level 3 with a
median raw score near the real 22/40), drills, and practice
assembly. The math tests run the generators over hundreds of seeds
and verify: the
fractions benchmark mix, authentic item formats, a checkable answer key
for every item in both modes **at every difficulty tier**, Grade 3
denominator limits (including distractors), equivalence items staying
at or below one whole, the full mock's 9-items-per-category blueprint,
the adaptive engine's steering, and the scale-score/level/percentile
estimates — plus the lesson question rules (e.g. the unit-fraction
winner really is the one with the smaller denominator).
