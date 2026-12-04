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
// Usage, from checks/: node tile-check.mjs [../index.html] [--control] [--control-top]
// --control gives every base face the front face's repeat, the old code, and must fail on the ends.
// --control-top gives every worktop edge butcherMat's nominal repeat, one material for the whole box.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';

const page = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../index.html', import.meta.url);
const src = readFileSync(page, 'utf8');
const control = process.argv.includes('--control');
const controlTop = process.argv.includes('--control-top');

const num = (re, what) => { const m = src.match(re); assert.ok(m, `${what} not found in the page`); return Number(m[1]); };
const TOP_W = num(/TOP_W = ([\d.]+)/, 'TOP_W');
const TOP_D = num(/TOP_D = ([\d.]+),/, 'TOP_D');
const TOP_T = num(/TOP_T = ([\d.]+)/, 'TOP_T');
const FLOOR_Y = num(/FLOOR_Y = (-?[\d.]+)/, 'FLOOR_Y');
// \b matters: without it this matches PLANK_TILE = 5.1, which appears earlier in the page, and the base
// check then silently measures its tiles against the worktop's plank size.
const TILE = num(/\bTILE = ([\d.]+)/, 'TILE');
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

/* ---------- 3 and 4: the worktop, whose edges had the same fault, far worse ----------
   An earlier note in AGENTS.md said RoundedBoxGeometry carries no groups and so could not take a
   material array. That was wrong and unchecked. Check 3 reads the real geometry: six groups, one per
   face, and every triangle of a group shares one dominant normal axis -- which is what makes indexing a
   material array by group index correct. Check 4 measures the plank density on each face.
   The spans are measured, not derived from TOP_W/TOP_T/TOP_D, because the fillet shrinks a face's UV
   span by an amount that differs per axis. The page measures them the same way, with faceSpan(). */
const { RoundedBoxGeometry } = await import('./vendor/RoundedBoxGeometry.js');
const PLANK_TILE = num(/PLANK_TILE = ([\d.]+)/, 'PLANK_TILE');
assert.ok(
  /\[topEndMat, topEndMat, butcherMat, butcherMat, topSideMat, topSideMat\]/.test(src),
  'the worktop no longer uses a per-face material array',
);
assert.ok(/const topEndMat = edgeMat\(faceSpan\(topGeo, 0\)\)/.test(src), 'topEndMat is not built from the +x face span');
assert.ok(/const topSideMat = edgeMat\(faceSpan\(topGeo, 4\)\)/.test(src), 'topSideMat is not built from the +z face span');

const top = new RoundedBoxGeometry(TOP_W, TOP_T, TOP_D, 4, 0.05);
assert.equal(top.groups.length, 6, `RoundedBoxGeometry has ${top.groups.length} groups, not the 6 the material array needs`);
top.groups.forEach((g, i) => assert.equal(g.materialIndex, i, `worktop group ${i} has materialIndex ${g.materialIndex}`));

// Each group must hold the triangles of exactly one axis, or a per-face material would bleed across faces.
const tpos = top.getAttribute('position'), tuv = top.getAttribute('uv'), tnor = top.getAttribute('normal');
const AXIS = ['+x', '-x', '+y', '-y', '+z', '-z'];
const spans = [];
for (const g of top.groups) {
  const axes = new Set();
  let su = 0, nu = 0, sv = 0, nv = 0;
  for (let t = g.start; t < g.start + g.count; t += 3) {
    let nx = 0, ny = 0, nz = 0;
    for (let c = 0; c < 3; c++) { nx += tnor.getX(t + c); ny += tnor.getY(t + c); nz += tnor.getZ(t + c); }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    if (ax >= ay && ax >= az) axes.add(nx > 0 ? '+x' : '-x');
    else if (ay >= az) axes.add(ny > 0 ? '+y' : '-y');
    else axes.add(nz > 0 ? '+z' : '-z');
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const ia = t + a, ib = t + b;
      const dw = Math.hypot(tpos.getX(ia) - tpos.getX(ib), tpos.getY(ia) - tpos.getY(ib), tpos.getZ(ia) - tpos.getZ(ib));
      const du = Math.abs(tuv.getX(ia) - tuv.getX(ib)), dv = Math.abs(tuv.getY(ia) - tuv.getY(ib));
      if (du > 1e-6 && dv < 1e-9) { su += dw / du; nu++; }
      if (dv > 1e-6 && du < 1e-9) { sv += dw / dv; nv++; }
    }
  }
  assert.equal(axes.size, 1, `worktop group ${g.materialIndex} mixes faces ${[...axes].join(', ')}, so a per-face material cannot be right`);
  assert.equal([...axes][0], AXIS[g.materialIndex], `worktop group ${g.materialIndex} is the ${[...axes][0]} face, not ${AXIS[g.materialIndex]}`);
  spans.push({ u: su / nu, v: sv / nv });
}
console.log(`RoundedBoxGeometry groups ok: 6 faces in order ${AXIS.join(' ')}, each one axis only; spans ${spans.map((s) => `${s.u.toFixed(3)}x${s.v.toFixed(3)}`).join(', ')}`);

/* The page builds the end and side materials with photoMaps(name, PLANK_TILE, s.u, s.v, true), so each
   gets one repeat per PLANK_TILE units along both axes of its own face. The top and bottom keep
   butcherMat's nominal TOP_W x TOP_D repeat on purpose: that face is the approved look. */
// --control-top gives every edge face butcherMat's own nominal repeat, which is what one material for the
// whole box did. turn=true means photoMaps takes its repeat pair swapped, so [h, w] here.
const edgeGiven = (i) => (controlTop ? [TOP_D, TOP_W] : [spans[i].v, spans[i].u]);
let topWorst = 1;
const topReport = [];
for (const i of [0, 1, 4, 5]) {
  const repeat = [edgeGiven(i)[0] / PLANK_TILE, edgeGiven(i)[1] / PLANK_TILE];
  // turn=true rotates the map a quarter turn, so repeat[0] rides the face's v and repeat[1] its u.
  const perRepeatU = spans[i].u / repeat[1];
  const perRepeatV = spans[i].v / repeat[0];
  topWorst = Math.max(topWorst, perRepeatU / PLANK_TILE, PLANK_TILE / perRepeatU, perRepeatV / PLANK_TILE, PLANK_TILE / perRepeatV);
  topReport.push(`${AXIS[i]} ${perRepeatU.toFixed(2)}x${perRepeatV.toFixed(2)}`);
}
assert.ok(
  topWorst < 1.02,
  `the worktop's plank map is stretched up to ${topWorst.toFixed(2)}x away from its real ${PLANK_TILE} units (${topReport.join(', ')})`,
);
console.log(`worktop edges ok: one repeat covers ${PLANK_TILE} units on all four edge faces, worst error ${((topWorst - 1) * 100).toFixed(2)}% (${topReport.join(', ')})`);
console.log('icestack tile-check: all passed');
