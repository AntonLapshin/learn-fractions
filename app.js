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
const NUM_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const DENOM_WORDS = { 2: ["half", "halves"], 3: ["third", "thirds"], 4: ["fourth", "fourths"],
  5: ["fifth", "fifths"], 6: ["sixth", "sixths"], 8: ["eighth", "eighths"],
  10: ["tenth", "tenths"], 12: ["twelfth", "twelfths"] };
const commas = (x) => x.toLocaleString("en-US");
const uniqueBy = (arr, key) => arr.filter((o, i) => arr.findIndex((x) => key(x) === key(o)) === i);

/* Generic A-D choices: correct + unique distractors, shuffled. */
function makeChoices(rng, correct, distractors) {
  const key = (c) => JSON.stringify(c);
  const seen = new Set([key(correct)]);
  const ds = [];
  for (const d of shuffle(rng, distractors)) {
    if (ds.length >= 3) break;
    if (!seen.has(key(d))) { seen.add(key(d)); ds.push(d); }
  }
  // Fallback distractors must still look like real answers: vary the
  // first number in the correct answer (keeping units/format), swap a
  // comparison word, or change a number word. Never emit placeholders.
  const variants = [];
  if (typeof correct === "number") {
    variants.push(correct + 1, correct - 1, correct + 2, correct + 10, correct - 2);
  } else if (typeof correct === "string") {
    const numMatch = correct.match(/\d[\d,]*/);
    if (numMatch) {
      const base = +numMatch[0].replace(/,/g, "");
      const hadComma = numMatch[0].includes(",");
      for (const delta of [1, -1, 2, 10, -2, 100, -10]) {
        const v = base + delta;
        if (v < 0) continue;
        variants.push(correct.replace(numMatch[0], hadComma ? commas(v) : String(v)));
      }
    }
    const swaps = [[">", "<"], ["<", ">"], ["true", "false"], ["false", "true"],
      ["greater", "less"], ["less", "greater"], ["more", "fewer"], ["fewer", "more"]];
    for (const [a, b] of swaps) if (correct.includes(a)) variants.push(correct.replace(a, b));
    const wordNums = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    for (const w of wordNums) {
      if (new RegExp(`\\b${w}\\b`).test(correct)) {
        for (const other of wordNums) {
          if (other !== w) variants.push(correct.replace(new RegExp(`\\b${w}\\b`), other));
        }
        break;
      }
    }
    variants.push("None of these");
  }
  for (const d of variants) {
    if (ds.length >= 3) break;
    if (!seen.has(key(d))) { seen.add(key(d)); ds.push(d); }
  }
  const choices = shuffle(rng, [correct, ...ds]);
  return { choices, answerIndex: choices.findIndex((c) => key(c) === key(correct)) };
}
const fastQ = (o) => Object.assign(
  { format: "mc", category: "Fractional Reasoning", visual: null }, o);

/* Difficulty tiers and the practice score estimate.
   Calibration note (2026-12-22): tier anchors used to sit at the level
   thresholds (tier 5 = 230), so 30/36 mostly-hard items estimated 248,
   deep Level 5 — not credible for a student whose real FAST score is
   206 (Level 3). Generated Grade 3 items, even the hard variants, are
   easier than their nominal tier suggested, so anchors now sit lower
   and the estimate is a Bayesian posterior mean with a prior, which
   shrinks extreme runs toward the starting estimate. Anchors are set
   so an on-level (206) student answers roughly two-thirds correct,
   like Emma's real 24/35; a 30/36 run on tier-4/5 items now estimates
   in the mid Level 4 range instead of 248. */
const DIFFICULTY_SCORES = { 1: 160, 2: 172, 3: 184, 4: 196, 5: 208 };
function difficultyForTheta(theta) {
  // Tiers span the scale a Grade 3 student can plausibly reach, so the
  // engine keeps moving at Emma's level (~206 -> tier 4, streaks -> 5,
  // misses -> 3) instead of saturating at the top tier.
  if (theta < 166) return 1;
  if (theta < 178) return 2;
  if (theta < 190) return 3;
  if (theta < 204) return 4;
  return 5;
}
function updateAbility(theta, item, correct, index = 0) {
  const b = item.difficultyScore || DIFFICULTY_SCORES[item.difficulty || 3];
  const expected = 1 / (1 + Math.exp(-(theta - b) / 10));
  const k = 13 / (1 + index / 22);
  return Math.max(140, Math.min(260, theta + k * ((correct ? 1 : 0) - expected)));
}
/* Practice estimate only: Bayesian posterior mean over the scale grid,
   prior centered on the starting estimate (last practice score or 203).
   Not an official FAST scale score. */
function estimateWithUncertainty(responses, startTheta = 200) {
  let weighted = 0, total = 0, weightedSq = 0;
  for (let theta = 140; theta <= 260; theta++) {
    // Weak prior: history informs the start, it must not anchor the result.
    let logPost = -0.5 * ((theta - startTheta) / 34) ** 2;
    for (const r of responses) {
      const b = r.difficultyScore || DIFFICULTY_SCORES[r.difficulty || 3];
      const p = 1 / (1 + Math.exp(-(theta - b) / 10));
      logPost += Math.log(r.correct ? p : 1 - p);
    }
    const w = Math.exp(logPost);
    weighted += theta * w; weightedSq += theta * theta * w; total += w;
  }
  const mean = weighted / total;
  const sd = Math.sqrt(Math.max(0, weightedSq / total - mean * mean));
  return { score: Math.round(mean), sd: Math.round(sd * 10) / 10 };
}
function estimateScaleScore(responses, startTheta = 200) {
  return estimateWithUncertainty(responses, startTheta).score;
}
function levelForScore(score) {
  return score >= 225 ? 5 : score >= 209 ? 4 : score >= 198 ? 3 : score >= 183 ? 2 : 1;
}
function percentileForScore(score) {
  // Rough normal approximation around the Florida PM2 average (190).
  const z = (score - 190) / 17;
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t *
    Math.exp(-z * z / 2);
  const cdf = 0.5 * (1 + (z >= 0 ? erf : -erf));
  return Math.max(1, Math.min(99, Math.round(cdf * 100)));
}

/* Harder (tier 4-5) Fractional Reasoning variants, modeled on the style
   of Florida's released Grade 3 items: inverse problems, translation
   between representations, points on separate number lines, mixed
   numbers, and distractors built from real misconceptions. Still inside
   the benchmarks: denominators 2,3,4,5,6,8,10,12; same-numerator or
   same-denominator comparisons; equivalence identified at or below 1. */
function makeHardFractionQuestion(rng, type, difficulty, FQ, name) {
  const hard = difficulty >= 5;
  switch (type) {
    case "unitModel": {
      const d = pick(rng, [6, 8, 10, 12]);
      const k = randInt(rng, 2, Math.min(5, d - 2));
      const { choices, answerIndex } = fractionChoices(rng, [1, d],
        [[k, d], [1, k], [k, d - k], [1, d - k]]);
      return FQ({ type, benchmark: "MA.3.FR.1.1", skill: "Unit fractions",
        visual: { kind: "bar", n: k, d },
        prompt: `The model is divided into equal parts and ${k} parts are shaded. What fraction of the whole is ONE part?`,
        choices, answerIndex, meta: { d, k },
        why: `The whole is split into ${d} equal parts, so each single part is the unit fraction 1/${d} — no matter how many parts are shaded.` });
    }
    case "unitSet": {
      const d = pick(rng, [3, 4, 5, 6]);
      const per = randInt(rng, 2, 4);
      const total = d * per;
      const { choices, answerIndex } = fractionChoices(rng, [1, d],
        [[per, total], [1, total], [per, d], [d - 1, d]]);
      return FQ({ type, benchmark: "MA.3.FR.1.1", skill: "Unit fractions",
        visual: { kind: "counters", total, highlighted: per },
        prompt: `${name} has ${total} marbles. ${per} of the marbles are blue. The blue marbles are one equal group when the marbles are split into ${d} equal groups. What fraction of the marbles is blue?`,
        choices, answerIndex, meta: { d, per, total },
        why: `${total} marbles split into ${d} equal groups gives ${per} per group. One group out of ${d} is 1/${d} of the marbles.` });
    }
    case "fractionModel": {
      const d = pick(rng, [3, 4, 5, 6, 8]);
      const n = randInt(rng, d + 1, 2 * d - 1);
      return FQ({ type, format: "model", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
        prompt: `Shade the models to show ${F(n, d)}. Each bar is one whole divided into ${d} equal parts. Click parts to shade them.`,
        model: { d, wholes: 2, answer: n }, meta: { n, d },
        why: `${F(n, d)} is ${n} parts of size 1/${d}: one full whole (${d} parts) plus ${n - d} more parts.` });
    }
    case "unitSum": {
      const d = pick(rng, FAST_DENOMS);
      const m = randInt(rng, 4, hard ? 11 : 9);
      if (rng() < 0.5) {
        return FQ({ type, format: "entry", benchmark: "MA.3.FR.1.2", skill: "Fractions as unit-fraction sums",
          prompt: `${name} writes the same unit fraction ${m} times and adds them all together. The sum is ${F(m, d)}. Enter the unit fraction ${name} wrote.`,
          entry: { kind: "fraction", answer: [1, d] }, meta: { m, d },
          why: `${F(m, d)} is ${m} copies of the unit fraction 1/${d}, so the fraction added each time is 1/${d}.` });
      }
      const { choices, answerIndex } = makeChoices(rng, String(m),
        [String(d), String(m + 1), String(Math.max(2, m - 1))]);
      return FQ({ type, benchmark: "MA.3.FR.1.2", skill: "Fractions as unit-fraction sums",
        prompt: `How many copies of the unit fraction 1/${d} are needed to make ${F(m, d)}?`,
        choices, answerIndex, meta: { m, d },
        why: `The numerator counts the unit fractions: ${F(m, d)} is ${m} copies of 1/${d}.` });
    }
    case "unitSumEntry": {
      const d = pick(rng, [3, 4, 5, 6, 8]);
      const laps = randInt(rng, d + 2, d + 5);
      const done = randInt(rng, 2, d);
      const left = laps - done;
      return FQ({ type, format: "entry", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
        prompt: `${name} plans to walk ${laps} laps. Each lap is 1/${d} mile. ${name} has finished ${done} laps. Enter the distance, in miles, that ${name} still has to walk, as a fraction.`,
        entry: { kind: "fraction", answer: [left, d] }, meta: { d, laps, done, left },
        why: `${laps} − ${done} = ${left} laps remain. ${left} copies of 1/${d} mile is ${F(left, d)} miles.` });
    }
    case "wordForm": {
      const d = pick(rng, FAST_DENOMS);
      const whole = randInt(rng, 1, 3);
      const n = randInt(rng, 1, d - 1);
      const word = `${NUM_WORDS[whole]} and ${NUM_WORDS[n]}-${DENOM_WORDS[d][n === 1 ? 0 : 1]}`;
      const total = whole * d + n;
      const { choices, answerIndex } = makeChoices(rng, word, [
        `${NUM_WORDS[Math.min(total, 12)]}-${DENOM_WORDS[d][1]}`,
        `${NUM_WORDS[whole]} and ${NUM_WORDS[n]}-${DENOM_WORDS[d === 12 ? 10 : FAST_DENOMS[FAST_DENOMS.indexOf(d) + 1]][1]}`,
        `${NUM_WORDS[n]} and ${NUM_WORDS[whole]}-${DENOM_WORDS[d][1]}`]);
      return FQ({ type, benchmark: "MA.3.FR.1.3", skill: "Fraction word form",
        prompt: `How is the mixed number ${whole} ${F(n, d)} written in word form?`,
        choices, answerIndex, meta: { whole, n, d },
        why: `${whole} ${F(n, d)} is read as “${word}”.` });
    }
    case "numeralWord": {
      const d = pick(rng, FAST_DENOMS);
      const whole = randInt(rng, 1, 2);
      const n = randInt(rng, 1, d - 1);
      const correct = `${whole} ${F(n, d)}`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        `${whole} ${F(d, n + d)}`, `${n} ${F(whole, d)}`, F(whole * d + n, d === 12 ? 10 : FAST_DENOMS[FAST_DENOMS.indexOf(d) + 1])]);
      return FQ({ type, format: "dropdown", benchmark: "MA.3.FR.1.3", skill: "Fraction word form",
        prompt: `Select the mixed number that is equal to ${whole} and ${n} ${DENOM_WORDS[d][n === 1 ? 0 : 1]}.`,
        choices, answerIndex, meta: { whole, n, d },
        why: `${whole} wholes and ${n} parts of size 1/${d} is written ${correct}.` });
    }
    case "compareSameDenominator": {
      const d = pick(rng, [4, 5, 6, 8]);
      let a = randInt(rng, 2, 2 * d - 1), b = randInt(rng, 2, 2 * d - 1);
      if (a === b) b = a === 2 * d - 1 ? a - 1 : a + 1;
      const correct = a > b ? "point F > point G" : "point F < point G";
      const { choices, answerIndex } = makeChoices(rng, correct,
        ["point F = point G", a > b ? "point F < point G" : "point F > point G", "The points cannot be compared"]);
      return FQ({ type, benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        visual: { kind: "pointPair", a: [a, d], b: [b, d], labels: ["F", "G"] },
        prompt: `Points F and G are shown on number lines. Which statement correctly compares the values of points F and G?`,
        choices, answerIndex, meta: { a, b, d },
        why: `Point F is ${F(a, d)} and point G is ${F(b, d)}. With the same-size parts, ${Math.max(a, b)} parts is more than ${Math.min(a, b)} parts, so ${correct}.` });
    }
    case "compareSameNumerator": {
      const n = randInt(rng, 3, 7);
      const ds = shuffle(rng, [3, 4, 5, 6, 8, 10, 12]).slice(0, 4);
      const pairs = [[ds[0], ds[1]], [ds[2], ds[3]], [ds[1], ds[2]], [ds[3], ds[0]], [ds[0], ds[2]]];
      const options = pairs.map(([x, y]) => ({
        text: `${F(n, x)} ${x < y ? ">" : "<"} ${F(n, y)}`,
        true: true,
      }));
      // flip two statements to false
      const flip = shuffle(rng, [0, 1, 2, 3, 4]).slice(0, 2);
      flip.forEach((i) => {
        options[i].text = options[i].text.includes(">")
          ? options[i].text.replace(">", "<") : options[i].text.replace("<", ">");
        options[i].true = false;
      });
      const shuffled = shuffle(rng, uniqueBy(options, (o) => o.text));
      return FQ({ type, format: "multi", benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        prompt: `Select all the comparisons that are true.`,
        choices: shuffled.map((o) => o.text),
        answerIndices: shuffled.map((o, i) => (o.true ? i : -1)).filter((i) => i >= 0),
        meta: { n },
        why: `With the same numerator, the fraction with the smaller denominator has larger parts, so it is greater.` });
    }
    case "plotFraction": {
      const d = pick(rng, [3, 4, 5, 6]);
      const n = randInt(rng, 2 * d + 1, 3 * d - 1);
      return FQ({ type, format: "plot", benchmark: "MA.3.FR.2.1", skill: "Fractions on a number line",
        prompt: `Click the point on the number line that shows ${F(n, d)}.`,
        plot: { d, max: 3, answer: n }, meta: { n, d },
        why: `Count ${n} parts of size 1/${d} from 0: that passes 2 wholes (${2 * d} parts) and lands ${n - 2 * d} parts beyond, at ${F(n, d)}.` });
    }
    case "orderFractions": {
      const n = randInt(rng, 3, 6);
      const ds = shuffle(rng, [3, 4, 5, 6, 8, 12]).slice(0, 4);
      const tiles = ds.map((d) => [n, d]);
      const answer = tiles.map((t, i) => i).sort((i, j) => tiles[j][1] - tiles[i][1]);
      return FQ({ type, format: "order", benchmark: "MA.3.FR.2.1", skill: "Ordering fractions",
        prompt: `Click the fractions in order from least to greatest.`,
        choices: tiles, answerIndices: answer, meta: { n },
        why: `Same numerator: larger denominator means smaller parts. Least to greatest: ${answer.map((i) => F(...tiles[i])).join(", ")}.` });
    }
    case "equivalentModel": {
      const base = pick(rng, [[1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [3, 5]]);
      const ks = [2, 3].filter((k) => FAST_DENOMS.includes(base[1] * k));
      const k = pick(rng, ks.length ? ks : [2]);
      const correct = [base[0] * k, base[1] * k];
      const others = uniqueBy(
        [[base[0] + 1, base[1] + 1], [correct[0] + 1, correct[1]], [base[0], correct[1]],
         [1, base[1]], [base[0] + 1, base[1]], [correct[0] - 1, correct[1]], [1, correct[1]]]
          .filter((c) => c[0] >= 1 && c[0] <= c[1] && FAST_DENOMS.includes(c[1]) && !sameValue(c, base)),
        (c) => c.join("/"));
      const points = shuffle(rng, [correct, ...others.slice(0, 3)]);
      const letters = ["A", "B", "C", "D"];
      return FQ({ type, benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
        visual: { kind: "pointChoices", base, points, labels: letters },
        prompt: `A point that represents ${F(...base)} is shown on the first number line. Which point on the second number line represents a fraction that is equivalent to ${F(...base)}?`,
        choices: letters.slice(0, points.length),
        answerIndex: points.findIndex((p) => sameValue(p, base)),
        meta: { base, correct },
        why: `Point ${letters[points.findIndex((p) => sameValue(p, base))]} is ${F(...correct)}, which is at the same position as ${F(...base)}.` });
    }
    case "equivalentMulti": {
      const base = pick(rng, [[1, 2], [2, 3], [3, 4], [1, 3]]);
      const ks = [2, 3].filter((k) => FAST_DENOMS.includes(base[1] * k));
      const eq = ks.map((k) => [base[0] * k, base[1] * k]);
      const unitSum = Array.from({ length: base[0] }, () => F(1, base[1])).join(" + ");
      const rawOptions = [
        { text: F(...eq[0]), true: true },
        { text: unitSum, true: true },
        { text: F(base[0] + 1, base[1] + 1), true: false },
        { text: F(base[0], base[1] + 2), true: false },
        { text: F(1, base[1]), true: false },
        { text: F(base[0] + 2, base[1] + 2), true: false },
        { text: F(base[1], base[1]), true: false },
      ].filter((o, i, arr) => arr.findIndex((x) => x.text === o.text) === i).slice(0, 5);
      const options = shuffle(rng, rawOptions.filter(
        (o, i) => rawOptions.findIndex((x) => x.text === o.text) === i));
      return FQ({ type, format: "multi", benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
        prompt: `Select all the expressions that are equivalent to ${F(...base)}.`,
        choices: options.map((o) => o.text),
        answerIndices: options.map((o, i) => (o.true ? i : -1)).filter((i) => i >= 0),
        meta: { base },
        why: `${F(...eq[0])} covers the same amount as ${F(...base)}, and ${unitSum} is ${base[0]} copies of 1/${base[1]}, which is ${F(...base)}.` });
    }
    case "equivalentTwoPart": {
      const base = pick(rng, [[2, 3], [3, 4], [2, 5], [5, 6]]);
      const ks = [2, 3].filter((k) => FAST_DENOMS.includes(base[1] * k));
      const k = pick(rng, ks.length ? ks : [2]);
      const correct = [base[0] * k, base[1] * k];
      const partA = fractionChoices(rng, correct,
        [[base[0] + 1, base[1] + 1], [correct[0] + 1, correct[1]], [base[0], correct[1]]]);
      const explain = `The parts are smaller, but there are more of them, so the total amount is the same.`;
      const partB = makeChoices(rng, explain, [
        `Adding the same number to the numerator and denominator keeps the fraction the same.`,
        `The second fraction is greater because both of its numbers are greater.`,
        `The fractions are equivalent because their denominators are different.`]);
      return FQ({ type, format: "twoPart", benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
        visual: { kind: "twoBars", a: base, b: correct },
        prompt: `Use the models to answer Part A and Part B.`,
        parts: [
          { prompt: `Part A: Which fraction is equivalent to ${F(...base)}?`,
            choices: partA.choices, answerIndex: partA.answerIndex },
          { prompt: `Part B: Which statement best explains why the fractions are equivalent?`,
            choices: partB.choices, answerIndex: partB.answerIndex },
        ],
        meta: { base, correct },
        why: `${F(...correct)} uses smaller parts but more of them; the shaded amount is identical to ${F(...base)}.` });
    }
    case "trueStatements": {
      const d = pick(rng, [3, 4, 5, 6, 8]);
      const whole = randInt(rng, 1, 2);
      const n = randInt(rng, 1, d - 1);
      const total = whole * d + n;
      const rows = shuffle(rng, [
        { label: `${whole} ${F(n, d)} is equal to ${F(total, d)}.`, answer: true },
        { label: `${whole} ${F(n, d)} is between ${whole} and ${whole + 1} on a number line.`, answer: true },
        { label: `${whole} ${F(n, d)} is equal to ${F(whole + n, d)}.`, answer: false },
        { label: `${whole} ${F(n, d)} is less than ${whole}.`, answer: false },
      ]);
      return FQ({ type, format: "matching", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
        prompt: `${name} writes the mixed number ${whole} ${F(n, d)}. For each statement, select True or False.`,
        rows, meta: { whole, n, d },
        why: `${whole} ${F(n, d)} means ${whole} wholes plus ${n} parts of size 1/${d}: that is ${total} unit fractions, or ${F(total, d)}, between ${whole} and ${whole + 1}.` });
    }
    default: return null;
  }
}

/* One FAST-style Fractional Reasoning item. */
function makeFastFractionQuestion(rng, type, difficulty = 3) {
  const FQ = (o) => fastQ({ ...o, difficulty,
    difficultyScore: DIFFICULTY_SCORES[difficulty] + randInt(rng, -4, 4) });
  const name = pick(rng, NAMES);
  if (BANK_TYPES.includes(type)) return makeBankQuestion(rng, type, difficulty, FQ, name);
  if (type === "fractionEntryModel" || type === "equivalentModelsMulti") {
    return makeDemoFractionQuestion(rng, type, difficulty, FQ);
  }
  if (difficulty >= 3) {
    const hardQ = makeHardFractionQuestion(rng, type, difficulty, FQ, name);
    if (hardQ) return hardQ;
  }
  switch (type) {
    case "unitModel": { // MA.3.FR.1.1
      const d = pick(rng, FAST_DENOMS);
      const { choices, answerIndex } = fractionChoices(rng, [1, d],
        [[d, 1], [1, d - 1 > 1 ? d - 1 : d + 1], [d - 1, d], [2, d]]);
      return FQ({ type, benchmark: "MA.3.FR.1.1", skill: "Unit fractions",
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
      return FQ({ type, benchmark: "MA.3.FR.1.1", skill: "Unit fractions",
        visual: { kind: "counters", total: d, highlighted: 1 },
        prompt: `${name} has ${d} ${things}. One of the ${things} is red. What fraction of the ${things} is red?`,
        choices, answerIndex,
        why: `1 out of ${d} equal parts of the set is 1/${d}.` });
    }
    case "fractionModel": { // MA.3.FR.1.2, fraction model item
      const d = pick(rng, FAST_DENOMS);
      const n = randInt(rng, 1, d - 1);
      return FQ({ type, format: "model", benchmark: "MA.3.FR.1.2", skill: "Representing fractions",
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
      return FQ({ type, benchmark: "MA.3.FR.1.2", skill: "Fractions as unit-fraction sums",
        prompt: `${name} adds the unit fraction 1/${d} to itself ${m} times: ${expr}. What fraction does ${name} get?`,
        choices, answerIndex, meta: { m, d },
        why: `${m} copies of 1/${d} make ${F(m, d)}${m > d ? `, which is greater than 1 whole` : ""}.` });
    }
    case "unitSumEntry": { // MA.3.FR.1.2, equation-editor entry
      const d = pick(rng, [2, 3, 4, 5, 6, 8]);
      const m = randInt(rng, d + 1, d + 4);
      return FQ({ type, format: "entry", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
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
      return FQ({ type, benchmark: "MA.3.FR.1.3", skill: "Fraction word form",
        prompt: `How is the fraction ${F(n, d)} written in word form?`,
        choices, answerIndex, meta: { n, d },
        why: `${F(n, d)} is read as “${word}”: the numerator says how many, the denominator names the size of the parts.` });
    }
    case "numeralWord": { // MA.3.FR.1.3, editing-task dropdown
      const d = pick(rng, FAST_DENOMS);
      const n = randInt(rng, 2, 9);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[d, n], [n, d === 12 ? 10 : d + 2], [n + 1, d], [1, d]]);
      return FQ({ type, format: "dropdown", benchmark: "MA.3.FR.1.3", skill: "Fraction word form",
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
      return FQ({ type, benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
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
      return FQ({ type, format: "dropdown", benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        prompt: `Select the symbol that makes the comparison true: ${F(n, d1)} ___ ${F(n, d2)}`,
        choices, answerIndex: choices.indexOf(sign), meta: { n, d1, d2 },
        why: `Both fractions have ${n} parts. Parts of size 1/${Math.min(d1, d2)} are larger than parts of size 1/${Math.max(d1, d2)}, so ${F(n, d1)} ${sign} ${F(n, d2)}.` });
    }
    case "plotFraction": { // MA.3.FR.2.1, graphing item
      const d = pick(rng, [2, 3, 4, 5, 6, 8]);
      const n = randInt(rng, 1, 2 * d - 1);
      return FQ({ type, format: "plot", benchmark: "MA.3.FR.2.1", skill: "Fractions on a number line",
        prompt: `Click the point on the number line that shows ${F(n, d)}.`,
        plot: { d, max: 2, answer: n }, meta: { n, d },
        why: `Each whole is divided into ${d} equal parts. Counting ${n} parts of size 1/${d} from 0 lands on ${F(n, d)}.` });
    }
    case "orderFractions": { // MA.3.FR.2.1, ordering (drag-and-drop style)
      const d = pick(rng, FAST_DENOMS);
      const nums = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== d)).slice(0, 4);
      const tiles = nums.map((n) => [n, d]);
      const answer = tiles.map((t, i) => i).sort((i, j) => tiles[i][0] - tiles[j][0]);
      return FQ({ type, format: "order", benchmark: "MA.3.FR.2.1", skill: "Ordering fractions",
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
      return FQ({ type, benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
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
      return FQ({ type, format: "multi", benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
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
      return FQ({ type, format: "twoPart", benchmark: "MA.3.FR.2.2", skill: "Equivalent fractions",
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
      return FQ({ type, format: "matching", benchmark: "MA.3.FR.1.2", skill: "Fractions greater than one",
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
  return examSlots(rng, "fractions").map((slot) => makeFastQuestion(rng, slot, 3));
}

/* Harder (tier 4-5) variants for the other three reporting categories,
   modeled on released-item style: multi-step contexts, inverse problems,
   select-all, matching, table-to-graph translation, and misconception
   distractors (e.g. answering the first step of a two-step problem). */
function makeHardOtherQuestion(rng, type, difficulty, FQ, name) {
  const ADD = "Number Sense and Additive Reasoning";
  const MUL = "Number Sense and Multiplicative Reasoning";
  const GEO = "Geometric Reasoning, Measurement, and Data Analysis and Probability";
  switch (type) {
    case "placeValue": {
      let n = randInt(rng, 2100, 9899);
      while (new Set(String(n)).size < 4) n = randInt(rng, 2100, 9899);
      const digits = String(n).split("").map(Number);
      const places = ["thousands", "hundreds", "tens", "ones"];
      const parts = digits.map((digit, i) => {
        const opts = shuffle(rng, [...places]);
        return { prompt: `Part ${"ABCD"[i]}: In ${commas(n)}, the digit ${digit} is in which place?`,
          choices: opts, answerIndex: opts.indexOf(places[i]) };
      });
      return FQ({ type, format: "twoPart", category: ADD, benchmark: "MA.3.NSO.1.1",
        skill: "Place value",
        prompt: `Select the place value of each digit in ${commas(n)} to create an expression that represents its value.`,
        parts, meta: { n },
        why: `${commas(n)} = ${digits.map((d, i) => commas(d * [1000, 100, 10, 1][i])).join(" + ")}.` });
    }
    case "expandedForm": {
      const n = randInt(rng, 2100, 9899);
      const [a, b, c, d] = String(n).split("").map(Number);
      const options = shuffle(rng, uniqueBy([
        { text: `${commas(a * 1000)} + ${b * 100} + ${c * 10} + ${d}`, true: true },
        { text: `${a} thousands + ${b} hundreds + ${c} tens + ${d} ones`, true: true },
        { text: `${commas(a * 1000)} + ${commas(b * 100 + c * 10 + d)}`, true: true },
        { text: `${commas(a * 1000)} + ${b * 10} + ${c * 100} + ${d + 1}`, true: false },
        { text: `${a} + ${b} + ${c} + ${d}`, true: false },
      ], (o) => o.text));
      return FQ({ type, format: "multi", category: ADD, benchmark: "MA.3.NSO.1.2",
        skill: "Composing and decomposing numbers",
        prompt: `Select all the expressions that represent the value of ${commas(n)}.`,
        choices: options.map((o) => o.text),
        answerIndices: options.map((o, i) => (o.true ? i : -1)).filter((i) => i >= 0),
        meta: { n },
        why: `${commas(n)} is ${a} thousands, ${b} hundreds, ${c} tens and ${d} ones — every correct expression shows that same total.` });
    }
    case "compareWhole": {
      const base = randInt(rng, 20, 80) * 100;
      const lo = base + pick(rng, [150, 250, 350]);
      const hi = base + pick(rng, [450, 550, 650]);
      const [a, b] = rng() < 0.5 ? [lo, hi] : [hi, lo];
      const correct = a < b ? "point F < point G" : "point F > point G";
      const { choices, answerIndex } = makeChoices(rng, correct,
        ["point F = point G", "point F > point G", "The points cannot be compared"]);
      return FQ({ type, category: ADD, benchmark: "MA.3.NSO.1.3",
        skill: "Comparing whole numbers",
        visual: { kind: "wholePointPair", a, b, min: base, max: base + 1000, labels: ["F", "G"] },
        prompt: `Points F and G are shown on number lines. Which statement correctly compares the values of points F and G?`,
        choices, answerIndex, meta: { a, b },
        why: `Point F is ${commas(a)} and point G is ${commas(b)}, so ${correct}.` });
    }
    case "rounding": {
      const target = randInt(rng, 3, 9) * 100;
      const options = shuffle(rng, uniqueBy([
        { v: target - randInt(rng, 1, 49), true: true },
        { v: target + randInt(rng, 1, 49), true: true },
        { v: target + randInt(rng, 50, 99), true: false },
        { v: target - randInt(rng, 51, 99), true: false },
        { v: target + 100, true: false },
      ], (o) => o.v));
      return FQ({ type, format: "multi", category: ADD, benchmark: "MA.3.NSO.1.4",
        skill: "Rounding",
        prompt: `Select all the numbers that round to ${target} when rounded to the nearest hundred.`,
        choices: options.map((o) => commas(o.v)),
        answerIndices: options.map((o, i) => (o.true ? i : -1)).filter((i) => i >= 0),
        meta: { target },
        why: `Numbers from ${target - 50} to ${target + 49} round to ${target} to the nearest hundred.` });
    }
    case "addSubWord": {
      const total = randInt(rng, 2400, 6800);
      const part = randInt(rng, 900, 2200);
      const correct = total - part;
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(total + part), commas(correct + 100), commas(correct - 100), commas(part)]);
      return FQ({ type, category: ADD, benchmark: "MA.3.NSO.2.1",
        skill: "Adding and subtracting", meta: { total, part },
        prompt: `A school collected ${commas(total)} cans in all. The third graders collected ${commas(part)} cans. The rest were collected by the fourth graders. How many cans did the fourth graders collect?`,
        choices, answerIndex,
        why: `Subtract the third graders' cans from the total: ${commas(total)} − ${commas(part)} = ${commas(correct)}.` });
    }
    case "pattern": {
      const start = pick(rng, [48, 64, 72, 96, 120]);
      const seq = [start, start / 2, start / 4];
      const correct = start / 8;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(correct * 2), String(Math.max(1, correct - 2)), String(correct + 4)]);
      return FQ({ type, category: ADD, benchmark: "MA.3.AR.3.3",
        skill: "Number patterns",
        prompt: `The first three numbers in a number pattern are ${seq.join(", ")}. What would be the fourth number in the pattern?`,
        choices, answerIndex, meta: { start },
        why: `Each number is half of the number before it: ${seq[2]} ÷ 2 = ${correct}.` });
    }
    case "evenOddMultiple": {
      const base = pick(rng, [6, 7, 8, 9]);
      const corrects = [base * randInt(rng, 3, 6), base * randInt(rng, 7, 11), base * randInt(rng, 12, 15)];
      const wrongs = [corrects[0] + 1, corrects[1] - 1].filter((x) => x % base !== 0);
      const options = shuffle(rng, uniqueBy([
        ...corrects.map((v) => ({ v, true: true })),
        ...wrongs.map((v) => ({ v, true: false })),
      ], (o) => o.v));
      return FQ({ type, format: "multi", category: MUL, benchmark: "MA.3.AR.3.2",
        skill: "Multiples",
        prompt: `Select all the multiples of ${base}.`,
        choices: options.map((o) => String(o.v)),
        answerIndices: options.map((o, i) => (o.true ? i : -1)).filter((i) => i >= 0),
        meta: { base },
        why: `Multiples of ${base} are ${base} × 1, ${base} × 2, ${base} × 3, …: ${corrects.join(", ")} are in that list.` });
    }
    case "composeNumber": {
      const t = randInt(rng, 3, 8), h = randInt(rng, 12, 19), o = randInt(rng, 2, 9);
      const correct = t * 1000 + h * 100 + o;
      const options = shuffle(rng, [
        { text: commas(correct), true: true },
        { text: `${t} thousands + ${h - 10} hundreds + ${o} ones`, true: false },
        { text: commas(correct + 100), true: false },
        { text: commas(t * 1000 + (h - 10) * 100 + 10 + o), true: false },
      ]);
      return FQ({ type, category: ADD, benchmark: "MA.3.NSO.1.2",
        skill: "Composing and decomposing numbers",
        prompt: `A number is made of ${t} thousands, ${h} hundreds, and ${o} ones. What is the number in standard form?`,
        choices: options.map((o2) => o2.text),
        answerIndex: options.findIndex((o2) => o2.true), meta: { t, h, o },
        why: `${h} hundreds is ${commas(h * 100)}, so the number is ${commas(t * 1000)} + ${commas(h * 100)} + ${o} = ${commas(correct)}.` });
    }
    case "orderWhole": {
      const base = randInt(rng, 2100, 6800);
      const nums = shuffle(rng, [base + 32, base + 153, base + 28, base + 135]);
      const answer = nums.map((v, i) => i).sort((i, j) => nums[j] - nums[i]);
      return FQ({ type, format: "order", category: ADD, benchmark: "MA.3.NSO.1.3",
        skill: "Ordering whole numbers",
        prompt: `Click the numbers in order from greatest to least.`,
        choices: nums.map(commas), answerIndices: answer, meta: { nums },
        why: `Compare hundreds first, then tens, then ones: ${answer.map((i) => commas(nums[i])).join(", ")}.` });
    }
    case "multFactEntry": {
      const [a, b, c] = [randInt(rng, 3, 9), randInt(rng, 3, 8), randInt(rng, 2, 6)];
      return FQ({ type, format: "entry", category: MUL, benchmark: "MA.3.AR.1.1",
        skill: "Properties of multiplication",
        prompt: `Enter the product: ${a} × ${b} × ${c} = ___`,
        entry: { kind: "number", answer: a * b * c }, meta: { a, b, c },
        why: `Multiply in any order: ${a} × ${b} = ${a * b}, and ${a * b} × ${c} = ${a * b * c}.` });
    }
    case "divisionFact": {
      const b = randInt(rng, 3, 9), q = randInt(rng, 4, 11);
      const correct = `${b} × ___ = ${b * q}`;
      const { choices, answerIndex } = makeChoices(rng, correct,
        [`${b * q} × ${b} = ___`, `${b} × ${b * q} = ___`, `${b * q} × ___ = ${b}`]);
      return FQ({ type, category: MUL, benchmark: "MA.3.AR.2.1",
        skill: "Division as a missing factor",
        prompt: `An equation with a missing value is shown: ${b * q} ÷ ${b} = ___. Which equation can be used to find the missing value?`,
        choices, answerIndex, meta: { b, q },
        why: `Division undoes multiplication: the missing value times ${b} must equal ${b * q}, so ${correct} (the missing value is ${q}).` });
    }
    case "missingFactor": {
      const b = randInt(rng, 3, 9), q = randInt(rng, 4, 12);
      const kind = pick(rng, ["divisor", "dividend"]);
      const correct = kind === "divisor" ? b : b * q;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(q), String(correct + b), String(Math.max(2, correct - b))]);
      return FQ({ type, category: MUL, benchmark: "MA.3.AR.2.3",
        skill: "Unknown numbers", meta: { b, q, kind },
        prompt: kind === "divisor"
          ? `What number makes the equation true? ${b * q} ÷ ___ = ${q}`
          : `What number makes the equation true? ___ ÷ ${b} = ${q}`,
        choices, answerIndex,
        why: kind === "divisor"
          ? `Since ${q} × ${b} = ${b * q}, the missing divisor is ${b}.`
          : `Since ${q} × ${b} = ${b * q}, the missing dividend is ${b * q}.` });
    }
    case "multiplyTens": {
      const bags = randInt(rng, 4, 9), per = pick(rng, [30, 40, 60, 70, 80, 90]);
      const correct = bags * per;
      const { choices, answerIndex } = makeChoices(rng, commas(correct),
        [commas(bags + per), commas(correct / 10), commas(correct + per)]);
      return FQ({ type, category: MUL, benchmark: "MA.3.NSO.2.3",
        skill: "Multiplying by multiples of 10",
        prompt: `Each bag of flour weighs ${per} pounds. What is the total weight, in pounds, of ${bags} bags of flour?`,
        choices, answerIndex, meta: { bags, per },
        why: `${bags} × ${per} = ${bags} × ${per / 10} tens = ${bags * per / 10} tens = ${commas(correct)} pounds.` });
    }
    case "trueEquation": {
      const b = randInt(rng, 3, 8), q = randInt(rng, 4, 9), c = randInt(rng, 2, 6);
      const left = q, right = c * 2;
      const isTrue = left === right;
      const part = (label, value, distractors) => {
        const { choices, answerIndex } = makeChoices(rng, String(value), distractors.map(String));
        return { prompt: label, choices, answerIndex };
      };
      return FQ({ type, format: "twoPart", category: MUL, benchmark: "MA.3.AR.2.2",
        skill: "True equations", meta: { b, q, c },
        prompt: `An equation is shown: ${b * q} ÷ ${b} = ${c} × 2. Complete the sentences describing the equation.`,
        parts: [
          part("Part A: The left side of the equation has a value of…", left, [b, b * q, left + 2]),
          part("Part B: The right side of the equation has a value of…", right, [c, right + 2, b]),
          { prompt: "Part C: Therefore, the equation is…",
            choices: ["true", "false"], answerIndex: isTrue ? 0 : 1 },
        ],
        why: `The left side is ${b * q} ÷ ${b} = ${left}. The right side is ${c} × 2 = ${right}. The sides are ${isTrue ? "equal, so the equation is true" : "not equal, so the equation is false"}.` });
    }
    case "twoStepWord": {
      const stacks = pick(rng, [2, 3, 4, 6]);
      const bags = pick(rng, [4, 6, 8]);
      const per = stacks * randInt(rng, 1, 2) + pick(rng, [0, stacks]);
      const total = bags * per;
      const adjusted = total;
      const correct = adjusted / stacks;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(adjusted), String(bags * stacks), String(correct + stacks)]);
      return FQ({ type, category: ADD, benchmark: "MA.3.AR.1.2",
        skill: "Two-step word problems", meta: { bags, per, stacks, adjusted },
        prompt: `${name} has ${bags} bags of blocks. Each bag has ${per} blocks. ${name} uses all of the blocks to make ${stacks} equal stacks. How many blocks are in each stack?`,
        choices, answerIndex,
        why: `First find the total: ${bags} × ${per} = ${adjusted} blocks. Then share equally: ${adjusted} ÷ ${stacks} = ${correct} blocks in each stack. (Answering ${adjusted} would only be the first step.)` });
    }
    case "areaArray": {
      const r = randInt(rng, 3, 6), c = randInt(rng, 4, 8);
      const options = shuffle(rng, [
        { rows: r, cols: c, true: true },
        { rows: r + 1, cols: c, true: false },
        { rows: r, cols: c + 1, true: false },
        { rows: c, cols: r + 2, true: false },
      ]);
      return FQ({ type, category: MUL, benchmark: "MA.3.NSO.2.2",
        skill: "Arrays and multiplication",
        prompt: `Which array models ${r} × ${c}?`,
        choices: options.map((o, i) => ({
          label: "ABCDE"[i], visual: { kind: "array", rows: o.rows, cols: o.cols },
        })),
        answerIndex: options.findIndex((o) => o.true), meta: { r, c },
        why: `${r} × ${c} means ${r} rows with ${c} squares in each row.` });
    }
    case "distributive": {
      const a = randInt(rng, 3, 8), tens = pick(rng, [20, 30, 40, 50]), ones = randInt(rng, 3, 8);
      return FQ({ type, format: "entry", category: MUL, benchmark: "MA.3.AR.1.1",
        skill: "Distributive property", meta: { a, tens, ones },
        prompt: `${a} × ${tens + ones} = (${a} × ${tens}) + ___. Enter the missing number.`,
        entry: { kind: "number", answer: a * ones },
        why: `Break ${tens + ones} into ${tens} + ${ones}. The missing part is ${a} × ${ones} = ${a * ones}.` });
    }
    case "divisionWord": {
      const groups = randInt(rng, 3, 8), per = randInt(rng, 4, 9), extra = groups * randInt(rng, 1, 3);
      const total = groups * per + extra;
      const correct = per + extra / groups;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(per), String(total), String(correct + groups)]);
      return FQ({ type, category: ADD, benchmark: "MA.3.AR.1.2",
        skill: "Two-step word problems", meta: { groups, per, extra, total },
        prompt: `${name} has ${total} stickers. ${name} puts them equally into ${groups} notebooks. How many stickers are in each notebook?`,
        choices, answerIndex,
        why: `${total} ÷ ${groups} = ${correct} stickers in each notebook.` });
    }
    case "perimeter": {
      const w = randInt(rng, 6, 12), h = randInt(rng, 3, 9), gate = randInt(rng, 2, 4);
      const per = 2 * (w + h), correct = per - gate;
      const { choices, answerIndex } = makeChoices(rng, `${correct} feet`,
        [`${per} feet`, `${w * h - gate} feet`, `${correct + gate} feet`]);
      return FQ({ type, category: GEO, benchmark: "MA.3.GR.2.3", skill: "Perimeter",
        visual: { kind: "rectangle", w, h },
        prompt: `A rectangular garden is ${w} feet long and ${h} feet wide. A fence goes around the garden, except for a gate that is ${gate} feet wide. How many feet of fence are needed?`,
        choices, answerIndex, meta: { w, h, gate },
        why: `Perimeter is ${w} + ${h} + ${w} + ${h} = ${per} feet. Subtract the ${gate}-foot gate: ${per} − ${gate} = ${correct} feet of fence.` });
    }
    case "areaRect": {
      const w = randInt(rng, 5, 12), h = randInt(rng, 3, 9), covered = randInt(rng, 4, 12);
      const correct = w * h - covered;
      const { choices, answerIndex } = makeChoices(rng, `${correct} square feet`,
        [`${w * h} square feet`, `${2 * (w + h) - covered} square feet`, `${correct + covered} square feet`]);
      return FQ({ type, category: MUL, benchmark: "MA.3.GR.2.2", skill: "Area",
        visual: { kind: "rectangle", w, h },
        prompt: `A rectangular rug is ${w} feet long and ${h} feet wide. A table covers ${covered} square feet of the rug. How many square feet of the rug can be seen?`,
        choices, answerIndex, meta: { w, h, covered },
        why: `Area of the rug is ${w} × ${h} = ${w * h} square feet. Subtract the covered part: ${w * h} − ${covered} = ${correct} square feet.` });
    }
    case "elapsedTime": {
      const startH = randInt(rng, 2, 4), startM = pick(rng, [35, 40, 45, 50]);
      const dur = pick(rng, [18, 22, 24, 27]);
      const endTotal = startH * 60 + startM + dur;
      const end = `${Math.floor(endTotal / 60)}:${String(endTotal % 60).padStart(2, "0")}`;
      const correct = dur * 2;
      const { choices, answerIndex } = makeChoices(rng,
        correct >= 60 ? `1 hour and ${correct - 60} minutes` : `${correct} minutes`,
        [`${dur} minutes`, `${correct + 16} minutes`, `${correct - 6} minutes`]);
      return FQ({ type, category: GEO, benchmark: "MA.3.M.2.2", skill: "Elapsed time",
        meta: { startH, startM, dur },
        prompt: `${name} runs from ${startH}:${startM} p.m. to ${end} p.m. A friend runs twice the amount of time that ${name} runs. How long does the friend run?`,
        choices, answerIndex,
        why: `${name} runs ${dur} minutes (count up to the hour, then past it). Twice that is ${correct} minutes.` });
    }
    case "dataChart": {
      const labels = ["Daisies", "Tulips", "Roses", "Lilies"];
      const values = labels.map(() => randInt(rng, 4, 18));
      const candidates = [
        [...values].reverse(),
        values.map((v, i) => (i === 0 ? v + 3 : v)),
        values.map((v) => v + 2),
        [values[1], values[0], values[3], values[2]],
        values.map((v, i) => (i === 3 ? Math.max(1, v - 3) : v)),
        values.map((v, i) => (i === 1 ? v + 4 : v)),
      ];
      const wrongs = uniqueBy(
        candidates.filter((c) => JSON.stringify(c) !== JSON.stringify(values)),
        (c) => JSON.stringify(c)).slice(0, 3);
      const options = shuffle(rng, [
        { values, true: true },
        ...wrongs.map((v) => ({ values: v, true: false })),
      ]);
      return FQ({ type, category: GEO, benchmark: "MA.3.DP.1.1", skill: "Representing data",
        visual: { kind: "dataTable", labels, values },
        prompt: `The numbers of flowers in a garden are shown in the table. Which bar graph represents the data in the table?`,
        choices: options.map((o, i) => ({
          label: "ABCDE"[i], visual: { kind: "dataChart", labels, values: o.values },
        })),
        answerIndex: options.findIndex((o) => o.true), meta: { values },
        why: `The correct graph has bars of ${values.join(", ")} for ${labels.join(", ")} — exactly the table values.` });
    }
    case "dataDifference": {
      const labels = ["Cats", "Dogs", "Fish", "Birds"];
      const values = labels.map(() => randInt(rng, 2, 8) * 2);
      const correct = values[0] + values[1];
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(Math.abs(values[0] - values[1])), String(correct + values[2]), String(Math.max(...values))]);
      return FQ({ type, category: GEO, benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "dataChart", labels, values }, meta: { values },
        prompt: `The graph shows class pets. How many students chose cats or dogs in all?`,
        choices, answerIndex,
        why: `Cats: ${values[0]}, dogs: ${values[1]}. Together that is ${values[0]} + ${values[1]} = ${correct} students.` });
    }
    case "symmetry": {
      const options = shuffle(rng, [
        { shape: "rectangle", true: true },
        { shape: "scaleneTriangle", true: false },
        { shape: "parallelogram", true: false },
        { shape: "trapezoid", true: false },
      ]);
      return FQ({ type, category: GEO, benchmark: "MA.3.GR.1.3", skill: "Symmetry",
        prompt: `Which shape has exactly two lines of symmetry?`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i], visual: { kind: "shape", shape: o.shape } })),
        answerIndex: options.findIndex((o) => o.true),
        why: `A rectangle (that is not a square) folds in half two ways: across the middle each direction. The others have one or no lines of symmetry.` });
    }
    case "quadrilateral": {
      const options = shuffle(rng, [
        { shape: "trapezoid", true: true },
        { shape: "parallelogram", true: false },
        { shape: "rectangle", true: false },
        { shape: "triangle", true: false },
      ]);
      return FQ({ type, category: GEO, benchmark: "MA.3.GR.1.2", skill: "Quadrilaterals",
        prompt: `Which shape is a trapezoid that has exactly one pair of parallel sides?`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i], visual: { kind: "shape", shape: o.shape } })),
        answerIndex: options.findIndex((o) => o.true),
        why: `The trapezoid has 4 sides with exactly one pair of parallel sides. A parallelogram and a rectangle have two pairs, and a triangle has only 3 sides.` });
    }
    case "measurementTool": {
      const level = pick(rng, [[1, 4], [1, 2], [3, 4]]);
      const { choices, answerIndex } = fractionChoices(rng, level,
        [[level[0], 2], [level[1] - level[0], level[1]], [1, level[1]], [level[0] + 1, level[1]]]);
      return FQ({ type, category: GEO, benchmark: "MA.3.M.1.1", skill: "Measurement",
        visual: { kind: "measuringCup", n: level[0], d: level[1] },
        prompt: `A liquid measuring cup with water is shown. The cup holds 1 cup when full. What is the volume of water, in cups, in the measuring cup?`,
        choices, answerIndex, meta: { level },
        why: `The water reaches the ${F(...level)} mark, so there is ${F(...level)} cup of water.` });
    }
    case "compositeArea": {
      const w = randInt(rng, 7, 11), h = randInt(rng, 5, 8);
      const cutW = randInt(rng, 2, 4), cutH = randInt(rng, 2, 3);
      const correct = w * h - cutW * cutH;
      const { choices, answerIndex } = makeChoices(rng, `${correct} square units`,
        [`${w * h} square units`, `${correct + cutW * cutH} square units`, `${2 * (w + h)} square units`]);
      return FQ({ type, category: GEO, benchmark: "MA.3.GR.2.4",
        skill: "Area of composite figures",
        visual: { kind: "lShape", w, h, cutW, cutH }, meta: { w, h, cutW, cutH },
        prompt: `The figure is made from a ${w}-by-${h} rectangle with a ${cutW}-by-${cutH} rectangle cut out of one corner. What is the area of the figure?`,
        choices, answerIndex,
        why: `Split it or subtract: ${w} × ${h} = ${w * h}, minus the cut-out ${cutW} × ${cutH} = ${cutW * cutH}, gives ${correct} square units.` });
    }
    default: return null;
  }
}

/* ----- Full PM3 mock: the other three reporting categories -----
   36 items total, 9 per category (the real PM3 is 35-40 items with each
   category at 23-29%). Benchmarks follow the Grade 3 blueprint. */
/* Demo/sample-test style items (Florida FAST Grade 3 sample materials):
   unknown-letter algebra, inequality select-all, even/odd explanation,
   lines/rays/segments, scaled pictographs, ruler reading, clock reading,
   area+perimeter together, equivalent fraction models. Style modeled on
   the sample test; all numbers/contexts generated. */
const DEMO_OTHER_TYPES = ["inequalitySelect", "evenOddExplain", "unknownAddSub",
  "unknownTwoPart", "areaExplain", "balanceEquation",
  "linesIdentify", "pictograph", "rulerLength", "areaPerimeter", "clockRead"];
function makeDemoOtherQuestion(rng, type, difficulty, FQ, name) {
  const ADD = "Number Sense and Additive Reasoning";
  const MUL = "Number Sense and Multiplicative Reasoning";
  const GEO = "Geometric Reasoning, Measurement, and Data Analysis and Probability";
  const hard = difficulty >= 4;
  switch (type) {
    case "inequalitySelect": {
      const base = randInt(rng, 2100, 8900);
      const greater = rng() < 0.5;
      const mk = (delta) => base + delta;
      const options = shuffle(rng, uniqueBy([
        { v: mk(greater ? randInt(rng, 11, 190) : -randInt(rng, 11, 190)), true: true },
        { v: mk(greater ? randInt(rng, 201, 890) : -randInt(rng, 201, 890)), true: true },
        { v: base, true: false },
        { v: mk(greater ? -randInt(rng, 11, 290) : randInt(rng, 11, 290)), true: false },
        { v: mk(greater ? -randInt(rng, 301, 790) : randInt(rng, 301, 790)), true: false },
      ], (o) => o.v));
      return FQ({ type, format: "multi", category: ADD, benchmark: "MA.3.NSO.1.3",
        skill: "Compare whole numbers",
        prompt: `A comparison with a missing number is shown. ___ ${greater ? ">" : "<"} ${commas(base)}. Select all the numbers that could be the missing number.`,
        choices: options.map((o) => commas(o.v)),
        answerIndices: options.flatMap((o, i) => (o.true ? [i] : [])),
        why: `The missing number must be ${greater ? "greater" : "less"} than ${commas(base)} — compare place by place from the thousands.` });
    }
    case "evenOddExplain": {
      const n = randInt(rng, 12, 96) * (hard ? 10 : 1) + randInt(rng, 0, 9);
      const even = n % 2 === 0;
      const part = (label, correct, wrong) => {
        const { choices, answerIndex } = makeChoices(rng, correct, [wrong]);
        return { prompt: label, choices: choices.slice(0, 2), answerIndex: Math.min(answerIndex, 1) };
      };
      // two-option dropdowns: build directly to keep both options
      const two = (label, correct, wrong) => {
        const choices = shuffle(rng, [correct, wrong]);
        return { prompt: label, choices, answerIndex: choices.indexOf(correct) };
      };
      return FQ({ type, format: "twoPart", category: ADD, benchmark: "MA.3.AR.3.1",
        skill: "Even and odd numbers",
        prompt: `Complete the statement to describe whether the number ${commas(n)} is even or odd.`,
        parts: [
          two("Part A: The number is", even ? "even" : "odd", even ? "odd" : "even"),
          two("Part B: because it ___ be split into two groups of equal size",
            even ? "can" : "cannot", even ? "cannot" : "can"),
        ],
        why: `${commas(n)} ends in ${n % 10}, so it is ${even ? "even and can" : "odd and cannot"} be split into two equal whole-number groups.` });
    }
    case "unknownAddSub": {
      const u = randInt(rng, 140, 860);
      const b = randInt(rng, 120, 780);
      const add = rng() < 0.5;
      const total = add ? u + b : u + b;
      const equation = add ? `u + ${b} = ${total}` : `${total} − u = ${b}`;
      const expr = add ? `${total} − ${b}` : `${total} − ${b}`;
      const { choices, answerIndex } = makeChoices(rng, expr,
        [`${total} + ${b}`, `${b} − ${total > b ? b : total}`, `${total} × ${b}`]);
      return FQ({ type, format: "twoPart", category: ADD, benchmark: "MA.3.AR.2.3",
        skill: "Unknowns in equations",
        prompt: `An equation with an unknown whole number, u, is shown. ${equation}`,
        parts: [
          { prompt: "Part A: Which expression can be used to find the value of u?", choices, answerIndex },
          (() => { const c2 = makeChoices(rng, String(u),
            [String(u + 10), String(Math.max(1, u - 10)), String(b)]);
            return { prompt: "Part B: What is the value of u?", choices: c2.choices, answerIndex: c2.answerIndex }; })(),
        ],
        why: `Undo the ${add ? "addition" : "subtraction"}: u = ${total} − ${b} = ${u}.` });
    }
    case "unknownTwoPart": {
      const u = randInt(rng, 3, 12), b = randInt(rng, 3, 12);
      const total = u * b;
      const form = pick(rng, ["mult", "div"]);
      const equation = form === "mult" ? `u × ${b} = ${total}` : `${total} ÷ u = ${b}`;
      const expr = form === "mult" ? `${total} ÷ ${b}` : `${total} ÷ ${b}`;
      const { choices, answerIndex } = makeChoices(rng, expr,
        [`${total} + ${b}`, `${total} − ${b}`, `${total} × ${b}`]);
      const c2 = makeChoices(rng, String(u), [String(u + 1), String(Math.max(1, u - 1)), String(b)]);
      return FQ({ type, format: "twoPart", category: MUL, benchmark: "MA.3.AR.2.3",
        skill: "Unknowns in equations",
        prompt: `An equation with an unknown whole number, u, is shown. ${equation}`,
        parts: [
          { prompt: "Part A: Which expression can be used to find the value of u?", choices, answerIndex },
          { prompt: "Part B: What is the value of u?", choices: c2.choices, answerIndex: c2.answerIndex },
        ],
        why: `Multiplication and division undo each other: u = ${total} ÷ ${b} = ${u}.` });
    }
    case "balanceEquation": {
      const a = randInt(rng, 3, 9), b = randInt(rng, 3, 9);
      const left = a * b;
      const makeTrue = rng() < 0.5;
      const c = makeTrue ? b : (b === 9 ? 8 : b + 1);
      const right = a * c;
      const two = (label, correct, wrong) => {
        const choices = shuffle(rng, [correct, wrong]);
        return { prompt: label, choices, answerIndex: choices.indexOf(correct) };
      };
      const valPart = (label, value) => {
        const { choices, answerIndex } = makeChoices(rng, String(value),
          [String(value + 2), String(Math.max(1, value - 2)), String(value + 10)]);
        return { prompt: label, choices, answerIndex };
      };
      return FQ({ type, format: "twoPart", category: MUL, benchmark: "MA.3.AR.2.2",
        skill: "True and false equations",
        prompt: `Is the equation true or false? ${a} × ${b} = ${a} × ${c}`,
        parts: [
          valPart("Part A: What is the value of the left side?", left),
          two("Part B: The equation is", left === right ? "true" : "false",
            left === right ? "false" : "true"),
        ],
        why: `Left side: ${a} × ${b} = ${left}. Right side: ${a} × ${c} = ${right}. ${left === right ? "They are equal, so the equation is true." : "They are not equal, so the equation is false."}` });
    }
    case "areaExplain": {
      const r = randInt(rng, 3, 9), c = randInt(rng, 4, 11);
      const two = (label, correct, wrongs) => {
        const { choices, answerIndex } = makeChoices(rng, correct, wrongs);
        return { prompt: label, choices, answerIndex };
      };
      return FQ({ type, format: "twoPart", category: MUL, benchmark: "MA.3.GR.2.2",
        skill: "Area of rectangles",
        visual: { kind: "array", rows: r, cols: c },
        prompt: `A rectangle is tiled with unit squares, ${r} rows with ${c} squares in each row. ${name} says there is a way to find the area without counting every tile. Select a word and a number to explain how.`,
        parts: [
          two(`Part A: ${name} could ___ the side lengths ${r} and ${c}`, "multiply", ["add", "subtract", "divide"]),
          two("Part B: to get an area of ___ square units", String(r * c),
            [String(r + c), String(2 * (r + c)), String(r * c + r)]),
        ],
        why: `Area is rows × columns: ${r} × ${c} = ${r * c} square units. Adding the sides would give part of the perimeter instead.` });
    }
    case "linesIdentify": {
      const kinds = ["parallel lines", "perpendicular lines", "intersecting lines",
        "a line segment", "a ray", "a line"];
      const answer = pick(rng, kinds);
      const { choices, answerIndex } = makeChoices(rng, answer,
        kinds.filter((k) => k !== answer));
      return FQ({ type, category: GEO, benchmark: "MA.3.GR.1.1",
        skill: "Points, lines, segments and rays",
        visual: { kind: "lineFigure", figure: answer },
        prompt: "Which term best describes the figure shown?",
        choices, answerIndex,
        why: {
          "parallel lines": "The two lines never meet and stay the same distance apart — they are parallel.",
          "perpendicular lines": "The lines cross and form square (right) corners — they are perpendicular.",
          "intersecting lines": "The lines cross each other at one point — they are intersecting.",
          "a line segment": "It has two endpoints, so it is a line segment.",
          "a ray": "It has one endpoint and goes on forever in one direction, so it is a ray.",
          "a line": "It goes on forever in both directions with no endpoints, so it is a line.",
        }[answer] });
    }
    case "pictograph": {
      const scale = pick(rng, [2, 3, 5]);
      const labels = ["Science fiction", "Comic", "Fantasy"];
      const icons = [randInt(rng, 2, 5), randInt(rng, 1, 4), randInt(rng, 3, 6)];
      const total = icons.reduce((x, y) => x + y, 0) * scale;
      const askTotal = rng() < 0.5;
      const correct = askTotal ? total : icons[2] * scale;
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(icons.reduce((x, y) => x + y, 0)), String(correct + scale),
         String(Math.max(1, correct - scale)), String(icons[0] * scale)]);
      return FQ({ type, category: GEO, benchmark: "MA.3.DP.1.2",
        skill: "Scaled pictographs",
        visual: { kind: "pictograph", labels, icons, scale },
        prompt: askTotal
          ? `The pictograph shows favorite books. Each ★ represents ${scale} students. How many students are shown in all?`
          : `The pictograph shows favorite books. Each ★ represents ${scale} students. How many students chose Fantasy?`,
        choices, answerIndex,
        why: askTotal
          ? `Count the stars (${icons.join(" + ")} = ${icons.reduce((x, y) => x + y, 0)}), then multiply by the key: × ${scale} = ${total} students.`
          : `Fantasy has ${icons[2]} stars, and each star is ${scale} students: ${icons[2]} × ${scale} = ${correct}.` });
    }
    case "rulerLength": {
      const whole = randInt(rng, 2, 7);
      const frac = pick(rng, [[1, 2], [1, 4], [3, 4]]);
      const correct = `${whole} ${frac[0]}/${frac[1]} inches`;
      const { choices, answerIndex } = makeChoices(rng, correct, [
        `${whole} inches`, `${whole + 1} inches`,
        `${whole} ${frac[1] - frac[0]}/${frac[1]} inches`,
        `${whole - 1} ${frac[0]}/${frac[1]} inches`]);
      return FQ({ type, category: GEO, benchmark: "MA.3.M.1.1",
        skill: "Measuring length",
        visual: { kind: "ruler", whole, n: frac[0], d: frac[1] },
        prompt: `${name} measures a ribbon with a ruler, as shown. How long, in inches, is the ribbon?`,
        choices, answerIndex,
        why: `The ribbon ends at ${whole} whole inches plus ${frac[0]}/${frac[1]} of the next inch: ${correct}.` });
    }
    case "clockRead": {
      const hour = randInt(rng, 1, 12);
      const minute = randInt(rng, 1, 59);
      const ampm = rng() < 0.5 ? "a.m." : "p.m.";
      const fmt = (h, m) => `${h}:${String(m).padStart(2, "0")} ${ampm}`;
      const { choices, answerIndex } = makeChoices(rng, fmt(hour, minute), [
        fmt(hour, (minute + 30) % 60), fmt(hour % 12 + 1, minute),
        fmt(hour, minute === 5 ? 55 : minute - 5)]);
      return FQ({ type, category: GEO, benchmark: "MA.3.M.2.1",
        skill: "Telling time",
        visual: { kind: "clock", hour, minute },
        prompt: `The clock shows a time in the ${ampm === "a.m." ? "morning" : "afternoon"}. What time does the clock show?`,
        choices, answerIndex,
        why: `The short hand is just past ${hour} and the long hand shows ${minute} minutes: ${fmt(hour, minute)}.` });
    }
    case "areaPerimeter": {
      const w = randInt(rng, 5, 12), h = randInt(rng, 3, 8);
      const part = (label, correct, wrongs) => {
        const { choices, answerIndex } = makeChoices(rng, correct, wrongs);
        return { prompt: label, choices, answerIndex };
      };
      return FQ({ type, format: "twoPart", category: GEO, benchmark: "MA.3.GR.2.3",
        skill: "Area and perimeter",
        visual: { kind: "rectangle", w, h },
        prompt: `A rectangle is ${w} units long and ${h} units wide.`,
        parts: [
          part("Part A: Which expression represents the perimeter?", `${w} + ${h} + ${w} + ${h}`,
            [`${w} × ${h}`, `${w} + ${h}`, `${w} + ${w} + ${h}`]),
          part("Part B: What is the area, in square units?", String(w * h),
            [String(2 * (w + h)), String(w + h), String(w * h + w)]),
        ],
        why: `Perimeter adds all four sides: ${w} + ${h} + ${w} + ${h} = ${2 * (w + h)}. Area multiplies: ${w} × ${h} = ${w * h} square units. They measure different things.` });
    }
    default: return null;
  }
}
function makeDemoFractionQuestion(rng, type, difficulty, FQ) {
  if (type === "fractionEntryModel") {
    const d = pick(rng, [4, 5, 6, 8, 10, 12]);
    const n = randInt(rng, 1, d - 1);
    return FQ({ type, format: "entry", benchmark: "MA.3.FR.1.2",
      skill: "Fraction models",
      visual: { kind: "bar", n, d },
      prompt: "A fraction model is shown. Create a fraction that represents the shaded part of the model.",
      entry: { kind: "fraction", answer: [n, d] },
      why: `${n} of the ${d} equal parts are shaded, so the fraction is ${F(n, d)} (any equivalent fraction is also correct).` });
  }
  if (type === "equivalentModelsMulti") {
    const bases = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 6], [5, 6]];
    const base = pick(rng, bases);
    const eqs = [];
    for (const d of FAST_DENOMS) {
      const n = base[0] * d / base[1];
      if (Number.isInteger(n) && n <= d && !(n === base[0] && d === base[1])) eqs.push([n, d]);
    }
    const correctModels = shuffle(rng, eqs).slice(0, Math.min(3, eqs.length));
    const wrongModels = uniqueBy(
      [[base[0] + 1, base[1] + 1], [base[0], base[1] + 2], [1, base[1]], [base[0] + 1, base[1]],
       [base[0] + 2, base[1] + 2], [1, 2], [2, 3], [3, 4], [1, 3], [1, 4], [2, 5], [5, 6]]
        .filter((c) => c[0] < c[1] && FAST_DENOMS.includes(c[1]) && !sameValue(c, base)),
      (c) => c.join("/")).slice(0, 5 - correctModels.length);
    const options = shuffle(rng, [
      ...correctModels.map((c) => ({ c, true: true })),
      ...wrongModels.map((c) => ({ c, true: false })),
    ]);
    return FQ({ type, format: "multi", benchmark: "MA.3.FR.2.2",
      skill: "Equivalent fractions",
      visual: { kind: "bar", n: base[0], d: base[1] },
      prompt: `The model shows ${F(...base)}. Select all the fraction models that are equivalent to the model shown.`,
      choices: options.map((o) => ({ label: F(...o.c),
        visual: { kind: "barModel", n: o.c[0], d: o.c[1] } })),
      answerIndices: options.flatMap((o, i) => (o.true ? [i] : [])),
      why: `Equivalent models shade the same amount of the whole as ${F(...base)}: ${correctModels.map((c) => F(...c)).join(", ")}.` });
  }
  return null;
}

function makeFastOtherQuestion(rng, type, difficulty = 3) {
  const FQ = (o) => fastQ({ ...o, difficulty,
    difficultyScore: DIFFICULTY_SCORES[difficulty] + randInt(rng, -4, 4) });
  const name = pick(rng, NAMES);
  const mc = (o) => FQ(o);
  if (BANK_TYPES.includes(type)) return makeBankQuestion(rng, type, difficulty, FQ, name);
  if (DEMO_OTHER_TYPES.includes(type)) {
    return makeDemoOtherQuestion(rng, type, difficulty, FQ, name);
  }
  if (difficulty >= 3) {
    const hardQ = makeHardOtherQuestion(rng, type, difficulty, FQ, name);
    if (hardQ) return hardQ;
  }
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
        `${commas(a * 1000)} + ${b * 10} + ${c * 100} + ${d + 1}`,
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
        `${commas(a)} = ${commas(b)}`, `The numbers cannot be compared`]);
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
      const subtract = rng() < 0.5;
      const a = randInt(rng, 480, 890), b = randInt(rng, 130, subtract ? a - 40 : 480);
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
      return mc({ type, category: "Number Sense and Multiplicative Reasoning", benchmark: "MA.3.AR.3.2",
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
      const a = randInt(rng, 3, 9); let b = randInt(rng, 3, 9);
      if (b === a) b = a === 9 ? 8 : a + 1;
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
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.AR.1.2",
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
      return mc({ type, category: "Number Sense and Additive Reasoning", benchmark: "MA.3.AR.1.2",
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
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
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
      return mc({ type, category: "Number Sense and Multiplicative Reasoning",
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
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
        benchmark: "MA.3.M.2.2", skill: "Elapsed time", meta: { startH, startM, mins },
        prompt: `A movie starts at ${startH}:${String(startM).padStart(2, "0")} p.m. and lasts ${mins} minutes. At what time does the movie end?`,
        choices, answerIndex,
        why: `Counting forward ${mins} minutes from ${startH}:${String(startM).padStart(2, "0")} p.m. gives ${end} p.m.` });
    }
    case "dataChart": {
      const labels = ["Apples", "Oranges", "Bananas", "Grapes"];
      const values = shuffle(rng, [3, 5, 7, 9, 11, 13]).slice(0, 4);
      const maxI = values.indexOf(Math.max(...values));
      const askMost = rng() < 0.5;
      const target = askMost ? maxI : values.indexOf(Math.min(...values));
      const { choices, answerIndex } = makeChoices(rng, labels[target],
        labels.filter((_, i) => i !== target));
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
        benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "dataChart", labels, values },
        prompt: `The bar graph shows students' favorite fruits. Which fruit was chosen by the ${askMost ? "most" : "fewest"} students?`,
        choices, answerIndex, meta: { values },
        why: `The ${askMost ? "tallest" : "shortest"} bar is ${labels[target]} with ${values[target]} students.` });
    }
    case "dataDifference": {
      const labels = ["Cats", "Dogs", "Fish", "Birds"];
      const values = shuffle(rng, [4, 6, 9, 12, 15]).slice(0, 4);
      const [i, j] = shuffle(rng, [0, 1, 2, 3]).slice(0, 2);
      const correct = Math.abs(values[i] - values[j]);
      const { choices, answerIndex } = makeChoices(rng, String(correct),
        [String(values[i] + values[j]), String(correct + 2), String(Math.max(values[i], values[j]))]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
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
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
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
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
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
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
        benchmark: "MA.3.M.1.1", skill: "Measurement tools",
        prompt: `Which tool is best to ${s.q}?`,
        choices, answerIndex, why: `${s.a} is the tool made for that job.` });
    }
    case "compositeArea": {
      const w = randInt(rng, 5, 9), h = randInt(rng, 3, 6), cutW = randInt(rng, 2, 3), cutH = randInt(rng, 1, 2);
      const correct = w * h - cutW * cutH;
      const { choices, answerIndex } = makeChoices(rng, `${correct} square units`,
        [`${w * h} square units`, `${correct + cutW} square units`, `${2 * (w + h)} square units`]);
      return mc({ type, category: "Geometric Reasoning, Measurement, and Data Analysis and Probability",
        benchmark: "MA.3.GR.2.4", skill: "Area of composite figures", meta: { w, h, cutW, cutH },
        prompt: `A figure is made by cutting a ${cutW}-by-${cutH} rectangle out of a ${w}-by-${h} rectangle. What is the area of the figure?`,
        choices, answerIndex,
        why: `The big rectangle has area ${w} × ${h} = ${w * h}. Subtract the cut-out ${cutW} × ${cutH} = ${cutW * cutH}: ${w * h} − ${cutW * cutH} = ${correct} square units.` });
    }
    default: throw new Error(`unknown FAST other type ${type}`);
  }
}

/* ----- Expanded variant bank (patch #7) -----
   Many more item forms per benchmark, modeled on the released/sample
   forms in the research blueprint: typed answers, exact-set select-all,
   embedded dropdowns, hot text, matching grids, scaled displays,
   inverse and two-step structures. Difficulty regimes: tier<=2 direct,
   tier 3 core, tier 4 hard, tier 5 hardest (inverse / two-step /
   exact-set / scaled / explanation). All inside benchmark limits. */
const BANK_TYPES = [
  // Additive
  "wordFormNumber", "baseTenModel", "numberLineWhole", "roundingInverse",
  "addSubEntry", "missingAddend", "twoStepAddSub", "evenOddSelect",
  "patternTable", "patternRule", "hotTextGreater",
  // Multiplicative
  "factFluency", "divisionFluency", "equalGroups", "arrayMissingRow",
  "areaCountSquares", "propertyName", "regroupDropdowns", "trueEquationSelect",
  "unknownLetter", "multipleBetween", "multiplyHundreds", "factFamilyMatch",
  // Fractions
  "unitNumberLine", "unitUnequalParts", "unitPartSize", "mixedToImproper",
  "improperWordForm", "pointValueFraction", "rulerFraction", "modelBuild",
  "fractionHotText", "compareExplain",
  // Geometry / measurement / data
  "measurementWord", "measurementCompare", "thermometerRead", "beakerRead",
  "cmRuler", "clockMatch", "elapsedSplit", "linePlotRead", "circleGraphRead",
  "scaledBarRead", "representLinePlot", "completeTable", "compositePerimeter",
  "quadrilateralSelect", "symmetryCount", "linesInFigure", "drawRectangle",
  "dataTwoStep", "areaSquaresSelect", "elapsedEndTime", "symmetrySelect", "clockEntry",
];
function makeBankQuestion(rng, type, difficulty, FQ, name) {
  const ADD = "Number Sense and Additive Reasoning";
  const MUL = "Number Sense and Multiplicative Reasoning";
  const GEO = "Geometric Reasoning, Measurement, and Data Analysis and Probability";
  const hard = difficulty >= 4, hardest = difficulty >= 5;
  const mc = (o) => { const { choices, answerIndex } = makeChoices(rng, o.correct, o.distractors);
    return FQ({ type, format: "mc", category: o.category, benchmark: o.benchmark,
      skill: o.skill, prompt: o.prompt, visual: o.visual || null, choices, answerIndex,
      meta: o.meta || {}, why: o.why }); };
  const entry = (o) => FQ({ type, format: "entry", category: o.category,
    benchmark: o.benchmark, skill: o.skill, prompt: o.prompt, visual: o.visual || null,
    entry: o.entry, meta: o.meta || {}, why: o.why });
  const multi = (o) => { const options = shuffle(rng, o.options);
    return FQ({ type, format: o.format || "multi", category: o.category,
      benchmark: o.benchmark, skill: o.skill, prompt: o.prompt, visual: o.visual || null,
      choices: options.map((x) => x.text),
      answerIndices: options.flatMap((x, i) => (x.true ? [i] : [])),
      meta: o.meta || {}, why: o.why }); };
  switch (type) {
    case "wordFormNumber": {
      const t = randInt(rng, 2, 9), h = pick(rng, [0, randInt(rng, 1, 9)]),
        te = pick(rng, [0, randInt(rng, 1, 9)]), o = randInt(rng, 1, 9);
      const n = t * 1000 + h * 100 + te * 10 + o;
      const words = `${NUM_WORDS[t]} thousand${h ? ` ${NUM_WORDS[h]} hundred` : ""}` +
        `${te ? ` ${["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"][te]}` : ""}` +
        `${o ? `${te ? "-" : " "}${NUM_WORDS[o]}` : ""}`;
      if (hardest) return entry({ category: ADD, benchmark: "MA.3.NSO.1.1",
        skill: "Read and write numbers",
        prompt: `Enter the number that is written as: ${words}.`,
        entry: { kind: "number", answer: n }, meta: { n },
        why: `${words} is ${commas(n)} in standard form.` });
      return mc({ category: ADD, benchmark: "MA.3.NSO.1.1", skill: "Read and write numbers",
        prompt: `Which number is written as: ${words}?`, correct: commas(n),
        distractors: [commas(n + 100), commas(n - 10), commas(t * 100 + h * 10 + o)],
        meta: { n }, why: `${words} is ${commas(n)}.` });
    }
    case "baseTenModel": {
      const t = randInt(rng, 1, 6), h = randInt(rng, 11, 18), te = randInt(rng, 2, 9), o = randInt(rng, 1, 9);
      const n = t * 1000 + h * 100 + te * 10 + o;
      return entry({ category: ADD, benchmark: "MA.3.NSO.1.2",
        skill: "Composing and decomposing numbers",
        visual: { kind: "baseTen", t, h, te, o },
        prompt: `A model shows ${t} thousands, ${h} hundreds, ${te} tens and ${o} ones. Enter the number the model represents.`,
        entry: { kind: "number", answer: n }, meta: { n },
        why: `${h} hundreds is ${commas(h * 100)}, so the total is ${commas(t * 1000)} + ${commas(h * 100)} + ${te * 10} + ${o} = ${commas(n)}.` });
    }
    case "numberLineWhole": {
      const scale = pick(rng, hardest ? [25, 250, 500] : [50, 100, 1000]);
      const base = randInt(rng, 1, 6) * scale * 2;
      const steps = randInt(rng, 2, 8);
      const value = base + steps * scale;
      return entry({ category: ADD, benchmark: "MA.3.NSO.1.3",
        skill: "Plot, order and compare whole numbers",
        visual: { kind: "wholeLine", min: base, max: base + 10 * scale, scale, value },
        prompt: hardest ? `Point P is shown on the number line. Enter the value of point P.` : `Point P is shown on the number line. Each tick mark is ${scale}. Enter the value of point P.`,
        entry: { kind: "number", answer: value }, meta: { value, scale },
        why: `Count ${steps} intervals of ${scale} from ${commas(base)}: ${commas(base)} + ${steps} × ${scale} = ${commas(value)}.` });
    }
    case "roundingInverse": {
      const unit = hardest ? 10 : 100;
      const target = unit === 10 ? randInt(rng, 12, 98) * 10 : randInt(rng, 2, 9) * 100;
      const half = unit / 2;
      return multi({ category: ADD, benchmark: "MA.3.NSO.1.4", skill: "Rounding",
        prompt: `Select all the numbers that round to ${commas(target)} when rounded to the nearest ${unit}.`,
        options: [
          { text: commas(target - randInt(rng, 1, half - 1)), true: true },
          { text: commas(target + randInt(rng, 1, half - 1)), true: true },
          { text: commas(target - half), true: true },
          { text: commas(target + half), true: false },
          { text: commas(target + unit + randInt(rng, 1, half)), true: false },
        ],
        why: `Numbers from ${commas(target - half)} to ${commas(target + half - 1)} round to ${commas(target)} to the nearest ${unit}.` });
    }
    case "addSubEntry": {
      const a = randInt(rng, 3000, 9000);
      const b = a - randInt(rng, 23, hardest ? 480 : 190);
      return entry({ category: ADD, benchmark: "MA.3.NSO.2.1",
        skill: "Adding and subtracting",
        prompt: `Enter the value of the expression: ${commas(a)} − ${commas(b)}`,
        entry: { kind: "number", answer: a - b }, meta: { a, b },
        why: `${commas(a)} − ${commas(b)} = ${a - b}. Count up from ${commas(b)} to ${commas(a)} to check.` });
    }
    case "missingAddend": {
      const total = randInt(rng, 1200, 8900), part = randInt(rng, 300, total - 200);
      const form = pick(rng, ["add", "sub"]);
      return entry({ category: ADD, benchmark: "MA.3.NSO.2.1",
        skill: "Adding and subtracting",
        prompt: form === "add"
          ? `Enter the missing number: ___ + ${commas(part)} = ${commas(total)}`
          : `Enter the missing number: ${commas(total)} − ___ = ${commas(part)}`,
        entry: { kind: "number", answer: total - part }, meta: { total, part },
        why: `The missing number is ${commas(total)} − ${commas(part)} = ${commas(total - part)}.` });
    }
    case "twoStepAddSub": {
      const start = randInt(rng, 400, 900), used = randInt(rng, 120, 300), more = randInt(rng, 80, 260);
      const correct = start - used + more;
      if (hard) return entry({ category: ADD, benchmark: "MA.3.AR.1.2",
        skill: "Two-step word problems",
        prompt: `${name} had ${start} stickers. ${name} gave ${used} stickers to a friend, then bought ${more} more stickers. How many stickers does ${name} have now? Enter the number.`,
        entry: { kind: "number", answer: correct }, meta: { start, used, more },
        why: `${start} − ${used} = ${start - used}, then ${start - used} + ${more} = ${correct} stickers.` });
      return mc({ category: ADD, benchmark: "MA.3.AR.1.2", skill: "Two-step word problems",
        prompt: `${name} had ${start} stickers. ${name} gave ${used} stickers to a friend, then bought ${more} more stickers. How many stickers does ${name} have now?`,
        correct: String(correct),
        distractors: [String(start - used), String(start + used + more), String(correct + 10)],
        why: `${start} − ${used} = ${start - used}, then ${start - used} + ${more} = ${correct}. Answering ${start - used} stops after the first step.` });
    }
    case "evenOddSelect": {
      const used = new Set();
      const mk = (even) => { let n = randInt(rng, 101, 998);
        if ((n % 2 === 0) !== even) n++;
        while (used.has(n)) n += 2;
        used.add(n); return n; };
      const wantEven = rng() < 0.5;
      return multi({ category: ADD, benchmark: "MA.3.AR.3.1", skill: "Even and odd numbers",
        prompt: `Select all the ${wantEven ? "even" : "odd"} numbers.`,
        options: [0, 1, 2].map(() => ({ text: String(mk(wantEven)), true: true }))
          .concat([0, 1].map(() => ({ text: String(mk(!wantEven)), true: false }))),
        why: `Only the ones digit decides: ${wantEven ? "even numbers end in 0, 2, 4, 6 or 8" : "odd numbers end in 1, 3, 5, 7 or 9"}.` });
    }
    case "patternTable": {
      const start = randInt(rng, 3, 12), step = pick(rng, [3, 4, 5, 6, 7, 8]);
      const pos = hardest ? randInt(rng, 7, 10) : 6;
      const correct = start + (pos - 1) * step;
      const ord = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"][pos];
      return entry({ category: ADD, benchmark: "MA.3.AR.3.3", skill: "Number patterns",
        visual: { kind: "dataTable", labels: ["Position", "1st", "2nd", "3rd", "4th"],
          values: ["Value", start, start + step, start + 2 * step, start + 3 * step] },
        prompt: `A number pattern is shown in the table. Enter the ${ord} number in the pattern.`,
        entry: { kind: "number", answer: correct }, meta: { start, step, pos },
        why: `Each number increases by ${step}. The ${ord} number is ${start} + ${pos - 1} × ${step} = ${correct}.` });
    }
    case "patternRule": {
      const kind = pick(rng, ["add", "subtract", "multiply", "divide"]);
      let seq, rule;
      if (kind === "add") {
        const a = randInt(rng, 3, 40), step = randInt(rng, hardest ? 7 : 3, 15);
        seq = [0, 1, 2, 3].map((i) => a + i * step); rule = `Add ${step} each time`;
      } else if (kind === "subtract") {
        const step = randInt(rng, hardest ? 9 : 4, 18), a = step * 4 + randInt(rng, 5, 60);
        seq = [0, 1, 2, 3].map((i) => a - i * step); rule = `Subtract ${step} each time`;
      } else if (kind === "multiply") {
        const a = randInt(rng, 2, 6), f = pick(rng, hardest ? [3] : [2, 3]);
        seq = [0, 1, 2, 3].map((i) => a * f ** i); rule = `Multiply by ${f} each time`;
      } else {
        const f = pick(rng, hardest ? [3] : [2, 3]), a = randInt(rng, 2, 6) * f ** 3;
        seq = [0, 1, 2, 3].map((i) => a / f ** i); rule = `Divide by ${f} each time`;
      }
      const others = ["Add 6 each time", "Subtract 12 each time",
        "Multiply by 2 each time", "Divide by 2 each time",
        `Add ${seq[1] - seq[0] + 2} each time`, `Subtract ${seq[0] - seq[1] + 2} each time`]
        .filter((r) => r !== rule);
      return mc({ category: ADD, benchmark: "MA.3.AR.3.3", skill: "Number patterns",
        prompt: `The first four numbers in a pattern are ${seq.join(", ")}. Which rule describes the pattern?`,
        correct: rule, distractors: shuffle(rng, others).slice(0, 3),
        meta: { seq }, why: `From ${seq[0]} to ${seq[1]} to ${seq[2]}: ${rule.toLowerCase()}.` });
    }
    case "hotTextGreater": {
      const base = randInt(rng, 3000, 8000); const near = hardest ? [5, 60] : [15, 400];
      return multi({ format: "hotText", category: ADD, benchmark: "MA.3.NSO.1.3",
        skill: "Compare whole numbers",
        prompt: `Click all the numbers that are greater than ${commas(base)}.`,
        options: [
          { text: commas(base + randInt(rng, near[0], near[1])), true: true },
          { text: commas(base + randInt(rng, 500, 1500)), true: true },
          { text: commas(base), true: false },
          { text: commas(base - randInt(rng, near[0], near[1])), true: false },
          { text: commas(base - randInt(rng, 500, 1500)), true: false },
        ],
        why: `Compare place by place from the thousands: only numbers greater than ${commas(base)} count, and ${commas(base)} itself is not greater.` });
    }
    case "factFluency": {
      const a = randInt(rng, hardest ? 6 : 3, 12), b = randInt(rng, hardest ? 6 : 3, 12);
      return entry({ category: MUL, benchmark: "MA.3.NSO.2.4",
        skill: "Multiplication facts",
        prompt: `Enter the product: ${a} × ${b} = ___`,
        entry: { kind: "number", answer: a * b }, meta: { a, b },
        why: `${a} groups of ${b} make ${a * b}, so ${a} × ${b} = ${a * b}.` });
    }
    case "divisionFluency": {
      const b = randInt(rng, hardest ? 6 : 3, 12), q = randInt(rng, hardest ? 6 : 3, 12);
      return entry({ category: MUL, benchmark: "MA.3.NSO.2.4",
        skill: "Division facts",
        prompt: `Enter the quotient: ${b * q} ÷ ${b} = ___`,
        entry: { kind: "number", answer: q }, meta: { b, q },
        why: `Since ${b} × ${q} = ${b * q}, ${b * q} ÷ ${b} = ${q}.` });
    }
    case "equalGroups": {
      const g = randInt(rng, hardest ? 6 : 3, 12), per = randInt(rng, hardest ? 6 : 3, 12);
      const correct = `${g} × ${per} = ${g * per}`;
      return mc({ category: MUL, benchmark: "MA.3.NSO.2.2",
        skill: "Equal groups and arrays",
        visual: { kind: "array", rows: g, cols: per },
        prompt: `The model shows ${g} equal groups. Which equation represents the model?`,
        correct, distractors: [`${g} + ${per} = ${g + per}`, `${per} × ${g} = ${g * per + g}`,
          `${g * per} ÷ ${g} = ${per + 1}`],
        why: `${g} groups of ${per} is ${g} × ${per} = ${g * per}.` });
    }
    case "arrayMissingRow": {
      const r = randInt(rng, hardest ? 6 : 3, 12), c = randInt(rng, hardest ? 7 : 4, 12);
      return entry({ category: MUL, benchmark: "MA.3.NSO.2.2",
        skill: "Equal groups and arrays",
        visual: { kind: "array", rows: r, cols: c },
        prompt: `An array has ${r * c} squares in all, with ${c} squares in each row. Enter the number of rows.`,
        entry: { kind: "number", answer: r }, meta: { r, c },
        why: `${r * c} ÷ ${c} = ${r} rows, because ${r} × ${c} = ${r * c}.` });
    }
    case "areaCountSquares": {
      const r = randInt(rng, hardest ? 7 : 3, 12), c = randInt(rng, hardest ? 8 : 4, 12);
      return entry({ category: MUL, benchmark: "MA.3.GR.2.1",
        skill: "Area by counting unit squares",
        visual: { kind: "array", rows: r, cols: c },
        prompt: `A rectangle is covered with unit squares with no gaps or overlaps, as shown. Enter the area of the rectangle, in square units.`,
        entry: { kind: "number", answer: r * c }, meta: { r, c },
        why: `Count the unit squares: ${r} rows of ${c} is ${r * c} square units.` });
    }
    case "propertyName": {
      const a = randInt(rng, 3, 9), b = randInt(rng, 3, 9), c = randInt(rng, 2, 6);
      const forms = [
        { eq: `${a} × ${b} = ${b} × ${a}`, name: "Commutative property" },
        { eq: `(${a} × ${b}) × ${c} = ${a} × (${b} × ${c})`, name: "Associative property" },
        { eq: `${a} × ${b + 10} = (${a} × 10) + (${a} × ${b})`, name: "Distributive property" },
      ];
      const f = pick(rng, forms);
      return mc({ category: MUL, benchmark: "MA.3.AR.1.1",
        skill: "Properties of multiplication",
        prompt: `Which property is shown by the equation ${f.eq}?`,
        correct: f.name,
        distractors: forms.map((x) => x.name).filter((x) => x !== f.name)
          .concat(["Identity property"]),
        why: `${f.eq} shows the ${f.name.toLowerCase()}.` });
    }
    case "regroupDropdowns": {
      const [a, b, c] = shuffle(rng, [3, 4, 5, 6, 7, 8]).slice(0, 3);
      const product = a * b * c;
      const pairs = [`${a} and ${b}`, `${a} and ${c}`, `${b} and ${c}`];
      const part = (label, correct, choices) => {
        const opts = shuffle(rng, choices);
        return { prompt: label, choices: opts, answerIndex: opts.indexOf(correct) };
      };
      return FQ({ type, format: "dropdowns", category: MUL, benchmark: "MA.3.AR.1.1",
        skill: "Properties of multiplication",
        prompt: `An expression is shown: ${a} × ${b} × ${c}. Complete the sentence to describe one way to find its value.`,
        parts: [
          part("First, multiply", `${a} and ${b}`, pairs),
          part("Then multiply the result by", String(c), [String(a), String(b), String(c)]),
          part("The product is", String(product),
            [String(product), String(a * b + c), String(a + b * c), String(product + a)]),
        ],
        meta: { a, b, c },
        why: `${a} × ${b} = ${a * b}, and ${a * b} × ${c} = ${product}. Regrouping does not change the product.` });
    }
    case "trueEquationSelect": {
      const a = randInt(rng, 3, 9), b = randInt(rng, 3, 9), c = randInt(rng, 2, 8);
      return multi({ category: MUL, benchmark: "MA.3.AR.2.2", skill: "True equations",
        prompt: `Select all the equations that are true.`,
        options: [
          { text: `${a} × ${b} = ${b} × ${a}`, true: true },
          { text: `${a * b} ÷ ${a} = ${b}`, true: true },
          { text: `${a} × ${b} = ${a} × ${b + 1}`, true: false },
          { text: `${c} × ${c} = ${c} + ${c}`, true: c * c === c + c },
          { text: `${a * b} ÷ ${b} = ${a + 1}`, true: false },
        ],
        why: `Check both sides of each equation. The equal sign means both sides have the same value.` });
    }
    case "unknownLetter": {
      const b = randInt(rng, hardest ? 6 : 3, 12), u = randInt(rng, hardest ? 6 : 3, 12);
      const form = pick(rng, ["mult", "div1", "div2"]);
      const eq = form === "mult" ? `u × ${b} = ${u * b}`
        : form === "div1" ? `${u * b} ÷ u = ${b}` : `${u * b} ÷ ${b} = u`;
      return entry({ category: MUL, benchmark: "MA.3.AR.2.3", skill: "Unknown numbers",
        prompt: `Enter the value of u that makes the equation true: ${eq}`,
        entry: { kind: "number", answer: u }, meta: { b, u },
        why: `Since ${u} × ${b} = ${u * b}, u = ${u}.` });
    }
    case "multipleBetween": {
      const base = pick(rng, [4, 6, 7, 8, 9]);
      const k = randInt(rng, 3, 12), answer = base * k;
      return entry({ category: MUL, benchmark: "MA.3.AR.3.2", skill: "Multiples",
        prompt: `Enter a number between ${answer - base + 1} and ${answer + base - 1} that is a multiple of ${base}.`,
        entry: { kind: "number", answer }, meta: { base, answer },
        why: `${base} × ${k} = ${answer}, and ${answer} is between ${answer - base + 1} and ${answer + base - 1}.` });
    }
    case "multiplyHundreds": {
      const a = randInt(rng, 3, 9), mult = pick(rng, hardest ? [300, 400, 600, 700, 800, 900] : [20, 30, 40, 60, 70, 80, 90, 200, 300]);
      return entry({ category: MUL, benchmark: "MA.3.NSO.2.3",
        skill: "Multiplying by multiples of 10 and 100",
        prompt: `Enter the product: ${a} × ${mult} = ___`,
        entry: { kind: "number", answer: a * mult }, meta: { a, mult },
        why: `${a} × ${mult} is ${a} × ${mult / (mult >= 100 ? 100 : 10)} ${mult >= 100 ? "hundreds" : "tens"} = ${commas(a * mult)}.` });
    }
    case "factFamilyMatch": {
      const a = randInt(rng, hardest ? 6 : 3, 12), b = randInt(rng, hardest ? 6 : 3, 12);
      const rows = [
        { label: `${a} × ${b}`, answer: String(a * b) },
        { label: `${a * b} ÷ ${a}`, answer: String(b) },
        { label: `${a * b} ÷ ${b}`, answer: String(a) },
      ];
      const columns = shuffle(rng, uniqueBy(
        [String(a * b), String(b), String(a), String(a + b)], (x) => x));
      return FQ({ type, format: "matchingGrid", category: MUL, benchmark: "MA.3.AR.2.1",
        skill: "Division as a missing factor",
        prompt: `Match each expression to its value.`,
        rows, columns, meta: { a, b },
        why: `Multiplication and division undo each other: ${a} × ${b} = ${a * b}, so ${a * b} ÷ ${a} = ${b} and ${a * b} ÷ ${b} = ${a}.` });
    }
    case "unitNumberLine": {
      const d = pick(rng, hardest ? [6, 8, 10, 12] : [3, 4, 5, 6, 8, 10, 12]);
      const { choices, answerIndex } = fractionChoices(rng, [1, d],
        [[2, d], [1, d === 12 ? 10 : d + 1], [d - 1, d], [1, 2]]);
      return FQ({ type, category: "Fractional Reasoning", benchmark: "MA.3.FR.1.1",
        skill: "Unit fractions",
        visual: { kind: "pointChoices", base: null, points: [[1, d]], labels: ["P"] },
        prompt: `Point P is shown on the number line. What fraction does point P represent?`,
        choices, answerIndex, meta: { d },
        why: `The whole from 0 to 1 is split into ${d} equal parts. Point P is one part from 0, so it is 1/${d}.` });
    }
    case "unitUnequalParts": {
      const d = pick(rng, hardest ? [6, 8, 10, 12] : [3, 4, 6]);
      const options = shuffle(rng, [
        { visual: { kind: "unequalBar", parts: Array.from({ length: d }, () => 1), shaded: 1 }, true: true },
        { visual: { kind: "unequalBar", parts: [2, ...Array.from({ length: d - 1 }, () => 1)], shaded: 1 }, true: false },
        { visual: { kind: "unequalBar", parts: [1, 2, ...Array.from({ length: Math.max(0, d - 2) }, () => 1)], shaded: 1 }, true: false },
        { visual: { kind: "unequalBar", parts: Array.from({ length: d + 1 }, () => 1), shaded: 2 }, true: false },
      ]);
      return FQ({ type, category: "Fractional Reasoning", benchmark: "MA.3.FR.1.1",
        skill: "Unit fractions",
        prompt: `Which model shows the unit fraction 1/${d}?`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i], visual: o.visual })),
        answerIndex: options.findIndex((o) => o.true), meta: { d },
        why: `A unit fraction needs ${d} equal parts with exactly one part shaded. Unequal parts cannot name a fraction.` });
    }
    case "unitPartSize": {
      const [d1, d2] = shuffle(rng, [3, 4, 5, 6, 8, 10, 12]).slice(0, 2);
      const bigger = Math.min(d1, d2);
      const { choices, answerIndex } = fractionChoices(rng, [1, bigger],
        [[1, Math.max(d1, d2)], [2, bigger], [1, 2]]);
      return FQ({ type, category: "Fractional Reasoning", benchmark: "MA.3.FR.1.1",
        skill: "Unit fractions",
        visual: { kind: "twoBars", a: [1, d1], b: [1, d2], hideLabels: true },
        prompt: `Two same-size wholes are shown. One is split into ${d1} equal parts and the other into ${d2} equal parts. Which unit fraction is the larger piece?`,
        choices, answerIndex, meta: { d1, d2 },
        why: `Fewer equal parts means each part is larger, so 1/${bigger} is larger than 1/${Math.max(d1, d2)}.` });
    }
    case "mixedToImproper": {
      const d = pick(rng, hardest ? [5, 6, 8, 10, 12] : FAST_DENOMS), whole = randInt(rng, hardest ? 2 : 1, 4), n = randInt(rng, 1, d - 1);
      return entry({ category: "Fractional Reasoning", benchmark: "MA.3.FR.1.2",
        skill: "Fractions greater than one",
        prompt: `Enter ${whole} ${F(n, d)} as a fraction greater than one (an improper fraction).`,
        entry: { kind: "fraction", answer: [whole * d + n, d] }, meta: { whole, n, d },
        why: `${whole} wholes is ${whole * d} parts of size 1/${d}. With ${n} more parts: ${F(whole * d + n, d)}.` });
    }
    case "improperWordForm": {
      const d = pick(rng, hardest ? [5, 6, 8, 10, 12] : FAST_DENOMS), n = randInt(rng, d + 1, hardest ? 19 : 11);
      const correct = `${NUM_WORDS[n]}-${DENOM_WORDS[d][1]}`;
      return mc({ category: "Fractional Reasoning", benchmark: "MA.3.FR.1.3",
        skill: "Fraction word form",
        prompt: `How is the fraction ${F(n, d)} written in word form?`,
        correct, distractors: [`${DENOM_WORDS[d][1]}-${NUM_WORDS[n]}`,
          `${NUM_WORDS[n]} ${DENOM_WORDS[d][1]}`, `${NUM_WORDS[d]}-${DENOM_WORDS[d][1]}`],
        meta: { n, d }, why: `${F(n, d)} is read as “${correct}” — ${n} parts of size 1/${d}.` });
    }
    case "pointValueFraction": {
      const d = pick(rng, hardest ? [6, 8, 10, 12] : [4, 5, 6, 8, 10, 12]);
      const n = randInt(rng, 1, 2 * d - 1);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[n + 1, d], [n, d === 12 ? 10 : d + 1], [d, n], [Math.max(1, n - 1), d]]);
      return FQ({ type, category: "Fractional Reasoning", benchmark: "MA.3.FR.2.1",
        skill: "Fractions on a number line",
        visual: { kind: "pointChoices", base: null, points: [[n, d]], labels: ["P"], max: 2 },
        prompt: `Point P is shown on the number line. What value does point P represent?`,
        choices, answerIndex, meta: { n, d },
        why: `Each whole is split into ${d} equal parts. Point P is ${n} parts from 0, so it is ${F(n, d)}.` });
    }
    case "rulerFraction": {
      const d = pick(rng, [2, 4]);
      const n = randInt(rng, 1, 3 * d - 1);
      if (n % d === 0) return makeBankQuestion(rng, type, difficulty, FQ, name);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[n + 1, d], [n, d * 2], [d, n], [Math.max(1, n - 1), d]]);
      return FQ({ type, category: "Fractional Reasoning", benchmark: "MA.3.FR.2.1",
        skill: "Fractions on a number line",
        visual: { kind: "ruler", whole: Math.floor(n / d), n: n % d, d },
        prompt: `A ribbon is measured with an inch ruler, as shown. How long is the ribbon, in inches, written as a fraction?`,
        choices, answerIndex, meta: { n, d },
        why: `The ribbon ends ${n} parts of size 1/${d} inch from 0, so it is ${F(n, d)} inches long.` });
    }
    case "modelBuild": {
      const d = pick(rng, [3, 4, 5, 6, 8, 10, 12]);
      const n = randInt(rng, 1, d - 1);
      return FQ({ type, format: "modelBuild", category: "Fractional Reasoning",
        benchmark: "MA.3.FR.1.2", skill: "Representing fractions",
        prompt: `Build a fraction model that shows ${F(n, d)}. Choose how many equal parts to split the whole into, then shade the parts.`,
        model: { target: [n, d] }, meta: { n, d },
        why: `One correct model splits the whole into ${d} equal parts and shades ${n} of them. Equivalent models, like ${F(n * 2, d * 2)}, are also correct.` });
    }
    case "fractionHotText": {
      const d = pick(rng, [5, 6, 8]);
      const base = randInt(rng, 3, d - 1);
      return multi({ format: "hotText", category: "Fractional Reasoning",
        benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        prompt: `Click all the fractions that are greater than ${F(base, d)}.`,
        options: [
          { text: F(base + 1, d), true: true },
          { text: F(base + 2, d), true: true },
          { text: F(base, d), true: false },
          { text: F(base - 1, d), true: false },
          { text: F(1, d), true: false },
        ],
        why: `With the same denominator, more parts of size 1/${d} means a greater fraction.` });
    }
    case "compareExplain": {
      const n = randInt(rng, 2, 5);
      const [d1, d2] = shuffle(rng, [3, 4, 5, 6, 8, 12]).slice(0, 2);
      const bigger = n / d1 > n / d2 ? F(n, d1) : F(n, d2);
      const part = (label, correct, choices) => {
        const opts = shuffle(rng, choices);
        return { prompt: label, choices: opts, answerIndex: opts.indexOf(correct) };
      };
      return FQ({ type, format: "dropdowns", category: "Fractional Reasoning",
        benchmark: "MA.3.FR.2.1", skill: "Comparing fractions",
        prompt: `Complete the comparison of ${F(n, d1)} and ${F(n, d2)}.`,
        parts: [
          part("The greater fraction is", bigger, [F(n, d1), F(n, d2), "They are equal"]),
          part("because", "its parts are larger, and it has the same number of parts",
            ["its parts are larger, and it has the same number of parts",
             "its denominator is larger, so its parts are larger",
             "both fractions have the same numerator, so they are equal"]),
        ],
        meta: { n, d1, d2 },
        why: `Same numerator: the smaller denominator means larger parts, so ${bigger} is greater.` });
    }
    case "measurementWord": {
      const forms = [
        () => { const have = randInt(rng, 8, 40), need = have + randInt(rng, 9, 45);
          return { prompt: `${name} needs ${need} grams of salt for a science experiment. ${name} has ${have} grams of salt. How many more grams of salt does ${name} need? Enter the number of grams.`,
            answer: need - have, why: `${need} − ${have} = ${need - have} more grams.` }; },
        () => { const bags = randInt(rng, 3, 8), per = randInt(rng, 3, 9);
          return { prompt: `Each bag of flour weighs ${per} pounds. Enter the total weight, in pounds, of ${bags} bags of flour.`,
            answer: bags * per, why: `${bags} × ${per} = ${bags * per} pounds.` }; },
        () => { const total = randInt(rng, 200, 900), used = randInt(rng, 50, total - 50);
          return { prompt: `A bottle holds ${total} milliliters of water. ${name} pours out ${used} milliliters. How many milliliters of water are left? Enter the number.`,
            answer: total - used, why: `${total} − ${used} = ${total - used} milliliters.` }; },
        () => { const a = randInt(rng, 60, 95), b = randInt(rng, 5, 25);
          return { prompt: `The temperature was ${a} degrees Fahrenheit in the afternoon. By evening it dropped ${b} degrees. Enter the evening temperature, in degrees Fahrenheit.`,
            answer: a - b, why: `${a} − ${b} = ${a - b} degrees Fahrenheit.` }; },
      ];
      const f = pick(rng, forms)();
      return entry({ category: GEO, benchmark: "MA.3.M.1.2",
        skill: "Measurement word problems", prompt: f.prompt,
        entry: { kind: "number", answer: f.answer }, why: f.why });
    }
    case "measurementCompare": {
      const a = randInt(rng, 120, 480), b = a + randInt(rng, hardest ? 6 : 15, hardest ? 45 : 140);
      return entry({ category: GEO, benchmark: "MA.3.M.1.2",
        skill: "Measurement word problems",
        prompt: `One ribbon is ${b} centimeters long. Another ribbon is ${a} centimeters long. How many centimeters longer is the first ribbon? Enter the number.`,
        entry: { kind: "number", answer: b - a }, meta: { a, b },
        why: `${b} − ${a} = ${b - a} centimeters longer. Both lengths use the same unit, so no conversion is needed.` });
    }
    case "thermometerRead": {
      const temp = randInt(rng, 35, 98);
      return entry({ category: GEO, benchmark: "MA.3.M.1.1", skill: "Measurement",
        visual: { kind: "thermometer", temp },
        prompt: `A thermometer is shown. Enter the temperature, in degrees Fahrenheit.`,
        entry: { kind: "number", answer: temp }, meta: { temp },
        why: `The top of the red column reaches ${temp} degrees Fahrenheit.` });
    }
    case "beakerRead": {
      const level = pick(rng, [150, 200, 250, 300, 350, 400, 450]);
      return entry({ category: GEO, benchmark: "MA.3.M.1.1", skill: "Measurement",
        visual: { kind: "beaker", level, max: 500 },
        prompt: `A beaker of water is shown. Enter the volume of water, in milliliters.`,
        entry: { kind: "number", answer: level }, meta: { level },
        why: `The water reaches the ${level} milliliter mark.` });
    }
    case "cmRuler": {
      const len = randInt(rng, 4, 18);
      return entry({ category: GEO, benchmark: "MA.3.M.1.1", skill: "Measuring length",
        visual: { kind: "cmRuler", len },
        prompt: `${name} measures a pencil with a centimeter ruler, as shown. Enter the length of the pencil, in centimeters.`,
        entry: { kind: "number", answer: len }, meta: { len },
        why: `The pencil ends at the ${len} centimeter mark.` });
    }
    case "clockMatch": {
      const times = shuffle(rng, [[2, 17], [4, 42], [7, 28], [9, 53], [11, 6], [5, 37]]).slice(0, 3);
      const fmt = ([h, m]) => `${h}:${String(m).padStart(2, "0")}`;
      const columns = shuffle(rng, [...times.map(fmt), fmt([times[0][0], (times[0][1] + 30) % 60])]);
      return FQ({ type, format: "matchingGrid", category: GEO, benchmark: "MA.3.M.2.1",
        skill: "Telling time",
        prompt: `Match each analog clock to the digital clock that shows the same time.`,
        rows: times.map((t) => ({ label: `Clock showing hour hand past ${t[0]}`,
          visual: { kind: "clock", hour: t[0], minute: t[1] }, answer: fmt(t) })),
        columns, meta: { times },
        why: `Read the short hand for the hour and count minutes with the long hand: ${times.map(fmt).join(", ")}.` });
    }
    case "elapsedSplit": {
      const total = pick(rng, [35, 40, 45, 50, 55]);
      const first = randInt(rng, 8, total - 8);
      return entry({ category: GEO, benchmark: "MA.3.M.2.2", skill: "Elapsed time",
        prompt: `${name} spends ${total} minutes on homework in all. ${name} spends ${first} minutes on reading and the rest of the time on math. Enter the number of minutes ${name} spends on math.`,
        entry: { kind: "number", answer: total - first }, meta: { total, first },
        why: `${total} − ${first} = ${total - first} minutes on math.` });
    }
    case "linePlotRead": {
      const values = [2, 3, 4, 5, 6];
      let counts = values.map(() => randInt(rng, 0, 5));
      while (counts.filter((c) => c === Math.max(...counts)).length !== 1) {
        counts = values.map(() => randInt(rng, 0, 5));
      }
      const idx = counts.indexOf(Math.max(...counts));
      return mc({ category: GEO, benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "linePlot", values, counts, unit: "inches" },
        prompt: `The line plot shows ribbon lengths. Each ✕ stands for one ribbon of exactly that length. Which length do the most ribbons have?`,
        correct: `${values[idx]} inches`,
        distractors: values.filter((_, i) => i !== idx).slice(0, 3).map((v) => `${v} inches`),
        meta: { values, counts },
        why: `Count the ✕s in each stack — each ✕ is one ribbon of exactly that length (a 3-inch ribbon counts only in the 3-inch stack). The tallest stack is ${values[idx]} inches, with ${counts[idx]} ribbons.` });
    }
    case "circleGraphRead": {
      const labels = ["Soccer", "Art", "Music", "Chess"];
      const values = shuffle(rng, [6, 9, 12, 15]).slice(0, 4);
      const ask = randInt(rng, 0, 3);
      return entry({ category: GEO, benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "circleGraph", labels, values },
        prompt: `The circle graph shows students' favorite clubs. Enter the number of students who chose ${labels[ask]}.`,
        entry: { kind: "number", answer: values[ask] }, meta: { labels, values, ask },
        why: `The ${labels[ask]} section of the circle graph is labeled ${values[ask]} students.` });
    }
    case "scaledBarRead": {
      const labels = ["Mon", "Tue", "Wed", "Thu"];
      const scale = pick(rng, [2, 5]);
      const units = labels.map(() => randInt(rng, 2, hardest ? 11 : 8));
      const values = units.map((u) => u * scale);
      const i = randInt(rng, 0, 3);
      return entry({ category: GEO, benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "scaledChart", labels, values, scale },
        prompt: `The bar graph shows books read each day. Enter the number of books read on ${labels[i]}.`,
        entry: { kind: "number", answer: values[i] }, meta: { labels, values, scale, i },
        why: `Each grid line is ${scale} books. The ${labels[i]} bar reaches ${units[i]} grid lines: ${units[i]} × ${scale} = ${values[i]} books.` });
    }
    case "representLinePlot": {
      const lengths = [3, 3, 4, 5, 5, 5];
      const values = [3, 4, 5];
      const correctCounts = [2, 1, 3];
      const options = shuffle(rng, [
        { counts: correctCounts, true: true },
        { counts: [3, 1, 2], true: false },
        { counts: [2, 3, 1], true: false },
        { counts: [1, 2, 3], true: false },
      ]);
      return FQ({ type, category: GEO, benchmark: "MA.3.DP.1.1",
        skill: "Representing data",
        prompt: `Six ribbons have lengths, in inches: ${lengths.join(", ")}. Which line plot represents the data?`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i],
          visual: { kind: "linePlot", values, counts: o.counts, unit: "inches" } })),
        answerIndex: options.findIndex((o) => o.true),
        why: `Count each length: two 3-inch, one 4-inch and three 5-inch ribbons. The correct plot has X stacks of 2, 1 and 3.` });
    }
    case "completeTable": {
      const labels = ["Red", "Blue", "Green", "Yellow"];
      const values = labels.map(() => randInt(rng, 4, 16));
      const total = values.reduce((x, y) => x + y, 0);
      const missing = randInt(rng, 0, 3);
      const shown = values.map((v, i) => (i === missing ? "?" : v));
      return entry({ category: GEO, benchmark: "MA.3.DP.1.1",
        skill: "Representing data",
        visual: { kind: "dataTable", labels, values: shown },
        prompt: `The table shows ${total} marbles in all. Enter the missing number of ${labels[missing]} marbles.`,
        entry: { kind: "number", answer: values[missing] }, meta: { values, missing },
        why: `The known counts add to ${total - values[missing]}. ${total} − ${total - values[missing]} = ${values[missing]} ${labels[missing]} marbles.` });
    }
    case "compositePerimeter": {
      const w = randInt(rng, hardest ? 9 : 7, 12), h = randInt(rng, hardest ? 7 : 5, 10);
      const cutW = randInt(rng, 2, 4), cutH = randInt(rng, 2, 3);
      const correct = 2 * (w + h);
      return entry({ category: GEO, benchmark: "MA.3.GR.2.4",
        skill: "Perimeter of composite figures",
        visual: { kind: "lShape", w, h, cutW, cutH, labels: true },
        prompt: `The L-shaped figure is shown with side lengths in units. Enter the perimeter of the figure, in units.`,
        entry: { kind: "number", answer: correct }, meta: { w, h, cutW, cutH },
        why: `Walking around the L, the inner sides replace the missing outer sides, so the perimeter equals a ${w}-by-${h} rectangle: 2 × (${w} + ${h}) = ${correct} units.` });
    }
    case "quadrilateralSelect": {
      const shapes = shuffle(rng, [
        { shape: "rectangle", true: true }, { shape: "square", true: true },
        { shape: "rhombus", true: true }, { shape: "trapezoid", true: true },
        { shape: "triangle", true: false },
      ]);
      const want = pick(rng, ["quadrilaterals", "shapes with 4 right angles"]);
      const isTrue = (s) => want === "quadrilaterals" ? s.true
        : ["rectangle", "square"].includes(s.shape);
      const options = shapes.map((s) => ({ ...s, true: isTrue(s) }));
      return FQ({ type, format: "multi", category: GEO, benchmark: "MA.3.GR.1.2",
        skill: "Quadrilaterals",
        prompt: `Select all the ${want}.`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i],
          visual: { kind: "shape", shape: o.shape } })),
        answerIndices: options.flatMap((o, i) => (o.true ? [i] : [])),
        why: want === "quadrilaterals"
          ? `Quadrilaterals have 4 sides: the rectangle, square, rhombus and trapezoid. A triangle has 3 sides.`
          : `Only the rectangle and the square have 4 square corners (right angles).` });
    }
    case "symmetryCount": {
      const forms = [
        { shape: "square", lines: 4 }, { shape: "rectangle", lines: 2 },
        { shape: "isoscelesTriangle", lines: 1 }, { shape: "scaleneTriangle", lines: 0 },
        { shape: "rhombus", lines: 2 }, { shape: "trapezoid", lines: 1 },
      ];
      const f = pick(rng, forms);
      return mc({ category: GEO, benchmark: "MA.3.GR.1.3", skill: "Symmetry",
        visual: { kind: "shape", shape: f.shape },
        prompt: `How many lines of symmetry does the figure have?`,
        correct: String(f.lines),
        distractors: ["0", "1", "2", "4"].filter((x) => x !== String(f.lines)).slice(0, 3),
        meta: { shape: f.shape },
        why: `Folding the figure so the halves match exactly works ${f.lines} ${f.lines === 1 ? "way" : "ways"}.` });
    }
    case "linesInFigure": {
      const forms = [
        { shape: "rectangle", q: "pairs of parallel sides", answer: "2" },
        { shape: "trapezoid", q: "pairs of parallel sides", answer: "1" },
        { shape: "square", q: "right angles (square corners)", answer: "4" },
        { shape: "parallelogram", q: "pairs of parallel sides", answer: "2" },
      ];
      const f = pick(rng, forms);
      return mc({ category: GEO, benchmark: "MA.3.GR.1.1",
        skill: "Points, lines, segments and rays",
        visual: { kind: "shape", shape: f.shape },
        prompt: `How many ${f.q} does the figure have?`,
        correct: f.answer,
        distractors: ["0", "1", "2", "4"].filter((x) => x !== f.answer).slice(0, 3),
        why: `Look at the sides of the figure: it has ${f.answer} ${f.q}.` });
    }
    case "drawRectangle": {
      return FQ({ type, format: "gridDraw", category: GEO, benchmark: "MA.3.GR.1.2",
        skill: "Quadrilaterals",
        prompt: `Click 4 points on the grid to make the corners of a rectangle that is not a square.`,
        grid: { size: 6 }, meta: {},
        why: `A rectangle has 4 right angles and opposite sides equal. Any 4 grid points forming such a shape are correct.` });
    }
    case "dataTwoStep": {
      const labels = ["Cats", "Dogs", "Fish", "Birds"];
      const scale = pick(rng, [2, 5]);
      const units = labels.map(() => randInt(rng, 2, hardest ? 10 : 7));
      const values = units.map((u) => u * scale);
      const correct = values[0] + values[1] - values[2];
      return entry({ category: GEO, benchmark: "MA.3.DP.1.2", skill: "Reading graphs",
        visual: { kind: "scaledChart", labels, values, scale },
        prompt: `The graph shows class pets. How many more students chose cats or dogs in all than chose fish? Enter the number.`,
        entry: { kind: "number", answer: correct }, meta: { labels, values, scale },
        why: `Cats ${values[0]} + dogs ${values[1]} = ${values[0] + values[1]}. Subtract fish: ${values[0] + values[1]} − ${values[2]} = ${correct}.` });
    }
    case "areaSquaresSelect": {
      let r = randInt(rng, hardest ? 5 : 3, 9), c = randInt(rng, hardest ? 6 : 4, 11);
      while (r === c || (r + 2) * (c - 1) === r * c) { r = randInt(rng, hardest ? 5 : 3, 9); c = randInt(rng, hardest ? 6 : 4, 11); }
      const options = shuffle(rng, [
        { rows: r, cols: c, true: true }, { rows: c, cols: r, true: true },
        { rows: r + 1, cols: c, true: false }, { rows: r, cols: c + 1, true: false },
        { rows: r + 2, cols: c - 1, true: false },
      ]);
      return FQ({ type, format: "multi", category: MUL, benchmark: "MA.3.GR.2.1",
        skill: "Area by counting unit squares",
        prompt: `Select all the rectangles that have an area of ${r * c} square units.`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i],
          visual: { kind: "array", rows: o.rows, cols: o.cols } })),
        answerIndices: options.flatMap((o, i) => (o.true ? [i] : [])),
        why: `Count unit squares: ${r} rows of ${c} and ${c} rows of ${r} both make ${r * c} square units.` });
    }
    case "elapsedEndTime": {
      const startH = randInt(rng, 2, 5), startM = pick(rng, [5, 12, 20, 35, 42, 50]);
      const dur = pick(rng, [25, 38, 47, 65, 80, 95]);
      const endTotal = startH * 60 + startM + dur;
      const end = `${Math.floor(endTotal / 60)}:${String(endTotal % 60).padStart(2, "0")} p.m.`;
      const wrong = (delta) => { const t = endTotal + delta;
        return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")} p.m.`; };
      return mc({ category: GEO, benchmark: "MA.3.M.2.2", skill: "Elapsed time",
        prompt: `A movie starts at ${startH}:${String(startM).padStart(2, "0")} p.m. and lasts ${dur} minutes. At what time does the movie end?`,
        correct: end, distractors: [wrong(10), wrong(-10), wrong(60)],
        why: `Count forward ${dur} minutes from ${startH}:${String(startM).padStart(2, "0")} p.m. to ${end}.` });
    }
    case "symmetrySelect": {
      const options = shuffle(rng, [
        { shape: "square", true: true }, { shape: "isoscelesTriangle", true: true },
        { shape: "rectangle", true: true }, { shape: "scaleneTriangle", true: false },
        { shape: "parallelogram", true: false },
      ]);
      return FQ({ type, format: "multi", category: GEO, benchmark: "MA.3.GR.1.3",
        skill: "Symmetry",
        prompt: `Select all the figures that have at least one line of symmetry.`,
        choices: options.map((o, i) => ({ label: "ABCDE"[i],
          visual: { kind: "shape", shape: o.shape } })),
        answerIndices: options.flatMap((o, i) => (o.true ? [i] : [])),
        why: `A figure has line symmetry if it folds in half so the two halves match exactly.` });
    }
    case "clockEntry": {
      const hour = randInt(rng, 1, 11), minute = randInt(rng, 5, 55);
      return entry({ category: GEO, benchmark: "MA.3.M.2.1", skill: "Telling time",
        visual: { kind: "clock", hour, minute },
        prompt: `The clock shows a time in the afternoon. Enter the number of minutes after ${hour}:00 p.m. that the clock shows.`,
        entry: { kind: "number", answer: minute }, meta: { hour, minute },
        why: `The long hand shows ${minute} minutes past ${hour}:00.` });
    }
    default: return null;
  }
}

const FAST_MOCK_PLANS = {
  "Number Sense and Additive Reasoning":
    ["placeValue", "expandedForm", "compareWhole", "rounding", "addSubWord",
     "pattern", "composeNumber", "orderWhole", "inequalitySelect",
     "evenOddExplain", "twoStepWord", "divisionWord",
     "wordFormNumber", "baseTenModel", "numberLineWhole", "roundingInverse",
     "addSubEntry", "missingAddend", "twoStepAddSub", "evenOddSelect",
     "patternTable", "patternRule", "hotTextGreater"],
  "Number Sense and Multiplicative Reasoning":
    ["multFactEntry", "divisionFact", "missingFactor", "multiplyTens", "trueEquation",
     "areaArray", "distributive", "unknownTwoPart", "areaExplain",
     "balanceEquation", "evenOddMultiple", "areaRect",
     "factFluency", "divisionFluency", "equalGroups", "arrayMissingRow",
     "areaCountSquares", "propertyName", "regroupDropdowns", "trueEquationSelect",
     "unknownLetter", "multipleBetween", "multiplyHundreds", "factFamilyMatch", "areaSquaresSelect"],
  "Geometric Reasoning, Measurement, and Data Analysis and Probability":
    ["perimeter", "elapsedTime", "dataChart", "dataDifference",
     "symmetry", "quadrilateral", "measurementTool", "compositeArea",
     "linesIdentify", "pictograph", "rulerLength", "areaPerimeter", "clockRead",
     "measurementWord", "measurementCompare", "thermometerRead", "beakerRead",
     "cmRuler", "clockMatch", "elapsedSplit", "linePlotRead", "circleGraphRead",
     "scaledBarRead", "representLinePlot", "completeTable", "compositePerimeter",
     "quadrilateralSelect", "symmetryCount", "linesInFigure", "drawRectangle",
     "dataTwoStep", "elapsedEndTime", "symmetrySelect", "clockEntry"],
};
/* Fraction types grouped by benchmark, for quota sampling. Unit
   fractions and plot/compare get extra weight: they are both heavily
   tested and Emma's documented weak spots. */
const FRACTION_TYPES_BY_BENCHMARK = {
  "MA.3.FR.1.1": ["unitModel", "unitSet", "unitNumberLine", "unitUnequalParts", "unitPartSize"],
  "MA.3.FR.1.2": ["fractionModel", "unitSum", "unitSumEntry", "trueStatements",
    "fractionEntryModel", "mixedToImproper", "modelBuild"],
  "MA.3.FR.1.3": ["wordForm", "numeralWord", "improperWordForm"],
  "MA.3.FR.2.1": ["compareSameDenominator", "compareSameNumerator", "plotFraction",
    "orderFractions", "pointValueFraction", "rulerFraction", "fractionHotText",
    "compareExplain"],
  "MA.3.FR.2.2": ["equivalentModel", "equivalentMulti", "equivalentTwoPart",
    "equivalentModelsMulti"],
};
/* Every exam type -> benchmark, for drills and coverage rotation. */
const TYPE_BENCHMARK = {
  placeValue: "MA.3.NSO.1.1", expandedForm: "MA.3.NSO.1.2", wordFormNumber: "MA.3.NSO.1.1",
  baseTenModel: "MA.3.NSO.1.2", compareWhole: "MA.3.NSO.1.3", orderWhole: "MA.3.NSO.1.3",
  inequalitySelect: "MA.3.NSO.1.3", numberLineWhole: "MA.3.NSO.1.3", hotTextGreater: "MA.3.NSO.1.3",
  rounding: "MA.3.NSO.1.4", roundingInverse: "MA.3.NSO.1.4", addSubWord: "MA.3.NSO.2.1",
  addSubEntry: "MA.3.NSO.2.1", missingAddend: "MA.3.NSO.2.1", twoStepWord: "MA.3.AR.1.2",
  divisionWord: "MA.3.AR.1.2", twoStepAddSub: "MA.3.AR.1.2", evenOddExplain: "MA.3.AR.3.1",
  evenOddSelect: "MA.3.AR.3.1", pattern: "MA.3.AR.3.3", patternTable: "MA.3.AR.3.3",
  patternRule: "MA.3.AR.3.3", composeNumber: "MA.3.NSO.1.2",
  multFactEntry: "MA.3.NSO.2.4", divisionFact: "MA.3.NSO.2.4", factFluency: "MA.3.NSO.2.4",
  divisionFluency: "MA.3.NSO.2.4", multiplyTens: "MA.3.NSO.2.3", multiplyHundreds: "MA.3.NSO.2.3",
  areaArray: "MA.3.NSO.2.2", equalGroups: "MA.3.NSO.2.2", arrayMissingRow: "MA.3.NSO.2.2",
  areaCountSquares: "MA.3.GR.2.1", areaSquaresSelect: "MA.3.GR.2.1", areaRect: "MA.3.GR.2.2", areaExplain: "MA.3.GR.2.2",
  distributive: "MA.3.AR.1.1", propertyName: "MA.3.AR.1.1", regroupDropdowns: "MA.3.AR.1.1",
  trueEquation: "MA.3.AR.2.2", balanceEquation: "MA.3.AR.2.2", trueEquationSelect: "MA.3.AR.2.2",
  missingFactor: "MA.3.AR.2.3", unknownTwoPart: "MA.3.AR.2.3", unknownLetter: "MA.3.AR.2.3",
  factFamilyMatch: "MA.3.AR.2.1", evenOddMultiple: "MA.3.AR.3.2", multipleBetween: "MA.3.AR.3.2",
  perimeter: "MA.3.GR.2.3", areaPerimeter: "MA.3.GR.2.3", compositeArea: "MA.3.GR.2.4",
  compositePerimeter: "MA.3.GR.2.4", linesIdentify: "MA.3.GR.1.1", linesInFigure: "MA.3.GR.1.1",
  quadrilateral: "MA.3.GR.1.2", quadrilateralSelect: "MA.3.GR.1.2", drawRectangle: "MA.3.GR.1.2",
  symmetry: "MA.3.GR.1.3", symmetryCount: "MA.3.GR.1.3", symmetrySelect: "MA.3.GR.1.3",
  measurementTool: "MA.3.M.1.1", rulerLength: "MA.3.M.1.1", thermometerRead: "MA.3.M.1.1",
  beakerRead: "MA.3.M.1.1", cmRuler: "MA.3.M.1.1", measurementWord: "MA.3.M.1.2",
  measurementCompare: "MA.3.M.1.2", clockRead: "MA.3.M.2.1", clockMatch: "MA.3.M.2.1", clockEntry: "MA.3.M.2.1",
  elapsedTime: "MA.3.M.2.2", elapsedSplit: "MA.3.M.2.2", elapsedEndTime: "MA.3.M.2.2",
  dataChart: "MA.3.DP.1.1", representLinePlot: "MA.3.DP.1.1", completeTable: "MA.3.DP.1.1",
  dataDifference: "MA.3.DP.1.2", pictograph: "MA.3.DP.1.2", linePlotRead: "MA.3.DP.1.2",
  circleGraphRead: "MA.3.DP.1.2", scaledBarRead: "MA.3.DP.1.2", dataTwoStep: "MA.3.DP.1.2",
};
for (const [bench, types] of Object.entries(FRACTION_TYPES_BY_BENCHMARK)) {
  for (const t of types) TYPE_BENCHMARK[t] = bench;
}
const ALL_EXAM_TYPES = [...Object.values(FAST_MOCK_PLANS).flat(),
  ...Object.values(FRACTION_TYPES_BY_BENCHMARK).flat()];
/* Pick n types preferring least-seen (coverage rotation across attempts),
   with a per-benchmark cap so one benchmark cannot flood a category. */
function pickTypes(rng, pool, n, seen = {}, cap = 2) {
  const scored = shuffle(rng, [...pool])
    .map((t) => ({ t, score: (seen[t] || 0) + rng() * 0.9 }))
    .sort((a, b) => a.score - b.score);
  const picked = [], benchCount = {};
  for (const { t } of scored) {
    if (picked.length >= n) break;
    const bench = TYPE_BENCHMARK[t] || t;
    if ((benchCount[bench] || 0) >= cap) continue;
    benchCount[bench] = (benchCount[bench] || 0) + 1;
    picked.push(t);
  }
  for (const { t } of scored) {
    if (picked.length >= n) break;
    if (!picked.includes(t)) picked.push(t);
  }
  return picked;
}
function fractionSlots(rng, quotas, seen) {
  const slots = [];
  for (const [bench, count] of Object.entries(quotas)) {
    for (const type of pickTypes(rng, FRACTION_TYPES_BY_BENCHMARK[bench], count, seen, 99)) {
      slots.push({ kind: "fraction", type });
    }
  }
  return slots;
}
/* Blueprint slots for the adaptive exam: types are fixed by the
   blueprint (with coverage rotation from `seen` counts), each item is
   generated at the difficulty the adaptive engine asks for. */
function examSlots(rng, mode, opts = {}) {
  const seen = opts.seen || {};
  if (mode === "drill") {
    const pool = ALL_EXAM_TYPES.filter((t) => TYPE_BENCHMARK[t] === opts.benchmark);
    const types = pool.length ? pool : ALL_EXAM_TYPES;
    return Array.from({ length: 5 }, (_, i) => {
      const type = types[i % types.length] && pickTypes(rng, types, 1, seen, 99)[0];
      return { kind: FRACTION_TYPES_BY_BENCHMARK[opts.benchmark] ? "fraction" : "other", type };
    });
  }
  if (mode === "fractions") {
    return shuffle(rng, fractionSlots(rng,
      { "MA.3.FR.1.1": 3, "MA.3.FR.1.2": 4, "MA.3.FR.1.3": 2,
        "MA.3.FR.2.1": 4, "MA.3.FR.2.2": 2 }, seen));
  }
  const slots = [
    ...fractionSlots(rng,
      { "MA.3.FR.1.1": 2, "MA.3.FR.1.2": 2, "MA.3.FR.1.3": 1,
        "MA.3.FR.2.1": 2, "MA.3.FR.2.2": 2 }, seen),
    ...Object.values(FAST_MOCK_PLANS)
      .flatMap((types) => pickTypes(rng, types, 9, seen))
      .map((type) => ({ kind: "other", type })),
  ];
  return shuffle(rng, slots);
}
/* 36-item full mock: 9 items per reporting category, like the PM3 blueprint. */
function generateFullMock(rng) {
  return examSlots(rng, "full").map((slot) => makeFastQuestion(rng, slot, 3));
}
function makeFastQuestion(rng, slot, difficulty = 3) {
  return slot.kind === "fraction"
    ? makeFastFractionQuestion(rng, slot.type, difficulty)
    : makeFastOtherQuestion(rng, slot.type, difficulty);
}

/* ----- answer handling for every FAST item format ----- */
function isRectanglePoints(points) {
  if (!Array.isArray(points) || points.length !== 4) return false;
  const pts = points.map((p) => p.split(",").map(Number));
  if (new Set(points).size !== 4) return false;
  const xs = [...new Set(pts.map((p) => p[0]))], ys = [...new Set(pts.map((p) => p[1]))];
  if (xs.length !== 2 || ys.length !== 2) return false;
  // axis-aligned rectangle, not a square
  return Math.abs(xs[0] - xs[1]) !== Math.abs(ys[0] - ys[1]);
}
/* Points: multi-part items are worth 2 with partial credit (like some
   FAST items); everything else 1, exact-set where FAST is exact-set. */
function pointsFor(q, a) {
  // FAST ELA Reading items are all-or-nothing 1 point, including
  // two-part, multiselect, and table-match items.
  if (q.pointsPossible === 1) return { earned: isCorrectAnswer(q, a) ? 1 : 0, possible: 1 };
  if (q.format === "twoPart" || q.format === "dropdowns") {
    if (!Array.isArray(a)) return { earned: 0, possible: 2 };
    const right = q.parts.filter((p, i) => a[i] === p.answerIndex).length;
    return { earned: right === q.parts.length ? 2 : right >= Math.ceil(q.parts.length / 2) ? 1 : 0,
      possible: 2 };
  }
  if (q.format === "matchingGrid" || q.format === "matching") {
    if (!Array.isArray(a)) return { earned: 0, possible: 2 };
    const right = q.rows.filter((r, i) => a[i] === r.answer).length;
    return { earned: right === q.rows.length ? 2 : right >= Math.ceil(q.rows.length / 2) ? 1 : 0,
      possible: 2 };
  }
  return { earned: isCorrectAnswer(q, a) ? 1 : 0, possible: 1 };
}
function isAnswered(q, a) {
  if (a === null || a === undefined) return false;
  switch (q.format) {
    case "multi": return Array.isArray(a) && a.length > 0;
    case "order": return Array.isArray(a) && a.length === q.choices.length;
    case "entry": return q.entry.kind === "fraction"
      ? Array.isArray(a) && a.every((x) => x !== "" && x !== null && !Number.isNaN(+x))
      : a !== "" && !Number.isNaN(+a);
    case "matching": return Array.isArray(a) && a.length === q.rows.length && a.every((x) => x !== null);
    case "matchingGrid": return Array.isArray(a) && a.length === q.rows.length && a.every((x) => x !== null && x !== "");
    case "twoPart": case "dropdowns":
      return Array.isArray(a) && a.length === q.parts.length && a.every((x) => x !== null);
    case "hotText": return Array.isArray(a) && a.length > 0;
    case "modelBuild": return Array.isArray(a) && a[0] >= 2 && a[1] > 0;
    case "gridDraw": return Array.isArray(a) && a.length === 4;
    default: return true;
  }
}
function isCorrectAnswer(q, a) {
  if (!isAnswered(q, a)) return false;
  switch (q.format) {
    case "multi": case "order": case "hotText":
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
    case "matchingGrid": return q.rows.every((r, i) => a[i] === r.answer);
    case "twoPart": case "dropdowns":
      return q.parts.every((p, i) => a[i] === p.answerIndex);
    case "modelBuild": return FAST_DENOMS.includes(a[0]) && sameValue([a[1], a[0]], q.model.target);
    case "gridDraw": return isRectanglePoints(a);
    default: return a === q.answerIndex;
  }
}
const choiceText = (c) => (Array.isArray(c) ? F(c[0], c[1]) : c && typeof c === "object" ? c.label : String(c));
function correctAnswerText(q) {
  switch (q.format) {
    case "multi": case "order": return q.answerIndices.map((i) => choiceText(q.choices[i])).join(", ");
    case "entry": return q.entry.kind === "fraction" ? F(...q.entry.answer) : String(q.entry.answer);
    case "model": return `shade ${q.model.answer} of ${q.model.d} parts`;
    case "plot": return F(q.plot.answer, q.plot.d);
    case "matching": return q.rows.map((r) => (r.answer ? "True" : "False")).join(", ");
    case "matchingGrid": return q.rows.map((r) => r.answer).join(", ");
    case "twoPart": case "dropdowns":
      return q.parts.map((p) => choiceText(p.choices[p.answerIndex])).join(" · ");
    case "hotText": return q.answerIndices.map((i) => choiceText(q.choices[i])).join(", ");
    case "modelBuild": return `split into ${q.model.target[1]} equal parts, shade ${q.model.target[0]}`;
    case "gridDraw": return "4 corners of a rectangle that is not a square";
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
    case "matchingGrid": return a.map((x) => x || "—").join(", ");
    case "twoPart": case "dropdowns":
      return q.parts.map((p, i) => (a[i] === null ? "—" : choiceText(p.choices[a[i]]))).join(" · ");
    case "hotText": return a.map((i) => choiceText(q.choices[i])).join(", ");
    case "modelBuild": return `split into ${a[0]} parts, shaded ${a[1]}`;
    case "gridDraw": return `${a.length} points chosen`;
    default: return choiceText(q.choices[a]);
  }
}

/* For select-all / matching / multi-part items, explain partial success:
   FAST gives no partial credit for multiselect or table-match items, but
   the review should say exactly what was missed or extra. */
function answerFeedback(q, a) {
  if (isCorrectAnswer(q, a)) return { status: "correct", missed: [], extra: [] };
  if ((q.format === "multi" || q.format === "hotText") && Array.isArray(a)) {
    const missed = q.answerIndices.filter((i) => !a.includes(i))
      .map((i) => choiceText(q.choices[i]));
    const extra = a.filter((i) => !q.answerIndices.includes(i))
      .map((i) => choiceText(q.choices[i]));
    const found = q.answerIndices.length - missed.length;
    return { status: found > 0 ? "partial" : "wrong", missed, extra,
      found, needed: q.answerIndices.length };
  }
  if ((q.format === "matching" || q.format === "matchingGrid") && Array.isArray(a)) {
    const found = q.rows.filter((r, i) => a[i] === r.answer).length;
    return { status: found > 0 ? "partial" : "wrong", missed: [], extra: [],
      found, needed: q.rows.length };
  }
  if ((q.format === "twoPart" || q.format === "dropdowns") && Array.isArray(a)) {
    const found = q.parts.filter((part, i) => a[i] === part.answerIndex).length;
    return { status: found > 0 ? "partial" : "wrong", missed: [], extra: [],
      found, needed: q.parts.length };
  }
  return { status: "wrong", missed: [], extra: [] };
}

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
    aria-label="Fraction bar model">${cells}</div>
    ${label ? `<div class="bar-label"><span>0</span><span></span><span>1 whole</span></div>` : ""}</div>`;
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
  return `<svg class="pizza" viewBox="0 0 200 200" role="img" aria-label="Pizza model">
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
  if (v.kind === "array") return `<div class="array-grid" role="img" aria-label="Array model"
    style="grid-template-columns:repeat(${v.cols}, 26px)">
    ${Array.from({ length: v.rows * v.cols }, () => `<span></span>`).join("")}</div>`;
  if (v.kind === "rectangle") return `<div class="rect-visual" role="img"
    aria-label="Rectangle ${v.w} by ${v.h}">
    <span class="rect-w">${v.w}</span><div class="rect-box" style="width:${Math.min(320, v.w * 26)}px;height:${typeof v.h === "number" ? Math.min(200, v.h * 26) : 120}px"></div>
    <span class="rect-h">${v.h}</span></div>`;
  if (v.kind === "dataChart" || v.kind === "scaledChart") {
    const scale = v.scale || (Math.max(...v.values) > 10 ? 5 : 2);
    const top = Math.max(scale, Math.ceil(Math.max(...v.values) / scale) * scale);
    const plotX = 56, plotW = 340, plotY = 18, plotH = 168;
    const y = (val) => plotY + plotH - (val / top) * plotH;
    let grid = "";
    for (let g = 0; g <= top; g += scale) {
      grid += `<line x1="${plotX}" y1="${y(g)}" x2="${plotX + plotW}" y2="${y(g)}" class="chart-grid"/>
        <text x="${plotX - 8}" y="${y(g) + 5}" text-anchor="end" class="chart-axis-text">${g}</text>`;
    }
    const slot = plotW / v.labels.length, barW = Math.min(56, slot * 0.58);
    const bars = v.labels.map((l, i) => {
      const cx = plotX + slot * i + slot / 2;
      return `<rect x="${cx - barW / 2}" y="${y(v.values[i])}" width="${barW}"
          height="${plotY + plotH - y(v.values[i])}" class="chart-bar"/>
        <text x="${cx}" y="${plotY + plotH + 24}" text-anchor="middle" class="chart-label">${l}</text>`;
    }).join("");
    return `<svg class="scaled-chart-svg" viewBox="0 0 430 222" role="img" aria-label="Bar graph">
      ${grid}<line x1="${plotX}" y1="${plotY}" x2="${plotX}" y2="${plotY + plotH}" class="chart-axis-line"/>
      <line x1="${plotX}" y1="${plotY + plotH}" x2="${plotX + plotW}" y2="${plotY + plotH}" class="chart-axis-line"/>
      ${bars}</svg>`;
  }
  if (v.kind === "dataTable") return `<table class="data-table" aria-label="Data table">
    <thead><tr>${v.labels.map((l) => `<th>${l}</th>`).join("")}</tr></thead>
    <tbody><tr>${v.values.map((x) => `<td>${x}</td>`).join("")}</tr></tbody></table>`;
  if (v.kind === "shape") {
    const shapes = {
      trapezoid: "35,20 85,20 115,85 5,85",
      parallelogram: "35,20 110,20 85,85 10,85",
      rectangle: "15,25 105,25 105,80 15,80",
      square: "30,15 90,15 90,75 30,75",
      rhombus: "60,8 105,50 60,92 15,50",
      triangle: "60,12 110,88 10,88",
      isoscelesTriangle: "60,12 105,88 15,88",
      scaleneTriangle: "25,15 112,88 8,78",
    };
    return `<svg class="shape-visual" viewBox="0 0 120 100" role="img" aria-label="Geometric figure">
      <polygon points="${shapes[v.shape] || shapes.rectangle}"/></svg>`;
  }
  if (v.kind === "measuringCup") {
    const pct = (v.n / v.d) * 100;
    return `<div class="cup-wrap" role="img" aria-label="Measuring cup">
      <div class="cup"><div class="cup-water" style="height:${pct}%"></div>
      ${Array.from({ length: 5 }, (_, i) =>
        `<span class="cup-tick" style="bottom:${i * 25}%"><small>${i === 0 ? "0" : i === 2 ? "1/2" : i === 4 ? "1 cup" : ""}</small></span>`).join("")}
      </div></div>`;
  }
  if (v.kind === "lShape") {
    const scale = 22, W = v.w * scale, H = v.h * scale, cw = v.cutW * scale, ch = v.cutH * scale;
    const ox = 34, oy = 44; // margins so labels sit beside the side they measure
    return `<div class="q-visual"><svg class="lshape-visual" viewBox="0 0 ${W + ox + 34} ${H + oy + 16}" role="img"
      aria-label="L-shaped figure">
      <polygon points="${ox},${oy} ${W + ox},${oy} ${W + ox},${H - ch + oy} ${W - cw + ox},${H - ch + oy} ${W - cw + ox},${H + oy} ${ox},${H + oy}"/>
      <line x1="${ox}" y1="${oy - 16}" x2="${W + ox}" y2="${oy - 16}" class="dim-line"/>
      <line x1="${ox}" y1="${oy - 22}" x2="${ox}" y2="${oy - 10}" class="dim-line"/>
      <line x1="${W + ox}" y1="${oy - 22}" x2="${W + ox}" y2="${oy - 10}" class="dim-line"/>
      <text x="${W / 2 + ox}" y="${oy - 22}" text-anchor="middle">${v.w}</text>
      <text x="${ox - 10}" y="${H / 2 + oy + 5}" text-anchor="end">${v.h}</text>
      ${v.labels ? `<text x="${W - cw / 2 + ox}" y="${H - ch + oy - 8}" text-anchor="middle">${v.cutW}</text>
      <text x="${W - cw + ox + 10}" y="${H - ch / 2 + oy + 5}">${v.cutH}</text>` : ""}</svg></div>`;
  }
  if (v.kind === "barModel") return `<span class="bar-model" role="img" aria-label="Fraction bar model">${Array.from({ length: v.d }, (_, i) => `<span class="${i < v.n ? "on" : ""}"></span>`).join("")}</span>`;
  if (v.kind === "lineFigure") {
    const fig = {
      "parallel lines": `<line x1="30" y1="45" x2="270" y2="45"/><line x1="30" y1="105" x2="270" y2="105"/><path d="M140 38 l12 7 l-12 7" fill="none"/><path d="M140 98 l12 7 l-12 7" fill="none"/>`,
      "perpendicular lines": `<line x1="150" y1="15" x2="150" y2="135"/><line x1="40" y1="100" x2="260" y2="100"/><path d="M150 82 h18 v18" fill="none"/>`,
      "intersecting lines": `<line x1="40" y1="130" x2="260" y2="20"/><line x1="40" y1="30" x2="260" y2="120"/>`,
      "a line segment": `<line x1="60" y1="75" x2="240" y2="75"/><circle cx="60" cy="75" r="7" class="dot"/><circle cx="240" cy="75" r="7" class="dot"/>`,
      "a ray": `<line x1="60" y1="75" x2="255" y2="75"/><circle cx="60" cy="75" r="7" class="dot"/><path d="M240 62 l22 13 l-22 13" fill="none"/>`,
      "a line": `<line x1="45" y1="75" x2="255" y2="75"/><path d="M62 62 l-22 13 l22 13" fill="none"/><path d="M238 62 l22 13 l-22 13" fill="none"/>`,
    }[v.figure];
    return `<svg class="line-figure" viewBox="0 0 300 150" role="img" aria-label="Geometric figure">${fig}</svg>`;
  }
  if (v.kind === "pictograph") return `<div class="pictograph" role="img" aria-label="Pictograph, each star represents ${v.scale} students">
    ${v.labels.map((label, i) => `<div class="picto-row"><span class="picto-label">${label}</span><span class="picto-icons">${"★".repeat(v.icons[i])}</span></div>`).join("")}
    <div class="picto-key">Key: ★ = ${v.scale} students</div></div>`;
  if (v.kind === "ruler") {
    const total = v.whole + 1, unit = 260 / total, end = (v.whole + v.n / v.d) * unit;
    let ticks = "";
    for (let i = 0; i <= total * 4; i++) {
      const x = 20 + i * unit / 4, tall = i % 4 === 0, mid = i % 2 === 0;
      ticks += `<line x1="${x}" y1="70" x2="${x}" y2="${tall ? 42 : mid ? 52 : 60}"/>`;
      if (tall) ticks += `<text x="${x}" y="92" text-anchor="middle">${i / 4}</text>`;
    }
    return `<svg class="ruler-visual" viewBox="0 0 330 105" role="img" aria-label="Ruler measuring a ribbon">
      <rect x="20" y="18" width="${end}" height="16" class="ribbon"/>
      <rect x="20" y="42" width="${total * unit}" height="30" class="ruler-body"/>${ticks}
      <text x="${24 + total * unit}" y="62">in.</text></svg>`;
  }
  if (v.kind === "clock") {
    const minA = v.minute * 6 - 90, hourA = ((v.hour % 12) + v.minute / 60) * 30 - 90;
    const hand = (a, len) => [75 + len * Math.cos(a * Math.PI / 180), 75 + len * Math.sin(a * Math.PI / 180)];
    // numbers inside the minute ticks
    const [hx, hy] = hand(hourA, 34), [mx, my] = hand(minA, 50);
    let nums = "";
    for (let m = 0; m < 60; m++) {
      const a = m * 6 - 90, big = m % 5 === 0;
      const r1 = big ? 62 : 66;
      nums += `<line x1="${75 + r1 * Math.cos(a * Math.PI / 180)}" y1="${75 + r1 * Math.sin(a * Math.PI / 180)}"
        x2="${75 + 69 * Math.cos(a * Math.PI / 180)}" y2="${75 + 69 * Math.sin(a * Math.PI / 180)}"
        class="${big ? "clock-tick-big" : "clock-tick"}"/>`;
    }
    for (let i = 1; i <= 12; i++) {
      const a = i * 30 - 90;
      nums += `<text x="${75 + 52 * Math.cos(a * Math.PI / 180)}" y="${79 + 52 * Math.sin(a * Math.PI / 180)}" text-anchor="middle">${i}</text>`;
    }
    return `<svg class="clock-visual" viewBox="0 0 150 150" role="img" aria-label="Analog clock">
      <circle cx="75" cy="75" r="70"/>${nums}
      <line x1="75" y1="75" x2="${hx}" y2="${hy}" class="hour-hand"/>
      <line x1="75" y1="75" x2="${mx}" y2="${my}" class="minute-hand"/>
      <circle cx="75" cy="75" r="4" class="dot"/></svg>`;
  }
  if (v.kind === "counters") return `<div class="counters" role="img" aria-label="${v.total} stars">
    ${Array.from({ length: v.total }, (_, i) => `<span class="${i < v.highlighted ? "on" : ""}">⭐</span>`).join("")}</div>`;
  if (v.kind === "twoBars") {
    const side = (fr, teal) => {
      if (!fr) return "";
      const wholes = Math.max(1, Math.ceil(fr[0] / fr[1]));
      const bars = Array.from({ length: wholes }, (_, w) =>
        barHTML(Math.max(0, Math.min(fr[1], fr[0] - w * fr[1])), fr[1], { teal, label: false })).join("");
      return `<div class="compare-side">${v.hideLabels ? "" : fracHTML(fr[0], fr[1])}${bars}</div>`;
    };
    return `<div class="compare-grid" style="grid-template-columns:${v.b ? "1fr auto 1fr" : "1fr"}">
      ${side(v.a, false)}${v.b ? `<div class="vs">vs</div>${side(v.b, true)}` : ""}</div>`;
  }
  if (v.kind === "unequalBar") {
    const total = v.parts.reduce((x, y) => x + y, 0);
    return `<div class="bar static" role="img" aria-label="Fraction bar model">${v.parts.map((p, i) =>
      `<div class="cell${i < v.shaded ? " on" : ""}" style="flex:${p}"></div>`).join("")}</div>`;
  }
  if (v.kind === "baseTen") {
    const group = (count, cls, label) => `<div class="base-ten-group"><div class="base-ten-blocks">
      ${Array.from({ length: Math.min(count, 20) }, () => `<span class="${cls}"></span>`).join("")}
      </div><small>${label}</small></div>`;
    return `<div class="base-ten" role="img" aria-label="Base ten model">
      ${group(v.t, "bt-thousand", "thousands")}${group(v.h, "bt-hundred", "hundreds")}
      ${group(v.te, "bt-ten", "tens")}${group(v.o, "bt-one", "ones")}</div>`;
  }
  if (v.kind === "wholeLine") {
    const ticks = Math.round((v.max - v.min) / v.scale);
    return `<div class="q-visual pair-lines" role="img" aria-label="Number line">
      <div class="pair-line-row"><span class="pair-label">P</span><div class="pair-line">
      ${Array.from({ length: ticks + 1 }, (_, i) =>
        `<span class="pair-tick" style="left:${(i / ticks) * 100}%"></span>`).join("")}
      <span class="pair-point" style="left:${((v.value - v.min) / (v.max - v.min)) * 100}%"><small>P</small>●</span>
      <span class="pair-end left">${commas(v.min)}</span>
      <span class="pair-end right">${commas(v.max)}</span></div></div></div>`;
  }
  if (v.kind === "thermometer") {
    const y = (t) => 310 - t * 2.9;
    let ticks = "";
    for (let t = 0; t <= 100; t++) {
      const len = t % 10 === 0 ? 16 : t % 5 === 0 ? 11 : 6;
      ticks += `<line x1="64" y1="${y(t)}" x2="${64 + len}" y2="${y(t)}" class="thermo-tick-line"/>`;
      if (t % 10 === 0) {
        ticks += `<text x="${64 + len + 5}" y="${y(t) + 4}" class="thermo-text">${t}°F</text>`;
      }
    }
    return `<svg class="thermo-svg" viewBox="0 0 150 330" role="img" aria-label="Thermometer">
      <rect x="34" y="${y(100) - 14}" width="30" height="${310 - y(100) + 14}" rx="15" class="thermo-body"/>
      <rect x="38" y="${y(v.temp)}" width="22" height="${310 - y(v.temp)}" class="thermo-fill-svg"/>
      ${ticks}</svg>`;
  }
  if (v.kind === "beaker") {
    const pct = (v.level / v.max) * 100;
    return `<div class="cup-wrap" role="img" aria-label="Beaker">
      <div class="cup beaker"><div class="cup-water" style="height:${pct}%"></div>
      ${[0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500].map((t) =>
        `<span class="cup-tick${t % 100 === 0 ? "" : " minor"}" style="bottom:${(t / v.max) * 100}%">${t % 100 === 0 ? `<small>${t} mL</small>` : ""}</span>`).join("")}
      </div></div>`;
  }
  if (v.kind === "cmRuler") {
    const total = v.len + 2, unit = 500 / total;
    const labelEvery = total > 12 ? 2 : 1;
    let ticks = "";
    for (let i = 0; i <= total; i++) {
      const x = 24 + i * unit;
      ticks += `<line x1="${x}" y1="70" x2="${x}" y2="${i % labelEvery === 0 ? 44 : 56}"/>`;
      if (i % labelEvery === 0) {
        ticks += `<text x="${x}" y="94" text-anchor="middle">${i}</text>`;
      }
    }
    return `<svg class="ruler-visual" viewBox="0 0 580 108" role="img" aria-label="Centimeter ruler">
      <rect x="24" y="16" width="${v.len * unit}" height="16" class="ribbon"/>
      <rect x="24" y="42" width="${total * unit}" height="30" class="ruler-body"/>${ticks}
      <text x="${24 + total * unit + 8}" y="62">cm</text></svg>`;
  }
  if (v.kind === "pointPair" || v.kind === "pointChoices" || v.kind === "wholePointPair") {
    const row = (label, frac, ticks, left, right) => `
      <div class="pair-line-row"><span class="pair-label">${label}</span>
        <div class="pair-line">
          ${Array.from({ length: ticks + 1 }, (_, i) =>
            `<span class="pair-tick" style="left:${(i / ticks) * 100}%"></span>`).join("")}
          <span class="pair-point" style="left:${frac * 100}%"><small>${label}</small>●</span>
          <span class="pair-end left">${left}</span><span class="pair-end right">${right}</span>
        </div></div>`;
    if (v.kind === "wholePointPair") {
      const ticks = Math.round((v.max - v.min) / 100);
      return `<div class="q-visual pair-lines" role="img" aria-label="Two number lines">
        ${row(v.labels[0], (v.a - v.min) / (v.max - v.min), ticks, commas(v.min), commas(v.max))}
        ${row(v.labels[1], (v.b - v.min) / (v.max - v.min), ticks, commas(v.min), commas(v.max))}
      </div>`;
    }
    if (v.kind === "pointPair") {
      const d = v.a[1];
      return `<div class="q-visual pair-lines" role="img" aria-label="Two number lines">
        ${row(v.labels[0], v.a[0] / d, d, "0", "1")}
        ${row(v.labels[1], v.b[0] / d, d, "0", "1")}
      </div>`;
    }
    const max = v.max || 1;
    const rows = [];
    if (v.base) rows.push(row("★", v.base[0] / v.base[1] / max, v.base[1] * max, "0", String(max)));
    v.points.forEach((p, i) => rows.push(
      row(v.labels[i], p[0] / p[1] / max, p[1] * max, "0", String(max))));
    return `<div class="q-visual pair-lines" role="img" aria-label="Number lines">${rows.join("")}</div>`;
  }
  if (v.kind === "linePlot") {
    const maxC = Math.max(3, ...v.counts);
    return `<div class="line-plot" role="img" aria-label="Line plot">
      ${v.values.map((val, i) => `<div class="lp-col">
        <div class="lp-xs" style="min-height:${maxC * 18}px">${"✕".repeat(v.counts[i]).split("").map((x) => `<span>${x}</span>`).join("")}</div>
        <div class="lp-axis"></div><span>${val}</span></div>`).join("")}
      <div class="lp-unit">${v.unit || ""}</div></div>`;
  }
  if (v.kind === "circleGraph") {
    const total = v.values.reduce((x, y) => x + y, 0);
    const colors = ["#ff6b6b", "#4ecdc4", "#ffd93d", "#a78bfa"];
    let acc = 0;
    const slices = v.values.map((val, i) => {
      const a0 = (acc / total) * Math.PI * 2 - Math.PI / 2; acc += val;
      const a1 = (acc / total) * Math.PI * 2 - Math.PI / 2;
      const x0 = 80 + 70 * Math.cos(a0), y0 = 80 + 70 * Math.sin(a0);
      const x1 = 80 + 70 * Math.cos(a1), y1 = 80 + 70 * Math.sin(a1);
      const large = a1 - a0 > Math.PI ? 1 : 0;
      return `<path d="M80 80 L${x0.toFixed(1)} ${y0.toFixed(1)} A70 70 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="${colors[i]}" stroke="#fff" stroke-width="2"/>`;
    }).join("");
    return `<div class="circle-graph" role="img" aria-label="Circle graph">
      <svg viewBox="0 0 160 160" class="circle-svg">${slices}</svg>
      <ul class="circle-legend">${v.labels.map((l, i) =>
        `<li><span class="legend-dot" style="background:${colors[i]}"></span>${l}: ${v.values[i]} students</li>`).join("")}</ul></div>`;
  }
  return "";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DENOMS, FAST_DENOMS, gcd, simplify, sameValue, makeRng, fractionChoices,
    makeQuestion, makeFastFractionQuestion, makeFastOtherQuestion, makeFastQuestion,
    examSlots, difficultyForTheta, updateAbility, estimateScaleScore, estimateWithUncertainty,
    pointsFor, isRectanglePoints, visualHTML, TYPE_BENCHMARK, ALL_EXAM_TYPES, BANK_TYPES,
    FAST_MOCK_PLANS, FRACTION_TYPES_BY_BENCHMARK, levelForScore,
    percentileForScore, DIFFICULTY_SCORES, generateQuiz, generateFullMock,
    QUIZ_PLAN, FAST_FRACTION_PLAN, isAnswered, isCorrectAnswer,
    correctAnswerText, studentAnswerText, answerFeedback };
}

/* ---------------- browser UI ---------------- */
if (typeof document !== "undefined") {
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const app = $("#app");
const rng = Math.random;

const store = {
  load() { try { return JSON.parse(localStorage.getItem("fractionAdventure.v1")) || {}; } catch { return {}; } },
  save(s) {
    try { localStorage.setItem("fractionAdventure.v1", JSON.stringify(s)); return true; }
    catch { return false; /* private mode / quota */ }
  },
};
const progress = Object.assign(
  { done: {}, readingDone: {}, movies: {}, stars: 0, bestQuiz: null, bestExam: null, bestExams: null, perfectGift: null, studentName: "", examHistory: [] }, store.load());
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
let suppressScrollTop = false;
const scrollTop = () => {
  if (!suppressScrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
};

/* ---------------- deep linking / router ----------------
   Every view is state in the URL query string, in the style of
   Anton's use-state-in-url (see url-state.js): typed params, defaults
   omitted, batch updates. Examples:
     ?view=math
     ?view=lesson&lesson=3
     ?view=movie&movie=comparing-fractions-bigger-piece-wins
     ?view=exam&subject=reading          (choose a test)
     ?view=exam&mode=full&q=12           (ongoing test, question 12)
     ?view=results&mode=full
   An ongoing exam is ONE history entry: moving between questions
   replaceState()s the q param, so browser Back means "leave the
   exam" (and asks first), while Back/Forward between views simply
   re-renders them. Finishing replaces the exam entry with results,
   so Back from results never resurrects a finished test. */
const UrlState = window.UrlState || (() => {
  // url-state.js failed to load: keep navigation working with a
  // minimal equivalent instead of bricking every tile.
  const parseSearch = (search) => new Map(new URLSearchParams(search || ""));
  const buildSearch = (params) => {
    const s = new URLSearchParams([...params.entries()]).toString();
    return s ? `?${s}` : "";
  };
  const getParamValue = (param, params) => {
    const value = params.get(param.name);
    if (value === undefined) return param.defaultValue;
    return typeof param.defaultValue === "number"
      ? (Number.isFinite(Number(value)) ? Number(value) : param.defaultValue)
      : value;
  };
  const batchUpdateSearch = (search, updates, { includeExisting = true } = {}) => {
    const params = includeExisting ? parseSearch(search) : new Map();
    for (const [param, value] of updates) {
      if (value === undefined || value === param.defaultValue) params.delete(param.name);
      else params.set(param.name, String(value));
    }
    return buildSearch(params);
  };
  return { parseSearch, buildSearch, getParamValue, batchUpdateSearch };
})();

const ROUTE_PARAMS = {
  view: { name: "view", defaultValue: "" },
  subject: { name: "subject", defaultValue: "" },
  lesson: { name: "lesson", defaultValue: 1 },
  movie: { name: "movie", defaultValue: "" },
  mode: { name: "mode", defaultValue: "" },
  benchmark: { name: "benchmark", defaultValue: "" },
  q: { name: "q", defaultValue: 1 },
  job: { name: "job", defaultValue: "" },
  step: { name: "step", defaultValue: 1 },
};
const ROUTE_VIEWS = new Set(["start", "math", "reading", "lesson",
  "reading-lesson", "movies", "movie", "exam", "results", "builder"]);
let currentRoute = { view: "start", subject: "", lesson: 1, movie: "",
  mode: "", benchmark: "", q: 1, job: "", step: 1 };
let currentView = "start";
let historyIndex = 0;
let useHashFallback = false; // file:// in some browsers rejects pushState
let suppressPop = false;
let suppressHashChange = false;
let popGuardToken = 0;
const scrollByHistoryIndex = new Map();

function normalizeRoute(input = {}) {
  const view = ROUTE_VIEWS.has(input.view) ? input.view : "start";
  const subject = input.subject === "reading" ? "reading" : "math";
  const positiveInt = (value) => {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= 1 ? Math.min(n, 999) : 1;
  };
  const route = { view, subject: "", lesson: 1, movie: "", mode: "",
    benchmark: "", q: 1, job: "", step: 1 };
  if (view === "lesson" || view === "reading-lesson") {
    route.lesson = positiveInt(input.lesson);
  } else if (view === "movies") {
    route.subject = subject;
  } else if (view === "movie") {
    route.movie = String(input.movie || "").slice(0, 120);
  } else if (view === "exam") {
    if (input.mode) {
      route.mode = String(input.mode).slice(0, 40);
      route.benchmark = String(input.benchmark || "").slice(0, 40);
      route.q = positiveInt(input.q);
    } else {
      route.subject = subject;
    }
  } else if (view === "builder") {
    route.job = ["foundation", "wall", "fence", "training",
      "contract1", "contract2", "contract3", "contract4", "studio"].includes(input.job)
      ? input.job : "";
    if (route.job.startsWith("contract")) {
      route.step = Math.max(1, Math.min(5, positiveInt(input.step)));
    }
  } else if (view === "results") {
    route.mode = String(input.mode || "").slice(0, 40);
    route.benchmark = String(input.benchmark || "").slice(0, 40);
  }
  return route;
}
const sameRoute = (a, b) => JSON.stringify(normalizeRoute(a)) ===
  JSON.stringify(normalizeRoute(b));

function routeSearch(route) {
  const r = normalizeRoute(route);
  // Preserve unrelated params (utm etc.); replace only our own.
  const params = UrlState.parseSearch(window.location.search);
  for (const param of Object.values(ROUTE_PARAMS)) params.delete(param.name);
  return UrlState.batchUpdateSearch(UrlState.buildSearch(params), [
    [ROUTE_PARAMS.view, r.view === "start" ? "" : r.view],
    // Math is the default subject, so it stays out of the URL.
    [ROUTE_PARAMS.subject, r.subject === "reading" ? "reading" : ""],
    [ROUTE_PARAMS.lesson, r.lesson],
    [ROUTE_PARAMS.movie, r.movie],
    [ROUTE_PARAMS.mode, r.mode],
    [ROUTE_PARAMS.benchmark, r.benchmark],
    [ROUTE_PARAMS.q, r.q],
    [ROUTE_PARAMS.job, r.job],
    [ROUTE_PARAMS.step, r.step],
  ]);
}
function urlForRoute(route) {
  const search = routeSearch(route);
  if (useHashFallback) return window.location.pathname + (search ? `#${search}` : "#");
  const hash = window.location.hash.startsWith("#?") ? "" : window.location.hash;
  return window.location.pathname + search + hash;
}
function readRouteFromUrl() {
  const search = window.location.search ||
    (window.location.hash.startsWith("#?") ? window.location.hash.slice(1) : "");
  const params = UrlState.parseSearch(search);
  const raw = {};
  for (const [key, param] of Object.entries(ROUTE_PARAMS)) {
    raw[key] = UrlState.getParamValue(param, params);
  }
  if (!raw.view) raw.view = "start";
  return normalizeRoute(raw);
}
function persistHistoryIndex() {
  try { sessionStorage.setItem("fractionAdventure.historyIndex", String(historyIndex)); }
  catch { /* private mode */ }
}
function writeHistory(route, replace) {
  const r = normalizeRoute(route);
  const idx = replace ? historyIndex : historyIndex + 1;
  try {
    window.history[replace ? "replaceState" : "pushState"](
      { fractionAdventureIndex: idx, route: r }, "", urlForRoute(r));
  } catch {
    useHashFallback = true;
    suppressHashChange = true;
    setTimeout(() => { suppressHashChange = false; }, 100);
    const search = routeSearch(r);
    if (replace) window.location.replace(urlForRoute(r));
    else window.location.hash = search ? search.slice(1) : "";
  }
  historyIndex = idx;
  persistHistoryIndex();
  currentRoute = r;
}
function redirectRoute(route, opts = {}) {
  writeHistory(route, true);
  renderRoute(route, opts);
}
function saveScroll() {
  scrollByHistoryIndex.set(historyIndex, window.scrollY);
}
function renderRoute(route, opts = {}) {
  const r = normalizeRoute(route);
  currentRoute = r;
  currentView = r.view;
  if (r.view !== "exam") stopTimer();
  suppressScrollTop = !!opts.fromHistory;
  try {
    switch (r.view) {
      case "math": showMap({ fromRouter: true }); break;
      case "reading":
        if (!Reading) redirectRoute({ view: "exam", subject: "reading" }, opts);
        else showReadingHome({ fromRouter: true });
        break;
      case "lesson":
        if (r.lesson > LESSONS.length) redirectRoute({ view: "math" }, opts);
        else showLesson(r.lesson - 1, { fromRouter: true });
        break;
      case "reading-lesson":
        if (r.lesson > readingLessons().length) redirectRoute({ view: "reading" }, opts);
        else showReadingLesson(r.lesson - 1, { fromRouter: true });
        break;
      case "movies": showMovies(r.subject, { fromRouter: true }); break;
      case "movie": {
        const movie = mathMovies().find((m) => m.id === r.movie);
        if (!movie) redirectRoute({ view: "movies", subject: "math" }, opts);
        else showMovie(movie.id, { fromRouter: true });
        break;
      }
      case "builder": showBuilder(r.job, { fromRouter: true }, r.step); break;
      case "exam": enterExamRoute(r, opts); break;
      case "results": enterResultsRoute(r, opts); break;
      default: showStart({ fromRouter: true });
    }
  } finally {
    suppressScrollTop = false;
  }
  if (opts.fromHistory) {
    window.scrollTo(0, scrollByHistoryIndex.get(historyIndex) || 0);
  }
}
function isExamActive() {
  return currentView === "exam" && !!quiz && quiz.active && !quiz.finished;
}
/* The chooser is also view=exam (without a mode), so "leaving" means
   heading anywhere that is not this exact ongoing test. */
function isOngoingExamRoute(route) {
  return !!quiz && route.view === "exam" && route.mode === quiz.mode &&
    (route.benchmark || "") === (quiz.benchmark || "");
}
function leaveExam() {
  saveQuizState();
  stopTimer();
  if (quiz) quiz.active = false;
}
function navigateTo(route, opts = {}) {
  const r = normalizeRoute(route);
  if (confirmDialogOpen && !opts.confirmedLeave) return false;
  if (sameRoute(currentRoute, r) && !opts.forceRender) {
    if (opts.replace) writeHistory(r, true);
    return true;
  }
  if (isExamActive() && !isOngoingExamRoute(r) && !opts.confirmedLeave) {
    confirmLeaveExam().then((ok) => {
      if (ok) navigateTo(r, { ...opts, confirmedLeave: true });
    });
    return false;
  }
  saveScroll();
  if (isExamActive() && !isOngoingExamRoute(r)) leaveExam();
  writeHistory(r, !!opts.replace);
  renderRoute(r, opts);
  return true;
}

/* ----- leave-exam confirmation (also reused for destructive actions) ----- */
let confirmDialogOpen = false;
let confirmDialogResolve = null;
function confirmDialog({ title, message, confirmLabel, cancelLabel = "Stay",
  pauseExam = false }) {
  if (confirmDialogOpen) return Promise.resolve(false);
  confirmDialogOpen = true;
  const previouslyFocused = document.activeElement;
  if (pauseExam && quiz && !quiz.pausedAt) {
    quiz.pausedAt = Date.now();
    saveQuizState();
  }
  let modal = $("#confirmModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "confirmModal";
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true"
          aria-labelledby="confirmTitle" aria-describedby="confirmMessage">
        <h2 id="confirmTitle"></h2>
        <p id="confirmMessage" class="big-text"></p>
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="btn" id="confirmStayBtn"></button>
          <button type="button" class="btn coral" id="confirmLeaveBtn"></button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  }
  $("#confirmTitle", modal).textContent = title;
  $("#confirmMessage", modal).textContent = message;
  $("#confirmStayBtn", modal).textContent = cancelLabel;
  $("#confirmLeaveBtn", modal).textContent = confirmLabel;
  modal.hidden = false;
  $("#confirmStayBtn", modal).focus();
  return new Promise((resolve) => {
    confirmDialogResolve = resolve;
    const close = (ok) => {
      modal.hidden = true;
      confirmDialogOpen = false;
      confirmDialogResolve = null;
      modal.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      if (!ok && pauseExam && quiz && quiz.pausedAt) {
        // The clock was paused while deciding; give that time back.
        quiz.startedAt += Date.now() - quiz.pausedAt;
        quiz.pausedAt = null;
        updateTimer();
        saveQuizState();
      }
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
      resolve(ok);
    };
    const onClick = (e) => {
      if (e.target.closest("#confirmLeaveBtn")) close(true);
      else if (e.target.closest("#confirmStayBtn") || e.target === modal) close(false);
    };
    const onKey = (e) => { if (e.key === "Escape") close(false); };
    modal.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
  });
}
function confirmLeaveExam() {
  const title = EXAM_MODES[quiz.mode] ? EXAM_MODES[quiz.mode].title : "test";
  const answered = quiz.questions
    .filter((q, i) => isAnswered(q, quiz.answers[i])).length;
  return confirmDialog({
    title: "Leave the test? ⏸",
    message: `Your ${title} is saved automatically — ${answered} of ` +
      `${quiz.total} answered, on question ${quiz.current + 1}. ` +
      `You can resume it exactly here, but the test will pause until you do.`,
    confirmLabel: "Pause & leave",
    cancelLabel: "Keep going",
    pauseExam: true,
  });
}

/* ----- exam clock: exactly one interval, deduped text -----
   The old code created a new interval on every renderQuizShell() and
   only ever cleared the latest one. Leaving via the brand button
   never stopped it, so resuming/starting another test left two
   intervals writing different remaining times into #timer in turn —
   the visible flicker. One owned interval + write-only-on-change
   fixes it at the root. */
let examTimerId = null;
let lastExamAutosaveAt = 0;
function stopTimer() {
  if (examTimerId) clearInterval(examTimerId);
  examTimerId = null;
  if (quiz) quiz.timerId = null;
}
function elapsedSeconds() {
  if (!quiz) return 0;
  const end = quiz.pausedAt || Date.now();
  return Math.max(0, Math.floor((end - quiz.startedAt) / 1000));
}
function timerText() {
  const limit = EXAM_MODES[quiz.mode].timeLimit;
  const elapsed = elapsedSeconds();
  if (!limit) return `⏱ ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
  const left = Math.max(0, limit - elapsed);
  return `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left`;
}
function updateTimer(allowFinish = false) {
  if (!quiz) return;
  const t = $("#timer");
  if (t) {
    const text = timerText();
    if (t.textContent !== text) t.textContent = text;
  }
  const limit = EXAM_MODES[quiz.mode].timeLimit;
  if (allowFinish && limit && isExamActive() && !confirmDialogOpen &&
      elapsedSeconds() >= limit) {
    stopTimer();
    finishQuiz();
  }
}
function startTimer() {
  stopTimer();
  lastExamAutosaveAt = Date.now();
  updateTimer();
  examTimerId = setInterval(() => {
    updateTimer(true);
    // Autosave elapsed time too, so a refresh/crash mid-question
    // doesn't hand the time back.
    if (isExamActive() && Date.now() - lastExamAutosaveAt >= 5000) {
      lastExamAutosaveAt = Date.now();
      saveQuizState();
    }
  }, 250);
  if (quiz) quiz.timerId = examTimerId;
}
function syncExamRoute() {
  if (currentView !== "exam" || !quiz || quiz.finished) return;
  const route = { view: "exam", mode: quiz.mode,
    benchmark: quiz.benchmark || "", q: quiz.current + 1 };
  if (!sameRoute(currentRoute, route)) writeHistory(route, true);
}

function initRouter() {
  try { window.history.scrollRestoration = "manual"; } catch { /* older browser */ }
  const stateIndex = window.history.state &&
    window.history.state.fractionAdventureIndex;
  if (Number.isInteger(stateIndex)) {
    historyIndex = stateIndex; // reload / back-forward into a known entry
  } else {
    // Fresh document entry (deep link, reload of a pre-router entry):
    // continue the tab's index sequence instead of restarting at 0,
    // or Back-delta arithmetic across the reload breaks.
    let stored = -1;
    try {
      stored = Number(sessionStorage.getItem("fractionAdventure.historyIndex"));
    } catch { /* private mode */ }
    historyIndex = Number.isFinite(stored) ? stored + 1 : 0;
  }
  const route = readRouteFromUrl();
  writeHistory(route, true); // canonical URL + our history index
  window.addEventListener("popstate", (e) => {
    if (suppressPop) { suppressPop = false; return; }
    const targetRoute = readRouteFromUrl();
    const targetIndex = e.state && e.state.fractionAdventureIndex;
    const delta = Number.isInteger(targetIndex) ? targetIndex - historyIndex : -1;
    if (confirmDialogOpen) {
      // A confirmation is already deciding this leave; undo the extra
      // history move instead of stacking a second decision on it.
      suppressPop = true;
      setTimeout(() => { suppressPop = false; }, 500);
      window.history.go(-delta);
      return;
    }
    saveScroll();
    if (isExamActive() && !isOngoingExamRoute(targetRoute)) {
      // popstate already moved; cancelling means moving back.
      const token = ++popGuardToken;
      confirmLeaveExam().then((ok) => {
        if (token !== popGuardToken) return;
        if (ok) {
          leaveExam();
          historyIndex = Number.isInteger(targetIndex)
            ? targetIndex : historyIndex + delta;
          persistHistoryIndex();
          renderRoute(targetRoute, { fromHistory: true });
        } else {
          suppressPop = true;
          setTimeout(() => { suppressPop = false; }, 500);
          window.history.go(-delta);
        }
      });
      return;
    }
    historyIndex = Number.isInteger(targetIndex)
      ? targetIndex : historyIndex + delta;
    persistHistoryIndex();
    renderRoute(targetRoute, { fromHistory: true });
  });
  window.addEventListener("hashchange", () => {
    if (!useHashFallback || suppressHashChange) return;
    const targetRoute = readRouteFromUrl();
    if (sameRoute(currentRoute, targetRoute)) return;
    if (isExamActive() && !isOngoingExamRoute(targetRoute)) {
      confirmLeaveExam().then((ok) => {
        if (ok) { leaveExam(); renderRoute(targetRoute, { fromHistory: true }); }
        else {
          suppressHashChange = true;
          setTimeout(() => { suppressHashChange = false; }, 100);
          window.history.forward();
        }
      });
      return;
    }
    renderRoute(targetRoute, { fromHistory: true });
  });
  window.addEventListener("beforeunload", (e) => {
    if (!isExamActive()) return;
    saveQuizState();
    e.preventDefault();
    e.returnValue = ""; // generic browser prompt; autosave already done
  });
  window.addEventListener("pagehide", () => { if (isExamActive()) saveQuizState(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && isExamActive()) saveQuizState();
  });
  renderRoute(route);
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


/* ---- topic lessons covering the non-fraction FAST categories ---- */
const TOPIC_LESSONS = [
  { icon: "🔢", color: "c-teal", group: "Number Sense & Additive Reasoning",
    title: "Place Value Power",
    blurb: "Read, write, compare and order numbers up to 10,000 — every digit has a job!",
    benchmarks: "MA.3.NSO.1.1 · 1.2 · 1.3",
    teach: `In <strong>7,862</strong>, the 7 means 7 <em>thousands</em>, the 8 means 8 <em>hundreds</em>, the 6 means 6 <em>tens</em> and the 2 means 2 <em>ones</em>. To compare two numbers, start at the biggest place: the first digit that differs decides. Watch out for tricky forms like <strong>14 hundreds</strong> — that's 1,400, so it can push a number into the next thousand!`,
    example: `<strong>Example:</strong> Which is greater, 4,509 or 4,590? Thousands and hundreds match (4,5…). Tens: 0 vs 9, so <strong>4,590</strong> is greater.`,
    types: ["placeValue", "expandedForm", "compareWhole", "orderWhole", "wordFormNumber", "baseTenModel", "numberLineWhole", "hotTextGreater", "inequalitySelect"] },
  { icon: "🎯", color: "c-sun", group: "Number Sense & Additive Reasoning",
    title: "Rounding & Smart Adding",
    blurb: "Round to the nearest 10 or 100, and add/subtract big numbers without fear.",
    benchmarks: "MA.3.NSO.1.4 · 2.1",
    teach: `Rounding: look at the digit <em>right after</em> the place you're rounding to. 5 or more — round up. 4 or less — stay. So 347 rounds to <strong>350</strong> (nearest 10) and <strong>300</strong> (nearest 100). For adding and subtracting, break numbers apart: 4,562 − 3,978 is easier counting up from 3,978 to 4,562.`,
    example: `<strong>Example:</strong> 685 to the nearest 100: the tens digit is 8, so round up → <strong>700</strong>. Numbers from 650 to 749 all round to 700.`,
    types: ["rounding", "roundingInverse", "addSubEntry", "missingAddend", "composeNumber"] },
  { icon: "🕵️", color: "c-coral", group: "Number Sense & Additive Reasoning",
    title: "Word Problem Detective",
    blurb: "Two-step problems: find the hidden middle step the test hopes you'll skip.",
    benchmarks: "MA.3.AR.1.2",
    teach: `The classic FAST trap: a problem with <strong>two steps</strong> where the first answer is sitting in the choices. Read the <em>last sentence</em> first — that's what you must find. Then ask: "What do I need to figure out <em>before</em> that?" Write both steps before choosing.`,
    example: `<strong>Example:</strong> "Mia had 240 stickers, gave away 75, then bought 40 more. How many now?" Step 1: 240 − 75 = 165. Step 2: 165 + 40 = <strong>205</strong>. Choosing 165 means stopping halfway!`,
    types: ["twoStepWord", "addSubWord", "twoStepAddSub", "divisionWord"] },
  { icon: "🔁", color: "c-grape", group: "Number Sense & Additive Reasoning",
    title: "Patterns & Even/Odd",
    blurb: "Spot the rule, extend the pattern, and sort even from odd in a flash.",
    benchmarks: "MA.3.AR.3.1 · 3.2 · 3.3",
    teach: `A pattern always has a <strong>rule</strong>: add 6, subtract 12, multiply by 2… Check the rule on <em>every</em> step, not just the first. Even numbers end in 0, 2, 4, 6, 8 — only the ones digit matters, even for 7,864. And multiples: every multiple of 6 is also a multiple of 2 and 3!`,
    example: `<strong>Example:</strong> 7, 13, 19, 25… each step adds 6, so next is <strong>31</strong>. The 6th number is 7 + 5×6 = 37.`,
    types: ["pattern", "patternTable", "patternRule", "evenOddSelect", "evenOddExplain", "evenOddMultiple", "multipleBetween"] },
  { icon: "✖️", color: "c-blue", group: "Multiplicative Reasoning",
    title: "Multiplication & Arrays",
    blurb: "Equal groups, arrays, and facts up to 12 × 12 — fast and sure.",
    benchmarks: "MA.3.NSO.2.2 · 2.3 · 2.4",
    teach: `<strong>6 × 7</strong> means 6 groups of 7 (or 7 groups of 6 — same total!). An array shows it: 6 rows of 7 dots. Stuck on a fact? Break it: 6 × 7 = 6 × 5 + 6 × 2 = 30 + 12 = 42. Multiplying by tens and hundreds is easy: 4 × 300 is just 4 × 3 with two zeros → 1,200.`,
    example: `<strong>Example:</strong> 8 × 60: 8 × 6 = 48, then add the zero → <strong>480</strong>.`,
    types: ["multFactEntry", "factFluency", "equalGroups", "arrayMissingRow", "multiplyTens", "multiplyHundreds", "areaArray"] },
  { icon: "➗", color: "c-pink", group: "Multiplicative Reasoning",
    title: "Division & Fact Families",
    blurb: "Division is multiplication backwards — every family has 4 facts.",
    benchmarks: "MA.3.AR.2.1 · MA.3.NSO.2.4",
    teach: `If <strong>7 × 8 = 56</strong>, then 56 ÷ 7 = 8 and 56 ÷ 8 = 7 — one family, four facts. A missing-factor problem like <em>? × 6 = 42</em> is division in disguise: 42 ÷ 6 = 7. Sharing and grouping problems are both division.`,
    example: `<strong>Example:</strong> 48 ÷ 6: think "6 × ? = 48". 6 × 8 = 48, so the quotient is <strong>8</strong>.`,
    types: ["divisionFact", "divisionFluency", "missingFactor", "factFamilyMatch", "unknownLetter", "unknownTwoPart"] },
  { icon: "⚖️", color: "c-teal", group: "Multiplicative Reasoning",
    title: "Properties & True Equations",
    blurb: "Commutative, associative, distributive — and the equal sign means BALANCED.",
    benchmarks: "MA.3.AR.1.1 · 2.2 · 2.3",
    teach: `The <strong>=</strong> sign doesn't mean "the answer comes next" — it means both sides are <em>worth the same</em>. 6 × 4 = 3 × 8 is true! Properties are shortcuts: commutative (swap), associative (regroup), distributive (split: 7 × 13 = 7×10 + 7×3). On select-all questions, check <em>every</em> equation.`,
    example: `<strong>Example:</strong> Is 5 × 6 = 6 × 5 true? Both sides are 30 — <strong>true</strong> (commutative property).`,
    types: ["propertyName", "regroupDropdowns", "trueEquation", "trueEquationSelect", "balanceEquation", "distributive"] },
  { icon: "🟦", color: "c-sun", group: "Multiplicative Reasoning",
    title: "Area & Perimeter",
    blurb: "Area covers, perimeter walks around — never mix them up again.",
    benchmarks: "MA.3.GR.2.1 · 2.2 · 2.3 · 2.4",
    teach: `<strong>Area</strong> = squares that cover the shape: length × width, in <em>square units</em>. <strong>Perimeter</strong> = walking all the way around: add every side. For an L-shape, split it into rectangles for area; for perimeter, the "notch" sides still count — walk the whole outline!`,
    example: `<strong>Example:</strong> A 7-by-4 rectangle: area = 7 × 4 = <strong>28 square units</strong>; perimeter = 7+4+7+4 = <strong>22 units</strong>.`,
    types: ["areaRect", "areaCountSquares", "areaExplain", "areaPerimeter", "areaSquaresSelect", "perimeter", "compositeArea", "compositePerimeter", "drawRectangle"] },
  { icon: "📐", color: "c-grape", group: "Geometry, Measurement & Data",
    title: "Shapes, Lines & Symmetry",
    blurb: "Quadrilaterals, parallel and perpendicular lines, and fold-in-half symmetry.",
    benchmarks: "MA.3.GR.1.1 · 1.2 · 1.3",
    teach: `A <strong>quadrilateral</strong> has 4 sides — squares, rectangles, rhombuses and trapezoids all count. <strong>Parallel</strong> lines never meet (train tracks); <strong>perpendicular</strong> lines meet at a square corner. A line of <strong>symmetry</strong> folds the shape into two matching halves — a rectangle has 2, a square has 4.`,
    example: `<strong>Example:</strong> Is a square a rectangle? Yes! It has 4 sides and 4 right angles — a special rectangle.`,
    types: ["quadrilateral", "quadrilateralSelect", "symmetry", "symmetryCount", "symmetrySelect", "linesIdentify", "linesInFigure"] },
  { icon: "📏", color: "c-coral", group: "Geometry, Measurement & Data",
    title: "Measuring Tools",
    blurb: "Rulers, clocks, thermometers and cups — read every scale exactly.",
    benchmarks: "MA.3.M.1.1",
    teach: `Every measuring tool is a number line in disguise. First find what <strong>each tick is worth</strong>: between 60°F and 70°F with 10 small ticks, each tick is 1 degree. On a clock, the long hand counts minutes — each small tick is 1 minute. Start counting from the labeled mark, not from zero!`,
    example: `<strong>Example:</strong> A pencil ends 3 ticks past the 12 cm mark, ticks are 1 cm → <strong>15 cm</strong>.`,
    types: ["measurementTool", "rulerLength", "cmRuler", "thermometerRead", "beakerRead", "clockRead", "clockMatch", "clockEntry"] },
  { icon: "⏰", color: "c-blue", group: "Geometry, Measurement & Data",
    title: "Time & Elapsed Time",
    blurb: "How long did it take? Count up to the hour, then past it.",
    benchmarks: "MA.3.M.2.1 · 2.2",
    teach: `For elapsed time, <strong>count up</strong>: from 2:45 to 3:00 is 15 minutes, then 3:00 to 3:20 is 20 more — total <strong>35 minutes</strong>. Watch a.m. and p.m.: 11:30 a.m. plus 45 minutes is 12:15 p.m. The hour hand creeps — halfway between 1 and 2 means about 1:30.`,
    example: `<strong>Example:</strong> A movie starts at 4:35 p.m. and ends at 5:10 p.m. 4:35→5:00 is 25 min, plus 10 = <strong>35 minutes</strong>.`,
    types: ["elapsedTime", "elapsedSplit", "elapsedEndTime"] },
  { icon: "🧪", color: "c-pink", group: "Geometry, Measurement & Data",
    title: "Measurement Word Problems",
    blurb: "Liters, grams, meters and minutes hiding inside story problems.",
    benchmarks: "MA.3.M.1.2",
    teach: `Measurement problems are arithmetic with units attached. Underline the numbers <em>and</em> their units, decide if the story joins, separates, groups or shares, then compute. The answer needs its unit: "24" is not finished — "<strong>24 liters</strong>" is. No unit conversions needed in 3rd grade!`,
    example: `<strong>Example:</strong> "A tank holds 90 liters. 35 liters are used. How much is left?" 90 − 35 = <strong>55 liters</strong>.`,
    types: ["measurementWord", "measurementCompare"] },
  { icon: "📊", color: "c-teal", group: "Geometry, Measurement & Data",
    title: "Graphs & Data",
    blurb: "Bar graphs, pictographs, line plots and circle graphs — read the scale first!",
    benchmarks: "MA.3.DP.1.1 · 1.2",
    teach: `First question on any graph: <strong>what is each mark worth?</strong> Bars may count by 2s or 5s, pictograph stars may stand for 4 students each. On a line plot, each ✕ is one item of <em>exactly</em> that value. Two-step data questions ("how many more… than… in all") need two reads and one calculation.`,
    example: `<strong>Example:</strong> Cats bar reaches 15, Dogs reaches 10, Fish reaches 20. Cats + Dogs = 25, which is <strong>5 more</strong> than Fish.`,
    types: ["dataChart", "dataDifference", "pictograph", "scaledBarRead", "linePlotRead", "representLinePlot", "circleGraphRead", "completeTable", "dataTwoStep"] },
  { icon: "🏆", color: "c-sun", group: "Test Skills",
    title: "FAST Format Training",
    blurb: "Select-all, dropdowns, typed answers, two-parters — master every question style.",
    benchmarks: "All categories",
    teach: `The real FAST mixes formats. <strong>Select-all</strong>: you need every correct choice and no extras — check all five. <strong>Typed entry</strong>: no choices to rescue you, so estimate first to catch silly slips. <strong>Two-part</strong>: Part B often depends on Part A. <strong>Dropdowns</strong>: read the whole sentence with your choice filled in. Flag 🚩 hard ones and come back!`,
    example: `<strong>Example:</strong> "Select all numbers greater than 4,500" — test each number one by one; 4,500 itself is <em>not</em> greater than 4,500.`,
    types: ["evenOddSelect", "trueEquationSelect", "hotTextGreater", "regroupDropdowns", "factFamilyMatch", "unknownTwoPart", "areaExplain", "roundingInverse"] },
];
LESSONS.push(...TOPIC_LESSONS.map(({ icon, color, title, blurb, group }) =>
  ({ icon, color, title, blurb, group })));

function makeTopicLesson(lesson) {
  return function topicLesson(root, complete) {
    let correct = 0, answer = null, current = null, locked = false;
    root.innerHTML = `
      ${mascot(lesson.teach)}
      <div class="card">
        <h2>${lesson.icon} ${lesson.title}</h2>
        <p class="exam-hint">Covers ${lesson.benchmarks} — the same benchmarks as the exam.</p>
        <p class="big-text">${lesson.example}</p>
      </div>
      <div class="card">
        <h2>⭐ Your mission: get 3 right</h2>
        <p class="big-text" id="missionScore">⭐ 0 of 3</p>
        <div id="missionBox"></div>
        <div id="fb"></div>
        <div class="btn-row">
          <button type="button" class="btn" id="checkBtn">Check ✓</button>
          <button type="button" class="btn ghost" id="skipBtn">New question 🎲</button>
        </div>
      </div>`;
    const box = $("#missionBox", root);
    const draw = () => {
      box.innerHTML = questionBodyHTML(current, answer);
      bindLessonInputs();
    };
    const next = () => {
      const type = lesson.types[Math.floor(Math.random() * lesson.types.length)];
      current = makeFastQuestion(rng, { kind: "other", type }, correct >= 2 ? 5 : 4);
      answer = null; locked = false;
      $("#fb", root).innerHTML = "";
      draw();
    };
    function bindLessonInputs() {
      const q = current;
      const set = (v, redraw = true) => { answer = v; if (redraw) draw(); };
      if (q.format === "mc") {
        $$("#qChoices .choice", root).forEach((b) =>
          b.addEventListener("click", () => set(+b.dataset.i)));
      } else if (q.format === "multi" || q.format === "hotText") {
        const sel = q.format === "multi" ? "#qChoices .choice" : "#qChoices .hot-token";
        $$(sel, root).forEach((b) => b.addEventListener("click", () => {
          const cur = new Set(Array.isArray(answer) ? answer : []);
          const i = +b.dataset.i;
          cur.has(i) ? cur.delete(i) : cur.add(i);
          set([...cur]);
        }));
      } else if (q.format === "dropdown") {
        $("#qDropdown", root).addEventListener("change", (e) =>
          set(e.target.value === "" ? null : +e.target.value));
      } else if (q.format === "entry") {
        if (q.entry.kind === "fraction") {
          const read = () => set([$("#entryN", root).value.trim(),
            $("#entryD", root).value.trim()], false);
          $("#entryN", root).addEventListener("input", read);
          $("#entryD", root).addEventListener("input", read);
        } else {
          $("#entryNum", root).addEventListener("input", (e) =>
            set(e.target.value.trim(), false));
        }
      } else if (q.format === "dropdowns") {
        $$("[data-dropdown]", root).forEach((sel) =>
          sel.addEventListener("change", (e) => {
            const cur = Array.isArray(answer) ? [...answer] : Array(q.parts.length).fill(null);
            cur[+e.target.dataset.dropdown] =
              e.target.value === "" ? null : +e.target.value;
            set(cur);
          }));
      } else if (q.format === "matchingGrid") {
        $$("[data-match]", root).forEach((sel) =>
          sel.addEventListener("change", (e) => {
            const cur = Array.isArray(answer) ? [...answer] : Array(q.rows.length).fill(null);
            cur[+e.target.dataset.match] = e.target.value || null;
            set(cur);
          }));
      } else if (q.format === "matching") {
        $$(".match-btn", root).forEach((btn) =>
          btn.addEventListener("click", () => {
            const cur = Array.isArray(answer) ? [...answer] : Array(q.rows.length).fill(null);
            cur[+btn.dataset.row] = btn.dataset.val === "true";
            set(cur);
          }));
      } else if (q.format === "twoPart") {
        $$("[data-part]", root).forEach((group) => {
          const pi = +group.dataset.part;
          $$(".choice", group).forEach((btn) =>
            btn.addEventListener("click", () => {
              const cur = Array.isArray(answer) ? [...answer] : Array(q.parts.length).fill(null);
              cur[pi] = +btn.dataset.i;
              set(cur);
            }));
        });
      } else if (q.format === "model") {
        $$("[data-cell]", root).forEach((cell) =>
          cell.addEventListener("click", () => {
            const i = +cell.dataset.cell;
            set(answer === i + 1 ? i : i + 1);
          }));
      } else if (q.format === "plot") {
        $$("[data-tick]", root).forEach((tick) =>
          tick.addEventListener("click", () => set(+tick.dataset.tick)));
      } else if (q.format === "order") {
        $$("#qChoices .choice", root).forEach((btn) =>
          btn.addEventListener("click", () => {
            const cur = Array.isArray(answer) ? [...answer] : [];
            const i = +btn.dataset.i;
            if (!cur.includes(i) && cur.length < q.choices.length) cur.push(i);
            set(cur);
          }));
        const reset = $("#orderReset", root);
        if (reset) reset.addEventListener("click", () => set([]));
      } else if (q.format === "modelBuild") {
        const [d, shaded] = Array.isArray(answer) ? answer : [4, 0];
        const setParts = (nd) => {
          const nd2 = Math.max(2, Math.min(12, nd));
          set([nd2, Math.min(shaded, nd2)]);
        };
        const minus = $("#partsMinus", root), plus = $("#partsPlus", root);
        if (minus) minus.addEventListener("click", () => setParts(d - 1));
        if (plus) plus.addEventListener("click", () => setParts(d + 1));
        $$("[data-cell]", root).forEach((cell) =>
          cell.addEventListener("click", () => {
            const i = +cell.dataset.cell;
            set([d, shaded === i + 1 ? i : i + 1]);
          }));
      } else if (q.format === "gridDraw") {
        $$("[data-point]", root).forEach((btn) =>
          btn.addEventListener("click", () => {
            const cur = Array.isArray(answer) ? [...answer] : [];
            const idx = cur.indexOf(btn.dataset.point);
            if (idx >= 0) cur.splice(idx, 1);
            else if (cur.length < 4) cur.push(btn.dataset.point);
            set(cur);
          }));
      }
    }
    $("#skipBtn", root).addEventListener("click", next);
    $("#checkBtn", root).addEventListener("click", () => {
      if (locked) { next(); return; }
      if (!isAnswered(current, answer)) {
        setFeedback(root, "try", "✋ Answer first!", "Give your best answer, then press Check.");
        return;
      }
      const pts = pointsFor(current, answer);
      locked = true;
      if (pts.earned >= pts.possible) {
        correct++;
        $("#missionScore", root).textContent = `⭐ ${correct} of 3`;
        soundGood();
        setFeedback(root, "good", "✅ Exactly right!",
          `${promptHTML(current.why)}${correct >= 3 ? " Mission complete! 🎉" : " Press Check for the next one."}`);
        if (correct >= 3) complete();
      } else {
        soundTry();
        setFeedback(root, "try", pts.earned > 0 ? "🟡 Partly right — here's the trick:" : "💡 Not quite — here's the trick:",
          `${promptHTML(current.why)} Press Check for a new question.`);
      }
    });
    next();
  };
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
lessonRenderers.push(...TOPIC_LESSONS.map(makeTopicLesson));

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

/* ---------------- start screen, map & lesson shell ---------------- */
function subjectHome(subject) {
  navigateTo({ view: subject === "reading" ? "reading" : "math" });
}
function showStart(opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "start" }, opts); return; }
  const doneCount = LESSONS.filter((_, i) => progress.done[i]).length;
  const savedMode = progress.savedQuiz && EXAM_MODES[progress.savedQuiz.mode];
  const savedNote = (subject) => savedMode && savedMode.subject === subject
    ? `<span class="done-badge" title="Saved test in progress">⏸ Saved test</span>` : "";
  app.innerHTML = `
    <section class="hero">
      <h1>Your <span class="rainbow">Fraction Adventure</span> 🗺️</h1>
      <p>Pick your adventure: math missions and the FAST Math mock, or reading passage sets and the FAST Reading mock.</p>
    </section>
    ${giftHTML()}
    <section class="map subject-grid">
      <button type="button" class="level-card subject-card c-coral" data-subject="math">
        <span class="num">➕</span>${savedNote("math")}
        <span class="icon">🍕</span><h2>Math</h2>
        <p>${LESSONS.length} missions covering every topic on the real FAST Math test — fractions, place value, multiplication, geometry, measurement and data — plus the exam-style mocks.
        ${doneCount ? `You've finished <strong>${doneCount} of ${LESSONS.length}</strong> missions.` : ""}</p>
        ${bestForMode("full") ? `<p><strong>Best full mock: 🏅 ${bestForMode("full")}</strong></p>` : ""}
      </button>
      <button type="button" class="level-card subject-card c-teal" data-subject="reading" style="animation-delay:.12s">
        <span class="num">📚</span>${savedNote("reading")}
        <span class="icon">📖</span><h2>Reading</h2>
        <p>13 reading quests covering every skill on the real FAST Reading test — theme, figurative language, context clues, comparing authors — plus passage-set mocks and benchmark drills.</p>
        ${bestForMode("reading") ? `<p><strong>Best full mock: 🏅 ${bestForMode("reading")}</strong></p>` : ""}
      </button>
    </section>`;
  scrollTop();
}
function showMap(opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "math" }, opts); return; }
  const doneCount = LESSONS.filter((_, i) => progress.done[i]).length;
  app.innerHTML = `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-nav="start">🏠 Start</button>
      <h1>🍕 Math Missions</h1>
    </div>
    <section class="hero">
      <p>${LESSONS.length} math missions covering every topic on the real FAST Math test — fractions, place value, multiplication, geometry, measurement and data — then the exam-style mocks.
      ${doneCount ? `You've finished <strong>${doneCount} of ${LESSONS.length}</strong> missions. Keep going!` : "Start with Mission 1, or jump anywhere you like."}</p>
    </section>
    ${giftHTML()}
    ${moviesSectionHTML()}
    ${builderSectionHTML()}
    ${["Fractional Reasoning", "Number Sense & Additive Reasoning",
      "Multiplicative Reasoning", "Geometry, Measurement & Data", "Test Skills"]
      .map((group) => `
    <h2 class="map-group">${group}</h2>
    <section class="map">
      ${LESSONS.map((l, i) => ({ l, i }))
        .filter(({ l }) => (l.group || "Fractional Reasoning") === group)
        .map(({ l, i }) => `
        <button type="button" class="level-card ${l.color}" data-lesson="${i}" style="animation-delay:${(i % 10) * 0.07}s">
          <span class="num">${i + 1}</span>
          ${progress.done[i] ? `<span class="done-badge" title="Mission complete">⭐</span>` : ""}
          <span class="icon">${l.icon}</span><h2>${l.title}</h2><p>${l.blurb}</p>
        </button>`).join("")}
    </section>`).join("")}
    <section class="map">
      <button type="button" class="level-card quiz-card" data-quiz="math" style="animation-delay:.45s">
        <span class="num" style="background:var(--sun);color:var(--ink)">🎓</span>
        ${bestForMode("fractions") || bestForMode("full") ? `<span class="done-badge" title="Best math score">🏅 ${bestForMode("fractions") || bestForMode("full")}</span>` : ""}
        <span class="icon">📝</span><h2>FAST Math PM3 Practice</h2>
        <p>Florida-style end-of-year practice: a 15-question fractions test, or a full 36-question mock across all four categories.
        ${progress.perfectGift ? "Your perfect-score gift is on the dashboard above 🎁" : "Get every question right to unlock a mystery gift 🎁"}</p>
      </button>
    </section>`;
  scrollTop();
}

/* ---------------- Build-a-House game ----------------
   The game lives in builder.js (loaded before app.js, like movies.js).
   If it failed to load, the section hides and navigation keeps working. */
const BuilderData = (typeof window !== "undefined" && window.Builder) || null;
function builderSectionHTML() {
  if (!BuilderData || !BuilderData.BuilderGame) return "";
  try { return BuilderData.BuilderGame.mapCardHTML(); }
  catch { return ""; }
}
function showBuilder(job = "", opts = {}, step = 1) {
  if (!opts.fromRouter) { navigateTo({ view: "builder", job, step }, opts); return; }
  if (!BuilderData || !BuilderData.BuilderGame) {
    redirectRoute({ view: "math" }, opts); return;
  }
  BuilderData.BuilderGame.render(app, {
    navigate: (route, navOpts) => navigateTo(route, navOpts || {}),
    awardStars, confetti, soundGood, soundTry, escapeHTML, confirmDialog,
  }, job, step);
  scrollTop();
}

/* ---------------- movies (Math + Reading libraries) ---------------- */
const MovieData = (typeof window !== "undefined" && window.MathMovies) || null;
function mathMovies(subject) {
  const all = MovieData ? MovieData.MATH_MOVIES : [];
  return subject ? all.filter((m) => (m.subject || "math") === subject) : all;
}
const MOVIE_SUBJECTS = {
  math: { label: "Math", icon: "🍕", home: "map" },
  reading: { label: "Reading", icon: "📖", home: "reading" },
};
function movieState(id) {
  progress.movies = progress.movies || {};
  return progress.movies[id] || {};
}
function fmtDuration(sec) {
  const m = Math.floor(sec / 60), r = Math.round(sec % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}
/* The dedicated Movies section on a subject home (Math map / Reading
   home). Hidden entirely if movies.js failed to load or the subject has
   no movies yet, so a bad deploy can never brick navigation. */
function moviesSectionHTML(subject = "math") {
  const movies = mathMovies(subject);
  const meta = MOVIE_SUBJECTS[subject] || MOVIE_SUBJECTS.math;
  if (!movies.length) return "";
  const watched = movies.filter((m) => movieState(m.id).watched).length;
  const latest = movies[movies.length - 1];
  return `
    <h2 class="map-group">🎬 ${meta.label} Movies</h2>
    <section class="map">
      <button type="button" class="level-card movie-entry" data-movies="${subject}">
        <span class="movie-entry-text">
          <span class="num">🎬</span>
          <h2>Watch &amp; Learn</h2>
          <p>Short animated movies that show the tricks slowly, piece by piece.
          ${movies.length} movie${movies.length === 1 ? "" : "s"} in the library${watched ? ` — you've watched <strong>${watched}</strong>` : ""}.
          ${latest ? `Newest: <strong>${escapeHTML(latest.title)}</strong>` : ""}</p>
          <span class="movie-entry-cta">▶ Open the movie library</span>
        </span>
        ${latest && latest.poster ? `<img class="movie-entry-poster" src="${latest.poster}" alt="" loading="lazy">` : ""}
      </button>
    </section>`;
}
function showMovies(subject = "math", opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "movies", subject }, opts); return; }
  const movies = mathMovies(subject);
  const meta = MOVIE_SUBJECTS[subject] || MOVIE_SUBJECTS.math;
  app.innerHTML = `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-nav="${meta.home}">${meta.icon} ${meta.label}</button>
      <h1>🎬 ${meta.label} Movies</h1>
    </div>
    <section class="hero">
      <p>Pick a movie, press play, and say the answers out loud when it asks.
      Each one shows a trick slowly — then you try it in the ${subject === "reading" ? "quests" : "missions"}.</p>
    </section>
    <section class="map movie-grid">
      ${movies.map((m, i) => {
        const st = movieState(m.id);
        const resume = !st.watched && st.at > 5 && st.at < m.duration - 10;
        return `
        <button type="button" class="level-card movie-card ${m.color || "c-coral"}" data-movie="${m.id}"
            style="animation-delay:${(i % 10) * 0.07}s" aria-label="Watch: ${escapeHTML(m.title)}">
          <span class="movie-poster-wrap">
            ${m.poster ? `<img class="movie-poster" src="${m.poster}" alt="" loading="lazy">` : `<span class="icon">${m.icon || "🎬"}</span>`}
            <span class="movie-play" aria-hidden="true">▶</span>
            <span class="movie-duration">${fmtDuration(m.duration)}</span>
            ${st.watched ? `<span class="movie-watched" title="Watched">⭐ Watched</span>`
              : resume ? `<span class="movie-watched resume" title="Keep watching">⏸ ${fmtDuration(st.at)} in</span>` : ""}
          </span>
          <span class="movie-topic">${escapeHTML(m.topic || meta.label)}</span>
          <h2>${escapeHTML(m.title)}</h2>
          <p>${escapeHTML(m.blurb)}</p>
        </button>`;
      }).join("")}
    </section>`;
  scrollTop();
}
function showMovie(id, opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "movie", movie: id }, opts); return; }
  const movie = mathMovies().find((m) => m.id === id);
  const subject = movie ? (movie.subject || "math") : "math";
  if (!movie) { redirectRoute({ view: "movies", subject: "math" }); return; }
  const st = movieState(movie.id);
  const resumeAt = !st.watched && st.at > 5 && st.at < movie.duration - 10 ? st.at : 0;
  app.innerHTML = `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-nav="movies-${subject}">🎬 Movies</button>
      <h1>${movie.icon || "🎬"} ${escapeHTML(movie.title)}</h1>
    </div>
    <section class="card movie-player-card">
      <video id="moviePlayer" class="movie-player" controls playsinline preload="metadata"
          ${movie.poster ? `poster="${movie.poster}"` : ""} src="${movie.src}"></video>
      <p class="movie-error" id="movieError" hidden>😕 This movie didn't load. Check your connection and refresh the page — your place is saved.</p>
      ${resumeAt ? `<p class="movie-resume-note">⏸ Picking up where you left off (${fmtDuration(resumeAt)}). Drag the bar back to watch from the start.</p>` : ""}
      ${movie.chapters && movie.chapters.length ? `
      <div class="movie-chapters" aria-label="Chapters">
        ${movie.chapters.map((c) => `<button type="button" class="chapter-btn" data-seek="${c.at}">${escapeHTML(c.label)}</button>`).join("")}
      </div>` : ""}
    </section>
    <section class="card">
      <h2>🪄 Tricks in this movie</h2>
      <ul class="movie-tricks">
        ${(movie.tricks || []).map((t) => `<li>${escapeHTML(t)}</li>`).join("")}
      </ul>
      <p class="big-text">${escapeHTML(movie.blurb)}</p>
      ${Number.isInteger(movie.practiceLesson) && LESSONS[movie.practiceLesson] ? `
      <button type="button" class="btn coral" data-lesson="${movie.practiceLesson}">
        🎯 Now practice it: ${escapeHTML(LESSONS[movie.practiceLesson].title)}
      </button>` : ""}
      ${Number.isInteger(movie.practiceReadingLesson) && readingLessons()[movie.practiceReadingLesson] ? `
      <button type="button" class="btn coral" data-reading-lesson="${movie.practiceReadingLesson}">
        🎯 Now practice it: ${escapeHTML(readingLessons()[movie.practiceReadingLesson].title)}
      </button>` : ""}
    </section>`;
  scrollTop();
  const player = $("#moviePlayer");
  if (!player) return;
  let lastSaved = 0;
  const savePlace = () => {
    if (!player.duration || !isFinite(player.duration)) return;
    progress.movies = progress.movies || {};
    const cur = progress.movies[movie.id] || {};
    if (!cur.watched) {
      progress.movies[movie.id] = { ...cur, at: Math.floor(player.currentTime) };
      store.save(progress);
    }
  };
  player.addEventListener("loadedmetadata", () => {
    if (resumeAt) player.currentTime = resumeAt;
  });
  player.addEventListener("timeupdate", () => {
    if (Math.abs(player.currentTime - lastSaved) >= 5) {
      lastSaved = player.currentTime; savePlace();
    }
  });
  player.addEventListener("pause", savePlace);
  player.addEventListener("ended", () => {
    progress.movies = progress.movies || {};
    const firstTime = !(progress.movies[movie.id] || {}).watched;
    progress.movies[movie.id] = { watched: true, at: 0 };
    store.save(progress);
    if (firstTime) { awardStars(3); confetti(110); soundGood(); announce("Movie finished! You earned 3 stars."); }
  });
  player.addEventListener("error", () => {
    const err = $("#movieError"); if (err) err.hidden = false;
  }, true);
  $$(".chapter-btn").forEach((b) => b.addEventListener("click", () => {
    player.currentTime = +b.dataset.seek;
    player.play().catch(() => { /* controls remain available */ });
  }));
  player.play().catch(() => { /* autoplay blocked: poster + controls show */ });
}

/* One delegated listener for tile navigation, attached once and never
   removed. The old code removed it before rendering the next screen,
   so a single render error (e.g. reading.js not yet deployed when the
   Reading tile was clicked) left the map visible but every tile dead. */
function navClick(e) {
  try {
    if (e.target.closest("#giftBanner")) { confetti(120); soundGood(); return; }
    const nav = e.target.closest("[data-nav]");
    const subject = e.target.closest("[data-subject]");
    const lesson = e.target.closest("[data-lesson]");
    const readingLesson = e.target.closest("[data-reading-lesson]");
    const quiz = e.target.closest("[data-quiz]");
    const movies = e.target.closest("[data-movies]");
    const movie = e.target.closest("[data-movie]");
    const builder = e.target.closest("[data-builder]");
    if (nav) {
      if (nav.dataset.nav === "map") showMap();
      else if (nav.dataset.nav === "reading") showReadingHome();
      else if (nav.dataset.nav.startsWith("movies-")) showMovies(nav.dataset.nav.slice(7));
      else showStart();
    }
    else if (builder) showBuilder(builder.dataset.builder === "home" ? "" : builder.dataset.builder);
    else if (movie) showMovie(movie.dataset.movie);
    else if (movies) showMovies(movies.dataset.movies);
    else if (subject) subjectHome(subject.dataset.subject);
    else if (readingLesson) showReadingLesson(+readingLesson.dataset.readingLesson);
    else if (lesson) showLesson(+lesson.dataset.lesson);
    else if (quiz) showQuizIntro(quiz.dataset.quiz);
  } catch (err) {
    console.error("Navigation failed, back to start screen:", err);
    showStart();
  }
}

/* ---------------- reading home & lessons ---------------- */
const ReadingLessonData = (typeof window !== "undefined" && window.ReadingLessons) || null;
function readingLessons() {
  return ReadingLessonData ? ReadingLessonData.READING_LESSONS : [];
}
function showReadingHome(opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "reading" }, opts); return; }
  if (!Reading) { redirectRoute({ view: "exam", subject: "reading" }); return; } // refresh card
  const lessons = readingLessons();
  const done = progress.readingDone || {};
  const doneCount = lessons.filter((l) => done[l.benchmark]).length;
  const savedMode = progress.savedQuiz && EXAM_MODES[progress.savedQuiz.mode];
  app.innerHTML = `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-nav="start">🏠 Start</button>
      <h1>📖 Reading Adventures</h1>
    </div>
    <section class="hero">
      <p>${lessons.length} reading quests covering <strong>every skill on the real FAST Reading test</strong> — theme, figurative language, context clues, comparing authors and more — then the exam-style mocks.
      ${doneCount ? `You've finished <strong>${doneCount} of ${lessons.length}</strong> quests. Keep going!` : "Start with Quest 1, or jump to any skill you like."}</p>
    </section>
    ${giftHTML()}
    ${moviesSectionHTML("reading")}
    ${Reading.READING_CATEGORIES.map((cat) => `
    <h2 class="map-group">${cat}</h2>
    <section class="map">
      ${lessons.map((l, i) => ({ l, i }))
        .filter(({ l }) => Reading.READING_BENCHMARK_CATEGORY[l.benchmark] === cat)
        .map(({ l, i }) => `
        <button type="button" class="level-card ${l.color}" data-reading-lesson="${i}" style="animation-delay:${(i % 10) * 0.07}s">
          <span class="num">${i + 1}</span>
          ${done[l.benchmark] ? `<span class="done-badge" title="Quest complete">⭐</span>` : ""}
          <span class="icon">${l.icon}</span><h2>${l.title}</h2><p>${l.blurb}</p>
          <p><small>${l.benchmark} · ${Reading.READING_SKILLS[l.benchmark]}</small></p>
        </button>`).join("")}
    </section>`).join("")}
    <section class="map">
      <button type="button" class="level-card quiz-card reading-card" data-quiz="reading" style="animation-delay:.45s">
        <span class="num" style="background:var(--sun);color:var(--ink)">📚</span>
        ${savedMode && savedMode.subject === "reading" ? `<span class="done-badge" title="Saved test in progress">⏸ Saved test</span>`
          : bestForMode("readingPractice") || bestForMode("reading") ? `<span class="done-badge" title="Best reading score">🏅 ${bestForMode("readingPractice") || bestForMode("reading")}</span>` : ""}
        <span class="icon">📝</span><h2>FAST Reading PM3 Practice</h2>
        <p>Passage sets like the real test — an 18–20 question practice, the full 38-question mock, and benchmark drills.</p>
      </button>
    </section>`;
  scrollTop();
}

function showReadingLesson(idx, opts = {}) {
  if (!opts.fromRouter) {
    navigateTo({ view: "reading-lesson", lesson: idx + 1 }, opts); return;
  }
  const lesson = readingLessons()[idx];
  if (!lesson || !Reading) { redirectRoute({ view: "reading" }); return; }
  let step = 0;               // 0..steps.length-1, then mission
  let solved = false;
  let wrongPicks = new Set();
  let mission = null;         // { pool, at, correct, answer, locked }

  const dots = () => `<div class="dots">${lesson.steps.map((_, i) =>
    `<span class="${i === step ? "on" : i < step ? "done" : ""}"></span>`).join("")}
    <span class="${step >= lesson.steps.length ? "on" : ""}" title="Mission"></span></div>`;

  function render() {
    const inMission = step >= lesson.steps.length;
    app.innerHTML = `
      <section class="lesson">
        <div class="lesson-head">
          <button type="button" class="back-btn" id="backReading">📖 Reading</button>
          <h1>${lesson.icon} ${lesson.title}</h1>
          ${dots()}
        </div>
        ${step === 0 ? mascot(lesson.quest) : ""}
        <div class="card secret-card">
          <h2>🗝️ The secret strategy</h2>
          <p class="big-text">${lesson.secret}</p>
          <p class="covers">${lesson.covers.map((c) => `<span class="cover-chip">${c}</span>`).join(" ")}</p>
          <p><small>${lesson.benchmark} — ${Reading.READING_BENCHMARK_TEXT[lesson.benchmark]}</small></p>
        </div>
        <div id="lessonBody"></div>
        <div id="fb"></div>
        <div class="btn-row" id="lessonBtns"></div>
      </section>`;
    $("#backReading").addEventListener("click", showReadingHome);
    if (inMission) renderMission();
    else renderStep();
    scrollTop();
  }

  function renderStep() {
    const s = lesson.steps[step];
    solved = false; wrongPicks = new Set();
    $("#lessonBody").innerHTML = `
      <div class="card">
        <h2>${s.title}</h2>
        <div class="big-text">${s.body}</div>
        <div class="lesson-example">${s.example}</div>
        <p class="q-text">${s.check.q}</p>
        <div class="choices exam-choices reading-choices" id="checkChoices">
          ${s.check.choices.map((c, i) => examChoiceHTML(c, i, false)).join("")}
        </div>
      </div>
      ${step === lesson.steps.length - 1 ? `<div class="card trap-card"><p class="big-text">${lesson.trap}</p></div>` : ""}`;
    $("#lessonBtns").innerHTML = `
      <button type="button" class="btn" id="nextStepBtn" disabled>
        ${step === lesson.steps.length - 1 ? "Start the mission ⭐" : "Next step ➜"}</button>`;
    $$("#checkChoices .choice").forEach((btn) => btn.addEventListener("click", () => {
      if (solved) return;
      const i = +btn.dataset.i;
      if (i === s.check.answer) {
        solved = true;
        btn.classList.add("selected");
        soundGood();
        $("#fb").innerHTML = feedbackHTML("good", "✅ Exactly right!", s.check.why);
        $("#nextStepBtn").disabled = false;
      } else {
        wrongPicks.add(i);
        btn.classList.add("wrong");
        soundTry();
        $("#fb").innerHTML = feedbackHTML("try", "💡 Not quite — try again!",
          "Reread the mini-text and look for the clue. You can do it!");
      }
    }));
    $("#nextStepBtn").addEventListener("click", () => { step++; render(); });
  }

  function renderMission() {
    if (!mission) {
      mission = {
        pool: Reading.generateReadingDrill(rng, lesson.benchmark, seenTypeCounts()),
        at: 0, correct: 0, answer: null, locked: false,
      };
    }
    const current = mission.pool[mission.at % mission.pool.length];
    $("#lessonBody").innerHTML = `
      <div class="card">
        <h2>⭐ Your mission: get 3 right</h2>
        <p class="big-text" id="missionScore">⭐ ${mission.correct} of 3</p>
        <p class="exam-hint">Real exam questions on ${Reading.READING_SKILLS[lesson.benchmark]} (${lesson.benchmark}). Wrong answers don't count — learn from the explanation and try the next one.</p>
        <div id="missionBox">${questionBodyHTML(current, mission.answer)}</div>
      </div>`;
    $("#lessonBtns").innerHTML = `
      <button type="button" class="btn" id="checkBtn">${mission.locked ? "Next question ➜" : "Check ✓"}</button>
      <button type="button" class="btn ghost" id="skipBtn">New question 🎲</button>`;
    bindMissionInputs(current);
    $("#skipBtn").addEventListener("click", () => {
      mission.at++; mission.answer = null; mission.locked = false; renderMissionOnly();
    });
    $("#checkBtn").addEventListener("click", () => {
      if (mission.locked) {
        mission.at++; mission.answer = null; mission.locked = false; renderMissionOnly(); return;
      }
      if (!isAnswered(current, mission.answer)) {
        $("#fb").innerHTML = feedbackHTML("try", "✋ Answer first!", "Give your best answer, then press Check.");
        return;
      }
      mission.locked = true;
      if (isCorrectAnswer(current, mission.answer)) {
        mission.correct++;
        soundGood();
        $("#fb").innerHTML = feedbackHTML("good", "✅ Exactly right!",
          `${promptHTML(current.why)}${mission.correct >= 3 ? " Mission complete! 🎉" : " Press Next question to keep going."}`);
        if (mission.correct >= 3) completeLesson();
        else renderMissionOnly(true);
      } else {
        soundTry();
        $("#fb").innerHTML = feedbackHTML("try", "💡 Not quite — here's the trick:",
          `${promptHTML(current.why)} Press Next question for a new one.`);
        renderMissionOnly(true);
      }
    });
  }
  // Re-render mission card without losing feedback text.
  function renderMissionOnly(keepFeedback = false) {
    const fb = keepFeedback ? $("#fb").innerHTML : "";
    renderMission();
    if (keepFeedback) $("#fb").innerHTML = fb;
  }
  function bindMissionInputs(current) {
    const set = (v) => { mission.answer = v; if (!mission.locked) renderMissionOnly(); };
    const q = current;
    if (q.format === "mc") {
      $$("#missionBox #qChoices .choice").forEach((b) =>
        b.addEventListener("click", () => set(+b.dataset.i)));
    } else if (q.format === "multi" || q.format === "hotText") {
      const sel = q.format === "multi" ? "#missionBox #qChoices .choice" : "#missionBox #qChoices .hot-token";
      $$(sel).forEach((b) => b.addEventListener("click", () => {
        const cur = new Set(Array.isArray(mission.answer) ? mission.answer : []);
        const i = +b.dataset.i;
        cur.has(i) ? cur.delete(i) : cur.add(i);
        set([...cur]);
      }));
    } else if (q.format === "matchingGrid") {
      $$("#missionBox [data-match]").forEach((sel) =>
        sel.addEventListener("change", (e) => {
          const cur = Array.isArray(mission.answer) ? [...mission.answer] : Array(q.rows.length).fill(null);
          cur[+e.target.dataset.match] = e.target.value || null;
          mission.answer = cur;
        }));
    } else if (q.format === "twoPart") {
      $$("#missionBox [data-part]").forEach((group) => {
        const pi = +group.dataset.part;
        $$(".choice", group).forEach((btn) =>
          btn.addEventListener("click", () => {
            const cur = Array.isArray(mission.answer) ? [...mission.answer] : Array(q.parts.length).fill(null);
            cur[pi] = +btn.dataset.i;
            set(cur);
          }));
      });
    }
  }
  function completeLesson() {
    progress.readingDone = progress.readingDone || {};
    const firstTime = !progress.readingDone[lesson.benchmark];
    progress.readingDone[lesson.benchmark] = true;
    store.save(progress);
    if (firstTime) awardStars(5);
    confetti(80);
    const nextIdx = idx + 1 < readingLessons().length ? idx + 1 : null;
    $("#lessonBtns").innerHTML = `
      ${nextIdx !== null ? `<button type="button" class="btn" id="nextLessonBtn">Next quest: ${readingLessons()[nextIdx].title} ➜</button>` : ""}
      <button type="button" class="btn ghost" id="homeBtn">Back to Reading 📖</button>`;
    if (nextIdx !== null) $("#nextLessonBtn").addEventListener("click", () => showReadingLesson(nextIdx));
    $("#homeBtn").addEventListener("click", showReadingHome);
    $("#lessonBtns").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  render();
}

function showLesson(idx, opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "lesson", lesson: idx + 1 }, opts); return; }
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
const Reading = (typeof window !== "undefined" && window.ReadingFAST) || null;
const EXAM_MODES = {
  fractions: { subject: "math", title: "FAST Fractions Practice", icon: "🍕", total: 15, timeLimit: 30 * 60,
    blurb: "The Fractional Reasoning slice of the real test: 15 questions across all five fraction benchmarks (MA.3.FR.1.1–2.2), in real FAST formats.",
    pace: "Aim for about 25 minutes — the pace of the real PM3." },
  full: { subject: "math", title: "FAST Math PM3 Full Mock", icon: "🎓", total: 36, timeLimit: 100 * 60,
    blurb: "A full end-of-year mock: 36 questions, 9 from each of the four reporting categories, just like the real blueprint (35–40 questions).",
    pace: "One sitting, up to 100 minutes — like the real PM3. You can pause and resume here, but try to finish in one sitting." },
  drill: { subject: "math", title: "Math Benchmark Drill", icon: "🎯", total: 5, timeLimit: null,
    blurb: "Five questions on one benchmark, with explanations at the end.",
    pace: "Untimed practice." },
  readingPractice: { subject: "reading", title: "FAST Reading Practice", icon: "📖", total: 20, timeLimit: 45 * 60,
    blurb: "Two passage sets — one literary, one informational — 18–20 questions in real FAST formats, weighted toward theme, perspectives, figurative language, comparing authors, and context clues.",
    pace: "Aim for about 40 minutes. Practice score only — a half test does not estimate a FAST level." },
  reading: { subject: "reading", title: "FAST Reading PM3 Full Mock", icon: "📚", total: 38, timeLimit: 120 * 60,
    blurb: "A full end-of-year mock: 38 questions in 4 passage sets (story, poem + story, article, paired texts), 50/50 fiction and informational, just like the real blueprint (36–40 questions).",
    pace: "One sitting, up to 120 minutes — like the real PM3. You can pause and resume here, but try to finish in one sitting." },
  readingDrill: { subject: "reading", title: "Reading Benchmark Drill", icon: "🎯", total: 5, timeLimit: null,
    blurb: "Five questions on one reading benchmark, each with its passage, explanations at the end.",
    pace: "Untimed practice." },
};
const isReadingMode = (mode) => EXAM_MODES[mode] && EXAM_MODES[mode].subject === "reading";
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
    <span class="choice-body">${Array.isArray(c) ? fracHTML(c[0], c[1])
      : c && typeof c === "object" ? `<span class="choice-visual">${visualHTML(c.visual)}</span>`
      : promptHTML(String(c))}</span>
    ${multi ? `<span class="choice-check">${selected ? "☑" : "☐"}</span>` : ""}
  </button>`;
}

function seenTypeCounts() {
  const seen = {};
  for (const h of progress.itemHistory || []) seen[h.type] = (seen[h.type] || 0) + 1;
  return seen;
}
const subjectOfBenchmark = (b) => (b && b.startsWith("ELA.") ? "reading" : "math");
function benchmarkStats(subject = "math") {
  const stats = {};
  for (const h of progress.itemHistory || []) {
    if (subjectOfBenchmark(h.benchmark) !== subject) continue;
    const st = stats[h.benchmark] || (stats[h.benchmark] = { right: 0, total: 0 });
    st.total++; if (h.correct) st.right++;
  }
  return Object.entries(stats)
    .map(([benchmark, st]) => ({ benchmark, ...st, pct: Math.round(100 * st.right / st.total) }))
    .sort((a, b) => a.pct - b.pct || b.total - a.total);
}
function parentPanelHTML(subject = "math") {
  const stats = benchmarkStats(subject);
  if (!stats.length) return `<div class="parent-panel"><h2>👨‍👩‍👧 Parent view</h2>
    <p>After the first test, per-benchmark accuracy and drill suggestions will appear here.</p></div>`;
  const weakest = stats.filter((st) => st.total >= 2).slice(0, 6);
  return `<div class="parent-panel"><h2>👨‍👩‍👧 Parent view — accuracy by benchmark</h2>
    <table><thead><tr><th>Benchmark</th><th>Correct</th><th>Accuracy</th><th></th></tr></thead>
    <tbody>${weakest.map((st) => `<tr><td>${st.benchmark}</td>
      <td>${st.right}/${st.total}</td><td>${st.pct}%</td>
      <td><button type="button" class="chip" data-drill="${st.benchmark}">🎯 Drill</button></td></tr>`).join("")}
    </tbody></table>
    <p><small>Weakest benchmarks first (at least 2 attempts). Drills are 5 untimed questions on one benchmark.</small></p></div>`;
}
function showQuizIntro(subject = "math", opts = {}) {
  if (!opts.fromRouter) { navigateTo({ view: "exam", subject }, opts); return; }
  if (subject === "reading" && !Reading) {
    // reading.js failed to load (e.g. clicked during a deploy). Say so
    // instead of throwing and leaving dead tiles behind.
    app.innerHTML = `
      <section class="lesson">
        <div class="lesson-head">
          <button type="button" class="back-btn" data-nav="start">🏠 Start</button>
          <h1>📚 FAST Reading PM3 Practice</h1>
        </div>
        <div class="card">
          <p class="big-text">The reading passages did not load this time. Refresh the page and tap Reading again — your stars and progress are saved. 🌱</p>
        </div>
      </section>`;
    scrollTop();
    return;
  }
  const savedQuiz = normalizeSavedQuiz(progress.savedQuiz);
  if (progress.savedQuiz && !savedQuiz) { progress.savedQuiz = null; store.save(progress); }
  const saved = savedQuiz && EXAM_MODES[savedQuiz.mode].subject === subject
    ? savedQuiz : null;
  const modes = subject === "reading" ? ["readingPractice", "reading"] : ["fractions", "full"];
  const drillMode = subject === "reading" ? "readingDrill" : "drill";
  const benchmarks = subject === "reading"
    ? Object.keys(Reading.READING_BENCHMARK_TEXT)
    : [...new Set(Object.values(TYPE_BENCHMARK))].sort();
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="backBtn">${subject === "reading" ? "📖 Reading" : "🗺️ Map"}</button>
        <h1>${subject === "reading" ? "📚 FAST Reading PM3 Practice" : "🎓 FAST Math PM3 Practice"}</h1>
      </div>
      <div class="card">
        ${mascot(subject === "reading"
          ? `This is built like Florida's real end-of-year reading test, the <strong>FAST ELA Reading PM3</strong> — passage sets, and the part that makes it feel hard: it is <strong>computer-adaptive between passage sets</strong>. Do well on a set and the next passage gets harder; struggle and it eases off. Answer every question in a set before the next set unlocks (flag 🚩 the tricky ones and come back), no hints until the end.`
          : `This is built like Florida's real end-of-year test, the <strong>FAST PM3</strong> — including the part that makes it feel hard: it is <strong>computer-adaptive</strong>. Answer well and the next questions get harder; miss and they ease off, just like the real test. You must answer each question to move on (flag 🚩 the tricky ones and come back), no calculator, no hints until the end.`)}
        <div class="name-row"><label for="studentName">Student name for the report:</label>
          <input id="studentName" class="exam-entry" autocomplete="off" placeholder="Student"
            value="${(progress.studentName || "").replace(/"/g, "&quot;")}"></div>
        ${saved ? `<div class="btn-row" style="justify-content:center">
          <button type="button" class="btn coral" id="resumeBtn">▶ Resume ${EXAM_MODES[saved.mode].title} (question ${saved.current + 1} of ${saved.total})</button>
          <button type="button" class="btn ghost" id="discardBtn">Discard saved test</button></div>` : ""}
        <div class="mode-grid">
          ${modes.map((mode) => { const m = EXAM_MODES[mode]; return `
            <button type="button" class="mode-card" data-mode="${mode}">
              <span class="mode-icon">${m.icon}</span>
              <strong>${m.title}</strong>
              <span>${m.blurb}</span>
              <small>${m.pace}${bestForMode(mode) ? ` Best so far: 🏅 ${bestForMode(mode)}.` : ""}</small>
            </button>`; }).join("")}
        </div>
        <div class="drill-row">
          <label for="drillBenchmark">🎯 Drill one benchmark:</label>
          <select id="drillBenchmark" class="exam-select">
            ${benchmarks.map((b) =>
              `<option value="${b}">${b}${subject === "reading" ? ` — ${Reading.READING_SKILLS[b]}` : ""}</option>`).join("")}
          </select>
          <button type="button" class="btn" id="drillBtn">Start drill</button>
        </div>
        <p class="big-text" style="text-align:center">${subject === "reading"
          ? "📖 Tip from the real test: read the whole passage first, then go back and find the evidence for each answer. The right answer is always supported by the text."
          : "📝 Tip from the real test: you get blank scratch paper — grab some! Drawing number lines and models is a superpower."}</p>
        ${parentPanelHTML(subject)}
      </div>
    </section>`;
  const saveName = () => { progress.studentName = $("#studentName").value.trim(); store.save(progress); };
  $("#backBtn").addEventListener("click", () => subject === "reading" ? showReadingHome() : showMap());
  $$("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    saveName(); startQuiz(b.dataset.mode);
  }));
  $("#drillBtn").addEventListener("click", () => {
    saveName(); startQuiz(drillMode, { benchmark: $("#drillBenchmark").value });
  });
  $$("[data-drill]").forEach((b) => b.addEventListener("click", () => {
    saveName(); startQuiz(drillMode, { benchmark: b.dataset.drill });
  }));
  const resumeBtn = $("#resumeBtn");
  if (resumeBtn) resumeBtn.addEventListener("click", () => { saveName(); resumeQuiz(); });
  const discardBtn = $("#discardBtn");
  if (discardBtn) discardBtn.addEventListener("click", () => {
    confirmDialog({
      title: "Discard the saved test? 🗑️",
      message: `The saved ${EXAM_MODES[saved.mode].title} ` +
        `(question ${saved.current + 1} of ${saved.total}) will be deleted. ` +
        `This cannot be undone.`,
      confirmLabel: "Discard it",
      cancelLabel: "Keep it",
    }).then((ok) => {
      if (!ok) return;
      progress.savedQuiz = null; store.save(progress);
      showQuizIntro(subject, { replace: true, forceRender: true });
    });
  });
  scrollTop();
}
/* Autosave: the whole ongoing test (questions generated so far,
   answers, flags, adaptive state, current question, elapsed time)
   is written to localStorage on every answer, every question
   change, every flag, every 5 seconds of clock time, and on
   pagehide/visibility-hidden/beforeunload. Refreshing, closing
   the tab, or navigating away and back therefore resumes the
   exact test — drills included. */
function stripPassages(questions) {
  // Passage texts are rehydrated from the bank on resume instead of
  // being duplicated into localStorage for every question.
  return questions.map((q) => q.passage
    ? { ...q, passage: { setId: q.passage.setId, title: q.passage.title, genre: q.passage.genre } }
    : q);
}
function saveQuizState() {
  if (!quiz || quiz.finished) return false;
  progress.savedQuiz = {
    version: 2,
    mode: quiz.mode, benchmark: quiz.benchmark || null,
    slots: quiz.slots, total: quiz.total,
    questions: stripPassages(quiz.questions),
    answers: quiz.answers, flags: quiz.flags,
    adapted: [...quiz.adapted], theta: quiz.theta, startTheta: quiz.startTheta,
    readingState: quiz.readingState || null,
    setBoundaries: quiz.setBoundaries || null,
    current: quiz.current, elapsed: elapsedSeconds(),
    savedAt: Date.now(),
  };
  return store.save(progress);
}
function normalizeSavedQuiz(saved) {
  if (!saved || !EXAM_MODES[saved.mode]) return null;
  const total = Math.floor(Number(saved.total));
  if (!Number.isFinite(total) || total < 1) return null;
  if (!Array.isArray(saved.questions) || !saved.questions.length ||
      saved.questions.length > total ||
      !saved.questions.every((q) => q && typeof q.prompt === "string")) return null;
  const answers = Array.isArray(saved.answers) ? saved.answers.slice(0, total) : [];
  while (answers.length < total) answers.push(null);
  const flags = Array.isArray(saved.flags) ? saved.flags.slice(0, total) : [];
  while (flags.length < total) flags.push(false);
  const current = Math.max(0, Math.min(saved.questions.length - 1,
    Math.floor(Number(saved.current)) || 0));
  const elapsed = Number(saved.elapsed);
  return {
    ...saved,
    benchmark: saved.benchmark || null,
    total, answers, flags: flags.map(Boolean), current,
    elapsed: Number.isFinite(elapsed) && elapsed > 0 ? Math.floor(elapsed) : 0,
    adapted: Array.isArray(saved.adapted) ? saved.adapted : [],
    theta: Number.isFinite(saved.theta) ? saved.theta : 203,
    startTheta: Number.isFinite(saved.startTheta) ? saved.startTheta : 203,
    slots: Array.isArray(saved.slots) ? saved.slots : null,
    readingState: saved.readingState || null,
    setBoundaries: Array.isArray(saved.setBoundaries) ? saved.setBoundaries : null,
  };
}
function resumeQuiz(opts = {}) {
  const saved = normalizeSavedQuiz(progress.savedQuiz);
  if (!saved) {
    if (progress.savedQuiz) { progress.savedQuiz = null; store.save(progress); }
    return false;
  }
  if (isReadingMode(saved.mode) && !Reading) {
    showQuizIntro("reading", { replace: true, forceRender: true });
    return false;
  }
  quiz = { ...saved,
    questions: saved.questions.map((q) => ({ ...q })),
    answers: [...saved.answers], flags: [...saved.flags],
    adapted: new Set(saved.adapted),
    startedAt: Date.now() - saved.elapsed * 1000,
    pausedAt: null, active: true, finished: false, timerId: null };
  if (opts.q) {
    quiz.current = Math.max(0, Math.min(quiz.questions.length - 1, opts.q - 1));
  }
  for (const q of quiz.questions) {
    if (q.passage && !q.passage.texts) {
      const set = Reading && Reading.READING_SETS.find((x) => x.id === q.passage.setId);
      if (!set) { // bank changed under a saved test: don't render broken
        progress.savedQuiz = null; store.save(progress); quiz = null;
        showQuizIntro("reading", { replace: true, forceRender: true });
        return false;
      }
      q.passage = { setId: set.id, title: set.title, genre: set.genre, texts: set.texts };
    }
  }
  if (opts.fromRouter) renderQuizShell();
  else navigateTo({ view: "exam", mode: quiz.mode,
    benchmark: quiz.benchmark || "", q: quiz.current + 1 },
    { forceRender: true, replace: !!opts.replace });
  return true;
}
function enterExamRoute(route, opts = {}) {
  if (!EXAM_MODES[route.mode]) {
    showQuizIntro(route.subject || "math", { fromRouter: true });
    return;
  }
  const subject = EXAM_MODES[route.mode].subject;
  if (subject === "reading" && !Reading) {
    showQuizIntro("reading", { fromRouter: true });
    return;
  }
  if (quiz && quiz.active && !quiz.finished && quiz.mode === route.mode &&
      (quiz.benchmark || "") === (route.benchmark || "")) {
    quiz.current = Math.max(0, Math.min(quiz.questions.length - 1, route.q - 1));
    renderQuizShell();
    return;
  }
  const saved = normalizeSavedQuiz(progress.savedQuiz);
  if (saved && saved.mode === route.mode &&
      (saved.benchmark || "") === (route.benchmark || "")) {
    resumeQuiz({ fromRouter: true, q: route.q });
    return;
  }
  // Deep link to a test that is not saved on this device (or a
  // different test is saved): land on the chooser instead of
  // inventing a test or clobbering the saved one.
  redirectRoute({ view: "exam", subject }, opts);
}
const READING_SLOT_SIZES = { A: 10, B: 9, C: 10, D: 9 };

function startQuiz(mode = "fractions", opts = {}) {
  if (!EXAM_MODES[mode]) return;
  if (isExamActive() && !opts.confirmedLeave) {
    confirmLeaveExam().then((ok) => {
      if (ok) startQuiz(mode, { ...opts, confirmedLeave: true, confirmedDiscard: true });
    });
    return;
  }
  const saved = normalizeSavedQuiz(progress.savedQuiz);
  if (saved && !opts.confirmedDiscard) {
    confirmDialog({
      title: "Start a new test? 📝",
      message: `A saved ${EXAM_MODES[saved.mode].title} is in progress ` +
        `(question ${saved.current + 1} of ${saved.total}). Starting a new ` +
        `test will discard it.`,
      confirmLabel: "Discard & start new",
      cancelLabel: "Keep saved test",
    }).then((ok) => {
      if (ok) startQuiz(mode, { ...opts, confirmedDiscard: true });
    });
    return;
  }
  const reading = isReadingMode(mode);
  if (reading && !Reading) { showQuizIntro("reading"); return; }
  const history = (progress.examHistory || [])
    .filter((h) => h.mode === (reading ? "reading" : "full"));
  const startTheta = history.length ? history[history.length - 1].estimatedScale
    : reading ? 204 : 203;
  if (reading && mode !== "readingDrill") {
    // Passage-set adaptivity: choose the first set now; each next set
    // is chosen when the student finishes the current one.
    const readingState = Reading.createReadingState(rng, mode);
    const total = [...readingState.slotQueue]
      .reduce((sum, slot) => sum + READING_SLOT_SIZES[slot], 0);
    const first = Reading.nextReadingSet(rng, readingState, startTheta, seenTypeCounts());
    quiz = { mode, benchmark: null, slots: null, total, readingState,
      questions: first.questions,
      setBoundaries: [first.questions.length],
      answers: Array(total).fill(null), flags: Array(total).fill(false),
      adapted: new Set(), theta: startTheta, startTheta,
      current: 0, startedAt: Date.now(), pausedAt: null,
      active: true, finished: false, timerId: null };
  } else if (mode === "readingDrill") {
    const questions = Reading.generateReadingDrill(rng, opts.benchmark, seenTypeCounts());
    quiz = { mode, benchmark: opts.benchmark || null, slots: null,
      total: questions.length, questions, setBoundaries: null, readingState: null,
      answers: Array(questions.length).fill(null),
      flags: Array(questions.length).fill(false),
      adapted: new Set(), theta: startTheta, startTheta,
      current: 0, startedAt: Date.now(), pausedAt: null,
      active: true, finished: false, timerId: null };
  } else {
    const slots = examSlots(rng, mode, { seen: seenTypeCounts(), benchmark: opts.benchmark });
    quiz = { mode, benchmark: opts.benchmark || null, slots, total: slots.length,
      questions: [makeFastQuestion(rng, slots[0], difficultyForTheta(startTheta))],
      answers: Array(slots.length).fill(null),
      flags: Array(slots.length).fill(false),
      adapted: new Set(), theta: startTheta, startTheta,
      current: 0, startedAt: Date.now(), pausedAt: null,
      active: true, finished: false, timerId: null };
  }
  progress.savedQuiz = null;
  saveQuizState(); // autosaved from question 1, before any answer
  navigateTo({ view: "exam", mode: quiz.mode,
    benchmark: quiz.benchmark || "", q: 1 },
    { forceRender: true, confirmedLeave: true, replace: !!opts.replaceRoute });
}
function renderQuizShell() {
  const mode = quiz.mode;
  currentView = "exam";
  quiz.active = true;
  quiz.finished = false;
  trySubmit.warned = false;
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="quitBtn">⏸ Pause &amp; save</button>
        <h1>${EXAM_MODES[mode].icon} ${EXAM_MODES[mode].title}${quiz.benchmark ? ` — ${quiz.benchmark}` : ""}</h1>
        <span class="timer" id="timer">${timerText()}</span>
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
          <button type="button" class="btn coral" id="submitBtn" style="margin-left:auto">Finish &amp; see report 🏁</button>
        </div>
        <div id="submitWarn"></div>
      </div>
    </section>`;
  // Leaving asks first (navigateTo guard); the test is autosaved
  // either way and Back returns straight into it.
  $("#quitBtn").addEventListener("click", () =>
    subjectHome(EXAM_MODES[quiz.mode].subject));
  $("#prevBtn").addEventListener("click", () => { if (quiz.current > 0) { quiz.current--; drawQuestion(); } });
  $("#nextBtn").addEventListener("click", () => {
    const q = quiz.questions[quiz.current];
    if (isReadingMode(mode) && mode !== "readingDrill") {
      // Free movement inside a passage set; every item in the set must
      // be answered before the next set unlocks (like the real CAT).
      if (quiz.current < quiz.questions.length - 1) {
        quiz.current++; drawQuestion(); return;
      }
      if (quiz.current >= quiz.total - 1) return;
      const setStart = quiz.setBoundaries.length > 1
        ? quiz.setBoundaries[quiz.setBoundaries.length - 2] : 0;
      const missing = [];
      for (let i = setStart; i < quiz.questions.length; i++) {
        if (!isAnswered(quiz.questions[i], quiz.answers[i])) missing.push(i + 1);
      }
      if (missing.length) {
        $("#submitWarn").innerHTML = feedbackHTML("try", "✋ Finish this passage set first!",
          `On the real FAST you must answer every question about a passage before the next passage unlocks. Still to answer: question${missing.length > 1 ? "s" : ""} ${missing.join(", ")}.`);
        soundTry();
        return;
      }
      // Adaptive step between sets: the whole set steers the tier of
      // the next set (later answer changes don't re-steer).
      const setIndex = quiz.setBoundaries.length - 1;
      if (!quiz.adapted.has(setIndex)) {
        quiz.adapted.add(setIndex);
        for (let i = setStart; i < quiz.questions.length; i++) {
          quiz.theta = updateAbility(quiz.theta, quiz.questions[i],
            isCorrectAnswer(quiz.questions[i], quiz.answers[i]), i);
        }
      }
      const next = Reading.nextReadingSet(rng, quiz.readingState, quiz.theta, seenTypeCounts());
      if (next) {
        quiz.questions.push(...next.questions);
        quiz.setBoundaries.push(quiz.questions.length);
      }
      quiz.current++; drawQuestion();
      return;
    }
    if (!isAnswered(q, quiz.answers[quiz.current])) {
      $("#submitWarn").innerHTML = feedbackHTML("try", "✋ Answer first!",
        "On the real FAST you must give your best answer to move on. Flag it 🚩 if you want to come back.");
      soundTry();
      return;
    }
    // Adaptive step: the first time we leave an item, it steers the
    // difficulty of what comes next (later changes don't re-steer).
    if (!quiz.adapted.has(quiz.current)) {
      quiz.adapted.add(quiz.current);
      const pts = pointsFor(q, quiz.answers[quiz.current]);
      quiz.theta = updateAbility(quiz.theta, q,
        pts.earned >= pts.possible, quiz.current);
      if (pts.earned > 0 && pts.earned < pts.possible) {
        quiz.theta = (quiz.theta + q.difficultyScore) / 2;
      }
    }
    if (quiz.current === quiz.questions.length - 1 && quiz.current < quiz.total - 1) {
      quiz.questions.push(makeFastQuestion(rng, quiz.slots[quiz.current + 1],
        difficultyForTheta(quiz.theta)));
    }
    if (quiz.current < quiz.total - 1) { quiz.current++; drawQuestion(); }
    else saveQuizState();
  });
  $("#flagBtn").addEventListener("click", () => {
    quiz.flags[quiz.current] = !quiz.flags[quiz.current]; drawQuestion();
  });
  $("#submitBtn").addEventListener("click", trySubmit);
  drawQuestion(); // also autosaves + syncs the q= param
  startTimer();   // single owned interval; see router section
  scrollTop();
}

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

/* Passage rendering: numbered paragraphs (continuous across paired
   texts), numbered poem lines, and text features — headings,
   captions, charts, timelines, glossaries — like the real test. */
function passageHTML(passage) {
  let paraNum = 0;
  const texts = passage.texts.map((text) => {
    const blocks = text.blocks.map((block) => {
      if (typeof block === "string") {
        paraNum++;
        return `<p class="passage-para"><span class="para-num">${paraNum}</span>${escapeHTML(block)}</p>`;
      }
      if (block.h) return `<h4 class="passage-heading">${escapeHTML(block.h)}</h4>`;
      if (block.caption) return `<p class="passage-caption">📷 ${escapeHTML(block.caption)}</p>`;
      if (block.poem) return `<div class="passage-poem">${block.poem.map((line, i) =>
        `<p class="poem-line"><span class="para-num">${i + 1}</span>${escapeHTML(line)}</p>`).join("")}</div>`;
      if (block.chart) return `<div class="passage-chart"><strong>${escapeHTML(block.chart.title)}</strong>
        <table><thead><tr>${block.chart.head.map((h) => `<th>${escapeHTML(h)}</th>`).join("")}</tr></thead>
        <tbody>${block.chart.rows.map((row) =>
          `<tr>${row.map((c) => `<td>${escapeHTML(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      if (block.timeline) return `<div class="passage-timeline">${block.timeline.map(([when, what]) =>
        `<p><strong>${escapeHTML(when)}</strong> — ${escapeHTML(what)}</p>`).join("")}</div>`;
      if (block.glossary) return `<div class="passage-glossary"><strong>Glossary</strong>${
        block.glossary.map(([w, d]) => `<p><strong>${escapeHTML(w)}</strong> — ${escapeHTML(d)}</p>`).join("")}</div>`;
      return "";
    }).join("");
    return `<div class="passage-text"><h3 class="passage-title">${escapeHTML(text.title)}</h3>${blocks}</div>`;
  }).join("");
  return `<aside class="passage-card" aria-label="Passage">${texts}</aside>`;
}
function questionBodyHTML(q, answer) {
  const inner = questionBodyInner(q, answer);
  return q.passage
    ? `<div class="reading-layout">${passageHTML(q.passage)}<div class="reading-question">${inner}</div></div>`
    : inner;
}
function questionBodyInner(q, answer) {
  const head = `<p class="q-text">${promptHTML(q.prompt)}</p>${visualHTML(q.visual)}`;
  switch (q.format) {
    case "multi":
      return `${head}<div class="choices exam-choices" id="qChoices">
        ${q.choices.map((c, i) => examChoiceHTML(c, i, Array.isArray(answer) && answer.includes(i), true)).join("")}</div>
        <p class="exam-hint">${q.selectCount
          ? `Select exactly ${q.selectCount === 2 ? "two" : q.selectCount} answers. You need both correct — and no extras — for the point.`
          : "Select ALL that apply. You need every correct choice — and no extras — for the point."}</p>`;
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
      const wholes = q.model.wholes || 1;
      const bars = Array.from({ length: wholes }, (_, w) => `
        <div class="bar" role="group" aria-label="Shade the fraction model, whole ${w + 1}">
        ${Array.from({ length: q.model.d }, (_, i) => {
          const idx = w * q.model.d + i;
          return `<button type="button" class="cell${idx < shaded ? " on" : ""}" data-cell="${idx}"
            aria-label="Part ${idx + 1}"></button>`;
        }).join("")}</div>`).join("");
      return `${head}<div class="q-visual">${bars}
        <div class="bar-label"><span>0</span><span>click parts to shade</span><span>${wholes} whole${wholes > 1 ? "s" : ""}</span></div></div>`;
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
    case "hotText":
      return `${head}<div class="hot-text-row" id="qChoices">
        ${q.choices.map((c, i) => `<button type="button" class="hot-token${Array.isArray(answer) && answer.includes(i) ? " selected" : ""}" data-i="${i}" aria-pressed="${Array.isArray(answer) && answer.includes(i)}">${promptHTML(choiceText(c))}</button>`).join("")}</div>
        <p class="exam-hint">${q.selectCount === 1
          ? "Click the sentence that best answers the question."
          : "Click every correct answer."}</p>`;
    case "dropdowns":
      return `${head}<div class="dropdowns-row">${q.parts.map((part, pi) => `
        <label class="dropdown-line">${promptHTML(part.prompt)}
          <select class="exam-select" data-dropdown="${pi}" aria-label="${part.prompt.replace(/"/g, "")}">
            <option value="">Select…</option>
            ${part.choices.map((c, i) => `<option value="${i}"${Array.isArray(answer) && answer[pi] === i ? " selected" : ""}>${choiceText(c)}</option>`).join("")}
          </select></label>`).join("")}</div>`;
    case "matchingGrid":
      return `${head}<table class="match-grid-table"><tbody>${q.rows.map((r, i) => `
        <tr><td>${r.visual ? visualHTML(r.visual) : promptHTML(r.label)}</td>
        <td><select class="exam-select" data-match="${i}" aria-label="Match for row ${i + 1}">
          <option value="">Select…</option>
          ${q.columns.map((c) => `<option value="${c}"${Array.isArray(answer) && answer[i] === c ? " selected" : ""}>${c}</option>`).join("")}
        </select></td></tr>`).join("")}</tbody></table>`;
    case "modelBuild": {
      const [d, shaded] = Array.isArray(answer) ? answer : [4, 0];
      return `${head}
        <div class="model-build-controls">
          <button type="button" class="btn ghost" id="partsMinus">− parts</button>
          <strong>${d} equal parts</strong>
          <button type="button" class="btn ghost" id="partsPlus">+ parts</button>
        </div>
        <div class="q-visual"><div class="bar" role="group" aria-label="Build the fraction model">
          ${Array.from({ length: d }, (_, i) => `<button type="button" class="cell${i < shaded ? " on" : ""}" data-cell="${i}" aria-label="Part ${i + 1}"></button>`).join("")}
        </div><div class="bar-label"><span>0</span><span>click parts to shade</span><span>1 whole</span></div></div>`;
    }
    case "gridDraw": {
      const chosen = Array.isArray(answer) ? answer : [];
      const size = q.grid.size;
      return `${head}<div class="grid-draw" role="group" aria-label="Grid of points">
        ${Array.from({ length: size * size }, (_, i) => {
          const x = i % size, y = Math.floor(i / size), key = `${x},${y}`;
          return `<button type="button" class="grid-point${chosen.includes(key) ? " selected" : ""}" data-point="${key}" aria-label="Point ${x + 1}, ${y + 1}" aria-pressed="${chosen.includes(key)}">${chosen.includes(key) ? "●" : "·"}</button>`;
        }).join("")}</div>
        <p class="exam-hint">Choose exactly 4 corner points. Click a chosen point again to remove it.</p>`;
    }
    default: // mc
      return `${head}<div class="choices exam-choices" id="qChoices">
        ${q.choices.map((c, i) => examChoiceHTML(c, i, answer === i)).join("")}</div>`;
  }
}

function drawQuestion() {
  const total = quiz.total;
  const q = quiz.questions[quiz.current];
  const answered = quiz.questions.filter((qq, i) => isAnswered(qq, quiz.answers[i])).length;
  $("#qCounter").textContent = `Question ${quiz.current + 1} of ${total}` +
    (quiz.setBoundaries && isReadingMode(quiz.mode)
      ? ` · Passage set ${quiz.setBoundaries.findIndex((end) => quiz.current < end) + 1} of ${quiz.mode === "reading" ? 4 : 2}`
      : "");
  $("#progressFill").style.width = `${(answered / total) * 100}%`;
  $("#flagBtn").textContent = quiz.flags[quiz.current] ? "🚩 Flagged" : "🏳️ Flag";
  $("#flagBtn").classList.toggle("flagged", quiz.flags[quiz.current]);
  $("#qDots").innerHTML = Array.from({ length: total }, (_, i) => {
    const visited = i < quiz.questions.length;
    const qq = quiz.questions[i];
    return `<button type="button" class="q-dot${i === quiz.current ? " current" : ""}${visited && isAnswered(qq, quiz.answers[i]) ? " answered" : ""}${quiz.flags[i] ? " flagged" : ""}${visited ? "" : " locked"}"
      data-q="${i}" ${visited ? "" : "disabled"} aria-label="Question ${i + 1}${visited ? "" : ", not reached yet"}">${i + 1}</button>`;
  }).join("");
  $("#qBody").innerHTML = questionBodyHTML(q, quiz.answers[quiz.current]);
  $("#prevBtn").disabled = quiz.current === 0;
  $("#nextBtn").disabled = quiz.current === total - 1;
  $("#submitBtn").disabled = quiz.questions.length < total;
  $("#submitWarn").innerHTML = "";
  $$("#qDots .q-dot").forEach((dot) => dot.addEventListener("click", () => {
    quiz.current = +dot.dataset.q; drawQuestion();
  }));
  bindQuestionInputs(q);
  saveQuizState();
  syncExamRoute();
}

function setAnswer(value, redraw = true) {
  quiz.answers[quiz.current] = value;
  beep(620, .07);
  if (redraw) drawQuestion(); // drawQuestion autosaves
  else { // refresh dots/progress without stealing focus from an input
    saveQuizState();
    const total = quiz.total;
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
  } else if (q.format === "hotText") {
    $$("#qChoices .hot-token").forEach((btn) => btn.addEventListener("click", () => {
      const cur = new Set(Array.isArray(answer) ? answer : []);
      const i = +btn.dataset.i;
      cur.has(i) ? cur.delete(i) : cur.add(i);
      setAnswer([...cur]);
    }));
  } else if (q.format === "dropdowns") {
    $$("#qBody [data-dropdown]").forEach((sel) => sel.addEventListener("change", (e) => {
      const cur = Array.isArray(answer) ? [...answer] : Array(q.parts.length).fill(null);
      cur[+e.target.dataset.dropdown] = e.target.value === "" ? null : +e.target.value;
      setAnswer(cur);
    }));
  } else if (q.format === "matchingGrid") {
    $$("#qBody [data-match]").forEach((sel) => sel.addEventListener("change", (e) => {
      const cur = Array.isArray(answer) ? [...answer] : Array(q.rows.length).fill(null);
      cur[+e.target.dataset.match] = e.target.value || null;
      setAnswer(cur);
    }));
  } else if (q.format === "modelBuild") {
    const [d, shaded] = Array.isArray(answer) ? answer : [4, 0];
    const setParts = (nd) => setAnswer([Math.max(2, Math.min(12, nd)), Math.min(shaded, Math.max(2, Math.min(12, nd)))]);
    const minus = $("#partsMinus"), plus = $("#partsPlus");
    if (minus) minus.addEventListener("click", () => setParts(d - 1));
    if (plus) plus.addEventListener("click", () => setParts(d + 1));
    $$("#qBody [data-cell]").forEach((cell) => cell.addEventListener("click", () => {
      const i = +cell.dataset.cell;
      setAnswer([d, shaded === i + 1 ? i : i + 1]);
    }));
  } else if (q.format === "gridDraw") {
    $$("#qBody [data-point]").forEach((btn) => btn.addEventListener("click", () => {
      const cur = Array.isArray(answer) ? [...answer] : [];
      const key = btn.dataset.point;
      const idx = cur.indexOf(key);
      if (idx >= 0) cur.splice(idx, 1);
      else if (cur.length < 4) cur.push(key);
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

/* ----- FAST-style practice report -----
   Modeled on the structure of Florida's Individual Student Report
   (scale score + level bands, category performance with a dot and
   likely range, progress over time, item-by-item benchmark table),
   but clearly labeled a practice estimate: scores come from this app's
   simple adaptive model, not from FLDOE or Cambium. */
const CATEGORY_ORDER = [
  "Number Sense and Additive Reasoning",
  "Number Sense and Multiplicative Reasoning",
  "Fractional Reasoning",
  "Geometric Reasoning, Measurement, and Data Analysis and Probability",
];
const CATEGORY_CODES = {
  "Number Sense and Additive Reasoning": "NSAR",
  "Number Sense and Multiplicative Reasoning": "NSMR",
  "Fractional Reasoning": "FR",
  "Geometric Reasoning, Measurement, and Data Analysis and Probability": "GRMDP",
};
const BENCHMARK_TEXT = {
  "MA.3.NSO.1.1": "Read and write numbers from 0 to 10,000 using standard form, expanded form and word form.",
  "MA.3.NSO.1.2": "Compose and decompose four-digit numbers in multiple ways using thousands, hundreds, tens and ones.",
  "MA.3.NSO.1.3": "Plot, order and compare whole numbers up to 10,000.",
  "MA.3.NSO.1.4": "Round whole numbers from 0 to 1,000 to the nearest 10 or 100.",
  "MA.3.NSO.2.1": "Add and subtract multi-digit whole numbers including using a standard algorithm with procedural fluency.",
  "MA.3.NSO.2.3": "Multiply a one-digit whole number by a multiple of 10, up to 90, or a multiple of 100, up to 900.",
  "MA.3.NSO.2.4": "Multiply two whole numbers from 0 to 12 and divide using related facts with procedural reliability.",
  "MA.3.AR.1.1": "Apply the distributive property and properties of multiplication to find products.",
  "MA.3.AR.1.2": "Solve one- and two-step real-world problems involving any of four operations with whole numbers.",
  "MA.3.AR.2.1": "Restate a division problem as a missing-factor problem.",
  "MA.3.AR.2.2": "Determine and explain whether an equation involving multiplication or division is true or false.",
  "MA.3.AR.2.3": "Determine the unknown whole number in a multiplication or division equation.",
  "MA.3.AR.3.1": "Determine and explain whether a whole number from 1 to 1,000 is even or odd.",
  "MA.3.AR.3.2": "Determine whether a whole number from 1 to 144 is a multiple of a given one-digit number.",
  "MA.3.AR.3.3": "Identify, create and extend numerical patterns.",
  "MA.3.FR.1.1": "Represent and interpret unit fractions 1/n as one part when a whole is partitioned into n equal parts.",
  "MA.3.FR.1.2": "Represent and interpret fractions, including fractions greater than one, as m copies of the unit fraction 1/n.",
  "MA.3.FR.1.3": "Read and write fractions, including fractions greater than one, using standard form, numeral-word form and word form.",
  "MA.3.FR.2.1": "Plot, order and compare fractional numbers with the same numerator or the same denominator.",
  "MA.3.FR.2.2": "Identify equivalent fractions and explain why they are equivalent.",
  "MA.3.GR.1.1": "Describe and draw points, lines, line segments, rays, and intersecting, perpendicular and parallel lines.",
  "MA.3.GR.1.2": "Identify and draw quadrilaterals based on their defining attributes.",
  "MA.3.GR.1.3": "Draw lines of symmetry and identify line-symmetric figures.",
  "MA.3.GR.2.1": "Find areas of rectangles by counting unit squares.",
  "MA.3.GR.2.2": "Find the area of a rectangle using a visual model and a multiplication formula.",
  "MA.3.GR.2.3": "Solve problems involving the perimeter and area of rectangles.",
  "MA.3.GR.2.4": "Solve problems involving the perimeter and area of composite figures made of rectangles.",
  "MA.3.NSO.2.2": "Explore multiplication and related division facts using equal groups, arrays, area models and equations.",
  "MA.3.DP.1.1": "Collect and represent data using tables, scaled pictographs, scaled bar graphs and line plots.",
  "MA.3.M.1.1": "Select and use appropriate tools to measure length, liquid volume and temperature.",
  "MA.3.M.1.2": "Solve real-world problems involving lengths, masses, weights, temperatures or liquid volumes.",
  "MA.3.M.2.1": "Tell and write time to the nearest minute using a.m. and p.m.",
  "MA.3.M.2.2": "Solve one- and two-step real-world problems involving elapsed time.",
  "MA.3.DP.1.2": "Interpret data in tables, pictographs, circle graphs, bar graphs and line plots by solving one- and two-step problems.",
};
const CATEGORY_INFO = {
  "Number Sense and Additive Reasoning": {
    mean: "Place value to 10,000, composing and decomposing numbers, comparing and rounding, multi-digit addition and subtraction, and number patterns.",
    next: "Decompose numbers in several ways, plot numbers on scaled number lines (50s, 100s, 1,000s), and explain two-step word problems out loud.",
  },
  "Number Sense and Multiplicative Reasoning": {
    mean: "Multiplication and division facts to 12, multiplying by multiples of 10 and 100, properties of multiplication, true/false equations, unknowns, and area as an array.",
    next: "Build automaticity with facts to 12 × 12, hunt for errors in worked problems, and solve two-step problems where the first answer is not the final answer.",
  },
  "Fractional Reasoning": {
    mean: "Unit fractions, fractions as sums of unit fractions (including greater than one), word forms, plotting/ordering/comparing with the same numerator or denominator, and equivalent fractions with models.",
    next: "Use measuring cups and food sections, explain same-numerator comparisons, add unit fractions past one whole, and order fractions on a number line.",
  },
  "Geometric Reasoning, Measurement, and Data Analysis and Probability": {
    mean: "Lines and quadrilaterals, symmetry, perimeter and area including composite figures, measurement tools, telling time and elapsed time, and reading graphs.",
    next: "Find area and perimeter of real objects, work out elapsed time across the hour, fold paper to find symmetry, and complete graphs with missing data.",
  },
};
const LEVEL_INFO = [
  { level: 5, min: 225, name: "Exemplary", text: "Exemplary success with the challenging content. Highly likely to excel in the next grade." },
  { level: 4, min: 209, name: "Proficient", text: "Proficient success with the challenging content. Likely to excel in the next grade." },
  { level: 3, min: 198, name: "On Grade Level", text: "On-grade-level success with the challenging content. May need additional support to excel in the next grade." },
  { level: 2, min: 183, name: "Below Grade Level", text: "Below-grade-level skills; not yet demonstrating on-grade-level success. Likely to need substantial support." },
  { level: 1, min: 140, name: "Well Below Grade Level", text: "Well-below-grade-level skills; not yet demonstrating on-grade-level success. Likely to need substantial support." },
];
const READING_LEVEL_INFO = [
  { level: 5, min: 225, name: "Exemplary", text: "Exemplary success with the challenging content. Highly likely to excel in the next grade." },
  { level: 4, min: 213, name: "Proficient", text: "Proficient success with the challenging content. Likely to excel in the next grade." },
  { level: 3, min: 201, name: "On Grade Level", text: "On-grade-level success with the challenging content. May need additional support to excel in the next grade." },
  { level: 2, min: 186, name: "Below Grade Level", text: "Below-grade-level skills; not yet demonstrating on-grade-level success. Likely to need substantial support." },
  { level: 1, min: 140, name: "Well Below Grade Level", text: "Well-below-grade-level skills; not yet demonstrating on-grade-level success. Likely to need substantial support." },
];
const READING_CATEGORY_INFO = {
  "Reading Prose and Poetry": {
    mean: "How characters develop, theme and how it develops, different characters' perspectives, and types of poems (free verse, rhymed verse, haiku, limerick).",
    next: "Read and discuss a variety of stories and poems: how characters' thoughts and actions connect to events, what the theme is and which details develop it, and how each character sees what is happening.",
  },
  "Reading Informational Text": {
    mean: "Text features and structures (chronology, comparison, cause/effect), central idea and supporting details, author's purpose, and author's claim and evidence.",
    next: "Read articles together: name the text structure, find the central idea and the details that support it, and ask what the author claims and what evidence is given.",
  },
  "Reading Across Genres & Vocabulary": {
    mean: "Figurative language (metaphor, personification, hyperbole), summarizing, comparing how two authors present the same topic, roots and affixes, and context clues.",
    next: "Compare two texts on the same topic, summarize in a few sentences, explain figurative phrases, and break unknown words into roots, prefixes, and suffixes.",
  },
};
function subjectReport(subject) {
  if (subject === "reading") return {
    categories: Reading.READING_CATEGORIES, codes: Reading.READING_CATEGORY_CODES,
    benchmarkText: Reading.READING_BENCHMARK_TEXT, categoryInfo: READING_CATEGORY_INFO,
    levelInfo: READING_LEVEL_INFO, levelFor: Reading.readingLevelForScore,
    percentileFor: Reading.readingPercentileForScore,
    title: "Grade 3 FAST ELA Reading — Practice",
    comparisonLabel: "Florida PM2 2026–27 average (mid-year reference, not a PM3 average)",
    comparisonValue: 195, aboveAt: 213, atNearAt: 201,
    benchmarkKey: (cat, bench) => `${Reading.READING_CATEGORY_CODES[cat]}|${bench}`,
    estimateModes: ["reading"],
  };
  return {
    categories: CATEGORY_ORDER, codes: CATEGORY_CODES, benchmarkText: BENCHMARK_TEXT,
    categoryInfo: CATEGORY_INFO, levelInfo: LEVEL_INFO, levelFor: levelForScore,
    percentileFor: percentileForScore,
    title: "Grade 3 FAST Mathematics — Practice",
    comparisonLabel: "Florida PM2 2026–27 average (mid-year reference, not a PM3 average)",
    comparisonValue: 190, aboveAt: 209, atNearAt: 198,
    benchmarkKey: (cat, bench) => `${CATEGORY_CODES[cat]}|${bench.split(".").slice(0, 3).join(".")}|${bench}`,
    estimateModes: ["full"],
  };
}
const escapeHTML = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;")
  .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function categoryEstimate(responses, overall, cfg = subjectReport("math")) {
  let theta = overall;
  responses.forEach((r, i) => { theta = updateAbility(theta, r, r.correct, i); });
  const n = responses.length;
  const estimate = Math.round((theta * n + overall * 4) / (n + 4)); // shrink toward overall
  const range = Math.max(8, Math.round(26 / Math.sqrt(n)));
  const classification = estimate >= cfg.aboveAt ? "Above the Standard"
    : estimate >= cfg.atNearAt ? "At/Near the Standard" : "Below the Standard";
  return { estimate, range, classification,
    right: responses.filter((r) => r.correct).length, total: n };
}

function reportHTML({ score, total, seconds, estimatedScale, estimateSd, history }) {
  const cfg = subjectReport(EXAM_MODES[quiz.mode].subject);
  const level = cfg.levelFor(estimatedScale);
  const percentile = cfg.percentileFor(estimatedScale);
  const name = escapeHTML(progress.studentName || "Student");
  const date = new Date().toLocaleDateString("en-US");
  const responses = quiz.questions.map((q, i) => ({
    ...q, correct: isCorrectAnswer(q, quiz.answers[i]), index: i,
  }));
  const categories = cfg.categories
    .map((cat) => [cat, responses.filter((r) => r.category === cat)])
    .filter(([, rs]) => rs.length)
    .map(([cat, rs]) => [cat, categoryEstimate(rs, estimatedScale, cfg)]);
  const previous = history.slice(0, -1).filter((h) => h.mode === quiz.mode);
  const prevAvg = previous.length
    ? Math.round(previous.reduce((s, h) => s + h.estimatedScale, 0) / previous.length) : null;
  const scalePct = (v) => ((Math.max(140, Math.min(260, v)) - 140) / 120) * 100;
  const modeHistory = history.filter((h) => h.mode === quiz.mode);
  const chartPoints = modeHistory.map((h, i) => {
    const x = modeHistory.length === 1 ? 300 : 50 + (i / (modeHistory.length - 1)) * 500;
    const y = 200 - scalePct(h.estimatedScale) * 1.7;
    return { x, y, h };
  });
  const itemTables = cfg.categories.map((cat, ci) => {
    const rows = responses.filter((r) => r.category === cat);
    if (!rows.length) return "";
    return `<table class="report-table item-table">
      <thead><tr><th colspan="4" class="cat-head">${ci + 1}. ${cat}</th></tr>
      <tr><th>Question #</th><th>Benchmark Key</th><th>Benchmark</th><th>Points Earned/Points Possible</th></tr></thead>
      <tbody>${rows.map((r) => `<tr>
        <td>${r.index + 1}</td>
        <td>${cfg.benchmarkKey(cat, r.benchmark)}</td>
        <td class="bench-text">${cfg.benchmarkText[r.benchmark] || r.skill}</td>
        <td>${pointsFor(r, quiz.answers[r.index]).earned}/${pointsFor(r, quiz.answers[r.index]).possible}</td></tr>`).join("")}</tbody></table>`;
  }).join("");
  return `
  <div class="practice-report" id="practiceReport">
    <div class="report-head">
      <div><strong>Fraction Adventure</strong> | Practice Reporting</div>
      <div><strong>Individual Student Practice Report</strong></div>
    </div>
    <div class="report-meta">
      <div><strong>${name}</strong><br>Enrolled Grade: 3 | Date Taken: ${date}<br>
        Test: ${EXAM_MODES[quiz.mode].title} (adaptive practice)</div>
      <div class="report-meta-right">${cfg.title}<br>
        Time: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} ·
        Raw score: ${score}/${total}</div>
    </div>
    <div class="report-score-line">
      ${cfg.estimateModes.includes(quiz.mode)
        ? `Estimated Scale Score: <strong>${estimatedScale}</strong> <span>(likely range ${estimatedScale - Math.round(estimateSd || 8)}–${estimatedScale + Math.round(estimateSd || 8)})</span>
      <span>Achievement Level: <strong>Level ${level}</strong></span>
      <span>Estimated Percentile Rank: <strong>${percentile}</strong></span>`
        : `<strong>Practice score</strong> — this ${quiz.mode.endsWith("Drill") || quiz.mode === "drill" ? "drill" : "shorter practice"} does not estimate a FAST scale score or level.`}
    </div>
    <p class="report-disclaimer">Practice estimate from this app's adaptive model — not an official
      FAST score and not produced by the Florida Department of Education or Cambium Assessment.
      Use it to track growth and choose what to practice next.</p>
    <h3>How Did Your Student Do on the Test?</h3>
    <div class="level-chart">
      <div class="level-score-box">Estimated<br>Scale Score<br><strong>${estimatedScale}</strong></div>
      <div class="level-bands">
        ${cfg.levelInfo.map((info) => {
          const top = info.level === 5 ? 260 : cfg.levelInfo[info.level - 1].min;
          const height = ((top - info.min) / 120) * 100;
          return `<div class="level-band level-${info.level}${info.level === level ? " current" : ""}"
            style="flex:1 0 auto">
            <span class="level-range">${info.level === level ? '<span class="level-marker-inline">▶</span>' : ""}${info.min}</span>
            <span class="level-text"><strong>Level ${info.level} ${info.name}:</strong> ${info.text}</span>
          </div>`;
        }).join("")}
      </div>
    </div>
    <h3>How Does Your Student's Score Compare?</h3>
    <table class="report-table">
      <thead><tr><th>Comparison Level</th><th>Average Scale Score</th></tr></thead>
      <tbody>
        <tr><td>${cfg.comparisonLabel}</td><td>${cfg.comparisonValue}</td></tr>
        ${prevAvg !== null ? `<tr><td>Previous practice attempts (average)</td><td>${prevAvg}</td></tr>` : ""}
        <tr><td><strong>This practice test (estimated)</strong></td><td><strong>${estimatedScale}</strong></td></tr>
      </tbody>
    </table>
    <h3>How Did Your Student Perform on Different Areas of the Test?</h3>
    <p class="report-note">The black dot shows estimated performance in each reporting category.
      The line shows the likely range if the test were taken again.</p>
    <table class="report-table category-table">
      <thead><tr><th>Category</th><th>Achievement</th><th>Achievement Level</th>
        <th>Achievement Level Description</th></tr></thead>
      <tbody>${categories.map(([cat, est]) => `
        <tr>
          <td class="cat-name">${cfg.categories.indexOf(cat) + 1}. ${cat}<br>
            <small>${est.right}/${est.total} correct</small></td>
          <td><div class="cat-scale">
              <span class="cat-range" style="left:${scalePct(est.estimate - est.range)}%;width:${scalePct(est.estimate + est.range) - scalePct(est.estimate - est.range)}%"></span>
              <span class="cat-dot" style="left:${scalePct(est.estimate)}%"></span>
              <span class="cat-threshold" style="left:${scalePct(cfg.atNearAt)}%"></span>
            </div>
            <div class="cat-scale-labels"><span>Below the Standard</span><span>Above the Standard</span></div></td>
          <td>${est.classification}</td>
          <td class="bench-text"><strong>What these results mean:</strong> ${cfg.categoryInfo[cat].mean}<br>
            <strong>Next steps:</strong> ${cfg.categoryInfo[cat].next}</td>
        </tr>`).join("")}</tbody>
    </table>
    <h3>Your Student's Progress</h3>
    <svg class="history-chart" viewBox="0 0 600 230" role="img" aria-label="Practice score history">
      ${cfg.levelInfo.map((info) => {
        const top = info.level === 5 ? 260 : cfg.levelInfo[info.level - 1].min;
        const y1 = 200 - scalePct(top) * 1.7, y2 = 200 - scalePct(info.min) * 1.7;
        return `<rect x="40" y="${y1}" width="530" height="${Math.max(1, y2 - y1)}" class="band-rect level-${info.level}"/>
          <text x="575" y="${(y1 + y2) / 2 + 4}" class="band-label">L${info.level}</text>`;
      }).join("")}
      ${chartPoints.length > 1
        ? `<polyline points="${chartPoints.map((p) => `${p.x},${p.y}`).join(" ")}" class="history-line"/>` : ""}
      ${chartPoints.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="6" class="history-dot"/>
        <text x="${p.x}" y="${p.y - 12}" text-anchor="middle" class="history-value">${p.h.estimatedScale}</text>`).join("")}
    </svg>
    <table class="report-table">
      <thead><tr><th>Date</th><th>Test</th><th>Raw Score</th><th>Estimated Scale Score</th><th>Achievement Level</th></tr></thead>
      <tbody>${modeHistory.map((h) => `<tr>
        <td>${new Date(h.date).toLocaleDateString("en-US")}</td>
        <td>${EXAM_MODES[h.mode].title}</td><td>${h.score}/${h.total}</td>
        <td>${h.estimatedScale}</td><td>Level ${h.level}</td></tr>`).join("")}</tbody>
    </table>
    <h3>How Did Your Student Perform on Each Test Question?</h3>
    ${itemTables}
    <p class="report-footer">Generated ${date} · Fraction Adventure practice report ·
      Estimated scores are for practice tracking only.</p>
  </div>`;
}

/* Last finished test, kept separately from progress so results are
   a real deep-linkable view: Back/Forward and refresh re-render the
   report from this snapshot without re-awarding stars or history. */
let lastResultSnapshot = null;
function loadLastResult() {
  if (lastResultSnapshot) return lastResultSnapshot;
  try {
    const parsed = JSON.parse(localStorage.getItem("fractionAdventure.lastResult.v1"));
    if (parsed && EXAM_MODES[parsed.mode] && Array.isArray(parsed.questions) &&
        Array.isArray(parsed.answers)) lastResultSnapshot = parsed;
  } catch { /* no snapshot */ }
  return lastResultSnapshot;
}
function saveLastResult(snapshot) {
  lastResultSnapshot = snapshot;
  try {
    localStorage.setItem("fractionAdventure.lastResult.v1", JSON.stringify(snapshot));
  } catch { /* quota/private mode: in-memory copy still serves Back/Forward */ }
}
function enterResultsRoute(route, opts = {}) {
  const snapshot = loadLastResult();
  if (snapshot && (!route.mode || route.mode === snapshot.mode) &&
      (snapshot.benchmark || "") === (route.benchmark || "")) {
    if (!route.mode) {
      writeHistory({ view: "results", mode: snapshot.mode,
        benchmark: snapshot.benchmark || "" }, true);
    }
    renderResults(snapshot);
    return;
  }
  const subject = EXAM_MODES[route.mode] ? EXAM_MODES[route.mode].subject : "math";
  redirectRoute({ view: "exam", subject }, opts);
}

function finishQuiz() {
  if (!quiz || quiz.finished) return;
  stopTimer();
  quiz.finished = true;
  quiz.active = false;
  const seconds = elapsedSeconds();
  const total = quiz.total;
  const itemPoints = quiz.questions.map((q, i) => pointsFor(q, quiz.answers[i]));
  const score = itemPoints.reduce((sum, p) => sum + p.earned, 0);
  const possible = itemPoints.reduce((sum, p) => sum + p.possible, 0);
  const correctCount = quiz.questions.filter((q, i) => isCorrectAnswer(q, quiz.answers[i])).length;
  const perfect = correctCount === total && quiz.questions.length === total;
  // Multi-part items contribute one response per point, so partial
  // credit carries information instead of reading as total failure.
  const responses = quiz.questions.flatMap((q, i) => {
    const pts = itemPoints[i];
    return Array.from({ length: pts.possible }, (_, k) => ({
      difficultyScore: q.difficultyScore, correct: k < pts.earned,
    }));
  });
  const estimate = estimateWithUncertainty(responses, quiz.startTheta);
  const estimatedScale = estimate.score;
  const subject = EXAM_MODES[quiz.mode].subject;
  const cfg = subjectReport(subject);
  const level = cfg.levelFor(estimatedScale);
  const showsEstimate = cfg.estimateModes.includes(quiz.mode);
  progress.savedQuiz = null;
  progress.itemHistory = [...(progress.itemHistory || []),
    ...quiz.questions.map((q, i) => ({
      date: new Date().toISOString(), mode: quiz.mode, subject, type: q.type,
      benchmark: q.benchmark, category: q.category,
      correct: isCorrectAnswer(q, quiz.answers[i]),
      points: itemPoints[i].earned, possible: itemPoints[i].possible,
      difficulty: q.difficulty,
    }))].slice(-2000);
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
  progress.examHistory = [...(progress.examHistory || []), {
    date: new Date().toISOString(), mode: quiz.mode, score, total: possible,
    estimatedScale, estimateSd: estimate.sd, level, seconds,
  }].slice(-30);
  store.save(progress);
  awardStars(score + (perfect ? 10 : 0));
  if (perfect) { confetti(220); soundGood(); setTimeout(() => confetti(140), 700); }
  else if (score / possible >= 0.7) { confetti(140); soundGood(); }
  saveLastResult({
    version: 1, mode: quiz.mode, benchmark: quiz.benchmark || null,
    total, questions: stripPassages(quiz.questions),
    answers: quiz.answers, flags: quiz.flags,
    score, possible, correctCount, perfect,
    estimatedScale, estimateSd: estimate.sd, level, showsEstimate,
    seconds, history: progress.examHistory, finishedAt: Date.now(),
  });
  // Replace (not push) the exam entry: Back from results goes to
  // wherever the test was started from, Forward returns here.
  navigateTo({ view: "results", mode: quiz.mode,
    benchmark: quiz.benchmark || "" },
    { replace: true, forceRender: true, confirmedLeave: true });
}
function renderResults(snapshot) {
  currentView = "results";
  const { score, possible, perfect, level, showsEstimate, seconds,
    estimatedScale, estimateSd } = snapshot;
  const subject = EXAM_MODES[snapshot.mode].subject;
  quiz = { mode: snapshot.mode, benchmark: snapshot.benchmark || null,
    total: snapshot.total,
    questions: snapshot.questions.map((q) => {
      if (!q.passage || q.passage.texts || !Reading) return { ...q };
      const set = Reading.READING_SETS.find((x) => x.id === q.passage.setId);
      return set ? { ...q, passage: { setId: set.id, title: set.title,
        genre: set.genre, texts: set.texts } } : { ...q };
    }),
    answers: snapshot.answers, flags: snapshot.flags || [],
    current: 0, startedAt: Date.now() - seconds * 1000, pausedAt: null,
    active: false, finished: true, timerId: null,
    theta: estimatedScale, startTheta: estimatedScale,
    adapted: new Set(), slots: null, readingState: null, setBoundaries: null };
  const stars = score / possible >= 0.9 ? "⭐⭐⭐" : score / possible >= 0.7 ? "⭐⭐" : score / possible >= 0.45 ? "⭐" : "🌱";
  const cheer = perfect ? "PERFECT SCORE! Every single question! You unlocked the mystery gift! 🎁👑"
    : !showsEstimate ? "Good practice! Check the review below for what to work on next 💪"
    : level >= 5 ? `Estimated Level 5 — exemplary territory on the hardest questions this practice can serve. Keep proving it on new question sets 🎉`
    : level >= 4 ? `Estimated Level ${level} — proficient territory! The adaptive test kept pushing harder and you kept up 🎉`
    : level === 3 ? "Estimated Level 3 — on grade level. Check the report below for what to practice next 💪"
    : "Good effort! The report below shows exactly which areas to strengthen 🌱";
  const missedSkills = [...new Set(quiz.questions
    .filter((q, i) => !isCorrectAnswer(q, quiz.answers[i]) && SKILL_TO_LESSON[q.skill] !== undefined)
    .map((q) => q.skill))];
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head no-print">
        <button type="button" class="back-btn" id="backBtn">🗺️ Map</button>
        <h1>${EXAM_MODES[quiz.mode].icon} ${EXAM_MODES[quiz.mode].title} — Results</h1>
      </div>
      <div class="card no-print">
        <div class="score-hero">
          <span class="trophy">${perfect ? "👑" : level >= 4 ? "🏆" : level === 3 ? "🎖️" : "🌱"}</span>
          <div class="score-stars">${stars}</div>
          <h2>${score} out of ${possible} points</h2>
          <p class="big-text">${cheer}</p>
          ${perfect ? giftHTML("giftResults") : ""}
          <p>⏱ Time: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} ·
             Best raw score: ${bestForMode(quiz.mode)} ·
             ${showsEstimate ? `Estimated scale score: <strong>${estimatedScale}</strong> ± ${Math.round(estimateSd || 8)} (Level ${level})` : "Practice score — no FAST level estimated from this mode"}</p>
        </div>
        ${(() => { const missedBench = [...new Set(quiz.questions
            .filter((q, i) => !isCorrectAnswer(q, quiz.answers[i])).map((q) => q.benchmark))];
          return missedBench.length ? `<p class="big-text" style="text-align:center">Drill a missed benchmark:
            ${missedBench.map((b) => `<button type="button" class="chip" data-drill="${b}">🎯 ${b}</button>`).join(" ")}</p>` : ""; })()}
        ${missedSkills.length ? `<p class="big-text" style="text-align:center">Want to get stronger? Replay:
          ${missedSkills.map((s) => `<button type="button" class="chip" data-practice="${SKILL_TO_LESSON[s]}">${LESSONS[SKILL_TO_LESSON[s]].icon} ${s}</button>`).join(" ")}</p>` : ""}
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="btn grape" id="againBtn">New test, new questions 🎲</button>
          <button type="button" class="btn" id="printBtn">🖨️ Print report</button>
          <button type="button" class="btn ghost" id="modesBtn">Choose a test 📝</button>
          <button type="button" class="btn ghost" id="mapBtn">Back to map 🗺️</button>
        </div>
      </div>
      <div class="card report-card">
        ${reportHTML({ score, total: possible, seconds, estimatedScale, estimateSd: snapshot.estimateSd, history: snapshot.history || progress.examHistory })}
      </div>
      <div class="card no-print">
        <h2>🔍 Review every question</h2>
        ${quiz.questions.map((q, i) => {
          const ok = isCorrectAnswer(q, quiz.answers[i]);
          const fb = answerFeedback(q, quiz.answers[i]);
          const partialNote = fb.status === "partial"
            ? `<br><strong>Partly right:</strong> you found ${fb.found} of ${fb.needed} correct ${q.format === "multi" ? "choices" : "parts"}.` +
              (fb.missed.length ? ` Missed: <strong>${fb.missed.map(promptHTML).join(", ")}</strong>.` : "") +
              (fb.extra.length ? ` Extra (not correct): <strong>${fb.extra.map(promptHTML).join(", ")}</strong>.` : "") +
              (q.format === "multi" ? " Select-all questions need every correct choice for the point." : "")
            : "";
          return `<div class="review-item ${ok ? "ok" : fb.status === "partial" ? "partial" : "miss"}">
            <div class="r-q">${ok ? "✅" : fb.status === "partial" ? "🟡" : "❌"} ${i + 1}. ${promptHTML(q.prompt)}
              <span class="benchmark-tag">${q.benchmark} · ${q.category}</span></div>
            ${q.format === "twoPart" ? q.parts.map((p) => `<p class="r-part">${promptHTML(p.prompt)}</p>`).join("") : ""}
            ${q.passage ? `<details class="review-passage"><summary>📖 Passage: ${escapeHTML(q.passage.title)}</summary>${passageHTML(q.passage)}</details>` : ""}
            ${visualHTML(q.visual)}
            <div class="r-why">Your answer: <strong>${promptHTML(studentAnswerText(q, quiz.answers[i]))}</strong>${ok ? "" : ` · Correct answer: <strong>${promptHTML(correctAnswerText(q))}</strong>`}${partialNote}<br>${promptHTML(q.why)}</div>
          </div>`;
        }).join("")}
      </div>
    </section>`;
  $("#backBtn").addEventListener("click", () => subject === "reading" ? showReadingHome() : showMap());
  $("#mapBtn").addEventListener("click", () => subject === "reading" ? showReadingHome() : showMap());
  $("#modesBtn").addEventListener("click", () => showQuizIntro(subject));
  $("#againBtn").addEventListener("click", () => startQuiz(quiz.mode, { benchmark: quiz.benchmark }));
  $("#printBtn").addEventListener("click", () => window.print());
  const giftBtn = $("#giftResults");
  if (giftBtn) giftBtn.addEventListener("click", () => { confetti(160); soundGood(); });
  $$("[data-practice]").forEach((b) => b.addEventListener("click", () => showLesson(+b.dataset.practice)));
  $$("[data-drill]").forEach((b) => b.addEventListener("click", () =>
    startQuiz(subjectOfBenchmark(b.dataset.drill) === "reading" ? "readingDrill" : "drill",
      { benchmark: b.dataset.drill })));
  scrollTop();
}

$("#brandBtn").addEventListener("click", () => showStart());
app.addEventListener("click", navClick);
initRouter();
}
