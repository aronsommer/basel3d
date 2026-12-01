// The showroom, "Showroom" in the menu: exhibits side by side in their real sizes, over all else.
// None is built again: each stays where it is in the city and is drawn by a camera moved and turned
// as if it stood at its place here, all into one picture.
import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { MAGENTA } from "./lines.js";

const [GAP, LEAST] = [3, 5]; // meters between exhibits, and one's place is wide at least
const LABEL = 2.5; // meters before an exhibit kept for its label
const ROOM = 0.1; // of its size, between a big exhibit and the next, if more than GAP
const [WORDS, HEADING] = [5, 9]; // meters kept for a section's and a zone's title
const TALL = 25; // meters, from which one stands behind (north of) its zone's others
const HIGH = 15; // from which its row is behind its section's others
const RATIO = 1.3; // of the width of all to its depth
const WIDTHS = 8; // how many widths of a zone are tried
const MISSING = 0xb3261e; // the place of one that cannot be shown
const AISLE = 16; // meters between zones
const [LINE, RULE, MARGIN] = [0xe4e8ec, 0.3, 4]; // round a zone and over a section: color, meters wide; off them
const EDGE = 0.5; // meters round an exhibit its place is wider
const [FLOOR, PLACE] = [0xa9b0b6, 0x7d858c];
// A label's number's and name's letters and its margin (px), px per meter: as the museum's
// (src/museum.js), half as big; a section's title's is TITLE, a zone's ZONE times as big. All in an image ACROSS px wide, APART
// px from each other.
const [BIG, FINE, PAD, PER] = [32, 16, 10, 40];
const [TITLE, ZONE, ACROSS, APART] = [2, 4, 2048, 4];
const FLIGHT = 0.6; // seconds the view takes to another
const [FILL, NEAREST] = [0.42, 8]; // of the free screen a chosen exhibit fills; meters off, at least
const SMALL = 12; // meters across, up to which an exhibit is met by its box
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0));
const VIEW = [0.5, 0.4, 1]; // from where a chosen one is seen: east, up and south of it
const FRICTION = 3; // per second: how fast it stops gliding after a drag
const SIZE = 4000; // meters, the floor's side
const [FOV, TILT] = [55, 0.9]; // degrees; radians from straight down at first

// The view moves, turns and zooms freely as over the city. One chosen is seen from the same side at
// first; from there one steps to the one next to it on any side.
// element: lies over the scene and takes the pointer; leave: the button to close it; bar: the chosen
// one's number, name and buttons, steps: those to step (index.html); sky, sun, hemisphere: the city's.
// zones(): when it opens, [title, [title, exhibits, how many of them first in one row] each section] (as src/sections.js's),
// an exhibit { number, name, copies: those in the city (none: missing), one shown at
// a time, act: { label, on(), toggle() }, a button of its own }, a copy { object; x, y, z, heading: its
// origin and its turn from south, or frame(out): both, as a Matrix4, for one that moves; slope: meters
// the ground rises there per meter east and south, taken out here; around: x, z and the meters round
// there it moves in; room: meters more its moving takes;
// grounded: whether it stands on its lowest point; look: { x, y, z, far } to see it from in the city, if
// it stands otherwise here }. changed(open) as it does or closes; pins: { count, has, toggle (of a
// number), any, all }; go({ position, target }): shows the city from there.
export function createShowroom(options) {
  const { renderer, sky, sun, hemisphere, element, leave, bar, steps, zones, changed, pins, go } =
    options;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 5000);
  const eye = new THREE.PerspectiveCamera(); // camera as an exhibit sees it
  eye.matrixWorldAutoUpdate = false;
  const base = new THREE.Scene(); // the sky, the floor and the labels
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
  const [middle, extent] = [new THREE.Vector3(), new THREE.Vector3()];
  function stood(copy) {
    const { object, x, y, z, heading = 0, slope: [a, b] = [0, 0], around, room = 0 } = copy;
    const stand = new THREE.Matrix4();
    if (copy.frame) copy.frame(stand).invert();
    else
      stand
        .makeRotationY(-heading)
        .multiply(matrix.set(1, 0, 0, 0, -a, 1, -b, 0, 0, 0, 1, 0, 0, 0, 0, 1))
        .multiply(matrix.makeTranslation(-x, -y, -z));
    const own = new THREE.Box3();
    let radius = 0; // meters it reaches from its origin
    let foot = Infinity; // its lowest point, but people's, whose limbs are bent only when drawn
    object.updateWorldMatrix(true, true, true); // the ships' are not seen as changed
    object.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent) return;
      const { position, piece } = o.geometry.attributes;
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) o.getMatrixAt(i, matrix).premultiply(o.matrixWorld);
        else matrix.copy(o.matrixWorld);
        matrix.premultiply(stand);
        for (let k = 0; k < position.count; k++) {
          point.fromBufferAttribute(position, k).applyMatrix4(matrix);
          own.expandByPoint(point);
          if (!piece) foot = Math.min(foot, point.y);
          radius = Math.max(radius, Math.hypot(point.x, point.z));
        }
      }
    });
    if (own.isEmpty() || !Number.isFinite(radius)) return null; // gone with its building, or broken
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
    own.expandByVector(point.set(room, 0, room));
    return { stand: stand.premultiply(set), set, own };
  }
  // Takes the copy of an exhibit by after the one shown (number → which, kept), or the next one there,
  // some may be gone with their building; null if all are.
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
  // Those of a section in rows within width from x, z on, east and south, in their order, their fronts
  // in line, those with a high one first; the z after them.
  function lay(list, width, from, z) {
    const rows = [];
    let x = Infinity;
    for (const e of list) {
      if (x + e.slot > from + width) {
        x = from;
        rows.push([]);
      }
      e.at = [x + e.slot / 2, 0];
      x += e.slot + e.gap;
      rows.at(-1).push(e);
    }
    const high = (row) => row.some((e) => e.tall > HIGH);
    rows.sort((one, other) => high(other) - high(one));
    for (const row of rows) {
      z += Math.max(...row.map((e) => e.depth));
      for (const e of row) e.at[1] = z - e.depth / 2;
      z += LABEL + GAP;
    }
    return z;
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
  // Both in one plane, so without depth, which deep adds after, hiding what is below the floor.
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
  // Round the chosen one's place.
  const frame = new THREE.Mesh(
    undefined,
    new THREE.MeshBasicMaterial({ ...flat, toneMapped: false }),
  );
  [frame.renderOrder, labels.renderOrder, deep.renderOrder] = [1, 2, 3];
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
  // Where all stands, kept, so it is the same each time, however they have moved meanwhile: { titles
  // (signs), places: number → its { at, width, slot (its
  // label's too), depth }, rules: the lines (quads), radius }.
  let layout = null;
  // The zones from west to east, in each the tall ones in the north (by number), so they
  // hide none, the others south of them, section below section in rows from the west; as wide each as
  // brings all closest together.
  function arrange(measured) {
    const tried = measured.map(([, sections]) => {
      const tall = sections.flatMap(([, list]) => list.filter((e) => e.tall > TALL));
      const rest = sections
        .map(([title, list, row]) => [title, list.filter((e) => e.tall <= TALL), row])
        .filter(([, list]) => list.length);
      const area = rest
        .flatMap(([, list]) => list)
        .reduce((sum, e) => sum + (e.slot + e.gap) * (e.depth + LABEL + GAP), 0);
      const least = Math.max(
        30,
        ...tall.map((e) => e.slot + e.gap),
        ...rest.flatMap(([, list]) => list.map((e) => e.slot + 2 * GAP)),
        // Its first in one row.
        ...rest.map(([, list, row]) =>
          list.slice(0, row).reduce((sum, e) => sum + e.slot + e.gap, 0),
        ),
      );
      const ways = Array.from({ length: WIDTHS }, (_, k) => {
        const width = Math.max(least, Math.sqrt(area) * (0.5 + 0.3 * k));
        return { width, put: (x) => place(tall, rest, width, x) };
      });
      return ways.map((way) => ({ ...way, ...way.put(0) }));
    });
    // A zone's tall ones from z = 0 north, the others from there south; { north, south, titles }.
    function place(tall, rest, width, left) {
      const lines = [[]];
      let x = 0;
      for (const e of tall) {
        const wide = e.slot + e.gap;
        if (x && x + wide > width) [x, lines[lines.length]] = [0, []];
        e.at = [left + x + e.slot / 2, 0];
        x += wide;
        lines.at(-1).push(e);
      }
      let north = 0;
      for (const line of lines.toReversed()) {
        if (!line.length) continue;
        north += LABEL + GAP;
        for (const e of line) e.at[1] = -north - e.depth / 2;
        north += Math.max(...line.map((e) => e.depth)) + GAP;
      }
      let z = HEADING;
      const rules = []; // quads
      const titles = rest.map(([title, list]) => {
        const sign = { lines: [title], size: TITLE, x: left, z };
        rules.push([left + width / 2, z - 1, width, RULE, LINE]);
        z = lay(list, width, left, z + WORDS) + GAP;
        return sign;
      });
      return { north, south: z, titles, rules };
    }
    let best = { size: Infinity };
    const sets = tried.reduce(
      (list, ways) => list.flatMap((set) => ways.map((way) => [...set, way])),
      [[]],
    );
    for (const set of sets) {
      const width = set.reduce((sum, way) => sum + way.width, 0) + AISLE * (set.length - 1);
      const north = Math.max(...set.map((way) => way.north));
      const depth = north + Math.max(...set.map((way) => way.south));
      const size = Math.max(width / RATIO, depth);
      if (size < best.size) best = { size, set, width, north, depth };
    }
    const { set, width, north, depth } = best;
    const titles = [];
    const rules = [];
    let x = -width / 2;
    const down = north - depth / 2;
    set.forEach((way, k) => {
      const done = way.put(x);
      titles.push({ lines: [measured[k][0]], size: ZONE, x, z: 0 }, ...done.titles);
      const [w, n, d] = [way.width + 2 * MARGIN, -north - MARGIN, depth + 2 * MARGIN];
      const middle = x + way.width / 2;
      rules.push(
        ...done.rules,
        ...[n, n + d].map((z) => [middle, z, w, RULE, LINE]),
        ...[-w / 2, w / 2].map((off) => [middle + off, n + d / 2, RULE, d, LINE]),
      );
      x += way.width + AISLE;
    });
    for (const sign of titles) sign.z += down;
    for (const rule of rules) rule[1] += down;
    for (const e of exhibits) e.at[1] += down;
    const places = exhibits.map(({ number, at, width, slot, depth }) => [
      ...[number, { at, width, slot, depth }],
    ]);
    layout = { titles, rules, places: new Map(places), radius: Math.hypot(width, depth) / 2 };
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
  // One that cannot be shown has an empty place.
  function empty(exhibit) {
    const own = new THREE.Box3(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(2, 0.1, 2));
    const [stand, set] = [new THREE.Matrix4(), new THREE.Matrix4()];
    return Object.assign(exhibit, { own, stand, set, object: null, color: MISSING });
  }
  function build() {
    const measured = zones().map(([title, list]) => [
      title,
      list.map(([name, all, row]) => [
        name,
        all.map((exhibit) => {
          const e = take(Object.assign(exhibit, { color: PLACE })) ?? empty(exhibit);
          const big = e.own.getSize(new THREE.Vector3());
          e.gap = Math.max(GAP, ROOM * Math.max(big.x, big.y, big.z));
          e.width = Math.max(big.x, LEAST);
          e.slot = Math.max(e.width, measure([e.number, e.name])[0] / PER);
          return Object.assign(e, { depth: big.z, tall: big.y });
        }),
        row,
      ]),
    ]);
    exhibits = measured.flatMap(([, list]) => list.flatMap(([, all]) => all));
    const same = layout?.places.size === exhibits.length;
    if (!same || exhibits.some((e) => !layout.places.has(e.number))) arrange(measured);
    for (const e of exhibits) Object.assign(e, layout.places.get(e.number));
    const signs = [...layout.titles];
    for (const e of exhibits) {
      seat(e);
      const [x, z] = e.at;
      signs.push({ lines: [e.number, e.name], x, z: z + e.depth / 2 + EDGE + 0.2 });
    }
    floor.geometry = quads([
      [0, 0, SIZE, SIZE, FLOOR],
      ...exhibits.map(({ at: [x, z], width: w, depth: d, color }) => [
        ...[x, z, w + 2 * EDGE, d + 2 * EDGE, color],
      ]),
      ...layout.rules,
    ]);
    write(signs);
    base.children = [sky, floor, frame, labels, deep];
  }
  // Frees all it made.
  function free() {
    for (const { geometry } of [floor, frame, labels]) geometry.dispose();
    labels.material.map?.dispose();
    exhibits = [];
  }

  // The bar as what is chosen and pinned, the places of those pinned in MAGENTA.
  const [number, title, shower, before, which, after, pinner, all, act] =
    bar.querySelectorAll("b, button, span");
  const tint = new THREE.Color();
  function refresh() {
    const places = chosen ? pins.count(chosen.number) : 0;
    number.textContent = chosen?.number ?? "Showroom";
    const there = exhibits.filter((e) => e.object).length;
    const count = there < exhibits.length ? `${there} of ${exhibits.length}` : there;
    title.textContent = chosen?.name ?? `${count} exhibits`;
    which.parentElement.hidden = !chosen || !!chosen.act;
    all.hidden = !!chosen;
    act.hidden = !chosen?.act;
    act.textContent = chosen?.act?.label ?? "";
    act.ariaPressed = !!chosen?.act?.on();
    const n = chosen?.copies.length ?? 0;
    before.disabled = after.disabled = n < 2;
    which.textContent = n ? `${(picked.get(chosen.number) ?? 0) + 1} / ${n}` : "0";
    shower.disabled = pinner.disabled = !places;
    pinner.ariaPressed = !!chosen && pins.has(chosen.number);
    all.ariaPressed = pins.any();
    const { color } = floor.geometry.attributes;
    exhibits.forEach((e, n) => {
      const k = n + 1; // the floor first
      tint.set(pins.has(e.number) ? MAGENTA : e.color);
      for (let i = 4 * k; i < 4 * (k + 1); i++) color.setXYZ(i, tint.r, tint.g, tint.b);
    });
    color.needsUpdate = true;
  }
  // Chooses one, or none (null), and goes there, or back to all.
  function choose(exhibit) {
    const left = chosen;
    chosen = exhibit;
    glide.set(0, 0, 0);
    mark();
    refresh();
    resize();
    if (chosen) fly(facing(chosen));
    else if (left) fly(home());
  }
  // The frame round the chosen one.
  function mark() {
    frame.visible = !!chosen;
    if (chosen) {
      const { width, depth } = chosen;
      const [x, z] = chosen.at;
      const t = Math.max(0.25, 0.015 * Math.max(width, depth));
      const [w, d] = [width + 2 * EDGE, depth + 2 * EDGE];
      frame.geometry.dispose();
      frame.geometry = quads([
        ...[-1, 1].map((s) => [x, z + (s * (d + t)) / 2, w + 2 * t, t]),
        ...[-1, 1].map((s) => [x + (s * (w + t)) / 2, z, t, d]),
      ]);
    }
  }
  const fly = (to) => (goal = { ...to, from: copyView(), t: 0 });
  const copyView = () => ({ target: controls.target.clone(), position: camera.position.clone() });
  // The view of all, at first and back from one.
  function home() {
    const { radius } = layout;
    const aspect = Math.min(1, innerWidth / innerHeight);
    const far = radius / Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / aspect;
    const position = new THREE.Vector3(0, far * Math.cos(TILT), far * Math.sin(TILT));
    return { target: new THREE.Vector3(), position };
  }
  // The view of one as big as fits.
  const [right, up] = [new THREE.Vector3(), new THREE.Vector3()];
  function facing({ own }) {
    const target = own.getCenter(new THREE.Vector3());
    const way = new THREE.Vector3(...VIEW).normalize();
    right.crossVectors(THREE.Object3D.DEFAULT_UP, way).normalize();
    up.crossVectors(way, right);
    const tall = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * FILL;
    const [across, along] = [tall * camera.aspect, tall * (1 - low / size.y)];
    let far = NEAREST;
    for (const corner of corners(own)) {
      corner.sub(target);
      const out = Math.max(Math.abs(corner.dot(right)) / across, Math.abs(corner.dot(up)) / along);
      far = Math.max(far, corner.dot(way) + out);
    }
    return { target, position: target.clone().addScaledVector(way, far) };
  }
  const corners = ({ min, max }) =>
    [min.x, max.x].flatMap((x) =>
      [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))),
    );
  // Chooses the one next to the chosen one along x (axis 0) or z (1), way 1 (east, south) or -1: the
  // nearest beside it, less so the further off its line; past the last the furthest the other way; if
  // none is chosen, the one nearest to the view's middle.
  const nearest = (list, off) => choose(list.reduce((best, e) => (off(e) < off(best) ? e : best)));
  const half = ({ width, depth }, axis) => (axis ? depth : width) / 2;
  function step(axis, way) {
    const { x, z } = controls.target;
    if (!chosen) return nearest(exhibits, ({ at }) => Math.hypot(at[0] - x, at[1] - z));
    const apart = (e, k) => e.at[k] - chosen.at[k];
    const ahead = (e) => way * apart(e, axis) - half(e, axis) - half(chosen, axis);
    const off = (e) => {
      const across = Math.abs(apart(e, 1 - axis));
      const beside = Math.max(0, across - half(e, 1 - axis) - half(chosen, 1 - axis));
      return ahead(e) + 3 * beside + 0.1 * across;
    };
    const others = exhibits.filter((e) => e !== chosen);
    const there = others.filter((e) => ahead(e) > 0);
    nearest(there.length ? there : others, off);
  }
  const STEPS = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [1, -1],
    ArrowDown: [1, 1],
  };
  Object.assign(STEPS, {
    ...{ KeyA: STEPS.ArrowLeft, KeyD: STEPS.ArrowRight },
    ...{ KeyW: STEPS.ArrowUp, KeyS: STEPS.ArrowDown },
  });
  for (const button of steps.children)
    button.addEventListener("click", () => step(...STEPS[button.dataset.key]));
  // Whether a view's target is at the chosen one.
  function onChosen(target) {
    const { own } = chosen;
    return target.distanceTo(own.getCenter(middle)) < 0.25 * own.getSize(extent).length();
  }
  shower.addEventListener("click", () => {
    const { look } = chosen;
    if (look) {
      const target = new THREE.Vector3(look.x, look.y, look.z);
      const position = new THREE.Vector3(...VIEW).setLength(look.far).add(target);
      show(false);
      return go({ position, target });
    }
    let view = goal ?? copyView();
    if (!onChosen(view.target)) view = facing(chosen);
    matrix.copy(chosen.stand).invert(); // in the city
    const [position, target] = [view.position, view.target].map((v) =>
      v.clone().applyMatrix4(matrix),
    );
    show(false);
    go({ position, target });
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

  // A click or tap on an exhibit, its place or its label chooses it, the nearest there; beside, none. A small one is
  // met by its box, a big one, its box mostly air, only by itself.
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
    const onPlace = ({ at: [x, z], slot, depth }) =>
      ground &&
      Math.abs(ground.x - x) < slot / 2 + EDGE &&
      Math.abs(ground.z - z - LABEL / 2) < (depth + LABEL) / 2 + EDGE;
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
  // No key goes further while it is open; the arrows or A, D, W and S
  // step, Esc goes back to all, then closes it.
  for (const type of ["keydown", "keyup"])
    addEventListener(
      type,
      (e) => {
        if (!open) return;
        e.stopImmediatePropagation();
        if (type === "keyup") return;
        const to = STEPS[e.code];
        if (to && !e.metaKey && !e.ctrlKey && !e.altKey) step(...to);
        if (e.code !== "Escape") return;
        if (chosen) choose(null);
        else show(false);
      },
      { capture: true },
    );

  function show(on) {
    if (on === open) return;
    open = on;
    changed(open); // first, as it sets the sizes measured
    for (const part of [element, leave, bar, steps]) part.hidden = !open;
    if (!open) return free();
    try {
      build();
    } catch (error) {
      show(false);
      throw error;
    }
    if (!controls) {
      controls = new MapControls(camera, element);
      const { position } = home();
      Object.assign(controls, { enableDamping: true, dampingFactor: 0.25 });
      Object.assign(controls, { maxPolarAngle: 1.5, minDistance: 1, zoomToCursor: true });
      controls.maxTargetRadius = layout.radius;
      camera.position.copy(position);
    }
    const { number } = chosen ?? {};
    chosen = exhibits.find((e) => e.number === number) ?? null;
    glide.set(0, 0, 0);
    pressed.clear();
    mark();
    refresh();
  }
  // Fits the camera to the screen, the view's middle to what the bar leaves free.
  function resize() {
    if (size.x === innerWidth && size.y === innerHeight) return;
    const turned = size.x && size.x !== innerWidth;
    size.set(innerWidth, innerHeight);
    low = Math.max(0, size.y - bar.getBoundingClientRect().top); // px
    camera.aspect = size.x / size.y;
    controls.maxDistance = 1.5 * home().position.length();
    camera.setViewOffset(size.x, size.y, 0, low / 2, size.x, size.y);
    if (turned && chosen) fly(facing(chosen));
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
