// The Maw and the Lava Gate, built (shared/stages.js MAW, GATE): geometry and the gate's counting sign. stagefx.js drives them.
//   mawGeos(Wd, low)  { top, bot }: the two jaws of a Maw, each its own geometry (the upper one's teeth tips are at y 0, the lower one's too:
//                     stagefx lifts them by mawOpen). Mottled flesh, wrinkled and veined; wet gums creeping up round rows of big, crooked,
//                     stained keycap teeth with long fangs among them; a furrowed tongue; strings of spit; on the upper jaw's face two
//                     burning eyes sunk in their sockets, a glow round them
//   gateGeo(Wd, low)  the iron portcullis (its bottom at y 0, MAW.h.. GATE.h tall), rusted, chains, skulls: stagefx lifts it by gateLift
//   gateFrameGeo(Wd, low)  the frame it slides up into: a lintel into the ceiling, iron-bound side guides, the sign's backing
//   gateSign(low)     { mesh geometry, texture, draw(text, go) }: the counting sign (a canvas redrawn only when its words change)
import { T, texFrom } from './engine.js';
import { Kit, merge } from './geo.js';
import { W as WORLD, ROOM } from '../../shared/world.js';
import { MAW, GATE } from '../../shared/stages.js';

const mixC = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k).getHex();
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
// smooth value noise, 2D
const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.1, y * 4.3 + 7.7) * 0.15;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sm = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const add = (a, b, k) => [a[0] + b[0] * (k ?? 1), a[1] + b[1] * (k ?? 1), a[2] + b[2] * (k ?? 1)];

// ----- smooth organic shapes into the props' vertex layout (position, normal, color, uv, aGlow) -----
class Flesh {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.glow = []; this.tc = new T.Color(); }
    v(p, n, c, g) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.tc.set(c); this.col.push(this.tc.r, this.tc.g, this.tc.b); this.glow.push(g || 0); }
    // a surface P(u, v) over u, v in 0..1, nu x nv cells, facing out the way want (a function of the point -> direction), coloured by
    // col(u, v, p) -> [colour, glow]
    surface(P, nu, nv, want, col) {
        const pts = [], row = nu + 1;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(P(i / nu, j / nv));
        const nrm = pts.map((p, k) => {
            const i = k % row, j = Math.floor(k / row);
            const du = sub(pts[j * row + Math.min(nu, i + 1)], pts[j * row + Math.max(0, i - 1)]), dv = sub(pts[Math.min(nv, j + 1) * row + i], pts[Math.max(0, j - 1) * row + i]);
            const cr = cross(du, dv), w = want(p);
            // (a pole: the way it should face)
            if (Math.hypot(cr[0], cr[1], cr[2]) < 1e-7) return norm(w);
            let n = norm(cr);
            if (n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0) n = [-n[0], -n[1], -n[2]];
            return n;
        });
        const cols = pts.map((p, k) => col((k % row) / nu, Math.floor(k / row) / nv, p));
        const tri = (a, b, c) => {
            const e1 = sub(pts[b], pts[a]), e2 = sub(pts[c], pts[a]), fn = cross(e1, e2), n = nrm[a];
            const order = fn[0] * n[0] + fn[1] * n[1] + fn[2] * n[2] < 0 ? [a, c, b] : [a, b, c];
            for (const q of order) this.v(pts[q], nrm[q], cols[q][0], cols[q][1]);
        };
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i, b = a + 1, c = a + row + 1, d = a + row; tri(a, b, c); tri(a, c, d); }
    }
    // a tube along pts with radii, sides round; col(f, side angle) -> [colour, glow]
    tube(pts, rad, sides, col) {
        const rings = [];
        let px = null;
        for (let k = 0; k < pts.length; k++) {
            const t = norm(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
            let ex = norm(cross(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t));
            if (px) { const d = px[0] * t[0] + px[1] * t[1] + px[2] * t[2]; ex = norm(add(px, t, -d)); }
            px = ex;
            const ey = norm(cross(t, ex)), ring = [];
            for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2, d = add(add([0, 0, 0], ex, Math.cos(a)), ey, Math.sin(a)); ring.push([add(pts[k], d, rad[k]), d, col(k / (pts.length - 1), a)]); }
            rings.push(ring);
        }
        for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < sides; i++) {
            const a = rings[k][i], b = rings[k][i + 1], c = rings[k + 1][i + 1], d = rings[k + 1][i];
            const fn = cross(sub(b[0], a[0]), sub(c[0], a[0])), flip = fn[0] * a[1][0] + fn[1] * a[1][1] + fn[2] * a[1][2] < 0;
            for (const q of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) this.v(q[0], q[1], q[2][0], q[2][1]);
        }
    }
    ellipsoid(C, rx, ry, rz, nu, nv, col) {
        this.surface((u, v) => { const th = v * Math.PI, ph = u * Math.PI * 2, s = Math.sin(th); return [C[0] + Math.cos(ph) * s * rx, C[1] - Math.cos(th) * ry, C[2] + Math.sin(ph) * s * rz]; }, nu, nv, (p) => sub(p, C), (u, v, p) => col((p[0] - C[0]) / rx, (p[1] - C[1]) / ry, (p[2] - C[2]) / rz));
    }
    // a big crooked tooth: eight-sided and rounded by its normals, from its root (w x d at base) along dir (+1 up, -1 down) len long,
    // narrowing and leaning (lx, lz) to a worn tip (pointed: a fang), brown at the root, stained in streaks, mottled
    tooth(x, base, z, w, d, len, dir, top, lx, lz, root, ivory, tip, pointed) {
        const rings = pointed ? [[0, 1.0], [0.16, 0.95], [0.38, 0.8], [0.62, 0.55], [0.8, 0.36], [0.93, 0.16]] : [[0, 1.0], [0.16, 0.98], [0.38, 0.93], [0.6, top + 0.12], [0.8, top + 0.04], [0.95, top - 0.16]];
        const shadeOf = [root, mixC(root, ivory, 0.3), mixC(ivory, root, 0.38), mixC(ivory, root, 0.1), ivory, mixC(ivory, tip, 0.6)];
        // (a crack down one side)
        const crack = Math.floor(hash(x * 2.3, z * 4.1) * 8);
        const R = rings.map(([f, s], r) => {
            const y = base + dir * len * f, cx = x + lx * f * f, cz = z + lz * f * f, a = w / 2 * s, b = d / 2 * s, c = 0.36;
            return [[-(1 - c), -1], [1 - c, -1], [1, -(1 - c)], [1, 1 - c], [1 - c, 1], [-(1 - c), 1], [-1, 1 - c], [-1, -(1 - c)]].map(([u, v], i) => {
                // (a streak down this side, blotches here and there; the biting end broken and jagged)
                const st = clamp01((hash(x * 3.1 + i * 7.7, z * 1.9 + 4) - 0.45) * 2.4) * (1 - f * 0.45), bl = clamp01((hash(x * 5.3 + r * 3.3, z + i * 1.7) - 0.56) * 2.4);
                const jag = r >= rings.length - 2 && !pointed ? (hash(x * 6.7 + i * 2.9, z + r * 5.3) - 0.5) * len * 0.15 : 0;
                let col = mixC(mixC(shadeOf[r], 0x2c1804, st * 0.8), 0x180c04, bl * 0.65);
                if (i === crack && r > 0) col = mixC(col, 0x120802, 0.6);
                return { p: [cx + u * a, y + dir * jag, cz + v * b], n: norm([u / (a || 1), 0.16 * dir, v / (b || 1)]), c: col };
            });
        });
        for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < 8; i++) {
            const j = (i + 1) % 8, A = R[r][i], B = R[r][j], C = R[r + 1][j], D = R[r + 1][i];
            const fn = cross(sub(B.p, A.p), sub(C.p, A.p)), flip = fn[0] * A.n[0] + fn[1] * A.n[1] + fn[2] * A.n[2] < 0, face = norm(flip ? [-fn[0], -fn[1], -fn[2]] : fn);
            for (const q of flip ? [A, C, B, A, D, C] : [A, B, C, A, C, D]) this.v(q.p, norm(add(q.n, face)), q.c, 0);
        }
        const last = R[R.length - 1], tipP = { p: [x + lx, base + dir * len, z + lz], n: [0, dir, 0], c: tip };
        for (let i = 0; i < 8; i++) { const A = last[i], B = last[(i + 1) % 8], fn = cross(sub(B.p, A.p), sub(tipP.p, A.p)), flip = fn[1] * dir < 0; for (const q of flip ? [A, tipP, B] : [A, B, tipP]) this.v(q.p, q.n, q.c, 0); }
    }
    geometry() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(this.pos.length / 3 * 2), 2));
        g.setAttribute('aGlow', new T.Float32BufferAttribute(this.glow, 1));
        g.computeBoundingSphere();
        return g;
    }
}

const IVORY = 0x8c7650, DARK = 0x0a030c;

export function mawGeos(Wd, low) {
    const HWm = WORLD.halfW + 1.4, D = MAW.d, tl = 5.2;
    const gum = mixC(0x4a0a1c, Wd.sea || 0x8a5ad8, 0.06), gumDk = mixC(gum, 0x000000, 0.62), gumLt = mixC(gum, 0xff8a8a, 0.32);
    const flesh = mixC(0x2c0814, Wd.sea || 0x8a5ad8, 0.07), fleshDk = mixC(flesh, 0x000000, 0.65), fleshLt = mixC(flesh, 0xff5a5a, 0.2), vein = 0x8a1018, tongueC = 0x6c1226;
    const nx = low ? 8 : 9, pitch = HWm * 2 / nx, tw = pitch * 0.82, rowsT = [-6, -2, 2, 6], rowsB = [-4, 0, 4];
    const toothSet = [];     // [x, z] of every tooth's root: the gum creeps up round them
    const toothColours = (i, j) => { const h = hash(i * 3.7 + 1, j * 5.1 + 2); const iv = h < 0.16 ? 0x6a5636 : h < 0.42 ? 0x8e7a56 : IVORY; return [mixC(0x2a1606, iv, 0.15), iv, mixC(iv, 0xf0e4c4, 0.3)]; };
    const row = (F, z, j, off, base, dir, len0) => {
        for (let i = 0; i < nx; i++) {
            const x = -HWm + pitch * (i + 0.5 + off);
            if (x > HWm - tw / 2 || x < -HWm + tw / 2) continue;
            const h = hash(i + 1.7, j + 9.3), h2 = hash(i + 4.1, j + 2.9), h3 = hash(i + 7.7, j + 5.5);
            const fang = (dir < 0 ? j === 3 : j === 2) && (i === 1 || i === nx - 2);
            const w = tw * (0.78 + 0.26 * h) * (fang ? 0.72 : 1), d = 3.1 * (0.8 + 0.2 * h2) * (fang ? 0.8 : 1), len = len0 * (fang ? 1.12 : 0.78 + 0.2 * h3);
            const [root, iv, tip] = toothColours(i, j + (dir > 0 ? 7 : 0));
            const bx = x + (h2 - 0.5) * 0.5, bz = z + (h - 0.5) * 0.4;
            F.tooth(bx, base, bz, w, d, len, dir, 0.7 + 0.15 * h, (h3 - 0.5) * 0.9, (h2 - 0.5) * 0.7, root, iv, tip, fang);
            toothSet.push([bx, bz, w, d]);
        }
    };
    // how close a point of a gum is to a tooth's root (0 far .. 1 against it)
    const near = (x, z, set) => { let m = 0; for (const [tx, tz, w, d] of set) { const dx = (x - tx) / (w * 0.62), dz = (z - tz) / (d * 0.62), q = dx * dx + dz * dz; if (q < 3) m = Math.max(m, Math.exp(-q * 1.2)); } return m; };
    // a gum: from x -HWm to HWm, z -D/2..D/2 at height y, facing dir (+1 up, -1 down), creeping along the teeth
    const gumSheet = (F, y, dir, set) => F.surface((u, v) => {
        const x = -HWm + u * HWm * 2, z = -D / 2 + v * D, k = near(x, z, set);
        return [x, y + dir * (k * 0.65 + (fbm(x * 0.5, z * 0.5) - 0.5) * 0.35), z];
    }, low ? 24 : 40, low ? 8 : 12, () => [0, dir, 0], (u, v, p) => {
        const k = near(p[0], p[2], set), n = fbm(p[0] * 0.7 + 3, p[2] * 0.7);
        let c = mixC(gumDk, gum, clamp01(k * 1.3 + (n - 0.4)));
        if (k > 0.55 && n > 0.55) c = mixC(c, gumLt, (n - 0.55) * 1.6);
        return [c, 0];
    });
    // a lip: a thick wet roll along x at (y, z)
    const lip = (F, y, z, r, front) => {
        const m = low ? 20 : 44, pts = [], rad = [];
        for (let k = 0; k <= m; k++) { const x = -HWm - 0.2 + (HWm * 2 + 0.4) * k / m, w = fbm(x * 0.35, y); pts.push([x, y + (w - 0.5) * 0.9 + Math.sin(x * 0.9) * 0.18, z + (fbm(x * 0.2, 7) - 0.5) * 0.6]); rad.push(r * (0.82 + 0.4 * w)); }
        F.tube(pts, rad, low ? 6 : 10, (f, a) => { const s = Math.sin(a), shine = Math.max(0, Math.cos(a - (front ? 0.9 : 2.2))); return [mixC(mixC(gum, gumDk, clamp01(-s)), gumLt, Math.pow(shine, 6) * 0.65 + (fbm(f * 60, a * 3) - 0.5) * 0.2), 0]; });
    };
    // a face of flesh: from x -HWm..HWm and y y0..y1 at depth z (facing s: +1 south, -1 north): muscle in bands, wrinkles, veins; the
    // eyes' sockets and their glow when given
    const face = (F, y0, y1, z, s, nu, nv, eyes) => F.surface((u, v) => {
        const x = -HWm + u * HWm * 2, y = y0 + v * (y1 - y0);
        let bulge = (fbm(x * 0.22 + 1.3, y * 0.35) - 0.5) * 1.3 + Math.sin(y * 1.55 + fbm(x * 0.18, y * 0.2) * 4.0) * 0.32;
        bulge *= sm(0, 0.12, v);
        if (eyes) for (const [ex, ey] of eyes) { const dx = (x - ex) / 5.2, dy = (y - ey) / 3.6, q = dx * dx + dy * dy; if (q < 1.6) bulge += -0.9 * Math.exp(-q * 2.2) + 0.75 * Math.exp(-Math.pow(Math.sqrt(q) - 1.0, 2) * 14); }
        return [x, y, z + s * bulge];
    }, nu, nv, () => [0, 0, s], (u, v, p) => {
        const x = p[0], y = p[1], depth = (p[2] - z) * s;
        let c = mixC(fleshDk, flesh, clamp01(0.45 + depth * 1.1 + (fbm(x * 0.9, y * 1.1) - 0.5) * 1.8));
        if (fbm(x * 2.3 + 7, y * 2.1 + 3) > 0.66) c = mixC(c, 0x000000, 0.35);
        c = mixC(c, fleshLt, clamp01((depth - 0.35) * 0.9));
        const vn = Math.abs(fbm(x * 0.28 + 11, y * 0.16 + 3) - 0.5);
        let glow = 0;
        if (vn < 0.022) { c = mixC(c, vein, 1 - vn / 0.022); glow = (1 - vn / 0.022) * 0.35; }
        if (v < 0.05) c = mixC(c, gum, 1 - v / 0.05);
        if (eyes) for (const [ex, ey] of eyes) {
            const dx = (x - ex) / 5.4, dy = (y - ey) / 3.8, q = Math.sqrt(dx * dx + dy * dy);
            if (q < 1.25) { c = mixC(c, DARK, sm(1.2, 0.55, q) * 0.8); const g = Math.pow(clamp01(1.25 - q), 2.0) * 0.75; if (g > 0.02) { c = mixC(c, 0xff9a1a, g * 0.9); glow = Math.max(glow, g * 0.7); } }
        }
        return [c, glow];
    });

    // ----- the upper jaw: its teeth tips at y 0, the teeth rising into the gum, the gum, his face above up past the ceiling -----
    const top = new Flesh(), yG = tl + 0.2;
    const setT = [];
    toothSet.length = 0;
    const offT = [0, 0.5, 0.25, 0.75];
    rowsT.forEach((z, j) => row(top, z, j, offT[j] - 0.25, yG + 0.25, -1, tl + 0.2));
    setT.push(...toothSet);
    gumSheet(top, yG + 0.2, -1, setT);
    lip(top, yG + 1.15, D / 2 - 0.15, 1.25, true);
    lip(top, yG + 1.15, -D / 2 + 0.15, 0.95, false);
    const yb = yG + 2.1, hb = ROOM.h + 6, ey = yb + 6.0, eyeX = 8.6, eyes = [[-eyeX, ey], [eyeX, ey]];
    face(top, yb, yb + hb, D / 2, 1, low ? 30 : 52, low ? 16 : 28, eyes);
    face(top, yb, yb + hb, -D / 2, -1, low ? 14 : 22, low ? 8 : 10, null);
    // the eyes: bulging, a slit of black down each, heavy folds of flesh above and below
    for (const s of [-1, 1]) {
        const ex = s * eyeX, ez = D / 2 + 0.05;
        top.ellipsoid([ex, ey, ez], 2.55, 1.75, 1.15, low ? 14 : 22, low ? 8 : 12, (lx, ly, lz) => {
            const slit = Math.abs(lx + (ly * ly) * 0.0) < 0.12 * (1 - ly * ly) && lz > 0.2;
            if (slit) return [0x140200, 0];
            const r = Math.hypot(lx, ly);
            return [r < 0.45 ? mixC(0xffe060, 0xff7a10, r / 0.45) : mixC(0xff7a10, 0xb81a06, clamp01((r - 0.45) / 0.55)), 0.95 - 0.35 * r];
        });
        const lidPts = (dy, sag) => { const p = []; for (let k = 0; k <= 10; k++) { const f = k / 10, x = ex - 3.5 + 7 * f; p.push([x, ey + dy + Math.sin(f * Math.PI) * sag - s * (f - 0.5) * 1.4, ez + 0.45 + Math.sin(f * Math.PI) * 0.7]); } return p; };
        top.tube(lidPts(1.45, 1.05), [0.4, 0.55, 0.68, 0.76, 0.8, 0.8, 0.76, 0.68, 0.55, 0.45, 0.3], low ? 6 : 9, (f, a) => [mixC(fleshDk, flesh, 0.5 + 0.5 * Math.sin(a)), 0]);
        top.tube(lidPts(-1.35, -0.7), [0.25, 0.34, 0.42, 0.48, 0.5, 0.5, 0.48, 0.42, 0.34, 0.28, 0.2], low ? 5 : 8, (f, a) => [mixC(fleshDk, gum, 0.4 + 0.3 * Math.sin(a)), 0]);
    }
    // strings of spit hanging from the gum between the rows, a drop on each end swaying
    for (let i = 0; i < (low ? 4 : 9); i++) {
        const x = -HWm + 3 + hash(i, 21) * (HWm * 2 - 6), z = [-4, 0, 4][i % 3], L = 3.2 + hash(i, 33) * 5.2, pts = [], rad = [];
        for (let k = 0; k <= 5; k++) { const f = k / 5; pts.push([x + Math.sin(f * 3 + i) * 0.18, yG - L * f, z + Math.cos(f * 2 + i) * 0.1]); rad.push(0.16 * (1 - f) * (1 - f) + 0.028 + (k === 0 ? 0.12 : 0)); }
        top.tube(pts, rad, 4, () => [0xcfe4d4, 0.55]);
        top.ellipsoid([pts[5][0], pts[5][1] - 0.28, pts[5][2]], 0.22, 0.34, 0.22, 6, 4, () => [0xe4f4ea, 2]);
    }
    // ----- the lower jaw: teeth tips at y 0 and the teeth below them, the gum, the tongue, the flesh down under the floor -----
    const bot = new Flesh(), yL = -tl;
    toothSet.length = 0;
    const offB = [0.3, 0.8, 0.55];
    rowsB.forEach((z, j) => row(bot, z, j, offB[j] - 0.5, yL - 0.25, 1, tl + 0.5));
    const setB = toothSet.slice();
    gumSheet(bot, yL - 0.2, 1, setB);
    lip(bot, yL - 1.15, D / 2 - 0.15, 1.2, true);
    lip(bot, yL - 1.15, -D / 2 + 0.15, 0.9, false);
    face(bot, yL - 16, yL - 2.1, D / 2, 1, low ? 24 : 40, low ? 6 : 10, null);
    face(bot, yL - 16, yL - 2.1, -D / 2, -1, low ? 12 : 20, low ? 4 : 6, null);
    // the tongue: a thick furrowed slab down the middle, hanging out over the front lip
    bot.surface((u, v) => {
        const x = (u - 0.5) * 9.4, z = -D / 2 + 0.6 + v * (D + 1.6), edge = Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.5) * 2, 2))), tipK = sm(0.82, 1.0, v);
        const y = yL - 0.5 + edge * (1.55 + (fbm(x * 0.8, z * 0.8) - 0.5) * 0.4) - Math.exp(-x * x * 5) * 0.45 - tipK * tipK * 2.6;
        return [x * (1 - 0.45 * tipK), y, z + tipK * 0.4];
    }, low ? 10 : 18, low ? 12 : 22, () => [0, 1, 0.1], (u, v, p) => {
        const n = fbm(p[0] * 2.2, p[2] * 2.2), side = Math.abs(u - 0.5) * 2;
        let c = mixC(tongueC, gumDk, clamp01(side * 0.8 + Math.exp(-p[0] * p[0] * 5) * 0.6));
        if (n > 0.62) c = mixC(c, 0xff8a9a, (n - 0.62) * 1.5);
        if (side < 0.5 && n < 0.35) c = mixC(c, 0xffc0c8, 0.16);
        return [c, 0];
    });
    return { top: top.geometry(), bot: bot.geometry() };
}

// ----- the Lava Gate -----
const IRON = 0x2a2630, IRON_DK = 0x171418, IRON_LT = 0x4a4450, RUST = 0x5a2412;
// iron as it is after years in the heat: rust in patches, bright worn edges here and there
const iron = (c, a, b) => { const h = hash(a, b); return h < 0.22 ? mixC(c, RUST, 0.45 + h) : h > 0.86 ? mixC(c, 0x8a8290, 0.3) : mixC(c, 0x000000, (h - 0.5) * 0.25); };
export function gateGeo(Wd, low) {
    const k = new Kit({ glow: true }), HW = WORLD.halfW - 0.4, H = GATE.h, nb = 21, step = HW * 2 / (nb - 1);
    void Wd;
    // the bars: square iron, each ending below in a spike (rusted hot at the point)
    for (let i = 0; i < nb; i++) {
        const x = -HW + i * step, y0 = 2.0, y1 = H + 0.6, a = 0.42;
        const segs = low ? 3 : 6;
        for (let s = 0; s < segs; s++) k.box(x, y0 + (y1 - y0) * (s + 0.5) / segs, 0, 0.84, (y1 - y0) / segs + 0.02, 0.84, iron(s < 2 ? mixC(IRON, RUST, 0.35) : IRON, i, s));
        const P = [x, 0, 0], A = [[x - a, y0, -a], [x + a, y0, -a], [x + a, y0, a], [x - a, y0, a]];
        k.faceTo(A[0], A[1], P, P, [0, -0.5, -1], RUST); k.faceTo(A[1], A[2], P, P, [1, -0.5, 0], mixC(RUST, 0x000000, 0.25));
        k.faceTo(A[2], A[3], P, P, [0, -0.5, 1], RUST); k.faceTo(A[3], A[0], P, P, [-1, -0.5, 0], mixC(RUST, 0x000000, 0.25));
        // (a hot red glint at the point)
        k.box(x, 0.3, 0, 0.3, 0.5, 0.3, 0xff5a1a, { glow: 1 });
    }
    // the cross rails, the heavy beam along the top, studs along them
    const rails = low ? [3.4, 9.2, 14.4] : [3.4, 7.2, 11.0, 14.6];
    for (const y of rails) {
        const parts = low ? 5 : 11;
        for (let p = 0; p < parts; p++) k.box(-HW - 0.4 + (HW * 2 + 0.8) * (p + 0.5) / parts, y, 0, (HW * 2 + 0.8) / parts + 0.01, 0.95, 1.5, iron(IRON_DK, p, y));
        for (let i = 0; i < nb; i++) for (const sz of [-1, 1]) k.box(-HW + i * step, y, sz * 0.8, 0.42, 0.42, 0.18, iron(IRON_LT, i, y));
    }
    k.box(0, H + 0.2, 0, HW * 2 + 1.6, 1.6, 2.2, IRON_DK);
    // chains hanging in front and behind from the rails, a hook on each end; skulls on the beam
    const links = (x, y0, n, sz) => { for (let i = 0; i < n; i++) { const y = y0 - i * 1.0; if (i % 2) k.box(x, y, sz * 1.4, 0.2, 1.2, 0.75, IRON_LT); else k.box(x, y, sz * 1.4, 0.75, 1.2, 0.2, IRON_LT); } k.box(x, y0 - n * 1.0 - 0.2, sz * 1.4, 0.9, 0.5, 0.5, RUST, { rz: 0.5 }); };
    for (const sz of [-1, 1]) {
        for (const x of [-15.5, -7.5, 7.5, 15.5]) links(x, 14.0, low ? 3 : 6, sz);
        for (const x of [-12, 0, 12]) {
            const z = sz * 1.5;
            k.box(x, H - 0.6, z + sz * 0.45, 1.8, 1.6, 1.0, IVORY, { soft: !low });
            k.box(x, H - 1.55, z + sz * 0.25, 1.3, 0.6, 0.7, mixC(IVORY, 0x000000, 0.1));
            for (const e of [-1, 1]) k.box(x + e * 0.45, H - 0.45, z + sz * 0.98, 0.5, 0.55, 0.12, 0x120610);
            k.box(x, H - 0.95, z + sz * 0.98, 0.25, 0.3, 0.1, 0x120610);
        }
    }
    return k.geometry();
}
export function gateFrameGeo(Wd, low) {
    const k = new Kit({ glow: true }), HWm = WORLD.halfW + 1.4, H = GATE.h, stone = mixC(Wd.wall2 || 0x1c1628, 0x000000, 0.2), thick = GATE.t + 2.0, top = ROOM.h + 1.2;
    // the lintel: from just over the gate to over the ceiling, hiding the gate when it's up; iron plates along its foot, studded
    k.box(0, H + (top - H) / 2, 0, HWm * 2, top - H, thick, stone, { tile: 8 });
    k.box(0, H + 0.6, 0, HWm * 2 + 0.4, 1.2, thick + 0.7, IRON_DK);
    k.box(0, H + 1.55, 0, HWm * 2 + 0.2, 0.9, thick + 0.4, IRON);
    const nr = low ? 14 : 28;
    for (let i = 0; i < nr; i++) for (const sz of [-1, 1]) k.box(-HWm + 1 + i * (HWm * 2 - 2) / (nr - 1), H + 0.6, sz * (thick / 2 + 0.38), 0.55, 0.55, 0.3, IRON_LT);
    // (a heat-line along the foot of the lintel: the lava's light on the iron)
    for (const sz of [-1, 1]) k.box(0, H + 0.12, sz * (thick / 2 + 0.2), HWm * 2 - 1, 0.18, 0.12, 0xff5a14, { glow: 1 });
    // the side guides: iron-bound posts the gate slides in, studded
    for (const sx of [-1, 1]) {
        k.box(sx * (WORLD.halfW + 0.7), H / 2, 0, 1.8, H + 0.2, thick, IRON_DK);
        for (let y = 1.4; y < H; y += 2.6) for (const sz of [-1, 1]) k.box(sx * (WORLD.halfW + 0.7), y, sz * (thick / 2 + 0.1), 1.3, 0.5, 0.2, IRON);
        for (let y = 1.4; y < H; y += 2.6) for (const sz of [-1, 1]) k.box(sx * (WORLD.halfW - 0.1), y, sz * (thick / 2 + 0.1), 0.35, 0.35, 0.18, IRON_LT);
    }
    // the sign's backing and its frame, both faces; a horn at each end of the lintel
    for (const sz of [-1, 1]) {
        const z = sz * (thick / 2 + 0.3);
        k.box(0, 26, z, 17.4, 9.0, 0.5, IRON_DK);
        k.box(0, 26, z + sz * 0.2, 17.8, 9.4, 0.2, IRON);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) k.box(sx * 8.5, 26 + sy * 4.3, z + sz * 0.4, 0.55, 0.55, 0.3, IRON_LT);
    }
    for (const sx of [-1, 1]) k.box(sx * (HWm - 1.2), top - 4, 0, 1.6, 8, 1.6, IVORY, { rz: -sx * 0.2 });
    return k.geometry();
}

// ----- the sign: "0:05" counting down (red lamps) while the gate's down, "GO!" (green) while it's up -----
export function gateSign(low) {
    const w = low ? 256 : 512, h = w / 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), tex = texFrom(cv);
    tex.anisotropy = 2;
    let shown = null;
    const SW = 15.2, SH = 7.6;
    const geo = (() => {
        const a = new T.PlaneGeometry(SW, SH).translate(0, 26, (GATE.t + 2.0) / 2 + 0.62);
        const b = new T.PlaneGeometry(SW, SH).rotateY(Math.PI).translate(0, 26, -((GATE.t + 2.0) / 2 + 0.62));
        return merge([a, b]);
    })();
    const S = {
        geo, tex,
        // redraws only when the words change
        draw(text, go) {
            if (shown === text) return;
            shown = text;
            const k = w / 512;
            g.setTransform(k, 0, 0, k, 0, 0);
            const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#1c1822'); bg.addColorStop(1, '#0c0a10');
            g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
            g.strokeStyle = '#4e4858'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 244);
            const col = go ? '#58ff6a' : '#ff3a2a', glow = go ? 'rgba(88,255,106,0.55)' : 'rgba(255,58,42,0.5)';
            // the two lamps either side
            for (const x of [58, 454]) { const rg = g.createRadialGradient(x, 128, 2, x, 128, 44); rg.addColorStop(0, go ? '#d8ffd8' : '#ffd0c0'); rg.addColorStop(0.3, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.beginPath(); g.arc(x, 128, 44, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, 128, 17, 0, 7); g.fill(); g.strokeStyle = '#0c0a10'; g.lineWidth = 5; g.stroke(); }
            g.fillStyle = '#8a8496'; g.font = '700 26px "Fredoka", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
            g.fillText(go ? 'THE GATE IS OPEN' : 'THE GATE OPENS IN', 256, 54);
            g.font = '400 148px "Lilita One", "Arial Black", Impact, sans-serif'; g.textBaseline = 'middle';
            g.shadowColor = glow; g.shadowBlur = 26; g.fillStyle = col; g.fillText(text, 256, 148);
            g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(text, 256, 148);
            tex.needsUpdate = true;
        },
        dispose() { geo.dispose(); tex.dispose(); },
    };
    return S;
}
