// Clackjaw (our own): the hunched, gaunt creature who chases you up the haunted halls, and his sleeping twin slumped in the iron cage in
// the Foyer. Leathery grey-violet skin stretched over ribs that stand out, a row of ivory keycaps and bone spikes growing up his spine,
// arms far too long with curved black-tipped claws that rake the floor, a long skull with sunken sockets and two burning slit eyes
// (a halo round each), ridged horns, torn ears, and a huge underbite jaw of uneven stained keycap teeth and tusks, a second row inside,
// tendons and strings of spit stretching between the jaws as they clack. About 10 studs tall hunched (his head under 10: the chase
// camera looks over him at you); only when he bursts out of his floor vent (or rears up in a roar) does he stand tall.
// Sculpted forms, all one geometry: every vertex says which part it is, where that part turns and what it's made of (aPart, aC, aMat;
// aW how far a stretching strand belongs to the lower jaw), so the lope, the breathing, the head's lolling and the jaw are all in the
// vertex shader, and his skin's mottle and veins, the stains on his bone, the wet glints on his gums in the fragment shader: the whole
// monster is one draw (and one for the eyes' halos), its pose a few uniforms.
// Local space: his reach (where his claws get you) at the origin on the floor, facing -z (north), his body behind (+z).
// (The exported names stay the old monster's: main.js, stagefx.js and world.js know them by those.)
import { T } from './engine.js';
import { nearFade } from './geo.js';
import { CU } from './clock.js';
import * as FX from './fx.js';
import { grainNoise } from './textures.js';

// each world's Clackjaw: skin, dark (shadows, the sockets, claws' tips), belly (the pale ribs side), gum (the inside of his mouth),
// tooth (his keycap teeth), key (the keycaps up his spine), claw, eye (burning slits); glowRim: the sockets' rims glow too (night)
const LOOKS = {
    hazard: { skin: 0x2e2434, dark: 0x08050b, belly: 0x56464e, gum: 0x430a14, tooth: 0xc8b894, key: 0xa89a80, claw: 0xa8987a, eye: 0xff2208, glowRim: 0 },
    cryo: { skin: 0x3a2630, dark: 0x0c0507, belly: 0x604448, gum: 0x4c060c, tooth: 0xcab896, key: 0xac967c, claw: 0xaa9676, eye: 0xff9810, glowRim: 0 },
    biolab: { skin: 0x2c3424, dark: 0x090c07, belly: 0x525c40, gum: 0x2e140e, tooth: 0xc2c2a0, key: 0xa2a282, claw: 0xa0a07c, eye: 0xb0ff10, glowRim: 0 },
    void: { skin: 0x221840, dark: 0x05030e, belly: 0x42346e, gum: 0x2c0438, tooth: 0xc4bce0, key: 0x9c90c8, claw: 0xa496d0, eye: 0xff28c8, glowRim: 1 },
};
export const scorpionLook = (Wd) => LOOKS[Wd && Wd.id] || LOOKS.hazard;
// the parts: 0 body, 1 / 3 the thighs (left / right), 2 / 4 the shins and feet, 5 / 7 the upper arms, 6 / 8 the forearms and claws,
// 9 the skull, 10 the lower jaw (it hinges), 11 a strand between the jaws (aW: how much of the way down)
// what a vertex is made of (aMat): 0 skin, 1 bone (teeth, claws, horns), 2 wet flesh, 3 an eye, 4 spit
const SKIN = 0, BONE = 1, FLESH = 2, EYE = 3, SPIT = 4;

// ----- a little sculpting kit: smooth-shaded ellipsoids, tapered tubes along curves, flat-shaded keycap frusta, their colour worked out
// per vertex -----
const tc = new T.Color(), tc2 = new T.Color();
const add = (a, b, k) => [a[0] + b[0] * (k ?? 1), a[1] + b[1] * (k ?? 1), a[2] + b[2] * (k ?? 1)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a frame round direction ez (ex level, ey up as far as it can be)
function frame(ez) { let ex = cross([0, 1, 0], ez); if (Math.hypot(...ex) < 1e-3) ex = [1, 0, 0]; ex = norm(ex); return [ex, norm(cross(ez, ex))]; }
const mixHex = (a, b, k) => tc2.set(a).lerp(tc.set(b), Math.max(0, Math.min(1, k))).getHex();
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

class Sculpt {
    constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.a = []; this.cen = []; this.m = []; this.w = []; }
    vert(P, N, c, g, part, pv, mat, w) { this.p.push(P[0], P[1], P[2]); this.n.push(N[0], N[1], N[2]); tc.set(c); this.c.push(tc.r, tc.g, tc.b); this.g.push(g || 0); this.a.push(part); this.cen.push(pv[0], pv[1], pv[2]); this.m.push(mat || 0); this.w.push(w || 0); }
    // an ellipsoid round C with axes ex, ey, ez (unit) and radii rx, ry, rz; its cross-section scaled from tA at the -ez end to tB at
    // the +ez end (a tapered segment); nu sides round, nv rings along; col(lx, ly, lz, ny) -> colour, glow(lx, ly, lz) -> 0/1/2
    blob(C, ex, ey, ez, rx, ry, rz, tA, tB, nu, nv, col, glow, part, pv, mat) {
        const V = [];
        for (let j = 0; j <= nv; j++) {
            const th = j / nv * Math.PI, lz = -Math.cos(th), s = Math.sin(th), tp = tA + (tB - tA) * (lz + 1) / 2, row = [];
            for (let i = 0; i <= nu; i++) {
                const ph = i / nu * Math.PI * 2, lx = s * Math.cos(ph), ly = s * Math.sin(ph);
                const px = lx * rx * tp, py = ly * ry * tp, pz = lz * rz;
                const P = [C[0] + ex[0] * px + ey[0] * py + ez[0] * pz, C[1] + ex[1] * px + ey[1] * py + ez[1] * pz, C[2] + ex[2] * px + ey[2] * py + ez[2] * pz];
                const nx = lx / (rx * tp || 1), ny = ly / (ry * tp || 1), nz = lz / rz;
                const N = [ex[0] * nx + ey[0] * ny + ez[0] * nz, ex[1] * nx + ey[1] * ny + ez[1] * nz, ex[2] * nx + ey[2] * ny + ez[2] * nz], l = Math.hypot(N[0], N[1], N[2]) || 1;
                N[0] /= l; N[1] /= l; N[2] /= l;
                row.push({ P, N, c: col(lx, ly, lz, N[1]), g: glow ? glow(lx, ly, lz) : 0 });
            }
            V.push(row);
        }
        const put = (v) => this.vert(v.P, v.N, v.c, v.g, part, pv, mat);
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const a = V[j][i], b = V[j][i + 1], c = V[j + 1][i + 1], d = V[j + 1][i];
            if (j > 0) { put(a); put(b); put(c); }
            if (j < nv - 1) { put(a); put(c); put(d); }
        }
    }
    // a tube along points, its radius at each (a point at the end when it's 0), nu sides; col(f along 0..1, a round) -> colour;
    // w(f) -> the strand weight (for part 11)
    tube(pts, rad, nu, col, part, pv, mat, w) {
        const n = pts.length, rings = [];
        let prevX = null;
        for (let k = 0; k < n; k++) {
            const t = norm(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]));
            let [ex, ey] = frame(t);
            // (carried along, so the sides never twist)
            if (prevX) { const d = prevX[0] * t[0] + prevX[1] * t[1] + prevX[2] * t[2]; ex = norm(add(prevX, t, -d)); ey = norm(cross(t, ex)); }
            prevX = ex;
            const r = rad[k], f = k / (n - 1), ring = [];
            for (let i = 0; i <= nu; i++) {
                const a = i / nu * Math.PI * 2, d = add(add([0, 0, 0], ex, Math.cos(a)), ey, Math.sin(a));
                ring.push({ P: add(pts[k], d, r), N: r > 0.001 ? d : t, c: col(f, a, d), w: w ? w(f) : 0 });
            }
            rings.push(ring);
        }
        const put = (v) => this.vert(v.P, v.N, v.c, 0, part, pv, mat, v.w);
        for (let k = 0; k < n - 1; k++) for (let i = 0; i < nu; i++) {
            const a = rings[k][i], b = rings[k][i + 1], c = rings[k + 1][i + 1], d = rings[k + 1][i];
            if (rad[k] > 0.001) { put(a); put(b); put(c); }
            if (rad[k + 1] > 0.001) { put(a); put(c); put(d); }
        }
    }
    // a curved claw, tusk or spike: from base along dir, hooking towards bend, tapering to a point
    claw(base, dir, bend, len, r, seg, nu, base_c, tip_c, part, pv, mat) {
        const d = norm(dir), b = norm(bend), pts = [], rad = [];
        for (let k = 0; k <= seg; k++) {
            const f = k / seg, bk = f * f * 0.55;
            pts.push(add(add(base, d, len * (f - bk * 0.35)), b, len * bk));
            rad.push(k === seg ? 0 : r * Math.pow(1 - f, 0.8));
        }
        this.tube(pts, rad, nu, (f) => mixHex(base_c, tip_c, sm(0.35, 0.95, f)), part, pv, mat);
    }
    // a flat quad a, b, c, d facing n (wound to suit), one colour
    quad(a, b, c, d, n, col, g, part, pv, mat) {
        const u = sub(b, a), v = sub(d, a), cr = cross(u, v), flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
        const P = flip ? [a, d, c, a, c, b] : [a, b, c, a, c, d];
        for (const p of P) this.vert(p, n, col, g, part, pv, mat);
    }
    // a keycap: a frustum along ez from its base (at C - ez * hz, half sizes hx across ex, hy across ey) to its top (at C + ez * hz,
    // the sizes times top). col: its colour, shaded towards its base (base). dish: a darker pad on its +ey face (the legend)
    tbox(C, ex, ey, ez, hx, hy, hz, top, col, dish, part, pv, mat, base) {
        const P = (sx, sy, sd) => { const k = sd > 0 ? top : 1; return add(add(add(C, ex, sx * hx * k), ey, sy * hy * k), ez, sd * hz); };
        const face = (a, b, c, d) => {
            const m = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4], n0 = norm(cross(sub(b, a), sub(d, a))), o = sub(m, C);
            const n = n0[0] * o[0] + n0[1] * o[1] + n0[2] * o[2] < 0 ? [-n0[0], -n0[1], -n0[2]] : n0;
            const u = sub(b, a), v = sub(d, a), cr = cross(u, v), flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
            const Q = flip ? [a, d, c, a, c, b] : [a, b, c, a, c, d];
            for (const p of Q) { const along = sub(p, C), h = (along[0] * ez[0] + along[1] * ez[1] + along[2] * ez[2]) / hz; this.vert(p, n, base !== undefined && h < 0 ? base : col, 0, part, pv, mat); }
        };
        for (const s of [-1, 1]) {
            face(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1));
            face(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1));
        }
        face(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
        if (dish !== undefined && dish !== null) {
            const mk = (1 + top) / 2, Cf = add(add(C, ey, hy * mk + 0.012), ez, hz * 0.12), dx = hx * mk * 0.5, dz = hz * 0.55;
            this.quad(add(add(Cf, ex, -dx), ez, -dz), add(add(Cf, ex, dx), ez, -dz), add(add(Cf, ex, dx), ez, dz), add(add(Cf, ex, -dx), ez, dz), ey, dish, 0, part, pv, mat);
        }
    }
    geometry() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
        g.setAttribute('aGlow', new T.Float32BufferAttribute(this.g, 1));
        g.setAttribute('aPart', new T.Float32BufferAttribute(this.a, 1));
        g.setAttribute('aC', new T.Float32BufferAttribute(this.cen, 3));
        g.setAttribute('aMat', new T.Float32BufferAttribute(this.m, 1));
        g.setAttribute('aW', new T.Float32BufferAttribute(this.w, 1));
        g.computeBoundingSphere();
        return g;
    }
}

// the two poses' joints: 0 running (the shader's bind pose: hunched forward, arms hanging long and forward, claws just off the floor),
// 1 asleep (sitting slumped against the cell's back, knees up, long arms fallen to the floor in front, head bowed)
const POSE = [
    {
        hip: [[-1.25, 5.0, 6.7], [1.25, 5.0, 6.7]], knee: [[-1.4, 2.8, 5.3], [1.4, 2.8, 5.3]], ankle: [[-1.35, 0.95, 6.6], [1.35, 0.95, 6.6]], toe: [[-1.35, 0.3, 4.6], [1.35, 0.3, 4.6]],
        pelvis: [0, 5.25, 6.8], waist: [0, 6.3, 6.4], shC: [0, 7.4, 4.9], sh: [[-2.2, 7.35, 4.7], [2.2, 7.35, 4.7]],
        elbow: [[-2.85, 4.7, 3.4], [2.85, 4.7, 3.4]], wrist: [[-2.75, 2.1, 1.5], [2.75, 2.1, 1.5]], hand: norm([0, -0.62, -0.78]),
        neck0: [0, 7.6, 4.4], neck1: [0, 7.75, 3.7], head: [0, 7.95, 2.6], face: norm([0, -0.18, -1]),
    },
    {
        hip: [[-1.3, 1.1, 2.9], [1.3, 1.1, 2.9]], knee: [[-1.7, 4.2, 0.6], [1.7, 4.2, 0.6]], ankle: [[-1.5, 0.9, -1.0], [1.5, 0.9, -1.0]], toe: [[-1.5, 0.3, -2.7], [1.5, 0.3, -2.7]],
        pelvis: [0, 1.2, 3.1], waist: [0, 2.6, 3.5], shC: [0, 5.0, 3.3], sh: [[-2.2, 5.0, 3.1], [2.2, 5.0, 3.1]],
        elbow: [[-3.0, 3.0, 1.7], [3.0, 3.0, 1.7]], wrist: [[-2.7, 0.95, -0.5], [2.7, 0.95, -0.5]], hand: norm([0, -0.3, -1]),
        neck0: [0, 5.3, 2.8], neck1: [0, 5.1, 2.1], head: [0, 4.5, 1.2], face: norm([0, -0.8, -0.6]),
    },
];
// the jaw's hinge and the neck, in the running pose (the shader's constants)
function headFrame(J) { const fz = J.face, [fx, fy] = frame(fz); return { fx, fy, fz, H: (u, v, w) => add(add(add(J.head, fx, u), fy, v), fz, w) }; }
const JAW_HINGE = (() => { const F = headFrame(POSE[0]); return F.H(0, -1.0, -0.55); })();
// where his eyes are (the halos ride the head's motion)
const EYE_AT = [-0.6, 0.6].map((x) => [x, 0.34, 1.55]);

// build Clackjaw (pose 0 awake and running, 1 asleep); L: his colours; low: fewer facets (far away, Low quality)
export function scorpionGeo(L, low, pose) {
    const S = new Sculpt(), sleep = pose === 1, J = POSE[sleep ? 1 : 0], Q = low ? 0.58 : 1, nU = (n) => Math.max(5, Math.round(n * Q)), nV = (n) => Math.max(3, Math.round(n * Q));
    const body = [0, 0, 0], X = [1, 0, 0];
    // a colour lit from above, shadowed underneath
    const shadeC = (base, k) => (lx, ly, lz, ny) => (ny < -0.2 ? mixHex(base, L.dark, (k ?? 0.3) * sm(-0.2, -0.9, ny)) : mixHex(base, 0xffffff, 0.05 * sm(0.3, 1, ny)));
    // a tapered segment from A to B, radius rA to rB
    const seg = (A, B, rA, rB, nu, nv, base, part, pv, o) => {
        const ez = norm(sub(B, A)), [ex, ey] = frame(ez), L2 = Math.hypot(...sub(B, A)) / 2, C = lerp3(A, B, 0.5), r = Math.max(rA, rB), ov = (o && o.ov) ?? 0.3;
        const col = typeof base === 'function' ? base : (o && o.flat) ? () => base : shadeC(base);
        S.blob(C, ex, ey, ez, r, r, L2 + r * ov, rA / r, rB / r, nu, nv, col, o && o.glow, part, pv, o && o.mat);
    };
    const ball = (C, r, nu, nv, c, g, part, pv, sx, sy, sz, mat) => S.blob(C, X, [0, 1, 0], [0, 0, 1], r * (sx || 1), r * (sy || 1), r * (sz || 1), 1, 1, nu, nv, typeof c === 'function' ? c : () => c, g ? () => g : null, part, pv, mat);
    const boneC = mixHex(L.claw, L.dark, 0.18), boneTip = mixHex(L.claw, L.dark, 0.78), stain = mixHex(L.tooth, 0x5a3010, 0.42);

    // ----- the body: a gaunt pelvis with jutting hip bones, a narrow waist, a barrel of ribs standing out, shoulder blades, a row of ivory
    // keycaps and bone spikes up his spine -----
    const spine = norm(sub(J.shC, J.waist)), [sx_, sy_] = frame(spine);
    S.blob(J.pelvis, X, [0, 1, 0], [0, 0, 1], 1.15, 0.85, 1.1, 1, 1, nU(12), nV(7), shadeC(L.skin), null, 0, body);
    for (const s of [-1, 1]) S.claw(add(J.pelvis, [s * 0.85, 0.35, -0.35]), [s * 0.7, 0.35, -0.45], [0, 1, 0], 0.75, 0.34, 3, nU(6), mixHex(L.skin, L.belly, 0.4), L.skin, 0, body, SKIN);
    seg(J.pelvis, J.waist, 0.82, 0.66, nU(10), nV(5), L.skin, 0, body, { ov: 0.15 });
    const chestC = lerp3(J.waist, J.shC, 0.55), chestL = Math.hypot(...sub(J.shC, J.waist)) * 0.7;
    S.blob(chestC, sx_, sy_, spine, 1.46, 1.22, chestL, 0.66, 1, nU(18), nV(12), (lx, ly, lz, ny) => {
        // the belly paler, hollow under the ribs; dark between them
        let c = ly < -0.35 ? mixHex(L.skin, L.belly, 0.75 * sm(-0.35, -0.9, ly)) : L.skin;
        const rib = ly < 0.55 && Math.abs(lx) > 0.16 && ((lz * 4.2 + 6.4) % 1) < 0.42 && lz > -0.75;
        if (rib) c = mixHex(c, L.dark, 0.42);
        if (lz < -0.72) c = mixHex(c, L.dark, 0.3);
        return shadeC(c, 0.36)(lx, ly, lz, ny);
    }, null, 0, body);
    // the ribs, curving round from his spine to under his chest
    const chestP = (lx, ly, lz, out) => { const tp = 0.66 + 0.34 * (lz + 1) / 2; return add(add(add(chestC, sx_, lx * 1.46 * tp * (out || 1)), sy_, ly * 1.22 * tp * (out || 1)), spine, lz * chestL); };
    for (const s of [-1, 1]) for (let i = 0; i < (low ? 3 : 5); i++) {
        const lz = -0.45 + i * (low ? 0.42 : 0.25), r = Math.sqrt(Math.max(0, 1 - lz * lz)), pts = [], rad = [], m = low ? 4 : 7;
        for (let k = 0; k <= m; k++) { const a = 0.35 + k / m * 2.35, lx = Math.sin(a) * r * s, ly = Math.cos(a) * r; pts.push(chestP(lx, ly, lz - k / m * 0.12, 1.025)); rad.push(0.12 * (1 - 0.65 * k / m) + 0.025); }
        S.tube(pts, rad, nU(5), (f) => mixHex(mixHex(L.skin, L.belly, 0.45), L.dark, 0.35 * f), 0, body, SKIN);
    }
    // the shoulder blades: two bony wings on his back, spikes off them
    for (const s of [-1, 1]) {
        const B = add(add(add(J.shC, sx_, s * 1.1), sy_, 0.8), spine, -0.55);
        S.blob(B, sx_, sy_, spine, 0.6, 0.4, 1.0, 1, 0.8, nU(9), nV(6), shadeC(mixHex(L.skin, L.belly, 0.22), 0.2), null, 0, body);
        for (let i = 0; i < (low ? 1 : 3); i++) S.claw(add(add(B, sy_, 0.3), spine, 0.45 - i * 0.42), add(add([0, 0, 0], sy_, 1), sx_, s * 0.5), [0, 0, 1], 0.8 - i * 0.15, 0.16, 3, nU(5), boneC, boneTip, 0, body, BONE);
    }
    // the collar bones
    for (const s of [-1, 1]) S.tube([add(J.neck0, [s * 0.2, -0.55, -0.1]), add(add(J.shC, [s * 1.1, -0.55, -0.55]), [0, 0, 0]), add(J.sh[s > 0 ? 1 : 0], [0, 0.2, -0.45])], [0.14, 0.12, 0.1], nU(5), () => mixHex(L.skin, L.belly, 0.55), 0, body, SKIN);
    // the keycaps up his spine, smaller towards his neck, a legend on each, a dark seam where they sit in the skin; a spike between two
    {
        const n = low ? 5 : 7;
        for (let i = 0; i < n; i++) {
            const f = 0.02 + (i + 0.5) / n * 1.05, C = add(lerp3(J.waist, J.shC, f), sy_, 1.0 * Math.sqrt(Math.max(0.12, 1 - Math.pow((f - 0.58) / 0.68, 2))) + 0.06), s = 1.12 - 0.5 * (i / (n - 1)) * 0.9;
            const tilt = (hash(i, 3) - 0.5) * 0.35, ex = norm(add(sx_, spine, tilt * 0.5)), ez = norm(add(sy_, sx_, tilt));
            S.tbox(C, ex, norm(cross(ez, ex)), ez, 0.46 * s, 0.4 * s, 0.34 * s, 0.8, i % 3 === 2 ? mixHex(L.key, L.dark, 0.28) : L.key, L.dark, 0, body, BONE, mixHex(L.key, L.dark, 0.45));
            ball(add(C, sy_, -0.3), 0.36 * s, 6, 3, L.gum, 0, 0, body, 1.1, 0.5, 1, FLESH);
            if (i < n - 1) { const f2 = f + 0.5 / n * 1.05, C2 = add(lerp3(J.waist, J.shC, f2), sy_, 1.0 * Math.sqrt(Math.max(0.12, 1 - Math.pow((f2 - 0.58) / 0.68, 2))) - 0.05); S.claw(C2, add(add([0, 0, 0], sy_, 1), spine, -0.45), [-spine[0], -spine[1], -spine[2]], 0.78 * s, 0.14 * s, 3, nU(5), boneC, boneTip, 0, body, BONE); }
        }
    }
    // the neck: thin, corded
    seg(J.neck0, J.neck1, 0.55, 0.46, nU(9), nV(5), L.skin, 0, body, { ov: 0.2 });
    for (const s of [-1, 1]) S.tube([add(J.neck0, [s * 0.45, -0.2, 0.15]), add(lerp3(J.neck0, J.neck1, 0.6), [s * 0.5, -0.1, 0]), add(J.neck1, [s * 0.42, -0.15, -0.15])], [0.16, 0.13, 0.11], nU(5), () => mixHex(L.skin, L.dark, 0.2), 0, body, SKIN);

    // ----- the head: a long skull (it lolls and twitches on his neck), sunken sockets with burning slits under heavy brows, a nose
    // like a skull's, cheekbones, ridged horns, torn ears; hinged under it, the huge underbite jaw -----
    const F = headFrame(J), { fx, fy, fz, H } = F, HC = J.head, hp = J.neck1;
    const skull = (lx, ly, lz, ny) => { let c = shadeC(L.skin, 0.42)(lx, ly, lz, ny); c = mixHex(c, L.dark, 0.22 * sm(0.2, -0.9, lz)); if (Math.abs(lx) > 0.6 && ly > -0.2 && ly < 0.55 && lz > 0.2) c = mixHex(c, L.dark, 0.35); return c; };
    S.blob(HC, fx, fy, fz, 1.38, 1.3, 1.68, 1, 1, nU(18), nV(12), skull, null, 9, hp);
    // the muzzle (his upper jaw), snarled back
    S.blob(H(0, -0.48, 1.12), fx, fy, fz, 1.05, 0.56, 1.22, 1, 0.92, nU(14), nV(7), shadeC(mixHex(L.skin, L.dark, 0.14), 0.45), null, 9, hp);
    // cheekbones, a bony ridge down the snout
    for (const s of [-1, 1]) {
        seg(H(s * 1.12, -0.06, 0.35), H(s * 0.82, -0.34, 1.55), 0.3, 0.18, nU(8), 5, shadeC(mixHex(L.skin, L.belly, 0.3), 0.4), 9, hp, { ov: 0.35 });
        seg(H(s * 0.1, 0.5, 1.55), H(s * 0.62, 0.74, 1.46), 0.2, 0.34, nU(7), 4, shadeC(mixHex(L.skin, L.dark, 0.3), 0.3), 9, hp, { ov: 0.4 });
        seg(H(s * 0.62, 0.74, 1.46), H(s * 1.2, 0.56, 0.8), 0.34, 0.16, nU(7), 4, shadeC(mixHex(L.skin, L.dark, 0.22), 0.3), 9, hp, { ov: 0.4 });
    }
    seg(H(0, 0.34, 1.62), H(0, -0.14, 2.22), 0.16, 0.12, nU(6), 4, shadeC(mixHex(L.skin, L.belly, 0.35), 0.3), 9, hp, { ov: 0.4 });
    // the nose: two slits in the bone
    for (const s of [-1, 1]) ball(H(s * 0.2, -0.16, 2.27), 0.11, 6, 4, 0x030105, 0, 9, hp, 0.75, 1.7, 0.6);
    // the eyes: a deep dark socket, a burning ball with a slit pupil
    for (const s of [-1, 1]) {
        const E = H(s * 0.6, 0.33, 1.33);
        S.blob(E, fx, fy, fz, 0.43, 0.32, 0.26, 1, 1, nU(12), nV(6), (lx, ly, lz) => mixHex(L.dark, 0x000000, sm(-0.2, 0.8, lz)), null, 9, hp);
        const er = add(E, fz, 0.17);
        S.blob(er, fx, fy, fz, 0.2, 0.15, 0.13, 1, 1, nU(12), nV(6), (lx, ly, lz) => {
            if (sleep) return mixHex(L.eye, L.dark, 0.84);
            const slit = Math.abs(lx) < 0.16 && lz > 0.4 ? 1 : 0;
            return slit ? 0x180200 : mixHex(L.eye, 0xffe0a0, 0.75 * sm(0.55, 1, lz) * (1 - Math.abs(ly) * 0.7));
        }, sleep ? null : (lx, ly, lz) => (lz > -0.2 && !(Math.abs(lx) < 0.16 && lz > 0.4) ? 1 : 0), 9, hp, EYE);
        // a heavy lid half over it (shut when he sleeps)
        S.blob(add(add(E, fz, sleep ? 0.2 : 0.14), fy, sleep ? 0.03 : 0.17), fx, fy, fz, 0.34, sleep ? 0.2 : 0.1, 0.19, 1, 1, nU(9), 4, shadeC(mixHex(L.skin, L.dark, 0.3), 0.3), null, 9, hp);
        if (L.glowRim && !sleep) S.blob(add(E, fz, 0.02), fx, fy, fz, 0.46, 0.34, 0.18, 1, 1, nU(10), nV(4), () => L.eye, () => 1, 9, hp, EYE);
    }
    // the horns: ridged, sweeping back and up off the brow
    for (const s of [-1, 1]) {
        const b = H(s * 0.86, 0.86, 0.25), pts = [], rad = [], m = low ? 5 : 11;
        for (let k = 0; k <= m; k++) { const f = k / m; pts.push(add(add(add(b, fx, s * (0.9 * f - 0.25 * f * f)), fy, 1.55 * f - 0.35 * f * f * f), fz, -1.35 * f * f - 0.2 * f)); rad.push(k === m ? 0 : 0.3 * (1 - f) * (1 + (k % 2 ? 0.22 : -0.04)) + 0.02); }
        S.tube(pts, rad, nU(7), (f) => mixHex(mixHex(L.claw, L.dark, 0.42), L.dark, 0.5 * sm(0.5, 1, f) + (Math.round(f * m) % 2 ? 0 : 0.22)), 9, hp, BONE);
    }
    // torn ears
    for (const s of [-1, 1]) {
        const base = H(s * 1.25, 0.18, -0.35);
        S.claw(base, add(add(add([0, 0, 0], fx, s), fy, 0.55), fz, -0.45), [fy[0], fy[1], fy[2]], 1.25, 0.34, 4, nU(5), mixHex(L.skin, L.belly, 0.2), mixHex(L.skin, L.dark, 0.4), 9, hp, SKIN);
        S.claw(add(base, fz, 0.1), add(add(add([0, 0, 0], fx, s * 0.6), fy, 0.95), fz, -0.2), [fz[0], fz[1], fz[2]], 0.6, 0.16, 3, nU(4), mixHex(L.skin, L.dark, 0.2), L.dark, 9, hp, SKIN);
    }
    // the upper lip drawn back off wet gums
    const arc = (R, y, zo, zr, x) => H(Math.sin(x) * R, y, zo + Math.cos(x) * zr);
    {
        const m = low ? 8 : 16, pts = [], rad = [];
        for (let k = 0; k <= m; k++) { const a = (k / m - 0.5) * 2.7; pts.push(arc(1.04, -0.86 - 0.05 * Math.cos(a * 3), 0.42, 1.28, a)); rad.push(0.17 + 0.05 * Math.sin(k * 2.3)); }
        S.tube(pts, rad, nU(7), (f, a) => mixHex(L.gum, 0xffa0a0, 0.1 * Math.max(0, Math.sin(a))), 9, hp, FLESH);
    }
    // the upper teeth: uneven keycap teeth, stained at the root, two long fangs near the corners
    const toothAt = (base, out, down, w, hz, top, part, c) => {
        const ez = norm(down), ex = norm(cross(out, ez)), ey = norm(cross(ez, ex));
        S.tbox(add(base, ez, hz * 0.85), ex, ey, ez, w, w * 0.82, hz, top, c, mixHex(c, L.dark, 0.35), part, hp, BONE, stain);
    };
    {
        const n = low ? 8 : 11;
        for (let i = 0; i < n; i++) {
            const f = i / (n - 1), a = (f - 0.5) * 2.6 + (hash(i, 13) - 0.5) * 0.07, h = hash(i, 11), out = norm(add(add([0, 0, 0], fx, Math.sin(a)), fz, Math.cos(a)));
            const fang = i === (low ? 1 : 2) || i === n - (low ? 2 : 3);
            const base = arc(1.04, -0.97, 0.42, 1.26, a), down = add(add([-fy[0], -fy[1], -fy[2]], out, (h - 0.5) * 0.4 + 0.08), fx, (hash(i, 5) - 0.5) * 0.55);
            if (fang) S.claw(base, down, [-out[0], -out[1], -out[2]], 1.15, 0.15, 4, nU(6), stain, L.tooth, 9, hp, BONE);
            else toothAt(base, out, down, 0.085 + 0.05 * h, 0.1 + 0.23 * hash(i, 2) + 0.05 * Math.cos(a * 1.6), 0.32 + 0.35 * hash(i, 4), 9, mixHex(L.tooth, 0x6a4a20, hash(i, 9) * 0.65));
        }
    }
    // the roof of his mouth, dark and wet
    S.blob(H(0, -0.95, 0.85), fx, fy, fz, 0.86, 0.12, 1.05, 1, 1, nU(10), nV(4), () => mixHex(L.gum, L.dark, 0.35), null, 9, hp, FLESH);
    // ----- the lower jaw: wide, heavy, jutting out past his face; its mouth floor wet and red, uneven teeth round the front (outside the
    // upper ones when it shuts), two great tusks, a second row of little ones inside, a long forked tongue -----
    {
        const JC = H(0, -2.02, 0.82);
        S.blob(JC, fx, fy, fz, 1.24, 0.52, 1.98, 0.9, 1, nU(16), nV(8), (lx, ly, lz, ny) => (ly > 0.42 && lz > -0.6 ? mixHex(L.gum, L.dark, 0.2 * sm(0.3, -0.5, lz)) : shadeC(mixHex(L.skin, L.dark, 0.12), 0.5)(lx, ly, lz, ny)), null, 10, hp);
        // the jaw's bony edge, a chin spur
        for (const s of [-1, 1]) seg(H(s * 1.15, -1.9, -0.4), H(s * 0.55, -2.3, 2.35), 0.24, 0.14, nU(6), 5, shadeC(mixHex(L.skin, L.belly, 0.28), 0.5), 10, hp, { ov: 0.35 });
        S.claw(H(0, -2.4, 2.35), add(add([0, 0, 0], fz, 0.7), fy, -0.5), [-fy[0], -fy[1], -fy[2]], 0.6, 0.2, 3, nU(5), boneC, boneTip, 10, hp, BONE);
        // the lower gum ridge
        const m = low ? 8 : 16, pts = [], rad = [];
        for (let k = 0; k <= m; k++) { const a = (k / m - 0.5) * 3.0; pts.push(arc(1.16, -1.58 - 0.04 * Math.cos(a * 4), 0.46, 1.68, a)); rad.push(0.16 + 0.045 * Math.cos(k * 1.9)); }
        S.tube(pts, rad, nU(7), (f, a) => mixHex(L.gum, 0xff9090, 0.12 * Math.max(0, Math.sin(a))), 10, hp, FLESH);
        const n = low ? 9 : 13;
        for (let i = 0; i < n; i++) {
            const f = i / (n - 1), a = (f - 0.5) * 3.0 + (hash(i, 33) - 0.5) * 0.08, h = hash(i, 31), out = norm(add(add([0, 0, 0], fx, Math.sin(a)), fz, Math.cos(a)));
            const tusk = i === (low ? 2 : 3) || i === n - (low ? 3 : 4);
            const base = arc(1.18, -1.52, 0.46, 1.7, a), up = add(add([fy[0], fy[1], fy[2]], out, (h - 0.4) * 0.45), fx, (hash(i, 25) - 0.5) * 0.5);
            if (tusk) S.claw(base, add(up, out, 0.2), [-out[0], -out[1], -out[2]], 1.55, 0.2, 5, nU(6), stain, mixHex(L.tooth, 0xffffff, 0.1), 10, hp, BONE);
            else toothAt(base, out, up, 0.085 + 0.055 * h, 0.09 + 0.25 * hash(i, 22) + 0.07 * Math.cos(a * 1.4), 0.3 + 0.35 * hash(i, 24), 10, mixHex(L.tooth, 0x6a4a20, hash(i, 29) * 0.65));
        }
        if (!low) for (let i = 0; i < 11; i++) {
            const a = (i / 10 - 0.5) * 2.3, base = arc(0.82, -1.5, 0.36, 1.28, a);
            S.claw(base, add([fy[0], fy[1], fy[2]], fz, -0.2), [-fz[0], -fz[1], -fz[2]], 0.28 + 0.18 * hash(i, 41), 0.075, 2, 4, stain, L.tooth, 10, hp, BONE);
        }
        // the throat behind, black
        S.blob(H(0, -1.3, -0.45), fx, fy, fz, 0.8, 0.5, 0.5, 1, 1, nU(8), nV(4), () => 0x040104, null, 10, hp);
        // the tongue: long, thick at the root, forked at the tip, hanging over the teeth
        const tp = [H(0, -1.55, -0.2), H(0.05, -1.42, 0.65), H(0.02, -1.44, 1.45), H(-0.04, -1.5, 2.05), H(-0.08, -1.85, 2.5)];
        S.tube(tp, [0.42, 0.34, 0.26, 0.2, 0.12], nU(8), (f) => mixHex(mixHex(L.gum, 0xd84a5a, 0.35), L.dark, 0.35 * (1 - f)), 10, hp, FLESH);
        for (const s of [-1, 1]) S.claw(tp[4], add(add([0, 0, 0], fy, -0.6), fx, s * 0.45), [fz[0], fz[1], fz[2]], 0.42, 0.11, 3, nU(4), mixHex(L.gum, 0xd84a5a, 0.35), L.dark, 10, hp, FLESH);
    }
    // ----- the tendons at the corners of his mouth and strings of spit between the jaws (they stretch as it opens) -----
    if (!sleep) {
        for (const s of [-1, 1]) {
            const top = H(s * 1.15, -0.6, 0.45), bot = H(s * 1.12, -1.55, 0.25), pts = [], rad = [];
            for (let k = 0; k <= 5; k++) { const f = k / 5; pts.push(lerp3(top, bot, f)); rad.push(0.17 - 0.07 * Math.sin(f * Math.PI)); }
            S.tube(pts, rad, nU(5), (f) => mixHex(L.gum, L.skin, 0.4 + 0.3 * Math.abs(f - 0.5)), 11, hp, FLESH, (f) => f);
            const top2 = H(s * 0.95, -0.8, 0.95), bot2 = H(s * 1.0, -1.58, 0.9), p2 = [], r2 = [];
            for (let k = 0; k <= 4; k++) { const f = k / 4; p2.push(lerp3(top2, bot2, f)); r2.push(0.075 - 0.04 * Math.sin(f * Math.PI)); }
            S.tube(p2, r2, 4, () => mixHex(L.gum, 0xffb0b0, 0.15), 11, hp, FLESH, (f) => f);
        }
        const strands = low ? 2 : 5;
        for (let i = 0; i < strands; i++) {
            const a = (i / Math.max(1, strands - 1) - 0.5) * 1.9 + (hash(i, 51) - 0.5) * 0.3;
            const top = arc(1.0, -1.02, 0.42, 1.24, a), bot = arc(1.1, -1.5, 0.46, 1.6, a * 0.92), p = [], r = [];
            for (let k = 0; k <= 5; k++) { const f = k / 5; p.push(add(lerp3(top, bot, f), fy, -Math.sin(f * Math.PI) * 0.1)); r.push(0.028 - 0.016 * Math.sin(f * Math.PI)); }
            S.tube(p, r, 4, () => 0xcfe0d6, 11, hp, SPIT, (f) => f);
        }
    }

    // ----- the legs: gaunt, the knees knobbly, long feet with hooked black claws -----
    for (let s = 0; s < 2; s++) {
        const thigh = 1 + s * 2, shin = 2 + s * 2, hip = J.hip[s], knee = J.knee[s], ank = J.ankle[s], toe = J.toe[s];
        seg(hip, knee, 0.6, 0.4, nU(10), nV(6), L.skin, thigh, hip);
        seg(lerp3(hip, knee, 0.1), lerp3(hip, knee, 0.7), 0.52, 0.3, nU(8), 4, shadeC(mixHex(L.skin, L.belly, 0.12)), thigh, hip);
        ball(knee, 0.48, nU(8), nV(5), shadeC(mixHex(L.skin, L.dark, 0.1)), 0, thigh, hip);
        S.claw(knee, [0, 0.2, -1], [0, 1, 0], 0.55, 0.17, 3, nU(5), boneC, boneTip, thigh, hip, BONE);
        seg(knee, ank, 0.36, 0.26, nU(9), nV(5), L.skin, shin, knee);
        ball(ank, 0.44, nU(8), nV(4), shadeC(L.skin), 0, shin, knee);
        const fd = norm(sub(toe, ank));
        seg(ank, toe, 0.42, 0.3, nU(8), nV(4), shadeC(L.skin, 0.5), shin, knee, { ov: 0.45 });
        for (const o of [-0.38, 0, 0.38]) {
            const t0 = add(toe, [1, 0, 0], o), t1 = add(add(t0, fd, 0.55), [o * 0.15, -0.08, 0]);
            seg(t0, t1, 0.17, 0.12, nU(5), 3, shadeC(L.skin, 0.4), shin, knee, { ov: 0.3 });
            S.claw(t1, add(fd, [0, 0.15, 0]), [0, -1, 0], 0.62, 0.12, 4, nU(5), boneC, boneTip, shin, knee, BONE);
        }
        S.claw(add(ank, [0, -0.1, 0.35]), [0, -0.2, 1], [0, -1, 0], 0.45, 0.11, 3, nU(4), boneC, boneTip, shin, knee, BONE);
    }

    // ----- the arms: far too long, thin as cables, bony elbows, big hands, three-jointed fingers ending in long hooked claws -----
    for (let s = 0; s < 2; s++) {
        const up = 5 + s * 2, fore = 6 + s * 2, sh = J.sh[s], el = J.elbow[s], wr = J.wrist[s], side = s ? 1 : -1;
        ball(sh, 0.58, nU(9), nV(6), shadeC(L.skin, 0.2), 0, up, sh);
        seg(sh, el, 0.42, 0.27, nU(9), nV(6), L.skin, up, sh);
        seg(lerp3(sh, el, 0.08), lerp3(sh, el, 0.55), 0.46, 0.24, nU(8), 4, shadeC(mixHex(L.skin, L.belly, 0.1)), up, sh);
        ball(el, 0.38, nU(8), nV(5), shadeC(mixHex(L.skin, L.belly, 0.22)), 0, up, sh);
        // the elbow spike
        S.claw(el, [side * 0.5, 0.15, 0.85], [0, 1, 0], 1.0, 0.24, 4, nU(6), boneC, boneTip, fore, el, BONE);
        seg(el, wr, 0.26, 0.2, nU(9), nV(6), L.skin, fore, el);
        S.tube([lerp3(el, wr, 0.08), add(lerp3(el, wr, 0.5), [side * 0.22, 0.08, 0.1]), lerp3(el, wr, 0.95)], [0.12, 0.1, 0.08], nU(5), () => mixHex(L.skin, L.belly, 0.4), fore, el, SKIN);
        // the hand: a palm, four long fingers of three joints and a thumb, each ending in a claw
        const hd = J.hand, [ha, hb] = frame(hd), pc = add(wr, hd, 0.52);
        S.blob(pc, ha, hb, hd, 0.58, 0.24, 0.66, 1, 0.88, nU(10), nV(5), shadeC(L.skin, 0.34), null, fore, el);
        for (const o of [-0.42, -0.15, 0.13, 0.42]) {
            const f0 = add(add(pc, hd, 0.5), ha, o), f1 = add(add(add(f0, hd, 0.66), ha, o * 0.3), hb, 0.04), f2 = add(add(add(f1, hd, 0.58), ha, o * 0.14), hb, -0.2);
            seg(f0, f1, 0.13, 0.1, nU(6), 3, L.skin, fore, el, { ov: 0.35 });
            ball(f1, 0.13, 5, 3, shadeC(mixHex(L.skin, L.belly, 0.2)), 0, fore, el);
            seg(f1, f2, 0.1, 0.085, nU(6), 3, mixHex(L.skin, L.dark, 0.2), fore, el, { ov: 0.3 });
            S.claw(f2, add(add(hd, ha, o * 0.1), hb, -0.55), [-hb[0], -hb[1], -hb[2]], 0.86, 0.095, low ? 3 : 5, nU(5), boneC, boneTip, fore, el, BONE);
        }
        const t0 = add(add(pc, ha, side * 0.5), hd, 0.02), t1 = add(add(add(t0, ha, side * 0.42), hd, 0.45), hb, -0.14);
        seg(t0, t1, 0.15, 0.1, nU(6), 3, L.skin, fore, el, { ov: 0.3 });
        S.claw(t1, add(add(hd, ha, side * 0.4), hb, -0.4), [-hb[0], -hb[1], -hb[2]], 0.72, 0.1, low ? 3 : 4, nU(5), boneC, boneTip, fore, el, BONE);
    }
    return S.geometry();
}

// the pose's motion in GLSL (the monster's and its eyes' halos'): head, jaw and strands, the rear up, the roll, the bob
const MOVE_PARS = `uniform float uNow; uniform float uPhase; uniform float uStrike; uniform float uBob; uniform float uRear; uniform float uJaw; uniform float uRoar;
mat2 sRot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }`;
const v3s = (a) => 'vec3(' + a.map((x) => x.toFixed(3)).join(', ') + ')';
const P0 = POSE[0], HIPC = lerp3(P0.hip[0], P0.hip[1], 0.5), CHEST = lerp3(P0.waist, P0.shC, 0.55);
// the head, lolling slowly from side to side, twitching now and then, thrust forward when he bites, thrown back in a roar, bobbing as
// he lopes; around the neck's end
const HEAD_GLSL = (P, N, pivot) => `{
    float tw = sin(uNow * 1.1) * 0.13 + step(0.93, fract(uNow * 0.37)) * sin(uNow * 61.0) * 0.1, nod = -uStrike * 0.32 + sin(uPhase * 2.0) * 0.09 + uRoar * 0.45 + sin(uNow * 2.6) * 0.025;
    vec3 q = ${P} - ${pivot}; q.xy = sRot(tw) * q.xy; ${N}.xy = sRot(tw) * ${N}.xy; q.yz = sRot(nod) * q.yz; ${N}.yz = sRot(nod) * ${N}.yz; q.y += sin(uPhase * 2.0 + 1.1) * 0.1; ${P} = ${pivot} + q;
}`;
const UPPER_GLSL = (P, N) => `{
    // the whole top half straightening up round the hips (he bursts out standing tall, then hunches over to run); a lurch from side to
    // side as he lopes, the shoulders rolling against the hips
    vec3 q = ${P} - ${v3s(HIPC)}; float ra = -0.75 * uRear + sin(uPhase * 2.0) * 0.045;
    q.yz = sRot(ra) * q.yz; ${N}.yz = sRot(ra) * ${N}.yz;
    float rl = sin(uPhase) * 0.075; q.xy = sRot(rl) * q.xy; ${N}.xy = sRot(rl) * ${N}.xy; ${P} = ${v3s(HIPC)} + q;
}`;

// the live monster: one mesh, its pose in uniforms. mode: 'burst' (bursting up out of his floor vent in a cloud of dust, standing tall,
// roaring), 'run', 'bite' (the jaw snapping, the claws reaching for you)
// (the Cable Spider walks to the same footfalls: GIANT_STEP strides a second, two footfalls a stride, on the clock main.js thuds to)
export const GIANT_STEP = 0.75;
export function buildScorpion(group, Wd, low, opt) {
    const L = scorpionLook(Wd), g = scorpionGeo(L, low, 0), SC = (opt && opt.scale) || 1;
    const U = { uPhase: { value: 0 }, uStrike: { value: 0 }, uBob: { value: 0 }, uRear: { value: 0 }, uJaw: { value: 0.3 }, uRoar: { value: 0 } };
    const rim = new T.Color(Wd.glow ?? 0xb48aff).lerp(new T.Color(0xff6a20), 0.72);
    const m = new T.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U); sh.uniforms.uNow = CU.uNow; sh.uniforms.uGrain = { value: grainNoise() }; sh.uniforms.uRim = { value: rim };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aPart; attribute vec3 aC; attribute float aGlow; attribute float aMat; attribute float aW;
${MOVE_PARS}
varying float vGlow; varying float vMat; varying vec3 vObj;`)
            .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 sP = position; float id = aPart; vec3 nN = objectNormal;
if (id > 0.5 && id < 4.5) {
    // a leg: the two out of step, each swinging round its hip, the knee folding as it comes forward (the foot lifting), straight as
    // it pushes back
    float side = id < 2.5 ? -1.0 : 1.0, ph = uPhase + (side > 0.0 ? 3.1416 : 0.0);
    float sw = -sin(ph) * 0.62, kb = 0.08 + 1.0 * max(0.0, cos(ph));
    vec3 hip = side < 0.0 ? ${v3s(P0.hip[0])} : ${v3s(P0.hip[1])};
    if (mod(id, 2.0) < 0.5) { vec3 q = sP - aC; q.yz = sRot(kb) * q.yz; nN.yz = sRot(kb) * nN.yz; sP = aC + q; }
    vec3 q = sP - hip; q.yz = sRot(sw) * q.yz; nN.yz = sRot(sw) * nN.yz; sP = hip + q;
} else if (id > 4.5 && id < 8.5) {
    // an arm: far too long, swinging against the legs (an ape's lope), the elbow folding as it comes forward, the claws reaching up
    // and out when he bites, flung wide in a roar
    float side = id < 6.5 ? -1.0 : 1.0, ph = uPhase + (side < 0.0 ? 3.1416 : 0.0);
    float sa = -sin(ph) * 0.5 - uStrike * 1.15 - uRoar * 1.0, eb = -(0.16 + 0.42 * max(0.0, sin(ph))) * (1.0 - uRoar * 0.8) - uStrike * 0.5;
    vec3 shp = side < 0.0 ? ${v3s(P0.sh[0])} : ${v3s(P0.sh[1])};
    if (mod(id, 2.0) < 0.5) { vec3 q = sP - aC; q.yz = sRot(eb) * q.yz; nN.yz = sRot(eb) * nN.yz; sP = aC + q; }
    float spread = (0.1 + uStrike * 0.18 + uRoar * 0.6) * side + sin(uPhase * 0.5 + side) * 0.04;
    vec3 q = sP - shp; q.yz = sRot(sa) * q.yz; nN.yz = sRot(sa) * nN.yz; q.xz = sRot(-spread) * q.xz; nN.xz = sRot(-spread) * nN.xz; sP = shp + q;
} else if (id > 8.5) {
    // the lower jaw first (hinged low and back under the skull: clacking as he runs, snapping when he bites, wide in a roar; the
    // strands between the jaws stretched between them), then the head
    vec3 jh = ${v3s(JAW_HINGE)};
    if (id > 9.5) {
        float k = id > 10.5 ? aW : 1.0;
        vec3 q = sP - jh; q.yz = sRot(uJaw * k) * q.yz; nN.yz = sRot(uJaw * k) * nN.yz; sP = jh + q;
        if (id > 10.5) sP.y -= sin(aW * 3.14159) * uJaw * 0.25;
    }
    ${HEAD_GLSL('sP', 'nN', 'aC')}
}
if (id < 0.5) {
    // breathing: his ribs heave
    vec3 d = sP - ${v3s(CHEST)}; float k = 1.0 - smoothstep(0.7, 2.3, length(d));
    sP += d * k * (0.045 * sin(uNow * 3.1) + 0.025 * sin(uPhase * 2.0));
}
if (id < 0.5 || id > 4.5) ${UPPER_GLSL('sP', 'nN')}
sP.y += uBob;
// feet stamp down on the floor rather than through it (not while he's still coming up out of his vent)
if (id > 0.5 && id < 4.5 && uBob > -0.5) sP.y = max(sP.y, 0.1);
objectNormal = nN;`)
            .replace('#include <begin_vertex>', `vec3 transformed = sP;
vGlow = aGlow > 0.5 ? 1.0 : 0.0; vMat = aMat; vObj = position;`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uGrain; uniform float uNow; uniform vec3 uRim; varying float vGlow; varying float vMat; varying vec3 vObj;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
float mWet = 0.0;
if (vMat < 0.5) {
    // skin: mottled, blotched, veined, pored
    vec4 g1 = texture2D(uGrain, vObj.xy * 0.19 + vObj.z * 0.11);
    vec4 g2 = texture2D(uGrain, vObj.zy * 0.57 + vObj.x * 0.23);
    diffuseColor.rgb *= 0.4 + 0.75 * g2.a + 0.45 * g2.r;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.36, 0.5), smoothstep(0.5, 0.86, g1.g) * 0.85);
    ${low ? '' : `float vn = texture2D(uGrain, vObj.xz * 0.29 + vObj.y * 0.17).g;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.008, 0.04), (1.0 - smoothstep(0.0, 0.028, abs(vn - 0.55))) * 0.65);`}
    mWet = 0.12 * g2.a;
} else if (vMat < 1.5) {
    // bone, teeth and claws: stained, pitted
    vec4 g1 = texture2D(uGrain, vObj.xy * 0.83 + vObj.z * 0.37);
    diffuseColor.rgb *= 0.7 + 0.42 * g1.a;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.66, 0.42, 0.18), smoothstep(0.42, 0.86, g1.g) * 0.75);
    mWet = 0.22;
} else if (vMat < 2.5) {
    // wet flesh
    vec4 g1 = texture2D(uGrain, vObj.xz * 0.9 + vObj.y * 0.4);
    diffuseColor.rgb *= 0.62 + 0.6 * g1.r;
    mWet = 0.9 * g1.a;
} else if (vMat > 3.5) mWet = 1.4;`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
    vec3 V = normalize(vViewPosition), Hh = normalize(vec3(0.25, 0.75, 0.62) + V);
    // wet glints, and a rim of the hall's light along his edges so he stands out of the dark
    float sp = pow(max(0.0, dot(normal, Hh)), 38.0) * mWet;
    float rm = pow(1.0 - clamp(abs(dot(normal, V)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += vec3(0.85, 0.72, 0.66) * sp * 0.55 + uRim * rm * 0.2 * (1.0 - vGlow);
}
totalEmissiveRadiance += diffuseColor.rgb * (0.025 + vGlow * (1.9 + 0.35 * sin(uNow * 9.0) * sin(uNow * 3.7)));
{
    // lit from below by the lava's glow, the moon cold on his back and horns: his shape shows head on and from over his shoulders
    float nu = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), nd = max(0.0, 0.25 - nu * 0.85), nt = max(0.0, nu);
    totalEmissiveRadiance += (diffuseColor.rgb * 0.75 + vec3(0.01, 0.006, 0.009)) * (vec3(1.0, 0.4, 0.16) * nd * nd * 0.75 + vec3(0.34, 0.42, 0.7) * nt * nt * 0.5) * (1.0 - vGlow);
}
if (vMat > 3.5) totalEmissiveRadiance += vec3(0.07, 0.09, 0.08);
diffuseColor.rgb *= 1.0 - vGlow * 0.7;`);
    };
    m.customProgramCacheKey = () => 'frk-clackjaw' + (low ? '-l' : '');
    // (only what's right at the lens dissolves: the chase camera looks down over his shoulders and must see him)
    nearFade(m, 'frk-clackjaw-f' + (low ? '-l' : ''), 3, 6.5);
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = !low; mesh.matrixAutoUpdate = false; mesh.visible = false;
    mesh.scale.setScalar(SC);
    group.add(mesh);
    // the halos round his eyes, riding his head
    const halos = buildHalos(U, L, SC);
    group.add(halos);
    // a soft shadow under him (he runs on keys that take no shadows)
    let blob = null;
    if (!low) {
        const bg = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        blob = new T.Mesh(bg, new T.ShaderMaterial({
            vertexShader: 'varying vec2 vP; void main() { vP = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: 'varying vec2 vP; void main() { float r = length(vP); if (r > 1.0) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - smoothstep(0.2, 1.0, r)) * 0.62); }',
            transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
        }));
        blob.scale.set(10 * SC, 1, 13 * SC); blob.frustumCulled = false; blob.matrixAutoUpdate = false; blob.visible = false; blob.renderOrder = 2;
        blob.raycast = () => {};
        group.add(blob);
    }
    const dust = new T.Color(Wd.floor ?? 0xe8e6de).lerp(new T.Color(0xffffff), 0.3).getHex(), tv = new T.Vector3();
    let burstAt = -1, puffAt = 0, warm = false;
    const show = (on) => { mesh.visible = on; halos.visible = on; if (blob) blob.visible = on; };
    const S = {
        mesh, blob,
        // on: shown or not; x, y, z: his reach on the floor; ry: facing (0 north); t: seconds (his clock); mode: 'burst' | 'run' | 'bite'
        set(on, x, y, z, ry, t, mode) {
            if (!on) { if (!warm) show(false); burstAt = -1; return; }
            show(true);
            if (mode === 'burst' && (burstAt < 0 || t < burstAt)) { burstAt = t; puffAt = 0; }
            if (mode !== 'burst') burstAt = -1;
            const bk = mode === 'burst' ? Math.min(1, (t - burstAt) / 0.8) : 1, rise = (1 - bk) * (1 - bk);
            const bite = mode === 'bite' ? 1 : 0;
            U.uPhase.value = t * (mode === 'burst' ? 6 : 10.5);
            U.uBob.value = Math.abs(Math.sin(t * 10.5)) * 0.38 * bk - rise * 15;
            U.uStrike.value += (bite - U.uStrike.value) * 0.25;
            // he comes up standing tall, roaring, and hunches over as he sets off
            U.uRear.value += ((mode === 'burst' ? 1 : 0) - U.uRear.value) * (mode === 'burst' ? 0.3 : 0.14);
            U.uRoar.value += ((mode === 'burst' ? 1 : 0) - U.uRoar.value) * (mode === 'burst' ? 0.3 : 0.12);
            // the jaw: wide in the roar, snapping shut and open at you when he bites, otherwise hanging open and clacking with every footfall
            const run = 0.22 + 0.14 * Math.max(0, Math.sin(U.uPhase.value * 2)), snap = 0.05 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 24), 3);
            U.uJaw.value = (mode === 'burst' ? 0.75 + 0.05 * Math.sin(t * 40) : mode === 'bite' ? snap : run);
            const lunge = U.uStrike.value * 1.4, s = Math.sin(ry), c = Math.cos(ry);
            mesh.position.set(x - s * lunge, y, z - c * lunge);
            mesh.rotation.set(-0.3 * rise, ry, 0, 'YXZ');
            mesh.updateMatrix(); mesh.updateMatrixWorld();
            halos.matrix.copy(mesh.matrix); halos.matrixWorldNeedsUpdate = true;
            if (blob) { blob.position.set(x + s * 4.5, y + 0.12, z + c * 4.5); blob.rotation.set(0, ry, 0); blob.updateMatrix(); blob.updateMatrixWorld(); }
            // dust: a cloud as he breaks out of his vent, puffs from his feet as he runs
            if (mode === 'burst' && t - puffAt > 0.12 && bk < 1) { puffAt = t; for (let i = 0; i < (low ? 2 : 4); i++) { tv.set(x + (Math.random() - 0.5) * 7 * c, y + 0.5, z + 5 + (Math.random() - 0.5) * 7); FX.dust(tv, low ? 2 : 3, 2.2, dust); } }
            else if (!low && mode !== 'burst' && t - puffAt > 0.2) { puffAt = t; tv.set(x + (Math.random() - 0.5) * 5 * c, y + 0.3, z + 5 + Math.random() * 3); FX.dust(tv, 1, 1.2, dust); }
        },
        warm(on) { warm = !!on; show(warm); if (on) { mesh.position.set(0, -50, 0); mesh.updateMatrix(); mesh.updateMatrixWorld(); halos.matrix.copy(mesh.matrix); halos.matrixWorldNeedsUpdate = true; } },
        dispose() { group.remove(mesh); g.dispose(); m.dispose(); group.remove(halos); halos.geometry.dispose(); halos.material.dispose(); if (blob) { group.remove(blob); blob.geometry.dispose(); blob.material.dispose(); } },
    };
    return S;
}
// a soft glow round each eye: a quad at the eye, moved as the head moves, turned to the camera
function buildHalos(U, L, SC) {
    const F = headFrame(POSE[0]), pos = [], q = [], idx = [];
    EYE_AT.forEach(([u, v, w], e) => {
        const at = F.H(u, v, w);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...at); q.push(a, b); }
        const o = e * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new T.Float32BufferAttribute(q, 2)); g.setIndex(idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 8, 3), 14);
    const u = T.UniformsUtils.merge([T.UniformsLib.fog, { uC: { value: new T.Color(L.eye) } }]);
    Object.assign(u, U); u.uNow = CU.uNow;
    const m = new T.ShaderMaterial({
        uniforms: u, fog: true,
        vertexShader: `attribute vec2 aQ; ${MOVE_PARS} varying vec2 vQ;
            #include <fog_pars_vertex>
            void main() {
                vec3 p = position, n = vec3(0.0, 0.0, -1.0);
                ${HEAD_GLSL('p', 'n', v3s(P0.neck1))}
                ${UPPER_GLSL('p', 'n')}
                p.y += uBob;
                vQ = aQ;
                vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
                float s = ${(1.0 * SC).toFixed(3)} * (1.0 + 0.25 * uRoar + 0.15 * uStrike);
                mvPosition.xy += aQ * vec2(0.74, 0.55) * s;
                mvPosition.z += 0.55 * ${SC.toFixed(3)};
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform vec3 uC; uniform float uNow; varying vec2 vQ;
            #include <fog_pars_fragment>
            void main() {
                float r = length(vQ);
                if (r > 1.0) discard;
                float a = pow(1.0 - r, 2.8) * (0.62 + 0.09 * sin(uNow * 9.0) * sin(uNow * 3.7));
                a += pow(max(0.0, 1.0 - length(vQ * vec2(0.55, 2.6))), 3.0) * 0.35;
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                gl_FragColor = vec4(0.0);
                #include <fog_fragment>
                gl_FragColor = vec4(uC * a, 1.0);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    });
    m.customProgramCacheKey = () => 'frk-clack-eyes';
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.renderOrder = 4;
    mesh.raycast = () => {};
    return mesh;
}
