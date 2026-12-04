/* What there is to spot, by how hard it is and where it works.

   Rules this list follows, and the tests check:
     - No brands, no logos, no named places. Generic sights only.
     - Nothing that needs reading. A five-year-old has to recognise it from a picture.
     - Nothing that encourages a child to want the car to stop, or to lean out, or
       to look for anything to do with a crash, the police stopping someone, or an
       ambulance in use. A spotting game should not teach a child to hope for those.
     - regions: "uk", "eu", "us". Most sights work everywhere; a few do not.
       A yellow school bus is not a sight in Poland and a red postbox is not one in Spain. */
(function (root) {
  "use strict";
  const ALL = ["uk", "eu", "us"];
  const I = (k, name, rarity, regions, cat) =>
    ({ k, name, rarity, regions: regions || ALL, cat });

  const ITEMS = [
    // ---- common: you will almost certainly see these ----
    I("redcar",    "A red car",              "common", null, "veh"),
    I("lorry",     "A lorry",            "common", null, "veh"),
    I("bridge",    "A bridge", "common", null, "build"),
    I("dog",       "A dog",  "common", null, "wild"),
    I("bike",      "A bicycle",              "common", null, "veh"),
    I("cone",      "A cone",         "common", null, "road"),
    I("lights",    "Traffic lights",         "common", null, "road"),
    I("fuel",      "A petrol station",       "common", null, "build"),
    I("church",    "A church",         "common", null, "build"),
    I("cows",      "Cows",        "common", null, "wild"),
    I("bus",       "A bus",                  "common", null, "veh"),
    I("van",       "A van",            "common", null, "veh"),
    I("roundabt",  "A roundabout",           "common", null, "road"),
    I("river",     "A river or stream",      "common", null, "land"),
    I("trailer",   "A trailer","common", null, "veh"),
    I("flag",      "A flag",       "common", null, "road"),
    I("bench",     "A bench",    "common", null, "road"),
    I("yellowcar", "A yellow car",           "common", null, "veh"),
    I("roofbox",   "A roof box", "common", null, "road"),
    I("lonetree",  "A lone tree", "common", null, "land"),
    I("gate",      "A gate",            "common", null, "land"),
    I("chimney",   "A chimney",              "common", null, "build"),
    I("lamppost",  "A lamp post",            "common", null, "road"),
    I("fence",     "A fence",         "common", null, "land"),

    // Region-only sights. Without enough of these a European card and a British card are
    // nearly the same card, and the promise made on the listing would not be true.
    I("phonebox",     "A red phone box",         "uncommon", ["uk"], "road"),
    I("drystone",     "A dry stone wall",        "common", ["uk"], "land"),
    I("canalboat",    "A canal boat",            "rare", ["uk"], "veh"),
    I("zebra",        "A zebra crossing",        "common", ["uk"], "road"),
    I("busstop",      "A bus stop",              "common", ["uk"], "road"),
    I("pubsign",      "A hanging pub sign",      "uncommon", ["uk"], "road"),
    I("tram",         "A tram",                  "uncommon", ["eu"], "veh"),
    I("oniondome",    "An onion dome",           "rare", ["eu"], "build"),
    I("shutters",     "Window shutters",         "common", ["eu"], "build"),
    I("sunflowers",   "A sunflower field",       "uncommon", ["eu"], "land"),
    I("belltower",    "A bell tower",            "common", ["eu"], "build"),
    I("tollbooth",    "A toll booth",            "uncommon", ["eu"], "road"),
    I("stopsign",     "A stop sign",             "common", ["us"], "road"),
    I("silo",         "A grain silo",            "uncommon", ["us"], "build"),
    I("hydrant",      "A fire hydrant",          "common", ["us"], "road"),
    I("flaghouse",    "A flag on a house",       "uncommon", ["us"], "build"),
    I("cornfield",    "A corn field",            "common", ["us"], "land"),

    I("stile",         "A stile",                  "common", ["uk"], "land"),
    I("cattlegrid",    "A cattle grid",            "common", ["uk"], "road"),
    I("cobbles",       "A cobbled street",         "common", ["eu"], "road"),
    I("balcony",       "A flower balcony",         "common", ["eu"], "build"),
    I("fountain",      "A village fountain",       "common", ["eu"], "road"),
    I("diner",         "A roadside diner",         "common", ["us"], "build"),
    I("porch",         "A wooden porch",           "common", ["us"], "build"),
    I("postbox",   "A red postbox",          "common", ["uk"], "road"),
    I("mailbox",   "A mailbox",    "common", ["us"], "road"),
    I("shrine",    "A roadside shrine",      "common", ["eu"], "road"),

    // ---- uncommon: likely, but you have to watch ----
    I("tractor",   "A tractor",              "uncommon", null, "veh"),
    I("horse",     "A horse",                "uncommon", null, "wild"),
    I("turbine",   "A wind turbine",         "uncommon", null, "land"),
    I("sheep",     "Sheep",                  "uncommon", null, "wild"),
    I("tunnel",    "A tunnel",               "uncommon", null, "build"),
    I("lake",      "A lake",                 "uncommon", null, "land"),
    I("camper",    "A camper van",           "uncommon", null, "veh"),
    I("boat",      "A boat",    "uncommon", null, "veh"),
    I("solar",     "Solar panels",           "uncommon", null, "land"),
    I("hay",       "Hay bales",        "uncommon", null, "land"),
    I("crossing",  "A railway crossing",     "uncommon", null, "land"),
    I("train",     "A train",                "uncommon", null, "veh"),
    I("watertwr",  "A water tower",          "uncommon", null, "build"),
    I("scarecrow", "A scarecrow",            "uncommon", null, "land"),
    I("orchard",   "An orchard",             "uncommon", null, "land"),
    I("digger",    "A digger",               "uncommon", null, "veh"),
    I("cement",    "A cement mixer",   "uncommon", null, "veh"),
    I("caravan",   "A caravan",              "uncommon", null, "veh"),
    I("bikerack",  "Bikes on a car", "uncommon", null, "veh"),
    I("hill",      "A wooded hill","uncommon", null, "land"),
    I("pylon",     "A pylon",   "uncommon", null, "road"),
    I("greenhse",  "A greenhouse",           "uncommon", null, "build"),
    I("signpost",  "A signpost", "uncommon", null, "road"),
    I("roadsign",  "An animal sign", "uncommon", null, "road"),
    I("birds",     "Birds on a wire", "uncommon", null, "wild"),
    I("windmill",  "A windmill",        "uncommon", ["uk", "eu"], "land"),
    I("vineyard",  "A vineyard",             "uncommon", ["eu"], "land"),
    I("hedgerow",  "A tall hedge", "uncommon", ["uk", "eu"], "land"),
    I("pickup",    "A pickup truck",         "uncommon", ["us"], "veh"),
    I("billboard", "A billboard",        "uncommon", ["us"], "road"),
    I("barn",      "A red barn",             "uncommon", ["us"], "build"),
    I("dblbus",    "A double-decker",    "uncommon", ["uk"], "veh"),

    // ---- rare: the one worth shouting about ----
    I("balloon",   "A hot air balloon",      "rare", null, "wild"),
    I("plane",     "A plane", "rare", null, "veh"),
    I("deer",      "A deer",                 "rare", null, "wild"),
    I("castle",    "A castle",     "rare", null, "build"),
    I("rainbow",   "A rainbow",              "rare", null, "wild"),
    I("transport", "A car transporter",  "rare", null, "veh"),
    I("horsebox",  "A horse box",            "rare", null, "veh"),
    I("tractorlog","A log tractor",  "rare", null, "veh"),
    I("heron",     "A big water bird", "rare", null, "wild"),
    I("stork",     "A stork's nest", "rare", ["eu"], "wild"),
    I("schoolbus", "A school bus",    "rare", ["us"], "veh"),
    I("thatch",    "A straw roof", "rare", ["uk", "eu"], "build")
  ];

  const api = { ITEMS, ALL };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.SpotItems = api;
})(typeof window !== "undefined" ? window : globalThis);
