"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../reading.js");
const { READING_LESSONS } = require("../reading-lessons.js");
const { makeRng } = require("../app.js");

test("reading lessons: one per benchmark, 100% blueprint coverage", () => {
  const benchmarks = Object.keys(R.READING_BENCHMARK_TEXT);
  assert.equal(READING_LESSONS.length, 13);
  assert.deepEqual(
    READING_LESSONS.map((l) => l.benchmark).sort(),
    [...benchmarks].sort(),
    "every assessed benchmark has exactly one lesson, no extras");
  for (const cat of R.READING_CATEGORIES) {
    const inCat = READING_LESSONS.filter(
      (l) => R.READING_BENCHMARK_CATEGORY[l.benchmark] === cat);
    assert.ok(inCat.length > 0, `${cat} has lessons`);
  }
});

test("reading lessons: structure and check integrity", () => {
  for (const lesson of READING_LESSONS) {
    const where = `${lesson.benchmark} ${lesson.title}`;
    assert.ok(lesson.icon && lesson.title && lesson.blurb, `${where}: header`);
    assert.ok(lesson.quest.length > 40, `${where}: quest intro`);
    assert.ok(lesson.secret.length > 40, `${where}: secret strategy`);
    assert.ok(lesson.trap.length > 40, `${where}: trap warning`);
    assert.ok(Array.isArray(lesson.covers) && lesson.covers.length >= 3,
      `${where}: covers list`);
    assert.equal(lesson.steps.length, 3, `${where}: three steps`);
    for (const [i, step] of lesson.steps.entries()) {
      const at = `${where} step ${i + 1}`;
      assert.ok(step.title && step.body.length > 80, `${at}: teach body`);
      assert.ok(step.example && step.example.length > 30, `${at}: mini-text`);
      const { q, choices, answer, why } = step.check;
      assert.ok(q && q.length > 10, `${at}: check question`);
      assert.ok(choices.length >= 3 && choices.length <= 4, `${at}: 3-4 choices`);
      assert.equal(new Set(choices).size, choices.length, `${at}: distinct choices`);
      assert.ok(Number.isInteger(answer) && answer >= 0 && answer < choices.length,
        `${at}: answer index in range`);
      assert.ok(why && why.length > 30, `${at}: explanation`);
    }
  }
});

test("reading lessons: mission pool exists for every benchmark", () => {
  for (const lesson of READING_LESSONS) {
    const pool = R.generateReadingDrill(makeRng(42), lesson.benchmark);
    assert.equal(pool.length, 5, `${lesson.benchmark}: 5 mission questions`);
    for (const q of pool) {
      assert.equal(q.benchmark, lesson.benchmark);
      assert.ok(q.passage, `${lesson.benchmark}: mission item carries passage`);
    }
  }
});
