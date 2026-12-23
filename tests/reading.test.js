"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../reading.js");
const { makeRng, isAnswered, isCorrectAnswer, pointsFor, updateAbility,
  estimateWithUncertainty } = require("../app.js");

function correctAnswer(q) {
  switch (q.format) {
    case "multi": case "hotText": return [...q.answerIndices];
    case "matchingGrid": return q.rows.map((r) => r.answer);
    case "twoPart": return q.parts.map((part) => part.answerIndex);
    default: return q.answerIndex;
  }
}
function passageText(set) {
  const bits = [];
  for (const text of set.texts) {
    bits.push(text.title);
    for (const block of text.blocks) {
      if (typeof block === "string") bits.push(block);
      else if (block.h) bits.push(block.h);
      else if (block.caption) bits.push(block.caption);
      else if (block.poem) bits.push(...block.poem);
      else if (block.chart) bits.push(block.chart.title, ...block.chart.rows.flat());
      else if (block.timeline) bits.push(...block.timeline.flat());
      else if (block.glossary) bits.push(...block.glossary.flat());
    }
  }
  return bits.join(" ").toLowerCase();
}

test("reading bank: 16 sets, 4 slots x tiers 2-5, 152 items", () => {
  assert.equal(R.READING_SETS.length, 16);
  assert.equal(R.READING_SETS.reduce((s, x) => s + x.items.length, 0), 152);
  for (const slot of ["A", "B", "C", "D"]) {
    assert.deepEqual(
      R.READING_SETS.filter((s) => s.slot === slot).map((s) => s.tier).sort(),
      [2, 3, 4, 5], `slot ${slot} tiers`);
  }
  const ids = R.READING_SETS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, "unique set ids");
});

test("reading bank integrity: keys, choices, benchmarks, quoted words", () => {
  for (const set of R.READING_SETS) {
    const words = R.readingWordCount(set);
    assert.ok(words >= 100 && words <= 700,
      `${set.id} word count ${words} inside the Grade 3 100-700 envelope`);
    const text = passageText(set);
    set.items.forEach((item, i) => {
      const label = `${set.id}-${i} ${item.benchmark}`;
      assert.ok(R.READING_BENCHMARK_TEXT[item.benchmark], `${label} known benchmark`);
      assert.ok(item.prompt.length > 10 && item.why.length > 20, `${label} prompt + explanation`);
      if (item.format === "mc") {
        assert.equal(item.choices.length, 4, `${label} A-D choices`);
        assert.equal(new Set(item.choices).size, 4, `${label} distinct choices`);
        assert.ok(item.answerIndex >= 0 && item.answerIndex < 4, `${label} answer in range`);
      }
      if (item.format === "multi") {
        assert.equal(item.choices.length, 5, `${label} five options`);
        assert.equal(item.answerIndices.length, 2, `${label} select exactly two`);
        assert.equal(new Set(item.choices).size, 5, `${label} distinct choices`);
      }
      if (item.format === "matchingGrid") {
        assert.equal(item.rows.length, 3, `${label} three rows`);
        for (const [, answer] of item.rows) {
          assert.ok(item.columns.includes(answer), `${label} row answer is a column`);
        }
      }
      if (item.format === "twoPart") {
        assert.equal(item.parts.length, 2, `${label} two parts`);
        for (const part of item.parts) {
          assert.equal(part.choices.length, 4, `${label} part A-D choices`);
          assert.equal(new Set(part.choices).size, 4, `${label} part distinct choices`);
        }
      }
      // Vocabulary / figurative items must quote language that is
      // actually in the passage (morphology items may quote a related
      // word built from the same root, named in the prompt instead).
      const quoted = item.meta && (item.meta.word || item.meta.phrase);
      if (quoted && item.benchmark !== "ELA.3.V.1.2") {
        assert.ok(text.includes(quoted.toLowerCase()),
          `${label} quoted "${quoted}" appears in the passage`);
      }
    });
  }
});

test("full reading mock: 38 items, blueprint categories, all benchmarks", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const theta = [190, 204, 211, 220][seed % 4];
    const mock = R.generateReadingMock(makeRng(seed), theta);
    assert.equal(mock.length, 38);
    const cat = {}, bench = {}, fmt = {}, sets = new Set(), slots = {};
    for (const q of mock) {
      cat[q.category] = (cat[q.category] || 0) + 1;
      bench[q.benchmark] = (bench[q.benchmark] || 0) + 1;
      fmt[q.format] = (fmt[q.format] || 0) + 1;
      sets.add(q.setId); slots[q.slot] = (slots[q.slot] || 0) + 1;
      assert.equal(q.category, R.READING_BENCHMARK_CATEGORY[q.benchmark]);
      assert.equal(q.pointsPossible, 1);
      assert.ok(q.passage && q.passage.texts.length >= 1, "every item carries its passage");
      const correct = correctAnswer(q);
      assert.ok(isAnswered(q, correct), `${q.itemId} correct answer counts as answered`);
      assert.ok(isCorrectAnswer(q, correct), `${q.itemId} answer key scores correct`);
      assert.deepEqual(pointsFor(q, correct), { earned: 1, possible: 1 });
      assert.ok(!isCorrectAnswer(q, null), `${q.itemId} blank is not correct`);
      if (q.choices) {
        assert.equal(new Set(q.choices).size, q.choices.length,
          `${q.itemId} distinct choices after shuffle`);
      }
    }
    // Blueprint: RP 25-35%, RI 25-35%, RGV 35-50% of 38.
    assert.deepEqual(cat, {
      "Reading Prose and Poetry": 10,
      "Reading Informational Text": 11,
      "Reading Across Genres & Vocabulary": 17,
    });
    assert.equal(sets.size, 4, "four passage sets, none repeated");
    assert.deepEqual(Object.keys(slots).sort(), ["A", "B", "C", "D"],
      "one set per slot: 2 literary + 2 informational");
    for (const b of Object.keys(R.READING_BENCHMARK_TEXT)) {
      assert.ok(bench[b] >= 1, `benchmark ${b} present`);
    }
    // Weak-benchmark weighting (theme, perspectives, figurative,
    // comparing authors, context clues) and released-form format mix.
    assert.ok(bench["ELA.3.V.1.3"] >= 4 && bench["ELA.3.R.3.3"] >= 3 &&
      bench["ELA.3.R.3.1"] >= 3 && bench["ELA.3.R.1.3"] >= 3);
    assert.ok(fmt.mc >= 24 && fmt.mc <= 28, `MC mix ${fmt.mc}`);
    assert.ok(fmt.multi >= 4 && fmt.matchingGrid >= 3 && fmt.twoPart >= 3,
      `enhanced mix ${JSON.stringify(fmt)}`);
  }
});

test("reading items are all-or-nothing, including partial multi/table/two-part", () => {
  const mock = R.generateReadingMock(makeRng(7), 211);
  for (const q of mock) {
    if (q.format === "multi") {
      assert.deepEqual(pointsFor(q, [q.answerIndices[0]]), { earned: 0, possible: 1 },
        "one of two correct choices earns no point");
    }
    if (q.format === "matchingGrid") {
      const partial = q.rows.map((r, i) => (i === 0 ? r.answer : q.columns.find((c) => c !== r.answer)));
      assert.deepEqual(pointsFor(q, partial), { earned: 0, possible: 1 });
    }
    if (q.format === "twoPart") {
      const partial = [q.parts[0].answerIndex, (q.parts[1].answerIndex + 1) % 4];
      assert.deepEqual(pointsFor(q, partial), { earned: 0, possible: 1 });
    }
  }
});

test("reading scale: levels, percentile, tier steering", () => {
  assert.equal(R.readingLevelForScore(185), 1);
  assert.equal(R.readingLevelForScore(186), 2);
  assert.equal(R.readingLevelForScore(201), 3);
  assert.equal(R.readingLevelForScore(211), 3);
  assert.equal(R.readingLevelForScore(213), 4);
  assert.equal(R.readingLevelForScore(225), 5);
  // Florida PM2 average 195; a 211 sits near the 76th percentile.
  assert.ok(Math.abs(R.readingPercentileForScore(211) - 76) <= 2);
  assert.equal(R.readingDifficultyForTheta(190), 2);
  assert.equal(R.readingDifficultyForTheta(204), 3);
  assert.equal(R.readingDifficultyForTheta(211), 4);
  assert.equal(R.readingDifficultyForTheta(220), 5);
});

test("adaptive simulation: simulated students recover their level", () => {
  // Students answer with the same logistic model the estimator uses;
  // the check is that set-level adaptivity + anchors recover ability
  // without inflating a Level 3 student to Level 5.
  function simulate(trueTheta, trials = 300) {
    const estimates = [], raws = [];
    for (let s = 1; s <= trials; s++) {
      const rng = makeRng(s * 7919 + trueTheta);
      const state = R.createReadingState(rng, "reading");
      let theta = 204, index = 0, raw = 0;
      const responses = [];
      let next;
      while ((next = R.nextReadingSet(rng, state, theta, {}))) {
        for (const q of next.questions) {
          const p = 1 / (1 + Math.exp(-(trueTheta - q.difficultyScore) / 10));
          const correct = rng() < p;
          if (correct) raw++;
          responses.push({ difficultyScore: q.difficultyScore, correct });
          theta = updateAbility(theta, q, correct, index++);
        }
      }
      estimates.push(estimateWithUncertainty(responses, 204).score);
      raws.push(raw);
    }
    estimates.sort((a, b) => a - b); raws.sort((a, b) => a - b);
    return { median: estimates[Math.floor(trials / 2)], raw: raws[Math.floor(trials / 2)] };
  }
  for (const trueTheta of [195, 201, 211, 218, 225]) {
    const { median } = simulate(trueTheta);
    assert.ok(Math.abs(median - trueTheta) <= 3,
      `true ${trueTheta} median estimate ${median}`);
  }
  const emmaLike = simulate(211);
  assert.equal(R.readingLevelForScore(emmaLike.median), 3,
    "a 211-level student estimates Level 3, not Level 5");
  assert.ok(emmaLike.raw >= 19 && emmaLike.raw <= 25,
    `211-level median raw ${emmaLike.raw}/38 near the real 22/40`);
});

test("reading drills: five items on one benchmark, varied passages", () => {
  for (const benchmark of Object.keys(R.READING_BENCHMARK_TEXT)) {
    for (let seed = 1; seed <= 30; seed++) {
      const drill = R.generateReadingDrill(makeRng(seed), benchmark);
      assert.equal(drill.length, 5, benchmark);
      assert.ok(drill.every((q) => q.benchmark === benchmark));
      assert.ok(drill.every((q) => q.passage && q.passage.texts.length >= 1));
      assert.ok(new Set(drill.map((q) => q.setId)).size >= 3,
        `${benchmark} drill spreads across passages`);
      for (const q of drill) assert.ok(isCorrectAnswer(q, correctAnswer(q)));
    }
  }
});

test("reading practice assembly: one literary + one informational set", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const rng = makeRng(seed);
    const state = R.createReadingState(rng, "readingPractice");
    const sets = [];
    let next;
    while ((next = R.nextReadingSet(rng, state, 204, {}))) sets.push(next);
    assert.equal(sets.length, 2);
    const slots = sets.map((s) => s.set.slot).sort().join("");
    assert.ok(["AC", "AD", "BC", "BD"].includes(slots), `slots ${slots}`);
    const total = sets.reduce((sum, s) => sum + s.questions.length, 0);
    assert.ok(total >= 18 && total <= 20, `practice total ${total}`);
  }
});
