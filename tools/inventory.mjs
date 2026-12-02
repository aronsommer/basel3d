// Checks INVENTORY.md against the numbers in src/catalog.js: each in "Every number" and in the lists
// above it, and nothing there that is not one; and that each is in one of the showroom's zones
// (src/sections.js). `npm run inventory`.
import { readFileSync } from "node:fs";

globalThis.localStorage = { getItem: () => null }; // read on loading
// A document whose every part takes any call and gives itself, for the canvases drawn on loading.
const anything = new Proxy(() => {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : anything),
  apply: () => anything,
  construct: () => anything,
});
globalThis.document = anything;
const { CATALOG } = await import("../src/catalog.js");
const { ZONES } = await import("../src/sections.js");

const all = Object.keys(CATALOG);
// The numbers at the start of the table rows in this part of INVENTORY.md: one, a list of them
// (L03, L04) or a range (A01–A79).
const numbersIn = (part) =>
  new Set(
    [...part.matchAll(/^\| ([A-Z]\d+[^|]*?) +\|/gm)].flatMap(([, cell]) =>
      cell.split(", ").flatMap((one) => {
        const [from, to = from] = one.split("–");
        const [letter, first, last] = [from[0], +from.slice(1), +to.slice(1)];
        return Array.from(
          { length: last - first + 1 },
          (_, k) => `${letter}${String(first + k).padStart(from.length - 1, "0")}`,
        );
      }),
    ),
  );
const [lists, numbers] = readFileSync(new URL("../INVENTORY.md", import.meta.url), "utf8").split(
  "## Every number",
);
const [listed, numbered] = [numbersIn(lists), numbersIn(numbers)];
const inZones = (n) => ZONES.filter(([, own]) => own.test(n)).length;
const problems = [
  ...all
    .filter((n) => inZones(n) !== 1)
    .map((n) => `${n}: in ${inZones(n)} of the showroom's zones (src/sections.js)`),
  ...all.filter((n) => !numbered.has(n)).map((n) => `${n}: not in Every number`),
  ...[...numbered]
    .filter((n) => !all.includes(n))
    .map((n) => `${n}: in Every number, not a number`),
  ...all.filter((n) => !listed.has(n)).map((n) => `${n}: in no list above`),
  ...[...listed].filter((n) => !all.includes(n)).map((n) => `${n}: listed, not a number`),
];
if (problems.length) {
  console.error(`INVENTORY.md differs from the catalog:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`INVENTORY.md matches the catalog's ${all.length} numbers.`);
