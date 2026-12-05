// The view's controls, the city's and the showroom's alike: dragging moves it; with the right
// button, Cmd, Ctrl, Shift or Alt, or two fingers side by side, it turns; two fingers up and down
// tilt it, two turned round each other turn it too (twist); the wheel and two fingers spread zoom
// towards the pointer, the wheel faster close up (zoomSpeed); never flatter than 1.45 radians from
// straight down, never nearer than 0.25 m.
import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";

export function createControls(camera, element) {
  const controls = new MapControls(camera, element);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.25, zoomToCursor: true });
  Object.assign(controls, { maxPolarAngle: 1.45, minDistance: 0.25 });
  element.addEventListener(
    "pointerdown",
    (e) => (controls.mouseButtons.LEFT = e.altKey ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN),
    { capture: true },
  );
  twist(controls, element);
  return controls;
}
// Scrolling zooms up to twice as fast close up (r: meters to the view's center); dragging (held)
// and touch as usual.
export const zoomSpeed = (r, held) => (held ? 1 : 1 + 50 / (50 + r));

// Meters the view's center is above the ground (terrain or floor) r meters from the camera:
// CENTER from afar, NEAR of r close up, so a drag there moves the ground under the pointer.
export const CENTER = 1;
const NEAR = 0.25;
export const centerAbove = (r) => Math.min(CENTER, NEAR * r);
// Close up, slides the view's center along the line of sight to centerAbove; the picture stays.
// False from afar.
const way = new THREE.Vector3();
export function closeUp(eye, target, ground) {
  way.subVectors(target, eye);
  const r = way.length();
  const far = (eye.y - ground) / (NEAR - way.y / r);
  if (!(far > 0 && NEAR * far < CENTER)) return false;
  target.copy(eye).addScaledVector(way, far / r);
  return true;
}

// Two fingers turned round each other turn the view round its center, as in maps.
function twist(controls, element) {
  const touches = new Map(); // pointerId → [x, y]
  let angle = null; // of the line between the two fingers, radians on the screen
  const between = () => {
    const [[ax, ay], [bx, by]] = touches.values();
    return Math.atan2(by - ay, bx - ax);
  };
  const recount = () => (angle = touches.size === 2 ? between() : null);
  element.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    recount();
  });
  element.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (angle === null) return;
    const now = between();
    const turn = Math.atan2(Math.sin(angle - now), Math.cos(angle - now));
    angle = now;
    if (controls.enabled) controls.rotateLeft(turn); // the near side along with the fingers
  });
  for (const type of ["pointerup", "pointercancel"])
    element.addEventListener(type, (e) => {
      touches.delete(e.pointerId);
      recount();
    });
}
