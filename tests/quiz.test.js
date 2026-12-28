"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeRng, generateQuiz, generateFullMock, makeQuestion, fractionChoices,
  sameValue, QUIZ_PLAN, FAST_DENOMS, isAnswered, isCorrectAnswer,
  examSlots, makeFastQuestion, difficultyForTheta, updateAbility,
  estimateScaleScore, estimateWithUncertainty, pointsFor, visualHTML, TYPE_BENCHMARK,
  ALL_EXAM_TYPES, levelForScore, percentileForScore, answerFeedback } = require("../app.js");

const valueOf = (c) => (Array.isArray(c) ? c[0] / c[1] : c);

/* Build the correct answer for any FAST item format, from its answer key. */
function correctAnswer(q) {
  switch (q.format) {
    case "multi": case "order": return [...q.answerIndices];
    case "entry": return q.entry.kind === "fraction" ? q.entry.answer.map(String) : String(q.entry.answer);
    case "model": return q.model.answer;
    case "plot": return q.plot.answer;
    case "matching": return q.rows.map((r) => r.answer);
    case "matchingGrid": return q.rows.map((r) => r.answer);
    case "twoPart": case "dropdowns": return q.parts.map((part) => part.answerIndex);
    case "hotText": return [...q.answerIndices];
    case "modelBuild": return [q.model.target[1], q.model.target[0]];
    case "gridDraw": return ["0,0", "3,0", "0,2", "3,2"];
    default: return q.answerIndex;
  }
}

test("fractions practice: 15 items, benchmark mix matches the FAST blueprint slice", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const quiz = generateQuiz(makeRng(seed));
    assert.equal(quiz.length, 15);
    const bench = {};
    quiz.forEach((q) => { bench[q.benchmark] = (bench[q.benchmark] || 0) + 1; });
    assert.deepEqual(bench, {
      "MA.3.FR.1.1": 3, "MA.3.FR.1.2": 4, "MA.3.FR.1.3": 2,
      "MA.3.FR.2.1": 4, "MA.3.FR.2.2": 2,
    });
    assert.ok(quiz.every((q) => q.category === "Fractional Reasoning"));
  }
});

test("exam uses authentic FAST item formats across attempts", () => {
  const formats = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    for (const q of [...generateQuiz(makeRng(seed)), ...generateFullMock(makeRng(seed))]) {
      formats.add(q.format);
    }
  }
  for (const f of ["mc", "multi", "dropdown", "dropdowns", "entry", "model",
    "modelBuild", "plot", "order", "matching", "matchingGrid", "twoPart",
    "hotText", "gridDraw"]) {
    assert.ok(formats.has(f), `format ${f} present`);
  }
});

test("every exam item has a valid, checkable answer key", () => {
  for (let seed = 1; seed <= 300; seed++) {
    for (const q of [...generateQuiz(makeRng(seed)), ...generateFullMock(makeRng(seed))]) {
      assert.ok(q.prompt.length > 5 && q.why.length > 10, `${q.type} prompt + explanation`);
      assert.ok(q.skill && q.benchmark && q.category, `${q.type} tagged`);
      const correct = correctAnswer(q);
      assert.ok(isAnswered(q, correct), `${q.type} correct answer counts as answered`);
      assert.ok(isCorrectAnswer(q, correct), `${q.type} answer key scores correct`);
      assert.ok(!isCorrectAnswer(q, null), `${q.type} blank is not correct`);
      if (q.choices) {
        const values = q.choices.map((c) => JSON.stringify(c));
        assert.equal(new Set(values).size, values.length, `${q.type} distinct choices`);
      }
      if (q.format === "mc") assert.equal(q.choices.length, 4, `${q.type} A-D choices`);
    }
  }
});

test("fractions practice stays inside Grade 3 benchmark limits", () => {
  const denomOf = (c) => (Array.isArray(c) ? c[1] : null);
  for (let seed = 1; seed <= 300; seed++) {
    for (const q of generateQuiz(makeRng(seed))) {
      const denoms = [
        ...(q.choices || []).map(denomOf),
        q.model && q.model.d, q.plot && q.plot.d,
        q.entry && q.entry.kind === "fraction" ? q.entry.answer[1] : null,
        q.meta && (q.meta.d || q.meta.d1), q.meta && q.meta.d2,
        q.meta && q.meta.base && q.meta.base[1],
        q.meta && q.meta.correct && q.meta.correct[1],
      ].filter((d) => d !== null && d !== undefined);
      for (const d of denoms) {
        assert.ok(FAST_DENOMS.includes(d), `${q.type} denominator ${d} within 2,3,4,5,6,8,10,12`);
      }
      if (q.type.startsWith("equivalent")) {
        for (const c of q.choices || []) {
          if (Array.isArray(c)) assert.ok(c[0] <= c[1], "equivalence items stay <= 1 (MA.3.FR.2.2)");
        }
      }
      if (q.type === "compareSameNumerator" && q.meta.d1) assert.ok(q.meta.d1 !== q.meta.d2);
      if (q.type === "equivalentMulti") assert.equal(q.answerIndices.length, 2, "select exactly two");
    }
  }
});

test("full PM3 mock: 36 items, 9 per reporting category", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const mock = generateFullMock(makeRng(seed));
    assert.equal(mock.length, 36);
    const cat = {};
    mock.forEach((q) => { cat[q.category] = (cat[q.category] || 0) + 1; });
    assert.deepEqual(Object.values(cat).sort(), [9, 9, 9, 9]);
    assert.equal(Object.keys(cat).length, 4);
  }
});

test("fractionChoices never offers a distractor equal in value to the answer", () => {
  const rng = makeRng(42);
  for (let i = 0; i < 1000; i++) {
    const correct = [1 + (i % 3), [2, 3, 4, 6, 8][i % 5]];
    const { choices, answerIndex } = fractionChoices(rng, correct,
      [[correct[0] * 2, correct[1] * 2], [correct[0] + 1, correct[1] + 1], [1, 2], [3, 4]]);
    choices.forEach((c, idx) => {
      if (idx !== answerIndex) assert.ok(!sameValue(c, correct), `distractor ${c} equals ${correct}`);
    });
    assert.ok(sameValue(choices[answerIndex], correct));
  }
});

test("shaded and number-line answers match their visuals", () => {
  const rng = makeRng(7);
  for (let i = 0; i < 300; i++) {
    for (const type of ["shaded", "numberLine"]) {
      const q = makeQuestion(rng, type);
      assert.deepEqual(q.choices[q.answerIndex], [q.visual.n, q.visual.d]);
      assert.ok(q.visual.n >= 1 && q.visual.n < q.visual.d);
    }
  }
});

test("unit-fraction winner is the one with the smaller denominator", () => {
  const rng = makeRng(11);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "unitCompare");
    const [a, b] = [q.visual.a, q.visual.b];
    const winner = a[1] < b[1] ? a : b;
    assert.deepEqual(q.choices[q.answerIndex], winner);
  }
});

test("compare sign agrees with the two fractions shown", () => {
  const rng = makeRng(13);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "compare");
    const [a, b] = [q.visual.a, q.visual.b];
    const expected = a[0] / a[1] > b[0] / b[1] ? ">" : a[0] / a[1] < b[0] / b[1] ? "<" : "=";
    assert.equal(q.choices[q.answerIndex], expected);
    assert.notEqual(expected, "=", "compare questions always have a strict winner");
  }
});

test("benchmark: only the answer is more than 1/2", () => {
  const rng = makeRng(17);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "benchmark");
    q.choices.forEach((c, idx) => {
      const v = c[0] / c[1];
      if (idx === q.answerIndex) assert.ok(v > 0.5, `${c} should exceed 1/2`);
      else assert.ok(v <= 0.5, `distractor ${c} should not exceed 1/2`);
    });
  }
});

test("equivalent answer really equals the base fraction", () => {
  const rng = makeRng(19);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "equivalent");
    assert.ok(sameValue(q.choices[q.answerIndex], q.visual.a));
    assert.notDeepEqual(q.choices[q.answerIndex], q.visual.a, "answer is a renamed fraction, not a copy");
  }
});

test("missing-piece winner is missing the smaller piece (bigger denominator)", () => {
  const rng = makeRng(23);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "missingPiece");
    const winner = Math.max(q.meta.a, q.meta.b);
    assert.deepEqual(q.choices[q.answerIndex], [winner - 1, winner]);
  }
});

test("butterfly questions are granular, close, and cross-multiplication agrees", () => {
  const rng = makeRng(29);
  for (let i = 0; i < 500; i++) {
    const q = makeQuestion(rng, "crossCompare");
    const { a, b, left, right } = q.meta;
    assert.ok(a[1] >= 7 && b[1] >= 7 && a[1] <= 15 && b[1] <= 15, "granular denominators");
    assert.notEqual(a[1], b[1]); assert.notEqual(a[0], b[0]);
    const diff = Math.abs(a[0] / a[1] - b[0] / b[1]);
    assert.ok(diff >= 0.015 && diff <= 0.13, `close but decidable: ${a} vs ${b}`);
    assert.equal(left, a[0] * b[1]); assert.equal(right, b[0] * a[1]);
    assert.equal(q.choices[q.answerIndex], left > right ? ">" : "<");
  }
});

test("simplify answer is the fully simplified form of the prompt fraction", () => {
  const rng = makeRng(31);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "simplify");
    assert.deepEqual(q.choices[q.answerIndex], q.meta.base);
    assert.ok(sameValue(q.meta.base, q.meta.big));
    assert.ok(q.meta.big[1] > q.meta.base[1], "prompt fraction is the unsimplified one");
  }
});

test("fraction-of-a-group answer splits then takes", () => {
  const rng = makeRng(37);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "fractionOfSet");
    const { n, d, total, answer } = q.meta;
    assert.equal(total % d, 0);
    assert.equal(answer, (total / d) * n);
    assert.equal(q.choices[q.answerIndex], String(answer));
    assert.equal(new Set(q.choices).size, 4, "four distinct numeric choices");
  }
});

test("adding/subtracting keeps the denominator and counts pieces", () => {
  const rng = makeRng(41);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "addFractions");
    const { a, b, d, subtract } = q.meta;
    const expected = subtract ? [a, d] : [a + b, d];
    assert.ok(sameValue(q.choices[q.answerIndex], expected), `${q.prompt} -> ${expected}`);
    assert.ok(expected[0] <= d, "result never exceeds one whole");
  }
});

test("closest-to-landmark answer really is the closest, by a clear margin", () => {
  const rng = makeRng(43);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(rng, "closest");
    const dists = q.choices.map((c) => Math.abs(c[0] / c[1] - q.meta.target));
    const best = Math.min(...dists);
    assert.equal(dists[q.answerIndex], best);
    const sorted = [...dists].sort((x, y) => x - y);
    assert.ok(sorted[1] - sorted[0] >= 0.04, "winner is unambiguously closest");
  }
});

test("hard tiers (4-5) generate valid items for every blueprint slot", () => {
  for (let seed = 1; seed <= 120; seed++) {
    for (const mode of ["fractions", "full"]) {
      for (const slot of examSlots(makeRng(seed), mode)) {
        for (const tier of [4, 5]) {
          const q = makeFastQuestion(makeRng(seed * 31 + tier), slot, tier);
          assert.equal(q.difficulty, tier);
          assert.ok(q.difficultyScore >= 190, `${slot.type} hard difficulty score`);
          const correct = correctAnswer(q);
          assert.ok(isAnswered(q, correct), `${slot.type} tier ${tier} answered`);
          assert.ok(isCorrectAnswer(q, correct), `${slot.type} tier ${tier} key`);
          if (q.choices) {
            const values = q.choices.map((c) => JSON.stringify(c));
            assert.equal(new Set(values).size, values.length, `${slot.type} distinct choices`);
          }
        }
      }
    }
  }
});

test("adaptive engine steers difficulty toward ability", () => {
  assert.equal(difficultyForTheta(160), 1);
  assert.equal(difficultyForTheta(175), 2);
  assert.equal(difficultyForTheta(185), 3);
  assert.equal(difficultyForTheta(198), 4);
  assert.equal(difficultyForTheta(215), 5);
  const item = { difficultyScore: 204 };
  assert.ok(updateAbility(203, item, true, 0) > 203, "correct raises estimate");
  assert.ok(updateAbility(203, item, false, 0) < 203, "incorrect lowers estimate");
  // Simulated adaptive run: a student who answers tier-4 items correctly
  // half the time should land near the Level 3/4 boundary, not at an extreme.
  let theta = 203;
  for (let i = 0; i < 36; i++) {
    const tier = difficultyForTheta(theta);
    theta = updateAbility(theta, { difficultyScore: [0,168,180,192,204,216][tier] }, i % 2 === 0, i);
  }
  assert.ok(theta > 190 && theta < 222, `simulated theta ${theta}`);
});

test("scale estimate, levels and percentile are sane", () => {
  assert.equal(levelForScore(206), 3);
  assert.equal(levelForScore(209), 4);
  assert.equal(levelForScore(225), 5);
  assert.equal(levelForScore(190), 2);
  assert.ok(Math.abs(percentileForScore(206) - 84) <= 2, "206 is about the 84th percentile");
  const strong = estimateScaleScore(
    Array.from({ length: 36 }, () => ({ difficultyScore: 216, correct: true })));
  const weak = estimateScaleScore(
    Array.from({ length: 36 }, () => ({ difficultyScore: 180, correct: false })));
  assert.ok(strong > 225 && weak < 190, `strong ${strong}, weak ${weak}`);
  // Level 5 must be earned on the hardest items: a strong-but-not-perfect
  // run on tier-4 items stays below Level 5.
  const emmaLike = estimateScaleScore(
    Array.from({ length: 36 }, (_, i) => ({
      difficultyScore: 204, correct: i % 6 !== 5 })), 203);
  assert.ok(emmaLike >= 205 && emmaLike < 225,
    `30/36 tier-4 estimates below Level 5, got ${emmaLike}`);
  const est = estimateWithUncertainty(
    Array.from({ length: 36 }, (_, i) => ({ difficultyScore: 204, correct: i % 2 === 0 })));
  assert.ok(est.sd > 3 && est.sd < 15, `uncertainty reported, sd ${est.sd}`);
});

test("no placeholder or duplicate choices at any difficulty tier", () => {
  // Regression: makeChoices used to emit "answer (1)" filler distractors,
  // and the table-to-graph item could show two identical graphs when the
  // table values were symmetric (e.g. 10, 13, 13, 10).
  const textOf = (c) => (Array.isArray(c) ? `${c[0]}/${c[1]}`
    : c && typeof c === "object" ? c.label : String(c));
  for (let seed = 1; seed <= 250; seed++) {
    for (const mode of ["fractions", "full"]) {
      for (const slot of examSlots(makeRng(seed), mode)) {
        for (const tier of [1, 2, 3, 4, 5]) {
          const q = makeFastQuestion(makeRng(seed * 100 + tier), slot, tier);
          const all = [...(q.choices || []), ...((q.parts || []).flatMap((p) => p.choices))];
          for (const c of all) {
            const t = textOf(c);
            assert.ok(!/\(\d+\)$/.test(t), `${slot.type} tier ${tier} placeholder: ${t}`);
            assert.ok(!t.includes("undefined"), `${slot.type} tier ${tier} undefined: ${t}`);
          }
          const visuals = (q.choices || [])
            .filter((c) => c && typeof c === "object" && !Array.isArray(c) && c.visual)
            .map((c) => JSON.stringify(c.visual));
          assert.equal(new Set(visuals).size, visuals.length,
            `${slot.type} tier ${tier} duplicate visual choices`);
          const texts = (q.choices || []).map((c) => JSON.stringify(c));
          assert.equal(new Set(texts).size, texts.length,
            `${slot.type} tier ${tier} duplicate choices`);
        }
      }
    }
  }
});

test("select-all partial feedback names missed and extra choices", () => {
  const q = { format: "multi", choices: ["a", "b", "c", "d"], answerIndices: [0, 1, 2] };
  const fb = answerFeedback(q, [0]);
  assert.equal(fb.status, "partial");
  assert.equal(fb.found, 1);
  assert.equal(fb.needed, 3);
  assert.deepEqual(fb.missed, ["b", "c"]);
  assert.deepEqual(fb.extra, []);
  assert.equal(answerFeedback(q, [0, 1, 3]).extra[0], "d");
  assert.equal(answerFeedback(q, [0, 1, 2]).status, "correct");
  assert.equal(answerFeedback(q, [3]).status, "wrong");
});

test("all 34 blueprint benchmarks are reachable and correctly categorized", () => {
  const seenBench = new Set();
  const benchCategory = {};
  for (let seed = 1; seed <= 120; seed++) {
    const rng = makeRng(seed);
    for (const slot of examSlots(rng, "full")) {
      for (const tier of [1, 3, 5]) {
        const q = makeFastQuestion(makeRng(seed * 10 + tier), slot, tier);
        seenBench.add(q.benchmark);
        if (benchCategory[q.benchmark]) {
          assert.equal(benchCategory[q.benchmark], q.category,
            `${q.benchmark} always in same category`);
        } else benchCategory[q.benchmark] = q.category;
      }
    }
  }
  assert.equal(seenBench.size, 34, `benchmarks seen: ${[...seenBench].sort().join(", ")}`);
  assert.ok(ALL_EXAM_TYPES.length >= 100, `variant pool size ${ALL_EXAM_TYPES.length}`);
});

test("semantic validity: no duplicate-meaning or impossible items", () => {
  for (let seed = 1; seed <= 250; seed++) {
    for (const tier of [1, 3, 5]) {
      const rng = makeRng(seed * 100 + tier);
      for (const slot of examSlots(rng, "full")) {
        const q = makeFastQuestion(rng, slot, tier);
        assert.ok(!String(q.prompt).includes("undefined"), `${q.type} prompt`);
        assert.ok(!String(q.why).includes("undefined"), `${q.type} why`);
        if (q.format === "multi" || q.format === "hotText") {
          assert.equal(q.choices.length, 5, `${q.type} five options`);
          assert.ok(q.answerIndices.length >= 1 && q.answerIndices.length <= 4,
            `${q.type} exact-set size`);
        }
        if (q.type === "addSubWord" && q.meta && q.meta.subtract) {
          assert.ok(q.meta.a > q.meta.b, "no negative books");
        }
      }
    }
  }
});

test("multi-part items award partial credit points", () => {
  const q = { format: "twoPart", parts: [
    { choices: ["a", "b"], answerIndex: 0 }, { choices: ["a", "b"], answerIndex: 1 }] };
  assert.deepEqual(pointsFor(q, [0, 1]), { earned: 2, possible: 2 });
  assert.deepEqual(pointsFor(q, [0, 0]), { earned: 1, possible: 2 });
  assert.deepEqual(pointsFor(q, [1, 0]), { earned: 0, possible: 2 });
});

test("calibration recovers simulated ability across the scale", () => {
  for (const trueTheta of [190, 206, 225]) {
    const estimates = [];
    for (let run = 0; run < 60; run++) {
      const rng = makeRng(run * 131 + trueTheta);
      let theta = 203;
      const responses = [];
      const slots = examSlots(rng, "full");
      slots.forEach((slot, i) => {
        const q = makeFastQuestion(rng, slot, difficultyForTheta(theta));
        const p = 1 / (1 + Math.exp(-(trueTheta - q.difficultyScore) / 10));
        const correct = rng() < p;
        responses.push({ difficultyScore: q.difficultyScore, correct });
        theta = updateAbility(theta, q, correct, i);
      });
      estimates.push(estimateScaleScore(responses, 203));
    }
    estimates.sort((a, b) => a - b);
    const median = estimates[30];
    assert.ok(Math.abs(median - trueTheta) <= 7,
      `true ${trueTheta} median estimate ${median}`);
  }
});

test("every generated visual actually renders", () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    for (const tier of [1, 3, 5]) {
      const rng = makeRng(seed * 100 + tier);
      for (const slot of examSlots(rng, "full")) {
        const q = makeFastQuestion(rng, slot, tier);
        const visuals = [q.visual,
          ...((q.choices || []).map((c) => c && c.visual)),
          ...((q.rows || []).map((r) => r.visual))].filter(Boolean);
        for (const v of visuals) {
          kinds.add(v.kind);
          assert.ok(visualHTML(v).length > 0, `visual ${v.kind} renders (${q.type})`);
        }
      }
    }
  }
  for (const k of ["pointPair", "pointChoices", "wholePointPair", "scaledChart",
    "linePlot", "circleGraph", "clock", "lShape"]) {
    assert.ok(kinds.has(k), `visual kind ${k} exercised`);
  }
});

test("results report renders from the snapshot alone (patch #28 regression)", () => {
  // renderResults was extracted from finishQuiz in patch #21 so results
  // are a deep-linkable snapshot view, but its template kept one
  // reference to finishQuiz's local `estimate`. For estimate-bearing
  // modes (full math mock, reading mock) evaluating the template threw
  // ReferenceError before app.innerHTML was assigned: confetti, then
  // nothing -- and quiz.finished was already true, so Finish went dead.
  // renderResults is DOM code (not exported), so pin the contract at
  // source level: it must read the SD from the snapshot, and finishQuiz
  // must save it there.
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const start = src.indexOf("function renderResults(snapshot)");
  assert.ok(start >= 0, "renderResults exists");
  const renderResults = src.slice(start);
  assert.ok(!/\bestimate\./.test(renderResults),
    "renderResults must not reference finishQuiz's local `estimate`");
  assert.ok(renderResults.includes("estimateSd"),
    "renderResults reads estimateSd from the snapshot");
  const finishStart = src.indexOf("function finishQuiz()");
  const finishQuiz = src.slice(finishStart, start);
  assert.ok(finishQuiz.includes("estimateSd: estimate.sd"),
    "finishQuiz saves estimateSd into the result snapshot");
});
