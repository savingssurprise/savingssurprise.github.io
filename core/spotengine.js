/* Spot It On The Way — the card engine.

   The promise this file keeps, and the tests check:

     1. Every card is COMPLETABLE. A card whose squares a child cannot plausibly
        tick on the journey they are on is a card that ruins the trip. Each card is
        built from a fixed difficulty recipe, not drawn at random.
     2. No two players ever get the same card, and no two get the same rare square.
        Two children with identical cards is not two players, it is one player and
        an argument. (Same lesson as three identical doors.)
     3. Every card holds exactly one RARE square — the one worth shouting about.
        Spread them so siblings never chase the same thing.
     4. The region decides the squares. A yellow school bus is not a sight in Poland
        and a red postbox is not one in Spain.

   No network, no storage, no dates. Pure functions so the tests can hammer them. */
(function (root) {
  "use strict";

  // sfc32, seeded, so the same trip code always rebuilds the same cards
  function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) {
      h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0, b = Math.imul(h, 2246822507) >>> 0,
        c = Math.imul(h, 3266489909) >>> 0, d = (h ^ 0x6d2b79f5) >>> 0;
    return function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9); b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11); d = (d + 1) | 0;
      t = (t + d) | 0; c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }

  function shuffle(list, r) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* How many of each difficulty goes on one card. Tuned so a short hop is still
     winnable and a long drive is not over in ten minutes. The counts always add
     up to the card size — that is the invariant the tests pin. */
  const RECIPES = {
    short:  { common: 5, uncommon: 3, rare: 1 },   // up to about an hour
    medium: { common: 4, uncommon: 4, rare: 1 },   // a few hours
    long:   { common: 3, uncommon: 5, rare: 1 }    // all day
  };
  const CARD = 9;

  function recipeFor(length) {
    return RECIPES[length] || RECIPES.medium;
  }

  /* Build one card per player.
     items: the catalogue, each { k, name, rarity, regions }
     Throws rather than returning a broken card: a silently short card would
     show up as an empty square in a moving car, which is the worst place to find it. */
  function deal(items, opts) {
    const players = Math.max(1, Math.min(4, opts.players | 0 || 1));
    const length = opts.length || "medium";
    const region = opts.region || "eu";
    const r = rng((opts.seed || "trip") + ":" + region + ":" + length);
    const recipe = recipeFor(length);
    const isLocal = it => it.regions.length === 1;

    const pool = items.filter(it => !it.regions || it.regions.indexOf(region) !== -1);
    const byRarity = {
      common: shuffle(pool.filter(i => i.rarity === "common"), r),
      uncommon: shuffle(pool.filter(i => i.rarity === "uncommon"), r),
      rare: shuffle(pool.filter(i => i.rarity === "rare"), r)
    };

    /* Every card must carry at least one sight that belongs ONLY to this region, or a
       third of British cards hold nothing British and the listing's promise is false for
       those buyers. One region-only common is reserved per player BEFORE the general deal:
       reserving up front always succeeds where swapping afterwards can run out. */
    const localCommons = byRarity.common.filter(isLocal);
    if (localCommons.length < players) {
      throw new Error(
        `region ${region} has ${localCommons.length} region-only common squares, ` +
        `need one per player for ${players} player(s)`);
    }
    const reserved = localCommons.slice(0, players);
    const reservedKeys = new Set(reserved.map(i => i.k));
    byRarity.common = byRarity.common.filter(i => !reservedKeys.has(i.k));

    const need = { common: recipe.common - 1, uncommon: recipe.uncommon, rare: recipe.rare };
    for (const kind of ["common", "uncommon", "rare"]) {
      const want = need[kind] * players;
      if (byRarity[kind].length < want) {
        throw new Error(
          `not enough ${kind} squares for ${players} player(s) in region ${region}: ` +
          `need ${want}, catalogue has ${byRarity[kind].length}`);
      }
    }

    // Deal round-robin so no square and no rare is ever shared between players.
    const cards = [];
    for (let p = 0; p < players; p++) cards.push([reserved[p]]);
    for (const kind of ["common", "uncommon", "rare"]) {
      let at = 0;
      for (let n = 0; n < need[kind]; n++) {
        for (let p = 0; p < players; p++) cards[p].push(byRarity[kind][at++]);
      }
    }
    // Shuffle each card's own order so the rare square is not always bottom right.
    return cards.map((c, p) => shuffle(c, rng((opts.seed || "trip") + ":order:" + p)));
  }

  // The three-in-a-rows on a 3x3 card, by index.
  /* The printed cards and the app must be able to produce the SAME card from the same code,
     or the two halves of this product quietly drift apart. Both sides compute it here, and a
     test pins the printed sheet against this function. */
  const PAPER = { sets: 2, players: 4, length: "medium",
                  seedFor: (region, set) => `${region}-paper-${set}` };

  function paperCode(region, set, playerIndex) {
    return `${region.toUpperCase()}-${set}${String.fromCharCode(65 + playerIndex)}`;
  }

  // Returns the exact card printed under this code, or null if the code is not one of ours.
  function paperCard(items, code) {
    const m = /^\s*([A-Za-z]{2})\s*-?\s*([1-9])\s*([A-Za-z])\s*$/.exec(code || "");
    if (!m) return null;
    const region = m[1].toLowerCase(), set = +m[2], idx = m[3].toUpperCase().charCodeAt(0) - 65;
    if (set < 1 || set > PAPER.sets || idx < 0 || idx >= PAPER.players) return null;
    let dealt;
    try {
      dealt = deal(items, { players: PAPER.players, length: PAPER.length,
                            region, seed: PAPER.seedFor(region, set) });
    } catch (e) { return null; }   // unknown region reaches here as a short catalogue
    return { card: dealt[idx], region, set, index: idx, code: paperCode(region, set, idx) };
  }

  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

  function linesMade(ticked) {
    return LINES.filter(l => l.every(i => ticked.indexOf(i) !== -1));
  }

  const api = { rng, shuffle, deal, recipeFor, linesMade, LINES, CARD, RECIPES , PAPER, paperCard, paperCode };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.SpotEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
