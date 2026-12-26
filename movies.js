"use strict";
/* =====================================================================
   Movies — animated video lessons (Math + Reading)
   ---------------------------------------------------------------------
   The catalog for the Math and Reading Movies sections. To add a movie:
     1. Drop the .mp4 and a poster .jpg into videos/
     2. Append one entry below (id, subject "math"|"reading", title, blurb, src, poster,
        duration in seconds, tricks, chapters)
   The library screen, player, watched badges and resume positions
   all read from this list — no other code changes needed.
   ===================================================================== */

const MATH_MOVIES = [
  {
    id: "fractions-grow-shrink-simplify",
    icon: "🍕",
    color: "c-coral",
    subject: "math",
    topic: "Fractions",
    title: "Fractions That Grow, Shrink, and Change Their Clothes",
    blurb: "Watch fourths pile up past one whole, pieces leave when we subtract, and 2/4 change its clothes into 1/2 — without the amount ever moving.",
    src: "videos/fractions-grow-shrink-simplify.mp4",
    poster: "videos/fractions-grow-shrink-simplify.jpg",
    duration: 244,
    tricks: [
      "Bottom number = size of the pieces",
      "Adding and subtracting only change the count",
      "Cutting or grouping changes the numbers, never the amount",
    ],
    chapters: [
      { at: 0, label: "Start" },
      { at: 7, label: "Pieces of a whole" },
      { at: 29, label: "Adding: pieces pile up" },
      { at: 64, label: "Past one whole" },
      { at: 89, label: "Subtracting: pieces leave" },
      { at: 122, label: "Changing clothes" },
      { at: 179, label: "Your turn" },
      { at: 221, label: "Three tricks" },
    ],
    practiceLesson: 9, // "Fraction Math & Groups" mission index
  },
  {
    id: "comparing-fractions-bigger-piece-wins",
    icon: "⚖️",
    color: "c-teal",
    subject: "math",
    topic: "Fractions",
    title: "Which Fraction Wins? Bigger Piece Wins",
    blurb: "Same bottom? Count the pieces. Same top? Bigger bottom means smaller pieces. And when nothing matches, check against one half.",
    src: "videos/comparing-fractions-bigger-piece-wins.mp4",
    poster: "videos/comparing-fractions-bigger-piece-wins.jpg",
    duration: 220,
    tricks: [
      "Same bottom: count the pieces",
      "Bigger bottom means smaller pieces",
      "Check against one half",
    ],
    chapters: [
      { at: 0, label: "Start" },
      { at: 6, label: "Same bottom? Count!" },
      { at: 31, label: "One piece each" },
      { at: 68, label: "Same top? Bigger pieces" },
      { at: 92, label: "The half trick" },
      { at: 129, label: "The missing piece" },
      { at: 154, label: "Your turn" },
      { at: 198, label: "Three tricks" },
    ],
    practiceLesson: 4, // "Which Is Bigger?" mission index
  },
  {
    id: "test-detective-check-before-you-click",
    icon: "🔍",
    color: "c-grape",
    subject: "math",
    topic: "Test Skills",
    title: "Test Detective: Check It Before You Click It",
    blurb: "Five detective moves for any test: cover the answers and solve first, size-check, cross out the silly ones, check backwards, and circle sneaky words.",
    src: "videos/test-detective-check-before-you-click.mp4",
    poster: "videos/test-detective-check-before-you-click.jpg",
    duration: 256,
    tricks: [
      "Cover the answers, solve it yourself first",
      "Size-check and cross out the silly ones",
      "Check backwards — doubt is a superpower",
    ],
    chapters: [
      { at: 0, label: "Start" },
      { at: 7, label: "Cover and solve" },
      { at: 41, label: "The size check" },
      { at: 70, label: "Cross out silly ones" },
      { at: 102, label: "Check backwards" },
      { at: 144, label: "Trap-word glasses" },
      { at: 177, label: "Your turn, detective" },
      { at: 237, label: "The detective kit" },
    ],
    practiceLesson: 23, // "FAST Format Training" mission index
  },
  {
    id: "fractions-on-the-number-line",
    icon: "🐰",
    color: "c-sun",
    subject: "math",
    topic: "Fractions",
    title: "Fractions on the Number Line: Every Fraction Has an Address",
    blurb: "Split the street into equal jumps, count jumps from zero (not marks!), use the 0, 1/2, 1 landmarks, and see why equal fractions share one address.",
    src: "videos/fractions-on-the-number-line.mp4",
    poster: "videos/fractions-on-the-number-line.jpg",
    duration: 239,
    tricks: [
      "Bottom number = jumps to make one whole",
      "Count jumps from zero, not marks",
      "Right means bigger; same point means equal",
    ],
    chapters: [
      { at: 0, label: "Start" },
      { at: 7, label: "The number street" },
      { at: 36, label: "Split, count jumps" },
      { at: 76, label: "Landmarks 0, 1/2, 1" },
      { at: 106, label: "Same point, new names" },
      { at: 131, label: "Right means bigger" },
      { at: 161, label: "Your turn" },
      { at: 220, label: "Three tricks" },
    ],
    practiceLesson: 2, // "Fractions on a Number Line" mission index
  },
  {
    id: "geometry-shapes-lines-angles",
    icon: "📐",
    color: "c-blue",
    subject: "math",
    topic: "Geometry",
    title: "Geometry: Shapes, Lines, and Square Corners",
    blurb: "Dots stop, arrows go forever: spot segments, lines and rays, square corners, parallel tracks, the quadrilateral family, fold-in-half symmetry, and fence-or-blanket perimeter and area.",
    src: "videos/geometry-shapes-lines-angles.mp4",
    poster: "videos/geometry-shapes-lines-angles.jpg",
    duration: 312,
    tricks: [
      "Ends tell the story: dots stop, arrows go forever",
      "A right angle is a square corner with a little square mark",
      "Parallel lines never meet; a square belongs to every family",
      "Fence around (perimeter), blanket inside (area, square units)",
    ],
    chapters: [
      { at: 0, label: "Start" },
      { at: 9, label: "The ends tell the story" },
      { at: 43, label: "Angles and square corners" },
      { at: 80, label: "Crossing or never meeting" },
      { at: 113, label: "The quadrilateral family" },
      { at: 165, label: "Fold it in half" },
      { at: 192, label: "Fence or blanket" },
      { at: 235, label: "Your turn" },
      { at: 294, label: "Four tricks" },
    ],
    practiceLesson: 18, // "Shapes, Lines & Symmetry" mission index
  },
  {
    id: "reading-detective-prove-it",
    icon: "📖",
    color: "c-pink",
    subject: "reading",
    topic: "Reading Skills",
    title: "Reading Detective: Prove It With Evidence",
    blurb: "Answers hide in the text: read the question first, point to the proof, cross out what the text never said, and swap-test tricky words.",
    src: "videos/reading-detective-prove-it.mp4",
    poster: "videos/reading-detective-prove-it.jpg",
    duration: 270,
    tricks: [
      "Read the question first, then hunt",
      "Point to the proof — no pointing, it's a guess",
      "Cross out what the text never said",
    ],
    chapters: [
      { at: 0, label: "Start" },
      { at: 9, label: "Read the question first" },
      { at: 41, label: "Point to the proof" },
      { at: 69, label: "Cross out never-said" },
      { at: 108, label: "Word clues" },
      { at: 148, label: "Whole-story check" },
      { at: 182, label: "Your turn, detective" },
      { at: 252, label: "The detective kit" },
    ],
    practiceReadingLesson: 0, // "Character Change Detectives" quest index
  },
];

const MathMovies = { MATH_MOVIES };
if (typeof module !== "undefined" && module.exports) module.exports = MathMovies;
if (typeof window !== "undefined") window.MathMovies = MathMovies;
