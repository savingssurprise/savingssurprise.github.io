/* Savings Roulette — phone first.

   The guarantee, same as every other game here: the wheel never changes how much you save
   in total, only WHICH of the planned amounts you take today. remainingPlan() reflows the
   days still to come after every entry, so the last spin lands exactly on the goal.

   The day is a sequence, not a single spin:
     1. call HIGH or LOW before it moves
     2. watch it land
     3. called it right? YOU pick which of the three amounts to take. Wrong? the wheel picks.
     4. right calls earn chips; chips buy a rest day, up to a cap

   Why a call and not just a spin: a spin on its own is one tap with decoration around it,
   which is the thing that made the first four games boring. */
(function () {
  "use strict";
  const A = window.SSApp, E = window.SSEngine, F = window.SSFun;
  const $ = A.$;
  const KEY = "ss.roulette.v1", TITLE = "Savings Roulette";
  const POCKETS = 12;                       // 4 per candidate
  const CHIPS_FOR_REST = 6;
  const restCap = n => Math.max(1, Math.min(6, Math.round(n * 0.08)));

  let st = A.store.get(KEY) || null;
  let day = null;                            // {phase, call, landed, cands, idx}

  const save = () => A.store.set(KEY, st);
  // A zero day is a day off, not a loss. Never show it as the number 0: "it stops on 0"
  // and "Save 0" read like losing, when saving nothing is one of the nicer outcomes.
  const money = n => A.money ? A.money(n) : String(n);
  const label = n => n === 0 ? "a day off" : money(n);

  /* ---------- the day's three candidates ---------- */
  // Distinct amounts only. Offering the same number twice is not a choice, and padding a
  // short list with repeats is exactly the bug that put two identical doors in Countdown.
  function candidates() {
    const r = E.remainingPlan(st);
    const open = Object.keys(r.byDay).map(Number).filter(i => !(i in st.log));
    // On a cold start, keep day-off days out of the offer: landing one on day one means
    // the first thing the game ever does is ask for nothing, which falls flat.
    const cold = E.savedSoFar(st) === 0;
    const seen = new Map();
    for (const i of open) {
      const a = r.byDay[i];
      if (cold && a === 0) continue;
      if (!seen.has(a)) seen.set(a, i);
    }
    if (!seen.size) for (const i of open) if (!seen.has(r.byDay[i])) seen.set(r.byDay[i], i);
    const amounts = [...seen.keys()].sort((x, y) => x - y);
    if (!amounts.length) return [];
    if (amounts.length === 1) return [{ a: amounts[0], i: seen.get(amounts[0]) }];
    if (amounts.length === 2) return amounts.map(a => ({ a, i: seen.get(a) }));
    const mid = amounts[Math.floor(amounts.length / 2)];
    return [amounts[0], mid, amounts[amounts.length - 1]]
      .map(a => ({ a, i: seen.get(a) }));
  }

  function dueCount() {
    const done = Object.keys(st.log).length;
    const elapsed = Math.min(st.mults.length, E.dayIndex(st.start, E.todayISO()) + 1);
    return Math.max(0, elapsed - done);
  }
  function spinsLeft() { return st.mults.length - Object.keys(st.log).length; }
  function restsUsed() { return Object.values(st.log).filter(a => a === 0).length; }

  /* ---------- the wheel ---------- */
  function wheelSVG(cands) {
    const n = cands.length;
    const cols = ["#7FB58A", "#E3A93C", "#C14A38"];            // low, middle, high
    const seg = 360 / POCKETS, parts = [];
    for (let p = 0; p < POCKETS; p++) {
      const k = p % n, c = cols[n === 3 ? k : (k === 0 ? 0 : 2)];
      const a0 = (p * seg - 90) * Math.PI / 180, a1 = ((p + 1) * seg - 90) * Math.PI / 180;
      const x0 = 50 + 48 * Math.cos(a0), y0 = 50 + 48 * Math.sin(a0);
      const x1 = 50 + 48 * Math.cos(a1), y1 = 50 + 48 * Math.sin(a1);
      parts.push(`<path d="M50 50L${x0.toFixed(2)} ${y0.toFixed(2)}A48 48 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${c}"/>`);
      const am = (p * seg + seg / 2 - 90) * Math.PI / 180;
      const tx = 50 + 33 * Math.cos(am), ty = 50 + 33 * Math.sin(am);
      parts.push(`<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" text-anchor="middle" dominant-baseline="central"
        font-size="8" font-weight="700" fill="#0E2E33">${cands[k].a === 0 ? "off" : money(cands[k].a)}</text>`);
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${parts.join("")}
      <circle cx="50" cy="50" r="48" fill="none" stroke="#0E2E33" stroke-width="2"/></svg>`;
  }

  function startDay() {
    const cands = candidates();
    day = { phase: cands.length > 1 ? "call" : "forced", call: null, landed: null, cands, turn: 0 };
    if (cands.length === 1) day.landed = 0;
  }

  async function spin(call) {
    day.call = call; day.phase = "spinning";
    render();
    const n = day.cands.length;
    const r = E.rng(st.seed + ":spin:" + Object.keys(st.log).length);
    const pocket = Math.floor(r() * POCKETS);
    const landed = pocket % n;
    const seg = 360 / POCKETS;
    day.turn += 360 * 5 + (POCKETS - pocket) * seg - seg / 2;
    const w = $("#wheel");
    w.classList.remove("still");
    w.style.setProperty("--turn", day.turn + "deg");
    await new Promise(r2 => setTimeout(r2, 2700));
    day.landed = landed;
    const isHigh = landed === n - 1, isLow = landed === 0;
    const right = (call === "high" && isHigh) || (call === "low" && isLow);
    day.right = right;
    if (right) { st.chips = (st.chips || 0) + 1; F.burst($("#table"), ["#E3A93C", "#85CED1"]); }
    day.phase = right ? "choose" : "forced";
    save(); render();
  }

  function take(k) {
    const c = day.cands[k];
    E.record(st, c.i, c.a);
    st.lastCall = day.call || "-";
    save();
    const done = spinsLeft() === 0;
    day = null;
    render();
    if (done) F.celebrate({ kicker: "Finished", title: "You reached your goal.",
      body: "Every spin added up to exactly what you set out to save.", button: "Lovely" });
  }

  function restDay() {
    if ((st.chips || 0) < CHIPS_FOR_REST) return;
    if (restsUsed() >= restCap(st.mults.length)) { A.toast("That is all the rest days this run allows."); return; }
    const r = E.remainingPlan(st);
    const open = Object.keys(r.byDay).map(Number).filter(i => !(i in st.log));
    if (!open.length) return;
    st.chips -= CHIPS_FOR_REST;
    E.record(st, open[0], 0);
    save(); day = null; render();
    A.toast("A day off. The spins to come pick it up.");
  }

  /* ---------- render ---------- */
  function renderStage() {
    const el = $("#stage");
    if (spinsLeft() === 0) { el.innerHTML = `<p class="verdict">All spins done.</p>`; return; }
    if (dueCount() === 0) { el.innerHTML = `<p class="hint">Today's spin is done. Come back tomorrow.</p>`; return; }
    if (!day) startDay();
    const n = day.cands.length;

    if (day.phase === "call") {
      el.innerHTML = `<p class="hint" style="margin:10px 0 0">Call it before it spins. Get it right and you choose which amount to take.</p>
        <div class="calls">
          <button data-c="low" aria-pressed="false">LOW<span class="sub">it stops on ${label(day.cands[0].a)}</span></button>
          <button data-c="high" aria-pressed="false">HIGH<span class="sub">it stops on ${label(day.cands[n-1].a)}</span></button>
        </div>`;
      el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => spin(b.dataset.c));
      return;
    }
    if (day.phase === "spinning") { el.innerHTML = `<p class="verdict">Spinning…</p>`; return; }

    const landedAmt = label(day.cands[day.landed].a);
    if (day.phase === "choose") {
      el.innerHTML = `<p class="verdict">You called it. It stopped on ${landedAmt} — now you pick.</p>
        <div class="pockets">${day.cands.map((c, k) =>
          `<button data-k="${k}"><b>${c.a === 0 ? "Take a day off" : money(c.a)}</b>${k === day.landed ? '<span class="sub">where it landed</span>' : ""}</button>`).join("")}</div>`;
    } else {
      el.innerHTML = `<p class="verdict${day.call ? " miss" : ""}">${day.call ? "Not this time." : "One amount left."} The wheel says ${landedAmt}.</p>
        <div class="pockets"><button data-k="${day.landed}"><b>${day.cands[day.landed].a === 0 ? "Take the day off" : "Save " + landedAmt}</b></button></div>`;
    }
    el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => take(+b.dataset.k));
  }

  function renderChips() {
    const c = st.chips || 0, cap = restCap(st.mults.length), used = restsUsed();
    const dots = [...Array(CHIPS_FOR_REST)].map((_, i) => `<i class="${i < c % CHIPS_FOR_REST || c >= CHIPS_FOR_REST ? "" : "off"}"></i>`).join("");
    const can = c >= CHIPS_FOR_REST && used < cap;
    $("#chipRow").innerHTML = `<span class="cap">Chips ${c}</span>${dots}` +
      (can ? ` <button class="ghost" id="restBtn" style="min-height:0;padding:7px 12px">Spend ${CHIPS_FOR_REST} on a day off</button>` : "");
    if (can) $("#restBtn").onclick = restDay;
  }

  function render() {
    if (!st) { $("#setup").hidden = false; $("#play").hidden = true; return; }
    $("#setup").hidden = true; $("#play").hidden = false;
    const saved = E.savedSoFar(st), left = Math.max(0, Math.round((st.goal - saved) * 100) / 100);
    $("#sSaved").textContent = money(saved);
    $("#sLeft").textContent = money(left);
    $("#sSpins").textContent = spinsLeft();
    $("#sGoal").textContent = `Goal ${money(st.goal)}`;
    $("#prog").style.width = Math.min(100, st.goal ? saved / st.goal * 100 : 0) + "%";
    if (!day) startDay();
    $("#wsvg").innerHTML = wheelSVG(day.cands.length ? day.cands : [{ a: 0 }]);
    // The hub is the result read-out: leaving it on "?" after the wheel stops makes the
    // spin feel unfinished, and the answer is already on screen anyway.
    $("#hub").textContent = (day.landed != null && day.phase !== "spinning")
      ? (day.cands[day.landed].a === 0 ? "off" : money(day.cands[day.landed].a))
      : (day.phase === "spinning" ? "…" : "?");
    renderStage(); renderChips();
    const rows = Object.keys(st.log).sort((a, b) => a - b).map(i =>
      `<tr><td>${+i + 1}</td><td>${st.log[i] === 0 ? "day off" : ""}</td><td>${money(st.log[i])}</td></tr>`).join("");
    $("#log").innerHTML = rows || `<tr><td colspan="3" class="hint">Nothing yet.</td></tr>`;
  }

  /* ---------- setup ---------- */
  function readSetup() {
    const goal = parseFloat($("#goal").value), len = parseInt($("#len").value, 10);
    const step = parseFloat($("#step").value) || 1;
    const capRaw = parseFloat($("#cap").value);
    return { goal, len, step, cap: isFinite(capRaw) && capRaw > 0 ? capRaw : null, start: $("#start").value };
  }
  function preview() {
    const s = readSetup(), p = $("#preview");
    if (!(s.goal > 0) || !(s.len >= 7 && s.len <= 200)) { p.textContent = "Fill in a goal and between 7 and 200 spins."; return; }
    const perDay = s.goal / s.len;
    p.innerHTML = `About <b>${money(Math.round(perDay * 100) / 100)}</b> a day on average, over ${s.len} spins. Some days land smaller, some bigger, and the total is exactly ${money(s.goal)}.`;
  }
  function start() {
    const s = readSetup();
    if (!(s.goal > 0)) { A.toast("Put in a goal first."); return; }
    if (!(s.len >= 7 && s.len <= 200)) { A.toast("Between 7 and 200 spins."); return; }
    const startISO = s.start || E.todayISO();
    st = E.createChallenge({
      game: "roulette", goal: s.goal, step: s.step, cap: s.cap,
      start: startISO, end: E.addDays(startISO, s.len - 1), seed: E.newSeed(),
      wanted: d => [{ m: 2, n: Math.round(d * 0.10) }, { m: 1.5, n: Math.round(d * 0.18) },
                    { m: 0.5, n: Math.round(d * 0.18) }, { m: 0, n: Math.round(d * 0.06) }]
    });
    st.chips = 0;
    save(); day = null; render();
  }

  /* ---------- wiring ---------- */
  $("#startBtn").onclick = start;
  ["goal", "len", "step", "cap"].forEach(id => { $("#" + id).oninput = preview; $("#" + id).onchange = preview; });
  $("#extraBtn").onclick = () => {
    const v = parseFloat($("#extra").value);
    if (!(v > 0)) { A.toast("Put in an amount."); return; }
    E.addExtra(st, E.todayISO(), v); $("#extra").value = ""; save(); day = null; render();
    A.toast("Added. The spins to come got smaller.");
  };
  if (!$("#start").value) $("#start").value = E.todayISO();
  preview();
  window.__roulette = { get st() { return st; }, get day() { return day; }, take, spin };
  render();
  A.registerSW("../sw.js");
})();
