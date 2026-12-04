// Known-answer check for index.html: the sun's shadow normalBias is the right size for its shadow map.
//
// Shadow acne is slope-dependent. One shadow texel covers a patch of the world, and the whole patch
// gets one depth sample, so on a surface tilted away from the light part of that patch lies behind the
// stored depth and shadows itself -- the speckle on the cubes' own faces. sun.shadow.bias is a flat
// offset in depth and cannot track that; sun.shadow.normalBias offsets the shadow lookup along the
// surface normal in WORLD units, which is exactly the axis the error runs along. Because it is a world
// distance, the value that works depends on how big a shadow texel is in the world:
//
//     world texel size = shadow camera width / mapSize
//
// The value in the page is not tuned by eye. The sibling page ThreeJSIceBreak already ships a working
// sun.shadow.normalBias = 0.02 on a 16-unit shadow camera at 2048, i.e. 0.0078125 units per texel,
// i.e. 0.02 / 0.0078125 = 2.56 texels. This page's camera is 18 units at the same 2048, so a texel is
// 0.0087891 units and the same ratio is 0.0087891 * 2.56 = 0.0225. The ratio is the proven quantity;
// the only thing rescaled is the world texel size, the one thing that differs between the two pages.
// 2.56 texels is above the sqrt(2) that a bare 45-degree slope error needs, which is appropriate here:
// both pages render with PCFSoftShadowMap, whose kernel samples a one-texel neighbourhood and so
// widens the effective footprint past the single texel the geometric bound assumes.
//
//  1. Read mapSize, the four shadow camera extents and normalBias out of the page -- parsed, never
//     hardcoded, so raising the map size or widening the camera without rescaling the bias FAILS here
//     instead of quietly reintroducing the acne (a bigger map means smaller texels and too much bias,
//     which peels contact shadows away from the surface; a wider camera means the opposite).
//  2. normalBias must equal (camera width / mapSize) * 2.56.
//  3. The shadow camera must still be square and centred, or "camera width" is not one number and the
//     x and z texel sizes differ.
//  4. sun.shadow.bias must still be there. normalBias does not replace it: the two fix different
//     things, and deleting the depth bias while adding this one would be a regression.
//
// Nothing here is visual. This proves the number is the derived one, not that the render looks clean;
// that needs the owner's eyes in a browser.
//
// Usage, from checks/: node shadow-check.mjs [../index.html] [--control]
// --control strips normalBias out of the source text it read (it never writes the file) and must fail.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../index.html', import.meta.url);
const control = process.argv.includes('--control');

let src;
try {
  src = readFileSync(page, 'utf8');
} catch (err) {
  console.error(`cannot read the page at ${page}: ${err.message}`);
  process.exit(1);
}

/* Block comments go first, and every regex below ends at a semicolon, because the page's comment next to
   the fix quotes the sibling page's own "sun.shadow.normalBias = 0.02" as the derivation. Without this
   the first run of this check read 0.02 out of that sentence and reported 2.2756 texels for a page that
   sets 0.0225 -- prose is not code, and a check that parses prose is measuring the wrong thing. */
src = src.replace(/\/\*[\s\S]*?\*\//g, '');

// The ratio the sibling page proved, and the tolerance. 1e-6 units is far below a texel (0.0088), so it
// admits only rounding in the literal, not a different value.
const TEXEL_RATIO = 2.56;
const TOL = 1e-6;

// --control removes the normalBias line from the text in memory. The assertion below must then fire,
// which is what shows this check can actually fail -- a check that cannot fail proves nothing.
if (control) src = src.replace(/^\s*sun\.shadow\.normalBias\s*=\s*[\d.]+\s*;.*$/m, '');

const num = (re, what) => {
  const m = src.match(re);
  assert.ok(m, `${what} not found in the page -- the shadow setup moved or was renamed, so this check is no longer reading what it claims to`);
  return Number(m[1]);
};

// 1. Everything out of the page itself.
const mapSize = num(/sun\.shadow\.mapSize\.set\((\d+),\s*\d+\)\s*;/, 'sun.shadow.mapSize');
const mapSizeY = num(/sun\.shadow\.mapSize\.set\(\d+,\s*(\d+)\)\s*;/, 'the second sun.shadow.mapSize argument');
const left = num(/sun\.shadow\.camera\.left\s*=\s*(-?[\d.]+)\s*;/, 'sun.shadow.camera.left');
const right = num(/sun\.shadow\.camera\.right\s*=\s*(-?[\d.]+)\s*;/, 'sun.shadow.camera.right');
const top = num(/sun\.shadow\.camera\.top\s*=\s*(-?[\d.]+)\s*;/, 'sun.shadow.camera.top');
const bottom = num(/sun\.shadow\.camera\.bottom\s*=\s*(-?[\d.]+)\s*;/, 'sun.shadow.camera.bottom');
const normalBias = num(/sun\.shadow\.normalBias\s*=\s*([\d.]+)\s*;/, 'sun.shadow.normalBias');

// 3. A square, centred shadow camera on a square map, or one world texel size does not exist.
assert.equal(mapSize, mapSizeY, `the shadow map is ${mapSize} x ${mapSizeY}, not square, so a texel is a different size on each axis and one normalBias cannot be right for both`);
const width = right - left, height = top - bottom;
assert.ok(width > 0 && height > 0, `the shadow camera extents are inside out: left ${left} right ${right}, bottom ${bottom} top ${top}`);
assert.ok(
  Math.abs(width - height) < 1e-9,
  `the shadow camera is ${width} x ${height}, not square, so its texels are not square either and this derivation does not hold -- rework it per axis`,
);

// 2. The derivation.
const texel = width / mapSize;
const expected = texel * TEXEL_RATIO;
const ratio = normalBias / texel;
console.log(`shadow map ${mapSize} x ${mapSize} over a ${width}-unit camera: one texel is ${texel.toFixed(7)} units in the world`);
console.log(`normalBias ${normalBias} = ${ratio.toFixed(4)} texels (the sibling page's proven ratio is ${TEXEL_RATIO})`);
assert.ok(
  Math.abs(normalBias - expected) < TOL,
  `normalBias is ${normalBias} (${ratio.toFixed(4)} texels) but a ${width}-unit camera at ${mapSize} needs ${expected.toFixed(7)} (${TEXEL_RATIO} texels). ` +
  'normalBias is a world-space offset, so it must be rescaled whenever mapSize or the camera extents change: too little and the slope-dependent acne comes back, too much and contact shadows detach from the surfaces that cast them.',
);
assert.ok(
  ratio > Math.SQRT2,
  `normalBias is only ${ratio.toFixed(4)} texels, at or below the sqrt(2) a bare 45-degree slope error needs; PCFSoftShadowMap samples a one-texel neighbourhood, so the footprint is wider still`,
);

// 4. The depth bias is a separate fix and must survive.
assert.ok(
  /sun\.shadow\.bias\s*=\s*-?[\d.]+\s*;/.test(src),
  'sun.shadow.bias is gone -- normalBias does not replace it; the two offset different things (normal vs depth) and dropping the depth bias is a regression',
);
const bias = num(/sun\.shadow\.bias\s*=\s*(-?[\d.]+)\s*;/, 'sun.shadow.bias');
assert.ok(bias < 0, `sun.shadow.bias is ${bias}; it pulls the stored depth toward the light and must stay negative`);
console.log(`sun.shadow.bias ${bias} still present: the depth offset is kept alongside the normal offset`);

// PCFSoftShadowMap is the premise of the 2.56-texel ratio, so a change of filter should be noticed here.
assert.ok(
  /renderer\.shadowMap\.type\s*=\s*THREE\.PCFSoftShadowMap/.test(src),
  'the renderer is no longer on PCFSoftShadowMap, whose one-texel kernel is why 2.56 texels is the right ratio; re-derive the bias for the new filter',
);
console.log('icestack shadow-check: all passed (numeric only -- nothing here was seen rendered)');
