// What shots can hit and one can fly into, one rule for all (src/main.js has the list): hit, they
// fly apart (src/explosions.js), their lights and all, and are back in their places GONE seconds
// later. Shots follow those moving, and only on them the crosshair is red.
import * as THREE from "three";

const GONE = 20; // seconds
const MOVING = 5; // meters a second or more; a hovering UFO bobs at less
const BLASTS = 12; // at most, of one with spheres
// Aimed at within this share of its extent, or so far off on the screen (meters per meter away).
const [BODY, NEAR] = [0.6, 0.012];
// Flown into within these shares of its extent and of a sphere of it (spheres).
const [TOUCH, INTO] = [0.3, 0.7];

// crafts: each { group, … }, marked gone and moving while it is; spheres(): what to hit of it as [middle,
// radius] each, if not its middle and extent; still: never moving, but swaying; blast: meters across its
// blasts, with spheres. explosions: src/explosions.js's.
export function createTargets(crafts, explosions) {
  const [box, sphere, middle] = [new THREE.Box3(), new THREE.Sphere(), new THREE.Vector3()];
  const targets = crafts.map((craft) => {
    const { group } = craft;
    group.updateWorldMatrix(true, true);
    const size = box.setFromObject(group).getBoundingSphere(sphere).radius / group.scale.x;
    const at = group.getWorldPosition(new THREE.Vector3());
    return { craft, size, at, velocity: new THREE.Vector3(), left: 0 };
  });
  return {
    // The craft (but `except`) first aimed at from origin along direction (unit) within range
    // meters, and the point on that line abreast of it: [point, craft]; else null.
    aim(origin, direction, range, except) {
      let [best, nearest] = [null, range];
      const look = (craft, at, radius) => {
        const along = middle.copy(at).sub(origin).dot(direction);
        const reach = Math.max(radius, NEAR * along);
        if (along <= 0 || along >= nearest + reach) return;
        const off = middle.addScaledVector(direction, -along).lengthSq();
        if (off < reach * reach) [best, nearest] = [craft, along];
      };
      for (const { craft, size, at } of targets) {
        if (craft === except || craft.gone) continue;
        const extent = size * craft.group.scale.x;
        if (!craft.spheres) {
          look(craft, at, BODY * extent);
          continue;
        }
        // Its spheres only if the line comes near enough to any.
        const along = Math.max(0, middle.copy(at).sub(origin).dot(direction));
        const off = middle.addScaledVector(direction, -along).length();
        if (off > 2 * extent + NEAR * (along + 2 * extent)) continue;
        for (const [part, radius] of craft.spheres()) look(craft, part, radius);
      }
      return best && [origin.clone().addScaledVector(direction, nearest), best];
    },
    // The craft (but `except`) that one at a scene point, radius meters round, touches; else null.
    touched(point, radius, except) {
      const near = (at, r) => at.distanceToSquared(point) < (r + radius) ** 2;
      const found = targets.find(({ craft, size, at }) => {
        if (craft === except || craft.gone) return false;
        const extent = size * craft.group.scale.x;
        if (!craft.spheres) return near(at, TOUCH * extent);
        if (!near(at, 2 * extent)) return false;
        return craft.spheres().some(([part, r]) => near(part, INTO * r));
      });
      return found?.craft ?? null;
    },
    // Blows a craft up, unless it is gone already or is the one flown (but if it crashes itself).
    hit(craft, flown) {
      const target = targets.find((t) => t.craft === craft);
      if (!target || craft.gone || craft === flown) return;
      const { group } = craft;
      group.updateWorldMatrix(true, true);
      if (craft.spheres) {
        const all = craft.spheres();
        const every = Math.ceil(all.length / BLASTS);
        const points = all.filter((_, k) => k % every === 0).map(([at]) => at.clone());
        explosions.burstApart(group, points, craft.blast ?? 50);
      } else explosions.crash(target.at.clone(), group, target.velocity.clone().setY(0));
      craft.gone = true;
      group.visible = false;
      target.left = GONE;
    },
    // After all have moved this frame, dt seconds on.
    update(dt) {
      for (const target of targets) {
        const { craft, at, velocity } = target;
        craft.group.getWorldPosition(middle);
        if (dt) velocity.copy(middle).sub(at).divideScalar(dt);
        at.copy(middle);
        craft.moving = !craft.still && velocity.length() > MOVING;
        if (!craft.gone || (target.left -= dt) > 0) continue;
        craft.gone = false;
        craft.group.visible = true;
      }
    },
  };
}
