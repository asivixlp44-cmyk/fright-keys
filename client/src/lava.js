// Molten ground: one surface for every pit, lake, flood and the wall of lava that chases you. Dark plates of cooled crust adrift on
// it, split by cracks that glow deep red to orange (yellow only in their hottest cores, never white), broad patches broken open where
// it still runs, its flow bent about by a slow noise, bubbles swelling and bursting, a shimmer of heat in its colour. Each world's own
// molten stuff (the Asylum's sludge glows green, the Shadow Realm's plasma violet) in the same way. Unlit and matte: no lights, no
// reflections; the fog still applies.
//   buildPitLava(rects, low)          every pit and lake of a world as one mesh ([{ x0, x1, z0, z1, y }])
//   buildMoltenWall(group, Wd, low)   the chasing wall (kind 'wall'): a rolling wave ~11 studs tall, its crest curling over, throwing
//                                     embers, a molten sheet spread behind it: set(on, x, y, z, ry, t, mode)
//   buildFloodPlane(group, o, low)    the lava plane of a Lava Flood (shared/stages.js FLOOD): set(level, warn, floorY)
//   setLavaWorld(Wd)                  the colours of the world being built
import { T, renderer } from './engine.js';
import { CU } from './clock.js';
import { W as WORLD } from '../../shared/world.js';
import { lavaNoise } from './textures.js';
import { lightU } from './lightfield.js';

// each world's molten stuff (sRGB): the crust, the deep glow in the cracks, the hot glow, the hottest core
const PAL = {
    hazard: [0x1f0c08, 0x7c1503, 0xea4a05, 0xffab28],
    cryo: [0x1a0709, 0x6a0905, 0xd62a07, 0xff8420],
    biolab: [0x0c150a, 0x1d4e07, 0x4cb814, 0xc4fa52],
    void: [0x0b0617, 0x2e0a6a, 0x8624e0, 0xf870e4],
};
export const lavaU = {
    uLvNoise: { value: null },
    uLvCrust: { value: new T.Color() }, uLvDeep: { value: new T.Color() }, uLvHot: { value: new T.Color() }, uLvCore: { value: new T.Color() },
};
export function setLavaWorld(Wd) {
    const p = PAL[(Wd && Wd.id) || 'hazard'] || PAL.hazard;
    lavaU.uLvCrust.value.set(p[0]); lavaU.uLvDeep.value.set(p[1]); lavaU.uLvHot.value.set(p[2]); lavaU.uLvCore.value.set(p[3]);
}
setLavaWorld(null);
export const lavaColour = (Wd) => (PAL[(Wd && Wd.id) || 'hazard'] || PAL.hazard)[2];

const LAVA_PARS = `uniform float uNow; uniform sampler2D uLvNoise; uniform vec3 uLvCrust; uniform vec3 uLvDeep; uniform vec3 uLvHot; uniform vec3 uLvCore;`;
// the surface at p (studs) at time t. edge: 1 at a pool's rim (it breaks open against the stone); boost: more heat; far: 0 near .. 1
// far off (the cracks, too fine to see there, become a glow)
const LAVA_GLSL = (low) => `
float lvH(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
vec3 lavaSurface(vec2 p, float t, float edge, float boost, float far) {
    vec4 w = texture2D(uLvNoise, p * 0.0102 + vec2(t * 0.0055, -t * 0.0034));
    vec2 q = p + (w.gb - 0.5) * 7.0;
    vec4 a = texture2D(uLvNoise, q * 0.033 + vec2(t * 0.011, t * 0.0048));
    ${low ? 'vec4 b = a.gbar;' : 'vec4 b = texture2D(uLvNoise, (p + (w.bg - 0.5) * 3.5) * 0.079 + vec2(-t * 0.017, t * 0.027));'}
    float hot = w.g;
    float open = smoothstep(0.63, 0.82, hot + (b.b - 0.5) * 0.42);
    float heat = a.r * (0.5 + 0.95 * hot) ${low ? '' : '+ b.r * 0.46 * smoothstep(0.26, 0.72, hot)'};
    heat = max(heat, open * (0.38 + 0.5 * b.b));
    heat += edge * (0.28 + 0.5 * b.b) + boost;
    heat *= 0.86 + 0.14 * sin(t * 1.2 + a.a * 6.283 + p.y * 0.07);
    heat = mix(heat, max(heat, 0.2 + 0.36 * hot), far);
    // the crust: each plate its own shade, grainy; a faint warmth under it where it's thin
    vec3 c = uLvCrust * (0.42 + 1.15 * a.b * (0.5 + 1.0 * a.a));
    c += uLvDeep * (0.28 * smoothstep(0.34, 0.8, hot) * b.b);
    c = mix(c, uLvDeep, smoothstep(0.09, 0.4, heat));
    c = mix(c, uLvHot, smoothstep(0.4, 0.74, heat));
    c = mix(c, uLvCore, smoothstep(0.76, 1.12, heat));
    // a shimmer of heat over the hot parts
    c *= 1.0 + 0.09 * sin(p.x * 1.9 + t * 3.4 + b.b * 5.0) * sin(p.y * 1.5 - t * 2.7) * smoothstep(0.25, 0.8, heat);
    return c;
}
// bubbles: a few cells of the surface, each now and then raising a skinned dome that bursts in a ring; more and quicker with rate
vec3 lavaBubbles(vec3 c, vec2 p, float t, float rate) {
    vec2 cell = floor(p / 5.5);
    float h = lvH(cell);
    if (h < 0.66 - rate * 0.36) return c;
    float ph = fract(t * (0.2 + 0.24 * lvH(cell + 3.1)) * (1.0 + rate * 1.6) + h * 7.0);
    vec2 d0 = p - (cell + 0.28 + 0.44 * vec2(lvH(cell + 1.7), lvH(cell + 4.3))) * 5.5;
    float d = length(d0), R = 0.18 + ph * (0.75 + 0.7 * fract(h * 13.0));
    if (ph < 0.8) {
        if (d > R + 0.2) return c;
        float dome = 1.0 - smoothstep(R * 0.72, R, d), rim = smoothstep(R - 0.3, R - 0.04, d) * (1.0 - smoothstep(R, R + 0.18, d));
        c = mix(c, uLvDeep * 1.1, dome * 0.55);
        c = mix(c, uLvHot, rim * 0.6);
        c = mix(c, uLvCore, dome * (1.0 - smoothstep(0.0, R * 0.34, length(d0 + vec2(R * 0.3, R * 0.34)))) * 0.45);
    } else {
        // (bursting: a splash torn all round it, fading fast)
        float k = (ph - 0.8) * 5.0, ring = 1.0 - smoothstep(0.0, 0.3, abs(d - R - k * 0.8));
        if (ring > 0.0) {
            float an = atan(d0.y, d0.x), torn = smoothstep(-0.15, 0.65, sin(an * 7.0 + h * 40.0) + 0.6 * sin(an * 3.0 + h * 17.0));
            c = mix(c, uLvHot, ring * torn * (1.0 - k) * (1.0 - k) * 0.85);
        }
    }
    return c;
}`;

const uniformsFor = (extra) => {
    if (!lavaU.uLvNoise.value) lavaU.uLvNoise.value = lavaNoise();
    const u = T.UniformsUtils.merge([T.UniformsLib.fog, extra || {}]);
    Object.assign(u, lavaU);
    u.uNow = CU.uNow;
    return u;
};

// mode 'pit': pits and lakes (their rect in aRect), 'flood' ('pool'): the flood's plane (seeping, covering), 'wall': the wave
export function lavaMaterial(mode, low) {
    if (mode === 'pool') mode = 'flood';
    if (mode === 'wall') return waveMaterial(low);
    const flood = mode === 'flood';
    const m = new T.ShaderMaterial({
        uniforms: uniformsFor({ uCover: { value: 1 }, uWarn: { value: 0 } }), fog: true,
        vertexShader: `${flood ? '' : 'attribute vec4 aRect; varying vec4 vRect;'} varying vec2 vP; varying float vD;
            #include <fog_pars_vertex>
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vP = wp.xz;
                ${flood ? '' : 'vRect = aRect;'}
                vec4 mvPosition = viewMatrix * wp;
                vD = -mvPosition.z;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `${LAVA_PARS} uniform float uCover; uniform float uWarn; ${flood ? '' : 'varying vec4 vRect;'} varying vec2 vP; varying float vD;
            #include <fog_pars_fragment>
            ${LAVA_GLSL(low)}
            void main() {
                float far = smoothstep(70.0, 260.0, vD);
                ${flood ? `
                float warn = uWarn, edge = 0.0;
                // (before it floods it seeps up between the keys: patches that spread, glowing at their lips)
                if (uCover < 0.999) {
                    vec4 s = texture2D(uLvNoise, vP * 0.045 + vec2(uNow * 0.004, 0.0));
                    float mk = s.g * 0.62 + s.b * 0.38;
                    if (mk > uCover) discard;
                    edge = smoothstep(uCover - 0.08, uCover, mk);
                }
                edge = max(edge, smoothstep(${(WORLD.halfW - 1.8).toFixed(1)}, ${(WORLD.halfW + 0.3).toFixed(1)}, abs(vP.x)) * 0.8);
                float t = uNow * (1.0 + warn * 1.6);
                vec3 c = lavaSurface(vP, t, edge, warn * 0.16, far);
                c = lavaBubbles(c, vP, uNow, 0.25 + warn * 0.9);
                c += uLvDeep * warn * 0.35 * (0.6 + 0.4 * sin(uNow * 9.0 + vP.y * 0.4));
                ` : `
                // (how near the rim of its pool: the crust breaks against the walls)
                float rim = min(vRect.z - abs(vRect.x), vRect.w - abs(vRect.y));
                float edge = pow(clamp(1.0 - rim / 2.4, 0.0, 1.0), 2.0);
                vec3 c = lavaSurface(vP, uNow, edge, 0.0, far);
                ${low ? '' : 'c = lavaBubbles(c, vP, uNow, 0.0);'}
                // a dark lip of cooled rock right at the stone
                c = mix(c, uLvCrust * 1.2, (1.0 - smoothstep(0.0, 0.5, rim)) * 0.75);
                `}
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
                #include <fog_fragment>
            }`,
    });
    m.customProgramCacheKey = () => 'frk-lava-' + mode + (low ? '-l' : '');
    return m;
}

// every pit and lake of a world in one mesh: rects [{ x0, x1, z0, z1, y (the surface's height) }]
export function buildPitLava(rects, low) {
    if (!rects.length) return null;
    const pos = [], rect = [], idx = [];
    for (const r of rects) {
        const b = pos.length / 3, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, hw = (r.x1 - r.x0) / 2, hd = (r.z1 - r.z0) / 2;
        for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { pos.push(cx + sx * hw, r.y, cz + sz * hd); rect.push(sx * hw, sz * hd, hw, hd); }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aRect', new T.Float32BufferAttribute(rect, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, lavaMaterial('pit', low));
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = false;
    return mesh;
}

// ----- the wave: its side profile [z, y] from its toe at the floor, up the front (bulging, then hollow under the curl), out to the lip
// of the crest, back over the top and down its back into the molten sheet behind it. Its reach (the toe) at z 0, its body behind -----
const PROFILE = [[-0.5, -0.9], [-1.1, 0.25], [-1.55, 1.7], [-1.25, 3.4], [-0.35, 4.75], [0.05, 6.0], [-0.35, 7.25], [-1.35, 8.35], [-2.25, 8.75], [-2.35, 9.35], [-1.65, 10.2], [-0.35, 10.85], [1.2, 11.0], [2.7, 10.25], [4.05, 8.75], [5.35, 6.75], [6.8, 4.75], [8.4, 3.15], [10.4, 1.95], [13.2, 1.15], [17.5, 0.72], [24, 0.55], [32, 0.45], [38, 0.3], [40, -0.2]];
function catmull(P, n) {
    const out = [], at = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
    // more points where the profile turns (the face and the crest), fewer along the flat sheet
    const w = P.map((p, i) => (i === 0 ? 0 : Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) * (P[i][0] < 8 ? 1 : 0.3))), tot = w.reduce((a, b) => a + b, 0);
    let seg = 1, acc = 0;
    for (let k = 0; k < n; k++) {
        const s = k / (n - 1) * tot;
        while (seg < P.length - 1 && acc + w[seg] < s) { acc += w[seg]; seg++; }
        const t = Math.max(0, Math.min(1, (s - acc) / (w[seg] || 1))), i = seg - 1;
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), t2 = t * t, t3 = t2 * t;
        const f = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
        out.push([f(0), f(1)]);
    }
    return out;
}
function waveGeo(low) {
    const prof = catmull(PROFILE, low ? 30 : 56), nx = low ? 34 : 64, HW = WORLD.halfW + 1.0;
    const pos = [], nor = [], sA = [], idx = [], S = [0];
    for (let j = 1; j < prof.length; j++) S.push(S[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
    // the lip: where the profile reaches furthest forward up high
    let lip = 0;
    for (let j = 0; j < prof.length; j++) if (prof[j][1] > 6 && (lip === 0 || prof[j][0] < prof[lip][0])) lip = j;
    for (let j = 0; j < prof.length; j++) {
        const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1;
        for (let i = 0; i <= nx; i++) {
            const x = -HW + (i / nx) * HW * 2;
            pos.push(x, prof[j][1], prof[j][0]);
            nor.push(0, tz / l, -ty / l);
            sA.push(S[j], S[j] - S[lip]);
        }
    }
    const row = nx + 1;
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < nx; i++) {
        const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
        idx.push(a, b, d, a, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('aS', new T.Float32BufferAttribute(sA, 2));
    g.setIndex(idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 5, 15), 48);
    g.userData.lipZ = prof[lip][0]; g.userData.lipY = prof[lip][1];
    return g;
}
function waveMaterial(low) {
    const m = new T.ShaderMaterial({
        uniforms: uniformsFor({ uRise: { value: 1 }, uSurge: { value: 0 } }), fog: true, side: T.DoubleSide,
        vertexShader: `attribute vec2 aS; uniform float uNow; uniform sampler2D uLvNoise; uniform float uRise; uniform float uSurge;
            varying vec3 vL; varying vec2 vS; varying vec3 vNw; varying float vD; varying float vBump;
            #include <fog_pars_vertex>
            void main() {
                vec3 p = position, n = normal;
                float s = aS.x;
                // lumps rolling over the crest and down its face
                float n1 = texture2D(uLvNoise, vec2(p.x * 0.031, (s + uNow * 4.2) * 0.047)).g - 0.5;
                float n2 = texture2D(uLvNoise, vec2(p.x * 0.083 + 0.37, (s + uNow * 6.5) * 0.115)).b - 0.5;
                float body = smoothstep(0.2, 3.0, s) * (1.0 - smoothstep(19.0, 27.0, s));
                float bump = n1 * 2.3 + n2 * 0.9;
                p += n * bump * body * 0.9;
                // the crest heaving and breaking unevenly along its width
                float cr = exp(-aS.y * aS.y * 0.06);
                p.y += cr * (sin(p.x * 0.27 + uNow * 2.1) * 0.5 + sin(p.x * 0.67 - uNow * 3.3) * 0.28 + n1 * 1.4);
                p.z += cr * (sin(p.x * 0.41 - uNow * 1.9) * 0.55 - uSurge * 1.5);
                p.z -= uSurge * smoothstep(2.0, 9.0, p.y) * 0.9;
                p.y *= uRise;
                vL = p; vS = aS; vBump = bump;
                vNw = normalize(vec3(-n2 * 0.5, n.y, n.z));
                vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
                vD = -mvPosition.z;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `${LAVA_PARS}
            varying vec3 vL; varying vec2 vS; varying vec3 vNw; varying float vD; varying float vBump;
            #include <fog_pars_fragment>
            ${LAVA_GLSL(low)}
            void main() {
                // (right at the lens the wave never fills the screen: it dissolves in a fine checker)
                if (vD < 9.0) { float dk = 1.0 - smoothstep(3.5, 9.0, vD); if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < dk * 2.0) discard; }
                float s = vS.x, lipD = vS.y;
                float sheet = smoothstep(18.0, 26.0, s);
                // the crust rolling down the face (the sheet behind carried along with it)
                vec2 q = vec2(vL.x * 0.95, (s + uNow * 4.2) * 0.95);
                float front = 1.0 - smoothstep(1.2, 3.4, s);
                float crest = exp(-lipD * lipD * 0.35);
                vec3 c = lavaSurface(q, uNow * 1.4, front * 0.55, crest * 0.42 + max(0.0, -vBump) * 0.22 + 0.05 * (1.0 - sheet), 0.0);
                // lumps catch the light on top, their hollows dark; under the curl it's shadowed
                float form = mix(0.78 + 0.34 * smoothstep(-0.4, 0.9, vNw.y), 1.0, sheet);
                float under = smoothstep(4.2, 6.4, vL.y) * (1.0 - smoothstep(-1.6, -0.4, lipD)) * step(vL.z, 1.5);
                c *= form * (1.0 - under * 0.45) * (1.0 + 0.2 * smoothstep(0.1, 0.8, vBump));
                // the breaking lip: ragged bright clots along the crest, torn apart by dark gaps
                vec4 lk = texture2D(uLvNoise, vec2(vL.x * 0.052, uNow * 0.21));
                float edge = 1.0 - smoothstep(0.0, 0.2 + 1.1 * smoothstep(0.35, 0.85, lk.b), abs(lipD + (lk.g - 0.5) * 1.6));
                c = mix(c, mix(uLvHot, uLvCore, smoothstep(0.45, 0.8, lk.g)), edge * smoothstep(0.28, 0.62, lk.g + lk.b * 0.3));
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
                #include <fog_fragment>
            }`,
    });
    m.customProgramCacheKey = () => 'frk-lava-wave' + (low ? '-l' : '');
    return m;
}
// the glow thrown on the floor ahead of the wave
function floorGlowMaterial() {
    const m = new T.ShaderMaterial({
        uniforms: uniformsFor({}), fog: true,
        vertexShader: `varying vec2 vUv; varying vec3 vL;
            #include <fog_pars_vertex>
            void main() { vUv = uv; vL = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow; uniform vec3 uLvHot; uniform sampler2D uLvNoise; varying vec2 vUv; varying vec3 vL;
            #include <fog_pars_fragment>
            void main() {
                vec4 n = texture2D(uLvNoise, vec2(vL.x * 0.04, vL.z * 0.05 + uNow * 0.12));
                float a = pow(1.0 - vUv.y, 1.8) * (0.42 + 0.35 * n.g + 0.1 * sin(uNow * 9.0 + vL.x * 0.6));
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(uLvHot * a, 1.0);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    m.customProgramCacheKey = () => 'frk-lava-glow';
    return m;
}
// the embers and gobs thrown off the crest: they fly up and forward and fall
function sprayMaterial(psU, lipZ, lipY) {
    const m = new T.ShaderMaterial({
        uniforms: uniformsFor({ uLip: { value: new T.Vector2(lipZ, lipY) }, uRise: { value: 1 } }), fog: true,
        vertexShader: `attribute vec4 aE; uniform float uNow; uniform float uPS; uniform vec2 uLip; uniform float uRise; varying float vLife; varying float vGob; varying float vSeed;
            #include <fog_pars_vertex>
            void main() {
                float gob = step(0.86, aE.w);
                float life = mix(0.9, 1.5, aE.z), age = fract(aE.x + uNow / life * (0.55 + aE.y * 0.5)) * life;
                vec3 p = position;
                float x = p.x + sin(uNow * 1.3 + aE.x * 40.0) * 0.8;
                vec3 v = vec3((aE.y - 0.5) * 4.0, 3.5 + aE.z * 9.0, -2.0 - aE.w * 8.0);
                if (gob > 0.5) v = vec3((aE.y - 0.5) * 3.0, 4.0 + aE.z * 4.0, -5.0 - aE.z * 5.0);
                vec3 q = vec3(x, uLip.y * uRise - 0.4 + p.y, uLip.x + p.z) + v * age + vec3(0.0, -9.0, 0.0) * age * age * (gob > 0.5 ? 1.4 : 0.7);
                q.y = max(q.y, 0.15);
                vLife = age / life; vGob = gob; vSeed = aE.x * 6.2832;
                vec4 mvPosition = modelViewMatrix * vec4(q, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                gl_PointSize = clamp((gob > 0.5 ? 0.52 : 0.13 + aE.y * 0.17) * (1.0 - vLife * 0.55) * uPS / max(1.0, -mvPosition.z), 1.0, gob > 0.5 ? 26.0 : 12.0);
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform vec3 uLvHot; uniform vec3 uLvCore; uniform vec3 uLvDeep; varying float vLife; varying float vGob; varying float vSeed;
            #include <fog_pars_fragment>
            void main() {
                vec2 d = gl_PointCoord - 0.5;
                float r = length(d) * 2.0;
                if (r > 1.0) discard;
                float a = vGob > 0.5 ? 1.0 : (1.0 - r * r) * (1.0 - vLife * 0.65);
                vec3 c = mix(uLvCore, uLvHot, clamp(vLife * 1.4, 0.0, 1.0));
                if (vGob > 0.5) {
                    // (a ragged clot, darkening skin, a hot spot off its middle)
                    float cs = cos(vSeed), sn = sin(vSeed);
                    vec2 g = vec2(cs * d.x + sn * d.y, (cs * d.y - sn * d.x) * 1.55) * 2.0;
                    float rg = length(g);
                    if (rg > 0.82 + 0.13 * sin(atan(g.y, g.x) * 2.0 + vSeed * 3.0 + vLife * 4.0) - vLife * 0.34) discard;
                    c = mix(uLvHot * 0.85, uLvDeep * 0.8, smoothstep(0.15, 0.75, rg + vLife * 0.35));
                    c = mix(c, uLvCore, (1.0 - smoothstep(0.0, 0.42, length(d + vec2(0.11, 0.12) * sin(vSeed)) * 2.0)) * (1.0 - vLife));
                }
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vGob > 0.5 ? vec4(c, 1.0) : vec4(c * a, 0.0);
                #include <colorspace_fragment>
            }`,
        // (premultiplied: embers add their light, a gob covers what's behind it)
        transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    });
    m.uniforms.uPS = psU;
    m.customProgramCacheKey = () => 'frk-lava-spray';
    return m;
}

// which part of the world the glow thrown on the halls belongs to (the wall's first: a flood lets go of it)
let glowOwner = null;
function waveLight(me, on, z, k, y, reach, colour) {
    if (on) {
        if (glowOwner && glowOwner !== me && me.rank < glowOwner.rank) return;
        glowOwner = me;
        lightU.uLFWave.value.set(z, k, y, 1 / reach);
        lightU.uLFWaveC.value.copy(colour);
    } else if (glowOwner === me) { glowOwner = null; lightU.uLFWave.value.y = 0; }
}

// The chasing wall (kind 'wall'): the wave and the sheet behind it, embers and gobs off its crest, the floor glowing ahead, its light on
// the hall. Local space: its reach (its toe) at the origin on the floor, its body behind (+z). mode as the monster's: 'burst' (welling
// up out of the floor), 'run', 'bite' (surging at you)
export function buildMoltenWall(group, Wd, low) {
    const HW = WORLD.halfW + 1.0;
    const wg = waveGeo(low), mat = waveMaterial(low), wave = new T.Mesh(wg, mat);
    const glowG = new T.PlaneGeometry(HW * 2, 15).rotateX(-Math.PI / 2).translate(0, 0.16, -8.6), glow = new T.Mesh(glowG, floorGlowMaterial());
    const N = low ? 80 : 240, pos = new Float32Array(N * 3), aE = new Float32Array(N * 4);
    const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < N; i++) {
        pos.set([(rnd(i, 1) * 2 - 1) * (HW - 1), (rnd(i, 2) - 0.5) * 1.6, (rnd(i, 3) - 0.3) * 2.2], i * 3);
        aE.set([rnd(i, 4), rnd(i, 5), rnd(i, 6), rnd(i, 7)], i * 4);
    }
    const eg = new T.BufferGeometry();
    eg.setAttribute('position', new T.BufferAttribute(pos, 3)); eg.setAttribute('aE', new T.BufferAttribute(aE, 4));
    eg.boundingSphere = new T.Sphere(new T.Vector3(0, 8, -4), 60);
    const psU = { value: 400 }, spray = new T.Points(eg, sprayMaterial(psU, wg.userData.lipZ, wg.userData.lipY));
    const parts = [wave, glow, spray], v2 = new T.Vector2(), hot = new T.Color(lavaColour(Wd)).multiplyScalar(1.5);
    for (const o of parts) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.castShadow = false; group.add(o); }
    glow.renderOrder = 2; spray.renderOrder = 3;
    // (light and sparks: nothing a ray hits)
    glow.raycast = spray.raycast = () => {};
    let burstAt = -1, warm = false;
    const me = { rank: 2 };
    const show = (on) => { for (const o of parts) o.visible = on; };
    const S = {
        parts,
        // on: shown or not; x, y, z: its reach on the floor; t: seconds; mode: 'burst' | 'run' | 'bite'
        set(on, x, y, z, ry, t, mode) {
            if (!on) { if (!warm) show(false); burstAt = -1; waveLight(me, false); return; }
            show(true);
            if (mode === 'burst' && (burstAt < 0 || t < burstAt)) burstAt = t;
            if (mode !== 'burst') burstAt = -1;
            const bk = mode === 'burst' ? Math.min(1, (t - burstAt) / 1.0) : 1, rise = 1 - (1 - bk) * (1 - bk);
            // (a surge forward when it has you; a heave and a shudder as it comes)
            const surge = mode === 'bite' ? 1 : 0, sh = Math.sin(t * 17) * 0.05;
            mat.uniforms.uRise.value = 0.06 + 0.94 * rise;
            mat.uniforms.uSurge.value += (surge - mat.uniforms.uSurge.value) * 0.2;
            spray.material.uniforms.uRise.value = rise;
            for (const o of parts) { o.position.set(x + sh, y, z - surge * 0.6); o.updateMatrix(); }
            glow.scale.set(1, 1, 0.4 + 0.6 * rise); glow.updateMatrix();
            renderer.getDrawingBufferSize(v2); psU.value = v2.y * 0.9;
            waveLight(me, true, z - 3, 1.25 * rise, y, 40, hot);
        },
        warm(on) { warm = !!on; show(warm); if (on) for (const o of parts) { o.position.set(0, -80, 0); o.updateMatrix(); } },
        dispose() { waveLight(me, false); for (const o of parts) { group.remove(o); o.geometry.dispose(); o.material.dispose(); } },
    };
    return S;
}

// The Lava Flood's lava: one plane over o.z0..o.z1, across the whole hall. set(level, warn, floorY): level (0..FLOOD.h) over the keys; warn
// (0..1, before it rises): lava seeping up between the keys, bubbling harder as it nears
export function buildFloodPlane(group, o, low) {
    const hw = WORLD.halfW + 0.3, len = o.z1 - o.z0;
    const g = new T.PlaneGeometry(hw * 2, len).rotateX(-Math.PI / 2), m = lavaMaterial('flood', low), mesh = new T.Mesh(g, m);
    mesh.position.set(0, 0, (o.z0 + o.z1) / 2);
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.updateMatrix(); group.add(mesh);
    let warm = false;
    const me = { rank: 1 }, mid = (o.z0 + o.z1) / 2;
    const col = new T.Color();
    return {
        mesh,
        set(level, warn, fy) {
            if (level > 0.01) { m.uniforms.uCover.value = 1; m.uniforms.uWarn.value = Math.max(0, 1 - level * 2); mesh.position.y = fy + level; mesh.visible = true; }
            else if (warn > 0) { m.uniforms.uCover.value = 0.22 + warn * 0.52; m.uniforms.uWarn.value = warn; mesh.position.y = fy + 0.2; mesh.visible = true; }
            else mesh.visible = warm;
            mesh.updateMatrix();
            const k = level > 0.01 ? Math.min(1, level / 1.2) : warn * 0.4;
            waveLight(me, k > 0.02, mid, k * 0.5, fy, len / 2 + 12, col.copy(lavaU.uLvHot.value));
        },
        warm(on) { warm = !!on; mesh.visible = warm; if (on) { mesh.position.y = -80; mesh.updateMatrix(); } },
        dispose() { waveLight(me, false); group.remove(mesh); g.dispose(); m.dispose(); },
    };
}
