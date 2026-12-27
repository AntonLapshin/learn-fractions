"use strict";
/* =====================================================================
   Build-a-House — a Math game where the math is the building
   ---------------------------------------------------------------------
   MVP (patch #23): one house, three jobs (Foundation, Brick Wall,
   Fence & Gate), a lovable-sloppy trader whose receipts are sometimes
   overcharged, coins + stars, save/resume.

   Design rules (see the design plan):
   - The math decision IS the building decision (choose rows, brick
     sizes, pack sizes) — never "answer a quiz to unlock animation".
   - Mistakes are visible and repairable, never fatal. No soft-lock:
     sell-back, extra trader trips, and a client loan guarantee the
     house always gets finished.
   - FAST Grade 3 hard limits everywhere: denominators 2,3,4,5,6,8,
     10,12; factors <= 12; figures <= 12x12; rounding to 10/100.
     No adding unlike denominators, no decimals, no angle degrees.
   - Game decisions are logged with benchmark tags for the parent
     view, but game data NEVER feeds the FAST score estimate.
   - No child's name anywhere. Speech bubbles stay short.
   ===================================================================== */

/* ---------------- pure logic (tested in Node) ---------------- */

const BUILDER_JOBS = [
  { id: "foundation", icon: "🧱", title: "Foundation", material: "blocks",
    blurb: "Measure the slab, count the squares, buy blocks, lay the rows." },
  { id: "wall", icon: "🏠", title: "Brick Wall", material: "bricks",
    blurb: "Fill each row with fraction bricks. The gap tells the size." },
  { id: "fence", icon: "🚧", title: "Fence & Gate", material: "pickets",
    blurb: "Walk the boundary with a tape. Fence goes around, not inside." },
];
const BUILDER_PHASES = [
  { id: "plan", label: "📋 Plan" },
  { id: "buy", label: "🛒 Buy" },
  { id: "build", label: "🔨 Build" },
  { id: "inspect", label: "🔍 Inspect" },
  { id: "done", label: "⭐ Done" },
];
const BUILDER_FAST_DENOMS = [2, 3, 4, 5, 6, 8, 10, 12];
const START_BUDGET = { 1: 200, 2: 330 };
const LOAN_AMOUNT = 100;
const SELLBACK_PER_UNIT = { blocks: 1, bricks: 2, pickets: 1 };

const CATALOGS = {
  blocks: [
    { id: "single", label: "1 block", qty: 1, price: 3 },
    { id: "pack6", label: "Pack of 6 blocks", qty: 6, price: 15 },
    { id: "pack10", label: "Pack of 10 blocks", qty: 10, price: 20 },
  ],
  bricks: [
    { id: "single", label: "1 brick", qty: 1, price: 4 },
    { id: "pack6", label: "Box of 6 bricks", qty: 6, price: 18 },
    { id: "pack10", label: "Box of 10 bricks", qty: 10, price: 25 },
  ],
  pickets: [
    { id: "single", label: "1 picket", qty: 1, price: 3 },
    { id: "pack6", label: "Bundle of 6 pickets", qty: 6, price: 12 },
    { id: "pack10", label: "Bundle of 10 pickets", qty: 10, price: 25 },
  ],
};
const MATERIAL_LABEL = { blocks: "blocks", bricks: "bricks", pickets: "pickets" };

function builderRng(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickFrom = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function shuffled(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const gcd2 = (a, b) => (b ? gcd2(b, a % b) : Math.abs(a));
function fracAdd([n1, d1], [n2, d2]) {
  const n = n1 * d2 + n2 * d1, d = d1 * d2, g = gcd2(n, d) || 1;
  return [n / g, d / g];
}
const fracEq = (a, b) => a[0] * b[1] === b[0] * a[1];
const fracCmp = (a, b) => Math.sign(a[0] * b[1] - b[0] * a[1]);
const fracText = ([n, d]) => (d === 1 ? `${n}` : `${n}/${d}`);
const BUILDER_DENOM_WORDS = { 2: "half", 3: "third", 4: "fourth", 5: "fifth",
  6: "sixth", 8: "eighth", 10: "tenth", 12: "twelfth" };
const BUILDER_NUM_WORDS = ["zero", "one", "two", "three", "four", "five", "six",
  "seven", "eight", "nine", "ten", "eleven", "twelve"];
function fractionWordForm([n, d]) {
  const base = BUILDER_DENOM_WORDS[d] || `${d}th`;
  return `${BUILDER_NUM_WORDS[n] || n}-${base}${n === 1 ? "" : "s"}`;
}

/* Cheapest way to buy at least `need` units (small DP). Used for job
   allowances and the no-soft-lock economy simulation. */
function bestCost(need, catalog) {
  const maxQty = Math.max(...catalog.map((c) => c.qty));
  const dp = new Array(need + maxQty + 1).fill(Infinity);
  dp[0] = 0;
  for (let i = 0; i < dp.length; i++) {
    if (!isFinite(dp[i])) continue;
    for (const c of catalog) {
      const j = Math.min(dp.length - 1, i + c.qty);
      dp[j] = Math.min(dp[j], dp[i] + c.price);
    }
  }
  return Math.min(...dp.slice(need));
}

function generateJob(jobId, tier, seed) {
  const rng = builderRng(seed * 7919 + tier * 104729 + jobId.length * 31);
  if (jobId === "foundation") {
    const w = tier === 1 ? pickFrom(rng, [5, 6, 6, 7]) : pickFrom(rng, [7, 8, 8, 9]);
    const h = tier === 1 ? pickFrom(rng, [3, 4, 4, 5]) : pickFrom(rng, [5, 6]);
    const area = w * h;
    return { jobId, tier, seed, w, h, area, perimeter: 2 * (w + h),
      need: area, material: "blocks",
      allowance: bestCost(area, CATALOGS.blocks) + 16 };
  }
  if (jobId === "wall") {
    const rows = tier === 1 ? [
      { target: [1, 1], tray: [2, 4, 8], benchmark: "MA.3.FR.1.1",
        label: "Row 1: fill the whole row with quarter-bricks.",
        plannedPieces: 4 },
      { target: [1, 2], tray: [4, 8, 2], benchmark: "MA.3.FR.2.2",
        label: "Row 2: the gap is 1/2. Only smaller bricks are left!",
        plannedPieces: 2 },
      { target: [1, 3], tray: [6, 3, 2], benchmark: "MA.3.FR.2.1",
        label: "Row 3: the gap is 1/3. Which brick fits it exactly?",
        plannedPieces: 1 },
      { target: [5, 4], tray: [4, 2, 8], benchmark: "MA.3.FR.1.2",
        label: "Row 4: lay five quarter-bricks. Past one whole row!",
        plannedPieces: 5 },
    ] : [
      { target: [1, 1], tray: [3, 6, 12], benchmark: "MA.3.FR.1.1",
        label: "Row 1: fill the whole row with sixth-bricks.",
        plannedPieces: 6 },
      { target: [1, 3], tray: [6, 12, 3], benchmark: "MA.3.FR.2.2",
        label: "Row 2: the gap is 1/3. Only smaller bricks are left!",
        plannedPieces: 2 },
      { target: [1, 6], tray: [12, 6, 3], benchmark: "MA.3.FR.2.1",
        label: "Row 3: the gap is 1/6. Which brick fits it exactly?",
        plannedPieces: 1 },
      { target: [7, 6], tray: [6, 3, 12], benchmark: "MA.3.FR.1.2",
        label: "Row 4: lay seven sixth-bricks. Past one whole row!",
        plannedPieces: 7 },
    ];
    const need = rows.reduce((s, r) => s + r.plannedPieces, 0);
    return { jobId, tier, seed, rows, need, material: "bricks",
      allowance: bestCost(need, CATALOGS.bricks) + 14 };
  }
  if (jobId === "fence") {
    if (tier === 1) {
      const [w, h] = pickFrom(rng, [[8, 6], [9, 5], [10, 6], [11, 5], [8, 4]]);
      const gate = 4;
      const sides = [
        { len: w, label: "top" }, { len: h, label: "right" },
        { len: w, label: "bottom" }, { len: h, label: "left" },
      ];
      const perimeter = sides.reduce((s, x) => s + x.len, 0);
      return { jobId, tier, seed, shape: "rect", w, h, sides, gate,
        gateSide: 2, perimeter, need: perimeter - gate,
        material: "pickets",
        allowance: bestCost(perimeter - gate, CATALOGS.pickets) + 16 };
    }
    // L-shaped yard; side 3 is unlabeled and derived from opposite sides.
    const variant = pickFrom(rng, [
      { points: [[0, 0], [10, 0], [10, 5], [6, 5], [6, 8], [0, 8]],
        sides: [10, 5, 4, 3, 6, 8], unlabeled: 3, derive: "8 − 5" },
      { points: [[0, 0], [11, 0], [11, 4], [7, 4], [7, 9], [0, 9]],
        sides: [11, 4, 4, 5, 7, 9], unlabeled: 3, derive: "9 − 4" },
    ]);
    const gate = 4;
    const sides = variant.sides.map((len, i) => ({
      len, label: `side ${i + 1}`, unlabeled: i === variant.unlabeled,
    }));
    const perimeter = variant.sides.reduce((s, x) => s + x, 0);
    return { jobId, tier, seed, shape: "L", points: variant.points,
      sides, unlabeled: variant.unlabeled, derive: variant.derive,
      gate, gateSide: 0, perimeter, need: perimeter - gate,
      material: "pickets",
      allowance: bestCost(perimeter - gate, CATALOGS.pickets) + 16 };
  }
  throw new Error(`unknown builder job ${jobId}`);
}

function cartTotals(cart, catalog) {
  let items = 0, cost = 0;
  for (const item of catalog) {
    const qty = cart[item.id] || 0;
    items += qty * item.qty;
    cost += qty * item.price;
  }
  return { items, cost };
}

/* Trader receipt. ~60% correct, ~40% overcharged by exactly one of:
   wrong multiplication, shelf-price mismatch, or extra items added.
   The receipt total always equals the sum of its (wrong) lines, so
   checking line by line is the way to catch it. */
function makeReceipt(cart, catalog, rng, forceError) {
  const lines = catalog.filter((c) => (cart[c.id] || 0) > 0).map((c) => ({
    packId: c.id, label: c.label, packs: cart[c.id], qtyEach: c.qty,
    unitPrice: c.price, shelfPrice: c.price,
    lineTotal: cart[c.id] * c.price, trueLineTotal: cart[c.id] * c.price,
  }));
  const trueTotal = lines.reduce((s, l) => s + l.trueLineTotal, 0);
  let error = null;
  const wantError = forceError !== undefined ? forceError : rng() < 0.4;
  if (wantError && lines.length) {
    const idx = Math.floor(rng() * lines.length);
    const line = lines[idx];
    const type = pickFrom(rng, ["multiply", "price", "extra"]);
    if (type === "multiply") {
      line.lineTotal += line.unitPrice + pickFrom(rng, [0, 5, 10]);
    } else if (type === "price") {
      line.unitPrice += pickFrom(rng, [1, 2, 3]);
      line.lineTotal = line.packs * line.unitPrice;
    } else {
      line.packs += pickFrom(rng, [1, 2]);
      line.lineTotal = line.packs * line.unitPrice;
    }
    error = { type, lineIndex: idx, correctLineTotal: line.trueLineTotal,
      overcharge: line.lineTotal - line.trueLineTotal };
  }
  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  return { lines, total, trueTotal, error };
}

function estimateOptions(trueTotal, rng) {
  const rounded = Math.round(trueTotal / 10) * 10;
  const opts = new Set([rounded]);
  for (const d of [20, -20, 30, -10, 40]) {
    if (rounded + d > 0) opts.add(rounded + d);
    if (opts.size >= 4) break;
  }
  return { answer: rounded, options: shuffled(rng, [...opts]) };
}

function starsForJob(job, spec) {
  if (!job || job.phase !== "done") return 0;
  let stars = 1;
  if (job.netSpent <= spec.allowance && !job.loanUsed) stars++;
  if (job.sharpEye) stars++;
  return stars;
}

/* Worst-case economy check: even buying the most expensive way and
   paying every overcharge blind, the budget + loan recovery always
   covers the house. Returns the worst total spend for a tier. */
function worstCaseSpend(tier) {
  let sum = 0;
  for (const def of BUILDER_JOBS) {
    let worst = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const spec = generateJob(def.id, tier, seed);
      const catalog = CATALOGS[spec.material];
      const cost = spec.need * catalog[0].price;
      const overcharge = Math.max(...catalog.map((c) => c.price)) + 10;
      worst = Math.max(worst, cost + overcharge);
    }
    sum += worst;
  }
  return sum;
}
function carefulSpend(tier, seed = 7) {
  return BUILDER_JOBS.reduce((s, def) => {
    const spec = generateJob(def.id, tier, seed);
    return s + bestCost(spec.need, CATALOGS[spec.material]);
  }, 0);
}

function newBuilderState(seedBase = 1) {
  return {
    v: 1, house: 1, tier: 1, seedBase,
    coins: START_BUDGET[1], loans: 0, scrap: 0,
    inventory: { blocks: 0, bricks: 0, pickets: 0 },
    jobs: {}, bestStars: {}, log: [],
    receiptsChecked: 0, receiptsPaid: 0, overchargesCaught: 0,
  };
}
function validateBuilderState(raw) {
  if (!raw || typeof raw !== "object" || raw.v !== 1) return null;
  const s = Object.assign(newBuilderState(raw.seedBase || 1), raw);
  s.inventory = Object.assign({ blocks: 0, bricks: 0, pickets: 0 }, raw.inventory);
  s.jobs = raw.jobs && typeof raw.jobs === "object" ? raw.jobs : {};
  s.bestStars = raw.bestStars || {};
  s.log = Array.isArray(raw.log) ? raw.log.slice(-500) : [];
  if (!Number.isFinite(s.coins)) s.coins = START_BUDGET[s.tier] || START_BUDGET[1];
  return s;
}

/* ---------------- canvas core (patch #24) ----------------
   Integer-grid design kernel. 1 square = 5 ft = 25 sq ft, so a
   1,000 sq ft house is 40 squares and every decision stays inside
   Grade 3 FAST limits. Rooms are connected components of unit
   squares separated by wall edges — exact integer arithmetic only,
   T-junctions and partial walls handled naturally. */
const CANVAS_PLOT = { w: 18, h: 11, anchorX: 1, anchorY: 1 };
const CANVAS_ROOM_LABELS = ["Living", "Kitchen", "Bedroom", "Bathroom",
  "Hall", "Studio", "Playroom", "Porch"];
const CANVAS_ROOM_COLORS = ["#ffd9a0", "#b8ecdf", "#ffc2d9", "#c9d8ff",
  "#e6d7ff", "#fff3b0", "#c8f2c8", "#ffd6c2"];

function emptyDesign() {
  return { outline: null, walls: [], doors: [], labelAnchors: [] };
}
function cloneDesign(d) { return JSON.parse(JSON.stringify(d || emptyDesign())); }
function normalizeDesign(raw) {
  const d = emptyDesign();
  if (!raw || typeof raw !== "object") return d;
  if (raw.outline && Number.isFinite(raw.outline.w) && Number.isFinite(raw.outline.h)) {
    d.outline = {
      x: CANVAS_PLOT.anchorX, y: CANVAS_PLOT.anchorY,
      w: Math.max(1, Math.min(16, Math.round(raw.outline.w))),
      h: Math.max(1, Math.min(9, Math.round(raw.outline.h))),
    };
  }
  const segOk = (s) => s && [s.x1, s.y1, s.x2, s.y2].every(Number.isFinite) &&
    (s.x1 === s.x2) !== (s.y1 === s.y2);
  d.walls = (Array.isArray(raw.walls) ? raw.walls : []).filter(segOk)
    .map((s) => ({ x1: Math.round(s.x1), y1: Math.round(s.y1),
      x2: Math.round(s.x2), y2: Math.round(s.y2) })).slice(0, 80);
  d.doors = (Array.isArray(raw.doors) ? raw.doors : [])
    .filter((dr) => dr && Number.isFinite(dr.x) && Number.isFinite(dr.y) &&
      (dr.orient === "v" || dr.orient === "h"))
    .map((dr) => ({ x: Math.round(dr.x), y: Math.round(dr.y), orient: dr.orient }))
    .slice(0, 40);
  d.labelAnchors = (Array.isArray(raw.labelAnchors) ? raw.labelAnchors : [])
    .filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y) &&
      (CANVAS_ROOM_LABELS.includes(a.label) || a.label === "Bath"))
    .map((a) => ({ x: Math.round(a.x), y: Math.round(a.y),
      label: a.label === "Bath" ? "Bathroom" : a.label }))
    .slice(0, 24);
  return d;
}
const designArea = (d) => (d && d.outline ? d.outline.w * d.outline.h : 0);
const designPerimeter = (d) => (d && d.outline ? 2 * (d.outline.w + d.outline.h) : 0);
/* Paint cans: perimeter is in FEET, coverage is FEET per can, and part
   cans cannot be bought -- always round UP. (180 ft at 50 ft/can is
   3.6, so 4 cans; comparing the perimeter to the coverage instead was
   the patch #26 bug Anton hit.) */
function cansNeeded(perimeterFt, coverageFt) {
  if (!perimeterFt || !coverageFt) return 0;
  return Math.ceil(perimeterFt / coverageFt);
}
/* Step tool isolation (patch #27): each contract step owns exactly
   its tools. Paint and inspector are read-only on the canvas. The
   studio (brief = null) keeps every tool. */
const STEP_TOOLS = {
  1: ["outline"],
  2: ["wall", "select", "erase"],
  3: ["door", "erase"],
  4: [],
  5: [],
};
function toolAllowedOnStep(step, tool) {
  return (STEP_TOOLS[step] || []).includes(tool);
}
/* Once interior walls exist the outline is locked: resizing would
   silently destroy the rooms. Clearing all walls unlocks it. */
function outlineLocked(design) {
  const d = normalizeDesign(design);
  return !!(d.outline && d.walls.length > 0);
}
/* Name a room (by room key) in a design, replacing any old anchor in
   that room. Returns true when a room was labeled. */
function labelRoomInDesign(design, roomKey, label) {
  const rooms = roomsForDesign(design);
  const room = rooms.find((r) => r.key === roomKey);
  if (!room || !CANVAS_ROOM_LABELS.includes(label)) return false;
  design.labelAnchors = (design.labelAnchors || []).filter((a) =>
    !room.cellSet.has(`${a.x},${a.y}`));
  design.labelAnchors.push({ x: room.cells[0][0], y: room.cells[0][1], label });
  return true;
}

/* Unit edges blocked by walls. Vertical edge "v:x,y" separates cell
   (x-1,y) from (x,y); horizontal "h:x,y" separates (x,y-1) from (x,y). */
function wallEdgeSet(design) {
  const set = new Set();
  for (const s of design.walls || []) {
    if (s.x1 === s.x2) {
      const [a, b] = [Math.min(s.y1, s.y2), Math.max(s.y1, s.y2)];
      for (let y = a; y < b; y++) set.add(`v:${s.x1},${y}`);
    } else {
      const [a, b] = [Math.min(s.x1, s.x2), Math.max(s.x1, s.x2)];
      for (let x = a; x < b; x++) set.add(`h:${x},${s.y1}`);
    }
  }
  return set;
}
function roomsForDesign(design) {
  const d = normalizeDesign(design);
  if (!d.outline) return [];
  const { x: ox, y: oy, w, h } = d.outline;
  const edges = wallEdgeSet(d);
  const seen = new Set();
  const rooms = [];
  for (let y = oy; y < oy + h; y++) {
    for (let x = ox; x < ox + w; x++) {
      if (seen.has(`${x},${y}`)) continue;
      const cells = [];
      const queue = [[x, y]];
      seen.add(`${x},${y}`);
      while (queue.length) {
        const [cx, cy] = queue.pop();
        cells.push([cx, cy]);
        const next = [
          [cx - 1, cy, `v:${cx},${cy}`], [cx + 1, cy, `v:${cx + 1},${cy}`],
          [cx, cy - 1, `h:${cx},${cy}`], [cx, cy + 1, `h:${cx},${cy + 1}`],
        ];
        for (const [nx, ny, edge] of next) {
          if (nx < ox || ny < oy || nx >= ox + w || ny >= oy + h) continue;
          if (edges.has(edge) || seen.has(`${nx},${ny}`)) continue;
          seen.add(`${nx},${ny}`);
          queue.push([nx, ny]);
        }
      }
      cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
      const bx = Math.min(...xs), by = Math.min(...ys);
      const bw = Math.max(...xs) - bx + 1, bh = Math.max(...ys) - by + 1;
      const cellSet = new Set(cells.map((c) => c.join(",")));
      const anchor = d.labelAnchors.find((a) => cellSet.has(`${a.x},${a.y}`));
      const doorCount = d.doors.filter((dr) => {
        if (dr.orient === "v") {
          return cellSet.has(`${dr.x - 1},${dr.y}`) || cellSet.has(`${dr.x},${dr.y}`);
        }
        return cellSet.has(`${dr.x},${dr.y - 1}`) || cellSet.has(`${dr.x},${dr.y}`);
      }).length;
      rooms.push({
        key: `${cells[0][0]},${cells[0][1]}`, cells, cellSet,
        x: bx, y: by, w: bw, h: bh, area: cells.length,
        rectangular: cells.length === bw * bh,
        label: anchor ? anchor.label : "",
        labelAnchor: anchor || null, doorCount,
      });
    }
  }
  rooms.sort((a, b) => a.y - b.y || a.x - b.x);
  rooms.forEach((r, i) => { r.index = i; r.color = CANVAS_ROOM_COLORS[i % CANVAS_ROOM_COLORS.length]; });
  return rooms;
}
function reducedFrac(n, d) {
  const g = gcd2(n, d) || 1;
  return [n / g, d / g];
}
const roomFraction = (room, total) => (total ? reducedFrac(room.area, total) : [0, 1]);

const CANVAS_PAINTS = [
  { name: "Sunny Yellow", hex: "#f2c230" },
  { name: "Sky Blue", hex: "#4da3ff" },
  { name: "Coral Pink", hex: "#ff7f6b" },
  { name: "Mint Green", hex: "#3ecf8e" },
  { name: "Lavender", hex: "#9b7ff2" },
  { name: "Brick Red", hex: "#c6503c" },
];
const CANVAS_CONTRACTS = [
  { id: "contract1", icon: "🛖", title: "Tiny Cabin", animal: "rabbit",
    clientName: "Ruby the Rabbit" },
  { id: "contract2", icon: "🏡", title: "Family House", animal: "fox",
    clientName: "Felix the Fox" },
  { id: "contract3", icon: "🏘️", title: "Big House", animal: "bear",
    clientName: "Bruno the Bear" },
  { id: "contract4", icon: "🏰", title: "Grand House", animal: "penguin",
    clientName: "Pippa the Penguin" },
];
/* Brief variants per contract. The client states square feet and room
   fractions only -- never the derived square counts. Totals are
   multiples of 25 so the plan-the-squares step has an exact answer,
   and every variant is proven guillotine-partitionable by
   validateBrief across seeds in tests. */
const CANVAS_BRIEF_VARIANTS = {
  contract1: [
    { total: 24, rooms: [["Living", [1, 2]], ["Kitchen", [1, 4]], ["Bathroom", [1, 4]]] },
    { total: 20, rooms: [["Living", [1, 2]], ["Kitchen", [1, 4]], ["Bathroom", [1, 4]]] },
    { total: 30, rooms: [["Living", [1, 2]], ["Kitchen", [1, 3]], ["Bathroom", [1, 6]]] },
    { total: 24, rooms: [["Living", [3, 4]], ["Kitchen", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 24, rooms: [["Living", [1, 2]], ["Kitchen", [1, 3]], ["Bathroom", [1, 6]]] },
  ],
  contract2: [
    { total: 40, rooms: [["Living", [2, 4]], ["Kitchen", [1, 4]],
      ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 32, rooms: [["Living", [1, 2]], ["Kitchen", [1, 4]],
      ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 48, rooms: [["Living", [2, 4]], ["Kitchen", [1, 4]],
      ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 40, rooms: [["Living", [3, 8]], ["Kitchen", [3, 8]],
      ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 36, rooms: [["Living", [1, 2]], ["Kitchen", [1, 3]],
      ["Bedroom", [1, 12]], ["Bathroom", [1, 12]]] },
  ],
  contract3: [
    { total: 60, rooms: [["Living", [1, 3]], ["Kitchen", [1, 6]],
      ["Bedroom", [1, 6]], ["Bedroom", [1, 6]], ["Bathroom", [1, 6]]] },
    { total: 48, rooms: [["Living", [1, 2]], ["Kitchen", [1, 8]],
      ["Bedroom", [1, 8]], ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 64, rooms: [["Living", [3, 8]], ["Kitchen", [1, 8]],
      ["Bedroom", [1, 4]], ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
    { total: 60, rooms: [["Living", [1, 2]], ["Kitchen", [1, 6]],
      ["Bedroom", [1, 6]], ["Bathroom", [1, 12]], ["Hall", [1, 12]]] },
    { total: 56, rooms: [["Living", [3, 8]], ["Kitchen", [1, 8]],
      ["Bedroom", [1, 4]], ["Bedroom", [1, 8]], ["Bathroom", [1, 8]]] },
  ],
  contract4: [
    { total: 80, rooms: [["Living", [1, 4]], ["Kitchen", [1, 8]],
      ["Bedroom", [1, 8]], ["Bedroom", [1, 8]], ["Bathroom", [1, 8]],
      ["Playroom", [1, 4]]] },
    { total: 72, rooms: [["Living", [1, 3]], ["Kitchen", [1, 6]],
      ["Bedroom", [1, 6]], ["Bedroom", [1, 12]], ["Bathroom", [1, 12]],
      ["Playroom", [1, 6]]] },
    { total: 64, rooms: [["Living", [1, 4]], ["Kitchen", [1, 8]],
      ["Bedroom", [1, 8]], ["Bedroom", [1, 8]], ["Bathroom", [1, 8]],
      ["Playroom", [1, 4]]] },
    { total: 80, rooms: [["Living", [3, 8]], ["Kitchen", [1, 8]],
      ["Bedroom", [1, 8]], ["Bedroom", [1, 8]], ["Bathroom", [1, 8]],
      ["Hall", [1, 8]]] },
    { total: 72, rooms: [["Living", [1, 2]], ["Kitchen", [1, 6]],
      ["Bedroom", [1, 12]], ["Bedroom", [1, 12]], ["Bathroom", [1, 12]],
      ["Playroom", [1, 12]]] },
  ],
};
function briefForContract(contractId, seed = 0) {
  const s = Math.abs(Math.round(seed) || 0);
  const variants = CANVAS_BRIEF_VARIANTS[contractId] || CANVAS_BRIEF_VARIANTS.contract1;
  const v = variants[s % variants.length];
  const paint = CANVAS_PAINTS[(s + contractId.length) % CANVAS_PAINTS.length];
  return { contractId, seed: s, totalSquares: v.total,
    totalSqFt: v.total * 25, unit: "sqft", doorsEachRoom: true,
    paint: { ...paint, coverageFt: 50 },
    rooms: v.rooms.map(([label, frac]) => ({ label, frac,
      squares: v.total * frac[0] / frac[1] })) };
}
/* Can a w×h rectangle be guillotine-split into rooms of these areas? */
function canPartition(w, h, areas) {
  if (areas.length === 1) return areas[0] === w * h;
  if (areas.reduce((a, b) => a + b, 0) !== w * h) return false;
  const subsets = [];
  for (let mask = 1; mask < (1 << areas.length) - 1; mask++) {
    const a = areas.filter((_, i) => mask & (1 << i));
    const b = areas.filter((_, i) => !(mask & (1 << i)));
    subsets.push([a, b]);
  }
  for (const [a, b] of subsets) {
    const sumA = a.reduce((x, y) => x + y, 0);
    if (sumA % h === 0) {
      const w1 = sumA / h;
      if (w1 > 0 && w1 < w && canPartition(w1, h, a) && canPartition(w - w1, h, b)) return true;
    }
    if (sumA % w === 0) {
      const h1 = sumA / w;
      if (h1 > 0 && h1 < h && canPartition(w, h1, a) && canPartition(w, h - h1, b)) return true;
    }
  }
  return false;
}
function validateBrief(brief) {
  if (!brief || !brief.rooms || !brief.rooms.length) return false;
  if (brief.rooms.some((r) => !BUILDER_FAST_DENOMS.includes(r.frac[1]))) return false;
  if (brief.rooms.some((r) => !Number.isInteger(r.squares) || r.squares < 1)) return false;
  if (brief.rooms.reduce((s, r) => s + r.squares, 0) !== brief.totalSquares) return false;
  const areas = brief.rooms.map((r) => r.squares);
  for (let w = 2; w <= 16; w++) {
    if (brief.totalSquares % w) continue;
    const h = brief.totalSquares / w;
    if (h >= 2 && h <= 9 && canPartition(w, h, areas)) return true;
  }
  return false;
}
/* Pure constraint checker. Status: done | close | todo.
   Detail strings carry exact numbers for the inspector; the UI
   decides when to reveal them (prediction / declaration gating). */
function checkDesign(design, brief) {
  const d = normalizeDesign(design);
  const rooms = roomsForDesign(d);
  const area = designArea(d);
  const constraints = [];
  const areaLabel = `Area is ${brief.totalSqFt.toLocaleString("en-US")} sq ft`;
  constraints.push({
    id: "area", benchmark: "MA.3.GR.2.2", label: areaLabel,
    status: !d.outline ? "todo" : area === brief.totalSquares ? "done" : "close",
    detail: !d.outline ? "Drag from the anchor point to draw the house."
      : area === brief.totalSquares
        ? `${d.outline.w} × ${d.outline.h} = ${area} squares = ${brief.totalSqFt.toLocaleString("en-US")} sq ft. Exact!`
        : `${d.outline.w} × ${d.outline.h} = ${area} squares — ${Math.abs(area - brief.totalSquares)} square${Math.abs(area - brief.totalSquares) === 1 ? "" : "s"} ${area > brief.totalSquares ? "too big" : "too small"}.`,
  });
  const used = new Set();
  brief.rooms.forEach((req, ri) => {
    const exact = rooms.find((r) => !used.has(r.key) && r.label === req.label &&
      r.rectangular && r.area === req.squares);
    if (exact) used.add(exact.key);
    const labeled = rooms.filter((r) => r.label === req.label);
    const near = exact || labeled.find((r) => !used.has(r.key)) || null;
    if (near && !exact) used.add(near.key);
    const fracTxt = `${req.frac[0]}/${req.frac[1]}`;
    constraints.push({
      id: `room-${ri}`, benchmark: "MA.3.FR.1.1",
      label: `${req.label} is ${fracTxt} of the house`,
      status: exact ? "done" : near ? "close" : "todo",
      roomKey: near ? near.key : null,
      detail: exact
        ? `${req.label}: ${exact.w} × ${exact.h} = ${exact.area} squares. ${exact.area} of ${brief.totalSquares} is ${fracTxt}${fracEq(req.frac, reducedFrac(req.frac[0], req.frac[1])) && req.frac[0] > 1 && gcd2(req.frac[0], req.frac[1]) > 1 ? ` — same as ${fracText(reducedFrac(req.frac[0], req.frac[1]))}` : ""}.`
        : near
          ? `${req.label} is ${near.area} squares now (${fracText(roomFraction(near, area || brief.totalSquares))} of your house). The brief wants ${fracTxt} = ${req.squares} squares.${near.rectangular ? "" : " It is not a rectangle yet, either."}`
          : `No room labeled ${req.label} yet. ${fracTxt} of ${brief.totalSquares} squares is ${req.squares} squares.`,
    });
  });
  constraints.push({
    id: "rooms-exact", benchmark: "MA.3.FR.1.2",
    label: `Exactly ${brief.rooms.length} rooms, no leftover space`,
    status: !d.outline ? "todo"
      : rooms.length === brief.rooms.length && rooms.every((r) => r.label) ? "done" : "close",
    detail: !d.outline ? "Draw the outline first."
      : rooms.length === brief.rooms.length
        ? (rooms.every((r) => r.label)
          ? `${rooms.length} rooms and every square belongs to one.`
          : `${rooms.length} rooms, but one has no label yet. Tap it and name it.`)
        : `You have ${rooms.length} room${rooms.length === 1 ? "" : "s"}; the brief wants ${brief.rooms.length}. ${rooms.length < brief.rooms.length ? "Draw more walls to split." : "Erase a wall to join two rooms."}`,
  });
  if (brief.doorsEachRoom) {
    const missing = rooms.filter((r) => r.doorCount === 0);
    constraints.push({
      id: "doors", benchmark: "MA.3.GR.1.1",
      label: "Every room has a door",
      status: !d.outline || !rooms.length ? "todo" : missing.length ? "close" : "done",
      detail: !rooms.length ? "Split the house into rooms first."
        : missing.length
          ? `${missing.length} room${missing.length === 1 ? " has" : "s have"} no door. Use the door tool on a wall.`
          : "Every room can be entered. ",
    });
  }
  return { constraints, rooms, area,
    complete: constraints.every((c) => c.status === "done") };
}
function fractionImpossibleAdvice(design, brief) {
  const d = normalizeDesign(design);
  if (!d.outline) return "";
  const area = designArea(d);
  const bad = brief.rooms.find((r) => (area * r.frac[0]) % r.frac[1] !== 0);
  if (!bad) return "";
  return `A ${bad.frac[0]}/${bad.frac[1]} room cannot land on grid lines in a ${area}-square house — ${bad.frac[1]} does not split ${area} evenly. Try an outline whose area ${bad.frac[1]} divides, like ${brief.totalSquares} squares.`;
}

/* Socratic inspector (patch #26). Questions are generated from the
   ACTUAL design and brief; expected answers live here and in saved
   state, never in the rendered DOM before scoring. At least one
   skeptical challenge is always asked, even for a perfect design. */
function inspectorQuestions(design, brief, plan, paint) {
  const d = normalizeDesign(design);
  const rooms = roomsForDesign(d);
  const total = designArea(d);
  const o = d.outline || { w: 0, h: 0 };
  const bathroom = rooms.find((r) => r.label === "Bathroom");
  const livingReq = brief.rooms.find((r) => r.label === "Living") || brief.rooms[0];
  const living = rooms.find((r) => r.label === livingReq.label);
  const perimFt = designPerimeter(d) * 5;
  const coverage = (brief.paint && brief.paint.coverageFt) || 50;
  const planTxt = plan && plan.totalSquares
    ? `You planned ${plan.totalSquares} squares. Are you sure that is right? `
    : "";
  return [
    { id: "total-squares", benchmark: "MA.3.GR.2.2",
      prompt: `${planTxt}How many grid squares are in your whole house?`,
      fields: [{ key: "total", label: "squares in the whole house", expected: total }],
      pushback: "Count again — point at each square, row by row." },
    { id: "prove-outline", benchmark: "MA.3.GR.2.2", kind: "equation",
      prompt: "Prove it with an equation: use the outline's length and width to show how many squares the house has.",
      fields: [{ key: "length", label: "length (squares)", expected: o.w },
        { key: "width", label: "width (squares)", expected: o.h },
        { key: "answer", label: "squares in the house", expected: total }],
      pushback: "Walk your finger along the top edge and count, then down the side. Which operation counts rows of squares?" },
    { id: "bathroom-squares", benchmark: "MA.3.GR.2.2",
      prompt: "How many squares are in the bathroom?",
      fields: [{ key: "bathroom", label: "squares in the bathroom",
        expected: bathroom ? bathroom.area : 0 }],
      pushback: "Count only the squares inside the bathroom walls." },
    { id: "skeptical-fraction", benchmark: "MA.3.FR.1.1",
      prompt: `I don't think the ${livingReq.label.toLowerCase()} is ${fracText(livingReq.frac)} of the house. Prove it to me.`,
      fields: [{ key: "room", label: `${livingReq.label.toLowerCase()} squares`,
          expected: living ? living.area : 0 },
        { key: "whole", label: "squares in the whole house", expected: total }],
      pushback: "Count the room's squares first, then the whole house. Two counts." },
    { id: "perimeter-feet", benchmark: "MA.3.GR.2.4",
      prompt: "Now the outside walls. Each grid square is 5 ft wide. How long is the long side in feet, the short side in feet, and all the way around?",
      fields: [{ key: "longFt", label: "long side (ft)", expected: Math.max(o.w, o.h) * 5 },
        { key: "shortFt", label: "short side (ft)", expected: Math.min(o.w, o.h) * 5 },
        { key: "perimeterFt", label: "all the way around (ft)", expected: perimFt }],
      pushback: "Add the four sides one at a time: long, short, long, short." },
    { id: "paint-cans", benchmark: "MA.3.AR.1.1",
      prompt: `One can of paint covers ${coverage} ft of outside wall, and you cannot buy part of a can. How many cans does this house need?`,
      fields: [{ key: "cans", label: "cans needed",
        expected: cansNeeded(perimFt, coverage) }],
      pushback: `Skip-count by ${coverage} until you pass the wall length. The last can still counts.` },
  ];
}
function checkInspectorAnswer(question, values) {
  if (!question || !values) return false;
  if (question.kind === "equation") {
    // [length] [operator] [width] = [answer]: operands are the two
    // outline sides in either order, the operator must be ×, and the
    // answer must be the product.
    const [lenF, widF, ansF] = question.fields;
    const a = Number(values[lenF.key]);
    const b = Number(values[widF.key]);
    const ans = Number(values[ansF.key]);
    if (![a, b, ans].every(Number.isFinite)) return false;
    const sidesOk = (a === lenF.expected && b === widF.expected) ||
      (a === widF.expected && b === lenF.expected);
    return sidesOk && values.operator === "*" && ans === ansF.expected &&
      ans === a * b;
  }
  const got = question.fields.map((f) => Number(values[f.key]));
  if (got.some((n) => !Number.isFinite(n))) return false;
  const want = question.fields.map((f) => f.expected);
  if (got.every((n, i) => n === want[i])) return true;
  if (question.acceptSwapped && got.length === 2) {
    return got[0] === want[1] && got[1] === want[0];
  }
  return false;
}
/* Final inspector score, 0-100. Failures are named only here, after
   scoring -- this is the reveal. Never feeds the FAST estimate. */
function scoreDesign(design, brief, plan, paint, proof) {
  const d = normalizeDesign(design);
  const rooms = roomsForDesign(d);
  const check = checkDesign(d, brief);
  const failures = [];
  let points = 0;
  const add = (pts, ok, failMsg) => {
    if (ok) points += pts; else if (failMsg) failures.push(failMsg);
  };
  // Plan calculations (10)
  add(5, !!(plan && plan.squareSqFt === 25),
    `One grid square is 5 × 5 = 25 sq ft${plan && plan.squareSqFt ? `, not ${plan.squareSqFt}` : ""}.`);
  add(5, !!(plan && plan.totalSquares === brief.totalSquares),
    `A ${brief.totalSqFt.toLocaleString("en-US")} sq ft house needs ${brief.totalSquares} squares${plan && plan.totalSquares ? `, not ${plan.totalSquares}` : ""}.`);
  // Design area (15)
  const areaC = check.constraints.find((c) => c.id === "area");
  add(15, areaC.status === "done", `House size: ${areaC.detail}`);
  // Rooms (30, shared across brief rooms)
  const roomCs = check.constraints.filter((c) => c.id.startsWith("room-"));
  const perRoom = roomCs.length ? 30 / roomCs.length : 0;
  for (const c of roomCs) add(perRoom, c.status === "done", c.detail);
  // Exactly the brief rooms, labeled (10)
  const exactC = check.constraints.find((c) => c.id === "rooms-exact");
  add(10, exactC.status === "done", exactC.detail);
  // Doors (10)
  const doorsC = check.constraints.find((c) => c.id === "doors");
  if (doorsC) add(10, doorsC.status === "done", doorsC.detail);
  else points += 10;
  // Paint (15): right color, perimeter entry, enough cans, exact cans
  const perimFt = designPerimeter(d) * 5;
  const coverage = (brief.paint && brief.paint.coverageFt) || 50;
  const needed = cansNeeded(perimFt, coverage);
  const bought = paint && Number.isFinite(paint.cans) ? paint.cans : 0;
  add(4, !!(paint && brief.paint && paint.colorName === brief.paint.name),
    `The client asked for ${brief.paint ? brief.paint.name : "their color"} paint.`);
  add(4, !!(paint && paint.perimeterFt === perimFt),
    `The outside walls add up to ${perimFt} ft${paint && paint.perimeterFt ? ` — you wrote ${paint.perimeterFt} ft for the walls` : ""}.`);
  add(4, bought >= needed && needed > 0,
    `${bought} can${bought === 1 ? "" : "s"} will not cover ${perimFt} ft of wall at ${coverage} ft per can — the house needs ${needed}.`);
  add(3, bought === needed && needed > 0,
    bought > needed
      ? `${bought} cans is more than the house needs (${needed}).`
      : null);
  // Proof answers (10): full credit first try, half on the retry
  const proofList = Array.isArray(proof) ? proof : [];
  if (proofList.length) {
    const per = 10 / proofList.length;
    for (const pr of proofList) {
      if (pr && pr.correct && pr.attempts <= 1) points += per;
      else if (pr && pr.correct) points += per / 2;
    }
    const missed = proofList.filter((pr) => !pr || !pr.correct).length;
    if (missed) failures.push(`The inspector's proof questions: ${missed} still not proven.`);
  }
  points = Math.round(points);
  const compliant = areaC.status === "done" &&
    roomCs.every((c) => c.status === "done") &&
    exactC.status === "done" && (!doorsC || doorsC.status === "done") &&
    bought >= needed && needed > 0 &&
    !!(paint && brief.paint && paint.colorName === brief.paint.name);
  const stars = points >= 90 ? 3 : points >= 70 ? 2 : points >= 50 ? 1 : 0;
  return { points, max: 100, stars, compliant, failures,
    rooms: rooms.length, area: designArea(d) };
}

function newCanvasState() {
  return { v: 3, contracts: {}, studio: { design: emptyDesign(), undo: [], redo: [] },
    gallery: [], log: [], nextDesignId: 1 };
}
function defaultContractEntry() {
  return { seed: 0, design: emptyDesign(), undo: [], redo: [],
    agreed: false, step: 1, plan: { squareSqFt: null, totalSquares: null },
    paint: { colorName: "", perimeterFt: null, cans: null, done: false },
    inspector: null, completed: false, bestStars: 0, bestScore: 0,
    checks: 0, feedback: "" };
}
function normalizeContractEntry(raw) {
  const c = Object.assign(defaultContractEntry(), raw || {});
  c.design = normalizeDesign(c.design);
  c.seed = Math.abs(Math.round(c.seed) || 0);
  c.undo = Array.isArray(c.undo) ? c.undo.slice(-50).map(normalizeDesign) : [];
  c.redo = Array.isArray(c.redo) ? c.redo.slice(-50).map(normalizeDesign) : [];
  // Patch #24/#25 saves had no client/step state: an in-progress design
  // means the client was already met, so resume inside the flow.
  if (!raw || raw.agreed === undefined) c.agreed = !!c.design.outline;
  c.agreed = !!c.agreed;
  c.step = Math.max(1, Math.min(5, Math.round(c.step) || 1));
  const plan = (raw && raw.plan) || {};
  c.plan = {
    squareSqFt: Number.isFinite(plan.squareSqFt) ? plan.squareSqFt : null,
    totalSquares: Number.isFinite(plan.totalSquares) ? plan.totalSquares : null,
  };
  const paint = (raw && raw.paint) || {};
  c.paint = {
    colorName: typeof paint.colorName === "string" ? paint.colorName : "",
    perimeterFt: Number.isFinite(paint.perimeterFt) ? paint.perimeterFt : null,
    cans: Number.isFinite(paint.cans) ? paint.cans : null,
    done: !!paint.done,
    outlineKey: typeof paint.outlineKey === "string" ? paint.outlineKey : "",
  };
  c.inspector = raw && raw.inspector && Array.isArray(raw.inspector.questions)
    ? raw.inspector : null;
  c.completed = !!c.completed;
  c.bestStars = Math.max(0, Math.min(3, Math.round(c.bestStars) || 0));
  c.bestScore = Math.max(0, Math.min(100, Math.round(c.bestScore) || 0));
  c.checks = Math.max(0, Math.round(c.checks) || 0);
  c.feedback = typeof c.feedback === "string" ? c.feedback : "";
  delete c.predicted; delete c.revealed; delete c.declared; delete c.declaredCorrect;
  return c;
}
function validateCanvasState(raw) {
  if (!raw || typeof raw !== "object" || (raw.v !== 2 && raw.v !== 3)) return null;
  const s = Object.assign(newCanvasState(), raw);
  s.v = 3;
  s.contracts = {};
  const rawContracts = raw.contracts && typeof raw.contracts === "object"
    ? raw.contracts : {};
  for (const id of Object.keys(rawContracts)) {
    s.contracts[id] = normalizeContractEntry(rawContracts[id]);
  }
  s.studio = raw.studio && typeof raw.studio === "object" ? raw.studio : s.studio;
  s.studio.design = normalizeDesign(s.studio.design);
  s.studio.undo = Array.isArray(s.studio.undo) ? s.studio.undo.slice(-50).map(normalizeDesign) : [];
  s.studio.redo = Array.isArray(s.studio.redo) ? s.studio.redo.slice(-50).map(normalizeDesign) : [];
  s.gallery = (Array.isArray(raw.gallery) ? raw.gallery : []).slice(0, 24)
    .map((g) => ({ id: g.id, name: String(g.name || "My design").slice(0, 40),
      design: normalizeDesign(g.design) }));
  s.log = Array.isArray(raw.log) ? raw.log.slice(-500) : [];
  if (!Number.isFinite(s.nextDesignId)) s.nextDesignId = 1;
  return s;
}

/* ---------------- browser UI ---------------- */
const BuilderGame = (() => {
  const STORE_KEY = "builder.v1";
  let state = null;
  let ctx = null; // { navigate, awardStars, confetti, soundGood, soundTry, escapeHTML, confirmDialog }
  let container = null;

  const esc = (s) => (ctx && ctx.escapeHTML ? ctx.escapeHTML(String(s))
    : String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;",
      ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));

  function load() {
    if (state) return state;
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { raw = null; }
    state = validateBuilderState(raw) ||
      newBuilderState(1 + Math.floor(Math.random() * 100000));
    save();
    return state;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* private mode */ }
  }
  function logDecision(entry) {
    state.log.push({ ...entry, house: state.house, at: Date.now() });
    if (state.log.length > 500) state.log = state.log.slice(-500);
  }
  function jobDef(id) { return BUILDER_JOBS.find((j) => j.id === id); }
  function jobIndex(id) { return BUILDER_JOBS.findIndex((j) => j.id === id); }
  function isUnlocked(id) {
    const i = jobIndex(id);
    if (i === 0) return true;
    const prev = state.jobs[BUILDER_JOBS[i - 1].id];
    return !!(prev && prev.phase === "done");
  }
  function ensureJob(id) {
    load();
    if (!state.jobs[id]) {
      const seed = state.seedBase + state.house * 1000 + jobIndex(id) * 37;
      const spec = generateJob(id, state.tier, seed);
      state.jobs[id] = {
        phase: "plan", step: 0, spec, cart: {}, buyRound: 0,
        receipt: null, estimateDone: false, checkMode: false,
        fixLine: -1, spent: 0, netSpent: 0, sharpEye: false,
        loanUsed: false, sellbackDone: false, attempts: {}, hints: {},
        feedback: "", build: defaultBuild(id, spec),
      };
      save();
    }
    return state.jobs[id];
  }
  function defaultBuild(id, spec) {
    if (id === "foundation") return { rowsPlaced: 0 };
    if (id === "wall") return { row: 0, placed: [], rowsDone: [] };
    return { placedPerSide: spec.sides.map(() => 0) };
  }
  function totalStars() {
    return BUILDER_JOBS.reduce((s, j) => {
      const job = state.jobs[j.id];
      return s + (job && job.phase === "done" ? starsForJob(job, job.spec) : 0);
    }, 0);
  }
  function housesDone() {
    return BUILDER_JOBS.every((j) => {
      const job = state.jobs[j.id];
      return job && job.phase === "done";
    });
  }

  /* ---------- house scene (SVG side view) ---------- */
  function houseSVG(highlight) {
    load();
    const done = (id) => {
      const j = state.jobs[id];
      return j && j.phase === "done";
    };
    const cls = (id) => done(id) ? "bld-solid"
      : highlight === id ? "bld-ghost bld-pulse" : "bld-ghost";
    const brickLines = [];
    for (let r = 0; r < 5; r++) {
      brickLines.push(`<line x1="220" y1="${150 + r * 26}" x2="420" y2="${150 + r * 26}"/>`);
      for (let c = 0; c < 5; c++) {
        const x = 220 + c * 40 + (r % 2) * 20;
        if (x < 420) brickLines.push(`<line x1="${x}" y1="${150 + r * 26}" x2="${x}" y2="${176 + r * 26}"/>`);
      }
    }
    return `
    <svg class="bld-house" viewBox="0 0 640 360" role="img"
        aria-label="Your house plot. Finished parts are solid, the next job is dashed.">
      <circle cx="560" cy="52" r="30" class="bld-sun"/>
      <ellipse cx="110" cy="52" rx="52" ry="20" class="bld-cloud"/>
      <ellipse cx="470" cy="40" rx="42" ry="16" class="bld-cloud"/>
      <rect x="0" y="300" width="640" height="60" class="bld-ground"/>
      <g class="bld-tree"><rect x="66" y="238" width="14" height="64"/><circle cx="73" cy="216" r="38"/></g>
      <!-- fence -->
      <g class="${cls("fence")}">
        ${Array.from({ length: 15 }, (_, i) =>
          `<rect x="${28 + i * 40}" y="272" width="12" height="40" rx="3"/>`).join("")}
        <rect x="20" y="284" width="600" height="7"/>
      </g>
      <!-- foundation -->
      <g class="${cls("foundation")}">
        <rect x="200" y="278" width="240" height="26" rx="4"/>
        ${Array.from({ length: 6 }, (_, i) =>
          `<line x1="${240 + i * 40}" y1="278" x2="${240 + i * 40}" y2="304"/>`).join("")}
      </g>
      <!-- brick wall / house body -->
      <g class="${cls("wall")}">
        <rect x="220" y="150" width="200" height="128"/>
        <g class="bld-brick-lines">${brickLines.join("")}</g>
        <rect x="298" y="216" width="44" height="62" class="bld-door"/>
        <rect x="240" y="176" width="40" height="40" class="bld-window"/>
        <rect x="360" y="176" width="40" height="40" class="bld-window"/>
      </g>
      <!-- roof: a future job, always ghost in the MVP -->
      <g class="bld-ghost bld-future">
        <path d="M205 152 L320 78 L435 152 Z"/>
      </g>
      <text x="320" y="346" text-anchor="middle" class="bld-plot-label">House ${state.house}${state.tier > 1 ? " · trickier numbers" : ""}</text>
    </svg>`;
  }

  function mapCardHTML() {
    load(); loadCanvas();
    const doneCount = BUILDER_JOBS.filter((j) => {
      const job = state.jobs[j.id];
      return job && job.phase === "done";
    }).length;
    return `
    <h2 class="map-group">🏠 Build-a-House</h2>
    <section class="map">
      <button type="button" class="level-card bld-entry" data-builder="home"
          data-testid="builder-card">
        <span class="bld-entry-text">
          <span class="num">🏠</span>
          <h2>Build a House with Math</h2>
          <p>Design houses on a blueprint canvas for real client briefs —
          draw the outline, split rooms into fractions, check with the inspector.
          ${canvasState.gallery.length || doneCount ? `Training: <strong>${doneCount} of 3 jobs done</strong> · ${canvasState.gallery.length} saved design${canvasState.gallery.length === 1 ? "" : "s"}.` : "Your plot is waiting!"}</p>
          <span class="movie-entry-cta">📐 Open the design studio</span>
        </span>
        <span class="bld-entry-house">${houseSVG(BUILDER_JOBS[doneCount] && BUILDER_JOBS[doneCount].id)}</span>
      </button>
    </section>`;
  }

  /* ---------- shared bits ---------- */
  function speech(who, icon, text) {
    return `<div class="mascot-row bld-speech-row">
      <div class="mascot" aria-hidden="true">${icon}</div>
      <div class="speech"><strong>${esc(who)}:</strong> ${esc(text)}</div>
    </div>`;
  }
  function phasePills(job) {
    const cur = BUILDER_PHASES.findIndex((p) => p.id === job.phase);
    return `<div class="bld-phases" aria-label="Job steps">
      ${BUILDER_PHASES.map((p, i) =>
        `<span class="bld-phase ${i === cur ? "on" : i < cur ? "done" : ""}">${p.label}</span>`).join("")}
    </div>`;
  }
  function hud() {
    return `<div class="bld-hud">
      <span title="Builder coins">🪙 ${state.coins}</span>
      <span title="Stars this house">⭐ ${totalStars()} / 9</span>
      <span title="Materials you own">🎒 ${state.inventory.blocks} blocks · ${state.inventory.bricks} bricks · ${state.inventory.pickets} pickets</span>
      ${state.scrap ? `<span title="Scrap pile">🗑️ scrap ${state.scrap}</span>` : ""}
    </div>`;
  }
  function feedbackHTML(job) {
    return job.feedback
      ? `<p class="bld-feedback" role="status">${esc(job.feedback)}</p>` : "";
  }
  function hintButton(job, task) {
    if (!task.hint) return "";
    const shown = job.hints[task.id];
    return shown
      ? `<p class="bld-hint">🦉 Inspector: ${esc(task.hint)}</p>`
      : `<button type="button" class="btn ghost bld-hint-btn" data-act="hint" data-task="${task.id}">🦉 Ask the inspector</button>`;
  }

  /* ---------- tasks (plan & inspect steps) ---------- */
  function choiceOptions(rng, pairs) {
    return shuffled(rng, pairs.map(([label, value]) => ({ label, value })));
  }
  function planTasks(job) {
    const spec = job.spec;
    const rng = builderRng(spec.seed * 13 + 7);
    if (spec.jobId === "foundation") {
      const { w, h, area } = spec;
      return [
        { id: "measure", kind: "measure", benchmark: "MA.3.M.1.1",
          speech: "First, measure the slab with your tape.",
          hint: "Tap each tape button. The label shows the length." },
        { id: "count", kind: "number", benchmark: "MA.3.GR.2.1",
          speech: "Count the unit squares. How many blocks cover it?",
          answer: area, unit: "blocks",
          hint: `Count one row: ${w}. There are ${h} rows like it.`,
          explain: `${h} rows of ${w} is ${area} unit squares.` },
        { id: "area-eq", kind: "choice", benchmark: "MA.3.GR.2.2",
          speech: "Which multiplication finds the area?",
          options: choiceOptions(rng, [
            [`${h} × ${w} = ${area}`, "right"],
            [`${w} + ${h} = ${w + h}`, "add"],
            [`${w} + ${w} + ${h} + ${h} = ${spec.perimeter}`, "perim"],
            [`${h} × ${w + 1} = ${h * (w + 1)}`, "off"],
          ]),
          answer: "right",
          hint: "Area is rows times blocks in each row.",
          explain: `${h} rows × ${w} blocks = ${area} square units. The adding one is the walk around — that's perimeter, for the fence job!` },
        { id: "parallel", kind: "choice", benchmark: "MA.3.GR.1.1",
          speech: "Which sides of the slab are parallel?",
          visual: "rect-parallel",
          options: choiceOptions(rng, [
            ["Top and bottom sides", "right"],
            ["Top and right sides", "corner"],
            ["No sides are parallel", "none"],
          ]),
          answer: "right",
          hint: "Parallel sides never meet, like train tracks.",
          explain: "Top and bottom never meet — parallel. Top and right meet at a square corner — perpendicular." },
      ];
    }
    if (spec.jobId === "wall") {
      const t = spec.tier;
      const slip = t === 1 ? [3, 4] : [5, 6];
      const cmp = t === 1 ? [1, 3, 1, 6] : [1, 6, 1, 12];
      return [
        { id: "order-slip", kind: "choice", benchmark: "MA.3.FR.1.3",
          speech: `Order slip says: “${fractionWordForm(slip)} of a row.” Which bricks?`,
          options: choiceOptions(rng, [
            [`${slip[0]} bricks of 1/${slip[1]}`, "right"],
            [`${slip[1]} bricks of 1/${slip[0]}`, "swap"],
            [`1 brick of 1/${slip[1]}`, "one"],
          ]),
          answer: "right",
          hint: `Bottom number = piece size. Top number = how many pieces.`,
          explain: `${fractionWordForm(slip)} means ${slip[0]} pieces, each 1/${slip[1]} of the row.` },
        { id: "saw", kind: "saw", benchmark: "MA.3.FR.2.2",
          speech: "Watch the saw. Cutting changes the name, not the size.",
          hint: "Tap the saw. Same brick, smaller pieces, more of them." },
        { id: "tape", kind: "tape", benchmark: "MA.3.FR.2.1",
          speech: t === 1 ? "Mark 3/4 on the tape measure." : "Mark 5/6 on the tape measure.",
          target: slip, den: slip[1],
          hint: `Split 0 to 1 into ${slip[1]} equal jumps. Count ${slip[0]} jumps.`,
          explain: `${fracText(slip)} lives ${slip[0]} jumps of 1/${slip[1]} from zero.` },
        { id: "compare", kind: "choice", benchmark: "MA.3.FR.2.1",
          speech: `Which brick is bigger: 1/${cmp[1]} or 1/${cmp[3]}?`,
          options: choiceOptions(rng, [
            [`1/${cmp[1]} is bigger`, "right"],
            [`1/${cmp[3]} is bigger`, "wrong"],
            ["They are equal", "equal"],
          ]),
          answer: "right",
          hint: "Same top number: bigger bottom means smaller pieces.",
          explain: `Cut a row into ${cmp[3]} pieces and each piece is smaller than cutting into ${cmp[1]}. So 1/${cmp[1]} wins.` },
      ];
    }
    // fence
    const tasks = [
      { id: "walk", kind: "walk", benchmark: "MA.3.GR.2.3",
        speech: "Walk the boundary with your tape. Tap each side in order.",
        hint: "Start at the top. The running total grows as you walk." },
    ];
    if (spec.shape === "L") {
      const missing = spec.sides[spec.unlabeled].len;
      tasks.push({ id: "missing-side", kind: "choice", benchmark: "MA.3.GR.2.4",
        speech: "One side has no label. How long is it?",
        options: choiceOptions(rng, [
          [`${missing} units (${spec.derive})`, "right"],
          [`${missing + 2} units`, "big"],
          [`${Math.max(1, missing - 1)} units`, "small"],
        ]),
        answer: "right",
        hint: "Opposite sides must match up. Look at the full height.",
        explain: `The full side is ${spec.derive.split(" ")[0]}. The labeled part is ${spec.derive.split(" ")[2]}. So the missing part is ${spec.derive} = ${missing}.` });
    }
    tasks.push(
      { id: "perimeter", kind: "number", benchmark: "MA.3.GR.2.3",
        speech: "Add every side. What is the whole perimeter?",
        answer: spec.perimeter, unit: "units",
        hint: `Add them in pairs: ${spec.sides.map((s) => s.len).join(" + ")}.`,
        explain: `Walking all the way around is ${spec.perimeter} units. That is perimeter — fence around, not blanket inside.` },
      { id: "gate-unknown", kind: "number", benchmark: "MA.3.AR.2.3",
        speech: `Fence plus gate makes the perimeter. Fence is ${spec.need}. Gate is □.`,
        answer: spec.gate, unit: "units",
        hint: `${spec.need} + □ = ${spec.perimeter}. Count up from ${spec.need}.`,
        explain: `${spec.need} + ${spec.gate} = ${spec.perimeter}, so the gate is ${spec.gate} units wide.` },
      { id: "need", kind: "number", benchmark: "MA.3.AR.1.2",
        speech: "The gate needs no pickets. How many pickets do you buy?",
        answer: spec.need, unit: "pickets",
        hint: `Perimeter ${spec.perimeter} minus gate ${spec.gate}.`,
        explain: `${spec.perimeter} − ${spec.gate} = ${spec.need} pickets. One picket for each unit of fence.` },
      { id: "multiples", kind: "choice", benchmark: "MA.3.AR.3.2",
        speech: `Which bundle size can make exactly ${spec.need} pickets?`,
        options: choiceOptions(rng, [
          [`Bundles of ${[6, 4, 8].find((b) => spec.need % b === 0)}`, "right"],
          [`Bundles of ${[8, 5, 7, 9, 6].find((b) => spec.need % b !== 0)}`, "wrong"],
          ["Only singles work", "singles"],
        ]),
        answer: "right",
        hint: `Count by the bundle size. Do you land exactly on ${spec.need}?`,
        explain: (() => { const b = [6, 4, 8].find((x) => spec.need % x === 0);
          return `${spec.need} is a multiple of ${b}: ${spec.need / b} bundles of ${b} make exactly ${spec.need}.`; })() },
    );
    return tasks;
  }
  function inspectTasks(job) {
    const spec = job.spec;
    const rng = builderRng(spec.seed * 17 + 3);
    if (spec.jobId === "foundation") {
      return [
        { id: "recount", kind: "number", benchmark: "MA.3.GR.2.2",
          speech: "Inspector: recount the blocks. Rows times columns?",
          answer: spec.area, unit: "blocks",
          hint: `${spec.h} rows, ${spec.w} blocks in each row.`,
          explain: `${spec.h} × ${spec.w} = ${spec.area}. The slab is exact.` },
        { id: "corners", kind: "corner", benchmark: "MA.3.GR.1.1",
          speech: "Test every corner with the square-corner tool.",
          hint: "Tap each corner. A square corner fits the tool exactly." },
      ];
    }
    if (spec.jobId === "wall") {
      const t = spec.tier;
      const eq = t === 1 ? ["2/4", "1/2"] : ["2/6", "1/3"];
      return [
        { id: "equiv-check", kind: "choice", benchmark: "MA.3.FR.2.2",
          speech: `Inspector: is ${eq[0]} of a row the same as ${eq[1]}?`,
          options: choiceOptions(rng, [
            ["Yes — same length, different name", "right"],
            ["No — more pieces means more wall", "wrong"],
          ]),
          answer: "right",
          hint: "Look at row 2 of your wall. The gap never changed size.",
          explain: `${eq[0]} fills exactly the ${eq[1]} gap. Same amount, different name.` },
        { id: "count-pieces", kind: "number", benchmark: "MA.3.FR.1.2",
          speech: t === 1
            ? "Row 4 has five quarter-bricks. Five fourths is how many pieces?"
            : "Row 4 has seven sixth-bricks. Seven sixths is how many pieces?",
          answer: t === 1 ? 5 : 7, unit: "pieces",
          hint: "The top number counts the pieces.",
          explain: t === 1
            ? "5/4 is five pieces of 1/4 — one whole row and one more quarter."
            : "7/6 is seven pieces of 1/6 — one whole row and one more sixth." },
      ];
    }
    return [
      { id: "fence-or-area", kind: "choice", benchmark: "MA.3.GR.2.3",
        speech: "Inspector: did you build perimeter or area?",
        options: choiceOptions(rng, [
          ["Perimeter — fence around the edge", "right"],
          ["Area — blanket covering the inside", "wrong"],
        ]),
        answer: "right",
        hint: "Your pickets stand on the boundary, not all over the yard.",
        explain: "Fence around is perimeter. Covering the inside with squares would be area." },
      { id: "final-count", kind: "number", benchmark: "MA.3.AR.1.2",
        speech: `Pickets plus gate: ${spec.need} + ${spec.gate} = ?`,
        answer: spec.perimeter, unit: "units",
        hint: "That should match the perimeter you walked.",
        explain: `${spec.need} + ${spec.gate} = ${spec.perimeter}, the whole boundary. The fence reaches all the way around.` },
    ];
  }

  /* ---------- visuals for tasks ---------- */
  function foundationGrid(spec, rowsPlaced) {
    const cells = [];
    for (let r = 0; r < spec.h; r++) {
      for (let c = 0; c < spec.w; c++) {
        cells.push(`<span class="bld-cell ${rowsPlaced === undefined || r < rowsPlaced ? "filled" : ""}"></span>`);
      }
    }
    return `<div class="bld-grid" style="grid-template-columns:repeat(${spec.w},1fr)"
      role="img" aria-label="Foundation grid, ${spec.w} blocks wide and ${spec.h} rows tall">${cells.join("")}</div>
      <p class="bld-dim">${spec.w} blocks wide × ${spec.h} rows</p>`;
  }
  function rectVisual(spec, measured) {
    const w = 420, h = Math.round(420 * spec.h / spec.w);
    return `<svg class="bld-rect" viewBox="0 0 520 ${h + 90}" role="img"
        aria-label="Rectangle blueprint">
      <rect x="50" y="45" width="${w}" height="${h}" class="bld-blueprint"/>
      ${measured && measured.w ? `<text x="260" y="32" text-anchor="middle" class="bld-svg-label">${spec.w} units</text>` : ""}
      ${measured && measured.h ? `<text x="492" y="${45 + h / 2}" text-anchor="middle" class="bld-svg-label">${spec.h}</text>` : ""}
      ${[[50, 45], [470, 45], [470, 45 + h], [50, 45 + h]].map(([x, y]) =>
        `<path d="M ${x + (x === 50 ? 22 : -22)} ${y} L ${x + (x === 50 ? 22 : -22)} ${y + (y === 45 ? 22 : -22)} L ${x} ${y + (y === 45 ? 22 : -22)}" class="bld-right-mark"/>`).join("")}
    </svg>`;
  }
  function yardPoints(spec) {
    if (spec.shape === "L") return spec.points;
    return [[0, 0], [spec.w, 0], [spec.w, spec.h], [0, spec.h]];
  }
  function yardSVG(spec, opts = {}) {
    const pts = yardPoints(spec);
    const maxX = Math.max(...pts.map((p) => p[0]));
    const maxY = Math.max(...pts.map((p) => p[1]));
    const scale = Math.min(440 / maxX, 240 / maxY);
    const ox = 60, oy = 45;
    const P = pts.map(([x, y]) => [ox + x * scale, oy + y * scale]);
    const sides = spec.sides.map((side, i) => {
      const a = P[i], b = P[(i + 1) % P.length];
      const cx = P.reduce((sum, p) => sum + p[0], 0) / P.length;
      const cy = P.reduce((sum, p) => sum + p[1], 0) / P.length;
      let mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const dx = mx - cx, dy = my - cy;
      const dist = Math.hypot(dx, dy) || 1;
      mx += (dx / dist) * 20; my += (dy / dist) * 20 + 6;
      const placed = opts.placedPerSide ? opts.placedPerSide[i] : 0;
      const needSide = side.len - (i === spec.gateSide ? spec.gate : 0);
      const frac = needSide ? Math.min(1, placed / side.len) : 0;
      const fx = a[0] + (b[0] - a[0]) * frac, fy = a[1] + (b[1] - a[1]) * frac;
      const walked = opts.walked !== undefined && i < opts.walked;
      const isGate = i === spec.gateSide;
      return `
        <line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"
          class="bld-yard-side ${walked ? "walked" : ""} ${opts.currentSide === i ? "current" : ""}"/>
        ${frac > 0 ? `<line x1="${a[0]}" y1="${a[1]}" x2="${fx}" y2="${fy}" class="bld-fence-built"/>` : ""}
        <text x="${mx}" y="${my}" text-anchor="middle" class="bld-svg-label">
          ${side.unlabeled && !opts.revealMissing ? "?" : side.len}${isGate ? " (gate here)" : ""}</text>`;
    }).join("");
    return `<svg class="bld-yard" viewBox="0 0 560 ${oy + maxY * scale + 45}" role="img"
      aria-label="Yard outline with side lengths">${sides}</svg>`;
  }
  function brickBar(den, label) {
    return `<span class="bld-brick" style="width:${100 / den}%">${label || `1/${den}`}</span>`;
  }
  function wallRowHTML(spec, rowIdx, placed, rowsDone) {
    const row = spec.rows[rowIdx];
    const sum = placed.reduce((s, d) => fracAdd(s, [1, d]), [0, 1]);
    const targetW = (row.target[0] / row.target[1]) * 100;
    const scale = targetW > 100 ? 100 / targetW : 1;
    const pieces = placed.map((d) =>
      `<span class="bld-brick placed" style="width:${(100 / d) * scale}%">1/${d}</span>`).join("");
    const gapW = Math.max(0, targetW - (sum[0] / sum[1]) * 100) * scale;
    const over = fracCmp(sum, row.target) > 0;
    return `<div class="bld-wall">
      ${rowsDone.map((done, i) => `<div class="bld-row done-row">
        <span class="bld-row-label">Row ${i + 1} ✓</span>
        <span class="bld-row-track">${done.map((d) =>
          `<span class="bld-brick placed" style="width:${(100 / d) * (spec.rows[i].target[0] > spec.rows[i].target[1] ? spec.rows[i].target[1] / spec.rows[i].target[0] : 1)}%">1/${d}</span>`).join("")}</span>
      </div>`).join("")}
      <div class="bld-row">
        <span class="bld-row-label">Row ${rowIdx + 1}</span>
        <span class="bld-row-track ${over ? "over" : ""}">
          ${pieces}
          ${gapW > 0.5 ? `<span class="bld-gap" style="width:${gapW}%">gap</span>` : ""}
        </span>
      </div>
      <p class="bld-dim">Filled: ${placed.length && placed.every((d) => d === placed[0])
        ? `${placed.length}/${placed[0]}` : fracText(sum)} of a row · Goal: ${fracText(row.target)}${over ? " — too much! Take a brick down." : ""}</p>
    </div>`;
  }

  /* ---------- task rendering & answering ---------- */
  function taskState(job, task) {
    job.attempts[task.id] = job.attempts[task.id] || { tries: 0, done: false, custom: {} };
    return job.attempts[task.id];
  }
  function recordAnswer(job, task, correct) {
    const st = taskState(job, task);
    st.tries++;
    logDecision({ job: job.spec.jobId, phase: job.phase,
      benchmark: task.benchmark, tier: job.spec.tier,
      correctFirst: correct && st.tries === 1,
      correct, hint: !!job.hints[task.id], kind: task.kind });
    if (correct) st.done = true;
    return st;
  }
  function renderTask(job, task) {
    const st = taskState(job, task);
    let visual = "";
    if (job.spec.jobId === "foundation" && task.id !== "measure") {
      visual = task.visual === "rect-parallel"
        ? rectVisual(job.spec, { w: true, h: true })
        : foundationGrid(job.spec);
    }
    if (job.spec.jobId === "fence" && task.kind !== "walk") {
      visual = yardSVG(job.spec, { revealMissing: job.phase === "inspect" || !!taskState(job, { id: "missing-side" }).done });
    }
    let body = "";
    if (st.done) {
      body = `<p class="bld-explain">✅ ${esc(task.explain || "Done!")}</p>
        <div class="btn-row"><button type="button" class="btn" data-act="next-step" data-testid="next-step">Next ➜</button></div>`;
    } else if (task.kind === "choice") {
      body = `<div class="bld-choices">
        ${task.options.map((o, i) => `<button type="button" class="choice bld-choice"
          data-act="answer-choice" data-task="${task.id}" data-value="${i}">${esc(o.label)}</button>`).join("")}
      </div>`;
    } else if (task.kind === "number") {
      body = `<form class="bld-number-form" data-task="${task.id}">
        <label class="sr-only" for="bld-num">Your answer in ${esc(task.unit || "units")}</label>
        <input id="bld-num" data-testid="number-input" type="number" inputmode="numeric"
          min="0" max="999" autocomplete="off">
        <span class="bld-unit">${esc(task.unit || "")}</span>
        <button type="submit" class="btn" data-testid="number-check">Check</button>
      </form>`;
    } else if (task.kind === "measure") {
      const m = st.custom;
      body = `${rectVisual(job.spec, m)}
        <div class="btn-row">
          <button type="button" class="btn ghost" data-act="measure" data-side="w" ${m.w ? "disabled" : ""}>📏 Measure width</button>
          <button type="button" class="btn ghost" data-act="measure" data-side="h" ${m.h ? "disabled" : ""}>📏 Measure height</button>
          ${m.w && m.h ? `<button type="button" class="btn" data-act="next-step" data-testid="next-step">Next ➜</button>` : ""}
        </div>`;
    } else if (task.kind === "corner") {
      const tested = st.custom.tested || [];
      body = `${rectVisual(job.spec, { w: true, h: true })}
        <div class="btn-row">
          ${["top-left", "top-right", "bottom-right", "bottom-left"].map((c, i) =>
            `<button type="button" class="btn ghost" data-act="corner" data-corner="${i}"
              ${tested.includes(i) ? "disabled" : ""}>${tested.includes(i) ? "✓" : "📐"} ${c} corner</button>`).join("")}
          ${tested.length === 4 ? `<button type="button" class="btn" data-act="next-step" data-testid="next-step">Next ➜</button>` : ""}
        </div>
        ${tested.length ? `<p class="bld-explain">Square corner! It fits the tool exactly. (${tested.length} of 4)</p>` : ""}`;
    } else if (task.kind === "saw") {
      const stage = st.custom.stage || 0;
      const pieces = stage === 0 ? [2] : stage === 1 ? [4, 4] : [8, 8, 8, 8];
      body = `<div class="bld-saw-row" role="img" aria-label="A brick being cut into equal pieces">
          ${pieces.map((d) => brickBar(d)).join("")}
        </div>
        <p class="bld-dim">${stage === 0 ? "One half-brick: 1/2 of a row"
          : stage === 1 ? "Cut in half: 2/4 — same length!"
          : "Cut again: 4/8 — still the same length! 1/2 = 2/4 = 4/8"}</p>
        <div class="btn-row">
          ${stage < 2
            ? `<button type="button" class="btn coral" data-act="saw" data-testid="saw">🪚 Cut every piece in half</button>`
            : `<button type="button" class="btn" data-act="next-step" data-testid="next-step">Next ➜</button>`}
        </div>`;
    } else if (task.kind === "tape") {
      const den = task.den;
      body = `<div class="bld-tape" role="group" aria-label="Tape measure from 0 to 1">
        ${Array.from({ length: den + 1 }, (_, i) => `
          <button type="button" class="bld-tape-tick" style="left:${(i / den) * 100}%"
            data-act="tape" data-task="${task.id}" data-value="${i}"
            aria-label="Mark ${i === 0 ? "0" : i === den ? "1" : `${i}/${den}`}">
            <span>${i === 0 ? "0" : i === den ? "1" : `${i}/${den}`}</span>
          </button>`).join("")}
        <span class="bld-tape-line"></span>
      </div>`;
    } else if (task.kind === "walk") {
      const walked = st.custom.walked || 0;
      const total = job.spec.sides.slice(0, walked).reduce((s, x) => s + x.len, 0);
      body = `${yardSVG(job.spec, { walked, currentSide: walked })}
        <p class="bld-dim">Walked so far: <strong>${total} units</strong> (${walked} of ${job.spec.sides.length} sides)</p>
        <div class="btn-row">
          ${job.spec.sides.map((side, i) => `<button type="button" class="btn ghost"
            data-act="walk" data-side="${i}" ${i < walked ? "disabled" : ""}>
            ${i < walked ? "✓" : "👣"} ${esc(side.label)} side</button>`).join("")}
          ${walked === job.spec.sides.length
            ? `<button type="button" class="btn" data-act="next-step" data-testid="next-step">Next ➜</button>` : ""}
        </div>`;
    }
    return `<section class="card bld-card">
      ${speech(job.phase === "inspect" ? "Inspector" : "Builder",
        job.phase === "inspect" ? "🦉" : "👷", task.speech)}
      ${visual}
      ${body}
      ${feedbackHTML(job)}
      ${st.done ? "" : hintButton(job, task)}
    </section>`;
  }

  /* ---------- buy phase: shop, estimate, receipt ---------- */
  function needRemaining(job) {
    return Math.max(0, job.spec.need - state.inventory[job.spec.material]);
  }
  function renderBuy(job) {
    const spec = job.spec;
    const catalog = CATALOGS[spec.material];
    const totals = cartTotals(job.cart, catalog);
    const need = needRemaining(job);
    if (job.receipt) return renderReceipt(job);
    if (job.estimateTask) return renderEstimate(job);
    return `<section class="card bld-card">
      ${speech("Trader", "🧔", `Welcome! You need ${need} more ${MATERIAL_LABEL[spec.material]}.`)}
      <p class="big-text">Pick packs. Bigger packs can be cheaper for each one.
      You have <strong>🪙 ${state.coins}</strong> coins.</p>
      <div class="bld-shop">
        ${catalog.map((item) => `
        <div class="bld-shop-item">
          <div><strong>${esc(item.label)}</strong>
            <span class="bld-price">🪙 ${item.price}</span></div>
          <div class="bld-stepper">
            <button type="button" class="bld-step-btn" data-act="cart-minus"
              data-pack="${item.id}" aria-label="Remove one ${esc(item.label)}"
              ${(job.cart[item.id] || 0) === 0 ? "disabled" : ""}>−</button>
            <span class="bld-cart-qty" data-testid="qty-${item.id}">${job.cart[item.id] || 0}</span>
            <button type="button" class="bld-step-btn" data-act="cart-plus"
              data-pack="${item.id}" data-testid="plus-${item.id}"
              aria-label="Add one ${esc(item.label)}">+</button>
          </div>
        </div>`).join("")}
      </div>
      <p class="bld-dim" data-testid="cart-items">In your cart: ${totals.items} ${MATERIAL_LABEL[spec.material]} (need ${need})</p>
      ${feedbackHTML(job)}
      ${job.hints.shop ? `<p class="bld-hint">🦉 Inspector: Compare the price for each single one. A pack of 6 for 12 coins is 2 coins each.</p>`
        : `<button type="button" class="btn ghost bld-hint-btn" data-act="hint-shop">🦉 Ask the inspector</button>`}
      <div class="btn-row">
        <button type="button" class="btn coral" data-act="ask-receipt" data-testid="ask-receipt"
          ${totals.items >= need && totals.items > 0 ? "" : "disabled"}>🧾 Ask for the receipt</button>
        ${state.coins < 20 ? `<button type="button" class="btn ghost" data-act="loan">🤝 Ask the client for a loan (+${LOAN_AMOUNT})</button>` : ""}
      </div>
      ${totals.items < need ? `<p class="bld-dim">Add ${need - totals.items} more to cover the job.</p>` : ""}
    </section>`;
  }
  function renderEstimate(job) {
    const est = job.estimateTask;
    return `<section class="card bld-card">
      ${speech("Builder", "👷", "Before I look: about how much should it cost?")}
      <p class="big-text">Round your cart total to the nearest 10. That is your size-check.</p>
      <div class="bld-choices">
        ${est.options.map((o) => `<button type="button" class="choice bld-choice"
          data-act="estimate" data-value="${o}">About 🪙 ${o}</button>`).join("")}
      </div>
      ${feedbackHTML(job)}
    </section>`;
  }
  function renderReceipt(job) {
    const r = job.receipt;
    const canAfford = state.coins >= r.total;
    return `<section class="card bld-card">
      ${speech("Trader", "🧔", job.checkMode
        ? "Check every line. Tap a line that looks wrong."
        : "Here is your receipt, friend!")}
      <div class="bld-receipt" data-testid="receipt">
        <h3>🧾 Receipt</h3>
        ${r.lines.map((line, i) => `
          <button type="button" class="bld-receipt-line ${job.fixLine === i ? "fixing" : ""}"
            data-act="receipt-line" data-line="${i}" ${job.checkMode ? "" : "disabled"}>
            <span>${esc(line.label)} × ${line.packs} packs</span>
            <span>${line.packs} × 🪙${line.unitPrice} = <strong>🪙${line.lineTotal}</strong></span>
          </button>`).join("")}
        <div class="bld-receipt-total"><span>Total</span><strong>🪙 ${r.total}</strong></div>
        <p class="bld-dim">Your estimate was about 🪙 ${job.estimateTask ? job.estimateTask.answer : "—"}.
        You have 🪙 ${state.coins}.</p>
      </div>
      ${job.fixLine >= 0 ? `
        <form class="bld-number-form" data-fix-form="1">
          <label for="bld-fix">What should that line really cost?</label>
          <input id="bld-fix" data-testid="fix-input" type="number" inputmode="numeric" min="0" max="999">
          <span class="bld-unit">coins</span>
          <button type="submit" class="btn" data-testid="fix-check">Tell the trader</button>
        </form>` : ""}
      ${feedbackHTML(job)}
      <div class="btn-row">
        ${!job.checkMode && !job.receiptChecked ? `
          <button type="button" class="btn grape" data-act="check-receipt" data-testid="check-receipt">🔍 Check receipt</button>` : ""}
        ${job.checkMode ? `
          <button type="button" class="btn ghost" data-act="receipt-all-right" data-testid="all-right">✓ All lines look right</button>` : ""}
        ${!job.checkMode ? `
          <button type="button" class="btn" data-act="pay" data-testid="pay" ${canAfford ? "" : "disabled"}>
            🪙 Pay ${r.total} coins</button>` : ""}
        ${!canAfford && !job.checkMode ? `
          <button type="button" class="btn ghost" data-act="loan">🤝 Ask the client for a loan (+${LOAN_AMOUNT})</button>` : ""}
      </div>
    </section>`;
  }

  /* ---------- build phase ---------- */
  function renderBuild(job) {
    const spec = job.spec;
    if (spec.jobId === "foundation") {
      const placed = job.build.rowsPlaced;
      const blocksLeft = state.inventory.blocks;
      return `<section class="card bld-card">
        ${speech("Builder", "👷", `Lay the slab: ${spec.h} rows of ${spec.w} blocks.`)}
        ${foundationGrid(spec, placed)}
        <p class="bld-dim" data-testid="build-count">${placed} × ${spec.w} = ${placed * spec.w} blocks laid · ${blocksLeft} blocks left</p>
        ${feedbackHTML(job)}
        <div class="btn-row">
          ${placed < spec.h ? `<button type="button" class="btn coral" data-act="place-row" data-testid="place-row">🧱 Place a row of ${spec.w}</button>` : ""}
          ${placed > 0 && placed < spec.h ? `<button type="button" class="btn ghost" data-act="undo-row">↩ Take row back</button>` : ""}
          ${placed === spec.h ? `<button type="button" class="btn" data-act="to-inspect" data-testid="to-inspect">🔍 Call the inspector</button>` : ""}
        </div>
      </section>`;
    }
    if (spec.jobId === "wall") {
      const rowIdx = job.build.row;
      if (rowIdx >= spec.rows.length) {
        return `<section class="card bld-card">
          ${speech("Builder", "👷", "The wall is up! Every row is exact.")}
          ${wallRowHTML(spec, spec.rows.length - 1, [], job.build.rowsDone.slice(0, -1))}
          <div class="btn-row"><button type="button" class="btn" data-act="to-inspect" data-testid="to-inspect">🔍 Call the inspector</button></div>
        </section>`;
      }
      const row = spec.rows[rowIdx];
      const sum = job.build.placed.reduce((s, d) => fracAdd(s, [1, d]), [0, 1]);
      const complete = fracEq(sum, row.target);
      return `<section class="card bld-card">
        ${speech("Builder", "👷", row.label)}
        ${wallRowHTML(spec, rowIdx, job.build.placed, job.build.rowsDone)}
        <p class="bld-dim">Bricks left in your box: ${state.inventory.bricks}</p>
        <div class="bld-tray" role="group" aria-label="Brick tray">
          ${row.tray.map((d) => `<button type="button" class="bld-tray-btn"
            data-act="place-brick" data-den="${d}" data-testid="brick-${d}"
            ${complete ? "disabled" : ""}>
            <span class="bld-brick" style="width:${Math.round(150 / d)}px">${d >= 8 ? "" : `1/${d}`}</span>
            <span>place 1/${d}</span></button>`).join("")}
        </div>
        ${feedbackHTML(job)}
        <div class="btn-row">
          ${job.build.placed.length ? `<button type="button" class="btn ghost" data-act="undo-brick">↩ Take last brick down</button>` : ""}
          ${complete ? `<button type="button" class="btn" data-act="next-row" data-testid="next-row">
            ${rowIdx === spec.rows.length - 1 ? "Finish the wall ➜" : "Next row ➜"}</button>` : ""}
        </div>
      </section>`;
    }
    // fence
    const placed = job.build.placedPerSide;
    const totalPlaced = placed.reduce((s, x) => s + x, 0);
    const complete = totalPlaced >= spec.need;
    return `<section class="card bld-card">
      ${speech("Builder", "👷", "Stand the pickets on the boundary. Leave the gate gap!")}
      ${yardSVG(spec, { placedPerSide: placed, revealMissing: true })}
      <p class="bld-dim" data-testid="build-count">${totalPlaced} of ${spec.need} pickets standing · ${state.inventory.pickets} left in the bundle</p>
      ${feedbackHTML(job)}
      <div class="btn-row">
        ${spec.sides.map((side, i) => {
          const needSide = side.len - (i === spec.gateSide ? spec.gate : 0);
          const left = needSide - placed[i];
          return `<button type="button" class="btn ghost" data-act="place-pickets"
            data-side="${i}" data-testid="side-${i}" ${left <= 0 ? "disabled" : ""}>
            ${left <= 0 ? "✓" : "🚧"} ${esc(side.label)} side${left > 0 ? ` (${left} to go)` : ""}</button>`;
        }).join("")}
        ${totalPlaced > 0 && !complete ? `<button type="button" class="btn ghost" data-act="undo-pickets">↩ Take last pickets down</button>` : ""}
        ${complete ? `<button type="button" class="btn" data-act="to-inspect" data-testid="to-inspect">🔍 Call the inspector</button>` : ""}
      </div>
    </section>`;
  }

  /* ---------- done / home ---------- */
  function finishJob(job) {
    const spec = job.spec;
    // Sell back leftovers once, at a small loss.
    if (!job.sellbackDone) {
      job.sellbackDone = true;
      const leftover = state.inventory[spec.material];
      if (leftover > 0) {
        const back = leftover * SELLBACK_PER_UNIT[spec.material];
        state.coins += back;
        job.netSpent = job.spent - back;
        job.sellback = { leftover, back };
        state.inventory[spec.material] = 0;
      } else {
        job.netSpent = job.spent;
      }
    }
    job.phase = "done";
    const stars = starsForJob(job, spec);
    const prevBest = state.bestStars[spec.jobId] || 0;
    if (stars > prevBest) {
      state.bestStars[spec.jobId] = stars;
      if (ctx && ctx.awardStars) ctx.awardStars(stars - prevBest);
    }
    logDecision({ job: spec.jobId, phase: "done", benchmark: "job-complete",
      tier: spec.tier, correctFirst: true, correct: true, hint: false,
      kind: "done", stars, netSpent: job.netSpent });
    save();
    if (ctx && ctx.confetti) ctx.confetti(90);
    if (ctx && ctx.soundGood) ctx.soundGood();
  }
  function renderDone(job) {
    const spec = job.spec;
    const stars = starsForJob(job, spec);
    const idx = jobIndex(spec.jobId);
    const next = BUILDER_JOBS[idx + 1];
    return `<section class="card bld-card bld-done">
      ${speech("Inspector", "🦉", "Solid work. This part of the house is done!")}
      ${houseSVG(next && next.id)}
      <p class="bld-stars" data-testid="job-stars" aria-label="${stars} of 3 stars">
        ${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</p>
      <ul class="bld-star-reasons">
        <li>⭐ Finished the job</li>
        <li>${job.netSpent <= spec.allowance && !job.loanUsed ? "⭐" : "☆"}
          Within budget (spent 🪙 ${job.netSpent} of 🪙 ${spec.allowance} allowed)</li>
        <li>${job.sharpEye ? "⭐" : "☆"} Sharp Eye — checked the receipt like a detective</li>
      </ul>
      ${job.sellback ? `<p class="bld-dim">Sold back ${job.sellback.leftover} leftover ${MATERIAL_LABEL[spec.material]} for 🪙 ${job.sellback.back}.</p>` : ""}
      <p class="big-text">Coins left: <strong>🪙 ${state.coins}</strong></p>
      <div class="btn-row">
        ${next ? `<button type="button" class="btn coral" data-act="open-job" data-job="${next.id}" data-testid="next-job">
          Next job: ${next.icon} ${next.title} ➜</button>`
          : `<button type="button" class="btn coral" data-act="new-house" data-testid="new-house">
            🏠 Build another house (trickier numbers)</button>`}
        <button type="button" class="btn ghost" data-act="home">🔨 Training jobs</button>
      </div>
    </section>`;
  }
  function renderHome() {
    load();
    const nextJob = BUILDER_JOBS.find((j) => {
      const job = state.jobs[j.id];
      return !job || job.phase !== "done";
    });
    return `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-cact="canvas-home">📐 Design studio</button>
      <h1>🔨 Training Jobs</h1>
    </div>
    <section class="card bld-card cnv-root">
      ${speech("Builder", "👷", housesDone()
        ? "House finished! Want to build another one?"
        : "Plan it, buy it, check the receipt, build it.")}
      ${houseSVG(nextJob && nextJob.id)}
      ${hud()}
      <div class="bld-jobs">
        ${BUILDER_JOBS.map((def, i) => {
          const job = state.jobs[def.id];
          const done = job && job.phase === "done";
          const locked = !isUnlocked(def.id);
          const stars = done ? starsForJob(job, job.spec) : 0;
          return `<button type="button" class="level-card bld-job-card ${done ? "done" : ""}"
              data-act="open-job" data-job="${def.id}" data-testid="job-${def.id}"
              ${locked ? "disabled" : ""}>
            <span class="num">${i + 1}</span>
            ${done ? `<span class="done-badge">${"⭐".repeat(stars)}</span>` : ""}
            <span class="icon">${locked ? "🔒" : def.icon}</span>
            <h2>${def.title}</h2><p>${def.blurb}</p>
            <p><strong>${locked ? "Finish the job before this one"
              : done ? "Done — solid on the house ✓"
              : job ? `Keep going: ${BUILDER_PHASES.find((p) => p.id === job.phase).label}`
              : "Start this job ➜"}</strong></p>
          </button>`;
        }).join("")}
      </div>
      ${state.receiptsPaid ? `<p class="bld-dim">🧾 Receipts checked: ${state.receiptsChecked} of ${state.receiptsPaid} paid ·
        overcharges caught: ${state.overchargesCaught}</p>` : ""}
      <div class="btn-row">
        ${housesDone() ? `<button type="button" class="btn coral" data-act="new-house" data-testid="new-house">🏠 Build another house (trickier numbers)</button>` : ""}
        <button type="button" class="btn ghost" data-act="restart">↺ Start this house over</button>
      </div>
    </section>`;
  }
  function renderJob(id) {
    load();
    const def = jobDef(id);
    if (!def || !isUnlocked(id)) return renderHome();
    const job = ensureJob(id);
    let body = "";
    if (job.phase === "plan" || job.phase === "inspect") {
      const tasks = job.phase === "plan" ? planTasks(job) : inspectTasks(job);
      const task = tasks[Math.min(job.step, tasks.length - 1)];
      body = renderTask(job, task);
    } else if (job.phase === "buy") body = renderBuy(job);
    else if (job.phase === "build") body = renderBuild(job);
    else body = renderDone(job);
    return `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-act="home">🔨 Training jobs</button>
      <h1>${def.icon} ${def.title}</h1>
    </div>
    ${phasePills(job)}
    ${hud()}
    ${body}`;
  }

  /* ---------- actions ---------- */
  let currentJobId = null;
  function rerender() {
    if (!container) return;
    lastDragSVG = ""; lastRoomHTML = "";
    container.innerHTML = screen === "job" && currentJobId ? renderJob(currentJobId)
      : screen === "training" ? renderHome()
      : screen === "canvas-home" ? renderCanvasHome()
      : renderCanvasScreen();
    save(); saveCanvas();
  }
  function currentJob() { return currentJobId ? ensureJob(currentJobId) : null; }
  function currentTask(job) {
    const tasks = job.phase === "plan" ? planTasks(job) : inspectTasks(job);
    return tasks[Math.min(job.step, tasks.length - 1)];
  }
  function advanceStep(job) {
    const tasks = job.phase === "plan" ? planTasks(job) : inspectTasks(job);
    job.feedback = "";
    if (job.step < tasks.length - 1) {
      job.step++;
    } else if (job.phase === "plan") {
      job.phase = "buy"; job.step = 0;
    } else if (job.phase === "inspect") {
      finishJob(job);
    }
  }
  function wrongFeedback(job, task) {
    const st = taskState(job, task);
    job.feedback = st.tries >= 2 && task.hint
      ? `Not yet. Inspector hint: ${task.hint}`
      : "Not yet — look at the picture and try again. Mistakes are how builders learn.";
    if (ctx && ctx.soundTry) ctx.soundTry();
  }

  function onClick(e) {
    if (e.target.closest("[data-cact]")) { onCanvasClick(e); return; }
    if (!e.target.closest(".bld-card")) return;
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const act = el.dataset.act;
    load();
    const job = currentJob();

    if (act === "open-job") {
      const id = el.dataset.job;
      if (ctx && ctx.navigate) ctx.navigate({ view: "builder", job: id });
      else { currentJobId = id; rerender(); }
      return;
    }
    if (act === "home") {
      if (ctx && ctx.navigate) ctx.navigate({ view: "builder", job: "training" });
      else { currentJobId = null; screen = "training"; rerender(); }
      return;
    }
    if (act === "restart" || act === "new-house") {
      const doIt = () => {
        if (act === "new-house") {
          const keep = { bestStars: state.bestStars, log: state.log,
            receiptsChecked: state.receiptsChecked,
            receiptsPaid: state.receiptsPaid,
            overchargesCaught: state.overchargesCaught };
          const tier = Math.min(2, state.tier + 1);
          const house = state.house + 1;
          state = Object.assign(newBuilderState(state.seedBase + house * 131), keep);
          state.house = house; state.tier = tier;
          state.coins = START_BUDGET[tier];
        } else {
          const keep = { bestStars: state.bestStars, log: state.log };
          const { house, tier, seedBase } = state;
          state = Object.assign(newBuilderState(seedBase), keep);
          state.house = house; state.tier = tier;
          state.coins = START_BUDGET[tier];
        }
        currentJobId = null;
        if (ctx && ctx.navigate) ctx.navigate({ view: "builder", job: "training" });
        else { screen = "training"; rerender(); }
      };
      if (act === "restart" && ctx && ctx.confirmDialog) {
        ctx.confirmDialog({ title: "Start this house over?",
          message: "Coins, materials and job progress for this house will reset. Stars you already earned stay.",
          confirmLabel: "Start over", cancelLabel: "Keep building" })
          .then((ok) => { if (ok) doIt(); });
      } else doIt();
      return;
    }
    if (!job) return;
    const spec = job.spec;

    if (act === "hint") {
      const task = currentTask(job);
      if (!job.hints[task.id]) {
        job.hints[task.id] = true;
        logDecision({ job: spec.jobId, phase: job.phase,
          benchmark: task.benchmark, tier: spec.tier, correctFirst: false,
          correct: false, hint: true, kind: "hint" });
      }
      rerender(); return;
    }
    if (act === "hint-shop") { job.hints.shop = true; rerender(); return; }
    if (act === "next-step") { advanceStep(job); rerender(); return; }
    if (act === "answer-choice") {
      const task = currentTask(job);
      const chosen = task.options[+el.dataset.value];
      const correct = !!chosen && chosen.value === task.answer;
      recordAnswer(job, task, correct);
      job.feedback = correct ? "" : "";
      if (!correct) wrongFeedback(job, task);
      else if (ctx && ctx.soundGood) ctx.soundGood();
      rerender(); return;
    }
    if (act === "measure") {
      const task = currentTask(job);
      const st = taskState(job, task);
      st.custom[el.dataset.side] = true;
      if (st.custom.w && st.custom.h && !st.done) {
        recordAnswer(job, task, true);
        task.explain = `Width ${spec.w} units, height ${spec.h} units. Tape measures tell the truth.`;
        st.done = true;
      }
      job.feedback = "";
      rerender(); return;
    }
    if (act === "corner") {
      const task = currentTask(job);
      const st = taskState(job, task);
      st.custom.tested = st.custom.tested || [];
      if (!st.custom.tested.includes(+el.dataset.corner)) {
        st.custom.tested.push(+el.dataset.corner);
      }
      if (st.custom.tested.length === 4 && !st.done) {
        recordAnswer(job, task, true);
        task.explain = "All four corners are square corners. Opposite sides are parallel, neighbours are perpendicular.";
        st.done = true;
      }
      rerender(); return;
    }
    if (act === "saw") {
      const task = currentTask(job);
      const st = taskState(job, task);
      st.custom.stage = (st.custom.stage || 0) + 1;
      if (st.custom.stage >= 2 && !st.done) {
        recordAnswer(job, task, true);
        task.explain = "1/2 = 2/4 = 4/8. Cutting changes the name, never the amount.";
        st.done = true;
      }
      if (ctx && ctx.soundGood) ctx.soundGood();
      rerender(); return;
    }
    if (act === "tape") {
      const task = currentTask(job);
      const correct = +el.dataset.value === task.target[0];
      recordAnswer(job, task, correct);
      if (!correct) wrongFeedback(job, task);
      else if (ctx && ctx.soundGood) ctx.soundGood();
      job.feedback = correct ? "" : job.feedback;
      rerender(); return;
    }
    if (act === "walk") {
      const task = currentTask(job);
      const st = taskState(job, task);
      const walked = st.custom.walked || 0;
      if (+el.dataset.side === walked) {
        st.custom.walked = walked + 1;
        job.feedback = "";
        if (st.custom.walked === spec.sides.length && !st.done) {
          recordAnswer(job, task, true);
          task.explain = `You walked the whole boundary: ${spec.perimeter} units. That walk is the perimeter.`;
          st.done = true;
        }
      } else {
        job.feedback = "Walk in order, side by side, so no side is missed.";
        if (ctx && ctx.soundTry) ctx.soundTry();
      }
      rerender(); return;
    }

    /* buy */
    if (act === "cart-plus" || act === "cart-minus") {
      const id = el.dataset.pack;
      job.cart[id] = Math.max(0, (job.cart[id] || 0) + (act === "cart-plus" ? 1 : -1));
      job.feedback = "";
      rerender(); return;
    }
    if (act === "loan") {
      state.coins += LOAN_AMOUNT;
      state.loans++;
      job.loanUsed = true;
      job.feedback = `The client lends you ${LOAN_AMOUNT} coins. The house must go on!`;
      logDecision({ job: spec.jobId, phase: "buy", benchmark: "economy-loan",
        tier: spec.tier, correctFirst: false, correct: false, hint: false, kind: "loan" });
      rerender(); return;
    }
    if (act === "ask-receipt") {
      const catalog = CATALOGS[spec.material];
      const totals = cartTotals(job.cart, catalog);
      const rng = builderRng(spec.seed * 101 + job.buyRound * 17 + state.house);
      job.estimateTask = estimateOptions(totals.cost, rng);
      job.estimateTries = 0;
      job.feedback = "";
      rerender(); return;
    }
    if (act === "estimate") {
      const correct = +el.dataset.value === job.estimateTask.answer;
      job.estimateTries = (job.estimateTries || 0) + 1;
      logDecision({ job: spec.jobId, phase: "buy", benchmark: "MA.3.NSO.1.4",
        tier: spec.tier, correctFirst: correct && job.estimateTries === 1,
        correct, hint: false, kind: "estimate" });
      if (!correct) {
        job.feedback = "Round to the nearest 10. Look at the ones digit of your cart total.";
        if (ctx && ctx.soundTry) ctx.soundTry();
        rerender(); return;
      }
      const catalog = CATALOGS[spec.material];
      const rng = builderRng(spec.seed * 211 + job.buyRound * 31 + state.house * 7);
      job.receipt = makeReceipt(job.cart, catalog, rng);
      job.checkMode = false;
      job.receiptChecked = false;
      job.fixLine = -1;
      job.feedback = "";
      rerender(); return;
    }
    if (act === "check-receipt") {
      job.checkMode = true;
      job.feedback = "";
      rerender(); return;
    }
    if (act === "receipt-line") {
      if (!job.checkMode) return;
      const idx = +el.dataset.line;
      const r = job.receipt;
      if (r.error && r.error.lineIndex === idx) {
        job.fixLine = idx;
        job.feedback = "Good eye! That line looks wrong. What should it cost?";
      } else {
        job.feedback = "That line is correct. Check the others: packs × price.";
        logDecision({ job: spec.jobId, phase: "buy", benchmark: "MA.3.AR.2.2",
          tier: spec.tier, correctFirst: false, correct: false,
          hint: false, kind: "receipt-line" });
        if (ctx && ctx.soundTry) ctx.soundTry();
      }
      rerender(); return;
    }
    if (act === "receipt-all-right") {
      const r = job.receipt;
      if (r.error) {
        job.feedback = "Hmm, one line is hiding a mistake. Multiply each line again.";
        logDecision({ job: spec.jobId, phase: "buy", benchmark: "MA.3.AR.2.2",
          tier: spec.tier, correctFirst: false, correct: false,
          hint: false, kind: "receipt-all-right" });
        if (ctx && ctx.soundTry) ctx.soundTry();
      } else {
        job.checkMode = false;
        job.receiptChecked = true;
        job.sharpEye = true;
        job.feedback = "You checked every line — the receipt is honest. Sharp Eye!";
        logDecision({ job: spec.jobId, phase: "buy", benchmark: "MA.3.AR.2.2",
          tier: spec.tier, correctFirst: true, correct: true,
          hint: false, kind: "receipt-confirmed" });
        if (ctx && ctx.soundGood) ctx.soundGood();
      }
      rerender(); return;
    }
    if (act === "pay") {
      const r = job.receipt;
      if (state.coins < r.total) {
        job.feedback = "Not enough coins. Ask the client for a loan.";
        rerender(); return;
      }
      state.coins -= r.total;
      job.spent += r.total;
      const totals = cartTotals(job.cart, CATALOGS[spec.material]);
      state.inventory[spec.material] += totals.items;
      state.receiptsPaid++;
      if (job.receiptChecked) state.receiptsChecked++;
      const blindOvercharge = r.error && !job.receiptChecked ? r.error.overcharge : 0;
      logDecision({ job: spec.jobId, phase: "buy", benchmark: "MA.3.AR.1.2",
        tier: spec.tier, correctFirst: !blindOvercharge,
        correct: !blindOvercharge, hint: false,
        kind: blindOvercharge ? "pay-blind-overcharge" : "pay" });
      job.cart = {};
      job.receipt = null;
      job.estimateTask = null;
      job.buyRound++;
      job.phase = "build";
      job.feedback = blindOvercharge
        ? `Paid. Hmm — the trader kept ${blindOvercharge} extra coins. Checking the receipt catches that!`
        : "Paid! Materials delivered to your plot.";
      rerender(); return;
    }

    /* build */
    if (act === "place-row") {
      if (state.inventory.blocks < spec.w) {
        job.phase = "buy"; job.cart = {}; job.receipt = null; job.estimateTask = null;
        job.feedback = "Out of blocks! Back to the trader for more.";
      } else {
        state.inventory.blocks -= spec.w;
        job.build.rowsPlaced++;
        job.feedback = "";
        logDecision({ job: spec.jobId, phase: "build", benchmark: "MA.3.NSO.2.2",
          tier: spec.tier, correctFirst: true, correct: true, hint: false, kind: "place-row" });
      }
      rerender(); return;
    }
    if (act === "undo-row") {
      if (job.build.rowsPlaced > 0) {
        job.build.rowsPlaced--;
        state.inventory.blocks += spec.w;
      }
      rerender(); return;
    }
    if (act === "place-brick") {
      const den = +el.dataset.den;
      const row = spec.rows[job.build.row];
      if (state.inventory.bricks < 1) {
        job.phase = "buy"; job.cart = {}; job.receipt = null; job.estimateTask = null;
        job.feedback = "Out of bricks! Back to the trader for more.";
        rerender(); return;
      }
      state.inventory.bricks--;
      job.build.placed.push(den);
      const sum = job.build.placed.reduce((s, d) => fracAdd(s, [1, d]), [0, 1]);
      const cmp = fracCmp(sum, row.target);
      const exactPiece = row.plannedPieces === 1 && fracEq([1, den], row.target);
      logDecision({ job: spec.jobId, phase: "build", benchmark: row.benchmark,
        tier: spec.tier, correctFirst: cmp <= 0, correct: cmp <= 0,
        hint: false, kind: "place-brick" });
      if (cmp > 0) {
        state.scrap++;
        job.feedback = `Too big — 1/${den} overflows the gap. Take it down and try a smaller piece.`;
        if (ctx && ctx.soundTry) ctx.soundTry();
      } else if (cmp === 0) {
        job.feedback = exactPiece
          ? `Exact fit! 1/${den} fills the gap perfectly.`
          : `Row complete: ${fracText(sum)} of a row. Exact!`;
        if (ctx && ctx.soundGood) ctx.soundGood();
      } else {
        job.feedback = `Placed 1/${den}. Still a gap — keep filling.`;
      }
      rerender(); return;
    }
    if (act === "undo-brick") {
      if (job.build.placed.length) {
        job.build.placed.pop();
        state.inventory.bricks++;
        job.feedback = "";
      }
      rerender(); return;
    }
    if (act === "next-row") {
      job.build.rowsDone.push([...job.build.placed]);
      job.build.placed = [];
      job.build.row++;
      job.feedback = "";
      rerender(); return;
    }
    if (act === "place-pickets") {
      const i = +el.dataset.side;
      const side = spec.sides[i];
      const needSide = side.len - (i === spec.gateSide ? spec.gate : 0);
      const left = needSide - job.build.placedPerSide[i];
      const chunk = Math.min(4, left);
      if (state.inventory.pickets < chunk) {
        job.phase = "buy"; job.cart = {}; job.receipt = null; job.estimateTask = null;
        job.feedback = "Out of pickets! Back to the trader for more.";
        rerender(); return;
      }
      state.inventory.pickets -= chunk;
      job.build.placedPerSide[i] += chunk;
      job.lastSide = i;
      job.lastChunk = chunk;
      job.feedback = "";
      logDecision({ job: spec.jobId, phase: "build", benchmark: "MA.3.GR.2.3",
        tier: spec.tier, correctFirst: true, correct: true, hint: false, kind: "place-pickets" });
      rerender(); return;
    }
    if (act === "undo-pickets") {
      if (job.lastSide !== undefined && job.build.placedPerSide[job.lastSide] > 0) {
        const back = Math.min(job.lastChunk || 4, job.build.placedPerSide[job.lastSide]);
        job.build.placedPerSide[job.lastSide] -= back;
        state.inventory.pickets += back;
      }
      rerender(); return;
    }
    if (act === "to-inspect") {
      job.phase = "inspect";
      job.step = 0;
      job.feedback = "";
      rerender(); return;
    }
  }
  function onSubmit(e) {
    const form0 = e.target.closest("form");
    if (form0 && form0.closest(".cnv-root")) { onCanvasSubmit(e); return; }
    const form = form0;
    if (!form || !form.closest(".bld-card")) return;
    e.preventDefault();
    load();
    const job = currentJob();
    if (!job) return;
    if (form.dataset.fixForm) {
      const input = form.querySelector("#bld-fix");
      const value = Number(input && input.value);
      const r = job.receipt;
      const correct = r.error && value === r.error.correctLineTotal;
      logDecision({ job: job.spec.jobId, phase: "buy", benchmark: "MA.3.AR.2.2",
        tier: job.spec.tier, correctFirst: !!correct, correct: !!correct,
        hint: false, kind: "receipt-fix" });
      if (correct) {
        const line = r.lines[r.error.lineIndex];
        line.lineTotal = r.error.correctLineTotal;
        line.unitPrice = line.shelfPrice;
        line.packs = Math.round(r.error.correctLineTotal / line.shelfPrice);
        r.total = r.trueTotal;
        job.fixLine = -1;
        job.checkMode = false;
        job.receiptChecked = true;
        job.sharpEye = true;
        state.overchargesCaught++;
        job.feedback = `“Oops, my mistake!” says the trader. Fixed — you saved ${r.error.overcharge} coins. Sharp Eye!`;
        r.error = null;
        if (ctx && ctx.soundGood) ctx.soundGood();
      } else {
        job.feedback = "That is not the right line total. Multiply packs × shelf price.";
        if (ctx && ctx.soundTry) ctx.soundTry();
      }
      rerender(); return;
    }
    const task = currentTask(job);
    const input = form.querySelector("#bld-num");
    const value = Number(input && input.value);
    const correct = value === task.answer;
    recordAnswer(job, task, correct);
    if (!correct) wrongFeedback(job, task);
    else { job.feedback = ""; if (ctx && ctx.soundGood) ctx.soundGood(); }
    rerender();
  }

  /* ---------- canvas UI (patch #24) ---------- */
  const CANVAS_STORE_KEY = "builder.v3";
  const CANVAS_STORE_KEY_V2 = "builder.v2";
  const CONTRACT_IDS = CANVAS_CONTRACTS.map((c) => c.id);
  let canvasState = null;
  let screen = "canvas-home"; // canvas-home|contract1..4|studio|training|job
  let canvasTool = "outline";
  let selectedRoomKey = null;
  let drag = null; // {kind, startDesign, x1,y1,x2,y2, changed}
  let wallPreview = null;
  // Drag rendering: pointermove events are coalesced to one update per
  // animation frame, and only the SVG / changed panels are touched.
  // A full rerender() per move replaced the whole screen subtree and
  // replayed the card entrance animation -- the reported flicker.
  let dragFrame = 0;
  let pendingDragPoint = null;
  let lastDragSave = 0;
  let lastDragSVG = "";
  let lastRoomHTML = "";

  function loadCanvas() {
    if (canvasState) return canvasState;
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(CANVAS_STORE_KEY)); } catch { raw = null; }
    if (!raw) {
      // Migrate patch #24/#25 saves (builder.v2) into the v3 shape.
      try { raw = JSON.parse(localStorage.getItem(CANVAS_STORE_KEY_V2)); } catch { raw = null; }
    }
    canvasState = validateCanvasState(raw) || newCanvasState();
    saveCanvas();
    return canvasState;
  }
  function saveCanvas() {
    try { localStorage.setItem(CANVAS_STORE_KEY, JSON.stringify(canvasState)); } catch { /* private */ }
  }
  function logCanvas(entry) {
    loadCanvas();
    canvasState.log.push({ ...entry, at: Date.now() });
    if (canvasState.log.length > 500) canvasState.log = canvasState.log.slice(-500);
    saveCanvas();
  }
  function ensureContract(id) {
    loadCanvas();
    if (!canvasState.contracts[id]) {
      canvasState.contracts[id] = defaultContractEntry();
      saveCanvas();
    }
    return canvasState.contracts[id];
  }
  function canvasEntry() {
    loadCanvas();
    if (screen === "studio") return canvasState.studio;
    if (CONTRACT_IDS.includes(screen)) return ensureContract(screen);
    return null;
  }
  function currentBrief() {
    if (!CONTRACT_IDS.includes(screen)) return null;
    return briefForContract(screen, ensureContract(screen).seed);
  }
  function pushUndo(entry) {
    entry.undo.push(cloneDesign(entry.design));
    if (entry.undo.length > 50) entry.undo = entry.undo.slice(-50);
    entry.redo = [];
  }
  function mergeWalls(design) {
    const edges = [...wallEdgeSet(design)];
    const walls = [];
    const used = new Set();
    const parsed = edges.map((e) => {
      const [orient, rest] = e.split(":");
      const [x, y] = rest.split(",").map(Number);
      return { orient, x, y, key: e };
    });
    for (const e of parsed) {
      if (used.has(e.key)) continue;
      let end = e.orient === "v" ? e.y + 1 : e.x + 1;
      for (;;) {
        const nextKey = e.orient === "v" ? `v:${e.x},${end}` : `h:${end},${e.y}`;
        if (!edges.includes(nextKey)) break;
        used.add(nextKey);
        end++;
      }
      used.add(e.key);
      walls.push(e.orient === "v"
        ? { x1: e.x, y1: e.y, x2: e.x, y2: end }
        : { x1: e.x, y1: e.y, x2: end, y2: e.y });
    }
    design.walls = walls;
    // Doors on edges that no longer have a wall (and are not the
    // outline boundary) are removed with the wall.
    if (design.outline) {
      const o = design.outline;
      const edgeSet = wallEdgeSet(design);
      design.doors = design.doors.filter((dr) => {
        const onBoundary = dr.orient === "v"
          ? (dr.x === o.x || dr.x === o.x + o.w) && dr.y >= o.y && dr.y < o.y + o.h
          : (dr.y === o.y || dr.y === o.y + o.h) && dr.x >= o.x && dr.x < o.x + o.w;
        return onBoundary || edgeSet.has(`${dr.orient}:${dr.x},${dr.y}`);
      });
      design.labelAnchors = design.labelAnchors.filter((a) =>
        a.x >= o.x && a.x < o.x + o.w && a.y >= o.y && a.y < o.y + o.h);
    }
  }
  function afterCanvasChange() {
    // No auto-completion and no status hints during design (patch #26):
    // only the end-of-job inspector scores the design.
    saveCanvas();
  }
  function mutateCanvas(fn) {
    const entry = canvasEntry();
    if (!entry) return;
    pushUndo(entry);
    fn(entry.design);
    mergeWalls(entry.design);
    afterCanvasChange();
    rerender();
  }

  const CNV = { cell: 36, ox: 62, oy: 62, w: 760, h: 540 };
  const gx2px = (gx) => CNV.ox + gx * CNV.cell;
  const gy2px = (gy) => CNV.oy + gy * CNV.cell;
  function designSVGParts(design, opts = {}) {
    const d = normalizeDesign(design);
    const rooms = roomsForDesign(d);
    const brief = opts.brief || null;
    const staticParts = [];
    const parts = [];
    staticParts.push(`<defs><pattern id="cnv-hatch" width="10" height="10" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="rgba(255,255,255,.25)"/><line x1="0" y1="0" x2="0" y2="10" stroke="rgba(90,60,140,.45)" stroke-width="3"/></pattern></defs>`);
    // plot + grid
    staticParts.push(`<rect x="${gx2px(0)}" y="${gy2px(0)}" width="${CANVAS_PLOT.w * CNV.cell}" height="${CANVAS_PLOT.h * CNV.cell}" class="cnv-plot"/>`);
    for (let x = 0; x <= CANVAS_PLOT.w; x++) {
      staticParts.push(`<line x1="${gx2px(x)}" y1="${gy2px(0)}" x2="${gx2px(x)}" y2="${gy2px(CANVAS_PLOT.h)}" class="cnv-grid"/>`);
    }
    for (let y = 0; y <= CANVAS_PLOT.h; y++) {
      staticParts.push(`<line x1="${gx2px(0)}" y1="${gy2px(y)}" x2="${gx2px(CANVAS_PLOT.w)}" y2="${gy2px(y)}" class="cnv-grid"/>`);
    }
    // rooms
    for (const room of rooms) {
      const unlabeled = !room.label && rooms.length > 1;
      for (const [cx, cy] of room.cells) {
        parts.push(`<rect x="${gx2px(cx)}" y="${gy2px(cy)}" width="${CNV.cell}" height="${CNV.cell}" fill="${room.color}" class="cnv-room-cell"/>`);
        if (unlabeled) {
          parts.push(`<rect x="${gx2px(cx)}" y="${gy2px(cy)}" width="${CNV.cell}" height="${CNV.cell}" fill="url(#cnv-hatch)" pointer-events="none"/>`);
        }
      }
      if (selectedRoomKey === room.key && opts.interactive) {
        parts.push(`<rect x="${gx2px(room.x) + 3}" y="${gy2px(room.y) + 3}" width="${room.w * CNV.cell - 6}" height="${room.h * CNV.cell - 6}" class="cnv-selected"/>`);
      }
      const cxp = gx2px(room.x + room.w / 2), cyp = gy2px(room.y + room.h / 2);
      // Room fractions are the builder's own work on contracts;
      // only the free-design studio prints them.
      const showFrac = !!opts.studio;
      const total = designArea(d);
      const fracTxt = showFrac && total
        ? ` · ${fracText(roomFraction(room, total))}` : "";
      if (rooms.length > 1 || room.label) {
        if (room.h === 1) {
          parts.push(`<text x="${cxp}" y="${cyp + 6}" text-anchor="middle" class="cnv-room-label cnv-room-label-small">${esc(room.label || "Room?")} ${room.w} × ${room.h}${fracTxt}</text>`);
        } else if (room.w === 1) {
          parts.push(`<text x="${cxp}" y="${cyp}" text-anchor="middle" class="cnv-room-label cnv-room-label-small" transform="rotate(-90 ${cxp} ${cyp})">${esc(room.label || "Room?")} ${room.w} × ${room.h}${fracTxt}</text>`);
        } else {
          parts.push(`<text x="${cxp}" y="${cyp - 2}" text-anchor="middle" class="cnv-room-label">${esc(room.label || "Room?")}</text>`);
          parts.push(`<text x="${cxp}" y="${cyp + 20}" text-anchor="middle" class="cnv-room-dim">${room.w} × ${room.h}${fracTxt}</text>`);
        }
      }
    }
    // walls
    for (const s of d.walls) {
      parts.push(`<line x1="${gx2px(s.x1)}" y1="${gy2px(s.y1)}" x2="${gx2px(s.x2)}" y2="${gy2px(s.y2)}" class="cnv-wall"/>`);
      const len = Math.abs(s.x2 - s.x1) + Math.abs(s.y2 - s.y1);
      if (len >= 2) {
        const lx = s.x1 === s.x2 ? gx2px(s.x1) + 13 : gx2px(Math.min(s.x1, s.x2)) + 16;
        const ly = s.y1 === s.y2 ? gy2px(s.y1) - 9 : gy2px(Math.min(s.y1, s.y2)) + 20;
        parts.push(`<text x="${lx}" y="${ly}" text-anchor="middle" class="cnv-seg-label">${len}</text>`);
      }
    }
    if (wallPreview) {
      parts.push(`<line x1="${gx2px(wallPreview.x1)}" y1="${gy2px(wallPreview.y1)}" x2="${gx2px(wallPreview.x2)}" y2="${gy2px(wallPreview.y2)}" class="cnv-wall-preview"/>`);
    }
    // doors: gap + leaf + swing arc
    for (const dr of d.doors) {
      if (dr.orient === "v") {
        const x = gx2px(dr.x), y = gy2px(dr.y);
        parts.push(`<line x1="${x}" y1="${y + 4}" x2="${x}" y2="${y + CNV.cell - 4}" class="cnv-door-gap"/>`);
        parts.push(`<line x1="${x}" y1="${y + 4}" x2="${x + CNV.cell - 8}" y2="${y + 4}" class="cnv-door-leaf"/>`);
        parts.push(`<path d="M ${x + CNV.cell - 8} ${y + 4} A ${CNV.cell - 8} ${CNV.cell - 8} 0 0 1 ${x} ${y + CNV.cell - 4}" class="cnv-door-arc"/>`);
      } else {
        const x = gx2px(dr.x), y = gy2px(dr.y);
        parts.push(`<line x1="${x + 4}" y1="${y}" x2="${x + CNV.cell - 4}" y2="${y}" class="cnv-door-gap"/>`);
        parts.push(`<line x1="${x + 4}" y1="${y}" x2="${x + 4}" y2="${y + CNV.cell - 8}" class="cnv-door-leaf"/>`);
        parts.push(`<path d="M ${x + 4} ${y + CNV.cell - 8} A ${CNV.cell - 8} ${CNV.cell - 8} 0 0 1 ${x + CNV.cell - 4} ${y}" class="cnv-door-arc"/>`);
      }
    }
    // outline + dimensions outside the shape
    if (d.outline) {
      const o = d.outline;
      if (opts.paintHex) {
        parts.push(`<rect x="${gx2px(o.x) - 7}" y="${gy2px(o.y) - 7}" width="${o.w * CNV.cell + 14}" height="${o.h * CNV.cell + 14}" class="cnv-paint-wall" stroke="${opts.paintHex}"/>`);
      }
      parts.push(`<rect x="${gx2px(o.x)}" y="${gy2px(o.y)}" width="${o.w * CNV.cell}" height="${o.h * CNV.cell}" class="cnv-outline"/>`);
      const topY = gy2px(o.y) - 26;
      parts.push(`<line x1="${gx2px(o.x)}" y1="${topY}" x2="${gx2px(o.x + o.w)}" y2="${topY}" class="cnv-dim-line"/>`);
      parts.push(`<line x1="${gx2px(o.x)}" y1="${topY - 6}" x2="${gx2px(o.x)}" y2="${topY + 6}" class="cnv-dim-line"/>`);
      parts.push(`<line x1="${gx2px(o.x + o.w)}" y1="${topY - 6}" x2="${gx2px(o.x + o.w)}" y2="${topY + 6}" class="cnv-dim-line"/>`);
      parts.push(`<text x="${gx2px(o.x + o.w / 2)}" y="${topY - 10}" text-anchor="middle" class="cnv-dim-label">${o.w} squares${opts.studio ? ` · ${o.w * 5} ft` : ""}</text>`);
      const leftX = gx2px(o.x) - 26;
      parts.push(`<line x1="${leftX}" y1="${gy2px(o.y)}" x2="${leftX}" y2="${gy2px(o.y + o.h)}" class="cnv-dim-line"/>`);
      parts.push(`<line x1="${leftX - 6}" y1="${gy2px(o.y)}" x2="${leftX + 6}" y2="${gy2px(o.y)}" class="cnv-dim-line"/>`);
      parts.push(`<line x1="${leftX - 6}" y1="${gy2px(o.y + o.h)}" x2="${leftX + 6}" y2="${gy2px(o.y + o.h)}" class="cnv-dim-line"/>`);
      parts.push(`<text x="${leftX - 12}" y="${gy2px(o.y + o.h / 2)}" text-anchor="middle" class="cnv-dim-label" transform="rotate(-90 ${leftX - 12} ${gy2px(o.y + o.h / 2)})">${o.h} squares${opts.studio ? ` · ${o.h * 5} ft` : ""}</text>`);
      if (opts.interactive) {
        parts.push(`<circle cx="${gx2px(o.x + o.w)}" cy="${gy2px(o.y + o.h)}" r="13" class="cnv-handle"/>`);
      }
    }
    // anchor point (static layer, drawn above dynamic via group order)
    parts.push(`<circle cx="${gx2px(CANVAS_PLOT.anchorX)}" cy="${gy2px(CANVAS_PLOT.anchorY)}" r="8" class="cnv-anchor"/>`);
    parts.push(`<text x="${gx2px(CANVAS_PLOT.anchorX) - 14}" y="${gy2px(CANVAS_PLOT.anchorY) - 14}" text-anchor="end" class="cnv-anchor-label">start</text>`);
    staticParts.push(`<text x="${CNV.w - 24}" y="34" text-anchor="middle" class="cnv-north">N ↑</text>`);
    staticParts.push(`<text x="${gx2px(0)}" y="${CNV.h - 14}" class="cnv-scale">1 square = 5 ft × 5 ft${opts.studio ? " = 25 sq ft" : ""}</text>`);
    const aria = d.outline
      ? `Blueprint canvas. House outline ${d.outline.w} squares by ${d.outline.h} squares, ${rooms.length} room${rooms.length === 1 ? "" : "s"}.`
      : "Blueprint canvas. Drag from the start point to draw the house outline.";
    return { staticHTML: staticParts.join(""), dynamicHTML: parts.join(""), aria };
  }
  function designSVG(design, opts = {}) {
    const { staticHTML, dynamicHTML, aria } = designSVGParts(design, opts);
    return `<svg class="cnv-svg" viewBox="0 0 ${CNV.w} ${CNV.h}" role="img" aria-label="${esc(aria)}" data-testid="canvas-svg"><g class="cnv-static">${staticHTML}</g><g class="cnv-dynamic">${dynamicHTML}</g></svg>`;
  }
  function designThumb(design) {
    const d = normalizeDesign(design);
    if (!d.outline) return `<span class="cnv-thumb-empty">blank plot</span>`;
    const rooms = roomsForDesign(d);
    const cell = 16, ox = 8, oy = 8;
    const parts = rooms.flatMap((room) => room.cells.map(([cx, cy]) =>
      `<rect x="${ox + (cx - d.outline.x) * cell}" y="${oy + (cy - d.outline.y) * cell}" width="${cell}" height="${cell}" fill="${room.color}"/>`));
    parts.push(`<rect x="${ox}" y="${oy}" width="${d.outline.w * cell}" height="${d.outline.h * cell}" fill="none" stroke="#2b2350" stroke-width="3"/>`);
    for (const s of d.walls) {
      parts.push(`<line x1="${ox + (s.x1 - d.outline.x) * cell}" y1="${oy + (s.y1 - d.outline.y) * cell}" x2="${ox + (s.x2 - d.outline.x) * cell}" y2="${oy + (s.y2 - d.outline.y) * cell}" stroke="#2b2350" stroke-width="3"/>`);
    }
    return `<svg class="cnv-thumb" viewBox="0 0 ${ox * 2 + d.outline.w * cell} ${oy * 2 + d.outline.h * cell}" aria-hidden="true">${parts.join("")}</svg>`;
  }

  /* Requirements as the client stated them: square feet, room
     fractions, paint. No derived squares, no status, no hints. */
  function requirementsHTML(brief) {
    const def = CANVAS_CONTRACTS.find((c) => c.id === brief.contractId);
    return `<section class="cnv-brief" aria-label="Client requirements">
      <h2>📋 ${esc(def ? def.clientName : "Client")} wants</h2>
      <ul>
        <li>A house of <strong>${brief.totalSqFt.toLocaleString("en-US")} sq ft</strong></li>
        ${brief.rooms.map((r) =>
          `<li>${esc(r.label)} — <strong>${r.frac[0]}/${r.frac[1]}</strong> of the house</li>`).join("")}
        <li>A door in every room</li>
        <li>Outside walls painted <strong>${esc(brief.paint.name)}</strong> — one can covers ${brief.paint.coverageFt} ft of wall</li>
      </ul>
    </section>`;
  }
  function animalSVG(animal) {
    const bodies = {
      rabbit: `<ellipse cx="70" cy="34" rx="13" ry="32" fill="#e8e2f5" stroke="#8a7bb8" stroke-width="4"/><ellipse cx="112" cy="34" rx="13" ry="32" fill="#e8e2f5" stroke="#8a7bb8" stroke-width="4"/><ellipse cx="70" cy="38" rx="6" ry="22" fill="#ffc2d9"/><ellipse cx="112" cy="38" rx="6" ry="22" fill="#ffc2d9"/><circle cx="91" cy="96" r="42" fill="#f4f0fc" stroke="#8a7bb8" stroke-width="4"/><circle cx="76" cy="90" r="5" fill="#2b2350"/><circle cx="106" cy="90" r="5" fill="#2b2350"/><path d="M86 104 q5 5 10 0" fill="none" stroke="#e63950" stroke-width="4" stroke-linecap="round"/><rect x="84" y="110" width="14" height="12" rx="3" fill="#fff" stroke="#8a7bb8" stroke-width="3"/>`,
      fox: `<path d="M52 62 L44 18 L84 44 Z" fill="#f08c3c" stroke="#bc5a1c" stroke-width="4"/><path d="M130 62 L138 18 L98 44 Z" fill="#f08c3c" stroke="#bc5a1c" stroke-width="4"/><circle cx="91" cy="88" r="46" fill="#f6a24d" stroke="#bc5a1c" stroke-width="4"/><path d="M58 104 q33 34 66 0 q-10 30 -33 30 q-23 0 -33 -30" fill="#fff4e6"/><circle cx="74" cy="82" r="5" fill="#2b2350"/><circle cx="108" cy="82" r="5" fill="#2b2350"/><ellipse cx="91" cy="108" rx="8" ry="6" fill="#2b2350"/>`,
      bear: `<circle cx="56" cy="52" r="17" fill="#a9744f" stroke="#7c4f2e" stroke-width="4"/><circle cx="126" cy="52" r="17" fill="#a9744f" stroke="#7c4f2e" stroke-width="4"/><circle cx="56" cy="52" r="8" fill="#e8c39a"/><circle cx="126" cy="52" r="8" fill="#e8c39a"/><circle cx="91" cy="92" r="46" fill="#b9835a" stroke="#7c4f2e" stroke-width="4"/><ellipse cx="91" cy="108" rx="20" ry="15" fill="#e8c39a"/><circle cx="74" cy="84" r="5" fill="#2b2350"/><circle cx="108" cy="84" r="5" fill="#2b2350"/><ellipse cx="91" cy="102" rx="8" ry="6" fill="#2b2350"/>`,
      penguin: `<ellipse cx="91" cy="86" rx="46" ry="56" fill="#33415e" stroke="#1e2740" stroke-width="4"/><ellipse cx="91" cy="102" rx="30" ry="40" fill="#ffffff"/><circle cx="76" cy="66" r="5" fill="#fff"/><circle cx="106" cy="66" r="5" fill="#fff"/><path d="M82 76 L100 76 L91 88 Z" fill="#f2a541"/><ellipse cx="70" cy="146" rx="14" ry="6" fill="#f2a541"/><ellipse cx="112" cy="146" rx="14" ry="6" fill="#f2a541"/>`,
    };
    return `<svg class="cnv-client-art" viewBox="0 0 182 160" role="img" aria-label="Your client">${bodies[animal] || bodies.rabbit}</svg>`;
  }
  function clientIntroHTML(entry, brief) {
    const def = CANVAS_CONTRACTS.find((c) => c.id === brief.contractId);
    const roomList = brief.rooms.map((r) =>
      `a ${r.label.toLowerCase()} that is ${r.frac[0]}/${r.frac[1]} of the house`).join(", ");
    return `<section class="card bld-card cnv-root">
      <div class="cnv-client">
        ${animalSVG(def.animal)}
        <div class="cnv-client-speech">
          <h2>${esc(def.clientName)}</h2>
          <p>“Hello, builder! I want to hire you to build my house.
          It should be <strong>${brief.totalSqFt.toLocaleString("en-US")} sq ft</strong>,
          with ${esc(roomList)}, a door in every room, and the outside
          walls painted <strong>${esc(brief.paint.name)}</strong>.
          One can of paint covers ${brief.paint.coverageFt} ft of wall.
          Can you build it?”</p>
          <button type="button" class="btn coral cnv-agree" data-cact="agree" data-testid="agree-btn">Agree 🤝</button>
        </div>
      </div>
    </section>`;
  }
  const CANVAS_STEPS = ["Plan the squares", "Walls & rooms", "Doors", "Paint", "Inspector"];
  function stepTabsHTML(entry) {
    return `<div class="cnv-steps" role="tablist" aria-label="Building steps">
      ${CANVAS_STEPS.map((label, i) =>
        `<button type="button" role="tab" aria-selected="${entry.step === i + 1}"
          class="btn ${entry.step === i + 1 ? "coral" : "ghost"} cnv-step-tab"
          data-cact="step" data-step="${i + 1}" data-testid="step-${i + 1}">${i + 1}. ${label}</button>`).join("")}
    </div>`;
  }
  function stepPanelHTML(entry, brief) {
    const rooms = roomsForDesign(entry.design);
    if (entry.step === 1) {
      const plan = entry.plan;
      return `<section class="cnv-step-panel" aria-label="Step 1: plan the squares">
        <h3>1. Plan the squares</h3>
        <form class="cnv-plan-form" data-plan-form data-testid="plan-form">
          <label>One grid square is 5 ft by 5 ft. How many square feet is that?
            <input id="cnv-plan-square" type="number" inputmode="numeric" min="1" max="999"
              value="${plan.squareSqFt === null ? "" : plan.squareSqFt}" required> sq ft</label>
          <label>The house must be ${brief.totalSqFt.toLocaleString("en-US")} sq ft.
            How many grid squares is that?
            <input id="cnv-plan-total" type="number" inputmode="numeric" min="1" max="999"
              value="${plan.totalSquares === null ? "" : plan.totalSquares}" required> squares</label>
          <button type="submit" class="btn coral">Save my plan</button>
        </form>
        ${plan.totalSquares !== null
          ? `<p class="cnv-your-plan" data-testid="your-plan">Your plan: <strong>${plan.totalSquares} squares</strong>. You can change it anytime.</p>`
          : ""}
        <p class="cnv-tip">👆 Then drag from the <strong>start</strong> point to draw the outline.
        The labels show squares — the rest is your math.</p>
        <div class="btn-row"><button type="button" class="btn coral" data-cact="next-step"
          data-testid="next-step" ${plan.totalSquares === null || !entry.design.outline ? "disabled" : ""}>
          Done — walls next ➜</button></div>
      </section>`;
    }
    if (entry.step === 2) {
      return `<section class="cnv-step-panel" aria-label="Step 2: walls and rooms">
        <h3>2. Walls &amp; rooms</h3>
        ${entry.plan.totalSquares !== null
          ? `<p class="cnv-your-plan">Your plan: <strong>${entry.plan.totalSquares} squares</strong></p>` : ""}
        <p class="cnv-tip">🧱 Draw walls to split the house. Then
        <strong>tap a room to name it</strong> — the name buttons appear
        above the canvas: ${brief.rooms.map((r) =>
          `${esc(r.label)} ${r.frac[0]}/${r.frac[1]}`).join(" · ")}.</p>
        ${outlineLocked(entry.design)
          ? `<p class="cnv-tip">🔒 The outline is locked while walls stand.
             Clear the walls to change the house size.</p>` : ""}
        <div class="btn-row"><button type="button" class="btn coral" data-cact="next-step"
          data-testid="next-step" ${rooms.length < 2 ? "disabled" : ""}>Done — doors next ➜</button></div>
      </section>`;
    }
    if (entry.step === 3) {
      return `<section class="cnv-step-panel" aria-label="Step 3: doors">
        <h3>3. Doors</h3>
        <p class="cnv-tip">🚪 Put a door in every room. Tap a wall with the door tool.</p>
        <div class="btn-row"><button type="button" class="btn coral" data-cact="next-step"
          data-testid="next-step" ${entry.design.doors.length < 1 ? "disabled" : ""}>Done — paint next ➜</button></div>
      </section>`;
    }
    if (entry.step === 4) {
      const paint = entry.paint;
      return `<section class="cnv-step-panel" aria-label="Step 4: paint">
        <h3>4. Paint the outside walls</h3>
        <p class="cnv-tip">The client asked for <strong>${esc(brief.paint.name)}</strong>.
        One can covers ${brief.paint.coverageFt} ft of outside wall, and you
        cannot buy part of a can. Work out how long the outside walls are,
        then how many cans to buy.</p>
        <div class="cnv-paint-row" role="group" aria-label="Paint color">
          ${CANVAS_PAINTS.map((c) =>
            `<button type="button" class="cnv-paint-swatch ${paint.colorName === c.name ? "on" : ""}"
              data-cact="paint-color" data-color="${esc(c.name)}"
              aria-pressed="${paint.colorName === c.name}">
              <span class="cnv-swatch-dot" style="background:${c.hex}"></span>${esc(c.name)}</button>`).join("")}
        </div>
        <form class="cnv-plan-form" data-paint-form data-testid="paint-form">
          <label>Outside walls, all the way around (your perimeter):
            <input id="cnv-paint-perim" name="perimeterFt" data-testid="paint-perimeter" type="number" inputmode="numeric" min="1" max="9999"
              value="${paint.perimeterFt === null ? "" : paint.perimeterFt}" required> ft of wall</label>
          <label>Cans to buy (one can covers ${brief.paint.coverageFt} ft):
            <input id="cnv-paint-cans" name="cans" data-testid="paint-cans" type="number" inputmode="numeric" min="1" max="99"
              value="${paint.cans === null ? "" : paint.cans}" required> cans</label>
          <button type="submit" class="btn coral">Paint the walls 🎨</button>
        </form>
        ${paint.done ? `<p class="cnv-your-plan">🎨 Painted ${esc(paint.colorName)} with ${paint.cans} can${paint.cans === 1 ? "" : "s"}.</p>` : ""}
        <div class="btn-row"><button type="button" class="btn coral" data-cact="next-step"
          data-testid="next-step" ${paint.done ? "" : "disabled"}>Done — call the inspector ➜</button></div>
      </section>`;
    }
    return inspectorPanelHTML(entry, brief);
  }
  function inspectorPanelHTML(entry, brief) {
    const insp = entry.inspector;
    if (!insp || !insp.started) {
      return `<section class="cnv-step-panel" aria-label="Step 5: inspector">
        <h3>5. The inspector</h3>
        <p class="cnv-tip">🦉 The inspector will check your design and ask you
        to prove your numbers, one question at a time.</p>
        <div class="btn-row"><button type="button" class="btn coral" data-cact="call-inspector"
          data-testid="call-inspector">🦉 Call the inspector</button></div>
      </section>`;
    }
    if (insp.finished && insp.score) {
      const sc = insp.score;
      return `<section class="cnv-step-panel cnv-verdict" aria-label="Inspector verdict" data-testid="verdict">
        <h3>🦉 Inspector's verdict</h3>
        <p class="cnv-score"><strong>${sc.points} / 100</strong> ${"⭐".repeat(sc.stars)}${sc.stars ? "" : "— no stars yet"}</p>
        ${sc.compliant
          ? `<p class="cnv-tip">🎉 The design matches the client's wishes. Beautiful work, builder!</p>`
          : `<p class="cnv-tip">Here is what the inspector found:</p>
             <ul class="cnv-failures">${sc.failures.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`}
        ${sc.compliant && sc.failures.length
          ? `<ul class="cnv-failures">${sc.failures.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
        <div class="btn-row">
          <button type="button" class="btn coral" data-cact="back-to-drawing" data-testid="back-to-drawing">✏️ Back to drawing</button>
          <button type="button" class="btn ghost" data-cact="call-inspector" data-testid="re-inspect">🦉 Inspect again</button>
          <button type="button" class="btn ghost" data-cact="replay" data-testid="replay-contract">🔁 New client</button>
        </div>
      </section>`;
    }
    const q = insp.questions[insp.idx];
    return `<section class="cnv-step-panel" aria-label="Step 5: inspector" data-testid="inspector-question">
      <h3>🦉 Inspector — question ${insp.idx + 1} of ${insp.questions.length}</h3>
      <p class="cnv-inspector-q">${esc(q.prompt)}</p>
      ${insp.pushback ? `<p class="cnv-inspector-msg" role="status">🦉 ${esc(insp.pushback)}</p>` : ""}
      <form class="cnv-plan-form" data-inspector-form>
        ${q.kind === "equation" ? `
        <div class="cnv-equation" data-testid="equation">
          <label class="cnv-eq-num"><span>length</span>
            <input type="number" inputmode="numeric" min="0" max="999"
              name="length" data-field="length" aria-label="length in squares" required></label>
          <div class="cnv-eq-ops" role="radiogroup" aria-label="operator">
            ${[["+", "+"], ["-", "−"], ["*", "×"], ["/", "÷"]].map(([v, sym]) =>
              `<label class="cnv-eq-op"><input type="radio" name="operator" value="${v}" data-testid="op-${v === "*" ? "times" : v === "/" ? "divide" : v === "+" ? "plus" : "minus"}" required><span>${sym}</span></label>`).join("")}
          </div>
          <label class="cnv-eq-num"><span>width</span>
            <input type="number" inputmode="numeric" min="0" max="999"
              name="width" data-field="width" aria-label="width in squares" required></label>
          <span class="cnv-eq-sign" aria-hidden="true">=</span>
          <label class="cnv-eq-num"><span>squares</span>
            <input type="number" inputmode="numeric" min="0" max="9999"
              name="answer" data-field="answer" aria-label="squares in the house" required></label>
        </div>` : q.fields.map((f) =>
          `<label>${esc(f.label)}: <input type="number" inputmode="numeric" min="0" max="9999"
            name="${esc(f.key)}" data-field="${esc(f.key)}" required></label>`).join("")}
        <button type="submit" class="btn coral">Answer</button>
      </form>
    </section>`;
  }
  function selectedRoomHTML(entry, brief) {
    const rooms = roomsForDesign(entry.design);
    const room = rooms.find((r) => r.key === selectedRoomKey);
    const canLabel = !brief || entry.step === 2;
    if (!room || !canLabel) {
      return brief && entry.step === 2 && rooms.length > 1
        ? `<p class="cnv-tip" data-testid="label-hint">👆 Tap a room on the canvas to name it.</p>` : "";
    }
    const total = designArea(entry.design);
    // Brief room names first, then the rest.
    const briefLabels = brief ? [...new Set(brief.rooms.map((r) => r.label))] : [];
    const labels = [...briefLabels,
      ...CANVAS_ROOM_LABELS.filter((l) => !briefLabels.includes(l))];
    return `<section class="cnv-room-panel" aria-label="Name this room" data-testid="room-label-panel">
      <h3>🏷️ Name this room${room.label ? `: ${esc(room.label)}` : ""} — ${room.w} × ${room.h} squares${brief ? "" : ` (${room.w * 5} × ${room.h * 5} ft)`}${room.rectangular ? "" : " · not a rectangle yet"}</h3>
      <div class="cnv-label-row" role="group" aria-label="Room name">
        ${labels.map((label) =>
          `<button type="button" class="btn ${room.label === label ? "coral" : "ghost"} cnv-label-btn" data-cact="label-room" data-label="${label}" data-testid="label-${label}">${label}</button>`).join("")}
      </div>
      ${brief ? "" : `<p class="cnv-room-frac">Area ${room.area} squares = ${room.area * 25} sq ft · ${fracText(roomFraction(room, total))} of the house.</p>`}
    </section>`;
  }
  function toolbarHTML(entry, brief) {
    let tools;
    if (!brief) {
      tools = [["outline", "⬜ Outline"], ["wall", "🧱 Wall"], ["door", "🚪 Door"],
        ["select", "🏷️ Name rooms"], ["erase", "🧽 Erase"]];
    } else if (entry.step === 1) tools = [["outline", "⬜ Outline"]];
    else if (entry.step === 2) tools = [["wall", "🧱 Wall"], ["select", "🏷️ Name rooms"], ["erase", "🧽 Erase"]];
    else if (entry.step === 3) tools = [["door", "🚪 Door"], ["erase", "🧽 Erase"]];
    else tools = [];
    if (brief && entry.step >= 4) {
      return `<p class="cnv-locked-note" data-testid="canvas-locked">🔒 The drawing is locked on this step — go back a step to change it.</p>`;
    }
    const locked = brief && entry.step === 1 && outlineLocked(entry.design);
    return `<div class="cnv-toolbar" role="toolbar" aria-label="Design tools">
      ${tools.map(([id, label]) =>
        `<button type="button" class="btn ${canvasTool === id ? "coral" : "ghost"} cnv-tool" data-cact="tool" data-tool="${id}" data-testid="tool-${id}" aria-pressed="${canvasTool === id}">${label}</button>`).join("")}
      <button type="button" class="btn ghost cnv-tool" data-cact="undo" ${entry.undo.length ? "" : "disabled"}>↩ Undo</button>
      <button type="button" class="btn ghost cnv-tool" data-cact="redo" ${entry.redo.length ? "" : "disabled"}>↪ Redo</button>
      ${!brief || entry.step === 2 ? `<button type="button" class="btn ghost cnv-tool" data-cact="clear-rooms">Clear rooms</button>` : ""}
      ${!brief || entry.step === 1 ? `<button type="button" class="btn ghost cnv-tool" data-cact="clear-all">Clear all</button>` : ""}
      ${locked ? `<span class="cnv-locked-note">🔒 Outline locked — clear the walls in step 2 to resize.</span>` : ""}
    </div>`;
  }
  function studioReadoutHTML(entry) {
    return `<p class="cnv-area-readout">${entry.design.outline
      ? `Area: <strong>${entry.design.outline.w} × ${entry.design.outline.h} = ${designArea(entry.design)} squares</strong> = ${(designArea(entry.design) * 25).toLocaleString("en-US")} sq ft · Perimeter: ${designPerimeter(entry.design)} squares (${designPerimeter(entry.design) * 5} ft) · ${roomsForDesign(entry.design).length} room(s)`
      : "Drag from the start point to draw."}</p>`;
  }
  // In-place update used while dragging: the screen, card, toolbar and
  // speech bubble nodes are never replaced, so nothing re-animates or
  // loses focus. Only changed fragments are written.
  function paintHexFor(entry, brief) {
    if (!brief || !entry.paint || !entry.paint.done) return "";
    const c = CANVAS_PAINTS.find((x) => x.name === entry.paint.colorName);
    return c ? c.hex : "";
  }
  function updateCanvasDuringDrag() {
    const entry = canvasEntry();
    if (!entry || !container) return;
    const brief = currentBrief();
    const isStudio = screen === "studio";
    const dyn = container.querySelector(".cnv-dynamic");
    if (dyn) {
      const { dynamicHTML, aria } = designSVGParts(entry.design,
        { brief, entry, studio: isStudio, interactive: true,
          paintHex: paintHexFor(entry, brief) });
      if (dynamicHTML !== lastDragSVG) {
        lastDragSVG = dynamicHTML;
        dyn.innerHTML = dynamicHTML;
        const svg = container.querySelector(".cnv-svg");
        if (svg && svg.getAttribute("aria-label") !== aria) {
          svg.setAttribute("aria-label", aria);
        }
      }
    }
    const roomSlot = container.querySelector(".cnv-room-slot");
    if (roomSlot) {
      const html = selectedRoomHTML(entry, brief);
      if (html !== lastRoomHTML) { lastRoomHTML = html; roomSlot.innerHTML = html; }
    }
    if (isStudio) {
      const slot = container.querySelector(".cnv-readout-slot");
      if (slot) {
        const html = studioReadoutHTML(entry);
        if (slot.innerHTML !== html) slot.innerHTML = html;
      }
    }
    // Autosave during a long drag, throttled; pointerup always saves.
    const now = Date.now();
    if (now - lastDragSave > 750) { lastDragSave = now; saveCanvas(); }
  }
  function scheduleDragRender() {
    if (dragFrame) return;
    dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      if (pendingDragPoint) {
        const p = pendingDragPoint;
        pendingDragPoint = null;
        applyDragPoint(p);
      }
      updateCanvasDuringDrag();
    });
  }
  function applyDragPoint(p) {
    const entry = canvasEntry();
    if (!entry || !drag) return;
    if (drag.kind === "outline") {
      applyOutlineDrag(p);
    } else if (drag.kind === "wall") {
      const d = entry.design;
      let ex = Math.max(d.outline.x, Math.min(d.outline.x + d.outline.w, Math.round(p.gx)));
      let ey = Math.max(d.outline.y, Math.min(d.outline.y + d.outline.h, Math.round(p.gy)));
      if (Math.abs(ex - drag.x1) >= Math.abs(ey - drag.y1)) ey = drag.y1;
      else ex = drag.x1;
      wallPreview = { x1: drag.x1, y1: drag.y1, x2: ex, y2: ey };
      drag.changed = ex !== drag.x1 || ey !== drag.y1;
    }
  }
  function toolForStep(entry, brief) {
    if (!brief) return canvasTool;
    // Steps 4-5 have no canvas tool at all (read-only drawing);
    // never let a previous step's tool leak into them.
    return entry.step === 1 ? "outline" : entry.step === 2 ? "wall"
      : entry.step === 3 ? "door" : "none";
  }
  function autoSelectRoom(entry, brief) {
    // Entering the walls step, pre-select the first unnamed room so
    // the name buttons are immediately visible (patch #27 bug 1).
    selectedRoomKey = null;
    if (brief && entry.step === 2) {
      const rooms = roomsForDesign(entry.design);
      const target = rooms.find((r) => !r.label) || rooms[0];
      if (target && rooms.length > 1) selectedRoomKey = target.key;
    }
  }
  function renderCanvasScreen() {
    const entry = canvasEntry();
    const brief = currentBrief();
    const isStudio = screen === "studio";
    const def = CANVAS_CONTRACTS.find((c) => c.id === screen);
    const title = isStudio ? "🎨 Design Studio" : `${def.icon} ${def.title}`;
    const head = `<div class="lesson-head">
      <button type="button" class="back-btn" data-cact="canvas-home">🏠 Design studio</button>
      <h1>${title}</h1>
    </div>`;
    if (brief && !entry.agreed) return head + clientIntroHTML(entry, brief);
    if (brief && entry.paint.done && entry.paint.outlineKey &&
        entry.design.outline &&
        entry.paint.outlineKey !== `${entry.design.outline.w}x${entry.design.outline.h}`) {
      entry.paint.done = false;
      saveCanvas();
    }
    // Prime drag-update caches so the first drag frame writes nothing
    // that is already on screen.
    lastRoomHTML = selectedRoomHTML(entry, brief);
    lastDragSVG = designSVGParts(entry.design,
      { brief, entry, studio: isStudio, interactive: true,
        paintHex: paintHexFor(entry, brief) }).dynamicHTML;
    return `
    ${head}
    <section class="card bld-card cnv-root">
      ${isStudio ? speech("Builder", "👷", "Design anything. The canvas measures it.") : ""}
      ${entry.feedback ? `<p class="bld-feedback" role="status">${esc(entry.feedback)}</p>` : ""}
      ${brief ? requirementsHTML(brief) + stepTabsHTML(entry) + stepPanelHTML(entry, brief) : ""}
      ${toolbarHTML(entry, brief)}
      <div class="cnv-room-slot">${lastRoomHTML}</div>
      <div class="cnv-canvas-wrap${brief && entry.step >= 4 ? " cnv-canvas-locked" : ""}">${designSVG(entry.design,
        { brief, entry, studio: isStudio, interactive: true,
          paintHex: paintHexFor(entry, brief) })}</div>
      ${isStudio ? `<div class="cnv-readout-slot">${studioReadoutHTML(entry)}</div>` : ""}
      <div class="btn-row cnv-actions">
        ${isStudio ? `<button type="button" class="btn coral" data-cact="save-design" data-testid="save-design">💾 Save to gallery</button>` : ""}
        ${brief && entry.step < 5 ? `<button type="button" class="btn ghost" data-cact="replay">🔁 New client</button>` : ""}
      </div>
      ${isStudio ? galleryHTML() : ""}
    </section>`;
  }
  function galleryHTML() {
    loadCanvas();
    if (!canvasState.gallery.length) {
      return `<p class="cnv-tip">Your saved designs will live here.</p>`;
    }
    return `<h2 class="cnv-gallery-title">🖼️ My designs</h2>
    <div class="cnv-gallery">
      ${canvasState.gallery.map((g) => `
        <div class="cnv-gallery-card">
          ${designThumb(g.design)}
          <strong>${esc(g.name)}</strong>
          <span>${designArea(g.design)} squares · ${(designArea(g.design) * 25).toLocaleString("en-US")} sq ft</span>
          <div class="btn-row">
            <button type="button" class="btn ghost" data-cact="open-design" data-id="${g.id}">Open</button>
            <button type="button" class="btn ghost" data-cact="delete-design" data-id="${g.id}">Delete</button>
          </div>
        </div>`).join("")}
    </div>`;
  }
  function renderCanvasHome() {
    load(); loadCanvas();
    const cards = CANVAS_CONTRACTS.map((def) => {
      const entry = ensureContract(def.id);
      const brief = briefForContract(def.id, entry.seed);
      return `<button type="button" class="level-card bld-job-card ${entry.completed ? "done" : ""}"
          data-cact="open-contract" data-contract="${def.id}" data-testid="contract-${def.id}">
        <span class="icon">${def.icon}</span>
        <h2>${def.title}</h2>
        <p>${esc(def.clientName)} wants a ${brief.totalSqFt.toLocaleString("en-US")} sq ft house.</p>
        <p><strong>${entry.bestScore
          ? `Best inspector score: ${entry.bestScore} / 100 ${"⭐".repeat(entry.bestStars)}`
          : entry.agreed ? "Keep building ➜" : "Meet the client ➜"}</strong></p>
        ${designThumb(entry.design)}
      </button>`;
    }).join("");
    return `
    <div class="lesson-head">
      <button type="button" class="back-btn" data-nav="map">🍕 Math</button>
      <h1>🏠 Build-a-House</h1>
    </div>
    <section class="card bld-card cnv-root">
      ${speech("Builder", "👷", "Clients bring briefs. You design the house.")}
      <div class="bld-jobs">
        ${cards}
        <button type="button" class="level-card bld-job-card" data-cact="open-studio" data-testid="open-studio">
          <span class="icon">🎨</span>
          <h2>Design Studio</h2>
          <p>Free design on the blueprint canvas. Save houses to your gallery.</p>
          <p><strong>${canvasState.gallery.length
            ? `${canvasState.gallery.length} saved design${canvasState.gallery.length === 1 ? "" : "s"}`
            : "Blank plot, all tools ➜"}</strong></p>
          ${designThumb(canvasState.studio.design)}
        </button>
        <button type="button" class="level-card bld-job-card" data-cact="open-training" data-testid="open-training">
          <span class="icon">🔨</span>
          <h2>Training Jobs</h2>
          <p>Foundation, brick wall and fence with the trader — guided practice.</p>
          <p><strong>⭐ ${totalStars()} / 9 · 🪙 ${state.coins} coins</strong></p>
        </button>
      </div>
    </section>`;
  }

  function canvasNavigate(job, step, replace) {
    if (ctx && ctx.navigate) {
      ctx.navigate({ view: "builder", job, step: step || 1 },
        replace ? { replace: true } : {});
    } else {
      screen = job === "" ? "canvas-home" : job === "training" ? "training"
        : BUILDER_JOBS.some((j) => j.id === job) ? "job" : job;
      if (screen === "job") currentJobId = job;
      const entry = canvasEntry();
      if (entry && step) entry.step = step;
      rerender();
    }
  }
  function gotoStep(entry, step) {
    entry.step = Math.max(1, Math.min(5, step));
    canvasTool = toolForStep(entry, currentBrief());
    autoSelectRoom(entry, currentBrief());
    saveCanvas();
    // One history entry per contract; the step replaces in the URL so
    // Back leaves the contract instead of stepping through the wizard.
    canvasNavigate(screen, entry.step, true);
    rerender();
  }
  function onCanvasClick(e) {
    const el = e.target.closest("[data-cact]");
    if (!el || el.disabled) return;
    const act = el.dataset.cact;
    load(); loadCanvas();
    if (act === "open-contract") { canvasNavigate(el.dataset.contract); return; }
    if (act === "open-studio") { canvasNavigate("studio"); return; }
    if (act === "open-training") { canvasNavigate("training"); return; }
    if (act === "canvas-home") { canvasNavigate(""); return; }
    const entry = canvasEntry();
    if (!entry) return;
    const brief = currentBrief();
    if (act === "tool") {
      if (brief && !toolAllowedOnStep(entry.step, el.dataset.tool)) return;
      canvasTool = el.dataset.tool; rerender(); return;
    }
    if (act === "undo" || act === "redo") {
      if (brief && entry.step >= 4) return; // drawing locked
      const from = act === "undo" ? entry.undo : entry.redo;
      const to = act === "undo" ? entry.redo : entry.undo;
      if (from.length) {
        const target = normalizeDesign(from[from.length - 1]);
        const outlineOf = (d) => d.outline ? `${d.outline.w}x${d.outline.h}` : "none";
        if (brief && outlineOf(target) !== outlineOf(entry.design) &&
            (entry.design.walls.length || target.walls.length)) {
          entry.feedback = "🔒 The outline is locked while walls stand. Clear the walls to change the house size.";
          rerender(); return;
        }
        to.push(cloneDesign(entry.design));
        entry.design = normalizeDesign(from.pop());
        entry.feedback = "";
        if (brief && entry.step === 2) autoSelectRoom(entry, brief);
        afterCanvasChange();
      }
      rerender(); return;
    }
    if (act === "clear-rooms") {
      if (brief && entry.step !== 2) return;
      mutateCanvas((d) => { d.walls = []; d.doors = []; d.labelAnchors = []; });
      selectedRoomKey = null;
      entry.feedback = brief
        ? "Walls cleared — the outline is unlocked in step 1." : "";
      rerender();
      return;
    }
    if (act === "clear-all") {
      if (brief && entry.step !== 1) return;
      const doIt = () => {
        mutateCanvas((d) => { d.outline = null; d.walls = []; d.doors = []; d.labelAnchors = []; });
        selectedRoomKey = null;
      };
      if (ctx && ctx.confirmDialog) {
        ctx.confirmDialog({ title: "Clear the whole design?",
          message: "The outline, rooms and doors will be erased. Undo can bring it back.",
          confirmLabel: "Clear all", cancelLabel: "Keep designing" })
          .then((ok) => { if (ok) doIt(); });
      } else doIt();
      return;
    }
    if (act === "label-room") {
      if (brief && entry.step !== 2) return;
      const key = selectedRoomKey;
      if (!key) return;
      mutateCanvas((d) => { labelRoomInDesign(d, key, el.dataset.label); });
      // Move on to the next unnamed room so naming flows room to room.
      const rooms = roomsForDesign(entry.design);
      const next = rooms.find((r) => !r.label);
      selectedRoomKey = next ? next.key : key;
      rerender();
      return;
    }
    if (act === "agree") {
      entry.agreed = true;
      entry.step = 1;
      canvasTool = "outline";
      entry.feedback = "";
      saveCanvas();
      canvasNavigate(screen, 1, true);
      rerender(); return;
    }
    if (act === "step") { gotoStep(entry, +el.dataset.step); return; }
    if (act === "next-step") { gotoStep(entry, entry.step + 1); return; }
    if (act === "paint-color") {
      entry.paint.colorName = el.dataset.color;
      saveCanvas();
      rerender(); return;
    }
    if (act === "call-inspector") {
      entry.inspector = { started: true, finished: false, idx: 0,
        questions: inspectorQuestions(entry.design, brief, entry.plan, entry.paint),
        attempts: {}, answers: {}, pushback: "", score: null };
      entry.checks = (entry.checks || 0) + 1;
      entry.feedback = "";
      saveCanvas();
      rerender(); return;
    }
    if (act === "back-to-drawing") {
      entry.inspector = null;
      gotoStep(entry, 1);
      return;
    }
    if (act === "replay") {
      const doIt = () => {
        const nextSeed = (entry.seed || 0) + 1;
        const bestStars = entry.bestStars, bestScore = entry.bestScore;
        Object.assign(entry, defaultContractEntry());
        entry.seed = nextSeed;
        entry.bestStars = bestStars; entry.bestScore = bestScore;
        selectedRoomKey = null;
        canvasTool = "outline";
        saveCanvas();
        rerender();
      };
      if (!entry.completed && entry.design.outline && ctx && ctx.confirmDialog) {
        ctx.confirmDialog({ title: "Take a different brief?",
          message: "This design will be cleared and the numbers will change.",
          confirmLabel: "New numbers", cancelLabel: "Keep designing" })
          .then((ok) => { if (ok) doIt(); });
      } else doIt();
      return;
    }
    if (act === "save-design") {
      const id = canvasState.nextDesignId++;
      canvasState.gallery.unshift({ id,
        name: `Design ${id}`, design: cloneDesign(entry.design) });
      canvasState.gallery = canvasState.gallery.slice(0, 24);
      entry.feedback = "💾 Saved to your gallery.";
      saveCanvas();
      rerender(); return;
    }
    if (act === "open-design") {
      const g = canvasState.gallery.find((x) => x.id === +el.dataset.id);
      if (g) {
        pushUndo(entry);
        entry.design = cloneDesign(g.design);
        entry.feedback = `Opened “${g.name}”.`;
        selectedRoomKey = null;
        afterCanvasChange();
      }
      rerender(); return;
    }
    if (act === "delete-design") {
      canvasState.gallery = canvasState.gallery.filter((x) => x.id !== +el.dataset.id);
      saveCanvas();
      rerender(); return;
    }
  }
  function onCanvasSubmit(e) {
    const form = e.target.closest("form");
    if (!form || !form.closest(".cnv-root")) return;
    e.preventDefault();
    const entry = canvasEntry();
    if (!entry) return;
    const brief = currentBrief();
    const num = (sel) => {
      const v = Number(form.querySelector(sel).value);
      return Number.isFinite(v) ? Math.round(v) : null;
    };
    if (form.hasAttribute("data-plan-form")) {
      entry.plan = { squareSqFt: num("#cnv-plan-square"),
        totalSquares: num("#cnv-plan-total") };
      entry.feedback = "";
      logCanvas({ contract: screen, benchmark: "MA.3.GR.2.2", kind: "plan-squares" });
      saveCanvas();
      rerender(); return;
    }
    if (form.hasAttribute("data-paint-form")) {
      entry.paint.perimeterFt = num("#cnv-paint-perim");
      entry.paint.cans = num("#cnv-paint-cans");
      if (!entry.paint.colorName) {
        entry.feedback = "Pick a paint color first.";
        rerender(); return;
      }
      entry.paint.done = true;
      // Remember which outline this paint math belongs to; resizing
      // later invalidates it instead of scoring stale numbers.
      entry.paint.outlineKey = entry.design.outline
        ? `${entry.design.outline.w}x${entry.design.outline.h}` : "";
      entry.feedback = "";
      logCanvas({ contract: screen, benchmark: "MA.3.GR.2.4", kind: "paint" });
      saveCanvas();
      rerender(); return;
    }
    if (form.hasAttribute("data-inspector-form") && entry.inspector) {
      const insp = entry.inspector;
      const q = insp.questions[insp.idx];
      const values = {};
      q.fields.forEach((f) => {
        const input = form.querySelector(`[data-field="${f.key}"]`);
        values[f.key] = input ? Number(input.value) : NaN;
      });
      if (q.kind === "equation") {
        const op = form.querySelector('input[name="operator"]:checked');
        values.operator = op ? op.value : "";
      }
      const attempts = (insp.attempts[q.id] || 0) + 1;
      insp.attempts[q.id] = attempts;
      const correct = checkInspectorAnswer(q, values);
      logCanvas({ contract: screen, benchmark: q.benchmark,
        kind: "inspector-answer", question: q.id, correct, attempts });
      if (!correct && attempts < 2) {
        insp.pushback = `Hmm, that does not match the drawing. ${q.pushback}`;
        if (ctx && ctx.soundTry) ctx.soundTry();
        saveCanvas();
        rerender(); return;
      }
      insp.answers[q.id] = { correct, attempts };
      insp.pushback = "";
      insp.idx++;
      if (correct && ctx && ctx.soundGood) ctx.soundGood();
      if (insp.idx >= insp.questions.length) {
        const proof = insp.questions.map((qq) => insp.answers[qq.id] ||
          { correct: false, attempts: 2 });
        const score = scoreDesign(entry.design, brief, entry.plan,
          entry.paint, proof);
        insp.finished = true;
        insp.score = score;
        entry.completed = score.compliant;
        if (score.points > entry.bestScore) entry.bestScore = score.points;
        if (score.stars > entry.bestStars) {
          const diff = score.stars - entry.bestStars;
          entry.bestStars = score.stars;
          if (ctx && ctx.awardStars) ctx.awardStars(diff);
        }
        logCanvas({ contract: screen, benchmark: "inspector-score",
          points: score.points, stars: score.stars, compliant: score.compliant });
        if (score.compliant && ctx && ctx.confetti) ctx.confetti(90);
      }
      saveCanvas();
      rerender(); return;
    }
  }
  function pointerGrid(e) {
    const svg = e.target.closest && e.target.closest(".cnv-svg");
    const el = svg || container.querySelector(".cnv-svg");
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width * CNV.w;
    const py = (e.clientY - rect.top) / rect.height * CNV.h;
    return { gx: (px - CNV.ox) / CNV.cell, gy: (py - CNV.oy) / CNV.cell };
  }
  function onPointerDown(e) {
    if (!e.target.closest || !e.target.closest(".cnv-svg")) return;
    const entry = canvasEntry();
    if (!entry) return;
    const brief = currentBrief();
    // Step tool isolation, enforced here in the pointer handler --
    // not just by hiding toolbar buttons. Paint/inspector steps are
    // read-only; a stale tool from another step can never act.
    if (brief && !toolAllowedOnStep(entry.step, canvasTool)) return;
    const p = pointerGrid(e);
    if (!p) return;
    e.preventDefault();
    try { container.setPointerCapture(e.pointerId); } catch { /* noop */ }
    const d = entry.design;
    if (canvasTool === "outline") {
      if (brief && outlineLocked(d)) {
        entry.feedback = "🔒 The outline is locked while walls stand. Clear the walls in step 2 to change the house size.";
        rerender(); return;
      }
      drag = { kind: "outline", startDesign: cloneDesign(d), changed: false };
      applyOutlineDrag(p);
      updateCanvasDuringDrag();
    } else if (canvasTool === "wall") {
      if (!d.outline) { entry.feedback = "Draw the outline first, then split it into rooms."; rerender(); return; }
      const sx = Math.max(d.outline.x, Math.min(d.outline.x + d.outline.w, Math.round(p.gx)));
      const sy = Math.max(d.outline.y, Math.min(d.outline.y + d.outline.h, Math.round(p.gy)));
      drag = { kind: "wall", startDesign: cloneDesign(d), x1: sx, y1: sy,
        tapGx: p.gx, tapGy: p.gy, changed: false };
      wallPreview = { x1: sx, y1: sy, x2: sx, y2: sy };
      updateCanvasDuringDrag();
    } else if (canvasTool === "door") {
      placeDoor(p);
    } else if (canvasTool === "erase") {
      eraseAt(p);
    } else { // select
      const cx = Math.floor(p.gx), cy = Math.floor(p.gy);
      const rooms = roomsForDesign(d);
      const room = rooms.find((r) => r.cellSet.has(`${cx},${cy}`));
      selectedRoomKey = room ? room.key : null;
      rerender();
    }
  }
  function applyOutlineDrag(p) {
    const entry = canvasEntry();
    const w = Math.max(1, Math.min(16, Math.round(p.gx - CANVAS_PLOT.anchorX)));
    const h = Math.max(1, Math.min(9, Math.round(p.gy - CANVAS_PLOT.anchorY)));
    const d = entry.design;
    if (!d.outline || d.outline.w !== w || d.outline.h !== h) {
      d.outline = { x: CANVAS_PLOT.anchorX, y: CANVAS_PLOT.anchorY, w, h };
      d.walls = d.walls.filter((s) =>
        s.x1 >= d.outline.x && s.x2 <= d.outline.x + w &&
        s.y1 >= d.outline.y && s.y2 <= d.outline.y + h);
      mergeWalls(d);
      if (drag) drag.changed = true;
    }
  }
  function onPointerMove(e) {
    if (!drag) return;
    const p = pointerGrid(e);
    if (!p) return;
    pendingDragPoint = p;
    scheduleDragRender();
  }
  function onPointerUp(e) {
    if (!drag) return;
    if (dragFrame) { cancelAnimationFrame(dragFrame); dragFrame = 0; }
    if (pendingDragPoint) {
      const p = pendingDragPoint;
      pendingDragPoint = null;
      applyDragPoint(p);
    }
    const entry = canvasEntry();
    const finished = drag;
    drag = null;
    if (!entry) { wallPreview = null; return; }
    if (finished.kind === "wall" && wallPreview &&
        (wallPreview.x1 !== wallPreview.x2 || wallPreview.y1 !== wallPreview.y2)) {
      entry.undo.push(finished.startDesign);
      if (entry.undo.length > 50) entry.undo = entry.undo.slice(-50);
      entry.redo = [];
      entry.design.walls.push({ ...wallPreview });
      mergeWalls(entry.design);
      entry.feedback = "";
      logCanvas({ contract: screen, benchmark: "MA.3.GR.1.1", kind: "draw-wall" });
      // A new room appeared: select an unnamed one so the name
      // buttons are right there (patch #27 bug 1).
      if (currentBrief() && entry.step === 2) autoSelectRoom(entry, currentBrief());
    } else if (finished.kind === "wall" && currentBrief() && entry.step === 2) {
      // A tap (no wall drawn) on a room selects it for naming.
      const cx = Math.floor(finished.tapGx), cy = Math.floor(finished.tapGy);
      const rooms = roomsForDesign(entry.design);
      const room = rooms.find((r) => r.cellSet.has(`${cx},${cy}`));
      if (room) selectedRoomKey = room.key;
    } else if (finished.kind === "outline" && finished.changed) {
      entry.undo.push(finished.startDesign);
      if (entry.undo.length > 50) entry.undo = entry.undo.slice(-50);
      entry.redo = [];
      entry.feedback = "";
      logCanvas({ contract: screen, benchmark: "MA.3.GR.2.2", kind: "draw-outline",
        w: entry.design.outline.w, h: entry.design.outline.h });
    }
    wallPreview = null;
    afterCanvasChange();
    rerender();
  }
  function placeDoor(p) {
    const entry = canvasEntry();
    const d = entry.design;
    if (!d.outline) { entry.feedback = "Draw the outline first."; rerender(); return; }
    const o = d.outline;
    // Nearest vertical edge vs horizontal edge.
    const vx = Math.round(p.gx), vy = Math.floor(p.gy);
    const hx = Math.floor(p.gx), hy = Math.round(p.gy);
    const dv = Math.abs(p.gx - vx), dh = Math.abs(p.gy - hy);
    let door = null;
    if (dv <= dh && vx >= o.x && vx <= o.x + o.w && vy >= o.y && vy < o.y + o.h) {
      door = { x: vx, y: vy, orient: "v" };
    } else if (hx >= o.x && hx < o.x + o.w && hy >= o.y && hy <= o.y + o.h) {
      door = { x: hx, y: hy, orient: "h" };
    }
    if (!door) { entry.feedback = "Tap on a wall to place a door."; rerender(); return; }
    const onBoundary = door.orient === "v"
      ? door.x === o.x || door.x === o.x + o.w
      : door.y === o.y || door.y === o.y + o.h;
    const onWall = wallEdgeSet(d).has(`${door.orient}:${door.x},${door.y}`);
    if (!onBoundary && !onWall) {
      entry.feedback = "A door needs a wall. Draw a wall there first.";
      if (ctx && ctx.soundTry) ctx.soundTry();
      rerender(); return;
    }
    mutateCanvas((dd) => {
      const i = dd.doors.findIndex((dr) =>
        dr.x === door.x && dr.y === door.y && dr.orient === door.orient);
      if (i >= 0) dd.doors.splice(i, 1);
      else dd.doors.push(door);
    });
  }
  function eraseAt(p) {
    const entry = canvasEntry();
    const brief = currentBrief();
    const d = entry.design;
    // Erase is scoped too: walls step erases walls, doors step doors.
    const canEraseDoors = !brief || entry.step === 3;
    const canEraseWalls = !brief || entry.step === 2;
    // Door first if very near one.
    const doorIdx = !canEraseDoors ? -1 : d.doors.findIndex((dr) => {
      const cx = dr.orient === "v" ? dr.x : dr.x + 0.5;
      const cy = dr.orient === "v" ? dr.y + 0.5 : dr.y;
      return Math.hypot(p.gx - cx, p.gy - cy) < 0.45;
    });
    if (doorIdx >= 0) {
      mutateCanvas((dd) => { dd.doors.splice(doorIdx, 1); });
      return;
    }
    let best = -1, bestDist = 0.45;
    if (canEraseWalls) d.walls.forEach((s, i) => {
      const dist = s.x1 === s.x2
        ? (p.gy >= Math.min(s.y1, s.y2) - 0.3 && p.gy <= Math.max(s.y1, s.y2) + 0.3
          ? Math.abs(p.gx - s.x1) : 99)
        : (p.gx >= Math.min(s.x1, s.x2) - 0.3 && p.gx <= Math.max(s.x1, s.x2) + 0.3
          ? Math.abs(p.gy - s.y1) : 99);
      if (dist < bestDist) { bestDist = dist; best = i; }
    });
    if (best >= 0) {
      mutateCanvas((dd) => { dd.walls.splice(best, 1); });
      if (brief && entry.step === 2) { autoSelectRoom(entry, brief); rerender(); }
      else selectedRoomKey = null;
    } else {
      entry.feedback = "Tap a wall or door to erase it.";
      rerender();
    }
  }

  function render(el, context, jobId, step) {
    container = el;
    ctx = context || {};
    load(); loadCanvas();
    wallPreview = null; drag = null;
    if (jobId && jobDef(jobId) && isUnlocked(jobId)) {
      screen = "job"; currentJobId = jobId;
    } else if (jobId === "training") {
      screen = "training"; currentJobId = null;
    } else if (CONTRACT_IDS.includes(jobId) || jobId === "studio") {
      screen = jobId; currentJobId = null;
      const entry = canvasEntry();
      if (entry && CONTRACT_IDS.includes(jobId) && step) {
        entry.step = Math.max(1, Math.min(5, Math.round(step) || 1));
        saveCanvas();
      }
      canvasTool = entry && CONTRACT_IDS.includes(jobId)
        ? toolForStep(entry, currentBrief())
        : entry && entry.design.outline ? "wall" : "outline";
      if (entry && CONTRACT_IDS.includes(jobId)) {
        autoSelectRoom(entry, currentBrief());
      } else selectedRoomKey = null;
    } else {
      screen = "canvas-home"; currentJobId = null;
    }
    if (!container._builderWired) {
      container._builderWired = true;
      container.addEventListener("click", onClick);
      container.addEventListener("submit", onSubmit);
      container.addEventListener("pointerdown", onPointerDown);
      container.addEventListener("pointermove", onPointerMove);
      container.addEventListener("pointerup", onPointerUp);
      container.addEventListener("pointercancel", onPointerUp);
    }
    rerender();
  }
  function summary() {
    load();
    loadCanvas();
    return { coins: state.coins, stars: totalStars(), house: state.house,
      tier: state.tier, done: housesDone(),
      contractsDone: CANVAS_CONTRACTS.filter((c) =>
        canvasState.contracts[c.id] && canvasState.contracts[c.id].completed).length,
      designs: canvasState.gallery.length };
  }
  return { render, mapCardHTML, summary, houseSVG,
    _state: () => load(), _canvasState: () => loadCanvas() };
})();

const Builder = { BUILDER_JOBS, BUILDER_PHASES, FAST_DENOMS: BUILDER_FAST_DENOMS, CATALOGS,
  START_BUDGET, LOAN_AMOUNT, builderRng, fracAdd, fracEq, fracCmp,
  fracText, fractionWordForm, bestCost, generateJob, cartTotals,
  makeReceipt, estimateOptions, starsForJob, worstCaseSpend,
  carefulSpend, newBuilderState, validateBuilderState, BuilderGame,
  CANVAS_PLOT, CANVAS_CONTRACTS, CANVAS_ROOM_LABELS, CANVAS_PAINTS,
  emptyDesign, cloneDesign, defaultContractEntry,
  normalizeDesign, designArea, designPerimeter, cansNeeded,
  STEP_TOOLS, toolAllowedOnStep, outlineLocked, labelRoomInDesign,
  wallEdgeSet, roomsForDesign,
  roomFraction, briefForContract, canPartition, validateBrief, checkDesign,
  fractionImpossibleAdvice, inspectorQuestions, checkInspectorAnswer,
  scoreDesign, newCanvasState, validateCanvasState };
if (typeof module !== "undefined" && module.exports) module.exports = Builder;
if (typeof window !== "undefined") window.Builder = Builder;
