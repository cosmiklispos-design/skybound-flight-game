// The dusk archipelago: seeded islands, a river of sea, pine forests,
// harbour houses, a lighthouse, thermals and the lit home runway.
import { RUNWAY, SORTIE, clamp } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Island blobs: centre, radius and peak height. The flight path threads them.
const ISLANDS = [
  { x: -520, z: 420, r: 520, h: 90 }, { x: 560, z: 700, r: 480, h: 70 },
  { x: -640, z: 1250, r: 560, h: 150 }, { x: 620, z: 1500, r: 520, h: 110 },
  { x: -480, z: 2050, r: 500, h: 130 }, { x: 540, z: 2300, r: 560, h: 95 },
  { x: -700, z: 2850, r: 620, h: 160 }, { x: 680, z: 3000, r: 600, h: 120 },
  { x: 0, z: 3450, r: 760, h: 60 }, { x: -900, z: -200, r: 700, h: 120 },
  { x: 900, z: -100, r: 700, h: 100 }, { x: 0, z: 4300, r: 900, h: 180 },
];

export function terrainHeight(x, z) {
  let h = -14; // sea level baseline
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d < 1) {
      const bump = Math.cos(d * Math.PI * 0.5) ** 2;
      const ridge = 1 + 0.18 * Math.sin(x * 0.008 + z * 0.006);
      h = Math.max(h, -6 + isl.h * bump * ridge);
    }
  }
  // Flatten the home field so Runway 09 sits on level grass.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  if (rx < 260 && rz < 520) {
    const t = clamp(Math.max(rx / 260, rz / 520), 0, 1);
    h = h * t + 2 * (1 - t);
  }
  return h;
}

export function buildWorld(seed = 7) {
  const rng = makeRng(seed);
  const trees = [], houses = [], clouds = [], thermals = [], boats = [];
  for (let i = 0; i < 900; i++) {
    const x = (rng() - 0.5) * 2600, z = rng() * 4400 - 400;
    const h = terrainHeight(x, z);
    if (h > 12 && h < 120) trees.push({ x, z, h, s: 0.7 + rng() * 0.9, tone: rng() });
  }
  for (let i = 0; i < 90; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    const x = side * (180 + rng() * 520), z = rng() * 3800;
    const h = terrainHeight(x, z);
    if (h > 4 && h < 60) houses.push({ x, z, h, hue: rng(), s: 0.8 + rng() * 0.7 });
  }
  for (let i = 0; i < 40; i++) {
    clouds.push({
      x: (rng() - 0.5) * 3600, y: 300 + rng() * 260, z: rng() * 4600 - 300,
      w: 180 + rng() * 320, tone: rng(),
    });
  }
  for (const t of [{ x: -300, z: 900 }, { x: 300, z: 1450 }, { x: -260, z: 2050 }, { x: 240, z: 2650 }]) {
    thermals.push({ ...t, r: 90, lift: 16 });
  }
  for (let i = 0; i < 14; i++) {
    boats.push({ x: (rng() - 0.5) * 900, z: rng() * 3600, drift: rng() * Math.PI * 2 });
  }
  return {
    trees, houses, clouds, thermals, boats,
    rings: SORTIE.filter((s) => s.kind === 'ring').map((s) => ({ ...s, taken: false })),
    lighthouse: { x: 470, z: 1830 },
  };
}

export function groundKind(h) {
  if (h < 0) return 'sea';
  if (h < 5) return 'sand';
  if (h < 55) return 'grass';
  if (h < 105) return 'forest';
  if (h < 145) return 'rock';
  return 'snow';
}
