// The Unterer Rheinweg's passage through the Mittlere Brücke's Kleinbasel end, whose walls the
// bridge model has but which swissALTI3D fills up to the deck, with the bank beside it. The
// viewer puts their own ground in its place (src/main.js): the passage's floor straight between
// its ends, level across its width and on to the bank's edge, from there falling to the Rhine.
// tools/map.mjs draws its road along it.
export const PASSAGE = {
  ends: [
    [47.560971, 7.590461],
    [47.560367, 7.591119],
  ], // WGS84, of its middle
  width: 8, // meters
  // The bank's edge on the Rhine side (WGS84), from north to south.
  bank: [
    [47.560952, 7.590429],
    [47.560822, 7.590497],
    [47.560703, 7.590576],
    [47.560484, 7.590857],
    [47.560276, 7.591149],
  ],
  water: 15, // meters from the middle to the Rhine's edge (swissALTI3D), where the bank ends
  reach: 20, // meters from the middle towards the Rhine that the ground spans, into the water
  blend: 5, // meters from its ends and its edge in the water over which it meets the terrain
  // Above it, the bridge's sidewalks at its end (WGS84, from the street onto the bridge): there
  // the pedestrians walk only these and the passage (tools/walks.mjs), from STREET meters beside
  // it on the street's side to reach on the Rhine's.
  sidewalks: [
    [
      [47.5608, 7.590857],
      [47.560636, 7.590548],
    ],
    [
      [47.560699, 7.591005],
      [47.560533, 7.590648],
    ],
  ],
  street: 16,
};
