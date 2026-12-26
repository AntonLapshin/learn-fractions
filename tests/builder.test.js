"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const B = require("../builder.js");

test("builder generators: FAST hard limits and truthful geometry", () => {
  for (const tier of [1, 2]) {
    for (let seed = 1; seed <= 120; seed++) {
      const f = B.generateJob("foundation", tier, seed);
      assert.ok(f.w <= 12 && f.h <= 12, "figure within 12x12");
      assert.equal(f.area, f.w * f.h);
      assert.equal(f.need, f.area);
      assert.equal(f.perimeter, 2 * (f.w + f.h));

      const w = B.generateJob("wall", tier, seed);
      assert.equal(w.need, w.rows.reduce((s, r) => s + r.plannedPieces, 0));
      for (const row of w.rows) {
        assert.ok(row.target[1] === 1 || B.FAST_DENOMS.includes(row.target[1]),
          `target denominator ${row.target[1]} is a FAST denominator`);
        for (const d of row.tray) {
          assert.ok(B.FAST_DENOMS.includes(d), `tray denominator ${d} is FAST`);
        }
        // The planned pieces really fill the target exactly, using
        // equal unit pieces (no unlike-denominator addition required).
        const unit = row.target[1] * (row.plannedPieces / row.target[0]);
        assert.ok(Number.isInteger(unit), "planned pieces are equal unit pieces");
        assert.ok(row.tray.includes(unit), "planned piece size is in the tray");
        let sum = [0, 1];
        for (let i = 0; i < row.plannedPieces; i++) sum = B.fracAdd(sum, [1, unit]);
        assert.ok(B.fracEq(sum, row.target), "planned pieces fill the row exactly");
      }

      const fence = B.generateJob("fence", tier, seed);
      assert.equal(fence.perimeter, fence.sides.reduce((s, x) => s + x.len, 0));
      assert.equal(fence.need, fence.perimeter - fence.gate);
      assert.ok(fence.sides.every((s) => s.len <= 12), "sides within 12");
      // A bundle size exists that makes the need exactly (multiples task).
      assert.ok([6, 4, 8].some((b) => fence.need % b === 0),
        `need ${fence.need} is a multiple of a bundle size`);
      if (tier === 2) {
        assert.equal(fence.shape, "L");
        assert.equal(fence.sides.filter((s) => s.unlabeled).length, 1);
      }
    }
  }
});

test("builder fractions: equivalence and comparison are truthful", () => {
  assert.ok(B.fracEq(B.fracAdd([1, 4], [1, 4]), [1, 2]));
  assert.ok(B.fracEq([2, 4], [1, 2]) && B.fracEq([4, 8], [1, 2]));
  assert.ok(B.fracEq([2, 6], [1, 3]));
  assert.equal(B.fracCmp([1, 3], [1, 6]), 1, "1/3 bigger than 1/6");
  assert.equal(B.fracCmp([1, 6], [1, 12]), 1, "1/6 bigger than 1/12");
  assert.equal(B.fractionWordForm([3, 4]), "three-fourths");
  assert.equal(B.fractionWordForm([1, 2]), "one-half");
  assert.equal(B.fractionWordForm([5, 6]), "five-sixths");
});

test("builder trader: receipts are correct or overcharged exactly as designed", () => {
  let errors = 0, trials = 0;
  for (const material of Object.keys(B.CATALOGS)) {
    const catalog = B.CATALOGS[material];
    for (let seed = 1; seed <= 200; seed++) {
      const rng = B.builderRng(seed * 31 + material.length);
      const cart = { single: seed % 3, pack6: 1 + (seed % 2), pack10: seed % 2 };
      const r = B.makeReceipt(cart, catalog, rng);
      trials++;
      const trueTotal = B.cartTotals(cart, catalog).cost;
      assert.equal(r.trueTotal, trueTotal);
      assert.equal(r.total, r.lines.reduce((s, l) => s + l.lineTotal, 0),
        "receipt total is the sum of its lines");
      if (!r.error) {
        assert.equal(r.total, trueTotal, "correct receipt charges the true total");
      } else {
        errors++;
        assert.ok(r.total > trueTotal, "error is always an overcharge, never under");
        assert.equal(r.error.overcharge, r.total - trueTotal);
        const line = r.lines[r.error.lineIndex];
        assert.equal(line.trueLineTotal, r.error.correctLineTotal);
        assert.ok(line.lineTotal > line.trueLineTotal);
        // Exactly one line is wrong.
        const wrong = r.lines.filter((l) => l.lineTotal !== l.trueLineTotal);
        assert.equal(wrong.length, 1, "exactly one wrong line to find");
      }
    }
  }
  const rate = errors / trials;
  assert.ok(rate > 0.3 && rate < 0.5, `overcharge rate ~40% (got ${rate.toFixed(2)})`);
  // Forced error / forced correct both work.
  const catalog = B.CATALOGS.blocks;
  const cart = { pack6: 2 };
  assert.ok(B.makeReceipt(cart, catalog, B.builderRng(5), true).error);
  assert.equal(B.makeReceipt(cart, catalog, B.builderRng(5), false).error, null);
});

test("builder economy: careful play leaves surplus, worst case cannot soft-lock", () => {
  for (const tier of [1, 2]) {
    const careful = B.carefulSpend(tier);
    assert.ok(careful < B.START_BUDGET[tier],
      `tier ${tier} careful spend ${careful} under budget ${B.START_BUDGET[tier]}`);
    // Worst case: all singles + maximal blind overcharge on every job.
    // Budget plus at most two client loans must always cover it, and a
    // loan is always available in the UI when coins run short.
    const worst = B.worstCaseSpend(tier);
    assert.ok(worst <= B.START_BUDGET[tier] + 2 * B.LOAN_AMOUNT,
      `tier ${tier} worst case ${worst} covered by budget + loans`);
    // Allowances are reachable: best-cost buying fits inside each one.
    for (const def of B.BUILDER_JOBS) {
      for (let seed = 1; seed <= 40; seed++) {
        const spec = B.generateJob(def.id, tier, seed);
        assert.ok(B.bestCost(spec.need, B.CATALOGS[spec.material]) <= spec.allowance,
          `${def.id} allowance reachable`);
      }
    }
  }
});

test("builder estimate: rounding to nearest 10 with distinct options", () => {
  for (let total = 11; total <= 400; total += 7) {
    const est = B.estimateOptions(total, B.builderRng(total));
    assert.equal(est.answer, Math.round(total / 10) * 10);
    assert.equal(new Set(est.options).size, est.options.length);
    assert.ok(est.options.includes(est.answer));
    assert.ok(est.options.every((o) => o > 0 && o % 10 === 0));
  }
});

test("builder stars: finished + within budget + sharp eye", () => {
  const spec = B.generateJob("foundation", 1, 7);
  const job = { phase: "done", netSpent: spec.allowance, loanUsed: false, sharpEye: true };
  assert.equal(B.starsForJob(job, spec), 3);
  assert.equal(B.starsForJob({ ...job, sharpEye: false }, spec), 2);
  assert.equal(B.starsForJob({ ...job, netSpent: spec.allowance + 1 }, spec), 2);
  assert.equal(B.starsForJob({ ...job, loanUsed: true, sharpEye: false }, spec), 1);
  assert.equal(B.starsForJob({ ...job, phase: "build" }, spec), 0);
});

test("builder state: validation, resume shape, no name, no answer leaks", () => {
  const fresh = B.newBuilderState(42);
  assert.equal(fresh.v, 1);
  assert.equal(fresh.coins, B.START_BUDGET[1]);
  const roundTripped = B.validateBuilderState(JSON.parse(JSON.stringify(fresh)));
  assert.deepEqual(roundTripped.inventory, { blocks: 0, bricks: 0, pickets: 0 });
  assert.equal(B.validateBuilderState(null), null);
  assert.equal(B.validateBuilderState({ v: 99 }), null);
  const repaired = B.validateBuilderState({ v: 1, coins: "oops", log: "no" });
  assert.ok(Number.isFinite(repaired.coins));
  assert.deepEqual(repaired.log, []);

  const src = fs.readFileSync(path.join(__dirname, "..", "builder.js"), "utf8");
  assert.ok(!/\bEmma\b/.test(src), "no child's name in the game");
  assert.ok(!src.includes("data-correct"), "no answer leak attributes");
  assert.ok(!/aria-label="[^"]*(correct|answer is)/i.test(src),
    "no answer leaks in ARIA labels");
  // Deploy wiring: index.html loads the game, workflow copies it.
  const index = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(index.includes("builder.js"), "index loads builder.js");
  assert.ok(index.includes("builder.css"), "index loads builder.css");
  const workflow = fs.readFileSync(
    path.join(__dirname, "..", ".github", "workflows", "deploy-pages.yml"), "utf8");
  assert.ok(workflow.includes("builder.js") && workflow.includes("builder.css"),
    "deploy copies builder files");
});
