/* Treasure Map layout, shared by the digital game and the printable so both match.
   100 tiles, coins 1-5 (20 of each = 300 coins).
   Events: 12 chests (land on them to dig), 8 parrots (land: a quick quiz), 4 map pieces (pass or land),
   crew at steps 25, 50, 75 (pass or land), 10 gems (pass or land). All events are cosmetic. */
(function (root) {
  const E = root.SSEngine || (typeof require !== "undefined" ? require("./engine.js") : null);
  const TREASURES = ["Brass compass", "Spyglass", "Pearl", "Conch shell", "Golden key", "Ship in a bottle",
    "Old lantern", "Anchor charm", "Star chart", "Emerald", "Captain's hat", "Pocket watch"];
  const CREW = { 25: "Cook", 50: "Lookout", 75: "Navigator" };
  function layout() {
    const r = E.rng("treasure-map-v2");
    let coins = [];
    for (let v = 1; v <= 5; v++) for (let i = 0; i < 20; i++) coins.push(v);
    coins = E.shuffle(coins, r);
    const used = new Set([1, 100, 25, 50, 75]);
    const pick = (lo, hi) => { let n; do { n = lo + Math.floor(r() * (hi - lo + 1)); } while (used.has(n)); used.add(n); return n; };
    const ev = {};
    // one map piece per quarter
    [[3, 23], [27, 48], [52, 73], [77, 97]].forEach(([lo, hi], i) => { ev[pick(lo, hi)] = { t: "piece", k: i }; });
    // chests spread out: one in every ~8 steps
    for (let i = 0; i < 12; i++) ev[pick(4 + i * 8, 10 + i * 8)] = { t: "chest", k: i };
    for (let i = 0; i < 8; i++) ev[pick(6 + i * 11, 14 + i * 11)] = { t: "parrot", k: i };
    for (const n of [25, 50, 75]) ev[n] = { t: "crew", k: CREW[n] };
    const gems = new Set();
    while (gems.size < 10) { const n = 5 + Math.floor(r() * 90); if (!ev[n]) gems.add(n); }
    return coins.map((c, i) => ({ n: i + 1, coins: c, gem: gems.has(i + 1), ev: ev[i + 1] || null }));
  }
  // where the treasure hides in each chest (spot 0, 1 or 2), fixed per map
  function chestSpot(k) { return Math.floor(E.rng("treasure-chest-" + k)() * 3); }
  const api = { layout, chestSpot, TREASURES, CREW, TOTAL: 300 };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SSMap = api;
})(typeof window !== "undefined" ? window : globalThis);
