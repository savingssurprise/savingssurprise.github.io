/* Savings Surprise — shared app helpers: storage with fallback, save codes,
   number formatting, toasts, install hints. Every game page uses this. */
(function () {
  "use strict";
  const E = window.SSEngine;
  const $ = (s, r) => (r || document).querySelector(s);

  // ---------- storage that never crashes ----------
  const memory = {};
  let storageOK = false;
  try {
    const k = "__ss_probe";
    localStorage.setItem(k, "1");
    storageOK = localStorage.getItem(k) === "1";
    localStorage.removeItem(k);
  } catch (e) { storageOK = false; }
  const store = {
    ok: storageOK,
    get(k) {
      try { if (storageOK) { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } } catch (e) {}
      return k in memory ? JSON.parse(memory[k]) : null;
    },
    set(k, v) {
      const s = JSON.stringify(v);
      memory[k] = s;
      try { if (storageOK) localStorage.setItem(k, s); } catch (e) { storageOK = false; store.ok = false; showStorageBanner(); }
    },
    del(k) { delete memory[k]; try { if (storageOK) localStorage.removeItem(k); } catch (e) {} }
  };
  function showStorageBanner() {
    if ($("#ss-storage")) return;
    const b = document.createElement("div");
    b.id = "ss-storage"; b.className = "banner warn"; b.setAttribute("role", "status");
    b.innerHTML = "<b>Your browser isn't saving progress here.</b> This happens in private windows or when site data is blocked. You can still play: tap <b>Save code</b> before you close the page and keep the code somewhere safe.";
    const m = $("main"); m && m.insertBefore(b, m.firstChild);
  }

  // ---------- numbers ----------
  const LOC = (function(){ try { const l = navigator.language || "en-GB"; return /^en\b/i.test(l) ? l : "en-GB"; } catch (e) { return "en-GB"; } })();
  const nf = new Intl.NumberFormat(LOC, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  function num(x) { return nf.format(Math.round(x * 100) / 100); }
  function parseNum(s) {
    s = String(s || "").trim().replace(/[\s  ']/g, "");
    if (!s) return NaN;
    const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
    if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (lc > -1) s = (s.length - lc - 1 === 3 && s.indexOf(",") === lc && s.length > 4) ? s.replace(",", "") : s.replace(",", ".");
    return Number(s);
  }

  // ---------- toast ----------
  let tt;
  function toast(msg) {
    let t = $("#ss-toast");
    if (!t) { t = document.createElement("div"); t.id = "ss-toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------- dates for people ----------
  function niceDate(isoStr) {
    try { return E.parseISO(isoStr).toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short" }); }
    catch (e) { return isoStr; }
  }

  // ---------- save code dialog ----------
  function saveCodeDialog(getState, onRestore, gameTitle) {
    let d = $("#ss-save");
    if (!d) {
      d = document.createElement("dialog"); d.id = "ss-save";
      d.innerHTML = `<div class="in">
        <h2 style="margin-top:0">Your save code</h2>
        <p class="muted">This code holds all your progress. Keep it somewhere safe: in your notes, or email it to yourself. Paste it back here any time to restore everything, on this device or a new one.</p>
        <textarea id="ss-code" readonly aria-label="Your save code"></textarea>
        <div class="row" style="margin:10px 0 4px">
          <button id="ss-copy">Copy code</button>
          <a class="btn ghost" id="ss-mail" href="#">Email it to me</a>
        </div>
        <button class="ghost wide" id="ss-file" style="margin-top:6px">Download as a file</button>
        <h2>Restore from a code</h2>
        <textarea id="ss-paste" placeholder="Paste a save code here" aria-label="Paste a save code"></textarea>
        <p class="err" id="ss-err" hidden></p>
        <div class="row" style="margin-top:10px"><button id="ss-restore">Restore</button><button class="ghost" id="ss-close">Close</button></div>
      </div>`;
      document.body.appendChild(d);
      $("#ss-close", d).onclick = () => d.close();
      $("#ss-copy", d).onclick = async () => {
        const t = $("#ss-code", d);
        try { await navigator.clipboard.writeText(t.value); toast("Copied. Paste it somewhere safe."); }
        catch (e) { t.focus(); t.select(); document.execCommand && document.execCommand("copy"); toast("Copied."); }
        markBackup();
      };
      $("#ss-file", d).onclick = () => {
        const blob = new Blob([$("#ss-code", d).value], { type: "text/plain" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = gameTitle.replace(/\W+/g, "-") + "-save-code.txt";
        document.body.appendChild(a); a.click(); a.remove(); markBackup();
      };
    }
    let markBackup = () => {};
    d._open = (st, mark) => {
      markBackup = mark || (() => {});
      const code = E.encode(st);
      $("#ss-code", d).value = code;
      $("#ss-mail", d).href = "mailto:?subject=" + encodeURIComponent(gameTitle + " save code") + "&body=" + encodeURIComponent("My " + gameTitle + " save code (paste it into the game to restore):\n\n" + code);
      $("#ss-mail", d).onclick = () => markBackup();
      $("#ss-paste", d).value = ""; $("#ss-err", d).hidden = true;
      $("#ss-restore", d).onclick = () => {
        try {
          const obj = E.decode($("#ss-paste", d).value);
          if (!obj || obj.game !== st.game) throw new Error("That code is for a different game.");
          onRestore(obj); d.close(); toast("Progress restored.");
        } catch (e) { const er = $("#ss-err", d); er.textContent = e.message || "That code didn't work. Check it was copied in full."; er.hidden = false; }
      };
      d.showModal();
    };
    return d;
  }

  // ---------- install hint (iPhone / iPad Safari) ----------
  function installHint(key) {
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = window.navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    if (!ios || standalone || store.get(key + ".hint")) return null;
    const b = document.createElement("div");
    b.className = "banner";
    b.innerHTML = "<b>Tip for iPhone and iPad:</b> tap <b>Share</b>, then <b>Add to Home Screen</b>. The game opens like an app, and Safari won't clear your progress if you take a break. <button class='ghost' style='margin-top:8px;min-height:36px;padding:4px 12px'>Got it</button>";
    b.querySelector("button").onclick = () => { store.set(key + ".hint", 1); b.remove(); };
    return b;
  }

  // ---------- offline support ----------
  function registerSW(path) {
    if ("serviceWorker" in navigator && location.protocol === "https:") {
      navigator.serviceWorker.register(path).catch(() => {});
    }
  }

  window.SSApp = { loc: LOC, $, store, num, parseNum, toast, niceDate, saveCodeDialog, installHint, registerSW, showStorageBanner, storageOK: () => store.ok };
  if (!storageOK) document.addEventListener("DOMContentLoaded", showStorageBanner);
})();
