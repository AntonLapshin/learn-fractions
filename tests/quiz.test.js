"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeRng, generateQuiz, makeQuestion, fractionChoices, sameValue, QUIZ_PLAN } = require("../app.js");

const valueOf = (c) => (Array.isArray(c) ? c[0] / c[1] : c);

test("quiz has 10 questions covering the planned skill mix", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const quiz = generateQuiz(makeRng(seed));
    assert.equal(quiz.length, 10);
    assert.deepEqual(quiz.map((q) => q.type).sort(), [...QUIZ_PLAN].sort());
  }
});

test("every question has distinct choices and a valid answer key", () => {
  for (let seed = 1; seed <= 500; seed++) {
    for (const q of generateQuiz(makeRng(seed))) {
      // sign questions offer the 3 signs; everything else offers 4 choices
      assert.equal(q.choices.length, q.type === "compare" ? 3 : 4, `${q.type} choice count`);
      const values = q.choices.map(valueOf);
      assert.equal(new Set(values.map(String)).size, values.length, `${q.type} distinct choices: ${values}`);
      assert.ok(q.answerIndex >= 0 && q.answerIndex < q.choices.length);
      assert.ok(q.prompt.length > 5 && q.why.length > 20, `${q.type} has prompt + explanation`);
      assert.ok(q.skill, `${q.type} names its skill`);
    }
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
