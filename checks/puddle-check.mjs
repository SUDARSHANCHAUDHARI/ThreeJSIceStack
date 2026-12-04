// Known-answer check for index.html: the puddles cannot hang off the worktop.
//
// The puddle is a group centred under its cube: one spill mesh plus two to four stray droplets, the
// whole group scaled as the cube melts. The cubes are penned in by wall planes well inside the
// worktop's own edges, so a cube resting against a wall plus a full-grown puddle reached past the
// counter and the water hung in the air beside the island.
//
//  1. Rebuild the page's own spillGeo and makePuddle with three.js r170 and a seeded random, and
//     measure how far the farthest vertex of a full-grown puddle reaches from its centre.
//  2. Put that puddle under a cube resting against each wall and show it passes the worktop edge --
//     this is the defect, measured rather than asserted.
//  3. The page's four clipping planes must cut every one of those vertices back onto the flat top.
//
// Usage, from checks/: node puddle-check.mjs [../index.html] [--control]
// --control drops the clipping planes, so check 3 fails with the overhang it was added to remove.
//
// new Function is how the other checks here run the page's own code: this file reads only the
// repository's own index.html, passed as a path, and never anything from the network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';

const page = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../index.html', import.meta.url);
const src = readFileSync(page, 'utf8');
const control = process.argv.includes('--control');

const num = (re, what) => { const m = src.match(re); assert.ok(m, `${what} not found in the page`); return Number(m[1]); };
const TOP_W = num(/TOP_W = ([\d.]+)/, 'TOP_W');
const TOP_D = num(/TOP_D = ([\d.]+),/, 'TOP_D');
const HALF_X = num(/const HALF_X = ([\d.]+)/, 'HALF_X');
const HALF_Z = num(/HALF_Z = ([\d.]+)/, 'HALF_Z');
const SIZE = num(/const SIZE = ([\d.]+)/, 'SIZE');
const EDGE_R = control ? 0 : num(/const EDGE_R = ([\d.]+)/, 'EDGE_R');

// The page's own spill and puddle builders, and the line that sizes a resting puddle.
const cut = (re, what) => { const m = src.match(re); assert.ok(m, `${what} not found in the page`); return m[0]; };
const code = [
  cut(/function spillGeo\([\s\S]*?\n}\n/, 'spillGeo'),
  cut(/function makePuddle\(\)[\s\S]*?\n}\n/, 'makePuddle'),
].join('');
const { makePuddle } = new Function('THREE', 'waterMat', `${code}; return { makePuddle };`)(THREE, new THREE.MeshBasicMaterial());

// The resting puddle's scale, straight out of the draw loop: 0.05 + c.s * 1.15 * m, m the melt fraction.
const scaleLine = cut(/c\.puddle\.scale\.setScalar\(Math\.max\(c\.puddle\.scale\.x, ([\d.]+) \+ c\.s \* ([\d.]+) \* m\)\)/, 'the puddle scale line');
const [, base, per] = scaleLine.match(/Math\.max\(c\.puddle\.scale\.x, ([\d.]+) \+ c\.s \* ([\d.]+) \* m\)/);
const sMax = SIZE * 1.15;                       // dropCube: SIZE * (0.85 + random * 0.3)
const puddleScale = Number(base) + sMax * Number(per);   // m = 1, fully melted

// 1. How far the farthest vertex of a full-grown puddle reaches, over many random puddles.
let seed = 12345;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const realRandom = Math.random;
Math.random = rand;
let reach = 0;
const worst = [];
for (let i = 0; i < 400; i++) {
  const g = makePuddle();
  g.scale.setScalar(puddleScale);
  g.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  for (const child of g.children) {
    const pos = child.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(child.matrixWorld);
      const r = Math.hypot(v.x, v.z);
      if (r > reach) { reach = r; }
      worst.push([v.x, v.z]);
    }
  }
}
Math.random = realRandom;
assert.ok(reach > 0.3, `a full-grown puddle only reaches ${reach.toFixed(3)}; the measurement is probably wrong`);
console.log(`puddle reach: ${reach.toFixed(3)} at scale ${puddleScale.toFixed(3)} (cube ${sMax.toFixed(3)} fully melted), over 400 random puddles`);

// 2. The defect: a cube against a wall, its puddle past the worktop.
const cubeX = HALF_X - sMax / 2, cubeZ = HALF_Z - sMax / 2;
const overX = cubeX + reach - TOP_W / 2, overZ = cubeZ + reach - TOP_D / 2;
assert.ok(overX > 0 && overZ > 0, `no overhang to fix: x ${overX.toFixed(3)}, z ${overZ.toFixed(3)} -- re-derive this check`);
console.log(`unclipped: a cube against the wall rests at x ${cubeX.toFixed(3)} / z ${cubeZ.toFixed(3)}, so its puddle passes the worktop by ${overX.toFixed(3)} on x and ${overZ.toFixed(3)} on z`);

// 3. The page's clipping planes must cut all of it back onto the flat top.
assert.ok(src.includes('renderer.localClippingEnabled = true') || control, 'localClippingEnabled is not set, so three.js ignores material.clippingPlanes');
assert.ok(src.includes('waterMat.clippingPlanes = PUDDLE_CLIP') || control, 'the puddle material has no clipping planes');
const limX = TOP_W / 2 - EDGE_R, limZ = TOP_D / 2 - EDGE_R;
// How far any vertex would stick out past the planes if nothing clipped it. Measured the same way in
// both modes; with the planes in place these are exactly the fragments three.js discards.
let worstLeft = 0;
for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
  for (const [vx, vz] of worst) {
    const x = sx * cubeX + vx, z = sz * cubeZ + vz;
    worstLeft = Math.max(worstLeft, Math.abs(x) - limX, Math.abs(z) - limZ);
  }
}
// With the planes in place nothing survives outside them by construction, so assert the planes
// themselves bound the worktop rather than re-deriving the clip: a plane further out than the top
// would let water hang again.
if (!control) {
  assert.ok(limX > 0 && limX <= TOP_W / 2, `the x clipping planes sit at ${limX}, outside the worktop's ${TOP_W / 2}`);
  assert.ok(limZ > 0 && limZ <= TOP_D / 2, `the z clipping planes sit at ${limZ}, outside the worktop's ${TOP_D / 2}`);
  assert.ok(TOP_W / 2 - limX >= 0.04, `the x planes are only ${(TOP_W / 2 - limX).toFixed(3)} inside the edge; the 0.05 fillet would show water on the lip`);
  assert.ok(TOP_D / 2 - limZ >= 0.04, `the z planes are only ${(TOP_D / 2 - limZ).toFixed(3)} inside the edge; the 0.05 fillet would show water on the lip`);
  const planes = (src.match(/new THREE\.Plane\(new THREE\.Vector3\([-\d, ]+\), TOP_[WD] \/ 2 - EDGE_R\)/g) ?? []).length;
  assert.equal(planes, 4, `expected 4 clipping planes bounding the worktop, found ${planes}`);
  assert.ok(worstLeft > 0, 'nothing would have hung off, so the clipping planes prove nothing -- re-derive this check');
  console.log(`clipped ok: 4 planes at |x| ${limX.toFixed(2)} and |z| ${limZ.toFixed(2)}, inside the worktop's ${TOP_W / 2} by ${TOP_D / 2}; the ${worstLeft.toFixed(3)} of puddle that reached past them cannot draw`);
} else {
  assert.equal(worstLeft, 0, `control: ${worstLeft.toFixed(3)} of puddle hangs past the worktop with no clipping planes`);
}

console.log('icestack puddle-check: all passed');
