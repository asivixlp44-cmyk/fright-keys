// What moves in the haunted halls' own challenges (shared/stages.js), one draw a kind for a whole sector: the red laser sweepers (a beam
// of light turning round its emitter post), the Grinballs (rolling down the hill, rolling across the bridge), the skull lanterns dropping
// from the ceiling, the spiked ceiling slabs, the Maw (a giant mouth that chomps shut), the Lava Gate (an iron portcullis with its
// counting sign), the lava flood, the flicker keys, the rotten keys, the keycap walls, the Cable Spider, and Clackjaw and the wall of
// lava that chase you. (Golden Keys are gone: the list is kept, nothing is drawn.)
// Where each thing is comes from the server's clock (the same on every screen); the walls you've smashed and the keys you've broken
// are yours alone (the server doesn't judge them). Lambert and unlit only; everything near the camera is cheap to move. The lasers are
// unlit: an opaque core (white-hot down the middle) and, above Low, a soft additive glow round it (one more draw a kind).
// The art of the bigger things lives in files of their own: monster.js (Clackjaw), spider.js, grinball.js, maw.js (the Maw, the Gate),
// lava.js (the lava shader: the wall of lava, the flood).
import { T } from './engine.js';
import { CU } from './clock.js';
import { Kit, glowVCMaterial, nearFade } from './geo.js';
import { buildSpider } from './spider.js';
import { grinballGeo, grinballMaterial } from './grinball.js';
import { mawGeos, gateGeo, gateFrameGeo, gateSign } from './maw.js';
import { buildVBridges } from './vbridge.js';
import { buildMoltenWall, buildFloodPlane } from './lava.js';
import * as SW from '../../shared/world.js';
import * as SG from '../../shared/stages.js';
import { WALLS_N } from '../../shared/config.js';
import * as FX from './fx.js';
// (the keycap floor: its letter atlas, read through the namespace so a renamed export can't break the build)
import * as KEYS from './keycaps.js';
import { buildScorpion } from './monster.js';
// (the shared stage data read through their namespaces: the kinds the stages no longer use may lose their exports)
const { stagePlan, sliderAt, SLIDER } = SW, { SWEEP, sweeperAngle, BALL, ballZ, GUM, gumballsAt, JWALL, TILE, MAW, GATE, CROSS, FLOOD, mawOpen, mawWarn, gateLift, gateWait, crossX, floodLevel, floodWarn } = SG;
// (the vanishing keys: a row is there unless the wave is going through it, on the server's clock)
const BLINK = SG.BLINK || { s: 4, warn: 0.32 }, blinkPhase = SG.blinkPhase || (() => 0);

const m4 = new T.Matrix4(), q4 = new T.Quaternion(), v3 = new T.Vector3(), s3 = new T.Vector3(), e3 = new T.Euler(), tc = new T.Color();
const qa = new T.Quaternion(), qb = new T.Quaternion(), AX_Y = new T.Vector3(0, 1, 0), AX_Z = new T.Vector3(0, 0, 1);
const mixC = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k).getHex();
const hash2 = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// ----- the keycaps' legends: the keycap floor's letter atlas when it has one (the same letters as the floor's keys), else a little
// font of its own: letters of 3 x 5 cells (rows top to bottom), then arrows for the wide keys. In a key's uv a letter is 0..35 (a
// letter or a digit, turned by where the instance is), an arrow 100 + 0 up, 1 left, 2 right -----
const GLYPHS = [
    ['#.#', '#.#', '##.', '#.#', '#.#'], ['###', '#..', '##.', '#..', '###'], ['#.#', '#.#', '.#.', '.#.', '.#.'], ['.#.', '#.#', '###', '#.#', '#.#'],
    ['.##', '#..', '.#.', '..#', '##.'], ['##.', '#.#', '#.#', '#.#', '##.'], ['#.#', '#.#', '#.#', '###', '#.#'], ['.#.', '#.#', '#.#', '##.', '.##'],
    ['##.', '#.#', '##.', '#.#', '#.#'], ['###', '#..', '##.', '#..', '#..'], ['.##', '#..', '#.#', '#.#', '.##'], ['#.#', '#.#', '###', '#.#', '#.#'],
    ['.#.', '###', '.#.', '.#.', '.#.'], ['..#', '.##', '###', '.##', '..#'], ['#..', '##.', '###', '##.', '#..'],
];
const G_LEFT = 101, G_RIGHT = 102;
const KG = GLYPHS.map((g) => parseInt(g.join('').replace(/#/g, '1').replace(/\./g, '0'), 2));
// the floor's atlas (8 x 8 cells, the letter in the red channel), if it's there yet: { u (its uniform), arrows [up, left, right] }
function glyphAtlas() {
    const U = KEYS.jellyU && KEYS.jellyU.uGlyphs, G = KEYS.GLYPHS || [];
    if (!U || !U.value) return null;
    const at = (ch, fb) => { const i = G.indexOf(ch); return i >= 0 ? i : fb; };
    return { u: U, arrows: [at('↑', 49), at('←', 48), at('→', 50)] };
}
// the legend's GLSL: keyLegend(p: studs from the top's middle, gi: the glyph, cs: the legend's box in studs) 0..1
const legendGLSL = (A) => (A ? `
uniform sampler2D uGlyphs;
float keyLegend(vec2 p, float gi, float cs) {
    vec2 gu = p / cs + 0.5;
    if (gu.x < 0.0 || gu.x > 1.0 || gu.y < 0.0 || gu.y > 1.0) return 0.0;
    return texture2D(uGlyphs, (vec2(mod(gi, 8.0), 7.0 - floor(gi / 8.0)) + clamp(gu, 0.02, 0.98)) / 8.0).r;
}` : `
const int KG[${KG.length}] = int[${KG.length}](${KG.join(', ')});
float keyLegend(vec2 p, float gi, float cs) {
    vec2 q = p / (cs * 0.125 * vec2(3.0, 5.0)) + 0.5;
    if (q.x < 0.0 || q.x >= 1.0 || q.y < 0.0 || q.y >= 1.0) return 0.0;
    // (top left cell the highest bit: bit = row from the bottom * 3 + column from the right)
    int bit = int(q.y * 5.0) * 3 + 2 - int(q.x * 3.0);
    return float((KG[int(gi + 0.5)] >> bit) & 1);
}`);
// a keycap's top in a Kit, as uv: x the glyph * 16 + studs across the top from its middle, y studs up it; every other face -99
const NO_UV = [-99, -99, -99, -99];
const topUV = (gi, w, h) => [gi * 16 - w / 2, -h / 2, gi * 16 + w / 2, h / 2];

// The keycaps' material (the walls', the crumbling keys'): matte plastic, a little self-lit, the legend painted on every top in the
// world's legend colour (glowing in the worlds whose legends glow), a letter picked by where the instance is. cell: the legend's box in
// studs. wall: the wall's flight when it's smashed (aK: each key's middle and its seed; aBurst: when its wall was smashed)
const FLY = 1.25;
function keycapMaterial(Wd, key, cell, wall) {
    const m = new T.MeshLambertMaterial({ vertexColors: true }), A = glyphAtlas();
    const U = { uLeg: { value: new T.Color(Wd.legend ?? 0x222222) }, uLegK: { value: Wd.legendGlow || 0 }, uCell: { value: cell } };
    if (A) U.uGlyphs = A.u;
    // (how many letters to turn through, and where the arrows are, in the atlas or the little font)
    const NA = A ? '36.0' : '12.0', AR = (A ? A.arrows : [12, 13, 14]).map((v) => v.toFixed(1));
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow; Object.assign(sh.uniforms, U);
        let vs = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uNow; varying vec3 vKu;${wall ? '\nattribute vec4 aK; attribute float aBurst;' : ''}`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
{ float gi = floor((uv.x + 8.0) / 16.0), ak = gi - 100.0; vec3 ip = instanceMatrix[3].xyz; float off = floor(fract(sin(dot(ip.xz, vec2(0.1731, 0.0937))) * 4375.85) * 36.0);
  vKu = vec3(uv.x - gi * 16.0, uv.y, ak < -0.5 ? mod(gi + off, ${NA}) : ak < 0.5 ? ${AR[0]} : ak < 1.5 ? ${AR[1]} : ${AR[2]}); }`);
        if (wall) {
            // smashed: every key tumbles off ahead and up, falls to the floor and shrinks away; the plate behind them goes at once.
            // Then nothing until the wall grows back (its matrix, main side); a key flying at the lens shrinks out of the way
            vs = vs.replace('#include <color_vertex>', `vColor = vec4(color * mix(instanceColor, vec3(1.0), step(1.5, aK.w) + step(aK.w, -0.5)), 1.0);`)
                .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float kAge = uNow - aBurst, kFly = step(0.0, kAge) * step(kAge, ${FLY.toFixed(2)}), kGone = step(${FLY.toFixed(2)}, kAge) * step(kAge, 5.9);
float kS = fract(abs(aK.w)), kA = kAge * (4.0 + kS * 6.0) * kFly, kB = kAge * (2.5 + fract(kS * 7.31) * 5.0) * kFly;
float kca = cos(kA), ksa = sin(kA), kcb = cos(kB), ksb = sin(kB);
mat3 kR = mat3(1.0, 0.0, 0.0, 0.0, kca, ksa, 0.0, -ksa, kca) * mat3(kcb, ksb, 0.0, -ksb, kcb, 0.0, 0.0, 0.0, 1.0);
objectNormal = kR * objectNormal;`)
                .replace('#include <begin_vertex>', `#include <begin_vertex>
if (kFly > 0.5) {
    if (aK.w < -0.5) transformed = aK.xyz;
    else {
        vec3 kv = vec3(aK.x * 0.42 + (kS - 0.5) * 9.0, 6.0 + kS * 8.0 + aK.y * 0.5, -(10.0 + fract(kS * 3.7) * 12.0));
        vec3 kc = vec3(aK.x + kv.x * kAge, max(0.8, aK.y + kv.y * kAge - 18.0 * kAge * kAge), aK.z + kv.z * kAge);
        float kd = -(modelViewMatrix * instanceMatrix * vec4(kc, 1.0)).z;
        float sc = (1.0 - smoothstep(${(FLY - 0.4).toFixed(2)}, ${FLY.toFixed(2)}, kAge)) * smoothstep(3.0, 8.0, kd);
        transformed = kc + kR * (transformed - aK.xyz) * sc;
    }
} else if (kGone > 0.5) transformed = aK.xyz;`);
        }
        sh.vertexShader = vs;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uLeg; uniform float uLegK; uniform float uCell; varying vec3 vKu;${legendGLSL(A)}`)
            .replace('#include <color_fragment>', `#include <color_fragment>
float kLg = vKu.y > -50.0 ? keyLegend(vKu.xy, vKu.z, uCell) * (1.0 - smoothstep(80.0, 130.0, length(vViewPosition))) : 0.0;
diffuseColor.rgb = mix(diffuseColor.rgb, uLeg * (1.0 - uLegK), kLg);`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * 0.24 + uLeg * kLg * uLegK * 1.25;`);
    };
    m.customProgramCacheKey = () => key + (A ? '-a' : '-f');
    return m;
}
// a keycap's raised top on one face of a Kit: the rim (x0..x1, y0..y1 at depth z0) sloping in by e to the top at depth z1 (the
// keycap's face is +z when z1 > z0, -z when z1 < z0); its colour c (sides a shade darker), the legend gi on it
function capFace(k, x0, x1, y0, y1, z0, z1, e, c, gi) {
    const s = Math.sign(z1 - z0), a0 = x0 + e, a1 = x1 - e, b0 = y0 + e, b1 = y1 - e;
    // the top: wound to face out, its uv reading the right way round from that side
    if (s > 0) k.quad([a0, b0, z1], [a1, b0, z1], [a1, b1, z1], [a0, b1, z1], c, { uv: topUV(gi, a1 - a0, b1 - b0) });
    else k.quad([a1, b0, z1], [a0, b0, z1], [a0, b1, z1], [a1, b1, z1], c, { uv: topUV(gi, a1 - a0, b1 - b0) });
    k.faceTo([x0, y1, z0], [x1, y1, z0], [a1, b1, z1], [a0, b1, z1], [0, 1, s], c, { uv: NO_UV, shade: 0.96 });
    k.faceTo([x0, y0, z0], [x1, y0, z0], [a1, b0, z1], [a0, b0, z1], [0, -1, s], c, { uv: NO_UV, shade: 0.74 });
    k.faceTo([x0, y0, z0], [x0, y1, z0], [a0, b1, z1], [a0, b0, z1], [-1, 0, s], c, { uv: NO_UV, shade: 0.86 });
    k.faceTo([x1, y0, z0], [x1, y1, z0], [a1, b1, z1], [a1, b0, z1], [1, 0, s], c, { uv: NO_UV, shade: 0.86 });
}
// A keycap wall: rows of giant keys across the way (staggered, a wide modifier key at the rows' ends in the world's third colour, the
// rest tinted by the wall's instance colour), a dark plate behind them. Each key is a cap on both faces (low: fewer, bigger keys, the
// front, a flat back), so a smashed one tumbles as a solid key. Built at its real size (x across, y up from the floor, z its
// thickness); aK on every vertex says which key it's part of (its middle; w: -1 the plate, 0..1 a key's seed, + 2 a modifier)
function wallGeo(Wd, low) {
    const k = new Kit(), W = 34.6, H = JWALL.h, D = JWALL.d, ks = [];
    const rows = low ? [[1.5, 1.5, 1.5, 1.5, 1.5], [2, 1.75, 1.75, 2], [1.75, 2, 2, 1.75]] : [[1.25, 1, 1, 1, 1, 1, 1.25], [1.5, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1.5]];
    const u = W / 7.5, rh = H / rows.length, g = 0.12, e = 0.48, mod = Wd.keys[2];
    let n = 0;
    // the plate: the keys sit in it (the gaps between them show it)
    k.box(0, H / 2, 0, W - 0.3, H - 0.3, 1.0, mixC(mod, 0x000000, 0.55), { uv: NO_UV });
    ks.push([0, k.count, 0, H / 2, 0, -1]);
    rows.forEach((row, ri) => {
        let x = -W / 2;
        const y0 = ri * rh + g, y1 = (ri + 1) * rh - g;
        row.forEach((w, j) => {
            // (a wide key at either end of a row is a modifier: the third colour, an arrow on it)
            const x0 = x + g, x1 = x + w * u - g, end = j === 0 || j === row.length - 1, wide = w > 1.01 && end, v0 = k.count, c = wide ? mod : 0xffffff;
            const gi = wide ? (j === 0 ? G_RIGHT : G_LEFT) : (n * 5 + ri * 3) % 36;
            capFace(k, x0, x1, y0, y1, 0, D / 2, e, c, gi);
            if (low) k.quad([x1, y0, 0], [x0, y0, 0], [x0, y1, 0], [x1, y1, 0], c, { uv: NO_UV, shade: 0.8 });
            else capFace(k, x0, x1, y0, y1, 0, -D / 2, e, c, gi);
            ks.push([v0, k.count, (x0 + x1) / 2, (y0 + y1) / 2, 0, (wide ? 2 : 0) + hash2(n * 3.1, ri * 7.7) * 0.98]);
            x += w * u; n++;
        });
    });
    const geo = k.geometry(), aK = new Float32Array(geo.attributes.position.count * 4);
    for (const [v0, v1, x, y, z, w] of ks) for (let v = v0; v < v1; v++) aK.set([x, y, z, w], v * 4);
    geo.setAttribute('aK', new T.Float32BufferAttribute(aK, 4));
    return geo;
}
// a key the size of a tile, its top at the floor (y 0), a skirt under it (seen as it drops); rotten: cracked across and stained (a dark
// jagged crack over the legend's cap, a corner chipped away)
function tileGeo(rotten) {
    const k = new Kit(), h = TILE.s / 2 - 0.1;
    capFace(k, -h, h, -h, h, 0, 0.42, 0.44, rotten ? 0xd8ccb8 : 0xffffff, 0);
    k.box(0, 0, -0.32, h * 2, h * 2, 0.64, rotten ? 0xd8ccb8 : 0xffffff, { uv: NO_UV, shade: 0.72 });
    if (rotten) {
        // (built facing +z: the cap's top at z 0.42; the cracks a hair above it)
        const z = 0.43, C = 0x1c1410;
        const run = [[-h * 0.85, h * 0.55], [-h * 0.45, h * 0.2], [-h * 0.55, -h * 0.1], [-h * 0.05, -h * 0.3], [h * 0.25, -h * 0.05], [h * 0.6, -h * 0.5], [h * 0.9, -h * 0.4]];
        for (let i = 0; i < run.length - 1; i++) { const [x0, y0] = run[i], [x1, y1] = run[i + 1], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l * 0.11, ny = dx / l * 0.11; k.quad([x0 - nx, y0 - ny, z], [x1 - nx, y1 - ny, z], [x1 + nx, y1 + ny, z], [x0 + nx, y0 + ny, z], C, { uv: NO_UV }); }
        k.quad([h * 0.2, -h * 0.05, z], [h * 0.45, h * 0.35, z], [h * 0.52, h * 0.3, z], [h * 0.3, -h * 0.08, z], C, { uv: NO_UV });
        k.quad([-h * 0.5, -h * 0.1, z], [-h * 0.8, -h * 0.4, z], [-h * 0.75, -h * 0.46, z], [-h * 0.48, -h * 0.16, z], C, { uv: NO_UV });
        // (a corner chipped: a dark notch, and a stain of rot)
        k.quad([h * 0.62, h * 0.9, z], [h * 0.96, h * 0.9, z], [h * 0.96, h * 0.56, z], [h * 0.62, h * 0.9, z], 0x2a2018, { uv: NO_UV });
        k.quad([-h * 0.9, -h * 0.55, z - 0.005], [-h * 0.3, -h * 0.62, z - 0.005], [-h * 0.34, -h * 0.9, z - 0.005], [-h * 0.88, -h * 0.9, z - 0.005], 0x6a5a2a, { uv: NO_UV, shade: 0.8 });
    }
    // (built facing +z: laid down, its top facing up)
    return k.geometry().rotateX(-Math.PI / 2).translate(0, -0.37, 0);
}

// the shadow of a falling skull lantern (unlit, see-through, darker and bigger as it comes, a blood-red rim when it's about to land)
function shadowMaterial() {
    return new T.ShaderMaterial({
        vertexShader: 'attribute float aK; varying vec2 vP; varying float vK; void main() { vP = position.xz; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vP; varying float vK; void main() { float r = length(vP); if (r > 1.0) discard; float a = (1.0 - smoothstep(0.55, 1.0, r)) * (0.18 + 0.5 * vK) + smoothstep(0.86, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r)) * 0.55 * vK; gl_FragColor = vec4(mix(vec3(0.05, 0.0, 0.07), vec3(0.95, 0.1, 0.16), smoothstep(0.86, 0.95, r) * vK), a); }',
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
}
// ----- the laser sweepers: a beam of light turning round its emitter post. Red, a shade a hall (it has to read on its walls):
// red in every hall (a touch hotter in the Crypt and the Shadow Realm), white-hot at the core -----
export const laserColors = (Wd) => { const id = Wd && Wd.id; return id === 'biolab' ? { c: 0xff2a2a, core: 0xfff0e0 } : id === 'cryo' ? { c: 0xff1a3a, core: 0xffe8e8 } : id === 'void' ? { c: 0xff2a5a, core: 0xffeaf0 } : { c: 0xff2a24, core: 0xfff0e8 }; };
// A laser sweeper's beam, right across (local x along it, its middle at the post, y at SWEEP.y): a square bar of light SWEEP.r each way
// (the hit test's length), the emitter head turning with it on top of the post (a dark iron drum banded in bone, a dark cap, a lens
// glowing where the beam leaves it each side), an emitter node burning at each tip. aGlow 1: light (painted in its shader); 0: steel,
// shaded by a fixed light
function beamGeo(Wd, low) {
    const k = new Kit({ glow: true }), L = SWEEP.r, C = laserColors(Wd), pr = SWEEP.post, bw = SWEEP.t * (low ? 0.8 : 0.62), th = SWEEP.t * 1.15;
    k.box(0, 0, 0, L * 2 - 0.6, bw, bw, C.c, { glow: 1 });
    const n = low ? 8 : 12, R = pr + 0.3, sw = 2 * R * Math.sin(Math.PI / n) + 0.06;
    k.box(0, 0, 0, R * 1.6, th, R * 1.6, 0x2a2630, {});
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; k.box(Math.cos(a) * R, 0, Math.sin(a) * R, sw, th, 0.26, i % 2 ? 0x16141c : 0x4a4250, { ry: -a - Math.PI / 2 }); }
    for (const r of [0, Math.PI / 4]) k.box(0, th / 2 + 0.08, 0, R * 1.52, 0.18, R * 1.52, 0x1a1820, { ry: r });
    k.box(0, 0, 0, R * 2.15, 0.34, R * 2.15, 0xcfc6b0, { ry: Math.PI / 8 });
    k.box(0, th / 2 + 0.3, 0, 0.7, 0.3, 0.7, C.core, { glow: 1 });
    for (const sx of [-1, 1]) {
        k.box(sx * (R + 0.18), 0, 0, 0.3, bw * 1.6, bw * 1.6, C.core, { glow: 1 });
        k.box(sx * L, 0, 0, 0.95, 0.95, 0.95, C.core, { glow: 1, rx: Math.PI / 4, ry: Math.PI / 4 });
    }
    return k.geometry();
}
const PANEL_TOP = SLIDER.h - 0.6, PANEL_PW = 0.9;
const panelRows = (low) => { const n = low ? 4 : 5, y0 = 0.8, y1 = PANEL_TOP - 0.5; return { n, y0, dy: (y1 - y0) / (n - 1) }; };
// a band of hazard stripes on one face of a Kit (the face at z, facing +z when s is 1, -z when -1): yellow slanted bars on black
function stripeBand(k, s, z, x0, x1, y0, y1, n) {
    const want = [0, 0, s], zb = z + s * 0.07, zs = z + s * 0.12, pitch = (x1 - x0) / n, sw = pitch / 2, sl = (y1 - y0) * 0.85, cl = (x) => Math.max(x0, Math.min(x1, x));
    k.faceTo([x0, y0, zb], [x1, y0, zb], [x1, y1, zb], [x0, y1, zb], want, 0x1c1c24);
    for (let i = -2; i <= n; i++) {
        const a = x0 + i * pitch, q = [cl(a), cl(a + sw), cl(a + sw + sl), cl(a + sl)];
        if (q[1] - q[0] < 0.02 && q[2] - q[3] < 0.02) continue;
        k.faceTo([q[0], y0, zs], [q[1], y0, zs], [q[2], y1, zs], [q[3], y1, zs], want, 0xffc21a);
    }
}
// the doors' and the presses' iron, each hall's: dark, cold iron (a touch lighter in the Shadow Realm, whose walls are darker still)
const doorSteel = (Wd) => ({ hazard: 0x3a3442, biolab: 0x343c34, cryo: 0x42302f, void: 0x5a5088 })[Wd && Wd.id] ?? 0x3a3442;
// A blast door: a slab of steel sliding wall to wall (the hit test's size), a band of hazard stripes across both faces, raised panels and
// a seam down the middle (two halves), black-and-yellow bumpers on the ends it slams into, a red alarm lamp blinking on top (aGlow 2)
function panelGeo(Wd, low) {
    const k = new Kit({ glow: true }), w = SLIDER.w, h = PANEL_TOP, d = SLIDER.d, st = doorSteel(Wd), dk = mixC(st, 0x101018, 0.55), lt = mixC(st, 0xffffff, 0.2);
    k.box(0, h / 2, 0, w - 0.3, h, d - 0.4, st);
    k.box(0, 0.35, 0, w, 0.7, d - 0.1, dk);
    k.box(0, h - 0.3, 0, w + 0.1, 0.6, d - 0.2, dk);
    for (const sz of [1, -1]) {
        const zf = sz * (d / 2 - 0.2);
        for (const sx of [-1, 1]) k.box(sx * (w / 4 - 0.05), h * 0.62, zf + sz * 0.06, w / 2 - 1.0, h * 0.44, 0.12, lt);
        k.box(0, h * 0.6, zf + sz * 0.09, 0.18, h * 0.6, 0.16, dk);
        stripeBand(k, sz, zf, -w / 2 + 0.4, w / 2 - 0.4, 0.82, 2.1, low ? 4 : 6);
        // a yellow frame round the face (its outline reads from far off)
        for (const sx of [-1, 1]) k.box(sx * (w / 2 - 0.42), (2.1 + h - 0.62) / 2, zf + sz * 0.08, 0.26, h - 0.62 - 2.1, 0.12, 0xffc21a);
        k.box(0, h - 0.74, zf + sz * 0.08, w - 0.6, 0.24, 0.12, 0xffc21a);
    }
    const nb = low ? 3 : 5, bh = (h - 1.4) / nb;
    for (const sx of [-1, 1]) for (let i = 0; i < nb; i++) k.box(sx * (w / 2 - 0.02), 0.8 + bh * (i + 0.5), 0, 0.5, bh - 0.03, d - 0.9, i % 2 ? 0x1c1c24 : 0xffc21a);
    k.box(0, h + 0.15, 0, 1.5, 0.3, 1.5, dk);
    k.box(0, h + 0.62, 0, 0.9, 0.66, 0.9, 0xff2a1a, { glow: 2 });
    return k.geometry();
}
// A spiked ceiling slab: a heavy slab of dark iron right across the way (the hit test's depth), rows of iron spikes pointing down under
// it (their points at y 0: the instance stands at the height crusherY says, bone-pale at the point), riveted plates on both faces with
// dried blood running down them, bolted ribs on top, two iron piston rods going up into the gantry's housings (world.js), a red lamp
// blinking on each end
const PRESS_W = (SW.W.halfW - 0.5) * 2, PRESS_ROD = 21;
function pressGeo(Wd, low) {
    const k = new Kit({ glow: true }), C = SG.CRUSH || { d: 7, spike: 1.8, slab: 3 }, w = PRESS_W, d = C.d, sp = C.spike, h = C.slab;
    const st = doorSteel(Wd), dk = mixC(st, 0x08060c, 0.55), lt = mixC(st, 0xffffff, 0.2), tip = mixC(st, 0xd8cfc0, 0.55);
    // the slab and its plates
    k.box(0, sp + h / 2, 0, w, h, d, st);
    k.box(0, sp + 0.2, 0, w + 0.2, 0.4, d + 0.2, dk);
    k.box(0, sp + h - 0.25, 0, w + 0.1, 0.5, d + 0.1, dk);
    // riveted plates on both faces (a seam between each), rivets at their corners, dried blood running down from the edges
    const np = low ? 6 : 10, pw = (w - 1.2) / np;
    for (const sz of [1, -1]) {
        const zf = sz * (d / 2);
        for (let i = 0; i < np; i++) {
            const x = -w / 2 + 0.6 + pw * (i + 0.5);
            k.box(x, sp + h / 2, zf + sz * 0.07, pw - 0.35, h - 0.9, 0.16, i % 2 ? lt : mixC(lt, 0x000000, 0.18));
            if (!low) for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(x + rx * (pw / 2 - 0.45), sp + h / 2 + ry * (h / 2 - 0.75), zf + sz * 0.2, 0.3, 0.3, 0.14, mixC(st, 0xffffff, 0.45));
        }
        for (let i = 0; i < (low ? 5 : 11); i++) {
            const x = -w / 2 + 2 + hash2(i * 3.1, sz) * (w - 4), L = 1.1 + hash2(i, 7.7 + sz) * 2.6;
            k.box(x, sp + h - L / 2 - 0.2, zf + sz * 0.17, 0.34 + hash2(i, 2.2) * 0.3, L, 0.1, 0x5a0c14);
        }
    }
    // ribs across the top, bolts along them
    const nr = low ? 4 : 7;
    for (let i = 0; i < nr; i++) { const x = -w / 2 + 2 + i * (w - 4) / (nr - 1); k.box(x, sp + h + 0.45, 0, 0.8, 0.9, d - 0.6, lt); }
    // the spikes: square pyramids, their points down at y 0
    const nx = low ? 9 : 13, nz = low ? 2 : 3, sx = w / nx, sz = d / nz, s = Math.min(sx, sz) * 0.46;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const cx = -w / 2 + sx * (i + 0.5), cz = -d / 2 + sz * (j + 0.5), y = sp + 0.02, P = [cx, 0, cz];
        const a = [cx - s, y, cz - s], b = [cx + s, y, cz - s], c = [cx + s, y, cz + s], e = [cx - s, y, cz + s];
        k.faceTo(a, b, P, P, [0, -0.4, -1], tip); k.faceTo(b, c, P, P, [1, -0.4, 0], lt);
        k.faceTo(c, e, P, P, [0, -0.4, 1], tip); k.faceTo(e, a, P, P, [-1, -0.4, 0], lt);
    }
    // the piston rods (into the gantry's housings) and their collars
    for (const x of [-w * 0.3, w * 0.3]) {
        k.box(x, sp + h + 0.7, 0, 2.6, 1.2, 2.6, dk);
        k.box(x, sp + h + 1.3 + PRESS_ROD / 2, 0, 1.3, PRESS_ROD, 1.3, mixC(st, 0xffffff, 0.38));
    }
    // the warning lamps on its ends
    for (const sx2 of [-1, 1]) k.box(sx2 * (w / 2 - 0.9), sp + h + 0.55, 0, 0.9, 0.7, 0.9, 0xff2a1a, { glow: 2 });
    return k.geometry();
}
function laserMaterial(Wd) {
    const C = laserColors(Wd), u = T.UniformsUtils.merge([T.UniformsLib.fog, { uC: { value: new T.Color(C.c) }, uCore: { value: new T.Color(C.core) } }]);
    u.uNow = CU.uNow;
    return new T.ShaderMaterial({
        uniforms: u, fog: true,
        vertexShader: `attribute vec3 color; attribute float aGlow; varying vec3 vC; varying vec2 vUv; varying float vX; varying vec3 vN; varying float vG; varying float vD;
            #include <fog_pars_vertex>
            void main() {
                vC = color; vUv = uv; vX = position.x; vN = normal; vG = aGlow;
                vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
                vD = -mvPosition.z;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow; uniform vec3 uC; uniform vec3 uCore; varying vec3 vC; varying vec2 vUv; varying float vX; varying vec3 vN; varying float vG; varying float vD;
            #include <fog_pars_fragment>
            void main() {
                if (vD < 6.0) { float dk = 1.0 - smoothstep(2.5, 6.0, vD); if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < dk * 2.0) discard; }
                vec3 c;
                if (vG > 1.5) {
                    // an alarm lamp: its own colour, blinking
                    c = vC * (fract(uNow * 2.2) < 0.5 ? 1.25 : 0.35);
                } else if (vG > 0.5) {
                    // the laser: white-hot down its middle, pulses of light running along it, a shimmer
                    float v = abs(vUv.y - 0.5) * 2.0, run = 0.5 + 0.5 * sin(vX * 2.4 - uNow * 24.0), fl = 0.93 + 0.07 * sin(uNow * 67.0 + vX * 0.9);
                    c = mix(uC * 1.1, uCore * 1.2, (1.0 - smoothstep(0.0, 0.8, v)) * (0.55 + 0.45 * run)) * fl;
                } else c = vC * (0.78 + 0.42 * max(dot(normalize(vN), vec3(-0.33, 0.85, 0.41)), 0.0));
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
                #include <fog_fragment>
            }`,
    });
}
// The glow round a laser (not on Low): quads added on top, unlit; aQ says what each is: z 0 a band along a beam (x -1..1 across it,
// y studs along it), 1 a flare (xy -1..1 from its middle), 2 a curtain of beams (x: rows, a beam on every whole number; y studs across)
function glowQuads() {
    const G = { p: [], q: [], i: [] };
    G.quad = (cs, qs) => { const b = G.p.length / 3; for (let j = 0; j < 4; j++) { G.p.push(...cs[j]); G.q.push(...qs[j]); } G.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    return G;
}
function glowGeoOf(G) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.p, 3)); g.setAttribute('aQ', new T.Float32BufferAttribute(G.q, 3)); g.setIndex(G.i); g.computeBoundingSphere(); return g; }
function beamGlowGeo() {
    const G = glowQuads(), L = SWEEP.r, gw = SWEEP.t * 1.4, gh = SWEEP.t * 1.05, F = 1.7, fq = [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
    const band = [[-1, -L, 0], [-1, L, 0], [1, L, 0], [1, -L, 0]];
    // a flat band and an upright one (one of them faces the camera however the beam lies), a flare at each tip
    G.quad([[-L, 0, -gw], [L, 0, -gw], [L, 0, gw], [-L, 0, gw]], band);
    G.quad([[-L, -gh, 0], [L, -gh, 0], [L, gh, 0], [-L, gh, 0]], band);
    for (const x of [-L, L]) { G.quad([[x - F, -F, 0], [x + F, -F, 0], [x + F, F, 0], [x - F, F, 0]], fq); G.quad([[x, -F, -F], [x, -F, F], [x, F, F], [x, F, -F]], fq); }
    return glowGeoOf(G);
}
function panelGlowGeo(low) {
    const G = glowQuads(), R = panelRows(low), x0 = -SLIDER.w / 2 + PANEL_PW, x1 = -x0, zf = SLIDER.d / 2 - 0.3, ya = R.y0 - R.dy / 2, yb = R.y0 + (R.n - 0.5) * R.dy;
    for (const z of [zf, -zf]) G.quad([[x0, ya, z], [x1, ya, z], [x1, yb, z], [x0, yb, z]], [[-0.5, x0, 2], [-0.5, x1, 2], [R.n - 0.5, x1, 2], [R.n - 0.5, x0, 2]]);
    return glowGeoOf(G);
}
function laserGlowMaterial(Wd) {
    const C = laserColors(Wd), u = T.UniformsUtils.merge([T.UniformsLib.fog, { uC: { value: new T.Color(C.c) }, uCore: { value: new T.Color(C.core) } }]);
    u.uNow = CU.uNow;
    return new T.ShaderMaterial({
        uniforms: u, fog: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        vertexShader: `attribute vec3 aQ; varying vec3 vQ; varying float vD;
            #include <fog_pars_vertex>
            void main() {
                vQ = aQ;
                vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
                vD = -mvPosition.z;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow; uniform vec3 uC; uniform vec3 uCore; varying vec3 vQ; varying float vD;
            #include <fog_pars_fragment>
            void main() {
                float a, h;
                if (vQ.z < 0.5) { h = 1.0 - abs(vQ.x); a = pow(h, 2.6) * (0.55 + 0.15 * sin(vQ.y * 1.7 - uNow * 19.0)); }
                else if (vQ.z < 1.5) { h = max(0.0, 1.0 - length(vQ.xy)); a = pow(h, 2.2) * (0.9 + 0.2 * sin(uNow * 31.0 + vQ.x)); }
                else { h = max(0.0, 1.0 - abs(fract(vQ.x + 0.5) - 0.5) * 3.2); a = pow(h, 2.4) * 0.5 + 0.06 + 0.16 * smoothstep(0.92, 1.0, sin(vQ.x * 1.3 - uNow * 5.0)); }
                a *= smoothstep(1.5, 5.0, vD);
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                if (a < 0.004) discard;
                gl_FragColor = vec4(mix(uC, uCore, h * h * 0.55) * a, 1.0);
                #include <colorspace_fragment>
            }`,
    });
}
// A falling skull lantern: a skull of pale bone with a flame burning inside it (the eye sockets, the grin and a crack in the crown
// glowing orange), cracks across the bone, an iron ring on top with a broken chain. (Each lantern's instance colour tints bone and
// flame a little: ghost light, candle, pumpkin, cold blue, pink, red, violet.) CRATE: its half height (it lands standing on its jaw, its face to
// the south: at you)
const CRATE = GUM.r * 0.96;
// the Maw's jaws: where their teeth tips are over the floor shut (they interleave: the upper's below the lower's) and wide open (the
// lower jaw sunk under the keys)
const MAW_SHUT_TOP = 4.5, MAW_SHUT_BOT = 7.5, MAW_OPEN_BOT = -1.5;
function lanternGeo(low) {
    const k = new Kit({ glow: true }), s = GUM.r / 2.5, BONE = 0xe8dcc4, BONE2 = 0xd2c4a8, DK = 0x120a10, IRON = 0x3a3440;
    const o = { soft: !low };
    // the cranium and the cheekbones, the jaw under it
    k.box(0, 0.55 * s, 0, 4.5 * s, 3.8 * s, 4.1 * s, BONE, o);
    k.box(0, -1.45 * s, 0.45 * s, 3.3 * s, 1.5 * s, 3.1 * s, BONE2, o);
    for (const sx of [-1, 1]) k.box(sx * 2.0 * s, -0.55 * s, 0.9 * s, 0.9 * s, 1.1 * s, 2.4 * s, BONE2, o);
    // the eye sockets (dark, a flame deep in each), the nose, the grin: teeth in front of the glow
    for (const sx of [-1, 1]) {
        k.box(sx * 1.1 * s, 0.55 * s, 2.0 * s, 1.5 * s, 1.5 * s, 0.5 * s, DK);
        k.box(sx * 1.1 * s, 0.5 * s, 2.12 * s, 0.95 * s, 1.05 * s, 0.3 * s, 0xffb048, { glow: 1 });
    }
    k.box(0, -0.45 * s, 2.05 * s, 0.7 * s, 0.9 * s, 0.4 * s, DK);
    k.box(0, -1.45 * s, 1.95 * s, 2.7 * s, 0.7 * s, 0.25 * s, 0xff9a30, { glow: 1 });
    for (let i = 0; i < 6; i++) k.box(-1.25 * s + i * 0.5 * s, -1.45 * s, 2.12 * s, 0.34 * s, 1.05 * s, 0.3 * s, i % 2 ? BONE : BONE2);
    // cracks: dark lines across the bone, a flame licking out of the crown
    k.box(-0.8 * s, 1.5 * s, 2.08 * s, 0.14 * s, 1.3 * s, 0.1 * s, DK, { rz: 0.3 });
    k.box(1.3 * s, 1.1 * s, 2.08 * s, 0.14 * s, 1.0 * s, 0.1 * s, DK, { rz: -0.4 });
    k.box(0.3 * s, 2.55 * s, 0.4 * s, 0.9 * s, 0.7 * s, 0.9 * s, 0xffc060, { glow: 2 });
    // the ring and what's left of the chain
    for (const [x, y, w, h] of [[-0.55, 2.95, 0.22, 1.2], [0.55, 2.95, 0.22, 1.2], [0, 3.5, 1.3, 0.22], [0, 2.4, 1.3, 0.22]]) k.box(x * s, y * s, 0, w * s, h * s, 0.3 * s, IRON);
    k.box(0, 4.0 * s, 0, 0.2 * s, 0.7 * s, 0.5 * s, IRON); k.box(0, 4.6 * s, 0, 0.5 * s, 0.7 * s, 0.2 * s, IRON);
    return k.geometry().translate(0, -0.2 * s, 0);
}
// each lantern's flame (and the tint of its bone): ghost light, candle, pumpkin, cold blue, pink, red, violet
const lanternColors = (Wd) => [0xfff0c0, 0xff9a3a, 0x9aff9a, 0x7af0ff, 0xff5ab8, 0xff5a5a, 0xc89aff, Wd.glow].map((c) => new T.Color(0xffffff).lerp(new T.Color(c), 0.2));
// A list of things along the course, in order down it (z falling), drawn only near the camera: the ones within R of it go in the
// mesh's first slots and nothing else is drawn (an instanced mesh over the whole course is never culled: 15 stages of keys three
// thousand studs off, under the fog, cost as much as everything else on screen). slide() says if the window moved
function windowOf(list, zOf) { list.sort((a, b) => zOf(b) - zOf(a)); return { list, zOf, lo: 0, hi: 0 }; }
function slide(w, camZ, R) {
    const L = w.list;
    let lo = L.length, hi = L.length;
    for (let i = 0; i < L.length; i++) if (w.zOf(L[i]) < camZ + R) { lo = i; break; }
    for (let i = lo; i < L.length; i++) if (w.zOf(L[i]) <= camZ - R) { hi = i; break; }
    const moved = lo !== w.lo || hi !== w.hi;
    w.lo = lo; w.hi = hi;
    return moved;
}

// wi: the world; Wd/st: its look (world.js); low: Low quality. Returns what main.js reads and drives each frame
export function buildStageFx(group, wi, Wd, st, low) {
    const sweepers = [], sliders = [], balls = [], gumZones = [], walls = [], tiles = [], candies = [], blinks = [], crushers = [], giants = [], maws = [], gates = [], crosses = [], floods = [], vbridges = [];
    // (everything stands on the Keyroad's floor, which climbs: shared/world.js floorY)
    const fy = SW.floorY ? (z) => SW.floorY(wi, z) : () => 0, slope = SW.slopeAt ? (z) => SW.slopeAt(wi, z) : () => 0;
    let hasChaser = false, hasWall = false;
    for (let k = 0; k < WALLS_N; k++) {
        const P = stagePlan(wi, k);
        for (const o of P.list) {
            if (o.kind === 'sweeper') for (let j = 0; j < (o.bars || 1); j++) sweepers.push({ k, o, off: j * Math.PI / 2 });
            else if (o.kind === 'slider') sliders.push({ k, o, i: sliders.length });
            else if (o.kind === 'crusher') crushers.push({ k, o });
            else if (o.kind === 'boulders') o.lanes.forEach((x, i) => balls.push({ k, o, i, x }));
            else if (o.kind === 'gumballs') gumZones.push({ k, o, list: [] });
            else if (o.kind === 'jwall') walls.push({ k, o, i: o.i, burstAt: -99, wobT: -99, fxAt: -99 });
            else if (o.kind === 'crumble') o.tiles.forEach((t, i) => tiles.push({ k, i, x: t.x, z: t.z, f: fy(t.z), hitAt: -99, state: 0, ci: 0 }));
            else if (o.kind === 'blink') o.rows.forEach((q, ri) => { const n = Math.max(1, Math.round(q.w / BLINK.s)); for (let j = 0; j < n; j++) blinks.push({ k, o, ri, x: q.x - q.w / 2 + BLINK.s * (j + 0.5), z: q.z, f: fy(q.z), ci: 0 }); });
            else if (o.kind === 'chaser') { if (o.wall) hasWall = true; else hasChaser = true; }
            else if (o.kind === 'giant') giants.push({ k, o, f: fy(o.z), speed: 2 * Math.PI * Math.sqrt((o.ax * o.ax + o.az * o.az) / 2) / o.period });
            else if (o.kind === 'maw') maws.push({ k, o, f: fy(o.z) });
            else if (o.kind === 'lavagate') gates.push({ k, o, f: fy(o.z), sign: null });
            else if (o.kind === 'vbridge') vbridges.push({ k, o, f: fy(o.z) });
            else if (o.kind === 'cross') {
                // (the walkway under this row: where its keys are, so a Grinball rolling off the side of it drops into the lava)
                const wk = (P.plats || []).find((p) => Math.abs(p.z - o.z) <= p.sz / 2 + 0.3);
                crosses.push({ k, o, f: fy(o.z), cx: wk ? wk.x : 0, half: wk ? wk.sx / 2 : 1e9, on: true, bx: null, cross: true });
            } else if (o.kind === 'flood') floods.push({ k, o, f: fy((o.z0 + o.z1) / 2), plane: null });
        }
        // (Golden Keys: kept in the list for whoever reads it, never drawn)
        (P.candies || []).forEach((c, i) => candies.push({ k, i, x: c.x, y: c.y, z: c.z, got: false }));
    }
    // (in order down the course, each drawn only near the camera). A wall's keys are the world's first or second colour in turn;
    // a crumbling key mostly the first, now and then the others
    const KC = Wd.keys.map((c) => new T.Color(c));
    walls.forEach((w, i) => { w.c = KC[i % 2]; });
    tiles.forEach((ti) => { const h = hash2(ti.x, ti.z); ti.ci = h < 0.55 ? 0 : h < 0.85 ? 1 : 2; });
    blinks.forEach((b) => { const h = hash2(b.x + 3.1, b.z); b.ci = h < 0.5 ? 0 : h < 0.85 ? 1 : 2; });
    for (const c of crosses) balls.push(c);
    const wBars = windowOf(sweepers, (x) => x.o.z), wSlides = windowOf(sliders, (x) => x.o.z), wBalls = windowOf(balls, (x) => x.o.z), wWalls = windowOf(walls, (x) => x.o.z);
    const wTiles = windowOf(tiles, (x) => x.z), wBlinks = windowOf(blinks, (x) => x.z), wCrush = windowOf(crushers, (x) => x.o.z), R_CRUSH = 300;
    const wMaws = windowOf(maws, (x) => x.o.z), wGates = windowOf(gates, (x) => x.o.z), R_MAWS = 320, R_GATES = 320, HWC = SW.W.halfW;
    walls.forEach((w, i) => { w.idx = i; });
    const R_BARS = 300, R_SLIDES = 280, R_BALLS = 480, R_WALLS = 320, R_TILES = 460;
    const mats = [], geos = [], meshes = [];
    const own = (mesh) => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; group.add(mesh); meshes.push(mesh); return mesh; };
    const inst = (g, m, n) => { geos.push(g); if (!mats.includes(m)) mats.push(m); const me = own(new T.InstancedMesh(g, m, Math.max(1, n))); me.count = 0; me.castShadow = false; me.instanceMatrix.setUsage(T.DynamicDrawUsage); return me; };
    // ----- the lasers: the sweepers' beams and the sliding laser gates, an opaque core each and (not on Low) the glow round it.
    // (Always built, even with none in this world: their programs are compiled behind the loading screen)
    const lasM = laserMaterial(Wd), glowM = low ? null : laserGlowMaterial(Wd);
    const bars = inst(beamGeo(Wd, low), lasM, sweepers.length), barGlow = glowM ? inst(beamGlowGeo(), glowM, sweepers.length) : null;
    const slideMesh = inst(panelGeo(Wd, low), lasM, sliders.length), slideGlow = null;
    // (the spike presses: the same cheap material as the doors, so the same program)
    const crushMesh = inst(pressGeo(Wd, low), lasM, crushers.length);
    void panelGlowGeo;
    if (barGlow) barGlow.renderOrder = 3;
    if (slideGlow) slideGlow.renderOrder = 3;
    // ----- the Grinballs (rolling down the hill and across the bridge), falling skull lanterns, keycap walls: only built in a sector that
    // has them -----
    const ballMesh = balls.length ? inst(grinballGeo(BALL.r, low), grinballMaterial(low), balls.length) : null;
    if (ballMesh) for (const t of ballMesh.material.userData.textures) geos.push({ dispose: () => t.dispose() });
    // (each lantern's flame its own colour)
    // (the lanterns are built in every hall, a world with none too, one slot and never drawn: their shaders are compiled behind the loading
    // screen, whichever hall you load into, not when you first walk into the next one)
    const GUM_MAX = gumZones.length ? 40 : 1;
    let gumMesh = null, shMesh = null, shG = null, shK = null, STONE = null;
    {
        STONE = lanternColors(Wd);
        gumMesh = inst(lanternGeo(low), nearFade(glowVCMaterial(CU.uNow), 'frk-lantern' + (low ? '-l' : ''), 4, 8), GUM_MAX);
        gumMesh.setColorAt(0, tc.set(0xffffff));
        shG = new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2); shK = new Float32Array(GUM_MAX);
        shG.setAttribute('aK', new T.InstancedBufferAttribute(shK, 1));
        shMesh = inst(shG, shadowMaterial(), GUM_MAX);
        shMesh.renderOrder = 2;
    }
    // (aBurst: when the wall in each slot was smashed, on the shaders' clock)
    let wallMesh = null, aB = null, aBA = null;
    if (walls.length) {
        const wallG = wallGeo(Wd, low);
        aB = new Float32Array(walls.length).fill(-99); aBA = new T.InstancedBufferAttribute(aB, 1);
        aBA.setUsage(T.DynamicDrawUsage); wallG.setAttribute('aBurst', aBA);
        wallMesh = inst(wallG, keycapMaterial(Wd, 'sbe-kwall', 2.6, true), walls.length);
        wallMesh.setColorAt(0, tc.set(0xffffff));
    }
    const dustC = mixC(Wd.wall, 0xffffff, 0.5);
    // ----- glitch keys (they flicker and glitch out a moment after you step on them) -----
    const tileK = keycapMaterial(Wd, 'sbe-ktile', 3.0, false), tileM = nearFade(tileK, tileK.customProgramCacheKey(), 3, 6), tileMesh = inst(tileGeo(true), tileM, tiles.length);
    tileMesh.setColorAt(0, tc.set(0xffffff));
    tileMesh.receiveShadow = !low;
    // the flicker keys: the same keycaps (one draw for a sector's), shaking and flickering cyan and magenta before they go, sinking away,
    // rising back
    const blinkMesh = inst(tileGeo(false), tileM, blinks.length), FLASH = new T.Color(0xff2a3a), FLASH2 = new T.Color(0xb8ffe0), R_BLINKS = 320;
    blinkMesh.setColorAt(0, tc.set(0xffffff));
    blinkMesh.receiveShadow = !low;
    // Clackjaw (one, for the stages he chases you up) and the wall of lava (one, for a Molten Run); hidden until fx.chaser shows them
    const scorp = hasChaser ? buildScorpion(group, Wd, low) : null, lavaWall = hasWall ? buildMoltenWall(group, Wd, low) : null;
    // the Cable Spiders on their rounds: the nearest few to the camera drawn (a stage has three at most), each its own mesh
    const giantPool = [], gq = { x: 0, z: 0, ry: 0 };
    for (let i = 0; i < Math.min(low ? 2 : 3, giants.length); i++) giantPool.push(buildSpider(group, Wd, low));
    giants.sort((a, b) => b.o.z - a.o.z);
    // the Maws: an upper jaw and a lower, each one draw for all the mouths near the camera, lifted by how open each is
    let mawTop = null, mawBot = null;
    if (maws.length) {
        const mg = mawGeos(Wd, low), mm = nearFade(glowVCMaterial(CU.uNow), 'frk-maw' + (low ? '-l' : ''), 4, 9);
        mawTop = inst(mg.top, mm, maws.length); mawBot = inst(mg.bot, mm, maws.length);
    }
    // the Lava Gates: the portcullis (lifted by gateLift), its frame (still), and the counting sign of each (its own canvas)
    let gateMesh = null, gateFrame = null;
    const signM = gates.length ? [] : null;
    if (gates.length) {
        const gm = nearFade(glowVCMaterial(CU.uNow), 'frk-gate' + (low ? '-l' : ''), 4, 9);
        gateMesh = inst(gateGeo(Wd, low), gm, gates.length); gateFrame = inst(gateFrameGeo(Wd, low), gm, gates.length);
        for (const g of gates) {
            g.sign = gateSign(low); g.sign.draw('0:00', false); g.lastSec = -1;
            const sm = new T.MeshBasicMaterial({ map: g.sign.tex, toneMapped: false });
            g.signMesh = new T.Mesh(g.sign.geo, sm); signM.push(sm);
            g.signMesh.frustumCulled = false; g.signMesh.matrixAutoUpdate = false; g.signMesh.visible = false; g.signMesh.castShadow = false;
            g.signMesh.position.set(0, g.f, g.o.z); g.signMesh.updateMatrix(); group.add(g.signMesh);
        }
    }
    // the Lava Floods: a lava plane each
    for (const f of floods) f.plane = buildFloodPlane(group, f.o, low);
    const tileAt = (ti, lt) => {
        // a key: still, or pressed down and glitching (jumping about in little steps), glitching out (shrinking in steps, squashing,
        // dropping away), flickering back up
        const u = lt - ti.hitAt;
        let y = -0.02, jx = 0, jz = 0, s = 1, sy = 1;
        const yf = ti.f || 0;
        if (ti.state !== 0) {
            if (u < TILE.shake) { const st = Math.floor(u * 24); y = -0.02 - 0.2 * Math.min(1, u / 0.08); jx = (hash2(st, ti.x) - 0.5) * 0.5; jz = (hash2(ti.z, st + 0.5) - 0.5) * 0.5; }
            else if (u < TILE.shake + 0.7) { const f = u - TILE.shake, st = Math.floor(f * 20); y = -f * f * 22; jx = (hash2(st, ti.x) - 0.5) * 2.2 * f; s = Math.max(0, 1 - Math.floor(f * 9) / 6); sy = st % 2 ? 0.45 : 1; }
            else if (u < TILE.shake + TILE.back) s = 0;
            else if (u < TILE.shake + TILE.back + 0.4) { const f = (u - TILE.shake - TILE.back) / 0.4; y = -1.2 + f * 1.18; s = Math.floor(f * 5) / 5 + 0.2; sy = Math.floor(u * 30) % 2 ? 0.6 : 1; }
        }
        return m4.compose(v3.set(ti.x + jx, y + yf, ti.z + jz), q4.identity(), s3.set(s, s * sy, s));
    };
    const GL1 = new T.Color(0x4a3a14), GL2 = new T.Color(0x6a8a28);
    const tileCol = (ti, lt) => {
        const u = lt - ti.hitAt, base = KC[ti.ci];
        if (ti.state === 0 || (u > TILE.shake + 0.7 && u < TILE.shake + TILE.back)) return base;
        const k = Math.floor(u * 22 + hash2(ti.x, ti.z) * 3) % 3;
        return k === 0 ? base : tc.copy(base).lerp(k === 1 ? GL1 : GL2, 0.7);
    };
    const setN = (m, n) => { if (!m) return; m.count = n; if (n) m.instanceMatrix.needsUpdate = true; };

    const near = (z, camZ, d) => Math.abs(z - camZ) < d;
    // the Vanishing Bridges and their signs (client/src/vbridge.js)
    const vb = buildVBridges(group, wi, vbridges, low);
    let warm = false;
    const fx = {
        sweepers, sliders, balls, gumZones, walls, tiles, candies, slideMesh, crushers, crushMesh, maws, gates, crosses, floods, giants,
        // the walls you've smashed, the keys you've broken: yours alone; t: your clock (seconds)
        wallUp: (w, t) => t - w.burstAt > 6,
        burst(w, t) {
            w.burstAt = t; w.fxAt = CU.uNow.value;
            if (aB && w.idx >= wWalls.lo && w.idx < wWalls.hi) { aB[w.idx - wWalls.lo] = w.fxAt; aBA.needsUpdate = true; }
            v3.set(0, 3, w.o.z);
            for (let i = 0; i < 4; i++) { v3.x = (i - 1.5) * 8; FX.dust(v3, low ? 2 : 4, 1.6, dustC); FX.splash(v3, Wd.keys[(w.i + i) % 3], low ? 2 : 4, 1.2); }
            v3.set(0, 5, w.o.z); FX.popSpark(v3, Wd.trim);
        },
        bonk(w, t) { w.wobT = t; },
        // a key under you starts to give (it drops TILE.shake later and comes back TILE.back after that)
        touch(ti, t) { if (ti.state === 0) { ti.state = 1; ti.hitAt = t; } },
        tileSolid: (ti, t) => ti.state === 0 || (ti.state === 1 && t - ti.hitAt < TILE.shake),
        // which Golden Keys you've found (kept for old callers: nothing is drawn)
        setCandies(bits) { for (const c of candies) c.got = !!(bits && ((bits[c.k] | 0) & (1 << c.i))); },
        take(c) { if (c) c.got = true; },
        // every frame: t the server's seconds, lt your own clock's, camZ where the camera is along the course
        update(t, lt, camZ) {
            if (vb) vb.update(t, camZ);
            // laser sweepers: each beam turned round its pylon by the server's clock (the hit test in main.js reads the same angle)
            slide(wBars, camZ, R_BARS);
            for (let i = wBars.lo; i < wBars.hi; i++) {
                const s = sweepers[i], a = sweeperAngle(s.o, t) + s.off;
                q4.setFromAxisAngle(T.Object3D.DEFAULT_UP, a);
                m4.compose(v3.set(s.o.x, SWEEP.y + (s.f ?? (s.f = fy(s.o.z))), s.o.z), q4, s3.set(1, 1, 1));
                bars.setMatrixAt(i - wBars.lo, m4);
                if (barGlow) barGlow.setMatrixAt(i - wBars.lo, m4);
            }
            setN(bars, wBars.hi - wBars.lo); setN(barGlow, wBars.hi - wBars.lo);
            // sliding laser gates: wall to wall on the server's clock (sliderAt: the same as the hit test)
            slide(wSlides, camZ, R_SLIDES);
            for (let i = wSlides.lo; i < wSlides.hi; i++) {
                const s = sliders[i];
                m4.makeTranslation(sliderAt(s.o, t), s.f ?? (s.f = fy(s.o.z)), s.o.z);
                slideMesh.setMatrixAt(i - wSlides.lo, m4);
                if (slideGlow) slideGlow.setMatrixAt(i - wSlides.lo, m4);
            }
            setN(slideMesh, wSlides.hi - wSlides.lo); setN(slideGlow, wSlides.hi - wSlides.lo);
            // spike presses: up, shaking just before they drop, slammed down, lifting (crusherY: the same as the hit test)
            if (crushers.length) {
                slide(wCrush, camZ, R_CRUSH);
                for (let i = wCrush.lo; i < wCrush.hi; i++) {
                    const c = crushers[i], wn = SG.crusherWarn ? SG.crusherWarn(c.o, t) : 0, jx = wn ? Math.sin(lt * 63 + i) * 0.18 * wn : 0;
                    m4.makeTranslation(jx, (c.f ?? (c.f = fy(c.o.z))) + SG.crusherY(c.o, t) + (wn ? Math.abs(Math.sin(lt * 47)) * 0.14 * wn : 0), c.o.z);
                    crushMesh.setMatrixAt(i - wCrush.lo, m4);
                }
                setN(crushMesh, wCrush.hi - wCrush.lo);
            }
            if (ballMesh) {
                slide(wBalls, camZ, R_BALLS);
                for (let i = wBalls.lo; i < wBalls.hi; i++) {
                    const b = balls[i];
                    if (b.cross) {
                        // a Grinball across the bridge: rolling round z as it goes, through the lava off the side of the walkway (a splash
                        // as it drops off it, a splash as it comes on)
                        const bx = crossX(b.o, t, HWC);
                        if (bx === null) { b.bx = null; m4.compose(v3.set(0, -80, b.o.z), q4.identity(), s3.set(0.001, 0.001, 0.001)); }
                        else {
                            const off = Math.max(0, Math.abs(bx - b.cx) - b.half + 0.3), sink = Math.min(2.7, off * 3.2), on = sink < 1;
                            if (b.bx !== null && on !== b.on && Math.abs(b.o.z - camZ) < 150) FX.splash(FX.tmpV.set(bx, b.f + 0.4, b.o.z), 0xff8a1a, low ? 4 : 9, on ? 0.9 : 1.3);
                            b.on = on; b.bx = bx;
                            qa.setFromAxisAngle(AX_Z, -bx / CROSS.r); qb.setFromAxisAngle(AX_Y, Math.PI / 2); q4.multiplyQuaternions(qa, qb);
                            const sc = CROSS.r / BALL.r;
                            m4.compose(v3.set(bx, b.f + CROSS.r - sink, b.o.z), q4, s3.set(sc, sc, sc));
                        }
                        ballMesh.setMatrixAt(i - wBalls.lo, m4);
                        continue;
                    }
                    const z = ballZ(b.o, b.i, t), sl = slope(z), roll = z * Math.sqrt(1 + sl * sl) / BALL.r;
                    q4.setFromEuler(e3.set(roll, 0, 0));
                    // a Grinball rolls up out of the floor at the far end to full size where it can hit you;
                    // out past the near end it sinks away into the floor
                    const grow = Math.max(0.12, Math.min(1, (z - b.o.z0 + 12) / 10)), sink = Math.max(0, z - b.o.z1) * 0.6;
                    // (down the hill: on the floor where it is)
                    m4.compose(v3.set(b.x, fy(z) + BALL.r * grow * Math.sqrt(1 + sl * sl) - Math.min(BALL.r * 2.2, sink), z), q4, s3.set(grow, grow, grow));
                    ballMesh.setMatrixAt(i - wBalls.lo, m4);
                }
                setN(ballMesh, wBalls.hi - wBalls.lo);
            }
            // the Maws: both jaws, the upper coming down and the lower coming up as it shuts (mawOpen: the same as the hit test), the
            // whole mouth quivering as it is about to snap (mawWarn)
            if (mawTop) {
                slide(wMaws, camZ, R_MAWS);
                for (let i = wMaws.lo; i < wMaws.hi; i++) {
                    const mw = maws[i], j = i - wMaws.lo, op = mawOpen(mw.o, t), wn = mawWarn(mw.o, t), qx = wn ? Math.sin(lt * 61 + i * 2.3) * 0.22 * wn : 0, qy = wn ? Math.sin(lt * 53 + i) * 0.13 * wn : 0;
                    mawTop.setMatrixAt(j, m4.makeTranslation(qx, mw.f + MAW_SHUT_TOP + (MAW.h - MAW_SHUT_TOP) * op + qy, mw.o.z));
                    mawBot.setMatrixAt(j, m4.makeTranslation(-qx, mw.f + MAW_SHUT_BOT + (MAW_OPEN_BOT - MAW_SHUT_BOT) * op - qy, mw.o.z));
                }
                setN(mawTop, wMaws.hi - wMaws.lo); setN(mawBot, wMaws.hi - wMaws.lo);
            }
            // the Lava Gates: the portcullis up into its lintel by gateLift, the frame still; the sign counting down (redrawn only when
            // its words change)
            if (gateMesh) {
                const moved = slide(wGates, camZ, R_GATES);
                for (let i = wGates.lo; i < wGates.hi; i++) {
                    const g = gates[i];
                    gateMesh.setMatrixAt(i - wGates.lo, m4.makeTranslation(0, g.f + gateLift(g.o, t) * (GATE.h + 1.4), g.o.z));
                    if (moved) gateFrame.setMatrixAt(i - wGates.lo, m4.makeTranslation(0, g.f, g.o.z));
                }
                setN(gateMesh, wGates.hi - wGates.lo); setN(gateFrame, wGates.hi - wGates.lo);
                for (const g of gates) {
                    const nr = near(g.o.z, camZ, 300);
                    g.signMesh.visible = warm || nr;
                    if (!nr) continue;
                    const w = gateWait(g.o, t), sec = w > 0 ? Math.ceil(w - 1e-6) : 0;
                    if (sec !== g.lastSec) { g.lastSec = sec; g.sign.draw(sec > 0 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : 'GO!', sec === 0); }
                }
            }
            // the Lava Floods: the lava plane at the height floodLevel says; before it rises, seeping up between the keys
            for (const f of floods) { if (near(f.o.z, camZ, 300)) f.plane.set(floodLevel(f.o, t), floodWarn(f.o, t), f.f); else f.plane.set(0, 0, f.f); }
            // crates: falling from the ceiling once their shadow has grown, tumbling; a thud, a little hop, then down into the floor
            if (gumMesh) {
                let n = 0;
                for (const zn of gumZones) {
                    if (!near(zn.o.z, camZ, 220)) continue;
                    gumballsAt(zn.o, t, zn.list);
                    for (const d of zn.list) {
                        if (n >= GUM_MAX) break;
                        const u = t - d.t0, land = GUM.warn + GUM.fall, ur = Math.min(u, land) - GUM.warn;
                        let y;
                        if (u < GUM.warn) y = 60; else if (u < land) { const f = (u - GUM.warn) / GUM.fall; y = CRATE + (1 - f * f) * 56; } else { const f = u - land; y = CRATE + Math.abs(Math.sin(f * 9)) * 1.2 * Math.exp(-f * 6) - Math.max(0, f - 0.35) * 9; }
                        const vis = u >= GUM.warn - 0.25 && u < land + 0.65 ? 1 : 0;
                        // tumbling as it falls, square on the floor once it lands
                        if (u < land) q4.setFromEuler(e3.set(ur * 5 + (d.s % 7), ur * 3, (d.s % 5) * 0.7)); else q4.setFromEuler(e3.set(0, (d.s % 5 - 2) * 0.14, 0));
                        const fd = fy(d.z);
                        m4.compose(v3.set(d.x, y + fd, d.z), q4, s3.set(vis, vis, vis));
                        gumMesh.setMatrixAt(n, m4); gumMesh.setColorAt(n, STONE[d.c]);
                        const k = u < land ? Math.min(1, u / land) : Math.max(0, 1 - (u - land) * 2.5), r = GUM.hit * (0.55 + 0.45 * Math.min(1, u / land));
                        m4.makeScale(r, 1, r).setPosition(d.x, fd + 0.08, d.z);
                        shMesh.setMatrixAt(n, m4); shK[n] = k;
                        n++;
                    }
                }
                gumMesh.count = n; shMesh.count = n;
                if (n) { gumMesh.instanceMatrix.needsUpdate = true; gumMesh.instanceColor.needsUpdate = true; shMesh.instanceMatrix.needsUpdate = true; shG.attributes.aK.needsUpdate = true; }
            }
            // keycap walls: standing (rattling just after you bounce off), smashed (its keys flying, in the shader), gone, growing back
            if (wallMesh) {
                if (slide(wWalls, camZ, R_WALLS)) {
                    for (let i = wWalls.lo; i < wWalls.hi; i++) { wallMesh.setColorAt(i - wWalls.lo, walls[i].c); aB[i - wWalls.lo] = walls[i].fxAt; }
                    if (wallMesh.instanceColor) wallMesh.instanceColor.needsUpdate = true;
                    aBA.needsUpdate = true;
                }
                for (let i = wWalls.lo; i < wWalls.hi; i++) {
                    const w = walls[i], since = lt - w.burstAt, up = since > 6, back = Math.min(1, Math.max(0, (since - 6) * 3)), wob = Math.max(0, 1 - (lt - w.wobT) * 1.5);
                    // (with the camera in it, it's not drawn: no see-through dither in its shader, so the nearest wall hides the ones
                    // behind it before they're shaded; while its keys fly it's drawn whole, the shader moving them)
                    const k = since >= 0 && since < FLY + 0.1 ? 1 : up && Math.abs(w.o.z - camZ) > JWALL.d / 2 + 3 ? (w.burstAt > 0 ? back : 1) : 0, sq = 1 + Math.sin(lt * 24) * 0.05 * wob;
                    m4.compose(v3.set(Math.sin(lt * 31) * 0.25 * wob, w.f ?? (w.f = fy(w.o.z)), w.o.z), q4.identity(), s3.set(k, k * sq, k));
                    wallMesh.setMatrixAt(i - wWalls.lo, m4);
                }
                setN(wallMesh, wWalls.hi - wWalls.lo);
            }
            // crumbling keys: a broken one comes back after a while (wherever the camera is); the ones near it drawn, still or moving
            for (const ti of tiles) if (ti.state !== 0 && lt - ti.hitAt >= TILE.shake + TILE.back + 0.4) ti.state = 0;
            const tMoved = slide(wTiles, camZ, R_TILES);
            let tAny = tMoved;
            if (tMoved) { for (let i = wTiles.lo; i < wTiles.hi; i++) tileMesh.setColorAt(i - wTiles.lo, KC[tiles[i].ci]); if (tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true; }
            let cAny = false;
            for (let i = wTiles.lo; i < wTiles.hi; i++) {
                const ti = tiles[i];
                if (!tMoved && ti.state === 0 && !ti.moved) continue;
                tileMesh.setMatrixAt(i - wTiles.lo, tileAt(ti, lt)); tAny = true;
                if (ti.state !== 0 || ti.moved) { tileMesh.setColorAt(i - wTiles.lo, tileCol(ti, lt)); cAny = true; }
                ti.moved = ti.state !== 0;
            }
            tileMesh.count = wTiles.hi - wTiles.lo;
            if (tAny && tileMesh.count) tileMesh.instanceMatrix.needsUpdate = true;
            if (cAny && tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true;
            // flicker keys: each row there, shaking and flickering as the wave comes, gone (sunk away) while it goes through, back up after
            if (blinks.length) {
                const bMoved = slide(wBlinks, camZ, R_BLINKS);
                for (let i = wBlinks.lo; i < wBlinks.hi; i++) {
                    const b = blinks[i], u = blinkPhase(b.o, b.ri, t), on = u < b.o.on;
                    let y = b.f - 0.02, sc = 1, rx = 0, rz = 0, fl = 0;
                    if (on) {
                        if (u < 0.22) { const k2 = u / 0.22; y -= 2.4 * (1 - k2); sc = k2; }
                        if (u > b.o.on - BLINK.warn) { const w2 = (u - (b.o.on - BLINK.warn)) / BLINK.warn; rx = Math.sin(lt * 71 + b.x) * 0.07 * w2; rz = Math.cos(lt * 57 + b.z) * 0.07 * w2; fl = w2; y -= 0.15 * w2; if (Math.floor(lt * 30 + b.z) % 3 === 0) sc *= 0.9; }
                    } else { const v = u - b.o.on; y -= Math.min(3, v * 14); sc = Math.max(0, 1 - v * 5); }
                    q4.setFromEuler(e3.set(rx, 0, rz));
                    blinkMesh.setMatrixAt(i - wBlinks.lo, m4.compose(v3.set(b.x, y, b.z), q4, s3.set(sc, sc, sc)));
                    blinkMesh.setColorAt(i - wBlinks.lo, tc.copy(KC[b.ci]).lerp((Math.floor(lt * 18 + b.x * 0.3) & 1) ? FLASH : FLASH2, fl * 0.8));
                }
                blinkMesh.count = wBlinks.hi - wBlinks.lo;
                if (blinkMesh.count) { blinkMesh.instanceMatrix.needsUpdate = true; if (blinkMesh.instanceColor) blinkMesh.instanceColor.needsUpdate = true; }
                void bMoved;
            }
            // the giants: the nearest to the camera (ahead of it first), walking their rounds on the server's clock (giantAt: the hit test's)
            if (giantPool.length) {
                let n = 0;
                for (let pass = 0; pass < 2 && n < giantPool.length; pass++) for (const gi of giants) {
                    if (n >= giantPool.length) break;
                    const dz = camZ - gi.o.z, ok = pass === 0 ? dz > -40 && dz < 330 : dz <= -40 && dz > -120;
                    if (!ok) continue;
                    SG.giantAt(gi.o, t, gq);
                    giantPool[n++].set(true, gq.x, gi.f, gq.z, gq.ry, t, gi.speed);
                }
                for (; n < giantPool.length; n++) giantPool[n].set(false);
            }
            for (const m of meshes) m.visible = warm || m.count > 0;
        },
        // the chaser: on, where its reach is (x, y on the floor, z), its facing (0 north), the time, what it's doing ('burst' rising
        // out of the floor, 'run', 'bite'), and which one: 'monster' (Clackjaw) or 'wall' (the wall of lava, x 0); off: hidden
        chaser(on, x, y, z, ry, t, mode, kind) {
            if (!on) { if (scorp) scorp.set(false); if (lavaWall) lavaWall.set(false); return; }
            if (kind === 'wall') { if (scorp) scorp.set(false); if (lavaWall) lavaWall.set(true, x, y, z, ry, t, mode); }
            else { if (lavaWall) lavaWall.set(false); if (scorp) scorp.set(true, x, y, z, ry, t, mode); }
        },
        scorpion: () => scorp,
        lavaWall: () => lavaWall,
        showAll(on) {
            warm = !!on;
            for (const m of meshes) m.visible = warm || m.count > 0;
            if (scorp) scorp.warm(warm);
            if (lavaWall) lavaWall.warm(warm);
            if (vb) vb.warm(warm);
            for (const g of giantPool) g.warm(warm);
            for (const f of floods) f.plane.warm(warm);
            for (const g of gates) g.signMesh.visible = warm;
        },
        dispose() {
            for (const m of meshes) { group.remove(m); m.dispose(); }
            for (const g of geos) g.dispose();
            for (const m of mats) m.dispose();
            if (scorp) scorp.dispose();
            if (lavaWall) lavaWall.dispose();
            if (vb) vb.dispose();
            for (const g of giantPool) g.dispose();
            for (const f of floods) f.plane.dispose();
            for (const g of gates) { group.remove(g.signMesh); g.sign.dispose(); }
            if (signM) for (const m of signM) m.dispose();
        },
    };
    fx.update(CU.uNow.value, 0, 0);
    return fx;
}
// where the rolling Grinballs of a stage are now (for the keycap floor: they press the keys down as they go): calls fn(x, z) for each
// (the hill's, and the ones rolling across the bridge)
export function eachBall(fx, t, k, fn) {
    for (const b of fx.balls) {
        if (b.k !== k) continue;
        if (b.cross) { const x = SG.crossX(b.o, t, SW.W.halfW); if (x !== null) fn(x, b.o.z); } else fn(b.x, ballZ(b.o, b.i, t));
    }
}
