/* Savings Surprise — shared savings engine.
   Works in the browser (window.SSEngine) and in Node (module.exports).
   Core promise: the planned amounts always add up to the goal exactly,
   every amount is a multiple of the rounding step (0.5 or 1),
   and no amount is above the daily cap. */
(function (root) {
  "use strict";

  // ---------- seeded randomness (reproducible from the save code) ----------
  function hashSeed(str) {
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (let i = 0; i < str.length; i++) {
      const k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
  }
  function rng(seed) { // sfc32
    let [a, b, c, d] = hashSeed(String(seed));
    return function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  /* Take up to n items whose key() is different for each.
     Offering someone a choice between two identical options is not a choice;
     every game that shows N options must route them through this. */
  function distinctBy(items, n, key) {
    const seen = new Set(), out = [];
    for (const it of items) {
      const k = key(it);
      if (seen.has(k)) continue;
      seen.add(k); out.push(it);
      if (out.length === n) return out;
    }
    // Not enough distinct kinds left (end of a challenge): top up rather than block.
    for (const it of items) {
      if (out.indexOf(it) === -1) { out.push(it); if (out.length === n) break; }
    }
    return out;
  }

  function newSeed() {
    const c = (typeof crypto !== "undefined" && crypto.getRandomValues) ? crypto.getRandomValues(new Uint32Array(2)) : [Date.now(), Math.random() * 1e9];
    return (c[0] >>> 0).toString(36) + (c[1] >>> 0).toString(36);
  }

  // ---------- money (whole numbers and halves only) ----------
  // Work in "steps" (integers) internally so there is never floating error.
  function toSteps(x, step) { return Math.round(x / step); }
  function fromSteps(n, step) { return Math.round(n * step * 100) / 100; }
  function roundTo(x, step) { return fromSteps(toSteps(x, step), step); }

  /* Cumulative rounding: turn exact amounts (which add up to a whole number of
     steps) into step-sized amounts with the same total. Zero days stay zero. */
  function cumRound(exact, step) {
    const out = new Array(exact.length).fill(0);
    let cum = 0, prev = 0;
    for (let i = 0; i < exact.length; i++) {
      if (exact[i] <= 0) continue;
      cum += exact[i];
      const r = Math.round(cum / step + 1e-9);
      out[i] = fromSteps(r - prev, step);
      prev = r;
    }
    return out;
  }

  // ---------- dates (always local, never UTC) ----------
  function iso(d) {
    const y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate();
    return y + "-" + String(m).padStart(2, "0") + "-" + String(dd).padStart(2, "0");
  }
  function parseISO(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); }
  /* Test clock. Shifts only what "today" means, in whole days, so a tester can
     walk a 60-day challenge in a minute while every other date rule — streaks,
     missed days, rollover — runs exactly the code a buyer runs. It stays 0
     unless the test tooling sets it, and nothing else in the engine reads it. */
  let clockShift = 0;
  function setClockShift(n) { clockShift = Number(n) || 0; }
  function getClockShift() { return clockShift; }
  function todayISO(now) {
    const d = now ? new Date(now) : new Date();
    if (clockShift) d.setDate(d.getDate() + clockShift);
    return iso(d);
  }
  function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function dayIndex(start, s) { // whole days from start to s, DST-safe (noon anchors)
    return Math.round((parseISO(s) - parseISO(start)) / 86400000);
  }
  function daysInclusive(start, end) { return dayIndex(start, end) + 1; }

  // ---------- balanced multiset ----------
  /* wanted: [{m: multiplier, n: count}] for the special days (m != 1).
     All multipliers are multiples of 0.5. Returns `days` multipliers whose sum
     is exactly `days`, built by converting 1.0 days, never by hoping. */
  function balancedMultiset(days, wanted) {
    const list = [];
    let special = 0;
    const w = wanted.slice().sort((a, b) => b.m - a.m);
    for (const e of w) {
      const n = Math.max(0, Math.min(e.n, days - special));
      for (let i = 0; i < n; i++) list.push(e.m);
      special += n;
    }
    while (list.length < days) list.push(1);
    // excess in half-steps
    let ex = Math.round((list.reduce((s, x) => s + x, 0) - days) * 2);
    let guard = 0;
    while (ex !== 0 && guard++ < days * 8) {
      if (ex > 0) {
        // too much: turn a 1 into 0.5 (or 0), else lower the largest
        let i = list.indexOf(1);
        if (i >= 0) { const take = ex >= 2 && list.filter(x => x === 0).length < days * 0.2 ? 1 : 0.5; list[i] = 1 - take; ex -= take * 2; }
        else { let j = list.indexOf(Math.max(...list)); list[j] -= 0.5; ex -= 1; }
      } else {
        let i = list.indexOf(1);
        if (i >= 0) { list[i] = 1.5; ex += 1; }
        else { let j = list.indexOf(Math.min(...list)); list[j] += 0.5; ex += 1; }
      }
    }
    return list;
  }

  /* Spread `target` over the multipliers, respecting a daily cap.
     Returns {ok, amounts} or {ok:false, reason, minCap}. */
  function plan(mults, target, step, cap) {
    const n = mults.length;
    if (target <= 0 || n === 0) return { ok: true, amounts: new Array(n).fill(0) };
    const idx = mults.map((m, i) => i).filter(i => mults[i] > 0);
    if (!idx.length) {
      // every remaining day is a day off but money is still owed: use them anyway
      return plan(mults.map(() => 1), target, step, cap);
    }
    const exact = new Array(n).fill(0);
    let free = idx.slice(), left = target;
    if (cap != null && cap > 0) {
      if (cap * idx.length + 1e-9 < target) {
        return { ok: false, reason: "cap", minCap: roundUp(target / idx.length, step) };
      }
      // water-filling: give capped days the cap, share the rest by weight
      for (let pass = 0; pass < n + 2; pass++) {
        const wsum = free.reduce((s, i) => s + mults[i], 0);
        let over = [];
        for (const i of free) { const v = left * mults[i] / wsum; if (v > cap + 1e-9) over.push(i); }
        if (!over.length) { for (const i of free) exact[i] = left * mults[i] / wsum; break; }
        for (const i of over) { exact[i] = cap; left -= cap; }
        free = free.filter(i => !over.includes(i));
        if (!free.length) break;
      }
    } else {
      const wsum = idx.reduce((s, i) => s + mults[i], 0);
      for (const i of idx) exact[i] = target * mults[i] / wsum;
    }
    const amounts = cumRound(exact, step);
    return { ok: true, amounts };
  }
  function roundUp(x, step) { return fromSteps(Math.ceil(x / step - 1e-9), step); }

  // ---------- the challenge state machine (calendar / door / weather games) ----------
  /* state = {v, game, goal, step, cap, start, end, seed, mults, log:{i: amount}, extras:[{date, amount}]} */
  function createChallenge(opts) {
    const days = daysInclusive(opts.start, opts.end);
    const r = rng(opts.seed);
    const mults = shuffle(balancedMultiset(days, opts.wanted(days)), r);
    return {
      v: 1, game: opts.game, goal: roundTo(opts.goal, opts.step), step: opts.step,
      cap: opts.cap || null, start: opts.start, end: opts.end, seed: opts.seed,
      mults, log: {}, extras: []
    };
  }
  function savedSoFar(st) {
    let s = 0;
    for (const k in st.log) s += st.log[k];
    for (const e of st.extras) s += e.amount;
    return Math.round(s * 100) / 100;
  }
  function remainingPlan(st) {
    const days = st.mults.length;
    const open = [];
    for (let i = 0; i < days; i++) if (!(i in st.log)) open.push(i);
    const target = Math.max(0, roundTo(st.goal - savedSoFar(st), st.step));
    const p = plan(open.map(i => st.mults[i]), target, st.step, st.cap);
    const map = {};
    if (p.ok) open.forEach((i, k) => { map[i] = p.amounts[k]; });
    return { ok: p.ok, minCap: p.minCap, byDay: map, target };
  }
  function biggestDay(st) {
    const r = remainingPlan(st);
    return Math.max(0, ...Object.values(r.byDay));
  }
  // what today's (or a missed) day asks for
  function amountFor(st, i) { return remainingPlan(st).byDay[i]; }
  function record(st, i, amount) { st.log[i] = roundTo(amount, st.step); return st; }
  function addExtra(st, date, amount) { st.extras.push({ date, amount: roundTo(amount, st.step) }); return st; }

  // ---------- save code ----------
  function encode(obj) {
    const json = JSON.stringify(obj);
    const b64 = (typeof btoa !== "undefined") ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, "utf8").toString("base64");
    return "SS1-" + b64.replace(/=+$/, "");
  }
  function decode(code) {
    let s = String(code).trim().replace(/\s+/g, "");
    if (!s.startsWith("SS1-")) throw new Error("That doesn't look like a save code.");
    s = s.slice(4);
    while (s.length % 4) s += "=";
    const json = (typeof atob !== "undefined") ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, "base64").toString("utf8");
    return JSON.parse(json);
  }

  const api = {
    rng, shuffle, distinctBy, newSeed, roundTo, roundUp, cumRound, toSteps, fromSteps,
    iso, parseISO, todayISO, addDays, dayIndex, daysInclusive, setClockShift, getClockShift,
    balancedMultiset, plan, createChallenge, savedSoFar, remainingPlan, biggestDay,
    amountFor, record, addExtra, encode, decode
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SSEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
