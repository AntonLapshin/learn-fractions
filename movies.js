"use strict";
/* =====================================================================
   Math Movies — animated video lessons
   ---------------------------------------------------------------------
   The catalog for the Math Movies section. To add a movie:
     1. Drop the .mp4 and a poster .jpg into videos/
     2. Append one entry below (id, title, blurb, src, poster,
        duration in seconds, tricks, chapters)
   The library screen, player, watched badges and resume positions
   all read from this list — no other code changes needed.
   ===================================================================== */

const MATH_MOVIES = [
  {
    id: "fractions-grow-shrink-simplify",
    icon: "🍕",
    color: "c-coral",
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
];

const MathMovies = { MATH_MOVIES };
if (typeof module !== "undefined" && module.exports) module.exports = MathMovies;
if (typeof window !== "undefined") window.MathMovies = MathMovies;
