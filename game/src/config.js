// Skybound Lantern Post: shared tuning, palette and the sortie plan.
export const VIEW = { fov: 620, horizonRatio: 0.42, far: 2600 };
export const PLANE = {
  minSpeed: 26, maxSpeed: 118, cruiseSpeed: 64,
  turnRate: 0.55, climbRate: 26, stallSpeed: 30,
  fuelSeconds: 225, ringRadius: 48,
};
export const PALETTE = {
  skyTop: '#232a55', skyMid: '#6a4a7d', skyLow: '#e8845c', sun: '#ffd9a0',
  sea: '#27506e', seaLight: '#35708c', sand: '#e8c98f',
  grass: '#4d8a52', grassDark: '#38683f', forest: '#2c5a3c',
  rock: '#7a6a72', snow: '#f2ecdf', runway: '#3a3f4a', lamp: '#ffca6a',
  ink: '#141a2e', paper: '#fff3d6', accent: '#ffb347', danger: '#ff6b5e',
  planeBody: '#c94f3d', planeWing: '#e8b34b', planeTrim: '#fff3d6',
};
// One sortie: thread every lantern ring in order, then land on Runway 09.
export const SORTIE = [
  { kind: 'ring', label: 'Ring 1 · Harbour Gate', x: 0, y: 150, z: 520 },
  { kind: 'ring', label: 'Ring 2 · Pine Ridge', x: -420, y: 210, z: 1150 },
  { kind: 'ring', label: 'Ring 3 · Lighthouse Turn', x: 380, y: 175, z: 1750 },
  { kind: 'ring', label: 'Ring 4 · Ember Falls', x: -160, y: 240, z: 2350 },
  { kind: 'land', label: 'Land on Runway 09', x: 0, y: 0, z: 3100 },
];
export const RUNWAY = { x: 0, z: 3100, length: 620, width: 64, heading: 0 };
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(rad) {
  const d = Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360);
  return d === 0 ? 360 : d;
}
