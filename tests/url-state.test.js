"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseSearch, buildSearch, getParamValue, createUpdater,
  batchUpdateSearch, createUrlState,
} = require("../url-state.js");

test("parse/build round-trips, last duplicate wins, values may contain =", () => {
  const params = parseSearch("?view=lesson&lesson=3&note=a%3Db%26c&view=movie");
  assert.equal(params.get("view"), "movie");
  assert.equal(params.get("note"), "a=b&c");
  assert.equal(buildSearch(new Map([["q", "a=b&c"]] )), "?q=a%3Db%26c");
  assert.equal(buildSearch(new Map()), "");
  assert.equal(parseSearch("").size, 0);
});

test("typed params fall back to defaults, defaults are omitted", () => {
  const page = { name: "page", defaultValue: 1 };
  assert.equal(getParamValue(page, parseSearch("")), 1);
  assert.equal(getParamValue(page, parseSearch("?page=4")), 4);
  assert.equal(getParamValue(page, parseSearch("?page=banana")), 1);
  assert.equal(getParamValue({ name: "on", defaultValue: false },
    parseSearch("?on=true")), true);
  assert.deepEqual(getParamValue({ name: "tags", defaultValue: [] },
    parseSearch("?tags=a,b")), ["a", "b"]);
  assert.deepEqual(getParamValue({ name: "tags", defaultValue: [] },
    parseSearch("?tags=")), []);

  const params = parseSearch("?page=4&view=math");
  createUpdater(page, 1)(params); // back to default removes the param
  assert.equal(buildSearch(params), "?view=math");
});

test("batch update changes several params in one URL, preserving others", () => {
  const view = { name: "view", defaultValue: "" };
  const lesson = { name: "lesson", defaultValue: 1 };
  assert.equal(
    batchUpdateSearch("?utm=keep&view=math", [[view, "lesson"], [lesson, 3]]),
    "?utm=keep&view=lesson&lesson=3");
  assert.equal(
    batchUpdateSearch("?utm=drop&view=math", [[view, ""]],
      { includeExisting: false }),
    "");
});

test("createUrlState mirrors the hook's location/navigate contract", () => {
  let location = { pathname: "/learn-fractions/", search: "?view=math" };
  const seen = [];
  const urlState = createUrlState({
    location: () => location,
    navigate: (url, options) => seen.push([url, options]),
  });
  const view = { name: "view", defaultValue: "" };
  const q = { name: "q", defaultValue: 1 };
  assert.equal(urlState.get(view), "math");
  urlState.batch([[view, "exam"], [{ name: "mode", defaultValue: "" }, "full"], [q, 12]],
    { replace: true });
  assert.deepEqual(seen, [["/learn-fractions/?view=exam&mode=full&q=12",
    { replace: true }]]);
  location = { pathname: "/learn-fractions/", search: "?view=exam&mode=full&q=12" };
  urlState.set(q, 1); // default again: q disappears
  assert.equal(seen[1][0], "/learn-fractions/?view=exam&mode=full");
});
