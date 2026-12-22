"use strict";
/* Fraction Adventure — interactive fractions for 3rd grade.
   Vanilla JS, no build step, works from file:// or any static host.
   Pure quiz-generation helpers are exported for Node tests (see tests/). */

/* ---------------- pure helpers ---------------- */
const DENOMS = [2, 3, 4, 6, 8];
const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
const simplify = (n, d) => { const g = gcd(Math.abs(n), Math.abs(d)) || 1; return [n / g, d / g]; };
const fracValue = (n, d) => n / d;
const sameValue = (a, b) => Math.abs(fracValue(a[0], a[1]) - fracValue(b[0], b[1])) < 1e-9;

function makeRng(seed) { // mulberry32 — deterministic when a seed is given (tests)
  let t = (seed >>> 0) || 1;
  return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* Build 4 fraction choices around the correct [n, d]; distractors must have
   different values (so 2/4 never sits next to a correct 1/2). */
function fractionChoices(rng, correct, candidates) {
  const seen = [correct];
  // FAST items keep every denominator (including distractors) inside the
  // Grade 3 set; enrichment lesson questions may roam wider.
  const usable = FAST_DENOMS.includes(correct[1])
    ? candidates.filter((c) => FAST_DENOMS.includes(c[1])) : candidates;
  const pool = shuffle(rng, usable.filter((c) => c[0] >= 0 && c[1] > 0 && !seen.some((s) => sameValue(s, c))));
  const distractors = [];
  for (const c of pool) {
    if (distractors.length >= 3) break;
    if (!distractors.some((x) => sameValue(x, c))) distractors.push(c);
  }
  let guard = 0;
  while (distractors.length < 3 && guard++ < 200) {
    const d = pick(rng, DENOMS.concat([5, 10]));
    const c = [randInt(rng, 0, d), d];
    if (!sameValue(c, correct) && !distractors.some((x) => sameValue(x, c))) distractors.push(c);
  }
  const choices = shuffle(rng, [correct, ...distractors]);
  return { choices, answerIndex: choices.findIndex((c) => sameValue(c, correct)) };
}

const F = (n, d) => `${n}/${d}`; // plain-text fraction, for prompts/explanations

/* One quiz question. `visual` describes what to draw; `choices` are [n,d]
   pairs for fraction answers or plain strings for sign/whole answers. */
function makeQuestion(rng, type) {
  switch (type) {
    case "shaded": {
      const d = pick(rng, DENOMS.concat([5, 10])); const n = randInt(rng, 1, d - 1);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[d - n, d], [n, d + 1], [n + 1, d], [d, n], [n, n + d]]);
      return { type, skill: "Parts of a whole", visual: { kind: pick(rng, ["pizza", "bar"]), n, d },
        prompt: "What fraction is shaded?", choices, answerIndex,
        why: `${n} of the ${d} equal parts are shaded, so the fraction is ${F(n, d)}. The bottom number counts ALL the equal parts.` };
    }
    case "unitCompare": {
      const [a, b] = shuffle(rng, DENOMS.concat([5, 10, 12])).slice(0, 2);
      const correct = a < b ? [1, a] : [1, b];
      const { choices, answerIndex } = fractionChoices(rng, correct, [[1, a], [1, b], [1, a + b], [2, Math.max(a, b)]]);
      return { type, skill: "Unit fractions", visual: { kind: "twoBars", a: [1, a], b: [1, b] },
        prompt: "Which fraction is bigger?", choices, answerIndex,
        why: `Both are ONE piece. Cutting a whole into ${Math.min(a, b)} pieces makes bigger pieces than cutting it into ${Math.max(a, b)}, so ${F(...correct)} is bigger. Bigger bottom number = smaller piece!` };
    }
    case "numberLine": {
      const d = pick(rng, DENOMS.concat([5, 10])); const n = randInt(rng, 1, d - 1);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[n + 1, d], [n - 1, d], [d - n, d], [n, d + 1], [1, d]]);
      return { type, skill: "Number line", visual: { kind: "numberLine", n, d },
        prompt: "Which fraction is the bunny standing on?", choices, answerIndex,
        why: `The line from 0 to 1 is split into ${d} equal jumps. The bunny made ${n} jumps, so it is at ${F(n, d)}.` };
    }
    case "compare": {
      let a, b, rule;
      if (rng() < 0.5) { // same denominator (d >= 3 so two different numerators fit)
        const d = pick(rng, [3, 4, 5, 6, 8, 10]);
        const n1 = randInt(rng, 1, d - 1); let n2 = randInt(rng, 1, d - 1);
        if (n2 === n1) n2 = n1 === d - 1 ? n1 - 1 : n1 + 1;
        a = [n1, d]; b = [n2, d];
        rule = `Same-size pieces (both cut into ${d}), so more pieces wins: ${Math.max(n1, n2)} pieces beats ${Math.min(n1, n2)}.`;
      } else { // same numerator
        const n = randInt(rng, 2, 5);
        const [d1, d2] = shuffle(rng, [4, 5, 6, 7, 8, 9, 10, 12].filter((x) => x > n)).slice(0, 2);
        a = [n, d1]; b = [n, d2];
        rule = `Same number of pieces (${n}), so bigger pieces win. Pieces cut into ${Math.min(d1, d2)} are bigger than pieces cut into ${Math.max(d1, d2)}.`;
      }
      const sign = fracValue(...a) > fracValue(...b) ? ">" : "<";
      const choices = shuffle(rng, [">", "<", "="]);
      return { type, skill: "Comparing fractions", visual: { kind: "twoBars", a, b },
        prompt: `Which sign makes it true?  ${F(...a)}  ___  ${F(...b)}`, choices,
        answerIndex: choices.indexOf(sign), why: `${F(...a)} ${sign} ${F(...b)}. ${rule}` };
    }
    case "benchmark": {
      const d = pick(rng, [4, 6, 8, 10]);
      const above = randInt(rng, Math.floor(d / 2) + 1, d - 1);
      const below = randInt(rng, 1, Math.ceil(d / 2) - 1);
      const correct = [above, d];
      const { choices, answerIndex } = fractionChoices(rng, correct,
        [[below, d], [1, d], [below, d + 2], [1, 2]]);
      return { type, skill: "Comparing to 1/2", visual: null,
        prompt: "Which fraction is MORE than 1/2?", choices, answerIndex,
        why: `Half of ${d} pieces is ${d / 2} pieces. ${above} pieces is more than half, so ${F(above, d)} > 1/2.` };
    }
    case "equivalent": {
      const base = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [5, 6]]);
      const k = pick(rng, [2, 3, 4]);
      const correct = [base[0] * k, base[1] * k];
      const { choices, answerIndex } = fractionChoices(rng, correct,
        [[base[0] + 1, base[1] + 1], [base[0] * k, base[1] + k], [base[0] + k, base[1] * k], [correct[0] + 1, correct[1]]]);
      return { type, skill: "Equivalent fractions", visual: { kind: "twoBars", a: base, b: null },
        prompt: `Which fraction is EQUAL to ${F(...base)}?`, choices, answerIndex,
        why: `Multiply the top AND bottom of ${F(...base)} by ${k}: ${F(...correct)}. Same amount, just cut into smaller pieces.` };
    }
    case "whole": {
      if (rng() < 0.5) {
        const d = pick(rng, DENOMS);
        const choices = shuffle(rng, ["1", F(1, d), d > 2 ? F(d - 1, d) : F(3, 4), "0"]);
        return { type, skill: "Fractions and wholes", visual: { kind: "bar", n: d, d },
          prompt: `What is ${F(d, d)} equal to?`, choices, answerIndex: choices.indexOf("1"),
          why: `All ${d} of the ${d} parts are there — that is one whole, so ${F(d, d)} = 1.` };
      }
      const w = randInt(rng, 2, 5);
      const choices = shuffle(rng, [F(w, 1), F(1, w), F(w, w), String(w + 1)]);
      return { type, skill: "Fractions and wholes", visual: null,
        prompt: `Which fraction is equal to the whole number ${w}?`, choices, answerIndex: choices.indexOf(F(w, 1)),
        why: `${w} wholes can be written as ${F(w, 1)} — ${w} pieces, and each piece is one whole.` };
    }
    case "word": {
      if (rng() < 0.5) {
        const d = pick(rng, [3, 4, 5, 6, 8, 10]);
        const { choices, answerIndex } = fractionChoices(rng, [1, d], [[d, 1], [1, d - 1], [d - 1, d], [2, d]]);
        return { type, skill: "Word problems", visual: { kind: "pizza", n: 1, d },
          prompt: `${d} friends share one pizza equally. What fraction of the pizza does each friend get?`,
          choices, answerIndex,
          why: `One pizza cut into ${d} equal slices — each friend gets one slice: ${F(1, d)}.` };
      }
      const d = pick(rng, [4, 5, 6, 8, 10, 12]); const eaten = randInt(rng, 1, d - 1); const left = d - eaten;
      const { choices, answerIndex } = fractionChoices(rng, [left, d], [[eaten, d], [left, d - eaten], [1, d], [left + 1, d]]);
      return { type, skill: "Word problems", visual: { kind: "bar", n: left, d },
        prompt: `A chocolate bar has ${d} equal pieces. You eat ${eaten}. What fraction is LEFT?`,
        choices, answerIndex,
        why: `${d} − ${eaten} = ${left} pieces left out of ${d}, so ${F(left, d)} is left.` };
    }
    case "missingPiece": {
      // (a-1)/a vs (b-1)/b — the "missing piece" trick: whoever is missing
      // the smaller piece is closer to 1, so bigger.
      const [a, b] = shuffle(rng, [4, 5, 6, 7, 8, 9, 10, 12]).slice(0, 2);
      const correct = a > b ? [a - 1, a] : [b - 1, b];
      const { choices, answerIndex } = fractionChoices(rng, correct,
        [[a - 1, a], [b - 1, b], [1, Math.min(a, b)], [Math.min(a, b) - 2, Math.min(a, b)]]);
      return { type, skill: "Missing-piece trick", visual: { kind: "twoBars", a: [a - 1, a], b: [b - 1, b] },
        prompt: "Which fraction is bigger? (Trick: look at the MISSING piece!)", choices, answerIndex,
        meta: { a, b },
        why: `${F(a - 1, a)} is missing 1/${a} and ${F(b - 1, b)} is missing 1/${b}. The smaller missing piece is 1/${Math.max(a, b)}, so ${F(...correct)} is closer to 1 — and bigger.` };
    }
    case "crossCompare": {
      // Granular fractions whose bars look almost identical (e.g. 2/13 vs
      // 3/15): eyes can't tell, the butterfly (cross-multiply) trick can.
      let a = null, b = null, guard = 0;
      while (guard++ < 500) {
        const d1 = randInt(rng, 7, 15), d2 = randInt(rng, 7, 15);
        if (d1 === d2) continue;
        const n1 = randInt(rng, 1, Math.floor(d1 * 0.7));
        const n2 = randInt(rng, 1, Math.floor(d2 * 0.7));
        if (n1 === n2) continue;
        const diff = Math.abs(n1 / d1 - n2 / d2);
        if (diff < 0.015 || diff > 0.13) continue;
        a = [n1, d1]; b = [n2, d2]; break;
      }
      if (!a) { a = [2, 13]; b = [3, 15]; }
      const left = a[0] * b[1], right = b[0] * a[1];
      const sign = left > right ? ">" : "<";
      const choices = shuffle(rng, [">", "<", "="]);
      return { type, skill: "Butterfly trick", visual: { kind: "twoBars", a, b },
        prompt: `Too close to tell by looking! Use the butterfly trick:  ${F(...a)}  ___  ${F(...b)}`,
        choices, answerIndex: choices.indexOf(sign), meta: { a, b, left, right },
        why: `Cross-multiply: ${a[0]} × ${b[1]} = ${left} and ${b[0]} × ${a[1]} = ${right}. ${Math.max(left, right)} beats ${Math.min(left, right)}, so ${F(...a)} ${sign} ${F(...b)}.` };
    }
    case "simplify": {
      const base = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [1, 6], [5, 6]]);
      const k = pick(rng, [2, 3, 4]);
      const big = [base[0] * k, base[1] * k];
      const { choices, answerIndex } = fractionChoices(rng, base,
        [[big[0] - 1, big[1] - 1], [base[0], big[1]], [big[0], base[1]], [base[0] + 1, base[1] + 1]]);
      return { type, skill: "Simplifying", visual: { kind: "twoBars", a: big, b: null },
        prompt: `Simplify ${F(...big)} — write it with the smallest numbers you can.`,
        choices, answerIndex, meta: { big, base },
        why: `Divide the top AND bottom of ${F(...big)} by ${k}: ${big[0]} ÷ ${k} = ${base[0]} and ${big[1]} ÷ ${k} = ${base[1]}, so ${F(...big)} = ${F(...base)}.` };
    }
    case "fractionOfSet": {
      const d = pick(rng, [2, 3, 4, 6]);
      const group = pick(rng, [2, 3, 4]);
      const total = d * group;
      const n = randInt(rng, 1, d - 1);
      const answer = n * group;
      const distractors = [...new Set([group, total - answer, answer + group, n + group, total, answer + 1, Math.max(1, answer - 1)])]
        .filter((x) => x !== answer && x > 0).slice(0, 3);
      const choices = shuffle(rng, [answer, ...distractors]).map(String);
      return { type, skill: "Fraction of a group", visual: { kind: "counters", total, highlighted: total },
        prompt: `What is ${F(n, d)} of ${total} stars?`,
        choices, answerIndex: choices.indexOf(String(answer)), meta: { n, d, total, answer },
        why: `Split ${total} stars into ${d} equal groups: ${total} ÷ ${d} = ${group} in each group. Take ${n} group${n === 1 ? "" : "s"}: ${n} × ${group} = ${answer}.` };
    }
    case "addFractions": {
      const d = pick(rng, [4, 5, 6, 8, 10, 12]);
      const a = randInt(rng, 1, d - 2);
      const b = randInt(rng, 1, d - a);
      const subtract = rng() < 0.4 && a + b > 2;
      const correct = subtract ? [a + b - b, d] : [a + b, d]; // a+b-b keeps the story simple below
      const { choices, answerIndex } = fractionChoices(rng, correct,
        [[correct[0] + 1, d], [correct[0] - 1, d], [correct[0], d + d], [a, d]]);
      return { type, skill: "Adding fractions", visual: { kind: "twoBars", a: [a, d], b: [b, d] },
        prompt: subtract
          ? `You have ${F(a + b, d)} of a pizza and eat ${F(b, d)}. How much is left?`
          : `What is ${F(a, d)} + ${F(b, d)}?`,
        choices, answerIndex, meta: { a, b, d, subtract },
        why: subtract
          ? `Same-size pieces, so just subtract the tops: ${a + b} − ${b} = ${a} pieces of size 1/${d} left — ${F(a, d)}. The bottom number stays ${d}!`
          : `Same-size pieces, so just add the tops: ${a} + ${b} = ${a + b} pieces of size 1/${d} — ${F(a + b, d)}. The bottom number stays ${d}!` };
    }
    case "closest": {
      // Fraction sense: which one FEELS closest to a landmark (0, 1/2 or 1)?
      const target = pick(rng, [0, 0.5, 1]);
      const targetName = target === 0 ? "0" : target === 1 ? "1" : "1/2";
      let options = null, guard = 0;
      while (guard++ < 500) {
        const cand = shuffle(rng, [[1, 8], [1, 6], [1, 5], [1, 4], [1, 3], [2, 5], [3, 8], [5, 12],
          [4, 9], [5, 9], [7, 12], [5, 8], [3, 5], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8], [9, 10]]).slice(0, 4);
        const dists = cand.map((c) => Math.abs(c[0] / c[1] - target)).sort((x, y) => x - y);
        if (dists[1] - dists[0] < 0.04) continue; // winner must be clearly closest
        options = cand; break;
      }
      if (!options) options = [[1, 8], [1, 3], [3, 4], [7, 8]];
      const correct = options.reduce((best, c) =>
        Math.abs(c[0] / c[1] - target) < Math.abs(best[0] / best[1] - target) ? c : best);
      const choices = shuffle(rng, options);
      return { type, skill: "Fraction sense", visual: null,
        prompt: `Don't calculate — FEEL it! Which fraction is closest to ${targetName}?`,
        choices, answerIndex: choices.findIndex((c) => c === correct), meta: { target },
        why: `${F(...correct)} sits right next to ${targetName} on the number line — closer than the others. Picturing where a fraction lives is the fastest trick of all.` };
    }
    default: throw new Error(`unknown question type ${type}`);
  }
}

/* =====================================================================
   Florida FAST PM3-style exam (Grade 3 Mathematics)
   ---------------------------------------------------------------------
   Aligned to Florida's B.E.S.T. benchmarks and the FAST blueprint:
   - Fractional Reasoning is one of four reporting categories (23-29% of
     the 35-40 item PM3); the fractions practice below samples that
     category's five benchmarks: MA.3.FR.1.1, 1.2, 1.3, 2.1, 2.2.
   - Denominators are limited to 2, 3, 4, 5, 6, 8, 10, 12, per the
     benchmark clarifications. Comparisons use the same numerator or the
     same denominator; equivalence is identified with models/number lines
     (not generated); fractions greater than one and mixed numbers appear.
   - Item formats mirror FAST mathematics: multiple-choice (A-D),
     multiselect, editing-task dropdown, selectable hot text / matching,
     equation-editor entry, fraction-model shading, and graphing
     (plot a point on a number line), including two-part items.
   The enrichment tricks from the lessons (butterfly cross-multiplying
   with denominators like 13 and 15, simplifying, benchmark estimation)
   deliberately do NOT appear here: they are beyond the Grade 3
   benchmarks the PM3 assesses.
   ===================================================================== */
const FAST_DENOMS = [2, 3, 4, 5, 6, 8, 10, 12];
const NAMES = ["Maya", "Liam", "Sofia", "Noah", "Ava", "Lucas", "Mia", "Ethan", "Isabella", "James", "Harper", "Ben"];
const NUM_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const DENOM_WORDS = { 2: ["half", "halves"], 3: ["third", "thirds"], 4: ["fourth", "fourths"],
  5: ["fifth", "fifths"], 6: ["sixth", "sixths"], 8: ["eighth", "eighths"],
  10: ["tenth", "tenths"], 12: ["twelfth", "twelfths"] };
const commas = (x) => x.toLocaleString("en-US");

/* Generic A-D choices: correct + unique distractors, shuffled. */
function makeChoices(rng, correct, distractors) {
  const key = (c) => JSON.stringify(c);
  const seen = new Set([key(correct)]);
  const ds = [];
  for (const d of shuffle(rng, distractors)) {
    if (ds.length >= 3) break;
    if (!seen.has(key(d))) { seen.add(key(d)); ds.push(d); }
  }
  let guard = 0;
  while (ds.length < 3 && guard++ < 100) {
    const d = typeof correct === "number" ? correct + guard * (guard % 2 ? 1 : -1) : `${correct} (${guard})`;
    if (!seen.has(key(d))) { seen.add(key(d)); ds.push(d); }
  }
  const choices = shuffle(rng, [correct, ...ds]);
  return { choices, answerIndex: choices.findIndex((c) => key(c) === key(correct)) };
}
const fastQ = (o) => Object.assign(
  { format: "mc", category: "Fractional Reasoning", visual: null }, o);

/* One FAST-style Fractional Reasoning item. */
function makeFastFractionQuestion(rng, type) {
  const name = pick(rng, NAMES);
  switch (type) {
    case "unitModel": { // MA.3.FR.1.1
      const d = pick(rng, FAST_DENOMS);
      const { choices, answerIndex } = fractionChoices(rng, [1, d],
        [[d, 1], [1, d - 1 > 1 ? d - 1 : d + 1], [d - 1, d], [2, d]]);
      return fastQ({ type, benchmark: "MA.3.FR.1.1", skill: "Unit fractions",
        visual: { kind: pick(rng, ["pizza", "bar"]), n: 1, d },
        prompt: `A whole is divided into ${d} equal parts. One part is shaded. What fraction of the whole is shaded?`,
        choices, answerIndex,
        why: `One part out of ${d} equal parts is the unit fraction 1/${d}.` });
    }
    case "unitSet": { // MA.3.FR.1.1, part of a set
      const d = pick(rng, FAST_DENOMS);
      const things = pick(rng, ["trees", "stickers", "marbles", "books", "crayons"]);
      const { choices, answerIndex } = fractionChoices(rng, [1, d],
        [[d, 1], [d - 1, d], [1, d + 2], [2, d]]);
      return fastQ({ type, benchmark: "MA.3.FR.1.1", skill: "Unit fractions",
        visual: { kind: "counters", total: d, highlighted: 1 },
        prompt: `${name} has ${d} ${things}. One of the ${things} is red. What fraction of the ${things} is red?`,
        choices, answerIndex,
        why: `1 out of ${d} equal parts of the set is 1/${d}.` });
    }
    case "fractionModel": { // MA.3.FR.1.2, fraction model item
      const d = pick(rng, FAST_DENOMS);
      const n = randInt(rng, 1, d - 1);
      return fastQ({ type, format: "model", benchmark: "MA.3.FR.1.2", skill: "Representing fractions",
        prompt: `Shade the model to show ${F(n, d)}. Click parts of the bar to shade them.`,
        model: { d, answer: n }, meta: { n, d },
        why: `${F(n, d)} means ${n} of the ${d} equal parts are shaded.` });
    }
    case "unitSum": { // MA.3.FR.1.2, m/n as m copies of 1/n (incl. > 1)
      const d = pick(rng, FAST_DENOMS);
      const m = randInt(rng, 3, 9);
      const expr = Array.from({ length: Math.min(m, 5) }, () => F(1, d)).join(" + ") + (m > 5 ? " + …" : "");
      const { choices, answerIndex } = fractionChoices(rng, [m, d],
        [[d, m], [m, m + d], [m - 1, d], [1, d]]);
      return fastQ({ type, benchmark: "MA.3.FR.1.2", skill: "Fractions as unit-fraction sums",
        prompt: `${name} adds the unit fraction 1/${d} to itself ${m} times: ${expr}. What fraction does ${name} get?`,
        choices, answerIndex, meta: { m, d },
        why: `${m} copies of 1/${d} make ${F(m, d)}${m > d ? `, which is greater than 1 whole` : ""}.` });
    }
    case "unitSumEntry": { // MA.3.FR.1.2, equation-editor entry
      const d = pick(rng, [2, 3, 4, 5, 6, 8]);
      const m = randInt(rng, d + 1, d + 4);
      return fastQ({ type, format: "entry", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
        prompt: `${name} walks 1/${d} mile each lap around a track. ${name} walks ${m} laps. Enter the total distance, in miles, as a fraction.`,
        entry: { kind: "fraction", answer: [m, d] }, meta: { m, d },
        why: `${m} laps of 1/${d} mile is ${m} copies of 1/${d}, which is ${F(m, d)} miles.` });
    }
    case "wordForm": { // MA.3.FR.1.3
      const d = pick(rng, FAST_DENOMS);
      const n = randInt(rng, 2, 9);
      const word = `${NUM_WORDS[n]}-${DENOM_WORDS[d][1]}`;
      const wrongDenom = pick(rng, FAST_DENOMS.filter((x) => x !== d));
      const { choices, answerIndex } = makeChoices(rng, word, [
        `${NUM_WORDS[n]}-${DENOM_WORDS[wrongDenom][1]}`,
        `${DENOM_WORDS[d][1]}-${NUM_WORDS[n]}`,
        `${NUM_WORDS[Math.max(1, n - 1)]}-${DENOM_WORDS[d][1]}`,
        `${NUM_WORDS[n]}-${DENOM_WORDS[d][0]}`]);
      return fastQ({ type, benchmark: "MA.3.FR.1.3", skill: "Fraction word form",
        prompt: `How is the fraction ${F(n, d)} written in word form?`,
        choices, answerIndex, meta: { n, d },
        why: `${F(n, d)} is read as “${word}”: the numerator says how many, the denominator names the size of the parts.` });
    }
    case "numeralWord": { // MA.3.FR.1.3, editing-task dropdown
      const d = pick(rng, FAST_DENOMS);
      const n = randInt(rng, 2, 9);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[d, n], [n, d === 12 ? 10 : d + 2], [n + 1, d], [1, d]]);
      return fastQ({ type, format: "dropdown", benchmark: "MA.3.FR.1.3", skill: "Fraction word form",
        prompt: `Select the fraction that is equal to ${n} ${DENOM_WORDS[d][1]}.`,
        choices, answerIndex, meta: { n, d },
        why: `${n} ${DENOM_WORDS[d][1]} means ${n} parts of size 1/${d}, written ${F(n, d)}.` });
    }
    case "compareSameDenominator": { // MA.3.FR.2.1
      const d = pick(rng, FAST_DENOMS);
      let a = randInt(rng, 1, d + 3), b = randInt(rng, 1, d + 3);
      if (a === b) b = a + 1;
      const bigger = Math.max(a, b), smaller = Math.min(a, b);
      const correct = `${F(bigger, d)} > ${F(smaller, d)}`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        `${F(smaller, d)} > ${F(bigger, d)}`,
        `${F(bigger, d)} < ${F(smaller, d)}`,
        `${F(bigger, d)} = ${F(smaller, d)}`]);
      return fastQ({ type, benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        visual: { kind: "twoBars", a: [Math.min(a, d), d], b: [Math.min(b, d), d] },
        prompt: `Which comparison is true?`,
        choices, answerIndex, meta: { a, b, d },
        why: `Both fractions use the same-size parts (1/${d}). ${bigger} parts is more than ${smaller} parts, so ${correct}.` });
    }
    case "compareSameNumerator": { // MA.3.FR.2.1, editing-task dropdown
      const n = randInt(rng, 2, 6);
      const [d1, d2] = shuffle(rng, FAST_DENOMS.filter((x) => x > 2)).slice(0, 2);
      const sign = n / d1 > n / d2 ? ">" : "<";
      const choices = shuffle(rng, [">", "<", "="]);
      return fastQ({ type, format: "dropdown", benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        prompt: `Select the symbol that makes the comparison true: ${F(n, d1)} ___ ${F(n, d2)}`,
        choices, answerIndex: choices.indexOf(sign), meta: { n, d1, d2 },
        why: `Both fractions have ${n} parts. Parts of size 1/${Math.min(d1, d2)} are larger than parts of size 1/${Math.max(d1, d2)}, so ${F(n, d1)} ${sign} ${F(n, d2)}.` });
    }
    case "plotFraction": { // MA.3.FR.2.1, graphing item
      const d = pick(rng, [2, 3, 4, 5, 6, 8]);
      const n = randInt(rng, 1, 2 * d - 1);
      return fastQ({ type, format: "plot", benchmark: "MA.3.FR.2.1", skill: "Fractions on a number line",
        prompt: `Click the point on the number line that shows ${F(n, d)}.`,
        plot: { d, max: 2, answer: n }, meta: { n, d },
        why: `Each whole is divided into ${d} equal parts. Counting ${n} parts of size 1/${d} from 0 lands on ${F(n, d)}.` });
    }
    case "orderFractions": { // MA.3.FR.2.1, ordering (drag-and-drop style)
      const d = pick(rng, FAST_DENOMS);
      const nums = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== d)).slice(0, 4);
      const tiles = nums.map((n) => [n, d]);
      const answer = tiles.map((t, i) => i).sort((i, j) => tiles[i][0] - tiles[j][0]);
      return fastQ({ type, format: "order", benchmark: "MA.3.FR.2.1", skill: "Ordering fractions",
        prompt: `Click the fractions in order from least to greatest.`,
        choices: tiles, answerIndices: answer, meta: { d },
        why: `All four fractions use parts of size 1/${d}, so order them by numerator: ${answer.map((i) => F(...tiles[i])).join(", ")}.` });
    }
    case "equivalentModel": { // MA.3.FR.2.2 (identify, with model; <= 1)
      const base = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [1, 6], [5, 6]]);
      const ks = [2, 3, 4].filter((k) => FAST_DENOMS.includes(base[1] * k));
      const k = pick(rng, ks.length ? ks : [2]);
      const correct = [base[0] * k, base[1] * k];
      const { choices, answerIndex } = fractionChoices(rng, correct,
        [[base[0] + 1, base[1] + 1], [correct[0] + 1, correct[1]], [base[0], correct[1]], [1, correct[1]]]);
      return fastQ({ type, benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
        visual: { kind: "twoBars", a: base, b: null },
        prompt: `The model shows ${F(...base)}. Which fraction is equivalent to ${F(...base)}?`,
        choices, answerIndex, meta: { base, correct },
        why: `${F(...correct)} covers the same amount of the whole as ${F(...base)} on the model, so they are equivalent.` });
    }
    case "equivalentMulti": { // MA.3.FR.2.2, multiselect
      const base = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4]]);
      const equivalents = [2, 3, 4].filter((k) => FAST_DENOMS.includes(base[1] * k))
        .map((k) => [base[0] * k, base[1] * k]);
      const correctPair = shuffle(rng, equivalents).slice(0, 2);
      const distractors = [[base[0] + 1, base[1]], [1, base[1]], [base[0], base[1] + 2],
        [base[0] + 1, base[1] + 2], [2, base[1] + 4]]
        .filter((c) => !sameValue(c, base) && c[0] <= c[1] && FAST_DENOMS.includes(c[1]));
      const options = shuffle(rng, [...correctPair, ...distractors.slice(0, 3)]);
      return fastQ({ type, format: "multi", benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
        prompt: `Select TWO fractions that are equivalent to ${F(...base)}.`,
        choices: options,
        answerIndices: options.map((c, i) => (sameValue(c, base) ? i : -1)).filter((i) => i >= 0),
        meta: { base },
        why: `${correctPair.map((c) => F(...c)).join(" and ")} name the same amount as ${F(...base)}; the others land at different points on a number line.` });
    }
    case "equivalentTwoPart": { // MA.3.FR.2.2, two-part item
      const base = pick(rng, [[1, 2], [2, 3], [3, 4], [2, 5], [5, 6]]);
      const ks = [2, 3].filter((k) => FAST_DENOMS.includes(base[1] * k));
      const k = pick(rng, ks.length ? ks : [2]);
      const correct = [base[0] * k, base[1] * k];
      const partA = fractionChoices(rng, correct,
        [[base[0] + 1, base[1] + 1], [correct[0] + 1, correct[1]], [base[0], correct[1]]]);
      const explain = `Both fractions are at the same point on a number line.`;
      const partB = makeChoices(rng, explain, [
        `Both fractions have the same numerator.`,
        `Both fractions have the same denominator.`,
        `The second fraction is greater because its numbers are greater.`]);
      return fastQ({ type, format: "twoPart", benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
        visual: { kind: "twoBars", a: base, b: correct },
        prompt: `Use the models to answer Part A and Part B.`,
        parts: [
          { prompt: `Part A: Which fraction is equivalent to ${F(...base)}?`,
            choices: partA.choices, answerIndex: partA.answerIndex },
          { prompt: `Part B: Which statement best explains why the fractions are equivalent?`,
            choices: partB.choices, answerIndex: partB.answerIndex },
        ],
        meta: { base, correct },
        why: `${F(...correct)} and ${F(...base)} cover the same amount and sit at the same point on a number line.` });
    }
    case "trueStatements": { // MA.3.FR.1.2, matching item
      const d = pick(rng, [3, 4, 5, 6, 8]);
      const n = randInt(rng, d + 1, d + 3);
      const rows = shuffle(rng, [
        { label: `${F(n, d)} is greater than 1.`, answer: true },
        { label: `${F(n, d)} is ${n} copies of the unit fraction 1/${d}.`, answer: true },
        { label: `${F(n, d)} is less than 1.`, answer: false },
        { label: `${F(n, d)} is equal to ${F(d, n)}.`, answer: false },
      ]);
      return fastQ({ type, format: "matching", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
        prompt: `${name} writes the fraction ${F(n, d)}. For each statement, select True or False.`,
        rows, meta: { n, d },
        why: `${F(n, d)} is ${n} copies of 1/${d}. Since ${n} parts of size 1/${d} is more than the ${d} parts that make 1 whole, ${F(n, d)} is greater than 1.` });
    }
    default: throw new Error(`unknown FAST fraction type ${type}`);
  }
}

/* 15-item Fractional Reasoning practice: benchmark mix 1.1 x2, 1.2 x4,
   1.3 x2, 2.1 x4 (Emma's weakest area gets the most weight), 2.2 x3. */
const FAST_FRACTION_PLAN = ["unitModel", "unitSet", "fractionModel",
  "unitSum", "unitSumEntry", "trueStatements",
  "wordForm", "numeralWord",
  "compareSameDenominator", "compareSameNumerator", "plotFraction", "orderFractions",
  "equivalentModel", "equivalentMulti", "equivalentTwoPart"];
const QUIZ_PLAN = FAST_FRACTION_PLAN;
function generateQuiz(rng) {
  return shuffle(rng, FAST_FRACTION_PLAN).map((t) => makeFastFractionQuestion(rng, t));
}

/* ----- Full PM3 mock: the other three reporting categories -----
   36 items total, 9 per category (the real PM3 is 35-40 items with each
   category at 23-29%). Benchmarks follow the Grade 3 blueprint. */
function makeFastOtherQuestion(rng, type) {
  const name = pick(rng, NAMES);
  const mc = (o) => fastQ(o);
  switch (type) {
    case "placeValue": {
      const n = randInt(rng, 1200, 9899);
      const digits = String(n).split("").map(Number);
      const place = pick(rng, [0, 1, 2, 3]);
      const names = ["thousands", "hundreds", "tens", "ones"];
      const values = [1000, 100, 10, 1];
      const correct = digits[place] * values[place];
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(digits[place]), commas(digits[place] * values[(place + 1) % 4]),
         commas((digits[place] + 1) * values[place]), commas(n)]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.1.1",
        skill: "Place value", prompt: `What is the value of the digit ${digits[place]} in the number ${commas(n)}?`,
        choices, answerIndex, why: `The digit ${digits[place]} is in the ${names[place]} place, so its value is ${commas(correct)}.` });
    }
    case "expandedForm": {
      const n = randInt(rng, 2100, 9899);
      const [a, b, c, d] = String(n).split("").map(Number);
      const correct = `${commas(a * 1000)} + ${b * 100} + ${c * 10} + ${d}`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        `${a} + ${b} + ${c} + ${d}`,
        `${commas(a * 1000)} + ${b * 10} + ${c * 100} + ${d}`,
        `${commas(a * 100)} + ${b * 100} + ${c * 10} + ${d}`]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.1.1",
        skill: "Expanded form", prompt: `Which shows ${commas(n)} in expanded form?`,
        choices, answerIndex, why: `${commas(n)} is ${a} thousands, ${b} hundreds, ${c} tens and ${d} ones: ${correct}.` });
    }
    case "compareWhole": {
      const a = randInt(rng, 1200, 9800);
      let b = a + pick(rng, [-300, -30, -3, 3, 30, 300]);
      if (b === a) b += 10;
      const correct = a > b ? `${commas(a)} > ${commas(b)}` : `${commas(a)} < ${commas(b)}`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        a > b ? `${commas(a)} < ${commas(b)}` : `${commas(a)} > ${commas(b)}`,
        `${commas(a)} = ${commas(b)}`, `${commas(b)} = ${commas(a)}`]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.1.3",
        skill: "Comparing whole numbers", prompt: `Which comparison is true?`,
        choices, answerIndex, why: `Compare place by place from the left: ${correct}.` });
    }
    case "rounding": {
      const n = randInt(rng, 120, 970);
      const toHundred = rng() < 0.5;
      const unit = toHundred ? 100 : 10;
      const correct = Math.round(n / unit) * unit;
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(correct + unit), commas(correct - unit), commas(n)]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.1.4",
        skill: "Rounding", prompt: `What is ${n} rounded to the nearest ${unit}?`,
        choices, answerIndex,
        why: `${n} is ${Math.abs(n - correct)} away from ${correct} and ${unit - Math.abs(n - correct)} away from the next multiple of ${unit}, so it rounds to ${correct}.` });
    }
    case "addSubWord": {
      const a = randInt(rng, 240, 890), b = randInt(rng, 130, 480);
      const subtract = rng() < 0.5;
      const correct = subtract ? a - b : a + b;
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(correct + 10), commas(correct - 10), commas(subtract ? a + b : Math.abs(a - b)), commas(correct + 100)]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.2.1",
        skill: "Adding and subtracting", meta: { a, b, subtract },
        prompt: subtract
          ? `A school library has ${commas(a)} books. Students check out ${commas(b)} books. How many books are left in the library?`
          : `${name} collects ${commas(a)} bottle caps. A friend gives ${name} ${commas(b)} more. How many bottle caps does ${name} have now?`,
        choices, answerIndex,
        why: subtract ? `${commas(a)} − ${commas(b)} = ${commas(correct)}.` : `${commas(a)} + ${commas(b)} = ${commas(correct)}.` });
    }
    case "pattern": {
      const start = randInt(rng, 3, 20), step = pick(rng, [3, 4, 5, 6, 7, 9, 10]);
      const seq = [0, 1, 2, 3].map((i) => start + i * step);
      const correct = start + 4 * step;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(correct + step), String(correct - step), String(seq[3] + start)]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.AR.3.3",
        skill: "Number patterns", prompt: `What is the next number in the pattern? ${seq.join(", ")}, ___`,
        choices, answerIndex, why: `Each number increases by ${step}, so the next number is ${seq[3]} + ${step} = ${correct}.` });
    }
    case "evenOddMultiple": {
      const base = pick(rng, [3, 4, 5, 6, 7, 8, 9]);
      const correct = base * randInt(rng, 3, 12);
      const distractors = [correct + 1, correct + 2, correct - 1].filter((x) => x % base !== 0);
      const { choices, answerIndex } = makeChoices(rng, String(correct), distractors.map(String));
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.AR.3.2",
        skill: "Multiples", prompt: `Which number is a multiple of ${base}?`,
        choices, answerIndex, why: `${correct} = ${base} × ${correct / base}, so ${correct} is a multiple of ${base}.` });
    }
    case "composeNumber": {
      const t = randInt(rng, 2, 8), h = randInt(rng, 12, 19), o = randInt(rng, 1, 9);
      const correct = t * 1000 + h * 100 + o;
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(t * 1000 + (h - 10) * 100 + o), commas(correct + 100), commas(t * 100 + h * 10 + o)]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.1.2",
        skill: "Composing numbers",
        prompt: `A number is made of ${t} thousands, ${h} hundreds, and ${o} ones. What is the number?`,
        choices, answerIndex,
        why: `${t} thousands is ${commas(t * 1000)} and ${h} hundreds is ${commas(h * 100)}. Together with ${o} ones: ${commas(correct)}.` });
    }
    case "orderWhole": {
      const nums = shuffle(rng, [randInt(rng, 1100, 3900), randInt(rng, 4100, 6900), randInt(rng, 7100, 9900)]);
      const sorted = [...nums].sort((x, y) => x - y);
      const fmt = (arr) => arr.map(commas).join(", ");
      const { choices, answerIndex } = makeChoices(rng, fmt(sorted),
        [fmt([...sorted].reverse()), fmt([sorted[1], sorted[0], sorted[2]]), fmt([sorted[0], sorted[2], sorted[1]])]);
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.NSO.1.3",
        skill: "Ordering whole numbers",
        prompt: `Which list shows the numbers in order from least to greatest?`,
        choices, answerIndex, why: `Compare the thousands digits first: ${fmt(sorted)}.` });
    }
    case "multFactEntry": {
      const a = randInt(rng, 3, 12), b = randInt(rng, 3, 12);
      return mc({ type, format: "entry", category: "Number Sense and Multiplicative Reasoning",
        benchmark: "MA.3.NSO.2.4", skill: "Multiplication facts",
        prompt: `Enter the product: ${a} × ${b} = ___`,
        entry: { kind: "number", answer: a * b }, meta: { a, b },
        why: `${a} groups of ${b} is ${a * b}.` });
    }
    case "divisionFact": {
      const b = randInt(rng, 3, 12), q = randInt(rng, 3, 12);
      const { choices, answerIndex } = makeChoices(rng, String(q),
        [String(q + 1), String(q - 1), String(b)]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.NSO.2.4",
        skill: "Division facts", prompt: `What is ${b * q} ÷ ${b}?`,
        choices, answerIndex, why: `Since ${b} × ${q} = ${b * q}, ${b * q} ÷ ${b} = ${q}.` });
    }
    case "missingFactor": {
      const a = randInt(rng, 3, 12), q = randInt(rng, 3, 12);
      const { choices, answerIndex } = makeChoices(rng, String(q),
        [String(q + 2), String(Math.max(2, q - 2)), String(a)]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.AR.2.3",
        skill: "Unknown numbers", prompt: `What number makes the equation true? ${a} × ___ = ${a * q}`,
        choices, answerIndex, why: `${a} × ${q} = ${a * q}, so the missing factor is ${q}.` });
    }
    case "multiplyTens": {
      const a = randInt(rng, 3, 9), mult = pick(rng, [10, 20, 30, 40, 60, 70, 80, 90, 200, 300, 400]);
      const correct = a * mult;
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(correct * 10), commas(correct / 10), commas(a + mult)]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.NSO.2.3",
        skill: "Multiplying by multiples of 10", prompt: `What is ${a} × ${mult}?`,
        choices, answerIndex,
        why: `${a} × ${mult / 10} tens is ${a * mult / 10} tens, which is ${commas(correct)}.` });
    }
    case "trueEquation": {
      const a = randInt(rng, 3, 9), b = randInt(rng, 3, 9);
      const correct = `${a} × ${b} = ${b} × ${a}`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        `${a} × ${b} = ${a} + ${b}`, `${a * b} ÷ ${a} = ${a}`, `${a} × ${b} = ${a * b + a}`]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.AR.2.2",
        skill: "True equations", prompt: `Which equation is true?`,
        choices, answerIndex,
        why: `Changing the order of the factors does not change the product: both sides equal ${a * b}.` });
    }
    case "twoStepWord": {
      const teams = randInt(rng, 3, 8), per = randInt(rng, 4, 11), extra = randInt(rng, 2, 9);
      const correct = teams * per + extra;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(teams * per), String(correct + teams), String(teams + per + extra)]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.AR.1.2",
        skill: "Two-step word problems", meta: { teams, per, extra },
        prompt: `There are ${teams} teams with ${per} players on each team. There are also ${extra} referees. How many people are there in all?`,
        choices, answerIndex,
        why: `${teams} × ${per} = ${teams * per} players, and ${teams * per} + ${extra} = ${correct} people in all.` });
    }
    case "areaArray": {
      const r = randInt(rng, 3, 8), c = randInt(rng, 4, 9);
      const { choices, answerIndex } = makeChoices(rng, String(r * c),
        [String(r + c), String(r * c + r), String(2 * (r + c))]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.GR.2.2",
        skill: "Area and multiplication", visual: { kind: "array", rows: r, cols: c },
        prompt: `The array shows ${r} rows with ${c} squares in each row. How many squares are there in all?`,
        choices, answerIndex, why: `${r} rows of ${c} is ${r} × ${c} = ${r * c} squares.` });
    }
    case "distributive": {
      const a = randInt(rng, 3, 8), tens = pick(rng, [20, 30, 40, 50, 60]);
      const ones = randInt(rng, 2, 8);
      const correct = `(${a} × ${tens}) + (${a} × ${ones})`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        `(${a} × ${tens}) + ${ones}`, `${a} × ${tens} + ${a}`, `(${a} + ${tens}) × (${a} + ${ones})`]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.AR.1.1",
        skill: "Distributive property",
        prompt: `Which expression is equal to ${a} × ${tens + ones}?`,
        choices, answerIndex,
        why: `Break ${tens + ones} into ${tens} + ${ones}: ${a} × ${tens + ones} = ${correct} = ${a * (tens + ones)}.` });
    }
    case "divisionWord": {
      const groups = randInt(rng, 3, 9), per = randInt(rng, 3, 11);
      const total = groups * per;
      const { choices, answerIndex } = makeChoices(rng, String(per),
        [String(groups), String(per + 2), String(total - groups)]);
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.AR.1.2",
        skill: "Division word problems",
        prompt: `${name} puts ${total} stickers equally into ${groups} notebooks. How many stickers are in each notebook?`,
        choices, answerIndex,
        why: `${total} ÷ ${groups} = ${per} stickers in each notebook.` });
    }
    case "perimeter": {
      const w = randInt(rng, 4, 12), h = randInt(rng, 3, 9);
      const correct = 2 * (w + h);
      const { choices, answerIndex } = makeChoices(rng, `${correct} inches`,
        [`${w * h} inches`, `${w + h} inches`, `${correct + 2} inches`]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.GR.2.3", skill: "Perimeter",
        visual: { kind: "rectangle", w, h },
        prompt: `A rectangle is ${w} inches long and ${h} inches wide. What is the perimeter of the rectangle?`,
        choices, answerIndex,
        why: `Perimeter is the distance around: ${w} + ${h} + ${w} + ${h} = ${correct} inches.` });
    }
    case "areaRect": {
      const w = randInt(rng, 4, 12), h = randInt(rng, 3, 9);
      const { choices, answerIndex } = makeChoices(rng, `${w * h} square units`,
        [`${2 * (w + h)} square units`, `${w + h} square units`, `${w * h + w} square units`]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.GR.2.2", skill: "Area",
        visual: { kind: "rectangle", w, h },
        prompt: `What is the area of a rectangle that is ${w} units long and ${h} units wide?`,
        choices, answerIndex,
        why: `Area = length × width = ${w} × ${h} = ${w * h} square units.` });
    }
    case "elapsedTime": {
      const startH = randInt(rng, 2, 5), startM = pick(rng, [0, 10, 15, 20, 30, 40, 45]);
      const mins = pick(rng, [25, 35, 40, 50, 65, 75, 90]);
      const endTotal = startH * 60 + startM + mins;
      const end = `${Math.floor(endTotal / 60)}:${String(endTotal % 60).padStart(2, "0")}`;
      const wrong = (delta) => { const t = endTotal + delta; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
      const { choices, answerIndex } = makeChoices(rng, end, [wrong(10), wrong(-10), wrong(60)]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.M.2.2", skill: "Elapsed time", meta: { startH, startM, mins },
        prompt: `A movie starts at ${startH}:${String(startM).padStart(2, "0")} p.m. and lasts ${mins} minutes. At what time does the movie end?`,
        choices, answerIndex,
        why: `Counting forward ${mins} minutes from ${startH}:${String(startM).padStart(2, "0")} p.m. gives ${end} p.m.` });
    }
    case "dataChart": {
      const labels = ["Apples", "Oranges", "Bananas", "Grapes"];
      const values = labels.map(() => randInt(rng, 2, 14));
      const maxI = values.indexOf(Math.max(...values));
      const askMost = rng() < 0.5;
      const target = askMost ? maxI : values.indexOf(Math.min(...values));
      const { choices, answerIndex } = makeChoices(rng, labels[target],
        labels.filter((_, i) => i !== target));
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "dataChart", labels, values },
        prompt: `The bar graph shows students' favorite fruits. Which fruit was chosen by the ${askMost ? "most" : "fewest"} students?`,
        choices, answerIndex, meta: { values },
        why: `The ${askMost ? "tallest" : "shortest"} bar is ${labels[target]} with ${values[target]} students.` });
    }
    case "dataDifference": {
      const labels = ["Cats", "Dogs", "Fish", "Birds"];
      const values = labels.map(() => randInt(rng, 3, 16));
      const [i, j] = shuffle(rng, [0, 1, 2, 3]).slice(0, 2);
      const correct = Math.abs(values[i] - values[j]);
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(values[i] + values[j]), String(correct + 2), String(Math.max(values[i], values[j]))]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "dataChart", labels, values },
        prompt: `The graph shows class pets. How many more students chose ${values[i] >= values[j] ? labels[i] : labels[j]} than ${values[i] >= values[j] ? labels[j] : labels[i]}?`,
        choices, answerIndex, meta: { values },
        why: `${Math.max(values[i], values[j])} − ${Math.min(values[i], values[j])} = ${correct} more students.` });
    }
    case "symmetry": {
      const correct = pick(rng, ["A heart shape", "A square", "An isosceles triangle", "The letter A"]);
      const { choices, answerIndex } = makeChoices(rng, correct,
        ["A scalene triangle", "The letter F", "A slanted parallelogram"]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.GR.1.3", skill: "Symmetry",
        prompt: `Which figure has at least one line of symmetry?`,
        choices, answerIndex,
        why: `${correct} can be folded along a line so the two halves match exactly.` });
    }
    case "quadrilateral": {
      const correct = "It has 4 sides and 4 right angles.";
      const { choices, answerIndex } = makeChoices(rng, correct, [
        "It has 3 sides and 3 angles.",
        "It has 4 sides and no right angles.",
        "It has 5 sides and 5 angles."]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.GR.1.2", skill: "Quadrilaterals",
        prompt: `Which statement is true about every rectangle?`,
        choices, answerIndex,
        why: `A rectangle is a quadrilateral with 4 sides and 4 square corners (right angles).` });
    }
    case "measurementTool": {
      const scenarios = [
        { q: "measure the length of a pencil", a: "A ruler", d: ["A thermometer", "A scale", "A measuring cup"] },
        { q: "measure the temperature outside", a: "A thermometer", d: ["A ruler", "A clock", "A measuring cup"] },
        { q: "measure how much water a bottle holds", a: "A measuring cup", d: ["A ruler", "A thermometer", "A scale"] },
      ];
      const s = pick(rng, scenarios);
      const { choices, answerIndex } = makeChoices(rng, s.a, s.d);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.M.1.1", skill: "Measurement tools",
        prompt: `Which tool is best to ${s.q}?`,
        choices, answerIndex, why: `${s.a} is the tool made for that job.` });
    }
    case "compositeArea": {
      const w = randInt(rng, 5, 9), h = randInt(rng, 3, 6), cutW = randInt(rng, 2, 3), cutH = randInt(rng, 1, 2);
      const correct = w * h - cutW * cutH;
      const { choices, answerIndex } = makeChoices(rng, `${correct} square units`,
        [`${w * h} square units`, `${correct + cutW} square units`, `${2 * (w + h)} square units`]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data",
        benchmark: "MA.3.GR.2.4", skill: "Area of composite figures", meta: { w, h, cutW, cutH },
        prompt: `A figure is made by cutting a ${cutW}-by-${cutH} rectangle out of a ${w}-by-${h} rectangle. What is the area of the figure?`,
        choices, answerIndex,
        why: `The big rectangle has area ${w} × ${h} = ${w * h}. Subtract the cut-out ${cutW} × ${cutH} = ${cutW * cutH}: ${w * h} − ${cutW * cutH} = ${correct} square units.` });
    }
    default: throw new Error(`unknown FAST other type ${type}`);
  }
}

const FAST_MOCK_PLANS = {
  "Number Sense and Additive Reasoning":
    ["placeValue", "expandedForm", "compareWhole", "rounding", "addSubWord",
     "pattern", "evenOddMultiple", "composeNumber", "orderWhole"],
  "Number Sense and Multiplicative Reasoning":
    ["multFactEntry", "divisionFact", "missingFactor", "multiplyTens", "trueEquation",
     "twoStepWord", "areaArray", "distributive", "divisionWord"],
  "Geometric Reasoning, Measurement, and Data":
    ["perimeter", "areaRect", "elapsedTime", "dataChart", "dataDifference",
     "symmetry", "quadrilateral", "measurementTool", "compositeArea"],
};
/* 36-item full mock: 9 items per reporting category, like the PM3 blueprint. */
function generateFullMock(rng) {
  const fractions = shuffle(rng, FAST_FRACTION_PLAN).slice(0, 9)
    .map((t) => makeFastFractionQuestion(rng, t));
  const others = Object.values(FAST_MOCK_PLANS).flat()
    .map((t) => makeFastOtherQuestion(rng, t));
  return shuffle(rng, [...fractions, ...others]);
}

/* ----- answer handling for every FAST item format ----- */
function isAnswered(q, a) {
  if (a === null || a === undefined) return false;
  switch (q.format) {
    case "multi": return Array.isArray(a) && a.length > 0;
    case "order": return Array.isArray(a) && a.length === q.choices.length;
    case "entry": return q.entry.kind === "fraction"
      ? Array.isArray(a) && a.every((x) => x !== "" && x !== null && !Number.isNaN(+x))
      : a !== "" && !Number.isNaN(+a);
    case "matching": return Array.isArray(a) && a.length === q.rows.length && a.every((x) => x !== null);
    case "twoPart": return Array.isArray(a) && a.length === q.parts.length && a.every((x) => x !== null);
    default: return true;
  }
}
function isCorrectAnswer(q, a) {
  if (!isAnswered(q, a)) return false;
  switch (q.format) {
    case "multi": case "order":
      return a.length === q.answerIndices.length &&
        (q.format === "order"
          ? a.every((x, i) => x === q.answerIndices[i])
          : [...a].sort().join() === [...q.answerIndices].sort().join());
    case "entry": return q.entry.kind === "fraction"
      ? +a[1] > 0 && sameValue([+a[0], +a[1]], q.entry.answer)
      : +a === q.entry.answer;
    case "model": return a === q.model.answer;
    case "plot": return a === q.plot.answer;
    case "matching": return q.rows.every((r, i) => a[i] === r.answer);
    case "twoPart": return q.parts.every((p, i) => a[i] === p.answerIndex);
    default: return a === q.answerIndex;
  }
}
const choiceText = (c) => (Array.isArray(c) ? F(c[0], c[1]) : String(c));
function correctAnswerText(q) {
  switch (q.format) {
    case "multi": case "order": return q.answerIndices.map((i) => choiceText(q.choices[i])).join(", ");
    case "entry": return q.entry.kind === "fraction" ? F(...q.entry.answer) : String(q.entry.answer);
    case "model": return `shade ${q.model.answer} of ${q.model.d} parts`;
    case "plot": return F(q.plot.answer, q.plot.d);
    case "matching": return q.rows.map((r) => (r.answer ? "True" : "False")).join(", ");
    case "twoPart": return q.parts.map((p) => choiceText(p.choices[p.answerIndex])).join(" · ");
    default: return choiceText(q.choices[q.answerIndex]);
  }
}
function studentAnswerText(q, a) {
  if (a === null || a === undefined || (Array.isArray(a) && a.length === 0)) return "no answer";
  switch (q.format) {
    case "multi": case "order": return a.map((i) => choiceText(q.choices[i])).join(", ");
    case "entry": return q.entry.kind === "fraction" ? `${a[0]}/${a[1]}` : String(a);
    case "model": return `shaded ${a} of ${q.model.d} parts`;
    case "plot": return F(a, q.plot.d);
    case "matching": return a.map((x) => (x === null ? "—" : x ? "True" : "False")).join(", ");
    case "twoPart": return q.parts.map((p, i) => (a[i] === null ? "—" : choiceText(p.choices[a[i]]))).join(" · ");
    default: return choiceText(q.choices[a]);
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DENOMS, FAST_DENOMS, gcd, simplify, sameValue, makeRng, fractionChoices,
    makeQuestion, makeFastFractionQuestion, generateQuiz, generateFullMock,
    QUIZ_PLAN, FAST_FRACTION_PLAN, isAnswered, isCorrectAnswer,
    correctAnswerText, studentAnswerText };
}

/* ---------------- browser UI ---------------- */
if (typeof document !== "undefined") {
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const app = $("#app");
const rng = Math.random;

const store = {
  load() { try { return JSON.parse(localStorage.getItem("fractionAdventure.v1")) || {}; } catch { return {}; } },
  save(s) { try { localStorage.setItem("fractionAdventure.v1", JSON.stringify(s)); } catch { /* private mode */ } },
};
const progress = Object.assign(
  { done: {}, stars: 0, bestQuiz: null, bestExam: null, bestExams: null, perfectGift: null }, store.load());
const QUIZ_TOTAL = QUIZ_PLAN.length;
function bestExamText() {
  if (progress.bestExam) return `${progress.bestExam.score}/${progress.bestExam.total}`;
  if (progress.bestQuiz !== null) return `${progress.bestQuiz}/10 (old quiz)`;
  return null;
}
function awardStars(n) {
  progress.stars += n; store.save(progress);
  const bank = $("#starBank"); bank.textContent = `⭐ ${progress.stars}`;
  bank.classList.remove("pop"); void bank.offsetWidth; bank.classList.add("pop");
}
$("#starBank").textContent = `⭐ ${progress.stars}`;

/* tiny generated sounds, off until switched on */
let soundOn = false, audioCtx = null;
$("#soundBtn").addEventListener("click", (e) => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? "🔊" : "🔇";
  e.currentTarget.setAttribute("aria-pressed", String(soundOn));
  if (soundOn) beep(660, 0.09);
});
function beep(freq, dur = 0.12, delay = 0) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.14, audioCtx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(audioCtx.currentTime + delay); o.stop(audioCtx.currentTime + delay + dur);
  } catch { /* no audio */ }
}
const soundGood = () => { beep(660, .12); beep(880, .14, .1); beep(1174, .2, .2); };
const soundTry = () => beep(220, .18);

function confetti(count = 70) {
  const box = $("#confetti"); const colors = ["#ff6b6b", "#ffc93c", "#12b5a5", "#7c5cff", "#ff8fab", "#4dabff"];
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    p.style.left = `${rng() * 100}vw`;
    p.style.background = colors[i % colors.length];
    p.style.animationDuration = `${1.6 + rng() * 1.6}s`;
    p.style.animationDelay = `${rng() * 0.35}s`;
    p.style.transform = `rotate(${rng() * 360}deg)`;
    box.appendChild(p); setTimeout(() => p.remove(), 3800);
  }
}
const announce = (msg) => { $("#live").textContent = msg; };
const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

/* ----- fraction / manipulative rendering ----- */
const fracHTML = (n, d, cls = "") =>
  `<span class="frac ${cls}"><span class="top">${n}</span><span class="bot">${d}</span></span>`;
const fracColorHTML = (n, d, cls = "") =>
  `<span class="frac ${cls}"><span class="top coral">${n}</span><span class="bot teal">${d}</span></span>`;

function barHTML(n, d, { interactive = false, teal = false, label = true } = {}) {
  const cells = Array.from({ length: d }, (_, i) => {
    const on = i < n ? " on" : "";
    return interactive
      ? `<button type="button" class="cell${on}" data-cell="${i}" aria-label="Part ${i + 1} of ${d}${i < n ? ", shaded" : ""}"></button>`
      : `<div class="cell${on}"></div>`;
  }).join("");
  return `<div><div class="bar${teal ? " teal-bar" : ""}${interactive ? "" : " static"}" role="img"
    aria-label="${n} out of ${d} equal parts shaded">${cells}</div>
    ${label ? `<div class="bar-label"><span>0</span><span>${fracHTML(n, d)}</span><span>1 whole</span></div>` : ""}</div>`;
}

function pizzaSVG(shaded, d, { interactive = false } = {}) {
  // shaded: Set of slice indexes, or a count (first n slices)
  const isOn = (i) => (shaded instanceof Set ? shaded.has(i) : i < shaded);
  const cx = 100, cy = 100, r = 86;
  let slices = "";
  for (let i = 0; i < d; i++) {
    const a0 = (i / d) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / d) * Math.PI * 2 - Math.PI / 2;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const on = isOn(i);
    const mid = (a0 + a1) / 2;
    const px = cx + r * 0.58 * Math.cos(mid), py = cy + r * 0.58 * Math.sin(mid);
    slices += `<path class="slice" data-slice="${i}" d="M${cx} ${cy} L${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z"
      fill="${on ? "#ff6b6b" : "#ffd93d"}" stroke="#fffdf7" stroke-width="4" stroke-linejoin="round"
      ${interactive ? `tabindex="0" role="button" aria-label="Slice ${i + 1} of ${d}${on ? ", shaded" : ""}. Press Enter to shade or unshade."` : ""}/>`;
    if (on) slices += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="10" fill="#c93b3b" stroke="#a82e2e" stroke-width="2" pointer-events="none"/>`;
  }
  const count = shaded instanceof Set ? shaded.size : shaded;
  return `<svg class="pizza" viewBox="0 0 200 200" role="img" aria-label="Pizza cut into ${d} equal slices, ${count} shaded">
    <circle cx="100" cy="100" r="96" fill="#f2b25c"/><circle cx="100" cy="100" r="96" fill="none" stroke="#d98e35" stroke-width="3"/>
    ${slices}<circle cx="100" cy="100" r="7" fill="#fffdf7"/></svg>`;
}

function numberLineHTML(n, d, { interactive = false } = {}) {
  const ticks = Array.from({ length: d + 1 }, (_, i) => {
    const label = i === 0 ? "0" : i === d ? "1" : fracHTML(i, d);
    return interactive
      ? `<button type="button" class="tick" data-tick="${i}" style="left:${(i / d) * 100}%" aria-label="Jump to ${i} of ${d}"><span class="tick-label">${label}</span></button>`
      : `<span class="tick" style="left:${(i / d) * 100}%"><span class="tick-label">${label}</span></span>`;
  }).join("");
  return `<div class="nline"><div class="fill" style="width:${(n / d) * 100}%"></div>
    <div class="hopper" style="left:${(n / d) * 100}%">🐰</div>${ticks}</div>`;
}

function visualHTML(v) {
  if (!v) return "";
  if (v.kind === "pizza") return `<div class="stage"><div class="pizza-wrap">${pizzaSVG(v.n, v.d)}</div></div>`;
  if (v.kind === "bar") return `<div class="q-visual">${barHTML(v.n, v.d)}</div>`;
  if (v.kind === "numberLine") return `<div class="q-visual" style="padding-bottom:34px">${numberLineHTML(v.n, v.d)}</div>`;
  if (v.kind === "array") return `<div class="array-grid" role="img" aria-label="Array of ${v.rows} rows and ${v.cols} columns"
    style="grid-template-columns:repeat(${v.cols}, 26px)">
    ${Array.from({ length: v.rows * v.cols }, () => `<span></span>`).join("")}</div>`;
  if (v.kind === "rectangle") return `<div class="rect-visual" role="img"
    aria-label="Rectangle ${v.w} by ${v.h}">
    <span class="rect-w">${v.w}</span><div class="rect-box" style="width:${Math.min(320, v.w * 26)}px;height:${Math.min(200, v.h * 26)}px"></div>
    <span class="rect-h">${v.h}</span></div>`;
  if (v.kind === "dataChart") {
    const max = Math.max(...v.values);
    return `<div class="data-chart" role="img" aria-label="Bar graph: ${v.labels.map((l, i) => `${l} ${v.values[i]}`).join(", ")}">
      ${v.labels.map((l, i) => `<div class="data-col">
        <span class="data-val">${v.values[i]}</span>
        <div class="data-bar" style="height:${Math.round((v.values[i] / max) * 130)}px"></div>
        <span class="data-label">${l}</span></div>`).join("")}</div>`;
  }
  if (v.kind === "counters") return `<div class="counters" role="img" aria-label="${v.total} stars">
    ${Array.from({ length: v.total }, (_, i) => `<span class="${i < v.highlighted ? "on" : ""}">⭐</span>`).join("")}</div>`;
  if (v.kind === "twoBars") {
    const side = (fr, teal) => fr
      ? `<div class="compare-side">${fracHTML(fr[0], fr[1])}${barHTML(fr[0], fr[1], { teal, label: false })}</div>` : "";
    return `<div class="compare-grid" style="grid-template-columns:${v.b ? "1fr auto 1fr" : "1fr"}">
      ${side(v.a, false)}${v.b ? `<div class="vs">vs</div>${side(v.b, true)}` : ""}</div>`;
  }
  return "";
}

const choiceLabel = (c) => (Array.isArray(c) ? fracHTML(c[0], c[1]) : c);

function feedbackHTML(kind, title, body) {
  return `<div class="feedback show ${kind}" role="status"><span class="fb-title">${title}</span>${body}</div>`;
}

/* ---------------- lessons ---------------- */
const LESSONS = [
  { icon: "🍕", color: "c-coral", title: "Equal Parts", blurb: "A fraction is part of a whole — but only if the parts are EQUAL. Tap pizza slices to shade them!" },
  { icon: "🐜", color: "c-teal", title: "Unit Fractions", blurb: "1/2, 1/3, 1/8… one single piece. Discover why a bigger bottom number means a SMALLER piece." },
  { icon: "🐰", color: "c-sun", title: "Fractions on a Number Line", blurb: "Fractions are numbers, so they live on the number line. Help the bunny hop to the right spot!" },
  { icon: "🪄", color: "c-grape", title: "Build & Match Fractions", blurb: "Build your own fractions, then see the magic trick: 1/2 = 2/4 = 3/6. Same amount, new name!" },
  { icon: "⚖️", color: "c-pink", title: "Which Is Bigger?", blurb: "Compare fractions like a detective — same bottom, same top, and the sneaky 1/2 trick." },
  { icon: "🎂", color: "c-blue", title: "Wholes & Sharing", blurb: "When all the parts are there, you have a whole. Plus real-life sharing problems to solve." },
  { icon: "🎯", color: "c-coral", title: "Feel the Size", blurb: "Stop calculating — start FEELING. Is it near 0, near 1/2, or near 1? Estimation superpowers!" },
  { icon: "🧠", color: "c-teal", title: "Fraction Tricks", blurb: "Three secret weapons: the missing piece, the double-the-top half test, and simplify-first." },
  { icon: "🦋", color: "c-grape", title: "Tricky Comparisons", blurb: "2/13 vs 3/15 — your eyes can't tell! The butterfly trick (cross-multiplying) always can." },
  { icon: "🍰", color: "c-pink", title: "Fraction Math & Groups", blurb: "Add and subtract pieces, and find fractions of a group — like 2/3 of 12 stars." },
];

function mascot(text) {
  return `<div class="mascot-row"><div class="mascot" aria-hidden="true">🦊</div><div class="speech">${text}</div></div>`;
}
function setFeedback(root, kind, title, body) {
  const fb = $("#fb", root);
  fb.innerHTML = feedbackHTML(kind, title, body);
  announce(`${title} ${fb.textContent}`);
  (kind === "good" ? soundGood : soundTry)();
}

const lessonRenderers = [
  /* 1 — Equal parts */
  function lesson1(root, complete) {
    let d = 4; const shaded = new Set();
    let target = [3, 4];
    root.innerHTML = `
      ${mascot(`Hi! I'm <strong>Foxy</strong>. A <strong>fraction</strong> tells us about <em>part of a whole</em> — like part of a pizza. The secret rule: the parts must be <strong>equal</strong> (the same size). If one slice is giant and another is tiny, that's not fair — and not a fraction!`)}
      <div class="card">
        <h2>🎨 Try it: shade the pizza</h2>
        <p class="big-text">Pick how many equal slices to cut, then tap slices to shade them.</p>
        <div class="chip-row" id="denomChips">${DENOMS.map((x) => `<button type="button" class="chip${x === d ? " selected" : ""}" data-d="${x}">cut into ${x}</button>`).join("")}</div>
        <div class="stage"><div class="pizza-wrap"><div id="pizzaBox"></div>
          <div class="pizza-caption" id="readout"></div></div>
          <div style="max-width:300px">
            <p class="big-text">The <span style="color:var(--coral-dark);font-weight:900">top number</span> counts the shaded parts.<br>
            The <span style="color:var(--teal-dark);font-weight:900">bottom number</span> counts ALL the equal parts.</p>
            <div id="bigFrac" style="text-align:center"></div>
          </div>
        </div>
      </div>
      <div class="card">
        <h2>⭐ Your mission</h2>
        <p class="big-text">Shade exactly <span id="mission"></span> of the pizza above, then press Check.</p>
        <div class="btn-row"><button class="btn coral" id="checkBtn" type="button">Check my pizza ✔</button>
        <button class="btn ghost" id="newMission" type="button">New mission 🎲</button></div>
        <div id="fb"></div>
      </div>`;
    const draw = () => {
      $("#pizzaBox", root).innerHTML = pizzaSVG(shaded, d, { interactive: true });
      $("#readout", root).textContent = `${shaded.size} of ${d} equal slices shaded`;
      $("#bigFrac", root).innerHTML = fracColorHTML(shaded.size, d, "huge");
      $("#mission", root).innerHTML = fracHTML(target[0], target[1]);
    };
    const newMission = () => {
      d = pick(rng, DENOMS); target = [randInt(rng, 1, d - 1), d]; shaded.clear();
      $$("#denomChips .chip", root).forEach((c) => c.classList.toggle("selected", +c.dataset.d === d));
      $("#fb", root).innerHTML = ""; draw();
    };
    $("#denomChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-d]"); if (!chip) return;
      d = +chip.dataset.d; shaded.clear();
      $$("#denomChips .chip", root).forEach((c) => c.classList.toggle("selected", c === chip));
      draw(); beep(520, .07);
    });
    const toggleSlice = (i) => { shaded.has(i) ? shaded.delete(i) : shaded.add(i); draw(); beep(shaded.has(i) ? 740 : 440, .07); };
    $("#pizzaBox", root).addEventListener("click", (e) => {
      const s = e.target.closest("[data-slice]"); if (s) toggleSlice(+s.dataset.slice);
    });
    $("#pizzaBox", root).addEventListener("keydown", (e) => {
      const s = e.target.closest("[data-slice]");
      if (s && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggleSlice(+s.dataset.slice); }
    });
    $("#newMission", root).addEventListener("click", newMission);
    $("#checkBtn", root).addEventListener("click", () => {
      if (d === target[1] && shaded.size === target[0]) {
        setFeedback(root, "good", "🎉 Perfect pizza!",
          `You shaded ${target[0]} of ${target[1]} equal parts — that's ${fracHTML(...target)}. Top = shaded, bottom = all the equal parts.`);
        complete();
      } else if (d !== target[1]) {
        setFeedback(root, "try", "🤔 Check the bottom number",
          `Your pizza is cut into ${d} parts, but the mission's bottom number is ${target[1]}. Cut it into ${target[1]} first!`);
      } else {
        setFeedback(root, "try", "🤔 Count the shaded slices",
          `You shaded ${shaded.size} slice${shaded.size === 1 ? "" : "s"}. The top number says shade ${target[0]}. ${shaded.size < target[0] ? "Shade a few more!" : "Unshade a few!"}`);
      }
    });
    draw();
  },

  /* 2 — Unit fractions */
  function lesson2(root, complete) {
    let a = 2, b = 8, round = 0, pair = null;
    const ROUNDS = 3;
    root.innerHTML = `
      ${mascot(`A <strong>unit fraction</strong> is ONE piece: ${fracHTML(1, 2)}, ${fracHTML(1, 3)}, ${fracHTML(1, 8)}. Here's the tricky part — when you cut a whole into <em>more</em> pieces, each piece gets <em>smaller</em>. So 1/8 is much smaller than 1/2, even though 8 is bigger than 2!`)}
      <div class="card">
        <h2>🔍 See it: one piece, two ways</h2>
        <div class="chip-row" id="pairChips">
          ${[[2, 8], [3, 6], [2, 4], [4, 8]].map(([x, y]) => `<button type="button" class="chip" data-a="${x}" data-b="${y}">1/${x} vs 1/${y}</button>`).join("")}
        </div>
        <div id="compareBox"></div>
        <p class="big-text" style="text-align:center">Bigger bottom number → more pieces → <span class="hl">smaller piece</span></p>
      </div>
      <div class="card">
        <h2>⭐ Your mission: which ONE piece is bigger?</h2>
        <p class="big-text">Get ${ROUNDS} right. <span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div id="fb"></div>
      </div>`;
    const drawCompare = () => {
      $("#compareBox", root).innerHTML = visualHTML({ kind: "twoBars", a: [1, a], b: [1, b] });
      $$("#pairChips .chip", root).forEach((c) => c.classList.toggle("selected", +c.dataset.a === a && +c.dataset.b === b));
    };
    $("#pairChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-a]"); if (!chip) return;
      a = +chip.dataset.a; b = +chip.dataset.b; drawCompare(); beep(560, .07);
    });
    const newRound = () => {
      pair = shuffle(rng, DENOMS).slice(0, 2);
      $("#roundInfo", root).textContent = `(${round} of ${ROUNDS} done)`;
      $("#missionBox", root).innerHTML = `
        <div class="choices" style="grid-template-columns:1fr 1fr">
          ${pair.map((d) => `<button type="button" class="choice" data-d="${d}">${fracHTML(1, d)}<div style="margin-top:12px">${barHTML(1, d, { label: false })}</div></button>`).join("")}
        </div>`;
    };
    $("#missionBox", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-d]"); if (!btn || btn.disabled) return;
      const chosen = +btn.dataset.d, winner = Math.min(...pair);
      if (chosen === winner) {
        btn.classList.add("right"); round++;
        if (round >= ROUNDS) {
          $("#roundInfo", root).textContent = `(${ROUNDS} of ${ROUNDS} done)`;
          setFeedback(root, "good", "🏆 Unit fraction master!",
            `You got it: fewer pieces means bigger pieces, so 1/${winner} beats 1/${Math.max(...pair)}. This trick works for every unit fraction.`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Yes!", `1/${winner} is bigger — cutting into ${winner} makes bigger pieces than cutting into ${Math.max(...pair)}. Next one…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 1600);
        }
      } else {
        btn.classList.add("wrong");
        setFeedback(root, "try", "🐜 Think about the pieces",
          `1/${chosen} means the whole is cut into ${chosen} pieces — lots of pieces, so each one is tiny. Which choice is cut into FEWER pieces?`);
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    drawCompare(); newRound();
  },

  /* 3 — Number line */
  function lesson3(root, complete) {
    let d = 4, pos = 0, target = [3, 4], solved = 0;
    const NEED = 2;
    root.innerHTML = `
      ${mascot(`Fractions are real numbers, so they have a home on the <strong>number line</strong> between 0 and 1. Split the line into equal jumps. The bottom number says how many jumps make the whole trip; the top number says how many jumps you took.`)}
      <div class="card">
        <h2>🐰 Try it: tap a spot for the bunny</h2>
        <div class="chip-row" id="denomChips">${DENOMS.map((x) => `<button type="button" class="chip${x === d ? " selected" : ""}" data-d="${x}">split into ${x}</button>`).join("")}</div>
        <div id="lineBox" style="padding-bottom:36px"></div>
        <p class="big-text" style="text-align:center" id="readout"></p>
      </div>
      <div class="card">
        <h2>⭐ Your mission</h2>
        <p class="big-text">Hop the bunny to <span id="mission"></span>, then press Check. <span id="roundInfo"></span></p>
        <div class="btn-row"><button class="btn coral" id="checkBtn" type="button">Check the hop ✔</button></div>
        <div id="fb"></div>
      </div>`;
    const draw = () => {
      $("#lineBox", root).innerHTML = numberLineHTML(pos, d, { interactive: true });
      $("#readout", root).innerHTML = pos === 0 ? "The bunny is at <strong>0</strong>. Tap a dot!"
        : pos === d ? `The bunny hopped all ${d} jumps: ${fracHTML(d, d)} = <strong>1 whole</strong>! 🎉`
        : `The bunny hopped ${pos} of ${d} equal jumps: ${fracColorHTML(pos, d)}`;
      $("#mission", root).innerHTML = fracHTML(...target);
      $("#roundInfo", root).textContent = `(${solved} of ${NEED} hops done)`;
    };
    const newMission = () => {
      d = pick(rng, DENOMS); target = [randInt(rng, 1, d - 1), d]; pos = 0;
      $$("#denomChips .chip", root).forEach((c) => c.classList.toggle("selected", +c.dataset.d === d));
      draw();
    };
    $("#denomChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-d]"); if (!chip) return;
      d = +chip.dataset.d; pos = Math.min(pos, d);
      $$("#denomChips .chip", root).forEach((c) => c.classList.toggle("selected", c === chip));
      draw();
    });
    $("#lineBox", root).addEventListener("click", (e) => {
      const tick = e.target.closest("[data-tick]"); if (!tick) return;
      pos = +tick.dataset.tick; draw(); beep(500 + pos * 70, .09);
    });
    $("#checkBtn", root).addEventListener("click", () => {
      if (d === target[1] && pos === target[0]) {
        solved++;
        if (solved >= NEED) {
          draw();
          setFeedback(root, "good", "🏆 Number line explorer!",
            `Exactly right — ${target[0]} jumps out of ${target[1]} equal jumps lands on ${fracHTML(...target)}. Fractions live between 0 and 1, in order, just like whole numbers.`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Perfect hop!", `${target[0]} of ${target[1]} jumps is ${fracHTML(...target)}. One more mission coming…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newMission(); }, 1700);
        }
      } else if (d !== target[1]) {
        setFeedback(root, "try", "🤔 Check the jumps", `Your line is split into ${d} jumps, but ${fracHTML(...target)} needs ${target[1]} jumps. Split it into ${target[1]} first.`);
      } else {
        setFeedback(root, "try", "🐰 Count the jumps", `The bunny is at ${fracHTML(pos, d)}. The top number ${target[0]} means hop ${target[0]} times. ${pos < target[0] ? "Hop further right!" : "Too far — hop back left!"}`);
      }
    });
    draw();
  },

  /* 4 — Build & equivalent */
  function lesson4(root, complete) {
    let n = 1, d = 2;
    const base = pick(rng, [[1, 2], [1, 3], [2, 3], [3, 4]]);
    const k = pick(rng, [2, 3]);
    const correct = [base[0] * k, base[1] * k];
    const { choices } = fractionChoices(rng, correct,
      [[base[0] + 1, base[1] + 1], [base[0] * k, base[1] + k], [correct[0] + 1, correct[1]], [base[0] + k, base[1] * k]]);
    root.innerHTML = `
      ${mascot(`Time to build your own fractions! The <span style="color:var(--coral-dark);font-weight:900">top number (numerator)</span> counts pieces you have. The <span style="color:var(--teal-dark);font-weight:900">bottom number (denominator)</span> counts pieces in the whole. Then I'll show you a magic trick…`)}
      <div class="card">
        <h2>🏗️ Build a fraction</h2>
        <div class="stepper-row">
          <div class="stepper"><div class="label" style="color:var(--coral-dark)">numerator (top)</div>
            <div class="controls"><button class="step-btn minus" data-step="n-1" type="button" aria-label="Numerator minus one">−</button>
            <span class="step-value" id="nVal"></span>
            <button class="step-btn plus" data-step="n+1" type="button" aria-label="Numerator plus one">+</button></div></div>
          <div id="buildFrac"></div>
          <div class="stepper"><div class="label" style="color:var(--teal-dark)">denominator (bottom)</div>
            <div class="controls"><button class="step-btn minus" data-step="d-1" type="button" aria-label="Denominator minus one">−</button>
            <span class="step-value" id="dVal"></span>
            <button class="step-btn plus" data-step="d+1" type="button" aria-label="Denominator plus one">+</button></div></div>
        </div>
        <div id="buildBar"></div>
        <p class="big-text" style="text-align:center" id="buildWords"></p>
      </div>
      <div class="card">
        <h2>🪄 The magic trick: same amount, new name</h2>
        <p class="big-text">Watch the shaded part — it never grows or shrinks. Cutting each piece in half just gives the same amount a new name. These are <strong>equivalent fractions</strong>.</p>
        ${[[1, 2], [2, 4], [3, 6], [4, 8]].map(([x, y]) => `
          <div style="display:grid;grid-template-columns:70px 1fr;gap:14px;align-items:center;margin:10px 0">
            <div style="text-align:center">${fracHTML(x, y)}</div>${barHTML(x, y, { label: false })}
          </div>`).join("")}
        <p class="big-text" style="text-align:center">Multiply top <em>and</em> bottom by the same number → same fraction value.</p>
      </div>
      <div class="card">
        <h2>⭐ Your mission</h2>
        <p class="big-text">Which fraction is EQUAL to ${fracHTML(...base)}?</p>
        <div class="choices" id="choices">
          ${choices.map((c) => `<button type="button" class="choice" data-n="${c[0]}" data-d="${c[1]}">${fracHTML(c[0], c[1])}</button>`).join("")}
        </div>
        <div id="fb"></div>
      </div>`;
    const draw = () => {
      $("#nVal", root).textContent = n; $("#dVal", root).textContent = d;
      $("#buildFrac", root).innerHTML = fracColorHTML(n, d, "huge");
      $("#buildBar", root).innerHTML = barHTML(n, d);
      $("#buildWords", root).innerHTML = n === 0 ? "Zero pieces — that's just <strong>0</strong>!"
        : n === d ? `All the pieces! ${fracHTML(n, d)} = <strong>1 whole</strong> 🎉`
        : `${n} piece${n === 1 ? "" : "s"} out of ${d} equal pieces.`;
    };
    root.addEventListener("click", (e) => {
      const step = e.target.closest("[data-step]");
      if (step) {
        const [which, delta] = [step.dataset.step[0], +step.dataset.step.slice(1)];
        if (which === "n") n = Math.max(0, Math.min(d, n + delta));
        else { d = Math.max(2, Math.min(10, d + delta)); n = Math.min(n, d); }
        draw(); beep(600, .06); return;
      }
      const choice = e.target.closest("#choices .choice");
      if (!choice || choice.disabled) return;
      const picked = [+choice.dataset.n, +choice.dataset.d];
      if (sameValue(picked, base)) {
        choice.classList.add("right");
        setFeedback(root, "good", "🪄 Magic!",
          `${fracHTML(...base)} = ${fracHTML(...picked)}. Multiply the top and bottom by ${k} and the amount stays exactly the same — only the name changes.`);
        complete();
      } else {
        choice.classList.add("wrong");
        setFeedback(root, "try", "🤔 Check both numbers",
          `For an equal fraction, multiply the top AND bottom of ${fracHTML(...base)} by the same number (try ×${k}). Adding is not the trick!`);
        setTimeout(() => choice.classList.remove("wrong"), 900);
      }
    });
    draw();
  },

  /* 5 — Compare */
  function lesson5(root, complete) {
    let round = 0, current = null;
    const NEED = 4;
    root.innerHTML = `
      ${mascot(`Comparing fractions is detective work. Three clues: <strong>same bottom</strong> → more pieces wins. <strong>Same top</strong> → bigger pieces win (smaller bottom!). And <strong>1/2</strong> is a handy landmark — is it more or less than half?`)}
      <div class="card">
        <h2>⚖️ Your mission: pick the right sign</h2>
        <p class="big-text">Get ${NEED} right. <span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div class="sign-row" id="signRow">
          ${["<", "=", ">"].map((s) => `<button type="button" class="sign-btn" data-sign="${s}" aria-label="sign ${s}">${s}</button>`).join("")}
        </div>
        <div id="fb"></div>
      </div>`;
    const newRound = () => {
      current = makeQuestion(rng, rng() < 0.3 ? "benchmark" : "compare");
      if (current.type === "benchmark") { // turn it into a sign question vs 1/2
        const correct = current.choices[current.answerIndex];
        current = { ...current, visual: { kind: "twoBars", a: correct, b: [1, 2] },
          sign: ">", why: `${fracHTML(...correct)} is more than half, so it beats ${fracHTML(1, 2)}.` };
      } else {
        current.sign = current.choices[current.answerIndex];
        current.why = current.why.replace(/^\d+\/\d+ [<>] \d+\/\d+\. /, "");
      }
      $("#roundInfo", root).textContent = `(${round} of ${NEED} done)`;
      $("#missionBox", root).innerHTML = visualHTML(current.visual);
      $$("#signRow .sign-btn", root).forEach((b) => { b.classList.remove("right", "wrong"); b.disabled = false; });
    };
    $("#signRow", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sign]"); if (!btn || btn.disabled) return;
      if (btn.dataset.sign === current.sign) {
        btn.classList.add("right"); round++;
        $$("#signRow .sign-btn", root).forEach((b) => { b.disabled = true; });
        if (round >= NEED) {
          $("#roundInfo", root).textContent = `(${NEED} of ${NEED} done)`;
          setFeedback(root, "good", "🏆 Comparison detective!", `${current.why} You used the clues like a pro.`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Correct!", `${current.why} Next pair…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 2100);
        }
      } else {
        btn.classList.add("wrong");
        setFeedback(root, "try", "🔍 Look at the bars", "Which shaded part is longer? Compare the bars, then pick the sign that opens toward the bigger fraction.");
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    newRound();
  },

  /* 6 — Wholes & sharing */
  function lesson6(root, complete) {
    let d = 4, round = 0, question = null;
    const NEED = 2;
    root.innerHTML = `
      ${mascot(`When you have ALL the parts, you have a <strong>whole</strong>: ${fracHTML(4, 4)} = 1. And whole numbers are fractions too — 3 wholes is ${fracHTML(3, 1)}. Fractions are also perfect for <strong>sharing fairly</strong>.`)}
      <div class="card">
        <h2>🎂 Try it: collect all the parts</h2>
        <div class="chip-row" id="denomChips">${DENOMS.map((x) => `<button type="button" class="chip${x === d ? " selected" : ""}" data-d="${x}">${x} parts</button>`).join("")}</div>
        <div id="wholeBox"></div>
      </div>
      <div class="card">
        <h2>⭐ Your mission: real-life fractions</h2>
        <p class="big-text"><span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div id="fb"></div>
      </div>`;
    const drawWhole = () => {
      $("#wholeBox", root).innerHTML = `
        <div class="stage"><div class="pizza-wrap">${pizzaSVG(d, d)}
          <div class="pizza-caption">${fracHTML(d, d)} = 1 whole pizza 🎉</div></div>
          <div style="text-align:center"><div style="font-size:2.6rem">🍕🍕🍕</div>
          <p class="big-text">3 whole pizzas = ${fracHTML(3, 1)}<br><small>(3 pieces, each piece is 1 whole)</small></p></div>
        </div>`;
    };
    $("#denomChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-d]"); if (!chip) return;
      d = +chip.dataset.d;
      $$("#denomChips .chip", root).forEach((c) => c.classList.toggle("selected", c === chip));
      drawWhole(); beep(560, .07);
    });
    const newRound = () => {
      question = makeQuestion(rng, pick(rng, ["word", "whole"]));
      $("#roundInfo", root).textContent = `(${round} of ${NEED} done)`;
      $("#missionBox", root).innerHTML = `
        <p class="q-text">${question.prompt}</p>${visualHTML(question.visual)}
        <div class="choices">${question.choices.map((c, i) =>
          `<button type="button" class="choice" data-i="${i}">${choiceLabel(c)}</button>`).join("")}</div>`;
    };
    $("#missionBox", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-i]"); if (!btn || btn.disabled) return;
      if (+btn.dataset.i === question.answerIndex) {
        btn.classList.add("right"); round++;
        $$("#missionBox .choice", root).forEach((b) => { b.disabled = true; });
        if (round >= NEED) {
          $("#roundInfo", root).textContent = `(${NEED} of ${NEED} done)`;
          setFeedback(root, "good", "🏆 Fraction hero!", `${question.why} You finished every lesson — the FAST PM3 Practice is waiting for you! 🎓`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Exactly!", `${question.why} One more…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 2100);
        }
      } else {
        btn.classList.add("wrong");
        setFeedback(root, "try", "🤔 Draw it in your head", "Picture the whole cut into equal parts. How many parts are there in all (bottom)? How many does the question ask about (top)?");
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    drawWhole(); newRound();
  },

  /* 7 — Feel the size (benchmarks & estimation) */
  function lesson7(root, complete) {
    let round = 0, question = null;
    const NEED = 4;
    root.innerHTML = `
      ${mascot(`Here's how fraction experts really think: they don't calculate first — they <strong>feel where a fraction lives</strong>. Every fraction between 0 and 1 is near a landmark: <strong>0</strong>, <strong>1/2</strong>, or <strong>1</strong>. Slide the flag and watch the landmarks!`)}
      <div class="card">
        <h2>🎯 Try it: slide the flag</h2>
        <div class="feel-line">
          <div class="feel-zone z0"></div><div class="feel-zone z1"></div><div class="feel-zone z2"></div>
          <span class="feel-mark" style="left:0%">0</span>
          <span class="feel-mark" style="left:50%">1/2</span>
          <span class="feel-mark" style="left:100%">1</span>
          <div class="feel-flag" id="feelFlag">🚩</div>
        </div>
        <input type="range" id="feelSlider" min="0" max="100" value="25" aria-label="Slide the flag along the number line">
        <p class="big-text" style="text-align:center" id="feelReadout"></p>
        <div class="chip-row" id="feelChips">
          ${[[1, 8], [1, 3], [4, 9], [5, 8], [7, 8]].map(([n, d]) =>
            `<button type="button" class="chip" data-n="${n}" data-d="${d}">where does ${n}/${d} live?</button>`).join("")}
        </div>
      </div>
      <div class="card">
        <h2>⭐ Your mission: feel it, don't calculate</h2>
        <p class="big-text">Which fraction is closest to the landmark? <span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div id="fb"></div>
      </div>`;
    const slider = $("#feelSlider", root);
    const drawFeel = () => {
      const v = +slider.value;
      $("#feelFlag", root).style.left = `${v}%`;
      const zone = v < 25 ? "near <strong>0</strong> — a tiny piece 🌱"
        : v < 75 ? "near <strong>1/2</strong> — about half 🌗"
        : "near <strong>1</strong> — almost the whole thing 🌕";
      $("#feelReadout", root).innerHTML = `The flag is ${zone}`;
    };
    slider.addEventListener("input", drawFeel);
    $("#feelChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-n]"); if (!chip) return;
      const n = +chip.dataset.n, d = +chip.dataset.d;
      slider.value = Math.round((n / d) * 100);
      drawFeel(); beep(500 + n * 60, .09);
      $("#feelReadout", root).innerHTML =
        `${fracHTML(n, d)} lives here — ${n / d < 0.25 ? "near <strong>0</strong>" : n / d < 0.75 ? "near <strong>1/2</strong>" : "near <strong>1</strong>"}. ` +
        (n * 2 === d ? "Exactly half!" : n * 2 < d ? `Double the top (${n}×2=${n * 2}) is less than the bottom (${d}), so it's less than 1/2.`
          : `Double the top (${n}×2=${n * 2}) beats the bottom (${d}), so it's more than 1/2.`);
    });
    const newRound = () => {
      question = makeQuestion(rng, "closest");
      $("#roundInfo", root).textContent = `(${round} of ${NEED} done)`;
      $("#missionBox", root).innerHTML = `
        <p class="q-text">${question.prompt}</p>
        <div class="choices">${question.choices.map((c, i) =>
          `<button type="button" class="choice" data-i="${i}">${choiceLabel(c)}</button>`).join("")}</div>`;
    };
    $("#missionBox", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-i]"); if (!btn || btn.disabled) return;
      if (+btn.dataset.i === question.answerIndex) {
        btn.classList.add("right"); round++;
        $$("#missionBox .choice", root).forEach((b) => { b.disabled = true; });
        if (round >= NEED) {
          $("#roundInfo", root).textContent = `(${NEED} of ${NEED} done)`;
          setFeedback(root, "good", "🏆 Fraction feeler!", `${question.why} You can now sense a fraction's size at a glance.`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Spot on!", `${question.why} Next landmark…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 2100);
        }
      } else {
        btn.classList.add("wrong");
        setFeedback(root, "try", "🎯 Picture the number line", "Imagine each fraction as a flag between 0 and 1. Which flag lands nearest the landmark?");
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    drawFeel(); newRound();
  },

  /* 8 — Fraction tricks */
  function lesson8(root, complete) {
    let round = 0, question = null;
    const NEED = 4;
    root.innerHTML = `
      ${mascot(`Time for secret weapons 🧠. <strong>Trick 1 — the missing piece:</strong> 5/6 and 7/8 are both one piece away from a whole. Whoever is missing the <em>smaller</em> piece is closer to 1… and bigger!`)}
      <div class="card">
        <h2>🧩 Trick 1: look at what's missing</h2>
        ${visualHTML({ kind: "twoBars", a: [5, 6], b: [7, 8] })}
        <p class="big-text" style="text-align:center">5/6 is missing <strong>1/6</strong>. 7/8 is missing <strong>1/8</strong>.
        1/8 is smaller, so 7/8 is closer to 1: <span class="hl">7/8 &gt; 5/6</span></p>
      </div>
      <div class="card">
        <h2>🌗 Trick 2: the half test</h2>
        <p class="big-text">More or less than 1/2? <strong>Double the top number.</strong> If it beats the bottom, the fraction beats 1/2. Tap one:</p>
        <div class="chip-row" id="halfChips">
          ${[[5, 9], [3, 8], [7, 12], [4, 10]].map(([n, d]) =>
            `<button type="button" class="chip" data-n="${n}" data-d="${d}">${n}/${d}</button>`).join("")}
        </div>
        <p class="big-text" style="text-align:center" id="halfReadout">Pick a fraction to test it!</p>
      </div>
      <div class="card">
        <h2>✂️ Trick 3: simplify first</h2>
        <p class="big-text">Big scary numbers often hide a friendly fraction. Divide top and bottom by the same number:</p>
        <div style="display:grid;grid-template-columns:80px 1fr;gap:14px;align-items:center;margin:10px 0">
          <div style="text-align:center">${fracHTML(6, 10)}</div>${barHTML(6, 10, { label: false })}</div>
        <div style="display:grid;grid-template-columns:80px 1fr;gap:14px;align-items:center;margin:10px 0">
          <div style="text-align:center">${fracHTML(3, 5)}</div>${barHTML(3, 5, { label: false, teal: true })}</div>
        <p class="big-text" style="text-align:center">6/10 ÷ 2 = <span class="hl">3/5</span> — same bar, friendlier name.</p>
      </div>
      <div class="card">
        <h2>⭐ Your mission: use the tricks</h2>
        <p class="big-text"><span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div id="fb"></div>
      </div>`;
    $("#halfChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-n]"); if (!chip) return;
      const n = +chip.dataset.n, d = +chip.dataset.d;
      $$("#halfChips .chip", root).forEach((c) => c.classList.toggle("selected", c === chip));
      $("#halfReadout", root).innerHTML = n * 2 > d
        ? `${n} × 2 = ${n * 2}, which beats ${d} → ${fracHTML(n, d)} is <strong>more than 1/2</strong> 🎉`
        : n * 2 < d
          ? `${n} × 2 = ${n * 2}, which is less than ${d} → ${fracHTML(n, d)} is <strong>less than 1/2</strong>`
          : `${n} × 2 = ${d} exactly → ${fracHTML(n, d)} is <strong>exactly 1/2</strong>`;
      beep(640, .08);
    });
    const newRound = () => {
      question = makeQuestion(rng, pick(rng, ["missingPiece", "simplify", "benchmark"]));
      $("#roundInfo", root).textContent = `(${round} of ${NEED} done)`;
      $("#missionBox", root).innerHTML = `
        <p class="q-text">${question.prompt}</p>${visualHTML(question.visual)}
        <div class="choices">${question.choices.map((c, i) =>
          `<button type="button" class="choice" data-i="${i}">${choiceLabel(c)}</button>`).join("")}</div>`;
    };
    $("#missionBox", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-i]"); if (!btn || btn.disabled) return;
      if (+btn.dataset.i === question.answerIndex) {
        btn.classList.add("right"); round++;
        $$("#missionBox .choice", root).forEach((b) => { b.disabled = true; });
        if (round >= NEED) {
          $("#roundInfo", root).textContent = `(${NEED} of ${NEED} done)`;
          setFeedback(root, "good", "🏆 Trick master!", `${question.why} Three secret weapons, all yours.`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Trick worked!", `${question.why} Next…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 2300);
        }
      } else {
        btn.classList.add("wrong");
        setFeedback(root, "try", "🧠 Which trick fits?", "Missing one piece from a whole? Use Trick 1. Comparing to 1/2? Double the top. Big numbers? Simplify first!");
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    newRound();
  },
  /* 9 — Tricky comparisons (butterfly / cross-multiply) */
  function lesson9(root, complete) {
    let round = 0, current = null, step = 0;
    const NEED = 3;
    const steps = [
      `The bars look almost the same — your eyes can't be trusted here! 👀`,
      `Draw butterfly wings: multiply diagonally. <strong>2 × 15 = 30</strong> on the left…`,
      `…and <strong>3 × 13 = 39</strong> on the right. 39 beats 30!`,
      `So <span class="hl">3/15 &gt; 2/13</span>. Why it works: it's secretly comparing 30/195 and 39/195 — same-size pieces, more pieces wins. The butterfly just skips writing the 195. 🦋`,
    ];
    root.innerHTML = `
      ${mascot(`Some fractions are <em>so</em> close that looking doesn't work — like <strong>2/13 vs 3/15</strong>. For those, meet the <strong>butterfly trick</strong>: multiply diagonally (cross-multiply) and compare the two answers.`)}
      <div class="card">
        <h2>🦋 Watch the butterfly</h2>
        ${visualHTML({ kind: "twoBars", a: [2, 13], b: [3, 15] })}
        <div class="butterfly" id="butterflyBox">
          <span class="bf-frac">${fracHTML(2, 13)}</span>
          <span class="bf-wings" aria-hidden="true">🦋</span>
          <span class="bf-frac">${fracHTML(3, 15)}</span>
        </div>
        <p class="big-text" style="text-align:center;min-height:3.2em" id="stepText">${steps[0]}</p>
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="btn grape" id="stepBtn">Next step ➜</button>
        </div>
      </div>
      <div class="card">
        <h2>⭐ Your mission: butterfly battles</h2>
        <p class="big-text">These are too close to eyeball — cross-multiply! <span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div class="sign-row" id="signRow">
          ${["<", "=", ">"].map((s) => `<button type="button" class="sign-btn" data-sign="${s}" aria-label="sign ${s}">${s}</button>`).join("")}
        </div>
        <div id="fb"></div>
      </div>`;
    $("#stepBtn", root).addEventListener("click", () => {
      step = (step + 1) % steps.length;
      $("#stepText", root).innerHTML = steps[step];
      $("#butterflyBox", root).classList.toggle("flap", step > 0);
      $("#stepBtn", root).textContent = step === steps.length - 1 ? "Watch again ↺" : "Next step ➜";
      beep(560 + step * 90, .09);
    });
    const newRound = () => {
      current = makeQuestion(rng, "crossCompare");
      current.sign = current.choices[current.answerIndex];
      $("#roundInfo", root).textContent = `(${round} of ${NEED} done)`;
      $("#missionBox", root).innerHTML = `
        <p class="q-text" style="text-align:center">${fracHTML(...current.meta.a)} &nbsp;___&nbsp; ${fracHTML(...current.meta.b)}</p>
        ${visualHTML(current.visual)}`;
      $$("#signRow .sign-btn", root).forEach((b) => { b.classList.remove("right", "wrong"); b.disabled = false; });
    };
    $("#signRow", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sign]"); if (!btn || btn.disabled) return;
      if (btn.dataset.sign === current.sign) {
        btn.classList.add("right"); round++;
        $$("#signRow .sign-btn", root).forEach((b) => { b.disabled = true; });
        if (round >= NEED) {
          $("#roundInfo", root).textContent = `(${NEED} of ${NEED} done)`;
          setFeedback(root, "good", "🏆 Butterfly champion!", `${current.why} No fraction pair is too sneaky for you now.`);
          complete();
        } else {
          setFeedback(root, "good", "✅ The butterfly never lies!", `${current.why} Next battle…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 2600);
        }
      } else {
        btn.classList.add("wrong");
        const { a, b } = current.meta;
        setFeedback(root, "try", "🦋 Cross-multiply first",
          `Work out ${a[0]} × ${b[1]} and ${b[0]} × ${a[1]}. The bigger answer belongs to the bigger fraction!`);
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    newRound();
  },

  /* 10 — Fraction math & groups */
  function lesson10(root, complete) {
    let round = 0, question = null;
    const NEED = 4;
    root.innerHTML = `
      ${mascot(`Fractions can DO things! <strong>2/3 of 12 stars</strong> means: split 12 into 3 equal groups, then take 2 groups. And adding pieces is easy when they're the same size — just count them.`)}
      <div class="card">
        <h2>⭐ Try it: fractions of a group</h2>
        <div class="chip-row" id="groupChips">
          ${[[1, 2], [2, 3], [3, 4], [1, 6]].map(([n, d]) =>
            `<button type="button" class="chip" data-n="${n}" data-d="${d}">${n}/${d} of 12</button>`).join("")}
        </div>
        <div id="groupBox"></div>
        <p class="big-text" style="text-align:center" id="groupReadout">Tap one!</p>
      </div>
      <div class="card">
        <h2>🍰 Adding pieces</h2>
        <p class="big-text" style="text-align:center">${fracHTML(2, 8)} + ${fracHTML(3, 8)} = ${fracHTML(5, 8)}</p>
        ${barHTML(2, 8, { label: false })}
        <div style="height:10px"></div>
        ${barHTML(3, 8, { label: false, teal: true })}
        <div style="height:10px"></div>
        ${barHTML(5, 8, { label: false })}
        <p class="big-text" style="text-align:center">Same-size pieces: add the tops (2 + 3 = 5), keep the bottom. The pieces don't change size just because you counted more of them!</p>
      </div>
      <div class="card">
        <h2>⭐ Your mission</h2>
        <p class="big-text"><span id="roundInfo"></span></p>
        <div id="missionBox"></div>
        <div id="fb"></div>
      </div>`;
    $("#groupChips", root).addEventListener("click", (e) => {
      const chip = e.target.closest("[data-n]"); if (!chip) return;
      const n = +chip.dataset.n, d = +chip.dataset.d, total = 12;
      const group = total / d, answer = n * group;
      $$("#groupChips .chip", root).forEach((c) => c.classList.toggle("selected", c === chip));
      $("#groupBox", root).innerHTML = visualHTML({ kind: "counters", total, highlighted: answer });
      $("#groupReadout", root).innerHTML =
        `Split 12 into ${d} groups of ${group}. Take ${n} group${n === 1 ? "" : "s"} → <span class="hl">${fracHTML(n, d)} of 12 = ${answer}</span>`;
      beep(660, .08);
    });
    const newRound = () => {
      question = makeQuestion(rng, pick(rng, ["fractionOfSet", "addFractions", "fractionOfSet", "addFractions"]));
      $("#roundInfo", root).textContent = `(${round} of ${NEED} done)`;
      $("#missionBox", root).innerHTML = `
        <p class="q-text">${question.prompt}</p>${visualHTML(question.visual)}
        <div class="choices">${question.choices.map((c, i) =>
          `<button type="button" class="choice" data-i="${i}">${choiceLabel(c)}</button>`).join("")}</div>`;
    };
    $("#missionBox", root).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-i]"); if (!btn || btn.disabled) return;
      if (+btn.dataset.i === question.answerIndex) {
        btn.classList.add("right"); round++;
        $$("#missionBox .choice", root).forEach((b) => { b.disabled = true; });
        if (round >= NEED) {
          $("#roundInfo", root).textContent = `(${NEED} of ${NEED} done)`;
          setFeedback(root, "good", "🏆 Fraction mathematician!", `${question.why} You finished every mission — the FAST PM3 Practice — fractions test or full mock — is waiting, with a mystery gift for a perfect score! 🎁`);
          complete();
        } else {
          setFeedback(root, "good", "✅ Exactly!", `${question.why} Next…`);
          setTimeout(() => { $("#fb", root).innerHTML = ""; newRound(); }, 2300);
        }
      } else {
        btn.classList.add("wrong");
        setFeedback(root, "try", "🤔 Split first, then take",
          question.type === "fractionOfSet"
            ? "First split the group into equal parts (divide by the bottom number), then take the number of parts on top."
            : "The pieces are the same size — only the top numbers change. The bottom stays put!");
        setTimeout(() => btn.classList.remove("wrong"), 900);
      }
    });
    newRound();
  },
];

/* Animated perfect-score gift, shown on the dashboard (map) once earned. */
function giftHTML(id = "giftBanner") {
  if (!progress.perfectGift) return "";
  const times = progress.perfectGift.count || 1;
  return `<button type="button" class="gift-banner" id="${id}"
      aria-label="Perfect score gift. Tap for confetti.">
    <span class="gift-rays" aria-hidden="true"></span>
    <span class="gift-sparkle s1" aria-hidden="true">✨</span>
    <span class="gift-sparkle s2" aria-hidden="true">⭐</span>
    <span class="gift-sparkle s3" aria-hidden="true">✨</span>
    <span class="gift-sparkle s4" aria-hidden="true">💫</span>
    <span class="gift-emoji" aria-hidden="true">🎁</span>
    <span class="gift-text"><strong>Perfect Score Gift! 🏆</strong>
      <small>You answered every exam question right${times > 1 ? ` — ${times} times!` : ""} Tap for confetti 🎉</small></span>
    <span class="gift-trophy" aria-hidden="true">👑</span>
  </button>`;
}

/* ---------------- map & lesson shell ---------------- */
function showMap() {
  const doneCount = LESSONS.filter((_, i) => progress.done[i]).length;
  app.innerHTML = `
    <section class="hero">
      <h1>Your <span class="rainbow">Fraction Adventure</span> 🗺️</h1>
      <p>Ten missions, from pizza slices to fraction tricks — then a real exam-style quiz.
      ${doneCount ? `You've finished <strong>${doneCount} of ${LESSONS.length}</strong> missions. Keep going!` : "Start with Mission 1, or jump anywhere you like."}</p>
    </section>
    ${giftHTML()}
    <section class="map">
      ${LESSONS.map((l, i) => `
        <button type="button" class="level-card ${l.color}" data-lesson="${i}" style="animation-delay:${i * 0.07}s">
          <span class="num">${i + 1}</span>
          ${progress.done[i] ? `<span class="done-badge" title="Mission complete">⭐</span>` : ""}
          <span class="icon">${l.icon}</span><h2>${l.title}</h2><p>${l.blurb}</p>
        </button>`).join("")}
      <button type="button" class="level-card quiz-card" data-quiz="1" style="animation-delay:.45s">
        <span class="num" style="background:var(--sun);color:var(--ink)">🎓</span>
        ${bestForMode("fractions") || bestForMode("full") ? `<span class="done-badge" title="Best fractions score">🏅 ${bestForMode("fractions") || bestForMode("full")}</span>` : ""}
        <span class="icon">📝</span><h2>FAST PM3 Practice</h2>
        <p>Florida-style end-of-year practice: a 15-question fractions test, or a full 36-question mock across all four categories.
        ${progress.perfectGift ? "Your perfect-score gift is on the dashboard above 🎁" : "Get every question right to unlock a mystery gift 🎁"}</p>
      </button>
    </section>`;
  app.removeEventListener("click", mapClick);
  app.addEventListener("click", mapClick);
  scrollTop();
}
function mapClick(e) {
  if (e.target.closest("#giftBanner")) { confetti(120); soundGood(); return; }
  const lesson = e.target.closest("[data-lesson]");
  const quiz = e.target.closest("[data-quiz]");
  if (lesson) { app.removeEventListener("click", mapClick); showLesson(+lesson.dataset.lesson); }
  else if (quiz) { app.removeEventListener("click", mapClick); showQuizIntro(); }
}

function showLesson(idx) {
  const lesson = LESSONS[idx];
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="backBtn">🗺️ Map</button>
        <h1>${lesson.icon} ${lesson.title}</h1>
        <div class="dots">${LESSONS.map((_, i) =>
          `<span class="${i === idx ? "on" : progress.done[i] ? "done" : ""}"></span>`).join("")}</div>
      </div>
      <div id="lessonBody"></div>
      <div class="btn-row" id="lessonNext"></div>
    </section>`;
  $("#backBtn").addEventListener("click", showMap);
  let completed = false;
  lessonRenderers[idx]($("#lessonBody"), () => {
    if (completed) return; completed = true;
    if (!progress.done[idx]) { progress.done[idx] = true; store.save(progress); awardStars(5); }
    confetti(60);
    const next = idx + 1 < LESSONS.length
      ? `<button type="button" class="btn" id="nextBtn">Next mission: ${LESSONS[idx + 1].title} ➜</button>`
      : `<button type="button" class="btn grape" id="nextBtn">🎓 Take the FAST PM3 Practice!</button>`;
    $("#lessonNext").innerHTML = `${next}<button type="button" class="btn ghost" id="mapBtn">Back to map 🗺️</button>`;
    $("#nextBtn").addEventListener("click", () =>
      idx + 1 < LESSONS.length ? showLesson(idx + 1) : showQuizIntro());
    $("#mapBtn").addEventListener("click", showMap);
    $("#lessonNext").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  scrollTop();
}

/* ---------------- FAST PM3-style exam ---------------- */
const SKILL_TO_LESSON = {
  "Unit fractions": 1, "Representing fractions": 3, "Fractions as unit-fraction sums": 5,
  "Fractions greater than one": 5, "Fraction word form": 3, "Comparing fractions": 4,
  "Fractions on a number line": 2, "Ordering fractions": 4, "Equivalent fractions": 3,
};
let quiz = null;
const EXAM_MODES = {
  fractions: { title: "FAST Fractions Practice", icon: "🍕", total: 15,
    blurb: "The Fractional Reasoning slice of the real test: 15 questions across all five fraction benchmarks (MA.3.FR.1.1–2.2), in real FAST formats.",
    pace: "Aim for about 25 minutes — the pace of the real PM3." },
  full: { title: "FAST PM3 Full Mock", icon: "🎓", total: 36,
    blurb: "A full end-of-year mock: 36 questions, 9 from each of the four reporting categories, just like the real blueprint (35–40 questions).",
    pace: "The real PM3 allows up to 100 minutes. Take breaks between sittings if you need to — just don't peek at answers!" },
};
function bestForMode(mode) {
  const best = (progress.bestExams && progress.bestExams[mode]) ||
    (mode === "fractions" ? progress.bestExam : null);
  return best ? `${best.score}/${best.total}` : null;
}
/* Render a prompt with stacked fractions (prompts are plain text). */
function promptHTML(text) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.replace(/(\d+)\/(\d+)/g, (_, n, d) => fracHTML(n, d));
}
const LETTERS = ["A", "B", "C", "D", "E", "F"];
function examChoiceHTML(c, i, selected, multi = false) {
  return `<button type="button" class="choice exam-choice${selected ? " selected" : ""}"
    data-i="${i}" aria-pressed="${selected}">
    <span class="choice-letter">${LETTERS[i]}</span>
    <span class="choice-body">${Array.isArray(c) ? fracHTML(c[0], c[1]) : promptHTML(String(c))}</span>
    ${multi ? `<span class="choice-check">${selected ? "☑" : "☐"}</span>` : ""}
  </button>`;
}

function showQuizIntro() {
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="backBtn">🗺️ Map</button>
        <h1>🎓 FAST PM3 Practice</h1>
      </div>
      <div class="card">
        ${mascot(`This is built like Florida's real end-of-year test, the <strong>FAST PM3</strong>: questions in the same formats (multiple choice A–D, select-all, dropdowns, typing answers, shading models, plotting points), no calculator, and no hints until the end. You can flag questions 🚩 and go back to change answers. Get <strong>every question right</strong> to earn the mystery gift 🎁`)}
        <div class="mode-grid">
          ${Object.entries(EXAM_MODES).map(([mode, m]) => `
            <button type="button" class="mode-card" data-mode="${mode}">
              <span class="mode-icon">${m.icon}</span>
              <strong>${m.title}</strong>
              <span>${m.blurb}</span>
              <small>${m.pace}${bestForMode(mode) ? ` Best so far: 🏅 ${bestForMode(mode)}.` : ""}</small>
            </button>`).join("")}
        </div>
        <p class="big-text" style="text-align:center">📝 Tip from the real test: you get blank scratch paper — grab some! Drawing number lines and models is a superpower.</p>
      </div>
    </section>`;
  $("#backBtn").addEventListener("click", showMap);
  $$("[data-mode]").forEach((b) => b.addEventListener("click", () => startQuiz(b.dataset.mode)));
  scrollTop();
}

function startQuiz(mode = "fractions") {
  const questions = mode === "full" ? generateFullMock(rng) : generateQuiz(rng);
  quiz = { mode, questions, answers: Array(questions.length).fill(null),
    flags: Array(questions.length).fill(false),
    current: 0, startedAt: Date.now(), timerId: null };
  trySubmit.warned = false;
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="quitBtn">🗺️ Map</button>
        <h1>${EXAM_MODES[mode].icon} ${EXAM_MODES[mode].title}</h1>
        <span class="timer" id="timer">⏱ 0:00</span>
      </div>
      <div class="card exam-card">
        <div class="quiz-top">
          <strong id="qCounter"></strong>
          <div class="progress-track"><div class="progress-fill" id="progressFill"></div></div>
          <button type="button" class="btn ghost flag-btn" id="flagBtn">🚩 Flag</button>
        </div>
        <div class="q-dots" id="qDots"></div>
        <div id="qBody"></div>
        <div class="btn-row">
          <button type="button" class="btn ghost" id="prevBtn">⬅ Back</button>
          <button type="button" class="btn" id="nextBtn">Next ➜</button>
          <button type="button" class="btn coral" id="submitBtn" style="margin-left:auto">Finish &amp; see score 🏁</button>
        </div>
        <div id="submitWarn"></div>
      </div>
    </section>`;
  $("#quitBtn").addEventListener("click", () => { stopTimer(); showMap(); });
  $("#prevBtn").addEventListener("click", () => { if (quiz.current > 0) { quiz.current--; drawQuestion(); } });
  $("#nextBtn").addEventListener("click", () => {
    if (quiz.current < quiz.questions.length - 1) { quiz.current++; drawQuestion(); }
  });
  $("#flagBtn").addEventListener("click", () => {
    quiz.flags[quiz.current] = !quiz.flags[quiz.current]; drawQuestion();
  });
  $("#submitBtn").addEventListener("click", trySubmit);
  quiz.timerId = setInterval(() => {
    const s = Math.floor((Date.now() - quiz.startedAt) / 1000);
    const t = $("#timer"); if (t) t.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }, 500);
  drawQuestion(); scrollTop();
}
const stopTimer = () => { if (quiz && quiz.timerId) clearInterval(quiz.timerId); };

function plotLineHTML(q, answer) {
  const { d, max } = q.plot;
  const ticks = Array.from({ length: max * d + 1 }, (_, i) => {
    const whole = i % d === 0;
    return `<button type="button" class="plot-tick${whole ? " whole" : ""}${answer === i ? " chosen" : ""}"
      data-tick="${i}" style="left:${(i / (max * d)) * 100}%"
      aria-label="Point at ${i} of ${d} parts">${whole ? `<span class="plot-label">${i / d}</span>` : ""}</button>`;
  }).join("");
  return `<div class="plot-line"><div class="plot-axis"></div>${ticks}
    ${answer !== null && answer !== undefined ? `<div class="plot-point" style="left:${(answer / (max * d)) * 100}%">📍</div>` : ""}</div>`;
}

function questionBodyHTML(q, answer) {
  const head = `<p class="q-text">${promptHTML(q.prompt)}</p>${visualHTML(q.visual)}`;
  switch (q.format) {
    case "multi":
      return `${head}<div class="choices exam-choices" id="qChoices">
        ${q.choices.map((c, i) => examChoiceHTML(c, i, Array.isArray(answer) && answer.includes(i), true)).join("")}</div>
        <p class="exam-hint">Select exactly ${q.answerIndices.length} answers.</p>`;
    case "dropdown":
      return `${head}<div class="dropdown-row"><select id="qDropdown" class="exam-select" aria-label="Select your answer">
        <option value="">Select…</option>
        ${q.choices.map((c, i) => `<option value="${i}"${answer === i ? " selected" : ""}>${choiceText(c)}</option>`).join("")}
        </select></div>`;
    case "entry":
      return q.entry.kind === "fraction"
        ? `${head}<div class="entry-frac">
            <input id="entryN" inputmode="numeric" autocomplete="off" aria-label="Numerator"
              value="${Array.isArray(answer) ? answer[0] : ""}">
            <span class="entry-bar"></span>
            <input id="entryD" inputmode="numeric" autocomplete="off" aria-label="Denominator"
              value="${Array.isArray(answer) ? answer[1] : ""}"></div>`
        : `${head}<div class="dropdown-row"><input id="entryNum" class="exam-entry" inputmode="numeric"
            autocomplete="off" aria-label="Enter your answer" value="${answer ?? ""}"></div>`;
    case "model": {
      const shaded = answer ?? 0;
      return `${head}<div class="q-visual"><div class="bar" role="group" aria-label="Shade the fraction model">
        ${Array.from({ length: q.model.d }, (_, i) =>
          `<button type="button" class="cell${i < shaded ? " on" : ""}" data-cell="${i}"
            aria-label="Part ${i + 1} of ${q.model.d}"></button>`).join("")}</div>
        <div class="bar-label"><span>0</span><span>${shaded} of ${q.model.d} shaded</span><span>1 whole</span></div></div>`;
    }
    case "plot":
      return `${head}<div class="q-visual plot-wrap">${plotLineHTML(q, answer)}</div>`;
    case "order": {
      const chosen = Array.isArray(answer) ? answer : [];
      return `${head}
        <div class="order-answer">${chosen.length
          ? chosen.map((i) => `<span class="order-chip">${choiceText(q.choices[i])}</span>`).join('<span class="order-arrow">→</span>')
          : `<span class="exam-hint">Click the fractions below in order…</span>`}</div>
        <div class="choices exam-choices" id="qChoices">
        ${q.choices.map((c, i) => examChoiceHTML(c, i, chosen.includes(i))).join("")}</div>
        <div class="btn-row"><button type="button" class="btn ghost" id="orderReset">Start over ↺</button></div>`;
    }
    case "matching":
      return `${head}<table class="match-table"><thead><tr><th>Statement</th><th>True</th><th>False</th></tr></thead>
        <tbody>${q.rows.map((r, i) => `<tr><td>${promptHTML(r.label)}</td>
          ${[true, false].map((v) => `<td><button type="button" class="match-btn${Array.isArray(answer) && answer[i] === v ? " selected" : ""}"
            data-row="${i}" data-val="${v}" aria-label="${v} for statement ${i + 1}">${v ? "✔" : "✘"}</button></td>`).join("")}
          </tr>`).join("")}</tbody></table>`;
    case "twoPart":
      return `${head}${q.parts.map((part, pi) => `
        <div class="two-part"><p class="q-text part-prompt">${promptHTML(part.prompt)}</p>
        <div class="choices exam-choices" data-part="${pi}">
          ${part.choices.map((c, i) => examChoiceHTML(c, i, Array.isArray(answer) && answer[pi] === i)).join("")}
        </div></div>`).join("")}`;
    default: // mc
      return `${head}<div class="choices exam-choices" id="qChoices">
        ${q.choices.map((c, i) => examChoiceHTML(c, i, answer === i)).join("")}</div>`;
  }
}

function drawQuestion() {
  const total = quiz.questions.length;
  const q = quiz.questions[quiz.current];
  const answered = quiz.questions.filter((qq, i) => isAnswered(qq, quiz.answers[i])).length;
  $("#qCounter").textContent = `Question ${quiz.current + 1} of ${total}`;
  $("#progressFill").style.width = `${(answered / total) * 100}%`;
  $("#flagBtn").textContent = quiz.flags[quiz.current] ? "🚩 Flagged" : "🏳️ Flag";
  $("#flagBtn").classList.toggle("flagged", quiz.flags[quiz.current]);
  $("#qDots").innerHTML = quiz.questions.map((qq, i) =>
    `<button type="button" class="q-dot${i === quiz.current ? " current" : ""}${isAnswered(qq, quiz.answers[i]) ? " answered" : ""}${quiz.flags[i] ? " flagged" : ""}"
      data-q="${i}" aria-label="Go to question ${i + 1}${isAnswered(qq, quiz.answers[i]) ? ", answered" : ""}${quiz.flags[i] ? ", flagged" : ""}">${i + 1}</button>`).join("");
  $("#qBody").innerHTML = questionBodyHTML(q, quiz.answers[quiz.current]);
  $("#prevBtn").disabled = quiz.current === 0;
  $("#nextBtn").disabled = quiz.current === total - 1;
  $("#submitWarn").innerHTML = "";
  $$("#qDots .q-dot").forEach((dot) => dot.addEventListener("click", () => {
    quiz.current = +dot.dataset.q; drawQuestion();
  }));
  bindQuestionInputs(q);
}

function setAnswer(value, redraw = true) {
  quiz.answers[quiz.current] = value;
  beep(620, .07);
  if (redraw) drawQuestion();
  else { // refresh dots/progress without stealing focus from an input
    const total = quiz.questions.length;
    const answered = quiz.questions.filter((qq, i) => isAnswered(qq, quiz.answers[i])).length;
    $("#progressFill").style.width = `${(answered / total) * 100}%`;
  }
}

function bindQuestionInputs(q) {
  const answer = quiz.answers[quiz.current];
  if (q.format === "mc") {
    $$("#qChoices .choice").forEach((btn) => btn.addEventListener("click", () => setAnswer(+btn.dataset.i)));
  } else if (q.format === "multi") {
    $$("#qChoices .choice").forEach((btn) => btn.addEventListener("click", () => {
      const cur = new Set(Array.isArray(answer) ? answer : []);
      const i = +btn.dataset.i;
      cur.has(i) ? cur.delete(i) : cur.add(i);
      setAnswer([...cur]);
    }));
  } else if (q.format === "dropdown") {
    $("#qDropdown").addEventListener("change", (e) =>
      setAnswer(e.target.value === "" ? null : +e.target.value));
  } else if (q.format === "entry") {
    if (q.entry.kind === "fraction") {
      const read = () => setAnswer([$("#entryN").value.trim(), $("#entryD").value.trim()], false);
      $("#entryN").addEventListener("input", read);
      $("#entryD").addEventListener("input", read);
    } else {
      $("#entryNum").addEventListener("input", (e) => setAnswer(e.target.value.trim(), false));
    }
  } else if (q.format === "model") {
    $$("#qBody [data-cell]").forEach((cell) => cell.addEventListener("click", () => {
      const i = +cell.dataset.cell;
      setAnswer(answer === i + 1 ? i : i + 1); // click the edge again to unshade one
    }));
  } else if (q.format === "plot") {
    $$("#qBody [data-tick]").forEach((tick) => tick.addEventListener("click", () =>
      setAnswer(+tick.dataset.tick)));
  } else if (q.format === "order") {
    $$("#qChoices .choice").forEach((btn) => btn.addEventListener("click", () => {
      const cur = Array.isArray(answer) ? [...answer] : [];
      const i = +btn.dataset.i;
      if (!cur.includes(i) && cur.length < q.choices.length) cur.push(i);
      setAnswer(cur);
    }));
    const reset = $("#orderReset");
    if (reset) reset.addEventListener("click", () => setAnswer([]));
  } else if (q.format === "matching") {
    $$("#qBody .match-btn").forEach((btn) => btn.addEventListener("click", () => {
      const cur = Array.isArray(answer) ? [...answer] : Array(q.rows.length).fill(null);
      cur[+btn.dataset.row] = btn.dataset.val === "true";
      setAnswer(cur);
    }));
  } else if (q.format === "twoPart") {
    $$("#qBody [data-part]").forEach((group) => {
      const pi = +group.dataset.part;
      $$(".choice", group).forEach((btn) => btn.addEventListener("click", () => {
        const cur = Array.isArray(answer) ? [...answer] : Array(q.parts.length).fill(null);
        cur[pi] = +btn.dataset.i;
        setAnswer(cur);
      }));
    });
  }
}

function trySubmit() {
  const missing = quiz.questions
    .map((q, i) => (isAnswered(q, quiz.answers[i]) ? null : i + 1)).filter(Boolean);
  const flagged = quiz.flags.map((f, i) => (f ? i + 1 : null)).filter(Boolean);
  if ((missing.length || flagged.length) && !trySubmit.warned) {
    trySubmit.warned = true;
    const bits = [];
    if (missing.length) bits.push(`Question${missing.length > 1 ? "s" : ""} ${missing.join(", ")} still need${missing.length > 1 ? "" : "s"} an answer.`);
    if (flagged.length) bits.push(`You flagged question${flagged.length > 1 ? "s" : ""} ${flagged.join(", ")} to review.`);
    $("#submitWarn").innerHTML = feedbackHTML("try", "✋ Before you hand it in…",
      `${bits.join(" ")} Tap a number above to jump there, or press Finish again to hand it in anyway.`);
    soundTry();
    return;
  }
  trySubmit.warned = false;
  finishQuiz();
}

function finishQuiz() {
  stopTimer();
  const seconds = Math.round((Date.now() - quiz.startedAt) / 1000);
  const total = quiz.questions.length;
  const score = quiz.questions.filter((q, i) => isCorrectAnswer(q, quiz.answers[i])).length;
  const perfect = score === total;
  progress.bestExams = progress.bestExams || {};
  if (!progress.bestExams[quiz.mode] || score > progress.bestExams[quiz.mode].score) {
    progress.bestExams[quiz.mode] = { score, total };
  }
  if (perfect) {
    progress.perfectGift = {
      count: (progress.perfectGift && progress.perfectGift.count || 0) + 1,
      total, at: new Date().toISOString(),
    };
  }
  store.save(progress);
  awardStars(score + (perfect ? 10 : 0));
  if (perfect) { confetti(220); soundGood(); setTimeout(() => confetti(140), 700); }
  else if (score / total >= 0.7) { confetti(140); soundGood(); }
  const stars = score / total >= 0.9 ? "⭐⭐⭐" : score / total >= 0.7 ? "⭐⭐" : score / total >= 0.45 ? "⭐" : "🌱";
  const cheer = perfect ? "PERFECT SCORE! Every single question! You unlocked the mystery gift! 🎁👑"
    : score / total >= 0.8 ? "Amazing work — that's strong PM3 territory! 🎉"
    : score / total >= 0.6 ? "Great job! Check the breakdown below to see what to practice next 💪"
    : score / total >= 0.4 ? "Good effort! The explanations below are where the learning happens 🌱"
    : "Every expert started somewhere. Read the explanations, replay a mission, and try again — you've got this! 🦊";
  // breakdown by reporting category and by benchmark
  const byCategory = {}, byBenchmark = {};
  quiz.questions.forEach((q, i) => {
    const ok = isCorrectAnswer(q, quiz.answers[i]);
    for (const [map, key] of [[byCategory, q.category], [byBenchmark, q.benchmark]]) {
      map[key] = map[key] || { right: 0, total: 0 };
      map[key].total++; if (ok) map[key].right++;
    }
  });
  const breakdownRows = (map) => Object.entries(map).map(([key, v]) => `
    <div class="breakdown-row"><span>${key}</span>
      <span class="breakdown-bar"><span style="width:${(v.right / v.total) * 100}%"></span></span>
      <strong>${v.right}/${v.total}</strong></div>`).join("");
  const missedSkills = [...new Set(quiz.questions
    .filter((q, i) => !isCorrectAnswer(q, quiz.answers[i]) && SKILL_TO_LESSON[q.skill] !== undefined)
    .map((q) => q.skill))];
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="backBtn">🗺️ Map</button>
        <h1>${EXAM_MODES[quiz.mode].icon} ${EXAM_MODES[quiz.mode].title} — Results</h1>
      </div>
      <div class="card">
        <div class="score-hero">
          <span class="trophy">${perfect ? "👑" : score / total >= 0.7 ? "🏆" : score / total >= 0.4 ? "🎖️" : "🌱"}</span>
          <div class="score-stars">${stars}</div>
          <h2>${score} out of ${total}</h2>
          <p class="big-text">${cheer}</p>
          ${perfect ? giftHTML("giftResults") : ""}
          <p>⏱ Time: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} · Best score: ${bestForMode(quiz.mode)}</p>
        </div>
        <h3>📊 By reporting category</h3>
        ${breakdownRows(byCategory)}
        <h3>🎯 By benchmark</h3>
        ${breakdownRows(byBenchmark)}
        ${missedSkills.length ? `<p class="big-text" style="text-align:center">Want to get stronger? Replay:
          ${missedSkills.map((s) => `<button type="button" class="chip" data-practice="${SKILL_TO_LESSON[s]}">${LESSONS[SKILL_TO_LESSON[s]].icon} ${s}</button>`).join(" ")}</p>` : ""}
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="btn grape" id="againBtn">New test, new questions 🎲</button>
          <button type="button" class="btn ghost" id="modesBtn">Choose a test 📝</button>
          <button type="button" class="btn ghost" id="mapBtn">Back to map 🗺️</button>
        </div>
      </div>
      <div class="card">
        <h2>🔍 Review every question</h2>
        ${quiz.questions.map((q, i) => {
          const ok = isCorrectAnswer(q, quiz.answers[i]);
          return `<div class="review-item ${ok ? "ok" : "miss"}">
            <div class="r-q">${ok ? "✅" : "❌"} ${i + 1}. ${promptHTML(q.prompt)}
              <span class="benchmark-tag">${q.benchmark} · ${q.category}</span></div>
            ${q.format === "twoPart" ? q.parts.map((p) => `<p class="r-part">${promptHTML(p.prompt)}</p>`).join("") : ""}
            ${visualHTML(q.visual)}
            <div class="r-why">Your answer: <strong>${promptHTML(studentAnswerText(q, quiz.answers[i]))}</strong>${ok ? "" : ` · Correct answer: <strong>${promptHTML(correctAnswerText(q))}</strong>`}<br>${promptHTML(q.why)}</div>
          </div>`;
        }).join("")}
      </div>
    </section>`;
  $("#backBtn").addEventListener("click", showMap);
  $("#mapBtn").addEventListener("click", showMap);
  $("#modesBtn").addEventListener("click", showQuizIntro);
  $("#againBtn").addEventListener("click", () => startQuiz(quiz.mode));
  const giftBtn = $("#giftResults");
  if (giftBtn) giftBtn.addEventListener("click", () => { confetti(160); soundGood(); });
  $$("[data-practice]").forEach((b) => b.addEventListener("click", () => showLesson(+b.dataset.practice)));
  scrollTop();
}

$("#brandBtn").addEventListener("click", showMap);
showMap();
}
