// The haunted items floating round everyone: the trinkets bought in Mortis's Items Shop (keys, candles, lanterns, music boxes,
// skulls, bells, ravens, crystal balls, tomes, hourglasses, dolls, masks, coffins, jars, pumpkins, spiders, moons, clocks, eyes, bats,
// ghosts, crowns, lockets, stars). Each shape is a small model built once from primitives (boxes, cylinders, balls, rings, lathes and
// extrusions) into ONE geometry, and every shape is ONE InstancedMesh, drawn only while someone is carrying it: a whole server of
// players costs a handful of draws (one a shape in use, and one more for the halos). Nothing is allocated in a frame.
//
// Every vertex knows what it is made of (its ROLE): the item's main colour, its trim, a fixed colour, a darker or lighter shade of
// those, or GLOW (flames, lantern light, orb, eyes, gems: drawn unlit and a touch bright, no bloom). Parts of a richer item carry a TAG
// and show only on items rich enough (rarer items and later sets get more studs, gems, charms and shards: see richOf); a few parts
// move (a flame flickers, wings flap, a ghost's hem waves, shards circle) in the vertex shader. Legendary and Mythic items also get a
// soft additive halo (a sparkle for the Mythic ones): one more instanced billboard mesh for all of them.
//
// A Team is one player's items: they float round the owner (about 3.8 studs up), trailing behind in a loose arc, bobbing and swaying,
// spinning slowly (the ones with a face swing round to show it).
import { T, scene, selfLit, camera } from './engine.js';
import { CU } from './clock.js';
import { PALS, palById } from '../../shared/config.js';
import { getQuality } from './fx.js';

const PI = Math.PI, TAU = PI * 2;
// ----- roles -----
const C1 = 0, C2 = 1, GL = 2, FX = 3, DK = 4, LT = 5, D2 = 6, HT = 7, FL = 8, GD = 9, L2 = 10, FG = 11;
// what a vertex does (the shader): 1 a flame's flicker, 2 wings flapping, 3 wiggling (a hem, a leg), 4 circling the item's middle
const FLAME = 1, FLAP = 2, WIGGLE = 3, ORBIT = 4;

// ----- a model's builder: primitives written straight into one set of vertex arrays -----
const QQ = new T.Quaternion(), EE = new T.Euler(), V3 = new T.Vector3(), UPV = new T.Vector3(0, 1, 0), M4 = new T.Matrix4();
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// weights for a part's motion, from where each vertex ends up in the model
const wUp = (y0, y1) => (x, y) => clamp01((y - y0) / (y1 - y0));
const wAcross = (x0, x1) => (x) => clamp01((Math.abs(x) - x0) / (x1 - x0));
const wOut = (r0, r1) => (x, y, z) => clamp01((Math.hypot(x, z) - r0) / (r1 - r0));
const wDown = (y0, y1) => (x, y) => clamp01((y0 - y) / (y0 - y1));
class Builder {
    constructor(low) { this.low = low; this.P = []; this.N = []; this.R = []; this.T = []; this.F = []; this.A = []; this.tag = 0; this.tilt = null; }
    // g: a geometry in the part's own space; role; o: at, rot (XYZ euler), sc, tag (the richness it needs), col (a fixed colour), an (motion), w (its weight: a number or a function of x, y, z)
    put(g, role, o) {
        o = o || {};
        const tag = o.tag ?? this.tag;
        if (this.low && tag > 1) { g.dispose(); return this; }
        if (g.index) { const ng = g.toNonIndexed(); g.dispose(); g = ng; }
        if (o.sc) g.scale(o.sc[0], o.sc[1], o.sc[2]);
        if (o.rot) g.applyQuaternion(QQ.setFromEuler(EE.set(o.rot[0] || 0, o.rot[1] || 0, o.rot[2] || 0, 'XYZ')));
        if (o.at) g.translate(o.at[0], o.at[1], o.at[2]);
        const p = g.attributes.position, n = g.attributes.normal, c = p.count, wf = typeof o.w === 'function' ? o.w : null;
        const col = new T.Color(o.col ?? 0xffffff);
        for (let i = 0; i < c; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            this.P.push(x, y, z); this.N.push(n.getX(i), n.getY(i), n.getZ(i));
            this.R.push(role); this.T.push(tag); this.F.push(col.r, col.g, col.b);
            this.A.push(o.an || 0, wf ? wf(x, y, z) : (o.w ?? 1));
        }
        g.dispose();
        return this;
    }
    // detail: segments, fewer on Low
    s(n) { return this.low ? Math.max(5, Math.round(n * 0.6)) : n; }
    box(w, h, d, role, o) { return this.put(new T.BoxGeometry(w, h, d), role, o); }
    cyl(rt, rb, h, role, o) { return this.put(new T.CylinderGeometry(rt, rb, h, (o && o.seg) || this.s(10), 1), role, o); }
    cone(r, h, role, o) { return this.put(new T.ConeGeometry(r, h, (o && o.seg) || this.s(8), 1), role, o); }
    // (a small ball, a spark or an eye, gets fewer sides)
    sph(rx, ry, rz, role, o) { const sm = Math.max(rx, ry, rz) < 0.16; return this.put(new T.SphereGeometry(1, sm ? (this.low ? 5 : 7) : this.s(12), sm ? (this.low ? 4 : 5) : this.s(8)).scale(rx, ry, rz), role, o); }
    // a ring facing front (axis z); rot it to lay it flat
    tor(R, r, role, o) { return this.put(new T.TorusGeometry(R, r, this.s(5), (o && o.seg) || this.s(14)), role, o); }
    lathe(pts, role, o) { return this.put(new T.LatheGeometry(pts.map((q) => new T.Vector2(q[0], q[1])), (o && o.seg) || this.s(12)), role, o); }
    // a flat shape (points [x, y]) of thickness d (centred on z), a little bevel when bev
    ext(pts, d, role, o) {
        const sh = new T.Shape(pts.map((q) => new T.Vector2(q[0], q[1])));
        const bev = o && o.bev;
        const g = new T.ExtrudeGeometry(sh, bev ? { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 4 } : { depth: d, bevelEnabled: false, curveSegments: 4 });
        g.translate(0, 0, -d / 2);
        return this.put(g, role, o);
    }
    // a rod from a to b (r0 thick at a, r1 at b)
    limb(a, bb, r0, r1, role, o) {
        const d = V3.set(bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]), h = d.length();
        const g = new T.CylinderGeometry(r1, r0, h, (o && o.seg) || this.s(6), 1);
        g.translate(0, h / 2, 0).applyQuaternion(QQ.setFromUnitVectors(UPV, d.normalize())).translate(a[0], a[1], a[2]);
        return this.put(g, role, o);
    }
    // n boxes round the y axis (a band): radius r, h high, t thick
    ring(r, h, t, n, role, o) {
        n = this.low ? Math.max(6, n - 3) : n;
        const w = TAU * r / n * 1.06, at = (o && o.at) || [0, 0, 0];
        for (let i = 0; i < n; i++) {
            const a = i / n * TAU;
            this.box(w, h, t, role, { ...o, at: [at[0] + Math.sin(a) * r, at[1], at[2] + Math.cos(a) * r], rot: [0, a, 0] });
        }
        return this;
    }
    geometry() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
        g.setAttribute('aRole', new T.Float32BufferAttribute(this.R, 1));
        g.setAttribute('aTag', new T.Float32BufferAttribute(this.T, 1));
        g.setAttribute('aFix', new T.Float32BufferAttribute(this.F, 3));
        g.setAttribute('aAn', new T.Float32BufferAttribute(this.A, 2));
        return g;
    }
}
// the points of a regular star (n points), outer radius ro, inner ri
const starPts = (n, ro, ri) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + PI / 2, r = i % 2 ? ri : ro; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return o; };
// a heart's outline (the classic curve), width about 2s
const heartPts = (s) => { const o = []; for (let i = 0; i < 28; i++) { const t = i / 28 * TAU, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); o.push([x / 17 * s, y / 17 * s + s * 0.06]); } return o; };
// a crescent: inside the circle (0, 0, R), outside the circle (cx, cy, r)
function crescentPts(R, cx, cy, r) {
    const d = Math.hypot(cx, cy), a = (R * R - r * r + d * d) / (2 * d), h = Math.sqrt(Math.max(0, R * R - a * a)), ux = cx / d, uy = cy / d;
    const P1 = [a * ux - h * uy, a * uy + h * ux], P2 = [a * ux + h * uy, a * uy - h * ux];
    const A1 = Math.atan2(P1[1], P1[0]), A2 = Math.atan2(P2[1], P2[0]), o = [];
    // the outer arc the long way round from P1 to P2 (anticlockwise), then the inner circle back from P2 to P1
    let e = A2; while (e <= A1) e += TAU;
    for (let i = 0; i <= 14; i++) { const t = A1 + (e - A1) * i / 14; o.push([Math.cos(t) * R, Math.sin(t) * R]); }
    const B1 = Math.atan2(P2[1] - cy, P2[0] - cx), B2 = Math.atan2(P1[1] - cy, P1[0] - cx);
    let f = B2; while (f >= B1) f -= TAU;
    for (let i = 1; i < 14; i++) { const t = B1 + (f - B1) * i / 14; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
    return o;
}
// a feathered or webbed wing outline (x outward, mirrored by sx)
const wingPts = (pts, sx) => { const o = pts.map((q) => [q[0] * sx, q[1]]); return sx < 0 ? o.reverse() : o; };

// ----- the shapes -----
// Each is a function(b) building the model about the origin (about 1.8 across), front to +z; sc: its size, face: it swings round to
// show its front (the rest spin), rot: the whole model tipped
const SHAPES = {
    key(b) {
        b.tor(0.3, 0.095, C1, { at: [0, 0.62, 0] });
        b.sph(0.1, 0.1, 0.1, GL, { at: [0, 0.62, 0] });
        b.cyl(0.07, 0.07, 1.25, C1, { at: [0, -0.12, 0] });
        b.cyl(0.13, 0.13, 0.1, C2, { at: [0, 0.2, 0] }); b.cyl(0.11, 0.11, 0.07, C2, { at: [0, 0.0, 0] });
        b.box(0.3, 0.14, 0.09, C1, { at: [0.17, -0.7, 0] }); b.box(0.2, 0.12, 0.09, C1, { at: [0.12, -0.5, 0] });
        b.tag = 1; b.box(0.18, 0.1, 0.09, C1, { at: [0.1, -0.3, 0] }); b.cyl(0.095, 0.095, 0.05, C2, { at: [0, -0.2, 0] });
        b.tag = 2; for (const [x, y] of [[-0.42, 0.62], [0.42, 0.62], [0, 1.04]]) b.tor(0.12, 0.04, C2, { at: [x, y, 0] });
        b.sph(0.07, 0.07, 0.07, GL, { at: [0, 0.2, 0.1] });
        b.tag = 3; b.tor(0.5, 0.025, C2, { at: [0, 0.62, 0] }); b.box(0.24, 0.1, 0.09, C1, { at: [0.14, -0.88, 0] });
        b.tag = 4; b.sph(0.07, 0.07, 0.07, HT, { at: [0.8, 0.3, 0], an: ORBIT, w: 1.3 }); b.sph(0.06, 0.06, 0.06, HT, { at: [-0.8, 0.9, 0], an: ORBIT, w: 1.3 });
    },
    candle(b) {
        b.cyl(0.62, 0.5, 0.1, C2, { at: [0, -0.82, 0] }); b.tor(0.55, 0.05, C2, { at: [0, -0.76, 0], rot: [PI / 2, 0, 0] });
        b.tor(0.26, 0.055, C2, { at: [0.78, -0.7, 0] }); b.cyl(0.07, 0.07, 0.3, C2, { at: [0.5, -0.74, 0], rot: [0, 0, PI / 2] });
        b.cyl(0.25, 0.3, 0.95, C1, { at: [0, -0.28, 0] });
        b.cyl(0.015, 0.015, 0.14, FX, { at: [0, 0.26, 0], col: 0x1a1410 });
        b.sph(0.13, 0.2, 0.13, FL, { at: [0, 0.52, 0], an: FLAME, w: wUp(0.35, 0.8) });
        b.cone(0.1, 0.3, FL, { at: [0, 0.78, 0], an: FLAME, w: wUp(0.35, 0.95) });
        b.sph(0.06, 0.1, 0.06, HT, { at: [0, 0.48, 0.03], an: FLAME, w: 0.5 });
        b.tag = 1; b.cyl(0.05, 0.04, 0.3, C1, { at: [0.2, 0.0, 0.14] }); b.sph(0.07, 0.07, 0.07, C1, { at: [0.2, -0.16, 0.14] });
        b.tag = 2; b.cyl(0.14, 0.16, 0.5, C1, { at: [-0.52, -0.52, 0.1] }); b.sph(0.07, 0.11, 0.07, FL, { at: [-0.52, -0.1, 0.1], an: FLAME, w: wUp(-0.2, 0.0) });
        b.tag = 3; b.cyl(0.12, 0.14, 0.4, C1, { at: [0.36, -0.57, -0.2] }); b.sph(0.065, 0.1, 0.065, FL, { at: [0.36, -0.28, -0.2], an: FLAME, w: wUp(-0.4, -0.15) });
        for (let i = 0; i < 5; i++) b.sph(0.05, 0.05, 0.05, C1, { at: [Math.sin(i * 1.3) * 0.5, -0.75, Math.cos(i * 1.3) * 0.5] });
    },
    lantern(b) {
        b.cyl(0.4, 0.5, 0.16, C1, { at: [0, -0.84, 0] }); b.cyl(0.52, 0.52, 0.04, C2, { at: [0, -0.74, 0] });
        b.cyl(0.31, 0.31, 0.95, GD, { at: [0, -0.2, 0] });
        b.sph(0.1, 0.19, 0.1, HT, { at: [0, -0.35, 0], an: FLAME, w: 0.35 });
        b.cyl(0.07, 0.08, 0.3, FX, { at: [0, -0.5, 0], col: 0xe8dcc0 });
        for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.box(0.07, 1.0, 0.07, C1, { at: [Math.sin(a) * 0.36, -0.2, Math.cos(a) * 0.36] }); }
        b.cone(0.56, 0.42, C1, { at: [0, 0.48, 0] }); b.cyl(0.12, 0.12, 0.12, C1, { at: [0, 0.74, 0] });
        b.tor(0.27, 0.045, C2, { at: [0, 0.98, 0] });
        b.tag = 1; b.tor(0.33, 0.04, C2, { at: [0, -0.2, 0], rot: [PI / 2, 0, 0] });
        b.tag = 2; b.tor(0.1, 0.03, C2, { at: [0, 1.28, 0] }); b.tor(0.1, 0.03, C2, { at: [0, 1.4, 0], rot: [0, PI / 2, 0] });
        b.tag = 3; for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.cone(0.07, 0.24, C2, { at: [Math.sin(a) * 0.5, 0.36, Math.cos(a) * 0.5], rot: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] }); b.sph(0.06, 0.06, 0.06, GL, { at: [Math.sin(a) * 0.36, -0.74, Math.cos(a) * 0.36] }); }
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.55, 0.2, 0], an: ORBIT, w: 1.4 }); b.sph(0.06, 0.06, 0.06, HT, { at: [-0.55, -0.4, 0], an: ORBIT, w: 1.4 });
    },
    box(b) {
        b.box(1.2, 0.56, 0.84, C1, { at: [0, -0.34, 0] });
        b.box(1.3, 0.1, 0.94, C2, { at: [0, -0.66, 0] }); b.box(1.26, 0.08, 0.9, C2, { at: [0, -0.04, 0] });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(0.1, 0.58, 0.1, C2, { at: [sx * 0.6, -0.34, sz * 0.42] }); b.sph(0.07, 0.07, 0.07, C2, { at: [sx * 0.55, -0.76, sz * 0.38] }); }
        // the lid, thrown back
        b.box(1.22, 0.07, 0.84, C1, { at: [0, 0.36, -0.5], rot: [-1.83, 0, 0] });
        b.box(1.06, 0.02, 0.68, GD, { at: [0, 0.36 + 0.26 * 0.05, -0.5 + 0.966 * 0.05], rot: [-1.83, 0, 0] });
        // the comb's lining and the dancer
        b.box(1.0, 0.02, 0.66, D2, { at: [0, 0.0, 0.02] });
        b.cyl(0.04, 0.2, 0.17, LT, { at: [0, 0.1, 0.02] }); b.cyl(0.05, 0.05, 0.22, LT, { at: [0, 0.3, 0.02] }); b.sph(0.07, 0.07, 0.07, LT, { at: [0, 0.46, 0.02] });
        b.limb([0, 0.34, 0.02], [0.17, 0.5, 0.02], 0.025, 0.02, LT); b.limb([0, 0.34, 0.02], [-0.17, 0.5, 0.02], 0.025, 0.02, LT);
        b.cyl(0.02, 0.02, 0.3, C2, { at: [0.76, -0.36, 0], rot: [0, 0, PI / 2] }); b.sph(0.07, 0.07, 0.07, C2, { at: [0.92, -0.36, 0.08] });
        b.tag = 1; b.box(0.16, 0.18, 0.05, C2, { at: [0, -0.34, 0.44] }); b.sph(0.04, 0.05, 0.03, GL, { at: [0, -0.34, 0.47] });
        b.sph(0.06, 0.06, 0.06, GL, { at: [0.0, 0.7, 0.2], an: WIGGLE, w: 0.4 });
        b.tag = 2; for (let i = 0; i < 5; i++) b.sph(0.06, 0.06, 0.06, C2, { at: [-0.4 + i * 0.2, 0.36 + 0.26 * 0.1 + 0.0, -0.5 + 0.966 * 0.1 - 0.0], rot: [0, 0, 0] });
        b.tag = 3; b.box(0.07, 0.07, 0.07, GL, { at: [0.5, 0.8, 0.2], an: ORBIT, w: 1.1 }); b.box(0.07, 0.07, 0.07, GL, { at: [-0.55, 0.5, 0.0], an: ORBIT, w: 1.1 });
        b.tag = 4; b.sph(0.07, 0.07, 0.07, HT, { at: [0.3, 1.0, 0.0], an: ORBIT, w: -1.6 });
    },
    skull(b) {
        b.sph(0.62, 0.56, 0.58, C1, { at: [0, 0.16, 0] });
        b.sph(0.46, 0.38, 0.46, C1, { at: [0, -0.22, 0.14] });
        b.box(0.54, 0.2, 0.44, C1, { at: [0, -0.56, 0.1] });
        b.box(0.52, 0.1, 0.1, FX, { at: [0, -0.44, 0.31], col: 0x120e0e });
        for (let i = 0; i < 6; i++) b.box(0.065, 0.14, 0.06, LT, { at: [-0.19 + i * 0.076, -0.46, 0.32] });
        for (let i = 0; i < 5; i++) b.box(0.065, 0.12, 0.06, LT, { at: [-0.15 + i * 0.076, -0.6, 0.31] });
        for (const sx of [-1, 1]) {
            b.sph(0.17, 0.2, 0.12, FX, { at: [sx * 0.24, 0.08, 0.5], col: 0x0c0808 });
            b.sph(0.08, 0.09, 0.07, GL, { at: [sx * 0.24, 0.06, 0.57] });
        }
        b.box(0.09, 0.13, 0.05, FX, { at: [0, -0.16, 0.56], rot: [0, 0, PI / 4], col: 0x0c0808 });
        b.tag = 1; b.box(0.035, 0.3, 0.03, FX, { at: [0.2, 0.52, 0.34], rot: [0.5, 0, 0.35], col: 0x120e0e }); b.box(0.03, 0.2, 0.03, FX, { at: [0.28, 0.4, 0.4], rot: [0.5, 0, -0.5], col: 0x120e0e });
        b.tag = 2; b.sph(0.07, 0.09, 0.05, GL, { at: [0, 0.42, 0.56] });
        b.tag = 3; for (let i = 0; i < 3; i++) b.cone(0.07, 0.3, C2, { at: [(i - 1) * 0.3, 0.74 - Math.abs(i - 1) * 0.12, 0.0], rot: [0, 0, (1 - i) * 0.3] });
        b.tag = 4; b.sph(0.07, 0.07, 0.07, HT, { at: [0.95, 0.2, 0], an: ORBIT, w: 1.5 }); b.sph(0.07, 0.07, 0.07, HT, { at: [-0.95, 0.1, 0], an: ORBIT, w: 1.5 });
    },
    bell(b) {
        b.lathe([[0.02, 0.8], [0.2, 0.74], [0.3, 0.55], [0.38, 0.2], [0.5, -0.2], [0.64, -0.5], [0.7, -0.56], [0.0, -0.56]], C1);
        b.tor(0.69, 0.07, C2, { at: [0, -0.56, 0], rot: [PI / 2, 0, 0] });
        b.cyl(0.52, 0.52, 0.02, D2, { at: [0, -0.55, 0] });
        b.sph(0.14, 0.14, 0.14, HT, { at: [0, -0.7, 0] });
        b.tor(0.14, 0.04, C2, { at: [0, 0.94, 0] }); b.sph(0.09, 0.09, 0.09, C2, { at: [0, 0.8, 0] });
        b.tor(0.5, 0.03, C2, { at: [0, -0.2, 0], rot: [PI / 2, 0, 0] });
        b.tag = 1;
        for (const sx of [-1, 1]) b.ext(wingPts([[0, 0], [0.25, 0.28], [0.52, 0.34], [0.5, 0.1], [0.4, 0.08], [0.34, -0.1], [0.22, -0.02], [0.12, -0.14]], sx), 0.05, C2, { at: [sx * 0.12, 0.72, 0], an: FLAP, w: wAcross(0.1, 0.6) });
        b.sph(0.08, 0.08, 0.08, GL, { at: [0, 0.2, 0.37] });
        b.tag = 2; b.tor(0.38, 0.035, GL, { at: [0, 0.18, 0], rot: [PI / 2, 0, 0] });
        b.tag = 3; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.sph(0.05, 0.05, 0.05, C2, { at: [Math.sin(a) * 0.52, -0.44, Math.cos(a) * 0.52] }); }
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.9, 0.3, 0], an: ORBIT, w: 1.4 });
    },
    raven(b) {
        b.sph(0.42, 0.38, 0.62, C1, { at: [0, -0.05, -0.02] });
        b.sph(0.3, 0.3, 0.3, C1, { at: [0, 0.34, 0.5] });
        b.cone(0.12, 0.5, C2, { at: [0, 0.3, 0.94], rot: [PI / 2 + 0.12, 0, 0] });
        for (const sx of [-1, 1]) { b.sph(0.055, 0.06, 0.045, GL, { at: [sx * 0.16, 0.42, 0.72] }); b.sph(0.14, 0.12, 0.3, C1, { at: [sx * 0.2, -0.18, -0.02] }); b.cyl(0.03, 0.03, 0.22, D2, { at: [sx * 0.14, -0.5, 0.1] }); }
        b.box(0.46, 0.05, 0.7, C1, { at: [0, -0.16, -0.9], rot: [-0.18, 0, 0] });
        b.box(0.34, 0.05, 0.66, C1, { at: [0.2, -0.16, -0.86], rot: [-0.18, 0.28, 0] }); b.box(0.34, 0.05, 0.66, C1, { at: [-0.2, -0.16, -0.86], rot: [-0.18, -0.28, 0] });
        const W = [[0.1, 0.12], [0.5, 0.32], [0.98, 0.3], [1.28, 0.12], [1.2, 0.04], [1.1, -0.1], [0.98, -0.04], [0.84, -0.26], [0.7, -0.14], [0.56, -0.34], [0.4, -0.16], [0.22, -0.22], [0.1, -0.12]];
        for (const sx of [-1, 1]) {
            b.ext(wingPts(W, sx), 0.06, C1, { at: [sx * 0.1, 0.1, 0], an: FLAP, w: wAcross(0.15, 1.1) });
            b.ext(wingPts([[0.8, -0.2], [1.2, 0.02], [1.2, -0.08], [1.1, -0.24], [0.96, -0.34], [0.82, -0.42]], sx), 0.07, LT, { at: [sx * 0.1, 0.1, 0.0], an: FLAP, w: wAcross(0.15, 1.1) });
        }
        b.tag = 1; b.cone(0.08, 0.3, C1, { at: [0, -0.36, 0.5], rot: [PI * 0.7, 0, 0] });
        b.tag = 2; for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; b.cone(0.05, 0.2, C2, { at: [Math.sin(a) * 0.3, 0.1, 0.34 + Math.cos(a) * 0.2], rot: [-0.9, 0, -a * 0.8] }); }
        b.tag = 3; b.box(0.1, 0.14, 0.04, GL, { at: [0, -0.02, 0.62], rot: [0, 0, PI / 4] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [1.0, 0.5, 0], an: ORBIT, w: 1.2 });
    },
    orb(b) {
        b.sph(0.64, 0.64, 0.64, GD, { at: [0, 0.22, 0] });
        for (let i = 0; i < 3; i++) b.tor(0.645, 0.022, HT, { at: [0, 0.22, 0], rot: [0.5 + i * 0.9, i * 1.1, 0.3 * i], an: ORBIT, w: 0.6 + i * 0.22 });
        b.sph(0.12, 0.07, 0.04, FG, { at: [-0.25, 0.62, 0.42], rot: [-0.7, -0.5, 0], col: 0xffffff });
        b.cyl(0.34, 0.46, 0.2, C2, { at: [0, -0.44, 0] }); b.tor(0.42, 0.07, C2, { at: [0, -0.3, 0], rot: [PI / 2, 0, 0] });
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; b.cone(0.1, 0.4, C2, { at: [Math.sin(a) * 0.45, -0.66, Math.cos(a) * 0.45], rot: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] }); }
        b.tag = 1; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.sph(0.05, 0.05, 0.05, GL, { at: [Math.sin(a) * 0.44, -0.42, Math.cos(a) * 0.44] }); }
        b.tag = 2; for (let i = 0; i < 3; i++) b.box(0.07, 0.07, 0.07, HT, { at: [0.95, 0.2 + i * 0.2, 0], rot: [0.5, 0.5, 0], an: ORBIT, w: 0.9 + i * 0.3 });
        b.tag = 3; b.tor(0.9, 0.018, GL, { at: [0, 0.22, 0], rot: [PI / 2, 0, 0] });
        b.tag = 4; b.sph(0.05, 0.05, 0.05, HT, { at: [0.7, 0.9, 0], an: ORBIT, w: -1.3 });
    },
    tome(b) {
        b.box(0.92, 1.24, 0.06, C1, { at: [0, 0, 0.13] }); b.box(0.92, 1.24, 0.06, C1, { at: [0, 0, -0.13] });
        b.box(0.1, 1.24, 0.32, DK, { at: [-0.47, 0, 0] });
        b.box(0.86, 1.14, 0.2, FX, { at: [0.03, 0, 0], col: 0xefe6cc });
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.box(0.2, 0.2, 0.08, C2, { at: [sx * 0.4, sy * 0.54, 0.14] });
        b.tor(0.2, 0.025, GL, { at: [0.02, 0.1, 0.17] }); b.box(0.17, 0.17, 0.025, GL, { at: [0.02, 0.1, 0.165], rot: [0, 0, PI / 4] });
        b.box(0.1, 0.3, 0.08, C2, { at: [0.46, 0, 0.14] });
        b.tag = 1; b.box(0.7, 0.07, 0.05, C2, { at: [0.0, -0.4, 0.165] }); for (const sx of [-1, 1]) b.box(0.05, 0.9, 0.04, C2, { at: [sx * 0.38, 0, 0.165] });
        b.tag = 2; b.box(0.92, 0.1, 0.07, C2, { at: [0, 0.4, 0.15] }); b.sph(0.07, 0.07, 0.05, GL, { at: [0, 0.4, 0.2] });
        b.tag = 3; for (let i = 0; i < 3; i++) b.box(0.1, 0.1, 0.03, GL, { at: [0.8 + i * 0.1, 0.1 * i, 0], rot: [0, 0, 0.5], an: ORBIT, w: 0.9 + i * 0.25 });
        b.tag = 4; b.sph(0.09, 0.09, 0.09, HT, { at: [-0.9, 0.7, 0], an: ORBIT, w: -1.1 });
    },
    hourglass(b) {
        for (const sy of [-1, 1]) { b.cyl(0.58, 0.58, 0.1, C2, { at: [0, sy * 0.88, 0] }); b.cyl(0.46, 0.46, 0.06, D2, { at: [0, sy * 0.8, 0] }); }
        for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.cyl(0.04, 0.04, 1.7, C2, { at: [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5] }); }
        for (const sy of [-1, 1]) for (const [r, y] of [[0.44, 0.74], [0.38, 0.52], [0.24, 0.3], [0.1, 0.1]]) b.tor(r, 0.022, L2, { at: [0, sy * y, 0], rot: [PI / 2, 0, 0] });
        b.cone(0.32, 0.5, GL, { at: [0, 0.34, 0], rot: [PI, 0, 0] });
        b.cyl(0.018, 0.018, 0.5, HT, { at: [0, -0.1, 0] });
        b.cone(0.4, 0.38, GL, { at: [0, -0.52, 0] }); b.cyl(0.4, 0.4, 0.08, GL, { at: [0, -0.72, 0] });
        b.tag = 1; for (const sy of [-1, 1]) for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.sph(0.07, 0.07, 0.07, C2, { at: [Math.sin(a) * 0.5, sy * 0.95, Math.cos(a) * 0.5] }); }
        b.tag = 2; for (const sy of [-1, 1]) b.tor(0.5, 0.03, C2, { at: [0, sy * 0.95, 0], rot: [PI / 2, 0, 0] });
        b.tag = 3; for (let i = 0; i < 3; i++) b.sph(0.04, 0.04, 0.04, HT, { at: [0.15 + i * 0.05, 0.7, 0], an: ORBIT, w: 1.2 + i * 0.3 });
        b.tag = 4; b.tor(0.8, 0.015, GL, { at: [0, 0, 0], rot: [PI / 2, 0, 0], an: ORBIT, w: 0.5 });
    },
    doll(b) {
        b.sph(0.38, 0.4, 0.36, C1, { at: [0, 0.62, 0] });
        b.sph(0.4, 0.42, 0.36, D2, { at: [0, 0.68, -0.07] });
        for (const sx of [-1, 1]) {
            b.sph(0.16, 0.2, 0.16, D2, { at: [sx * 0.46, 0.5, -0.04] });
            b.sph(0.075, 0.095, 0.05, GL, { at: [sx * 0.15, 0.62, 0.33] });
            b.sph(0.07, 0.045, 0.02, FX, { at: [sx * 0.25, 0.49, 0.33], col: 0xff9aa8 });
            b.box(0.05, 0.1, 0.03, C2, { at: [sx * 0.34, 0.8, 0.12], rot: [0, 0, sx * 0.8] }); b.box(0.05, 0.1, 0.03, C2, { at: [sx * 0.34, 0.8, 0.12], rot: [0, 0, -sx * 0.8] });
            b.limb([sx * 0.2, 0.1, 0.02], [sx * 0.52, -0.02, 0.28], 0.07, 0.06, C1); b.sph(0.07, 0.07, 0.07, C1, { at: [sx * 0.52, -0.02, 0.28] });
            b.cyl(0.07, 0.07, 0.3, C1, { at: [sx * 0.15, -0.95, 0.04] }); b.box(0.14, 0.09, 0.22, C2, { at: [sx * 0.15, -1.12, 0.08] });
        }
        b.box(0.1, 0.04, 0.03, FX, { at: [0, 0.4, 0.34], col: 0xb01a2a });
        b.cyl(0.09, 0.11, 0.12, C1, { at: [0, 0.27, 0] });
        b.cyl(0.18, 0.6, 0.95, C2, { at: [0, -0.28, 0] }); b.tor(0.2, 0.05, C1, { at: [0, 0.22, 0], rot: [PI / 2, 0, 0] });
        b.tor(0.6, 0.04, C1, { at: [0, -0.74, 0], rot: [PI / 2, 0, 0] });
        b.tag = 1; b.tor(0.28, 0.04, C1, { at: [0, 0.0, 0], rot: [PI / 2, 0, 0] }); b.box(0.14, 0.08, 0.05, C2, { at: [0, 0.0, 0.3] });
        b.tag = 2; b.tor(0.55, 0.035, C1, { at: [0, -0.6, 0], rot: [PI / 2, 0, 0] });
        b.tag = 3; b.box(0.015, 0.3, 0.02, FX, { at: [0.08, 0.7, 0.355], rot: [0, 0, 0.4], col: 0x120e0e }); b.sph(0.1, 0.1, 0.05, GL, { at: [0, 0.97, 0.1] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.85, 0.5, 0], an: ORBIT, w: 1.3 });
    },
    mask(b) {
        b.sph(0.78, 0.96, 0.42, C1, { at: [0, 0, 0] });
        b.sph(0.74, 0.92, 0.06, D2, { at: [0, 0, -0.4] });
        for (const sx of [-1, 1]) {
            b.sph(0.2, 0.11, 0.1, FX, { at: [sx * 0.31, 0.16, 0.34], rot: [0, 0, -sx * 0.3], col: 0x0a0612 });
            b.sph(0.13, 0.04, 0.07, GL, { at: [sx * 0.31, 0.16, 0.4], rot: [0, 0, -sx * 0.3] });
            b.box(0.04, 0.34, 0.05, C2, { at: [sx * 0.32, -0.26, 0.37], rot: [0, 0, sx * 0.45] });
        }
        b.box(0.1, 0.5, 0.12, LT, { at: [0, -0.04, 0.4] });
        b.box(0.44, 0.08, 0.08, FX, { at: [0, -0.5, 0.35], col: 0x0a0612 });
        b.box(0.16, 0.16, 0.05, C2, { at: [0, 0.6, 0.38], rot: [0, 0, PI / 4] });
        b.tag = 1; for (const sx of [-1, 1]) b.cone(0.1, 0.5, C2, { at: [sx * 0.5, 0.9, 0.0], rot: [0, 0, -sx * 0.5] });
        for (let i = 0; i < 5; i++) b.box(0.05, 0.09, 0.04, LT, { at: [-0.16 + i * 0.08, -0.5, 0.39] });
        b.tag = 2; b.sph(0.08, 0.1, 0.05, GL, { at: [0, 0.36, 0.41] });
        b.tag = 3; for (const sx of [-1, 1]) b.cone(0.07, 0.34, C2, { at: [sx * 0.7, 0.55, 0.0], rot: [0, 0, -sx * 1.0] });
        b.tag = 4; b.sph(0.07, 0.07, 0.07, HT, { at: [1.0, 0.3, 0], an: ORBIT, w: 1.2 }); b.sph(0.06, 0.06, 0.06, HT, { at: [-0.9, -0.3, 0], an: ORBIT, w: 1.2 });
    },
    coffin(b) {
        const hex = (k) => [[-0.28 * k, 1.0 * k], [0.28 * k, 1.0 * k], [0.5 * k, 0.45 * k], [0.34 * k, -1.0 * k], [-0.34 * k, -1.0 * k], [-0.5 * k, 0.45 * k]];
        b.ext(hex(1), 0.44, C1);
        b.ext(hex(0.9), 0.06, C2, { at: [0, 0, 0.22] }); b.ext(hex(0.82), 0.08, C1, { at: [0, 0, 0.225] });
        b.box(0.1, 0.62, 0.05, C2, { at: [0, 0.12, 0.27] }); b.box(0.36, 0.1, 0.05, C2, { at: [0, 0.3, 0.27] });
        b.sph(0.07, 0.08, 0.04, GL, { at: [0, 0.12, 0.3] });
        for (let i = 0; i < 3; i++) b.box(0.04, 0.22, 0.02, GL, { at: [0.12 + (i % 2) * 0.06, -0.34 - i * 0.2, 0.275], rot: [0, 0, 0.5 - (i % 2) * 1.0] });
        b.tag = 1; for (const sx of [-1, 1]) { b.box(0.05, 0.7, 0.03, GL, { at: [sx * 0.425, 0.0, 0.0], rot: [0, 0, -sx * 0.1] }); }
        b.tag = 2; for (const [x, y] of [[-0.26, 0.9], [0.26, 0.9], [-0.44, 0.45], [0.44, 0.45], [-0.31, -0.9], [0.31, -0.9]]) b.sph(0.05, 0.05, 0.05, C2, { at: [x, y, 0.25] });
        b.tag = 3; b.sph(0.1, 0.09, 0.04, LT, { at: [0, 0.66, 0.27] }); b.box(0.12, 0.04, 0.03, FX, { at: [0, 0.6, 0.29], col: 0x120e0e });
        b.tag = 4; b.sph(0.07, 0.07, 0.07, HT, { at: [0.95, 0.4, 0], an: ORBIT, w: 1.1 }); b.sph(0.06, 0.06, 0.06, HT, { at: [-0.9, -0.4, 0], an: ORBIT, w: 1.1 });
    },
    potion(b) {
        b.lathe([[0.0, -0.74], [0.42, -0.74], [0.54, -0.55], [0.58, -0.1], [0.5, 0.26], [0.3, 0.42], [0.24, 0.5]], C1);
        b.cyl(0.23, 0.25, 0.16, C1, { at: [0, 0.56, 0] }); b.tor(0.25, 0.045, C2, { at: [0, 0.64, 0], rot: [PI / 2, 0, 0] });
        b.cyl(0.27, 0.22, 0.26, FX, { at: [0, 0.82, 0], col: 0x9a6a3a });
        b.sph(0.32, 0.4, 0.06, GL, { at: [0, -0.14, 0.52] });
        for (const sx of [-1, 1]) b.sph(0.045, 0.06, 0.03, FX, { at: [sx * 0.1, -0.06, 0.57], col: 0x103020 });
        b.sph(0.06, 0.09, 0.03, FX, { at: [0, -0.24, 0.57], col: 0x103020 });
        b.tag = 1; b.sph(0.12, 0.12, 0.12, GL, { at: [0.12, 1.2, 0], an: WIGGLE, w: 0.6 }); b.sph(0.09, 0.09, 0.09, GL, { at: [-0.1, 1.45, 0.05], an: WIGGLE, w: 0.9 }); b.sph(0.07, 0.07, 0.07, GL, { at: [0.08, 1.65, 0], an: WIGGLE, w: 1 });
        b.tag = 2; b.sph(0.06, 0.06, 0.06, HT, { at: [0.0, 0.3, 0.62], an: ORBIT, w: 0.9 }); b.sph(0.05, 0.05, 0.05, HT, { at: [0.0, -0.4, 0.6], an: ORBIT, w: 1.2 });
        b.tag = 3; b.tor(0.58, 0.04, C2, { at: [0, -0.5, 0], rot: [PI / 2, 0, 0] }); b.tor(0.46, 0.04, C2, { at: [0, 0.3, 0], rot: [PI / 2, 0, 0] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.9, 0.3, 0], an: ORBIT, w: 1.3 });
    },
    pumpkin(b) {
        const g = new T.SphereGeometry(1, b.low ? 16 : 24, b.low ? 8 : 12), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.09 * Math.cos(8 * Math.atan2(z, x)); p.setX(i, x * k); p.setZ(i, z * k); }
        g.computeVertexNormals();
        b.put(g.scale(0.86, 0.74, 0.86), C1, { at: [0, -0.1, 0] });
        b.cyl(0.1, 0.15, 0.3, C2, { at: [0.04, 0.66, 0], rot: [0, 0, 0.2] });
        for (const sx of [-1, 1]) b.ext([[0, 0.18], [-0.15, -0.08], [0.15, -0.08]].map((q) => [q[0], q[1]]), 0.1, GL, { at: [sx * 0.33, 0.1, 0.84], rot: [0, sx * 0.3, 0] });
        b.ext([[0, 0.1], [-0.08, -0.06], [0.08, -0.06]], 0.1, GL, { at: [0, -0.1, 0.87] });
        for (let i = 0; i < 7; i++) { const x = -0.42 + i * 0.14; b.box(0.13, 0.1, 0.1, GL, { at: [x, -0.32 - 0.12 * (1 - Math.pow(x / 0.45, 2)) + (i % 2) * 0.05, 0.8 - Math.abs(x) * 0.4], rot: [0, -x * 0.7, 0] }); }
        b.tag = 1; b.tor(0.1, 0.025, C2, { at: [0.28, 0.66, 0], rot: [0, 0.6, 0] });
        b.tag = 2; b.sph(0.22, 0.04, 0.12, C2, { at: [-0.22, 0.56, 0], rot: [0, 0, 0.4] }); b.sph(0.2, 0.04, 0.11, C2, { at: [0.3, 0.52, 0.1], rot: [0, 0.5, -0.4] });
        b.tag = 3; for (const sx of [-1, 1]) b.box(0.28, 0.05, 0.06, GL, { at: [sx * 0.35, 0.36, 0.76], rot: [0, sx * 0.3, -sx * 0.4] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.95, 0.4, 0], an: ORBIT, w: 1.3 }); b.sph(0.05, 0.05, 0.05, HT, { at: [-0.95, -0.2, 0], an: ORBIT, w: 1.3 });
    },
    spider(b) {
        b.sph(0.37, 0.31, 0.34, C1, { at: [0, 0.05, 0.42] });
        b.sph(0.56, 0.5, 0.62, C1, { at: [0, 0.12, -0.42] });
        b.ext([[-0.14, 0.24], [0.14, 0.24], [0, 0.02], [0.14, -0.24], [-0.14, -0.24], [0, 0.02]], 0.04, C2, { at: [0, 0.6, -0.42], rot: [PI / 2, 0, 0] });
        const zs = [0.55, 0.28, 0.0, -0.3];
        for (const sx of [-1, 1]) {
            zs.forEach((z, i) => {
                const spread = 0.5 + i * 0.12, fwd = (1.5 - i) * 0.3;
                const k = [sx * 0.9, 0.62, z * 1.3 + fwd * 0.4], f = [sx * 1.45, -0.55, z * 1.9 + fwd];
                b.limb([sx * 0.3, 0.12, z * 0.7 + 0.12], k, 0.095, 0.07, C1, { an: WIGGLE, w: wOut(0.2, 1.0) });
                b.limb(k, f, 0.07, 0.03, C1, { an: WIGGLE, w: wOut(0.5, 1.5) });
                b.sph(0.1, 0.1, 0.1, C2, { at: k, an: WIGGLE, w: wOut(0.3, 1.0) });
                void spread;
            });
            b.sph(0.065, 0.07, 0.05, GL, { at: [sx * 0.13, 0.14, 0.73] }); b.sph(0.045, 0.05, 0.04, GL, { at: [sx * 0.24, 0.22, 0.66] });
            b.cone(0.045, 0.22, LT, { at: [sx * 0.1, -0.16, 0.72], rot: [PI + 0.3, 0, 0] });
        }
        b.tag = 1; b.sph(0.035, 0.04, 0.03, GL, { at: [-0.06, 0.06, 0.76] }); b.sph(0.035, 0.04, 0.03, GL, { at: [0.06, 0.06, 0.76] });
        b.tag = 2; b.ring(0.18, 0.06, 0.03, 8, FX, { at: [0, 0.4, 0.42], col: 0xffd23a }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.cone(0.04, 0.14, FX, { at: [Math.sin(a) * 0.18, 0.5, 0.42 + Math.cos(a) * 0.18], col: 0xffd23a }); }
        b.tag = 3; b.sph(0.07, 0.09, 0.05, GL, { at: [0, 0.3, 0.74] }); b.cyl(0.012, 0.012, 0.7, FX, { at: [0, 1.0, -0.42], col: 0xd8d4e8 });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [1.0, 0.7, 0], an: ORBIT, w: 1.2 });
    },
    moon(b) {
        b.ext(crescentPts(0.74, 0.34, 0.08, 0.62), 0.3, C1, { at: [0, -0.1, 0], bev: 0.04 });
        b.tor(0.1, 0.028, C2, { at: [0, 0.92, 0] }); b.tor(0.1, 0.028, C2, { at: [0, 1.1, 0], rot: [0, PI / 2, 0] });
        b.ext(starPts(4, 0.22, 0.07), 0.05, GL, { at: [0.2, 0.0, 0.0] });
        for (const [x, y, r] of [[-0.5, 0.2, 0.1], [-0.58, -0.3, 0.07], [-0.24, 0.46, 0.06]]) b.cyl(r, r, 0.04, C2, { at: [x, y, 0.15], rot: [PI / 2, 0, 0] });
        b.sph(0.13, 0.03, 0.02, FX, { at: [-0.34, -0.02, 0.17], rot: [0, 0, -0.2], col: 0x3a2a1a });
        b.tag = 1; b.sph(0.07, 0.045, 0.02, FX, { at: [-0.44, -0.18, 0.17], col: 0xffb0a0 });
        b.tag = 2; b.ext(starPts(4, 0.12, 0.04), 0.04, GL, { at: [0.45, 0.45, 0.0], an: ORBIT, w: 1.0 }); b.ext(starPts(4, 0.1, 0.035), 0.04, GL, { at: [0.5, -0.5, 0.0], an: ORBIT, w: 1.0 });
        b.tag = 3; b.tor(0.8, 0.02, C2, { at: [0, -0.1, 0] });
        b.tag = 4; b.ext(starPts(4, 0.1, 0.03), 0.04, HT, { at: [0.8, 0.1, 0], an: ORBIT, w: -1.3 });
    },
    clock(b) {
        b.cyl(0.72, 0.72, 0.4, C1, { at: [0, 0, 0], rot: [PI / 2, 0, 0], seg: b.s(16) });
        b.tor(0.72, 0.09, C2, { at: [0, 0, 0.2], seg: b.s(18) });
        b.cyl(0.64, 0.64, 0.05, GD, { at: [0, 0, 0.2], rot: [PI / 2, 0, 0], seg: b.s(16) });
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(i % 3 ? 0.04 : 0.07, i % 3 ? 0.1 : 0.15, 0.03, D2, { at: [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.24], rot: [0, 0, -a] }); }
        b.box(0.05, 0.4, 0.035, D2, { at: [-0.1, 0.17, 0.26], rot: [0, 0, 0.5] }); b.box(0.06, 0.28, 0.035, D2, { at: [0.0, 0.12, 0.27], rot: [0, 0, 0.05] }); b.sph(0.06, 0.06, 0.04, D2, { at: [0, 0, 0.27] });
        for (const sx of [-1, 1]) { b.sph(0.17, 0.14, 0.17, C2, { at: [sx * 0.42, 0.82, 0] }); b.cone(0.08, 0.2, C2, { at: [sx * 0.62, -0.78, 0], rot: [0, 0, sx * 0.4] }); }
        b.cyl(0.025, 0.025, 0.2, C2, { at: [0, 0.98, 0] }); b.sph(0.07, 0.07, 0.07, C2, { at: [0, 1.1, 0] });
        b.tag = 1; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.sph(0.045, 0.045, 0.045, C2, { at: [Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.26] }); }
        b.tag = 2; b.cyl(0.018, 0.018, 0.5, C2, { at: [0, -1.0, 0] }); b.sph(0.16, 0.16, 0.05, C2, { at: [0, -1.3, 0] });
        b.tag = 3; b.box(0.015, 0.5, 0.02, FX, { at: [0.2, -0.1, 0.285], rot: [0, 0, 0.6], col: 0x120e0e }); b.box(0.015, 0.4, 0.02, FX, { at: [0.35, 0.2, 0.285], rot: [0, 0, -0.4], col: 0x120e0e });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [1.0, 0.3, 0], an: ORBIT, w: 1.2 }); b.sph(0.05, 0.05, 0.05, HT, { at: [-1.0, -0.2, 0], an: ORBIT, w: 1.2 });
    },
    eye(b) {
        b.sph(0.7, 0.7, 0.7, C1, { at: [0, 0, 0] });
        b.sph(0.42, 0.42, 0.14, C2, { at: [0, 0, 0.6] });
        b.tor(0.4, 0.035, GL, { at: [0, 0, 0.68] });
        b.sph(0.11, 0.26, 0.1, FX, { at: [0, 0, 0.7], col: 0x080408 });
        b.sph(0.06, 0.06, 0.04, FG, { at: [-0.14, 0.16, 0.74], col: 0xffffff });
        b.tag = 1; for (const [x, y, z, r] of [[0.5, 0.12, 0.47, 0.5], [-0.5, 0.2, 0.46, -0.5], [0.38, -0.4, 0.42, 0.4], [-0.4, -0.34, 0.44, -0.3], [0.2, 0.55, 0.4, 0.2]]) b.box(0.03, 0.3, 0.02, C2, { at: [x, y, z], rot: [-0.5, x * 0.5, r] });
        b.tag = 2; for (const sx of [-1, 1]) b.ext(wingPts([[0, 0], [0.3, 0.3], [0.55, 0.32], [0.62, 0.1], [0.54, 0.0], [0.48, -0.15], [0.34, -0.08], [0.2, -0.22], [0.1, -0.1]], sx), 0.05, C1, { at: [sx * 0.66, 0.0, -0.1], an: FLAP, w: wAcross(0.6, 1.2) });
        b.tag = 3; for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.34; b.cone(0.03, 0.2, C2, { at: [Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.1], rot: [0, 0, -a] }); }
        b.tag = 4; b.sph(0.07, 0.07, 0.07, HT, { at: [1.0, 0.2, 0], an: ORBIT, w: 1.3 }); b.sph(0.06, 0.06, 0.06, HT, { at: [-0.95, -0.3, 0], an: ORBIT, w: 1.3 });
    },
    bat(b) {
        b.sph(0.34, 0.4, 0.3, C1, { at: [0, -0.12, 0] });
        b.sph(0.28, 0.26, 0.26, C1, { at: [0, 0.32, 0.08] });
        for (const sx of [-1, 1]) {
            b.cone(0.1, 0.34, C1, { at: [sx * 0.17, 0.66, 0.04], rot: [0, 0, -sx * 0.18] });
            b.sph(0.06, 0.065, 0.05, GL, { at: [sx * 0.1, 0.38, 0.3] });
            b.cone(0.03, 0.13, LT, { at: [sx * 0.07, 0.17, 0.3], rot: [PI, 0, 0] });
            b.cone(0.04, 0.16, C1, { at: [sx * 0.13, -0.52, 0.04], rot: [PI, 0, 0] });
            b.ext(wingPts([[0.0, 0.2], [0.3, 0.62], [0.62, 0.74], [0.92, 0.6], [1.08, 0.12], [1.0, 0.0], [0.82, -0.02], [0.8, -0.32], [0.62, -0.18], [0.52, -0.5], [0.36, -0.26], [0.2, -0.4], [0.0, -0.3]], sx), 0.05, C1, { at: [sx * 0.18, 0.0, -0.05], an: FLAP, w: wAcross(0.2, 1.2) });
        }
        b.sph(0.05, 0.04, 0.04, FX, { at: [0, 0.3, 0.33], col: 0x120a10 });
        b.tor(0.2, 0.04, C2, { at: [0, 0.6, 0.06], rot: [PI / 2, 0, 0] });
        for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.62; b.cone(0.045, 0.17, C2, { at: [Math.sin(a) * 0.2, 0.7, 0.06 + Math.cos(a) * 0.2 - 0.04] }); }
        b.tag = 1; for (const sx of [-1, 1]) b.limb([sx * 0.2, 0.15, -0.05], [sx * 1.08, 0.12, -0.05], 0.035, 0.02, D2, { an: FLAP, w: wAcross(0.2, 1.2) });
        b.tag = 2; b.sph(0.045, 0.045, 0.045, GL, { at: [0, 0.8, 0.06] }); b.sph(0.04, 0.04, 0.04, GL, { at: [0.2, 0.74, 0.06] }); b.sph(0.04, 0.04, 0.04, GL, { at: [-0.2, 0.74, 0.06] });
        b.tag = 3; b.cone(0.3, 0.7, C2, { at: [0, -0.2, -0.3], rot: [-0.4, 0, 0] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.9, 0.9, 0], an: ORBIT, w: 1.2 });
    },
    ghost(b) {
        b.sph(0.52, 0.55, 0.5, C1, { at: [0, 0.22, 0] });
        b.cyl(0.52, 0.58, 0.85, C1, { at: [0, -0.22, 0] });
        for (const [x, z, s] of [[0.3, 0.14, 1], [-0.3, 0.14, 1], [0.0, -0.3, 1.1], [0.0, 0.34, 0.8]]) b.cone(0.22, 0.5 * s, C1, { at: [x, -0.82, z], rot: [PI, 0, 0], an: WIGGLE, w: wDown(-0.5, -1.1) });
        for (const sx of [-1, 1]) {
            b.limb([sx * 0.5, 0.0, 0.1], [sx * 0.86, 0.34, 0.26], 0.12, 0.09, C1); b.sph(0.1, 0.1, 0.1, C1, { at: [sx * 0.86, 0.34, 0.26] });
            b.sph(0.09, 0.14, 0.05, FX, { at: [sx * 0.2, 0.3, 0.44], col: 0x1a1830 });
            b.sph(0.045, 0.03, 0.02, FG, { at: [sx * 0.2 - 0.02, 0.36, 0.48], col: 0xffffff });
            b.sph(0.08, 0.045, 0.03, GD, { at: [sx * 0.32, 0.1, 0.4] });
        }
        b.sph(0.08, 0.12, 0.04, FX, { at: [0, 0.02, 0.47], col: 0x1a1830 });
        b.tag = 1; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.sph(0.045, 0.045, 0.045, GL, { at: [Math.sin(a) * 0.56, -0.62, Math.cos(a) * 0.54], an: WIGGLE, w: 0.6 }); }
        b.tag = 2; b.sph(0.06, 0.06, 0.06, HT, { at: [0.8, 0.5, 0], an: ORBIT, w: 1.0 }); b.sph(0.05, 0.05, 0.05, HT, { at: [-0.8, -0.2, 0], an: ORBIT, w: 1.0 });
        b.tag = 3; b.ring(0.3, 0.05, 0.03, 8, GL, { at: [0, 0.82, 0] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.9, 0.2, 0], an: ORBIT, w: -1.3 });
    },
    crown(b) {
        b.ring(0.6, 0.34, 0.09, 12, C1, { at: [0, -0.25, 0] });
        b.tor(0.62, 0.075, C2, { at: [0, -0.42, 0], rot: [PI / 2, 0, 0] });
        for (let i = 0; i < 6; i++) {
            const a = i / 6 * TAU, tall = i % 2 === 0, r = tall ? 0.15 : 0.11, h = tall ? 0.8 : 0.48;
            b.cone(r, h, LT, { at: [Math.sin(a) * 0.6, -0.08 + h / 2, Math.cos(a) * 0.6] });
            b.sph(0.06, 0.06, 0.06, GL, { at: [Math.sin(a) * 0.6, -0.08 + h + 0.02, Math.cos(a) * 0.6] });
            b.sph(0.07, 0.09, 0.05, C2, { at: [Math.sin(a + PI / 6) * 0.65, -0.28, Math.cos(a + PI / 6) * 0.65], rot: [0, a + PI / 6, 0] });
        }
        b.tag = 1; b.tor(0.6, 0.03, C2, { at: [0, -0.1, 0], rot: [PI / 2, 0, 0] });
        b.tag = 2; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; b.cone(0.06, 0.26, C1, { at: [Math.sin(a) * 0.6, 0.1, Math.cos(a) * 0.6] }); }
        b.tag = 3; b.sph(0.12, 0.15, 0.08, GL, { at: [0, -0.22, 0.66], rot: [0, 0, 0] }); b.tor(0.4, 0.025, C2, { at: [0, -0.3, 0], rot: [PI / 2, 0, 0] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.9, 0.3, 0], an: ORBIT, w: 1.3 }); b.sph(0.05, 0.05, 0.05, HT, { at: [-0.9, 0.5, 0], an: ORBIT, w: 1.3 });
        b.tilt = [0.35, 0, 0];
    },
    heart(b) {
        b.ext(heartPts(0.98), 0.36, C2, { at: [0, 0, 0], bev: 0.03 });
        b.ext(heartPts(0.86), 0.42, C1, { at: [0, 0.0, 0.03], bev: 0.04 });
        b.box(0.2, 0.2, 0.05, GL, { at: [0, 0.02, 0.28], rot: [0, 0, PI / 4] });
        b.box(0.14, 0.14, 0.1, C2, { at: [0, 0.82, 0] }); b.tor(0.13, 0.035, C2, { at: [0, 1.0, 0] });
        b.tag = 1; for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7 * TAU; b.sph(0.045, 0.045, 0.045, C2, { at: [Math.pow(Math.sin(t), 3) * 0.86 * 0.93, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * 0.86 * 0.93 + 0.05, 0.26] }); }
        b.tag = 2; b.tor(0.2, 0.02, C2, { at: [0, 0.02, 0.27] });
        b.tag = 3; for (const [x, y] of [[-0.45, 0.35], [0.45, 0.35], [0, -0.45]]) b.sph(0.05, 0.05, 0.03, GL, { at: [x, y, 0.28] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [0.95, 0.3, 0], an: ORBIT, w: 1.2 }); b.sph(0.05, 0.05, 0.05, HT, { at: [-0.95, 0.0, 0], an: ORBIT, w: 1.2 });
    },
    star(b) {
        b.ext(starPts(5, 0.98, 0.44), 0.3, C1, { at: [0, 0.0, 0], bev: 0.05 });
        b.ext(starPts(5, 0.62, 0.3), 0.06, C2, { at: [0, 0.0, 0.2] });
        b.sph(0.13, 0.13, 0.08, HT, { at: [0, 0, 0.24] });
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2 + PI / 5; b.box(0.035, 0.34, 0.025, GL, { at: [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.25], rot: [0, 0, a - PI / 2] }); }
        b.tag = 1; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2; b.sph(0.05, 0.05, 0.05, GL, { at: [Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.16] }); }
        b.tag = 2; for (let i = 0; i < 3; i++) b.cone(0.1, 0.22, C1, { at: [1.05, 0.1 * i, 0.0], rot: [0.4 * i, 0, 0.6 * i], seg: 4, an: ORBIT, w: 0.8 + i * 0.3 });
        b.tag = 3; b.ext(starPts(5, 0.34, 0.15), 0.05, GL, { at: [0, 0, 0.27] });
        b.tag = 4; b.sph(0.06, 0.06, 0.06, HT, { at: [1.05, 0.5, 0.0], an: ORBIT, w: -1.2 });
    },
};
const SHAPE_NAMES = Object.keys(SHAPES);
const NSH = SHAPE_NAMES.length;
// per-shape size, and whether it swings round to show its front
const SIZE = { key: 1.05, candle: 0.95, lantern: 0.9, box: 1.0, skull: 1.1, bell: 1.0, raven: 0.95, orb: 1.0, tome: 1.0, hourglass: 0.95, doll: 0.95, mask: 1.05, coffin: 0.95, potion: 0.95, pumpkin: 1.0, spider: 0.95, moon: 1.05, clock: 0.95, eye: 1.05, bat: 0.95, ghost: 1.0, crown: 1.1, heart: 1.1, star: 1.0 };
const FACES = new Set(['skull', 'raven', 'bat', 'ghost', 'doll', 'mask', 'eye', 'spider', 'pumpkin', 'heart', 'moon', 'clock', 'coffin', 'tome', 'star', 'box']);
const SHAPE_ID = new Map(SHAPE_NAMES.map((n, i) => [n, i]));

// ----- what each item is (made once from the data) -----
// richness 0..4: the item's tier, one more for the later sets; it decides how many of a model's tagged parts show
const richOf = (a) => Math.min(4, a.tier + (a.jb >= 4 ? 1 : 0));
const tc = new T.Color();
const rgb = (h) => { tc.set(h); return [tc.r, tc.g, tc.b]; };
const INFO = new Map(PALS.map((a, k) => {
    const sh = SHAPE_ID.get(a.shape);
    return [a.id, { sh: sh === undefined ? 0 : sh, name: a.shape, c1: rgb(a.c1), c2: rgb(a.c2), gl: rgb(a.glow), rich: richOf(a), halo: a.rarity === 'mythic' ? 2 : a.rarity === 'legendary' ? 1 : 0, size: (SIZE[a.shape] || 1) * (0.94 + a.tier * 0.06 + a.jb * 0.016), face: FACES.has(a.shape), ph: (k * 2.399) % TAU }];
}));

// ----- the material -----
const CAP = 100;
function palMaterial() {
    const m = new T.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aRole; attribute float aTag; attribute vec3 aFix; attribute vec2 aAn; attribute vec3 aC2; attribute vec3 aGl; attribute vec2 aIn;
uniform float uNow; varying vec3 vPC; varying float vGl;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
{
    float rich = aIn.x, ph = aIn.y, r = aRole, gl = 0.0;
    vec3 c = instanceColor;
    if (r < 0.5) { }
    else if (r < 1.5) c = aC2;
    else if (r < 2.5) { c = aGl; gl = 1.0; }
    else if (r < 3.5) c = aFix;
    else if (r < 4.5) c = c * 0.4;
    else if (r < 5.5) c = mix(c, vec3(1.0), 0.45);
    else if (r < 6.5) c = aC2 * 0.4;
    else if (r < 7.5) { c = mix(aGl, vec3(1.0), 0.7); gl = 1.0; }
    else if (r < 8.5) { c = aGl; gl = 1.0; }
    else if (r < 9.5) { c = aGl * 0.62; gl = 1.0; }
    else if (r < 10.5) c = mix(aC2, vec3(1.0), 0.45);
    else { c = aFix; gl = 1.0; }
    float k = aAn.x, w = aAn.y;
    if (k > 0.5) {
        if (k < 1.5) {
            // a flame: it sways and stretches, more the higher up it is
            transformed.x += sin(uNow * 11.0 + ph * 3.0 + transformed.y * 5.0) * 0.05 * w;
            transformed.z += cos(uNow * 8.0 + ph) * 0.035 * w;
            transformed.y += (sin(uNow * 17.0 + ph * 2.0) * 0.5 + sin(uNow * 7.3 + ph) * 0.5) * 0.045 * w;
        } else if (k < 2.5) {
            // wings: up and down about the body, the tips most
            float a = sin(uNow * 7.0 + ph) * 0.5 * w * sign(transformed.x), ca = cos(a), sa = sin(a);
            transformed.xy = vec2(transformed.x * ca - transformed.y * sa, transformed.x * sa + transformed.y * ca);
        } else if (k < 3.5) {
            transformed.x += sin(uNow * 2.4 + ph + transformed.y * 3.0 + transformed.z * 2.0) * 0.06 * w;
            transformed.y += sin(uNow * 4.6 + ph + transformed.x * 4.0 + transformed.z * 3.0) * 0.05 * w;
        } else {
            // circling the middle
            float a = uNow * w + ph, ca = cos(a), sa = sin(a);
            transformed.xz = vec2(transformed.x * ca - transformed.z * sa, transformed.x * sa + transformed.z * ca);
        }
    }
    if (aTag > rich + 0.5) transformed = vec3(0.0);
    vPC = c; vGl = gl;
}`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPC; varying float vGl;')
            .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vPC;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, vPC * 1.22, vGl); diffuseColor.rgb *= 1.0 - vGl;');
    };
    m.customProgramCacheKey = () => 'fk-pal';
    return selfLit(m);
}
// the halos: a soft glow behind a Legendary item, with a few sparkles circling a Mythic one (additive, no depth write)
function haloMaterial() {
    const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHk; attribute float aHp; uniform float uNow; varying vec2 vHP; varying float vHk; varying float vHph;')
            .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
mvPosition.xy += position.xy * length(instanceMatrix[0].xyz);
gl_Position = projectionMatrix * mvPosition;
vHP = position.xy * 2.0; vHk = aHk; vHph = aHp;`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNow; varying vec2 vHP; varying float vHk; varying float vHph;')
            .replace('#include <color_fragment>', `#include <color_fragment>
{
    float r = length(vHP);
    float a = pow(max(0.0, 1.0 - r), 2.4) * (0.3 + 0.07 * sin(uNow * 2.0 + vHph));
    a += smoothstep(0.1, 0.0, abs(r - 0.6)) * 0.07;
    if (vHk > 1.5) {
        for (int i = 0; i < 4; i++) {
            float an = uNow * 0.9 + float(i) * 1.5708 + vHph, rr = 0.58 + 0.08 * sin(uNow * 1.7 + float(i) * 2.0);
            vec2 q = vHP - vec2(cos(an), sin(an)) * rr;
            float tw = 0.5 + 0.5 * sin(uNow * 6.0 + float(i) * 2.3 + vHph);
            a += tw * (exp(-abs(q.x) * 46.0 - abs(q.y) * 7.0) + exp(-abs(q.y) * 46.0 - abs(q.x) * 7.0)) * 0.55;
            a += tw * exp(-dot(q, q) * 900.0) * 0.5;
        }
    }
    diffuseColor.a = clamp(a, 0.0, 1.0);
}`);
    };
    m.customProgramCacheKey = () => 'fk-halo';
    return m;
}

// ----- the meshes: one for each shape, made once and filled a frame at a time -----
let meshes = null, halo = null, builtLow = false, warmed = false;
const geos = new Array(NSH).fill(null), used = new Int32Array(NSH);
let hn = 0, n = 0, palMat = null, haloMat = null;
function buildGeo(i, low) {
    const b = new Builder(low);
    SHAPES[SHAPE_NAMES[i]](b);
    const g = b.geometry();
    if (b.tilt) g.rotateX(b.tilt[0]);
    g.computeBoundingSphere();
    return g;
}
function build() {
    const low = getQuality() === 'low';
    if (meshes) {
        // the quality moved (an automatic step down to Low): the models are simplified in place, one at a time as they're next needed
        if (low !== builtLow) { builtLow = low; for (let i = 0; i < NSH; i++) { if (geos[i]) { geos[i].dispose(); geos[i] = null; } meshes[i].userData.stale = true; } }
        return;
    }
    builtLow = low; palMat = palMaterial(); haloMat = haloMaterial();
    meshes = [];
    for (let i = 0; i < NSH; i++) {
        const m = new T.InstancedMesh(new T.BufferGeometry(), palMat, CAP);
        m.userData.stale = true;
        m.userData.a2 = new T.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(T.DynamicDrawUsage);
        m.userData.ag = new T.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(T.DynamicDrawUsage);
        m.userData.ai = new T.InstancedBufferAttribute(new Float32Array(CAP * 2), 2).setUsage(T.DynamicDrawUsage);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(T.DynamicDrawUsage);
        m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0; m.visible = false;
        scene.add(m); meshes.push(m);
    }
    const hg = new T.PlaneGeometry(1, 1);
    hg.setAttribute('aHk', new T.InstancedBufferAttribute(new Float32Array(CAP), 1).setUsage(T.DynamicDrawUsage));
    hg.setAttribute('aHp', new T.InstancedBufferAttribute(new Float32Array(CAP), 1).setUsage(T.DynamicDrawUsage));
    halo = new T.InstancedMesh(hg, haloMat, CAP);
    halo.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    halo.instanceMatrix.setUsage(T.DynamicDrawUsage);
    halo.frustumCulled = false; halo.castShadow = false; halo.receiveShadow = false; halo.count = 0; halo.visible = false; halo.renderOrder = 6;
    scene.add(halo);
}
// a shape's mesh with its model made (the first time it's drawn)
function meshOf(i) {
    const m = meshes[i];
    if (m.userData.stale) {
        m.userData.stale = false;
        const g = geos[i] || (geos[i] = buildGeo(i, builtLow));
        g.setAttribute('aC2', m.userData.a2); g.setAttribute('aGl', m.userData.ag); g.setAttribute('aIn', m.userData.ai);
        if (m.geometry !== g) { m.geometry.dispose(); m.geometry = g; }
    }
    return m;
}
export function beginPals() { build(); n = 0; hn = 0; used.fill(0); }
const qT = new T.Quaternion(), eT = new T.Euler(), vT = new T.Vector3(), sT = new T.Vector3(), mT = new T.Matrix4();
// an item at (x, y, z) (its middle), facing ry, squashed s (1 is round), size k; roll and pitch: how far it's leaning
export function addPal(id, x, y, z, ry, s, k, roll, pitch) {
    const f = INFO.get(id);
    if (!f || !meshes) return;
    const m = meshOf(f.sh), i = used[f.sh];
    if (i >= CAP) return;
    used[f.sh] = i + 1;
    const sz = (k || 1) * f.size, sq = s === undefined ? 1 : s;
    qT.setFromEuler(eT.set(pitch || 0, ry || 0, roll || 0, 'YXZ'));
    mT.compose(vT.set(x, y, z), qT, sT.set(sz * (2 - sq), sz * sq, sz * (2 - sq)));
    mT.toArray(m.instanceMatrix.array, i * 16);
    const ic = m.instanceColor.array, a2 = m.userData.a2.array, ag = m.userData.ag.array, ai = m.userData.ai.array, o = i * 3;
    ic[o] = f.c1[0]; ic[o + 1] = f.c1[1]; ic[o + 2] = f.c1[2];
    a2[o] = f.c2[0]; a2[o + 1] = f.c2[1]; a2[o + 2] = f.c2[2];
    ag[o] = f.gl[0]; ag[o + 1] = f.gl[1]; ag[o + 2] = f.gl[2];
    ai[i * 2] = f.rich; ai[i * 2 + 1] = f.ph;
    if (f.halo && hn < CAP) {
        mT.compose(vT.set(x, y, z), qT.identity(), sT.set(sz * 3.5, sz * 3.5, sz * 3.5));
        mT.toArray(halo.instanceMatrix.array, hn * 16);
        const hc = halo.instanceColor.array; hc[hn * 3] = f.gl[0]; hc[hn * 3 + 1] = f.gl[1]; hc[hn * 3 + 2] = f.gl[2];
        halo.geometry.attributes.aHk.array[hn] = f.halo; halo.geometry.attributes.aHp.array[hn] = f.ph;
        hn++;
    }
}
// (only the part of a buffer in use goes to the graphics card; the range object is made once and reused, so a frame allocates nothing)
function upload(at, count) {
    const r = at.updateRanges;
    if (r.length) { r[0].start = 0; r[0].count = count * at.itemSize; } else at.addUpdateRange(0, count * at.itemSize);
    at.needsUpdate = true;
}
export function endPals() {
    if (!meshes) return;
    if (SHOW) showcaseFrame();
    for (let i = 0; i < NSH; i++) {
        const m = meshes[i], c = used[i];
        m.count = c; m.visible = c > 0;
        if (c) { upload(m.instanceMatrix, c); upload(m.instanceColor, c); upload(m.userData.a2, c); upload(m.userData.ag, c); upload(m.userData.ai, c); }
    }
    halo.count = hn; halo.visible = hn > 0;
    if (hn) { upload(halo.instanceMatrix, hn); upload(halo.instanceColor, hn); upload(halo.geometry.attributes.aHk, hn); upload(halo.geometry.attributes.aHp, hn); }
}
// the shaders (and every model's buffers) made ready: one of each shape drawn once, out of sight
let warmMs = 0;
export function palsWarm() {
    const w0 = performance.now();
    build(); n = 0;
    const ids = []; for (let i = 0; i < NSH; i++) { const a = PALS.find((p) => (SHAPE_ID.get(p.shape) === i)); if (a) ids.push(a.id); }
    beginPals();
    for (const id of ids) addPal(id, 0, -80, 0, 0, 1, 1);
    const hid = PALS.find((p) => p.rarity === 'mythic');
    if (hid) addPal(hid.id, 0, -80, 0, 0, 1, 1);
    endPals();
    warmed = true; warmMs = Math.round(performance.now() - w0);
}
export const palsStats = () => { let d = hn > 0 ? 1 : 0, items = 0; for (let i = 0; i < NSH; i++) if (used[i]) { d++; items += used[i]; } return { draws: d, items, halos: hn, shapes: NSH, warmed, warmMs, verts: geos.reduce((t, g) => t + (g ? g.attributes.position.count : 0), 0) }; };

// ----- a player's items -----
// each floats about 3.8 studs up, in a loose arc behind and to the sides (the first pair nearest, the rest further round), following with
// a little lag, bobbing and swaying, spinning slowly (or swinging round to face the player's back, the ones with a face)
const HOVER = 3.8, GROW = 1.4;
export class Team {
    constructor() { this.ids = []; this.key = ''; this.st = []; this.act = 0; }
    set(csv) {
        if (csv === this.key) return;
        this.key = csv;
        this.ids = csv ? csv.split(',').filter((id) => palById[id]).slice(0, 6) : [];
        while (this.st.length < this.ids.length) { const i = this.st.length; this.st.push({ x: 1e9, y: 0, z: 0, p: Math.random() * TAU, sp: 0.7 + (i % 3) * 0.12, rr: 0 }); }
    }
    get size() { return this.ids.length; }
    // lick (anything truthy: moving, a step landed): they bob and sway a little more
    update(dt, t, x, y, z, ry, lick) {
        const ids = this.ids, cnt = ids.length;
        if (!cnt) return;
        dt = Math.min(dt, 0.1);
        this.act += ((lick ? 1 : 0) - this.act) * Math.min(1, dt * 4);
        const act = this.act, kf = 1 - Math.exp(-dt * 9);
        for (let i = 0; i < cnt; i++) {
            const S = this.st[i], f = INFO.get(ids[i]);
            // the arc: alternately right and left of straight behind, wider for each pair
            const side = i % 2 ? -1 : 1, pair = i >> 1, ang = side * (1.42 + pair * 0.28) + Math.sin(t * 0.5 + S.p) * 0.08, rad = 3.6 + pair * 0.55 + (i % 3) * 0.2;
            const sw = Math.sin(t * 0.9 + S.p) * (0.35 + 0.2 * act);
            const tx = x + Math.sin(ry + ang) * rad + Math.cos(ry + ang) * sw, tz = z + Math.cos(ry + ang) * rad - Math.sin(ry + ang) * sw;
            const ty = y + HOVER + Math.sin(t * (1.5 + 0.4 * act) + S.p) * (0.32 + 0.12 * act) + (i % 2) * 0.28 + pair * 0.1;
            if (S.x > 1e8 || (S.x - tx) * (S.x - tx) + (S.z - tz) * (S.z - tz) > 3600) { S.x = tx; S.y = ty; S.z = tz; }
            S.x += (tx - S.x) * kf; S.z += (tz - S.z) * kf; S.y += (ty - S.y) * Math.min(1, dt * 7);
            // never too far behind: at speed they stream out, but not off the screen
            const ex = S.x - tx, ez = S.z - tz, ed = ex * ex + ez * ez;
            if (ed > 6.25) { const k = 2.5 / Math.sqrt(ed); S.x = tx + ex * k; S.z = tz + ez * k; }
            const yaw = f.face ? ry + PI + Math.sin(t * 0.8 * S.sp + S.p) * 2.1 : t * S.sp + S.p;
            addPal(ids[i], S.x, S.y, S.z, yaw, 1, GROW, Math.sin(t * 1.3 + S.p * 2) * (0.07 + 0.04 * act), Math.sin(t * 1.1 + S.p) * 0.06);
        }
    }
}

// ----- QA: every item laid out in front of the camera -----
let SHOW = null, SHOW_BG = null;
const sCam = new T.Vector3(), sR = new T.Vector3(), sU = new T.Vector3(), sF = new T.Vector3();
function showcaseFrame() {
    const o = SHOW, ids = o.ids, t = performance.now() / 1000;
    camera.matrixWorld.extractBasis(sR, sU, sF); sCam.setFromMatrixPosition(camera.matrixWorld);
    sF.negate();
    // facing the camera: front (+z) toward it
    const base = Math.atan2(-sF.x, -sF.z);
    if (o.backdrop) {
        if (!SHOW_BG) { SHOW_BG = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: o.backdrop, fog: false })); SHOW_BG.frustumCulled = false; scene.add(SHOW_BG); }
        SHOW_BG.visible = true; SHOW_BG.material.color.set(o.backdrop); SHOW_BG.position.copy(sCam).addScaledVector(sF, o.dist + 4); SHOW_BG.quaternion.copy(camera.quaternion); SHOW_BG.scale.set(160, 90, 1);
    } else if (SHOW_BG) SHOW_BG.visible = false;
    const cols = o.cols, rows = Math.ceil(ids.length / cols);
    for (let j = 0; j < ids.length; j++) {
        const cx = (j % cols - (cols - 1) / 2) * o.gap, cy = ((rows - 1) / 2 - Math.floor(j / cols)) * o.gap * 1.05;
        const f = INFO.get(ids[j]);
        for (let r = 0; r < (o.rep || 1); r++) {
            const px = sCam.x + sR.x * cx + sU.x * cy + sF.x * o.dist + (r ? r * 0.7 : 0), py = sCam.y + sR.y * cx + sU.y * cy + sF.y * o.dist, pz = sCam.z + sR.z * cx + sU.z * cy + sF.z * o.dist;
            const yaw = base + (o.yaw !== undefined ? o.yaw : (f.face ? Math.sin(t * 0.8) * 1.2 : t * 0.8));
            addPal(ids[j], px, py, pz, yaw, 1, o.k || 1, 0, o.pitch || 0);
        }
    }
}
// ids: the items to show (default all of them), cols, gap (studs), dist (in front of the camera), k (size), yaw (fixed), rep (copies of each)
export function palsShowcase(o) {
    if (SHOW_BG) SHOW_BG.visible = false;
    SHOW = o === false || o === null || o === undefined ? null : { ids: (o && o.ids) || PALS.map((p) => p.id), cols: (o && o.cols) || 8, gap: (o && o.gap) || 3.2, dist: (o && o.dist) || 26, k: (o && o.k) || 1, yaw: o && o.yaw, rep: o && o.rep, pitch: o && o.pitch, backdrop: o && o.backdrop };
}
try { if (import.meta.env && (import.meta.env.DEV || import.meta.env.VITE_QA)) window.__pals = { showcase: palsShowcase, stats: palsStats, shapes: SHAPE_NAMES, ids: PALS.map((p) => p.id), info: Object.fromEntries(PALS.map((p) => [p.id, { shape: p.shape, rich: richOf(p), rarity: p.rarity }])) }; } catch (e) { /* not a browser build */ }
