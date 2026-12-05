/* Savings Roulette — phone first.

   The guarantee, same as every other game here: the wheel never changes how much you save
   in total, only WHICH of the planned amounts you take today. remainingPlan() reflows the
   days still to come after every entry, so the last spin lands exactly on the goal.

   The day is a sequence, not a single spin:
     1. bet RED or BLACK before it moves, the bet people actually make at a table
     2. watch it land
     3. your colour came up? YOU pick which of the three amounts to take. Otherwise the
        pocket decides: red pays the small amount, black the big one, and the green zero
        pays the middle one.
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
  /* A wheel that reads as a roulette wheel: a green zero and twelve pockets alternating red
     and black, frets between them, numbers standing radially, a turret on the hub. The old
     one was twelve plain wedges carrying three repeated numbers, which is not a game anyone
     recognises. */
  const N = 13, SEG = 360 / N;
  const RED = [1, 3, 5, 7, 9, 11];
  const COLOUR = n => n === 0 ? "green" : RED.includes(n) ? "red" : "black";
  const PC = { red: "#C14A38", black: "#1A2B2E", green: "#357A47", gold: "#E3A93C",
               rim: "#0E2E33", face: "#FFFDF9", felt: "#14494E" };
  const pol = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const arcPath = (c, rO, rI, a0, a1) => {
    const [x0, y0] = pol(c, c, rO, a0), [x1, y1] = pol(c, c, rO, a1);
    const [x2, y2] = pol(c, c, rI, a1), [x3, y3] = pol(c, c, rI, a0);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${rO} ${rO} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
         + `L${x2.toFixed(2)} ${y2.toFixed(2)}A${rI} ${rI} 0 0 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
  };
  const pocketAngle = n => n * SEG + SEG / 2;

  function wheelSVG() {
    const C = 100, rO = 96, rNum = 78, rI = 62, rHub = 30;
    let o = `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="${PC.rim}"/>`;
    for (let n = 0; n < N; n++) {
      const a0 = n * SEG;
      o += `<path d="${arcPath(C, rO, rI, a0, a0 + SEG)}" fill="${PC[COLOUR(n)]}"/>`;
      const [fx, fy] = pol(C, C, rO, a0), [gx, gy] = pol(C, C, rI, a0);
      o += `<path d="M${fx.toFixed(2)} ${fy.toFixed(2)}L${gx.toFixed(2)} ${gy.toFixed(2)}" stroke="${PC.gold}" stroke-width="1.1" opacity=".55"/>`;
      const [tx, ty] = pol(C, C, rNum, a0 + SEG / 2);
      o += `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" fill="${PC.face}" font-size="12" font-weight="700"
        text-anchor="middle" dominant-baseline="central"
        transform="rotate(${(a0 + SEG / 2).toFixed(1)} ${tx.toFixed(2)} ${ty.toFixed(2)})">${n}</text>`;
    }
    o += `<circle cx="100" cy="100" r="${rI}" fill="none" stroke="${PC.gold}" stroke-width="2"/>`;
    o += `<circle cx="100" cy="100" r="${rHub + 14}" fill="${PC.felt}"/>`;
    o += `<circle cx="100" cy="100" r="${rHub}" fill="${PC.rim}" stroke="${PC.gold}" stroke-width="2"/>`;
    for (let k = 0; k < 4; k++) { const [sx, sy] = pol(C, C, rHub + 13, k * 90 + 45);
      o += `<path d="M100 100L${sx.toFixed(2)} ${sy.toFixed(2)}" stroke="${PC.gold}" stroke-width="2.4" stroke-linecap="round"/>`; }
    return o + `</svg>`;
  }

  // Which amount a pocket pays. Red is the small one, black the big one, the zero the middle
  // one, so the colour you bet on is also the size of the amount you are betting on.
  function amountForPocket(n, cands) {
    if (cands.length === 1) return 0;
    if (cands.length === 2) return n === 0 ? 0 : COLOUR(n) === "red" ? 0 : 1;
    return n === 0 ? 1 : COLOUR(n) === "red" ? 0 : 2;
  }

  function startDay() {
    const cands = candidates();
    day = { phase: cands.length > 1 ? "call" : "forced", bet: null, landed: null, cands, turn: 0, ballTurn: 0 };
    if (cands.length === 1) day.landed = 0;
  }


  /* The double is a second spin on the colour already backed. Win and today's amount doubles,
     which puts the person ahead and shrinks every day still to come; lose and today drops to
     the smallest amount. The total never moves either way, because the plan reflows after
     every entry. */
  async function doubleSpin() {
    day.phase = "spinning"; render();
    const r = E.rng(st.seed + ":dbl:" + Object.keys(st.log).length);
    const pocket = Math.floor(r() * N);
    day.pocket = pocket;
    day.turn += 360 * 3 + (360 - pocketAngle(pocket));
    const w = $("#wheel"), ball = $("#ball");
    w.classList.remove("still");
    w.style.setProperty("--turn", day.turn + "deg");
    if (ball) { day.ballTurn = (day.ballTurn || 0) - 360 * 3;
      ball.classList.add("go"); ball.style.setProperty("--ball", day.ballTurn + "deg"); }
    await new Promise(x => setTimeout(x, 2900));
    if (ball) ball.classList.remove("go");
    day.colour = COLOUR(pocket);
    if (day.colour === day.bet) {
      day.phase = "doubled";
      F.burst($("#table"), ["#E3A93C", "#C14A38", "#85CED1"]);
    } else {
      day.phase = "lost"; day.landed = 0;
    }
    save(); render();
  }

  async function spin(bet) {
    day.bet = bet; day.phase = "spinning";
    render();
    const r = E.rng(st.seed + ":spin:" + Object.keys(st.log).length);
    const pocket = Math.floor(r() * N);
    day.pocket = pocket;
    day.landed = amountForPocket(pocket, day.cands);

    // The wheel turns one way and the ball the other, which is how a real one works and
    // what makes the stop feel like a stop rather than a number appearing.
    day.turn += 360 * 4 + (360 - pocketAngle(pocket));
    const w = $("#wheel"), ball = $("#ball");
    w.classList.remove("still");
    w.style.setProperty("--turn", day.turn + "deg");
    // The wheel turn brings the winning pocket to the top, under the pin, so the ball has to
    // finish at the top too. Anything else and the ball sits in a pocket the game is not
    // reading out, which is worse than having no ball at all.
    if (ball) {
      day.ballTurn = (day.ballTurn || 0) - 360 * 3;
      ball.classList.add("go");
      ball.style.setProperty("--ball", day.ballTurn + "deg");
    }
    await new Promise(r2 => setTimeout(r2, 2900));
    if (ball) ball.classList.remove("go");

    const col = COLOUR(pocket);
    const right = col === bet;
    day.colour = col; day.right = right;
    if (right) { st.chips = (st.chips || 0) + 1; st.chipsEarned = (st.chipsEarned || 0) + 1; F.burst($("#table"), ["#E3A93C", "#85CED1"]); }
    day.phase = right && day.cands.length > 1 ? "choose" : "forced";
    save(); render();
  }

  function take(k, opts) {
    opts = opts || {};
    const c = day.cands[k];
    const n = day.cands.length;
    let amount = c.a;

    if (opts.doubled) {
      // Never let a double overshoot: the goal is exact, so the most today can take is
      // everything still outstanding.
      const outstanding = Math.max(0, E.roundTo(st.goal - E.savedSoFar(st), st.step));
      amount = Math.min(E.roundTo(c.a * 2, st.step), outstanding);
    }
    // A planned rest day pays nothing, so say that rather than leaving a colour next to a 0
    // and letting the person wonder what went wrong.
    const note = amount === 0 ? "A day off the plan had in it"
              : opts.doubled ? resultNote() + " \u00b7 doubled"
              : opts.treat ? resultNote() + " \u00b7 kept the extra"
              : resultNote();
    E.record(st, c.i, amount);
    noteDay(c.i, note);

    if (opts.treat) {
      // The money is not saved and not spent by the game: it is the person's, and the game
      // says so out loud. It costs the plan nothing, because the planned amount still went in.
      st.treats = st.treats || [];
      st.treats.push({ d: E.todayISO(), a: c.a });
    }

    const dayNumber = Object.keys(st.log).length;   // this entry is already in
    const bonus = openingBonus(dayNumber);
    const gained = chipsForRank(k, n) + (opts.doubleWin ? 2 : 0) + bonus;
    if (gained) { st.chips = (st.chips || 0) + gained;
      st.chipsEarned = (st.chipsEarned || 0) + gained; }

    st.lastCall = day.bet || "-";
    st.days = st.days || [];
    const today = E.todayISO();
    if (!st.days.includes(today)) st.days.push(today);
    if (day.pocket != null) {
      st.pockets = st.pockets || {};
      st.pockets[day.pocket] = (st.pockets[day.pocket] || 0) + 1;
    }
    save();
    const done = spinsLeft() === 0;
    day = null;
    render();
    if (bonus) A.toast(`${gained} chips, ${bonus} of them a head start.`);
    else if (gained) A.toast(gained === 1 ? "A chip." : gained + " chips.");
    if (!done && dayNumber === 1) {
      const prize = (st.reward || "").trim();
      F.celebrate({
        kicker: "Day one",
        title: `You're away. ${money(E.savedSoFar(st))} saved.`,
        body: `Three chips on the house to start you off${prize ? `, and they all count towards ${prize}` : ""}. `
            + `Six chips buy a day off whenever you want one. Come back tomorrow for the next spin.`,
        button: "Got it"
      });
    }
    if (done) F.celebrate({ kicker: "Finished", title: "You reached your goal.",
      body: (st.reward || "").trim()
        ? `Every spin added up to exactly what you set out to save. You won ${st.chipsEarned || 0} chips along the way. Go and claim ${st.reward.trim()}.`
        : `Every spin added up to exactly what you set out to save. You won ${st.chipsEarned || 0} chips along the way.`,
      button: "Lovely" });
  }

  function restDay() {
    if ((st.chips || 0) < CHIPS_FOR_REST) return;
    if (restsUsed() >= restCap(st.mults.length)) { A.toast("That is all the rest days this run allows."); return; }
    const r = E.remainingPlan(st);
    const open = Object.keys(r.byDay).map(Number).filter(i => !(i in st.log));
    if (!open.length) return;
    st.chips -= CHIPS_FOR_REST;
    E.record(st, open[0], 0);
    noteDay(open[0], "Day off, bought with chips");
    save(); day = null; render();
    A.toast("A day off. The spins to come pick it up.");
  }

  /* ---------- how you are doing ---------- */
  // "By today you should have X" is the line the old computer version led with, and the one
  // thing a saver actually wants to know. It is an estimate, worded as one: the plan reflows
  // whenever a day is missed, so a to-the-penny "should have" would be a different number
  // tomorrow for the same past.
  /* Read aloud, the old line came out as "you need about 13, you have 0 to catch up", which
     says the opposite of what it means. Lead with the verdict in three words, then one plain
     sentence, no dashes to misread. On day one, before anything has been played, there is
     nothing to be behind on, so it says so instead of opening with a demand. */
  function paceLine() {
    const total = st.mults.length;
    const elapsed = Math.min(total, E.dayIndex(st.start, E.todayISO()) + 1);
    if (elapsed <= 0) return "";
    const played = Object.keys(st.log).length;
    if (!played) {
    /* A turn can be under way before anything has been recorded: the wheel has already spun
       and the player is picking an amount. Telling them to place their first bet then
       contradicts the screen directly below it. */
    const open = day && day.phase && day.phase !== "call" && day.phase !== "forced";
    return open
      ? `<p class="pace good"><b>Your first spin is under way.</b><small>Finish it below and it goes on your total.</small></p>`
      : `<p class="pace good"><b>Nothing to do yet.</b><small>Place your first bet below.</small></p>`;
  }
    const expect = E.roundTo(st.goal * elapsed / total, st.step);
    const have = E.savedSoFar(st);
    const diff = E.roundTo(Math.abs(have - expect), st.step);
    if (diff <= 0) return `<p class="pace good"><b>Right on track.</b><small>${money(have)} saved of ${money(st.goal)}.</small></p>`;
    if (have > expect) return `<p class="pace good"><b>${money(diff)} ahead.</b><small>${money(have)} saved. An even pace would be ${money(expect)} by today.</small></p>`;
    return `<p class="pace behind"><b>${money(diff)} behind an even pace.</b><small>The spins still to come cover it. Nothing is lost.</small></p>`;
  }

  /* ---------- the collection ---------- */
  // Thirteen pockets, and the ball has to have rested in each one. It comes straight out of
  // the real mechanic, so there is nothing to fake and nothing extra to explain.




  /* The log showed the plan slot a day was booked against ("Day 13" on a first ever spin)
     under a column headed "Call" that was left over from an older bet and never filled.
     Neither told the person anything. It now records the date and what the wheel did. */
  function resultNote() {
    if (!day) return "";
    const where = day.colour === "green" ? "Green zero"
      : `${day.colour === "red" ? "Red" : "Black"} ${day.pocket}`;
    const mine = day.colour && day.colour === day.bet ? " \u00b7 your colour" : "";
    return where + mine;
  }
  function noteDay(i, text) {
    st.note = st.note || {};
    st.note[i] = { d: E.todayISO(), r: text };
  }

  /* Day one is where a 31-day commitment is abandoned. One spin, one amount, "come back
     tomorrow" is a thin thing to get for signing up, and the outcome of a single spin can
     also go against you, so the first day has to pay regardless of how the ball lands.

     The opening bonus is chips, which cost the plan nothing: they buy days off and count
     towards the prize, and neither touches the savings total. It tapers — three on the
     first day, two on the second, one on the third — because a head start is only a head
     start if it ends, and because the early days are the ones people quit on. */
  function openingBonus(dayNumber) {
    return Math.max(0, 4 - dayNumber);
  }

  /* Picking from three amounts was not a choice: the smallest always won, because nothing
     was attached to the bigger ones. The plan reflows either way, so taking a big one now
     is really a decision to get ahead — and that is what the chips pay for. Smallest earns
     nothing, middle one chip, biggest two. Chips buy days off, so the trade is honest:
     more today, less to do later. */
  const CHIPS_FOR_RANK = [0, 1, 2];
  function chipsForRank(k, n) {
    if (n <= 1) return 0;
    if (n === 2) return k === 1 ? 2 : 0;
    return CHIPS_FOR_RANK[k] || 0;
  }
  function chipNote(k, n) {
    const c = chipsForRank(k, n);
    return c ? `<span class="sub">+${c} chip${c > 1 ? "s" : ""}</span>` : "";
  }

  /* The standout results get a name, the way a table calls them out. Nothing here invents a
     payout: the amounts are the planned ones either way, so the ribbon describes the spin,
     not a bonus the game did not give. */
  function ribbon() {
    if (day.pocket == null) return "";
    const seen = (st.pockets || {})[day.pocket] || 0;
    const big = day.cands.length > 1 && day.landed === day.cands.length - 1;
    if (day.pocket === 0) return `<span class="rib rib-zero">Green zero &middot; one in thirteen</span>`;
    if (!seen) return `<span class="rib rib-new">New pocket &middot; ${Object.keys(st.pockets || {}).length + 1} of ${N}</span>`;
    if (day.right && big) return `<span class="rib rib-big">Your colour, and the big one</span>`;
    if (seen >= 3) return `<span class="rib">Pocket ${day.pocket} again &middot; ${seen + 1} times now</span>`;
    return "";
  }

  function openCollection() {
    const found = st.pockets || {};
    const n = Object.keys(found).length;
    const cells = [];
    for (let i = 0; i < N; i++) {
      const got = found[i] || 0;
      cells.push(`<div class="pk${got ? "" : " no"} pk-${COLOUR(i)}">
        <span class="pkn">${got ? i : "?"}</span>
        <b>${got ? got + (got === 1 ? " time" : " times") : "not yet"}</b></div>`);
    }
    const tr = st.treats || [];
    const treatBlock = tr.length
      ? `<h2>Kept for yourself</h2><p class="hint">Won on a double and kept rather than saved. The plan never noticed.</p>
         <ul class="treats">${tr.slice().reverse().slice(0, 12).map(t =>
           `<li><b>${money(t.a)}</b><span>${A.niceDate(t.d)}</span></li>`).join("")}</ul>
         <p class="cap" style="margin:8px 0 0">${money(tr.reduce((x, t) => x + t.a, 0))} kept in ${tr.length} win${tr.length > 1 ? "s" : ""}</p>`
      : `<h2>Kept for yourself</h2><p class="hint">Win a double and you can keep the extra instead of saving it. Nothing kept yet.</p>`;
    F.sheet("Pockets found", `<p class="cap" style="margin:0">Pockets</p>
      <p class="amount" style="margin:0 0 6px">${n} of ${N}</p>
      <p class="hint">Every pocket the ball has come to rest in. The green zero is the rare one: it comes up about once in thirteen spins.</p>
      <div class="pkgrid">${cells.join("")}</div>${treatBlock}`);
  }

  /* ---------- render ---------- */
  function renderStage() {
    const el = $("#stage");
    if (spinsLeft() === 0) { el.innerHTML = `<p class="verdict">All spins done.</p>`; return; }
    if (dueCount() === 0) { el.innerHTML = `<p class="hint">Today's spin is done. Come back tomorrow.</p>`; return; }
    if (!day) startDay();
    const n = day.cands.length;

    if (day.phase === "call") {
      const lo = day.cands[0], hi = day.cands[n - 1], mid = n > 2 ? day.cands[1] : null;
      el.innerHTML = `<p class="hint" style="margin:10px 0 0">Bet a colour before it spins. If your colour comes up, <b>you</b> pick the amount.</p>
        <div class="calls">
          <button data-c="red" class="bet-red"><span class="chip-dot"></span>RED<span class="sub">pays ${label(lo.a)}</span></button>
          <button data-c="black" class="bet-black"><span class="chip-dot"></span>BLACK<span class="sub">pays ${label(hi.a)}</span></button>
        </div>
        ${mid ? `<p class="zero-note">Green <b>0</b> pays ${label(mid.a)} and nobody wins the colour.</p>` : ""}`;
      el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => spin(b.dataset.c));
      return;
    }
    if (day.phase === "spinning") { el.innerHTML = `<p class="verdict">Spinning…</p>`; return; }

    if (day.phase === "gamble") {
      const a = day.cands[day.pick].a;
      el.innerHTML = `<p class="verdict">You picked ${money(a)}.</p>
        <div class="pockets">
          <button data-g="keep"><b>Save ${money(a)}</b><span class="sub">bank it and move on</span></button>
          <button data-g="risk" class="risky"><b>Double or nothing</b><span class="sub">one more spin on the same colour</span></button>
        </div>
        <p class="hint" style="margin:10px 0 0">Win and it doubles &mdash; save it and get ahead, or keep the extra for yourself.
          Lose and today drops to ${money(day.cands[0].a)}.</p>`;
      el.querySelector('[data-g="keep"]').onclick = () => take(day.pick);
      el.querySelector('[data-g="risk"]').onclick = () => doubleSpin();
      return;
    }

    if (day.phase === "doubled") {
      const a = day.cands[day.pick].a;
      el.innerHTML = `<span class="rib rib-big">Doubled</span>
        <p class="verdict">${day.colour === "red" ? "Red" : "Black"} again on ${day.pocket}. ${money(a)} became ${money(a * 2)}.</p>
        <div class="pockets">
          <button data-d="save"><b>Save ${money(a * 2)}</b><span class="sub">the days to come get smaller</span></button>
          <button data-d="treat"><b>Save ${money(a)}, keep ${money(a)}</b><span class="sub">the extra is yours to spend</span></button>
        </div>`;
      el.querySelector('[data-d="save"]').onclick = () => take(day.pick, { doubled: true, doubleWin: true });
      el.querySelector('[data-d="treat"]').onclick = () => take(day.pick, { treat: true, doubleWin: true });
      return;
    }

    const landedAmt = label(day.cands[day.landed].a);
    if (day.phase === "choose") {
      el.innerHTML = `${ribbon()}<p class="verdict">${day.colour === "red" ? "Red" : "Black"} came up on ${day.pocket}. Your bet. Now you pick how much to save.</p>
        <div class="pockets">${day.cands.map((c, k) =>
          `<button data-k="${k}"><b>${c.a === 0 ? "Take a day off" : money(c.a)}</b>${chipNote(k, n)}${k === day.landed ? '<span class="sub">where it landed</span>' : ""}</button>`).join("")}</div>
        <p class="hint" style="margin:10px 0 0">Bigger ones pay chips. Six chips buys a day off.</p>`;
    } else {
      if (day.phase === "lost") {
        el.innerHTML = `<p class="verdict miss">${day.colour === "green" ? "Green zero" : (day.colour === "red" ? "Red" : "Black") + " on " + day.pocket}. The double is gone.</p>
          <div class="pockets"><button data-k="0"><b>Save ${money(day.cands[0].a)}</b></button></div>`;
        el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => take(+b.dataset.k));
        return;
      }
      el.innerHTML = `${ribbon()}<p class="verdict${day.bet ? " miss" : ""}">${
          !day.bet ? "One amount left." :
          day.colour === "green" ? `Green zero. Nobody wins the colour.` :
          `${day.colour === "red" ? "Red" : "Black"} on ${day.pocket}. Not your bet.`
        } The pocket pays ${landedAmt}.</p>
        <div class="pockets"><button data-k="${day.landed}"><b>${day.cands[day.landed].a === 0 ? "Take the day off" : "Save " + landedAmt}</b></button></div>`;
    }
    el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      const k = +b.dataset.k;
      // Winning the colour earns the right to gamble it. Losing does not: the pocket decides
      // and that is the end of the day.
      if (day.phase === "choose" && day.cands[k].a > 0) { day.pick = k; day.phase = "gamble"; render(); }
      else take(k);
    });
  }

  function renderChips() {
    const c = st.chips || 0, cap = restCap(st.mults.length), used = restsUsed();
    const dots = [...Array(CHIPS_FOR_REST)].map((_, i) => `<i class="${i < c % CHIPS_FOR_REST || c >= CHIPS_FOR_REST ? "" : "off"}"></i>`).join("");
    const can = c >= CHIPS_FOR_REST && used < cap;
    /* Chips are the daily win. Spending them on a day off empties the purse, so the count
       that builds towards the prize is the one that only ever goes up: what you have won
       altogether, not what is left after spending. */
    const earned = st.chipsEarned || c;
    const prize = (st.reward || "").trim();
    $("#chipRow").innerHTML = `<span class="cap">Chips ${c}</span>${dots}` +
      (can ? ` <button class="ghost" id="restBtn" style="min-height:0;padding:7px 12px">Spend ${CHIPS_FOR_REST} on a day off</button>` : "") +
      (earned ? `<span class="prize"><b>${earned}</b> chip${earned > 1 ? "s" : ""} won${prize ? ` towards <span class="nm">${prize}</span>` : " so far"}</span>` : "");
    if (can) $("#restBtn").onclick = restDay;
  }

  function render() {
    if (!st) { $("#setup").hidden = false; $("#play").hidden = true; $("#bar").hidden = true;
      $("#streak").innerHTML = ""; return; }
    $("#setup").hidden = true; $("#play").hidden = false; $("#bar").hidden = false;
    const sn = F.streak(st.days || []);
    $("#streak").innerHTML = sn > 1 ? F.flameSVG(sn) : "";
    $("#paceSlot").innerHTML = paceLine();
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
    // Newest first: the thing a person looks for is what happened today, not what happened
    // on the day they started.
    const rows = Object.keys(st.log).sort((a, b) => {
      const da = (st.note || {})[a], db = (st.note || {})[b];
      if (da && db && da.d !== db.d) return da.d < db.d ? 1 : -1;
      return b - a;
    }).map(i => {
      const nt = (st.note || {})[i] || {};
      return `<tr><td>${nt.d ? A.niceDate(nt.d) : "\u2014"}</td>`
           + `<td>${nt.r || (st.log[i] === 0 ? "Day off" : "\u2014")}</td>`
           + `<td>${money(st.log[i])}</td></tr>`;
    }).join("");
    $("#log").innerHTML = rows || `<tr><td colspan="3" class="hint">Nothing yet.</td></tr>`;
  }

  /* ---------- setup ---------- */
  function readSetup() {
    const goal = parseFloat($("#goal").value), len = parseInt($("#len").value, 10);
    const step = parseFloat($("#step").value) || 1;
    const capRaw = parseFloat($("#cap").value);
    const rw = $("#reward");
    return { goal, len, step, cap: isFinite(capRaw) && capRaw > 0 ? capRaw : null,
             start: $("#start").value, reward: rw ? rw.value.trim() : "" };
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
    st.chips = 0; st.chipsEarned = 0; st.reward = s.reward || "";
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

  /* ---------- settings, backup, start again ----------
     These three games shipped without any of it: no way to change the cap, no way to start
     over after a mistyped goal, and no backup code at all. The Start Here page and the shop
     listing both told buyers to tap "Get my backup code", a button that did not exist. */
  $("#colBtn").onclick = openCollection;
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
