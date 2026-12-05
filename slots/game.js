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
  const KEY = "ss.slots.v1", TITLE = "Savings Slot Machine";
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


  /* ---------- reel symbols ---------- */
  /* One symbol per candidate AMOUNT for the day, never repeated inside a day, so "two the
     same" is something the eye catches before the brain compares two numbers. A day off
     always wears the moon, because it is the one outcome that is not an amount. */
  const SYM = {
    cherry: `<svg viewBox="0 0 48 48" fill="none"><path d="M24 7c-6 6-12 9-13 17" stroke="var(--c2)" stroke-width="3" stroke-linecap="round"/><path d="M24 7c4 7 9 10 13 15" stroke="var(--c2)" stroke-width="3" stroke-linecap="round"/><path d="M24 7c4-3 9-2 11 1-4 2-8 2-11-1z" fill="var(--c2)"/><circle cx="12" cy="33" r="8" fill="var(--c1)"/><circle cx="36" cy="33" r="8" fill="var(--c1)"/></svg>`,
    lemon:  `<svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="26" rx="16" ry="12" fill="var(--c1)"/><path d="M8 26h32M24 14v24M12 18l24 16M36 18L12 34" stroke="var(--c2)" stroke-width="2" stroke-linecap="round" opacity=".55"/></svg>`,
    bell:   `<svg viewBox="0 0 48 48" fill="none"><path d="M24 8c-7 0-11 5-11 12 0 8-3 11-4 13h30c-1-2-4-5-4-13 0-7-4-12-11-12z" fill="var(--c1)" stroke="var(--c2)" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="38" r="4" fill="var(--c2)"/><path d="M24 8V5" stroke="var(--c2)" stroke-width="3" stroke-linecap="round"/></svg>`,
    seven:  `<svg viewBox="0 0 48 48" fill="none"><path d="M13 13h22L23 40" stroke="var(--c1)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    clover: `<svg viewBox="0 0 48 48" fill="none"><g fill="var(--c1)"><circle cx="17" cy="17" r="8"/><circle cx="31" cy="17" r="8"/><circle cx="17" cy="29" r="8"/><circle cx="31" cy="29" r="8"/></g><path d="M24 30c0 6-3 9-6 11" stroke="var(--c2)" stroke-width="3" stroke-linecap="round"/></svg>`,
    gem:    `<svg viewBox="0 0 48 48" fill="none"><path d="M14 12h20l8 11-18 17L6 23z" fill="var(--c1)" stroke="var(--c2)" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 23h36M14 12l10 11M34 12L24 23M24 23v17" stroke="var(--c2)" stroke-width="2" opacity=".6"/></svg>`,
    moon:   `<svg viewBox="0 0 48 48" fill="none"><path d="M30 8a17 17 0 100 32 14 14 0 010-32z" fill="var(--c2)" stroke="var(--c1)" stroke-width="2.5" stroke-linejoin="round"/><circle cx="36" cy="14" r="1.8" fill="var(--c1)"/><circle cx="41" cy="22" r="1.4" fill="var(--c1)"/></svg>`,
  };
  const SYM_POOL = ["cherry", "lemon", "bell", "seven", "clover", "gem"];

  // Which symbol each of today's candidates wears. Distinct by construction: a repeat would
  // make two different amounts look like a match, which is the one thing the symbol is for.
  function symbolsFor(cands) {
    const r = E.rng(st.seed + ":sym:" + Object.keys(st.log).length);
    const pool = SYM_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let n = 0;
    return cands.map(c => c.a === 0 ? "moon" : pool[n++ % pool.length]);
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
    day = { phase: "ready", reels: [0, 0, 0], held: null, cands, free: 0, syms: symbolsFor(cands) };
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
    const ready = day.phase === "ready";
    // mark the reels that match, so a pair or a triple reads instantly
    const hits = {};
    if (!ready && day.phase !== "rolling") day.reels.forEach(v => hits[v] = (hits[v] || 0) + 1);
    $("#reels").innerHTML = day.reels.map((v, k) => {
      const a = day.cands[v] ? day.cands[v].a : 0;
      const key = ready ? null : (day.syms && day.syms[v]) || "seven";
      const matched = !ready && hits[v] > 1;
      return `<div class="reel${k === 1 ? " mid" : ""}${day.held === k ? " held" : ""}${matched ? " match" : ""}${day.phase === "rolling" && day.held !== k ? " rolling" : ""}">
        ${day.held === k ? '<span class="lock">held</span>' : ""}
        <span class="sym${key ? " s-" + key : ""}" aria-hidden="true">${key ? SYM[key] : SYM.seven}</span>
        <span class="amt">${ready ? "—" : (a === 0 ? "off" : money(a))}</span>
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
    if (!st) { $("#setup").hidden = false; $("#play").hidden = true; $("#bar").hidden = true; return; }
    $("#setup").hidden = true; $("#play").hidden = false; $("#bar").hidden = false;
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

  /* ---------- settings, backup, start again ----------
     These three games shipped without any of it: no way to change the cap, no way to start
     over after a mistyped goal, and no backup code at all. The Start Here page and the shop
     listing both told buyers to tap "Get my backup code", a button that did not exist. */
  $("#setBtn").onclick = () => { $("#capEdit").value = st && st.cap ? st.cap : ""; $("#settings").showModal(); };
  $("#setClose").onclick = () => $("#settings").close();
  $("#capSave").onclick = () => {
    const v = A.parseNum($("#capEdit").value);
    st.cap = isFinite(v) && v > 0 ? E.roundTo(v, st.step) : null;
    day = null; save(); $("#settings").close(); render(); A.toast("Saved.");
  };
  $("#reset").onclick = () => {
    const b = $("#reset");
    // two taps, not a confirm(): some in-app browsers block confirm() and it silently returns
    // false, so the button looks dead. This is the same bug the travel game had.
    if (!b.dataset.sure) {
      b.dataset.sure = 1; b.textContent = "Tap again to delete";
      setTimeout(() => { delete b.dataset.sure; b.textContent = "Delete and start again"; }, 4000);
      return;
    }
    A.store.del(KEY); st = null; day = null; $("#settings").close(); render();
  };
  const codeDlg = A.saveCodeDialog(() => st, obj => { st = obj; day = null; save(); render(); }, TITLE);
  F.backupBlock($("#settings"), () => codeDlg._open(st, () => {
    st.meta = st.meta || {}; st.meta.lastBackup = E.todayISO(); save();
  }));

  A.registerSW("../sw.js");
})();
