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
  const pool = shuffle(rng, candidates.filter((c) => c[0] >= 0 && c[1] > 0 && !seen.some((s) => sameValue(s, c))));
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
      const d = pick(rng, DENOMS); const n = randInt(rng, 1, d - 1);
      const { choices, answerIndex } = fractionChoices(rng, [n, d],
        [[d - n, d], [n, d + 1], [n + 1, d], [d, n], [n, n + d]]);
      return { type, skill: "Parts of a whole", visual: { kind: pick(rng, ["pizza", "bar"]), n, d },
        prompt: "What fraction is shaded?", choices, answerIndex,
        why: `${n} of the ${d} equal parts are shaded, so the fraction is ${F(n, d)}. The bottom number counts ALL the equal parts.` };
    }
    case "unitCompare": {
      const [a, b] = shuffle(rng, DENOMS).slice(0, 2);
      const correct = a < b ? [1, a] : [1, b];
      const { choices, answerIndex } = fractionChoices(rng, correct, [[1, a], [1, b], [1, a + b], [2, Math.max(a, b)]]);
      return { type, skill: "Unit fractions", visual: { kind: "twoBars", a: [1, a], b: [1, b] },
        prompt: "Which fraction is bigger?", choices, answerIndex,
        why: `Both are ONE piece. Cutting a whole into ${Math.min(a, b)} pieces makes bigger pieces than cutting it into ${Math.max(a, b)}, so ${F(...correct)} is bigger. Bigger bottom number = smaller piece!` };
    }
    case "numberLine": {
      const d = pick(rng, DENOMS); const n = randInt(rng, 1, d - 1);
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
        const n = randInt(rng, 2, 3);
        const [d1, d2] = shuffle(rng, DENOMS.filter((x) => x > n)).slice(0, 2);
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
      const base = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 4]]);
      const k = pick(rng, [2, 3]);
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
        const d = pick(rng, [3, 4, 6, 8]);
        const { choices, answerIndex } = fractionChoices(rng, [1, d], [[d, 1], [1, d - 1], [d - 1, d], [2, d]]);
        return { type, skill: "Word problems", visual: { kind: "pizza", n: 1, d },
          prompt: `${d} friends share one pizza equally. What fraction of the pizza does each friend get?`,
          choices, answerIndex,
          why: `One pizza cut into ${d} equal slices — each friend gets one slice: ${F(1, d)}.` };
      }
      const d = pick(rng, [4, 6, 8]); const eaten = randInt(rng, 1, d - 1); const left = d - eaten;
      const { choices, answerIndex } = fractionChoices(rng, [left, d], [[eaten, d], [left, d - eaten], [1, d], [left + 1, d]]);
      return { type, skill: "Word problems", visual: { kind: "bar", n: left, d },
        prompt: `A chocolate bar has ${d} equal pieces. You eat ${eaten}. What fraction is LEFT?`,
        choices, answerIndex,
        why: `${d} − ${eaten} = ${left} pieces left out of ${d}, so ${F(left, d)} is left.` };
    }
    default: throw new Error(`unknown question type ${type}`);
  }
}

/* 10-question exam. Weighted toward unit fractions, comparing and the
   number line — the skills that need the most practice at this age. */
const QUIZ_PLAN = ["shaded", "unitCompare", "numberLine", "compare", "unitCompare",
  "numberLine", "equivalent", "word", "benchmark", "whole"];
function generateQuiz(rng) {
  return shuffle(rng, QUIZ_PLAN).map((type) => makeQuestion(rng, type));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DENOMS, gcd, simplify, sameValue, makeRng, fractionChoices, makeQuestion, generateQuiz, QUIZ_PLAN };
}

/* ---------------- browser UI ---------------- */
if (typeof document !== "undefined") {
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const app = $("#app");
const rng = Math.random;

const store = {
  load() { try { return JSON.parse(localStorage.getItem("fractionAdventure.v1")) || {}; } catch { return {}; } },
  save(s) { try { localStorage.setItem("fractionAdventure.v1", JSON.stringify(s)); } catch { /* private mode */ } },
};
const progress = Object.assign({ done: {}, stars: 0, bestQuiz: null }, store.load());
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
const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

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
    aria-label="${n} out of ${d} equal parts shaded">${cells}</div>
    ${label ? `<div class="bar-label"><span>0</span><span>${fracHTML(n, d)}</span><span>1 whole</span></div>` : ""}</div>`;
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
  return `<svg class="pizza" viewBox="0 0 200 200" role="img" aria-label="Pizza cut into ${d} equal slices, ${count} shaded">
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
  if (v.kind === "twoBars") {
    const side = (fr, teal) => fr
      ? `<div class="compare-side">${fracHTML(fr[0], fr[1])}${barHTML(fr[0], fr[1], { teal, label: false })}</div>` : "";
    return `<div class="compare-grid" style="grid-template-columns:${v.b ? "1fr auto 1fr" : "1fr"}">
      ${side(v.a, false)}${v.b ? `<div class="vs">vs</div>${side(v.b, true)}` : ""}</div>`;
  }
  return "";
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
          setFeedback(root, "good", "🏆 Fraction hero!", `${question.why} You finished every lesson — the Exam Quiz is waiting for you! 🎓`);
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
];

/* ---------------- map & lesson shell ---------------- */
function showMap() {
  const doneCount = LESSONS.filter((_, i) => progress.done[i]).length;
  app.innerHTML = `
    <section class="hero">
      <h1>Your <span class="rainbow">Fraction Adventure</span> 🗺️</h1>
      <p>Six missions, from pizza slices to the number line — then a real exam-style quiz.
      ${doneCount ? `You've finished <strong>${doneCount} of ${LESSONS.length}</strong> missions. Keep going!` : "Start with Mission 1, or jump anywhere you like."}</p>
    </section>
    <section class="map">
      ${LESSONS.map((l, i) => `
        <button type="button" class="level-card ${l.color}" data-lesson="${i}" style="animation-delay:${i * 0.07}s">
          <span class="num">${i + 1}</span>
          ${progress.done[i] ? `<span class="done-badge" title="Mission complete">⭐</span>` : ""}
          <span class="icon">${l.icon}</span><h2>${l.title}</h2><p>${l.blurb}</p>
        </button>`).join("")}
      <button type="button" class="level-card quiz-card" data-quiz="1" style="animation-delay:.45s">
        <span class="num" style="background:var(--sun);color:var(--ink)">🎓</span>
        ${progress.bestQuiz !== null ? `<span class="done-badge" title="Best score">🏅 ${progress.bestQuiz}/10</span>` : ""}
        <span class="icon">📝</span><h2>Exam Quiz</h2>
        <p>10 random questions, just like a real test — no hints until the end. New questions every time!</p>
      </button>
    </section>`;
  app.addEventListener("click", mapClick);
  scrollTop();
}
function mapClick(e) {
  const lesson = e.target.closest("[data-lesson]");
  const quiz = e.target.closest("[data-quiz]");
  if (lesson) { app.removeEventListener("click", mapClick); showLesson(+lesson.dataset.lesson); }
  else if (quiz) { app.removeEventListener("click", mapClick); showQuizIntro(); }
}

function showLesson(idx) {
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
      : `<button type="button" class="btn grape" id="nextBtn">🎓 Take the Exam Quiz!</button>`;
    $("#lessonNext").innerHTML = `${next}<button type="button" class="btn ghost" id="mapBtn">Back to map 🗺️</button>`;
    $("#nextBtn").addEventListener("click", () =>
      idx + 1 < LESSONS.length ? showLesson(idx + 1) : showQuizIntro());
    $("#mapBtn").addEventListener("click", showMap);
    $("#lessonNext").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  scrollTop();
}

/* ---------------- exam quiz ---------------- */
const SKILL_TO_LESSON = {
  "Parts of a whole": 0, "Unit fractions": 1, "Number line": 2,
  "Equivalent fractions": 3, "Comparing fractions": 4, "Comparing to 1/2": 4,
  "Fractions and wholes": 5, "Word problems": 5,
};
let quiz = null;

function showQuizIntro() {
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="backBtn">🗺️ Map</button>
        <h1>🎓 Exam Quiz</h1>
      </div>
      <div class="card">
        ${mascot(`This is like a <strong>real test</strong>: <strong>10 questions</strong>, picked at random. No hints while you work — but you can go back and change answers before you finish. At the end I'll show you every answer and explain it. Take your time and think like a detective 🔍`)}
        ${progress.bestQuiz !== null ? `<p class="big-text" style="text-align:center">Your best score so far: <strong>${progress.bestQuiz}/10</strong> 🏅 Can you beat it?</p>` : ""}
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="btn grape" id="startBtn" style="font-size:1.35rem;padding:18px 42px">Start the quiz 🚀</button>
        </div>
      </div>
    </section>`;
  $("#backBtn").addEventListener("click", showMap);
  $("#startBtn").addEventListener("click", startQuiz);
  scrollTop();
}

function startQuiz() {
  quiz = { questions: generateQuiz(rng), answers: Array(10).fill(null), current: 0, startedAt: Date.now(), timerId: null };
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="quitBtn">🗺️ Map</button>
        <h1>🎓 Exam Quiz</h1>
        <span class="timer" id="timer">⏱ 0:00</span>
      </div>
      <div class="card">
        <div class="quiz-top">
          <strong id="qCounter"></strong>
          <div class="progress-track"><div class="progress-fill" id="progressFill"></div></div>
        </div>
        <div class="q-dots" id="qDots"></div>
        <div id="qBody"></div>
        <div class="btn-row">
          <button type="button" class="btn ghost" id="prevBtn">⬅ Back</button>
          <button type="button" class="btn" id="nextBtn">Next ➜</button>
          <button type="button" class="btn coral" id="submitBtn" style="margin-left:auto">Finish &amp; see score 🏁</button>
        </div>
        <div id="submitWarn"></div>
      </div>
    </section>`;
  $("#quitBtn").addEventListener("click", () => { stopTimer(); showMap(); });
  $("#prevBtn").addEventListener("click", () => { if (quiz.current > 0) { quiz.current--; drawQuestion(); } });
  $("#nextBtn").addEventListener("click", () => { if (quiz.current < 9) { quiz.current++; drawQuestion(); } });
  $("#submitBtn").addEventListener("click", trySubmit);
  quiz.timerId = setInterval(() => {
    const s = Math.floor((Date.now() - quiz.startedAt) / 1000);
    const t = $("#timer"); if (t) t.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }, 500);
  drawQuestion(); scrollTop();
}
const stopTimer = () => { if (quiz && quiz.timerId) clearInterval(quiz.timerId); };

function drawQuestion() {
  const q = quiz.questions[quiz.current];
  const answered = quiz.answers.filter((a) => a !== null).length;
  $("#qCounter").textContent = `Question ${quiz.current + 1} of 10`;
  $("#progressFill").style.width = `${(answered / 10) * 100}%`;
  $("#qDots").innerHTML = quiz.questions.map((_, i) =>
    `<button type="button" class="q-dot${i === quiz.current ? " current" : ""}${quiz.answers[i] !== null ? " answered" : ""}"
      data-q="${i}" aria-label="Go to question ${i + 1}${quiz.answers[i] !== null ? ", answered" : ""}">${i + 1}</button>`).join("");
  $("#qBody").innerHTML = `
    <p class="q-text">${q.prompt}</p>
    ${visualHTML(q.visual)}
    <div class="choices" id="qChoices">
      ${q.choices.map((c, i) => `<button type="button" class="choice${quiz.answers[quiz.current] === i ? " selected" : ""}" data-i="${i}">${choiceLabel(c)}</button>`).join("")}
    </div>`;
  $("#prevBtn").disabled = quiz.current === 0;
  $("#nextBtn").disabled = quiz.current === 9;
  $("#submitWarn").innerHTML = "";
  $$("#qDots .q-dot").forEach((dot) => dot.addEventListener("click", () => { quiz.current = +dot.dataset.q; drawQuestion(); }));
  $$("#qChoices .choice").forEach((btn) => btn.addEventListener("click", () => {
    const answeredAt = quiz.current;
    quiz.answers[answeredAt] = +btn.dataset.i;
    beep(620, .07);
    drawQuestion();
    // gentle auto-advance, like turning a test page — only if still on that question
    if (answeredAt < 9) setTimeout(() => {
      if (quiz && quiz.current === answeredAt && $("#qChoices")) { quiz.current++; drawQuestion(); }
    }, 350);
  }));
}

function trySubmit() {
  const missing = quiz.answers.map((a, i) => (a === null ? i + 1 : null)).filter(Boolean);
  if (missing.length && !trySubmit.warned) {
    trySubmit.warned = true;
    $("#submitWarn").innerHTML = feedbackHTML("try", "✋ Wait — some questions are empty!",
      `Question${missing.length > 1 ? "s" : ""} ${missing.join(", ")} still need${missing.length > 1 ? "" : "s"} an answer. Tap a number above to jump there, or press Finish again to hand it in anyway.`);
    soundTry();
    return;
  }
  trySubmit.warned = false;
  finishQuiz();
}

function finishQuiz() {
  stopTimer();
  const seconds = Math.round((Date.now() - quiz.startedAt) / 1000);
  const score = quiz.questions.filter((q, i) => quiz.answers[i] === q.answerIndex).length;
  if (progress.bestQuiz === null || score > progress.bestQuiz) { progress.bestQuiz = score; store.save(progress); }
  awardStars(score);
  if (score >= 7) { confetti(140); soundGood(); }
  const stars = score >= 9 ? "⭐⭐⭐" : score >= 7 ? "⭐⭐" : score >= 5 ? "⭐" : "🌱";
  const cheer = score === 10 ? "PERFECT SCORE! Fraction champion! 🏆"
    : score >= 8 ? "Amazing work, fraction detective! 🎉"
    : score >= 6 ? "Great job! A little more practice and you'll be unstoppable 💪"
    : score >= 4 ? "Good effort! Look at the explanations below — that's where the learning happens 🌱"
    : "Every expert started somewhere. Read the explanations, replay a mission, and try again — you've got this! 🦊";
  const missedSkills = [...new Set(quiz.questions
    .filter((q, i) => quiz.answers[i] !== q.answerIndex).map((q) => q.skill))];
  app.innerHTML = `
    <section class="lesson">
      <div class="lesson-head">
        <button type="button" class="back-btn" id="backBtn">🗺️ Map</button>
        <h1>🎓 Quiz Results</h1>
      </div>
      <div class="card">
        <div class="score-hero">
          <span class="trophy">${score >= 7 ? "🏆" : score >= 4 ? "🎖️" : "🌱"}</span>
          <div class="score-stars">${stars}</div>
          <h2>${score} out of 10</h2>
          <p class="big-text">${cheer}</p>
          <p>⏱ Time: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} · Best score: ${progress.bestQuiz}/10</p>
        </div>
        ${missedSkills.length ? `<p class="big-text" style="text-align:center">Want to get stronger? Replay:
          ${missedSkills.map((s) => `<button type="button" class="chip" data-practice="${SKILL_TO_LESSON[s]}">${LESSONS[SKILL_TO_LESSON[s]].icon} ${s}</button>`).join(" ")}</p>` : ""}
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="btn grape" id="againBtn">New quiz, new questions 🎲</button>
          <button type="button" class="btn ghost" id="mapBtn">Back to map 🗺️</button>
        </div>
      </div>
      <div class="card">
        <h2>🔍 Review every question</h2>
        ${quiz.questions.map((q, i) => {
          const ok = quiz.answers[i] === q.answerIndex;
          const mine = quiz.answers[i] === null ? "no answer" : choiceLabel(q.choices[quiz.answers[i]]);
          return `<div class="review-item ${ok ? "ok" : "miss"}">
            <div class="r-q">${ok ? "✅" : "❌"} ${i + 1}. ${q.prompt}</div>
            ${visualHTML(q.visual)}
            <div class="r-why">Your answer: <strong>${mine}</strong>${ok ? "" : ` · Correct answer: <strong>${choiceLabel(q.choices[q.answerIndex])}</strong>`}<br>${q.why}</div>
          </div>`;
        }).join("")}
      </div>
    </section>`;
  $("#backBtn").addEventListener("click", showMap);
  $("#mapBtn").addEventListener("click", showMap);
  $("#againBtn").addEventListener("click", startQuiz);
  $$("[data-practice]").forEach((b) => b.addEventListener("click", () => showLesson(+b.dataset.practice)));
  scrollTop();
}

$("#brandBtn").addEventListener("click", showMap);
showMap();
}
