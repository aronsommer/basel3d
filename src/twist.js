// Two fingers turned round each other turn the view round its center, as in maps (controls: a
// MapControls on element); their other moves stay the controls' own.
export function twist(controls, element) {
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
