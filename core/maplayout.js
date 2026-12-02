/* Treasure Map layout, shared by the digital game and the printable so both match.
   100 tiles, coins 1-5 (20 of each = 300 coins). 10 gem tiles (cosmetic). */
(function (root) {
  const E = root.SSEngine || (typeof require !== "undefined" ? require("./engine.js") : null);
  function layout() {
    const r = E.rng("treasure-map-v1");
    let coins = [];
    for (let v = 1; v <= 5; v++) for (let i = 0; i < 20; i++) coins.push(v);
    coins = E.shuffle(coins, r);
    const gems = new Set();
    while (gems.size < 10) gems.add(5 + Math.floor(r() * 90));
    return coins.map((c, i) => ({ n: i + 1, coins: c, gem: gems.has(i + 1) }));
  }
  const api = { layout, TOTAL: 300 };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SSMap = api;
})(typeof window !== "undefined" ? window : globalThis);
