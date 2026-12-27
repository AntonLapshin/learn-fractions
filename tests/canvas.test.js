"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const B = require("../builder.js");

const design = (w, h, walls = [], labelAnchors = [], doors = []) => ({
  outline: { x: 1, y: 1, w, h }, walls, labelAnchors, doors,
});

test("canvas kernel: rooms, T-junctions, partial walls, labels, doors", () => {
  // 8x5 split: living 4x5=20, right side split 4x2=8 + 4x3=12 (T-junction)
  const d = design(8, 5,
    [{ x1: 5, y1: 1, x2: 5, y2: 6 }, { x1: 5, y1: 3, x2: 9, y2: 3 }],
    [{ x: 1, y: 1, label: "Living" }, { x: 5, y: 1, label: "Kitchen" },
     { x: 5, y: 3, label: "Bedroom" }],
    [{ x: 5, y: 2, orient: "v" }, { x: 1, y: 3, orient: "v" }]);
  const rooms = B.roomsForDesign(d);
  assert.equal(rooms.length, 3);
  assert.deepEqual(rooms.map((r) => r.area).sort((a, b) => a - b), [8, 12, 20]);
  assert.ok(rooms.every((r) => r.rectangular));
  assert.equal(rooms.find((r) => r.label === "Living").area, 20);
  assert.equal(rooms.find((r) => r.label === "Living").doorCount, 2);
  assert.equal(B.designArea(d), 40);
  assert.equal(B.designPerimeter(d), 26);

  // Partial wall does not split: one L-shaped room, not rectangular.
  const partial = design(6, 4, [{ x1: 4, y1: 1, x2: 4, y2: 4 }]);
  const prooms = B.roomsForDesign(partial);
  assert.equal(prooms.length, 1);
  assert.equal(prooms[0].area, 24);
  assert.equal(prooms[0].rectangular, true, "still one rectangle of cells");
  const notch = design(6, 4,
    [{ x1: 4, y1: 1, x2: 4, y2: 5 }, { x1: 4, y1: 3, x2: 7, y2: 3 }]);
  assert.equal(B.roomsForDesign(notch).length, 3);

  // No outline -> no rooms; fraction reduction truthful.
  assert.deepEqual(B.roomsForDesign(B.emptyDesign()), []);
  assert.deepEqual(B.roomFraction({ area: 20 }, 40), [1, 2]);
  assert.deepEqual(B.roomFraction({ area: 15 }, 40), [3, 8]);
});

test("canvas briefs: satisfiable across seeds, FAST denominators", () => {
  for (const id of ["contract1", "contract2"]) {
    for (let seed = 0; seed < 40; seed++) {
      const brief = B.briefForContract(id, seed);
      assert.ok(B.validateBrief(brief), `${id} seed ${seed} satisfiable`);
      assert.equal(brief.rooms.reduce((s, r) => s + r.squares, 0),
        brief.totalSquares);
      for (const r of brief.rooms) {
        assert.ok(B.FAST_DENOMS.includes(r.frac[1]));
        assert.ok(Number.isInteger(r.squares));
      }
    }
  }
  const c2 = B.briefForContract("contract2", 0);
  assert.equal(c2.totalSquares, 40);
  assert.equal(c2.totalSqFt, 1000);
  assert.deepEqual(c2.rooms.map((r) => r.squares), [20, 10, 5, 5]);
  const c1 = B.briefForContract("contract1", 0);
  assert.equal(c1.totalSquares, 24);
  assert.deepEqual(c1.rooms.map((r) => r.squares), [12, 6, 6]);
});

test("canvas checker: complete designs pass, negative scenarios explain", () => {
  // Contract 2 solution: 8x5, living 4x5, kitchen 4x2... kitchen must
  // be 10: use living 4x5=20, right 4 wide: kitchen 4x? 10 not
  // divisible by 4 — use 10x4 outline: living 5x4=20, kitchen 5x2=10,
  // bedrooms 5x1=5 each stacked... 5x1+5x1=10. Right half 5x4=20.
  const brief2 = B.briefForContract("contract2", 0);
  const good = design(10, 4,
    [{ x1: 6, y1: 1, x2: 6, y2: 5 }, { x1: 6, y1: 3, x2: 11, y2: 3 },
     { x1: 6, y1: 4, x2: 11, y2: 4 }],
    [{ x: 1, y: 1, label: "Living" }, { x: 6, y: 1, label: "Kitchen" },
     { x: 6, y: 3, label: "Bedroom" }, { x: 6, y: 4, label: "Bedroom" }]);
  const check = B.checkDesign(good, brief2);
  assert.ok(check.complete, JSON.stringify(check.constraints, null, 1));
  assert.ok(check.constraints[1].detail.includes("same as 1/2"),
    "2/4 equivalence noted");

  // Wrong area + kitchen 3/8 instead of 1/4.
  const brief1 = B.briefForContract("contract1", 0);
  const wrong = design(8, 4,
    [{ x1: 5, y1: 1, x2: 5, y2: 5 }, { x1: 5, y1: 3, x2: 9, y2: 3 }],
    [{ x: 1, y: 1, label: "Living" }, { x: 5, y: 1, label: "Kitchen" },
     { x: 5, y: 3, label: "Bedroom" }]);
  const wc = B.checkDesign(wrong, brief1);
  assert.equal(wc.complete, false);
  assert.equal(wc.constraints[0].status, "close");
  assert.match(wc.constraints[0].detail, /too big/);
  const kitchen = wc.constraints.find((c) => c.label.startsWith("Kitchen"));
  assert.equal(kitchen.status, "close");
  assert.match(kitchen.detail, /8 squares now/);
  const doors = wc.constraints.find((c) => c.id === "doors");
  assert.equal(doors.status, "close", "no doors yet");

  // Unassigned / extra room, missing label.
  const extra = design(6, 4,
    [{ x1: 4, y1: 1, x2: 4, y2: 5 }, { x1: 1, y1: 3, x2: 4, y2: 3 }],
    [{ x: 1, y: 1, label: "Living" }]);
  const ec = B.checkDesign(extra, brief1);
  assert.equal(ec.constraints.find((c) => c.id === "rooms-exact").status, "close");

  // Impossible fraction on this outline: 1/8 of 36 squares.
  const impossible = design(9, 4);
  assert.match(B.fractionImpossibleAdvice(impossible, brief2),
    /does not split 36 evenly/);
  assert.equal(B.fractionImpossibleAdvice(design(8, 5), brief2), "");
});

test("canvas state: validation, gallery, undo shape, no leaks", () => {
  const fresh = B.newCanvasState();
  assert.equal(fresh.v, 2);
  const rt = B.validateCanvasState(JSON.parse(JSON.stringify({
    ...fresh,
    contracts: { contract1: { seed: 2, design: design(6, 4),
      undo: [B.emptyDesign()], redo: [] } },
    gallery: [{ id: 1, name: "Design 1", design: design(8, 5) }],
  })));
  assert.equal(rt.contracts.contract1.design.outline.w, 6);
  assert.equal(rt.contracts.contract1.undo.length, 1);
  assert.equal(rt.gallery[0].design.outline.h, 5);
  assert.equal(B.validateCanvasState(null), null);
  assert.equal(B.validateCanvasState({ v: 1 }), null);
  const repaired = B.validateCanvasState({ v: 2, gallery: "no", log: 5 });
  assert.deepEqual(repaired.gallery, []);
  assert.deepEqual(repaired.log, []);

  const src = fs.readFileSync(path.join(__dirname, "..", "builder.js"), "utf8");
  assert.ok(!/\bEmma\b/.test(src), "no child's name");
  assert.ok(src.includes("builder.v2"), "canvas state key");
  assert.ok(src.includes("data-predict-form"), "prediction gate present");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  for (const job of ["contract1", "contract2", "studio", "training"]) {
    assert.ok(app.includes(`"${job}"`), `router allows ${job}`);
  }
});

test("canvas drag rendering does not flicker (patch #25 regression)", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "builder.js"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "..", "builder.css"), "utf8");
  // Entrance animation must not replay on canvas redraws.
  assert.ok(/\.bld-card\.cnv-root\s*\{\s*animation:\s*none/.test(css),
    "canvas card has no entrance animation");
  // Dragging coalesces pointermove to one update per animation frame
  // and updates only the dynamic SVG layer in place.
  assert.ok(src.includes("requestAnimationFrame"), "rAF-coalesced drag");
  assert.ok(src.includes("updateCanvasDuringDrag"), "in-place drag update");
  assert.ok(src.includes('class="cnv-static"') && src.includes('class="cnv-dynamic"'),
    "static grid layer separated from dynamic layer");
  const move = src.slice(src.indexOf("function onPointerMove"),
    src.indexOf("function onPointerUp"));
  assert.ok(move.includes("scheduleDragRender"), "pointermove schedules a frame");
  assert.ok(!move.includes("rerender()"), "pointermove never full-rerenders");
  const outline = src.slice(src.indexOf("function applyOutlineDrag"),
    src.indexOf("function onPointerMove"));
  assert.ok(!outline.includes("rerender()"), "outline drag mutates only");
});
