// Downloads swissBUILDINGS3D 3.0 (CityGML, newest per map sheet) for the area into data/
// and converts it into public/basel.glb, each building colored as in tools/colors.json (see
// COLORS).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { weld, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { E_MIN, E_MAX, N_MIN, N_MAX, CHUNK, DATA, PUBLIC, toX, toZ } from "./area.mjs";
import { heightAt } from "./heights.mjs";
import { newestTiles, download, WMTS_E, WMTS_N, TILE, photoFile } from "./swisstopo.mjs";

const SRC = join(DATA, "swissbuildings3d");

// A growing typed array.
class List {
  constructor(Type) {
    this.data = new Type(1 << 16);
    this.length = 0;
  }
  push(value) {
    if (this.length === this.data.length) {
      const next = new this.data.constructor(this.length * 2);
      next.set(this.data);
      this.data = next;
    }
    this.data[this.length++] = value;
  }
}

// No normals: the viewer shades flat per pixel, so vertices can be shared across faces.
// _BUILDING is each vertex's building number (0, 1, …), to tell buildings apart; COLOR_0 its
// building's roof or wall color (a wall's alpha its facade style); _WALL on walls its wall's
// bottom and top and its building's foot, for the stories (src/facade.js).
const chunks = new Map(); // "cx,cz" -> { roof, wall: { position, building, range: List } }
const seen = new Set();
const stats = { buildings: 0, beyond: 0, roof: 0, wall: 0, dupes: 0, other: {} };
// The building being read: roof, wall: [x, y, z, …]; spots: [e, n, …] on its roof, about 2 m
// apart; area of its roof, flat: of which slopes less than 14°.
let building = null;
// Per building number: { spots, flat (share of its roof), height, size, e, n, box: [x0, z0, x1,
// z1] in the scene, roof: its triangles, wall: those of its walls or null without, key: its
// chunk }.
const info = [];

function addTriangle(kind, v) {
  for (let i = 0; i < 9; i += 3) building[kind].push(toX(v[i]), v[i + 2], toZ(v[i + 1]));
  stats[kind]++;
  if (kind !== "roof") return;
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = v;
  const [ux, uy, uz, wx, wy, wz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
  const [nx, ny, nz] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
  const area = Math.hypot(nx, ny, nz) / 2;
  building.area += area;
  if (Math.abs(nz) / 2 > 0.97 * area) building.flat += area;
  const steps = Math.ceil(Math.max(Math.hypot(ux, uy), Math.hypot(wx, wy)) / 2);
  for (let i = 0; i <= steps; i++)
    for (let j = 0; i + j <= steps; j++)
      building.spots.push(ax + (ux * i + wx * j) / steps, ay + (uy * i + wy * j) / steps);
}

// Roofs without walls (a canopy, a dome), kept until all are read: one over another building's
// roof becomes part of that building, so both are one object in the viewer.
const loose = []; // { number, building, key }

// Adds the building b under this number to the chunk `key`; foot: the lowest terrain under it.
function place(key, number, b, foot) {
  let c = chunks.get(key);
  if (!c) {
    const lists = () => ({
      position: new List(Float32Array),
      building: new List(Uint16Array),
      range: new List(Uint16Array),
    });
    chunks.set(key, (c = { roof: lists(), wall: lists() }));
  }
  for (const kind of ["roof", "wall"]) {
    for (const value of b[kind]) c[kind].position.push(value);
    for (let i = 0; i < b[kind].length; i += 3) c[kind].building.push(number);
  }
  for (const value of wallRanges(b.wall, foot)) c.wall.range.push(value);
}

// The number of the building with walls that, seen from above, has its roof over or under the
// middle of the building with this number, or its walls to the east, west, north and south of
// it (a courtyard); -1 if none.
function hostOf(number) {
  const [x, z] = [toX(info[number].e), toZ(info[number].n)];
  for (let host = 0; host < info.length; host++) {
    const { box, roof, wall } = info[host];
    if (!wall || x < box[0] || x > box[2] || z < box[1] || z > box[3]) continue;
    for (let i = 0; i < roof.length; i += 9) {
      const [ax, az, bx, bz] = [roof[i], roof[i + 2], roof[i + 3], roof[i + 5]];
      const [cx, cz] = [roof[i + 6], roof[i + 8]];
      const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (!d) continue;
      const s = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d;
      const t = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
      if (s >= 0 && t >= 0 && s + t <= 1) return host;
    }
    const sides = new Set();
    for (let i = 0; i < wall.length; i += 9)
      for (const k of [0, 3, 6]) {
        const [ax, az] = [wall[i + k], wall[i + k + 2]];
        const [bx, bz] = [wall[i + ((k + 3) % 9)], wall[i + ((k + 5) % 9)]];
        if (az > z !== bz > z) sides.add(ax + ((z - az) / (bz - az)) * (bx - ax) > x ? "e" : "w");
        if (ax > x !== bx > x) sides.add(az + ((x - ax) / (bx - ax)) * (bz - az) > z ? "s" : "n");
      }
    if (sides.size === 4) return host;
  }
  return -1;
}

// Adds the building read into the chunk of its middle, so it stays in one mesh; one without
// walls waits in loose.
function addBuilding() {
  const b = building;
  if (b?.beyond) stats.beyond++;
  else if (b) for (const v of missingRoofs(b)) addTriangle("roof", v);
  building = null;
  if (!b || b.beyond || !(b.roof.length || b.wall.length)) return;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const list of [b.roof, b.wall])
    for (let i = 0; i < list.length; i += 3) {
      x0 = Math.min(x0, list[i]);
      x1 = Math.max(x1, list[i]);
      z0 = Math.min(z0, list[i + 2]);
      z1 = Math.max(z1, list[i + 2]);
    }
  const key = `${Math.floor((x0 + x1) / 2 / CHUNK)},${Math.floor((z0 + z1) / 2 / CHUNK)}`;
  const number = stats.buildings++;
  if (number > 0xffff) throw new Error("Too many buildings for 16-bit numbers");
  let [y0, y1] = [Infinity, -Infinity];
  for (const list of [b.roof, b.wall])
    for (let i = 1; i < list.length; i += 3)
      [y0, y1] = [Math.min(y0, list[i]), Math.max(y1, list[i])];
  info[number] = {
    id: b.id,
    spots: b.spots,
    flat: b.area ? b.flat / b.area : 1,
    height: y1 - y0,
    size: [x1 - x0, z1 - z0],
    e: (x0 + x1) / 2 + (E_MIN + E_MAX) / 2,
    n: (N_MIN + N_MAX) / 2 - (z0 + z1) / 2,
    box: [x0, z0, x1, z1],
    roof: b.roof,
    wall: b.wall.length ? b.wall : null,
    key,
  };
  if (b.wall.length) place(key, number, b, ground(b.wall));
  else loose.push({ number, building: b, key });
}

// Buildings whose RoofSurfaces miss parts their lod2Solid has (swissBUILDINGS3D gml:id).
const FIX = new Set([
  "ID_102DE3C6-0A90-4C34-ADF8-CD0B292C690F", // Klingentalkirche, its east end
  "ID_8E6A6292-1206-44F6-80A7-EF8EFFA01DD1", // LV95 2612556, 1268752
  "ID_4620D3C0-E2C7-41A8-9ACF-209F87839DD6", // LV95 2611637, 1267011
  "ID_38F556E0-5CBD-4896-9CC9-1FC4A9742FD4", // LV95 2609570, 1267229
  "ID_79CF438C-1481-4C35-986F-D2AAF92D8486", // LV95 2611615, 1267835
  "ID_B3DBA783-9330-460A-9076-3305402D17C7", // LV95 2611490, 1266810
  "ID_111FA989-E913-44F9-967C-22C7E265FA65", // LV95 2610500, 1266790
  "ID_375CB48C-B1B3-439A-B129-CE6C63D6D0C8", // LV95 2612135, 1266811
]);

// The upward triangles of the building b's solid (LV95) with their middle above its lowest roof,
// unless their middle and corners all lie on or under one of its roof triangles.
function missingRoofs(b) {
  const r = b.roof;
  let low = Infinity;
  for (let i = 1; i < r.length; i += 3) low = Math.min(low, r[i]);
  const covered = ([x, y, z]) => {
    for (let i = 0; i < r.length; i += 9) {
      const [ax, az, bx, bz, cx, cz] = [r[i], r[i + 2], r[i + 3], r[i + 5], r[i + 6], r[i + 8]];
      const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (!d) continue;
      const s = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d;
      const t = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
      if (s < -1e-3 || t < -1e-3 || s + t > 1 + 1e-3) continue;
      if (r[i + 1] + s * (r[i + 4] - r[i + 1]) + t * (r[i + 7] - r[i + 1]) > y - 0.3) return true;
    }
    return false;
  };
  return b.solid.filter((v) => {
    const [ux, uy, uz, wx, wy, wz] = [3, 4, 5, 6, 7, 8].map((i) => v[i] - v[i % 3]);
    const [nx, ny, nz] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    if (nz < 0.17 * Math.hypot(nx, ny, nz)) return false;
    const middle = [0, 1, 2].map((k) => (v[k] + v[k + 3] + v[k + 6]) / 3);
    const scene = ([e, n, h]) => [toX(e), h, toZ(n)];
    if (middle[2] <= low) return false;
    // Points about 1 m apart over it, moved a tenth towards the middle, off the edges it shares.
    const steps = Math.ceil(Math.max(Math.hypot(ux, uy), Math.hypot(wx, wy)));
    for (let i = 0; i <= steps; i++)
      for (let j = 0; i + j <= steps; j++) {
        const p = [0, 1, 2].map((k) => {
          const c = v[k] + ((v[k + 3] - v[k]) * i + (v[k + 6] - v[k]) * j) / steps;
          return c + (middle[k] - c) / 10;
        });
        if (!covered(scene(p))) return true;
      }
    return false;
  });
}

// The lowest terrain under the corners of the walls w: swissBUILDINGS3D lets them reach about
// 3 m below it.
function ground(w) {
  let low = Infinity;
  for (let i = 0; i < w.length; i += 3) low = Math.min(low, heightAt(w[i], w[i + 2]));
  return low;
}

// Per wall vertex the heights of its wall's bottom (raised to the foot, at most to its top) and
// top and of its building's foot (y0), in whole meters + 100 (so neighboring walls mostly agree
// and their vertices stay shared), and a 0 (vertex attributes align to 4 bytes). A wall: the triangles facing the same way (to 1°) at the
// same distance (to 10 cm).
function wallRanges(w, y0) {
  const walls = new Map(); // key -> [bottom, top]
  const keys = [];
  for (let i = 0; i < w.length; i += 9) {
    const [ux, uy, uz] = [w[i + 3] - w[i], w[i + 4] - w[i + 1], w[i + 5] - w[i + 2]];
    const [vx, vy, vz] = [w[i + 6] - w[i], w[i + 7] - w[i + 1], w[i + 8] - w[i + 2]];
    const [nx, nz] = [uy * vz - uz * vy, ux * vy - uy * vx];
    const length = Math.hypot(nx, nz) || 1;
    const angle = Math.round((Math.atan2(nz, nx) * 180) / Math.PI);
    const key = `${angle},${Math.round(((w[i] * nx + w[i + 2] * nz) / length) * 10)}`;
    const range = walls.get(key) ?? [Infinity, -Infinity];
    for (let k = i + 1; k < i + 9; k += 3)
      [range[0], range[1]] = [Math.min(range[0], w[k]), Math.max(range[1], w[k])];
    walls.set(key, range);
    keys.push(key);
  }
  return keys.flatMap((key) => {
    const [low, top, foot] = [...walls.get(key), y0].map((y) => Math.round(y) + 100);
    const bottom = Math.min(Math.max(low, foot), top);
    return [bottom, top, foot, 0, bottom, top, foot, 0, bottom, top, foot, 0];
  });
}

async function readTile(file) {
  const unzip = spawn("unzip", ["-p", file]);
  let kind = null; // "roof" | "wall" | null (skip)
  for await (const line of createInterface({
    input: unzip.stdout,
    crlfDelay: Infinity,
  })) {
    const t = line.trimStart();
    if (t.startsWith("<gml:posList")) {
      if (!kind || !building) continue;
      const v = t
        .slice(t.indexOf(">") + 1, t.lastIndexOf("<"))
        .split(" ")
        .map(Number);
      // A building reaching off the area is left out whole, so none hangs over its edge.
      for (let i = 0; i < v.length; i += 3)
        if (v[i] < E_MIN || v[i] > E_MAX || v[i + 1] < N_MIN || v[i + 1] > N_MAX)
          building.beyond = true;
      if (building.beyond) continue;
      if (kind === "solid") building.solid.push(v);
      else addTriangle(kind, v);
    } else if (t.startsWith("<bldg:Building ")) {
      addBuilding();
      const id = t.match(/gml:id="([^"]+)"/)[1];
      if (seen.has(id))
        stats.dupes++; // already read from another tile
      else if (id === "ID_")
        continue; // broken data: pieces far apart, no gml:id
      else
        building = {
          id,
          roof: [],
          wall: [],
          solid: [],
          spots: [],
          area: 0,
          flat: 0,
          fix: FIX.has(id),
        };
      seen.add(id);
    } else if (t.startsWith("<bldg:lod2Solid")) kind = building?.fix ? "solid" : null;
    else if (t.startsWith("</bldg:lod2Solid")) kind = null;
    else if (t.startsWith("<bldg:RoofSurface")) kind = "roof";
    else if (t.startsWith("<bldg:WallSurface")) kind = "wall";
    else if (/^<bldg:\w+Surface /.test(t)) {
      kind = null;
      const tag = t.slice(1, t.indexOf(" "));
      stats.other[tag] = (stats.other[tag] ?? 0) + 1;
    } else if (/^<\/bldg:\w+Surface>/.test(t)) kind = null;
  }
  addBuilding();
}

// Every building's colors, a line per building in the order of basel.glb: [gml:id, wall color,
// facade (its walls' COLOR_0 alpha: style, flags and 3 seed bits), roof color], colors in sRGB.
// Read by gml:id and written anew; a building not in it yet gets its roof from the aerial photo and
// its walls from WALLS or HIGH. Transform in the Dev panel shows a building's gml:id.
const COLORS = new URL("colors.json", import.meta.url);

// Facade styles (src/facade.js), in the alpha of a wall's COLOR_0 with the flags and 3 seed bits.
const STYLE = { old: 0, modern: 1, office: 2, glass: 3 };
const SHOP = 8; // shop windows on the ground floor
const BALCONY = 16;

const ROOF = [158, 84, 69]; // sRGB, where the photo has nothing
const BRIGHT = 140; // roofs brighter than this (luminance, sRGB) are darkened to DARK
const DARK = 110;
// Walls: old-town tones (sandstone, ochre, salmon, pale green and blue, off-white), concrete and
// glass from 42 m.
const WALLS = [
  0xe9d8b4, 0xdcb98a, 0xe4b9a0, 0xc9d3b8, 0xbfcdd6, 0xf1ece0, 0xd8a48f, 0xe7d18e, 0xcdbfae,
];
const HIGH = [0xc9ced2, 0xb8c4cc, 0xd6d3cc];

// A new building's facade style with flags, after its size and roof.
function facadeStyle({ height, narrow, area, pitched }, seed) {
  const [a, b, c] = [(seed % 7) / 7, (seed % 11) / 11, (seed % 13) / 13];
  if (height > 42) return a < 0.5 ? STYLE.glass : STYLE.office;
  if (pitched || (narrow <= 17 && height <= 25 && area < 700))
    return STYLE.old | (b < 0.3 ? SHOP : 0);
  if ((area > 1100 || height > 27) && a < 0.45) return STYLE.office;
  return STYLE.modern | (b < 0.4 ? BALCONY : 0) | (c < 0.25 ? SHOP : 0);
}

// Each building's roof and wall color as linear RGBA bytes, for COLOR_0 (a wall's alpha: its
// facade style).
async function colors() {
  const count = info.length;
  const roof = new Uint8Array(count * 4);
  const wall = new Uint8Array(count * 4);
  const linear = (c) => {
    const v = c / 255;
    return Math.round(255 * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  };
  const put = (array, i, hex, alpha = 255) =>
    array.set([1, 3, 5].map((k) => linear(parseInt(hex.slice(k, k + 2), 16))).concat(alpha), i * 4);
  const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  const luma = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
  const gray = (color) => {
    const v = luma(color);
    return color.map((c, i) => Math.round(v * [0.75, 0.82, 0.86][i] + c * [0.25, 0.18, 0.14][i]));
  };
  const tone = (color) => {
    const v = luma(color);
    return v <= BRIGHT ? color : color.map((c) => Math.round((c * DARK) / v));
  };

  // The median per channel of the photo's pixels on a roof.
  const tiles = new Map(); // "col,row" -> raw RGB, or null if not downloaded
  const tile = async (col, row) => {
    const key = `${col},${row}`;
    if (!tiles.has(key)) {
      const file = photoFile(col, row);
      tiles.set(key, existsSync(file) ? await sharp(file).removeAlpha().raw().toBuffer() : null);
    }
    return tiles.get(key);
  };
  const photo = async (spots) => {
    const histograms = [0, 1, 2].map(() => new Uint32Array(256));
    let seen = 0;
    for (let i = 0; i < spots.length; i += 2) {
      const [x, y] = [Math.floor(spots[i] - WMTS_E), Math.floor(WMTS_N - spots[i + 1])];
      const data = await tile(Math.floor(x / TILE), Math.floor(y / TILE));
      if (!data) continue;
      const p = ((y % TILE) * TILE + (x % TILE)) * 3;
      for (let c = 0; c < 3; c++) histograms[c][data[p + c]]++;
      seen++;
    }
    if (!seen) return ROOF;
    return histograms.map((h) => {
      let c = 0;
      for (let sum = h[0]; sum * 2 < seen;) sum += h[++c];
      return c;
    });
  };

  const known = new Map(JSON.parse(readFileSync(COLORS, "utf8")).map(([id, ...c]) => [id, c]));
  const lines = [];
  for (let number = 0; number < count; number++) {
    const { id, spots, flat, height, size } = info[number];
    let line = known.get(id);
    if (!line) {
      const seed = Math.imul(number + 1, 2654435761) >>> 0;
      const pitched = flat < 0.5;
      const style = facadeStyle(
        { height, narrow: Math.min(...size), area: size[0] * size[1], pitched },
        seed,
      );
      const photoRoof = await photo(spots);
      const palette = height > 42 ? HIGH : WALLS;
      line = [
        `#${palette[seed % palette.length].toString(16).padStart(6, "0")}`,
        style | ((seed >>> 29) << 5),
        hex(tone(pitched ? photoRoof : gray(photoRoof))),
      ];
    }
    const [wallColor, facade, roofColor] = line;
    put(wall, number, wallColor, facade);
    put(roof, number, roofColor);
    lines.push(`  ${JSON.stringify([id, ...line]).replaceAll(",", ", ")}`);
  }
  const added = count - lines.filter((_, number) => known.has(info[number].id)).length;
  console.log(`${added} of ${count} buildings new in tools/colors.json`);
  writeFileSync(COLORS, `[\n${lines.join(",\n")}\n]\n`);
  return { roof, wall };
}

async function writeGlb() {
  const color = await colors();
  const doc = new Document();
  const buffer = doc.createBuffer();
  const materials = {
    roof: doc.createMaterial("roof"),
    wall: doc.createMaterial("wall"),
  };
  const scene = doc.createScene("Basel");
  for (const [key, c] of chunks) {
    const mesh = doc.createMesh(`chunk ${key}`);
    for (const kind of ["roof", "wall"]) {
      const { position, building, range } = c[kind];
      if (!position.length) continue;
      const accessor = (type, array) =>
        doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      const numbers = building.data.slice(0, building.length);
      const rgba = new Uint8Array(numbers.length * 4);
      numbers.forEach((n, i) => rgba.set(color[kind].subarray(n * 4, n * 4 + 4), i * 4));
      const primitive = doc
        .createPrimitive()
        .setAttribute("POSITION", accessor("VEC3", position.data.slice(0, position.length)))
        .setAttribute("_BUILDING", accessor("SCALAR", numbers))
        .setAttribute("COLOR_0", accessor("VEC4", rgba).setNormalized(true))
        .setMaterial(materials[kind]);
      if (range.length)
        primitive.setAttribute("_WALL", accessor("VEC4", range.data.slice(0, range.length)));
      mesh.addPrimitive(primitive);
    }
    scene.addChild(doc.createNode(`chunk ${key}`).setMesh(mesh));
  }
  await MeshoptEncoder.ready;
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: "high" }));
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  writeFileSync(join(PUBLIC, "basel.glb"), await io.writeBinary(doc));
}

mkdirSync(SRC, { recursive: true });
const tiles = await newestTiles("ch.swisstopo.swissbuildings3d_3_0", ".citygml.zip", SRC);
if (!tiles.size) throw new Error("No swissBUILDINGS3D tiles found");
// Fixed order (by map sheet), so the same input always gives a byte-identical basel.glb.
for (const sheet of [...tiles.keys()].sort()) {
  const { href } = tiles.get(sheet);
  const file = join(SRC, href.split("/").pop());
  if (!(await download(href, file))) throw new Error(`Download failed: ${href}`);
  console.time(file);
  await readTile(file);
  console.timeEnd(file);
}
let hosted = 0;
for (const { number, building: b, key } of loose) {
  const host = hostOf(number);
  if (host >= 0) hosted++;
  place(host < 0 ? key : info[host].key, host < 0 ? number : host, b, 0);
}
console.log(stats, `${hosted} of ${loose.length} roofs without walls joined the building there`);

await writeGlb();
console.log("done");
