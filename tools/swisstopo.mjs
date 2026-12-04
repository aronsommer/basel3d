// Download helpers for swisstopo's STAC catalog (data.geo.admin.ch).
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createInflateRaw } from "node:zlib";
import sharp from "sharp";
import { BBOX_WGS84, DATA, E_MIN, E_MAX, N_MIN, N_MAX } from "./area.mjs";

// SWISSIMAGE WMTS tiles in LV95, TILE px square, as tools/terrain.mjs downloads them into
// PHOTO_DIR: at zoom 25 for the converters, at zoom 27 for the aerial photo's textures.
const WMTS = "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/2056";
export const METERS_PER_PX = { 25: 1, 27: 0.25 }; // by zoom
export const WMTS_E = 2420000; // top-left corner of the WMTS tile matrix
export const WMTS_N = 1350000;
export const TILE = 256;
export const PHOTO_DIR = join(DATA, "swissimage");
export const photoFile = (col, row, zoom = 25) => join(PHOTO_DIR, `${zoom}_${col}_${row}.jpeg`);
// A part of the area: west e, north n, width w and height h in meters; at first all of it.
const AREA = { e: E_MIN, n: N_MAX, w: E_MAX - E_MIN, h: N_MAX - N_MIN };

// The tiles at a zoom covering a part of the area: [{ col, row, file, url }].
export function photoTiles(zoom = 25, { e, n, w, h } = AREA) {
  const span = TILE * METERS_PER_PX[zoom]; // meters per tile
  const tiles = [];
  for (let row = Math.floor((WMTS_N - n) / span); row * span < WMTS_N - (n - h); row++)
    for (let col = Math.floor((e - WMTS_E) / span); col * span < e + w - WMTS_E; col++)
      tiles.push({
        col,
        row,
        file: photoFile(col, row, zoom),
        url: `${WMTS}/${zoom}/${col}/${row}.jpeg`,
      });
  return tiles;
}

// The downloaded tiles at a zoom as one RGB mosaic of a part of the area, at the zoom's meters
// per pixel, north-west corner first; gray-green where there is no photo.
export async function photoMosaic(zoom = 25, part = AREA) {
  const m = METERS_PER_PX[zoom];
  const [w, h] = [part.w / m, part.h / m];
  const mosaic = Buffer.alloc(w * h * 3, Buffer.from([128, 132, 116]));
  for (const t of photoTiles(zoom, part)) {
    if (!existsSync(t.file)) continue;
    const data = await sharp(t.file).removeAlpha().raw().toBuffer();
    const dx = (WMTS_E - part.e) / m + t.col * TILE;
    const dy = (part.n - WMTS_N) / m + t.row * TILE;
    for (let y = Math.max(0, -dy); y < TILE && dy + y < h; y++) {
      const x0 = Math.max(0, -dx);
      const x1 = Math.min(TILE, w - dx);
      if (x1 > x0)
        data.copy(mosaic, ((dy + y) * w + dx + x0) * 3, (y * TILE + x0) * 3, (y * TILE + x1) * 3);
    }
  }
  return mosaic;
}

// Newest asset per tile: Map tile → { year, href }. Taken from the files already in dir, so the
// data stays fixed; only if there are none, from the catalog (item ids end in _<year>_<tile>).
// Delete dir to fetch the newest data again.
export async function newestTiles(collection, assetSuffix, dir) {
  const newest = new Map();
  const add = (year, tile, href) => {
    if (!(newest.get(tile)?.year >= year)) newest.set(tile, { year, href });
  };
  for (const name of existsSync(dir) ? readdirSync(dir) : []) {
    const match = name.endsWith(assetSuffix) && name.match(/_(\d{4})_(\d{4}-\d{2,4})_/);
    if (match) add(match[1], match[2], name);
  }
  if (newest.size) return newest;
  let url = `https://data.geo.admin.ch/api/stac/v1/collections/${collection}/items?bbox=${BBOX_WGS84}&limit=100`;
  while (url) {
    const page = await (await fetch(url)).json();
    for (const item of page.features) {
      const match = item.id.match(/_(\d{4})_(\d{4}-\d{2,4})$/);
      const asset = Object.values(item.assets).find((a) => a.href.endsWith(assetSuffix));
      if (match && asset) add(match[1], match[2], asset.href);
    }
    url = page.links.find((l) => l.rel === "next")?.href;
  }
  return newest;
}

// Downloads url to file unless it is already there; false if the server has no such file.
export async function download(url, file) {
  if (existsSync(file)) return true;
  const res = await fetch(url);
  if (!res.ok) return false;
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return true;
}

export async function forEachParallel(items, limit, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) await fn(items[next++]);
    }),
  );
}

// --- swissTLM3D: single layers out of the 3.6 GB shapefile zip, via HTTP range requests.
const TLM_DIR = join(DATA, "swisstlm3d");

async function rangeResponse(url, start, end) {
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (res.status !== 206) throw new Error(`No range support: ${res.status}`);
  return res;
}

// Downloads a layer's .shp and .dbf (e.g. "TLM_OEV/swissTLM3D_TLM_EISENBAHN") into
// data/swisstlm3d/ unless they are there; returns their path without extension.
export async function tlmLayer(layer) {
  const base = join(TLM_DIR, layer.split("/").pop());
  if (existsSync(`${base}.dbf`)) return base;
  mkdirSync(TLM_DIR, { recursive: true });
  const res = await fetch(
    "https://data.geo.admin.ch/api/stac/v1/collections/ch.swisstopo.swisstlm3d/items?limit=100",
  );
  const items = (await res.json()).features.sort((a, b) => a.id.localeCompare(b.id));
  const url = Object.values(items.at(-1).assets).find((a) => a.href.endsWith(".shp.zip")).href;

  // The zip's central directory, from its last 256 KB.
  const size = Number((await fetch(url, { method: "HEAD" })).headers.get("content-length"));
  const tail = Buffer.from(await (await rangeResponse(url, size - 262144, size - 1)).arrayBuffer());
  const entries = new Map();
  for (let i = tail.indexOf("PK\x01\x02"); i >= 0; i = tail.indexOf("PK\x01\x02", i + 46)) {
    const name = tail.toString("utf8", i + 46, i + 46 + tail.readUInt16LE(i + 28));
    entries.set(name.replaceAll("\\", "/"), {
      method: tail.readUInt16LE(i + 10),
      size: tail.readUInt32LE(i + 20),
      offset: tail.readUInt32LE(i + 42),
    });
  }

  // Written under a temporary name, and the .dbf last, so an interrupted download is retried.
  for (const ext of ["shp", "dbf"]) {
    const entry = entries.get(`${layer}.${ext}`);
    if (entry.size === 0xffffffff || entry.offset === 0xffffffff)
      throw new Error("Zip64 entries are not supported");
    const header = Buffer.from(
      await (await rangeResponse(url, entry.offset, entry.offset + 29)).arrayBuffer(),
    );
    const start = entry.offset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
    const body = Readable.fromWeb((await rangeResponse(url, start, start + entry.size - 1)).body);
    const steps = entry.method === 8 ? [createInflateRaw()] : [];
    await pipeline(body, ...steps, createWriteStream(`${base}.part`));
    renameSync(`${base}.part`, `${base}.${ext}`);
  }
  return base;
}

// Lines with heights (PolyLineZ) from a .shp whose bounding box overlaps [eMin, nMin, eMax, nMax]:
// { index, points: [[e, n, h], …] } per part; index is the record's row in the .dbf.
export function* shpLinesZ(file, [eMin, nMin, eMax, nMax]) {
  const buf = readFileSync(file);
  for (let i = 100, index = 0; i < buf.length; index++) {
    const r = i + 8; // record content, after number and length
    i = r + buf.readInt32BE(i + 4) * 2;
    if (buf.readInt32LE(r) !== 13) continue;
    const [x0, y0, x1, y1] = [4, 12, 20, 28].map((o) => buf.readDoubleLE(r + o));
    if (x1 < eMin || x0 > eMax || y1 < nMin || y0 > nMax) continue;
    const parts = buf.readInt32LE(r + 36);
    const count = buf.readInt32LE(r + 40);
    const xy = r + 44 + 4 * parts;
    const z = xy + 16 * count + 16; // after the points and the z range
    const starts = [...Array(parts)].map((_, p) => buf.readInt32LE(r + 44 + 4 * p));
    for (const [p, start] of starts.entries()) {
      const points = [];
      for (let k = start; k < (starts[p + 1] ?? count); k++)
        points.push([
          buf.readDoubleLE(xy + 16 * k),
          buf.readDoubleLE(xy + 16 * k + 8),
          buf.readDoubleLE(z + 8 * k),
        ]);
      yield { index, points };
    }
  }
}

// Reads single rows of a .dbf by index, as { FIELD: "text" }, without loading the whole file.
export function dbfRows(file) {
  const fd = openSync(file, "r");
  const head = Buffer.alloc(32);
  readSync(fd, head, 0, 32, 0);
  const headerLength = head.readUInt16LE(8);
  const rowLength = head.readUInt16LE(10);
  const header = Buffer.alloc(headerLength);
  readSync(fd, header, 0, headerLength, 0);
  const fields = [];
  for (let o = 32, offset = 1; header[o] !== 0x0d; offset += header[o + 16], o += 32)
    fields.push({
      name: header.toString("latin1", o, o + 11).replace(/\0.*/, ""),
      offset,
      length: header[o + 16],
    });
  const row = Buffer.alloc(rowLength);
  return (index) => {
    readSync(fd, row, 0, rowLength, headerLength + index * rowLength);
    return Object.fromEntries(
      fields.map((f) => [f.name, row.toString("utf8", f.offset, f.offset + f.length).trim()]),
    );
  };
}
