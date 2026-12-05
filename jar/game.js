/* Savings Jar — phone first.

   Guarantee, as everywhere here: the notes only ever carry amounts that are already in the
   plan, and remainingPlan() reflows what is left after each day, so the last note lands
   exactly on the goal. The jar decides WHICH planned amount you take, never the total.

   The day is a choice, not a lottery:
     1. three notes surface, each showing HOW BIG it is but not the number
     2. you pick one: play safe, or be brave for a star
     3. it unfolds and you see the amount
     4. you take it; brave picks fill a star row, and a full row buys a day off

   Why the bands are visible: three identical folded notes would be a lottery, not a choice,
   and "a choice between two things you cannot tell apart" is the bug that put two identical
   doors in Countdown. Here you always know what you are trading. */
(function () {
  "use strict";
  const A = window.SSApp, E = window.SSEngine, F = window.SSFun;
  const $ = A.$;
  const KEY = "ss.jar.v1", TITLE = "Savings Jar";
  const STARS_FOR_REST = 5;
  const restCap = n => Math.max(1, Math.min(6, Math.round(n * 0.08)));
  const BANDS = [["lo", "a little"], ["mid", "a bit more"], ["hi", "a big one"]];

  let st = A.store.get(KEY) || null;
  let day = null;   // {cands, opened:null|k}

  const save = () => A.store.set(KEY, st);
  const money = n => A.money ? A.money(n) : String(n);
  const label = n => n === 0 ? "a day off" : money(n);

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

  function notesLeft() { return st.mults.length - Object.keys(st.log).length; }
  function restsUsed() { return Object.values(st.log).filter(a => a === 0).length; }
  function dueCount() {
    const done = Object.keys(st.log).length;
    const elapsed = Math.min(st.mults.length, E.dayIndex(st.start, E.todayISO()) + 1);
    return Math.max(0, elapsed - done);
  }

  const jarSVG = fill => `<svg viewBox="0 0 100 120" aria-hidden="true">
    <rect x="26" y="4" width="48" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="3"/>
    <path d="M30 14h40c0 0 14 10 14 30v58a14 14 0 0 1-14 14H30a14 14 0 0 1-14-14V44c0-20 14-30 14-30z"
      fill="none" stroke="currentColor" stroke-width="3"/>
    <clipPath id="jc"><path d="M30 14h40c0 0 14 10 14 30v58a14 14 0 0 1-14 14H30a14 14 0 0 1-14-14V44c0-20 14-30 14-30z"/></clipPath>
    <g clip-path="url(#jc)">${
      [...Array(Math.min(22, Math.round(fill * 22)))].map((_, i) => {
        const x = 20 + (i * 37) % 54, y = 112 - Math.floor(i / 5) * 13 - (i % 3) * 2;
        return `<rect x="${x}" y="${y}" width="15" height="9" rx="2" fill="#E3A93C" opacity=".9"
          transform="rotate(${(i * 53) % 40 - 20} ${x + 7} ${y + 4})"/>`;
      }).join("")}</g></svg>`;

  function startDay() { day = { cands: candidates(), opened: null }; }

  async function openNote(k) {
    day.opened = k;
    const band = BANDS[Math.min(k, 2)][0];
    if (band === "hi" && day.cands.length > 1) {
      st.stars = (st.stars || 0) + 1;
      F.burst($("#table"), ["#E3A93C", "#C14A38"]);
    }
    save(); render();
  }

  function take() {
    const c = day.cands[day.opened];
    E.record(st, c.i, c.a);
    save();
    const done = notesLeft() === 0;
    day = null; render();
    if (done) F.celebrate({ kicker: "Empty jar", title: "You reached your goal.",
      body: "Every note added up to exactly what you set out to save.", button: "Lovely" });
  }

  function restDay() {
    if ((st.stars || 0) < STARS_FOR_REST) return;
    if (restsUsed() >= restCap(st.mults.length)) { A.toast("That is all the rest days this run allows."); return; }
    const r = E.remainingPlan(st);
    const open = Object.keys(r.byDay).map(Number).filter(i => !(i in st.log));
    if (!open.length) return;
    st.stars -= STARS_FOR_REST; E.record(st, open[0], 0);
    save(); day = null; render();
    A.toast("A day off. The notes to come pick it up.");
  }

  function renderStage() {
    const el = $("#stage");
    if (notesLeft() === 0) { el.innerHTML = `<p class="hint" style="margin-top:12px">The jar is empty. Well done.</p>`; return; }
    if (dueCount() === 0) { el.innerHTML = `<p class="hint" style="margin-top:12px">Today's note is taken. Come back tomorrow.</p>`; return; }
    if (!day) startDay();

    if (day.opened === null) {
      const n = day.cands.length;
      el.innerHTML = `<p class="hint" style="margin:12px 0 0">Pick a note. You can see how big it is, not what it says.</p>
        <div class="notes">${day.cands.map((c, k) => {
          const b = BANDS[n === 1 ? 1 : (n === 2 ? (k === 0 ? 0 : 2) : k)];
          return `<button class="note" data-c="${b[0]}" data-k="${k}">
            <span class="fold"></span><span class="band">${b[1]}</span>
            ${b[0] === "hi" && n > 1 ? "worth a star" : "&nbsp;"}</button>`;
        }).join("")}</div>`;
      el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => openNote(+b.dataset.k));
      return;
    }
    const c = day.cands[day.opened];
    el.innerHTML = `<div class="opened"><span class="cap2">Your note says</span>
      <span class="amt">${c.a === 0 ? "a day off" : money(c.a)}</span></div>
      <button class="wide" id="takeBtn" style="margin-top:12px">${c.a === 0 ? "Take the day off" : "Save it"}</button>`;
    $("#takeBtn").onclick = take;
  }

  const star = on => `<i class="${on ? "" : "off"}"><svg viewBox="0 0 24 24" fill="#E3A93C" stroke="none" aria-hidden="true"><path d="M12 2l3 6.5 7 .9-5 4.9 1.2 7L12 18l-6.2 3.3L7 14.4l-5-4.9 7-.9z"/></svg></i>`;
  function renderStars() {
    const s = st.stars || 0, cap = restCap(st.mults.length), used = restsUsed();
    const row = [...Array(STARS_FOR_REST)].map((_, i) => star(i < Math.min(s, STARS_FOR_REST))).join("");
    const can = s >= STARS_FOR_REST && used < cap;
    $("#starRow").innerHTML = `<span class="cap">Brave picks ${s}</span>${row}` +
      (can ? ` <button class="ghost" id="restBtn" style="min-height:0;padding:7px 12px">Spend ${STARS_FOR_REST} on a day off</button>` : "");
    if (can) $("#restBtn").onclick = restDay;
  }

  function render() {
    if (!st) { $("#setup").hidden = false; $("#play").hidden = true; $("#bar").hidden = true; return; }
    $("#setup").hidden = true; $("#play").hidden = false; $("#bar").hidden = false;
    const saved = E.savedSoFar(st), left = Math.max(0, Math.round((st.goal - saved) * 100) / 100);
    $("#sSaved").textContent = money(saved);
    $("#sLeft").textContent = money(left);
    $("#sNotes").textContent = notesLeft();
    $("#sGoal").textContent = `Goal ${money(st.goal)}`;
    $("#prog").style.width = Math.min(100, st.goal ? saved / st.goal * 100 : 0) + "%";
    $("#jar").innerHTML = jarSVG(st.goal ? saved / st.goal : 0);
    renderStage(); renderStars();
    const rows = Object.keys(st.log).sort((a,b)=>a-b).map(i =>
      `<tr><td>${+i+1}</td><td>${st.log[i]===0?"day off":""}</td><td>${money(st.log[i])}</td></tr>`).join("");
    $("#log").innerHTML = rows || `<tr><td colspan="3" class="hint">Nothing yet.</td></tr>`;
  }

  function readSetup() {
    const capRaw = parseFloat($("#cap").value);
    return { goal: parseFloat($("#goal").value), len: parseInt($("#len").value, 10),
      step: parseFloat($("#step").value) || 1,
      cap: isFinite(capRaw) && capRaw > 0 ? capRaw : null, start: $("#start").value };
  }
  function preview() {
    const s = readSetup(), p = $("#preview");
    if (!(s.goal > 0) || !(s.len >= 7 && s.len <= 200)) { p.textContent = "Fill in a goal and between 7 and 200 days."; return; }
    p.innerHTML = `About <b>${money(Math.round(s.goal / s.len * 100) / 100)}</b> a day on average, over ${s.len} notes. The total is exactly ${money(s.goal)}.`;
  }
  function start() {
    const s = readSetup();
    if (!(s.goal > 0)) { A.toast("Put in a goal first."); return; }
    if (!(s.len >= 7 && s.len <= 200)) { A.toast("Between 7 and 200 days."); return; }
    const startISO = s.start || E.todayISO();
    st = E.createChallenge({
      game: "jar", goal: s.goal, step: s.step, cap: s.cap,
      start: startISO, end: E.addDays(startISO, s.len - 1), seed: E.newSeed(),
      wanted: d => [{ m: 2, n: Math.round(d * 0.10) }, { m: 1.5, n: Math.round(d * 0.18) },
                    { m: 0.5, n: Math.round(d * 0.18) }, { m: 0, n: Math.round(d * 0.06) }]
    });
    st.stars = 0; save(); day = null; render();
  }

  $("#startBtn").onclick = start;
  ["goal","len","step","cap"].forEach(id => { $("#"+id).oninput = preview; $("#"+id).onchange = preview; });
  $("#extraBtn").onclick = () => {
    const v = parseFloat($("#extra").value);
    if (!(v > 0)) { A.toast("Put in an amount."); return; }
    E.addExtra(st, E.todayISO(), v); $("#extra").value = ""; save(); day = null; render();
    A.toast("Added. The notes to come got smaller.");
  };
  if (!$("#start").value) $("#start").value = E.todayISO();
  preview();
  window.__jar = { get st() { return st; }, get day() { return day; } };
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
