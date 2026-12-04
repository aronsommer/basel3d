// Writes public/sounds/<name>.opus from each data/sounds/<name>.flac (needs ffmpeg): small, all
// equally loud, no tags; loops repeat without a click. Each file is checked before any is written.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { DATA, PUBLIC } from "./area.mjs";

// The loops, each with the seconds its end fades into its start, where the recording jumps.
const LOOPS = { engine: 0, tires: 0.2, skidding: 0, helicopter: 0, jet: 0.15, ufo: 0 };
const LOUDNESS = -20; // LUFS
const RATE = 48000;
const LOOK = 312; // samples the encoder runs ahead: the pre-skip it writes
const FRAME = 960; // samples
const RUN_INS = [3, 4, 5, 6, 7, 8, 9, 10].map((frames) => frames * FRAME); // samples, tried
const IN = join(DATA, "sounds");
const OUT = join(PUBLIC, "sounds");

const mod = (a, n) => ((a % n) + n) % n;

function ffmpeg(args, input, level = "error") {
  const run = spawnSync("ffmpeg", ["-v", level, "-nostats", ...args], {
    input,
    maxBuffer: 1 << 30,
  });
  if (run.status) throw new Error(run.stderr.toString());
  return run;
}
const RAW = ["-f", "f32le", "-ar", `${RATE}`, "-ac", "1"];
const bytes = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength);
// The sound in the file at path (or in input, with path "-"), mono at RATE.
const decode = (path, input, options = []) =>
  new Float32Array(
    new Uint8Array(ffmpeg([...options, "-i", path, ...RAW, "-"], input).stdout).buffer,
  );
// The sound in the file at path as a loop at RATE: resampled thrice in a row, the middle taken.
function cycle(path) {
  const three = decode(path, undefined, ["-stream_loop", "2"]);
  const n = Math.round(three.length / 3);
  return three.slice(n, 2 * n);
}
const encode = (x) =>
  ffmpeg(
    [
      ...RAW,
      "-i",
      "-",
      "-c:a",
      "libopus",
      "-b:a",
      "64k", // less makes hard beats, as a rotor's, hiss before they come
      "-fflags",
      "+bitexact",
      "-f",
      "opus",
      "-",
    ],
    bytes(x),
  ).stdout;
// How loud x is, repeated to at least 1 s, as it is measured in 0.4 s blocks.
function loudness(x) {
  const long = Float32Array.from({ length: Math.max(x.length, RATE) }, (_, i) => x[i % x.length]);
  const log = ffmpeg([...RAW, "-i", "-", "-af", "ebur128", "-f", "null", "-"], bytes(long), "info");
  return Number([...log.stderr.toString().matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1]);
}

// Ogg pages, each checked with this CRC.
const TABLE = Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});
function seal(page) {
  page.writeUInt32LE(0, 22);
  let c = 0;
  for (const v of page) c = ((c << 8) ^ TABLE[(c >>> 24) ^ v]) >>> 0;
  page.writeUInt32LE(c, 22);
  return page;
}
function pages(file) {
  const list = [];
  for (let i = 0; i < file.length;) {
    let size = 27 + file[i + 26];
    for (let k = 0; k < file[i + 26]; k++) size += file[i + 27 + k];
    list.push(Buffer.from(file.subarray(i, i + size)));
    i += size;
  }
  return list;
}
// The file without tags (its OpusTags empty), with skip as its pre-skip and its last sample at end
// (samples from the stream's start) if given.
function clean(file, skip, end) {
  const [head, tags, ...rest] = pages(file);
  if (skip !== undefined) head.writeUInt16LE(skip, 27 + head[26] + 10);
  const empty = Buffer.concat([Buffer.from("OpusTags"), Buffer.alloc(8)]);
  const bare = Buffer.concat([tags.subarray(0, 26), Buffer.from([1, empty.length]), empty]);
  if (end !== undefined) rest.at(-1).writeBigInt64LE(BigInt(end), 6);
  return Buffer.concat([seal(head), seal(bare), ...rest.slice(0, -1), seal(rest.at(-1))]);
}

// x as a loop fade seconds shorter, its end fading into its start (equal power).
function crossfaded(x, fade) {
  const f = Math.round(fade * RATE);
  const m = x.length - f;
  const y = x.slice(f);
  for (let j = 0; j < f; j++) {
    const a = (0.5 * Math.PI * (j + 0.5)) / f;
    y[m - f + j] = x[m + j] * Math.cos(a) + x[j] * Math.sin(a);
  }
  return y;
}

// The loop of one cycle x run in after before samples: its file and how many samples it plays.
function loop(x, before) {
  const [n, after] = [x.length, 480];
  before += mod(-(LOOK + before + n + after), FRAME);
  const file = encode(
    Float32Array.from({ length: before + n + after }, (_, i) => x[mod(i - before, n)]),
  );
  const d = decode("-", file);
  // How rough it runs from just before e on into its start: second differences over 1 ms.
  const joined = (e) => {
    const at = (k) => (k < 0 ? d[e + k] : d[before + k]);
    let sum = 0;
    for (let k = -24; k < 24; k++) sum += (at(k - 1) - 2 * at(k) + at(k + 1)) ** 2;
    return sum;
  };
  let end = before + n;
  for (let e = before + n - 240; e < before + n + 240; e++) if (joined(e) < joined(end)) end = e;
  return [clean(file, LOOK + before, LOOK + end), end - before];
}

// How rough a sound is around i, its ends joined: its second differences over 1 ms.
function rough(y, i) {
  let sum = 0;
  for (let k = i - 24; k < i + 24; k++) {
    const [a, b, c] = [k - 1, k, k + 1].map((j) => y[mod(j, y.length)]);
    sum += (a - 2 * b + c) ** 2;
  }
  return sum;
}
// How rough y is at its seam, as a share of its middle place, and how many places are rougher.
function seam(y) {
  const places = [];
  for (let i = RATE / 10; i < y.length - RATE / 10; i += 480) places.push(rough(y, i));
  places.sort((a, b) => a - b);
  const at = rough(y, 0);
  return [at / places[places.length >> 1], places.filter((p) => p > at).length / places.length];
}

const names = readdirSync(IN)
  .filter((file) => file.endsWith(".flac"))
  .map((file) => basename(file, ".flac"));
// Those played (FILES in src/sound.js) and the loops must be those here.
const source = readFileSync(new URL("../src/sound.js", import.meta.url), "utf8");
const played = [...source.match(/const FILES = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map(
  (m) => m[1],
);
for (const name of [...played, ...Object.keys(LOOPS)])
  if (!names.includes(name)) throw new Error(`no data/sounds/${name}.flac`);
for (const name of names)
  if (!played.includes(name)) throw new Error(`${name} is not in FILES in src/sound.js`);
const files = {};
for (const name of names) {
  const path = join(IN, `${name}.flac`);
  const looped = name in LOOPS;
  let x = looped ? cycle(path) : decode(path);
  const gain = 10 ** ((LOUDNESS - loudness(x)) / 20);
  x = x.map((v) => v * gain);
  if (x.some((v) => Math.abs(v) > 1)) throw new Error(`${name} would clip at ${LOUDNESS} LUFS`);
  if (LOOPS[name]) x = crossfaded(x, LOOPS[name]);
  // A loop: the smoothest seam of RUN_INS, no rougher than nine in ten of its places or than the
  // recording's own seam.
  let [file, length] = looped ? [] : [clean(encode(x)), x.length];
  if (looped) {
    const tries = RUN_INS.map((before) => loop(x, before));
    const rougher = tries.map(([file]) => seam(decode("-", file))[0]);
    [file, length] = tries[rougher.indexOf(Math.min(...rougher))];
    const [share, smoother] = seam(decode("-", file));
    if (smoother < 0.1 && share > seam(x)[0]) throw new Error(`${name} clicks`);
  }
  if (decode("-", file).length !== length) throw new Error(`${name}: not ${length} samples`);
  files[name] = file;
  console.log(
    `${name}: ${(length / RATE).toFixed(3)} s${looped ? " loop" : ""}, ${file.length} bytes`,
  );
}
for (const file of readdirSync(OUT)) rmSync(join(OUT, file));
for (const [name, file] of Object.entries(files)) writeFileSync(join(OUT, `${name}.opus`), file);
