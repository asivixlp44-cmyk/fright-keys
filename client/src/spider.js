// The Cable Spider (kind 'giant', shared/stages.js GIANT): a giant spider crawling round its room. Its body is a clump of grimy keyboard
// switches and keycaps (a dark core, ivory, charcoal and the world's own colours sitting on it at every angle, little RGB lights glowing
// in the gaps) bristling with stiff hairs of frayed wire, its eyes eight wet burning points (a red halo round the big ones), its fangs
// two USB plugs ending in curved steel, and its legs eight coiled cables, spurred at the knees, with a plug for a foot. It is built low
// and compact (its body inside GIANT.r, the hit circle) on legs too tall to jump over. One mesh (and one for the eyes' halos): every
// vertex says how far down its leg it is (aU, -1 for the body), which of the two tetrapod groups the leg walks with (aPh) and what it's
// made of (aMat), so the walk and its abdomen's breathing are in the vertex shader and its grime and wet glints in the fragment shader.
// Local space: its middle at the origin on the floor, facing -z (north), like the monster.
import { T } from './engine.js';
import { nearFade } from './geo.js';
import { CU } from './clock.js';
import { GIANT } from '../../shared/stages.js';
import { grainNoise } from './textures.js';

const tc = new T.Color(), tc2 = new T.Color();
const mixHex = (a, b, k) => tc2.set(a).lerp(tc.set(b), Math.max(0, Math.min(1, k))).getHex();
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const add = (a, b, k) => [a[0] + b[0] * (k ?? 1), a[1] + b[1] * (k ?? 1), a[2] + b[2] * (k ?? 1)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// what a vertex is made of: 0 plastic and cable, 1 wet (eyes), 2 steel, 3 bristle
const PLASTIC = 0, WET = 1, STEEL = 2, HAIR = 3;

class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.u = []; this.ph = []; this.m = []; }
    vert(P, N, c, g, u, ph, mat) { this.p.push(P[0], P[1], P[2]); this.n.push(N[0], N[1], N[2]); tc.set(c); this.c.push(tc.r, tc.g, tc.b); this.g.push(g || 0); this.u.push(u); this.ph.push(ph || 0); this.m.push(mat || 0); }
    // a flat triangle / quad facing n (wound to suit)
    tri(a, b, c, n, col, g, u, ph, mat) {
        const cr = cross(sub(b, a), sub(c, a));
        const P = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0 ? [a, c, b] : [a, b, c];
        for (const p of P) this.vert(p, n, col, g, u, ph, mat);
    }
    quad(a, b, c, d, n, col, g, u, ph, mat) { this.tri(a, b, c, n, col, g, u, ph, mat); this.tri(a, c, d, n, col, g, u, ph, mat); }
    // a smooth ellipsoid (colour by a function of its direction)
    ellipsoid(C, rx, ry, rz, nu, nv, col, g, u, ph, mat) {
        const V = [];
        for (let j = 0; j <= nv; j++) {
            const th = j / nv * Math.PI, row = [];
            for (let i = 0; i <= nu; i++) {
                const a = i / nu * Math.PI * 2, d = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)];
                row.push({ P: [C[0] + d[0] * rx, C[1] + d[1] * ry, C[2] + d[2] * rz], N: norm([d[0] / rx, d[1] / ry, d[2] / rz]), d });
            }
            V.push(row);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const A = V[j][i], B = V[j][i + 1], Cc = V[j + 1][i + 1], D = V[j + 1][i];
            const put = (q) => this.vert(q.P, q.N, col ? col(q.d) : 0x222222, g, u, ph, mat);
            if (j > 0) { put(A); put(B); put(Cc); }
            if (j < nv - 1) { put(A); put(Cc); put(D); }
        }
    }
    // a thin spike: from a to its point b, r thick at its root, sides round (a bristle, a spur, a fang's tip)
    spike(a, b, r, sides, col, u, ph, mat) {
        const d = norm(sub(b, a));
        let ex = cross([0, 1, 0], d); if (Math.hypot(...ex) < 0.1) ex = [1, 0, 0]; ex = norm(ex);
        const ey = norm(cross(d, ex)), ring = [];
        for (let i = 0; i < sides; i++) { const an = i / sides * Math.PI * 2, n = norm(add(add([0, 0, 0], ex, Math.cos(an)), ey, Math.sin(an))); ring.push({ P: add(a, n, r), N: n }); }
        for (let i = 0; i < sides; i++) { const A = ring[i], B = ring[(i + 1) % sides]; this.vert(A.P, A.N, col, 0, u, ph, mat); this.vert(B.P, B.N, col, 0, u, ph, mat); this.vert(b, d, mixHex(col, 0x000000, 0.4), 0, u, ph, mat); }
    }
    // a keycap: a frustum along ez from its base (at C - ez * hz) to its top (at C + ez * hz), the top `top` of the base, a dish on the top
    cap(C, ex, ey, ez, hx, hy, hz, top, col, dish, g) {
        const P = (sx, sy, sd) => { const k = sd > 0 ? top : 1; return add(add(add(C, ex, sx * hx * k), ey, sy * hy * k), ez, sd * hz); };
        const base = mixHex(col, 0x0a0608, 0.45);
        const face = (a, b, c, d) => {
            const m = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4], n0 = norm(cross(sub(b, a), sub(d, a))), o = sub(m, C);
            const n = n0[0] * o[0] + n0[1] * o[1] + n0[2] * o[2] < 0 ? [-n0[0], -n0[1], -n0[2]] : n0;
            const cr = cross(sub(b, a), sub(c, a)), flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
            for (const p of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { const h = sub(p, C); this.vert(p, n, h[0] * ez[0] + h[1] * ez[1] + h[2] * ez[2] < 0 ? base : col, g, -1, 0, PLASTIC); }
        };
        for (const s of [-1, 1]) { face(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1)); face(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1)); }
        face(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
        if (dish !== undefined) { const Cd = add(C, ez, hz + 0.02); this.quad(add(add(Cd, ex, -hx * top * 0.55), ey, -hy * top * 0.55), add(add(Cd, ex, hx * top * 0.55), ey, -hy * top * 0.55), add(add(Cd, ex, hx * top * 0.55), ey, hy * top * 0.55), add(add(Cd, ex, -hx * top * 0.55), ey, hy * top * 0.55), ez, dish, 0, -1, 0, PLASTIC); }
    }
    // an axis-aligned box on the body or on a leg (u: its place down the leg)
    box(C, sx, sy, sz, col, g, u, ph, mat) {
        const x = sx / 2, y = sy / 2, z = sz / 2;
        const P = (a, b, c) => [C[0] + a * x, C[1] + b * y, C[2] + c * z];
        this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), [1, 0, 0], col, g, u, ph, mat); this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), [-1, 0, 0], col, g, u, ph, mat);
        this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 1, 0], col, g, u, ph, mat); this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), [0, -1, 0], col, g, u, ph, mat);
        this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), [0, 0, 1], col, g, u, ph, mat); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), [0, 0, -1], col, g, u, ph, mat);
    }
    geometry() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
        g.setAttribute('aGlow', new T.Float32BufferAttribute(this.g, 1));
        g.setAttribute('aU', new T.Float32BufferAttribute(this.u, 1));
        g.setAttribute('aPh', new T.Float32BufferAttribute(this.ph, 1));
        g.setAttribute('aMat', new T.Float32BufferAttribute(this.m, 1));
        g.computeBoundingSphere();
        return g;
    }
}

// where each leg is: side (-1 left, 1 right), row (0 front .. 3 rear): hip on the body's side, which way it points (x, z), how far out its foot stands
const HZ = [-2.6, -1.0, 0.8, 2.6], DIRS = [[0.5, -0.86], [0.9, -0.44], [0.94, 0.34], [0.62, 0.78]], REACH = [7.0, 6.3, 6.3, 6.8];
// the alternating tetrapod: the legs in A step together, B half a stride later
const GROUP = [0, 1, 0, 1, 1, 0, 1, 0];
const bez = (a, c, b, t) => { const s = 1 - t; return [s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1], s * s * a[2] + 2 * s * t * c[2] + t * t * b[2]]; };
const HEAD = [0, 6.5, -2.5], HR = [2.5, 2.1, 2.5], ABD = [0, 7.0, 2.1], AR = [3.1, 2.8, 3.1];
// where its eyes are: [x, y over the head, radius]
const EYES = [[-0.62, 0.55, 0.46], [0.62, 0.55, 0.46], [-1.38, 0.5, 0.27], [1.38, 0.5, 0.27], [-0.95, 1.16, 0.23], [0.95, 1.16, 0.23], [-1.58, -0.08, 0.2], [1.58, -0.08, 0.2]];
const eyeAt = (x, y, r) => [x, HEAD[1] + y, HEAD[2] - HR[2] * 0.86 - r * 0.2 + Math.abs(x) * 0.18];

export function spiderGeo(Wd, low) {
    const G = new Geo(), ivory = 0xb4a890, char = 0x1a161e, accent = mixHex(Wd.keys[1], 0x000000, 0.55), accent2 = mixHex(Wd.keys[1], 0x000000, 0.42), core = 0x0a070d;
    // ----- the body: a dark core of two lumps, keycaps over them at every angle -----
    G.ellipsoid(HEAD, HR[0] * 0.92, HR[1] * 0.92, HR[2] * 0.92, low ? 8 : 14, low ? 5 : 9, () => core, 0, -1, 0, PLASTIC);
    G.ellipsoid(ABD, AR[0] * 0.92, AR[1] * 0.92, AR[2] * 0.92, low ? 8 : 14, low ? 6 : 10, () => core, 0, -1, 0, PLASTIC);
    const keys = (C, R, n, seed, skip) => {
        const GA = 2.399963;
        for (let i = 0; i < n; i++) {
            const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * GA, d = [Math.cos(a) * r, y, Math.sin(a) * r];
            if (d[1] < -0.62 || (skip && skip(d))) continue;
            const N = norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]), P = [C[0] + d[0] * R[0], C[1] + d[1] * R[1], C[2] + d[2] * R[2]];
            let ex = cross([0, 1, 0], N); if (Math.hypot(...ex) < 0.2) ex = [1, 0, 0]; ex = norm(ex);
            let ey = norm(cross(N, ex));
            const roll = hash(i, seed) * 6.28, cr = Math.cos(roll), sr = Math.sin(roll), x2 = [ex[0] * cr + ey[0] * sr, ex[1] * cr + ey[1] * sr, ex[2] * cr + ey[2] * sr], y2 = cross(N, x2);
            const h = hash(i + 3, seed + 1), c = h < 0.3 ? ivory : h < 0.62 ? char : h < 0.82 ? accent : mixHex(ivory, accent2, 0.4), w = 0.66 + hash(i, seed + 5) * 0.26, lift = 0.1 + hash(i, seed + 9) * 0.2;
            G.cap(add(P, N, lift), x2, y2, N, w, w * (0.8 + hash(i, seed + 7) * 0.4), 0.42, 0.76, c, mixHex(c, 0x000000, 0.6), 0);
        }
    };
    keys(HEAD, HR, low ? 30 : 58, 3, (d) => d[2] < -0.5 && d[1] > -0.4);
    keys(ABD, AR, low ? 44 : 96, 11, (d) => d[2] < -0.78);
    // little RGB lights glowing in the gaps
    for (let i = 0; i < (low ? 5 : 11); i++) { const a = hash(i, 71) * 6.28, y = 0.1 + hash(i, 72) * 0.8, r = Math.sqrt(1 - y * y), C = i % 2 ? ABD : HEAD, R = i % 2 ? AR : HR; G.box([C[0] + Math.cos(a) * r * R[0] * 0.98, C[1] + y * R[1] * 0.98, C[2] + Math.sin(a) * r * R[2] * 0.98], 0.3, 0.3, 0.3, [0x3af0ff, 0xff3ad8, 0x7aff5a, 0xff3a3a][i % 4], 1, -1, 0, PLASTIC); }
    // stiff hairs of frayed wire all over it, and a crest of them down the abdomen
    const hairs = low ? 50 : 190;
    for (let i = 0; i < hairs; i++) {
        const C = i % 3 === 0 ? HEAD : ABD, R = i % 3 === 0 ? HR : AR, a = i * 2.399963, y = 1 - 2 * ((i * 0.618) % 1), r = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * r, y, Math.sin(a) * r];
        if (d[1] < -0.4 || (C === HEAD && d[2] < -0.45)) continue;
        const P = [C[0] + d[0] * R[0] * 1.05, C[1] + d[1] * R[1] * 1.05, C[2] + d[2] * R[2] * 1.05], len = 0.7 + hash(i, 3) * 1.2;
        const tip = add(add(P, norm([d[0], d[1] + 0.45, d[2] + 0.2]), len), [hash(i, 5) - 0.5, hash(i, 7) - 0.5, hash(i, 9) - 0.5], 0.45);
        G.spike(P, tip, 0.06 + hash(i, 11) * 0.03, 3, hash(i, 13) < 0.2 ? 0x6a5a4a : 0x0c080c, -1, 0, HAIR);
    }
    // the eyes: eight wet burning points on the front of the head, two big ones in the middle, in sockets
    for (const [x, y, r] of EYES) {
        const E = eyeAt(x, y, r);
        G.ellipsoid(add(E, [0, 0, 1], 0.12), r * 1.3, r * 1.3, r * 0.7, low ? 7 : 10, 5, () => 0x06030a, 0, -1, 0, PLASTIC);
        G.ellipsoid(E, r, r, r * 0.85, low ? 7 : 12, low ? 4 : 7, (d) => (d[2] < -0.55 && d[1] > 0.25 && d[0] < -0.1 ? 0xffd8b0 : mixHex(0xff2a10, 0x3a0200, Math.max(0, d[2] + 0.75))), 1, -1, 0, WET);
    }
    // the fangs: two USB plugs hanging at the front on a bundle of cable, a curved steel point under each; pedipalps: short cables with
    // a plug on the end
    for (const s of [-1, 1]) {
        const F = [s * 0.95, HEAD[1] - 1.4, HEAD[2] - HR[2] + 0.2];
        G.box(add(F, [0, 0.3, -0.35]), 1.0, 1.7, 0.85, 0x15121a, 0, -1, 0, PLASTIC);
        G.box(add(F, [0, -0.7, -0.6]), 0.8, 1.6, 0.42, 0xaeb2bc, 0, -1, 0, STEEL);
        G.box(add(F, [0, -0.85, -0.83]), 0.46, 0.35, 0.05, 0x22222c, 0, -1, 0, PLASTIC);
        // the point: curving down and back
        let p = add(F, [0, -1.45, -0.62]);
        for (let i = 0; i < 3; i++) { const q = add(p, [-s * (0.12 + i * 0.08), -0.42 + i * 0.05, i * 0.22]); G.spike(p, q, 0.22 - i * 0.06, low ? 4 : 6, mixHex(0xd8dce6, 0x6a2a20, i * 0.3), -1, 0, STEEL); p = q; }
        G.box(add(F, [s * 0.15, 1.6, 0.2]), 0.6, 1.6, 0.6, 0x15121a, 0, -1, 0, PLASTIC);
        G.box([s * 2.5, HEAD[1] - 1.1, HEAD[2] - 2.0], 0.5, 0.5, 1.4, 0x15121a, 0, -1, 0, PLASTIC);
        G.box([s * 2.5, HEAD[1] - 1.3, HEAD[2] - 3.0], 0.55, 0.45, 0.7, 0xaeb2bc, 0, -1, 0, STEEL);
        for (let i = 0; i < (low ? 2 : 4); i++) G.spike([s * 2.5, HEAD[1] - 1.0, HEAD[2] - 1.5 - i * 0.4], [s * (2.9 + i * 0.1), HEAD[1] - 0.2, HEAD[2] - 1.6 - i * 0.45], 0.05, 3, 0x0c080c, -1, 0, HAIR);
    }
    // ----- the legs: eight coiled cables, the hip on the body's side, the knee high, spurred, a plug on the foot -----
    const SIDES = low ? 6 : 8, RING = low ? 5 : 10;
    for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1, row = i % 4, D = DIRS[row], dir = [side * D[0], 0, D[1]], ph = GROUP[i] * 0.5;
        const hip = [side * 2.3, 6.4, HZ[row]], knee = add(add(hip, dir, 3.7), [0, 1, 0], 8.7), foot = add(add(hip, dir, REACH[row]), [0, 1, 0], -(hip[1] - 0.2));
        const path = [];
        for (let k = 0; k <= RING; k++) path.push(bez(hip, add(add(hip, dir, 1.4), [0, 1, 0], 6.0), knee, k / RING));
        for (let k = 1; k <= RING; k++) path.push(bez(knee, add(add(knee, dir, 3.4), [0, 1, 0], -1.0), foot, k / RING));
        const nP = path.length, rings = [];
        for (let k = 0; k < nP; k++) {
            const f = k / (nP - 1), t = norm(sub(path[Math.min(nP - 1, k + 1)], path[Math.max(0, k - 1)])), ex = norm(cross(t, [0, 1, 0.001])), ey = norm(cross(t, ex));
            // the coil: the ring fat and thin by turns, a stripe spiralling along it
            const base = 0.62 * (1 - 0.42 * f), r = base * (k % 2 ? 1.0 : 0.74), ring = [];
            for (let s = 0; s < SIDES; s++) {
                const a = s / SIDES * Math.PI * 2, nn = norm(add([ex[0] * Math.cos(a), ex[1] * Math.cos(a), ex[2] * Math.cos(a)], ey, Math.sin(a)));
                ring.push({ P: add(path[k], nn, r), N: nn, c: ((s + k * 2) % SIDES) < 2 ? accent2 : (k % 2 ? 0x2a2630 : 0x0e0c12) });
            }
            rings.push({ ring, u: f });
        }
        for (let k = 0; k < nP - 1; k++) for (let s = 0; s < SIDES; s++) {
            const A = rings[k].ring[s], B = rings[k].ring[(s + 1) % SIDES], C = rings[k + 1].ring[(s + 1) % SIDES], D2 = rings[k + 1].ring[s], u0 = rings[k].u, u1 = rings[k + 1].u;
            for (const [p, u] of [[A, u0], [B, u0], [C, u1], [A, u0], [C, u1], [D2, u1]]) G.vert(p.P, p.N, p.c, 0, u, ph, PLASTIC);
        }
        // frayed hairs along it, spurs at the knee
        if (!low) for (let k = 2; k < nP - 2; k += 2) { const a = hash(i, k) * 6.28, d = norm([Math.cos(a), 0.9, Math.sin(a)]), u = k / (nP - 1); G.spike(add(path[k], d, 0.3), add(path[k], d, 0.95 + hash(k, i) * 0.5), 0.045, 3, 0x0a070a, u, ph, HAIR); }
        for (let k = 0; k < (low ? 1 : 3); k++) { const d = norm(add(add([0, 1, 0], dir, 0.3 + k * 0.25), [hash(i, k + 40) - 0.5, 0, hash(i, k + 41) - 0.5], 0.8)); G.spike(add(knee, d, 0.4), add(knee, d, 1.5 - k * 0.25), 0.16, low ? 3 : 5, 0x1a1418, 0.5, ph, HAIR); }
        // the plug on the foot: a dark housing and its silver tongue pointing down, claws round it
        G.box(add(foot, [0, 1.1, 0]), 1.2, 1.9, 0.95, 0x15121a, 0, 1, ph, PLASTIC);
        G.box(add(foot, [0, 0.12, 0]), 0.9, 0.9, 0.4, 0xaeb2bc, 0, 1, ph, STEEL);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (low && dz) continue; G.spike(add(foot, [dx * 0.55, 0.5, dz * 0.45]), add(foot, [dx * 1.1, -0.15, dz * 0.9]), 0.16, 4, 0x8a8e98, 1, ph, STEEL); }
        // a knuckle where the cable bends at the knee
        G.ellipsoid(knee, 0.6, 0.6, 0.6, low ? 6 : 8, low ? 4 : 5, () => 0x1c1820, 0, 0.5, ph, PLASTIC);
    }
    return G.geometry();
}

// the body's motion (the spider's and its eyes' halos'): it rides its steps (dipping as each group lands, twice a stride) and sways
const BODY_GLSL = (bk) => `float bob = abs(sin(uCycle * 6.2832)) * uBob;
    transformed.y += (bob - uBob * 0.5) * ${bk};
    transformed.x += sin(uCycle * 6.2832) * 0.18 * ${bk};`;

// the live spider: one mesh, its walk in uniforms. set(on, x, y, z, ry, t, speed): its middle on the floor, facing ry (0 north),
// server seconds, how fast it's travelling (studs/s: its stride)
const STEP_HZ = 2.0;
export function buildSpider(group, Wd, low, opt) {
    const g = spiderGeo(Wd, low), SC = (opt && opt.scale) || 1;
    const U = { uCycle: { value: 0 }, uStride: { value: 5 }, uLift: { value: 3 }, uBob: { value: 0.18 } };
    const rim = new T.Color(Wd.glow ?? 0xb48aff);
    const m = new T.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U); sh.uniforms.uNow = CU.uNow; sh.uniforms.uGrain = { value: grainNoise() }; sh.uniforms.uRim = { value: rim };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aGlow; attribute float aU; attribute float aPh; attribute float aMat; uniform float uNow; uniform float uCycle; uniform float uStride; uniform float uLift; uniform float uBob; varying float vGlow; varying float vMat; varying vec3 vObj;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
{
    vObj = position; vMat = aMat;
    // its abdomen breathing
    if (aU < 0.0 && position.z > 0.6) { vec3 d = transformed - vec3(0.0, 7.0, 2.1); transformed += d * (0.028 * sin(uNow * 2.7) + 0.012 * sin(uNow * 7.3)) * smoothstep(0.6, 1.8, position.z); }
    // the walk: a foot slides back on the floor for most of the stride, then lifts and swings forward (-z); a leg bends with it more the
    // further down it (its coils stretching and slackening like a cable)
    float ph = fract(uCycle + aPh), sw = clamp((ph - 0.6) / 0.4, 0.0, 1.0);
    float d = ph < 0.6 ? mix(0.5, -0.5, ph / 0.6) : mix(-0.5, 0.5, sw * sw * (3.0 - 2.0 * sw));
    float h = ph < 0.6 ? 0.0 : sin(3.14159 * sw);
    float w = aU < 0.0 ? 0.0 : pow(aU, 1.25);
    transformed += vec3(0.0, h * uLift, -d * uStride) * w;
    float bk = 1.0 - aU * step(0.0, aU);
    ${BODY_GLSL('bk')}
    // (its hairs twitching)
    if (aMat > 2.5 && aU < 0.0) transformed.x += sin(uNow * 11.0 + position.y * 7.0 + position.z * 5.0) * 0.025;
    vGlow = aGlow;
}`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uNow; uniform vec3 uRim; varying float vGlow; varying float vMat; varying vec3 vObj;')
            .replace('#include <color_fragment>', `#include <color_fragment>
float sWet = 0.0;
{
    vec4 g1 = texture2D(uGrain, vObj.xz * 0.27 + vObj.y * 0.19);
    if (vMat < 0.5) { diffuseColor.rgb *= 0.62 + 0.55 * g1.a + 0.2 * g1.r - 0.35 * g1.g * g1.g; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.8, 0.62, 0.45), smoothstep(0.55, 0.9, g1.g)); sWet = 0.12; }
    else if (vMat < 1.5) sWet = 1.5;
    else if (vMat < 2.5) { diffuseColor.rgb *= 0.7 + 0.45 * g1.b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.08, 0.03), smoothstep(0.6, 0.92, g1.g) * 0.7); sWet = 0.7; }
}`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
    vec3 V = normalize(vViewPosition), Hh = normalize(vec3(0.25, 0.75, 0.62) + V);
    float sp = pow(max(0.0, dot(normal, Hh)), 42.0) * sWet, rm = pow(1.0 - clamp(abs(dot(normal, V)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += vec3(0.9, 0.85, 0.85) * sp * 0.55 + uRim * rm * 0.12 * (1.0 - vGlow);
}
totalEmissiveRadiance += diffuseColor.rgb * (0.06 + vGlow * (1.35 + 0.25 * sin(uNow * 6.0 + vObj.x * 3.0)));
diffuseColor.rgb *= 1.0 - vGlow * 0.65;`);
    };
    m.customProgramCacheKey = () => 'frk-spider' + (low ? '-l' : '');
    // (only what's right at the lens dissolves: a leg swinging past the camera never fills the screen)
    nearFade(m, 'frk-spider-f' + (low ? '-l' : ''), 3, 6.5);
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = !low; mesh.matrixAutoUpdate = false; mesh.visible = false;
    mesh.scale.setScalar(SC);
    group.add(mesh);
    const halos = buildHalos(U, SC);
    group.add(halos);
    let warm = false;
    const show = (on) => { mesh.visible = on; halos.visible = on; };
    const place = () => { mesh.updateMatrix(); mesh.updateMatrixWorld(); halos.matrix.copy(mesh.matrix); halos.matrixWorldNeedsUpdate = true; };
    return {
        mesh,
        set(on, x, y, z, ry, t, speed) {
            if (!on) { if (!warm) show(false); return; }
            show(true);
            U.uCycle.value = (t * STEP_HZ) % 1;
            // (a stride long enough that the feet don't skate: the body covers about 0.6 of a step's time on the floor)
            U.uStride.value = Math.max(2.5, Math.min(9, (speed || 12) * 0.6 / STEP_HZ));
            mesh.position.set(x, y, z); mesh.rotation.set(0, ry, 0);
            place();
        },
        warm(on) { warm = !!on; show(warm); if (on) { mesh.position.set(0, -50, 0); place(); } },
        dispose() { group.remove(mesh); g.dispose(); m.dispose(); group.remove(halos); halos.geometry.dispose(); halos.material.dispose(); },
    };
}
// a red halo round the four biggest eyes, riding the body, turned to the camera
function buildHalos(U, SC) {
    const pos = [], q = [], idx = [];
    EYES.slice(0, 4).forEach(([x, y, r], e) => {
        const at = eyeAt(x, y, r);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...at); q.push(a, b, r); }
        const o = e * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new T.Float32BufferAttribute(q, 3)); g.setIndex(idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 7, -4), 6);
    const u = T.UniformsUtils.merge([T.UniformsLib.fog, {}]);
    Object.assign(u, U); u.uNow = CU.uNow;
    const m = new T.ShaderMaterial({
        uniforms: u, fog: true,
        vertexShader: `attribute vec3 aQ; uniform float uCycle; uniform float uBob; varying vec2 vQ;
            #include <fog_pars_vertex>
            void main() {
                vec3 transformed = position;
                ${BODY_GLSL('1.0')}
                vQ = aQ.xy;
                vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
                mvPosition.xy += aQ.xy * aQ.z * ${(2.6 * SC).toFixed(3)};
                mvPosition.z += aQ.z * ${(1.2 * SC).toFixed(3)};
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow; varying vec2 vQ;
            #include <fog_pars_fragment>
            void main() {
                float r = length(vQ);
                if (r > 1.0) discard;
                float a = pow(1.0 - r, 2.8) * (0.62 + 0.14 * sin(uNow * 6.0));
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(vec3(1.0, 0.12, 0.03) * a, 1.0);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    });
    m.customProgramCacheKey = () => 'frk-spider-eyes';
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.renderOrder = 4;
    mesh.raycast = () => {};
    return mesh;
}
void GIANT;
