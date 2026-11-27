// What hangs in the halls' air and lies on their floors, a draw each for a whole world: candle flames (every one flickering to its own
// beat, a soft glow round it), the soft dark under whatever stands on the floor or hangs on a wall (contact shadows), dust motes
// drifting round the camera and lit by the baked pools, a low mist creeping along the walls, and embers rising off the lava. All
// animated in the shaders from the shared clock: nothing per frame on the CPU. Unlit, matte.
import { T } from './engine.js';
import { CU } from './clock.js';
import { lightU, LF_SAMPLE } from './lightfield.js';
import { lavaU } from './lava.js';
import { grainNoise } from './textures.js';
import { W as WORLD, ROOM } from '../../shared/world.js';

const XIN = WORLD.halfW + 0.5;
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const fogged = (extra) => { const u = T.UniformsUtils.merge([T.UniformsLib.fog, extra || {}]); u.uNow = CU.uNow; return u; };
const done = (mesh, order) => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = order; mesh.raycast = () => {}; return mesh; };
// the size of a point in pixels, per stud at one stud: set from the drawing buffer each time it's drawn
const pointScale = (mesh, u) => { const v = new T.Vector2(); mesh.onBeforeRender = (r, s, camera) => { r.getDrawingBufferSize(v); u.value = v.y * 0.5 * camera.projectionMatrix.elements[5]; }; };

// ----- candle flames: list [x, y (the wick), z, size, colour] -----
export function buildFlames(list, low) {
    if (!list.length) return null;
    const n = list.length, pos = new Float32Array(n * 12), q = new Float32Array(n * 16), col = new Float32Array(n * 12), idx = [], c = new T.Color();
    list.forEach((f, i) => {
        c.set(f[4]);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], k) => {
            pos.set([f[0], f[1], f[2]], i * 12 + k * 3);
            q.set([u, v, f[3], rnd(i, 3) * 40], i * 16 + k * 4);
            col.set([c.r, c.g, c.b], i * 12 + k * 3);
        });
        const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aQ', new T.BufferAttribute(q, 4)); g.setAttribute('aCol', new T.BufferAttribute(col, 3)); g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new T.ShaderMaterial({
        uniforms: fogged(), fog: true,
        vertexShader: `attribute vec4 aQ; attribute vec3 aCol; uniform float uNow; varying vec2 vP; varying vec3 vC; varying float vPh;
            #include <fog_pars_vertex>
            void main() {
                float s = aQ.z, ph = aQ.w, t = uNow;
                // the flame breathing taller and shorter, its tip swaying
                float hk = 1.0 + 0.13 * sin(t * 11.3 + ph) * sin(t * 4.7 + ph * 1.7) + 0.08 * sin(t * 23.0 + ph * 2.3);
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
                vP = aQ.xy * vec2(1.9, 2.1) + vec2(0.0, 0.75);
                mvPosition.xyz += vec3(1.0, 0.0, 0.0) * vP.x * s + up * (vP.y * s * (vP.y > 0.0 ? hk : 1.0));
                mvPosition.z += s * 0.9;
                vC = aCol; vPh = ph;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow; varying vec2 vP; varying vec3 vC; varying float vPh;
            #include <fog_pars_fragment>
            void main() {
                // the flame: a teardrop from the wick (y 0) to its tip (about 1.9 sizes up)
                float y = vP.y / 1.9;
                float x = vP.x - sin(uNow * 7.7 + vPh + vP.y * 3.0) * 0.12 * max(0.0, y);
                float w = 0.62 * sqrt(max(0.0, 1.0 - y)) * smoothstep(-0.2, 0.18, y);
                float d = abs(x) / max(w, 0.001);
                float body = (1.0 - smoothstep(0.55, 1.05, d)) * step(-0.18, y) * (1.0 - smoothstep(0.72, 1.0, y));
                float core = (1.0 - smoothstep(0.1, 0.62, d)) * (1.0 - smoothstep(0.18, 0.6, y)) * step(-0.05, y);
                vec3 c = mix(vC * 1.05, mix(vC, vec3(1.0, 0.93, 0.78), 0.75), core);
                c = mix(c, vec3(0.28, 0.36, 0.9), (1.0 - smoothstep(-0.18, 0.05, y)) * 0.6);
                // the glow round it
                float r = length(vec2(vP.x, (vP.y - 0.6) * 1.15)) / 1.75;
                float glow = pow(max(0.0, 1.0 - r), 2.2) * (0.22 + 0.035 * sin(uNow * 9.0 + vPh));
                vec3 o = c * body * (0.92 - 0.2 * smoothstep(0.4, 1.0, y)) + vC * glow;
                #ifdef USE_FOG
                o *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(o, 0.0);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    });
    m.customProgramCacheKey = () => 'frk-flames' + (low ? '-l' : '');
    return done(new T.Mesh(g, m), 4);
}

// ----- contact shadows: list of quads, each { p: [4 corners [x, y, z]], k: strength, b: 0 round .. 1 square } -----
export class Shadows {
    constructor() { this.pos = []; this.q = []; this.idx = []; this.n = 0; }
    quad(corners, k, b) {
        const base = this.n * 4;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], i) => { this.pos.push(...corners[i]); this.q.push(u, v, k, b); });
        this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        this.n++;
    }
    // under a thing standing on the floor at (x, z), its floor at y: half sizes hx, hz, turned ry
    floor(x, y, z, hx, hz, k, o) {
        o = o || {};
        const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), P = (lx, lz) => [x + lx * c + lz * s, y + (o.lift ?? 0.06), z - lx * s + lz * c];
        this.quad([P(-hx, hz), P(hx, hz), P(hx, -hz), P(-hx, -hz)], k, o.box ?? 0.6);
    }
    // on a wall (its face at pos along n), behind something hung there: middle (x, y, z), half width and height, facing (nx, nz)
    wall(x, y, z, hw0, hh0, nx, nz, k) {
        const hw = hw0 * 0.85, hh = hh0 * 0.85;
        const rx = nz, rz = -nx, P = (u, v) => [x + rx * u * hw + nx * 0.12, y + v * hh, z + rz * u * hw + nz * 0.12];
        this.quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], k, 0.2);
    }
    build(low) {
        if (!this.n) return null;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(this.q, 4)); g.setIndex(this.idx);
        g.computeBoundingSphere();
        const m = new T.ShaderMaterial({
            uniforms: fogged(), fog: true,
            vertexShader: `attribute vec4 aS; varying vec4 vS;
                #include <fog_pars_vertex>
                void main() { vS = aS; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
                    #include <fog_vertex>
                }`,
            fragmentShader: `varying vec4 vS;
                #include <fog_pars_fragment>
                void main() {
                    vec2 a = abs(vS.xy);
                    float d = mix(length(vS.xy), length(max(a - 0.45, 0.0)) / 0.55 * 0.62 + max(a.x, a.y) * 0.38, vS.w);
                    float k = vS.z * (1.0 - smoothstep(0.22, 1.0, d));
                    #ifdef USE_FOG
                    k *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                    #endif
                    if (k < 0.008) discard;
                    gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(0.012, 0.006, 0.018, k);
                    #include <colorspace_fragment>
                }`,
            transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide,
        });
        m.customProgramCacheKey = () => 'frk-shadows' + (low ? '-l' : '');
        return done(new T.Mesh(g, m), 1);
    }
}

// ----- dust motes drifting round the camera, brightened by the light they float through -----
export function buildMotes(low) {
    const N = low ? 0 : 420;
    if (!N) return null;
    const pos = new Float32Array(N * 3), seed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { pos.set([rnd(i, 1), rnd(i, 2), rnd(i, 3)], i * 3); seed.set([rnd(i, 4), rnd(i, 5), rnd(i, 6), rnd(i, 7)], i * 4); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aR', new T.BufferAttribute(seed, 4));
    const psU = { value: 600 }, u = fogged();
    Object.assign(u, lightU); u.uPS = psU;
    const m = new T.ShaderMaterial({
        uniforms: u, fog: true,
        vertexShader: `attribute vec4 aR; uniform float uNow; uniform float uPS; uniform sampler2D uLFFloor; uniform vec2 uLFFloorM; varying vec3 vC; varying float vA;
            ${LF_SAMPLE}
            #include <fog_pars_vertex>
            void main() {
                vec3 B = vec3(40.0, 22.0, 56.0);
                vec3 drift = vec3(sin(uNow * 0.21 + aR.x * 20.0) * 1.4 + (aR.y - 0.5) * 0.5 * uNow, sin(uNow * 0.33 + aR.z * 17.0) * 0.8 - 0.16 * uNow * (0.4 + aR.w), cos(uNow * 0.17 + aR.w * 13.0) * 1.2 + (aR.x - 0.5) * 0.35 * uNow);
                vec3 centre = cameraPosition + vec3(0.0, -1.0, -12.0);
                vec3 p = mod(position * B + drift - centre + B * 0.5, B) - B * 0.5 + centre;
                float fl = p.z < ${WORLD.plaza.z0.toFixed(1)} ? texture2D(uLFFloor, vec2((p.z - uLFFloorM.x) * uLFFloorM.y, 0.5)).r : 0.0;
                float h = p.y - fl;
                float inside = step(0.4, h) * step(h, p.z > ${WORLD.plaza.z0.toFixed(1)} ? 40.0 : ${(ROOM.h - 1.5).toFixed(1)}) * (p.z > ${WORLD.plaza.z0.toFixed(1)} ? 1.0 : step(abs(p.x), ${(XIN - 0.4).toFixed(1)}));
                vec4 s = lfSample(p, h);
                vec3 L = s.rgb * 2.0;
                vC = vec3(0.16, 0.14, 0.2) + L * 0.9;
                vec4 mvPosition = viewMatrix * vec4(p, 1.0);
                float d = -mvPosition.z;
                vec3 edge = abs(p - centre) / (B * 0.5);
                vA = inside * smoothstep(2.5, 6.0, d) * (1.0 - smoothstep(0.75, 1.0, max(edge.x, max(edge.y, edge.z)))) * (0.35 + 0.65 * aR.y) * (0.75 + 0.25 * sin(uNow * (1.0 + aR.z * 2.0) + aR.w * 30.0));
                gl_Position = projectionMatrix * mvPosition;
                gl_PointSize = clamp((0.05 + 0.08 * aR.x * aR.x) * uPS / max(1.0, d), 1.0, 5.0);
                if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                #include <fog_vertex>
            }`,
        fragmentShader: `varying vec3 vC; varying float vA;
            #include <fog_pars_fragment>
            void main() {
                float r = length(gl_PointCoord - 0.5) * 2.0;
                if (r > 1.0) discard;
                float a = vA * (1.0 - r * r) * 0.55;
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(vC * a, 0.0);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    });
    m.customProgramCacheKey = () => 'frk-motes';
    const mesh = new T.Points(g, m);
    pointScale(mesh, psU);
    return done(mesh, 5);
}

// ----- ground mist: soft layers creeping along the foot of the walls (and across the end of a hall), lit by the pools they drift
// through. strips: [{ pts: [[x, y, z, edge (0 at its soft side .. 1 at the wall)], ...] rows of two }] -----
export class Mist {
    constructor() { this.pos = []; this.e = []; this.idx = []; this.n = 0; }
    // a strip along z from za to zb (za < zb) between x0 (soft edge) and x1 (the wall), at height h over the floor fy
    strip(x0, x1, za, zb, h, fy, step) {
        const n = Math.max(1, Math.ceil((zb - za) / (step || 12)));
        for (let i = 0; i <= n; i++) {
            const z = za + (zb - za) * i / n, y = fy(z) + h, ends = Math.min(1, Math.min(z - za, zb - z) / 6);
            this.pos.push(x0, y, z, x1, y, z); this.e.push(0, ends, 1, ends);
            if (i < n) { const b = this.n + i * 2; this.idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
        }
        this.n += (n + 1) * 2;
    }
    build(low) {
        if (low || !this.n) return null;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aE', new T.Float32BufferAttribute(this.e, 2)); g.setIndex(this.idx);
        g.computeBoundingSphere();
        const u = fogged(); Object.assign(u, lightU); u.uGrain = { value: grainNoise() };
        const m = new T.ShaderMaterial({
            uniforms: u, fog: true,
            vertexShader: `attribute vec2 aE; uniform sampler2D uLFFloor; uniform vec2 uLFFloorM; varying vec2 vE; varying vec3 vW; varying vec3 vL; varying float vD;
                ${LF_SAMPLE}
                #include <fog_pars_vertex>
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vE = aE;
                    float fl = wp.z < ${WORLD.plaza.z0.toFixed(1)} ? texture2D(uLFFloor, vec2((wp.z - uLFFloorM.x) * uLFFloorM.y, 0.5)).r : 0.0;
                    vL = lfSample(wp.xyz, wp.y - fl + 0.8).rgb * 2.0;
                    vec4 mvPosition = viewMatrix * wp; vD = -mvPosition.z;
                    gl_Position = projectionMatrix * mvPosition;
                    #include <fog_vertex>
                }`,
            fragmentShader: `uniform float uNow; uniform sampler2D uGrain; varying vec2 vE; varying vec3 vW; varying vec3 vL; varying float vD;
                #include <fog_pars_fragment>
                void main() {
                    float n1 = texture2D(uGrain, vW.xz * 0.021 + vec2(uNow * 0.0065, -uNow * 0.0043)).g;
                    float n2 = texture2D(uGrain, vW.xz * 0.047 + vec2(-uNow * 0.0092, uNow * 0.0118)).g;
                    float clump = smoothstep(0.18, 0.95, n1 * 0.62 + n2 * 0.55);
                    float across = smoothstep(0.0, 0.7, vE.x) * (1.0 - 0.35 * smoothstep(0.86, 1.0, vE.x));
                    float a = clump * across * vE.y * 0.34 * smoothstep(5.0, 16.0, vD);
                    #ifdef USE_FOG
                    a *= 1.0 - smoothstep(fogNear * 0.8, fogFar * 0.75, vFogDepth);
                    #endif
                    if (a < 0.006) discard;
                    vec3 c = vec3(0.12, 0.11, 0.17) + vL * 0.5;
                    gl_FragColor = vec4(c, a);
                    #include <colorspace_fragment>
                    #include <fog_fragment>
                }`,
            transparent: true, depthWrite: false, side: T.DoubleSide,
        });
        m.customProgramCacheKey = () => 'frk-mist';
        return done(new T.Mesh(g, m), 3);
    }
}

// ----- embers lifting off the lava: rects [{ x0, x1, z0, z1, y }] -----
export function buildEmbers(rects, low) {
    const per = low ? 200 : 55, max = low ? 220 : 900;
    const list = [];
    for (const r of rects) { const n = Math.max(3, Math.round((r.x1 - r.x0) * (r.z1 - r.z0) / per)); for (let i = 0; i < n; i++) list.push([r, i]); }
    if (!list.length) return null;
    // (too many for one world: every k-th, spread over all the pits)
    const step = Math.max(1, list.length / max), N = Math.min(max, list.length);
    const pos = new Float32Array(N * 3), e = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
        const [r, k] = list[Math.floor(i * step)], s = r.x0 * 13.7 + r.z0 * 7.3 + k;
        pos.set([r.x0 + rnd(s, 1) * (r.x1 - r.x0), r.y, r.z0 + rnd(s, 2) * (r.z1 - r.z0)], i * 3);
        e.set([rnd(s, 3), rnd(s, 4), rnd(s, 5), rnd(s, 6)], i * 4);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aE', new T.BufferAttribute(e, 4));
    g.computeBoundingSphere(); g.boundingSphere.radius += 14;
    const psU = { value: 600 }, u = fogged(); Object.assign(u, lavaU); u.uPS = psU;
    const m = new T.ShaderMaterial({
        uniforms: u, fog: true,
        vertexShader: `attribute vec4 aE; uniform float uNow; uniform float uPS; varying float vLife; varying float vA;
            #include <fog_pars_vertex>
            void main() {
                float life = 2.2 + aE.y * 3.0, age = fract(aE.x + uNow / life);
                vec3 p = position;
                p.y += age * (3.0 + aE.z * 10.0);
                p.x += sin(uNow * (0.9 + aE.w) + aE.y * 30.0) * 0.9 * age;
                p.z += cos(uNow * (0.7 + aE.z) + aE.x * 20.0) * 0.7 * age;
                vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
                float d = -mvPosition.z;
                vLife = age;
                vA = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.5, 1.0, age)) * (0.6 + 0.4 * sin(uNow * 17.0 + aE.w * 50.0)) * smoothstep(1.5, 5.0, d);
                gl_Position = projectionMatrix * mvPosition;
                gl_PointSize = clamp((0.1 + aE.w * 0.12) * uPS / max(1.0, d), 1.0, 7.0);
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform vec3 uLvHot; uniform vec3 uLvCore; varying float vLife; varying float vA;
            #include <fog_pars_fragment>
            void main() {
                float r = length(gl_PointCoord - 0.5) * 2.0;
                if (r > 1.0) discard;
                float a = vA * (1.0 - r * r * r);
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(mix(uLvCore, uLvHot, smoothstep(0.0, 0.7, vLife)) * a * 1.3, 0.0);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    });
    m.customProgramCacheKey = () => 'frk-embers';
    const mesh = new T.Points(g, m);
    pointScale(mesh, psU);
    return done(mesh, 5);
}
