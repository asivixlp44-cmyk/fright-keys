// The spring keys' springs: a coiled steel spring under every great spacebar of a Spring Keys stage, from an iron seat just under the
// lava to the underside of the key. One instanced mesh for a world; the coil squashes and bobs with its key (the same press and ripple
// the keycaps move to: keycaps.js), lit by the halls' baked light (the lava glows up it).
//   buildSprings(list, low)   list: [{ x, z, y0 (its foot), y1 (the key's underside), rx, rz (its radius across x and z) }]
import { T } from './engine.js';
import { CU } from './clock.js';
import { jellyU, KEY_TYPE_GLSL, KEYS_N, HIT_N } from './keycaps.js';
import { litMaterial } from './lightfield.js';

// a coil of radius 1 and height h (the tube's section in real studs when scaled by about R across), a collar at each end
function coilGeo(h, R, low) {
    const pos = [], nor = [], col = [], idx = [], turns = low ? 2.4 : 3, SEG = low ? 9 : 16, SIDES = low ? 4 : 7, n = Math.round(turns * SEG);
    const th = 0.2 / R, tv = 0.15;
    const steel = new T.Color(0x464c58), dark = new T.Color(0x0c0a10), hot = new T.Color(0x7a3a18), c = new T.Color();
    for (let i = 0; i <= n; i++) {
        const f = i / n, a = f * turns * Math.PI * 2, y = tv + f * (h - tv * 2), cx = Math.cos(a), cz = Math.sin(a);
        for (let j = 0; j <= SIDES; j++) {
            const p = j / SIDES * Math.PI * 2, ch = Math.cos(p), sh = Math.sin(p);
            pos.push(cx * (1 + ch * th), y + sh * tv, cz * (1 + ch * th));
            const nx = cx * ch / th, ny = sh / tv, nz = cz * ch / th, l = Math.hypot(nx, ny, nz) || 1;
            nor.push(nx / l, ny / l, nz / l);
            // a polished rim along the top of the wire, darker beneath, glowing hot just over the lava
            c.copy(dark).lerp(steel, Math.max(0, 0.35 + 0.65 * sh)).lerp(hot, Math.max(0, Math.min(1, 1.05 - f * 2.4)));
            if (sh > 0.82 && ch > -0.2) c.multiplyScalar(3.2);
            col.push(c.r, c.g, c.b);
        }
    }
    const row = SIDES + 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < SIDES; j++) { const A = i * row + j, B = A + row; idx.push(A, B, B + 1, A, B + 1, A + 1); }
    // the collars: a flat iron ring at the foot and under the key
    const ring = (y0, y1, ro, shade) => {
        const m = low ? 8 : 14, base = pos.length / 3;
        for (let i = 0; i <= m; i++) {
            const a = i / m * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
            for (const [r, y, ny, k] of [[ro, y0, 0, 0.7], [ro, y1, 0, 1], [0.55, y1, 1, 0.85]]) { pos.push(cx * r, y, cz * r); nor.push(ny ? 0 : cx, ny, ny ? 0 : cz); col.push(dark.r * shade * k * 1.5, dark.g * shade * k * 1.5, dark.b * shade * k * 1.5); }
        }
        for (let i = 0; i < m; i++) { const A = base + i * 3, B = A + 3; idx.push(A, B, B + 1, A, B + 1, A + 1, A + 1, B + 1, B + 2, A + 1, B + 2, A + 2); }
    };
    ring(-0.12, 0.12, 1.16, 0.9);
    ring(h - 0.12, h + 0.02, 1.1, 1.1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
}

export function buildSprings(list, low) {
    if (!list.length) return null;
    const h = Math.max(0.6, list[0].y1 - list[0].y0), R = list[0].rx;
    const g = coilGeo(h, R, low);
    const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow; sh.uniforms.uKeys = jellyU.uKeys; sh.uniforms.uHit = jellyU.uHit;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uNow; uniform vec4 uKeys[${KEYS_N}]; uniform vec4 uHit[${HIT_N}];`).replace('#include <begin_vertex>', `#include <begin_vertex>
{
${KEY_TYPE_GLSL}
    // squashed from its foot as its key goes down
    transformed.y += jDy * clamp(position.y / ${h.toFixed(3)}, 0.0, 1.0);
}`);
    };
    m.customProgramCacheKey = () => 'frk-spring';
    litMaterial(m, { base: 0.7, gain: 1.2, self: 0.08, key: 'spring', vertex: true, low });
    const mesh = new T.InstancedMesh(g, m, list.length), o = new T.Object3D();
    list.forEach((s, i) => { o.position.set(s.x, s.y0, s.z); o.rotation.set(0, (s.x * 3.7 + s.z) % 6.28, 0); o.scale.set(s.rx, (s.y1 - s.y0) / h, s.rz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false;
    return mesh;
}
