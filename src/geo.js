// Scene units are meters: x = east, z = south, y = altitude; origin at LV95 E 2611000 / N 1267400.
export const LV95 = [2611000, 1267400]; // E, N of the scene's origin

// WGS84 <-> LV95 by swisstopo's rigorous formulas (to a few cm, each the other's inverse), used by
// the viewer and the converters (tools/osm.mjs) alike: WGS84 on its ellipsoid (GRS80) to earth-
// centered coordinates, shifted to CH1903+ (Bessel), to its latitude and longitude, projected
// onto the plane (Swiss oblique Mercator). Heights are not converted: points lie on the ellipsoid.
const RAD = Math.PI / 180;
const GRS80 = { a: 6378137, e2: 0.0066943800229 };
const BESSEL = { a: 6377397.155, e2: 0.006674372230614 };
const SHIFT = [674.374, 15.056, 405.346]; // meters, CH1903+ → WGS84
const E = Math.sqrt(BESSEL.e2);
const LAMBDA0 = (7 + 26 / 60 + 22.5 / 3600) * RAD; // Bern
const R = 6378815.904; // meters, the projection sphere's radius
const ALPHA = 1.00072913843038;
const B0 = (46 + 54 / 60 + 27.83324844 / 3600) * RAD;
const K = 0.0030667323772751;

const toCartesian = (phi, lambda, { a, e2 }) => {
  const n = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  return [
    n * Math.cos(phi) * Math.cos(lambda),
    n * Math.cos(phi) * Math.sin(lambda),
    n * (1 - e2) * Math.sin(phi),
  ];
};
const toGeographic = ([x, y, z], { a, e2 }) => {
  const p = Math.hypot(x, y);
  let phi = Math.atan2(z, p * (1 - e2));
  for (let i = 0; i < 5; i++) {
    const n = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
    phi = Math.atan2(z + e2 * n * Math.sin(phi), p);
  }
  return [phi, Math.atan2(y, x)];
};

// WGS84 degrees → scene x, z.
export function fromWGS84(lat, lon) {
  const [x, y, z] = toCartesian(lat * RAD, lon * RAD, GRS80);
  const [phi, lambda] = toGeographic([x - SHIFT[0], y - SHIFT[1], z - SHIFT[2]], BESSEL);
  const s =
    ALPHA * Math.log(Math.tan(Math.PI / 4 + phi / 2)) -
    ((ALPHA * E) / 2) * Math.log((1 + E * Math.sin(phi)) / (1 - E * Math.sin(phi))) +
    K;
  const b = 2 * (Math.atan(Math.exp(s)) - Math.PI / 4);
  const l = ALPHA * (lambda - LAMBDA0);
  const across = Math.atan(Math.sin(l) / (Math.sin(B0) * Math.tan(b) + Math.cos(B0) * Math.cos(l)));
  const up = Math.asin(Math.cos(B0) * Math.sin(b) - Math.sin(B0) * Math.cos(b) * Math.cos(l));
  const [e, n] = [
    2600000 + R * across,
    1200000 + (R / 2) * Math.log((1 + Math.sin(up)) / (1 - Math.sin(up))),
  ];
  return [e - LV95[0], LV95[1] - n];
}

// Scene x, z → WGS84 degrees [latitude, longitude].
export function toWGS84(x, z) {
  const across = (x + LV95[0] - 2600000) / R;
  const up = 2 * (Math.atan(Math.exp((LV95[1] - z - 1200000) / R)) - Math.PI / 4);
  const b = Math.asin(Math.cos(B0) * Math.sin(up) + Math.sin(B0) * Math.cos(up) * Math.cos(across));
  const l = Math.atan(
    Math.sin(across) / (Math.cos(B0) * Math.cos(across) - Math.sin(B0) * Math.tan(up)),
  );
  const lambda = LAMBDA0 + l / ALPHA;
  let phi = b;
  for (let i = 0; i < 6; i++) {
    const s =
      (Math.log(Math.tan(Math.PI / 4 + b / 2)) - K) / ALPHA +
      E * Math.log(Math.tan(Math.PI / 4 + Math.asin(E * Math.sin(phi)) / 2));
    phi = 2 * Math.atan(Math.exp(s)) - Math.PI / 2;
  }
  const [cx, cy, cz] = toCartesian(phi, lambda, BESSEL);
  const [lat, lon] = toGeographic([cx + SHIFT[0], cy + SHIFT[1], cz + SHIFT[2]], GRS80);
  return [lat / RAD, lon / RAD];
}
