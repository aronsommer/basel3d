// Vehicle sounds.
import * as THREE from "three";
import { createLoop, playAt } from "./sound.js";

const MASS = 1000; // kilograms, for a hit's impulse: the speed a wall takes off times this

// The sounds of what drives (src/drive.js), its wheels radius meters: engine (its loop with tone's
// options, createLoop), tires (if rolling), landings and hits. Call it each frame; no input
// silences it.
export function createCarSounds(radius, tone = {}, rolling = true) {
  const engine = createLoop("engine", tone);
  const tires = [0, 1, 2, 3].map((n) =>
    createLoop("tires", { ease: 0.15, start: (n + Math.random()) / 4 }),
  );
  const spots = tires.map(() => new THREE.Vector3()); // the wheels in the scene
  const settle = [0, 0, 0, 0]; // seconds till each suspension may thump again
  let spin = 0; // the wheels' radians a second
  let hit = null; // { timeout (seconds it holds), impulse }: the last hit heard
  return (dt, s, input, group, wheels = []) => {
    if (!input) {
      engine.stop();
      for (const tire of tires) tire.stop();
      spin = 0;
      return;
    }
    wheels.forEach((wheel, k) => wheel.getWorldPosition(spots[k]));
    const grounded = !s.fall;
    const braking = input.climb !== 0 && Math.sign(s.speed) === -input.climb;
    if (grounded) spin = s.speed / radius;
    else {
      // The back wheels, half of them, spin up with gas.
      if (input.climb > 0) spin += 12.5 * dt;
      else if (input.climb < 0 && !braking) spin -= 12.5 * dt;
      spin *= Math.max(0, 1 - dt);
    }
    const revs = 0.7 + Math.cbrt(Math.abs(spin)) / 3;
    const gas = input.climb > 0 || (input.climb < 0 && !braking);
    const rate = Math.max(0.7, gas ? (grounded ? 1 : 1.15) * revs : revs / 2);
    if (!s.speed && !input.climb) engine.stop();
    else engine.run(rate, rate / 4, group.position);

    const kmh = Math.abs(s.speed) * 3.6;
    wheels.forEach((_, k) => {
      const roll = grounded ? Math.min(1, kmh / 330) : 0;
      if (rolling) tires[k].run(0.3 + Math.min(0.4, kmh / 800), roll, spots[k]);
      settle[k] -= dt;
      if (settle[k] > 0 || s.landed <= 4) return;
      const [pitch, strength] = [0.7 + 0.1 * Math.random(), Math.min(1, s.landed / 40)];
      playAt("suspension", pitch, strength, spots[k], 0.02 * Math.random());
      settle[k] = 0.1;
    });
    if (hit && (hit.timeout -= dt) <= 0) hit = null;
    const impulse = MASS * s.hit;
    if (impulse > 25 && (!hit || hit.impulse + 100 < impulse)) {
      hit = { timeout: 0.2, impulse };
      const strength = Math.min(impulse / 4000, 1);
      playAt("collision", 0.1 + 0.15 * strength, Math.max(0.3, strength), group.position);
    }
  };
}

// The sound of what flies, played at rate (also its pitch): call it each frame, with null when no
// one flies it.
export function createFlightSound(name, rate = 1) {
  const loop = createLoop(name);
  return (flown) => (flown ? loop.run(rate, 1) : loop.stop());
}
