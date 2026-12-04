// All this browser keeps between visits (localStorage), each under "basel3d." and its name:
// devPanel, pointsPanel, names, aim, sound and night "1" (on) or "0"; view the layer shown (city,
// map or aerial); points the Points panel's marks (src/points.js); destroyed { models, numbers }
// and lastHash the view's URL (src/main.js).
// Where storage is blocked nothing is kept and nothing read.
const PREFIX = "basel3d.";
// Its value, or null.
export function recall(name) {
  try {
    return localStorage.getItem(PREFIX + name);
  } catch {
    return null;
  }
}
// Keeps a value, or forgets it (null); whether it could.
export function keep(name, value) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + name);
    else localStorage.setItem(PREFIX + name, value);
    return true;
  } catch {
    return false;
  }
}
// A tick's, kept as "1" or "0".
export const recallOn = (name) => recall(name) === "1";
export const keepOn = (name, on) => keep(name, on ? "1" : "0");
