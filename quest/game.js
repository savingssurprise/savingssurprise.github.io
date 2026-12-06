/* Chore Quest — the day loop.
   The deck is the family's: the grown-up ticks which jobs exist in their house
   and what each is worth. Everything below works from whatever deck that is,
   so the one promise that must survive it is the engine's: the stars planned
   always add up to the goal exactly, on the last day, whatever happens in
   between. Nothing here writes to st.goal after setup. */
(function () {
  "use strict";
  const E = window.SSEngine, A = window.SSApp, F = window.SSFun;
  const $ = A.$;
  const KEY = "surprise-chore-quest-v1";
  const GAME = "quest";
  const TITLE = "Chore Quest";

  // ---------- the catalogue the grown-up starts from ----------
  /* Each room's colour is a theme variable, not a hex: the light and dark values
     differ, and a hex baked in here was unreadable on a dark phone. */
  const ROOMS = {
    kitchen: "KITCHEN", bed: "BEDROOM", living: "LIVING ROOM",
    bath: "BATHROOM", out: "OUTSIDE", pet: "PETS"
  };
  const CATALOGUE = [
    ["lay",     "Lay the table",         "kitchen", 2],
    ["dish",    "Empty the dishwasher",  "kitchen", 4],
    ["sides",   "Wipe the sides",        "kitchen", 3],
    ["cook",    "Help cook dinner",      "kitchen", 6],
    ["bed",     "Make your bed",         "bed",     2],
    ["clothes", "Put your clothes away", "bed",     3],
    ["sheets",  "Change your sheets",    "bed",     5],
    ["room",    "Tidy your whole room",  "bed",     6],
    ["sofa",    "Tidy the sofa",         "living",  2],
    ["dust",    "Dust the shelves",      "living",  3],
    ["hoover",  "Hoover one room",       "living",  4],
    ["towels",  "Hang up the towels",    "bath",    2],
    ["sink",    "Wipe the sink",         "bath",    3],
    ["loo",     "Clean the loo",         "bath",    5],
    ["plants",  "Water the plants",      "out",     2],
    ["bins",    "Take the bins out",     "out",     3],
    ["washing", "Hang the washing out",  "out",     4],
    ["car",     "Wash the car",          "out",     6],
    ["feed",    "Feed the pet",          "pet",     2],
    ["walk",    "Walk the dog",          "pet",     4],
    ["cage",    "Clean the cage",        "pet",     5]
  ].map(([id, name, room, val]) => ({ id, name, room, val }));

  // Ticked by default: a spread across rooms and values that works in a flat
  // with no garden, no car and no dog. The rest the grown-up turns on.
  const DEFAULT_ON = ["lay", "dish", "sides", "bed", "clothes", "room",
                      "sofa", "dust", "hoover", "towels", "sink", "bins"];

  const COLOURS = ["#00807F", "#B06100", "#6B35C4", "#19843F", "#CC3A2E", "#1C6FB8"];
  const PACES = [
    { id: "gentle", label: "Quiet days",       sub: "One small job most days",        avg: 3 },
    { id: "normal", label: "A normal week",    sub: "One bigger job, or two small ones", avg: 5 },
    { id: "busy",   label: "All hands on deck", sub: "Two or three jobs most days",    avg: 7 }
  ];


  /* What a job is actually good for, in a child's language rather than a
     parent's. One per job, so the end-of-day card can tell them something they
     did not know about the thing they just did. */
  const FACTS = {
    "lay": "Laying the table is sums in disguise — counting, matching, sharing things out.",
    "dish": "Learn where everything lives and you can find things in anybody's kitchen.",
    "sides": "Wiped sides mean no ants. Ants are extremely hard to un-invite.",
    "cook": "Every grown-up who can cook learned it standing next to somebody. This is that.",
    "bed": "Thirty seconds of bed-making makes a whole room look tidy. Best trick there is.",
    "clothes": "Clothes put away are clothes you can find in the dark. Future you says thanks.",
    "sheets": "Fresh sheets are the best feeling available for no money at all.",
    "room": "A tidy room means never losing the one thing you actually wanted.",
    "sofa": "A tidy sofa is the difference between sitting down and going on a dig.",
    "dust": "Dust is mostly tiny flakes of skin. Yours, mostly. Enjoy that.",
    "hoover": "Hoovering is the fastest way to make a room look like somebody cares.",
    "towels": "A hung towel dries. A dropped towel grows a smell with a personality.",
    "sink": "Thirty seconds now beats scrubbing limescale later. Limescale is basically forever.",
    "loo": "Somebody has to. Being the person who does is a quiet sort of brave.",
    "plants": "Plants drink through their roots and sulk when they're forgotten. Like everyone.",
    "bins": "Bin night is the one job the whole street notices if you forget it.",
    "washing": "Sun and wind dry clothes for free. The tumble dryer costs real money.",
    "car": "Washing the car is the only chore you're allowed to do with a hose.",
    "feed": "Your pet can't open the cupboard. You are their entire food supply.",
    "walk": "A walked dog sleeps. An unwalked dog redecorates.",
    "cage": "A clean cage is a healthy pet. They can't do it for themselves."
};
  /* Fifteen cards so the same one does not land two nights running. */
  const CARDS = [["That's the day.", "Done"], ["Nice work.", "See you tomorrow"], ["Jobs done.", "Good one"], ["Day banked.", "Night then"], ["That'll do.", "Lovely"], ["Smashed it.", "Thanks"], ["All done here.", "Tomorrow then"], ["Stars in the bag.", "Brilliant"], ["Today's sorted.", "Good stuff"], ["Job's a good one.", "Cheers"], ["Day complete.", "On we go"], ["Another one down.", "Nice"], ["Tidy.", "See you"], ["Well played.", "Thank you"], ["That's a wrap.", "Goodnight"]];

  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>';
  const CHEST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5A2.5 2.5 0 0 1 5.5 8h13A2.5 2.5 0 0 1 21 10.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 10.5 5.6 5.3A2 2 0 0 1 7.4 4h9.2a2 2 0 0 1 1.8 1.1L21 10.5"/><path d="M12 8v12M9.5 13h5"/></svg>';
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

  // ---------- state ----------
  let st = A.store.get(KEY);
  let meta = A.store.get(KEY + ".meta") || {};
  let draft = null;

  const save = () => A.store.set(KEY, st);
  const saveMeta = () => A.store.set(KEY + ".meta", meta);
  const job = id => st.deck.find(j => j.id === id);
  const roomC = r => "var(--rc-" + (ROOMS[r] ? r : "out") + ")";

  function det(i) {
    if (!st.detail[i]) st.detail[i] = { claims: [], hand: null, chest: null, head: false };
    return st.detail[i];
  }
  const dayIdx = () => E.dayIndex(st.start, E.todayISO());
  const lastIdx = () => st.mults.length - 1;

  // ---------- setup ----------
  function newDraft() {
    return {
      step: 1, prize: "", approve: "grown-up", days: 21, pace: "normal",
      players: [{ name: "", colour: COLOURS[0] }],
      on: DEFAULT_ON.slice(),
      vals: CATALOGUE.reduce((m, j) => (m[j.id] = j.val, m), {})
    };
  }

  function deckOf(d) {
    return CATALOGUE.filter(j => d.on.indexOf(j.id) > -1)
                    .map(j => ({ id: j.id, name: j.name, room: j.room, val: d.vals[j.id] }));
  }

  /* The cap is the biggest single job in THEIR deck, so any day can always be
     cleared with one card. That in turn caps the pace: a family whose jobs are
     all worth 2 cannot be asked for 7 a day, however busy they say they are. */
  /* The pace is written per child - "one small job most days" is one job EACH -
     so three children earn roughly three times as much and the goal has to say
     so. The cap is the biggest single job times the number of players, which
     keeps the promise that any day can be cleared with one card each. */
  function planOf(d) {
    const deck = deckOf(d);
    const n = Math.max(1, d.players.filter(x => x.name.trim()).length);
    const big = deck.length ? Math.max.apply(null, deck.map(j => j.val)) : 0;
    const cap = big * n;
    const each = Math.min(PACES.find(p => p.id === d.pace).avg, big || 1);
    const avg = each * n;
    return { deck, cap, avg, each, players: n, goal: Math.max(1, Math.round(d.days * avg)) };
  }

  function createGame(d) {
    const p = planOf(d);
    const start = E.todayISO();
    const s = E.createChallenge({
      game: GAME, goal: p.goal, step: 1, cap: p.cap,
      start: start, end: E.addDays(start, d.days - 1), seed: E.newSeed(),
      wanted: days => [{ m: 1.5, n: Math.round(days * 0.15) },
                       { m: 0.5, n: Math.round(days * 0.2) }]
    });
    s.prize = d.prize.trim();
    s.approve = d.approve;
    s.players = d.players.filter(x => x.name.trim())
                         .map((x, i) => ({ id: "p" + i, name: x.name.trim(), colour: x.colour }));
    if (!s.players.length) s.players = [{ id: "p0", name: "Everyone", colour: COLOURS[0] }];
    s.deck = p.deck;
    s.detail = {};
    s.chips = 0;
    s.who = s.players[0].id;
    return s;
  }

  // ---------- dealing ----------
  /* Four cards, drawn one from each quarter of the deck by value, so the hand
     always spans small to large and today's number has more than one answer. */
  function deal(i, exclude) {
    const r = E.rng(st.seed + ":deal:" + i);
    const sorted = st.deck.slice().sort((a, b) => a.val - b.val || (a.id < b.id ? -1 : 1));
    const n = sorted.length, out = [];
    const taken = (exclude || []).slice();
    for (let k = 0; k < 4 && out.length < n; k++) {
      const lo = Math.floor(k * n / 4), hi = Math.max(lo + 1, Math.floor((k + 1) * n / 4));
      let pool = sorted.slice(lo, hi).filter(j => taken.indexOf(j.id) < 0);
      if (!pool.length) pool = sorted.filter(j => taken.indexOf(j.id) < 0);
      if (!pool.length) break;
      const pick = pool[Math.floor(r() * pool.length)];
      out.push(pick); taken.push(pick.id);
    }
    return out;
  }
  function handFor(i) {
    const d = det(i);
    if (!d.hand) { d.hand = deal(i).map(j => j.id); save(); }
    return d.hand.map(job).filter(Boolean);
  }

  const hasChest = i => i === 0 || E.rng(st.seed + ":chest:" + i)() < 0.35;
  /* Day one pays whatever the player picks: every chest holds something. After
     that one is empty, and no two chests ever hold the same amount.
     Everyone playing gets their own pick - watching a sibling open the only
     chest is not a turn, it is a spectator sport. */
  const chestVals = (i, pid) => E.shuffle(i === 0 ? [4, 3, 2] : [3, 1, 0],
                                          E.rng(st.seed + ":cv:" + i + ":" + pid));
  const chestsOf = i => { const d = det(i); if (!d.chests) d.chests = {}; return d.chests; };
  const chestTurn = i => st.players.find(pl => chestsOf(i)[pl.id] == null) || null;

  // ---------- the day ----------
  function headStart(i) {
    const d = det(i);
    if (d.head) return;
    d.head = true;
    const want = [3, 2, 1][i] || 0;
    const left = Math.max(0, st.goal - E.savedSoFar(st));
    const amt = Math.min(want, left);
    if (amt > 0) { E.addExtra(st, E.addDays(st.start, i), amt); d.headAmt = amt; }
    save();
  }
  const banked = i => det(i).claims.filter(c => c.ok)
                        .reduce((s, c) => s + (job(c.job) ? job(c.job).val : 0), 0);

  /* The day's number is fixed the first time the day is opened, and never
     recomputed while cards are being claimed: a target that moved under you as
     you worked towards it would be unreadable. */
  function needFor(i) {
    const d = det(i);
    if (d.need == null) { d.need = E.remainingPlan(st).byDay[i] || 0; save(); }
    return d.need;
  }

  /* Stars bank as the work happens, not only once the day is complete. A child
     who does one job and stops has still done one job, and a star counter that
     ignored it would read as broken.
     What gets recorded is clamped to what is still outstanding. A day is paid in
     whole cards, so a claim can overshoot what the plan asked for: mid-run that
     is welcome and shrinks the days to come, but on the last day there are no
     days to come, and an overshoot would push the total past the goal and break
     the one promise the game makes. */
  function settle(i) {
    const d = det(i), need = needFor(i), got = banked(i);
    if (need <= 0) { if (!(i in st.log)) E.record(st, i, 0); d.closed = true; save(); return; }
    const already = st.log[i] || 0;
    const room = Math.max(0, st.goal - E.savedSoFar(st) + already);
    const rec = Math.min(got, room);
    if (rec !== already) E.record(st, i, rec);
    if (rec < got) d.clamped = rec;
    if (got === need && !d.hitExact) { st.chips += 1; d.hitExact = true; d.exact = true; }
    if (got > 0) { meta.lastPlayed = E.todayISO(); saveMeta(); }
    save();
  }

  /* Reaching the number used to close the day on the spot. With more than one
     child that ended the day the moment the first one's jobs were confirmed,
     before the others had taken a turn. The day now ends when somebody says it
     ends. */
  function finishDay(i, quiet) {
    const d = det(i);
    if (d.closed) return;
    settle(i);
    if (banked(i) <= 0) { if (!quiet) A.toast("Claim a job first."); return; }
    d.closed = true; save();
    if (quiet) return;
    closed(i, false);
  }

  /* The goal is shared - nobody can lose it for anyone else - but a prize like
     "who chooses the music" has to land on ONE person, or it is not a prize.
     So: everyone reaches the goal together, and whoever put in the most stars
     is the one who gets to use it. A tie is called a tie and they sort it out. */
  function standings() {
    const t = tallies();
    return st.players.slice().sort((a, b) => t[b.id] - t[a.id]).map(p => ({ p, n: t[p.id] }));
  }
  function leader() {
    const s2 = standings();
    if (!s2.length) return null;
    if (s2.length > 1 && s2[0].n === s2[1].n) return { tie: true, n: s2[0].n };
    return { p: s2[0].p, n: s2[0].n };
  }

  function whoDid(i) {
    const byP = {};
    det(i).claims.filter(c => c.ok).forEach(c => {
      const nm = (st.players.find(pl => pl.id === c.by) || {}).name || "Someone";
      (byP[nm] = byP[nm] || []).push(job(c.job) ? job(c.job).name.toLowerCase() : "a job");
    });
    // The job names are imperatives ("Make your bed"), so "Ada did make your bed"
    // reads badly. A name and a list reads as what it is.
    const bits = Object.keys(byP).map(nm => nm + ": " + byP[nm].join(", "));
    return bits.length === 0 ? "" : bits.length === 1 ? bits[0]
      : bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1];
  }

  /* A day that just ends on the same screen it started on does not feel finished.
     When the last card lands, say so, say what it was worth, and say what
     tomorrow asks for - then the day is closed and nobody is left hunting for a
     button that does not exist. */
  function closed(i, was) {
    render();
    const d = det(i);
    if (was || !d.closed || d.cele) return;
    d.cele = true; save();
    dayCard(i);
  }

  /* The card that ends the day. It is the moment the work turns into something,
     so it is not one sentence in a grey box: it says how it went, where everyone
     stands, and one thing about a job they actually did today that they probably
     did not know. Fifteen of them, picked by the day, so it is not the same card
     every night. */
  function dayCard(i) {
    const d = det(i), r = E.rng(st.seed + ":card:" + i);
    const pick = CARDS[Math.floor(r() * CARDS.length)];
    const ids = d.claims.filter(c => c.ok).map(c => c.job).filter(id => FACTS[id]);
    const fact = ids.length ? FACTS[ids[Math.floor(r() * ids.length)]] : null;
    const ld = st.players.length > 1 ? leader() : null;
    const saved = E.savedSoFar(st), left = st.goal - saved;
    const next = E.remainingPlan(st).byDay[i + 1];
    let dlg = $("#q-card");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "q-card"; document.body.appendChild(dlg); }
    dlg.innerHTML = `<div class="in center">
      <p class="cap">Day ${i + 1} of ${st.mults.length}</p>
      <div class="q-art"><svg viewBox="0 0 24 24" width="64" height="64" aria-hidden="true"><path class="star"
        d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg></div>
      <h2>${pick[0]}</h2>
      ${whoDid(i) ? `<p class="q-sub">${esc(whoDid(i))}.</p>` : ""}
      <div class="q-stats">
        <div><b>${st.log[i]}</b><span>${st.log[i] === 1 ? "star today" : "stars today"}</span></div>
        <div><b>${saved}</b><span>of ${st.goal}</span></div>
        <div><b>${st.chips}</b><span>${st.chips === 1 ? "chip" : "chips"}</span></div>
      </div>
      ${ld ? `<p class="q-lead">${ld.tie
        ? "Dead heat \u2014 " + plural(ld.n, "star") + " each."
        : "&#9812; " + esc(ld.p.name) + " is out in front with " + plural(ld.n, "star") + "."}</p>` : ""}
      ${fact ? `<div class="q-fact"><b>Did you know?</b> ${fact}</div>` : ""}
      <p class="q-next">${left <= 0
        ? "That is the whole goal. Time to pay up."
        : (next ? "Tomorrow asks for " + plural(next, "star") + "."
                : plural(left, "star") + " to go.")}</p>
      <button class="wide">${pick[1]}</button></div>`;
    dlg.querySelector("button").onclick = () => dlg.close();
    dlg.showModal();
    setTimeout(() => F.burst(dlg.querySelector(".q-art")), 60);
  }

  function claim(i, id) {
    const d = det(i);
    // Everyone has clothes to put away, and two people can lay a table. A job
    // is claimable once PER PERSON, not once in total.
    if (d.closed || d.claims.some(c => c.job === id && c.by === st.who)) return;
    d.claims.push({ job: id, by: st.who, ok: st.approve === "kids" });
    settle(i); render();
  }
  function confirmAll(i) {
    det(i).claims.forEach(c => { c.ok = true; });
    settle(i); render();
  }

  function spendSwap(i) {
    const d = det(i);
    if (st.chips < 1 || det(i).closed) return;
    const keep = d.claims.map(c => c.job);
    const open = d.hand.filter(id => keep.indexOf(id) < 0);
    if (!open.length) return A.toast("Every card is already claimed.");
    const drop = open[open.length - 1];
    const spare = st.deck.filter(j => d.hand.indexOf(j.id) < 0);
    if (!spare.length) return A.toast("No other jobs left to deal.");
    const r = E.rng(st.seed + ":swap:" + i + ":" + st.chips);
    d.hand[d.hand.indexOf(drop)] = spare[Math.floor(r() * spare.length)].id;
    st.chips -= 1; save(); render(); A.toast("Card swapped.");
  }

  /* A day off never moves the goal: the day is recorded as zero and the days
     after it carry what it would have taken. It is refused when the days left
     could not absorb it within the cap, rather than quietly breaking the
     promise the whole game rests on. */
  function spendDayOff(i) {
    const t = i + 1;
    if (st.chips < 4 || t > lastIdx() || (t in st.log)) return;
    const snapMults = st.mults.slice(), snapLog = JSON.stringify(st.log);
    st.mults[t] = 0; E.record(st, t, 0);
    if (!E.remainingPlan(st).ok) {
      st.mults = snapMults; st.log = JSON.parse(snapLog);
      return A.toast("Not enough days left to take one off.");
    }
    det(t).off = true;
    st.chips -= 4; save(); render();
    F.celebrate({ kicker: "Day off", title: "Tomorrow is yours.",
      body: "Nothing to do. The days after it have picked up the slack, and the prize hasn't moved." });
  }

  function extendBy(n) {
    const r = E.rng(st.seed + ":ext:" + st.mults.length);
    const add = E.shuffle(E.balancedMultiset(n, [{ m: 1.5, n: Math.round(n * 0.15) },
                                                 { m: 0.5, n: Math.round(n * 0.2) }]), r);
    st.mults = st.mults.concat(add);
    st.end = E.addDays(st.end, n);
    save(); render();
    A.toast("Added " + plural(n, "day") + ". The days ahead got lighter.");
  }

  window.__quest = { get st() { return st; }, set st(v) { st = v; }, det, deal, handFor,
                     needFor, banked, settle, claim, confirmAll, headStart, dayIdx,
                     spendSwap, spendDayOff, hasChest, chestVals, finishDay, standings,
                     lastIdx, createGame, planOf, deckOf, newDraft, CATALOGUE, PACES, save,
                     render: () => render() };

  // ---------- setup screens ----------
  function setupHTML() {
    const d = draft, p = planOf(d);
    if (d.step === 1) {
      return `
      <div class="howto"><h2>HOW IT WORKS</h2>
        <p>You agree a prize. Each day the game asks for a few stars. The kids pick jobs from four cards to make that number.</p>
        <p>The last star lands on the last day. Then you pay up.</p></div>
      <div class="stake" style="margin-top:12px">
        <label for="prize" style="display:block;font:800 17px/1.2 var(--font)">What are you playing for?</label>
        <p class="lead" style="margin:2px 0 8px">Agree it out loud, now, before you start.</p>
        <input id="prize" type="text" value="${esc(d.prize)}" placeholder="Friday&#39;s film is Ada&#39;s pick" autocomplete="off">
        <div class="row" style="flex-wrap:wrap;gap:5px;margin-top:9px">
          ${["Who picks Friday's film", "Skip the washing up", "Who chooses the music"]
            .map(x => `<button class="chip" data-ex="${esc(x)}">${esc(x)}</button>`).join("")}
        </div>
      </div>
      <h2 style="margin:16px 0 0;font-size:15.5px">Who's playing?</h2>
      <div class="players">
        ${d.players.map((x, k) => `<span class="pl" style="--pc:${x.colour}"><span class="dot"></span>
          <input data-pname="${k}" value="${esc(x.name)}" placeholder="Name" autocomplete="off"
            style="width:96px;min-height:0;padding:2px 4px;border:none;background:transparent;color:var(--fg);font:700 16px/1 var(--font)"></span>`).join("")}
        ${d.players.length < 4 ? `<button class="pl" data-addp="1" style="border-style:dashed;border-color:var(--amber);color:var(--amber-deep)">+ Add</button>` : ""}
      </div>
      <h2 style="margin:16px 0 0;font-size:15.5px">Who says a job is done?</h2>
      <p class="lead" style="margin:2px 0 9px">${d.approve === "grown-up"
        ? "A job only counts once you tap to confirm it."
        : "The kids mark their own jobs done. You can change this later."}</p>
      <div class="row" style="gap:8px">
        <button class="pick" data-ap="grown-up" aria-pressed="${d.approve === "grown-up"}">A grown-up checks</button>
        <button class="pick" data-ap="kids" aria-pressed="${d.approve === "kids"}">Kids tick it off</button>
      </div>
      <div class="tint" style="margin-top:14px"><p style="margin:0;font-size:13px;line-height:1.45">You pick which jobs count, and what each one is worth, in a moment.</p></div>
      <button class="go" style="margin-top:14px" data-step="2">Next: how long</button>`;
    }

    if (d.step === 2) {
      return `
      <p class="kick" style="margin-top:14px">STEP 2 OF 3</p>
      <h2 style="margin:2px 0 14px;font-size:24px">How long, how busy</h2>
      <div class="panel">
        <label for="days" style="display:block;font:800 16.5px/1.2 var(--font)">How many days?</label>
        <p class="lead" style="margin:2px 0 10px">Anything from a week to a whole term.</p>
        <div class="row" style="align-items:center;gap:10px">
          <button class="step" data-days="-1" aria-label="Fewer days">&minus;</button>
          <input id="days" type="text" inputmode="numeric" value="${d.days}"
            style="flex:1;min-width:0;text-align:center;font:800 24px/1 var(--font);min-height:48px">
          <button class="step" data-days="1" aria-label="More days">+</button>
          <span style="font:700 15px/1 var(--font);color:var(--muted)">days</span>
        </div>
        <div class="row" style="gap:6px;margin-top:10px">
          ${[["1 week", 7], ["2 weeks", 14], ["3 weeks", 21], ["6 weeks", 42]]
            .map(([l, v]) => `<button class="chip" data-setdays="${v}" style="flex:1 1 0">${l}</button>`).join("")}
        </div>
      </div>
      <h2 style="margin:16px 0 0;font-size:16.5px">How busy are your days?</h2>
      <p class="lead" style="margin:2px 0 10px">This sets how much the game asks for on an ordinary day. You can change it later, mid-run.</p>
      ${PACES.map(x => {
        const on = d.pace === x.id;
        return `<button class="spend" data-pace="${x.id}" aria-pressed="${on}" style="min-height:62px">
          <span class="pb">${x.avg}</span>
          <span style="flex:1;text-align:left;margin-left:12px">
            <b style="display:block;font:800 15px/1.25 var(--font)">${x.label}</b>
            <span style="display:block;font:600 12.5px/1.35 var(--font);color:var(--muted);margin-top:2px">${x.sub}</span>
          </span></button>`;
      }).join("")}
      <div class="tealbox" style="margin-top:12px">
        <p style="font:800 19px/1.3 var(--font)">${p.goal} stars over ${plural(d.days, "day")}</p>
        <p class="sub">About ${p.each} a day each${p.players > 1 ? ", across " + p.players + " of you" : ""}.
        Miss a day and the rest pick it up — the total never moves.</p>
      </div>
      <div class="row" style="gap:8px;margin-top:14px">
        <button class="ghost" data-step="1" style="flex:0 0 96px">Back</button>
        <button class="go" data-step="3" style="flex:1">Next: the jobs</button>
      </div>`;
    }

    // step 3 — the grown-up's deck
    const live = deckOf(d);
    const few = live.length < 4;
    const lo = live.length ? Math.min.apply(null, live.map(j => j.val)) : 0;
    const hi = live.length ? Math.max.apply(null, live.map(j => j.val)) : 0;
    let rows = "";
    Object.keys(ROOMS).forEach(rk => {
      const jobs = CATALOGUE.filter(j => j.room === rk);
      if (!jobs.length) return;
      rows += `<p class="room" style="--rc:${roomC(rk)}">${ROOMS[rk]}</p>`;
      rows += jobs.map(j => {
        const on = d.on.indexOf(j.id) > -1;
        return `<div class="jrow${on ? "" : " off"}">
          <button class="tick" data-tick="${j.id}" aria-pressed="${on}" aria-label="${esc(j.name)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 7"/></svg></button>
          <span class="nm">${esc(j.name)}</span>
          <span class="val">
            <button data-val="${j.id}:-1" aria-label="Fewer stars">&minus;</button>
            <b>${d.vals[j.id]}${STAR}</b>
            <button data-val="${j.id}:1" aria-label="More stars">+</button>
          </span></div>`;
      }).join("");
    });
    return `
      <p class="kick" style="margin-top:14px">STEP 3 OF 3 · GROWN-UPS</p>
      <h2 style="margin:2px 0 0;font-size:24px">Pick the jobs</h2>
      <p class="lead">Tick what counts in your house, then say what each one is worth. Big, grim jobs get more stars.</p>
      ${rows}
      <div class="${few ? "banner warn" : "tint"}" style="margin-top:14px">
        <p style="margin:0;font:800 14.5px/1.3 var(--font)">${few ? "Tick a few more" : plural(live.length, "job") + " in play"}</p>
        <p style="margin:4px 0 0;font-size:13px;line-height:1.45">${few
          ? "The game deals four cards a day, so it needs at least four jobs to choose from."
          : "Worth " + lo + " to " + hi + " stars. Four get dealt each day, and the kids pick which to do."
            + (p.avg < PACES.find(x => x.id === d.pace).avg
               ? " Your biggest job is worth " + hi + ", so the game will ask for " + p.avg + " a day rather than "
                 + PACES.find(x => x.id === d.pace).avg + "." : "")}</p>
      </div>
      <div class="row" style="gap:8px;margin-top:14px">
        <button class="ghost" data-step="2" style="flex:0 0 96px">Back</button>
        <button class="go" data-start="1" style="flex:1"${few ? " disabled" : ""}>Start the quest</button>
      </div>`;
  }

  // ---------- the day ----------
  function verdict(i) {
    const done = !!det(i).closed;
    const missed = (() => { let n = 0;
      for (let k = 0; k < i; k++) { const dd = st.detail[k];
        if (!dd || (!dd.claims.length && !dd.off)) n++; }
      return n; })();
    const diff = Math.round(E.savedSoFar(st) - st.goal * i / st.mults.length);
    const played = Object.keys(st.log).length > 0;
    if (det(i).closed) return ["Day done.", "Banked. Come back tomorrow for the next card."];
    /* Being "ahead" on the first morning is an artefact of the head start, not a
       fact about the player. Day one says it is day one. */
    if (i === 0) return ["Day one starts you off.",
      played ? "Some stars were on the board before anybody lifted a finger."
             : "Some stars are on the board before anybody lifts a finger."];
    if (missed > 0) return [plural(missed, "day") + " missed.",
      "Nothing is lost. The days left have taken it on, and the prize hasn't moved."];
    if (diff <= -3) return [Math.abs(diff) + " behind an even pace.",
      "The days to come cover it. Nothing is lost."];
    if (diff >= 3) return [diff + " ahead.", "The days to come got lighter."];
    return ["Right on pace.", "Nothing to catch up."];
  }

  function dayHTML() {
    const i = dayIdx();
    headStart(i);
    const d = det(i), done = !!d.closed;
    const need = needFor(i), got = banked(i), left = Math.max(0, need - got);
    const saved = E.savedSoFar(st);
    const v = verdict(i);
    const waiting = d.claims.filter(c => !c.ok);
    let h = "";

    h += `<div class="topline" style="margin-top:12px"><span>Day ${i + 1} of ${st.mults.length}</span>
      <b>${saved} / ${st.goal} stars</b></div>
      <div class="barwrap"><i style="width:${Math.min(100, Math.round(saved / st.goal * 100))}%"></i></div>`;

    if (st.prize) h += `<div class="tint" style="margin-top:10px"><p style="margin:0;font-size:13px;line-height:1.35">
      <span style="color:var(--muted)">Playing for</span> <b>${esc(st.prize)}</b></p></div>`;

    h += `<h2 style="margin:14px 0 0;font-size:19px">${v[0]}</h2><p class="lead">${v[1]}</p>`;

    if (d.headAmt) h += `<div class="row" style="align-items:center;gap:11px;background:var(--amber);
      border-radius:14px;padding:12px 14px;margin-top:12px;color:var(--amber-ink)">
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" style="flex:none"><path class="star"
        style="fill:#fff;stroke:#332111;stroke-width:1.3" d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>
      <span><b style="display:block;font:800 16px/1.2 var(--font)">Head start: ${plural(d.headAmt, "star")}</b>
      <span style="display:block;font-size:12.5px;color:#5C3A08;margin-top:2px">Banked. Today's jobs got lighter.</span></span></div>`;

    if (!done) h += `<div class="big" style="margin-top:14px"><b>${left}</b>
      <span>${left === 1 ? "star" : "stars"} to claim today</span></div>`;

    if (hasChest(i)) {
      const turn = chestTurn(i), picked = chestsOf(i);
      if (turn) {
        h += `<h2 style="margin:14px 0 0;font-size:16px">${esc(turn.name)}, pick a chest</h2>
          <p class="lead" style="margin:2px 0 0">Chips are treats, not stars. ${i === 0
            ? "Today every chest pays something." : "One of them is empty."}${
            st.players.length > 1 ? " Everyone gets a pick." : ""}</p>
          <div class="chests">${[0, 1, 2].map(k =>
            `<button class="chest" data-chest="${k}">${CHEST}<span>Chest ${k + 1}</span></button>`).join("")}</div>`;
      }
      const taken = st.players.filter(pl => picked[pl.id] != null);
      if (taken.length) {
        h += `<div class="who-did">${taken.map(pl => `<span>
          <span style="width:10px;height:10px;border-radius:50%;background:${pl.colour};flex:none"></span>
          ${esc(pl.name)}: ${picked[pl.id].won === 0 ? "empty" : plural(picked[pl.id].won, "chip")}</span>`).join("")}</div>`;
      }
    }

    if (st.players.length > 1 && !done) {
      h += `<p class="kick" style="margin:14px 0 6px;color:var(--muted)">WHO'S DOING IT?</p><div class="players" style="margin:0">
        ${st.players.map(p => `<button class="pl" data-who="${p.id}" aria-pressed="${st.who === p.id}"
          style="--pc:${p.colour}"><span class="dot"></span>${esc(p.name)}</button>`).join("")}</div>`;
    }

    const nameOf = id => (st.players.find(pl => pl.id === id) || {}).name || "";
    h += `<div class="hand">${handFor(i).map(j => {
      const cs = d.claims.filter(x => x.job === j.id);
      const mine = cs.some(x => x.by === st.who);
      const allOk = cs.length > 0 && cs.every(x => x.ok);
      const cls = "job" + (cs.length ? (allOk ? " ok" : " claimed") : "") + (mine ? " mine" : "");
      const who = cs.length
        ? cs.map(x => esc(nameOf(x.by))).join(", ") + (allOk ? "" : " \u00b7 waiting")
        : (done ? "\u2014" : "Tap to claim");
      return `<button class="${cls}" data-job="${j.id}" style="--rc:${roomC(j.room)}">
        <span class="nm">${esc(j.name)}</span>
        <span class="amt">${j.val}${STAR}</span>
        <span class="who">${who}</span>
      </button>`;
    }).join("")}</div>`;
    if (!done && st.players.length > 1)
      h += `<p class="lead" style="margin:7px 0 0">Everyone who did a job taps it \u2014 two people can
        lay the table, and everyone has their own clothes to put away.</p>`;

    if (waiting.length) h += `<div class="row" style="align-items:center;gap:10px;background:var(--card);
      border:2px solid var(--amber);border-radius:13px;padding:11px 13px;margin-top:10px">
      <span style="flex:1"><b style="display:block;font:800 14px/1.2 var(--font)">Grown-up check</b>
      <span style="display:block;font-size:12.5px;color:var(--muted);margin-top:1px">${waiting.length === 1
        ? "One job says it's done." : waiting.length + " jobs say they're done."} Confirming banks
        them; it does not end the day.</span></span>
      <button data-confirm="1" style="min-height:42px;padding:10px 15px;border-radius:9px;background:var(--amber);
        color:#332111;border:none;font:800 13.5px/1 var(--font)">Confirm</button></div>`;

    if (!done && got > 0) {
      h += `<button class="go" data-finish="1" style="margin-top:12px">Finish the day</button>
        <p class="lead" style="margin:7px 0 0">${left === 0
          ? "Today's number is covered. Anyone still to go can claim first."
          : plural(left, "star") + " short — finish anyway and the days ahead pick it up."}</p>`;
    }

    if (done) {
      const next = E.remainingPlan(st).byDay[i + 1];
      h += `<div class="tealbox" style="margin-top:12px">
        <p style="font:800 19px/1.3 var(--font)">${plural(st.log[i], "star")} banked.</p>
        <p class="sub">${whoDid(i) ? esc(whoDid(i)) + ". " : ""}${det(i).clamped != null
          ? "You only needed " + plural(st.log[i], "star") + " to finish — the rest was a gift. "
          : (det(i).exact ? "Landed on the number exactly, so that's a chip too. " : "")}${
          saved >= st.goal ? "That's the lot." : plural(st.goal - saved, "star") + " to go."}</p>
        ${next ? `<p class="sub"><b style="color:#fff">Tomorrow:</b> ${plural(next, "star")}.</p>` : ""}
      </div>
      <p class="lead" style="margin:10px 0 0">Nothing else to do today. Come back tomorrow and the
      next four cards are dealt.</p>`;
    }

    if (st.players.length > 1) {
      const sd = standings();
      h += `<h2 style="margin:16px 0 0;font-size:15px">Where everyone stands</h2>
        <p class="lead" style="margin:2px 0 8px">The goal is shared. Whoever puts in most stars is
        the one who gets to use the prize.</p>
        <div class="stand">${sd.map((row, k) => `<div>
          <span class="dot" style="background:${row.p.colour}"></span>
          <span class="nm">${esc(row.p.name)}${k === 0 && sd.length > 1 && row.n > sd[1].n ? " &#9812;" : ""}</span>
          <span class="n">${row.n}</span></div>`).join("")}</div>`;
    }
    h += `<h2 style="margin:16px 0 0;font-size:15px">${plural(st.chips, "chip")} to spend</h2>
      <p class="lead" style="margin:2px 0 8px">Chips never turn into stars, and never move the prize further away.</p>
      <button class="spend" data-swap="1"${st.chips < 1 || done ? " disabled" : ""}>
        <span>Swap one card</span><em>1 chip</em></button>
      <button class="spend" data-off="1"${st.chips < 4 ? " disabled" : ""}>
        <span>A day off tomorrow</span><em>4 chips</em></button>
      <button class="spend" data-history="1" style="margin-top:6px">
        <span>See the whole run</span><em>${i + 1} of ${st.mults.length}</em></button>`;
    return h;
  }

  function history() {
    const today = dayIdx();
    let rows = "";
    for (let k = 0; k <= lastIdx(); k++) {
      const d = st.detail[k], date = A.niceDate(E.addDays(st.start, k));
      let right, tone = "var(--muted)";
      if (d && d.off) right = "day off";
      else if (k in st.log && st.log[k] > 0) { right = plural(st.log[k], "star"); tone = "var(--fg)"; }
      else if (k < today) right = "nothing";
      else if (k === today) right = "today";
      else right = "—";
      rows += `<div style="display:flex;align-items:center;gap:10px;padding:7px 0;
        border-bottom:1px solid var(--line)">
        <span style="flex:none;width:28px;font:800 12px/1 var(--font);color:var(--muted)">${k + 1}</span>
        <span style="flex:1;min-width:0;font:600 13px/1.3 var(--font)">${date}${
          d && d.claims && d.claims.length ? `<span style="display:block;font:500 11.5px/1.3 var(--font);
            color:var(--muted)">${esc(whoDid(k))}</span>` : ""}</span>
        <span style="flex:none;font:800 13px/1 var(--font);color:${tone}">${right}</span></div>`;
    }
    F.sheet("The whole run", `<p class="lead" style="margin:0 0 10px">
      ${E.savedSoFar(st)} of ${st.goal} stars${st.prize ? ", playing for " + esc(st.prize) : ""}.</p>${rows}`);
  }

  // ---------- the end ----------
  const finished = () => E.savedSoFar(st) >= st.goal || dayIdx() > lastIdx();

  function tallies() {
    const t = {};
    st.players.forEach(p => { t[p.id] = 0; });
    Object.keys(st.detail).forEach(k => det(k).claims.forEach(c => {
      if (c.ok && t[c.by] != null && job(c.job)) t[c.by] += job(c.job).val;
    }));
    return t;
  }

  function endHTML() {
    const saved = E.savedSoFar(st), hit = saved >= st.goal;
    const t = tallies();
    const top = st.players.slice().sort((a, b) => t[b.id] - t[a.id])[0];
    return `
      <div class="topline" style="margin-top:12px"><span>Day ${st.mults.length} of ${st.mults.length}</span>
        <b>${saved} / ${st.goal} stars</b></div>
      <div class="barwrap"><i style="width:${Math.min(100, Math.round(saved / st.goal * 100))}%"></i></div>
      <div style="display:flex;justify-content:center;margin:16px 0 0">
        <svg viewBox="0 0 24 24" width="80" height="80" aria-hidden="true"><path class="star"
          d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg></div>
      <h2 style="margin:12px 0 0;font-size:26px;text-align:center">${plural(saved, "star")}.</h2>
      <p style="margin:5px 0 0;font-size:15.5px;line-height:1.45;text-align:center">${hit
        ? "Landed on the goal, to the star." : "The run is over. Not all the way, but a long way."}</p>
      ${st.prize ? `<div class="tealbox" style="margin-top:14px;text-align:center">
        <p style="font:800 11.5px/1 var(--font);color:#C8EEEE;letter-spacing:.06em">YOU PLAYED FOR</p>
        <p style="font:800 19px/1.3 var(--font);margin-top:6px">${esc(st.prize)}</p>
        <p class="sub">${hit ? "Time to pay up." : "Agree between you whether it stands."}</p></div>` : ""}
      <div class="panel"><h2 style="margin:0 0 9px;font-size:14.5px">Who did what</h2>
        ${st.players.slice().sort((a, b) => t[b.id] - t[a.id]).map(p =>
          `<div class="row" style="align-items:center;gap:9px;margin-bottom:9px">
            <span style="width:11px;height:11px;border-radius:50%;background:${p.colour};flex:none"></span>
            <span style="flex:1;font:700 14px/1 var(--font)">${esc(p.name)}${p === top && st.players.length > 1 ? " &#9812;" : ""}</span>
            <span style="font:800 14px/1 var(--font)">${t[p.id]}</span></div>`).join("")}
        <p class="lead" style="margin:0">${(() => { const l = leader();
          if (!l || st.players.length < 2) return "Every star on the board.";
          return l.tie
            ? "A dead heat, so that one is yours to settle between you."
            : esc(l.p.name) + " put in the most, so " + esc(l.p.name) + " takes the prize.";
        })()}</p></div>
      <button class="go" data-cert="1" style="margin-top:4px">Print the certificate</button>
      <button class="ghost wide" data-again="1" style="margin-top:8px">Start a new quest</button>`;
  }

  function certificate() {
    const saved = E.savedSoFar(st);
    const names = st.players.map(p => p.name).join(" &amp; ");
    let c = $("#cert");
    if (!c) { c = document.createElement("div"); c.id = "cert"; document.body.appendChild(c); }
    c.innerHTML = `<div class="cert-in">
      <p class="cert-k">SURPRISEGAMES</p>
      <svg viewBox="0 0 24 24" width="76" height="76" aria-hidden="true" style="margin:20px 0 0"><path
        d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"
        fill="#FFB13C" stroke="#332111" stroke-width="1.1" stroke-linejoin="round"/></svg>
      <h1>Chore Quest</h1>
      <p class="cert-s">Completed, to the very last star</p>
      <div class="cert-rule"></div>
      <p class="cert-s">This is to say that</p>
      <p class="cert-n">${esc(names).replace("&amp;amp;", "&amp;")}</p>
      <p class="cert-b">kept their side of the bargain for <b>${plural(st.mults.length, "day")}</b>,
        earned <b>${plural(saved, "star")}</b> between them, and landed on the goal.</p>
      ${st.prize ? `<div class="cert-p"><p class="cert-k">THEY PLAYED FOR</p>
        <p class="cert-pz">${esc(st.prize)}</p><p class="cert-s">Which is now owed, in full.</p></div>` : ""}
      <div class="cert-sig"><div><hr><p>Signed by a grown-up</p></div><div><hr><p>Date</p></div></div>
    </div>`;
    document.body.classList.add("printing");
    setTimeout(() => { window.print(); document.body.classList.remove("printing"); }, 60);
  }

  // ---------- settings ----------
  let armed = false;
  function settings() {
    let d = $("#set");
    if (!d) {
      d = document.createElement("dialog"); d.id = "set";
      d.innerHTML = `<div class="in"><h2 style="margin-top:0">Settings</h2>
        <h2>Add days to the end</h2>
        <p class="hint">The goal stays where it is, so every day left gets lighter. Use this when a week has got away from you.</p>
        <div class="row" style="gap:6px">
          <button class="ghost" data-ext="3" style="flex:1">+3 days</button>
          <button class="ghost" data-ext="7" style="flex:1">+1 week</button>
          <button class="ghost" data-ext="14" style="flex:1">+2 weeks</button></div>
        <h2>Who says a job is done?</h2>
        <div class="row" style="gap:8px"><button class="pick" data-sap="grown-up">A grown-up checks</button>
          <button class="pick" data-sap="kids">Kids tick it off</button></div>
        <h2>Appearance</h2>
        <select id="theme" aria-label="Appearance">
          <option value="">Match my device</option><option value="light">Light</option><option value="dark">Dark</option></select>
        <h2>Start again</h2>
        <p class="hint">This erases this quest and everything in it. Get your save code first if you might want it back.</p>
        <button class="ghost wide" id="again">Start again</button>
        <button class="ghost wide" id="setx" style="margin-top:14px">Close</button></div>`;
      document.body.appendChild(d);
      $("#setx", d).onclick = () => d.close();
      $("#theme", d).onchange = e => {
        const v = e.target.value;
        v ? document.documentElement.setAttribute("data-theme", v)
          : document.documentElement.removeAttribute("data-theme");
        meta.theme = v; saveMeta();
      };
      $("#again", d).onclick = () => {
        const b = $("#again", d);
        if (!armed) { armed = true; b.textContent = "Tap again to erase everything"; b.classList.add("err");
          setTimeout(() => { armed = false; b.textContent = "Start again"; b.classList.remove("err"); }, 6000); return; }
        A.store.del(KEY); A.store.del(KEY + ".meta");
        st = null; meta = {}; draft = newDraft(); armed = false;
        b.textContent = "Start again"; b.classList.remove("err");
        d.close(); render();
      };
      d.addEventListener("click", e => {
        const ext = e.target.closest("[data-ext]"), sap = e.target.closest("[data-sap]");
        if (ext) { extendBy(+ext.dataset.ext); d.close(); }
        if (sap) { st.approve = sap.dataset.sap; save(); paintSap(d); render(); }
      });
      F.backupBlock(d, openSave);
    }
    $("#theme", d).value = meta.theme || "";
    paintSap(d);
    d.showModal();
  }
  function paintSap(d) {
    d.querySelectorAll("[data-sap]").forEach(b =>
      b.setAttribute("aria-pressed", String(st && st.approve === b.dataset.sap)));
  }

  const saveDlg = () => A.saveCodeDialog(() => st, obj => { st = obj; save(); render(); }, TITLE);
  function openSave() {
    if (!st) return A.toast("Nothing to save yet.");
    saveDlg()._open(st, () => { meta.lastBackup = E.todayISO(); saveMeta(); });
  }

  // ---------- events ----------
  function onClick(e) {
    const t = e.target;
    const hit = s => t.closest("[" + s + "]");
    let n;

    // setup
    if ((n = hit("data-ex")))      { draft.prize = n.dataset.ex; return render(); }
    if ((n = hit("data-addp")))    { draft.players.push({ name: "", colour: COLOURS[draft.players.length % COLOURS.length] }); return render(); }
    if ((n = hit("data-ap")))      { draft.approve = n.dataset.ap; return render(); }
    if ((n = hit("data-step")))    { draft.step = +n.dataset.step; window.scrollTo(0, 0); return render(); }
    if ((n = hit("data-days")))    { draft.days = Math.max(5, Math.min(120, draft.days + +n.dataset.days)); return render(); }
    if ((n = hit("data-setdays"))) { draft.days = +n.dataset.setdays; return render(); }
    if ((n = hit("data-pace")))    { draft.pace = n.dataset.pace; return render(); }
    if ((n = hit("data-tick")))    {
      const id = n.dataset.tick, k = draft.on.indexOf(id);
      k > -1 ? draft.on.splice(k, 1) : draft.on.push(id);
      return render();
    }
    if ((n = hit("data-val")))     {
      const [id, d] = n.dataset.val.split(":");
      draft.vals[id] = Math.max(1, Math.min(10, draft.vals[id] + +d));
      return render();
    }
    if ((n = hit("data-start")))   {
      st = createGame(draft); draft = null; save();
      meta.started = E.todayISO(); saveMeta();
      window.scrollTo(0, 0); render();
      return F.celebrate({ kicker: "Agreed", title: "The quest begins.",
        body: (st.prize ? "You are playing for " + st.prize + ". " : "")
              + "Day one is waiting, and it starts you off with some stars for free." ,
        button: "Let's go" });
    }

    // the day
    if ((n = hit("data-chest")))   {
      const i = dayIdx(), turn = chestTurn(i);
      if (!turn) return;
      const k = +n.dataset.chest, won = chestVals(i, turn.id)[k];
      chestsOf(i)[turn.id] = { k, won };
      st.chips += won; save(); render();
      return A.toast(turn.name + ": " + (won === 0 ? "empty, tomorrow then." : plural(won, "chip") + "."));
    }
    if ((n = hit("data-who")))     { st.who = n.dataset.who; save(); return render(); }
    if ((n = hit("data-job")))     { return claim(dayIdx(), n.dataset.job); }
    if ((n = hit("data-confirm"))) { return confirmAll(dayIdx()); }
    if ((n = hit("data-swap")))    { return spendSwap(dayIdx()); }
    if ((n = hit("data-off")))     { return spendDayOff(dayIdx()); }
    if ((n = hit("data-finish")))  { return finishDay(dayIdx()); }
    if ((n = hit("data-history"))) { return history(); }
    if ((n = hit("data-cert")))    { return certificate(); }
    if ((n = hit("data-again")))   { return settings(); }
  }

  function onInput(e) {
    const t = e.target;
    if (!draft) return;
    if (t.id === "prize") draft.prize = t.value;
    else if (t.id === "days") { const v = parseInt(t.value, 10); if (v) draft.days = v; }
    else if (t.dataset.pname != null) draft.players[+t.dataset.pname].name = t.value;
  }
  function onBlur(e) {
    if (!draft) return;
    if (e.target.id === "days") { draft.days = Math.max(5, Math.min(120, draft.days || 21)); render(); }
  }

  // ---------- render ----------
  function render() {
    const s = $("#screen"), bar = $("#bar");
    if (!st) { draft = draft || newDraft(); bar.hidden = true; s.innerHTML = setupHTML(); return; }
    bar.hidden = false;
    s.innerHTML = finished() ? endHTML() : dayHTML();
    const nudge = F.backupNudge(meta, Object.keys(st.log).length > 0, openSave);
    if (nudge) s.insertBefore(nudge, s.firstChild);
    const hint = A.installHint(KEY);
    if (hint) s.appendChild(hint);
  }

  // ---------- boot ----------
  if (meta.theme) document.documentElement.setAttribute("data-theme", meta.theme);
  $("#screen").addEventListener("click", onClick);
  $("#screen").addEventListener("input", onInput);
  $("#screen").addEventListener("focusout", onBlur);
  $("#b-settings").onclick = settings;
  A.registerSW("./sw.js");
  render();
})();
