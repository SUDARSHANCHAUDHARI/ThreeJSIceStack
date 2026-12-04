// Known-answer check for index.html: the island base's tiles are the same real size on every face.
//
// Every face of a BoxGeometry has its own UV running 0..1, so one repeat for the whole mesh spreads
// the same number of tiles across faces of different widths. The base is 6.6 wide by 3.7 deep, so a
// repeat worked out from the width squeezed the tiles on the two ends by 6.6 / 3.7 = 1.78x.
//
//  1. BoxGeometry in r170 still carries one group per face, in the order +x, -x, +y, -y, +z, -z --
//     read off the real geometry, not assumed, because the fix indexes a material array by it.
//  2. For each face, the repeat the page gives it divided by that face's own size in units must come
//     out at one repeat per TILE units, the texture's real-world size, on every face.
//
// Usage, from checks/: node tile-check.mjs [../index.html] [--control]
// --control gives every face the front face's repeat, the old code, and must fail on the ends.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';

const page = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../index.html', import.meta.url);
const src = readFileSync(page, 'utf8');
const control = process.argv.includes('--control');

const num = (re, what) => { const m = src.match(re); assert.ok(m, `${what} not found in the page`); return Number(m[1]); };
const TOP_W = num(/TOP_W = ([\d.]+)/, 'TOP_W');
const TOP_D = num(/TOP_D = ([\d.]+),/, 'TOP_D');
const TOP_T = num(/TOP_T = ([\d.]+)/, 'TOP_T');
const FLOOR_Y = num(/FLOOR_Y = (-?[\d.]+)/, 'FLOOR_Y');
const TILE = num(/TILE = ([\d.]+)/, 'TILE');
const BASE_W = TOP_W - 0.4, BASE_D = TOP_D - 0.5, BASE_H = -TOP_T - FLOOR_Y;

// The page's own material assignment, so a reordering fails here instead of going unnoticed.
assert.ok(/\[sideMat, sideMat, capMat, capMat, faceMat, faceMat\]/.test(src), 'the base no longer uses a per-face material array');
assert.ok(/const sideMat = tileMat\(BASE_D, BASE_H\)/.test(src), 'sideMat is not sized to the end faces');
assert.ok(/const capMat = tileMat\(BASE_W, BASE_D\)/.test(src), 'capMat is not sized to the top and bottom');
assert.ok(/const faceMat = tileMat\(BASE_W, BASE_H\)/.test(src), 'faceMat is not sized to the front and back');

// 1. The real group order of a BoxGeometry in this three.js.
const geo = new THREE.BoxGeometry(BASE_W, BASE_H, BASE_D);
assert.equal(geo.groups.length, 6, `BoxGeometry has ${geo.groups.length} groups, not the 6 the material array needs`);
geo.groups.forEach((g, i) => assert.equal(g.materialIndex, i, `group ${i} has materialIndex ${g.materialIndex}`));
// Each face's own extent in units, in the same order: +x, -x, +y, -y, +z, -z.
const faceSize = [[BASE_D, BASE_H], [BASE_D, BASE_H], [BASE_W, BASE_D], [BASE_W, BASE_D], [BASE_W, BASE_H], [BASE_W, BASE_H]];
console.log(`BoxGeometry groups ok: 6 faces in order +x -x +y -y +z -z; base ${BASE_W} x ${BASE_H.toFixed(2)} x ${BASE_D}`);

// 2. photoMaps(name, size, w, h) sets repeat = [w / size, h / size]. What the page hands each face:
const page_sideMat = [BASE_D, BASE_H], page_capMat = [BASE_W, BASE_D], page_faceMat = [BASE_W, BASE_H];
const given = control
  ? [page_faceMat, page_faceMat, page_faceMat, page_faceMat, page_faceMat, page_faceMat]
  : [page_sideMat, page_sideMat, page_capMat, page_capMat, page_faceMat, page_faceMat];

let worst = 1;
const names = ['+x', '-x', '+y', '-y', '+z', '-z'];
const report = [];
for (let i = 0; i < 6; i++) {
  const repeat = [given[i][0] / TILE, given[i][1] / TILE];
  // Units of wall covered by one repeat of the texture, along each axis of this face.
  const perRepeatU = faceSize[i][0] / repeat[0];
  const perRepeatV = faceSize[i][1] / repeat[1];
  worst = Math.max(worst, perRepeatU / TILE, TILE / perRepeatU, perRepeatV / TILE, TILE / perRepeatV);
  report.push(`${names[i]} ${perRepeatU.toFixed(2)}x${perRepeatV.toFixed(2)}`);
}
assert.ok(worst < 1.02, `tiles are stretched up to ${worst.toFixed(2)}x away from their real ${TILE} units (${report.join(', ')})`);
console.log(`tile size ok: one repeat covers ${TILE} units on every face, worst error ${((worst - 1) * 100).toFixed(2)}% (${report.join(', ')})`);
console.log('icestack tile-check: all passed');
