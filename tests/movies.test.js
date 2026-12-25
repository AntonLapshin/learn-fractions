"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { MATH_MOVIES } = require("../movies.js");

const root = path.join(__dirname, "..");

test("math movies catalog: unique ids, complete entries", () => {
  assert.ok(MATH_MOVIES.length >= 1, "at least one movie");
  const ids = new Set();
  for (const m of MATH_MOVIES) {
    assert.ok(m.id && !ids.has(m.id), `unique id: ${m.id}`);
    ids.add(m.id);
    for (const field of ["title", "blurb", "src", "poster", "topic"])
      assert.ok(m[field], `${m.id} has ${field}`);
    assert.ok(Number.isFinite(m.duration) && m.duration > 30, `${m.id} duration sane`);
    assert.ok(Array.isArray(m.tricks) && m.tricks.length >= 1, `${m.id} lists its tricks`);
    assert.ok(["math", "reading"].includes(m.subject || "math"), `${m.id} subject is math or reading`);
  }
});

test("math movies catalog: video and poster files exist in the repo", () => {
  for (const m of MATH_MOVIES) {
    for (const f of [m.src, m.poster]) {
      const p = path.join(root, f);
      assert.ok(fs.existsSync(p), `${m.id}: ${f} exists`);
      assert.ok(fs.statSync(p).size > 10000, `${m.id}: ${f} is not a stub`);
    }
    assert.match(m.src, /\.mp4$/, `${m.id} src is an mp4`);
  }
});

test("math movies catalog: chapters are sorted and inside the runtime", () => {
  for (const m of MATH_MOVIES) {
    let prev = -1;
    for (const c of m.chapters || []) {
      assert.ok(c.label, `${m.id} chapter has a label`);
      assert.ok(c.at > prev, `${m.id} chapters strictly increase`);
      assert.ok(c.at >= 0 && c.at < m.duration, `${m.id} chapter ${c.label} inside runtime`);
      prev = c.at;
    }
  }
});
