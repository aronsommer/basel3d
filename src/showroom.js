// The showroom, opened by its button: exhibits side by side in their real sizes, over all else.
// None is built again: each stays where it is in the city and is drawn by a camera moved and turned
// as if it stood at its place here, all into one picture.
import * as THREE from "three";
import { copyNumber } from "./catalog.js";
import { BLUE, MAGENTA } from "./lines.js";
import { createControls, zoomSpeed } from "./controls.js";

const [GAP, LEAST] = [4, 6]; // meters between exhibits' places, and one's place is wide at least
const [SPACE, LABEL] = [1.5, 3.5]; // meters from an exhibit's place to its label, kept for both
const SUNK = 1.5; // meters under the floor from which its parts are not on its place
const RATIO = 1.3; // of the width of all to its depth
const WIDTHS = 8; // how many widths of a zone are tried
const MISSING = 0xb3261e; // the place of one that cannot be shown
const AISLE = 16; // meters between zones
// Each zone a field of FIELD, MARGIN meters round its own, its name below them; on it each
// exhibit's place of the floor's color, the chosen one's in BLUE.
const [FIELD, MARGIN] = [0xb1b6bb, 4];
const [RIM, EDGE] = [0.05, 0.5]; // round an exhibit its place is wider: of its longest side, at least meters
const FLOOR = 0x9ea4aa; // all round, as far as one sees
// A label's number's and name's letters and its margin (px), px per meter; a zone's name ZONE times
// as big. All in an image ACROSS px wide, APART px from each other.
const [BIG, FINE, PAD, PER] = [32, 16, 10, 40];
const [ZONE, ACROSS, APART] = [10, 2048, 4];
const FLIGHT = 0.6; // seconds the view takes to another
const [FILL, NEAREST] = [0.42, 8]; // of the free screen a chosen exhibit fills; meters off, at least
const ALL = 0.95; // of it all of them fill, or a chosen one at most
const SMALL = 12; // meters across, up to which an exhibit is met by its box
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0));
const VIEW = [0.5, 0.4, 1]; // from where a chosen one is seen: east, up and south of it
const FRICTION = 3; // per second: how fast it stops gliding after a drag
const SIZE = 4000; // meters, the floor's side
const CENTER = 1; // meters the view's center is above the floor at least, as in the city
const [FOV, TILT] = [55, 0.9]; // degrees; radians from straight down over all

// It opens as it was left, at first over all, as big as fits. The view moves, turns and zooms
// freely as over the city; a tap on one's place chooses it, seen from the same side, a tap beside
// chooses none, the view staying. element: lies over the scene and takes the pointer; leave: the
// button to close it; bar: the chosen one's number, name and buttons (index.html); sun, hemisphere:
// the city's. zones(): when it opens, [title, exhibits] (by the letter of their numbers,
// src/sections.js), an exhibit { number, name, copies: those in the city (none: missing), one shown
// at a time, act: { label, on(), toggle() }, a button of its own, group: those of one stay together
// in a row, first: it begins a row, front: it and all before it in the first row }, a copy {
// object; x, y, z, heading: its origin and its turn from south, or frame(out): both, as a Matrix4,
// for one that moves; slope: meters the ground rises there per meter east and south, taken out
// here; around: x, z and the meters round there it moves in; room: meters its moving takes it
// beyond its own place; floor: [x, z, x, z] its place from corner to corner, else what it shows;
// grounded: whether it stands on its lowest point;
// look: { x, y, z, far } to see it from in the city, if it stands otherwise here }.
// changed(open) as it does or closes; pins: { count, has, toggle (of a number), any, all (on, or
// off if any) }; go({ position, target }): shows the city from there.
export function createShowroom(options) {
  const { renderer, sun, hemisphere, element, leave, bar, zones, changed, pins, go } = options;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 5000);
  const eye = new THREE.PerspectiveCamera(); // camera as an exhibit sees it
  eye.matrixWorldAutoUpdate = false;
  const base = new THREE.Scene(); // the fields, places and labels
  base.background = new THREE.Color(FLOOR);
  const stage = new THREE.Scene(); // an exhibit at a time
  // Both show what is in the city's scene, placed there: they only list it.
  base.matrixWorldAutoUpdate = stage.matrixWorldAutoUpdate = false;
  let controls = null;
  let exhibits = [];
  let chosen = null; // one of them
  let goal = null; // { target, position, from: the same as it left, t: 0 to 1 } the view goes to
  let [open, down] = [false, null];
  const size = new THREE.Vector2(); // px, the screen's
  let low = 0; // px from the bar's top down
  const pressed = new Set(); // pointers
  const glide = new THREE.Vector3(); // meters per second the view goes on after a drag
  const [last, speed] = [new THREE.Vector3(), new THREE.Vector3()];

  // How an exhibit stands here: turned to the south, on level ground, its origin at 0; and its box.
  const [matrix, point] = [new THREE.Matrix4(), new THREE.Vector3()];
  const extent = new THREE.Vector3();
  const [from, to] = [new THREE.Vector3(), new THREE.Vector3()]; // a side's ends
  function stood(copy) {
    const { object, x, y, z, heading = 0, slope: [a, b] = [0, 0], around, room = 0 } = copy;
    const stand = new THREE.Matrix4();
    if (copy.frame) copy.frame(stand).invert();
    else
      stand
        .makeRotationY(-heading)
        .multiply(matrix.set(1, 0, 0, 0, -a, 1, -b, 0, 0, 0, 1, 0, 0, 0, 0, 1))
        .multiply(matrix.makeTranslation(-x, -y, -z));
    const [own, seen] = [new THREE.Box3(), new THREE.Box3()]; // all of it, what is above SUNK
    let radius = 0; // meters it reaches from its origin
    let foot = Infinity; // its lowest point, but people's, whose limbs are bent only when drawn
    object.updateWorldMatrix(true, true, true); // the ships' are not seen as changed
    object.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent) return;
      const { index, attributes } = o.geometry;
      const { position, piece } = attributes;
      const { hidden } = o.userData; // corners not drawn on an instance, if any
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) o.getMatrixAt(i, matrix).premultiply(o.matrixWorld);
        else matrix.copy(o.matrixWorld);
        matrix.premultiply(stand);
        let sunk = false; // whether any of it is
        for (let k = 0; k < position.count; k++) {
          if (hidden?.(k, i)) continue;
          point.fromBufferAttribute(position, k).applyMatrix4(matrix);
          own.expandByPoint(point);
          if (point.y > -SUNK) seen.expandByPoint(point);
          else sunk = true;
          if (!piece) foot = Math.min(foot, point.y);
          radius = Math.max(radius, Math.hypot(point.x, point.z));
        }
        // Where a side of a triangle crosses -SUNK, it is on its place too.
        const at = (k, out) =>
          out.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(matrix);
        for (let t = 0; sunk && t + 2 < (index ?? position).count; t += 3)
          for (const [m, n] of [
            [t, t + 1],
            [t + 1, t + 2],
            [t + 2, t],
          ]) {
            const [a, b] = [at(m, from), at(n, to)];
            if (a.y > -SUNK === b.y > -SUNK) continue;
            seen.expandByPoint(point.lerpVectors(a, b, (-SUNK - a.y) / (b.y - a.y)));
          }
      }
    });
    if (own.isEmpty() || !Number.isFinite(radius)) return null; // gone with its building, or broken
    if (!copy.grounded && !seen.isEmpty())
      [own.min.x, own.min.z, own.max.x, own.max.z] = [
        seen.min.x,
        seen.min.z,
        seen.max.x,
        seen.max.z,
      ];
    if (copy.floor) [own.min.x, own.min.z, own.max.x, own.max.z] = copy.floor;
    const set = new THREE.Matrix4(); // from its frame to here
    if (copy.grounded) {
      const up = -(foot < Infinity ? foot : own.min.y);
      set.makeTranslation(0, up, 0);
      own.translate(point.set(0, up, 0));
    }
    const round = (mx, mz, r) =>
      own.expandByPoint(point.set(mx - r, 0, mz - r)).expandByPoint(point.set(mx + r, 0, mz + r));
    if (around) {
      point.set(around[0], y, around[1]).applyMatrix4(stand);
      round(point.x, point.z, around[2]);
    }
    own.expandByVector(point.set(room, 0, room)); // where it moves to
    return { stand: stand.premultiply(set), set, own };
  }
  // Takes the copy of an exhibit by after the one shown (number → which, kept), or the next one
  // there, some may be gone with their building; null if all are.
  const picked = new Map();
  function take(exhibit, by = 0) {
    const { number, copies } = exhibit;
    const n = copies.length;
    for (let i = 0; i < n; i++) {
      const k = ((picked.get(number) ?? 0) + by + (by || 1) * i + n * n) % n;
      const as = stood(copies[k]);
      if (!as) continue;
      picked.set(number, k);
      return Object.assign(exhibit, { frame: undefined, look: undefined }, copies[k], as);
    }
    return null;
  }
  // Those of a zone by number in rows within width from left on, each from the west, a group from a
  // new row if the row has no room for it: from the front (z = 0 its labels' front) back. How deep
  // they are.
  function lay(list, width, left) {
    const rows = [];
    let x = Infinity;
    list.forEach((e, k) => {
      const run = list.slice(k).findIndex((o) => o.group !== e.group);
      const long = list
        .slice(k, run < 0 ? undefined : k + run)
        .reduce((sum, o) => sum + o.slot + GAP, -GAP);
      const apart = list[k - 1]?.group !== e.group && x + long > left + width;
      if (apart || e.first || x + e.slot > left + width) [x, rows[rows.length]] = [left, []];
      e.at = [x + e.slot / 2, 0];
      x += e.slot + GAP;
      rows.at(-1).push(e);
    });
    let z = 0;
    for (const row of rows) {
      const deep = Math.max(...row.map((e) => e.depth));
      for (const e of row) e.at[1] = z - LABEL - e.depth / 2;
      z -= LABEL + deep + GAP;
    }
    return -z;
  }
  // Flat quads [x, z, width, depth, color], drawn in their order.
  function quads(list) {
    const [positions, colors, index] = [[], [], []];
    const c = new THREE.Color();
    list.forEach(([x, z, w, d, color], k) => {
      const [l, r, n, s] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
      positions.push(l, 0, n, r, 0, n, l, 0, s, r, 0, s);
      c.set(color ?? 0xffffff);
      for (let i = 0; i < 4; i++) colors.push(c.r, c.g, c.b);
      index.push(...[0, 2, 1, 1, 2, 3].map((i) => 4 * k + i));
    });
    const geometry = new THREE.BufferGeometry().setIndex(index);
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }
  // The fields, places and labels in one plane, so without depth, which deep adds after, hiding
  // what is below the floor.
  const flat = { transparent: true, depthWrite: false };
  const floor = new THREE.Mesh(
    undefined,
    new THREE.MeshBasicMaterial({ ...flat, vertexColors: true }),
  );
  // All in one texture and one mesh.
  const labels = new THREE.Mesh(
    undefined,
    new THREE.MeshBasicMaterial({ ...flat, toneMapped: false }),
  );
  const deep = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      ...{ transparent: true, colorWrite: false },
      ...{ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 },
    }),
  );
  // Round the chosen one's place if it is pinned.
  const frame = new THREE.Mesh(
    undefined,
    new THREE.MeshBasicMaterial({ ...flat, color: MAGENTA, toneMapped: false }),
  );
  [labels.renderOrder, frame.renderOrder, deep.renderOrder] = [1, 2, 3];
  // A label's lines (number and name, or a title), size times as big: its px.
  const brush = document.createElement("canvas").getContext("2d");
  const fonts = (size) => [
    `700 ${BIG * size}px Inter, sans-serif`,
    `500 ${FINE * size}px Inter, sans-serif`,
  ];
  function measure(lines, size = 1) {
    const widths = lines.map((line, k) => {
      brush.font = fonts(size)[k];
      return brush.measureText(line).width;
    });
    const tall = BIG + (lines.length > 1 ? FINE : 0) + 2 * PAD;
    return [Math.ceil(Math.max(...widths) + 2 * PAD * size), tall * size];
  }
  // signs: { lines, size, x, z } each, its north edge's middle (a title's west end) there.
  function write(signs) {
    let [px, py, row] = [0, 0, 0];
    const spots = signs.map(({ lines, size }) => {
      const [w, h] = measure(lines, size);
      if (px + w > ACROSS) [px, py, row] = [0, py + row + APART, 0];
      const spot = [px, py, w, h];
      px += w + APART;
      row = Math.max(row, h);
      return spot;
    });
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [ACROSS, py + row];
    const brush = canvas.getContext("2d");
    Object.assign(brush, { textAlign: "center", textBaseline: "top" });
    const uv = [];
    const places = signs.map(({ lines, size = 1, x, z }, k) => {
      const [left, top, w, h] = spots[k];
      const pad = PAD * size;
      brush.fillStyle = "#1d242b";
      brush.beginPath();
      brush.roundRect(left, top, w, h, pad);
      brush.fill();
      brush.fillStyle = "#fff";
      lines.forEach((line, n) => {
        brush.font = fonts(size)[n];
        const down = (lines.length > 1 ? 0.75 * pad : pad) + n * BIG * size;
        brush.fillText(line, left + w / 2, top + down);
      });
      const [u, u2] = [left / ACROSS, (left + w) / ACROSS];
      const [v, v2] = [1 - top / canvas.height, 1 - (top + h) / canvas.height];
      uv.push(u, v, u2, v, u, v2, u2, v2);
      const middle = lines.length > 1 ? x : x + w / PER / 2;
      return [middle, z + h / PER / 2, w / PER, h / PER];
    });
    labels.geometry = quads(places);
    labels.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    labels.material.map = texture;
  }
  // Where all stands, kept, so it is the same each time, however they have moved meanwhile:
  // { titles (signs), places: number → its { at, width, slot (its label's too), depth }, grounds:
  // the zones' fields (quads), all: the box of all, radius }.
  let layout = null;
  // The zones from west to east, their exhibits in rows (lay), their fields all as deep, their
  // fronts and names below them in line; each as wide as brings all closest together, near RATIO.
  function arrange(zoned) {
    const tried = zoned.map(([, list]) => {
      const area = list.reduce((sum, e) => sum + (e.slot + GAP) * (e.depth + LABEL + GAP), 0);
      const k = list.findIndex((e) => e.front);
      const front = list.slice(0, k + 1).reduce((sum, e) => sum + e.slot + GAP, 0.01 - GAP);
      const least = Math.max(30, ...list.map((e) => e.slot), k < 0 ? 0 : front);
      return Array.from({ length: WIDTHS }, (_, k) => {
        const width = Math.max(least, Math.sqrt(area) * (0.5 + 0.3 * k));
        return { width, depth: lay(list, width, 0) };
      });
    });
    const named = measure(["Zone"], ZONE)[1] / PER; // meters a zone's name is high
    let best = { size: Infinity };
    const sets = tried.reduce(
      (list, ways) => list.flatMap((set) => ways.map((way) => [...set, way])),
      [[]],
    );
    for (const set of sets) {
      const width = set.reduce((sum, way) => sum + way.width, 0) + AISLE * (set.length - 1);
      const depth = Math.max(...set.map((way) => way.depth)) + 2 * MARGIN + named;
      const size = Math.max(width / RATIO, depth);
      if (size < best.size) best = { size, set, width, depth };
    }
    const { set, width, depth } = best;
    const [titles, grounds] = [[], []];
    const front = depth / 2 - named - MARGIN; // z of the fields' fronts, all in the middle
    let x = -width / 2;
    set.forEach((way, k) => {
      const [title, list] = zoned[k];
      lay(list, way.width, x);
      for (const e of list) e.at[1] += front - MARGIN;
      const deep = depth - named; // all as deep as the deepest
      grounds.push([x + way.width / 2, front - deep / 2, way.width + 2 * MARGIN, deep, FIELD]);
      titles.push({ lines: [title], size: ZONE, x: x - MARGIN, z: front + 1 });
      x += way.width + AISLE;
    });
    const places = exhibits.map(({ number, at, width, slot, depth }) => [
      ...[number, { at, width, slot, depth }],
    ]);
    const all = new THREE.Box3(); // the fields and their names
    for (const [gx, gz, w, d] of grounds)
      all
        .expandByPoint(point.set(gx - w / 2, 0, gz - d / 2))
        .expandByPoint(point.set(gx + w / 2, 0, gz + d / 2 + named + 1));
    const radius = Math.hypot(width, depth) / 2;
    layout = { titles, grounds, places: new Map(places), all, radius };
  }
  // Puts one, as taken, on its place.
  function seat(e) {
    const middle = e.own.getCenter(new THREE.Vector3());
    const place = new THREE.Vector3(e.at[0] - middle.x, 0, e.at[1] - middle.z); // its origin's
    e.own.translate(place);
    e.own.min.y = Math.max(e.own.min.y, 0); // what is seen
    e.stand.premultiply(matrix.makeTranslation(place));
    e.set.premultiply(matrix);
    e.sphere = e.own.getBoundingSphere(new THREE.Sphere());
    e.sphere.radius = 1.3 * e.sphere.radius + 1; // it moves a little
    e.turn = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, e.heading ?? 0);
  }
  // The quads of a line t meters wide round a place at x, z, w by d meters, outside it.
  const round = ([x, z], w, d, t) => [
    ...[-1, 1].map((s) => [x, z + (s * (d + t)) / 2, w + 2 * t, t]),
    ...[-1, 1].map((s) => [x + (s * (w + t)) / 2, z, t, d]),
  ];
  // One that cannot be shown has an empty place.
  function empty(exhibit) {
    const own = new THREE.Box3(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(2, 0.1, 2));
    const [stand, set] = [new THREE.Matrix4(), new THREE.Matrix4()];
    return Object.assign(exhibit, { own, stand, set, object: null });
  }
  function build() {
    const zoned = zones().map(([title, list]) => [
      title,
      list.map((exhibit) => {
        const e = take(exhibit) ?? empty(exhibit);
        const big = e.own.getSize(new THREE.Vector3());
        const rim = 2 * Math.max(EDGE, RIM * Math.max(big.x, big.z));
        e.width = Math.max(big.x + rim, LEAST);
        e.slot = Math.max(e.width, measure([e.number, e.name])[0] / PER);
        return Object.assign(e, { depth: big.z + rim });
      }),
    ]);
    exhibits = zoned.flatMap(([, list]) => list);
    const same = layout?.places.size === exhibits.length;
    if (!same || exhibits.some((e) => !layout.places.has(e.number))) arrange(zoned);
    for (const e of exhibits) Object.assign(e, layout.places.get(e.number));
    const signs = [...layout.titles];
    for (const e of exhibits) {
      seat(e);
      const [x, z] = e.at;
      signs.push({ lines: [e.number, e.name], x, z: z + e.depth / 2 + SPACE });
    }
    floor.geometry = quads([
      ...layout.grounds,
      ...exhibits.map(({ at: [x, z], width, depth }) => [x, z, width, depth]),
    ]);
    write(signs);
    base.children = [floor, frame, labels, deep];
  }
  // Frees all it made.
  function free() {
    for (const { geometry } of [floor, frame, labels]) geometry.dispose();
    labels.material.map?.dispose();
    exhibits = [];
  }

  // The bar as what is chosen and pinned, the places of those pinned in MAGENTA, the chosen one's
  // in BLUE (framed in MAGENTA if pinned).
  const [number, title, shower, before, which, after, pinner, all, act] =
    bar.querySelectorAll("b, button, span");
  const tint = new THREE.Color();
  function refresh() {
    const places = chosen ? pins.count(chosen.number) : 0;
    const n = chosen?.copies.length ?? 0;
    const k = (picked.get(chosen?.number) ?? 0) + 1;
    number.textContent = chosen ? copyNumber(chosen.number, k, n) : "Showroom";
    const there = exhibits.filter((e) => e.object).length;
    const count = there < exhibits.length ? `${there} of ${exhibits.length}` : there;
    title.textContent = chosen?.name ?? `${count} exhibits`;
    which.parentElement.hidden = !chosen || !!chosen.act;
    all.hidden = !!chosen;
    all.textContent = pins.any() ? "Unpin all" : "Pin all";
    all.ariaPressed = pins.any();
    act.hidden = !chosen?.act;
    act.textContent = chosen?.act?.label ?? "";
    act.ariaPressed = !!chosen?.act?.on();
    before.disabled = after.disabled = n < 2;
    which.textContent = n ? `${k} / ${n}` : "0";
    shower.disabled = pinner.disabled = !places;
    pinner.ariaPressed = !!chosen && pins.has(chosen.number);
    const { color } = floor.geometry.attributes;
    exhibits.forEach((e, n) => {
      const k = n + layout.grounds.length; // the fields' first
      tint.set(e === chosen ? BLUE : pins.has(e.number) ? MAGENTA : e.object ? FLOOR : MISSING);
      for (let i = 4 * k; i < 4 * (k + 1); i++) color.setXYZ(i, tint.r, tint.g, tint.b);
    });
    color.needsUpdate = true;
    frame.visible = !!chosen && pins.has(chosen.number);
  }
  // Chooses one, or none (null), and goes there, or with back over all.
  function choose(exhibit, back = false) {
    const left = chosen;
    chosen = exhibit;
    glide.set(0, 0, 0);
    mark();
    refresh();
    resize();
    if (chosen) fly(moved(chosen));
    else if (left && back) fly(home());
  }
  // The frame round the chosen one, shown if it is pinned (refresh).
  function mark() {
    if (chosen) {
      const { width, depth } = chosen;
      const [x, z] = chosen.at;
      const t = THREE.MathUtils.clamp(0.03 * Math.max(width, depth), 0.6, 1.2); // less than SPACE
      frame.geometry.dispose();
      frame.geometry = quads(round([x, z], width, depth, t));
    }
  }
  const fly = (to) => (goal = { ...to, from: copyView(), t: 0 });
  const copyView = () => ({ target: controls.target.clone(), position: camera.position.clone() });
  // The view over all, as big as fits, from the south.
  const home = () => fit(layout.all, new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT)), ALL, 0);
  // The view of one as big as fits, from the same side.
  const facing = ({ own }) => fit(own, new THREE.Vector3(...VIEW).normalize(), FILL, NEAREST);
  // The view moved to one, looking as it does and as far off its target; further only if it does
  // not fit.
  function moved({ own }) {
    const way = camera.position.clone().sub(controls.target);
    const far = way.length();
    return fit(own, way.divideScalar(far), ALL, far);
  }
  // The view of a box filling fill of the screen above the bar, looking along -way, at least least
  // meters off it and off its target; moved down so its middle is in the middle above the bar, no
  // view offset, so the city's camera sees just the same (Show).
  const [right, up] = [new THREE.Vector3(), new THREE.Vector3()];
  function fit(box, way, fill, least) {
    const center = box.getCenter(new THREE.Vector3());
    right.crossVectors(THREE.Object3D.DEFAULT_UP, way).normalize();
    up.crossVectors(way, right);
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const [tall, dip] = [tan * fill, (tan * low) / size.y];
    const [across, along] = [tall * camera.aspect, tall * (1 - low / size.y)];
    const rise = way.y - dip * up.y; // meters the camera rises per meter further off
    // So far that the target, moved up to CENTER below, is still least off.
    let far = Math.max(least, rise > 0 ? (CENTER - center.y + least * way.y) / rise : 0);
    for (const corner of corners(box)) {
      corner.sub(center);
      const out = Math.max(Math.abs(corner.dot(right)) / across, Math.abs(corner.dot(up)) / along);
      far = Math.max(far, corner.dot(way) + out);
    }
    const target = center.addScaledVector(up, -dip * far);
    const position = target.clone().addScaledVector(way, far);
    // At least CENTER above the floor, so the view stays above it: on the line of sight.
    if (target.y < CENTER) target.lerp(position, (target.y - CENTER) / (target.y - position.y));
    return { target, position };
  }
  const corners = ({ min, max }) =>
    [min.x, max.x].flatMap((x) =>
      [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))),
    );
  shower.addEventListener("click", () => {
    const { look } = chosen;
    if (look) {
      const target = new THREE.Vector3(look.x, look.y, look.z);
      const position = new THREE.Vector3(...VIEW).setLength(look.far).add(target);
      show(false);
      return go({ position, target });
    }
    // The view as it is or goes, if the chosen one is in sight (render's frustum), else one of it,
    // in the city.
    const view = goal ?? (frustum.intersectsSphere(chosen.sphere) ? copyView() : facing(chosen));
    matrix.copy(chosen.stand).invert();
    const [eye, aim] = [view.position, view.target].map((v) => v.clone().applyMatrix4(matrix));
    show(false);
    go({ position: eye, target: aim });
  });
  for (const [button, by] of [
    [before, -1],
    [after, 1],
  ])
    button.addEventListener("click", () => {
      if (!take(chosen, by)) return;
      seat(chosen);
      refresh();
    });
  pinner.addEventListener("click", () => {
    pins.toggle(chosen.number);
    refresh();
  });
  act.addEventListener("click", () => {
    chosen.act.toggle();
    refresh();
  });
  all.addEventListener("click", () => {
    pins.all();
    refresh();
  });

  // A click or tap on an exhibit or its place chooses it, the nearest there; beside all, none. A
  // small one is met by its box, a big one, its box mostly air, only by itself.
  const ray = new THREE.Raycaster();
  function meters({ object, own, stand }) {
    if (!object) return Infinity;
    if (!ray.ray.intersectBox(own, point)) return Infinity;
    const small = own.getSize(extent).length() < SMALL;
    if (small && !own.containsPoint(camera.position)) return point.distanceTo(camera.position);
    const solids = [];
    object.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent) solids.push(o);
    });
    const { ray: here } = ray;
    ray.ray = here.clone().applyMatrix4(matrix.copy(stand).invert()); // in the city
    const [hit] = ray.intersectObjects(solids, false);
    ray.ray = here;
    return hit ? hit.point.applyMatrix4(stand).distanceTo(camera.position) : Infinity;
  }
  function visit({ clientX, clientY }) {
    const at = new THREE.Vector2((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2);
    ray.setFromCamera(at, camera);
    const ground = ray.ray.intersectPlane(GROUND, new THREE.Vector3());
    const onPlace = ({ at: [x, z], width, depth }) =>
      ground && Math.abs(ground.x - x) < width / 2 && Math.abs(ground.z - z) < depth / 2;
    let [found, nearest] = [null, Infinity];
    for (const exhibit of exhibits) {
      let far = meters(exhibit);
      if (onPlace(exhibit)) far = Math.min(far, ground.distanceTo(camera.position));
      if (far < nearest) [found, nearest] = [exhibit, far];
    }
    if (found) choose(found);
    else if (chosen) choose(null);
  }
  element.addEventListener("pointerdown", (e) => {
    pressed.add(e.pointerId);
    glide.set(0, 0, 0);
    goal = null;
    down = e.isPrimary && e.button === 0 ? e : null; // a second finger: no tap
  });
  element.addEventListener("pointerup", (e) => {
    const most = e.pointerType === "mouse" ? 5 : 10; // px
    if (down && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < most) visit(e);
    down = null;
  });
  for (const type of ["pointerup", "pointercancel"])
    element.addEventListener(type, (e) => pressed.delete(e.pointerId));
  element.addEventListener("wheel", () => (goal = null), { passive: true });
  leave.addEventListener("click", () => show(false));
  // No key goes further while it is open; Esc goes back over all, then closes it; →, ↑, D or W
  // chooses the next by number (with none chosen the first), ←, ↓, A or S the one before, all
  // round.
  const STEPS = {
    ...{ ArrowRight: 1, ArrowUp: 1, KeyD: 1, KeyW: 1 },
    ...{ ArrowLeft: -1, ArrowDown: -1, KeyA: -1, KeyS: -1 },
  };
  for (const type of ["keydown", "keyup"])
    addEventListener(
      type,
      (e) => {
        if (!open) return;
        e.stopImmediatePropagation();
        if (type === "keyup" || e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.code === "Escape") return chosen ? choose(null, true) : show(false);
        const by = STEPS[e.code];
        if (!by) return;
        const n = exhibits.length;
        const k = chosen ? exhibits.indexOf(chosen) : by > 0 ? -1 : n;
        choose(exhibits[(k + by + n) % n]);
      },
      { capture: true },
    );

  function show(on) {
    if (on === open) return;
    open = on;
    changed(open); // first, as it sets the sizes measured
    for (const part of [element, leave, bar]) part.hidden = !open;
    if (!open) return free();
    try {
      build();
    } catch (error) {
      show(false);
      throw error;
    }
    const first = !controls;
    if (first) {
      controls = createControls(camera, element); // as the city's, so Show sees the same
    }
    controls.maxTargetRadius = layout.radius;
    const { number } = chosen ?? {};
    chosen = exhibits.find((e) => e.number === number) ?? null; // as it was left
    glide.set(0, 0, 0);
    pressed.clear();
    mark();
    refresh();
    resize();
    if (!first) return;
    const { target, position } = home();
    controls.target.copy(target);
    camera.position.copy(position);
    controls.update();
  }
  // Fits the camera to the screen, and the view to what the bar leaves free (fit).
  function resize() {
    if (size.x === innerWidth && size.y === innerHeight) return;
    const turned = size.x && size.x !== innerWidth;
    size.set(innerWidth, innerHeight);
    low = Math.max(0, size.y - bar.getBoundingClientRect().top); // px
    camera.aspect = size.x / size.y;
    controls.maxDistance = 1.5 * home().position.length();
    if (turned) fly(chosen ? facing(chosen) : home());
  }
  const [frustum, seen] = [new THREE.Frustum(), new THREE.Matrix4()];
  const way = new THREE.Vector3(); // to the sun
  return {
    show,
    // Moves the view dt seconds on.
    update(dt) {
      resize();
      if (goal) {
        // Its distance by factors, so as fast close up as far off.
        const { target, position, from } = goal;
        goal.t = Math.min(1, goal.t + dt / FLIGHT);
        const t = THREE.MathUtils.smootherstep(goal.t, 0, 1);
        const [near, far] = [from, goal].map((v) => v.position.distanceTo(v.target));
        controls.target.lerpVectors(from.target, target, t);
        const start = speed.subVectors(from.position, from.target).divideScalar(near);
        const end = camera.position.subVectors(position, target).divideScalar(far);
        end.lerpVectors(start, end, t).setLength(near * (far / near) ** t);
        end.add(controls.target);
        if (goal.t === 1) goal = null;
      }
      if (!pressed.size) {
        controls.target.addScaledVector(glide, dt);
        camera.position.addScaledVector(glide, dt);
        glide.multiplyScalar(Math.exp(-FRICTION * dt));
      }
      controls.update();
      if (pressed.size && dt > 0)
        glide.lerp(speed.subVectors(controls.target, last).divideScalar(dt), 0.5);
      last.copy(controls.target);
      // Closer than 1 m close up; further from far away, against flicker.
      const r = camera.position.distanceTo(controls.target);
      camera.near = Math.max(Math.min(r / 10, 1), r / 1000);
      controls.zoomSpeed = zoomSpeed(r, pressed.size > 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    render() {
      renderer.render(base, camera);
      renderer.autoClear = false; // over it
      frustum.setFromProjectionMatrix(
        seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      for (const { object, sphere, stand, turn, frame, set } of exhibits) {
        if (!object || !frustum.intersectsSphere(sphere)) continue;
        if (frame) {
          turn.setFromRotationMatrix(frame(stand));
          stand.invert().premultiply(set);
        }
        eye.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, stand);
        eye.matrixWorld.copy(eye.matrixWorldInverse).invert();
        // The sun turned along, so it shines on all from the same side.
        sun.matrixWorld.setPosition(way.copy(sun.position).applyQuaternion(turn));
        object.updateMatrixWorld();
        stage.children = [hemisphere, sun, object];
        renderer.render(stage, eye);
      }
      sun.matrixWorld.setPosition(sun.position);
      renderer.autoClear = true;
    },
  };
}
