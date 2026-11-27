// A world of Fright Keys on screen (shared/world.js has where everything stands): the Foyer, a great haunted hall (lobby.js: its keycap
// carpet, the boards, Mortis's Items Shop, the Upgrade bench and the Rebirth altar, Clackjaw asleep in his iron cage, the Worlds portal
// and the treadmills along the south wall), and through the course's mouth the Nightmare Run: a long haunted keyboard hall, one room a
// stage, a timber wall with an X-braced doorway between each two (a STAGE N plate over it with the stage's name and its skulls, a
// Recommended Level board before it). Every room: dark plaster over a timber wainscot, a ceiling of beams, flickering sconces, cobwebs,
// and the walls hung thick with trinkets (decor.js); every stage's keycaps their own colourway (shared/config.js keywayOf).
// Static things are merged per stretch (the Foyer, each stage) into batches: panels (a texture of worn plaster), timber (a texture of
// planks), props (lit, glowing, swaying), the wall decor (one atlas, cut out). Everything that glows or moves is one draw for the
// whole world: the pits, boosts, plates, belts (decals), portals and halos (energy), the beacons; the lasers and the rest that
// moves are stagefx.js's.
import { T, V3, scene, matte, texFrom, fitFont, prompts, drawLines, linesHeight, groundAt, GROUND_Y, MOODS, setIndoors, leaveIndoors } from './engine.js';
import { Kit, glowVCMaterial, nearFade, batchKits, rng } from './geo.js';
import { buildBlobs, releaseBlobs } from './blobs.js';
import { Signs, big, GOLD, LIME, WHITE, RED, AQUA, PINK, drawSkull } from './signs.js';
import { Decor } from './decor.js';
import { buildFoyer, foyerKeyless } from './lobby.js';
import { CU } from './clock.js';
import { buildJelly, keyRows, setKeyLegend, KEY_TOP, richKey } from './keycaps.js';
import { buildStageFx, laserColors } from './stagefx.js';
import { LightBake, litMaterial } from './lightfield.js';
import { plasterTexture, woodTexture, flagstoneTexture, grainNoise } from './textures.js';
import { buildPitLava, setLavaWorld, lavaColour } from './lava.js';
import { buildFlames, buildMotes, buildEmbers, Shadows, Mist } from './atmos.js';
import { buildSprings } from './springs.js';
import * as SW from '../../shared/world.js';
import * as SG from '../../shared/stages.js';
import * as CF from '../../shared/config.js';
// (the shared data read through their namespaces: what the stages no longer use may lose its exports while they change)
const { W, tongueBar, upgradeShed, itemShop, shopPrompt, boothAt, worldsPortal, boards, wallZ, postSpot, BELT, POST_R, hubFor, northEnd, endPortal, stagePlan, bladeAt, SLIDER, STAGE_TYPES, floorY, archY, slopeAt, RAMP, HILL } = SW;
const stageTypeOf = (w, k) => SW.stageType(w, k);
const slopeOf = (ctx, z) => slopeAt(ctx.w | 0, z);
// (where things stand in the Foyer that only the art and its prompts need: the gift chest, the x2 WINS pad)
const GIFT_AT = SW.giftSpot || { x: -16, z: 90 }, W2P = SW.w2Spot || { x: 30, z: 62, r: 5 };
const BOARD_TITLE = { speed: 'TOP SPEED', wins: 'TOP WINS', stage: 'HIGHEST STAGE' };
const { SWEEP, BALL, JWALL, inRect } = SG;
// a spike press's size (stagefx.js draws the press itself; here, its plate on the floor and the gantry it hangs from)
const CRUSH = SG.CRUSH || { d: 7, spike: 1.8, slab: 3, up: 15.5 };
const { WORLDS, WALLS_N, POSTS, stageName, fmt } = CF;
// the Level a stage is laid out for (its "Recommended Level" holo)
const recLevel = (w, k) => (CF.recLevel ? CF.recLevel(w, k) : k + 1);

export const shade = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
export const mixC = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k).getHex();
const tc = new T.Color();
const col3 = (c) => { tc.set(c); return [tc.r, tc.g, tc.b]; };
export function floorQuad(kit, x0, x1, z0, z1, y, c) { kit.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, { uv: [x0 / 8, z1 / 8, x1 / 8, z0 / 8] }); }
// ----- the climb: building on the Test Track's floor (shared/world.js floorY) -----
// a kit seen dy higher: everything put into it through box / quad / faceTo is lifted (a thing built for the flat, standing on the floor)
export function lifted(K, dy) {
    if (!dy) return K;
    const up = (p) => [p[0], p[1] + dy, p[2]];
    return {
        box: (x, y, z, sx, sy, sz, c, o) => K.box(x, y + dy, z, sx, sy, sz, c, o),
        quad: (a, b, c, d, col, o) => K.quad(up(a), up(b), up(c), up(d), col, o),
        faceTo: (a, b, c, d, w, col, o) => K.faceTo(up(a), up(b), up(c), up(d), w, col, o),
    };
}
// where the floor's slope changes in world w (every ramp's and hill's two ends)
const breaksCache = new Map();
export function floorBreaks(w) {
    let b = breaksCache.get(w);
    if (b) return b;
    b = [];
    for (let k = 0; k < WALLS_N; k++) { const za = wallZ(k) - RAMP.from, hill = stageTypeOf(w, k) === 'boulders'; b.push(za, hill ? wallZ(k + 1) + HILL.end : za - RAMP.len); }
    b.sort((x, y) => x - y);
    breaksCache.set(w, b);
    return b;
}
// the pieces of z0..z1 (z0 < z1) the floor runs straight over
function floorPieces(FB, z0, z1) {
    const out = [];
    let a = z0;
    for (const c of FB) if (c > z0 + 0.01 && c < z1 - 0.01) { out.push([a, c]); a = c; }
    out.push([a, z1]);
    return out;
}
// a box along z from z0 to z1 riding the floor fy: its foot dy over the floor, sy tall, sx wide, its middle at x (tilted up a ramp)
export function ride(K, FB, fy, x, z0, z1, dy, sx, sy, c, o) {
    for (const [a, b] of floorPieces(FB, z0, z1)) {
        const hN = fy(a), hS = fy(b), len = b - a, rise = hN - hS;
        if (Math.abs(rise) < 1e-3) K.box(x, hS + dy + sy / 2, (a + b) / 2, sx, sy, len, c, o);
        else { const th = Math.atan(rise / len); K.box(x, (hN + hS) / 2 + (dy + sy / 2) / Math.cos(th), (a + b) / 2, sx, sy, Math.hypot(len, rise) + 0.02, c, { ...(o || {}), rx: th }); }
    }
}
// a flat strip of floor from x0 to x1, z0 to z1, dy over the floor (riding it)
export function rideQuad(K, FB, fy, x0, x1, z0, z1, dy, c, o) {
    for (const [a, b] of floorPieces(FB, z0, z1)) { const hN = fy(a) + dy, hS = fy(b) + dy; K.quad([x0, hS, b], [x1, hS, b], [x1, hN, a], [x0, hN, a], c, { uv: [x0 / 8, b / 8, x1 / 8, a / 8], ...(o || {}) }); }
}
// ----- the lab block under the Test Track down one side (sx), its outer face at xOut, from z0 north to z1: a wall of lab panels from the
// ground up to the floor, a painted band under the kerb, a steel column every so often, and between them floors of windows (more of
// them where it's high: a lab tower's), dark glass with a lit one here and there. skip(z): no column there -----
export function causeway(S, P, sx, xOut, z0, z1, ctx, skip) {
    const { Wd, low } = ctx, st = ctx.st || styleOf(Wd), fy = ctx.fy, FB = ctx.FB, G = GROUND_Y - 0.6, X = sx * (xOut + 0.16), glass = shade(st.glass, 0.34), wallC = mixC(Wd.floor2, Wd.wall, 0.3);
    if (!fy || z1 - z0 < 0.1) return;
    for (const [a, b] of floorPieces(FB, z0, z1)) {
        const hN = fy(a), hS = fy(b);
        S.faceTo([X, G, b], [X, G, a], [X, hN, a], [X, hS, b], [sx, 0, 0], wallC, { uv: [b / 8, G / 8, a / 8, Math.max(hN, hS) / 8] });
    }
    ride(P, FB, fy, sx * (xOut + 0.3), z0, z1, -1.5, 0.4, 0.7, Wd.trim);
    ride(P, FB, fy, sx * (xOut + 0.34), z0, z1, -2.3, 0.4, 0.3, Wd.banner);
    // (the windows a third of a stud proud of the wall: closer than that, seen from afar, they flicker against it)
    const bay = low ? 32 : 24, xp = sx * (xOut + 0.7), xa = sx * (xOut + 0.48), FH = 7.5;
    for (let z = Math.ceil(z0 / bay) * bay; z < z1; z += bay) {
        const h = fy(z) - 1.6 - G;
        if (!(skip && skip(z)) && h > 3) { S.box(xp, G + h / 2, z, 1.4, h, 2.4, Wd.wall2, { tile: 8 }); P.box(xp, G + h + 0.3, z, 1.8, 0.6, 3.0, st.cap); }
        // the floors of windows in the bay north of this column
        const za = z - bay, zc = z - bay / 2;
        if (za < z0) continue;
        const top = Math.min(fy(za), fy(z)) - 3.2, H = top - G, wo = (bay - 6) / 2;
        if (H < 5) continue;
        const floors = Math.min(low ? 8 : 14, Math.max(1, Math.floor(H / FH)));
        for (let t = 0; t < floors; t++) {
            const y0 = G + 1.6 + t * FH, y1 = y0 + 3.6;
            if (y1 > top) break;
            const lit = ((Math.floor(zc / bay) * 7 + t * 3 + (sx > 0 ? 1 : 0)) % 5) === 0;
            P.faceTo([xa, y0, zc + wo], [xa, y0, zc - wo], [xa, y1, zc - wo], [xa, y1, zc + wo], [sx, 0, 0], lit ? st.lamp : glass, lit ? { glow: 1 } : undefined);
            // a sill under it
            if (!low && t < 2) P.box(sx * (xOut + 0.6), y0 - 0.25, zc, 0.5, 0.3, wo * 2 + 0.6, st.cap);
        }
    }
}

// the Test Track's edge: its kerb's inner face, the kerb's width, the rail's height; how deep the keyboard's case goes
export const XIN = W.halfW + 0.5, WT = 2.6, WH = 3.2, CASE = 7.5;
// a wrecking arm: its pivot over the way, the boom down to the middle of its head (its x is bladeAt * (halfW - 3))
export const BLADE_PIVOT = 22.4, BLADE_ARM = 20.4;

// ----- each world's look beyond its colours (shared/config.js WORLDS has those) -----
// metal / dark: iron and its shadows; lamp: candle light; crystal: ghost light; accent / accent2: painted trims and panels; rock / rock2:
// stone and its shadow; glowRock: what glows on it (0 none); bulbs: little lights; cap: bone (what tops things); flame / flame2: candle
// flames, their body and their hot middle; wood / wood2: timber and its shadow; cloth / cloth2: tattered awnings and banners; leaf /
// leaf2 / trunk / cactus: dead plants; steel: aged brass and bright iron; glass: windows and jars; stripeA / stripeB: the two colours of a
// painted band (dark and bone)
const STYLES = {
    hazard: { metal: 0x4a4458, dark: 0x16121f, lamp: 0xffc86a, crystal: 0x8aff9a, accent: 0x8a5ad8, accent2: 0xff8a2a, rock: 0x6a607c, rock2: 0x2e2a3a, glowRock: 0, bulbs: [0xffb43a, 0xb48aff, 0x8aff9a, 0xffd23a, 0xff8a4a], cap: 0xdcd2bc, flame: 0xffa83a, flame2: 0xfff0c0, panel: 0x8a5ad8, wood: 0x573a28, wood2: 0x38241a, cloth: 0x5a2a72, cloth2: 0x2a1a38, leaf: 0x3a4a2e, leaf2: 0x26361e, trunk: 0x3a2a22, cactus: 0x3a4a2e, steel: 0x8a8296, glass: 0x7a6ab0, stripeA: 0x14101a, stripeB: 0xcfc4a8 },
    cryo: { metal: 0x4a3c42, dark: 0x1c1216, lamp: 0xffb464, crystal: 0xff8a7a, accent: 0xd8282e, accent2: 0xffd23a, rock: 0x6a5056, rock2: 0x32202a, glowRock: 0, bulbs: [0xffa83a, 0xff5a4a, 0xffd23a, 0xff8a6a, 0xffc87a], cap: 0xe2d4c0, flame: 0xff9a3a, flame2: 0xfff0c0, panel: 0xd8282e, wood: 0x5a3626, wood2: 0x3a2018, cloth: 0x7a1e28, cloth2: 0x2e1218, leaf: 0x4a3a2a, leaf2: 0x32261c, trunk: 0x3a261e, cactus: 0x4a3a2a, steel: 0x9a8286, glass: 0xb06a6a, stripeA: 0x1a0e10, stripeB: 0xd8c8b0 },
    biolab: { metal: 0x3e4a42, dark: 0x121a14, lamp: 0xd8ff8a, crystal: 0x9aff5a, accent: 0x7ac83a, accent2: 0xb45aff, rock: 0x566a5a, rock2: 0x24322a, glowRock: 0, bulbs: [0x9aff5a, 0xd8ff6a, 0xb45aff, 0xffd23a, 0x7aff9a], cap: 0xdcdcc4, flame: 0xb8ff4a, flame2: 0xf4ffc0, panel: 0x7ac83a, wood: 0x4a3c28, wood2: 0x30261a, cloth: 0x3a6a2a, cloth2: 0x1a2e1a, leaf: 0x4a5a2a, leaf2: 0x34421e, trunk: 0x3a3022, cactus: 0x4a5a2a, steel: 0x8a9688, glass: 0x7ac08a, stripeA: 0x0e1810, stripeB: 0xcad4b0 },
    void: { metal: 0x3e3862, dark: 0x0e0a1e, lamp: 0xff9af0, crystal: 0xff5ae0, accent: 0xff4ad8, accent2: 0x3af0ff, rock: 0x4a4278, rock2: 0x1e1840, glowRock: 0xff7ae8, bulbs: [0xff4ad8, 0x3af0ff, 0xb46aff, 0xffffff, 0xff8af0], cap: 0xb8a8e0, flame: 0xff6ae8, flame2: 0xffe0fa, panel: 0xd83ad8, wood: 0x3a2e5a, wood2: 0x241c3e, cloth: 0x6a2a8a, cloth2: 0x1e1236, leaf: 0x2a6a7a, leaf2: 0x1a4a5a, trunk: 0x2a2250, cactus: 0x2a6a7a, steel: 0x7a6eb0, glass: 0xc86af0, stripeA: 0x1a1438, stripeB: 0xe8d0ff },
};
export const styleOf = (Wd) => STYLES[Wd.id] || STYLES.hazard;
// a sector's colours as drawn (config.js WORLDS, with a few tuned here for the look)
const LOOK = {};
export const lookOf = (w) => { const Wd = WORLDS[w] || WORLDS[0]; return LOOK[Wd.id] ? { ...Wd, ...LOOK[Wd.id] } : Wd; };

// ----- the halls' surfaces (textures.js), lit by the baked light (lightfield.js). Plaster: every merged block of the walls (its colour in
// the vertices), worn wallpaper; one tile 8 x 8 studs (tile: 8) -----
const surfMats = new Map();
// (the quality the last world was built at: what a caller that doesn't say gets, so a race's warm-up compiles nothing extra)
let builtLow = false;
const surface = (key, low, make) => { const k = key + (low ? '-l' : ''); let m = surfMats.get(k); if (!m) { m = make(); surfMats.set(k, m); } return m; };
// (a call that doesn't say a quality comes from outside the halls (a race's lanes): lit evenly, at the built world's quality)
const outside = (low) => (low === undefined ? { flat: true, low: builtLow } : { flat: false, low });
export function hullMaterial(q) {
    const { flat, low } = outside(q);
    return surface(flat ? 'plaster-flat' : 'plaster', low, () => {
        const m = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: plasterTexture(low) });
        m.customProgramCacheKey = () => 'frk-plaster' + (low ? '-l' : '');
        return litMaterial(m, { base: 0.6, gain: 1.38, self: 0.05, key: 'plaster', low, flat, noShadow: true });
    });
}
// ----- timber: the wainscot, the beams, the doors, the ceiling and what's built of boards: planks a stud wide, grain, knots, nails;
// one tile 4 x 4 studs (tile: 4) -----
export function woodMaterial(q) {
    const { flat, low } = outside(q);
    return surface(flat ? 'wood-flat' : 'wood', low, () => litMaterial(new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: woodTexture(low) }), { base: 0.62, gain: 1.32, self: 0.04, key: 'wood', low, flat, noShadow: true }));
}
// ----- the floors: worn flagstones, laid by where they are in the world (no seams between slabs), one tile 12 studs -----
export function floorMaterial(q) {
    const { flat, low } = outside(q);
    return surface(flat ? 'floor-flat' : 'floor', low, () => {
        const m = litMaterial(new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: flagstoneTexture(low) }), { base: 0.66, gain: 1.18, self: 0.04, key: 'floor', low, flat });
        const lit = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
        m.onBeforeCompile = (sh, r) => {
            lit.call(m, sh, r);
            sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
#ifdef USE_MAP
{ vec3 an = abs(normalize(mat3(modelMatrix) * objectNormal)); vMapUv = (an.y > 0.5 ? vLW.xz : vec2(vLW.x + vLW.z, vLW.y)) / 12.0; }
#endif`);
        };
        m.customProgramCacheKey = () => key + '|world-uv';
        return m;
    });
}

// ----- custom quads: meshes whose every vertex says what it is (a decal's kind and where in it the vertex is, its colours) -----
export class Quads {
    constructor(spec) { this.spec = spec; this.d = {}; for (const [k] of spec) this.d[k] = []; this.idx = []; this.n = 0; }
    vert(v) { for (const [k, s] of this.spec) { const a = v[k], arr = this.d[k]; for (let i = 0; i < s; i++) arr.push(a ? a[i] ?? 0 : 0); } return this.n++; }
    quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
    geometry() {
        const g = new T.BufferGeometry();
        for (const [k, s] of this.spec) g.setAttribute(k, new T.Float32BufferAttribute(this.d[k], s));
        g.setIndex(this.idx);
        g.computeBoundingSphere();
        return g;
    }
}
const DECAL = [['position', 3], ['aK', 4], ['aC1', 3], ['aC2', 3], ['aOn', 1]];
const ENERGY = [['position', 3], ['aOff', 2], ['aK', 4], ['aC1', 3], ['aC2', 3], ['aOn', 1]];
export const decalQuads = () => new Quads(DECAL);
export const energyQuads = () => new Quads(ENERGY);
// a flat decal (kind) over x/z, its local corners -1..1 (north is -1)
export function decal(Q, kind, cx, y, cz, hx, hz, c1, c2, on, aux) {
    const C1 = col3(c1), C2 = col3(c2), b = Q.n;
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) Q.vert({ position: [cx + sx * hx, y, cz + sz * hz], aK: [kind, sx, sz, aux || 0], aC1: C1, aC2: C2, aOn: [on ?? 1] });
    Q.quad(b, b + 1, b + 2, b + 3);
    return b;
}
// a portal standing up, facing +z (and its back facing -z): an oval vortex w x h, its bottom at y0
export function portalDecal(Q, cx, y0, cz, w, h, c1, c2) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y0 + h;
    decalUp(Q, 6, [x0, y0, cz], [x1, y0, cz], [x1, y1, cz], [x0, y1, cz], c1, c2, 1, h / w);
    decalUp(Q, 6, [x1, y0, cz - 0.04], [x0, y0, cz - 0.04], [x0, y1, cz - 0.04], [x1, y1, cz - 0.04], c1, c2, 1, h / w);
}
// a decal standing up: corners a (bottom left), b (bottom right), c (top right), d (top left) as seen from its front
export function decalUp(Q, kind, a, b, c, d, c1, c2, on, aux) {
    const C1 = col3(c1), C2 = col3(c2), i = Q.n;
    [[a, -1, 1], [b, 1, 1], [c, 1, -1], [d, -1, -1]].forEach(([p, u, v]) => Q.vert({ position: p, aK: [kind, u, v, aux || 0], aC1: C1, aC2: C2, aOn: [on ?? 1] }));
    Q.quad(i, i + 1, i + 2, i + 3);
    return i;
}
// energy: a standing quad facing +z (or turned by ry), local 0..1 across and up
export function energyQuad(Q, kind, cx, y0, cz, w, h, c1, c2, on, aux, ry) {
    const C1 = col3(c1), C2 = col3(c2), b = Q.n, ca = Math.cos(ry || 0), sa = Math.sin(ry || 0);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const lx = (u - 0.5) * w; Q.vert({ position: [cx + lx * ca, y0 + v * h, cz - lx * sa], aK: [kind, u, v, aux || 0], aC1: C1, aC2: C2, aOn: [on ?? 1] }); }
    Q.quad(b, b + 1, b + 2, b + 3);
    return b;
}
// a halo: a soft glow turned to the camera (in the shader), r its size
export function halo(Q, x, y, z, r, c, k) {
    const C = col3(c), b = Q.n;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) Q.vert({ position: [x, y, z], aOff: [u * r, v * r], aK: [4, u, v, k ?? 1], aC1: C, aC2: C, aOn: [1] });
    Q.quad(b, b + 1, b + 2, b + 3);
}
// a geometry's triangles into energy quads (beams, rings): its uv as the local coordinates
export function energyGeo(Q, g, kind, m4, c1, c2, on, aux) {
    const C1 = col3(c1), C2 = col3(c2), p = g.attributes.position, uv = g.attributes.uv, b = Q.n, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); Q.vert({ position: [v.x, v.y, v.z], aK: [kind, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, aux || 0], aC1: C1, aC2: C2, aOn: [on ?? 1] }); }
    if (g.index) for (let i = 0; i < g.index.count; i++) Q.idx.push(b + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) Q.idx.push(b + i);
    return b;
}
const FOG_V = '#include <fog_pars_vertex>', FOG_F = '#include <fog_pars_fragment>';
// The floor's lights, unlit, in one draw: pits (each sector's own), boost chevrons, Win Pads, rings, treadmill belts and their screens,
// portals, ice, hazard stripes. aK.x: the kind, aK.yz: where in it, aK.w: a spare number; aOn: on (a pad ready, a belt open)
// a hazard-stripe band standing up (kind 8): corners a (bottom left), b, c, d as seen from its front; cA/cB: the two stripes
export const stripeUp = (Q, a, b, c, d, cA, cB) => decalUp(Q, 8, a, b, c, d, cA, cB, 1, 0);
// the same lying flat
export const stripeFlat = (Q, cx, y, cz, hx, hz, cA, cB) => decal(Q, 8, cx, y, cz, hx, hz, cA, cB, 1, 0);
// a band of stripes on a wall along z at x, facing face (+1: +x, -1: -x), from z0 to z1, y0..y1 over the floor fy (riding it)
export function rideStripe(Q, FB, fy, x, z0, z1, y0, y1, face, cA, cB) {
    for (const [a, b] of floorPieces(FB || [], z0, z1)) {
        const hN = fy ? fy(a) : 0, hS = fy ? fy(b) : 0;
        if (face < 0) stripeUp(Q, [x, hN + y0, a], [x, hS + y0, b], [x, hS + y1, b], [x, hN + y1, a], cA, cB);
        else stripeUp(Q, [x, hS + y0, b], [x, hN + y0, a], [x, hN + y1, a], [x, hS + y1, b], cA, cB);
    }
}
// a band of stripes across the way (along x, x0 < x1) at z, facing face (+1: +z, -1: -z), y0..y1
export function stripeZ(Q, x0, x1, y0, y1, z, face, cA, cB) {
    if (face > 0) stripeUp(Q, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], cA, cB);
    else stripeUp(Q, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], cA, cB);
}
export function decalMaterial(Wd, low) {
    // (Midnight Manor's lava and the Crimson Crypt's magma are the churning pit; the Toxic Asylum's sludge the cells; the Shadow Realm's the void)
    const mode = { hazard: 0, biolab: 1, cryo: 0, void: 3 }[Wd.id] ?? 0;
    return new T.ShaderMaterial({
        uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uMode: { value: mode }, uLow: { value: low ? 1 : 0 } }, { uNow: CU.uNow }]),
        vertexShader: `attribute vec4 aK; attribute vec3 aC1; attribute vec3 aC2; attribute float aOn;
            varying vec4 vK; varying vec3 vC1; varying vec3 vC2; varying float vOn; varying vec3 vW;
            ${FOG_V}
            void main() {
                vK = aK; vC1 = aC1; vC2 = aC2; vOn = aOn;
                vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
                vec4 mvPosition = viewMatrix * wp;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow; uniform float uMode; uniform float uLow;
            varying vec4 vK; varying vec3 vC1; varying vec3 vC2; varying float vOn; varying vec3 vW;
            ${FOG_F}
            float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
            float rr(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
            void main() {
                float k = vK.x, t = uNow; vec2 q = vK.yz; vec3 c = vec3(0.0);
                if (k < 0.5) {
                    // a pit: toxic goo, bio-ooze, coolant or the void, its edge lit
                    vec2 p = vW.xz;
                    float edge = smoothstep(0.86, 1.0, abs(q.y)) + smoothstep(0.97, 1.0, abs(q.x)) * vK.w;
                    // a slow swirl and bubbles rising and popping
                    float n = sin(p.x * 0.33 + t * 0.7 + sin(p.y * 0.29 + t * 0.4) * 2.0) * sin(p.y * 0.41 - t * 0.5 + sin(p.x * 0.23) * 1.5);
                    vec2 g = floor(p * 0.45), f = fract(p * 0.45) - 0.5; float h = hash(g), ph = fract(t * 0.45 + h);
                    float bub = (1.0 - smoothstep(0.05 + 0.22 * ph, 0.09 + 0.24 * ph, length(f - (vec2(hash(g + 1.3), hash(g + 2.7)) - 0.5) * 0.3))) * step(0.55, h);
                    // a glossy streak drifting over it (painted, not a reflection)
                    float gloss = smoothstep(0.86, 1.0, sin(p.x * 0.16 + p.y * 0.11 - t * 0.9 + sin(p.y * 0.07) * 2.0));
                    if (uMode < 0.5) {
                        // toxic goo: thick, bright lime, churning; big bubbles swelling and popping in rings, a glowing scum swirling over it
                        float ch = sin(p.x * 0.19 + t * 0.5 + sin(p.y * 0.15 + t * 0.3) * 2.4) * sin(p.y * 0.23 - t * 0.4 + sin(p.x * 0.17) * 1.7);
                        c = mix(vC1 * 0.75, mix(vC2, vec3(1.0), 0.12), smoothstep(-0.8, 0.9, ch));
                        vec2 gq = floor(p * 0.16), fq = fract(p * 0.16) - 0.5; float hq = hash(gq), pq = fract(t * 0.32 + hq);
                        float rq = length(fq - (vec2(hash(gq + 3.1), hash(gq + 5.7)) - 0.5) * 0.4);
                        float big = (1.0 - smoothstep(0.1 + 0.18 * pq, 0.13 + 0.19 * pq, rq)) * step(0.45, hq);
                        c = mix(c, mix(vC2, vec3(1.0), 0.45) * 1.15, big * (0.4 + 0.5 * pq));
                        c = mix(c, vC1 * 0.55, smoothstep(0.03, 0.0, abs(rq - 0.14 - 0.2 * pq)) * step(0.45, hq) * (1.0 - pq));
                        float scum = smoothstep(0.6, 0.95, sin(p.x * 0.5 + sin(p.y * 0.4 + t * 0.6) * 1.8 + t * 0.3));
                        c += vC2 * scum * 0.18;
                        c *= 1.05;
                    } else if (uMode < 1.5) {
                        // bio-ooze: a thick violet ooze full of drifting cells, each a pink membrane round a glowing nucleus
                        vec2 cp = p * 0.12 + vec2(sin(t * 0.11 + p.y * 0.03) * 0.6, t * 0.04);
                        vec2 ci = floor(cp), cf = fract(cp) - 0.5;
                        vec2 co = (vec2(hash(ci + 7.0), hash(ci + 9.0)) - 0.5) * 0.45 + 0.08 * vec2(sin(t * 0.9 + hash(ci) * 9.0), cos(t * 0.7 + hash(ci) * 7.0));
                        float cr = length(cf - co), cs = 0.2 + 0.12 * hash(ci + 3.0);
                        c = mix(vC1 * 0.6, vC1 * 1.0, smoothstep(-0.8, 0.9, n));
                        c = mix(c, mix(vC2, vec3(1.0, 0.6, 0.9), 0.4), smoothstep(0.03, 0.0, abs(cr - cs)) * 0.85);
                        c = mix(c, mix(vC2, vec3(1.0), 0.5) * 1.2, (1.0 - smoothstep(cs * 0.25, cs * 0.4, cr)) * 0.9);
                        c = mix(c, vC2 * 0.9, (1.0 - smoothstep(cs * 0.9, cs, cr)) * 0.18);
                    } else if (uMode < 2.5) {
                        // coolant: deep icy blue, light rippling over it (painted caustics), chunks of ice drifting, frost round the edge
                        float cs = abs(sin(p.x * 0.42 + t * 1.1 + sin(p.y * 0.37 + t * 0.7) * 1.8) * sin(p.y * 0.45 - t * 0.9 + sin(p.x * 0.31) * 1.6));
                        c = mix(vC1 * 0.6, vC1 * 1.05, smoothstep(-0.7, 0.9, n));
                        c += mix(vC2, vec3(1.0), 0.4) * smoothstep(0.55, 0.95, cs) * 0.45;
                        vec2 gl = p * 0.1 + vec2(t * 0.025, t * 0.01); vec2 lid = floor(gl), lf = fract(gl) - 0.5;
                        vec2 lr = vec2(lf.x * 0.8 + lf.y * 0.6, lf.y * 0.8 - lf.x * 0.6);
                        float ice = step(0.72, hash(lid)) * step(max(abs(lr.x), abs(lr.y) * 1.3), 0.17 + 0.08 * hash(lid + 2.0));
                        c = mix(c, vec3(0.93, 0.98, 1.0), ice * 0.92);
                        c = mix(c, vec3(1.0), smoothstep(0.7, 1.0, max(abs(q.x) * vK.w, abs(q.y))) * 0.35);
                        bub = 0.0;
                    } else {
                        // the void: a violet abyss, mist turning in a slow spiral, stars twinkling far below
                        float sw = sin(atan(q.y, q.x) * 3.0 + length(q) * 6.0 - t * 0.8) * 0.5 + 0.5;
                        c = mix(vC1 * 0.9, vC2 * 0.55, smoothstep(0.1, 1.0, n) * 0.6 + sw * 0.25);
                        vec2 gs = floor(p * 1.4); float st = step(0.965, hash(gs)) * (0.5 + 0.5 * sin(t * 3.0 + hash(gs + 4.0) * 30.0));
                        c += vec3(0.8, 0.95, 1.0) * st * 0.9;
                        bub *= 0.4;
                    }
                    c = mix(c, mix(vC2, vec3(1.0), 0.5), bub * (1.0 - ph) * 0.8);
                    c += vec3(1.0) * gloss * 0.22;
                    c = mix(c, mix(vC2, vec3(1.0), 0.35) * 1.15, clamp(edge, 0.0, 1.0) * 0.8);
                } else if (k < 1.5) {
                    // a boost pad: chevrons running north, a bright frame
                    float d = rr(q, vec2(1.0), 0.25);
                    if (d > 0.0) discard;
                    float f = fract((q.y + abs(q.x) * 0.55) * 1.4 + t * 1.8);
                    float chev = smoothstep(0.0, 0.07, f) * (1.0 - smoothstep(0.42, 0.5, f)) * step(abs(q.x), 0.78);
                    // (dark enamel scuffed by feet, the chevrons lit from inside, a bevelled iron frame round it)
                    c = mix(vC1 * 0.45, vC2 * 0.9, chev) * (0.86 + 0.14 * hash(floor(vW.xz * 4.0)));
                    c *= 1.0 + 0.16 * sin(t * 6.0) * chev;
                    c = mix(c, mix(vC2, vec3(1.0), 0.3) * 0.55, (1.0 - smoothstep(0.0, 0.03, -d - 0.08)) * 0.85);
                    c = mix(c, vec3(0.035, 0.028, 0.045), 1.0 - smoothstep(0.03, 0.06, -d));
                } else if (k < 2.5) {
                    // a Win Pad: a gold plate, rays turning under a pulse of light, a green rim (grey while it cools down)
                    vec2 vP = q;
                    float d = rr(vP, vec2(0.92), 0.2), r = length(vP), a = atan(vP.y, vP.x);
                    if (d > 0.0) discard;
                    c = mix(vec3(1.0, 0.36, 0.01), vec3(1.0, 0.62, 0.03), smoothstep(0.1, 0.9, r));
                    c = mix(c, vec3(1.0, 0.85, 0.22), smoothstep(0.6, 0.85, sin(a * 8.0 - t * 1.3)) * 0.5 * (1.0 - smoothstep(0.2, 0.92, r)));
                    c = mix(c, vec3(1.0, 0.95, 0.55), smoothstep(0.1, 0.0, abs(fract(r - t * 0.45) - 0.5)) * 0.42);
                    c = mix(c, vec3(0.08, 0.8, 0.1), smoothstep(-0.1, -0.08, d));
                    c = mix(c, vec3(1.0), smoothstep(-0.05, -0.03, d));
                    c = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))) * 0.62, c, vOn);
                } else if (k < 3.5) {
                    // a ring on the floor: two rings, a band of little keycaps turning between them; in the middle a compass rose (the
                    // spawn), nothing (aux + 2: a laser's danger ring, its band bold flashing dashes) or a keycap emblem (aux + 4: a chest's
                    // stand). aux & 1: the band turns the other way
                    float r = length(q);
                    if (r > 1.0) discard;
                    float vr = floor(vK.w * 0.5 + 0.01), dir = mod(vK.w, 2.0) > 0.5 ? -1.0 : 1.0;
                    float ring = smoothstep(0.035, 0.0, abs(r - 0.96)) + smoothstep(0.03, 0.0, abs(r - 0.72));
                    float ga = atan(q.y, q.x) + t * 0.15 * dir, seg = ga * 16.0 / 6.2832, f = fract(seg) - 0.5, band = step(0.75, r) * step(r, 0.93), mark;
                    if (vr > 0.5 && vr < 1.5) mark = step(0.8, r) * step(r, 0.89) * step(abs(f), 0.22) * (0.5 + 0.3 * sin(t * 6.0));
                    else { float kd = rr(vec2(f * 0.33, r - 0.84), vec2(0.105, 0.065), 0.03); mark = band * (smoothstep(0.016, 0.0, abs(kd)) + step(kd, -0.035) * 0.4); }
                    float rose = 0.0, side = 0.0, emb = 0.0;
                    if (vr < 0.5) {
                        // the compass rose: four long points (north, east, south, west), four short ones between, each lit on one side
                        for (int i = 0; i < 8; i++) {
                            float a0 = float(i) * 0.7854, L = mod(float(i), 2.0) < 0.5 ? 0.68 : 0.42;
                            vec2 d0 = vec2(cos(a0), sin(a0));
                            float u = dot(q, d0), v = dot(q, vec2(-d0.y, d0.x));
                            if (u > 0.0 && u < L && abs(v) < L * 0.2 * (1.0 - u / L) && (rose < 0.5 || L > 0.5)) { rose = 1.0; side = step(0.0, v); }
                        }
                        ring += smoothstep(0.025, 0.0, abs(r - 0.42)) * 0.7 + (1.0 - smoothstep(0.04, 0.06, r));
                    } else if (vr > 1.5) {
                        // a keycap emblem: a big rounded square, a smaller one filled inside it
                        emb = smoothstep(0.025, 0.0, abs(rr(q, vec2(0.36), 0.1))) + step(rr(q - vec2(0.0, 0.03), vec2(0.25), 0.08), 0.0) * 0.5;
                    }
                    float v = clamp(ring + mark + rose + emb, 0.0, 1.0);
                    if (v < 0.06) discard;
                    c = mix(vC1 * 0.7, mix(vC1, vec3(1.0), 0.45) * 1.2, v);
                    if (rose > 0.5) c = mix(vC1 * 0.8, mix(vC1, vec3(1.0), 0.7), side);
                    c *= 0.9 + 0.1 * sin(t * 2.0 + r * 6.0);
                    // (the dais and the chest's stand: old carvings, glowing low and worn by feet; the danger rings stay bright)
                    if (vr < 0.5 || vr > 1.5) c *= 0.5 * (0.72 + 0.28 * hash(floor(vW.xz * 2.6)) + 0.2 * hash(floor(vW.xz * 0.7)));
                } else if (k < 4.5) {
                    // a treadmill's belt: slats running back (aux > 0.5: the other way), the edges lit in its colour (a shut one: still, dark, its lights red)
                    float run = vOn, rv = vK.w > 0.5 ? -1.0 : 1.0, sl = fract(q.y * 7.0 - t * 1.6 * run * rv);
                    c = mix(vec3(0.06, 0.065, 0.09), vec3(0.16, 0.17, 0.22), smoothstep(0.0, 0.06, sl) * (1.0 - smoothstep(0.85, 0.92, sl)));
                    float side = smoothstep(0.8, 0.86, abs(q.x));
                    float dash = step(0.5, fract(q.y * 4.0 - t * 1.6 * run * rv));
                    vec3 acc = mix(vec3(1.0, 0.18, 0.12), vC2, run);
                    c = mix(c, acc * (0.7 + 0.5 * dash), side);
                    float chev = fract((q.y + abs(q.x) * 0.5) * 2.0 + t * 0.6 * run * rv);
                    c += acc * 0.18 * smoothstep(0.0, 0.05, chev) * (1.0 - smoothstep(0.18, 0.25, chev)) * step(abs(q.x), 0.5);
                    c *= mix(0.55, 1.0, run);
                } else if (k > 7.5) {
                    // hazard stripes: diagonal bands of the two colours (in the world's own units, so every band on every wall and floor lines
                    // up the same), a dark line along the long edges, a little worn here and there
                    float u = fract((vW.x + vW.y + vW.z) * 0.38);
                    float sm = 0.04;
                    c = mix(vC1, vC2, smoothstep(0.5 - sm, 0.5 + sm, u) * (1.0 - smoothstep(1.0 - sm, 1.0, u)) + (1.0 - smoothstep(0.0, sm, u)) * 0.0);
                    c *= 0.94 - 0.08 * step(0.93, hash(floor(vW.xz * 0.7 + vW.y)));
                    c = mix(c, vC1 * 0.5, smoothstep(0.86, 0.94, abs(q.y)));
                    c *= 0.9;
                } else if (k > 6.5) {
                    // ice: pale blue, frosted, long streaks of shine sliding over it, sparkles, cracks
                    vec2 p = vW.xz;
                    float n = sin(p.x * 0.11 + sin(p.y * 0.07) * 2.0) * sin(p.y * 0.09 + p.x * 0.03);
                    c = mix(vec3(0.62, 0.82, 0.97), vec3(0.86, 0.95, 1.0), 0.5 + 0.5 * n);
                    float streak = smoothstep(0.9, 1.0, sin(p.x * 0.2 + p.y * 0.35 - t * 0.6));
                    c += vec3(1.0) * streak * 0.25;
                    vec2 cg = abs(fract(p * 0.08 + 0.3 * sin(p.yx * 0.05)) - 0.5);
                    c = mix(c, vec3(0.5, 0.7, 0.9), smoothstep(0.47, 0.5, max(cg.x, cg.y)) * 0.6);
                    vec2 sg = floor(p * 1.6); c += vec3(1.0) * step(0.985, hash(sg)) * (0.5 + 0.5 * sin(t * 4.0 + hash(sg + 3.0) * 20.0)) * 0.7;
                    c = mix(c, vec3(1.0), smoothstep(0.9, 1.0, abs(q.x)) * 0.5);
                } else if (k > 5.5) {
                    // a portal: smoke-like arms of its colours winding down into a dark throat, thin bright filaments in them, a burning
                    // rim, a faint light far inside (aux: its height over width)
                    vec2 d = vec2(q.x, -q.y);
                    float r = length(d);
                    if (r > 1.0) discard;
                    vec2 p = vec2(d.x, d.y * vK.w);
                    float pr = length(p), an = atan(p.y, p.x), tw = an + pr * 3.4 - t * 1.2;
                    float w = sin(tw * 3.0 + 1.6 * sin(pr * 4.0 - t * 1.7 + an * 2.0));
                    float arms = smoothstep(-0.35, 0.95, w), fine = 0.5 + 0.5 * sin(an * 8.0 - pr * 13.0 + t * 3.1 + w * 2.0);
                    c = mix(vC1 * 0.025, vC1 * 0.45, arms * smoothstep(0.05, 0.95, pr));
                    c += mix(vC1, vC2, 0.45) * pow(arms * fine, 4.0) * 0.8 * smoothstep(0.1, 0.6, pr);
                    c += mix(vC1, vC2, 0.55) * smoothstep(0.72, 0.98, r) * (0.55 + 0.25 * sin(an * 5.0 + t * 3.0 + w));
                    c += mix(vC1, vC2, 0.35) * smoothstep(0.34, 0.0, pr) * (0.3 + 0.08 * sin(t * 2.3));
                } else {
                    // a treadmill's screen: bars bouncing to a beat, a frame (shut: a red cross)
                    vec2 p = vec2(q.x, -q.y) * 0.5 + 0.5;
                    float fr = step(0.92, max(abs(q.x), abs(q.y)));
                    float col = floor(p.x * 7.0), h = 0.25 + 0.6 * abs(sin(t * (2.0 + hash(vec2(col, vK.w)) * 3.0) + col * 1.7));
                    float bar = step(p.y * 1.1, h) * step(0.15, fract(p.x * 7.0)) * step(fract(p.x * 7.0), 0.85) * step(0.12, p.y);
                    c = mix(vec3(0.03, 0.04, 0.08), vC2 * mix(0.7, 1.25, p.y), bar * vOn);
                    float x1 = smoothstep(0.1, 0.0, abs(q.x - q.y)) + smoothstep(0.1, 0.0, abs(q.x + q.y));
                    c = mix(c, vec3(1.0, 0.2, 0.15), x1 * step(abs(q.x), 0.6) * (1.0 - vOn));
                    c = mix(c, vC1, fr);
                }
                gl_FragColor = vec4(c, 1.0);
                #include <fog_fragment>
                #include <colorspace_fragment>
            }`,
        fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
}
// Light that's added on top, unlit, in one draw: gate barriers, the beams over Win Pads, the launch gantry's ring, portals and the halos
// round every flame. aOn 0: a barrier is gone, a beam dim
export function energyMaterial() {
    return new T.ShaderMaterial({
        uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uNow: CU.uNow }]),
        vertexShader: `attribute vec2 aOff; attribute vec4 aK; attribute vec3 aC1; attribute vec3 aC2; attribute float aOn; uniform float uNow;
            varying vec4 vK; varying vec3 vC1; varying vec3 vC2; varying float vOn; varying float vD; varying vec3 vW;
            ${FOG_V}
            void main() {
                vK = aK; vC1 = aC1; vC2 = aC2; vOn = aOn;
                if (aK.x < 0.5 && aOn < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
                vec4 mvPosition = viewMatrix * wp;
                if (aK.x > 3.5) mvPosition.xy += aOff * (1.0 + 0.1 * sin(uNow * 9.0 + wp.x * 1.7 + wp.z * 0.9) * aK.w);
                vD = -mvPosition.z;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uNow;
            varying vec4 vK; varying vec3 vC1; varying vec3 vC2; varying float vOn; varying float vD; varying vec3 vW;
            ${FOG_F}
            void main() {
                float k = vK.x, t = uNow, a = 0.0; vec2 q = vK.yz; vec3 c = vC1;
                if (k < 0.5) {
                    // a gate's barrier: a lattice of light flowing up, bright at its edges, a lock in the middle
                    vec2 p = vec2(q.x * vK.w, q.y * 22.0);
                    vec2 g = p * vec2(0.26, 0.3) + vec2(0.0, -t * 0.25); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 f = fract(g) - 0.5;
                    float line = 1.0 - smoothstep(0.0, 0.035, abs(abs(f.x) + abs(f.y) - 0.5));
                    float flow = 0.5 + 0.5 * sin(p.y * 0.5 - t * 3.2 + sin(p.x * 0.35 + t) * 2.0);
                    float streak = pow(0.5 + 0.5 * sin(p.x * 1.1 + sin(p.y * 0.15 - t * 0.7) * 2.0), 10.0) * (0.5 + 0.5 * sin(p.y * 0.35 - t * 5.0));
                    float edge = smoothstep(0.9, 1.0, abs(q.x * 2.0 - 1.0)) + smoothstep(0.93, 1.0, q.y);
                    float foot = smoothstep(0.12, 0.0, q.y);
                    vec2 lc = vec2((q.x - 0.5) * vK.w, (q.y - 0.42) * 22.0); float lr = length(lc);
                    float lock = smoothstep(0.35, 0.0, abs(lr - 3.2)) + smoothstep(0.3, 0.0, abs(length(vec2(lc.x, max(0.0, lc.y - 2.2))) - 1.5)) * step(2.2, lc.y)
                        + (1.0 - smoothstep(0.5, 0.65, length(lc - vec2(0.0, 0.4)))) + step(abs(lc.x), 0.28) * step(-1.4, lc.y) * step(lc.y, 0.4);
                    lock = clamp(lock, 0.0, 1.0) * (0.7 + 0.3 * sin(t * 3.0));
                    c = mix(vC1, vC2, flow * 0.45 + line * 0.55 + edge * 0.5);
                    float near = smoothstep(0.55, 1.0, max(abs(q.x * 2.0 - 1.0), q.y)) + foot;
                    a = 0.04 + line * (0.07 + 0.1 * flow + 0.25 * near) + streak * 0.22 + edge * 0.65 + foot * 0.4 + lock * 0.85;
                    a *= 0.85 + 0.15 * sin(t * 2.3 + q.x * 9.0);
                } else if (k < 1.5) {
                    // a beam of light up from a Win Pad (dim while it cools down)
                    a = pow(1.0 - q.y, 1.3) * (0.7 + 0.2 * sin(t * 3.0 - q.y * 22.0)) * smoothstep(10.0, 34.0, vD) * (0.2 + 0.8 * vOn);
                    c = mix(vC1, vC2, q.y);
                } else if (k < 2.5) {
                    // the launch gantry's ring of energy, swirling round inside the stone
                    if (vW.y < 0.05) discard;
                    float sw = 0.5 + 0.5 * sin(q.x * 6.2832 * 7.0 + q.y * 6.0 - t * 2.4);
                    float sw2 = 0.5 + 0.5 * sin(q.x * 6.2832 * 13.0 - q.y * 4.0 + t * 3.6);
                    c = mix(vC1, vC2, sw * 0.6 + sw2 * 0.4);
                    a = smoothstep(0.0, 0.7, q.y) * (0.35 + 0.65 * sw * sw2 + 0.4 * smoothstep(0.82, 1.0, q.y));
                    a *= smoothstep(1.0, 0.94, q.y);
                } else if (k < 3.5) {
                    // a portal: a swirl round a bright middle
                    // (aux: its height over its width; a wide one is a curtain of light, a tall one an oval)
                    vec2 d = (q - 0.5) * 2.0, p = vec2(d.x, d.y * vK.w);
                    float r = vK.w < 0.6 ? max(abs(d.x) * 0.92, abs(d.y)) : length(d), pr = length(p) * (vK.w < 0.6 ? 1.0 : 1.3), an = atan(p.y, p.x);
                    float sw = sin(an * 4.0 + pr * 7.0 - t * 3.5) * 0.5 + 0.5, sw2 = sin(an * 7.0 - pr * 5.0 + t * 2.1) * 0.5 + 0.5;
                    if (vK.w < 0.6) { sw = 0.5 + 0.5 * sin(d.x * 9.0 + sin(d.y * 3.0 + t) * 2.0 - t * 2.5); sw2 = 0.5 + 0.5 * sin(d.y * 6.0 - t * 3.0 + d.x * 4.0); }
                    c = mix(vC1, vC2, sw * 0.7 + sw2 * 0.3);
                    c = mix(c, vec3(1.0), smoothstep(0.4, 0.0, pr) * 0.4);
                    a = (1.0 - smoothstep(0.82, 1.0, r)) * (0.3 + 0.35 * sw + 0.25 * smoothstep(0.6, 0.95, r)) * vOn;
                } else {
                    // a halo round a flame
                    float r = length(q);
                    a = pow(max(0.0, 1.0 - r), 2.4) * 0.19 * (0.85 + 0.15 * sin(t * 7.0 + vW.x * 3.0)) * smoothstep(3.0, 9.0, vD);
                }
                #ifdef USE_FOG
                a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
                #endif
                if (a < 0.004) discard;
                gl_FragColor = vec4(c * a, 1.0);
                #include <colorspace_fragment>
            }`,
        fog: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    });
}
// a portal on its own (a race's finish): a swirl in a w x h plane
export function portalMesh(w, h, c1, c2) {
    const Q = energyQuads();
    energyQuad(Q, 3, 0, -h / 2, 0, w, h, c1, c2, 1, h / w);
    const mesh = new T.Mesh(Q.geometry(), energyMaterial());
    mesh.renderOrder = 3;
    return mesh;
}

// ----- warning beacons: every beacon of a sector, one draw (the list's entries: [x, y, z, size, colour]; called flames in the code,
// where torches stood). Each a domed lens on a dark collar, a bright flash sweeping round it as its mirror turns (in the shader), every
// beacon at its own phase -----
function flameGeo() {
    const pos = [], aP = [], n = 6, R0 = 0.5, H0 = 0.82;
    // aP.x: 0 the collar, 1 the lens, 2 the dome's tip; aP.y: how far round (0..1)
    const ring = (r, y) => { const o = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; o.push([Math.cos(a) * r, y, Math.sin(a) * r, i / n]); } return o; };
    const band = (A, B, part) => { for (let i = 0; i < n; i++) { const a = A[i], b = A[i + 1], c = B[i + 1], d = B[i]; pos.push(a[0], a[1], a[2], d[0], d[1], d[2], b[0], b[1], b[2], b[0], b[1], b[2], d[0], d[1], d[2], c[0], c[1], c[2]); aP.push(part, a[3], part, d[3], part, b[3], part, b[3], part, d[3], part, c[3]); } };
    const c0 = ring(R0 * 1.18, -0.05), l0 = ring(R0, 0.2), l1 = ring(R0, H0), d1 = ring(R0 * 0.62, H0 + 0.3);
    band(c0, l0, 0); band(l0, l1, 1); band(l1, d1, 1);
    const tip = [0, H0 + 0.42, 0];
    for (let i = 0; i < n; i++) { const a = d1[i], b = d1[i + 1]; pos.push(a[0], a[1], a[2], ...tip, b[0], b[1], b[2]); aP.push(1, a[3], 2, a[3], 1, b[3]); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aP', new T.Float32BufferAttribute(aP, 2));
    return g;
}
export function flameMesh(list, tip, parent) {
    if (!list.length) return null;
    const m = new T.ShaderMaterial({
        uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uTip: { value: new T.Color(tip) } }, { uNow: CU.uNow }]),
        vertexShader: `attribute vec2 aP; uniform float uNow; uniform vec3 uTip; varying vec3 vC;
            ${FOG_V}
            void main() {
                vec3 ip = instanceMatrix[3].xyz; float sd = ip.x * 1.7 + ip.z * 0.9 + ip.y;
                vec3 p = position;
                // the flash: a bright lobe sweeping round as the mirror turns (each beacon its own phase), a softer one behind it
                float a = aP.y * 6.2832 - uNow * 4.2 - sd;
                float fl = pow(max(0.0, cos(a)), 6.0) + 0.35 * pow(max(0.0, cos(a + 3.1416)), 10.0);
                vec3 lens = mix(instanceColor * 0.62, mix(instanceColor, uTip, 0.65) * 1.45, fl);
                vC = aP.x < 0.5 ? vec3(0.13, 0.14, 0.17) : aP.x > 1.5 ? mix(instanceColor, uTip, 0.5) * 1.2 : lens;
                vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `varying vec3 vC;
            ${FOG_F}
            void main() { gl_FragColor = vec4(vC, 1.0);
                #include <fog_fragment>
                #include <colorspace_fragment>
            }`,
        fog: true, side: T.DoubleSide,
    });
    const g = flameGeo(), mesh = new T.InstancedMesh(g, m, list.length), o = new T.Object3D(), c = new T.Color();
    list.forEach((f, i) => { o.position.set(f[0], f[1], f[2]); o.rotation.set(0, (f[0] * 7 + f[2]) % 6.28, 0); o.scale.setScalar(f[3]); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(f[4])); });
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
}

// ----- Star Capsules and cargo pods. One geometry each; aP says which part a vertex is (0 the shell, 1 the bands, 2 what glows),
// and each instance has its two colours (instanceColor the shell, aB the bands and the glow). The Eggs in Lab HQ turn
// slowly and bob over their stands (spin 1); the cargo pods sliding across a race's lanes don't (spin 0) -----
const SHELL = 0x00ff00, BAND = 0xff0000, GLOWP = 0x0000ff;
function partGeo(k) {
    const g = k.geometry(), col = g.attributes.color, n = col.count, part = new Float32Array(n);
    // which part: its strongest channel; then the colour is just its shading
    for (let i = 0; i < n; i++) { const r = col.getX(i), gg = col.getY(i), b = col.getZ(i); part[i] = b > r && b > gg ? 2 : r > gg ? 1 : 0; const sh = Math.max(r, gg, b); col.setXYZ(i, sh, sh, sh); }
    g.setAttribute('aP', new T.BufferAttribute(part, 1));
    return g;
}
// an egg: wide at its foot and rounded to a point, a band of the second colour round its belly and a thinner one over it, spots that
// glow scattered over its top half
function capsuleGeo(low) {
    const k = new Kit(), n = low ? 8 : 12, one = () => 0.5;
    const prof = [[0.42, 0], [0.8, 0.16], [1.0, 0.5], [1.05, 0.86], [1.0, 1.22], [0.88, 1.58], [0.66, 1.92], [0.38, 2.18], [0.12, 2.32]];
    stack(k, 0, 0, prof.map(([r, y]) => [r, y, SHELL]), n, one);
    // (the bands stand a hair proud of the shell)
    stack(k, 0, 0, [[1.06, 0.72, BAND], [1.075, 0.86, BAND], [1.06, 1.0, BAND]], n, one);
    stack(k, 0, 0, [[0.95, 1.34, BAND], [0.93, 1.42, BAND]], n, one);
    const spots = low ? 4 : 7;
    for (let i = 0; i < spots; i++) {
        const a = i / spots * Math.PI * 2 + (i % 2) * 0.5, y = 1.55 + (i % 3) * 0.2, r = 0.9 - (i % 3) * 0.12;
        k.box(Math.cos(a) * r, y, Math.sin(a) * r, 0.3, 0.26, 0.12, GLOWP, { ry: -a + Math.PI / 2 });
    }
    return partGeo(k);
}
// a cargo pod: a ribbed container, a lit stripe round it (as wide and deep as 2.04, 1.34 high: a race scales it to its lane)
function crateGeo(low) {
    const k = new Kit();
    k.box(0, 0.67, 0, 1.9, 1.3, 1.9, SHELL, { soft: !low });
    for (const s of [-1, 1]) { k.box(s * 0.62, 0.67, 0, 0.2, 1.34, 2.0, BAND); k.box(0, 0.67, s * 0.62, 2.0, 1.34, 0.2, BAND); }
    k.box(0, 0.1, 0, 2.04, 0.2, 2.04, BAND); k.box(0, 1.26, 0, 2.04, 0.16, 2.04, BAND);
    k.box(0, 0.67, 0, 2.02, 0.14, 2.02, GLOWP);
    if (!low) for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 0.95, 0.67, sz * 0.95, 0.2, 1.36, 0.2, BAND);
    return partGeo(k);
}
function podMaterial(spin, key) {
    const m = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow;
        const rot = spin ? 'float ca = cos(uNow * 0.55 + instanceMatrix[3].x), sa = sin(uNow * 0.55 + instanceMatrix[3].x); mat2 Rr = mat2(ca, -sa, sa, ca);' : '';
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aP; attribute vec3 aB; uniform float uNow; varying float vP; varying vec3 vB; varying vec3 vLp; varying float vSh;')
            .replace('#include <beginnormal_vertex>', spin ? `#include <beginnormal_vertex>\n{ ${rot} objectNormal.xz = Rr * objectNormal.xz; }` : '#include <beginnormal_vertex>')
            .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP = aP; vB = aB; vLp = position; vSh = color.r; ${spin ? `{ ${rot} transformed.xz = Rr * transformed.xz; transformed.y += sin(uNow * 1.4 + instanceMatrix[3].x) * 0.12; }` : ''}`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNow; varying float vP; varying vec3 vB; varying vec3 vLp; varying float vSh;')
            .replace('#include <color_fragment>', `#include <color_fragment>
// the shell: the instance's colour, panel seams round it; the bands: their own colour, a sheen line across them (painted); the glow
float seam = ${spin ? '0.0' : 'smoothstep(0.9, 0.97, fract(vLp.y * 2.6 + 0.2)) * step(vP, 0.5)'};
vec3 shell = diffuseColor.rgb * (1.0 - 0.22 * seam);
vec3 band = vSh * vB * (1.0 + 0.35 * smoothstep(0.75, 1.0, sin(vLp.x * 7.0 + vLp.y * 5.0 + vLp.z * 7.0)));
float glw = step(1.5, vP);
diffuseColor.rgb = vP < 0.5 ? shell : glw > 0.5 ? mix(vB, vec3(1.0), 0.45) * (0.85 + 0.15 * sin(uNow * 3.0 + vLp.y * 4.0)) : band;
if (length(vViewPosition) < 10.0) { float dk = 1.0 - smoothstep(5.0, 10.0, length(vViewPosition)); if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < dk * 2.0) discard; }`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * (0.14 + 0.2 * step(0.5, vP) + 0.75 * glw);`);
    };
    m.customProgramCacheKey = () => key;
    return m;
}
// a sector of them in one draw: list [{ x, y, z, s (size), c1 (shell), c2 (bands), ry }]; spin: Star Capsules (turning), else cargo
// pods; cap: room for more (moving ones)
export function presentMesh(list, low, parent, spin, cap) {
    const g = spin ? capsuleGeo(low) : crateGeo(low), n = Math.max(1, cap ?? list.length), B = new Float32Array(n * 3), c = new T.Color();
    g.setAttribute('aB', new T.InstancedBufferAttribute(B, 3));
    const mesh = new T.InstancedMesh(g, podMaterial(spin, spin ? 'sbe-capsule' : 'sbe-pod'), n), o = new T.Object3D();
    // (the instance colour has to be there before the program is built: the shader reads it)
    mesh.setColorAt(0, c.set(0xffffff));
    list.forEach((J, i) => {
        o.position.set(J.x, J.y, J.z); o.rotation.set(0, J.ry || 0, 0); o.scale.set(J.sx ?? J.s, J.sy ?? J.s, J.sz ?? J.s); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, c.set(J.c1)); c.set(J.c2); B[i * 3] = c.r; B[i * 3 + 1] = c.g; B[i * 3 + 2] = c.b;
    });
    mesh.count = list.length;
    mesh.frustumCulled = false; mesh.castShadow = !low; mesh.receiveShadow = !low;
    parent.add(mesh);
    return mesh;
}
// ----- a swinging hammer: a steel pole from its pivot (local 0, 0, 0) banded in hazard colours, a heavy head swinging across x: a dark
// steel block in a collar of the sector's accent, a rubber bumper either end (the way it swings), a warning lamp in its face -----
export function bladeGeo(Wd, armLen, scale) {
    const k = new Kit({ glow: true }), L = armLen, s = scale || 1, st = styleOf(Wd);
    k.box(0, -0.4, 0, 1.8 * s, 1.4 * s, 1.8 * s, st.metal, { soft: true });
    const rl = L - 2.6 * s, segs = Math.max(4, Math.round(rl / 2.4)), sl = rl / segs;
    for (let i = 0; i < segs; i++) {
        const y = -1.1 - (i + 0.5) * sl, w = 0.6 * s;
        k.box(0, y, 0, w, sl + 0.04, w, i % 2 ? st.stripeA : st.stripeB);
    }
    k.box(0, -L, 0, 2.5 * s, 2.7 * s, 1.6 * s, st.dark, { soft: true });
    k.box(0, -L, 0, 2.62 * s, 0.8 * s, 1.72 * s, Wd.banner, { soft: true });
    for (const sx of [-1, 1]) {
        k.box(sx * 1.6 * s, -L, 0, 0.8 * s, 2.2 * s, 1.3 * s, st.metal, { soft: true });
        k.box(sx * 2.15 * s, -L, 0, 0.5 * s, 1.9 * s, 1.1 * s, 0x2a2a30, { soft: true });
    }
    for (const sz of [1, -1]) k.box(0, -L + 0.75 * s, sz * 0.82 * s, 0.6 * s, 0.4 * s, 0.12 * s, st.flame, { glow: 1 });
    return k.geometry();
}
const propMats = new Map();
// the props' material of a scene (shared by the wrecking arms' instances: the same program as the batches)
export function propMaterial(q) {
    const { flat, low } = outside(q), k = (low ? 'l' : 'm') + (flat ? '-flat' : '');
    let m = propMats.get(k);
    if (!m) { m = detailed(litMaterial(glowVCMaterial(CU.uNow), { base: 0.7, gain: 1.22, self: 0.08, key: 'prop', vertex: true, low, flat }), low); propMats.set(k, m); }
    return m;
}
// the stone laid in courses: dark joints, each stone its own shade (d: the colour; gn: how the face lies)
const MASONRY = `float cy = vLW.y * 0.62 + 0.2, ch = floor(cy), cu = (gn.x > gn.z ? vLW.z : vLW.x) * 0.42 + ch * 0.55 + 0.1;
        if (gn.y < 0.55) {
            vec2 jf = vec2(abs(fract(cu) - 0.5), abs(fract(cy) - 0.5));
            d *= 1.0 - 0.45 * max(smoothstep(0.455, 0.49, jf.y), smoothstep(0.47, 0.495, jf.x));
            d *= 0.86 + 0.28 * fract(sin(floor(cu) * 12.9898 + ch * 78.233) * 43758.5453);
        }`;
// the props' grain, by what each is made of (a Kit's uv.x: TKit below): stone pitted and mossed, iron rusted and scratched, timber's
// fibres, stained bone, woven cloth, grimy everything else. Not on what glows. Low: only the stone's courses
function detailed(m, low) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
    m.onBeforeCompile = (sh, r) => {
        prev.call(m, sh, r);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTy;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvTy = uv.x;');
        if (low) {
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTy;').replace('#include <color_fragment>', `#include <color_fragment>
{
    vec3 gn = abs(cross(dFdx(vLW), dFdy(vLW))); gn /= max(1e-6, gn.x + gn.y + gn.z);
    if (vTy > 1.5 && vTy < 2.5) {
        vec3 d = diffuseColor.rgb * 0.9;
        ${MASONRY}
        diffuseColor.rgb = mix(d, diffuseColor.rgb, min(1.0, vGlow));
    }
}`);
            return;
        }
        sh.uniforms.uGrain = { value: grainNoise() };
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying float vTy;')
            .replace('#include <color_fragment>', `#include <color_fragment>
{
    vec3 gn = abs(cross(dFdx(vLW), dFdy(vLW))); gn /= max(1e-6, gn.x + gn.y + gn.z);
    vec2 duv = gn.y > 0.55 ? vLW.xz : (gn.x > gn.z ? vLW.zy : vLW.xy);
    float ty = floor(vTy + 0.5);
    vec4 g1 = texture2D(uGrain, duv * 0.21);
    vec3 d = diffuseColor.rgb;
    if (ty < 1.5) d *= 0.84 + 0.3 * g1.a - 0.2 * g1.g * g1.g;
    else if (ty < 2.5) {
        // stone: pits and speckle, broad tone, a little moss
        float br = g1.g;
        d *= 0.5 + 0.72 * g1.r + 0.16 * g1.a - 0.26 * br;
        ${MASONRY}
        d = mix(d, d * vec3(0.72, 0.92, 0.6), smoothstep(0.55, 0.92, br) * 0.55);
    } else if (ty < 3.5) {
        // iron: pitted and dull, rust bleeding down it in thin streaks and crusting here and there, a few bright scratches
        vec4 g2 = texture2D(uGrain, duv * 0.67);
        float run = texture2D(uGrain, vec2(duv.x * 0.8, gn.y > 0.55 ? duv.y * 0.8 : duv.y * 0.1)).g;
        float rust = smoothstep(0.52, 0.9, run * 0.6 + g1.g * 0.25 + (1.0 - g2.r) * 0.3);
        d *= 0.72 + 0.28 * g2.a + 0.18 * g1.a;
        d = mix(d, d * vec3(1.9, 1.05, 0.6) + vec3(0.02, 0.007, 0.002), rust * (0.35 + 0.45 * g2.r));
        d += vec3(0.05, 0.048, 0.052) * smoothstep(0.82, 0.97, g2.b) * (1.0 - rust);
    } else if (ty < 4.5) {
        // timber: its fibres running along it
        vec2 wu = gn.y > 0.55 ? vec2(vLW.x * 0.75, vLW.z * 0.09) : vec2((vLW.x + vLW.z) * 0.75, vLW.y * 0.09);
        d *= 0.55 + 0.85 * texture2D(uGrain, wu).b - 0.24 * g1.g;
    } else if (ty < 5.5) {
        d *= 0.8 + 0.3 * g1.a;
        d = mix(d, d * vec3(0.7, 0.5, 0.3), smoothstep(0.42, 0.9, g1.g) * 0.75);
    } else if (ty < 6.5) d *= 0.74 + 0.18 * sin(duv.x * 21.0) * sin(duv.y * 21.0) + 0.38 * g1.a - 0.15 * g1.g;
    else d *= 0.93 + 0.12 * g1.a;
    diffuseColor.rgb = mix(d, diffuseColor.rgb, min(1.0, vGlow));
}`);
    };
    m.customProgramCacheKey = () => key + '|grain' + (low ? '-l' : '');
    return m;
}
// a Kit that says what each of its vertices is made of (in uv.x: 2 stone, 3 iron, 4 timber, 5 bone, 6 cloth, 7 wax; 0 anything), read
// off the colour (types: colour -> material), or o.type
export class TKit extends Kit {
    constructor(o, types) { super(o); this.types = types || new Map(); }
    stamp(from, t) { const uv = this.uv; for (let i = from; i < uv.length; i += 2) { uv[i] = t; uv[i + 1] = 0; } }
    box(x, y, z, sx, sy, sz, c, o) { const from = this.uv.length; super.box(x, y, z, sx, sy, sz, c, o); this.stamp(from, (o && o.type) ?? this.types.get(c) ?? 0); return this; }
    quad(a, b, c, d, col, o) { const from = this.uv.length; super.quad(a, b, c, d, col, o); this.stamp(from, (o && o.type) ?? this.types.get(col) ?? 0); return this; }
    addGeo(g, m4, glow) { const from = this.uv.length; super.addGeo(g, m4, glow); this.stamp(from, 0); return this; }
}
// the arms: the props' material, dissolving in a fine checker as one swings close to the camera (in a lane it would fill the screen)
export function bladeMaterial() {
    let m = propMats.get(1);
    if (!m) { m = nearFade(glowVCMaterial(CU.uNow), 'sbe-arm', 6, 13); propMats.set(1, m); }
    return m;
}

// ----- leaderboards: three holo screens on one texture, one draw -----
// the stage mats' atlas: a cell a stage (MAT.cols across), a dark mat with a gold edge, the stage's words in lime
const MAT = { cols: 4, rows: 5, w: 512, h: 128 };
function matAtlas() {
    const c = document.createElement('canvas'); c.width = MAT.cols * MAT.w; c.height = MAT.rows * MAT.h;
    return { c, t: texFrom(c) };
}
function drawMat(A, k, words) {
    const x = A.c.getContext('2d'), x0 = (k % MAT.cols) * MAT.w, y0 = Math.floor(k / MAT.cols) * MAT.h, W0 = MAT.w, H0 = MAT.h;
    x.setTransform(1, 0, 0, 1, x0, y0);
    x.fillStyle = '#b8903a'; x.fillRect(0, 0, W0, H0);
    const g = x.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, '#2a1a3a'); g.addColorStop(1, '#150e20');
    x.fillStyle = g; x.fillRect(7, 7, W0 - 14, H0 - 14);
    for (let i = 0; i < W0; i += 26) { x.fillStyle = 'rgba(200,160,255,0.05)'; x.fillRect(7 + i, 7, 13, H0 - 14); }
    x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = '#04140a'; x.lineWidth = 9;
    x.textAlign = 'center';
    fitFont(x, words, W0 - 50, 58, 400, '"Russo One", Fredoka, sans-serif', 0);
    x.strokeText(words, W0 / 2, H0 / 2 + 3); x.fillStyle = '#8aff7a'; x.fillText(words, W0 / 2, H0 / 2 + 3);
    x.setTransform(1, 0, 0, 1, 0, 0);
    A.t.needsUpdate = true;
}
// the TOP 3 podium's name plates: three rows (1st at the top), a rank and a name each
function podiumAtlas() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 384;
    return { c, t: texFrom(c), key: '-' };
}
function drawPodium(A, rows) {
    const top = (rows || []).slice(0, 3).map((r) => r.n), key = top.join('|');
    if (key === A.key) return;
    A.key = key;
    const x = A.c.getContext('2d'), BG = [['#fff0a0', '#f0a010'], ['#ffffff', '#aab4c4'], ['#ffd0a0', '#c8703a']];
    x.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 3; i++) {
        const y = i * 128, g = x.createLinearGradient(0, y, 0, y + 128);
        g.addColorStop(0, BG[i][0]); g.addColorStop(1, BG[i][1]);
        x.fillStyle = '#1a0a14'; x.fillRect(0, y, 512, 128); x.fillStyle = g; x.fillRect(8, y + 8, 496, 112);
        x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#1a0a14';
        x.textAlign = 'center'; x.font = '400 92px "Russo One", Fredoka, sans-serif'; x.fillStyle = '#ffffff';
        x.strokeText(String(i + 1), 62, y + 68); x.fillText(String(i + 1), 62, y + 68);
        const name = top[i] || '???';
        x.textAlign = 'left'; fitFont(x, name, 370, 64, 700, 'Fredoka, sans-serif', 0);
        x.lineWidth = 10; x.strokeText(name, 122, y + 66); x.fillStyle = '#ffffff'; x.fillText(name, 122, y + 66);
    }
    A.t.needsUpdate = true;
}
function boardAtlas() {
    const c = document.createElement('canvas'); c.width = 1536; c.height = 600;
    return { c, t: texFrom(c), keys: ['', '', ''] };
}
function drawBoard(A, i, title, rows, Wd) {
    const key = JSON.stringify(rows || []);
    if (key === A.keys[i]) return;
    A.keys[i] = key;
    const x = A.c.getContext('2d'), Wb = 768, H = 900, s = 512 / Wb;
    x.setTransform(s, 0, 0, 600 / H, i * 512, 0);
    const glow = '#' + new T.Color(Wd.glow).getHexString(), acc = '#' + new T.Color(Wd.banner).getHexString();
    // a wall monitor: a deep navy screen, scanlines, a header bar in the sector's colour, a steel bezel with a status light
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1c3a'); g.addColorStop(1, '#120c1c');
    x.fillStyle = g; x.fillRect(0, 0, Wb, H);
    for (let k = 0; k < H; k += 6) { x.fillStyle = 'rgba(200,160,255,0.035)'; x.fillRect(0, k, Wb, 2); }
    const hg = x.createLinearGradient(0, 30, 0, 140); hg.addColorStop(0, acc); hg.addColorStop(1, 'rgba(0,0,0,0.25)');
    x.fillStyle = hg; x.fillRect(26, 28, Wb - 52, 108);
    x.lineWidth = 16; x.strokeStyle = '#4c4658'; x.strokeRect(8, 8, Wb - 16, H - 16);
    x.lineWidth = 4; x.strokeStyle = glow; x.strokeRect(17, 17, Wb - 34, H - 34);
    x.fillStyle = '#5aff7a'; x.beginPath(); x.arc(Wb - 46, H - 40, 8, 0, Math.PI * 2); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    fitFont(x, title, Wb - 110, 70, 400, '"Russo One", Fredoka, sans-serif', 0.2);
    x.lineWidth = 12; x.strokeStyle = '#14081c'; x.strokeText(title, Wb / 2, 84); x.fillStyle = '#ffffff'; x.fillText(title, Wb / 2, 84);
    x.fillStyle = glow; x.fillRect(60, 148, Wb - 120, 4);
    (rows || []).slice(0, 9).forEach((r, k) => {
        const y = 196 + k * 76;
        x.fillStyle = k % 2 ? 'rgba(200,160,255,0.05)' : 'rgba(200,160,255,0.12)'; x.fillRect(38, y - 33, Wb - 76, 66);
        x.textAlign = 'left'; x.lineWidth = 8; x.strokeStyle = '#14081c';
        const name = '#' + (k + 1) + ' ' + r.n;
        fitFont(x, name, Wb - 320, 42, 700, 'Fredoka, sans-serif', 0);
        x.fillStyle = k === 0 ? '#ffd23a' : k === 1 ? '#e8ecf4' : k === 2 ? '#ffa86a' : '#ffffff';
        x.strokeText(name, 54, y); x.fillText(name, 54, y);
        x.textAlign = 'right'; x.font = '700 42px Fredoka, sans-serif'; x.strokeText(fmt(r.v), Wb - 54, y); x.fillStyle = glow; x.fillText(fmt(r.v), Wb - 54, y);
    });
    if (!rows || !rows.length) { x.textAlign = 'center'; x.font = '700 46px Fredoka, sans-serif'; x.fillStyle = '#e0d0ff'; x.fillText('Be the first!', Wb / 2, 224); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    A.t.needsUpdate = true;
}

// ----- shapes -----
// rings from the bottom up, each [radius, height, colour], many-sided and a little uneven, flat-shaded; the top ring closes with a
// cap. A kit of these is part of the sector's one batch: more shapes, not more draws.
export function stack(kit, x, z, rings, sides, R, sq, glow) {
    const wob = rings.map(() => { const w = []; for (let i = 0; i < sides; i++) w.push(0.86 + R() * 0.28); return w; });
    const at = (r, i) => { const a = i / sides * Math.PI * 2 + 0.3, k = rings[r][0] * wob[r][i % sides]; return [x + Math.cos(a) * k, rings[r][1], z + Math.sin(a) * k * (sq || 1)]; };
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) kit.quad(at(r, i + 1), at(r, i), at(r + 1, i), at(r + 1, i + 1), rings[r][2], { c2: rings[r + 1][2], glow: glow || 0 });
    const t = rings.length - 1, top = [x, rings[t][1] + rings[t][0] * 0.08, z];
    for (let i = 0; i < sides; i++) kit.quad(at(t, i + 1), at(t, i), top, top, rings[t][2], { glow: glow || 0 });
}
// an asteroid: a lumpy ball (its middle at x, y, z; half sizes sx, sy, sz), lighter on top, dark under; glow: a Kit glow number
// (5.xx: it drifts up and down)
const LUMP = [-1, -0.58, -0.08, 0.46, 0.86];
export function lump(kit, x, y, z, sx, sy, sz, R, cTop, cBot, glow, sides) {
    const N = sides || 7, rings = LUMP.map((t) => { const r = Math.sqrt(1 - t * t * 0.9), w = []; for (let i = 0; i < N; i++) w.push(r * (0.76 + R() * 0.46)); return w; });
    const at = (l, i) => { const a = (i % N) / N * Math.PI * 2, r = rings[l][i % N]; return [x + Math.cos(a) * r * sx, y + LUMP[l] * sy, z + Math.sin(a) * r * sz]; };
    const cols = LUMP.map((t) => mixC(cBot, cTop, (t + 1) / 2)), L = LUMP.length - 1, g = glow || 0;
    for (let l = 0; l < L; l++) for (let i = 0; i < N; i++) kit.quad(at(l, i + 1), at(l, i), at(l + 1, i), at(l + 1, i + 1), cols[l], { c2: cols[l + 1], glow: g });
    const top = [x, y + sy, z], bot = [x, y - sy * 1.06, z];
    for (let i = 0; i < N; i++) { kit.quad(at(L, i + 1), at(L, i), top, top, cTop, { glow: g }); kit.quad(at(0, i), at(0, i + 1), bot, bot, cBot, { glow: g }); }
}
// a cluster of crystals leaning out of whatever they grow from
function crystals(P, x, y, z, s, c, R) {
    const n = 3 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
        const a = R() * 6.28, h = s * (0.8 + R() * 1.2), w = s * (0.22 + R() * 0.14), lean = 0.15 + R() * 0.45;
        P.box(x + Math.cos(a) * s * 0.25, y + h * 0.42, z + Math.sin(a) * s * 0.25, w, h, w, i % 2 ? c : mixC(c, 0xffffff, 0.35), { glow: 1, rx: Math.sin(a) * lean, rz: -Math.cos(a) * lean, ry: a });
    }
}
// a round pylon (a column, a jar's neck): an eight-sided column with a collar at its foot and its top, bands of colour c round it
function pylon(kit, x, z, h, r, body, c, y0, glow) {
    const y = y0 || 0, one = () => 0.5, g = glow || 0;
    stack(kit, x, z, [[r * 1.3, y, shade(body, 0.7)], [r * 1.3, y + r * 0.5, shade(body, 0.8)], [r, y + r * 0.7, body], [r, y + h - r * 0.6, shade(body, 1.06)], [r * 1.22, y + h - r * 0.4, shade(body, 0.85)], [r * 1.22, y + h, shade(body, 0.9)]], 8, one, 1, g);
    for (const f of [0.34, 0.66]) stack(kit, x, z, [[r * 1.05, y + h * f - r * 0.2, c], [r * 1.05, y + h * f + r * 0.2, c]], 8, one, 1, g);
}
// a potted palm (the lab's office plants): a white pot with a rim of the sector's colour, a ringed trunk curving up, a crown of
// fronds arching out and drooping (they sway in the air from the vents: glow 4). y0: its foot
export function palm(P, x, z, h, st, R, low, y0) {
    const y0p = y0 || 0, a0 = R() * 6.28, lean = 0.06 + R() * 0.14, n = low ? 3 : 5, sd = low ? 5 : 6, one = () => 0.5, r0 = h * 0.05, pr = h * 0.16;
    stack(P, x, z, [[pr * 0.78, y0p, shade(st.trunk, 0.8)], [pr, y0p + pr * 1.3, st.trunk], [pr * 1.08, y0p + pr * 1.42, st.panel], [pr * 1.08, y0p + pr * 1.6, st.panel]], sd + 2, one);
    P.box(x, y0p + pr * 1.5, z, pr * 1.6, 0.1, pr * 1.6, 0x4a3424);
    const y = y0p + pr * 1.5, hh = h - pr * 1.5;
    const cx = (f) => x + Math.cos(a0) * lean * hh * f * f, cz = (f) => z + Math.sin(a0) * lean * hh * f * f;
    for (let i = 0; i < n; i++) {
        const f0 = i / n, f1 = (i + 1) / n, r = r0 * (1 - f0 * 0.35);
        stack(P, cx((f0 + f1) / 2), cz((f0 + f1) / 2), [[r * 1.14, y + f0 * hh, 0x7a5a3a], [r * 0.9, y + f1 * hh + 0.06, 0x9a7650]], sd, one);
    }
    const tx = cx(1), tz = cz(1), ty = y + hh, nf = low ? 6 : 8;
    for (let i = 0; i < nf; i++) {
        const a = i / nf * Math.PI * 2 + R() * 0.5, ca = Math.cos(a), sa = Math.sin(a), L1 = h * (0.22 + R() * 0.06), L2 = h * (0.24 + R() * 0.07);
        const p1 = 0.25 + R() * 0.3, p2 = -0.5 - R() * 0.35, c = i % 2 ? st.leaf : st.leaf2, wd = h * 0.09;
        const y1 = ty + 0.2;
        P.box(tx + ca * Math.cos(p1) * L1 / 2, y1 + Math.sin(p1) * L1 / 2, tz + sa * Math.cos(p1) * L1 / 2, L1, 0.16, wd, c, { ry: -a, rz: p1, order: 'YZX', glow: 4 });
        const ex = tx + ca * Math.cos(p1) * L1, ey = y1 + Math.sin(p1) * L1, ez = tz + sa * Math.cos(p1) * L1;
        P.box(ex + ca * Math.cos(p2) * L2 / 2, ey + Math.sin(p2) * L2 / 2, ez + sa * Math.cos(p2) * L2 / 2, L2, 0.14, wd * 0.72, shade(c, 1.1), { ry: -a, rz: p2, order: 'YZX', glow: 4 });
    }
}
// a potted cactus (somebody's desk plant, grown huge on the lab's goo): a ribbed column in a pot, an arm or two bending up. y0: its foot
export function cactus(P, x, z, h, st, R, low, y0) {
    const yp = y0 || 0, r = h * 0.11, sd = low ? 6 : 8, c = st.cactus, c2 = shade(st.cactus, 0.74), one = () => 0.5, pr = r * 1.9;
    stack(P, x, z, [[pr * 0.8, yp, shade(st.trunk, 0.8)], [pr, yp + pr * 1.1, st.trunk], [pr * 1.06, yp + pr * 1.2, st.accent], [pr * 1.06, yp + pr * 1.34, st.accent]], sd, one);
    const y = yp + pr * 1.25;
    stack(P, x, z, [[r * 1.05, y - 0.2, c2], [r, y + h * 0.82, c], [r * 0.62, y + h, shade(c, 1.08)]], sd, one);
    const arms = low ? 1 : 1 + (R() < 0.6 ? 1 : 0), a0 = R() * 6.28;
    for (let i = 0; i < arms; i++) {
        const ang = a0 + i * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), ay = y + h * (0.32 + R() * 0.22), out = r * 2.5, ah = h * (0.26 + R() * 0.14), ra = r * 0.7;
        P.box(x + ca * out * 0.5, ay, z + sa * out * 0.5, out, ra * 1.7, ra * 1.7, c, { ry: -ang });
        stack(P, x + ca * out, z + sa * out, [[ra, ay - ra * 0.8, c2], [ra, ay + ah * 0.8, c], [ra * 0.6, ay + ah, shade(c, 1.08)]], sd, one);
    }
}
// a cable strung across the way: sagging from (x0, y, z) to (x1, y, z), little warning lights hanging from it in the sector's colours
// (they sway in the draught: glow 4 for the cable, 1 for the bulbs)
function bunting(K, x0, x1, y, z, sag, cols, gap) {
    const n = Math.max(2, Math.round((x1 - x0) / ((gap || 2.4) * 1.4))), yAt = (u) => y - sag * 4 * u * (1 - u);
    for (let s = 0; s < 4; s++) {
        const u0 = s / 4, u1 = (s + 1) / 4, xa = x0 + (x1 - x0) * u0, xb = x0 + (x1 - x0) * u1, ya = yAt(u0), yb = yAt(u1);
        K.box((xa + xb) / 2, (ya + yb) / 2, z, Math.hypot(xb - xa, yb - ya) + 0.1, 0.16, 0.16, 0x1e2028, { rz: Math.atan2(yb - ya, xb - xa) });
    }
    for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, yy = yAt(u), c = cols[i % cols.length];
        K.box(x, yy - 0.3, z, 0.22, 0.4, 0.22, 0x1e2028);
        K.box(x, yy - 0.75, z, 0.5, 0.55, 0.5, c, { glow: 1, soft: true });
    }
}
// ----- far away: the rest of Site K round the Test Track, out on the hills to the haze: blocky lab buildings with bands of windows and
// plant on their roofs, storage silos, cooling towers breathing steam, antenna masts with red lights; greenhouse domes in Toxic Works,
// snow on the roofs in the Frost Lab, lit windows and rubble drifting in the air in the Plasma Core. kits: a few along the way (each
// culled on its own); from z0 north to z1 -----
export function horizon(Wd, kits, R, z0, z1, low) {
    const n = kits.length, span = z0 - z1, step = low ? 230 : 150, st = styleOf(Wd), id = Wd.id, one = () => 0.5;
    const wallC = mixC(Wd.floor2, Wd.wall, 0.35), dark = shade(st.glass, 0.3), night = id === 'void', roof = id === 'cryo' ? 0xffffff : st.cap;
    for (let z = z0; z > z1; z -= step) for (const sx of [-1, 1]) {
        const s = 22 + R() * 40, x = sx * Math.max(230 + R() * 400, s * 1.6 + 175), zz = z - R() * step * 0.8, gy = groundAt(x, zz) - 3, pick = R();
        const kit = kits[Math.min(n - 1, Math.max(0, Math.floor((z0 - zz) / span * n)))];
        if (pick < 0.42 || (low && pick < 0.6)) {
            // a lab building: a block, bands of windows round it (some lit at night), a roof trim, plant on its roof
            const w = s * (1 + R() * 0.8), d = s * (0.8 + R() * 0.6), h = s * (0.6 + R() * 0.9);
            kit.box(x, gy + h / 2, zz, w, h, d, wallC);
            const bands = Math.min(low ? 3 : 6, Math.max(1, Math.floor(h / 9)));
            for (let b = 0; b < bands; b++) { const lit = night && (b + Math.round(x)) % 3 === 0; kit.box(x, gy + 6 + b * (h - 8) / bands, zz, w + 0.5, 2.8, d + 0.5, lit ? st.lamp : dark, lit ? { glow: 1 } : undefined); }
            kit.box(x, gy + h + 0.6, zz, w + 1.2, 1.2, d + 1.2, roof);
            kit.box(x, gy + h * 0.12, zz, w + 0.3, 1.4, d + 0.3, Wd.banner);
            if (!low) { kit.box(x - w * 0.22, gy + h + 2.6, zz, w * 0.3, 3, d * 0.3, st.metal); stack(kit, x + w * 0.25, zz, [[d * 0.12, gy + h + 1, st.steel], [d * 0.12, gy + h + 5, st.steel]], 8, one); }
            if (id === 'biolab' && R() < 0.7) stack(kit, x, zz, [[d * 0.36, gy + h + 1.2, mixC(st.glass, 0xffffff, 0.3)], [d * 0.33, gy + h + 1.2 + d * 0.14, st.glass], [d * 0.24, gy + h + 1.2 + d * 0.26, st.glass], [d * 0.04, gy + h + 1.2 + d * 0.34, 0xffffff]], low ? 8 : 12, one, 1, 1);
        } else if (pick < 0.64) {
            // storage silos: tall drums with domed tops, a band of the sector's colour, a catwalk ring
            const r = s * 0.24, m = low ? 2 : 3;
            for (let i = 0; i < m; i++) {
                const h = s * (1 + R() * 0.6), cx = x + (i - (m - 1) / 2) * r * 2.4;
                stack(kit, cx, zz, [[r, gy, st.steel], [r, gy + h, st.steel], [r * 0.72, gy + h + r * 0.5, roof], [r * 0.16, gy + h + r * 0.78, roof]], low ? 8 : 10, one);
                stack(kit, cx, zz, [[r * 1.02, gy + h * 0.32, Wd.banner], [r * 1.02, gy + h * 0.32 + 2.4, Wd.banner]], low ? 8 : 10, one);
                stack(kit, cx, zz, [[r * 1.12, gy + h * 0.7, st.dark], [r * 1.12, gy + h * 0.7 + 0.8, st.dark]], 8, one);
            }
        } else if (pick < 0.82) {
            // a cooling tower: a waisted drum of concrete, a striped band near its lip, steam drifting up out of it
            const r = s * 0.6, h = s * 1.25;
            stack(kit, x, zz, [[r, gy, st.rock2], [r * 0.86, gy + h * 0.25, st.rock], [r * 0.68, gy + h * 0.62, st.rock], [r * 0.72, gy + h * 0.88, st.rock], [r * 0.75, gy + h, shade(st.rock, 1.08)]], low ? 10 : 14, one);
            stack(kit, x, zz, [[r * 0.735, gy + h * 0.9, Wd.banner], [r * 0.748, gy + h * 0.95, Wd.banner]], low ? 10 : 14, one);
            if (!low) for (let i = 0; i < 2; i++) lump(kit, x + (i - 0.5) * r * 0.4, gy + h + r * (0.35 + i * 0.5), zz, r * (0.75 - i * 0.15), r * 0.38, r * (0.75 - i * 0.15), R, 0xffffff, night ? 0x8a7ac8 : 0xdfe6ee, 5.1 + i * 0.3, 7);
        } else {
            // an antenna mast: a lattice tower, a dish, a red light on top
            const h = s * 2.0;
            kit.box(x, gy + h / 2, zz, 1.8, h, 1.8, st.metal);
            for (let y = gy + h / 6; y < gy + h; y += h / 6) kit.box(x, y, zz, 3.6, 0.6, 3.6, st.metal);
            kit.box(x + sx * 2.4, gy + h * 0.7, zz, 0.6, 7, 7, roof, { rz: sx * 0.5 });
            kit.box(x, gy + h + 1.2, zz, 2.8, 2.4, 2.8, 0xff3a2a, { glow: 1 });
        }
        // the Plasma Core: rubble drifting in the air, glowing crystals on it
        if (night && !low && R() < 0.55) { const fx = x + (R() - 0.5) * 60, fz = zz + (R() - 0.5) * 60, fyv = gy + 50 + R() * 70, fs = 6 + R() * 10; lump(kit, fx, fyv, fz, fs, fs * 0.6, fs, R, st.rock, st.rock2, 5.05 + R() * 0.8, 7); crystals(kit, fx, fyv + fs * 0.5, fz, fs * 0.5, st.glowRock, R); }
    }
}
// ----- the Test Track's edge: down one side (sx -1 west, 1 east), its kerb's inner face at xIn, from z0 north up to z1, riding the floor
// (ctx.fy; flat where there's none, like a race's lanes): a kerb at the runners' height with a strip of paint, a tall lab wall (a band
// of hazard stripes along its foot, a trim and a coping along its top, two pipes running along it on brackets, an observation window
// now and then), a steel column now and then with a warning beacon on top; between each pair of columns a steel truss right across the
// way overhead, X-braced, a cable of warning lights sagging under it. skip(z): no column there (a door's frame, a blast door's dock).
// ctx.D (the decal quads, when there are any): the stripes -----
// ===== indoors: every stage is a room of the lab (shared/world.js ROOM, doorLimit) =====
const ROOM = SW.ROOM || { h: 34, lobbyH: 50 }, DOOR = { hw: W.doorHW || 14, t: W.doorT || 3.2 };
// a wall along z at x, facing face (+1: +x, -1: -x), y0..y1 over the floor fy (riding it: its ends stand upright)
export function rideWall(K, FB, fy, x, z0, z1, y0, y1, face, c, o) {
    const tl = (o && o.tile) || 8;
    for (const [a, b] of floorPieces(FB || [], z0, z1)) {
        const hN = fy ? fy(a) : 0, hS = fy ? fy(b) : 0;
        if (face < 0) K.quad([x, hN + y0, a], [x, hS + y0, b], [x, hS + y1, b], [x, hN + y1, a], c, { uv: [a / tl, y0 / tl, b / tl, y1 / tl], ...(o || {}) });
        else K.quad([x, hS + y0, b], [x, hN + y0, a], [x, hN + y1, a], [x, hS + y1, b], c, { uv: [b / tl, y0 / tl, a / tl, y1 / tl], ...(o || {}) });
    }
}
// a ceiling from x0 to x1, z0 to z1, dy over the floor (riding it), facing down
export function rideCeil(K, FB, fy, x0, x1, z0, z1, dy, c, o) {
    for (const [a, b] of floorPieces(FB || [], z0, z1)) { const hN = (fy ? fy(a) : 0) + dy, hS = (fy ? fy(b) : 0) + dy; K.quad([x0, hN, a], [x1, hN, a], [x1, hS, b], [x0, hS, b], c, { uv: [x0 / 8, a / 8, x1 / 8, b / 8], ...(o || {}) }); }
}
// a stage's hall from zn up to zs (zn < zs): its two walls (dark plaster over a timber wainscot, a chair rail, a cornice, a dark frieze),
// its ceiling of beams, a timber post and a beam across every bay with a sconce on each post and a cobweb at its top, a moonlit window
// in the bay between every other pair, and the plaster between hung thick with trinkets (decor.js). C: the plaster kit, Q: the props'
// (neither throws a shadow); ctx.WK: the timber kit, ctx.xk: this hall's decor kit, ctx.dec: the Decor, ctx.lights: where a flame's halo
// goes, ctx.R2: this hall's random numbers. o: { skip(z): no post, window or trinket there (a doorway, a press) }
const HANG = [8.6, 15.2, 21.8, 28.2];
function roomShell(C, Q, zn, zs, ctx, o) {
    o = o || {};
    if (zs - zn < 0.5) return;
    const { Wd, st, low, kw, dec } = ctx, fy = ctx.fy || (() => 0), FB = ctx.FB || [], H = ROOM.h, X = XIN, Wk = ctx.WK, DK = ctx.xk, R = ctx.R2 || rng(5);
    const plank = mixC(st.wood, Wd.wall2, 0.3), beamC = shade(st.wood, 0.78), postC = shade(st.wood, 0.92), railC = mixC(shade(st.wood, 0.85), kw.keys[1], 0.3), ceilC = shade(Wd.wall2, 0.7);
    for (const sx of [-1, 1]) {
        const x = sx * X;
        rideWall(C, FB, fy, x, zn, zs, 4.8, H - 3.2, -sx, Wd.wall);
        rideWall(C, FB, fy, x, zn, zs, H - 3.2, H, -sx, Wd.wall2);
        rideWall(Wk, FB, fy, x, zn, zs, -2, 4.8, -sx, plank, { tile: 4 });
        ride(Wk, FB, fy, x - sx * 0.3, zn, zs, 4.6, 0.6, 0.8, railC, { tile: 4 });
        ride(Wk, FB, fy, x - sx * 0.22, zn, zs, 0, 0.44, 1.1, shade(plank, 0.7), { tile: 4 });
        ride(Wk, FB, fy, x - sx * 0.45, zn, zs, H - 3.6, 0.9, 0.8, beamC, { tile: 4 });
    }
    // (a ceiling of dark boards)
    rideCeil(Wk, FB, fy, -X, X, zn, zs, H, mixC(ceilC, st.wood2, 0.55));
    // two beams the long way too, a third of the way in from each wall
    for (const sx of [-1, 1]) ride(Wk, FB, fy, sx * X * 0.52, zn, zs, H - 1.6, 1.6, 1.6, shade(beamC, 0.9), { tile: 4 });
    const bay = low ? 36 : 27, n = Math.max(1, Math.round((zs - zn) / bay)), sp = (zs - zn) / n, av = [];
    const skipAt = (z) => !!(o.skip && o.skip(z));
    for (let i = 0; i <= n; i++) {
        const z = zn + i * sp;
        if (i > 0 && i < n && !skipAt(z)) {
            const Wz = lifted(Wk, fy(z)), Pz = lifted(Q, fy(z)), y0 = fy(z);
            Wz.box(0, H - 1.1, z, X * 2, 2.2, 1.8, beamC, { tile: 4 });
            Pz.box(0, H - 2.4, z, X * 2 - 4, 0.3, 0.4, st.dark);
            for (const sx of [-1, 1]) {
                const x = sx * (X - 0.6);
                Wz.box(x, (H - 2.2) / 2, z, 1.2, H - 2.2, 2.3, postC, { tile: 4 });
                for (const yb of [1.4, 11.6, 21.6, H - 2.9]) Pz.box(x - sx * 0.05, yb, z, 1.4, 0.5, 2.6, st.dark);
                Wz.box(sx * (X - 3.8), H - 4.1, z, 6.4, 0.8, 1.2, beamC, { rz: -sx * 0.63, tile: 4 });
                // the sconce on its face, its halo, a cobweb either side at the top
                const f = dec.sconce(DK, sx * (X - 1.2), 10.4 + y0, z, -sx, 0, 4.8);
                ctx.lights.push([f[0] - sx * 0.3, f[1], f[2], 3.2, st.flame]);
                // its pool reaching the floor, and the post's foot in shadow
                ctx.bake.light(sx * (X - 3.4), y0 + 1.0, z, ctx.candle, 12.5, 0.4);
                ctx.shadows.floor(sx * (X - 0.7), y0, z, 1.6, 2.1, 0.5);
                if (!low || i % 2) for (const sz of [-1, 1]) dec.web(DK, sx * X, y0 + H - 3.6, z + sz * 1.4, -sx, 0, 6, sz * sx > 0);
                av.push([z - 2.1, z + 2.1]);
            }
        }
        if (i >= n) continue;
        // the bay from this post to the next: a window in every other one (its moonlight a sconce's cousin)
        const zm = z + sp / 2, y0 = fy(zm);
        if (i % 2 === 0 && sp > 18 && !skipAt(zm)) {
            for (const sx of [-1, 1]) { dec.put(DK, 'window', sx * X, 16.8 + y0, zm, 11.5, -sx, 0, { lift: 0.2 }); ctx.bake.window(sx * X, 16.8 + y0, zm, -sx); }
            av.push([zm - 4.6, zm + 4.6]);
        }
    }
    const avoid = (z, w) => skipAt(z) || skipAt(z - w / 2) || skipAt(z + w / 2) || av.some((a) => z + w / 2 > a[0] && z - w / 2 < a[1]);
    for (const sx of [-1, 1]) dec.wall(DK, R, sx * X, -sx, zn + 0.5, zs - 0.5, low ? [HANG[0], HANG[2]] : HANG, avoid, { fy, gap: 1.1 });
}
// the wall between two halls at z, a wide doorway in it: planks the full height, a big X-braced panel either side of the opening (a
// frame, two boards corner to corner, an iron plate where they cross), a stout jamb with iron bands, knee braces, a header beam, the
// stage's plate over it on both faces (hung on chains) with a sconce either side, and the funnel's leaves: two angled plank panels
// either side on both faces, running out from the jambs (shared/world.js doorLimit: you slide along them into the opening)
function doorWall(C, Q, z, ctx, plate, y0) {
    y0 = y0 || 0;
    const { Wd, st, low, kw, dec } = ctx, H = ROOM.h, U = GATE.under, hw = DOOR.hw, t = DOOR.t, X = XIN + 0.4, Wk = lifted(ctx.WK, y0), P = lifted(Q, y0), Dq = lifted(ctx.dk || Q, y0), DK = ctx.xk;
    const back = mixC(shade(st.wood, 0.7), Wd.wall2, 0.25), frameC = shade(st.wood, 1.05), braceC = mixC(st.wood, 0x9a7a5a, 0.25), beamC = shade(st.wood, 0.78), jambC = shade(st.wood, 0.9);
    for (const sx of [-1, 1]) {
        const xm = sx * (hw + X) / 2, w = X - hw;
        Wk.box(xm, H / 2 - 1, z, w, H + 2, t, back, { tile: 4 });
        // the X-braced panel, on both faces
        const ph = U - 2.0, pw = w - 1.0, cy = 0.9 + ph / 2;
        for (const sz of [1, -1]) {
            const zf = z + sz * (t / 2 + 0.14);
            for (const dx of [-1, 1]) Wk.box(xm + dx * (pw / 2 - 0.45), cy, zf, 0.9, ph, 0.3, frameC, { tile: 4 });
            for (const dy of [-1, 1]) Wk.box(xm, cy + dy * (ph / 2 - 0.5), zf, pw, 1.0, 0.3, frameC, { tile: 4 });
            const iw = pw - 1.8, ih = ph - 2.0, L = Math.hypot(iw, ih), ang = Math.atan2(ih, iw);
            for (const s2 of [-1, 1]) Wk.box(xm, cy, zf + sz * 0.16, L, 1.0, 0.34, braceC, { rz: s2 * ang, tile: 4 });
            P.box(xm, cy, zf + sz * 0.42, 1.9, 1.9, 0.2, st.dark, { rz: Math.PI / 4 });
            if (!low) for (const [bx, by] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Dq.box(xm + bx * (pw / 2 - 0.45), cy + by * (ph / 2 - 0.5), zf + sz * 0.2, 0.5, 0.5, 0.18, st.dark);
        }
        // the jamb: timber, iron bands; a knee brace up into the header
        Wk.box(sx * (hw + 0.7), U / 2, z, 1.4, U + 0.2, t + 0.6, jambC, { tile: 4 });
        for (const yb of [2.6, 8.6, 14.6]) P.box(sx * (hw + 0.7), yb, z, 1.7, 0.5, t + 1.0, st.dark);
        ctx.shadows.floor(sx * (hw + 0.7), y0, z, 1.7, t / 2 + 1.4, 0.55);
        Wk.box(sx * (hw - 1.7), U - 1.7, z, 4.8, 0.9, t + 0.4, beamC, { rz: -sx * Math.PI / 4, tile: 4 });
        // the funnel: a leaf on each face, from the jamb's corner out to the hall's wall at 45 degrees
        for (const sz of [1, -1]) {
            const GL = X - hw - 0.4, len = GL * Math.SQRT2, ry = Math.atan2(-sz, sx), gh = 9.5, cx = sx * (hw + GL / 2), cz = z + sz * (t / 2 + GL / 2 + 0.1);
            Wk.box(cx, gh / 2, cz, len, gh, 0.7, back, { ry, tile: 4 });
            ctx.shadows.floor(cx, y0, cz, len / 2, 1.3, 0.4, { ry, box: 0.85 });
            for (const yy of [0.5, gh - 0.5]) Wk.box(cx, yy, cz, len, 1.0, 1.0, frameC, { ry, tile: 4 });
            for (const e of [-1, 1]) Wk.box(cx + e * sx * GL / 2, gh / 2 + 0.2, cz + e * sz * GL / 2, 1.0, gh + 0.4, 1.0, beamC, { tile: 4 });
            const dl = Math.hypot(len - 1.4, gh - 2.0), da = Math.atan2(gh - 2.0, len - 1.4);
            for (const s2 of [-1, 1]) Wk.box(cx, gh / 2, cz, dl, 0.8, 1.0, braceC, { ry, rz: s2 * da, tile: 4 });
        }
    }
    // over the opening: planks, the header beam across the whole wall, the plate on chains with a sconce either side
    Wk.box(0, U + 2.4 + (H - U - 2.4) / 2, z, hw * 2, H - U - 2.4, t, back, { tile: 4 });
    Wk.box(0, U + 1.2, z, X * 2, 2.4, t + 0.8, beamC, { tile: 4 });
    P.box(0, U + 0.1, z, hw * 2, 0.3, t + 0.9, st.dark);
    const pw = 18, ph = 6, py = U + 6.2;
    for (const sz of [1, -1]) {
        const zf = z + sz * (t / 2 + 0.36);
        P.box(0, py + y0 * 0, zf, pw + 1.4, ph + 1.4, 0.5, st.dark);
        ctx.PL.quad(plate, 0, py + y0, z + sz * (t / 2 + 0.66), pw, ph, sz < 0);
        for (const e of [-1, 1]) P.box(e * (pw / 2 + 0.3), (py + ph / 2 + H) / 2, zf, 0.3, H - py - ph / 2, 0.3, st.metal);
        for (const e of [-1, 1]) {
            const f = dec.sconce(DK, e * (hw + 3.8), py + y0, z + sz * (t / 2), 0, sz, 4.8);
            ctx.lights.push([f[0], f[1], f[2] + sz * 0.3, 3.2, st.flame]);
            ctx.bake.light(e * (hw + 2), y0 + 1.2, z + sz * (t / 2 + 3.6), ctx.candle, 11, 0.35);
            dec.web(DK, e * (X - 0.2), y0 + H, z + sz * (t / 2), 0, sz, 7, e * sz < 0);
        }
    }
}
export function railRun(S, P, sx, xIn, z0, z1, ctx, skip) {
    const { Wd, st, low } = ctx, len = z1 - z0, Q = ctx.dk || P, xc = sx * (xIn + WT / 2), fy = ctx.fy || (() => 0), FB = ctx.FB || [];
    if (len <= 0.1) return;
    if (!ctx.fy) S.box(xc, -CASE / 2, (z0 + z1) / 2, WT, CASE, len, Wd.wall2, { tile: 8 });
    ride(S, FB, fy, xc, z0, z1, 0, WT + 0.3, 0.6, shade(Wd.floor2, 0.92), { tile: 8 });
    ride(P, FB, fy, sx * (xIn - 0.04), z0, z1, 0.13, 0.08, 0.34, Wd.banner);
    // the wall: lab panels, hazard stripes along its foot, a trim and a coping along its top
    const xw = sx * (xIn + WT - 0.55), wh = 5.6, top = 0.6 + wh, xi = xw - sx * 0.55;
    ride(S, FB, fy, xw, z0, z1, 0.6, 1.1, wh, Wd.wall, { tile: 8 });
    if (ctx.D) rideStripe(ctx.D, FB, ctx.fy, xi - sx * 0.04, z0, z1, 0.9, 2.0, -sx, st.stripeA, st.stripeB);
    else ride(P, FB, fy, xw, z0, z1, 0.9, 1.2, 1.1, Wd.trim);
    // (the bands stand well proud of the wall: a few hundredths, seen from far down the way, flicker against it)
    ride(P, FB, fy, xw, z0, z1, top - 0.75, 1.4, 0.4, Wd.trim);
    ride(P, FB, fy, xw, z0, z1, top, 1.36, 0.26, st.cap);
    // two pipes along its inner face, on brackets (close up)
    ride(P, FB, fy, xi - sx * 0.42, z0, z1, top - 1.55, 0.5, 0.5, st.steel, { soft: !low });
    ride(P, FB, fy, xi - sx * 0.36, z0, z1, top - 2.3, 0.36, 0.36, st.accent, { soft: !low });
    const mg = low ? 12 : 8, mn = Math.floor(len / mg);
    for (let i = 0; i < mn; i++) {
        const z = z0 + (i + 0.5) * mg, Qz = lifted(Q, fy(z));
        Qz.box(xi - sx * 0.3, top - 1.9, z, 0.6, 1.5, 0.3, st.dark);
        // an observation window every so often: dark glass in a steel frame, a little light inside
        if (!low && i % 4 === 1 && !(skip && skip(z))) { Qz.box(xi - sx * 0.05, 3.4, z, 0.12, 1.5, 4.4, st.metal); Qz.box(xi - sx * 0.1, 3.4, z, 0.08, 1.2, 4.0, shade(st.glass, 0.4)); Qz.box(xi - sx * 0.12, 3.75, z - 1.2, 0.06, 0.3, 0.6, st.lamp, { glow: 1 }); }
    }
    // steel columns: a dark shaft, bright face plates, a stripe at its foot, a warning beacon on top; a truss across to its twin
    const pg = low ? 66 : 44, pn = Math.max(1, Math.floor(len / pg)), psp = len / pn, H = 18.4;
    for (let i = 0; i < pn; i++) {
        const z = z0 + (i + 0.5) * psp;
        if (skip && skip(z)) continue;
        const x = sx * (xIn + WT - 0.2), f = fy(z), Pq = lifted(P, f), Sq = lifted(S, f);
        Pq.box(x, 0.7, z, 2.8, 1.4, 3.0, st.dark);
        Sq.box(x, H / 2 + 0.5, z, 1.8, H - 1, 1.6, st.metal, { tile: 8 });
        Pq.box(x - sx * 0.95, H / 2 + 0.5, z, 0.14, H - 1.4, 1.2, st.steel);
        for (const sz of [-1, 1]) Pq.box(x, H / 2 + 0.5, z + sz * 0.85, 1.4, H - 1.4, 0.12, st.steel);
        Pq.box(x, top + 0.6, z, 2.2, 0.5, 2.0, Wd.trim);
        Pq.box(x, H + 0.3, z, 2.4, 0.8, 2.4, st.dark);
        if (i % 2 === 0) ctx.fl.push([x, f + H + 0.7, z, 1.4, st.flame]);
        // (once for both sides) the truss across, X-braced, its chords riding over the columns; the cable of lights under it
        if (sx > 0 && (!low || i % 2 === 0)) {
            const L = Math.abs(x) * 2, y0 = H - 1.6, y1 = H - 0.2, panels = low ? 3 : 5, pw = L / panels;
            Pq.box(0, y0, z, L, 0.5, 0.6, st.dark); Pq.box(0, y1, z, L, 0.5, 0.6, st.dark);
            for (let j = 0; j < panels; j++) {
                const cx = -Math.abs(x) + (j + 0.5) * pw, dg = Math.hypot(pw, y1 - y0), ang = Math.atan2(y1 - y0, pw);
                Pq.box(cx, (y0 + y1) / 2, z, dg, 0.28, 0.4, st.metal, { rz: ang });
                if (!low) Pq.box(cx, (y0 + y1) / 2, z, dg, 0.28, 0.4, st.metal, { rz: -ang });
                Pq.box(cx - pw / 2, (y0 + y1) / 2, z, 0.3, y1 - y0, 0.42, st.dark);
            }
            if (!low && i % 2 === 1) bunting(lifted(Q, f), -Math.abs(x) + 1.6, Math.abs(x) - 1.6, y0 - 0.3, z, 2.2, st.bulbs, 2.6);
        }
    }
}
// ----- lettering fixed to things (the doors' "STAGE N" plates with their skulls, the "Recommended Level" boards): one atlas, one draw
// (MeshBasicMaterial with a map). Each label is painted once into a cell (wide 3:1, else 3:2); its quads face +z (back: -z, still
// reading the right way round). look 0: a stage's plate (lines: [title, name], extra: { skulls: 1..5, col: its keycaps' colour });
// look 1: a notice board (lines: [small, big]) -----
class Plaques {
    constructor(low, frame) { this.frame = frame || '#b48aff'; this.k = low ? 0.75 : 1; this.cells = []; this.byKey = new Map(); this.q = []; }
    // a label: lines, wide or not, its look, what else it shows
    cell(key, lines, wide, look, extra) { let c = this.byKey.get(key); if (c === undefined) { c = this.cells.length; this.cells.push({ lines, wide, look, extra: extra || {} }); this.byKey.set(key, c); } return c; }
    // label c on a w x h quad, its middle at x, y, z, facing +z (back: -z)
    quad(c, x, y, z, w, h, back) { this.q.push([c, x, y, z, w, h, back]); }
    build(parent) {
        if (!this.q.length) return null;
        const k = this.k, CW = Math.round(384 * k), CH = Math.round(128 * k), AW = CW * 4, at = [];
        let cx = 0, cy = 0;
        for (const c of this.cells) { const w = c.wide ? CW : CW / 2; if (cx + w > AW) { cx = 0; cy += CH; } at.push([cx, cy, w]); cx += w; }
        const AH = cy + CH, cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
        const x = cv.getContext('2d'), FONT = '"Russo One", Fredoka, sans-serif';
        this.cells.forEach((c, i) => {
            const [px, py, w] = at[i];
            x.save(); x.translate(px, py);
            // dark timber boards with seams, an iron frame with rivets, a thin line of the stage's colour just inside it
            const g = x.createLinearGradient(0, 0, 0, CH);
            g.addColorStop(0, c.look ? '#3a2a22' : '#2c1e26'); g.addColorStop(1, c.look ? '#20160f' : '#160e16');
            x.fillStyle = g; x.fillRect(0, 0, w, CH);
            x.fillStyle = 'rgba(0,0,0,0.4)'; for (let sx = CH * 0.5; sx < w - 2; sx += CH * 0.5) x.fillRect(sx, 0, 2 * k, CH);
            x.fillStyle = 'rgba(255,230,200,0.05)'; for (let sx = CH * 0.5; sx < w - 2; sx += CH * 0.5) x.fillRect(sx + 2 * k, 0, 1.5 * k, CH);
            const lw = Math.max(4, CH * 0.07), col = c.extra.col || this.frame;
            x.lineWidth = lw; x.strokeStyle = '#4c4658'; x.strokeRect(lw / 2, lw / 2, w - lw, CH - lw);
            x.lineWidth = Math.max(1.5, lw * 0.3); x.strokeStyle = col; x.strokeRect(lw * 1.5, lw * 1.5, w - lw * 3, CH - lw * 3);
            x.fillStyle = '#9a94aa'; for (const [rx, ry] of [[lw * 0.5, lw * 0.5], [w - lw * 0.5, lw * 0.5], [lw * 0.5, CH - lw * 0.5], [w - lw * 0.5, CH - lw * 0.5]]) { x.beginPath(); x.arc(rx, ry, lw * 0.28, 0, Math.PI * 2); x.fill(); }
            x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
            const L = c.lines, inner = w - lw * 5;
            if (!c.look) {
                // STAGE N: big gold; its name under it, cream; the skulls along the foot (lit ones white with red eyes, the rest dim)
                const title = L[0].t, name = L[1] ? L[1].t : '';
                const tp = fitFont(x, title, inner, CH * 0.44, 400, FONT, 0.22);
                x.lineWidth = tp * 0.24; x.strokeStyle = '#1a0a14'; x.strokeText(title, w / 2, CH * 0.3);
                const tg = x.createLinearGradient(0, CH * 0.3 - tp / 2, 0, CH * 0.3 + tp / 2); tg.addColorStop(0, '#fff6a0'); tg.addColorStop(1, '#ffb21e');
                x.fillStyle = tg; x.fillText(title, w / 2, CH * 0.3);
                if (name) {
                    const np = fitFont(x, name, inner, CH * 0.19, 700, 'Fredoka, "Arial Rounded MT Bold", sans-serif', 0.2);
                    x.lineWidth = np * 0.22; x.strokeStyle = '#1a0a14'; x.strokeText(name, w / 2, CH * 0.58); x.fillStyle = '#f2ead8'; x.fillText(name, w / 2, CH * 0.58);
                }
                const ns = 5, r = CH * 0.085, gap = r * 2.5;
                for (let s = 0; s < ns; s++) {
                    const on = s < (c.extra.skulls || 1), sx = w / 2 + (s - (ns - 1) / 2) * gap, sy = CH * 0.82;
                    drawSkull(x, sx, sy, r, on ? { bone: '#f0e8d4', bone3: '#c4baa0', eye: '#ff4a3a' } : { bone: '#8a8098', dark: '#2a2236', line: '#2a2236', alpha: 0.4 });
                }
            } else {
                const small = L[0] ? L[0].t : '', big2 = L[1] ? L[1].t : '';
                if (small) { const sp = fitFont(x, small, inner, CH * 0.2, 700, 'Fredoka, "Arial Rounded MT Bold", sans-serif', 0.2); x.lineWidth = sp * 0.22; x.strokeStyle = '#1a0a14'; x.strokeText(small, w / 2, CH * 0.27); x.fillStyle = '#ffd9a0'; x.fillText(small, w / 2, CH * 0.27); }
                if (big2) { const bp = fitFont(x, big2, inner, CH * 0.36, 400, FONT, 0.22); x.lineWidth = bp * 0.22; x.strokeStyle = '#1a0a14'; x.strokeText(big2, w / 2, CH * 0.64); x.fillStyle = '#ffffff'; x.fillText(big2, w / 2, CH * 0.64); }
            }
            x.restore();
        });
        const tex = texFrom(cv), pos = [], uv = [], idx = [];
        for (const [c, qx, qy, qz, w, h, back] of this.q) {
            const [px, py, cw] = at[c], u0 = px / AW, u1 = (px + cw) / AW, v1 = 1 - py / AH, v0 = 1 - (py + CH) / AH, b = pos.length / 3, sx = back ? -1 : 1;
            pos.push(qx - sx * w / 2, qy - h / 2, qz, qx + sx * w / 2, qy - h / 2, qz, qx + sx * w / 2, qy + h / 2, qz, qx - sx * w / 2, qy + h / 2, qz);
            uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
            idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
        g.computeBoundingSphere();
        // (a touch dimmer than a lit screen: a painted board in a dark hall)
        const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xe8e0f0 }));
        mesh.frustumCulled = false;
        parent.add(mesh);
        this.mesh = mesh; this.tex = tex;
        return mesh;
    }
    dispose() { if (!this.mesh) return; this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}

// the doorways' sizes: the opening's height, the header's depth, the top of the posts (ARCH: kept for old callers)
export const GATE = { under: 19.4, beam: 4.6, top: 27.5 };
export const ARCH = { spring: 11, crown: GATE.under, ring: 2.6, top: GATE.top };
// a golden trophy over a steel plinth (beside the door that pays a stage's Wins): a cup on a stem, two handles, a gem on its front,
// a star over it
export function trophy(S0_, P0_, x, z, ctx, y0) {
    const S = lifted(S0_, y0 || 0), P = lifted(P0_, y0 || 0);
    const { Wd, st, low } = ctx, G = 0xffc21e, G2 = 0xffe27a, y = 3.0, k = 1.45, cy = (v) => y + 0.24 + (v - 0.24) * k;
    pylon(P, x, z, y, 1.5, st.metal, st.stripeB);
    P.box(x, y + 0.12, z, 3.3, 0.24, 3.3, st.cap, { soft: !low });
    P.box(x, cy(0.45), z, 1.8 * k, 0.42 * k, 1.8 * k, st.dark, { soft: !low });
    P.box(x, cy(0.82), z, 1.2 * k, 0.32 * k, 1.2 * k, G);
    P.box(x, cy(1.3), z, 0.46 * k, 0.9 * k, 0.46 * k, G2);
    stack(P, x, z, [[0.42 * k, cy(1.72), G], [1.0 * k, cy(2.2), G], [1.28 * k, cy(3.2), G2], [1.42 * k, cy(3.5), 0xfff2a0]], low ? 6 : 8, () => 0.5, 1, 0);
    for (const sx of [-1, 1]) {
        P.box(x + sx * 1.62 * k, cy(2.7), z, 0.3 * k, 1.2 * k, 0.32 * k, G);
        for (const hy of [2.2, 3.2]) P.box(x + sx * 1.38 * k, cy(hy), z, 0.6 * k, 0.26 * k, 0.32 * k, G);
    }
    P.box(x, cy(2.55), z + 1.15 * k, 0.62 * k, 0.62 * k, 0.16, Wd.banner, { glow: 1, rz: Math.PI / 4 });
    P.box(x, cy(3.62), z, 0.9 * k, 0.12, 0.9 * k, 0xfff6c0, { glow: 1 });
    P.box(x, cy(4.5), z, 0.85 * k, 0.85 * k, 0.24, G2, { glow: 2, rz: Math.PI / 4 }); P.box(x, cy(4.5), z, 0.24, 0.85 * k, 0.85 * k, G2, { glow: 2, rx: Math.PI / 4 });
}
// a "Recommended Level" notice board on two timber posts at the side of the way, facing the runners coming (label: a Plaques cell), a
// candle burning on top of it
function recBoard(P0_, x, z, ctx, label, y0) {
    const { st } = ctx, P = lifted(P0_, y0 || 0), PL = { quad: (c, xx, y, zz, w, h, back) => ctx.PL.quad(c, xx, y + (y0 || 0), zz, w, h, back) };
    P.box(x, 0.4, z, 5.6, 0.8, 1.6, st.rock2, { soft: true });
    for (const dx of [-2.3, 2.3]) P.box(x + dx, 3.8, z, 0.55, 7.6, 0.55, shade(st.wood, 0.9));
    P.box(x, 6.0, z - 0.05, 5.8, 4.0, 0.5, shade(st.wood, 0.55));
    for (const yy of [4.15, 7.85]) P.box(x, yy, z + 0.02, 6.0, 0.36, 0.7, st.metal);
    P.box(x, 8.5, z, 0.7, 0.9, 0.7, st.cap, { type: 7 });
    ctx.candles.push([x, 8.95 + (y0 || 0), z, 0.42, st.flame]);
    ctx.shadows.floor(x, y0 || 0, z, 3.6, 1.7, 0.45);
    ctx.lights.push([x, 9.3 + (y0 || 0), z, 2.6, st.flame]);
    PL.quad(label, x, 6.0, z + 0.34, 5.0, 3.33, false);
}
// the FREE GIFT supply crate by the spawn (front facing ry): its lid thrown back, light pouring out of it, wrapped in hazard tape, a
// ribbon in the sector's colour round it
export function giftCrate(P, D, x, z, ry, low, Wd, st) {
    const fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry), at = (f, r, y) => [x + fx * f + rx * r, y, z + fz * f + rz * r];
    const k = 1.3, W2 = 3.2 * k, D2 = 2.2 * k, H2 = 1.8 * k, body = st.wood, band = st.stripeB, rib = Wd.banner, bx = (p, sx, sy, sz, c, o) => P.box(p[0], p[1], p[2], sx, sy, sz, c, { ry, ...(o || {}) });
    bx(at(0, 0, H2 / 2), W2, H2, D2, body, { soft: !low });
    for (const r of [-1.0, 1.0]) bx(at(0, r * k, H2 / 2), 0.34 * k, H2 + 0.06, D2 + 0.06, band);
    bx(at(0, 0, 0.12 * k), W2 + 0.06, 0.24 * k, D2 + 0.06, band);
    bx(at(0, 0, H2 - 0.02), W2 - 0.36, 0.34 * k, D2 - 0.36, 0xfff2a0, { glow: 1 });
    bx(at(D2 / 2 + 0.03, 0, H2 / 2), 0.5 * k, H2 + 0.04, 0.08, rib);
    bx(at(D2 / 2 + 0.08, 0, H2 - 0.45 * k), 0.62 * k, 0.62 * k, 0.1, st.flame, { glow: 1, rz: Math.PI / 4 });
    // the lid, open on its hinge along the back: tipped back past upright
    const ph = 1.9, lt = 0.5 * k, hf = -D2 / 2, lf = (D2 / 2) * Math.cos(ph) - (lt / 2) * Math.sin(ph), ly = (D2 / 2) * Math.sin(ph) + (lt / 2) * Math.cos(ph), lid = { rx: -ph, ry, order: 'YXZ' };
    P.box(...at(hf + lf, 0, H2 + ly), W2 + 0.04, lt, D2, body, { ...lid, soft: !low });
    for (const r of [-1.0, 1.0]) P.box(...at(hf + lf, r * k, H2 + ly), 0.34 * k, lt + 0.06, D2 + 0.04, band, lid);
    P.box(...at(hf + lf, 0, H2 + ly), 0.5 * k, lt + 0.08, D2 + 0.06, rib, lid);
    // a bow on the front of the ribbon
    for (const s of [-1, 1]) bx(at(D2 / 2 + 0.12, s * 0.42 * k, H2 + 0.05), 0.7 * k, 0.42 * k, 0.14, rib, { rz: s * 0.5 });
    void D;
}
// Lab HQ's keycap carpets (x0, x1, z0, z1): your first steps clack
export const JELLY_BEDS = [[W.plaza.x0, W.plaza.x1, W.plaza.z0, W.plaza.z1]];
export const onJellyBed = (x, z) => JELLY_BEDS.some((b) => x > b[0] - 1 && x < b[1] + 1 && z > b[2] - 1 && z < b[3] + 1);
// The engine's moods (engine.js MOODS) were a bright day's: a blue haze that fades the far end of a hall to white. A haunted world wants a
// dark one: its own colour of gloom for the fog, a cooler dimmer light. Done once, and only while the moods are still the original day's
// (so a mood that engine.js has given its own is never overwritten).
let moodsHaunted = false;
function hauntMoods() {
    if (moodsHaunted) return;
    moodsHaunted = true;
    if (!MOODS.hazard || MOODS.hazard.zen !== 0x2a86f0) return;
    const dark = (m, fog, sky, ground) => Object.assign(m, { fog, hor: fog, zen: shade(fog, 0.45), nad: shade(fog, 0.4), sky, ground, sun: 0xd0c8ff, hemi: 0.95, amb: 0.32, sunI: 1.25, near: 150, far: 600, cloK: 0, starK: 0.4, sunK: 0 });
    dark(MOODS.hazard, 0x1c1430, 0xa08ad0, 0x3a2e5a);
    dark(MOODS.cryo, 0x2a1216, 0xd09a9a, 0x5a2a30);
    dark(MOODS.biolab, 0x10221a, 0x9ad0a8, 0x2e5a3e);
}
export function buildHub(wi, opts) {
    hauntMoods();
    const Tw = hubFor(wi), Wd = lookOf(wi), st = styleOf(Wd), R = rng(wi * 97 + 11), low = !!opts.low, id = Wd.id, one = () => 0.5;
    builtLow = low;
    const fkw = CF.keywayOf(wi, -1);
    setKeyLegend(fkw.legend, fkw.glow, Wd.rgb, Wd.glow);
    const group = new T.Group(), signs = low ? new Signs(6, 352, 120) : new Signs(6, 448, 152), fl = [], lights = [], ctx = { Wd, st, R, low, fl, lights };
    const D = decalQuads(), E = energyQuads(), domes = [], hubKeys = [];
    // the light baked into the halls (lightfield.js), what burns and what lies in shadow (atmos.js), the pits' lava, the springs
    setLavaWorld(Wd);
    const candle = mixC(st.flame, 0xffcf9a, 0.3), candles = [], shadows = new Shadows(), mist = new Mist(), lavaRects = [], springs = [];
    const bake = new LightBake({ zMin: northEnd - 16, zMax: W.plaza.z0 + 8, floorY: (z) => floorY(wi, z), doors: Array.from({ length: WALLS_N + 1 }, (_, k) => wallZ(k)), doorHW: W.doorHW, doorH: GATE.under, low });
    // what the props are made of (their grain: TKit)
    const types = new Map([[st.metal, 3], [st.dark, 3], [st.steel, 3], [st.rock, 2], [st.rock2, 2], [st.wood, 4], [st.wood2, 4], [st.cap, 5], [st.cloth, 6], [st.cloth2, 6]]);
    const pk = () => new TKit({ glow: true }, types);
    Object.assign(ctx, { bake, candle, candles, shadows, types });
    ctx.D = D;
    // the wall decor (decor.js): a kit for each wall of the Foyer, one for each hall (each culled with its own)
    const dec = new Decor({ low, tint: mixC(0xc4bccc, Wd.glow, 0.12) });
    ctx.dec = dec;
    const xN = dec.kit(430), xW = dec.kit(430), xE = dec.kit(430), xS = dec.kit(430);
    // a kit per stretch: the Foyer, then each stage of the course: plaster (S, C), timber (W), props (P, Q); the walls and ceilings (C, Q, W)
    // throw no shadows
    const S0 = new Kit(), P0 = pk(), stretchS = [S0], stretchP = [P0];
    const C0 = new Kit(), Q0 = pk(), W0 = new Kit(), F0 = new Kit(), stretchF = [F0];
    // the detail kits (small things), drawn only close up: the Foyer's, then one per stage
    const D0 = pk(), detail = [D0], NEAR_D = low ? 120 : 175;
    D0.far = low ? 150 : 230;
    // ----- the Foyer: its floor of dark tiles under a carpet of giant keys (the Foyer's own colourway), and what stands on it (lobby.js) -----
    const P = W.plaza, tile = 12, GIFT = GIFT_AT;
    for (let x = P.x0; x < P.x1; x += tile) for (let z = P.z0; z < P.z1; z += tile) {
        const x1 = Math.min(P.x1, x + tile), z1 = Math.min(P.z1, z + tile);
        floorQuad(F0, x, x1, z, z1, 0, mixC((Math.floor(x / tile) + Math.floor(z / tile)) & 1 ? Wd.floor : Wd.floor2, 0xffffff, 0.1));
    }
    const { noC, noB } = foyerKeyless();
    const keyless = (x, z, m) => noC.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < (r + m) ** 2) || noB.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m);
    keyRows(hubKeys, fkw.keys, R, low, P.x0 + 1.2, P.x1 - 1.2, P.z0 + 0.6, P.z1 - 1.2, (x, z) => keyless(x, z, 2.2), { pitch: low ? 6.6 : 5.4, h: 0.82, lg: fkw.legend, gl: fkw.glow });
    // (the floor's foundation: its top a little under the tiles, never level with them: two faces at one height flicker)
    const mx = (P.x0 + P.x1) / 2, mz = (P.z0 + P.z1) / 2, Wd2 = P.x1 - P.x0, D2 = P.z1 - P.z0;
    S0.box(0, -1.05, mz + 1.0, Wd2 + 4.8, 1.6, D2 + 5.2, Wd.wall2, { tile: 8 });
    void mx;
    // the boards' screens (one atlas, one draw: the board i is its cell) and the podium's name plates (another)
    const BA = boardAtlas(), PA = podiumAtlas(), boardG = [];
    boards.forEach((bd, i) => {
        const g = new T.PlaneGeometry(23, 13), uv = g.attributes.uv, ry = bd.ry || 0;
        for (let v = 0; v < uv.count; v++) uv.setX(v, (uv.getX(v) + i) / 3);
        g.rotateY(ry); g.translate(bd.x + Math.sin(ry) * 0.66, 7.4, bd.z + Math.cos(ry) * 0.66);
        boardG.push(g);
        drawBoard(BA, i, BOARD_TITLE[bd.id] || 'TOP', [], Wd);
    });
    const foyer = buildFoyer({ wi, Wd, st, R, low, opts, signs, lights, D, E, S0, P0, D0, C0, Q0, W0, dec, xN, xW, xE, xS, ctx, BA, PA });
    const postSigns = foyer.postSigns, podG = foyer.podG;
    drawPodium(PA, []);
    const podMesh = new T.Mesh(mergeG(podG), new T.MeshBasicMaterial({ map: PA.t, toneMapped: false, color: 0xe8e0f0 }));
    for (const g of podG) g.dispose();
    group.add(podMesh);
    const boardMesh = new T.Mesh(mergeG(boardG), new T.MeshBasicMaterial({ map: BA.t, toneMapped: false, color: 0xe8e0f0 }));
    for (const g of boardG) g.dispose();
    group.add(boardMesh);
    // (each belt's 4 vertices and its console screen's 4 are in the decals: their places were kept by the Foyer's treadmills)

    // ----- the Test Track: it climbs. Everything on it stands on its floor (floorY), a ramp after every door and a long hill in every
    // Steel Ball Hill; under it, a lab block down to the yard, steel columns and floors of windows along its sides -----
    const hw = W.halfW, pads = [], blades = [], gates = [], PL = new Plaques(low, '#' + new T.Color(Wd.glow).getHexString()), LC = laserColors(Wd);
    ctx.PL = PL;
    const fy = (z) => floorY(wi, z), FB = floorBreaks(wi), cwS = [C0], cwP = [Q0], cwW = [W0], skipPads = [], MA = matAtlas(), matG = [];
    ctx.fy = fy; ctx.FB = FB; ctx.w = wi;
    for (let k = 0; k < WALLS_N; k++) {
        const Sk = new Kit(), Pk = pk(), Dk = pk(), Fk = new Kit(), zs = k === 0 ? P.z0 : wallZ(k), zn = k === WALLS_N - 1 ? northEnd - 6 : wallZ(k + 1), plan = stagePlan(wi, k);
        stretchF.push(Fk);
        // ze: the door at this stage's end (the one that pays it; the last stage's is its finish door, short of the far end)
        const ze = wallZ(k + 1), lakes = plan.lakes || [], plats = plan.plats || [], icy = plan.icy || [], list = plan.list || [];
        stretchS.push(Sk); stretchP.push(Pk);
        // (the hall's walls and ceiling: their own batches, throwing no shadows; its timber; its decor)
        const Ck = new Kit(), Cq = pk(), Wk = new Kit(), xk = dec.kit(), kw = CF.keywayOf(wi, k);
        cwS.push(Ck); cwP.push(Cq); cwW.push(Wk);
        ctx.kw = kw; ctx.WK = Wk; ctx.xk = xk; ctx.R2 = rng(wi * 977 + k * 131 + 5);
        Dk.far = NEAR_D; detail.push(Dk); ctx.dk = Dk;
        const pools = list.filter((o) => o.kind === 'pool').concat(lakes.map((l) => ({ kind: 'pool', x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, lake: true })));
        // the floor: the keyboard's plate, dark and deep under the keys, and a walkway of lab tiles at the runners' height wherever there
        // are no keys: the stage's edges, round its doors, under what's in the way. All of it riding the floor up its ramps and hills
        // (dark under the keys: the gaps between them read deep. Not under a pit right across the hall: its lava hides it)
        {
            let top = zs;
            const across = pools.filter((o) => o.x1 - o.x0 > hw * 1.9).sort((a, b) => b.z1 - a.z1);
            for (const o of across) { if (o.z1 < top) rideQuad(Fk, FB, fy, -hw - 0.5, hw + 0.5, Math.max(zn, o.z1 - 0.2), top, -1.15, shade(kw.keys[1], 0.1)); top = Math.min(top, o.z0 + 0.2); }
            if (top > zn) rideQuad(Fk, FB, fy, -hw - 0.5, hw + 0.5, zn, top, -1.15, shade(kw.keys[1], 0.1));
        }
        const slabC = mixC(mixC(Wd.floor, kw.keys[1], 0.16), 0xffffff, 0.1);
        // (collected first and laid as one layer at the end: overlapping slabs have their tops at one height, and flicker)
        const slabRects = [];
        const slab = (x0, x1, z0, z1) => { x0 = Math.max(-hw - 0.5, x0); x1 = Math.min(hw + 0.5, x1); z0 = Math.max(zn, z0); z1 = Math.min(zs, z1); if (x1 - x0 > 0.05 && z1 - z0 > 0.05) slabRects.push([x0, x1, z0, z1]); };
        // a pit's margin: the slab round it but not over it
        const ring4 = (o, m) => { slab(o.x0 - m, o.x1 + m, o.z1, o.z1 + m); slab(o.x0 - m, o.x1 + m, o.z0 - m, o.z0); slab(o.x0 - m, o.x0, o.z0, o.z1); slab(o.x1, o.x1 + m, o.z0, o.z1); };
        for (const sx of [-1, 1]) {
            const x0 = sx < 0 ? -hw - 0.5 : hw - 2.4, x1 = sx < 0 ? -hw + 2.4 : hw + 0.5;
            const cuts = pools.filter((o) => (sx < 0 ? o.x0 < x1 : o.x1 > x0)).map((o) => [o.z0, o.z1]).sort((a, b) => b[1] - a[1]);
            let top = zs;
            for (const [a, b] of cuts) { if (b < top) slab(x0, x1, b, top); top = Math.min(top, a); }
            slab(x0, x1, zn, top);
        }
        slab(-hw, hw, zs - 7, zs); slab(-hw, hw, zn, zn + 6.5);
        if (k === 0) slab(-hw, hw, wallZ(0) - 6.5, wallZ(0) + 6.5);
        if (k === WALLS_N - 1) slab(-hw, hw, ze - 6.5, ze + 7);
        for (const o of lakes) { slab(-hw, hw, o.z1, o.z1 + 2.6); slab(-hw, hw, o.z0 - 2.6, o.z0); }
        for (const o of icy) slab(o.x0, o.x1, o.z0, o.z1);
        for (const o of list) {
            if (o.kind === 'pool') ring4(o, 2.6);
            else if (o.kind === 'sweeper') slab(-hw, hw, o.z - SWEEP.r - 1.5, o.z + SWEEP.r + 1.5);
            // (Boulder Hill keeps its keys all the way up: the boulders roll over them)
            else if (o.kind === 'gumballs') slab(-hw, hw, o.z0 - 1, o.z1 + 1);
            else if (o.kind === 'jwall') slab(-hw, hw, o.z - JWALL.d / 2 - 2, o.z + JWALL.d / 2 + 2);
            else if (o.kind === 'hurdle' || o.kind === 'slit') slab(-hw, hw, o.z - (o.d || 2) / 2 - 2.4, o.z + (o.d || 2) / 2 + 2.4);
            else if (o.kind === 'slider') slab(-hw, hw, o.z - SLIDER.d / 2 - 2.6, o.z + SLIDER.d / 2 + 2.6);
            else if (o.kind === 'crusher') slab(-hw, hw, o.z - CRUSH.d / 2 - 2.6, o.z + CRUSH.d / 2 + 2.6);
            else if (o.kind === 'blade') slab(-hw, hw, o.z - 3.4, o.z + 3.4);
            else if (o.kind === 'boost') slab(o.x - o.hw - 1.6, o.x + o.hw + 1.6, o.z - o.hd - 1.6, o.z + o.hd + 1.6);
            else if (o.kind === 'pillars') for (const p of o.list) { const m = p.s * 0.7 + 2.3; slab(p.x - m, p.x + m, p.z - m, p.z + m); }
        }
        // the slabs as one layer: along z, each strip between two of their edges gets the union of the slabs crossing it (strips with the
        // same cover run on together), so no two slabs ever lie over each other
        {
            const zsS = [...new Set(slabRects.flatMap((r) => [r[2], r[3]]))].sort((a, b) => a - b), lay = (c, a, b) => ride(Fk, FB, fy, (c[0] + c[1]) / 2, a, b, -1.17, c[1] - c[0], 1.17, slabC, { tile: 8 });
            let run = null, runA = 0;
            const flush = (b) => { if (run) for (const c of run) lay(c, runA, b); };
            for (let i = 0; i + 1 < zsS.length; i++) {
                const a = zsS[i], b = zsS[i + 1], m = (a + b) / 2;
                if (b - a < 0.01) continue;
                const xs = slabRects.filter((r) => r[2] <= m && r[3] >= m).map((r) => [r[0], r[1]]).sort((p, q) => p[0] - q[0]), cover = [];
                for (const [x0, x1] of xs) { const c = cover[cover.length - 1]; if (c && x0 <= c[1] + 0.01) c[1] = Math.max(c[1], x1); else cover.push([x0, x1]); }
                const same = run && run.length === cover.length && run.every((c, j) => Math.abs(c[0] - cover[j][0]) < 0.01 && Math.abs(c[1] - cover[j][1]) < 0.01);
                if (same) continue;
                flush(a); run = cover.length ? cover : null; runA = a;
            }
            if (zsS.length) flush(zsS[zsS.length - 1]);
        }
        // the pits: their walls, what's in them (toxic goo, bio-ooze, coolant, the void), a glowing lip (flat, at their stage's floor)
        for (const o of pools) {
            const full = o.x1 - o.x0 > hw * 1.9, cx = (o.x0 + o.x1) / 2, w = o.x1 - o.x0, d = o.z1 - o.z0, f = fy((o.z0 + o.z1) / 2), S = lifted(Sk, f), Pq = lifted(Pk, f);
            for (const zz2 of [o.z0 + 0.2, o.z1 - 0.2]) S.box(cx, -0.9, zz2, w, 1.8, 0.4, shade(Wd.rim, 0.8), { tile: 8 });
            if (!full) { if (o.x1 < hw - 0.5) S.box(o.x1 - 0.2, -0.9, (o.z0 + o.z1) / 2, 0.4, 1.8, d, shade(Wd.rim, 0.8), { tile: 8 }); if (o.x0 > -hw + 0.5) S.box(o.x0 + 0.2, -0.9, (o.z0 + o.z1) / 2, 0.4, 1.8, d, shade(Wd.rim, 0.8), { tile: 8 }); }
            // (a spring keys' lake lies lower: their coils stand clear of it)
            const deep = plats.some((p) => p.kind === 'tramp' && p.z > o.z0 - 1 && p.z < o.z1 + 1) ? -0.95 : -0.35;
            lavaRects.push({ x0: o.x0, x1: o.x1, z0: o.z0, z1: o.z1, y: f + deep });
            bake.lava(o.x0, o.x1, o.z0, o.z1, lavaColour(Wd), 1.05, deep);
            // a coping of charred stone round it, and a thin ember line along its walls' tops
            const cop = mixC(st.rock2, 0x000000, 0.25), ember = lavaColour(Wd), cz2 = (o.z0 + o.z1) / 2;
            for (const [zz2, into] of [[o.z0, 1], [o.z1, -1]]) { Pq.box(cx, 0.07, zz2 - into * 0.12, w + 0.5, 0.2, 0.5, cop, { type: 2 }); Pq.box(cx, -0.14, zz2 + into * 0.43, w - 0.2, 0.1, 0.06, ember, { glow: 1 }); }
            if (!full) for (const [xx2, into, on] of [[o.x0, 1, o.x0 > -hw + 0.5], [o.x1, -1, o.x1 < hw - 0.5]]) if (on) { Pq.box(xx2 - into * 0.12, 0.07, cz2, 0.5, 0.2, d + 0.5, cop, { type: 2 }); Pq.box(xx2 + into * 0.43, -0.14, cz2, 0.06, 0.1, d - 0.2, ember, { glow: 1 }); }
        }
        // the room: its walls and its ceiling (pillars clear of the doors and the presses), the wall and the doorway at its start with
        // "STAGE k+1" over it (and the last stage's finish door)
        const gz = wallZ(k), gy = archY(wi, k), blz = list.filter((o) => o.kind === 'blade' || o.kind === 'slider' || o.kind === 'crusher').map((o) => o.z);
        const skip = (z) => Math.abs(z - gz) < 9 || Math.abs(z - ze) < 9 || blz.some((b) => Math.abs(z - b) < 3.6);
        roomShell(Ck, Cq, zn, k === 0 ? 37.5 : zs, ctx, { skip });
        const kwCss = '#' + new T.Color(kw.keys[1]).getHexString();
        doorWall(Ck, Cq, gz, ctx, PL.cell('s' + (k + 1), [{ t: 'STAGE ' + (k + 1) }, { t: stageName(wi, k) }], true, 0, { skulls: CF.stageSkulls ? CF.stageSkulls(k) : 1, col: kwCss }), gy);
        if (k === WALLS_N - 1) doorWall(Ck, Cq, ze, ctx, PL.cell('fin', [{ t: 'ESCAPE!' }, { t: 'through the last door' }], true, 0, { skulls: 5, col: kwCss }), archY(wi, WALLS_N));
        // before its door, on the left, when it's laid out for more than a beginner: a "Recommended Level" monitor
        const rl = recLevel(wi, k);
        if (rl > 1) recBoard(Pk, -hw + 1.9, gz + 8.4, ctx, PL.cell('r' + rl, [{ t: 'RECOMMENDED' }, { t: 'LEVEL ' + rl }], false, 1), fy(gz + 8.4));
        // (the stage's name is on its plate over the door)
        gates.push({ k, z: gz, nameSign: null });
        // by the door at its end: on the right a golden trophy on a plinth, the Wins passing that door pays over it, a gold plate under
        // it (grey while it cools down); on the left "STAGE N COMPLETE!"
        const tx = hw - 1.7, tz = ze + 8.6, ty2 = fy(tz);
        trophy(Sk, Pk, tx, tz, ctx, ty2);
        shadows.floor(tx, ty2, tz, 3.1, 3.1, 0.5);
        const padSign = signs.add([big('STAGE ' + (k + 1) + ' COMPLETE!', LIME, 80, '#062a06')], 12, new V3(0, ty2 + 16.2, ze + DOOR.t / 2 + 1.0), false, 150);
        // the mat on the floor before the door: "STAGE N COMPLETE!" (read as you run up to it)
        {
            drawMat(MA, k, 'STAGE ' + (k + 1) + ' COMPLETE!');
            const g = new T.PlaneGeometry(16, 4), uv = g.attributes.uv, col = k % MAT.cols, row = Math.floor(k / MAT.cols);
            for (let v = 0; v < uv.count; v++) uv.setXY(v, (col + uv.getX(v)) / MAT.cols, 1 - (row + 1 - uv.getY(v)) / MAT.rows);
            g.rotateX(-Math.PI / 2); g.translate(0, fy(ze + 4.2) + 0.1, ze + 4.2);
            matG.push(g);
        }
        pads.push({ k, sign: padSign, x: tx, z: tz, di: decal(D, 2, tx - 0.4, ty2 + 0.12, tz, 2.5, 2.5, 0, 0, 1, 0) });
        // just inside its door, on the right (not the first stage, not the last): the SKIP STAGE pad (walk onto it: the prompt)
        if (k > 0 && k < WALLS_N - 1) {
            const px = hw - 2.0, pz = gz - 8.2, pf = fy(pz), th = Math.atan(slopeOf(ctx, pz)), Lp = lifted(Pk, pf);
            Lp.box(px, 0.1, pz, 4.4, 0.2, 4.4, st.dark, { rx: th });
            Lp.box(px, 0.16, pz, 3.6, 0.2, 3.6, 0xb45aff, { glow: 1, rx: th });
            Lp.box(px, 0.2, pz, 2.0, 0.2, 2.0, 0xf0d8ff, { glow: 2, rx: th });
            signs.add([big('SKIP STAGE', PINK, 88, '#2a0a3a'), { t: 'step on the pad', c: '#ffffff', s: '#141a3a', px: 36 }], 6.4, new V3(px - 0.6, pf + 7.6, pz), true, 90);
            skipPads.push({ k, x: px, y: pf, z: pz });
        }
        ctx.dk = null;
        // what's in the way, each on the floor where it stands
        for (const o of list) {
            const f = fy(o.z ?? (o.z0 + o.z1) / 2), S = lifted(Sk, f), Pq = lifted(Pk, f), Dq = lifted(Dk, f), Wq = lifted(Wk, f);
            if (o.kind === 'hurdle') {
                // a hazard-striped barrier: a steel body, stripes on both faces, a coping, end posts with a lamp
                S.box(0, o.h / 2, o.z, hw * 2, o.h, o.d, st.metal, { tile: 8 });
                for (const sz of [1, -1]) stripeZ(D, -hw + 1.4, hw - 1.4, f + 0.12, f + o.h - 0.12, o.z + sz * (o.d / 2 + 0.03), sz, st.stripeA, st.stripeB);
                Pq.box(0, o.h + 0.08, o.z, hw * 2, 0.16, o.d + 0.2, st.cap);
                for (const sx of [-1, 1]) { S.box(sx * (hw - 0.6), o.h / 2 + 0.6, o.z, 1.6, o.h + 1.2, o.d + 0.6, st.dark, { tile: 8 }); Pq.box(sx * (hw - 0.6), o.h + 1.4, o.z, 0.8, 0.4, 0.8, st.flame, { glow: 1 }); }
                shadows.floor(0, f, o.z, hw, o.d / 2 + 1.5, 0.5, { box: 1 });
            } else if (o.kind === 'pillars') {
                for (const p of o.list) {
                    const fp = fy(p.z), S2 = lifted(Sk, fp), P2 = lifted(Pk, fp);
                    S2.box(p.x, 0.4, p.z, p.s + 1, 0.8, p.s + 1, st.dark, { tile: 8 });
                    // a chemical tank: a steel drum with a glowing gauge of goo up its side, a lid with a beacon (8 studs: under a chase
                    // camera looking down over Dr. Mutagen; still too tall to jump)
                    // a stone pillar: a footing, a shaft, a capital of bone, an iron band, a candle burning on top
                    const r2 = p.s * 0.5, pc = mixC(st.rock, Wd.wall2, 0.3);
                    // (the capital's top and the wax kept dim: the flame's own pool lights them from right above)
                    const cap2 = mixC(pc, st.cap, 0.18), wax = shade(st.cap, 0.62);
                    for (const c2 of [pc, shade(pc, 0.7), shade(pc, 1.08), cap2]) types.set(c2, 2);
                    types.set(wax, 7);
                    stack(P2, p.x, p.z, [[r2 * 1.1, 0.8, shade(pc, 0.7)], [r2, 1.6, pc], [r2 * 0.92, 7.2, shade(pc, 1.08)], [r2 * 1.1, 7.7, pc], [r2 * 1.1, 8.2, cap2]], low ? 8 : 10, one);
                    stack(P2, p.x, p.z, [[r2 * 0.96, 4.0, st.dark], [r2 * 0.96, 4.5, st.dark]], 8, one);
                    // a fat candle burning on it, its wax run down
                    stack(P2, p.x, p.z, [[0.34, 8.2, wax], [0.28, 9.05, wax], [0.1, 9.1, wax]], 6, one);
                    for (let i = 0; i < 3; i++) P2.box(p.x + Math.cos(i * 2.2) * 0.28, 8.55 + (i % 2) * 0.12, p.z + Math.sin(i * 2.2) * 0.28, 0.1, 0.5, 0.1, wax, { type: 7 });
                    candles.push([p.x, fp + 9.08, p.z, 0.46, st.flame]);
                    shadows.floor(p.x, fp, p.z, r2 + 2.0, r2 + 2.0, 0.6, { box: 0.45 });
                    lights.push([p.x, fp + 9.4, p.z, 3, st.flame]);
                }
            } else if (o.kind === 'slit') {
                const l0 = -hw, l1 = o.gx - o.gw / 2, r0 = o.gx + o.gw / 2, r1 = hw;
                for (const [a, b] of [[l0, l1], [r0, r1]]) {
                    if (b - a < 0.05) continue;
                    // (a wall of the maze: planks, a beam along its top)
                    Wq.box((a + b) / 2, o.h / 2, o.z, b - a, o.h, o.d, mixC(shade(st.wood, 1.05), Wd.wall2, 0.2), { tile: 4 });
                    Wq.box((a + b) / 2, o.h + 0.25, o.z, b - a, 0.5, o.d + 0.4, shade(st.wood, 0.95), { tile: 4 });
                }
                // (a candle on the beam at each side of the gap: the way through shows in the dark)
                for (const gx of [l1 - 0.8, r0 + 0.8]) {
                    if (Math.abs(gx) > hw - 0.5) continue;
                    const wax = shade(st.cap, 0.62);
                    types.set(wax, 7);
                    stack(Pq, gx, o.z, [[0.34, o.h + 0.5, wax], [0.3, o.h + 1.4, wax], [0.1, o.h + 1.45, wax]], 6, one);
                    candles.push([gx, f + o.h + 1.5, o.z, 0.6, st.flame]);
                    for (const sz of [-1, 1]) bake.light(gx, f + o.h * 0.62, o.z + sz * (o.d / 2 + 2.0), candle, 13, 0.9);
                }
            } else if (o.kind === 'boost') {
                decal(D, 1, o.x, f + 0.09, o.z, o.hw, o.hd, mixC(kw.keys[1], 0x000000, 0.55), mixC(Wd.glow, 0xffffff, 0.35), 1, 0);
                S.box(o.x, 0.04, o.z, o.hw * 2 + 0.8, 0.08, o.hd * 2 + 0.8, Wd.rim, { tile: 8 });
            } else if (o.kind === 'blade') {
                const by = BLADE_PIVOT + 0.8, nb = 10, bw = (XIN + 2) * 2 / nb;
                Pq.box(0, by, o.z, (XIN + 2) * 2, 1.5, 1.5, Wd.wall2);
                for (let j = 0; j <= nb; j++) Pq.box(-(XIN + 2) + j * bw, by, o.z, 0.4, 1.7, 1.7, st.metal);
                for (const sx of [-1, 1]) Pq.box(sx * (XIN + 1.3), by / 2, o.z, 1.6, by, 2.4, st.dark);
                blades.push({ o, z: o.z, i: blades.length, y: f });
            } else if (o.kind === 'slider') {
                // a blast door's track across the floor (stagefx.js draws the door), hazard stripes along both edges, a dock at each wall
                // with a red warning lamp
                const tz = SLIDER.d / 2 + 0.7;
                floorQuad(S, -hw, hw, o.z - tz, o.z + tz, 0.05, shade(st.dark, 1.2));
                for (const sz2 of [-1, 1]) stripeFlat(D, 0, f + 0.08, o.z + sz2 * tz, hw - 0.6, 0.4, st.stripeA, st.stripeB);
                void Dq;
                for (const sx of [-1, 1]) { for (let j = 0; j < 4; j++) Pq.box(sx * (hw - 0.4), 0.8 + j * 1.6, o.z, 0.8, 1.6, SLIDER.d + 1, j % 2 ? st.metal : st.dark); Pq.box(sx * (hw - 0.4), 6.75, o.z, 0.7, 0.5, 0.7, 0xff3a2a, { glow: 1 }); }
            } else if (o.kind === 'crusher') {
                // a spike press's impact plate (dark steel, hazard stripes along both edges), and the gantry it hangs from: a striped
                // column at each wall, a beam across over the top, the two piston housings on the beam (the rods slide in and out of them),
                // a red lamp on each column
                const tz = CRUSH.d / 2 + 0.8, beamY = CRUSH.up + CRUSH.spike + CRUSH.slab + 3.6, colX = hw - 0.2;
                floorQuad(S, -hw, hw, o.z - tz, o.z + tz, 0.05, shade(st.dark, 1.1));
                for (const sz2 of [-1, 1]) stripeFlat(D, 0, f + 0.08, o.z + sz2 * tz, hw - 0.6, 0.45, st.stripeA, st.stripeB);
                for (const sx of [-1, 1]) {
                    for (let j = 0; j < 6; j++) Pq.box(sx * colX, (beamY + 1) * (j + 0.5) / 6, o.z, 1.4, (beamY + 1) / 6 + 0.02, 2.2, j % 2 ? st.stripeA : st.stripeB);
                    Pq.box(sx * colX, 7.2, o.z + 1.5, 0.8, 0.6, 0.6, 0xff3a2a, { glow: 1 });
                    shadows.floor(sx * colX, f, o.z, 1.8, 2.2, 0.5);
                }
                Pq.box(0, beamY + 1.1, o.z, (colX + 0.8) * 2, 2.2, 2.6, st.metal);
                Pq.box(0, beamY + 2.35, o.z, (colX + 0.8) * 2, 0.3, 2.9, st.dark);
                for (const x of [-(hw - 0.5) * 0.6, (hw - 0.5) * 0.6]) { const hh = ROOM.h - beamY - 2.2; Pq.box(x, beamY + 2.2 + hh / 2, o.z, 2.4, hh, 2.4, st.steel); Pq.box(x, ROOM.h - 0.4, o.z, 3.4, 0.8, 3.4, st.dark); }
            } else if (o.kind === 'sweeper') {
                const pr = SWEEP.post, yb = Math.max(0.2, SWEEP.y - SWEEP.t / 2), yt = SWEEP.y + SWEEP.t / 2;
                // the laser's emitter: a striped steel post, a collar, its beacon in the laser's colour
                Pq.box(o.x, yb / 2, o.z, pr * 2 + 0.8, yb, pr * 2 + 0.8, st.dark, { soft: !low });
                Pq.box(o.x, (yt + 5.4) / 2, o.z, pr * 2, 5.4 - yt, pr * 2, st.steel);
                for (const y of [yt + 0.9, 3.2, 4.4]) Pq.box(o.x, y, o.z, pr * 2 + 0.12, 0.5, pr * 2 + 0.12, y === 3.2 ? st.stripeA : st.stripeB);
                Pq.box(o.x, 5.75, o.z, pr * 2 + 0.9, 0.7, pr * 2 + 0.9, st.dark, { soft: !low });
                shadows.floor(o.x, f, o.z, pr + 2.0, pr + 2.0, 0.55);
                fl.push([o.x, f + 6.1, o.z, 1.7, LC.c]);
                decal(D, 3, o.x, f + 0.11, o.z, SWEEP.r + 1.2, SWEEP.r + 1.2, LC.c, 0, 1, (o.dir > 0 ? 0 : 1) + 2);
            } else if (o.kind === 'boulders') {
                // (the hill is keycaps all the way up: no tracks)
            } else if (o.kind === 'gumballs') {
                for (let z = o.z1; z > o.z0; z -= 6) for (let x = -hw + 3; x < hw - 2; x += 6) floorQuad(lifted(Sk, fy(z - 3)), x - 2.9, x + 2.9, z - 5.9, z - 0.1, 0.04, ((x + z) / 6 | 0) & 1 ? mixC(Wd.floor, kw.keys[2], 0.25) : mixC(Wd.floor2, kw.keys[0], 0.15));
            } else if (o.kind === 'jwall') {
                for (const sx of [-1, 1]) for (let j = 0; j < 4; j++) Pq.box(sx * (hw - 0.3), 1.5 + j * 3, o.z, 1.2, 3.02, JWALL.d + 1, j % 2 ? st.metal : st.dark);
            } else if (o.kind === 'chaser') {
                // where Dr. Mutagen bursts out: a floor vent just past the door, its grille torn open, hazard stripes round it
                const cz = o.z0 + 4, fc = fy(cz), Lv = lifted(Pk, fc);
                Lv.box(0, 0.05, cz, 11, 0.1, 6, 0x101218);
                for (let i = 0; i < 6; i++) Lv.box(-4.6 + i * 1.84, 0.12, cz, 0.3, 0.12, 5.4, st.metal, i === 2 || i === 3 ? { rz: 0.5 * (i === 2 ? -1 : 1), rx: 0.25 } : undefined);
                for (const sz2 of [-1, 1]) stripeFlat(D, 0, fc + 0.08, cz + sz2 * 3.4, 6, 0.4, st.stripeA, st.stripeB);
            }
        }
        // the platforms: steel pillars rising out of the pit (a striped band near the top), giant keys on top (a long one a catwalk of
        // them, a key a step); jump pads
        for (const p of plats) {
            const f = fy(p.z), S = lifted(Sk, f), Pq = lifted(Pk, f);
            if (p.kind === 'stone') {
                S.box(p.x, (p.top - 0.9 - 2.4) / 2, p.z, p.sx * 0.86, p.top - 0.9 + 2.4, p.sz * 0.86, st.metal, { tile: 8 });
                Pq.box(p.x, p.top - 1.15, p.z, p.sx * 0.9, 0.36, p.sz * 0.9, st.stripeB);
                const along = p.sz >= p.sx, lng = along ? p.sz : p.sx, sht = along ? p.sx : p.sz, n = Math.max(1, Math.round(lng / Math.max(3.8, sht * 1.05))), gap = n > 1 ? 0.96 : 1;
                for (let i = 0; i < n; i++) {
                    const o2 = (i + 0.5) / n * lng - lng / 2, hl = lng / n / 2 * gap, hs = sht / 2 * (n > 1 ? 0.98 : 1);
                    const kx = p.x + (along ? 0 : o2), kz = p.z + (along ? o2 : 0), hx = along ? hs : hl, hz = along ? hl : hs;
                    domes.push({ x: kx, z: kz, y: f + p.top + 0.12, up: p.top + 0.12, r: hz, sx: hx, h: 1.1, c: kw.keys[Math.abs(Math.round(kx * 3 + kz)) % 3], lg: kw.legend, gl: kw.glow, L: hx > hz * 1.3 ? -1 : undefined });
                }
            } else {
                // a spring key: a great spacebar riding a coiled steel spring out of the lava, on an iron seat
                const hx = p.sx / 2, hz = p.sz / 2, top = f + p.top + 0.12, bottom = top - 0.62;
                S.box(p.x, -1.45, p.z, p.sx * 0.9, 0.9, p.sz * 0.9, st.metal, { tile: 8 });
                Pq.box(p.x, -0.92, p.z, p.sx * 0.62, 0.22, p.sz * 0.62, st.dark, { soft: !low });
                springs.push({ x: p.x, z: p.z, y0: f - 0.82, y1: bottom + 0.06, rx: hx * 0.8, rz: hz * 0.7 });
                domes.push({ x: p.x, z: p.z, y: top, up: p.top + 0.12, r: hz * 0.9, sx: hx * 1.05, h: 0.62, c: kw.keys[1], lg: kw.glow ? kw.legend : 0xf0e8d8, gl: kw.glow, L: 56 });
            }
        }
        for (const o of icy) decal(D, 7, 0, fy((o.z0 + o.z1) / 2) + 0.06, (o.z0 + o.z1) / 2, hw, (o.z1 - o.z0) / 2, 0xffffff, 0, 1, 0);
        // the keys: keyboard rows across the whole stage, clear of what's in the way and the arches; each on the floor where it stands,
        // tilted with the slope on a ramp or a hill
        const k0 = domes.length;
        keyRows(domes, kw.keys, R, low, -hw + 2.4, hw - 2.4, zn + 6, zs - 7, (x, z) => {
            if (Math.abs(z - gz) < 6.5 || Math.abs(z - ze) < 6.5) return true;
            if (k > 0 && ((Math.abs(x - (hw - 2.0)) < 4.4 && Math.abs(z - (gz - 8.2)) < 4.4) || (Math.abs(x - SW.claimPad(k).x) < 4.8 && Math.abs(z - SW.claimPad(k).z) < 4.8))) return true;
            for (const o of lakes) if (z > o.z0 - 2.6 && z < o.z1 + 2.6) return true;
            for (const o of icy) if (inRect(o, x, z)) return true;
            for (const o of list) {
                if (o.kind === 'pool') { if (z > o.z0 - 2.6 && z < o.z1 + 2.6 && x > o.x0 - 2.6 && x < o.x1 + 2.6) return true; }
                else if (o.kind === 'sweeper') { if (Math.abs(z - o.z) < SWEEP.r + 1.5) return true; }
                else if (o.kind === 'boulders') { /* keys all the way up the hill */ }
                else if (o.kind === 'gumballs') { if (z > o.z0 - 1 && z < o.z1 + 1) return true; }
                else if (o.kind === 'jwall') { if (Math.abs(z - o.z) < JWALL.d / 2 + 2) return true; }
                else if (o.kind === 'hurdle' || o.kind === 'slit') { if (Math.abs(z - o.z) < (o.d || 2) / 2 + 2.4) return true; }
                else if (o.kind === 'slider') { if (Math.abs(z - o.z) < SLIDER.d / 2 + 2.6) return true; }
                else if (o.kind === 'crusher') { if (Math.abs(z - o.z) < CRUSH.d / 2 + 2.6) return true; }
                else if (o.kind === 'blade') { if (Math.abs(z - o.z) < 3.4) return true; }
                else if (o.kind === 'boost') { if (Math.abs(x - o.x) < o.hw + 1.6 && Math.abs(z - o.z) < o.hd + 1.6) return true; }
                else if (o.kind === 'pillars') { for (const p of o.list) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.s * 0.7 + 2.3) ** 2) return true; }
            }
            return false;
        }, { lg: kw.legend, gl: kw.glow });
        for (let i = k0; i < domes.length; i++) { const d = domes[i]; d.y = KEY_TOP + fy(d.z); const sl = slopeAt(wi, d.z); if (sl) d.rx = Math.atan(sl); }
    }
    // the far end: the last room's end wall, and standing before it the exit gate (steel towers, a beacon on each): through it the next
    // sector
    {
        const P9 = cwP[cwP.length - 1], S9 = cwS[cwS.length - 1], z = endPortal.z, nextW = WORLDS[wi + 1], top = archY(wi, WALLS_N), S = lifted(S9, top), Pq = lifted(P9, top);
        const ze = northEnd - 6, X = XIN, H = ROOM.h;
        // the end wall: timber below, plaster above, trinkets on it (the gate stands in front of its middle)
        const W9 = cwW[cwW.length - 1], plank9 = mixC(st.wood, Wd.wall2, 0.3);
        W9.faceTo([-X, top - 2, ze], [X, top - 2, ze], [X, top + 4.8, ze], [-X, top + 4.8, ze], [0, 0, 1], plank9, { uv: [-X / 4, 0, X / 4, 1.7] });
        S9.faceTo([-X, top + 4.8, ze], [X, top + 4.8, ze], [X, top + H, ze], [-X, top + H, ze], [0, 0, 1], Wd.wall, { uv: [-X / 8, 4.8 / 8, X / 8, H / 8] });
        W9.box(0, top + 4.6, ze + 0.3, X * 2, 0.8, 0.6, mixC(shade(st.wood, 0.85), Wd.keys[1], 0.3), { tile: 4 });
        dec.wall(ctx.xk, rng(wi * 31 + 7), ze, 1, -X + 3, X - 3, HANG.map((y) => top + y), (a, w, y) => y < top + 26 && Math.abs(a) < 14 + w / 2, { axis: 'x', gap: 1.1 });
        for (const sx of [-1, 1]) {
            S.box(sx * 11.6, 11.5, z, 4.2, 23, 4.2, Wd.wall2, { tile: 8 });
            Pq.box(sx * 11.6, 1, z, 5.2, 2, 5.2, st.dark);
            for (const y of [7, 15]) Pq.box(sx * 11.6, y, z, 4.4, 1.0, 4.4, Wd.banner);
            Pq.box(sx * 11.6, 23.6, z, 2.4, 1.2, 2.4, st.dark, { soft: !low }); fl.push([sx * 11.6, top + 24, z, 2, st.flame]);
        }
        S.box(0, 23, z, 28, 3.4, 4.2, Wd.wall2, { tile: 8 });
        Pq.box(0, 24.95, z, 28.6, 0.5, 4.8, st.cap, { soft: true });
        Pq.box(0, 21.6, z + 2.14, 20, 0.6, 0.1, Wd.banner);
        portalDecal(D, 0, top + 0.2, z, 19, 21.4, Wd.glow, nextW ? nextW.glow : 0xffffff);
        bake.light(0, top + 11, z + 4, Wd.glow, 28, 0.8);
        signs.add([big(nextW ? 'ON TO ' + nextW.name.toUpperCase() + '!' : 'ALL SECTORS CLEARED!', GOLD, 92, '#141a3a')], 20, new V3(0, top + 29.2, z + 2.6), false, 160);
    }
    // ----- the Worlds portal's second sign: what's behind it (the next world: LOCKED until this one's last door is passed; setProgress keeps it
    // up to date) -----
    const nextSector = WORLDS[wi + 1] || null;
    const vaultLines = (open, need) => (nextSector
        ? [{ t: nextSector.name.toUpperCase(), c: '#9af0ff', s: '#06142a', px: 56 }, open ? { t: 'OPEN! Step in', c: '#8aff7a', s: '#062a06', px: 44 } : { t: 'LOCKED: ' + need, c: '#ff9a8a', s: '#2a0606', px: 40 }]
        : [{ t: 'EVERY WORLD IS OPEN', c: '#9af0ff', s: '#06142a', px: 48 }]);
    const worldSign = signs.add(vaultLines(false, 'pass Stage ' + WALLS_N), 11.5, new V3(worldsPortal.x, 26.6, worldsPortal.z + 2.6), false, 150);
    // ----- build it -----
    // ----- the light, baked: every flame's pool (the candles' warmth, or its own colour), the candles among the trinkets, the mist along
    // the walls; then packed for the materials -----
    for (const [x, y, z, r, c] of lights) {
        const col = c === st.flame ? candle : c, [rad, k] = r >= 8.5 ? [44, 1.45] : r >= 6.5 ? [20, 0.95] : r >= 4.8 ? [19, 1.1] : r >= 3.1 ? [19, 1.3] : [11, 0.8];
        bake.light(x, y, z, col, rad, k);
    }
    for (const g of dec.glows) bake.light(g[0], g[1], g[2], candle, 8.5, 0.55);
    for (const c of dec.flames) candles.push([c[0], c[1], c[2], c[3], st.flame]);
    for (const q of dec.shadows) shadows.wall(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]);
    for (let k = 0; k < WALLS_N; k++) {
        const zs = k === 0 ? W.plaza.z0 - 7 : wallZ(k) - 3, zn = (k === WALLS_N - 1 ? northEnd - 5 : wallZ(k + 1) + 3);
        for (const sx of [-1, 1]) mist.strip(sx * (XIN - 6.5), sx * (XIN - 0.05), zn, zs, 0.7, fy);
    }
    for (const sx of [-1, 1]) mist.strip(sx * (W.plaza.x1 - 10), sx * (W.plaza.x1 - 0.05), W.plaza.z0 + 1, W.plaza.z1 - 1, 0.65, () => 0);
    bake.commit();
    const decalMat = decalMaterial(Wd, low), decalGeo = D.geometry(), decals = new T.Mesh(decalGeo, decalMat);
    decals.frustumCulled = false; decals.renderOrder = 1;
    group.add(decals);
    for (const f of fl) halo(E, f[0], f[1] + f[3] * 0.7, f[2], f[3] * 2.4, f[4], 1);
    for (const l of lights) halo(E, l[0], l[1], l[2], l[3], l[4], 0.5);
    const energyMat = energyMaterial(), energyG = E.geometry(), energy = new T.Mesh(energyG, energyMat);
    energy.frustumCulled = false; energy.renderOrder = 3;
    group.add(energy);
    const flames = flameMesh(fl, st.flame2, group);
    const bladeG = bladeGeo(Wd, BLADE_ARM), bladeM = new T.InstancedMesh(bladeG, bladeMaterial(), Math.max(1, blades.length));
    {
        const o = new T.Object3D();
        blades.forEach((b, i) => { o.position.set(0, BLADE_PIVOT + (b.y || 0), b.z); o.rotation.set(0, 0, 0); o.updateMatrix(); bladeM.setMatrixAt(i, o.matrix); });
        bladeM.count = blades.length;
        bladeM.instanceMatrix.setUsage(T.DynamicDrawUsage);
        bladeM.frustumCulled = false; bladeM.castShadow = !low; bladeM.receiveShadow = true;
        group.add(bladeM);
    }
    const courseKeys = buildJelly(group, domes, { low, course: true }), squareKeys = buildJelly(group, hubKeys, { low, course: true, chunkX: 36, near: low ? 42 : 80, far: low ? 200 : 300 });
    const jelly = {
        meshes: [...courseKeys.meshes, ...squareKeys.meshes], count: courseKeys.count + squareKeys.count,
        update(c, force) { courseKeys.update(c, force); squareKeys.update(c, force); },
        keysAt(x, z, r, fn) { courseKeys.keysAt(x, z, r, fn); squareKeys.keysAt(x, z, r, fn); },
        keyTopAt(x, z, r) { const a = courseKeys.keyTopAt(x, z, r), b = squareKeys.keyTopAt(x, z, r); return a === null ? b : b === null ? a : Math.max(a, b); },
        showAll() { courseKeys.showAll(); squareKeys.showAll(); },
        dispose() { courseKeys.dispose(); squareKeys.dispose(); },
    };
    // (the lasers, the sliding force gates and the rest that moves in the stages)
    const stageFx = buildStageFx(group, wi, { ...Wd, keys: Wd.keys.map(richKey) }, st, low);
    buildBlobs(group, () => Math.random());
    const matMesh = new T.Mesh(mergeG(matG), new T.MeshBasicMaterial({ map: MA.t, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    for (const g of matG) g.dispose();
    matMesh.frustumCulled = false;
    group.add(matMesh);
    const hullMesh = batchKits(stretchS, hullMaterial(low), true);
    if (hullMesh) group.add(hullMesh);
    const propMesh = batchKits(stretchP, propMaterial(low), true);
    if (propMesh) group.add(propMesh);
    // (the little things throw no shadow worth drawing twice)
    const detailMesh = batchKits(detail, propMaterial(low), false);
    if (detailMesh) group.add(detailMesh);
    const floorMesh = batchKits(stretchF, floorMaterial(low), false);
    // (drawn after the keys and walls over most of it, so what they hide is never shaded)
    if (floorMesh) { floorMesh.renderOrder = 0.5; group.add(floorMesh); }
    // the pits' lava, the dark under things, the spring keys' coils, the flames, the dust, the mist and the embers
    const air = [buildPitLava(lavaRects, low), shadows.build(low), buildSprings(springs, low), buildFlames(candles, low), buildMotes(low), mist.build(low), buildEmbers(lavaRects, low)].filter(Boolean);
    for (const m of air) group.add(m);
    const cwHull = batchKits(cwS, hullMaterial(low), false), cwProp = batchKits(cwP, propMaterial(low), false), cwWood = batchKits(cwW, woodMaterial(low), false);
    if (cwHull) { cwHull.castShadow = false; group.add(cwHull); }
    if (cwProp) { cwProp.castShadow = false; group.add(cwProp); }
    if (cwWood) { cwWood.castShadow = false; group.add(cwWood); }
    dec.build(group);
    signs.build(group);
    PL.build(group);
    // nothing here moves as a whole: its matrices are worked out once, not every frame
    group.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
    group.updateMatrixWorld(true);
    scene.add(group);
    {
        // (the halls' box: the highest ceiling over the climbing floor, the Foyer's)
        let roof = ROOM.lobbyH;
        for (let z = northEnd - 8; z < W.plaza.z0; z += 6) roof = Math.max(roof, floorY(wi, z) + ROOM.h);
        setIndoors(group, new T.Box3(new T.Vector3(W.plaza.x0, -30, northEnd - 8), new T.Vector3(W.plaza.x1, roof, W.plaza.z1)));
    }
    // ----- prompts: the Items Shop, the Upgrade bench, the Rebirth altar, the Worlds portal, a treadmill with a price, the x2 WINS pad, the
    // FREE GIFT chest (when the game has its panel to open: opts.gift) -----
    const PR = [];
    const inFront = (q) => { const p = boothAt(q, 0, 7); return new V3(p.x, 0, p.z); };
    PR.push({ pos: new V3(shopPrompt.x, 0, shopPrompt.z), r: itemShop.r, label: () => 'Items Shop', act: () => opts.shop && opts.shop(), zone: 'world' });
    PR.push({ pos: inFront(tongueBar), r: tongueBar.r, label: () => 'Upgrades', act: () => opts.shed(), zone: 'world' });
    PR.push({ pos: inFront(upgradeShed), r: upgradeShed.r, label: () => (opts.rebirth ? 'Rebirth' : 'Upgrades'), act: () => (opts.rebirth ? opts.rebirth() : opts.shed()), zone: 'world' });
    PR.push({ pos: new V3(worldsPortal.x, 0, worldsPortal.z), r: worldsPortal.r, label: () => 'Worlds', act: () => opts.worlds(), zone: 'world' });
    for (const v of postSigns) { const s = postSpot(v.i); if (POSTS[v.i].gems) PR.push({ pos: new V3(s.x, 0, s.z), r: POST_R + 1, label: () => 'Open the ' + POSTS[v.i].name, act: () => opts.post(v.i), zone: 'world', on: () => !v.open }); }
    if (opts.w2) PR.push({ pos: new V3(W2P.x, 0, W2P.z), r: W2P.r, label: () => 'x2 Wins', act: () => opts.w2(), zone: 'world' });
    for (const sp of skipPads) PR.push({ pos: new V3(sp.x, sp.y, sp.z), r: 3.3, label: () => 'Skip Stage ' + (sp.k + 1), act: () => opts.skip && opts.skip(sp.k), zone: 'world', course: true });
    if (opts.gift) PR.push({ pos: new V3(GIFT.x, 0, GIFT.z), r: 4.5, label: () => 'Free Gifts', act: () => opts.gift(), zone: 'world' });
    prompts.length = 0; prompts.push(...PR);
    // ----- what changes -----
    const dOn = decalGeo.attributes.aOn, padK = new Float32Array(WALLS_N).fill(1);
    const setOn = (attr, from, n, v) => { for (let i = 0; i < n; i++) attr.setX(from + i, v); attr.addUpdateRange(from, n); attr.needsUpdate = true; };
    const bo = new T.Object3D(), bm = new T.Matrix4();
    // a treadmill's sign: its speed, and (shut) what it wants, in red under it
    const postLines = (v, want) => { const c = POSTS[v.i]; return want ? [big(v.label, v.i < 7 ? LIME : PINK, 76, '#10300a', 'bolt'), { t: want, c: '#ff9a8a', s: '#2a0606', px: 40 }, { t: c.name, c: '#ffffff', s: '#1a0a14', px: 32 }] : [big(v.label, v.i < 7 ? LIME : PINK, 76, '#10300a', 'bolt'), { t: c.name, c: '#ffffff', s: '#1a0a14', px: 36 }]; };
    const view = {
        T: Tw, w: wi, group, sea: null, pads, signs, gates, blades: bladeM, cores: null, jelly, sliders: stageFx.sliders, slideM: stageFx.slideMesh, stageFx, plaques: PL,
        // (QA: every sign's words, place and size, for tests/signs-check.mjs)
        signList: () => signs.list.map((s) => ({ t: s.lines.map((l) => l.t).join(' / '), x: +s.pos.x.toFixed(1), y: +s.pos.y.toFixed(1), z: +s.pos.z.toFixed(1), w: s.worldW, h: +(s.worldW * s.h / signs.CW).toFixed(2), far: s.far, bob: s.bob, on: s.on })),
        // the boards: wins, speed, the highest stage (boards[i]'s id is the key), and the TOP 3 podium's names
        setBoards(m) { drawPodium(PA, m.wins); boards.forEach((bd, i) => drawBoard(BA, i, BOARD_TITLE[bd.id] || 'TOP', m[bd.id] || (bd.id === 'stage' ? m.lab || m.race : null), Wd)); },
        // (no Team Battle in this game: kept so a caller that still has a score to show finds something)
        setBattle() {},
        // what you've got: which treadmills are open (a shut one's belt stands still, its lights red, its sign saying what opens it)
        setProgress(p, postOpenFn) {
            // the Worlds portal's sign: the next world open yet?
            if (nextSector && CF.worldOpen) {
                const cleared = ((p.bests && p.bests[wi]) || 0) >= WALLS_N, reb = CF.worldReb ? CF.worldReb(wi + 1) : 0, short = reb - (p.rebirths || 0);
                signs.set(worldSign, vaultLines(!!CF.worldOpen(p, wi + 1), !cleared ? 'pass Stage ' + WALLS_N : short > 0 ? short + ' more rebirth' + (short > 1 ? 's' : '') : ''));
            }
            for (const v of postSigns) {
                const open = !!postOpenFn(p, v.i), want = open ? '' : (CF.postWant ? CF.postWant(p, v.i) : '');
                if (want !== v.want) { v.want = want; signs.set(v.name, postLines(v, want)); }
                if (open === v.open) continue;
                v.open = open;
                setOn(dOn, v.bIdx, 4, open ? 1 : 0); setOn(dOn, v.sIdx, 4, open ? 1 : 0);
            }
        },
        // stage k's gate cooling down (it paid a moment ago): the gold plate under its trophy goes grey
        setPad(k, on) {
            const v = on ? 1 : 0, P2 = pads[k];
            if (!P2 || padK[k] === v) return;
            padK[k] = v;
            setOn(dOn, P2.di, 4, v);
        },
        // (the gates never shut: kept for old callers)
        setGates() {},
        // every frame: the lasers and arms near the camera move (the rest stay as they are)
        update(t, camX, camZ, lt) {
            stageFx.update(t, lt ?? t, camZ ?? 0);
            let any = false;
            for (const b of blades) {
                if (Math.abs(b.z - camZ) > 250) continue;
                const s = Math.max(-1, Math.min(1, bladeAt(b.o, t) * (W.halfW - 3) / BLADE_ARM));
                bo.position.set(0, BLADE_PIVOT + (b.y || 0), b.z); bo.rotation.set(0, 0, Math.asin(s)); bo.updateMatrix();
                bladeM.setMatrixAt(b.i, bm.copy(bo.matrix));
                any = true;
            }
            if (any) bladeM.instanceMatrix.needsUpdate = true;
        },
        dispose() {
            releaseBlobs(group);
            signs.dispose();
            PL.dispose();
            dec.dispose();
            jelly.dispose();
            stageFx.dispose();
            decalGeo.dispose(); decalMat.dispose();
            energyG.dispose(); energyMat.dispose();
            if (flames) { flames.geometry.dispose(); flames.material.dispose(); flames.dispose(); }
            bladeG.dispose(); bladeM.dispose();
            if (hullMesh) (hullMesh.isBatchedMesh ? hullMesh.dispose() : hullMesh.geometry.dispose());
            if (propMesh) (propMesh.isBatchedMesh ? propMesh.dispose() : propMesh.geometry.dispose());
            if (detailMesh) (detailMesh.isBatchedMesh ? detailMesh.dispose() : detailMesh.geometry.dispose());
            for (const cm of [cwHull, cwProp, cwWood, floorMesh]) if (cm) (cm.isBatchedMesh ? cm.dispose() : cm.geometry.dispose());
            for (const m of air) { if (m.isInstancedMesh) m.dispose(); m.geometry.dispose(); m.material.dispose(); }
            BA.t.dispose(); boardMesh.geometry.dispose(); boardMesh.material.dispose();
            PA.t.dispose(); podMesh.geometry.dispose(); podMesh.material.dispose(); MA.t.dispose(); matMesh.geometry.dispose(); matMesh.material.dispose();
            scene.remove(group);
            leaveIndoors(group);
        },
    };
    return view;
}
function mergeG(list) {
    const n = list.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o * 3); uv.set(g.attributes.uv.array, o * 2); for (let i = 0; i < g.index.count; i++) idx.push(o + g.index.getX(i)); o += g.attributes.position.count; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
}
