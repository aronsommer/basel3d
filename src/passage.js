// The Unterer Rheinweg's passage through the Mittlere Brücke's Kleinbasel end, whose walls the
// bridge model has but which swissALTI3D fills up to the deck, with the bank beside it. The
// viewer puts its own ground in its place (createPassage): the passage's floor straight between
// its ends, level across its width and on to the bank's edge, from there falling to the Rhine.
// tools/map.mjs draws its road along it.
import * as THREE from "three";
import { fromWGS84 } from "./geo.js";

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

// The passage in scene meters; terrainAt(x, z): the terrain's height. Gives its first end's middle
// a, its direction (ux, uz), length and half its width; heightAt(x, z): the ground's height, the
// passage's in its area, else the terrain's; meshes(): its ground and wall.
export function createPassage(terrainAt) {
  const { reach } = PASSAGE;
  const [a, b] = PASSAGE.ends.map(([lat, lon]) => fromWGS84(lat, lon));
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  // A scene position's [along, across]: meters from a along the middle and towards the street.
  const local = (x, z) => [(x - a[0]) * ux + (z - a[1]) * uz, (x - a[0]) * uz - (z - a[1]) * ux];
  const point = (t, s) => [a[0] + ux * t + uz * s, a[1] + uz * t - ux * s];
  const half = PASSAGE.width / 2;
  // Per bank point [along, meters from the middle towards the Rhine] (at least to the wall).
  const bank = PASSAGE.bank.map(([lat, lon]) => {
    const [t, s] = local(...fromWGS84(lat, lon));
    return [t, Math.max(-s, half)];
  });
  const [y0, y1] = [a, b].map(([x, z]) => terrainAt(x, z)); // at its ends
  const river = terrainAt(...point(length / 2, -reach)); // the Rhine's surface beside it

  // Its ground at [along, across]: level from the street's wall to the bank's edge, from there
  // falling evenly to the Rhine's surface at its edge; towards its ends and its edge in the water
  // it turns into the terrain.
  function ground(t, s) {
    let edge = bank[0][1];
    for (let i = 1; i < bank.length; i++)
      if (t > bank[i - 1][0])
        edge =
          bank[i - 1][1] +
          (bank[i][1] - bank[i - 1][1]) *
            Math.min((t - bank[i - 1][0]) / (bank[i][0] - bank[i - 1][0]), 1);
    const level = y0 + ((y1 - y0) * t) / length;
    const y =
      level + (river - level) * Math.min(Math.max((-s - edge) / (PASSAGE.water - edge), 0), 1);
    const blend = Math.max(0, 1 - Math.min(t, length - t, s + reach) / PASSAGE.blend);
    return blend ? y + (terrainAt(...point(t, s)) - y) * blend : y;
  }

  function heightAt(x, z) {
    const [t, s] = local(x, z);
    return t >= 0 && t <= length && s <= half && s >= -reach ? ground(t, s) : terrainAt(x, z);
  }

  // Its ground every meter, and a wall on the street's side from there up to the terrain, on the
  // terrain's tiles ({ x0, z0, chunk }); tile(name): the material of the tile under its middle,
  // whose map it shows; water(shader): its material's onBeforeCompile; color: the wall's.
  function meshes({ x0, z0, chunk }, tile, water, color) {
    const [ix, iz] = point(length / 2, 0).map((d, k) => Math.floor((d - [x0, z0][k]) / chunk));
    // Beyond its ends and its edge in the water it reaches UNDER meters on, DROP below the
    // terrain, so no seam shows between them.
    const [UNDER, DROP] = [1, 0.02];
    const [nt, ns] = [Math.ceil(length + 2 * UNDER), Math.ceil(half + reach + UNDER)];
    const position = [];
    const uv = [];
    for (let i = 0; i <= nt; i++)
      for (let j = 0; j <= ns; j++) {
        const t = -UNDER + ((length + 2 * UNDER) * i) / nt;
        const s = half - ((half + reach + UNDER) * j) / ns;
        const [x, z] = point(t, s);
        const inside = t >= 0 && t <= length && s >= -reach;
        position.push(x, inside ? ground(t, s) : terrainAt(x, z) - DROP, z);
        uv.push((x - x0) / chunk - ix, 1 - ((z - z0) / chunk - iz));
      }
    const index = [];
    for (let i = 0; i < nt; i++)
      for (let j = 0; j < ns; j++) {
        const k = i * (ns + 1) + j;
        index.push(k, k + 1, k + ns + 1, k + 1, k + ns + 2, k + ns + 1);
      }
    const floor = new THREE.BufferGeometry();
    floor.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    floor.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    floor.setIndex(index);
    floor.computeVertexNormals();
    // Along the street's side every meter, from its ground up to the terrain; elsewhere it turns
    // into the terrain (ground).
    const walls = [];
    const steps = Math.ceil(length);
    for (let i = 1; i <= steps; i++) {
      const [[xa, za], [xb, zb]] = [i - 1, i].map((k) => point((length * k) / steps, half));
      const [ya, yb] = [i - 1, i].map((k) => ground((length * k) / steps, half));
      const [ta, tb] = [terrainAt(xa, za), terrainAt(xb, zb)];
      walls.push(xa, ya, za, xb, yb, zb, xa, ta, za, xb, yb, zb, xb, tb, zb, xa, ta, za);
    }
    const wall = new THREE.BufferGeometry();
    wall.setAttribute("position", new THREE.Float32BufferAttribute(walls, 3));
    const under = tile(`${ix}_${iz}`);
    const material = new THREE.MeshLambertMaterial({ map: under.map });
    Object.defineProperty(material, "map", { get: () => under.map });
    material.onBeforeCompile = water;
    material.customProgramCacheKey = under.customProgramCacheKey;
    return [
      new THREE.Mesh(floor, material),
      new THREE.Mesh(
        wall,
        new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide }),
      ),
    ];
  }

  return { a, ux, uz, length, half, heightAt, meshes };
}
