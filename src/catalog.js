// The catalog: all that is placed in the city (INVENTORY.md), by number (CATALOG, at the end); first
// the kinds it is made of (KINDS): each its places in the city and make(places, city), which builds
// it there and returns { objects: for the scene, one per place (an object or an array of them), …
// what else others need of it }; city: what the maker takes from src/main.js. src/main.js builds
// each number at its places (build); those without a kind it builds itself. fixed, ground, sized: how
// the Transform tool's changes apply (src/placed.js).
import * as THREE from "three";
import { AIRLINERS, createHelicopter, createPlanes } from "./aircraft.js";
import { createAmbulances } from "./ambulance.js";
import { createBasilisk } from "./basilisk.js";
import { createBike } from "./bike.js";
import { FLOCKS, createBirds } from "./birds.js";
import { createBoats } from "./boats.js";
import { createCargoBikes } from "./cargobike.js";
import { createCatCars } from "./catcar.js";
import { createCranes } from "./crane.js";
import CRANES from "./cranes-data.js";
import { createDinos } from "./dino.js";
import { createDrones } from "./drone.js";
import { createClique } from "./fasnacht.js";
import { LANDINGS, createFerries } from "./ferries.js";
import { createFireTrucks } from "./firetruck.js";
import { createTraining } from "./football.js";
import { createFountains } from "./fountains.js";
import { LV95, fromWGS84 } from "./geo.js";
import { createJet } from "./jet.js";
import { createM41s } from "./m41.js";
import { createMotorcycles } from "./motorcycle.js";
import { FERRY } from "./museum.js";
import { TOSS, TOSS_HAND, createCrowd, createPeople, mix } from "./people.js";
import { applyMoves } from "./placed.js";
import { createPolice } from "./police.js";
import { createQuads } from "./quad.js";
import { createRega } from "./rega.js";
import { createSerpent } from "./serpent.js";
import { FOUNTAINS } from "./sites-data.js";
import { createTanks } from "./tank.js";
import { createTripoint } from "./tripoint.js";
import { PLACE as UFO, createUfo } from "./ufo.js";
import { createUnicorns } from "./unicorn.js";
import { createXrts } from "./xrt.js";
import { createSwans, createZoo } from "./zoo.js";

const at = (lat, lon) => {
  const [x, z] = fromWGS84(lat, lon);
  return { x, z };
};
const lv95 = ([e, n]) => ({ x: e - LV95[0], z: LV95[1] - n });
// The middle of scene points ({ x, z }).
const middleOf = (points) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
// These points moved with their middle to a place, turned by its turn about it.
function moved(points, middle, { x, z, turn = 0 }) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return points.map((p) => {
    const [dx, dz] = [p.x - middle.x, p.z - middle.z];
    const heading = p.heading === undefined ? {} : { heading: p.heading + turn };
    return { ...p, x: x + dx * c + dz * s, z: z - dx * s + dz * c, ...heading };
  });
}

// The old man in a cap sitting on a cloth (P11), tilted forward with the slope, tossing bread to
// a swan family that looks at him: a cygnet among its parents. Each swan meters east and south of
// him, as on the Rhine's bank in St. Johann, and its size; elsewhere turned by turn radians about
// him.
const FEEDER = at(47.565769, 7.583682);
const FAMILY = [
  [47.565728, 7.583768, 1.5],
  [47.565772, 7.583778, 0.9],
  [47.565823, 7.583725, 1.5],
].map(([lat, lon, size]) => {
  const { x, z } = at(lat, lon);
  return [x - FEEDER.x, z - FEEDER.z, size];
});
const OLD_MAN = {
  body: "man",
  skin: 0xe8c4a8,
  hair: 0xd0d0d0,
  top: 0x6b5a45,
  bottom: 0x8a8070,
  shoes: 0x3a2a1c,
  hat: 0x2f3b4c,
  head: "cap",
};
function feeder({ x, z, turn = 0 }, { heightAt, towel, TOWEL, danger }) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const family = FAMILY.map(([dx, dz, size]) => {
    const [sx, sz] = [x + dx * c + dz * s, z - dx * s + dz * c];
    const heading = Math.atan2(x - sx, z - sz);
    return { x: sx, y: heightAt(sx, sz), z: sz, heading, size, young: size < 1 };
  });
  // Facing the cygnet, tilted as the ground falls over 1 m that way.
  const facing = Math.atan2(family[1].x - x, family[1].z - z);
  const y = heightAt(x, z);
  const tilt = Math.atan(y - heightAt(x + Math.sin(facing), z + Math.cos(facing)));
  const man = { x, y, z, heading: facing, tilt };
  // The bread leaves his right hand (as src/people.js has it sitting, leaning back, the arm ahead)
  // each time his arm is furthest ahead (phase 0).
  const hand = new THREE.Vector3(...TOSS_HAND)
    .applyEuler(new THREE.Euler(tilt, facing, 0, "YXZ"))
    .add(new THREE.Vector3(x, y + TOWEL, z));
  // He tosses bread only while sitting, not fleeing.
  const crowd = createCrowd("man", 1);
  crowd.dress(0, OLD_MAN, "sit");
  crowd.place(0, x, y + TOWEL, z, facing, 0, 1, tilt);
  crowd.mesh.frustumCulled = false; // he may flee
  const swans = createSwans(
    family,
    hand,
    (2 * Math.PI) / TOSS,
    Math.PI / 2 / TOSS,
    heightAt,
    danger,
    () => !crowd.away(0),
  );
  const cloth = new THREE.BoxGeometry(1.1, 0.02, 1.5).translate(0, TOWEL - 0.01, 0.35);
  return {
    objects: [...swans.meshes, towel(man, 0x24539e, cloth), crowd.mesh],
    update: swans.update,
  };
}

// Women in bikinis in a park (S2), round LV95 2610513, 1268550: on their backs on beach towels
// (towel, 0.9 by 2 m), one sunbathing, her head to the south, on a blue towel, one making a snow
// angel, her head to the north, on a red one; their friends: three doing yoga in a row facing
// west, one lying on her back on a pink towel, her head to the east, spreading her arms and legs
// up, SLIDE meters back on it from its foot, two dancing facing each other. Each [LV95 east,
// north, heading, pose, look, its towel's color if on one], made meters east and south of their
// middle (PARK); elsewhere all turned by turn radians about it. The friends' looks (FRIENDS) are
// those of the women dancing on the Roche towers too (P07, P08).
const BIKINI = {
  body: "swim",
  skin: 0xe8b996,
  hair: 0x7a3a1a,
  top: 0xe8175d,
  bottom: 0xe8175d,
  head: "long",
};
// On the M41 (V30), all in shades: at its wheel the sunbather's look; on its rear deck one raising
// champagne, two dancing (DECK).
const SKIPPER = { ...BIKINI, face: "shades" };
const DECK = [
  [0xd9a27a, 0x111111, 0x9be22d, "long"],
  [0xf6d5b8, 0xe2c46e, 0xf4f4f4, "long"],
  [0x8a5634, 0x2a1d14, 0x7b1fa2, "hair"],
].map(([skin, hair, bikini, head]) => ({
  body: "swim",
  skin,
  hair,
  top: bikini,
  bottom: bikini,
  head,
  face: "shades",
}));
const ANGEL = { ...BIKINI, skin: 0xf1c7a5, hair: 0xe2c46e, top: 0x111111, bottom: 0x111111 };
const FRIENDS = mix(
  {
    body: ["swim"],
    skin: [0xf1c7a5, 0x8a5634, 0xd9a27a, 0xf6d5b8, 0xc58c5c],
    hair: [0x111111, 0xe2c46e, 0x2a1d14, 0x7a3a1a],
    top: [0x1e88e5, 0xffd600, 0x111111, 0x00bcd4, 0xff6f00],
    bottom: [0x1e88e5, 0xffd600, 0x111111, 0x00bcd4, 0xff6f00],
    head: ["long", "long", "hair", "long", "long"],
  },
  6,
);
const SLIDE = 0.5;
const PARK = (() => {
  const women = [
    [2610512.9, 1268549.5, 0, "lie", BIKINI, 0x1e88e5],
    [2610510.6, 1268549.7, Math.PI, "angel", ANGEL, 0xd32f2f],
    [2610515.3, 1268549.5, -Math.PI / 2, "yoga", FRIENDS[0]],
    [2610515.3, 1268548.5, -Math.PI / 2, "yoga", FRIENDS[1]],
    [2610515.3, 1268547.5, -Math.PI / 2, "yoga", FRIENDS[2]],
    [2610513, 1268550.8, Math.PI / 2, "up", FRIENDS[3], 0xec407a],
    [2610510.8, 1268552.2, Math.PI / 2, "dance", FRIENDS[4]],
    [2610512.2, 1268552.2, -Math.PI / 2, "dance", FRIENDS[5]],
  ].map(([e, n, ...rest]) => [e - LV95[0], LV95[1] - n, ...rest]);
  const middle = [0, 1].map((k) => women.reduce((sum, w) => sum + w[k], 0) / women.length);
  return {
    middle: { x: middle[0], z: middle[1] },
    women: women.map(([x, z, ...rest]) => [x - middle[0], z - middle[1], ...rest]),
  };
})();
function park({ x, z, turn = 0 }, { parked, towel, TOWEL }) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const places = parked(
    PARK.women.map(([dx, dz, heading, pose]) => ({
      x: x + dx * c + dz * s,
      z: z - dx * s + dz * c,
      heading: heading + turn,
      pose,
    })),
  );
  const towels = PARK.women.flatMap(([, , , , , color], k) =>
    color === undefined ? [] : [towel(places[k], color)],
  );
  // On a towel, raised onto it; legs up, slid back on it.
  const lying = places.map((p, k) => {
    if (PARK.women[k][5] === undefined) return p;
    const slide = p.pose === "up" ? SLIDE : 0;
    const [sx, sz] = [Math.sin(p.heading) * slide, Math.cos(p.heading) * slide];
    return { ...p, x: p.x - sx, y: p.y + TOWEL, z: p.z - sz };
  });
  return [
    ...towels,
    ...createPeople(
      lying,
      PARK.women.map(([, , , , look]) => look),
    ),
  ];
}

// Black men in Kleinbasel (P06), each in other clothes, some with a cap or beanie, some
// facing a point of their own.
const MEN = [
  [2611652.0, 1267913.7],
  [2611650.0, 1267913.0],
  [2611649.8, 1267914.9],
  [2611651.4, 1267915.3],
  [2611638.7, 1267929.8],
  [2611592.6, 1267974.9],
  [2611589.4, 1267977.4],
  [2611558.4, 1267983.2],
  [2611520.5, 1268060.2],
  [2611513.8, 1268085.4],
  [2611507.0, 1268105.0],
  [2611496.3, 1268113.9],
  [2611502.3, 1268125.4],
  [2611491.6, 1268139.5],
  [2611491.0, 1268184.5],
  [2611491.9, 1268221.2],
  [2611491.5, 1268228.4],
  [2611510.1, 1268207.5],
  [2611479.0, 1268301.9],
  [2611480.1, 1268309.8],
  [2611476.2, 1268320.4],
  [2611498.4, 1268292.8, [2611490.1, 1268291.5]], // facing the Klybeckstrasse
  [2611494.9, 1268305.5, [2611487.7, 1268304.0]], // facing the Klybeckstrasse
  [2611689.5, 1267931.0],
  [2611698.6, 1267929.3],
  [2611708.8, 1267932.1],
  [2611709.9, 1267942.5],
  [2611722.2, 1267940.4],
  [2611599.3, 1267967.0, [2611590.3, 1267962.5]], // facing the Untere Rebgasse
  [2611623.5, 1267941.5, [2611616.0, 1267932.8]],
];
const MEN_LOOKS = mix(
  {
    body: ["man"],
    skin: [0x4a2c1a, 0x5a3520, 0x3d2416, 0x6b4128, 0x7a4a2a],
    hair: [0x111111],
    top: [0xffffff, 0x1e7d4a, 0x111111, 0xf2c94c, 0xc0392b, 0x1e88e5, 0x6b6b6b, 0xff6f00],
    bottom: [0x3b4d6b, 0x222222, 0x6b6b6b, 0x1d1d1d, 0xc2a878, 0x2f4f2f, 0x4a5d7a],
    shoes: [0xffffff, 0x111111, 0xeeeeee, 0x1d1d1d],
    head: ["cap", "hair", "beanie", "backcap", "hair", "beanie"],
    hat: [0xc0392b, 0, 0x111111, 0x1b2333, 0, 0x8b0000],
  },
  MEN.length,
);
// Sex workers in a lane in Kleinbasel (P05), from the top down, facing up it, each in other clothes.
const WOMEN = [
  [2611561.3, 1267979.2],
  [2611556.8, 1267977.7],
  [2611560.4, 1267982.1],
  [2611540.8, 1267967.4],
  [2611537.0, 1267968.0],
  [2611535.6, 1267964.4],
  [2611531.8, 1267965.0],
  [2611551.6, 1267974.2],
  [2611550.2, 1267970.7],
  [2611546.4, 1267971.2],
  [2611545.0, 1267967.7],
  [2611514.7, 1267958.2],
  [2611519.1, 1267957.5],
  [2611521.5, 1267961.1],
  [2611525.9, 1267960.4],
  [2611528.3, 1267964.1],
];
// Each [skin, hair, top, skirt, boots].
const WOMEN_LOOKS = [
  [0x8a5634, 0x111111, 0xff2d8a, 0x111111, 0xff2d8a], // pink and black
  [0xf1c7a5, 0xe2c46e, 0xe8e8e8, 0xd81b60, 0xe8e8e8], // white and pink
  [0xd9a27a, 0x7a2a1a, 0x8e24aa, 0x8e24aa, 0x111111], // purple
  [0xc58c5c, 0x111111, 0xd32f2f, 0xd32f2f, 0xd32f2f], // red
  [0xf1c7a5, 0x2a1d14, 0xffd600, 0x111111, 0x111111], // yellow and black
  [0x6b4128, 0x111111, 0x00bcd4, 0xffffff, 0xffffff], // turquoise and white
  [0xe8b996, 0xe2c46e, 0x111111, 0xd81b60, 0xd81b60], // black and pink
  [0xd9a27a, 0x111111, 0xc0c0c0, 0x111111, 0x111111], // silver and black
  [0x8a5634, 0x7a2a1a, 0x76ff03, 0x111111, 0x76ff03], // lime and black
  [0xf1c7a5, 0x7a2a1a, 0xff6f00, 0xff6f00, 0x111111], // orange
  [0xc58c5c, 0x2a1d14, 0x1e88e5, 0xe8e8e8, 0x1e88e5], // blue and white
  [0xe8b996, 0x111111, 0xffffff, 0xffffff, 0xffffff], // white
  [0x6b4128, 0xe2c46e, 0xffc107, 0xffc107, 0x111111], // gold
  [0xf1c7a5, 0x7a2a1a, 0x111111, 0x111111, 0x111111], // black
  [0xd9a27a, 0x2a1d14, 0x64ffda, 0x111111, 0x64ffda], // mint and black
  [0x8a5634, 0x111111, 0xff4081, 0x311b92, 0x311b92], // pink and indigo
].map(([skin, hair, top, bottom, shoes]) => ({ body: "night", skin, hair, top, bottom, shoes }));
// People standing at LV95 points (S3, S4), with these looks in turn, each facing its own point (a
// third entry), else toward a point (turned up to SPREAD radians away, each a little otherwise) or
// else the others within NEAR meters, or alone k radians from south; in the museum, spread over
// too long a way, in a row across its place, ROW meters apart, facing as it (its heading). A kind
// of the catalog, its place their middle.
const [SPREAD, NEAR, ROW] = [0.5, 10, 1.2];
function standing(points, looks, toward) {
  const city = points.map(lv95);
  const facing = (p, { x, z }) => Math.atan2(x - p.x, z - p.z);
  const target = toward && lv95(toward);
  const headed = city.map((p, k) => {
    const own = points[k][2];
    if (own) return { ...p, heading: facing(p, lv95(own)) };
    if (target) return { ...p, heading: facing(p, target) + SPREAD * Math.sin(k * 2.7) };
    const near = city.filter((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < NEAR);
    return { ...p, heading: near.length ? facing(p, middleOf(near)) : k };
  });
  const middle = middleOf(city);
  return {
    places: [{ ...middle }],
    ground: true,
    make: (places, { parked }) => ({
      objects: places.map((place) =>
        createPeople(
          parked(
            place.museum
              ? city.map((_, k) => {
                  const along = (k - (city.length - 1) / 2) * ROW; // eastwards, across it
                  const [c, s] = [Math.cos(place.heading), Math.sin(place.heading)];
                  return { x: place.x + along * c, z: place.z - along * s, heading: place.heading };
                })
              : moved(headed, middle, place),
          ),
          looks,
        ),
      ),
    }),
  };
}

// Four women dressed as the park's friends (FRIENDS) dancing 2 m round the middle of each Roche
// tower's roof (P07, P08), each looking out another way (north-east, south-east, south-west, north-west);
// house(name, at): its tower's building (tools/houses.mjs) and the point on its roof there (none if
// the tower is destroyed); fleeing there round their places, staying on it. With them their tower's
// building number (roofs), so they go with it; in the museum on the ground, fleeing as all.
const TOWERS = [
  { house: "rocheTowerWest", point: [2612702, 1267635] }, // Bau 2, the taller
  { house: "rocheTowerEast", point: [2612756, 1267585] }, // Bau 1
];
function dancing(places, { house, heightAt }) {
  const [objects, roofs] = [[], []];
  for (const place of places) {
    const { x, z } = place;
    const roof = place.museum
      ? { x, y: heightAt(x, z), z }
      : house(TOWERS[place.tower].house, place);
    if (!roof) {
      objects.push([]); // one entry per place
      continue;
    }
    const meshes = createPeople(
      [3, 1, -1, -3].map((k) => {
        const heading = (k * Math.PI) / 4 + (place.turn ?? 0);
        const [hx, hz] = [Math.sin(heading), Math.cos(heading)];
        return { x: roof.x + 2 * hx, y: roof.y, z: roof.z + 2 * hz, heading, pose: "dance" };
      }),
      FRIENDS.slice(2 * place.tower),
      place.museum || "roof",
    );
    objects.push(meshes);
    if (!place.museum) roofs.push([roof.number, meshes]);
  }
  return { objects, roofs };
}

// A girl on her pink bike (src/bike.js) to and fro on the path from WGS84 47.571823, 7.599983 to
// 47.571541, 7.601609, her little sister running after her (P01); elsewhere the path moved there.
const BIKE_PATH = [at(47.571823, 7.599983), at(47.571541, 7.601609)];

// A training game on St. Jakob-Park's pitch (src/football.js) between goals at LV95 2613704.8,
// 1265649.7 and 2613621.4, 1265686.0 (P13): goalkeepers in green, two teams in the club's kit, one
// in orange bibs; eleven against eleven, then aside: the head coach and his assistant at the north
// touchline, the third goalkeeper and the goalkeeping coach facing each other behind the first
// goal, throwing a ball; elsewhere the pitch moved there.
export const GOALS = [
  [2613704.8, 1265649.7],
  [2613621.4, 1265686.0],
].map(lv95);
const KIT = {
  body: "player",
  top: 0x1d3fbf,
  bottom: 0x1d3fbf,
  hat: 0xd51f2a, // sleeves and socks
};
const KEEPER = { ...KIT, top: 0x2e7d32, bottom: 0x111111, hat: 0x2e7d32 };
const STAFF = { body: "man", top: 0x222222, bottom: 0x222222, shoes: 0xffffff };
const PLAYERS = [
  { ...KEEPER, skin: 0xe8b996, hair: 0x2a1d14 },
  { ...KEEPER, skin: 0x8a5634, hair: 0x111111 },
  ...mix(
    {
      ...Object.fromEntries(Object.entries(KIT).map(([key, value]) => [key, [value]])),
      top: [0x1d3fbf, 0xff6f00], // teams 0 and 1, in bibs
      skin: [0xe8b996, 0x6b4128, 0xd9a27a, 0xf1c7a5, 0x8a5634, 0xc58c5c, 0x4a2c1a],
      hair: [0x2a1d14, 0x111111, 0xe2c46e, 0x3a2414, 0x7a3a1a],
      shoes: [0x111111, 0x111111, 0xff6f00],
    },
    20,
  ),
];
const ASIDE = [
  { u: -6, v: -41, face: Math.PI / 2, look: { ...STAFF, skin: 0xe8b996, hair: 0x3a2414 } },
  { u: 6, v: -41, face: Math.PI / 2, look: { ...STAFF, skin: 0xd9a27a, hair: 0x111111 } },
  { u: -51, v: -20, face: Math.PI / 2, look: { ...KEEPER, skin: 0xf1c7a5, hair: 0xe2c46e } },
  { u: -51, v: -14, face: -Math.PI / 2, look: { ...STAFF, skin: 0xc58c5c, hair: 0x8a8a8a } },
];
const DRILL = [3, 2]; // the goalkeeping coach throws, the third goalkeeper catches

// A Fasnacht clique (src/fasnacht.js) marching round the Marktplatz, along its middle east of the
// tram tracks, 8 m or more from them (P10); elsewhere its loop moved there. With them all cliques
// (cliques), whose zones others keep off.
const MARCH = [at(47.558425, 7.587577), at(47.55793, 7.587957)];

// The edges groups of animals roam within (scene [x, z]), round the Lange Erlen's woods.
const ROAMS = {
  "albino roe deer": [
    [47.575906, 7.607429],
    [47.577771, 7.606945],
    [47.577939, 7.605033],
    [47.579418, 7.605367],
    [47.578985, 7.608878],
    [47.579025, 7.610648],
    [47.581425, 7.609264],
    [47.582293, 7.612834],
    [47.583595, 7.614449],
    [47.585187, 7.61653],
    [47.585418, 7.618432],
    [47.584757, 7.621562],
    [47.584873, 7.623297],
    [47.581378, 7.627975],
    [47.579162, 7.623842],
    [47.576948, 7.618504],
    [47.576436, 7.612014],
  ].map(([lat, lon]) => fromWGS84(lat, lon)),
};
// The animals (A1, src/zoo.js) at LV95 points, each group with its heading: in their enclosures in
// the Zoo Basel and the Lange Erlen, a crocodile in the Merian Gärten; those without a point only
// in the museum, those in ROAMS wherever they roam. clear(x, z, r): whether no tree reaches within r meters there. In the museum one
// of each group, named after it and numbered in this order (src/museum.js, ZOO).
const ANIMALS = [
  ["elephants", 2610407.7, 1266282, 4.7],
  ["rhinos", 2610463.7, 1266054.5, 0],
  ["giraffes", 2610420, 1266116, 0.8],
  ["hippos", 2610749.6, 1266486.2, -3.1],
  ["zebras", 2610727.7, 1266479, -3.1],
  ["seals", 2610482, 1266142, -3.1],
  ["deer", 2612649.0, 1269188.8, 0],
  ["flamingos", 2610402.5, 1266194.7, -3.1],
  ["boars", 2612577.6, 1269243.4, 0],
  ["donkeys", 2612959.8, 1269327.0, 0],
  ["chamois", 2612705.9, 1269201.7, 0],
  ["goats", 2612957, 1269304, -1.6],
  ["foxes", 2612577.1, 1269194.8, 0],
  ["crocodile", 2613500.5, 1264409.6, 0],
  ["monkeys", 2612733.4, 1269327.0, 0],
  ["penguins", 2610394.9, 1265998.9, -3.1],
  ["swans", 2612675.9, 1269269.7, 0],
  ["ducks", 2612756.0, 1269255.9, 0],
  ["geese", 2612797.5, 1269228.5, 0],
  ["wildcat", 2612617.9, 1269241.3, 0],
  ["lynx", 2612850.6, 1269239.8, 0],
  ["howling wolf", 2612841.2, 1269383.6, -1.2],
  ["wolf", 2612810.9, 1269370.5, 1.8],
  ["wolf", 2612805.8, 1269381.3, 0.4],
  ["wisents", 2612861.8, 1269335.7, 0.3],
  ["wisents", 2612915.8, 1269373.7, -1.4],
  ["gray herons"],
  ["great egrets"],
  ["cormorants"],
  ["albino roe deer", 2613300, 1270050, 0],
  ["lions", 2610343.4, 1266188.6, 3.1],
  ["bison", 2610508.7, 1266190.2, 1.6],
  ["reindeer", 2610533.9, 1266211.9, 0],
  ["sable antelopes", 2610563.8, 1266289.9, -3.1],
  ["wild asses", 2610738, 1266374.2, -1.6],
  ["pelicans", 2610595, 1266334, -3.1],
  ["okapis", 2610435.9, 1266150.7, -3.1],
  ["llamas", 2610566, 1266242.3, -3.1],
  ["kangaroos", 2610756.1, 1266403.3, 0],
  ["peacocks", 2610485.1, 1266177.6, -2.4],
  ["lesser kudus", 2610393.7, 1266137.8, -3.1],
  ["ponies", 2610642.7, 1266325.8, -1.6],
  ["ponies", 2612970.7, 1269320.8, 1.6],
  ["zebus", 2610618.1, 1266290.9, -3.1],
  ["cheetahs", 2610414.5, 1266247.5, -1.6],
  ["ostriches", 2610696.1, 1266465.4, -3.1],
  ["mouflons", 2610476.9, 1266199.9, 1.6],
  ["peacock goats", 2610676.1, 1266307.7, 0],
  ["striped goats", 2612884.4, 1269265.4, -3.1],
  ["heath sheep", 2610716.3, 1266363.4, 0],
  ["storks", 2610619.8, 1266336.5, -1.6],
  ["woolly pigs", 2612880, 1269290.6, -1.6],
  ["gorillas", 2610675.6, 1266427.5, -3.1],
  ["wild dogs", 2610355.4, 1266245.3, -1.6],
  ["pygmy hippos", 2610402.5, 1266048.7, -3.1],
  ["snow leopards", 2610436, 1266014.5, 0],
  ["king penguins", 2610771, 1266438, -3.1],
  ["jays", 2612719.3, 1269321, -3.1],
  ["chimpanzees", 2610634.8, 1266383.9, -1.6],
  ["pheasants", 2612715.1, 1269316.8, -3.1],
  ["ruffed lemurs", 2610485.6, 1266278, -3.1],
  ["orang-utans", 2610658, 1266390.6, 0],
  ["macaques", 2610444.5, 1266013.8, 0],
  ["bald ibises", 2610576.8, 1266419.3, -1.6],
  ["woolly monkeys", 2610591.9, 1266409.3, 0.8],
  ["otters", 2610551.9, 1266379.7, 0.8],
  ["minipigs", 2610653.2, 1266285.4, 1.6],
  ["nutrias", 2610519.3, 1266242.2, -1.6],
  ["squirrel monkeys", 2610606.1, 1266388.9, -1.6],
  ["ground hornbills", 2610750.5, 1266373.5, -3.1],
  ["ring-tailed lemurs", 2610591.4, 1266392.7, -1.6],
  ["muntjacs", 2610425.9, 1266047.7, -3.1],
  ["chickens", 2610628.2, 1266261.3, 0],
  ["chickens", 2612912.1, 1269264.9, 1.6],
  ["keas", 2610461.8, 1266182.2, 0],
  ["porcupines", 2610434.8, 1266206.5, -3.1],
  ["ursons", 2610737.7, 1266452.9, -3.1],
  ["rabbits", 2612931.1, 1269321.1, 1.6],
  ["meerkats", 2610442.7, 1266207.8, -3.1],
  ["guinea pigs", 2612932.6, 1269318.4, -3.1],
  ["frogs", 2612790, 1269216, -3.1],
  ["lizards", 2612803, 1269197, -3.1],
  ["eagle owl", 2612828, 1269199, -3.1],
  ["boars", 2610505.7, 1266151, -3.1],
  ["donkeys", 2610702, 1266339, 0.8],
  ["goats", 2610694.7, 1266329.2, 0.8],
  ["goats", 2610468.2, 1265998.8, -0.8],
  ["ducks", 2610566, 1266345.5, -3.1],
  ["ducks", 2612690.6, 1269274.2, -3.1],
  ["swans", 2612788.5, 1269239.9, -3.1],
  ["howling wolf", 2612663, 1269325, -3.1],
  ["wolf", 2612672, 1269315, -3.1],
  ["wolf", 2612655, 1269318, -3.1],
  ["deer", 2612534.1, 1269214.9, -3.1],
].map(([group, e, n, heading]) => ({
  group,
  ...(e && { ...lv95([e, n]), heading }),
  ...(group in ROAMS && { roam: ROAMS[group] }),
}));

// The Rega's helipads: the H's upright about from LV95 2610964.8, 1267835.8 towards 2610973.9,
// 1267829.9.
const HELIPADS_FACE = Math.atan2(2610973.9 - 2610964.8, 1267835.8 - 1267829.9);
const [CIRCLE, HELICOPTER] = [150, 6]; // the attack helicopter's: meters round, times life size

// The maker of what one drives, by its create (src/police.js and the like), on the ground or bridge
// at its places.
const driven =
  (create) =>
  (places, { parked, boost, world, danger }) => {
    const vehicles = create(parked(places), boost, world, danger);
    return { objects: vehicles.map(({ group }) => group), vehicles };
  };
// The M41's middle, and a stern and a bow (WGS84) giving its heading.
const M41 = at(47.577779, 7.583393);
const M41_WAY = [at(47.576938, 7.583489), at(47.576801, 7.583497)];
// The maker of boats by their create (src/boats.js and the like), on the water at their places;
// a boat's spray, if it has any, in the scene apart.
const afloat =
  (create) =>
  (places, { heightAt, boost, onWater }) => {
    const boats = create(
      places.map((p) => ({ ...p, y: heightAt(p.x, p.z) })),
      boost,
      onWater,
    );
    return {
      objects: boats.map(({ group, spray }) => (spray ? [group, spray] : group)),
      vehicles: boats,
    };
  };

// Where the museum's cranes put their loads down (src/cranes-data.js).
const MUSEUM_SITES = [
  [0.5, 20],
  [1.5, 14],
  [2.6, 22],
];
const KINDS = {
  fountains: {
    places: FOUNTAINS.map(([lat, lon]) => at(lat, lon)),
    // On the ground, facing the Rhine where it is near (towardsRhine), else turned as it may.
    make(places, { heightAt, towardsRhine }) {
      const list = places.map(({ x, z }, k) => {
        const heading = towardsRhine(x, z) ?? k * 2.4;
        return { x, y: heightAt(x, z), z, heading };
      });
      return { objects: createFountains(list) };
    },
  },
  tripoint: {
    // The tetrahedron over the tip of the Hafen Kleinhüningen, its base 1 m under the Rhine's
    // surface (water); heading towards the tip's land, where the museum's label lies (IN_PLACE).
    places: [{ ...at(47.588393, 7.589719), heading: (3 * Math.PI) / 4 }],
    make(places, { water }) {
      const tripoints = places.map(({ x, z }) => createTripoint(x, water - 1, z));
      return { objects: tripoints.map(({ group }) => group), tripoints };
    },
  },
  cranes: {
    // As registered (src/cranes-data.js); in the museum the lowest of each type, the one
    // with a peak turning over its western half, the flat one, east of it, over its eastern.
    places: CRANES.map(({ x, z, type }, crane) => ({ x, z, type, crane })),
    make(places, { heightAt }) {
      const lowest = (type) =>
        CRANES.filter((c) => c.type === type).reduce((a, b) => (b.height < a.height ? b : a));
      const cranes = places.map(({ x, z, type, crane, museum }) =>
        museum
          ? {
              ...lowest(type),
              ...{ x, z, from: type === "peak" ? -Math.PI : 0, arc: Math.PI, sites: MUSEUM_SITES },
            }
          : { ...CRANES[crane], x, z },
      );
      return createCranes(cranes, heightAt);
    },
  },
  feeder: {
    ground: true,
    places: [FEEDER],
    make(places, city) {
      const scenes = places.map((place) => feeder(place, city));
      return {
        objects: scenes.map(({ objects }) => objects),
        update: (seconds, dt) => scenes.forEach(({ update }) => update(seconds, dt)),
      };
    },
  },
  park: {
    ground: true,
    places: [PARK.middle],
    make: (places, city) => ({ objects: places.map((place) => park(place, city)) }),
  },
  men: standing(MEN, MEN_LOOKS),
  women: standing(WOMEN, WOMEN_LOOKS, [2611565.3, 1267979.1]),
  dancers: {
    ground: true,
    places: TOWERS.map(({ point }, tower) => ({ ...lv95(point), tower })),
    make: dancing,
  },
  sisters: {
    ground: true,
    places: [middleOf(BIKE_PATH)],
    make(places, { heightAt, danger }) {
      const middle = middleOf(BIKE_PATH);
      const rides = places.map((place) =>
        createBike(
          moved(BIKE_PATH, middle, place).map((p) => [p.x, p.z]),
          heightAt,
          danger,
        ),
      );
      return {
        objects: rides.map(({ objects }) => objects),
        update: (dt) => rides.forEach(({ update }) => update(dt)),
      };
    },
  },
  training: {
    ground: true,
    places: [middleOf(GOALS)],
    make(places, { parked }) {
      const middle = middleOf(GOALS);
      const games = places.map((place) =>
        createTraining(parked(moved(GOALS, middle, place)), PLAYERS, ASIDE, DRILL),
      );
      return {
        objects: games.map(({ objects }) => objects),
        update: (dt) => games.forEach(({ update }) => update(dt)),
      };
    },
  },
  clique: {
    ground: true,
    places: [middleOf(MARCH)],
    make(places, { heightAt }) {
      const middle = middleOf(MARCH);
      const cliques = places.map((place) =>
        createClique(
          moved(MARCH, middle, place).map((p) => [p.x, p.z]),
          heightAt,
        ),
      );
      return { objects: cliques.map(({ meshes }) => meshes), cliques };
    },
  },
  zoo: {
    ground: true,
    sized: true,
    places: ANIMALS,
    make(places, { heightAt, clear, danger, open, roofed }) {
      const { meshes, ...zoo } = createZoo(places, heightAt, clear, danger, open, roofed);
      return { objects: meshes, ...zoo };
    },
  },
  serpent: {
    // In the Rhine in front of the Roche towers, its head as high as the taller one (205 m),
    // looking at the middle between the two towers.
    ground: true,
    places: [{ x: 1717, z: 68, look: [22, -264] }], // meters east and south
    make(places, { heightAt }) {
      const serpents = places.map((place) => {
        const { x, z, look } = place;
        const [to] = moved([{ x: x + look[0], z: z + look[1] }], place, place);
        return createSerpent(x, z, 4.9, to.x, to.z, heightAt);
      });
      return { objects: serpents.map(({ group }) => group), serpents };
    },
  },
  birds: {
    places: FLOCKS.map(([x, z]) => ({ x, z })),
    make(places, { boost, heightAt }) {
      const birds = createBirds(
        boost,
        heightAt,
        places.map(({ x, z }) => [x, z]),
      );
      return { objects: birds.meshes, update: birds.update };
    },
  },
  basilisk: {
    // In the park at the Wettsteinbrücke's Grossbasel end, facing the Rhine, size times as big
    // as made, to fit in it.
    ground: true,
    places: [{ ...at(47.555163, 7.595532), heading: 2.01, size: 0.15 }],
    make(places, { heightAt, flight }) {
      const basilisks = places.map(({ x, z, heading, size }) =>
        createBasilisk(x, heightAt(x, z), z, heading, size, flight.LEVEL),
      );
      return { objects: basilisks.map(({ group }) => group), basilisks };
    },
  },
  police: {
    // In St. Johann and on the Rhine in Klybeck by the Dreirosenbrücke, both facing south, and on
    // the Claraplatz by the men there (LV95 2611656.5, 1267907.4), facing southwest, an unmarked
    // one 3 m to its left and 3 m back.
    ground: true,
    places: [
      { x: -1002.3, z: -765.7, heading: 0 },
      { x: 133.6, z: -1437.5, heading: -0.05 },
      { x: 656.5, z: -507.4, heading: -0.93 },
      { x: 660.7, z: -506.8, heading: -0.93, unmarked: true },
    ],
    make: driven(createPolice),
  },
  ambulance: {
    // At WGS84 47.561341, 7.585395, facing as from 47.56125, 7.585607 to 47.561238, 7.585636.
    ground: true,
    places: [{ x: 46.3, z: -458.0, heading: 1.02 }],
    make: driven(createAmbulances),
  },
  fireTruck: {
    // The turntable ladder out of the fourth gate from the left of the fire station's long
    // building (src/firestation.js), nearest the exit at WGS84 47.556212, 7.582362 to 47.556197,
    // 7.582437: its back 1 m before it, square to its front.
    ground: true,
    places: [{ x: -180.97, z: 117.81, heading: -0.344 }],
    make: driven(createFireTrucks),
  },
  motorcycles: {
    // At WGS84 47.562471, 7.592258 and a poison green one at 47.561633, 7.593165, facing the men
    // on the Claraplatz.
    ground: true,
    places: [
      { x: 562.5, z: -584.6, heading: 0.88 },
      { x: 631.0, z: -491.6, heading: 2.13, color: 0x7ee000 },
    ],
    make: driven(createMotorcycles),
  },
  quad: {
    // At WGS84 47.561702, 7.593131, facing the men on the Claraplatz.
    ground: true,
    places: [{ x: 628.4, z: -499.3, heading: 1.85 }],
    make: driven(createQuads),
  },
  xrt: {
    // Life-size, in the St. Johanns-Park at WGS84 47.567824, 7.582317, facing east to the Rhine.
    ground: true,
    places: [{ x: -186.7, z: -1178.4, heading: Math.PI / 2 }],
    make: driven(createXrts),
  },
  tank: {
    // In the yard of the Kaserne, facing east.
    ground: true,
    places: [{ x: 383.8, z: -631.9, heading: Math.PI / 2 }],
    make: driven(createTanks),
  },
  drone: {
    // 2 m over the roof or the ground there: the Münster's (LV95 2611577.4, 1267321.0), facing
    // north over the Rhine.
    ground: true,
    places: [{ x: 577.4, z: 79, heading: Math.PI }],
    make(places, { roof, boost, world, camera }) {
      const drones = createDrones(
        places.map((p) => ({ ...p, y: roof(p.x, p.z) + 2 })),
        boost,
        world,
        camera,
      );
      return { objects: drones.map(({ group }) => group), vehicles: drones };
    },
  },
  dinosaur: {
    // The Merian Gärten's, at LV95 2613556.9, 1264526.6, facing west.
    ground: true,
    places: [{ ...lv95([2613556.9, 1264526.6]), heading: -Math.PI / 2 }],
    make: driven(createDinos),
  },
  rega: {
    // An H145 and the AW109 "Da Vinci", each on a helipad on the roof of the Universitätsspital,
    // along its walls, else on the ground there; in the museum side by side, on one height: the
    // ground's highest under them.
    ground: true,
    places: [
      { ...lv95([2610981.2, 1267851.6]), model: "h145" }, // midway along LV95 2610963.7, 1267836.3 to 2610979.6, 1267828.4
      { ...lv95([2610963.1, 1267820.5]), model: "aw109" }, // midway along LV95 2610949.3, 1267815.5 to 2610964.4, 1267805.8
    ],
    make(places, { heightAt, house, alongBuilding, landOn, boost }) {
      const pads = Math.max(...places.filter((p) => p.museum).map((p) => heightAt(p.x, p.z)));
      const regas = places.map((p) => {
        if (p.museum) return createRega({ ...p, y: pads }, p.model, boost);
        const roof = house("rega", p);
        const along = roof ? alongBuilding(roof.number, HELIPADS_FACE) : HELIPADS_FACE;
        const heading = along + (p.turn ?? 0);
        const rega = createRega({ ...p, y: heightAt(p.x, p.z), ...roof, heading }, p.model, boost);
        if (roof) landOn(roof.number, rega.land, p);
        return rega;
      });
      return { objects: regas.map(({ pad, group }) => [pad, group]), vehicles: regas };
    },
  },
  jet: {
    // On the roof of the BIZ tower (WGS84 47.548079, 7.591779), else on the ground there, its nose
    // to the north.
    ground: true,
    places: [{ ...at(47.548079, 7.591779), heading: Math.PI }],
    make(places, { heightAt, house, landOn, boost, flight }) {
      const jets = places.map((p) => {
        const on = { ...p, y: heightAt(p.x, p.z) };
        const roof = !p.museum && house("biz", on);
        const jet = createJet({ ...on, ...roof, heading: p.heading }, boost, flight.LEVEL);
        if (roof) landOn(roof.number, jet.land, on);
        return jet;
      });
      return { objects: jets.map(({ group }) => group), vehicles: jets };
    },
  },
  ufo: {
    // Hovering over where a ray from above first meets a roof or the ground (roof).
    places: [{ x: UFO[0], z: UFO[1] }],
    make(places, { boost, roof }) {
      const ufos = places.map(({ x, z }) => createUfo(boost, roof, [x, z]));
      return { objects: ufos.map(({ group }) => group), vehicles: ufos };
    },
  },
  airliners: {
    // Circling over the city from their places (src/aircraft.js); parked in the museum.
    fixed: true,
    places: AIRLINERS,
    make(places, { heightAt, boost, flight }) {
      const planes = createPlanes(
        boost,
        flight,
        places.map((p) => (p.museum ? { ...p, y: heightAt(p.x, p.z) } : p)),
      );
      return { objects: planes.meshes, planes };
    },
  },
  helicopter: {
    // Circling round the taller Roche tower (Bau 2, TOWERS[0]), CIRCLE meters round, HELICOPTER
    // times life size. At 300 m ± 25 m over the ground its lowest point (about 12 m below its center
    // when banking) stays above that tower (205 m). In the museum as wide and high.
    places: [lv95(TOWERS[0].point)],
    make(places, { heightAt, flight }) {
      const helicopters = places.map(({ x, z }) =>
        createHelicopter(x, z, CIRCLE, heightAt(x, z) + 300, HELICOPTER, flight),
      );
      return { objects: helicopters.map(({ group }) => group), vehicles: helicopters };
    },
  },
  fireboat: {
    // Between the Mittlere Brücke and the Johanniterbrücke (LV95 2611109.0, 1267968.1).
    ground: true,
    places: [{ x: 109, z: -568.1, heading: 0.62 }],
    make: afloat((...on) => createBoats("fire", ...on)),
  },
  policeBoat: {
    // Below the Mittlere Brücke (LV95 2611324.4, 1267926.5), 7 m off the bank, so it can turn.
    ground: true,
    places: [{ x: 324.4, z: -526.5, heading: -2.53 }],
    make: afloat((...on) => createBoats("police", ...on)),
  },
  m41: {
    // On the Rhine off the Novartis Campus (M41), facing upstream (M41_WAY), its driver and the
    // women on its deck aboard; the museum shows it there (src/museum.js).
    ground: true,
    places: [
      {
        ...M41,
        heading: Math.atan2(M41_WAY[1].x - M41_WAY[0].x, M41_WAY[1].z - M41_WAY[0].z),
        driver: SKIPPER,
        deck: DECK,
      },
    ],
    make: afloat(createM41s),
  },
  catCar: {
    // On the Kaserne's lawn (WGS84 47.563304, 7.590985), facing northeast.
    ground: true,
    places: [{ ...at(47.563304, 7.590985), heading: (3 * Math.PI) / 4 }],
    make: driven(createCatCars),
  },
  unicorn: {
    // In the Kannenfeldpark (WGS84 47.56515, 7.569158).
    ground: true,
    places: [{ ...at(47.56515, 7.569158), heading: 0 }],
    make: driven(createUnicorns),
  },
  cargoBike: {
    // By the St. Johann ferry (WGS84 47.568811, 7.586284).
    ground: true,
    places: [{ ...at(47.568811, 7.586284), heading: 0 }],
    make: driven(createCargoBikes),
  },
  // Each ferry midway between its landings (src/ferries.js); the museum's its own (src/museum.js).
  ferries: {
    fixed: true,
    places: LANDINGS.map(([, a, b], ferry) => ({
      ...at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
      ferry,
    })),
    make(places, { heightAt, boost }) {
      const landings = places.map((p) => (p.museum ? FERRY : LANDINGS[p.ferry]));
      const ferries = createFerries(fromWGS84, heightAt, boost, landings);
      return { objects: ferries.ferries.map(({ objects }) => objects), ...ferries };
    },
  },
};
// What is in the city, by number: L landmarks, P people, A animals, V vehicles, each numbered from
// 01 in this order: [its letter, name, its kind (above, what makes it; else one src/main.js makes),
// which of the kind's places are its copies]. A number with more copies in the city numbers them too, in
// the order of their places (copy).
const ALL = () => true;
const ZOO = [...new Set(KINDS.zoo.places.map(({ group }) => group))];
const NUMBERED = [
  ["L", "Basiliskbrunnen", "fountains"],
  ["L", "Tower crane with a peak", "cranes", (p) => p.type === "peak"],
  ["L", "Tower crane, flat", "cranes", (p) => p.type === "flat"],
  ["L", "Dreiländereck", "tripoint"],
  ["P", "Girl on a bike and her sister", "sisters"],
  ["P", "Cyclists", "riders"],
  ["P", "Scooters", "riders"],
  ["P", "Pedestrians", "pedestrians"],
  ["P", "Women in Kleinbasel", "women"],
  ["P", "Men in Kleinbasel", "men"],
  ["P", "Friends dancing on Roche Bau 1", "dancers", (p) => p.tower === 1],
  ["P", "Friends dancing on Roche Bau 2", "dancers", (p) => p.tower === 0],
  ["P", "Sunbathing, yoga and dancing", "park"],
  ["P", "Fasnacht clique", "clique"],
  ["P", "Old man feeding swans", "feeder"],
  ["P", "Rhine swimmers", "swimmers"],
  ["P", "Football training", "training"],
  ...ZOO.map((group) => [
    "A",
    group[0].toUpperCase() + group.slice(1),
    "zoo",
    (p) => p.group === group,
  ]),
  ["A", "Unicorn", "unicorn"],
  ["A", "Birds", "birds"],
  ["A", "Basilisk", "basilisk"],
  ["A", "Dinosaur", "dinosaur"],
  ["A", "Whales", "whales"],
  ["A", "Sea serpent", "serpent"],
  ["V", "Motorcycle", "motorcycles", (p) => !p.color],
  ["V", "Motorcycle, poison green", "motorcycles", (p) => p.color],
  ["V", "Quad", "quad"],
  ["V", "Cargo bike", "cargoBike"],
  ["V", "Cat Car", "catCar"],
  ["V", "Traxxas XRT", "xrt"],
  ["V", "Car", "cars"],
  ["V", "Sports car", "cars"],
  ["V", "SUV", "cars"],
  ["V", "Van", "cars"],
  ["V", "Police van", "police", (p) => !p.unmarked],
  ["V", "Police van, unmarked", "police", (p) => p.unmarked],
  ["V", "Ambulance", "ambulance"],
  ["V", "Tipper", "cars"],
  ["V", "Lorry", "cars"],
  ["V", "Fire truck", "fireTruck"],
  ["V", "Tank", "tank"],
  ["V", "Bus", "cars"],
  ["V", "Articulated bus", "buses"],
  ["V", "Double-articulated bus", "buses"],
  ["V", "Rega helicopter H145", "rega", (p) => p.model === "h145"],
  ["V", "Rega helicopter AW109", "rega", (p) => p.model === "aw109"],
  ["V", "Attack helicopter", "helicopter"],
  ["V", "Drone", "drone"],
  ["V", "Fighter jet", "jet"],
  ["V", "UFO", "ufo"],
  ["V", "Airliner", "airliners"],
  ["V", "Police boat", "policeBoat"],
  ["V", "Speedboat", "ships"],
  ["V", "Traxxas DCB M41", "m41"],
  ["V", "Ferry", "ferries"],
  ["V", "Fireboat", "fireboat"],
  ["V", "Passenger ship", "ships"],
  ["V", "Container ship", "ships"],
  ["V", "Tanker", "ships"],
  ["V", "Tram, BVB green", "trams"],
  ["V", "Tram, BLT yellow", "trams"],
  ["V", "S-Bahn train", "trains"],
  ["V", "Freight train", "trains"],
];
// A number: its letter and n, as two digits; a copy's k-th (from 1) of more.
export const numbered = (letter, n) => `${letter}${String(n).padStart(2, "0")}`;
export const copyNumber = (number, k, of) =>
  of > 1 ? `${number}-${String(k).padStart(2, "0")}` : number;
// By number: { name, places (scene x, z, …; one without x, z only in the museum), make(places,
// city): builds it there (see above), fixed, ground, sized, kind: what makes it, index: the how
// manyth of its kind's numbers (from 0) }.
const counts = {};
export const CATALOG = Object.fromEntries(
  NUMBERED.map(([letter, name, kind, own = ALL]) => {
    const number = numbered(letter, (counts[letter] = (counts[letter] ?? 0) + 1));
    const index = (counts[kind] = (counts[kind] ?? 0) + 1) - 1;
    const { places = [], ...rest } = KINDS[kind] ?? {};
    return [number, { ...rest, name, kind, index, places: places.filter(own) }];
  }),
);
for (const [number, entry] of Object.entries(CATALOG))
  for (const place of entry.places) applyMoves(number, place, number, entry);
