/* Savings Slot Machine — phone first.

   Same guarantee as every game here: the reels only ever show amounts that are already in
   the plan, and remainingPlan() reflows what is left after each day, so the final spin lands
   exactly on the goal. The machine decides WHICH planned amount you take, never the total.

   The day is a sequence, not one pull:
     1. spin all three
     2. HOLD the reel you want  <- the real decision
     3. spin the other two again
     4. you save what the middle reel shows
     5. two alike earn a token, three alike let you pick the amount outright
     6. tokens buy a nudge (3) or a day off (6), capped

   A single pull with decoration around it is the pattern that made the first four games
   boring. The hold is what turns luck into a choice. */
(function () {
  "use strict";
  const A = window.SSApp, E = window.SSEngine, F = window.SSFun;
  const $ = A.$;
  const KEY = "ss.slots.v1";
  const NUDGE = 3, REST = 6;
  const restCap = n => Math.max(1, Math.min(6, Math.round(n * 0.08)));

  let st = A.store.get(KEY) || null;
  let day = null;   // {phase:'ready'|'spin1'|'hold'|'spin2'|'done', reels:[k,k,k], held, cands, free}

  const save = () => A.store.set(KEY, st);
  const money = n => A.money ? A.money(n) : String(n);
  const label = n => n === 0 ? "a day off" : money(n);

  /* ---------- candidates ---------- */
  // Distinct amounts only: three reels all showing the same number is not a machine, and
  // padding a short list with repeats is the bug that put two identical doors in Countdown.
  function candidates() {
    const r = E.remainingPlan(st);
    const open = Object.keys(r.byDay).map(Number).filter(i => !(i in st.log));
    const cold = E.savedSoFar(st) === 0;
    const seen = new Map();
    for (const i of open) {
      const a = r.byDay[i];
      if (cold && a === 0) continue;
      if (!seen.has(a)) seen.set(a, i);
    }
    if (!seen.size) for (const i of open) if (!seen.has(r.byDay[i])) seen.set(r.byDay[i], i);
    const amounts = [...seen.keys()].sort((x, y) => x - y);
    const pick = amounts.length <= 3 ? amounts
      : [amounts[0], amounts[Math.floor(amounts.length / 2)], amounts[amounts.length - 1]];
    return pick.map(a => ({ a, i: seen.get(a) }));
  }

  function spinsLeft() { return st.mults.length - Object.keys(st.log).length; }
  function restsUsed() { return Object.values(st.log).filter(a => a === 0).length; }
  function dueCount() {
    const done = Object.keys(st.log).length;
    const elapsed = Math.min(st.mults.length, E.dayIndex(st.start, E.todayISO()) + 1);
    return Math.max(0, elapsed - done);
  }

  function roll(r, n) { return Math.floor(r() * n); }

  function startDay() {
    const cands = candidates();
    day = { phase: "ready", reels: [0, 0, 0], held: null, cands, free: 0 };
  }

  async function spinAll() {
    const n = day.cands.length;
    const r = E.rng(st.seed + ":s1:" + Object.keys(st.log).length + ":" + day.free);
    day.phase = "rolling"; render();
    await new Promise(x => setTimeout(x, 700));
    day.reels = [roll(r, n), roll(r, n), roll(r, n)];
    day.phase = n > 1 ? "hold" : "done";
    save(); render();
  }

  async function respin() {
    const n = day.cands.length;
    const r = E.rng(st.seed + ":s2:" + Object.keys(st.log).length + ":" + day.free);
    day.phase = "rolling"; render();
    await new Promise(x => setTimeout(x, 700));
    day.reels = day.reels.map((v, k) => k === day.held ? v : roll(r, n));
    day.phase = "done";
    const [a, b, c] = day.reels;
    if (a === b && b === c) { st.tokens = (st.tokens || 0) + 2; F.burst($("#machine"), ["#E3A93C", "#85CED1", "#7FB58A"]); }
    else if (a === b || b === c || a === c) { st.tokens = (st.tokens || 0) + 1; }
    save(); render();
  }

  const allAlike = () => day.reels[0] === day.reels[1] && day.reels[1] === day.reels[2];

  function take(k) {
    const c = day.cands[k];
    E.record(st, c.i, c.a);
    save();
    const done = spinsLeft() === 0;
    day = null; render();
    if (done) F.celebrate({ kicker: "Finished", title: "You reached your goal.",
      body: "Every spin added up to exactly what you set out to save.", button: "Lovely" });
  }

  function nudge(dir) {
    if ((st.tokens || 0) < NUDGE) return;
    const n = day.cands.length;
    const next = (day.reels[1] + dir + n) % n;
    st.tokens -= NUDGE; day.reels[1] = next; save(); render();
  }

  function restDay() {
    if ((st.tokens || 0) < REST) return;
    if (restsUsed() >= restCap(st.mults.length)) { A.toast("That is all the rest days this run allows."); return; }
    const r = E.remainingPlan(st);
    const open = Object.keys(r.byDay).map(Number).filter(i => !(i in st.log));
    if (!open.length) return;
    st.tokens -= REST; E.record(st, open[0], 0);
    save(); day = null; render();
    A.toast("A day off. The spins to come pick it up.");
  }

  /* ---------- render ---------- */
  function renderReels() {
    // "you save this" wrapped to two lines in the middle reel and squeezed the amount,
    // which is the one thing on the reel that matters.
    const tags = ["left", "you save", "right"];
    $("#reels").innerHTML = day.reels.map((v, k) => {
      const a = day.cands[v] ? day.cands[v].a : 0;
      return `<div class="reel${k === 1 ? " mid" : ""}${day.held === k ? " held" : ""}${day.phase === "rolling" && day.held !== k ? " rolling" : ""}">
        ${day.held === k ? '<span class="lock">held</span>' : ""}
        <span class="amt">${day.phase === "ready" ? "—" : (a === 0 ? "off" : money(a))}</span>
        <span class="tag">${tags[k]}</span></div>`;
    }).join("");
  }

  function renderStage() {
    const el = $("#stage");
    if (spinsLeft() === 0) { el.innerHTML = `<p class="verdict">All spins done.</p>`; return; }
    if (dueCount() === 0) { el.innerHTML = `<p class="hint" style="margin-top:12px">Today's spin is done. Come back tomorrow.</p>`; return; }
    if (!day) startDay();

    if (day.phase === "ready") {
      el.innerHTML = `<button class="wide" id="go" style="margin-top:12px">Spin the reels</button>`;
      $("#go").onclick = spinAll; return;
    }
    if (day.phase === "rolling") { el.innerHTML = `<p class="verdict">Rolling…</p>`; return; }

    if (day.phase === "hold") {
      el.innerHTML = `<p class="verdict">Hold one reel, then spin the other two.<small>You save what the middle reel ends on.</small></p>
        <div class="holds">${[0,1,2].map(k =>
          `<button data-h="${k}" aria-pressed="${day.held===k}">${["Hold left","Hold middle","Hold right"][k]}</button>`).join("")}</div>
        <button class="wide" id="again" style="margin-top:10px" ${day.held===null?"disabled":""}>Spin the other two</button>`;
      el.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { day.held = +b.dataset.h; render(); });
      $("#again").onclick = respin;
      return;
    }

    // done
    const mid = day.cands[day.reels[1]];
    if (allAlike() && day.cands.length > 1) {
      el.innerHTML = `<p class="verdict">Three alike. You choose.<small>Two tokens as well.</small></p>
        <div class="holds">${day.cands.map((c,k) =>
          `<button data-k="${k}">${c.a === 0 ? "Day off" : money(c.a)}</button>`).join("")}</div>`;
    } else {
      el.innerHTML = `<p class="verdict">The middle reel says ${label(mid.a)}.</p>
        <button class="wide" data-k="1" style="margin-top:10px">${mid.a === 0 ? "Take the day off" : "Save " + money(mid.a)}</button>`;
    }
    el.querySelectorAll("[data-k]").forEach(b =>
      b.onclick = () => take(b.dataset.k === "1" && !allAlike() ? day.reels[1] : +b.dataset.k));
  }

  function renderTokens() {
    const t = st.tokens || 0, cap = restCap(st.mults.length), used = restsUsed();
    $("#tokenRow").innerHTML = `<span class="cap">Tokens ${t}</span>` +
      [...Array(REST)].map((_, i) => `<i class="${i < Math.min(t, REST) ? "" : "off"}"></i>`).join("");
    const bits = [];
    if (day && day.phase === "done" && !allAlike() && t >= NUDGE && day.cands.length > 1)
      bits.push(`<button class="ghost" id="nUp">Nudge up (${NUDGE})</button>`,
                `<button class="ghost" id="nDown">Nudge down (${NUDGE})</button>`);
    if (t >= REST && used < cap) bits.push(`<button class="ghost" id="restBtn">Day off (${REST})</button>`);
    $("#spendRow").innerHTML = bits.join("");
    if ($("#nUp")) $("#nUp").onclick = () => nudge(1);
    if ($("#nDown")) $("#nDown").onclick = () => nudge(-1);
    if ($("#restBtn")) $("#restBtn").onclick = restDay;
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
    renderReels(); renderStage(); renderTokens();
    const rows = Object.keys(st.log).sort((a,b)=>a-b).map(i =>
      `<tr><td>${+i+1}</td><td>${st.log[i]===0?"day off":""}</td><td>${money(st.log[i])}</td></tr>`).join("");
    $("#log").innerHTML = rows || `<tr><td colspan="3" class="hint">Nothing yet.</td></tr>`;
  }

  /* ---------- setup ---------- */
  function readSetup() {
    const capRaw = parseFloat($("#cap").value);
    return { goal: parseFloat($("#goal").value), len: parseInt($("#len").value, 10),
      step: parseFloat($("#step").value) || 1,
      cap: isFinite(capRaw) && capRaw > 0 ? capRaw : null, start: $("#start").value };
  }
  function preview() {
    const s = readSetup(), p = $("#preview");
    if (!(s.goal > 0) || !(s.len >= 7 && s.len <= 200)) { p.textContent = "Fill in a goal and between 7 and 200 spins."; return; }
    p.innerHTML = `About <b>${money(Math.round(s.goal / s.len * 100) / 100)}</b> a day on average, over ${s.len} spins. The total is exactly ${money(s.goal)}.`;
  }
  function start() {
    const s = readSetup();
    if (!(s.goal > 0)) { A.toast("Put in a goal first."); return; }
    if (!(s.len >= 7 && s.len <= 200)) { A.toast("Between 7 and 200 spins."); return; }
    const startISO = s.start || E.todayISO();
    st = E.createChallenge({
      game: "slots", goal: s.goal, step: s.step, cap: s.cap,
      start: startISO, end: E.addDays(startISO, s.len - 1), seed: E.newSeed(),
      wanted: d => [{ m: 2, n: Math.round(d * 0.10) }, { m: 1.5, n: Math.round(d * 0.18) },
                    { m: 0.5, n: Math.round(d * 0.18) }, { m: 0, n: Math.round(d * 0.06) }]
    });
    st.tokens = 0; save(); day = null; render();
  }

  $("#startBtn").onclick = start;
  ["goal","len","step","cap"].forEach(id => { $("#"+id).oninput = preview; $("#"+id).onchange = preview; });
  $("#extraBtn").onclick = () => {
    const v = parseFloat($("#extra").value);
    if (!(v > 0)) { A.toast("Put in an amount."); return; }
    E.addExtra(st, E.todayISO(), v); $("#extra").value = ""; save(); day = null; render();
    A.toast("Added. The spins to come got smaller.");
  };
  if (!$("#start").value) $("#start").value = E.todayISO();
  preview();
  window.__slots = { get st() { return st; }, get day() { return day; } };
  render();
  A.registerSW("../sw.js");
})();
