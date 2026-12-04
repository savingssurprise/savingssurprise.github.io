/* One drawing per thing to spot. 24x24, stroke-based, no fills that would eat ink.

   Rules: readable at 56px on a phone and at 18mm on paper, black and white safe,
   and recognisable to a child who cannot read yet. Nothing branded. */
(function (root) {
  "use strict";
  const S = (d) => d;   // paths only; the page supplies stroke and size

  const ICONS = {
    // --- vehicles ---
    redcar:   "M3 15h18M4 15l2-5h12l2 5M4 15v3h2v-3M18 15v3h2v-3M7 10V8h10v2",
    yellowcar:"M3 15h18M4 15l2-5h12l2 5M4 15v3h2v-3M18 15v3h2v-3M8 10l1-2h6l1 2",
    lorry:    "M2 16h13V7H2zM15 16h7v-5l-3-3h-4M5 16a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M16.5 16a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0",
    van:      "M2 16h16V8H2zM18 16h4v-4l-2-2h-2M5 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M17 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0",
    bus:      "M3 17V6h18v11M3 10h18M6 17v2M18 17v2M6 13h3M15 13h3M3 17h18",
    dblbus:   "M3 18V4h18v14M3 11h18M3 7.5h18M6 18v2M18 18v2M3 18h18",
    schoolbus:"M2 16V7h20v9M2 11h20M5 16v2M19 16v2M4 9h3M9 9h3M14 9h3M2 16h20",
    pickup:   "M2 15h9V8H2zM11 15h5l1-4h4v4M4 15a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M16 15a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M11 11h5",
    camper:   "M2 16V7h14v9M16 16h5v-5l-2-2h-3M5 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M17 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M5 10h5v3H5z",
    caravan:  "M2 15V7h16v8M18 15h4M2 15h3M8 15h8M5 15a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M5 10h6v3H5z",
    trailer:  "M2 14h7V9H2zM9 12h4M13 14h8v-3h-8zM4 14a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0M15 14a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0",
    transport:"M2 17h20M3 17v-4h18v4M4 13V9h5v4M11 13V9h5v4M4 17a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0M16 17a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0",
    horsebox: "M2 16V8h12v8M14 16h6v-6l-2-2h-4M5 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M16 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M6 11h5v3H6z",
    cement:   "M2 16h12V9H2zM14 16h7v-4l-3-4M6 9l3-3 5 3M4 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M16 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0",
    digger:   "M2 17h11v-5H2zM13 14l3-7 4 2-3 7M4 17a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M9 17a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M17 16l3 3",
    tractor:  "M3 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 14V9h6l2 5M12 9h5v5M6 11h5",
    tractorlog:"M2 16a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M4 13V9h5l1 4M9 9h4v4M14 16h8M15 13h6M15 10h6M14 16v-6",
    bike:     "M3 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 17l4-8h4M10 9l4 8M8 9h5",
    bikerack: "M2 16V9h12v7M14 13h3M15 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M17.5 4.5v5M5 16a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0",
    train:    "M5 17V6h14v11M5 10h14M8 17l-2 3M16 17l2 3M3 20h18M8 13h2M14 13h2",
    plane:    "M2 13l20-6-4 7-5 1-3 5-2-4-6-3z",
    boat:     "M3 15h18l-3 4H6zM12 15V5l6 6-6 1M9 19v2M15 19v2M4 19l-2 3",

    // --- road furniture ---
    cone:     "M12 5l5 13H7zM9 13h6M4 18h16",
    lights:   "M9 3h6v15H9zM12 6.5v.01M12 10.5v.01M12 14.5v.01M12 18v3",
    roundabt: "M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M12 2v4M12 18v4M2 12h4M18 12h4M12 6a6 6 0 0 1 6 6M17 10.5l1.2 1.6 1.6-1",
    signpost: "M12 21V5M12 7h8l-2 2 2 2h-8M12 12H4l2 2-2 2h8",
    roadsign: "M12 3l9 9-9 9-9-9zM9 14c1-3 2-4 3-4s2 1 3 4M10 10v.01M14 10v.01",
    billboard:"M3 4h18v9H3zM12 13v7M8 20h8M6 7h8M6 10h5",
    lamppost: "M9 21h6M12 21V7M12 7h4a3 3 0 0 1 3 3M19 10h-4l2 3z",
    bench:    "M3 11h18M3 14h18M5 11v7M19 11v7M3 8h18",
    flag:     "M6 21V3M6 4h12l-3 4 3 4H6M6 21h4",
    roofbox:  "M3 16h18M4 16l2-5h12l2 5M4 16v2h2v-2M18 16v2h2v-2M7 11V9h10v2M8 9V7h8v2",
    postbox:  "M7 21V9a5 5 0 0 1 10 0v12zM8 12h8M9 16h6M7 21h10",
    mailbox:  "M11 21V12M4 12h12a4 4 0 0 0 0-8H4zM4 4v8M16 7h3M18 5l2 2-2 2",
    shrine:   "M12 21V9M9 9h6l-3-5zM8 21h8M10 12h4M12 2v2",
    pylon:    "M12 21V3M4 21l8-18 8 18M6 15h12M8 10h8M3 7h4M17 7h4M5 7l7-4 7 4",

    // --- buildings ---
    bridge:   "M2 15h20M4 15V9M20 15V9M4 9c4-4 12-4 16 0M8 15v-4M12 15v-5M16 15v-4",
    tunnel:   "M3 20V11a9 9 0 0 1 18 0v9M8 20v-7a4 4 0 0 1 8 0v7M3 20h18",
    church:   "M6 21V10l6-5 6 5v11M10 21v-6h4v6M12 5V2M10 3h4M9 12h2M13 12h2",
    castle:   "M4 21V8h3V5h3v3h4V5h3v3h3v13M4 11h16M10 21v-6h4v6M7 14h1M16 14h1",
    watertwr: "M8 21l1-9h6l1 9M7 12h10l-2-5H9zM9 21h6M11 7V4M13 7V4M10 3h4",
    greenhse: "M3 20V10l9-5 9 5v10zM3 20h18M12 5v15M7 12v8M17 12v8M3 14h18",
    barn:     "M3 21V10l9-6 9 6v11zM3 21h18M9 21v-7h6v7M12 14v7M6 11h12",
    thatch:   "M3 12c2-6 6-9 9-9s7 3 9 9zM5 12v9h14v-9M10 21v-6h4v6M3 12h18",
    fuel:     "M4 21V5h10v16M4 21h12M6 8h6M14 9h3v8a1.5 1.5 0 0 0 3 0V11l-2-3M4 5h10",
    chimney:  "M4 21V12l8-6 8 6v9M4 21h16M16 8V4h3v6M9 21v-5h4v5",

    // --- land and water ---
    river:    "M2 9c4-3 6 3 10 0s6 3 10 0M2 15c4-3 6 3 10 0s6 3 10 0",
    lake:     "M3 12c2-3 6-4 9-3s4 2 6 1 3 1 3 3-4 6-9 6-10-4-9-7zM7 14h3M12 16h4",
    hill:     "M2 19h20M2 19c3-7 6-10 8-10s5 3 8 10M9 8V5M9 5l2 1-2 1M15 11V8M15 8l2 1-2 1",
    lonetree: "M12 21v-7M12 14a5 5 0 1 0 0-10 5 5 0 1 0 0 10M4 21h16M9 17h6",
    orchard:  "M5 20v-8M5 12a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 1 0 0 5.2M12 20v-8M12 12a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 1 0 0 5.2M19 20v-8M19 12a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 1 0 0 5.2M2 20h20",
    vineyard: "M3 21h18M6 21V8M12 21V8M18 21V8M4 12h16M7 14a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0M13 14a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0M8.4 16.5v1.5M14.4 16.5v1.5",
    hedgerow: "M2 20h20M3 20v-7c0-4 4-6 9-6s9 2 9 6v7M7 11v9M12 8v12M17 11v9",
    hay:      "M3 19a4 4 0 1 0 8 0 4 4 0 1 0-8 0M13 19a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 17h4M15 17h4M2 23h20",
    scarecrow:"M12 21V8M6 11h12M12 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6M8 21l4-5 4 5M10 4h4M6 11l-1 3M18 11l1 3",
    solar:    "M3 16h18l-2-7H5zM7 9l-1 7M12 9v7M17 9l1 7M3 12.5h18M12 21v-5M8 21h8",
    turbine:  "M12 21V11M12 11l-1-8 2 .3zM12 11l7 4-1.3 1.5zM12 11l-6 5-1.3-1.5zM9 21h6",
    windmill: "M12 21V9M7 21V13l5-4 5 4v8M4 4l16 10M20 4L4 14M9 21h6",
    crossing: "M4 20L20 6M4 6l16 14M12 2v4M6 13h12M9 20h6",
    gate:     "M3 20V8h18v12M3 11h18M3 17h18M3 8l18 9M21 8L3 17",
    fence:    "M2 20h20M5 20V9l2-2 2 2v11M13 20V9l2-2 2 2v11M3 13h18",

    // --- animals and weather ---
    cows:     "M5 17V9h11v8M16 12h3v5M5 17v3M15 17v3M7 9L6 6M14 9l1-3M8 13v.01M12 13v.01",
    sheep:    "M6 16a4 4 0 1 1 0-6 3 3 0 0 1 5-2 3 3 0 0 1 5 2 4 4 0 1 1 0 6zM8 16v4M15 16v4M17 11h2M18 10v2",
    horse:    "M6 19v-4h8v4M7 15v4M13 15v4M14 15l1-5 4-2M19 8l2 1-2 2M15 10l-1-3M6 15l-3-3M15 11l-1 2",
    dog:      "M4 18v-4a2 2 0 0 1 2-2h7l2-2v3l3 1v4M4 14L3 9l3 2M6 18v2M10 18v2M13 18v2M17 18v2M15 13v.01",
    deer:     "M6 20v-5h8v5M7 15v5M13 15v5M14 15l2-6 3-1M16 9l-1-4 2 2M19 8l-1-4 2 2M6 15c0-2 1-4 3-4",
    birds:    "M2 17h20M4 13c1-1.5 2-1.5 3 0M9 11c1-1.5 2-1.5 3 0M15 12c1-1.5 2-1.5 3 0M5.5 13v4M10.5 11v6M16.5 12v5",
    heron:    "M6 13a4 3 0 0 0 8 0 4 3 0 0 0-8 0M14 12l1-5 3-1M18 6l3 1-3 1M8 16v5M11 16v5M7 16l1-1M12 16l-1-1",
    stork:    "M12 21v-9M7 12h10M7 12c0-2 2-4 5-4s5 2 5 4M9 9l1-2M12 8l1-3M15 9l1-2M5 21h14",
    balloon:  "M12 15a6 7 0 1 0 0-13 6 7 0 1 0 0 13M9 15h6l-1 5h-4zM12 2v13M8 4c1 5 1 8 1 11M16 4c-1 5-1 8-1 11",
    rainbow:  "M3 20a9 9 0 0 1 18 0M6 20a6 6 0 0 1 12 0M9 20a3 3 0 0 1 6 0",

    // region-only sights
    phonebox:  "M7 21V5h10v16M5 21h14M9 8h6v6H9M9 17h6M7 5h10l-1-2H8M10 10v2",
    drystone:  "M2 20h20M3 20v-9h18v9M3 15.5h18M8 11v4.5M14 11v4.5M6 15.5V20M11 15.5V20M17 15.5V20",
    canalboat: "M2 17h20l-2 3H4zM4 17v-4h12l2 4M7 13v-2h4v2M14 13l1-3M15 10V8M2 20h20",
    zebra:     "M4 21V7M4 7a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 1 0 0 3.2M8 9h14M9 21V11M13 21V11M17 21V11M21 21V11",
    busstop:   "M9 21V4M9 4h9v5H9M5 21h10M12 13h8v8h-8zM12 13l1.5-2.5h5L20 13M14 17h4",
    pubsign:   "M5 21V3M5 4h5M10 4v3M7 7h8v8H7zM11 7V4M9 10h4M9 12h4M3 21h6",
    tram:      "M5 18V6h14v12M5 11h14M5 18h14M8 18l-2 3M16 18l2 3M12 6V3M8 3h8M8 14h2M14 14h2",
    oniondome: "M12 2c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7M8 12v9h8v-9M5 21h14M11 16h2v5h-2M10 9h4",
    shutters:  "M7 4h10v14H7zM12 4v14M4 4h3v14H4zM17 4h3v14h-3M5 7h1M5 10h1M5 13h1M18 7h1M18 10h1M18 13h1M3 18h18",
    sunflowers: "M12 21v-7M12 14a3 3 0 1 0 0-6 3 3 0 1 0 0 6M12 8V4M12 14v.01M9 9L6 6M15 9l3-3M8 11H4M16 11h4M9 13l-3 3M15 13l3 3M8 17h8",
    belltower: "M8 21V6h8v15M8 21h8M6 21h12M12 3L8 6h8zM10 10a2 2 0 0 0 4 0 2 2 0 0 0-4 0M12 12v2M10 17h4",
    tollbooth: "M4 20V9h7v11M4 12h7M2 20h20M13 14h9M13 14v-2M22 13v3M15 14v6M4 9l3.5-3L11 9",
    stopsign:  "M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7zM8 12h8M12 21v2M10 23h4",
    silo:      "M7 21V9a5 5 0 0 1 10 0v12M7 21h10M5 21h14M7 13h10M7 17h10M12 4V2",
    hydrant:   "M8 21v-9a4 4 0 0 1 8 0v9M6 21h12M6 14h2M16 14h2M9 8V6h6v2M11 6V4h2v2M10 12h4",
    flaghouse: "M4 21V11l8-5 8 5v10M4 21h16M10 21v-6h4v6M16 8V2M16 3h5l-2 2 2 2h-5",
    cornfield: "M4 21v-8M4 13c-2 0-3-2-3-4 2 0 3 2 3 4M4 13c2 0 3-2 3-4-2 0-3 2-3 4M12 21v-9M12 12c-2 0-3-2-3-4 2 0 3 2 3 4M12 12c2 0 3-2 3-4-2 0-3 2-3 4M20 21v-8M20 13c-2 0-3-2-3-4 2 0 3 2 3 4M20 13c2 0 3-2 3-4-2 0-3 2-3 4M2 21h20",
    stile:      "M4 20V8M20 20V8M4 11h16M4 16h16M8 20v-6M12 14h5M12 14v6M8 14h4M2 20h20",
    cattlegrid: "M3 8v8M21 8v8M3 8h18M3 16h18M7 8v8M11 8v8M15 8v8M19 8v8M1 12h2M21 12h2",
    cobbles:    "M2 20h20M3 20c0-1 .9-1.8 2-1.8s2 .8 2 1.8M8 20c0-1 .9-1.8 2-1.8s2 .8 2 1.8M13 20c0-1 .9-1.8 2-1.8s2 .8 2 1.8M18 20c0-1 .9-1.8 2-1.8s2 .8 2 1.8M5 16.2c0-1 .9-1.8 2-1.8s2 .8 2 1.8M11 16.2c0-1 .9-1.8 2-1.8s2 .8 2 1.8M16 16.2c0-1 .9-1.8 2-1.8s2 .8 2 1.8M8 12.4c0-1 .9-1.8 2-1.8s2 .8 2 1.8M14 12.4c0-1 .9-1.8 2-1.8s2 .8 2 1.8",
    balcony:    "M7 3h10v8H7zM12 3v8M5 11h14M6 14h12v5H6zM9 14v5M12 14v5M15 14v5M4 19h16M8 13a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0M13.5 13a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0",
    fountain:   "M4 21h16M6 21v-5h12v5M8 16v-3h8v3M11 13V7M9 7h6M12 7V4M10 4h4M8 10c0-2 1-3 1-3M16 10c0-2-1-3-1-3",
    diner:      "M3 21V10h18v11M3 21h18M2 10l3-5h14l3 5M7 14h4v7H7zM14 14h4v4h-4M12 5V2",
    porch:      "M3 21V11l9-6 9 6v10M3 21h18M3 14h18M7 14v7M12 14v7M17 14v7M9 17h6v4H9z",
  };

  const api = { ICONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.SpotIcons = api;
})(typeof window !== "undefined" ? window : globalThis);
