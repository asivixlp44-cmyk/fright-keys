// The keycap floor: the giant mechanical-keyboard keys floored all along the Test Track (and the keyboard carpets in Lab HQ, and the
// race's lanes). Every key is an instance of one of two shapes: a sculpted keycap close up (rounded corners, a tapered skirt, a rolled
// bevel, a dished top with its letter on it) and a plain tapered block further off. The keys are kept in chunks along the course; each
// frame the chunks the camera sees are picked (near ones sculpted, far ones plain, the rest none) and only when that choice changes are
// their instances copied into the two meshes: two draws for every key in view.
// The typing is all in the vertex shader: a key clacks down under whoever stands on it (uPress: up to 8 feet or monsters) and every
// footstep sends a ripple out that sets the keys round it bobbing like a fast typist's (uHit: the last 16 steps, each a time and a
// strength). Lit (Lambert) and by the halls' baked light (lightfield.js): aged plastic in rich colours (richKey), every key a shade of
// its own, grimed round its dish and polished and scratched where it's walked on, dark down in the gaps, a lit rim on its bevel; the
// letters come from one crisp glyph atlas (pressed into the plastic; glowing in the sectors whose legends glow: unlit colour added, no
// bloom).
import { T, renderer } from './engine.js';
import { CU } from './clock.js';
import { litMaterial } from './lightfield.js';
import { grainNoise } from './textures.js';

const PRESS_N = 8, HIT_N = 16;
// how high a key's top stands over the floor the runners walk on, and how far a press pushes it down (so a pressed key's top sits
// just under your foot and the keys round it stand a little proud)
export const KEY_TOP = 0.22, KEY_TRAVEL = 0.3;
// shared by every keycap mesh (the world's and a race's): set by main.js every frame; the legends by the world being shown
export const jellyU = {
    uPress: { value: Array.from({ length: PRESS_N }, () => new T.Vector4(0, 0, 1, 0)) },
    uHit: { value: Array.from({ length: HIT_N }, () => new T.Vector4(0, 0, -99, 0)) },
    uLegend: { value: new T.Color(0x1e3a24) },
    uGlow: { value: 0 },
    // how much of an RGB wave runs through the glowing legends (0 none, 1 all of it)
    uRgb: { value: 0 },
    // the light a key gives off while it's pressed (the sector's)
    uFlash: { value: new T.Color(0x3ae8ff) },
    uGlyphs: { value: null },
};
export const keysU = jellyU;
let hitAt = 0, pressN = 0;
// a footstep (or a landing, or a monster coming down) at x, z: amp 1 a step, more for a landing
export function jellyHit(x, z, amp) { const h = jellyU.uHit.value[hitAt]; h.set(x, z, CU.uNow.value, amp ?? 1); hitAt = (hitAt + 1) % HIT_N; }
// who's standing on the keys this frame: begin, then press(x, z, radius, strength 0..1) for each (at most 8)
export function jellyPressBegin() { pressN = 0; }
export function jellyPress(x, z, r, k) { if (pressN >= PRESS_N) return; jellyU.uPress.value[pressN++].set(x, z, r, k); }
export function jellyPressEnd() { for (let i = pressN; i < PRESS_N; i++) jellyU.uPress.value[i].w = 0; }
// the world's legends: their colour and how much they glow (0 printed, 1 backlit)
export function setKeyLegend(color, glow, rgb, flash) { jellyU.uLegend.value.set(color); jellyU.uGlow.value = glow || 0; jellyU.uRgb.value = rgb || 0; if (flash !== undefined) jellyU.uFlash.value.set(flash); }

// ----- the colours: the keyways' pastels made into real keycap plastic: the off-whites an aged warm ivory-grey, the colours deeper and
// richer, the darks darker -----
const rc = new T.Color(), hsl = { h: 0, s: 0, l: 0 }, IVORY = new T.Color(0xbdb4a6), richCache = new Map();
export function richKey(hex) {
    let v = richCache.get(hex);
    if (v !== undefined) return v;
    rc.set(hex).getHSL(hsl, T.SRGBColorSpace);
    const { h, s: sat, l } = hsl;
    if (l > 0.82) { rc.setHSL(h, sat * 0.6, 0.72 + (l - 0.82) * 0.3, T.SRGBColorSpace).lerp(IVORY, 0.45); }
    else if (l > 0.36) rc.setHSL(h, Math.min(1, sat * 0.9), l * 0.76, T.SRGBColorSpace);
    else rc.setHSL(h, Math.min(1, sat * 0.9), l * 0.8, T.SRGBColorSpace);
    v = rc.getHex();
    richCache.set(hex, v);
    return v;
}
const luma = (c) => { rc.set(c); return 0.2126 * rc.r + 0.7152 * rc.g + 0.0722 * rc.b; };

// ----- the letters: one atlas, 8 x 8 cells, white on black (the red channel is how much of the letter); the last: a spacebar's mark -----
export const GLYPHS = 'QWERTYUIOPASDFGHJKLZXCVBNM1234567890!?#$%&*+=<>/←↑→↓★♥♪✦⎵'.split('');
let glyphTex = null;
function glyphAtlas() {
    if (glyphTex) return glyphTex;
    const N = 1024, C = 128, c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    GLYPHS.forEach((g, i) => {
        const cx = (i % 8) * C + C / 2, cy = Math.floor(i / 8) * C + C / 2;
        if (g === '⎵') {
            // the spacebar's mark, drawn (not every font has it)
            x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
            x.beginPath(); x.moveTo(cx - 40, cy - 8); x.lineTo(cx - 40, cy + 14); x.lineTo(cx + 40, cy + 14); x.lineTo(cx + 40, cy - 8); x.stroke();
            return;
        }
        x.font = (g.length > 1 ? '700 44px' : '700 78px') + ' "Segoe UI", "Helvetica Neue", Arial, "Segoe UI Symbol", sans-serif';
        x.fillText(g, cx, cy + 4);
    });
    glyphTex = new T.CanvasTexture(c);
    glyphTex.colorSpace = T.NoColorSpace;
    glyphTex.generateMipmaps = true;
    glyphTex.minFilter = T.LinearMipmapLinearFilter;
    glyphTex.magFilter = T.LinearFilter;
    glyphTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    jellyU.uGlyphs.value = glyphTex;
    return glyphTex;
}

// ----- the shapes: a key of half width 1, its top at y 0 and its foot at y -1 (each instance is scaled: x/z its half width, y how deep
// its skirt goes). aY: how far up (0 the foot, 1 the top face); aUv: where across it (-1..1 over the top face), for the letter and the
// wear. level 2: sculpted (a rolled bevel, a dished top), 1: simpler (Low), 0: a plain tapered block (far off) -----
const SHAPES = [
    { rings: [[1.0, 0.0, -1, 80, 0], [0.8, 0.0, 0, 62, 1]], dish: 0 },
    { rings: [[1.0, 0.16, -1, 82, 0], [0.9, 0.17, -0.16, 58, 0.86], [0.8, 0.15, 0, 8, 1]], dish: -0.05 },
    { rings: [[1.0, 0.15, -1, 80, 0], [0.86, 0.21, -0.13, 55, 0.88], [0.775, 0.2, 0, 12, 1], [0.52, 0.16, -0.07, -12, 1]], dish: -0.095 },
];
function keyGeo(level) {
    const S = SHAPES[level], pos = [], nor = [], ay = [], uv = [], idx = [], half = 0.775;
    // a ring of 8 (a square with its corners cut) at height y, half size h, corner cut c
    const ring = (h, c, y) => [[-h + c, y, -h], [h - c, y, -h], [h, y, -h + c], [h, y, h - c], [h - c, y, h], [-h + c, y, h], [-h, y, h - c], [-h, y, -h + c]];
    // each point's way out, between its two edges (the corners rounded off by the light)
    const out = ring(1, 0.18, 0).map((p, i, R) => {
        const e = (a2, b2) => { const dx = b2[0] - a2[0], dz = b2[2] - a2[2], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; };
        const n1 = e(R[(i + 7) % 8], p), n2 = e(p, R[(i + 1) % 8]), x = n1[0] + n2[0], z = n1[1] + n2[1], l = Math.hypot(x, z) || 1;
        return [x / l, z / l];
    });
    const vert = (p, n, y) => { pos.push(...p); nor.push(...n); ay.push(y); uv.push(p[0] / half, p[2] / half); return pos.length / 3 - 1; };
    const rows = S.rings.map(([h, c, y, deg, a2]) => {
        const s = Math.sin(deg * Math.PI / 180), co = Math.cos(deg * Math.PI / 180);
        return ring(h, level ? c : 0, y).map((p, i) => vert(p, level ? [out[i][0] * s, co, out[i][1] * s] : [out[i][0] * 0.5, 0.86, out[i][1] * 0.5], a2));
    });
    // the skirt and the bevel, band by band
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < 8; i++) {
        if (!level && (i & 1)) continue;
        const j = (i + 1) % 8, A = rows[r], B = rows[r + 1];
        idx.push(A[j], A[i], B[i], A[j], B[i], B[j]);
    }
    // the top face, dished
    const top = rows[rows.length - 1], c0 = vert([0, S.dish, 0], [0, 1, 0], 1);
    for (let i = 0; i < 8; i++) {
        if (!level && (i & 1)) continue;
        const j = (i + 1) % 8;
        idx.push(c0, top[j], top[i]);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('aY', new T.Float32BufferAttribute(ay, 1));
    g.setAttribute('aUv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    // (far off: flat facets)
    if (!level) { const f = g.toNonIndexed(); f.computeVertexNormals(); g.dispose(); return f; }
    return g;
}

export const KEY_TYPE_GLSL = `
vec3 jIp = instanceMatrix[3].xyz;
float jPress = 0.0;
for (int i = 0; i < ${PRESS_N}; i++) { vec4 P = uPress[i]; if (P.w > 0.0) { float d = length(jIp.xz - P.xy); jPress = max(jPress, P.w * (1.0 - smoothstep(P.z * 0.4, P.z, d))); } }
float jWob = 0.0;
for (int i = 0; i < ${HIT_N}; i++) {
    vec4 H = uHit[i]; float age = uNow - H.z;
    if (age > 0.0 && age < 1.2) {
        float d = length(jIp.xz - H.xy), a2 = age - d * 0.03;
        if (a2 > 0.0) jWob += H.w * (1.0 - smoothstep(1.5, 5.0 + age * 6.0, d)) * exp(-a2 * 5.5) * sin(a2 * 30.0);
    }
}
jWob = clamp(jWob, -1.2, 1.2);
// down under a foot (a key bottoms out with a touch of overshoot), bobbing with the ripples of the footsteps round it
float jDy = -${KEY_TRAVEL.toFixed(2)} * jPress - 0.1 * jWob;
`;
const mats = new Map();
// (flat: outside the halls, lit evenly: lightfield.js; the same program)
function keyMaterial(key, low, legend, flat) {
    const id = flat ? key + '-flat' : key;
    let m = mats.get(id);
    if (m) return m;
    glyphAtlas();
    m = new T.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow; sh.uniforms.uPress = jellyU.uPress; sh.uniforms.uHit = jellyU.uHit; sh.uniforms.uGrain = { value: grainNoise() };
        sh.uniforms.uLegend = jellyU.uLegend; sh.uniforms.uGlow = jellyU.uGlow; sh.uniforms.uGlyphs = jellyU.uGlyphs; sh.uniforms.uRgb = jellyU.uRgb; sh.uniforms.uFlash = jellyU.uFlash;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aY; attribute vec2 aUv; attribute float aL; attribute vec4 aLg; uniform float uNow; uniform vec4 uPress[${PRESS_N}]; uniform vec4 uHit[${HIT_N}];
varying float vY; varying vec2 vUv; varying float vL; varying float vPress; varying float vHue; varying vec4 vLg; varying float vKh;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
${KEY_TYPE_GLSL}
transformed.y += jDy / max(0.2, instanceMatrix[1].y);
vY = aY; vUv = aUv; vL = aL; vLg = aLg; vPress = jPress; vHue = jIp.z * 0.011 + jIp.x * 0.017 - uNow * 0.22;
vKh = fract(sin(dot(jIp.xz, vec2(12.9898, 78.233))) * 43758.5453);`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uRgb; uniform vec3 uFlash; uniform sampler2D uGlyphs; uniform sampler2D uGrain; varying float vY; varying vec2 vUv; varying float vL; varying float vPress; varying float vHue; varying vec4 vLg; varying float vKh;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
// every key a batch of plastic of its own, some yellowed
diffuseColor.rgb *= 0.9 + 0.18 * vKh;
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 0.97, 0.86), step(0.74, vKh));
float jTop = step(0.995, vY), jEd = max(abs(vUv.x), abs(vUv.y));
${low || !legend ? 'vec4 jG = vec4(0.5, 0.35, 0.3, 0.5);' : 'vec4 jG = texture2D(uGrain, vUv * 0.23 + vec2(vKh * 7.13, vKh * 3.71));'}
// grime round the dish and in its corners, grain, the scuffed polish of a thousand footsteps, fine scratches
diffuseColor.rgb *= 1.0 - jTop * (smoothstep(0.45, 1.18, jEd + (jG.g - 0.5) * 0.7) * 0.3 + (jG.a - 0.5) * 0.14);
diffuseColor.rgb += jTop * 0.028 * (1.0 - smoothstep(0.15, 0.75, length(vUv - vec2((vKh - 0.5) * 0.5, 0.08)))) * (1.0 - jG.g);
diffuseColor.rgb *= 1.0 + jTop * smoothstep(0.8, 0.96, jG.b) * 0.16;
// down the sides into the dark of the gap, a lit roll of bevel round the top
diffuseColor.rgb *= 0.16 + 0.84 * smoothstep(0.02, 0.9, vY);
diffuseColor.rgb *= 1.0 + 0.3 * smoothstep(0.9, 0.97, vY) * (1.0 - smoothstep(0.985, 1.0, vY)) + jTop * 0.1 * smoothstep(0.84, 0.98, jEd) * step(vUv.y, 0.55);
// the legends' light: the sector's colour, or an RGB wave rolling down the board
float uGlow = vLg.w;
vec3 jLc = uRgb > 0.01 && uGlow > 0.5 ? mix(vLg.rgb, 0.55 + 0.45 * cos(6.2832 * (vHue + vec3(0.0, 0.33, 0.67))), uRgb) : vLg.rgb;
${legend ? `float jLeg = 0.0;
if (vY > 0.99 && vL >= 0.0) {
    vec2 cell = vec2(mod(vL, 8.0), 7.0 - floor(vL / 8.0));
    vec2 gu = clamp(vUv * 0.5 + 0.5, 0.02, 0.98);
    vec2 gt = (cell + vec2(gu.x, 1.0 - gu.y)) / 8.0;
    jLeg = texture2D(uGlyphs, gt).r;
    // (pressed in: a shadow along its upper edge, worn a little thin in places)
    float jSh = max(0.0, texture2D(uGlyphs, gt + vec2(-0.0016, 0.0028)).r - jLeg);
    diffuseColor.rgb *= 1.0 - jSh * 0.35 * (1.0 - uGlow);
    diffuseColor.rgb = mix(diffuseColor.rgb, jLc, jLeg * (1.0 - 0.6 * uGlow) * (0.86 + 0.14 * smoothstep(0.1, 0.5, jG.a)));
}` : 'float jLeg = 0.0;'}
${low ? '' : 'if (length(vViewPosition) < 7.0) { float dk = 1.0 - smoothstep(3.0, 7.0, length(vViewPosition)); if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < dk * 2.0) discard; }'}`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
// a little of its own colour (bright keycap plastic), the letters backlit where the world's legends glow, a pressed key's flash
totalEmissiveRadiance += diffuseColor.rgb * (0.12 * vPress) + jLc * jLeg * uGlow * 1.25 + (uRgb > 0.01 && uGlow > 0.5 ? jLc : uFlash) * vPress * 0.5 * smoothstep(0.55, 1.0, vY);`);
    };
    m.customProgramCacheKey = () => 'sbe-key-' + key;
    litMaterial(m, { base: 0.78, gain: 1.08, self: 0.06, key: 'keys', vertex: true, low, flat });
    mats.set(id, m);
    return m;
}

const tc = new T.Color(), mm = new T.Matrix4(), fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere(new T.Vector3(), 1), kq = new T.Quaternion(), kp = new T.Vector3(), ks = new T.Vector3(), KX = new T.Vector3(1, 0, 0);
// list: [{ x, z, r (half width), c (colour), lg? (its legend's colour), gl? (1: its legend glows), sx? (half width across x for a wide key), y? (its top), h? (how deep its skirt goes),
// L? (its letter: an index into GLYPHS, -1 none; picked from x and z when missing), rx? (tilted about x: a key on a ramp) }]
// o: { low, chunk (studs along z), near (studs: sculpted inside this), far (studs: none beyond this), y (the tops), course (in the
// halls: lit by their baked light; else evenly) }
export function buildJelly(parent, list, o) {
    o = o || {};
    const low = !!o.low, C = o.chunk || 36, NEAR = o.near ?? (low ? 80 : 105), FAR = o.far ?? (low ? 240 : 380), y0 = o.y ?? KEY_TOP;
    const nearG = keyGeo(low ? 1 : 2), farG = keyGeo(0);
    // the chunks: by z (and x for Lab HQ's carpets), each its instances' matrices, colours and letters ready to copy
    const byKey = new Map();
    for (const d of list) {
        const key = Math.floor(d.z / C) * 1000 + Math.floor((d.x + 500) / (o.chunkX || 1000));
        let ch = byKey.get(key);
        if (!ch) { ch = { items: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9 }; byKey.set(key, ch); }
        ch.items.push(d);
        const rx = d.sx ?? d.r;
        ch.x0 = Math.min(ch.x0, d.x - rx); ch.x1 = Math.max(ch.x1, d.x + rx); ch.z0 = Math.min(ch.z0, d.z - d.r); ch.z1 = Math.max(ch.z1, d.z + d.r);
        const ky = d.y ?? y0; ch.y0 = Math.min(ch.y0, ky - 1.5); ch.y1 = Math.max(ch.y1, ky + 0.5);
    }
    const chunks = [...byKey.values()].map((ch) => {
        const n = ch.items.length, M = new Float32Array(n * 16), Cc = new Float32Array(n * 3), Lc = new Float32Array(n), Lg = new Float32Array(n * 4);
        ch.items.forEach((d, i) => {
            if (d.rx) mm.compose(kp.set(d.x, d.y ?? y0, d.z), kq.setFromAxisAngle(KX, d.rx), ks.set(d.sx ?? d.r, d.h ?? 1.5, d.r));
            else mm.makeScale(d.sx ?? d.r, d.h ?? 1.5, d.r).setPosition(d.x, d.y ?? y0, d.z);
            mm.toArray(M, i * 16);
            const kc = richKey(d.c);
            tc.set(kc); Cc[i * 3] = tc.r; Cc[i * 3 + 1] = tc.g; Cc[i * 3 + 2] = tc.b;
            Lc[i] = d.L ?? (d.sx && d.sx > d.r * 1.3 ? -1 : Math.abs(Math.floor(d.x * 7.13 + d.z * 3.71)) % 36);
            // its legend: this key's own colourway (d.lg: a colour, d.gl: 1 backlit), else the world's as set when this was built
            // (on a dark key a printed legend is light, like a real set's)
            const glow = d.gl ?? jellyU.uGlow.value;
            if (d.lg !== undefined) tc.set(d.lg); else tc.copy(jellyU.uLegend.value);
            if (!glow && luma(kc) < 0.085 && 0.2126 * tc.r + 0.7152 * tc.g + 0.0722 * tc.b < 0.12) tc.set(0xbfb6aa);
            Lg[i * 4] = tc.r; Lg[i * 4 + 1] = tc.g; Lg[i * 4 + 2] = tc.b; Lg[i * 4 + 3] = glow;
        });
        const cx = (ch.x0 + ch.x1) / 2, cz = (ch.z0 + ch.z1) / 2;
        return { n, M, C: Cc, L: Lc, G: Lg, c: new T.Vector3(cx, (ch.y0 + ch.y1) / 2, cz), rad: Math.hypot(ch.x1 - ch.x0, ch.z1 - ch.z0, ch.y1 - ch.y0) / 2 + 2, state: 0 };
    });
    const total = Math.max(1, list.length);
    const mk = (g, key, legend) => {
        g.setAttribute('aL', new T.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(T.DynamicDrawUsage));
        g.setAttribute('aLg', new T.InstancedBufferAttribute(new Float32Array(total * 4), 4).setUsage(T.DynamicDrawUsage));
        const mesh = new T.InstancedMesh(g, keyMaterial(key, low, legend, !o.course), total);
        mesh.setColorAt(0, tc.set(0xffffff));
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        mesh.count = 0; mesh.visible = false;
        mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = !low;
        mesh.matrixAutoUpdate = false;
        parent.add(mesh);
        return mesh;
    };
    const nearM = mk(nearG, low ? 'nl' : 'n', true), farM = mk(farG, low ? 'fl' : 'f', false);
    let sig = -1;
    const fill = (mesh, want) => {
        let at = 0;
        const La = mesh.geometry.attributes.aL, Ga = mesh.geometry.attributes.aLg;
        for (const ch of chunks) if (ch.state === want) { mesh.instanceMatrix.array.set(ch.M, at * 16); mesh.instanceColor.array.set(ch.C, at * 3); La.array.set(ch.L, at); Ga.array.set(ch.G, at * 4); at += ch.n; }
        mesh.count = at; mesh.visible = at > 0;
        if (at) {
            mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, at * 16); mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, at * 3); mesh.instanceColor.needsUpdate = true;
            La.clearUpdateRanges(); La.addUpdateRange(0, at); La.needsUpdate = true;
            Ga.clearUpdateRanges(); Ga.addUpdateRange(0, at * 4); Ga.needsUpdate = true;
        }
    };
    const J = {
        meshes: [nearM, farM], count: list.length,
        // every frame: which chunks the camera sees, and how close; the meshes are refilled only when that changes
        update(camera, force) {
            camera.updateMatrixWorld();
            fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
            const cp = camera.position;
            let changed = !!force || sig < 0;
            for (let i = 0; i < chunks.length; i++) {
                const ch = chunks[i], d = ch.c.distanceTo(cp) - ch.rad;
                sph.center.copy(ch.c); sph.radius = ch.rad;
                const st = d > FAR || !fr.intersectsSphere(sph) ? 0 : d < NEAR ? 1 : 2;
                if (st !== ch.state) { ch.state = st; changed = true; }
            }
            if (!changed) return;
            sig = 1;
            fill(nearM, 1); fill(farM, 2);
        },
        // everything near in view (the warm-up: every program drawn once)
        showAll() { for (const ch of chunks) ch.state = 0; if (chunks[0]) chunks[0].state = 1; if (chunks[1]) chunks[1].state = 2; fill(nearM, 1); fill(farM, 2); sig = -1; },
        dispose() {
            for (const m of [nearM, farM]) { if (m.parent) m.parent.remove(m); m.dispose(); }
            nearG.dispose(); farG.dispose();
        },
    };
    return J;
}
export const buildKeys = buildJelly;

// ----- rows of keys like a real keyboard: a regular pitch, each row staggered from the last, the world's colourway (mostly the
// main colour, some of the second, an accent now and then, a wide key every so often). clear(x, z) says where not -----
export function keyRows(out, colours, R, low, x0, x1, z0, z1, clear, o) {
    o = o || {};
    const pitch = o.pitch || (low ? 4.9 : 4.3), r0 = pitch * 0.45, stag = [0, 0.25, 0.5, 0.75];
    let row = 0;
    for (let z = z1 - r0; z > z0 + r0 * 0.5; z -= pitch, row++) {
        let x = x0 + r0 + stag[row % 4] * pitch * 0.5;
        while (x <= x1 - r0 + 0.01) {
            const wide = !low && R() < 0.06 && x + pitch * 1.5 <= x1 - r0 + 0.01;
            const span = wide ? 2 : 1, cx = x + (span - 1) * pitch / 2;
            if (!(clear && clear(cx, z))) {
                const pick = R(), c = wide ? colours[2] : colours[pick < 0.62 ? 0 : pick < 0.9 ? 1 : 2];
                out.push({ x: cx, z, r: r0, sx: wide ? r0 + pitch / 2 : undefined, c, h: o.h ?? 1.5, y: o.y, lg: o.lg, gl: o.gl });
            }
            x += pitch * span;
        }
    }
}
