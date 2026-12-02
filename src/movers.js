import * as THREE from "three";
import { highlightShader } from "./highlight.js";
import { night } from "./daylight.js";
import {
  BLINK_LEFT,
  BLINK_RIGHT,
  BRAKE,
  BRAKE_FOR,
  FLASH,
  LAMPS,
  WINDOW,
  createGlows,
  lampUniforms,
} from "./lamps.js";
import { BUS, ROAD, SIGN, STROKES, TRAINS, articulatedBus, signOf, trams } from "./vehicles.js";
import { checkLines } from "./lines.js";

export const CELL = 20; // meters of the grids of the traffic's car points
export const cell = (x, z) => (Math.floor(x / CELL) + 1000) * 4096 + Math.floor(z / CELL) + 1000;
export const WARN = 1.2; // seconds of a vehicle's way ahead that people flee from (traffic, danger)
export const STRETCH = 15; // meters, at most, of a stretch of the way ahead (traffic)
export const CELLS = 512; // cells each way of the grid of the cars noted, the scene's origin in its middle
export const carCell = (x, z) =>
  (Math.floor(x / CELL) + CELLS / 2) * CELLS + Math.floor(z / CELL) + CELLS / 2;

// What moves along paths (tools/paths.mjs): trams, trains and cars, all called vehicles below;
// boost, camera, heightAt: src/main.js's.
// A vehicle has CARS cars (one for road vehicles but articulated buses); each car follows the path
// on its own, so long vehicles bend in curves. Its variant (say a freight train or a
// lorry) sets the model, lengths, height and color of its cars.
// Also returns the paths as lines to check them (checkLines), one per line named by its ref (a
// loop of two lines has two), in a group hidden at first.
// A vehicle waits while a car of another one is on its own path just ahead: within ALONG of any
// point every ALONG up to LOOK ahead and at most SIDE beside it, so nothing that joins its path
// (at a switch or crossing) is missed.
// Those on the parallel way of the other direction pass; those ahead and at crossings block.
// Trams and trains go first: trains wait only for trains, trams for both, cars and buses for all.
// Every path is a closed loop that its vehicles run round forever, about SPACING apart (round trips
// of cars by their share of the roads, so shared roads are not more crowded); on a route marked every, its VARIANTS
// in turn (at least one of each: kinds of tram, train and articulated bus, models of ROAD), not by
// chance.
// Trams, buses and cars show a brake light waiting and blink where their path turns by more than
// BEND within the next AHEAD meters. All flash their headlights at one walking or driving oneself
// (warn), but not in an emergency vehicle (src/main.js).
export function createMovers({ routes }, points, kind, traffic, { boost, camera, heightAt }) {
  const pick = (r, list) => list[Math.floor(r * list.length) % list.length];
  const KINDS = {
    tram: {
      CARS: 4,
      GAP: 0.6, // meters between cars
      SPACING: 1500, // meters
      SPEED: 10, // meters per second
      LOOK: 25, // meters
      ALONG: 8, // meters; at least half the distance between a car's front, center and back
      SIDE: 2, // meters; less than the distance to the track of the other direction (3.5 m)
      HALF: 1.15, // meters, half the width (tramCar)
      EYE: 2.4, // meters above the path, when riding
      models: trams,
      NUMBERED: true, // its line's number on its displays
      // BLT's, BVB's (on a route marked every, in turn, the second two without graffiti).
      VARIANTS: 4,
      variant: ({ operator, every }, _, k) => ({
        length: 8,
        height: 3,
        color: 0xffffff,
        model: (every ? k % 2 : operator === "BLT") ? 1 : 0,
        clean: every && k > 1,
      }),
    },
    train: {
      CARS: 5,
      GAP: 1,
      SPACING: 5000,
      SPEED: 22,
      LOOK: 60,
      ALONG: 15,
      SIDE: 2, // tracks of the other direction are about 4.5 m away
      HALF: 1.5,
      EYE: 2.6,
      models: () => TRAINS.map(({ shape }) => shape()),
      // S-Bahn trains, a quarter freight trains (on a route marked every, in turn, the second two
      // without graffiti).
      VARIANTS: 4,
      variant: ({ every }, r, k) => {
        const model = (every ? k % 2 : r < 0.25) ? 1 : 0;
        const { lengths, short = lengths, height, engine, colors } = TRAINS[model];
        return {
          ...{ model, length: lengths[0], lengths: every ? short : lengths, height },
          ...{ engine, clean: every && k > 1, color: 0xffffff },
          colors: colors && lengths.map((_, c) => (c ? colors[(k + c) % colors.length] : 0xffffff)),
        };
      },
    },
    // Its cars of different lengths (lengths; 0: left out).
    bus: {
      CARS: BUS.double.length,
      GAP: BUS.gap,
      SPACING: 1900, // seven on the line
      SPEED: 11,
      LOOK: 12,
      ALONG: 2.5,
      SIDE: 1.2,
      HALF: 1.3,
      EYE: 2.1,
      models: () => [articulatedBus()],
      NUMBERED: true,
      // Double-articulated on line 50, single without a number elsewhere (on a route marked every,
      // in turn).
      VARIANTS: 2,
      variant: ({ ref, every }, _, k) => {
        const single = every ? k % 2 === 1 : ref !== "50";
        return {
          length: BUS.double[0],
          lengths: single ? BUS.single : BUS.double,
          height: 1,
          color: 0xffffff,
          sign: single ? "" : "50",
        };
      },
    },
    car: {
      CARS: 1,
      GAP: 0,
      SPACING: 100,
      SPEED: 12,
      LOOK: 9,
      ALONG: 2.5,
      SIDE: 1.2, // the lane of the other direction is 3.6 m away
      HALF: 1, // of most (ROAD)
      EYE: 1.2,
      models: () => ROAD.map(({ shape }) => shape()),
      VARIANTS: ROAD.length,
      // A model of ROAD by its share (on a route marked every, the k-th in turn), in one of its
      // colors.
      variant: ({ every }, r, k) => {
        let model = every ? k % ROAD.length : 0;
        for (let below = ROAD[0].share; !every && r >= below && model < ROAD.length - 1;)
          below += ROAD[++model].share;
        const { length, colors } = ROAD[model];
        return { model, length, height: 1, color: pick((r * 7919) % 1, colors) };
      },
    },
  };
  const {
    CARS,
    GAP,
    SPACING,
    SPEED,
    LOOK,
    ALONG,
    SIDE,
    HALF,
    EYE,
    models,
    VARIANTS,
    variant,
    NUMBERED,
  } = KINDS[kind];
  // Far away the cars grow higher, but at most this much wider, so that cars on neighboring tracks
  // and lanes never overlap.
  const MAX_WIDER = 1.4;

  const lines = routes.map(
    ({
      ref,
      start,
      count,
      length,
      share,
      operator,
      parts,
      every,
      fronts,
      speed,
      look,
      vehicles,
      single,
    }) => ({
      start,
      count,
      operator,
      every,
      fronts, // where its vehicles start, else evenly
      speed: speed ?? SPEED,
      look: look ?? LOOK, // meters its vehicles look ahead
      single, // its stretches of single track (tools/paths.mjs)
      vehicles, // how many, evenly, never in each other's way (tools/paths.mjs), else by its share
      ref,
      length,
      share: share ?? length,
      step: length / count, // meters between points
      parts: parts ?? [{ ref, from: 0 }], // where each line runs (more than one: tools/paths.mjs)
    }),
  );
  // The point d meters along a line, round and round its loop.
  function at(line, d, out) {
    const f = (((d % line.length) + line.length) % line.length) / line.step;
    const k = Math.min(Math.floor(f), line.count - 1);
    const t = f - k;
    const i = 3 * (line.start + k);
    const j = 3 * (line.start + ((k + 1) % line.count));
    return out.set(
      points[i] + (points[j] - points[i]) * t,
      points[i + 1] + (points[j + 1] - points[i + 1]) * t,
      points[i + 2] + (points[j + 2] - points[i + 2]) * t,
    );
  }

  // What a vehicle signals at each point of a line; trains nothing.
  const [AHEAD, BEND] = [24, Math.PI / 4]; // meters, radians
  const turns = new Map(
    lines.map((line) => {
      const signals = new Uint8Array(line.count);
      const heading = (k) => {
        const i = 3 * (line.start + (k % line.count));
        const j = 3 * (line.start + ((k + 1) % line.count));
        return Math.atan2(points[j] - points[i], points[j + 2] - points[i + 2]);
      };
      const span = Math.round(AHEAD / line.step);
      for (let k = 0; k < line.count && kind !== "train"; k++) {
        const turn = heading(k + span) - heading(k);
        const by = Math.atan2(Math.sin(turn), Math.cos(turn));
        if (Math.abs(by) > BEND) signals[k] = by > 0 ? BLINK_LEFT : BLINK_RIGHT;
      }
      return [line, signals];
    }),
  );

  // Vehicles start evenly about SPACING apart on each loop; d is how far each one's front is along
  // it. Where loops share a way, one that would start on or right behind another (of any kind) is
  // left out.
  const random = (i) => (Math.abs(Math.sin(i * 12.9898 + 78.233)) * 43758.5453) % 1;
  const { taken, blockers } = traffic;
  const spot = new THREE.Vector3();
  const vehicles = [];
  for (const line of lines) {
    const n =
      line.vehicles ?? Math.max(line.every ? VARIANTS : 1, Math.round(line.share / SPACING));
    for (let k = 0; k < n; k++) {
      const {
        length,
        lengths = Array(CARS).fill(length),
        height,
        color,
        colors = Array(CARS).fill(color), // of its cars
        model = 0,
        engine = false,
        clean = false,
        sign, // on its displays, else its line's
      } = variant(line, random(vehicles.length + k * 7919), k);
      // Meters behind its front each car begins, and all of it.
      const starts = lengths.map((_, c) =>
        lengths.slice(0, c).reduce((sum, l) => sum + (l && l + GAP), 0),
      );
      const total = starts.at(-1) + lengths.at(-1) + GAP;
      const d = line.fronts?.[k] ?? (k * line.length) / n;
      const body = [];
      for (let s = d - total; s <= d + line.look; s += Math.min(2, length)) {
        at(line, s, spot);
        body.push(spot.x, spot.z);
      }
      let free = true;
      for (let b = 0; b < body.length && free; b += 2)
        for (let i = -1; i <= 1 && free; i++)
          for (let j = -1; j <= 1 && free; j++) {
            const list = taken.get(cell(body[b] + i * CELL, body[b + 1] + j * CELL)) ?? [];
            for (let q = 0; q < list.length && free; q += 2)
              free = Math.hypot(list[q] - body[b], list[q + 1] - body[b + 1]) > SIDE;
          }
      if (!free) continue;
      vehicles.push({
        ...{ line, d, start: d, length, lengths, starts, total, height, model },
        ...{ engine, clean, sign },
        colors: colors.map((c) => new THREE.Color(c)),
      });
      for (let b = 0; b < body.length; b += 2) {
        const key = cell(body[b], body[b + 1]);
        if (!taken.has(key)) taken.set(key, []);
        taken.get(key).push(body[b], body[b + 1]);
      }
    }
  }
  // Per model (a geometry of length 1 along +z, scaled per car, white tinted per vehicle): its
  // vehicles (fleet; a vehicle's slot is its place there) and their cars as instances of one mesh,
  // in one draw call. Of each fleet's material, the uniforms that show the cars of the vehicle
  // under the mouse, instances highlightFrom to highlightTo - 1, and the shader that keeps the parts
  // of a car meant for the first or last one only (piece) and lights its lamps (src/lamps.js),
  // displays and windows, the more at night.
  // signal: what each car's vehicle signals.
  const geometries = models();
  const fleets = geometries.map(() => []);
  vehicles.forEach((vehicle, v) => {
    vehicle.slot = fleets[vehicle.model].length;
    fleets[vehicle.model].push(v);
  });
  const ranges = geometries.map(() => ({ highlightFrom: { value: 0 }, highlightTo: { value: 0 } }));
  const meshes = geometries.map((geometry, m) => {
    const cars = fleets[m].length * CARS;
    const signal = new THREE.InstancedBufferAttribute(new Float32Array(cars), 1);
    geometry.setAttribute("signal", signal.setUsage(THREE.DynamicDrawUsage));
    if (NUMBERED)
      geometry.setAttribute(
        "lineSign",
        new THREE.InstancedBufferAttribute(new Float32Array(cars), 1).setUsage(
          THREE.DynamicDrawUsage,
        ),
      );
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    material.customProgramCacheKey = () => kind; // the shader depends on CARS
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, ranges[m], lampUniforms);
      highlightShader(
        shader,
        "gl_InstanceID >= highlightFrom && gl_InstanceID < highlightTo",
        "uniform int highlightFrom, highlightTo;",
      );
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nattribute float only, lamp, signal${NUMBERED ? ", lineSign" : ""};\nvarying float vLamp;\n${LAMPS}`,
        )
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
          vLamp = only > 2.5 && only < 4.5 || only > 9.5 ? 1.0 + 2.0 * lampNight : 0.0;
          if (only > 5.5 && only < 6.5) vLamp = -lampNight; // a window
          if (only > 2.5 && only < 5.5) vColor.rgb = color.rgb;
          if (lamp > 0.5) {
            int kind = int(lamp + 0.5);
            float phase = fract(float(gl_InstanceID / ${CARS}) * 0.618);
            vLamp = 1.0;
            vColor.rgb = lampColor(kind, lampLit(kind, signal, phase));
          }`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          int part = int(only + 0.5) - (only > 2.5 ? 2 : 0), car = gl_InstanceID % ${CARS};
          if (part == 1 && car != 0 || part == 2 && car != ${CARS - 1}
                || only > 7.5 && only < 9.5 && car == 0
                || only > 8.5 && only < 9.5 && car == ${CARS - 1})
            transformed = vec3(0.0);
          ${
            NUMBERED
              ? `if (only > 9.5) {
            int stroke = int(only + 0.5) - ${SIGN};
            bool first = stroke < ${STROKES};
            if (car != (first ? 0 : ${CARS - 1}) || (int(lineSign + 0.5) >> stroke % ${STROKES} & 1) == 0)
              transformed = vec3(0.0);
          }`
              : ""
          }`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vLamp;")
        .replace(
          "#include <opaque_fragment>",
          `if (vLamp > 0.5 && vHighlight < 0.5) outgoingLight = diffuseColor.rgb * vLamp;
          if (vLamp < 0.0 && vHighlight < 0.5) outgoingLight = mix(outgoingLight, ${WINDOW}, -vLamp);
          #include <opaque_fragment>`,
        );
    };
    const mesh = new THREE.InstancedMesh(geometry, material, cars);
    mesh.frustumCulled = false; // the vehicles move all over the city
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); // so any ray may meet one
    return mesh;
  });
  vehicles.forEach(({ model, slot, colors }) => {
    for (let c = 0; c < CARS; c++) meshes[model].setColorAt(slot * CARS + c, colors[c]);
  });

  // By night their glows and the light on the ground before them, 9 m long.
  const glows = meshes.map((mesh, m) => {
    const { length, height } = vehicles[fleets[m][0]] ?? { length: 1, height: 1 };
    return createGlows(mesh, CARS, [2, 0.15 / height, 0.5, 0.5 + 9 / length]);
  });

  // The loops, one line segment per pair of points, each part of a loop on its own (part.lines),
  // for trams in the line's color.
  const routeLines = new THREE.Group();
  // Whether the point k of line lies on a way drawn already, along it, either way, at one of the
  // points passed (cell of 4 m → [line, k, x, y, z, way x, z], …), so each is one line.
  const drawn = (passed, line, k) => {
    const [i, j] = [k % line.count, (k + 1) % line.count].map((n) => 3 * (line.start + n));
    const [x, y, z] = points.subarray(i, i + 3);
    const length = Math.hypot(points[j] - x, points[j + 2] - z) || 1;
    const [ux, uz] = [(points[j] - x) / length, (points[j + 2] - z) / length];
    const [cx, cz] = [Math.floor(x / 4), Math.floor(z / 4)];
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const [l, n, px, py, pz, vx, vz] of passed.get(`${cx + a} ${cz + b}`) ?? []) {
          const [ox, oz] = [x - px, z - pz];
          if ((l === line && k - n < 4) || Math.abs(y - py) > 3) continue;
          if (Math.abs(ux * vx + uz * vz) < 0.998) continue; // crossing it
          if (Math.abs(ox * vz - oz * vx) < 0.3 && Math.abs(ox * vx + oz * vz) < 4) return true;
        }
    const key = `${cx} ${cz}`;
    if (!passed.has(key)) passed.set(key, []);
    passed.get(key).push([line, k, x, y, z, ux, uz]);
    return false;
  };
  const JOIN = 3; // points
  const all = new Map();
  for (const line of lines)
    line.parts.forEach((part, p) => {
      const next = line.parts[p + 1];
      const end = next ? Math.ceil(next.from / line.step) : line.count;
      const passed = kind === "tram" ? new Map() : all; // each tram line is shown on its own
      const vertices = [];
      const first = Math.ceil(part.from / line.step);
      const on = Array.from({ length: end + 1 - first }, (_, n) => drawn(passed, line, first + n));
      for (let k = first; k < end; k++) {
        // Where it leaves another or comes onto it, a little of both.
        if (on.slice(Math.max(0, k - first - JOIN), k - first + 2 + JOIN).every(Boolean)) continue;
        for (const j of [line.start + k, line.start + ((k + 1) % line.count)])
          vertices.push(points[3 * j], points[3 * j + 1], points[3 * j + 2]);
      }
      if (!vertices.length) return;
      const color = kind === "tram" ? part.color : undefined;
      part.lines = Object.assign(checkLines(vertices, color, kind), { name: part.ref });
      routeLines.add(part.lines);
    });
  routeLines.visible = false;

  const [front, back, forward, right, up, ahead, behind] = [...Array(7)].map(
    () => new THREE.Vector3(),
  );
  const yAxis = new THREE.Vector3(0, 1, 0);

  // Gaps where a bridge was blown up (cut): per line, per point whether it lies on such a deck. A
  // vehicle with a car over one vanishes (vehicle.away: seconds left) for BACK seconds, then is
  // back at its start unless that is in a gap too. Meanwhile it is in nobody's way.
  const BACK = 20; // seconds
  const pointAt = (line, d) =>
    Math.floor((((d % line.length) + line.length) % line.length) / line.step) % line.count;
  const overGap = ({ line, total }, d) => {
    if (!line.gone) return false;
    for (let s = d - total; s <= d; s += line.step) if (line.gone[pointAt(line, s)]) return true;
    return line.gone[pointAt(line, d)] === 1;
  };

  // Vehicles by their index in traffic.blockers.
  const first = blockers.length;
  blockers.push(...vehicles.map(() => -1));
  traffic.halves.push(...vehicles.map(() => HALF));
  const rail = { tram: 1, train: 2 }[kind] ?? 0;
  const stretches = Math.ceil((SPEED * WARN) / STRETCH);
  const stretch = (SPEED * WARN) / stretches; // meters
  // Each vehicle's points among the traffic's, POINTS from base + v * POINTS on: its stretches'
  // ahead, then its cars'.
  const POINTS = 3 * (CARS + stretches);
  const base = traffic.points;
  traffic.points += POINTS * vehicles.length;
  const grow = (array, more) => {
    const grown = new array.constructor(array.length + more);
    grown.set(array);
    return grown;
  };
  traffic.xz = grow(traffic.xz, 2 * POINTS * vehicles.length);
  traffic.y = grow(traffic.y, POINTS * vehicles.length);
  traffic.of = grow(traffic.of, 3 * POINTS * vehicles.length);
  traffic.prev = grow(traffic.prev, POINTS * vehicles.length);
  traffic.cell = grow(traffic.cell, POINTS * vehicles.length);
  // Takes point q out of its cell's list in head.
  const unlink = (q, head) => {
    const { of, prev, cell } = traffic;
    const [before, after] = [prev[q], of[3 * q + 2]];
    if (before < 0) head[cell[q] - 1] = after;
    else of[3 * before + 2] = after;
    if (after >= 0) prev[after] = before;
    cell[q] = 0;
  };
  // Sets point q of vehicle v at p, in the cars' grid (head), or the stretches' (rail -1: ways),
  // so vehicles looking ahead go through cars alone; into the list of another cell only if moved
  // into one.
  const note = (q, p, v, r) => {
    const { xz, y, of, prev, cell } = traffic;
    xz[2 * q] = p.x;
    xz[2 * q + 1] = p.z;
    y[q] = p.y;
    const c = carCell(p.x, p.z);
    if (cell[q] === c + 1) return;
    const head = r < 0 ? traffic.ways : traffic.head;
    if (cell[q]) unlink(q, head);
    const after = head[c];
    of[3 * q] = first + v;
    of[3 * q + 1] = r;
    of[3 * q + 2] = after;
    prev[q] = -1;
    if (after >= 0) prev[after] = q;
    head[c] = q;
    cell[q] = c + 1;
  };
  // The vehicle other than self with a car at the point d meters along line that this kind waits
  // for, or -1.
  const occupied = (line, d, self) => {
    at(line, d, ahead);
    at(line, d - 1, behind);
    const length = Math.hypot(ahead.x - behind.x, ahead.z - behind.z) || 1;
    const fx = (ahead.x - behind.x) / length;
    const fz = (ahead.z - behind.z) / length;
    const { xz, of, head } = traffic;
    // The cell there and those round it: CELLS apart across (x), 1 along (z); first whether a
    // point counts at all (its rail, not self: most do not), then where it is.
    const center = carCell(ahead.x, ahead.z);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let q = head[center + i * CELLS + j]; q >= 0; q = of[3 * q + 2]) {
          if (of[3 * q + 1] < rail || of[3 * q] === self) continue;
          const dx = xz[2 * q] - ahead.x;
          const dz = xz[2 * q + 1] - ahead.z;
          if (Math.abs(dx * fx + dz * fz) < ALONG && Math.abs(dx * fz - dz * fx) < SIDE)
            return of[3 * q];
        }
    return -1;
  };
  // Vehicles further than FAR from the camera (their first car's middle) look ahead only every
  // SLOW-th frame and move on their last result in between, and are placed only every other frame
  // (place), each on its own frame; from afar nobody sees the difference.
  const FAR = 1500; // meters
  const SLOW = 6;
  let frame = 0;
  // Notes the next point (n) of the vehicle being placed (marking).
  let [marking, n] = [-1, 0];
  const mark = (p, r = rail) => note(n++, p, marking, r);
  // Places the cars and notes their points and those of the stretches ahead; those of a vehicle
  // away are hidden.
  const place = () => {
    vehicles.forEach((vehicle, v) => {
      const { line, d, lengths, starts, height, away, model, slot } = vehicle;
      // Far away, placed only every other frame (half of them in turn): in between, its points
      // stay where they were, so the others still wait for it.
      if (vehicle.far && away === undefined && vehicle.placed && (v + frame) % 2) return;
      vehicle.placed = true;
      [marking, n] = [v, base + v * POINTS];
      // Away, none of its points noted.
      if (away !== undefined)
        for (let k = n; k < n + POINTS; k++)
          if (traffic.cell[k]) unlink(k, k - n < 3 * stretches ? traffic.ways : traffic.head);
      const matrices = meshes[model].instanceMatrix.array;
      for (let s = 0; s < stretches && away === undefined; s++) {
        at(line, d + (s + 1) * stretch, front);
        at(line, d + s * stretch, back);
        mark(front, -1);
        mark(back, -1);
        mark(front.add(back).multiplyScalar(0.5), -1);
      }
      for (let c = 0; c < CARS; c++) {
        const m = 16 * (slot * CARS + c);
        const length = lengths[c];
        if (away !== undefined || !length) {
          matrices.fill(0, m, m + 15); // no size
          continue;
        }
        const end = d - starts[c];
        at(line, end, front);
        at(line, end - length, back);
        forward.subVectors(front, back).normalize();
        right.crossVectors(yAxis, forward).normalize();
        up.crossVectors(forward, right);
        mark(front);
        mark(back);
        const center = front.add(back).multiplyScalar(0.5);
        mark(center);
        if (c === 0) vehicle.far = camera.position.distanceTo(center) > FAR;
        const b = boost(center);
        right.multiplyScalar(Math.min(b, MAX_WIDER));
        up.multiplyScalar(b * height);
        forward.multiplyScalar(length);
        // Its axes and its place, column by column.
        matrices[m] = right.x;
        matrices[m + 1] = right.y;
        matrices[m + 2] = right.z;
        matrices[m + 4] = up.x;
        matrices[m + 5] = up.y;
        matrices[m + 6] = up.z;
        matrices[m + 8] = forward.x;
        matrices[m + 9] = forward.y;
        matrices[m + 10] = forward.z;
        matrices[m + 12] = center.x;
        matrices[m + 13] = center.y;
        matrices[m + 14] = center.z;
      }
    });
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    for (const mesh of glows) mesh.update(flashing);
    // The whole cars on their cars (none on one away, as its matrix has no size).
    for (const { mesh, on } of coats) {
      const out = mesh.instanceMatrix.array;
      for (let i = 0; i < on.length; i += 3) {
        const { model, slot } = vehicles[on[i]];
        car.fromArray(meshes[model].instanceMatrix.array, 16 * (slot * CARS + on[i + 1]));
        car.multiply(sides[on[i + 2] > 0 ? 0 : 1]).toArray(out, (16 * i) / 3);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  // Single tracks (line.single): on each, by number, the vehicles that hold it, all going one way
  // on it: from CLEAR meters before it until all of it is CLEAR beyond; another coming against them
  // waits before it for one of them.
  const CLEAR = 18; // meters
  const singles = new Map(); // number → Map(vehicle's index → its way)
  const against = ({ line, d, total }, v) => {
    for (const [from, to, number, way] of line.single ?? []) {
      if (!singles.has(number)) singles.set(number, new Map());
      const holders = singles.get(number);
      const along = (d - (from - CLEAR) + 2 * line.length) % line.length;
      const on = along < to - from + 2 * CLEAR + total;
      if (!on) {
        if (holders.get(v) === way) holders.delete(v);
        continue;
      }
      if (holders.has(v)) continue;
      const other = [...holders].find(([, w]) => w !== way);
      if (other && along < CLEAR) return other[0];
      holders.set(v, way);
    }
    return -1;
  };
  // Notes for each vehicle what it waits for.
  const look = () => {
    frame++;
    vehicles.forEach(({ line, d, far, away }, v) => {
      if (far && (v + frame) % SLOW) return;
      blockers[first + v] = -1;
      if (away !== undefined) return;
      if (line.single) {
        const other = against(vehicles[v], v);
        if (other >= 0) {
          blockers[first + v] = first + other;
          return;
        }
      }
      for (let s = ALONG; s <= line.look && blockers[first + v] < 0; s += ALONG)
        blockers[first + v] = occupied(line, d + s, first + v);
    });
  };
  // Those going towards one walking or driving (walker: scene x, y, z and half its width; null:
  // none), at most FLASH_AHEAD seconds away on their way, flash thrice in FLASH_FOR seconds, again
  // only once they have had none ahead for REST seconds.
  const [FLASH_AHEAD, FLASH_FOR, REST] = [4, 0.75, 3];
  const REACH = SPEED * FLASH_AHEAD; // meters
  const ASIDE = 0.5; // meters beside a vehicle that still count
  const LEVEL = 3; // meters higher or lower, at most
  let flashing = false;
  const warn = (walker) => {
    if (!walker) return;
    vehicles.forEach((vehicle, v) => {
      const { line, d, away } = vehicle;
      if (away !== undefined || blockers[first + v] >= 0) return;
      if (held && line.ref === "Museum") return;
      at(line, d, front);
      if (Math.hypot(walker.x - front.x, walker.z - front.z) > REACH) return;
      for (let s = 0; s < REACH; s += 1) {
        at(line, d + s, front);
        const off = Math.hypot(walker.x - front.x, walker.z - front.z);
        if (off > HALF + ASIDE + walker.half || Math.abs(walker.y - front.y) > LEVEL) continue;
        if (!(vehicle.seen > 0)) vehicle.flash = FLASH_FOR;
        vehicle.seen = REST;
        return;
      }
    });
  };
  // Sets what a vehicle signals: braking for BRAKE_FOR seconds after it last waited, flashing.
  const signal = (vehicle, waits, dt) => {
    vehicle.brake = waits ? BRAKE_FOR : Math.max(0, (vehicle.brake ?? 0) - dt);
    const { line, d, model, slot } = vehicle;
    let now = turns.get(line)[pointAt(line, d)];
    if (vehicle.brake && kind !== "train") now += BRAKE;
    if (vehicle.seen > 0) vehicle.seen -= dt;
    if (vehicle.flash > 0) {
      vehicle.flash -= dt;
      flashing = true;
      if (vehicle.flash > 0 && vehicle.flash % 0.3 < 0.15) now += FLASH;
    }
    if (now === vehicle.signal) return;
    vehicle.signal = now;
    const { signal: shown } = meshes[model].geometry.attributes;
    shown.array.fill(now, slot * CARS, (slot + 1) * CARS);
    shown.needsUpdate = true;
  };
  // Shows the number of the line a vehicle is on (signOf).
  const number = (vehicle) => {
    const { line, d, model, slot } = vehicle;
    const { ref } = line.parts.findLast((part) => part.from <= d);
    if (ref === vehicle.ref) return;
    vehicle.ref = ref;
    const { lineSign: shown } = meshes[model].geometry.attributes;
    shown.array.fill(signOf(vehicle.sign ?? ref), slot * CARS, (slot + 1) * CARS);
    shown.needsUpdate = true;
  };
  // Moves each vehicle that waits for none, but those on the museum's round while held; one over a
  // gap, even a waiting one, vanishes.
  let held = false;
  const go = (vehicle, dt) => {
    vehicle.d = (vehicle.d + vehicle.line.speed * dt) % vehicle.line.length;
  };
  const move = (dt) => {
    flashing = false;
    vehicles.forEach((vehicle, v) => {
      if (vehicle.away !== undefined) {
        vehicle.away -= dt;
        // Where it would be by now, or back at its start.
        if (vehicle.line.vehicles) go(vehicle, dt);
        const back = vehicle.line.vehicles ? vehicle.d : vehicle.start;
        if (vehicle.away > 0 || overGap(vehicle, back)) return;
        vehicle.away = undefined;
        vehicle.d = back;
      } else if (overGap(vehicle, vehicle.d)) vehicle.away = BACK;
      else if (blockers[first + v] < 0 && !(held && vehicle.line.ref === "Museum")) go(vehicle, dt);
      signal(vehicle, blockers[first + v] >= 0, dt);
      if (NUMBERED) number(vehicle);
    });
  };
  // Marks the points of the loops that lie on deck (from deckOf) as a gap, but only where they
  // are at least ABOVE over the terrain, not where the bridge's ends lie on the ground.
  const ABOVE = 2; // meters
  const cut = (deck) => {
    for (const line of lines)
      for (let k = 0; k < line.count; k++) {
        const [x, y, z] = points.subarray(3 * (line.start + k), 3 * (line.start + k) + 3);
        if (y - heightAt(x, z) >= ABOVE && deck.covers(x, y, z))
          (line.gone ??= new Uint8Array(line.count))[k] = 1;
      }
  };
  // The front of vehicle v: the camera just ahead of it at eye height, looking 40 m ahead.
  const cab = (v, view) => {
    const { line, d } = vehicles[v];
    at(line, d + 0.5, front);
    at(line, d + 40, ahead);
    view.position.set(front.x, front.y + EYE, front.z);
    view.lookAt(ahead.x, ahead.y + EYE * 0.8, ahead.z);
  };
  // Where the beam of vehicle v starts and its way (src/lamps.js).
  const beam = (v, from, way) => {
    const { line, d } = vehicles[v];
    at(line, d, from);
    at(line, d + 10, way)
      .sub(from)
      .normalize();
    from.y += 0.8;
    way.y -= 0.06;
    way.normalize();
  };
  // The part of its loop vehicle v is on; in out the top of its first car's middle.
  const roof = (v, out) => {
    const { line, d, length, height } = vehicles[v];
    at(line, d - length / 2, out);
    out.y += 1.1 * height * boost(out);
    return line.parts.findLast((part) => part.from <= d);
  };
  // Whole cars: a plane with material over a car's body (BODY, of its height; tramCar, TRAINS)
  // just off its side, its texture read from outside, on each car of on (per car its vehicle, its
  // number in it, 0 the first, and its side, 1 right of its way, -1 left); one mesh, its instances
  // these, in painted; returns that mesh.
  const BODY = [0.17, 1.03];
  const OUT = 0.08; // meters off its side, beyond its windows
  const sides = [1, -1].map((side) =>
    new THREE.Matrix4()
      .makeBasis(new THREE.Vector3(0, 0, -side), yAxis, new THREE.Vector3(side, 0, 0))
      .scale(new THREE.Vector3(1, BODY[1] - BODY[0], 1))
      .setPosition(side * (HALF + OUT), (BODY[0] + BODY[1]) / 2, 0),
  );
  const [PLANE, car, coats] = [new THREE.PlaneGeometry(1, 1), new THREE.Matrix4(), []];
  const painted = new THREE.Group();
  const coat = (material, on) => {
    const mesh = new THREE.InstancedMesh(PLANE, material, on.length / 3);
    mesh.frustumCulled = false; // the vehicles move all over the city
    coats.push({ mesh, on });
    painted.add(mesh);
    return mesh;
  };
  const vehicleOf = (hit) => fleets[meshes.indexOf(hit.object)][Math.floor(hit.instanceId / CARS)];
  // Shows vehicle v in HIGHLIGHT; -1: none.
  const highlight = (v) =>
    ranges.forEach((range, m) => {
      const on = v >= 0 && vehicles[v].model === m;
      range.highlightFrom.value = on ? vehicles[v].slot * CARS : 0;
      range.highlightTo.value = on ? (vehicles[v].slot + 1) * CARS : 0;
    });
  return {
    meshes,
    glows,
    objects: meshes, // to click, as in riders
    routes: routeLines,
    count: vehicles.length,
    place,
    look,
    warn,
    move,
    cab,
    beam,
    roof,
    vehicleOf,
    highlight,
    cut,
    hold: (on) => (held = on), // the museum's round's vehicles standing or going
    away: (v) => vehicles[v].away !== undefined, // vanished at a gap, for a while
    cars: CARS,
    // The vehicles on the museum's round (src/main.js).
    museum: vehicles.flatMap(({ line }, v) => (line.ref === "Museum" ? [v] : [])),
    // The body of vehicle v's last car: its length and height in meters.
    side: (v) => [vehicles[v].lengths.at(-1), vehicles[v].height * (BODY[1] - BODY[0])],
    // Whether car c of vehicle v may wear graffiti.
    wears: (v, c) => {
      const { lengths, engine, clean } = vehicles[v];
      return !clean && lengths[c] > 0 && !(engine && c === 0);
    },
    coat,
    painted,
    // The first vehicle of each model and length (of a model the shortest first) by itself, straight
    // along z from 0 back, in its real size, sharing geometry and material, its mesh's
    // userData.hidden(k, car): whether its corner k is not drawn on that car (as the shader has it):
    // { object, side (as below),
    // wears(c): whether its car c may wear graffiti, coat(material, c, s): a whole car's side on it
    // (s: 1 right of its way, -1 left) }.
    samples() {
      const firsts = new Map();
      for (const vehicle of vehicles) {
        const key = `${vehicle.model} ${vehicle.lengths}`;
        if (vehicle.line.ref !== "Museum" && !firsts.has(key)) firsts.set(key, vehicle);
      }
      const order = (a, b) => a.model - b.model || a.total - b.total;
      return [...firsts.values()].sort(order).map((vehicle) => {
        const { model, lengths, starts, height, colors, engine, sign, line } = vehicle;
        const { geometry, material } = meshes[model];
        const own = new THREE.BufferGeometry().setIndex(geometry.index);
        for (const [name, a] of Object.entries(geometry.attributes)) own.setAttribute(name, a);
        const each = (value) =>
          new THREE.InstancedBufferAttribute(new Float32Array(CARS).fill(value), 1);
        own.setAttribute("signal", each(0));
        if (NUMBERED) own.setAttribute("lineSign", each(signOf(sign ?? line.parts[0].ref)));
        const sample = new THREE.InstancedMesh(own, material, CARS);
        const { only } = geometry.attributes;
        sample.userData.hidden = (k, car) => {
          const o = only.getX(k);
          const part = Math.round(o) - (o > 2.5 ? 2 : 0);
          const [first, last] = [car === 0, car === CARS - 1];
          if ((part === 1 && !first) || (part === 2 && !last)) return true;
          if (o > 7.5 && o < 9.5 && first) return true;
          if (o > 8.5 && o < 9.5 && last) return true;
          if (!NUMBERED || o < 9.5) return false;
          return car !== (Math.round(o) - SIGN < STROKES ? 0 : CARS - 1); // a stroke of its number
        };
        lengths.forEach((length, c) => {
          car.makeScale(length && 1, length && height, length);
          sample.setMatrixAt(c, car.setPosition(0, 0, -starts[c] - length / 2));
          sample.setColorAt(c, colors[c]);
        });
        const object = new THREE.Group().add(sample);
        return {
          object,
          side: [lengths.at(-1), height * (BODY[1] - BODY[0])],
          wears: (c) => lengths[c] > 0 && !(engine && c === 0),
          coat(material, c, s) {
            const mesh = new THREE.Mesh(PLANE, material);
            mesh.matrixAutoUpdate = false;
            sample.getMatrixAt(c, mesh.matrix);
            mesh.matrix.multiply(sides[s > 0 ? 0 : 1]);
            object.add(mesh);
            return mesh;
          },
        };
      });
    },
  };
}
