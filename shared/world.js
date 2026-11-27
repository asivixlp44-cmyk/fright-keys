// A world indoors: the Foyer (a great haunted hall) at the south end and the Nightmare Run going off to the north (-z), a long run of
// haunted halls, one a stage, with a timber wall and a doorway between each two (the wall either side of the opening is X-braced
// boards; one at the start of each stage; passing the next one pays the stage's Wins), deadly things in the way between. The run
// climbs: a short ramp up after every door, and every Grinball Hill is a long hill with its Grinballs rolling down at you, so by the
// last stage you're high over the Foyer. Both sides build from these numbers: the client draws it and moves you on it, the server
// checks where you say you are.
import { WORLDS, WALLS_N, POSTS, stageV, rngFrom, CFG } from './config.js';
import { stageType, buildStage, STAGE_TYPES, SWEEP, inRect } from './stages.js';

export const W = {
    spawn: { x: 0, z: 100 },
    plaza: { x0: -124, x1: 124, z0: 44, z1: 152 },
    halfW: 21,                    // half a hall's width (the course's)
    gateH: 22,                    // a gate's height
    gateT: 3,                     // its thickness
    first: 30,                    // where the first door stands (in the course's mouth, under the STAGE 1 sign)
    padBack: 16,                  // (the old Win Pad, this far before the next gate: unused)
    padR: 6.5,                    // its half size
    lockGap: 1.6,                 // (how close you got to a gate that's shut: they never shut now)
    archSlack: 4,                 // how far short of a gate the server still counts you through it (its last word is a moment old)
    doorHW: 12.5,                 // half the width of a doorway between two halls (the X-braced wall either side of it out to the hall's walls)
    doorT: 3.2,                   // that wall's thickness
};
// a hall's height over its floor (the ceiling rides the floor up the ramps and hills); the Foyer's
export const ROOM = { h: 34, lobbyH: 50 };
// how far from the middle you can be at z, by a doorway: the opening itself, and its chain-link gate leaves standing open at 45 degrees
// on both faces (you slide along them into the opening, never into the wall)
export function doorLimit(z) {
    if (z > GZ[0] + 12) return 1e9;
    let d = 1e9;
    for (let k = Math.max(0, stageAt(z)), n = Math.min(WALLS_N, k + 1); k <= n; k++) d = Math.min(d, Math.abs(z - GZ[k]));
    // (your body is a stud either side of your middle: clear of the wall's face a stud before it)
    return W.doorHW - 1.15 + Math.max(0, d - W.doorT / 2 - 1.1);
}
// ----- the stages: each as long as it takes someone at its Recommended Level about five seconds to run, and a bit -----
const LEN = [], GZ = [];
{
    let z = W.first;
    for (let k = 0; k <= WALLS_N; k++) { GZ.push(z); if (k < WALLS_N) { LEN.push(Math.round(70 + stageV(k) * 4.5)); z -= LEN[k]; } }
}
// the gate at the start of stage k (k = WALLS_N: the end of the last stage)
export const wallZ = (k) => GZ[Math.max(0, Math.min(WALLS_N, k))];
export const stageLen = (k) => LEN[k];
// which stage a point is in (-1: the plaza; WALLS_N: past the last)
export function stageAt(z) { if (z > GZ[0]) return -1; for (let k = 0; k < WALLS_N; k++) if (z > GZ[k + 1]) return k; return WALLS_N; }
// stage k's end gate (the start of stage k + 1): passing it pays the stage's Wins
export const archZ = (k) => wallZ(k + 1);
export const passedArch = (k, z, slack) => k >= 0 && k < WALLS_N && z <= archZ(k) + (slack || 0);
// (the old Win Pad at the end of stage k: gone from the game; kept so old callers still link)
export const padAt = (k) => ({ x: 0, z: wallZ(k + 1) + W.padBack });
export const onPad = (k, x, z) => { const p = padAt(k); return Math.abs(x - p.x) < W.padR + 0.6 && Math.abs(z - p.z) < W.padR + 0.6; };
// the gold CLAIM pad just past door j (j 1..WALLS_N-1: stage j's way in), on the left: step on it to take your run's Wins home
export const claimPad = (j) => ({ x: -13.6, z: wallZ(j) - 9, r: 3.4 });
// where a revive puts you in stage k (a checkpoint just inside its gate)
export const checkpoint = (k) => ({ x: 0, z: wallZ(Math.max(0, k)) - 6 });
export const northEnd = wallZ(WALLS_N) - 40;
// the gate at the far end: through it, the next world
export const endPortal = { x: 0, z: northEnd + 8, r: 9 };

// ----- the Test Track's floor climbs. Every stage starts with a short ramp up from its door (RAMP.rise over RAMP.len, from 2 studs past
// the door); a Boulder Run (a 'steel balls' stage) is a hill all the way from just past its door to 12 studs short of the next one,
// HILL.slope up. floorY(w, z): the floor's height at z (0 on Lab HQ and in front of the first door); archY(w, k): stage k's door's
// height (its floor at wallZ(k)). The same for everyone: the server's guard, the bots, the client's physics and its art read it -----
export const RAMP = { len: 12, rise: 2.5, from: 2 };
export const HILL = { slope: 0.3, end: 12 };
const floorPlans = new Map();
function floorPlan(w) {
    let fp = floorPlans.get(w);
    if (fp) return fp;
    // per stage: [z where its climb starts, z where it ends, the height at the start, the height at the end]
    fp = [];
    let h = 0;
    for (let k = 0; k < WALLS_N; k++) {
        const za = wallZ(k) - RAMP.from, hill = stageType(w, k) === 'boulders';
        const zb = hill ? wallZ(k + 1) + HILL.end : za - RAMP.len, rise = hill ? (za - zb) * HILL.slope : RAMP.rise;
        fp.push([za, zb, h, h + rise]);
        h += rise;
    }
    fp.top = h;
    floorPlans.set(w, fp);
    return fp;
}
export function floorY(w, z) {
    if (z > wallZ(0) - RAMP.from) return 0;
    const fp = floorPlan(w | 0);
    for (let k = 0; k < WALLS_N; k++) {
        if (z <= wallZ(k + 1) && k < WALLS_N - 1) continue;
        const [za, zb, h0, h1] = fp[k];
        if (z >= za) return h0;
        if (z <= zb) return h1;
        return h0 + (h1 - h0) * (za - z) / (za - zb);
    }
    return fp.top;
}
// stage k's door stands on the floor at wallZ(k); the course's top (past the last door)
export const archY = (w, k) => (k <= 0 ? 0 : k >= WALLS_N ? floorPlan(w | 0).top : floorPlan(w | 0)[k][2]);
// is z on a slope (a ramp or a hill)? its rise per stud (0 on the flat)
export function slopeAt(w, z) {
    if (z > wallZ(0) - RAMP.from) return 0;
    const fp = floorPlan(w | 0);
    for (let k = 0; k < WALLS_N; k++) {
        if (z <= wallZ(k + 1) && k < WALLS_N - 1) continue;
        const [za, zb, h0, h1] = fp[k];
        return z < za && z > zb ? (h1 - h0) / (za - zb) : 0;
    }
    return 0;
}
// how far north the gates let you go: the south face of the first one shut (none ever is now: gateLock() is WALLS_N)
export const lockZOf = (next) => (next >= WALLS_N ? -1e9 : wallZ(next) + W.gateT / 2 + W.lockGap);
export const inGauntlet = (z) => z < W.plaza.z0;

// ----- what's in the way in each stage: the same for everyone, from the stage's seed -----
// pool (a rift: jump it, or you're out), hurdle (a low stone wall: hop it), pillars (stone pillars: go round), sweeper (a laser turning
// round its pylon: touch it and you're out), slider (a laser panel sliding from wall to wall: touch it and you're out), boost
// (chevrons: a burst of speed); lakes (rifts right across, with floating keys or bridges over them: plats). (blade, slit: old kinds)
export const BLADE = { len: 15, hit: 2.4, depth: 1.6 };
// a sliding laser panel: its size (across, along, up); where it is at server time t (seconds), its middle's x
export const SLIDER = { w: 8, d: 4.6, h: 6.4 };
export const sliderAt = (o, t, half) => Math.sin(((t % o.period) / o.period) * Math.PI * 2 + o.phase) * (half ?? (W.halfW - SLIDER.w / 2 - 0.6));
const planCache = new Map();
// a stage: its kind (shared/stages.js), what's in the way (list), its rift lakes, its platforms (keycap stones, spring keys), its golden
// keys (none now: candies is empty), its ice; the same for everyone, from its seed. Its hazards fill the stage from a little inside the
// gate you come in by to a little short of its end gate
export function stagePlan(w, k) {
    const key = w * 100 + k;
    if (planCache.has(key)) return planCache.get(key);
    const r = rngFrom(9001 + w * 977 + k * 131), type = stageType(w, k);
    // (d: how far into the sector, 0..1; a later sector's stages are that much denser from the start)
    const g = { w, k, a: wallZ(k) - 16, b: wallZ(k + 1) + 10, v: stageV(k), hw: W.halfW - 1, r, d: k === 0 ? 0 : Math.min(1, k / (WALLS_N - 1) * (1 + 0.1 * w) + 0.07 * w) };
    const plan = { w, k, type, ...buildStage(type, g) };
    planCache.set(key, plan);
    return plan;
}
export { stageType, STAGE_TYPES };
// a blade at server time t (seconds): where it is across the way, -1..1
export const bladeAt = (o, t) => Math.sin(((t % o.period) / o.period) * Math.PI * 2 + o.phase);
// the rift you'd be in, standing here on the floor (a pool or a lake: you're out; a platform over it is the client's to know: you're not on the floor)
export function inPool(w, k, x, z) {
    if (k < 0 || k >= WALLS_N) return false;
    const P = stagePlan(w, k);
    for (const o of P.list) if (o.kind === 'pool' && z > o.z0 && z < o.z1 && x > o.x0 && x < o.x1) return true;
    for (const o of P.lakes) if (inRect(o, x, z)) return true;
    return false;
}
// on ice here?
export function onIce(w, k, x, z) { if (k < 0 || k >= WALLS_N) return false; for (const o of stagePlan(w, k).icy) if (inRect(o, x, z)) return true; return false; }

// what stands in the Foyer: a big haunted hall floored with giant keys (purple, like Stage 1). From the spawn you look north up the
// keys to the course's mouth (STAGE 1 over it); the TOP SPEED board stands on the north wall left of the mouth and TOP WINS right of
// it, the x2 WINS trophy and the TOP 3 podium beside TOP WINS, Clackjaw asleep in his iron cage in the north-west corner. Mortis's
// ITEMS SHOP is an alcove on the west wall (its counter facing east, into the hall); the Rebirth altar and the Upgrade bench stand on
// the east wall (facing west) with the HIGHEST STAGE board between them; the WORLDS portal is in the middle of the south wall with
// the treadmills in a row either side of it (their runners facing the wall, like a gym; their signs over them facing the hall). The
// FREE GIFT chest is beside the spawn. Every sign is clear of the others.
// A booth (the Items Shop, the Upgrade bench, the Rebirth altar): face is where its open front looks ('e' +x, 'w' -x, 's' +z, 'n' -z).
// In its own frame (front towards +z) it is: a back wall 24 wide at z -8, a counter 21.6 wide 4.4 deep at z +3, posts at x +-11.5,
// a roof over it; boothAt(q, lx, lz) turns a point of that frame into the world (the client draws with the same turn)
export const tongueBar = { x: 108, z: 122, r: 13, face: 'w' };    // the Upgrade bench (the old name every caller knows)
export const upgradeShed = { x: 108, z: 74, r: 13, face: 'w' };   // the Rebirth altar
export const itemShop = { x: -108, z: 98, r: 14, face: 'e' };     // Mortis's Items Shop
export const worldsPortal = { x: 0, z: 146, r: 8 };               // walk south into it
// (this game has no race: its gate is far off the map, so nothing ever reaches it)
export const playGate = { x: 1e5, z: 1e5, r: 0 };
// [a, b, c, d]: world x = q.x + a*lx + b*lz, world z = q.z + c*lx + d*lz: a turn about y by boothRy (three.js's rotation.y: x' =
// x cos + z sin, z' = -x sin + z cos), so the client's art (a group turned by boothRy) and these boxes agree
const FACE = { s: [1, 0, 0, 1], n: [-1, 0, 0, -1], e: [0, 1, -1, 0], w: [0, -1, 1, 0] };
export const boothAt = (q, lx, lz) => { const f = FACE[q.face || 's']; return { x: q.x + f[0] * lx + f[1] * lz, z: q.z + f[2] * lx + f[3] * lz }; };
// the angle (about y) that turns a booth's own frame (front towards +z) to its face
export const boothRy = (q) => ({ s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 })[q.face || 's'];
// the leaderboards: x, z, ry (0: its screen faces +z, into the hall from the north wall; -PI/2: faces -x, from the east wall), what it
// shows (the board's id: wins, speed, stage)
export const boards = [{ x: -50, z: 47.6, ry: 0, id: 'speed' }, { x: 50, z: 47.6, ry: 0, id: 'wins' }, { x: 121.2, z: 98, ry: -Math.PI / 2, id: 'stage' }];
// the treadmills: four either side of the Worlds portal, along the south wall. A belt runs along z (BELT.l) with its console at the
// south end (by the wall); face: the way a runner faces on it (0: south, at the wall, the way the game's angles go: PI is north)
const POST_SPOTS = [[-21, 133], [-32, 133], [-43, 133], [-54, 133], [21, 133], [32, 133], [43, 133], [54, 133]];
export const postSpot = (i) => ({ x: POST_SPOTS[i][0], z: POST_SPOTS[i][1] });
export const POST_R = 3.6;       // the belt: stand here and you train on it
export const BELT = { w: 6.4, l: 10, face: 0 };
// the treadmill whose belt you're on, or -1
export function postAt(x, z, r) { for (let i = 0; i < POSTS.length && i < POST_SPOTS.length; i++) { const s = POST_SPOTS[i]; if (Math.abs(s[0] - x) < (r ?? BELT.w / 2 + 0.3) && Math.abs(s[1] - z) < BELT.l / 2 + 0.3) return i; } return -1; }
// are you near this treadmill? (not "which is nearest": near enough to two, you're still near the one you're on)
export const nearPost = (i, x, z, r) => { const s = POST_SPOTS[i]; return !!s && (s[0] - x) ** 2 + (s[1] - z) ** 2 < r * r; };
// (the Eggs are gone: this game's Items Shop sells items outright. Kept so old callers still link: no spots)
export const jbSpot = () => ({ x: 1e5, z: 1e5 });
export const JB_R = 0;
// Clackjaw asleep in his iron cage in the north-west corner (a stone plinth you can climb, the cage on it; he faces east, into the
// hall); the FREE GIFT chest by the spawn
export const scorpionRest = { x: -96, z: 58, w: 30, d: 16 };
// the TOP 3 podium beside the TOP WINS board (facing south, into the hall): its steps along x, [dx, height] each (1st in the middle)
export const podium = { x: 84, z: 56, d: 5, axis: 'x', steps: [[0, 3.2], [-5.2, 2.2], [5.2, 1.4]] };
export const giftSpot = { x: -16, z: 90 };
// the x2 WINS trophy pad (in front of the TOP WINS board, right of the mouth): step up to it for the offer
export const w2Spot = { x: 30, z: 62, r: 5 };
// Mortis the shopkeeper behind the Items Shop counter (a tall skeletal keeper with a lantern), and the prompt spot in front of it
export const keeperSpot = boothAt(itemShop, 0, -3.5);
export const shopPrompt = boothAt(itemShop, 0, 7);

// ----- a world's physics: flat ground, boxes for what stands on it, and how far the gates let you go -----
const cache = new Map();
export function hubFor(w) {
    if (cache.has(w)) return cache.get(w);
    const Wd = WORLDS[w] || WORLDS[0], solids = [];
    const box = (x, y0, y1, z, sx, sz, o) => solids.push({ min: [x - sx / 2, y0, z - sz / 2], max: [x + sx / 2, y1, z + sz / 2], ...(o || {}) });
    // a box in a booth's own frame (front towards +z), turned to its face
    const bbox = (q, lx, y0, y1, lz, sx, sz) => { const p = boothAt(q, lx, lz), side = q.face === 'e' || q.face === 'w'; box(p.x, y0, y1, p.z, side ? sz : sx, side ? sx : sz); };
    for (const q of [upgradeShed, tongueBar, itemShop]) {
        bbox(q, 0, 0, 10, -8, 24, 3);                                                     // the back
        bbox(q, 0, 0, 4.4, 3, 21.6, 4.4);                                                 // the counter
        for (const sx of [-1, 1]) { bbox(q, sx * 11.5, 0, 6, -3.2, 1.5, 9); bbox(q, sx * 11.5, 0, 10, 5.6, 1.5, 1.5); }
        bbox(q, 0, 10, 16.5, -1.4, 25, 15);                                               // the roof
    }
    for (const s of [-1, 1]) box(worldsPortal.x + s * 8, 0, 18, worldsPortal.z, 2.4, 2.4);
    for (const b of boards) { if (Math.abs(Math.sin(b.ry || 0)) > 0.5) box(b.x, 0, 14, b.z, 1.6, 24); else box(b.x, 0, 14, b.z, 24, 1.6); }
    // a treadmill: its console at the south end (by the wall: its runner faces it), the rails either side (the belt itself is open)
    for (let i = 0; i < POST_SPOTS.length; i++) { const s = POST_SPOTS[i]; box(s[0], 0, 5.2, s[1] + BELT.l / 2 + 0.9, BELT.w + 1, 1.4); }
    for (const [dd, h] of podium.steps) { if (podium.axis === 'x') box(podium.x + dd, 0, h, podium.z, 5.2, podium.d); else box(podium.x, 0, h, podium.z + dd, podium.d, 5.2); }
    box(w2Spot.x, 0, 3.0, w2Spot.z, 3.2, 3.2);
    // Clackjaw's plinth (you can climb on it), his cage on top
    box(scorpionRest.x, 0, 3.2, scorpionRest.z, scorpionRest.w, scorpionRest.d);
    box(scorpionRest.x, 3.2, 16, scorpionRest.z, 20, 10);
    // the Test Track: what's in the way, every stage, standing on the floor where it is (fire is no wall: it ends you, on your screen)
    for (let k = 0; k < WALLS_N; k++) {
        for (const o of stagePlan(w, k).list) {
            const f = floorY(w, o.z);
            if (o.kind === 'hurdle') box(0, f, f + o.h, o.z, W.halfW * 2, o.d, { noStep: true });
            else if (o.kind === 'pillars') for (const p of o.list) { const fp = floorY(w, p.z); box(p.x, fp, fp + 14, p.z, p.s, p.s); }
            else if (o.kind === 'sweeper') box(o.x, f, f + 6, o.z, SWEEP.post * 2, SWEEP.post * 2);
            else if (o.kind === 'slit') {
                const l0 = -W.halfW, l1 = o.gx - o.gw / 2, r0 = o.gx + o.gw / 2, r1 = W.halfW;
                if (l1 > l0) box((l0 + l1) / 2, f, f + o.h, o.z, l1 - l0, o.d);
                if (r1 > r0) box((r0 + r1) / 2, f, f + o.h, o.z, r1 - r0, o.d);
            }
        }
    }
    // the stages' platforms: stepping keys, bridges and drum pads stand up out of the pit (a drum says so: it throws you up)
    for (let k = 0; k < WALLS_N; k++) for (const p of stagePlan(w, k).plats) { const f = floorY(w, p.z); box(p.x, f, f + p.top, p.z, p.sx, p.sz, p.kind === 'tramp' ? { tramp: true } : { stone: true }); }
    // the wall either side of every doorway (the camera stays out of it; you never reach it: doorLimit slides you into the opening)
    for (let k = 0; k <= WALLS_N; k++) { const y = archY(w, k); for (const sx of [-1, 1]) box(sx * (W.doorHW + 2.4), y - 3, y + ROOM.h, wallZ(k), 4.8, W.doorT); }
    const T = { w, Wd, solids };
    const floorAt = (x, z) => floorY(w, z);
    T.make = (lock) => ({ solids, floor: 0, floorAt, clamp(b) { clampHub(b, lock); } });
    T.world = T.make(null);
    cache.set(w, T);
    return T;
}
function clampHub(b, lock) {
    const P = W.plaza, hw = W.halfW - 0.8;
    if (b.z >= P.z0) {
        if (b.x < P.x0 + 1) { b.x = P.x0 + 1; if (b.vx < 0) b.vx = 0; } else if (b.x > P.x1 - 1) { b.x = P.x1 - 1; if (b.vx > 0) b.vx = 0; }
        if (b.z > P.z1 - 1) { b.z = P.z1 - 1; if (b.vz > 0) b.vz = 0; }
    } else if (Math.abs(b.x) > hw) {
        // the square's north edge, either side of the course's mouth; further up, the course's sides
        if (b.z > P.z0 - 3) { b.z = P.z0 + 0.01; if (b.vz < 0) b.vz = 0; } else { b.x = Math.sign(b.x) * hw; b.vx = 0; }
    }
    if (b.z < P.z0) { const lim = doorLimit(b.z); if (Math.abs(b.x) > lim) b.x = Math.sign(b.x) * lim; }
    if (b.z < northEnd + 1) { b.z = northEnd + 1; if (b.vz < 0) b.vz = 0; }
    // a gate that's shut: you can't walk or jump through it
    if (lock && b.z < lock.z) { b.z = lock.z; if (b.vz < 0) b.vz = 0; }
}
void CFG;
