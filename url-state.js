"use strict";
/* =====================================================================
   URL state — vanilla adapter of Anton Lapshin's use-state-in-url
   ---------------------------------------------------------------------
   The upstream package (https://github.com/AntonLapshin/use-state-in-url)
   is a React hook. This app is deliberately vanilla with no build step,
   so this file vendors the framework-agnostic core of that library —
   typed params with defaults, default values omitted from the URL,
   serialize/deserialize, and batch updates — and exposes it without
   React. The router in app.js supplies `location`/`navigate`, exactly
   like the hook's options object.

   Adapted from use-state-in-url (MIT, Anton Lapshin). Two deliberate
   hardenings over upstream: keys/values are percent-encoded on build
   and decoded on parse (so values may contain "=" or "&"), and a
   malformed number/object falls back to the param's default instead
   of NaN/{}.
   ===================================================================== */

(function (global) {
  function safeDecode(value) {
    try { return decodeURIComponent(value); } catch { return value; }
  }

  function parseSearch(search) {
    const params = new Map();
    const query = String(search || "").replace(/^\?/, "");
    if (!query) return params;
    for (const pair of query.split("&")) {
      if (!pair) continue;
      const eq = pair.indexOf("=");
      const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq));
      const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1));
      if (key) params.set(key, value); // duplicate keys: last one wins
    }
    return params;
  }

  function buildSearch(params) {
    if (!params || params.size === 0) return "";
    const pairs = [...params.entries()].map(([key, value]) =>
      `${encodeURIComponent(key)}=${encodeURIComponent(value).replace(/%2C/g, ",")}`);
    return "?" + pairs.join("&");
  }

  function inferType(value) {
    if (typeof value === "string") return "string";
    if (typeof value === "number") return "number";
    if (typeof value === "boolean") return "boolean";
    if (Array.isArray(value)) return "array";
    if (typeof value === "object" && value !== null) return "object";
    return "string";
  }

  function deserialize(defaultValue, value) {
    switch (inferType(defaultValue)) {
      case "number": {
        const n = Number(value);
        return Number.isFinite(n) ? n : defaultValue;
      }
      case "boolean":
        return String(value).toLowerCase() === "true";
      case "object":
        try {
          const parsed = JSON.parse(value);
          return parsed && typeof parsed === "object" ? parsed : defaultValue;
        } catch { return defaultValue; }
      case "array":
        return value === "" ? [] : String(value).split(",");
      default:
        return value;
    }
  }

  function serialize(defaultValue, value) {
    switch (inferType(defaultValue)) {
      case "number": return String(value);
      case "boolean": return value ? "true" : "false";
      case "object": return JSON.stringify(value);
      case "array": return value.join(",");
      default: return String(value);
    }
  }

  function isEqual(a, b) {
    if (Number.isNaN(a) && Number.isNaN(b)) return true;
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (typeof a !== "object" || !a || !b) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every((key) => isEqual(a[key], b[key]));
  }

  function normalizeParam(param) {
    return typeof param === "string" ? { name: param, defaultValue: "" } : param;
  }

  function getParamValue(param, searchParams) {
    const config = normalizeParam(param);
    const value = searchParams.get(config.name);
    return value === undefined ? config.defaultValue
      : deserialize(config.defaultValue, value);
  }

  /* Same updater shape as the hook's third return value: a function
     that mutates a params Map. Setting a param back to its default
     (or to undefined) removes it from the URL. */
  function createUpdater(param, newValue) {
    const config = normalizeParam(param);
    return (params) => {
      if (newValue === undefined || isEqual(newValue, config.defaultValue)) {
        params.delete(config.name);
      } else {
        params.set(config.name, serialize(config.defaultValue, newValue));
      }
      return params;
    };
  }

  function batchUpdateSearch(search, updates, options = {}) {
    const { includeExisting = true } = options;
    let params = includeExisting ? parseSearch(search) : new Map();
    for (const update of updates) {
      params = Array.isArray(update)
        ? createUpdater(update[0], update[1])(params)
        : update(params);
    }
    return buildSearch(params);
  }

  /* Mirror of useStateInUrl + useBatchUpdate without React:
       const urlState = createUrlState({ location, navigate });
       urlState.get({ name: "page", defaultValue: 1 });
       urlState.set({ name: "page", defaultValue: 1 }, 2);
       urlState.batch([[paramA, vA], [paramB, vB]]);
     `location` may be an object or a function returning one (so a live
     window.location is re-read on every call); `navigate(url, options)`
     performs the actual history write. */
  function createUrlState({ location, navigate }) {
    const loc = () => (typeof location === "function" ? location() : location);
    return {
      get(param) {
        return getParamValue(param, parseSearch(loc().search));
      },
      set(param, value, options) {
        const { pathname, search } = loc();
        navigate(pathname + batchUpdateSearch(search, [[param, value]]), options);
      },
      batch(updates, options = {}) {
        const { pathname, search } = loc();
        const { includeExisting = true, path, ...navOptions } = options;
        const nextSearch = batchUpdateSearch(search, updates, { includeExisting });
        navigate((path || pathname) + nextSearch, navOptions);
      },
    };
  }

  const UrlState = {
    parseSearch, buildSearch, inferType, serialize, deserialize, isEqual,
    normalizeParam, getParamValue, createUpdater, batchUpdateSearch,
    createUrlState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = UrlState;
  if (global) global.UrlState = UrlState;
})(typeof window !== "undefined" ? window : null);
