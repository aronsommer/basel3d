// Where an exhibit stands in the showroom (src/showroom.js), by its number: zones, each its title and
// sections, each [title, its numbers, those first in it, in one row].
// Every number is in one (tools/inventory.mjs).
export const ZONES = [
  [
    "Land",
    [
      ["Landmarks", /^L\d/],
      ["Scenes", /^S\d/],
      ["People", /^P[13]\b/],
      ["Vehicles", /^V([1-7]|18|20)\b/],
      ["Cars and lorries", /^T1-[1-6]$/],
      ["Buses", /^(T1-7$|T6\b)/],
      ["Trams", /^T2\b/],
      ["Trains", /^T3\b/],
    ],
  ],
  [
    "Animals",
    [
      ["Animals", /^A1-(?!(1[789]|2[567])$)/],
      ["Creatures", /^(A5|V9|V19)\b/],
    ],
  ],
  [
    "Water",
    [
      ["Boats", /^V1[567]\b/],
      ["On the Rhine", /^(T4|T5|P2|A2|A3)\b/],
      ["Water birds", /^A1-(1[789]|2[567])$/],
    ],
  ],
  [
    "Air",
    [
      ["Helicopters and drone", /^V(8|10|14)\b/, ["V10-1", "V10-2", "V8"]],
      ["Aircraft", /^V1[123]\b/, ["V11", "V12"]],
      ["Birds", /^A4\b/],
    ],
  ],
];
