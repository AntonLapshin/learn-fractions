# 🍕 Fraction Adventure

A colorful, interactive web app that teaches fractions to a 3rd grader —
tap, shade, slide and hop your way through six missions, then take an
exam-style quiz with fresh random questions every time.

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

Extra practice weight is deliberately given to **unit fractions, comparing,
and plotting on a number line** — the skills that are hardest (and most
tested) at this age.

## 🎓 Exam Quiz

- 10 questions generated at random each run, weighted toward unit fractions,
  number-line plotting and comparing, plus shaded parts, equivalence,
  the 1/2 benchmark, wholes and word problems.
- Exam simulation: no hints or feedback while working, a timer, free
  navigation (question dots, back/next, change answers), and a warning
  before handing in with blanks.
- Results screen: score, stars, time, best score, a full review with a
  kid-friendly explanation for every question, and one-tap links back to
  the missions that practice any missed skill.

## Kid-friendly details

- Big touch targets, large rounded type, animated manipulatives
  (clickable pizza slices, hopping bunny, confetti, star bank).
- Progress (finished missions, stars, best quiz score) is saved in
  `localStorage` on the device.
- Optional generated sound effects (off by default, toggle top-right).
- Keyboard accessible (focus rings, Enter/Space on pizza slices),
  screen-reader announcements for feedback, and
  `prefers-reduced-motion` support.
- Denominators stay within the 3rd-grade set: 2, 3, 4, 6, 8
  (plus 5 and 10 in a few comparison questions).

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

The tests run the quiz generator over hundreds of seeds and verify every
question: distinct choices (no distractor secretly equal to the answer),
a correct answer key, and skill-specific rules (e.g. the unit-fraction
winner really is the one with the smaller denominator).
