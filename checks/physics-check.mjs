// Known-answer checks for index.html, run against real three.js r170 and cannon-es 0.20.0. Cuts the page's own
// ice, puddle and physics code (from "ice: rounded cubes" up to "controls") out of the file and runs it in Node with
// a seeded random and a stub scene, stepping the world at the page's 1/60 s.
//  1. Free fall: a cube dropped from rest falls g t² / 2 in t = 0.3 s (0.442 m at g = 9.82), within the 0.025 m
//     that the 1/60 s steps add, before it reaches the counter.
//  2. A page-style drop of 18 cubes: after 15 s every cube lies on the counter or on another cube (never under the
//     top, y = 0), inside the island's edges, and has slowed below 0.1 units/s (4 cm/s; low-friction ice creeps).
// --control changes gravity in the page code to 4.91, which must fail check 1.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';
import * as CANNON from './vendor/cannon-es.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const page = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../index.html', import.meta.url);
const src = readFileSync(page, 'utf8');
const startAt = src.indexOf('/* ---------- ice: rounded cubes');
const endAt = src.indexOf('/* ---------- controls');
assert.ok(startAt > 0 && endAt > startAt, 'ice and physics sections not found in the page');
let code = src.slice(startAt, endAt);
if (process.argv.includes('--control')) code = code.replace('new CANNON.Vec3(0, -9.82, 0)', 'new CANNON.Vec3(0, -4.91, 0)');

// frostNormalMap paints on a canvas; Node only needs something that takes the pixels.
globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const seeded = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

function load() {
  const scene = { add() {}, remove() {} };
  return new Function('THREE', 'CANNON', 'RoundedBoxGeometry', 'scene',
    `${code}; return { world, cubes, dropCube, HALF_X, HALF_Z };`)(THREE, CANNON, RoundedBoxGeometry, scene);
}

// 1. Free fall from rest (spin removed, so only gravity acts).
{
  Math.random = seeded(11);
  const p = load();
  p.dropCube(0, 0);
  const b = p.cubes[0].body;
  b.angularVelocity.set(0, 0, 0);
  const y0 = b.position.y;
  for (let i = 0; i < 18; i++) p.world.step(1 / 60);
  const fall = y0 - b.position.y, expected = 0.5 * 9.82 * 0.3 * 0.3;
  assert.ok(b.position.y > 0.5, 'cube reached the counter during the free-fall window');
  assert.ok(Math.abs(fall - expected) < 0.025, `fell ${fall.toFixed(4)} m in 0.3 s, expected ${expected.toFixed(4)}`);
  console.log(`free fall ok: ${fall.toFixed(4)} m in 0.3 s (expected ${expected.toFixed(4)})`);
}

// 2. Eighteen cubes come to rest on the island.
for (const seed of [1, 2, 3]) {
  Math.random = seeded(seed * 977);
  const p = load();
  for (let i = 0; i < 18; i++) {
    p.dropCube((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.6);
    for (let k = 0; k < 8; k++) p.world.step(1 / 60);   // the page drops one every 140 ms
  }
  for (let k = 0; k < 15 * 60; k++) p.world.step(1 / 60);
  let lowest = Infinity, fastest = 0, onTop = 0;
  for (const c of p.cubes) {
    const b = c.body, h = c.s / 2;
    lowest = Math.min(lowest, b.position.y / h);
    fastest = Math.max(fastest, b.velocity.length());
    if (Math.abs(b.position.y - h) < 0.02) onTop++;
    assert.ok(Math.abs(b.position.x) <= p.HALF_X && Math.abs(b.position.z) <= p.HALF_Z, `seed ${seed}: a cube left the island`);
  }
  assert.equal(p.cubes.length, 18);
  assert.ok(lowest > 0.95, `seed ${seed}: a cube sank into the counter (centre at ${lowest.toFixed(3)} half-sizes)`);
  assert.ok(fastest < 0.1, `seed ${seed}: still moving at ${fastest.toFixed(3)} units/s after 15 s`);
  console.log(`seed ${seed} ok: 18 cubes, ${onTop} flat on the counter, lowest centre ${lowest.toFixed(3)} half-sizes up, fastest ${fastest.toFixed(4)} units/s`);
}
