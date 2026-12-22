# 🍕 Fraction Adventure

A colorful, interactive web app that teaches fractions to a 3rd grader —
tap, shade, slide and hop your way through ten missions, then take an
FAST PM3-style practice exams with fresh random questions every time.

No build step, no dependencies, no accounts. It works offline.

## Run it

Open `index.html` in any browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## The adventure map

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

## 🎓 FAST PM3 Practice (Florida end-of-year style)

Florida's end-of-year Grade 3 Mathematics test is the **FAST PM3**
(Florida Assessment of Student Thinking; "Star" assessments are the K–2
FAST tests). It is computer-adaptive, 35–40 items in up to 100 minutes,
no calculator and no reference sheet in Grade 3, with blank scratch
paper provided. Four reporting categories each make up 23–29% of the
test; Fractional Reasoning covers benchmarks MA.3.FR.1.1, 1.2, 1.3,
2.1 and 2.2. Two practice modes mirror that design:

- **🍕 FAST Fractions Practice (15 items)** — the Fractional Reasoning
  slice, sampled across all five benchmarks (extra weight on plotting,
  ordering and comparing, MA.3.FR.2.1). Denominators stay inside the
  benchmark limit (2, 3, 4, 5, 6, 8, 10, 12); comparisons use the same
  numerator or the same denominator; equivalence is identified with
  models and number lines at or below one whole (not generated);
  fractions greater than one, mixed-number thinking, and standard /
  numeral-word / word forms all appear.
- **🎓 FAST PM3 Full Mock (36 items)** — 9 items from each reporting
  category (Number Sense and Additive Reasoning; Number Sense and
  Multiplicative Reasoning; Fractional Reasoning; Geometric Reasoning,
  Measurement, and Data), like the real blueprint proportions.

Both modes use authentic FAST mathematics item formats: multiple choice
(A–D), select-all multiselect, editing-task dropdowns, matching
(True/False table), equation-editor entry (type the fraction or number),
fraction-model shading, graphing (plot a point on a number line),
ordering, visual answer choices (arrays, graphs, shapes), and two- and
three-part items. Item style follows Florida's released Grade 3 items:
multi-step contexts, inverse problems ("adds the fraction to itself 7
times…"), translation between tables/graphs/models, points on separate
number lines, and distractors built from common misconceptions — like
answering the first step of a two-step problem.

**The exam is computer-adaptive, like the real FAST.** Each answer
updates an ability estimate and the next item is generated above it
(hard variants from tier 3 up), so a Level 3 student quickly reaches
the hardest variants instead of coasting — practice is deliberately a
little harder than the real thing. Item types also follow Florida's
sample test materials: unknown-letter algebra (`u × 12 = 24`, two-part:
expression to find u, then its value), inequality select-all
(`___ > 7,652`), even/odd explanation dropdowns, equivalent fraction
*models* select-all, scaled pictographs, ruler and clock reading,
area-and-perimeter together, and points/lines/segments/rays including
parallel, perpendicular and intersecting lines (MA.3.GR.1.1). As on the real
test, every item must be answered to move on; flag questions 🚩 and go
back to change answers (already-delivered items don't change).

**Results are a FAST-style practice report**, modeled on Florida's
Individual Student Report: estimated scale score with achievement-level
bands, estimated percentile, comparison with the Florida average,
per-category performance (dot + likely range, Below / At-Near / Above
the Standard, what it means and next steps), a progress chart and table
across saved attempts, and an item-by-item table (question #, benchmark
key, benchmark, points earned/possible) — printable via the Print
report button. The estimated score comes from this app's simple
adaptive model (Bayesian posterior with a prior, calibrated so an
on-level student answers about two-thirds correct, matching real FAST
raw rates — a 30/36 hard run estimates mid Level 4, not Level 5); it
is a practice-tracking estimate, **not** an official FAST score. An explained review of every item and one-tap links back to
the missions that practice missed fraction skills follow the report.

Note the deliberate split: the *lessons* still teach enrichment tricks
(butterfly cross-multiplying with denominators like 13 and 15,
simplifying, benchmark estimation) because they build fraction sense —
but those are beyond the Grade 3 benchmarks, so they no longer appear
in the exam.

- **Perfect score unlocks an animated gift** 🎁 — bonus stars, a confetti
  celebration, and a glowing, bouncing gift banner that lives on the
  dashboard (adventure map) from then on. Tap it for more confetti.

Sources used for the alignment (Florida Department of Education):
[FAST Mathematics Test Design Summary and Blueprint](https://www.fldoe.org/file/20102/TDS-FAST-Math.pdf),
[Grade 3 Mathematics B.E.S.T. benchmarks](https://www.fldoe.org/core/fileparse.php/7576/urlt/Grade-3.pdf),
the [Statewide Assessments Guide](https://www.fldoe.org/file/20102/K12SAG.pdf)
(item types), and the
[Spring 2024 Released Test Items](https://flfast.org/content/contentresources/en/2024%20Test%20Release%20Support%20Document%20Practice%20Test%20Math%20Grade%203.pdf)
and the [Grade 3 Sample Test Materials Answer Key](https://flfast.org/content/contentresources/en/FAST_3M_Answer-Key_PBT.pdf)
(item style and difficulty). This app is independent practice material,
not an official test; always also try the official FAST sample items.

## Kid-friendly details

- Big touch targets, large rounded type, animated manipulatives
  (clickable pizza slices, hopping bunny, confetti, star bank).
- Progress (finished missions, stars, best quiz score) is saved in
  `localStorage` on the device.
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
| `app.js` | Lessons, manipulatives, and the quiz generator |
| `tests/quiz.test.js` | Node tests for the quiz generator |

## Tests

```sh
node --test
```

The tests run the generators over hundreds of seeds and verify: the
fractions benchmark mix, authentic item formats, a checkable answer key
for every item in both modes **at every difficulty tier**, Grade 3
denominator limits (including distractors), equivalence items staying
at or below one whole, the full mock's 9-items-per-category blueprint,
the adaptive engine's steering, and the scale-score/level/percentile
estimates — plus the lesson question rules (e.g. the unit-fraction
winner really is the one with the smaller denominator).
