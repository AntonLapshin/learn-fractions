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
  for (const id of ["contract1", "contract2", "contract3", "contract4"]) {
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
  assert.equal(c1.totalSqFt, 600);
  assert.deepEqual(c1.rooms.map((r) => r.squares), [12, 6, 6]);
  assert.ok(c1.rooms.some((r) => r.label === "Bathroom"));
  const c4 = B.briefForContract("contract4", 0);
  assert.equal(c4.totalSqFt, 2000, "grand house reaches 2,000 sq ft");
  assert.equal(c4.rooms.length, 6);
  for (const id of ["contract1", "contract2", "contract3", "contract4"]) {
    for (let seed = 0; seed < 10; seed++) {
      const b = B.briefForContract(id, seed);
      assert.ok(b.rooms.some((r) => r.label === "Bathroom"), `${id} has a bathroom`);
      assert.ok(b.paint && b.paint.coverageFt === 50, `${id} has a paint wish`);
      assert.equal(b.doorsEachRoom, true);
    }
  }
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
     { x: 6, y: 3, label: "Bedroom" }, { x: 6, y: 4, label: "Bathroom" }],
    [{ x: 6, y: 1, orient: "v" }, { x: 6, y: 3, orient: "v" },
     { x: 6, y: 4, orient: "v" }, { x: 1, y: 2, orient: "v" }]);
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
  assert.equal(fresh.v, 3);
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
  // v2 saves migrate: design/stars preserved, client already met.
  const migrated = B.validateCanvasState({ v: 2,
    contracts: { contract1: { seed: 1, design: design(6, 4), bestStars: 2,
      predicted: { value: 24 }, revealed: true } },
    gallery: [{ id: 3, name: "Old", design: design(8, 5) }], log: [] });
  assert.equal(migrated.v, 3);
  assert.equal(migrated.contracts.contract1.agreed, true);
  assert.equal(migrated.contracts.contract1.bestStars, 2);
  assert.equal(migrated.contracts.contract1.design.outline.w, 6);
  assert.equal(migrated.contracts.contract1.predicted, undefined);
  assert.equal(migrated.gallery[0].name, "Old");
  const repaired = B.validateCanvasState({ v: 3, gallery: "no", log: 5 });
  assert.deepEqual(repaired.gallery, []);
  assert.deepEqual(repaired.log, []);

  const src = fs.readFileSync(path.join(__dirname, "..", "builder.js"), "utf8");
  assert.ok(!/\bEmma\b/.test(src), "no child's name");
  assert.ok(src.includes("builder.v3"), "canvas state key v3");
  assert.ok(src.includes("builder.v2"), "v2 migration fallback present");
  assert.ok(!src.includes("data-predict-form"), "old prediction gate removed");
  assert.ok(!src.includes("data-dims-form"), "typed size section removed");
  assert.ok(!src.includes("Set size"), "typed size section removed");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  for (const job of ["contract1", "contract2", "contract3", "contract4", "studio", "training"]) {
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

test("inspector questions come from the actual design, skeptic included", () => {
  const brief = B.briefForContract("contract2", 0); // 1000 sq ft, 20/10/5/5
  const good = design(10, 4,
    [{ x: 6, y: 1, x2: 6, y2: 5, x1: 6, y1: 1 },
     { x1: 6, y1: 3, x2: 11, y2: 3 }, { x1: 6, y1: 4, x2: 11, y2: 4 }],
    [{ x: 1, y: 1, label: "Living" }, { x: 6, y: 1, label: "Kitchen" },
     { x: 6, y: 3, label: "Bedroom" }, { x: 6, y: 4, label: "Bathroom" }],
    [{ x: 6, y: 1, orient: "v" }, { x: 6, y: 3, orient: "v" },
     { x: 6, y: 4, orient: "v" }, { x: 1, y: 2, orient: "v" }]);
  const qs = B.inspectorQuestions(good, brief,
    { squareSqFt: 25, totalSquares: 40 },
    { colorName: brief.paint.name, perimeterFt: 140, cans: 3, done: true });
  assert.equal(qs.length, 6);
  const byId = Object.fromEntries(qs.map((q) => [q.id, q]));
  assert.match(byId["total-squares"].prompt, /planned 40 squares/);
  assert.equal(byId["total-squares"].fields[0].expected, 40);
  // Equation proof: length [op] width = answer (patch #27).
  assert.equal(byId["prove-outline"].kind, "equation");
  assert.ok(B.checkInspectorAnswer(byId["prove-outline"],
    { length: 10, operator: "*", width: 4, answer: 40 }));
  assert.ok(B.checkInspectorAnswer(byId["prove-outline"],
    { length: 4, operator: "*", width: 10, answer: 40 }),
    "swapped outline sides accepted");
  for (const op of ["+", "-", "/"]) {
    assert.ok(!B.checkInspectorAnswer(byId["prove-outline"],
      { length: 10, operator: op, width: 4, answer: 40 }),
      `operator ${op} rejected`);
  }
  assert.ok(!B.checkInspectorAnswer(byId["prove-outline"],
    { length: 10, operator: "*", width: 4, answer: 14 }), "wrong product");
  assert.ok(!B.checkInspectorAnswer(byId["prove-outline"],
    { length: 8, operator: "*", width: 5, answer: 40 }),
    "right product, wrong sides");
  assert.ok(!B.checkInspectorAnswer(byId["prove-outline"],
    { length: 10, width: 4, answer: 40 }), "missing operator");
  assert.equal(byId["bathroom-squares"].fields[0].expected, 5);
  // Skeptical challenge exists even though the living room really is 2/4.
  assert.match(byId["skeptical-fraction"].prompt, /don't think the living is 2\/4/);
  assert.deepEqual(byId["skeptical-fraction"].fields.map((f) => f.expected), [20, 40]);
  assert.ok(B.checkInspectorAnswer(byId["skeptical-fraction"], { room: 20, whole: 40 }));
  assert.ok(!B.checkInspectorAnswer(byId["skeptical-fraction"], { room: 10, whole: 40 }));
  // Perimeter 2*(10+4)*5 = 140 ft; cans ceil(140/50) = 3.
  assert.deepEqual(byId["perimeter-feet"].fields.map((f) => f.expected), [50, 20, 140]);
  assert.equal(byId["paint-cans"].fields[0].expected, 3);

  // Wrong-size house from a wrong plan: questions track the drawing.
  const small = design(6, 4, [], [{ x: 1, y: 1, label: "Living" }]);
  const qs2 = B.inspectorQuestions(small, brief,
    { squareSqFt: 20, totalSquares: 24 }, null);
  assert.equal(qs2[0].fields[0].expected, 24, "actual drawn squares");
  assert.equal(qs2.find((q) => q.id === "bathroom-squares").fields[0].expected, 0,
    "no bathroom drawn");
});

test("inspector score: compliant, wrong plan, missing door, paint", () => {
  const brief = B.briefForContract("contract2", 0);
  const walls = [{ x1: 6, y1: 1, x2: 6, y2: 5 },
    { x1: 6, y1: 3, x2: 11, y2: 3 }, { x1: 6, y1: 4, x2: 11, y2: 4 }];
  const labels = [{ x: 1, y: 1, label: "Living" }, { x: 6, y: 1, label: "Kitchen" },
    { x: 6, y: 3, label: "Bedroom" }, { x: 6, y: 4, label: "Bathroom" }];
  const doors = [{ x: 6, y: 1, orient: "v" }, { x: 6, y: 3, orient: "v" },
    { x: 6, y: 4, orient: "v" }, { x: 1, y: 2, orient: "v" }];
  const good = design(10, 4, walls, labels, doors);
  const plan = { squareSqFt: 25, totalSquares: 40 };
  const paint = { colorName: brief.paint.name, perimeterFt: 140, cans: 3, done: true };
  const proof = Array.from({ length: 6 }, () => ({ correct: true, attempts: 1 }));
  const perfect = B.scoreDesign(good, brief, plan, paint, proof);
  assert.equal(perfect.points, 100);
  assert.equal(perfect.stars, 3);
  assert.ok(perfect.compliant);
  assert.deepEqual(perfect.failures, []);

  const wrongPlan = B.scoreDesign(design(6, 4), brief,
    { squareSqFt: 20, totalSquares: 24 }, paint, proof);
  assert.ok(!wrongPlan.compliant);
  assert.ok(wrongPlan.failures.some((f) => /25 sq ft/.test(f)));
  assert.ok(wrongPlan.failures.some((f) => /needs 40 squares/.test(f)));
  assert.ok(wrongPlan.points < 50);

  const noDoors = B.scoreDesign(design(10, 4, walls, labels, []),
    brief, plan, paint, proof);
  assert.ok(!noDoors.compliant);
  assert.equal(noDoors.points, 90);

  const shortPaint = B.scoreDesign(good, brief, plan,
    { ...paint, cans: 2 }, proof);
  assert.ok(!shortPaint.compliant);
  assert.ok(shortPaint.failures.some((f) => /will not cover/.test(f)));
  const extraPaint = B.scoreDesign(good, brief, plan,
    { ...paint, cans: 5 }, proof);
  assert.ok(extraPaint.compliant, "extra cans still compliant");
  assert.ok(extraPaint.points < 100, "but exact-cans points lost");
  const wrongColor = B.scoreDesign(good, brief, plan,
    { ...paint, colorName: "Brick Red" === brief.paint.name ? "Sky Blue" : "Brick Red" }, proof);
  assert.ok(!wrongColor.compliant);
});

test("no derived hints in contract UI source (patch #26 audit)", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "builder.js"), "utf8");
  // The old hint surfaces are gone.
  for (const gone of ["data-testid=\"inspector-btn\"", "Array hint", "Declare its fraction",
      "cnv-brief-item", "fractionImpossibleAdvice(entry",
      "predict the area", "Area readout"]) {
    assert.ok(!src.includes(gone), `hint surface removed: ${gone}`);
  }
  // Scale note states 5 ft x 5 ft; the 25 only appears for studio.
  assert.ok(src.includes('1 square = 5 ft × 5 ft${opts.studio ? " = 25 sq ft" : ""}'));
  // Requirements state sq ft and fractions, never derived squares.
  const req = src.slice(src.indexOf("function requirementsHTML"),
    src.indexOf("function animalSVG"));
  assert.ok(req.includes("totalSqFt"));
  assert.ok(!req.includes("totalSquares"), "no derived squares in requirements");
  assert.ok(!req.includes("perimeter"), "no perimeter in requirements");
});

test("patch #27: cans round up, step tools isolated, outline locks, labeling", () => {
  // Anton's exact case: 180 ft of wall, 50 ft per can -> 4 cans.
  assert.equal(B.cansNeeded(180, 50), 4);
  assert.equal(B.cansNeeded(150, 50), 3);
  assert.equal(B.cansNeeded(151, 50), 4);
  assert.equal(B.cansNeeded(50, 50), 1);
  assert.equal(B.cansNeeded(0, 50), 0);
  // Inspector cans question for a 180 ft house (13x5 outline:
  // perimeter 36 squares = 180 ft) expects 4 and accepts it.
  const brief = B.briefForContract("contract2", 0);
  const big = design(13, 5);
  const qs = B.inspectorQuestions(big, brief,
    { squareSqFt: 25, totalSquares: 65 }, null);
  const cansQ = qs.find((q) => q.id === "paint-cans");
  assert.equal(cansQ.fields[0].expected, 4);
  assert.ok(B.checkInspectorAnswer(cansQ, { cans: 4 }), "4 cans accepted");
  assert.ok(!B.checkInspectorAnswer(cansQ, { cans: 3 }), "3 cans under-buy");
  // Scoring: paint entry perimeter 180 + 4 cans earns full paint points
  // and no failure mentions 50 as the wall length.
  const walls = [{ x1: 6, y1: 1, x2: 6, y2: 5 },
    { x1: 6, y1: 3, x2: 11, y2: 3 }, { x1: 6, y1: 4, x2: 11, y2: 4 }];
  const labels = [{ x: 1, y: 1, label: "Living" }, { x: 6, y: 1, label: "Kitchen" },
    { x: 6, y: 3, label: "Bedroom" }, { x: 6, y: 4, label: "Bathroom" }];
  const doors = [{ x: 6, y: 1, orient: "v" }, { x: 6, y: 3, orient: "v" },
    { x: 6, y: 4, orient: "v" }, { x: 1, y: 2, orient: "v" }];
  const good = design(10, 4, walls, labels, doors);
  const plan = { squareSqFt: 25, totalSquares: 40 };
  const proof = Array.from({ length: 6 }, () => ({ correct: true, attempts: 1 }));
  // 10x4 -> perimeter 140 ft -> 3 cans. Under-buy flagged, exact passes.
  const under = B.scoreDesign(good, brief, plan,
    { colorName: brief.paint.name, perimeterFt: 140, cans: 2, done: true }, proof);
  assert.ok(under.failures.some((f) => /will not cover 140 ft.*50 ft per can.*needs 3/.test(f)));
  const exact = B.scoreDesign(good, brief, plan,
    { colorName: brief.paint.name, perimeterFt: 140, cans: 3, done: true }, proof);
  assert.equal(exact.points, 100);
  assert.deepEqual(exact.failures, []);
  // Wrong perimeter entry message names the entry, not the coverage.
  const wrongPerim = B.scoreDesign(good, brief, plan,
    { colorName: brief.paint.name, perimeterFt: 50, cans: 3, done: true }, proof);
  assert.ok(wrongPerim.failures.some((f) =>
    /add up to 140 ft — you wrote 50 ft for the walls/.test(f)));

  // Step tool isolation matrix.
  assert.deepEqual(B.STEP_TOOLS[1], ["outline"]);
  assert.deepEqual(B.STEP_TOOLS[2], ["wall", "select", "erase"]);
  assert.deepEqual(B.STEP_TOOLS[3], ["door", "erase"]);
  assert.deepEqual(B.STEP_TOOLS[4], [], "paint step read-only");
  assert.deepEqual(B.STEP_TOOLS[5], [], "inspector step read-only");
  assert.ok(!B.toolAllowedOnStep(4, "door"));
  assert.ok(!B.toolAllowedOnStep(5, "door"));
  assert.ok(!B.toolAllowedOnStep(2, "outline"), "no resize in walls step");
  assert.ok(!B.toolAllowedOnStep(3, "wall"));
  assert.ok(B.toolAllowedOnStep(2, "select"), "labeling in walls step");
  const src = fs.readFileSync(path.join(__dirname, "..", "builder.js"), "utf8");
  const down = src.slice(src.indexOf("function onPointerDown"),
    src.indexOf("function applyOutlineDrag"));
  assert.ok(down.includes("toolAllowedOnStep(entry.step, canvasTool)"),
    "pointer handler enforces step isolation");
  assert.ok(down.includes("outlineLocked(d)"),
    "pointer handler enforces outline lock");
  assert.ok(src.includes('"none"'), "read-only steps get no tool");

  // Outline lock transitions.
  assert.equal(B.outlineLocked(design(10, 4)), false);
  assert.equal(B.outlineLocked(design(10, 4, walls)), true);
  assert.equal(B.outlineLocked(B.emptyDesign()), false);
  const cleared = design(10, 4, walls, labels, doors);
  cleared.walls = [];
  assert.equal(B.outlineLocked(cleared), false, "clearing walls unlocks");

  // Labeling by room key, incl. relabel.
  const d = design(8, 5,
    [{ x1: 5, y1: 1, x2: 5, y2: 6 }, { x1: 5, y1: 3, x2: 9, y2: 3 }]);
  let rooms = B.roomsForDesign(d);
  assert.equal(rooms.length, 3);
  assert.ok(rooms.every((r) => !r.label));
  for (const [room, label] of [[rooms[0], "Living"], [rooms[1], "Kitchen"],
      [rooms[2], "Bathroom"]]) {
    assert.ok(B.labelRoomInDesign(d, room.key, label));
  }
  rooms = B.roomsForDesign(d);
  assert.deepEqual(rooms.map((r) => r.label).sort(),
    ["Bathroom", "Kitchen", "Living"]);
  assert.ok(B.labelRoomInDesign(d, rooms[0].key, "Bedroom"), "relabel");
  assert.equal(B.roomsForDesign(d).filter((r) => r.label === "Bedroom").length, 1);
  assert.equal(B.labelRoomInDesign(d, "99,99", "Living"), false);
  assert.equal(B.labelRoomInDesign(d, rooms[0].key, "Dungeon"), false);
});
