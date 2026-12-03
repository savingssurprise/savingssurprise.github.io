/* Savings Surprise — shared "fun layer": streaks, celebrations, collection sheets.
   Purely cosmetic. Nothing here changes how much anyone saves. */
(function () {
  "use strict";
  const E = window.SSEngine;
  const $ = (s, r) => (r || document).querySelector(s);
  // window.__ssFast is the test-mode "skip animations" switch; off for everyone else.
  const reduced = () => window.__ssFast === true || matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Consecutive calendar days with at least one play, counting back from today
  // (or from yesterday, so a streak isn't "lost" before today's play).
  function streak(dates) {
    const set = new Set(dates);
    let d = E.todayISO();
    if (!set.has(d)) d = E.addDays(d, -1);
    let n = 0;
    while (set.has(d)) { n++; d = E.addDays(d, -1); }
    return n;
  }

  // A small burst of paper confetti from an element.
  function burst(el, colors) {
    if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    const box = document.createElement("div");
    box.className = "ss-burst";
    box.style.left = (r.left + r.width / 2) + "px";
    box.style.top = (r.top + r.height / 2) + "px";
    const cs = colors || ["#85CED1", "#E3A93C", "#C14A38", "#1C6A72"];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement("i");
      const a = (Math.PI * 2 * i) / 26 + Math.random() * 0.4;
      const dist = 70 + Math.random() * 90;
      s.style.setProperty("--x", Math.cos(a) * dist + "px");
      s.style.setProperty("--y", Math.sin(a) * dist - 40 + "px");
      s.style.setProperty("--r", (Math.random() * 540 - 270) + "deg");
      s.style.background = cs[i % cs.length];
      s.style.animationDelay = Math.random() * 80 + "ms";
      box.appendChild(s);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1300);
  }

  // A full-screen "you got something" moment. Returns a promise that resolves on close.
  function celebrate(opts) {
    return new Promise(res => {
      const d = document.createElement("dialog");
      d.className = "ss-cele";
      d.innerHTML = `<div class="in center">
        ${opts.kicker ? `<p class="cap" style="margin:0 0 4px">${opts.kicker}</p>` : ""}
        <div class="ss-cele-art">${opts.art || ""}</div>
        <h2 style="margin:8px 0 6px">${opts.title}</h2>
        ${opts.body ? `<p class="muted" style="margin:0 0 14px">${opts.body}</p>` : ""}
        <button class="wide">${opts.button || "Lovely"}</button></div>`;
      document.body.appendChild(d);
      d.querySelector("button").onclick = () => d.close();
      d.addEventListener("close", () => { d.remove(); res(); });
      d.showModal();
      setTimeout(() => burst(d.querySelector(".ss-cele-art")), 60);
    });
  }

  // A simple scrolling sheet (collection, journal, etc.).
  function sheet(title, html) {
    let d = $("#ss-sheet");
    if (!d) {
      d = document.createElement("dialog"); d.id = "ss-sheet";
      d.innerHTML = `<div class="in"><h2 style="margin-top:0" id="ss-sheet-t"></h2><div id="ss-sheet-b"></div>
        <button class="ghost wide" style="margin-top:14px" id="ss-sheet-x">Close</button></div>`;
      document.body.appendChild(d);
      $("#ss-sheet-x", d).onclick = () => d.close();
    }
    $("#ss-sheet-t", d).textContent = title;
    $("#ss-sheet-b", d).innerHTML = html;
    d.showModal();
    return d;
  }

  // Adds the "Back up or move to another phone" block to a settings dialog.
  function backupBlock(settingsEl, open) {
    if (settingsEl.querySelector(".ss-backup")) return;
    const w = document.createElement("div");
    w.className = "ss-backup";
    w.innerHTML = `<h2>Back up or move to another phone</h2>
      <p class="hint">Your progress lives on this device. A backup code keeps it safe if your browser is cleared, and lets you carry on on a new phone.</p>
      <button class="ghost wide">Get my backup code</button>`;
    w.querySelector("button").onclick = () => { settingsEl.close(); open(); };
    const theme = settingsEl.querySelector("#theme");
    const anchor = theme ? theme.previousElementSibling : null;
    const box = settingsEl.querySelector(".in");
    anchor ? box.insertBefore(w, anchor) : box.appendChild(w);
  }

  // Weekly gentle reminder (returns an element or null).
  function backupNudge(meta, played, open) {
    if (!SSApp.storageOK() || !played || !meta || !meta.lastBackup) return null;
    if (E.dayIndex(meta.lastBackup, E.todayISO()) < 7) return null;
    const b = document.createElement("div"); b.className = "banner";
    b.innerHTML = `A week of progress since your last backup. <button class="ghost" style="margin-top:8px;min-height:36px;padding:4px 12px">Back up now</button>`;
    b.querySelector("button").onclick = open;
    return b;
  }

  function flameSVG(n) {
    return `<span class="ss-streak" title="Days in a row"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill="#E3A93C" stroke="#0E2E33" stroke-width="1.5" stroke-linejoin="round"/></svg>${n} day${n === 1 ? "" : "s"} in a row</span>`;
  }

  window.SSFun = { streak, burst, celebrate, sheet, backupBlock, backupNudge, flameSVG, reduced };
})();
