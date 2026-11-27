// The Foyer of Fright Keys, a great haunted hall (shared/world.js says where everything stands; this draws it): dark plaster over a timber
// wainscot, timber posts with a sconce on each, a ceiling of beams with iron chandeliers, the walls hung thick with trinkets (decor.js),
// the course's mouth in the north wall framed in timber, the rune dais you spawn on and the FREE GIFT chest by it, the TOP SPEED and
// TOP WINS boards either side of the mouth and the HIGHEST STAGE board on the east wall, the x2 WINS trophy pad, the TOP 3 podium,
// Clackjaw asleep in his iron cage in the north-west corner, Mortis's Items Shop on the west wall (a creaky counter, a tall skeleton
// behind it holding a green lantern), the Upgrade bench and the Rebirth altar on the east wall, the WORLDS portal (a stone arch) in the
// south wall with the eight treadmills either side of it. All of it merged into the world's batches (world.js has the kits); its candles'
// flames, the moonlight at its windows and what lies in shadow go into the world's flames, baked light and contact shadows (E.ctx).
import { T, V3 } from './engine.js';
import { big, GOLD, LIME, WHITE, RED, AQUA, PINK } from './signs.js';
import { stack, lump, decal, decalUp, halo, portalDecal, energyQuad, lifted, rideWall, shade, mixC, trophy, giftCrate, XIN } from './world.js';
import * as MON from './monster.js';
import * as SW from '../../shared/world.js';
import * as CF from '../../shared/config.js';

const { W, ROOM, boards, tongueBar, upgradeShed, itemShop, worldsPortal, postSpot, BELT, scorpionRest, podium, giftSpot, w2Spot, keeperSpot, boothAt, boothRy } = SW;
const { POSTS, fmt } = CF;
const one = () => 0.5;
const PL = W.plaza;

// ----- a frame: a thing built in its own coordinates (its front towards +z, x to its right-hand side... as three.js's rotation.y turns it)
// and set down at (x, z) turned ry: a booth's, a board's. box / quad / stack as the Kit's, in the frame's own x, y, z -----
export class Fr {
    constructor(K, x, z, ry) { this.K = K; this.x = x; this.z = z; this.ry = ry || 0; this.c = Math.cos(this.ry); this.s = Math.sin(this.ry); }
    at(lx, lz) { return [this.x + lx * this.c + lz * this.s, this.z - lx * this.s + lz * this.c]; }
    // a direction in the frame (a unit vector in x, z), in the world
    n(lx, lz) { return [lx * this.c + lz * this.s, -lx * this.s + lz * this.c]; }
    p(a) { const [x, z] = this.at(a[0], a[2]); return [x, a[1], z]; }
    box(lx, y, lz, sx, sy, sz, c, o) {
        const [x, z] = this.at(lx, lz);
        if (o && (o.rx || o.rz)) return this.K.box(x, y, z, sx, sy, sz, c, { ...o, ry: this.ry, order: 'YXZ' });
        return this.K.box(x, y, z, sx, sy, sz, c, { ...(o || {}), ry: this.ry + ((o && o.ry) || 0) });
    }
    quad(a, b, c, d, col, o) { return this.K.quad(this.p(a), this.p(b), this.p(c), this.p(d), col, o); }
    faceTo(a, b, c, d, want, col, o) { const w = this.n(want[0], want[2]); return this.K.faceTo(this.p(a), this.p(b), this.p(c), this.p(d), [w[0], want[1], w[1]], col, o); }
    stack(lx, lz, rings, sides, R, sq, glow) { const [x, z] = this.at(lx, lz); stack(this.K, x, z, rings, sides, R || one, sq, glow); }
    on(K) { return new Fr(K, this.x, this.z, this.ry); }
}

// a candle on kit K at (x, y, z): a round column of wax w wide and h tall, drips down its side, its flame on its wick
function candle(E, K, x, y, z, w, h) {
    const wax = shade(E.st.cap, 1.04);
    E.ctx.types.set(wax, 7);
    stack(K, x, z, [[w, y, shade(wax, 0.8)], [w * 0.9, y + h * 0.93, wax], [w * 0.28, y + h + 0.02, shade(wax, 0.7)]], 6, one);
    // (a drip of wax down its side)
    if (!E.low) { const a = x * 3.1 + z, dl = h * (0.34 + (Math.abs(Math.round(x * 5 + z)) % 3) * 0.16); K.box(x + Math.cos(a) * w * 0.88, y + h - dl / 2, z + Math.sin(a) * w * 0.88, w * 0.38, dl, w * 0.38, wax, { type: 7 }); }
    E.ctx.candles.push([x, y + h + 0.05, z, Math.max(0.32, w * 1.4), E.st.flame]);
}
// where no key goes in the Foyer: circles [x, z, r] and boxes [x0, x1, z0, z1]
export const LAMPS = [[-10, 58], [10, 58], [-10, 74], [10, 74]];
export const SPOTS = [[-88, 147, 'tomb'], [-108, 146, 'crates'], [-70, 148, 'urn'], [26, 147, 'candelabra'], [-26, 147, 'candelabra'], [86, 147, 'crates'], [108, 147, 'tomb'], [-107, 68, 'urn'], [-107, 128, 'barrels'], [107, 98, 'candelabra'], [-60, 70, 'candelabra'], [64, 74, 'urn']];
export function foyerKeyless() {
    const noC = [[W.spawn.x, W.spawn.z, 11.5], [giftSpot.x, giftSpot.z, 5.2], ...LAMPS.map(([x, z]) => [x, z, 1.8]), ...SPOTS.map(([x, z]) => [x, z, 6.5]), [w2Spot.x, w2Spot.z, 4.6]];
    for (const s of [-1, 1]) noC.push([worldsPortal.x + s * 8, worldsPortal.z, 2.8]);
    const noB = [[scorpionRest.x - scorpionRest.w / 2 - 1, scorpionRest.x + scorpionRest.w / 2 + 1, scorpionRest.z - scorpionRest.d / 2 - 1, scorpionRest.z + scorpionRest.d / 2 + 1]];
    noB.push([podium.x - 9.8, podium.x + 9.8, podium.z - podium.d / 2 - 1.6, podium.z + podium.d / 2 + 1.6]);
    for (let i = 0; i < POSTS.length; i++) { const s = postSpot(i); noB.push([s.x - BELT.w / 2 - 1.6, s.x + BELT.w / 2 + 1.6, s.z - BELT.l / 2 - 1, s.z + BELT.l / 2 + 2.6]); }
    for (const q of [tongueBar, upgradeShed, itemShop]) {
        const pts = [[-13.6, -10.2], [13.6, -10.2], [13.6, 8.4], [-13.6, 8.4]].map(([lx, lz]) => boothAt(q, lx, lz));
        noB.push([Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.z)), Math.max(...pts.map((p) => p.z))]);
    }
    for (const b of boards) noB.push(Math.abs(Math.sin(b.ry || 0)) > 0.5 ? [b.x - 2, b.x + 2, b.z - 14, b.z + 14] : [b.x - 14, b.x + 14, b.z - 2, b.z + 2]);
    return { noC, noB };
}

// ----- the shell: walls, ceiling, posts, sconces, windows, chandeliers, trinkets -----
function shell(E) {
    const { Wd, st, low, C0, Q0, W0, dec, R, lights } = E, LH = ROOM.lobbyH, NZ = 42.5, MH = ROOM.h, MX = XIN;
    // a faint violet fill from high in the hall, so its upper walls never go quite black
    for (const x of [-70, 0, 70]) E.ctx.bake.light(x, 30, 97, Wd.glow, 62, 0.22);
    const plank = mixC(st.wood, Wd.wall2, 0.3), beamC = shade(st.wood, 0.78), postC = shade(st.wood, 0.92), railC = mixC(shade(st.wood, 0.85), Wd.keys[1], 0.3), ceilC = shade(Wd.wall2, 0.7);
    const yb = 5, yt = LH - 4;
    // a wall along x at z facing fz, x0..x1 (y0..y1); the same along z at x facing fx
    const wallX = (z, fz, x0, x1, y0, y1) => {
        const band = (a, b, K, c, tl) => { if (b > a + 0.01) K.faceTo([x0, a, z], [x1, a, z], [x1, b, z], [x0, b, z], [0, 0, fz], c, { uv: [x0 / tl, a / tl, x1 / tl, b / tl] }); };
        band(Math.max(y0, -2), Math.min(y1, yb), W0, plank, 4); band(Math.max(y0, yb), Math.min(y1, yt), C0, Wd.wall, 8); band(Math.max(y0, yt), Math.min(y1, LH), C0, Wd.wall2, 8);
        if (y0 < yb) { const m = (x0 + x1) / 2, l = x1 - x0; W0.box(m, 4.9, z + fz * 0.3, l, 0.8, 0.6, railC, { tile: 4 }); W0.box(m, 0.55, z + fz * 0.22, l, 1.1, 0.44, shade(plank, 0.7), { tile: 4 }); }
        if (y1 > yt - 1) W0.box((x0 + x1) / 2, yt - 0.4, z + fz * 0.45, x1 - x0, 0.9, 0.9, beamC, { tile: 4 });
    };
    const wallZ = (x, fx, z0, z1) => {
        rideWall(W0, null, null, x, z0, z1, -2, yb, fx, plank, { tile: 4 }); rideWall(C0, null, null, x, z0, z1, yb, yt, fx, Wd.wall); rideWall(C0, null, null, x, z0, z1, yt, LH, fx, Wd.wall2);
        const m = (z0 + z1) / 2, l = z1 - z0;
        W0.box(x + fx * 0.3, 4.9, m, 0.6, 0.8, l, railC, { tile: 4 }); W0.box(x + fx * 0.22, 0.55, m, 0.44, 1.1, l, shade(plank, 0.7), { tile: 4 }); W0.box(x + fx * 0.45, yt - 0.4, m, 0.9, 0.9, l, beamC, { tile: 4 });
    };
    wallX(PL.z1, -1, PL.x0, PL.x1, -2, LH); wallZ(PL.x0, 1, NZ, PL.z1); wallZ(PL.x1, -1, NZ, PL.z1);
    wallX(NZ, 1, PL.x0, -MX, -2, LH); wallX(NZ, 1, MX, PL.x1, -2, LH); wallX(NZ, 1, -MX, MX, MH, LH);
    // the mouth: its sides and its soffit (the wall is five thick), timber posts and a lintel round it, a skull over it, sconces
    for (const sx of [-1, 1]) {
        rideWall(C0, null, null, sx * MX, 37.5, NZ, -2, MH, -sx, Wd.wall2);
        const x = sx * (MX + 2.2);
        W0.box(x, MH / 2, NZ + 0.9, 4.4, MH, 2.0, postC, { tile: 4 });
        for (const y of [3, 12, 22, 31]) Q0.box(x, y, NZ + 1.0, 4.8, 0.7, 2.4, st.dark);
        const f = dec.sconce(E.xN, x, 12.5, NZ + 1.95, 0, 1, 5.2);
        lights.push([f[0], f[1], f[2] + 0.3, 3.6, st.flame]);
        E.ctx.bake.light(x, 1.2, NZ + 5, E.ctx.candle, 14, 0.45);
        E.ctx.shadows.floor(x, 0, NZ + 0.9, 3.2, 2.2, 0.45);
    }
    C0.faceTo([-MX, MH, 37.5], [MX, MH, 37.5], [MX, MH, NZ], [-MX, MH, NZ], [0, -1, 0], Wd.wall2, { uv: [0, 0, MX / 4, 0.6] });
    W0.box(0, MH + 1.6, NZ + 0.9, MX * 2 + 8.8, 3.2, 2.2, beamC, { tile: 4 });
    W0.box(0, MH - 1.1, NZ + 0.9, MX * 2 + 0.4, 2.2, 1.8, shade(beamC, 0.85), { tile: 4 });
    Q0.box(0, MH + 0.3, NZ + 1.9, MX * 2 + 9.2, 0.5, 0.5, st.dark);
    dec.put(E.xN, 'ram', 0, MH + 5.6, NZ + 0.4, 6.5, 0, 1, { lift: 0.3 });
    // the ceiling: dark, beams across (and a few the long way), chandeliers hanging from the crossings
    C0.faceTo([PL.x0, LH, NZ], [PL.x1, LH, NZ], [PL.x1, LH, PL.z1], [PL.x0, LH, PL.z1], [0, -1, 0], ceilC, { uv: [PL.x0 / 8, NZ / 8, PL.x1 / 8, PL.z1 / 8] });
    const TZ = [54, 78, 102, 126, 148], LX = [-93, -62, -31, 0, 31, 62, 93], mx = (PL.x0 + PL.x1) / 2;
    for (const z of TZ) { W0.box(mx, LH - 1.5, z, PL.x1 - PL.x0, 3, 2.6, beamC, { tile: 4 }); Q0.box(mx, LH - 3.1, z, PL.x1 - PL.x0 - 6, 0.3, 0.4, st.dark); }
    for (const x of LX) W0.box(x, LH - 0.9, (NZ + PL.z1) / 2, 1.8, 1.8, PL.z1 - NZ, shade(beamC, 0.9), { tile: 4 });
    const chand = (x, z) => {
        const y = LH - 15, r = 3.6, n = low ? 6 : 8;
        Q0.box(x, (LH - 3 + y) / 2, z, 0.3, LH - 3 - y, 0.3, st.metal);
        for (let i = 0; i < n; i++) {
            const a = i / n * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, a2 = (i + 1) / n * Math.PI * 2;
            Q0.box((px + x + Math.cos(a2) * r) / 2, y, (pz + z + Math.sin(a2) * r) / 2, 2 * r * Math.sin(Math.PI / n) + 0.15, 0.4, 0.4, st.metal, { ry: -(a + a2) / 2 - Math.PI / 2 });
            candle(E, Q0, px, y + 0.2, pz, 0.23, 1.45);
        }
        Q0.box(x, y - 0.8, z, 0.5, 1.6, 0.5, st.dark);
        lights.push([x, y + 1.6, z, 9, st.flame]);
    };
    for (const x of low ? [-62, 62] : [-62, 0, 62]) for (const z of low ? [78, 126] : [78, 102, 126]) chand(x, z);
    // posts down the three walls: a timber post and a sconce, the wall between hung with trinkets, a moonlit window every other bay
    const bay = 31, avN = [], avS = [], avW = [], avE = [], wy = 30, sconceY = 12.5;
    const posts = (axis, c, f, a0, a1, av, K) => {
        const n = Math.max(1, Math.round((a1 - a0) / bay)), sp = (a1 - a0) / n;
        for (let i = 0; i <= n; i++) {
            const a = a0 + i * sp, corner = i === 0 || i === n;
            const x = axis === 'z' ? c + f * 0.9 : a, z = axis === 'z' ? a : c + f * 0.9;
            if (!corner) {
                W0.box(x, (LH - 3.4) / 2, z, axis === 'z' ? 1.8 : 3, LH - 3.4, axis === 'z' ? 3 : 1.8, postC, { tile: 4 });
                for (const y of [2, 12, 24, 36]) Q0.box(x, y, z, axis === 'z' ? 2.1 : 3.4, 0.6, axis === 'z' ? 3.4 : 2.1, st.dark);
                const f2 = axis === 'z' ? dec.sconce(K, c + f * 1.82, sconceY, a, f, 0, 5.2) : dec.sconce(K, a, sconceY, c + f * 1.82, 0, f, 5.2);
                lights.push([f2[0], f2[1], f2[2], 3.6, st.flame]);
                E.ctx.bake.light(axis === 'z' ? c + f * 5 : a, 1.2, axis === 'z' ? a : c + f * 5, E.ctx.candle, 14, 0.45);
                E.ctx.shadows.floor(x, 0, z, 2.6, 2.6, 0.45);
                av.push([a - 2.4, a + 2.4]);
            }
            if (i < n && i % 2 === 0) {
                const m = a + sp / 2;
                if (axis === 'z') dec.put(K, 'window', c, wy, m, 12.5, f, 0, { lift: 0.2 }); else dec.put(K, 'window', m, wy, c, 12.5, 0, f, { lift: 0.2 });
                E.ctx.bake.window(axis === 'z' ? c : m, wy, axis === 'z' ? m : c, f, { axis: axis === 'z' ? 'x' : 'z', reach: 56, drop: 0.76, strength: 0.6, hw: 5, hh: 6.4 });
                av.push([m - 5, m + 5]);
            }
            if (!(low && i % 2)) for (const s of [-1, 1]) {
                if (corner && ((s < 0) === (i === 0))) continue;
                // a cobweb at the top beside the post (or in the corner)
                const wa = a + s * (corner ? 0.4 : 2.4), top = LH - 4.6;
                if (axis === 'z') dec.web(K, c, top, wa, f, 0, 6.5, s * f < 0); else dec.web(K, wa, top, c, 0, f, 6.5, s * f > 0);
            }
        }
    };
    posts('z', PL.x0, 1, NZ + 2, PL.z1, avW, E.xW); posts('z', PL.x1, -1, NZ + 2, PL.z1, avE, E.xE); posts('x', PL.z1, -1, PL.x0 + 2, PL.x1 - 2, avS, E.xS);
    const rows = [8.6, 15.2, 21.8, 28.2, 34.6, 41], rowsLow = [8.6, 21.8, 34.6];
    const avoidW = (z, w, y) => avW.some((a) => z + w / 2 > a[0] && z - w / 2 < a[1]);
    const avoidE = (z, w, y) => avE.some((a) => z + w / 2 > a[0] && z - w / 2 < a[1]) || (y < 18 && z + w / 2 > 84 && z - w / 2 < 112);
    const avoidS = (x, w, y) => avS.some((a) => x + w / 2 > a[0] && x - w / 2 < a[1]) || (y < 24 && x + w / 2 > -13 && x - w / 2 < 13);
    const avoidN = (x, w, y) => avN.some((a) => x + w / 2 > a[0] && x - w / 2 < a[1]) || (y < 18 && ((x + w / 2 > 35 && x - w / 2 < 65) || (x + w / 2 > -65 && x - w / 2 < -35)));
    const rr = low ? rowsLow : rows;
    dec.wall(E.xW, R, PL.x0, 1, NZ + 3, PL.z1 - 1, rr, avoidW, { gap: 1.4 });
    dec.wall(E.xE, R, PL.x1, -1, NZ + 3, PL.z1 - 1, rr, avoidE, { gap: 1.4 });
    dec.wall(E.xS, R, PL.z1, -1, PL.x0 + 3, PL.x1 - 3, rr, avoidS, { axis: 'x', gap: 1.4 });
    const rN = rr.filter((y) => y > MH - 4 || true);
    const avoidNoMouth = (x, w, y) => avoidN(x, w, y) || (y < MH - 2 && x + w / 2 > -MX - 5.5 && x - w / 2 < MX + 5.5);
    dec.wall(E.xN, R, NZ, 1, PL.x0 + 3, PL.x1 - 3, rN, avoidNoMouth, { axis: 'x', gap: 1.4 });
}

// ----- the rune dais you spawn on: a ring of bone-pale stone, bands of dark and bone round its edge, a glowing rune ring on it -----
function dais(E) {
    const { st, P0, D, low } = E, n = low ? 12 : 20, R0 = 10.4, y1 = 0.12, cx = W.spawn.x, cz = W.spawn.z, pt = (i, r, y) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) {
        const am = (i + 0.5) / n * Math.PI * 2;
        P0.faceTo(pt(i, R0, -0.2), pt(i + 1, R0, -0.2), pt(i + 1, R0, y1), pt(i, R0, y1), [Math.cos(am), 0, Math.sin(am)], st.dark);
        P0.faceTo(pt(i, R0, y1), pt(i + 1, R0, y1), [cx, y1, cz], [cx, y1, cz], [0, 1, 0], mixC(st.rock2, st.rock, 0.55), { type: 2 });
        P0.faceTo(pt(i, R0 - 1.0, y1 + 0.02), pt(i + 1, R0 - 1.0, y1 + 0.02), pt(i + 1, R0 - 0.45, y1 + 0.02), pt(i, R0 - 0.45, y1 + 0.02), [0, 1, 0], i % 2 ? st.stripeA : st.stripeB);
    }
    decal(D, 3, cx, y1 + 0.05, cz, 8.9, 8.9, mixC(st.panel, 0x000000, 0.34), 0, 1, 0);
    E.ctx.shadows.floor(cx, 0, cz, 12.6, 12.6, 0.4, { box: 0, lift: 0.04 });
}

// ----- lamp posts: a black iron post, a lantern with a candle burning in it -----
function lampPost(E, x, z) {
    const { st, P0, lights } = E, h = 7.4;
    P0.box(x, 0.35, z, 1.5, 0.7, 1.5, st.rock2, { soft: true });
    P0.box(x, h / 2, z, 0.34, h, 0.34, st.metal);
    for (const y of [1.6, 3.6]) P0.box(x, y, z, 0.62, 0.3, 0.62, st.dark);
    P0.box(x, h + 0.1, z, 1.5, 0.3, 1.5, st.dark);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P0.box(x + dx * 0.62, h + 1.0, z + dz * 0.62, 0.16, 1.7, 0.16, st.dark);
    candle(E, P0, x, h + 0.25, z, 0.26, 0.75);
    P0.box(x, h + 2.0, z, 1.7, 0.3, 1.7, st.dark); P0.box(x, h + 2.45, z, 0.6, 0.6, 0.6, st.dark);
    lights.push([x, h + 1.0, z, 4.2, st.flame]);
    E.ctx.shadows.floor(x, 0, z, 1.9, 1.9, 0.55);
}

// ----- what stands about the Foyer: iron candelabras, stone urns, a clutch of gravestones, stacks of crates, barrels -----
function props(E) {
    const { st, Wd, P0, D0, lights, low, R } = E;
    for (const [x, z, kind] of SPOTS) {
        if (kind === 'candelabra') {
            // a tall iron stand, three arms, a candle on each
            P0.box(x, 0.4, z, 2.6, 0.8, 2.6, st.dark, { soft: true });
            P0.box(x, 5.4, z, 0.5, 9.2, 0.5, st.metal);
            for (const y of [2.4, 5.6]) P0.box(x, y, z, 1.1, 0.4, 1.1, st.dark);
            P0.box(x, 10.2, z, 5.4, 0.35, 0.35, st.metal);
            for (const dx of [-2.6, 0, 2.6]) { P0.box(x + dx, 10.5, z, 0.9, 0.3, 0.9, st.steel); candle(E, P0, x + dx, 10.65, z, 0.28, 1.65); }
            lights.push([x, 12.5, z, 5.4, st.flame]);
            E.ctx.shadows.floor(x, 0, z, 2.5, 2.5, 0.55);
        } else if (kind === 'urn') {
            P0.box(x, 0.4, z, 3.4, 0.8, 3.4, st.rock2, { soft: true });
            E.ctx.shadows.floor(x, 0, z, 3.2, 3.2, 0.55);
            stack(P0, x, z, [[1.4, 0.8, st.rock], [2.0, 2.2, shade(st.rock, 1.1)], [2.2, 3.6, st.rock], [1.5, 5.0, shade(st.rock, 0.9)], [1.1, 5.4, st.rock], [1.5, 5.8, shade(st.rock, 1.1)]], 8, one);
            if (!low) { for (const s of [-1, 1]) P0.box(x + s * 2.3, 3.8, z, 0.4, 1.8, 0.5, st.rock2); P0.box(x, 3.0, z + 2.14, 1.8, 0.3, 0.1, Wd.banner, { glow: 1 }); }
            // dead flowers
            for (let i = 0; i < 3; i++) P0.box(x + (i - 1) * 0.5, 7.0 + (i % 2), z, 0.12, 2.6, 0.12, st.leaf2, { rz: (i - 1) * 0.4 });
        } else if (kind === 'tomb') {
            // gravestones: slabs with rounded tops, a cross or two, a mound of earth
            P0.box(x, 0.12, z, 11, 0.24, 6, shade(st.trunk, 0.8), { soft: true });
            E.ctx.shadows.floor(x, 0, z, 6.8, 4.4, 0.45, { box: 0.9 });
            for (let i = 0; i < (low ? 3 : 4); i++) {
                const gx = x - 4 + i * 2.7, h = 3 + (i % 3) * 0.9, tilt = (i - 1.5) * 0.07;
                P0.box(gx, 0.24 + h / 2, z + (i % 2) * 0.8, 1.9, h, 0.6, st.rock, { rz: tilt, soft: true });
                lump(P0, gx, 0.24 + h, z + (i % 2) * 0.8, 0.95, 0.5, 0.3, one, st.rock, shade(st.rock, 0.8), 0, 6);
                if (i % 2) { P0.box(gx, 0.24 + h * 0.6, z + (i % 2) * 0.8 + 0.34, 0.2, 1.4, 0.1, st.rock2); P0.box(gx, 0.24 + h * 0.7, z + (i % 2) * 0.8 + 0.34, 0.9, 0.2, 0.1, st.rock2); }
            }
            if (!low) { lump(P0, x + 3.2, 0.5, z + 1.8, 2.6, 0.8, 1.6, R, st.trunk, shade(st.trunk, 0.6), 0, 7); P0.box(x + 3.2, 2.6, z + 1.6, 0.16, 3.6, 0.16, st.wood, { rz: 0.2 }); }
        } else if (kind === 'crates') {
            const n = low ? 3 : 5;
            for (let i = 0; i < n; i++) {
                const s = 2.2 + R() * 1.0, a = R() * 6.28, d = i ? 1.9 + R() * 2.0 : 0, up = i === n - 1 ? s : 0, px = x + Math.cos(a) * d * (up ? 0.2 : 1), pz = z + Math.sin(a) * d * (up ? 0.2 : 1), ry = R() * 0.7;
                P0.box(px, s / 2 + up, pz, s, s, s, st.wood, { ry, soft: !low });
                if (!up) E.ctx.shadows.floor(px, 0, pz, s * 0.9, s * 0.9, 0.5, { ry, box: 0.85 });
                for (const yy of [0.1, 0.9]) P0.box(px, s * yy + up, pz, s * 1.04, s * 0.12, s * 1.04, st.wood2, { ry });
                P0.box(px, s / 2 + up, pz, s * 1.06, s * 0.2, s * 1.06, st.metal, { ry });
            }
        } else if (kind === 'barrels') {
            for (let i = 0; i < (low ? 3 : 5); i++) {
                const bx = x - 2.2 + i * 1.5, bz = z + (i % 2 ? 1.2 : -0.7), r = 0.9 + R() * 0.2;
                E.ctx.shadows.floor(bx, 0, bz, r * 1.7, r * 1.7, 0.5);
                stack(P0, bx, bz, [[r * 0.8, 0.1, st.wood2], [r, 1.0, st.wood], [r * 1.12, 1.9, st.wood], [r, 2.8, st.wood], [r * 0.8, 3.0, st.wood2]], 9, one);
                for (const y of [0.7, 2.4]) stack(P0, bx, bz, [[r * 1.02, y, st.dark], [r * 1.06, y + 0.3, st.dark]], 9, one);
            }
        }
    }
    void D0;
}

// ----- a leaderboard's stand: dark timber posts and a header, an iron bezel, candles; the screen itself (the atlas's cell i) is
// the world's (it needs the atlas) -----
function boardStand(E, bd, i) {
    const { st, P0, W0, lights } = E, F = new Fr(P0, bd.x, bd.z, bd.ry || 0), Fw = F.on(W0);
    Fw.box(0, 0.4, 0, 27, 0.8, 2.6, shade(st.wood, 0.7), { tile: 4 });
    for (const s of [-1, 1]) {
        Fw.box(s * 13.4, 8.4, 0, 1.4, 16.8, 1.6, shade(st.wood, 0.95), { tile: 4 });
        F.box(s * 13.4, 17.2, 0, 1.9, 0.8, 2.0, st.dark);
        for (const y of [3, 9, 15]) F.box(s * 13.4, y, 0, 1.7, 0.5, 1.9, st.dark);
        // a candle on each post's cap
        const [cx, cz] = F.at(s * 13.4, 0);
        candle(E, P0, cx, 17.6, cz, 0.45, 1.2);
        const [lx, lz] = F.at(s * 13.4, 0.3); lights.push([lx, 19.1, lz, 3.2, st.flame]);
    }
    F.box(0, 7.4, 0, 25, 14.0, 1.0, st.dark, { soft: !E.low });
    Fw.box(0, 14.9, 0, 26.4, 0.9, 1.5, shade(st.wood, 0.85), { tile: 4 });
    Fw.box(0, 0.9, 0.2, 25, 0.5, 1.6, shade(st.wood, 0.85), { tile: 4 });
    E.ctx.shadows.floor(bd.x, 0, bd.z, 14.8, 2.6, 0.45, { ry: bd.ry || 0, box: 0.92 });
    void i;
}

// ----- the TOP 3 podium: three steps (gold, silver, bronze), a trophy on the first, a name plate on each step's front -----
function podiumSteps(E, PA) {
    const { S0, P0, signs, low } = E, POD = podium, cols = [[0xc8a028, 0xfff0a0], [0x9aa2b2, 0xffffff], [0xa8643a, 0xffc89a]], G = [];
    POD.steps.forEach(([dd, h], i) => {
        S0.box(POD.x + dd, h / 2, POD.z, 5.2, h, POD.d, cols[i][0], { tile: 8 });
        P0.box(POD.x + dd, h + 0.08, POD.z, 5.5, 0.16, POD.d + 0.3, cols[i][1]);
        const g = new T.PlaneGeometry(4.6, 1.15), uv = g.attributes.uv;
        for (let v = 0; v < uv.count; v++) uv.setY(v, (uv.getY(v) + (2 - i)) / 3);
        g.translate(POD.x + dd, Math.max(0.62, Math.min(h - 0.75, 1.5)) + (h < 1.5 ? 0.05 : 0), POD.z + POD.d / 2 + 0.16);
        G.push(g);
    });
    trophy(S0, P0, POD.x - 0.4, POD.z, E.ctx, POD.steps[0][1] - 1.6);
    E.ctx.shadows.floor(POD.x, 0, POD.z, 10.2, 4.4, 0.45, { box: 0.9 });
    signs.add([big('TOP 3', GOLD, 112, '#1a0a14'), { t: 'the most Wins this week', c: '#ffffff', s: '#1a0a14', px: 38 }], 9, new V3(POD.x, 13.6, POD.z + 1), false, 170);
    void PA; void low;
    return G;
}

// ----- the x2 WINS trophy pad -----
function w2Pad(E) {
    const { st, P0, S0, signs } = E, x = w2Spot.x, z = w2Spot.z;
    P0.box(x, 0.1, z, 7.4, 0.2, 7.4, st.dark);
    P0.box(x, 0.18, z, 6.4, 0.2, 6.4, 0xffc21e, { glow: 1 });
    P0.box(x, 0.24, z, 4.6, 0.2, 4.6, 0xfff2a0, { glow: 2 });
    trophy(S0, P0, x, z, E.ctx, 0);
    E.ctx.shadows.floor(x, 0, z, 5.2, 5.2, 0.4, { box: 0.8 });
    signs.add([big('x2 WINS', GOLD, 112, '#1a0a14', 'crown'), { t: 'double the Wins from every door', c: '#ffffff', s: '#1a0a14', px: 38 }], 8.5, new V3(x, 12.4, z), true, 130);
}

// the cage's door on its east face (x its face, y0 its foot, z its middle; h by w)
function door(E, x, y0, z, h, w) {
    const { st, P0, low } = E;
    for (const s of [-1, 1]) P0.box(x, y0 + h / 2, z + s * w / 2, 0.5, h, 0.5, st.dark);
    for (const y of [y0 + 0.25, y0 + h * 0.36, y0 + h - 0.25]) P0.box(x, y, z, 0.42, 0.44, w, st.dark);
    for (let i = 1; i < 5; i++) P0.box(x - 0.05, y0 + h / 2, z - w / 2 + i * w / 5, 0.2, h, 0.2, shade(st.steel, 0.42), { type: 3 });
    for (const y of [y0 + 1.5, y0 + h - 1.5]) { P0.box(x + 0.22, y, z - w / 2, 0.2, 0.9, 0.85, st.metal); P0.box(x + 0.36, y, z - w / 2, 0.14, 0.2, 0.2, st.steel); }
    // the chains: a link flat to the door (a ring of four little bars), the next edge on, all the way from a corner to the lock
    const cx = x + 0.46, my = y0 + h * 0.34, n = low ? 5 : 8, link = shade(st.steel, 0.72);
    for (const [cz, cy] of [[-1, 0.6], [1, 0.6], [-1, 0.06], [1, 0.06]]) {
        const az = z + cz * w / 2, ay = y0 + h * cy, dz = z - az, dy = my - ay, L = Math.hypot(dz, dy), rx = Math.atan2(-dy, dz), p = L / n;
        for (let i = 0; i < n; i++) {
            const f = (i + 0.5) / n, lz = az + dz * f, ly = ay + dy * f - Math.sin(f * Math.PI) * 0.3, c = Math.cos(rx), s = Math.sin(rx);
            // (a bar offset across the chain by u, along it by v)
            const bar = (u, v, sy, sz, sx) => P0.box(cx + (i % 2) * 0.05, ly + u * c - v * s, lz + u * s + v * c, sx || 0.1, sy, sz, link, { rx, type: 3 });
            if (i % 2) bar(0, 0, 0.11, p * 1.3, 0.34);
            else { bar(0.15, 0, 0.1, p * 1.28); bar(-0.15, 0, 0.1, p * 1.28); if (!low) { bar(0, p * 0.62, 0.38, 0.1); bar(0, -p * 0.62, 0.38, 0.1); } }
        }
    }
    // the padlock: an old brass body hung from the crossing, its shackle, a keyhole
    const px = cx + 0.32, py = my - 0.5, brass = 0x6a4c1c;
    P0.box(px, py, z, 0.5, 1.06, 1.1, brass, { soft: true });
    P0.box(px + 0.23, py + 0.4, z, 0.09, 0.12, 0.9, shade(brass, 1.35)); P0.box(px + 0.23, py - 0.4, z, 0.09, 0.12, 0.9, shade(brass, 0.6));
    for (const s of [-1, 1]) P0.box(px, py + 0.7, z + s * 0.32, 0.17, 0.5, 0.17, link, { type: 3 });
    P0.box(px, py + 0.98, z, 0.17, 0.17, 0.8, link, { type: 3 });
    P0.box(px + 0.27, py + 0.08, z, 0.05, 0.23, 0.23, 0x0a0604, { rx: Math.PI / 4 }); P0.box(px + 0.27, py - 0.15, z, 0.05, 0.33, 0.1, 0x0a0604);
}

// ----- Clackjaw asleep in his iron cage on the plinth in the north-west corner: a stone plinth with skulls along its front, a cage of
// iron bars with a chained, padlocked door on the east face (he faces east, into the hall), bones about his feet -----
function cage(E) {
    const { Wd, st, S0, P0, D0, lights, signs, dec, low } = E, q = scorpionRest, cx0 = q.x, cz0 = q.z, cw = 20, cd = 10, ch = 12.8, cy0 = 3.42;
    S0.box(q.x, 1.6, q.z, q.w, 3.2, q.d, mixC(st.rock2, Wd.wall2, 0.4), { tile: 8 });
    E.ctx.shadows.floor(q.x, 0, q.z, q.w / 2 + 2.6, q.d / 2 + 2.6, 0.55, { box: 0.92 });
    E.ctx.bake.shade(q.x, 8, q.z, 12, 0.25);
    // a sickly light seeping out of his cage, and a candle's glow on the floor before it
    E.ctx.bake.light(cx0 + 3, 7, cz0 + 4, 0xff4a2a, 15, 0.55);
    E.ctx.bake.light(cx0 + cw / 2 + 6, 3, cz0 + 2, E.ctx.candle, 17, 0.75);
    P0.box(q.x, 3.3, q.z, q.w + 0.5, 0.26, q.d + 0.5, mixC(st.rock, st.dark, 0.3));
    P0.box(q.x, 0.4, q.z, q.w + 0.5, 0.8, q.d + 0.5, st.dark);
    // skulls along the plinth's front (south) and east faces
    for (let i = 0; i < 5; i++) dec.put(E.xN, i % 2 ? 'mask' : 'ram', q.x - q.w / 2 + 3 + i * 6, 1.7, q.z + q.d / 2 + 0.1, 2.5, 0, 1, { lift: 0.2 });
    // the cage: four posts, a frame top and bottom, bars on the four sides
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P0.box(cx0 + sx * cw / 2, cy0 + ch / 2, cz0 + sz * cd / 2, 1.0, ch, 1.0, st.dark);
    for (const sz of [-1, 1]) { P0.box(cx0, cy0 + ch, cz0 + sz * cd / 2, cw + 1, 1.0, 1.0, st.dark); P0.box(cx0, cy0 + 0.4, cz0 + sz * cd / 2, cw, 0.8, 0.8, st.dark); P0.box(cx0, cy0 + ch * 0.55, cz0 + sz * cd / 2, cw, 0.5, 0.5, st.metal); }
    for (const sx of [-1, 1]) { P0.box(cx0 + sx * cw / 2, cy0 + ch, cz0, 1.0, 1.0, cd, st.dark); P0.box(cx0 + sx * cw / 2, cy0 + 0.4, cz0, 0.8, 0.8, cd, st.dark); P0.box(cx0 + sx * cw / 2, cy0 + ch * 0.55, cz0, 0.5, 0.5, cd, st.metal); }
    const nb = low ? 8 : 13;
    const iron = shade(st.steel, 0.42);
    for (let i = 1; i < nb; i++) for (const sz of [-1, 1]) P0.box(cx0 - cw / 2 + i * cw / nb, cy0 + ch / 2, cz0 + sz * cd / 2, 0.24, ch, 0.24, iron, { type: 3 });
    // (none where the door is on the east face: the door's own bars stand there)
    for (let i = 1; i < 8; i++) for (const sx of [-1, 1]) if (sx < 0 || Math.abs(i * cd / 8 - cd / 2) > 2.4) P0.box(cx0 + sx * cw / 2, cy0 + ch / 2, cz0 - cd / 2 + i * cd / 8, 0.24, ch, 0.24, iron, { type: 3 });
    // the roof: a plate, a great ring, chains to the ceiling's beams
    P0.box(cx0, cy0 + ch + 0.7, cz0, cw + 1.6, 0.4, cd + 1.6, st.metal);
    P0.box(cx0, cy0 + ch + 1.4, cz0, 2.4, 1.0, 2.4, st.dark);
    for (const sx of [-1, 1]) P0.box(cx0 + sx * 4.2, cy0 + ch + 7, cz0, 0.3, 10, 0.3, st.metal, { rz: -sx * 0.18 });
    // the door on the east face: bars in an iron frame (he shows between them), its hinges, two chains slung across it from corner to
    // corner and a great brass padlock where they cross
    door(E, cx0 + cw / 2 + 0.45, cy0 + 0.2, cz0, 9.2, 4.8);
    // bones about his feet
    if (!low) for (let i = 0; i < 6; i++) { const a = i * 1.1, bx = cx0 + Math.cos(a) * 6.5, bz = cz0 + Math.sin(a) * 3; P0.box(bx, cy0 + 0.25, bz, 1.8, 0.3, 0.3, st.cap, { ry: a }); D0.box(bx + 0.8, cy0 + 0.3, bz, 0.5, 0.45, 0.5, st.cap); }
    // (a dull red glow on him inside)
    E.ctx.bake.light(cx0 + 2.5, cy0 + 6.5, cz0, 0xff3a1a, 10, 0.95);
    // Clackjaw himself, slumped asleep inside (his own space faces -z: turned to face east, into the hall)
    const look = (MON.scorpionLook && MON.scorpionLook(Wd)) || { shell: 0xe8e4f0, dark: 0x3a3448, rim: Wd.glow, belly: 0xf4f0f8, eye: 0xff3a3a, glowRim: 0 };
    // (in the dark behind his bars: the plainer sculpt will do)
    const sg = MON.scorpionGeo(look, true, 1);
    P0.addGeo(sg, new T.Matrix4().compose(new V3(cx0 - 0.4, cy0, cz0), new T.Quaternion().setFromAxisAngle(new V3(0, 1, 0), -Math.PI / 2), new V3(1.3, 1.3, 1.3)), 0);
    sg.dispose();
    lights.push([cx0 - cw / 2 - 1, cy0 + ch + 2, cz0, 4, st.flame]);
    signs.add([big('CLACKJAW', RED, 104, '#1a0606'), { t: 'asleep... for now. Shhh!', c: '#ffffff', s: '#1a0a14', px: 38 }], 14, new V3(cx0, cy0 + ch + 5.4, cz0 + 2), false, 150);
}

// ----- a booth in its own frame (front towards +z): the dais, the back wall, the side walls, the gabled roof with tattered awnings,
// the posts and lanterns, the counter. o: { counter: the counter's colours } -----
function boothShell(E, q, o) {
    const { Wd, st, S0, P0, W0, lights, low } = E, F = new Fr(P0, q.x, q.z, boothRy(q)), Fs = F.on(S0), Fw = F.on(W0);
    const plank = mixC(st.wood, Wd.wall2, 0.2), dark = shade(st.wood, 0.62);
    { const [bx, bz] = F.at(0, -1.4); E.ctx.shadows.floor(bx, 0, bz, 15.8, 11.2, 0.5, { ry: boothRy(q), box: 0.95 }); const [sx2, sz2] = F.at(0, -3.5); E.ctx.bake.shade(sx2, 7.5, sz2, 12, 0.32); }
    Fw.box(0, 0.17, -1.4, 28, 0.34, 18.6, shade(st.wood, 0.72), { tile: 4 });
    // the back wall: plaster, a timber frame round it
    Fs.box(0, 5, -8, 24, 10, 3, Wd.wall, { tile: 8 });
    Fw.box(0, 1.0, -6.4, 24.2, 2, 0.3, plank, { tile: 4 });
    for (const sx of [-1, 1]) Fw.box(sx * 12, 5.2, -6.3, 0.9, 10.4, 0.5, dark, { tile: 4 });
    Fw.box(0, 10.1, -6.3, 24.9, 0.9, 0.6, dark, { tile: 4 });
    // the side walls: planks, a post at the front
    for (const sx of [-1, 1]) {
        Fw.box(sx * 11.7, 3.1, -3.2, 1.2, 6.2, 9.2, plank, { tile: 4 });
        Fw.box(sx * 11.7, 9.5, 5.6, 1.5, 10, 1.5, shade(st.wood, 0.95), { tile: 4 });
        for (const y of [2, 8, 11]) F.box(sx * 11.7, y, 5.6, 1.8, 0.5, 1.8, st.dark);
        // a lantern on the post: an iron cage round a candle
        F.box(sx * 11.7, 8.2, 6.7, 1.3, 0.3, 1.3, st.dark); F.box(sx * 11.7, 6.7, 6.7, 1.3, 0.3, 1.3, st.dark);
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.box(sx * 11.7 + dx * 0.54, 7.45, 6.7 + dz * 0.54, 0.12, 1.25, 0.12, st.dark);
        const [lx, lz] = F.at(sx * 11.7, 6.7); candle(E, P0, lx, 6.82, lz, 0.24, 0.5); lights.push([lx, 7.4, lz, 4, st.flame]);
    }
    // the roof: two slopes meeting at a ridge, dark boards, a bone fringe along the eaves
    const rise = 5.8, run = 7.4, ang = Math.atan2(rise, run), L = Math.hypot(rise, run) + 0.5;
    for (const s of [-1, 1]) {
        Fw.box(0, 10.6 + rise / 2, -1.4 + s * run / 2 * 1.0, 26.4, 0.7, L, shade(st.wood2, 1.1), { rx: s * ang, tile: 4 });
        for (let i = 0; i < 12; i++) F.box(-12 + i * 2.18, 10.85, -1.4 + s * (run + 0.1), 1.2, 0.5, 0.2, st.cap);
    }
    F.box(0, 16.5, -1.4, 26.6, 0.8, 0.9, st.dark);
    // tattered awnings along the front eave
    for (let i = 0; i < 13; i++) {
        const h = 0.8 + ((i * 7) % 5) * 0.25, c = i % 2 ? st.cloth : st.cloth2;
        F.box(-12 + i * 2.0, 10.4 - h / 2, 6.2, 1.3, h, 0.14, c, { rz: ((i % 3) - 1) * 0.05 });
    }
    // the counter: a plank front with braces, a dark top, a lip
    const cc = o && o.counter ? o.counter : shade(st.wood, 0.85);
    Fw.box(0, 2.1, 3, 21.6, 4.2, 4.4, cc, { tile: 4 });
    F.box(0, 4.4, 3, 22.4, 0.4, 5.0, shade(st.wood, 0.6));
    for (let i = -4; i <= 4; i++) Fw.box(i * 2.4, 2.1, 5.25, 0.3, 4.0, 0.14, dark, { tile: 4 });
    for (const sx of [-1, 1]) F.box(sx * 5.4, 2.1, 5.3, 12, 0.5, 0.2, dark, { rz: sx * 0.32 });
    F.box(0, 0.5, 5.3, 21.8, 0.8, 0.2, dark);
    return F;
}

// ----- Mortis: a tall skeleton behind the counter, a ragged violet cloak hung behind his bones, a skull in a cowl with glowing green eyes,
// long bone arms, one holding up a lantern of green fire, a staff topped with a green flame in the other hand (his parts bob a little,
// the way a keeper breathes) -----
function mortis(E, F) {
    const { st, low, lights } = E, bone = 0xe6dcc0, robe = 0x4a3c66, robe2 = 0x5a4a7a, lz = keeperLocalZ, bob = 3.12;
    // the cloak hung behind him, ragged along its foot, a cape over each shoulder
    F.box(0, 7.4, lz - 1.1, 5.8, 8.6, 0.5, robe, { glow: bob });
    for (let i = -2; i <= 2; i++) F.box(i * 1.15, 2.9, lz - 1.1, 1.0, 1.5 + ((i * 3 + 9) % 3) * 0.55, 0.5, robe2, { glow: bob });
    for (const s of [-1, 1]) F.box(s * 2.5, 8.4, lz - 0.3, 1.9, 2.8, 1.7, robe2, { rz: -s * 0.3, soft: true, glow: bob });
    // the bones: a spine, a ribcage (four pairs of ribs), collar bones, a neck
    F.box(0, 6.5, lz - 0.2, 0.6, 3.6, 0.6, bone, { glow: bob });
    for (let i = 0; i < 4; i++) F.box(0, 5.5 + i * 0.7, lz + 0.3, 3.0 - Math.abs(i - 1.5) * 0.4, 0.28, 1.5, bone, { glow: bob });
    F.box(0, 8.3, lz, 4.0, 0.34, 0.7, bone, { glow: bob });
    F.box(0, 8.9, lz, 0.55, 0.9, 0.55, bone, { glow: bob });
    // the skull in its cowl: eye sockets, glowing green eyes, a nose, a jaw of teeth
    F.box(0, 10.3, lz + 0.2, 2.6, 2.5, 2.3, bone, { soft: true, glow: bob });
    F.box(0, 9.0, lz + 0.45, 1.9, 0.9, 1.7, shade(bone, 0.9), { glow: bob });
    for (const s of [-1, 1]) { F.box(s * 0.62, 10.5, lz + 1.38, 0.82, 0.9, 0.2, 0x0a0810, { glow: bob }); F.box(s * 0.62, 10.5, lz + 1.52, 0.46, 0.5, 0.14, 0x7aff8a, { glow: 1 }); }
    F.box(0, 9.85, lz + 1.4, 0.36, 0.55, 0.16, 0x0a0810, { glow: bob });
    for (let i = -2; i <= 2; i++) F.box(i * 0.32, 8.95, lz + 1.32, 0.2, 0.44, 0.12, 0x14101a, { glow: bob });
    F.box(0, 11.7, lz - 0.2, 3.6, 0.6, 3.2, robe, { glow: bob });
    for (const s of [-1, 1]) F.box(s * 1.75, 10.4, lz - 0.1, 0.55, 2.7, 2.7, robe, { glow: bob });
    // arms: his left (ours -x) raised, a lantern hung from the hand; the other rests its bony hand on the counter
    const arm = (s, up) => {
        const sx = s * 2.4;
        F.box(sx, 7.5, lz + 0.35, 0.5, 2.4, 0.5, bone, { rx: up ? -0.55 : -0.3, glow: bob });
        F.box(sx + s * 0.1, 5.7, lz + (up ? 2.0 : 1.5), 0.44, 3.0, 0.44, bone, { rx: up ? -1.1 : -1.0, glow: bob });
        for (let j = 0; j < 4; j++) F.box(sx + s * 0.1 + (j - 1.5) * 0.2, up ? 5.5 : 4.9, lz + (up ? 3.5 : 3.0), 0.13, 0.13, 0.9, bone, { glow: bob });
    };
    arm(-1, true); arm(1, false);
    // the lantern: an iron cage round a ball of green fire
    const lx = -2.7, ly = 5.8, lzz = lz + 3.9;
    F.box(lx, ly + 1.6, lzz, 0.12, 0.9, 0.12, st.dark); F.box(lx, ly + 1.1, lzz, 2.0, 0.22, 2.0, st.dark); F.box(lx, ly - 1.5, lzz, 2.0, 0.22, 2.0, st.dark);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.box(lx + dx * 0.92, ly - 0.2, lzz + dz * 0.92, 0.16, 2.5, 0.16, st.dark);
    F.box(lx, ly - 0.2, lzz, 1.4, 1.9, 1.4, 0x7aff8a, { glow: 2 });
    const [wx, wz] = F.at(lx, lzz); lights.push([wx, ly, wz, 7.5, 0x7aff8a]);
    // a tall staff in the other hand, a bone knob on top and a little green flame over it
    F.box(3.3, 6.4, lz + 2.2, 0.3, 12.8, 0.3, st.wood);
    F.box(3.3, 13.2, lz + 2.2, 1.0, 0.9, 1.0, bone); F.box(3.3, 14.0, lz + 2.2, 0.5, 0.7, 0.5, 0x7aff8a, { glow: 1 });
    lights.push([F.at(3.3, lz + 2.2)[0], 14.0, F.at(3.3, lz + 2.2)[1], 3, 0x7aff8a]);
    void low;
}
const keeperLocalZ = -3.5;

// a jar's glass: what's in it glowing dully through, deep at the foot
const glass = (st, c, k) => shade(mixC(st.glass, c, 0.7), k);

// ----- Mortis's Items Shop: the booth, shelves of jars (glowing) and hanging bundles on the back wall, a counter of potions, a big
// open book, a skull, candles; Mortis behind it -----
function shop(E) {
    const { Wd, st, P0, D0, W0, dec, lights, signs, low, R } = E, q = itemShop, F = boothShell(E, q, { counter: shade(st.wood, 0.78) }), Fw = F.on(W0), Fd = F.on(D0);
    // shelves on the back wall: three boards, jars on them
    const JC = [0x7aff9a, 0xff7aa8, 0xffd23a, 0x7ad8ff, 0xc87aff, 0xff9a3a, 0xf0e8d0];
    for (const y of [3.6, 6.4, 9.0]) {
        Fw.box(0, y, -6.1, 22, 0.4, 1.4, shade(st.wood, 0.7), { tile: 4 });
        for (let i = 0; i < (low ? 6 : 10); i++) {
            const x = -9.6 + i * (low ? 3.8 : 2.1) + ((y * 7 + i * 3) % 2) * 0.3, c = JC[(i * 3 + Math.round(y)) % JC.length], h = 1.1 + ((i + Math.round(y)) % 3) * 0.4;
            F.stack(x, -6.0, [[0.52, y + 0.2, glass(st, c, 0.22)], [0.58, y + 0.8, glass(st, c, 0.55)], [0.58, y + 0.2 + h, glass(st, c, 0.36)], [0.3, y + 0.3 + h, shade(st.cap, 0.45)]], 7, one, 1, 1);
        }
    }
    // a ram skull and a couple of trinkets on the back wall above, bunches of dead herbs hanging from the roof's beam
    { const [bx, bz] = F.at(0, -6.4), nn = F.n(0, 1); dec.put(E.xW, 'ram', bx, 12.3, bz, 4.4, nn[0], nn[1], { lift: 0.25 }); }
    if (!low) for (let i = 0; i < 5; i++) { const x = -9 + i * 4.5; Fd.box(x, 9.6, 5.8, 0.14, 1.4, 0.14, st.metal); Fd.box(x, 8.5, 5.8, 0.7, 1.5, 0.7, st.leaf2, { rz: 0.1 * (i - 2), soft: true }); }
    // the counter's top: potions of every colour, a skull, a book open on a stand, a scale, candles
    for (let i = 0; i < 7; i++) {
        const x = -9.4 + i * 1.8 + ((i * 5) % 3) * 0.2, c = JC[(i * 2) % JC.length], z = 3.9 + (i % 2) * 1.1;
        F.stack(x, z, [[0.5, 4.6, glass(st, c, 0.25)], [0.62, 5.2, glass(st, c, 0.66)], [0.6, 5.9, glass(st, c, 0.42)], [0.28, 6.3, glass(st, c, 0.24)], [0.3, 6.7, shade(st.cap, 0.55)]], 7, one, 1, 1);
        // (a glint on its shoulder)
        if (!low) F.box(x - 0.22, 5.62, z + 0.58, 0.09, 0.46, 0.04, mixC(c, 0xffffff, 0.6), { glow: 1 });
    }
    F.box(6.2, 5.4, 3.0, 1.8, 1.6, 1.8, 0xcfc4a8, { soft: true }); F.box(6.2, 5.0, 3.9, 1.2, 0.7, 0.4, 0xcfc4a8); for (const s of [-1, 1]) F.box(6.2 + s * 0.45, 5.7, 3.9, 0.4, 0.4, 0.1, 0x0a0810);
    F.box(1.0, 5.0, 4.2, 3.2, 0.3, 2.2, 0x6a4a2a, { rx: -0.25 }); F.box(0.2, 5.28, 4.2, 1.5, 0.08, 2.0, 0xd6caa8, { rx: -0.25 }); F.box(1.8, 5.28, 4.2, 1.5, 0.08, 2.0, 0xe0d6b6, { rx: -0.25 });
    for (const [x, h] of [[9.6, 1.6], [9.0, 1.0], [-10.0, 1.2]]) { const [lx, lz] = F.at(x, 3.2); candle(E, P0, lx, 4.6, lz, 0.27, h); lights.push([lx, 4.7 + h + 0.4, lz, 2.4, st.flame]); }
    // Mortis
    mortis(E, F.on(P0));
    // the sign: a timber board under the eaves' front, the title floating over it
    { const [sx, sz] = F.at(0, 5.0); signs.add([big('ITEMS SHOP', GOLD, 118, '#1a0a14'), { t: "Mortis's trinkets: more Speed, for good", c: '#ffffff', s: '#1a0a14', px: 38 }], 14.5, new V3(sx, 22.5, sz), false, 170); }
    void Wd; void R;
}

// ----- the Upgrade bench: a witch's workbench: the upgrades on the counter (boots, a vial, a spell book, a spring, a bone, a pouch), a
// cauldron bubbling green at one end, jars and herbs on the shelves behind -----
function bench(E) {
    const { Wd, st, P0, D0, W0, lights, signs, low } = E, q = tongueBar, F = boothShell(E, q, { counter: shade(st.wood, 0.8) }), Fw = F.on(W0), Fd = F.on(D0);
    for (const y of [4.0, 7.0]) Fw.box(0, y, -6.1, 22, 0.4, 1.4, shade(st.wood, 0.7), { tile: 4 });
    for (let i = 0; i < (low ? 5 : 9); i++) { const x = -9.4 + i * (low ? 4.6 : 2.3), y = i % 2 ? 7.2 : 4.2, c = [0x8aff9a, 0xc87aff, 0xffb43a][i % 3]; F.stack(x, -6.0, [[0.5, y, glass(st, c, 0.22)], [0.6, y + 0.6, glass(st, c, 0.55)], [0.6, y + 1.5, glass(st, c, 0.34)], [0.3, y + 2.0, shade(st.cap, 0.45)]], 7, one, 1, 1); }
    // on the counter: a pair of ghostly boots, a vial of green serum, a spell book, a coiled spring, a long bone, a pouch
    F.box(-8.4, 5.0, 3.0, 2.2, 0.8, 1.0, 0xe8e0f0, { soft: true }); F.box(-7.8, 5.9, 3.0, 1.0, 1.2, 0.9, 0xe8e0f0, { soft: true }); F.box(-8.4, 5.25, 3.0, 2.3, 0.2, 1.1, 0x8aff9a, { glow: 1 });
    F.stack(-4.8, 3.2, [[0.5, 4.6, glass(st, 0x8aff9a, 0.3)], [0.62, 5.2, glass(st, 0x8aff9a, 0.75)], [0.62, 6.6, glass(st, 0x8aff9a, 0.45)], [0.26, 7.1, shade(st.cap, 0.55)]], 8, one, 1, 1);
    F.box(-1.4, 5.0, 3.2, 2.4, 0.6, 1.8, 0x6a2a8a, { soft: true }); F.box(-1.4, 5.35, 3.2, 2.2, 0.1, 1.6, 0xe0d6b6); F.box(-1.4, 5.0, 3.2, 2.5, 0.2, 0.3, 0xd8b45a);
    for (let i = 0; i < 4; i++) F.stack(1.8, 3.2, [[0.9, 4.6 + i * 0.7, st.steel], [0.9, 4.8 + i * 0.7, st.steel]], 8, one);
    F.box(1.8, 7.5, 3.2, 1.6, 0.3, 1.6, st.steel);
    F.box(4.6, 5.0, 3.2, 3.2, 0.5, 0.5, st.cap, { ry: 0.3 }); for (const s of [-1, 1]) F.box(4.6 + s * 1.5, 5.0, 3.2 + s * 0.4, 0.9, 0.9, 0.9, st.cap, { soft: true });
    F.stack(7.4, 3.2, [[1.0, 4.6, 0x6a4a2a], [1.3, 5.6, 0x7a5a3a], [0.5, 6.6, 0x6a4a2a], [0.9, 6.8, 0x7a5a3a]], 8, one);
    // the cauldron at the right end of the counter, its goo glowing
    F.stack(9.6, 3.0, [[0.9, 4.6, st.dark], [2.0, 5.4, st.metal], [2.3, 6.6, st.dark], [2.0, 7.2, st.metal]], 10, one);
    F.stack(9.6, 3.0, [[1.9, 7.1, 0x8aff9a], [1.9, 7.25, 0x8aff9a]], 10, one, 1, 1);
    for (let i = 0; i < 3; i++) F.box(9.0 + i * 0.6, 7.9 + i * 0.7, 2.8 + (i % 2) * 0.8, 0.7 - i * 0.12, 0.7 - i * 0.12, 0.7 - i * 0.12, 0xc8ffd0, { glow: 2, soft: true });
    { const [lx, lz] = F.at(9.6, 3.0); lights.push([lx, 8.0, lz, 5, 0x8aff9a]); }
    // an anvil on the dais beside the counter
    if (!low) { Fd.box(-9.6, 1.0, -2.0, 2.4, 1.2, 1.4, st.dark); Fd.box(-9.6, 2.0, -2.0, 3.6, 0.8, 1.6, st.metal); Fd.box(-8.0, 2.0, -2.0, 1.6, 0.5, 1.0, st.metal); }
    { const [sx, sz] = F.at(0, 5.0); signs.add([big('UPGRADE BENCH', LIME, 106, '#06220a'), { t: 'more Speed, XP and Wins, for good', c: '#ffffff', s: '#1a0a14', px: 38 }], 14, new V3(sx, 25.5, sz), false, 150); }
    void Wd;
}

// ----- the Rebirth altar: a stone altar for a counter with candles along it, an offering bowl and bones, a rune ring of light, a great
// orb of pink fire turning over it in a cage of rings; tall candelabras either side -----
function altar(E, reb) {
    const { Wd, st, S0, P0, lights, signs, low, D } = E, q = upgradeShed, F = boothShell(E, q, { counter: st.rock2 }), Fs = F.on(S0);
    // the altar stone: a slab with a carved front, a step up to it
    Fs.box(0, 1.8, 3, 20, 3.6, 4.0, mixC(st.rock, Wd.wall2, 0.35), { tile: 8 });
    F.box(0, 4.5, 3, 21.2, 0.5, 4.8, mixC(st.rock, st.dark, 0.35));
    for (let i = -3; i <= 3; i++) F.box(i * 3, 2.0, 5.05, 1.4, 3.0, 0.14, st.rock2);
    // candles along the back edge of the slab, a few lit
    for (let i = 0; i < 9; i++) { const x = -9.6 + i * 2.4, h = 0.9 + ((i * 7) % 4) * 0.5, [lx, lz] = F.at(x, 1.8); candle(E, P0, lx, 4.72, lz, 0.29, h); if (i % 2 === 0) lights.push([lx, 5.0 + h, lz, 2.4, st.flame]); }
    // an offering bowl and bones
    F.stack(-3.4, 3.8, [[0.7, 4.75, st.dark], [1.5, 5.4, st.metal], [1.6, 5.9, st.steel]], 10, one); F.stack(-3.4, 3.8, [[1.4, 5.8, 0xff7ac8], [1.4, 5.9, 0xff7ac8]], 10, one, 1, 1);
    for (let i = 0; i < 3; i++) F.box(3 + i * 1.2, 4.95, 3.8 + (i % 2) * 0.6, 2.0, 0.3, 0.3, st.cap, { ry: i * 0.9 });
    F.box(6.8, 5.3, 3.4, 1.4, 1.4, 1.4, 0xcfc4a8, { soft: true });
    // the rune ring on the dais and the orb in its cage, turning over the altar
    { const [cx, cz] = F.at(0, 3.0); decal(D, 3, cx, 4.78, cz, 4.2, 4.2, 0xff5ac8, 0, 1, 0); }
    const oy = 6.9, [ox, oz] = F.at(0, -0.6);
    P0.box(ox, oy, oz, 2.6, 2.6, 2.6, 0xff7ac8, { glow: 2, rx: Math.PI / 4, rz: Math.PI / 4 });
    P0.box(ox, oy, oz, 1.6, 1.6, 1.6, 0xffe0f4, { glow: 2, rx: Math.PI / 4, rz: Math.PI / 4 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; F.box(Math.cos(a) * 3.0, oy + Math.sin(a) * 3.0, -0.6, 0.6, 0.6, 0.6, st.bulbs[i % st.bulbs.length], { glow: 1, rz: a + Math.PI / 4 }); }
    for (const sx of [-1, 1]) F.box(sx * 3.9, oy - 0.6, -0.6, 0.34, 6.8, 0.34, st.metal);
    F.box(0, oy + 2.8, -0.6, 8.2, 0.34, 0.34, st.metal); F.box(0, oy - 4.0, -0.6, 8.2, 0.34, 0.34, st.metal);
    lights.push([ox, oy, oz, 7, 0xff5ac8]);
    // candelabras at the corners of the dais
    for (const sx of [-1, 1]) { const [cx, cz] = F.at(sx * 12.6, 6.2); P0.box(cx, 3.6, cz, 0.5, 7.2, 0.5, st.metal); P0.box(cx, 7.5, cz, 1.4, 0.3, 1.4, st.dark); candle(E, P0, cx, 7.65, cz, 0.3, 1.55); lights.push([cx, 9.6, cz, 3, st.flame]); E.ctx.shadows.floor(cx, 0, cz, 1.2, 1.2, 0.4); }
    { const [sx, sz] = F.at(0, 5.0); signs.add(reb ? [big('REBIRTH', PINK, 118, '#2a0a24'), { t: 'start again stronger: a bigger multiplier, for good', c: '#ffffff', s: '#2a0a24', px: 36 }] : [big('UPGRADES', AQUA, 118, '#06142a'), { t: 'upgrades: more Speed, XP and Wins', c: '#ffffff', s: '#06142a', px: 36 }], 13, new V3(sx, 25.5, sz), false, 150); }
    void low;
}

// ----- the WORLDS portal: a stone arch in the south wall, its stones wedged round a swirl; a keystone with a skull; candles on the steps -----
function portal(E) {
    const { Wd, st, S0, P0, D, E: Eq, lights, signs, dec, low } = E, p = worldsPortal;
    const stone = mixC(st.rock, Wd.wall2, 0.3), stone2 = shade(stone, 0.8);
    for (const sx of [-1, 1]) {
        S0.box(p.x + sx * 8, 10, p.z, 2.6, 20, 2.6, stone, { tile: 8 });
        P0.box(p.x + sx * 8, 0.9, p.z, 3.8, 1.8, 3.8, stone2);
        for (let j = 0; j < 4; j++) P0.box(p.x + sx * 8, 3.5 + j * 4.6, p.z, 2.8, 0.4, 2.8, stone2);
        P0.box(p.x + sx * 8, 20.4, p.z, 3.2, 0.8, 3.2, stone2);
        // a candle cluster at its foot
        for (const [dx, dz, h] of [[0, 0, 1.1], [0.62, -0.42, 0.7], [-0.4, -0.6, 0.45]]) candle(E, P0, p.x + sx * 10.6 + sx * dx, 0, p.z + 1.2 + dz, 0.3, h);
        lights.push([p.x + sx * 10.6, 1.8, p.z + 1.2, 3, st.flame]);
        E.ctx.shadows.floor(p.x + sx * 8, 0, p.z, 3.1, 3.1, 0.55); E.ctx.shadows.floor(p.x + sx * 10.5, 0, p.z + 0.8, 1.7, 1.7, 0.4);
    }
    // the arch: wedge blocks round a half circle (inner radius 6.7), a keystone on top
    const N = low ? 10 : 14, ri = 6.7, ro = 9.6, cy = 13.2;
    for (let i = 0; i < N; i++) {
        const a = (i + 0.5) / N * Math.PI, rm = (ri + ro) / 2, w = Math.PI * rm / N + 0.15, key = i === Math.floor(N / 2) || i === Math.floor((N - 1) / 2);
        P0.box(p.x + Math.cos(a) * rm, cy + Math.sin(a) * rm, p.z, ro - ri, w, 3.0, key ? mixC(stone, st.cap, 0.4) : i % 2 ? stone : stone2, { rz: a, soft: !low });
    }
    // (the corners above the arch, filled up to a flat top)
    for (const sx of [-1, 1]) S0.box(p.x + sx * 8.1, 17.2, p.z, 3.3 * 1.0, 6.4, 2.8, stone, { tile: 8 });
    S0.box(p.x, 21.6, p.z, 21.6, 2.4, 2.8, stone, { tile: 8 }); P0.box(p.x, 23.0, p.z, 22.6, 0.6, 3.4, stone2);
    // a skull on the keystone
    dec.put(E.xS, 'ram', p.x, 20.8, p.z - 1.45, 5.5, 0, -1, { lift: 0.1 });
    dec.put(E.xS, 'ram', p.x, 20.8, p.z + 1.45, 5.5, 0, 1, { lift: 0.1 });
    // the swirl itself: both faces, and the additive glow over it
    portalDecal(D, p.x, 0.3, p.z, 13.6, 17.6, Wd.glow, 0xffffff);
    energyQuad(Eq, 3, p.x, 0.3, p.z + 0.1, 13.4, 17.4, Wd.glow, 0xffffff, 0.32, 17.4 / 13.4);
    // the title and the locked/open line (the world's: it changes) are signs; the title's here
    signs.add([big('WORLDS', AQUA, 118, '#06142a')], 13, new V3(p.x, 30.6, p.z), false, 170);
    E.ctx.bake.light(p.x, 9, p.z - 3.5, Wd.glow, 24, 0.7);
}

// ----- the treadmills: a belt between two rails, each in its own colours, its console at the south end (by the wall; the runner faces
// it and the wall), a sign over it saying what a step on it is worth and (for a shut one) what opens it. Returns the signs' handles -----
function treadmills(E) {
    const { st, S0, P0, D, signs, low } = E, out = [];
    POSTS.forEach((c, i) => {
        const s = postSpot(i), bw = BELT.w, bl = BELT.l, cz = s.z + bl / 2 + 0.9;
        S0.box(s.x, 0.06, s.z, bw + 2.4, 0.12, bl + 1.2, st.dark, { tile: 8 });
        E.ctx.shadows.floor(s.x, 0, s.z + 0.5, bw / 2 + 2.6, bl / 2 + 2.0, 0.42, { box: 0.9 });
        for (const sx of [-1, 1]) {
            P0.box(s.x + sx * (bw / 2 + 0.45), 0.32, s.z, 0.9, 0.64, bl + 0.4, c.c, { soft: true });
            P0.box(s.x + sx * (bw / 2 + 0.45), 0.66, s.z, 0.3, 0.06, bl - 0.6, c.c2, { glow: 1 });
            // the handrail: a bar back from the console at the runner's hip height, with its stand
            for (let j = 0; j < 4; j++) P0.box(s.x + sx * (bw / 2 + 0.3), 4.2, cz - 0.95 - j * 0.85, 0.42, 0.42, 0.86, j % 2 ? st.steel : c.c);
            P0.box(s.x + sx * (bw / 2 + 0.3), 4.2, cz - 4.15, 0.6, 0.6, 0.3, c.c2, { glow: 1 });
        }
        for (const ez of [s.z - bl / 2, s.z + bl / 2]) P0.box(s.x, 0.2, ez, bw + 0.2, 0.4, 0.6, shade(c.c, 0.7), { soft: true });
        // (the belt: its slats run north, under a runner facing south: aux 1 turns them round)
        const bIdx = decal(D, 4, s.x, 0.14, s.z, bw / 2, bl / 2, c.c, c.c2, 1, 1);
        P0.box(s.x, 0.95, cz - 0.15, bw + 1.4, 1.9, 1.9, shade(c.c, 0.75), { soft: true });
        P0.box(s.x, 1.5, cz - 1.12, bw + 0.2, 0.16, 0.1, c.c2, { glow: 1 });
        for (const sx of [-1, 1]) P0.box(s.x + sx * (bw / 2 + 0.2), 3.5, cz - 0.45, 0.9, 3.6, 0.9, shade(c.c, 0.9), { soft: true, rx: 0.16 });
        // the console: tilted back from the runner (its top toward the wall), a lit screen on its face
        const ca = 0.62, cy = 5.7, czc = cz - 0.75, ny = Math.sin(ca), nz = -Math.cos(ca), uy = Math.cos(ca), uz = Math.sin(ca);
        P0.box(s.x, cy, czc, bw + 1.8, 2.2, 0.9, c.c, { soft: true, rx: ca });
        P0.box(s.x, cy + uy * 1.15, czc + uz * 1.15, bw + 2, 0.3, 1, c.c2, { glow: 1, rx: ca });
        P0.box(s.x, cy + uy * 1.15 + 0.3, czc + uz * 1.15 + 0.2, bw + 2.2, 0.35, 1.2, shade(c.c, 1.25), { soft: true });
        // a little skull on the console's crown
        P0.box(s.x, cy + uy * 1.15 + 1.0, czc + uz * 1.15 + 0.3, 1.5, 1.3, 1.3, st.cap, { soft: true }); for (const e of [-1, 1]) P0.box(s.x + e * 0.34, cy + uy * 1.15 + 1.1, czc + uz * 1.15 - 0.3, 0.4, 0.4, 0.2, 0x0a0810);
        const sw = 2.9, sh = 0.78, fyy = cy + ny * 0.47, fzz = czc + nz * 0.47;
        const sIdx = decalUp(D, 5, [s.x + sw, fyy - uy * sh, fzz - uz * sh], [s.x - sw, fyy - uy * sh, fzz - uz * sh], [s.x - sw, fyy + uy * sh, fzz + uz * sh], [s.x + sw, fyy + uy * sh, fzz + uz * sh], shade(c.c, 0.6), c.c2, 1, i);
        const sign = signs.add([big(CF.postLabel(c), i < 7 ? LIME : PINK, 76, '#10300a', 'bolt'), { t: c.name, c: '#ffffff', s: '#1a0a14', px: 36 }], 8.5, new V3(s.x, 10.2, cz), false, 96);
        out.push({ name: sign, i, open: null, bIdx, sIdx, label: CF.postLabel(c), want: null });
    });
    void low;
    return out;
}

// ----- the whole Foyer. E: { wi, Wd, st, R, low, opts, signs, lights, D, E (energy quads), S0 P0 D0 C0 Q0 W0 (kits), dec (Decor), xN xW xE xS (its
// decor kits), ctx (what trophy() reads), BA, PA (the boards' and the podium's atlases) }. Returns what the world needs of it -----
export function buildFoyer(E) {
    const { Wd, st, P0, D0, S0, signs, lights, D, low, opts } = E;
    shell(E);
    dais(E);
    for (const [x, z] of LAMPS) lampPost(E, x, z);
    props(E);
    // the FREE GIFT chest by the spawn, turned to face it, its light glowing
    giftCrate(P0, D0, giftSpot.x, giftSpot.z, giftSpot.x < 0 ? 0.95 : -0.95, low, Wd, st);
    E.ctx.shadows.floor(giftSpot.x, 0, giftSpot.z, 3.6, 3.0, 0.5, { ry: giftSpot.x < 0 ? 0.95 : -0.95, box: 0.85 });
    halo(E.E, giftSpot.x, 3.2, giftSpot.z, 5, 0xffd23a, 0.6);
    signs.add([big('FREE GIFT', GOLD, 104, '#1a0a14')], 7.5, new V3(giftSpot.x, 7.6, giftSpot.z), true, 90);
    w2Pad(E);
    cage(E);
    shop(E);
    bench(E);
    altar(E, !!opts.rebirth);
    portal(E);
    signs.add([big('THE NIGHTMARE RUN', GOLD, 108, '#1a0a14'), { t: 'every step is +1 Speed: clack your way out!', c: '#ffffff', s: '#1a0a14', px: 36 }], 18, new V3(0, 45.6, 45), false, 340);
    const postSigns = treadmills(E);
    boards.forEach((bd, i) => boardStand(E, bd, i));
    const podG = podiumSteps(E, E.PA);
    void S0; void D0; void lights; void D;
    return { postSigns, podG };
}
export { keeperSpot };
