// The stages' own challenges: every stage of the Nightmare Run (the haunted keyboard course) is a kind of its own, with its own way
// through, so no two stages in a row play alike. Everything in them ends your run: touch the red laser, a Grinball, the spiked
// ceiling, the Maw's teeth, Clackjaw or the lava and you're knocked out. A world runs through the kinds in its own order, harder the
// further in; gaps are sized for the stage's Recommended Level (stageV: too slow and you fall short). shared/world.js builds each stage
// from its kind and its seed; the client draws it and judges it on your screen; the server knows its platforms and steers its bots.
//   field      Haunted Keys: creaky keys, gravestone pillars to weave round, a low barrier to hop, boost arrows; later, gaps to jump
//   moat       Lava Pools: lava across the way with key bridges over it; further in, a spiked ceiling and a pool with one stepping key
//   sweeper    Red Laser: a red laser bar turning round its emitter, right across the way: jump it as it comes
//   giant      Spider Room: the Cable Spider (a giant spider of keyboard switches on cable legs) crawls round its room: slip past
//   crusher    Spike Ceiling: spiked ceiling slabs across the way slam down to the floor and lift again: run under while they're up
//   bridge     Narrow Walkway: one narrow winding walkway of keys over the lava (later with gaps, and a laser between two of them)
//   stones     Stepping Keys: the floor is lava; hop from one giant key on its pillar to the next (gaps sized to the stage's pace)
//   crumble    Rotten Keys: a bridge of keys over the lava; each one crumbles a moment after you step on it
//   bounce     Spring Keys: lava too wide to jump; spring keys launch you across
//   gauntlet   The Last Door (the last stage): stepping keys, the red laser, the walkway, the spiked ceiling
//   boulders   Grinball Hill: the stage is a hill; giant Grinballs (pale balls with a stitched grin) roll down its lanes at you
//   chase      Clackjaw Chase: Clackjaw (hunched, long-armed, a jaw full of keycap teeth) bursts out behind the door and comes after you
//   blink      Flicker Keys: a path of keys over the lava; a wave of flickering keys rolls down it at you: jump over it
//   gumballs   Falling Lanterns: skull lanterns dropping from the ceiling where their shadows grow
//   maze       Wall Maze: walls right across the way, too high to jump, each with one gap (never on the side of the last)
//   maw        The Maw: giant mouths across the way, deep as a tunnel; each chomps shut now and then: run through while it's open
//   vbridge    Vanishing Bridge: a bridge of keys over a lava lake that comes and goes (its sign counts down): cross while it stands
//   crossballs Grin Bridge: a narrow walkway over the lava; Grinballs roll ACROSS it, one row after another: time your run between them
//   lavachase  Molten Run: a wall of lava comes down the stage after you (a chase: the chaser is the wall itself)
//   flood      Lava Flood: the lava rises over the keys every few seconds; get up on a key pillar before it floods
// (sliders, walls, ice, axes, boss: kinds in no world's order; kept so nothing that names them breaks)
import { rngFrom } from './config.js';

export const STAGE_TYPES = {
    field: { title: 'Haunted Keys', tip: 'Clack across the creaky keys! Hop the barriers and jump the gaps.' },
    moat: { title: 'Lava Pools', tip: "Cross on the key bridges: one step in the lava and you're out!" },
    sweeper: { title: 'Red Laser', tip: "Jump the red laser as it sweeps round: touch it and you're out!" },
    giant: { title: 'Spider Room', tip: 'The Cable Spider crawls round its room! Slip past behind it: touch it and you are out.' },
    crusher: { title: 'Spike Ceiling', tip: 'The spiked ceiling slams down! Wait for it to lift, then run under.' },
    sliders: { title: 'Coffin Doors', tip: 'Sliding coffin lids! Time it and slip past.' },
    bridge: { title: 'Narrow Walkway', tip: 'One narrow walkway over the lava: stay on it!' },
    stones: { title: 'Stepping Keys', tip: 'Hop from key to key over the lava: too slow and you fall short!' },
    crumble: { title: 'Rotten Keys', tip: "The rotten keys crumble behind you: don't stop!" },
    bounce: { title: 'Spring Keys', tip: 'Land on the spring keys: they launch you across!' },
    gauntlet: { title: 'The Last Door', tip: 'Stepping keys, the laser, the walkway, the spiked ceiling: everything at once!' },
    boulders: { title: 'Grinball Hill', tip: 'Giant Grinballs roll down at you: switch lanes to dodge them!' },
    chase: { title: 'Clackjaw Chase', tip: "Clackjaw is awake and he's hungry! RUN and don't stop!" },
    blink: { title: 'Flicker Keys', tip: "A wave of flickering keys rolls at you: jump over it, don't stand still!" },
    gumballs: { title: 'Falling Lanterns', tip: 'Skull lanterns drop from the ceiling! Stay off the growing shadows.' },
    walls: { title: 'Board-Up Walls', tip: 'Boarded-up walls! DASH into them to smash through.' },
    ice: { title: 'Slippery Floor', tip: 'Something spilled! You slide where you were going.' },
    axes: { title: 'Swinging Axes', tip: 'Swinging axes: run through when they swing away.' },
    maze: { title: 'Wall Maze', tip: 'Walls too high to jump: find the gap in every one!' },
    maw: { title: 'The Maw', tip: 'A giant mouth chomps shut! Wait for it to open, then run right through.' },
    lavagate: { title: 'Lava Gate', tip: 'Cross the lava to the dock, wait for the gate to open, then GO before it slams!' },
    vbridge: { title: 'Vanishing Bridge', tip: 'The bridge comes and goes! Watch the countdown: cross while it is there.' },
    crossballs: { title: 'Grin Bridge', tip: 'Grinballs roll across the bridge! Time your run between them.' },
    lavachase: { title: 'Molten Run', tip: "A wall of lava is coming down the hall! RUN and don't stop!" },
    flood: { title: 'Lava Flood', tip: 'The lava rises! Get up on a key pillar before it floods the floor.' },
    boss: { title: 'Final Run', tip: 'Everything at once: RUN!' },
};
// each world's twenty. Midnight Manor opens the way the haunted keyboard does: the front hall, the creaky hall with its first gap,
// Clackjaw's chase, the red laser, the Grinballs, the Grin Bridge, the wall maze, the lava gate, the Maw, the molten run; then the
// spider, the spiked ceiling, the flood and the rest (the last, everything). Each world its own order; every Grinball Hill is a climb
// (shared/world.js floorY)
const ORDER = [
    ['field', 'field', 'chase', 'sweeper', 'boulders', 'crossballs', 'maze', 'vbridge', 'maw', 'lavachase', 'giant', 'crusher', 'flood', 'moat', 'blink', 'stones', 'crumble', 'maw', 'bounce', 'gauntlet'],
    ['field', 'maw', 'chase', 'crossballs', 'sweeper', 'vbridge', 'boulders', 'giant', 'maze', 'flood', 'lavachase', 'gumballs', 'crusher', 'blink', 'moat', 'stones', 'crossballs', 'crumble', 'bounce', 'gauntlet'],
    ['field', 'sweeper', 'vbridge', 'chase', 'maw', 'boulders', 'flood', 'crossballs', 'giant', 'maze', 'gumballs', 'lavachase', 'crusher', 'blink', 'stones', 'maw', 'bridge', 'crumble', 'bounce', 'gauntlet'],
    ['field', 'chase', 'maw', 'vbridge', 'crossballs', 'boulders', 'maze', 'flood', 'sweeper', 'giant', 'lavachase', 'crusher', 'maw', 'gumballs', 'blink', 'stones', 'crossballs', 'crumble', 'vbridge', 'gauntlet'],
];
export const stageType = (w, k) => (ORDER[(w | 0) % ORDER.length][k] || 'field');

// ----- the moving things' sizes and where they are at server time t (seconds) -----
// a laser sweep: its beam's half length (out to a stud and a half short of the room's walls), how high its middle is, how thick;
// post: its pylon's radius
export const SWEEP = { r: 19.4, y: 1.2, t: 1.0, post: 1.6 };
// a laser sweep's angle at t (radians)
export const sweeperAngle = (o, t) => o.phase + (o.dir * Math.PI * 2 * (t % o.period)) / o.period;
// a spike press: how deep it is along the way (d), its spikes' length, its slab's thickness, how high its spike points hang when it's up
// (clear of the highest jump), how long it takes to slam down, how long it stays down, how long it takes to lift; warn: how long it shakes
// before it drops
export const CRUSH = { d: 7, spike: 1.8, slab: 3, up: 15.5, drop: 0.24, hold: 0.42, rise: 0.95, warn: 0.42 };
// where a press is in its cycle at t: u (seconds into it) and wait (how long it hangs up, from the cycle's start)
const crushU = (o, t) => { const P = o.period; return { u: (((t + o.phase) % P) + P) % P, wait: P - CRUSH.drop - CRUSH.hold - CRUSH.rise }; };
// how high its spike points are over the floor at server time t (0: slammed down)
export function crusherY(o, t) {
    const { u, wait } = crushU(o, t);
    if (u < wait) return CRUSH.up;
    let v = u - wait;
    if (v < CRUSH.drop) { const f = v / CRUSH.drop; return CRUSH.up * (1 - f * f); }
    v -= CRUSH.drop;
    if (v < CRUSH.hold) return 0;
    const f = Math.min(1, (v - CRUSH.hold) / CRUSH.rise);
    return CRUSH.up * f * f * (3 - 2 * f);
}
// about to drop: shaking (0..1, how close)
export function crusherWarn(o, t) { const { u, wait } = crushU(o, t); return u < wait && u > wait - CRUSH.warn ? (u - (wait - CRUSH.warn)) / CRUSH.warn : 0; }
// does it get you: inside its band (a little slack for your body), its points lower than the top of your head (feet y studs over its
// floor, about 5.6 studs tall)
export const crusherHits = (o, x, z, y, t) => Math.abs(z - o.z) < CRUSH.d / 2 + 0.5 && crusherY(o, t) < y + 5.6;
// a giant on his round: Dr. Mutagen walking round and round his room, an oval ax across and az along round (0, o.z), once every
// o.period seconds (o.dir: which way round). r: how close to his middle he has you (his boots and his coat); tall: too tall to jump;
// s: how many times the chaser's size he's drawn
export const GIANT = { r: 4.8, tall: 15, s: 2 };
// where he is at server time t: { x, z, ry (his facing, the monster's own: 0 north) }
export function giantAt(o, t, out) {
    const a = o.phase + o.dir * 6.283185307 * (((t % o.period) + o.period) % o.period) / o.period, q = out || {};
    q.x = Math.sin(a) * o.ax; q.z = o.z + Math.cos(a) * o.az;
    q.ry = Math.atan2(-Math.cos(a) * o.ax * o.dir, Math.sin(a) * o.az * o.dir);
    return q;
}
const gq = { x: 0, z: 0, ry: 0 };
// does he have you (feet y studs over the floor)?
export function giantHits(o, x, z, y, t) { if (y > GIANT.tall || Math.abs(z - o.z) > o.az + GIANT.r + 0.5) return false; giantAt(o, t, gq); return (x - gq.x) ** 2 + (z - gq.z) ** 2 < GIANT.r * GIANT.r; }
// would he get someone running straight on up the stage from (x, z) at v studs/s, setting off now (t)? (all the way through his
// round, a little slack)
export function giantBlocks(o, x, z, v, t) {
    const far = o.z - o.az - GIANT.r - 1, T = (z - far) / Math.max(1, v), R2 = (GIANT.r + 1.4) ** 2;
    for (let u = 0; u <= T; u += 0.05) { giantAt(o, t + u, gq); if ((x - gq.x) ** 2 + (z - v * u - gq.z) ** 2 < R2) return true; }
    return false;
}
// a rolling cannonball: its radius; the z of lane i's ball at t (it rolls from the stage's far end towards its gate, again and again)
export const BALL = { r: 5.4 };
export function ballZ(o, i, t) { const L = o.z1 - o.z0 + 24, s = ((t * o.v + o.ph[i]) % L + L) % L; return o.z0 - 12 + s; }
// a falling boulder: its radius, how long its shadow grows before it lands, how long it falls, how far from where it lands it hits
export const GUM = { r: 2.5, warn: 1.15, fall: 0.42, hit: 3.6 };
// the gumballs of a drop zone falling or just landed at t: [{ x, z, t0 (when its shadow appeared), c (colour index) }]
const gumHash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 0x7f4a7c15, 2246822519); h ^= h >>> 15; h = Math.imul(h, 2654435769); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export function gumballsAt(o, t, out) {
    out = out || [];
    out.length = 0;
    const life = GUM.warn + GUM.fall + 0.7, s1 = Math.floor(t / o.dt), s0 = Math.floor((t - life) / o.dt);
    for (let s = s0; s <= s1; s++) {
        const t0 = s * o.dt;
        if (t0 > t || t - t0 > life) continue;
        const u = gumHash(o.seed, s), v = gumHash(o.seed + 17, s);
        out.push({ x: o.x0 + u * (o.x1 - o.x0), z: o.z0 + v * (o.z1 - o.z0), t0, c: s & 7, s });
    }
    return out;
}
// Dr. Mutagen: how long after you come through the door it bursts out, how close behind you it has to get to have you, its
// length (for the art). chaserDist: how far up the stage (from the door) its jaws are t seconds after you came through
// gap: how close behind you it keeps while you run (its jaws, studs); press: how fast it closes in while you're stalling (studs/s);
// sprint: how much faster than the stage's pace it runs to catch up when it's fallen back
// pace: its own speed against the stage's (o.v1); far: further back than this and it sprints to close in (catchUp at most);
// lunge: every so often it throws itself forward for a moment. reach: this close and it has you
export const CHASER = { delay: 0.4, reach: 5.5, len: 20, gap: 8.5, press: 6, sprint: 1.75, keep: 1.35, pace: 0.985, far: 10, catchUp: 2, lunge: { every: 3.6, dur: 0.7, k: 1.3 } };
// its speed: gap studs behind you, el seconds since it burst out
export function chaserSpeed(o, gap, el) {
    const u = el - CHASER.delay, L = CHASER.lunge;
    let v = o.v1 * CHASER.pace;
    if (gap > CHASER.far) v *= Math.min(CHASER.catchUp, 1 + (gap - CHASER.far) * 0.065);
    const lunging = u > 1.6 && (u % L.every) > L.every - L.dur && gap < CHASER.far + 8;
    return lunging ? v * L.k : v;
}
// is it lunging at el (its roar, the shake)?
export const chaserLunge = (el) => { const u = el - CHASER.delay, L = CHASER.lunge; return u > 1.6 && (u % L.every) > L.every - L.dur; };
export function chaserDist(o, t) {
    const u = Math.max(0, t - CHASER.delay), tu = Math.min(u, (o.v1 - o.v0) / o.acc);
    // speeding up from v0 to v1 (acc a second), then steady
    return o.v0 * tu + 0.5 * o.acc * tu * tu + o.v1 * Math.max(0, u - tu) - CHASER.len * 0.4;
}
// the vanishing keys: a row (its index) is there at server time t unless the wave is going through it: on for o.on of every
// o.period seconds, each row o.dt later than the one after it (so the gap runs down the path towards you)
export const BLINK = { s: 4, warn: 0.32 };
export const blinkPhase = (o, row, t) => { const u = (t + row * o.dt) % o.period; return u < 0 ? u + o.period : u; };
export const blinkOn = (o, row, t) => blinkPhase(o, row, t) < o.on;
// (about to go: shaking, fading)
export const blinkWarn = (o, row, t) => { const u = blinkPhase(o, row, t); return u < o.on && u > o.on - BLINK.warn; };
// a keycap wall: its thickness and height (too high to jump: DASH through)
export const JWALL = { d: 2.6, h: 11 };
// a spring spacebar: its size, its top, how hard it throws you up
export const TRAMP = { w: 7, top: 1.2, bounce: 54 };
// a crumbling key tile: its size; how long it shakes before it drops, how long until it's back
export const TILE = { s: 4, shake: 0.34, back: 4.5 };

// ----- the Maw: a giant mouth right across the way, d studs deep (a short tunnel of gums and keycap teeth). Each cycle it hangs wide
// open, quivers (warn), snaps shut (snap), stays shut (hold) and opens again (open). Openness 1: wide open; under bite: its teeth
// meet you wherever you are inside it (a jump doesn't save you: the jaws fill the tunnel) -----
export const MAW = { d: 16, snap: 0.17, hold: 0.32, open: 0.5, warn: 0.55, bite: 0.42, h: 15 };
const mawU = (o, t) => { const P = o.period; return (((t + o.phase) % P) + P) % P; };
// how open it is at server time t (0 shut .. 1 wide open)
export function mawOpen(o, t) {
    const u = mawU(o, t), wait = o.period - MAW.snap - MAW.hold - MAW.open;
    if (u < wait) return 1;
    let v = u - wait;
    if (v < MAW.snap) { const f = v / MAW.snap; return 1 - f * f; }
    v -= MAW.snap;
    if (v < MAW.hold) return 0;
    const f = Math.min(1, (v - MAW.hold) / MAW.open);
    return f * f * (3 - 2 * f);
}
// about to snap: quivering (0..1, how close)
export function mawWarn(o, t) { const u = mawU(o, t), wait = o.period - MAW.snap - MAW.hold - MAW.open; return u < wait && u > wait - MAW.warn ? (u - (wait - MAW.warn)) / MAW.warn : 0; }
// does it get you (inside its tunnel, a little slack for your body, while its teeth are closer than bite)
export const mawHits = (o, x, z, y, t) => Math.abs(z - o.z) < MAW.d / 2 + 0.5 && y < MAW.h && mawOpen(o, t) < MAW.bite;
// would someone running in at v studs/s from z, setting off now (t), be inside it while it bites? (the bots' patience)
export function mawBlocks(o, z, v, t) {
    const t1 = t + Math.max(0, z - (o.z + MAW.d / 2 + 0.7)) / Math.max(1, v) - 0.05, t2 = t1 + (MAW.d + 1.6) / Math.max(1, v) + 0.12;
    for (let tt = t1; tt <= t2; tt += 0.04) if (mawOpen(o, tt) < MAW.bite + 0.12) return true;
    return false;
}

// ----- the Lava Gate: an iron portcullis right across the way, t studs thick. It's shut most of the time; every period it lifts
// (rise), stays up (up), and slams down (drop). Its sign counts the seconds to the next opening. While it's down it's a wall (the
// client stops you at its face: gateBlocks); under it as it slams and you're crushed -----
export const GATE = { t: 2.6, rise: 0.75, drop: 0.3, h: 17 };
const gateU = (o, t) => { const P = o.period; return (((t + o.phase) % P) + P) % P; };
// how far up it is at server time t (0 down .. 1 all the way up)
export function gateLift(o, t) {
    const u = gateU(o, t);
    if (u < GATE.rise) { const f = u / GATE.rise; return f * f * (3 - 2 * f); }
    if (u < GATE.rise + o.up) return 1;
    const v = u - GATE.rise - o.up;
    if (v < GATE.drop) { const f = v / GATE.drop; return 1 - f * f; }
    return 0;
}
// is it a wall now (too low to get under)?
export const gateBlocks = (o, t) => gateLift(o, t) < 0.45;
// seconds until it starts to lift again (0 while it's lifting or up)
export function gateWait(o, t) { const u = gateU(o, t); return u < GATE.rise + o.up ? 0 : o.period - u; }
// seconds it stays up from now (0 when it's down or dropping)
export function gateLeft(o, t) { const u = gateU(o, t); return u < GATE.rise + o.up ? GATE.rise + o.up - u : 0; }
// under it while it's dropping (or down: you can only be there if it came down on you)
export const gateHits = (o, x, z, y, t) => Math.abs(z - o.z) < GATE.t / 2 + 0.9 && gateLift(o, t) < 0.4;
// would someone running in at v from z, setting off now, be under it when it's low? (the bots' patience)
export function gateHolds(o, z, v, t) {
    const t1 = t + Math.max(0, z - (o.z + GATE.t / 2 + 1)) / Math.max(1, v) - 0.05, t2 = t1 + (GATE.t + 2.4) / Math.max(1, v) + 0.35;
    for (let tt = t1; tt <= t2; tt += 0.05) if (gateLift(o, tt) < 0.6) return true;
    return false;
}

// ----- the Vanishing Bridge: a bridge of keys right across a lava lake that comes and goes: it rises out of the lava (rise), stands
// (up), shudders and flashes red for the last warn seconds, and drops; the sign on the far side counts down -----
export const VBRIDGE = { rise: 0.35, warn: 1.2, s: 4 };
const vbU = (o, t) => (((t + o.phase) % o.period) + o.period) % o.period;
export const vbridgeOn = (o, t) => vbU(o, t) < o.up;
export const vbridgeLeft = (o, t) => { const u = vbU(o, t); return u < o.up ? o.up - u : 0; };
export const vbridgeWait = (o, t) => { const u = vbU(o, t); return u < o.up ? 0 : o.period - u; };
export const vbridgeWarn = (o, t) => { const u = vbU(o, t); return u < o.up && u > o.up - VBRIDGE.warn ? (u - (o.up - VBRIDGE.warn)) / VBRIDGE.warn : 0; };
// 0..1: how far it has risen out of the lava
export const vbridgeForm = (o, t) => { const u = vbU(o, t); return u < o.up ? Math.min(1, u / VBRIDGE.rise) : 0; };
export function onVBridge(o, x, z) { for (const q of o.tiles) if (Math.abs(z - q.z) < q.sz / 2 + 0.35 && Math.abs(x - q.x) < q.sx / 2 + 0.35) return true; return false; }
// would a runner at v studs/s setting off from z now reach the far bank before it drops?
export const vbridgeMakes = (o, z, v, t) => vbridgeOn(o, t) && vbridgeLeft(o, t) > Math.max(0, z - o.z0) / Math.max(1, v) + 0.4;

// ----- the Grin Bridge: Grinballs rolling ACROSS the way along a row at z, one after another: each comes out of the wall on one
// side, rolls right across in roll seconds (fraction of the period), and drops into the lava on the other side; then the next -----
export const CROSS = { r: 4.4, frac: 0.55, over: 7 };
// where row o's ball is across the way at server time t (null: none on the bridge this moment); hw: the room's half width
export function crossX(o, t, hw) {
    const P = o.period, u = (((t + o.phase) % P) + P) % P, roll = P * CROSS.frac;
    if (u > roll) return null;
    const span = (hw + CROSS.over) * 2;
    return o.dir * (-(hw + CROSS.over) + span * (u / roll));
}
// does it bowl you over (within its radius, lower than its top)?
export function crossHits(o, x, z, y, t, hw) {
    if (Math.abs(z - o.z) > CROSS.r + 1.2 || y > CROSS.r * 2 - 0.6) return false;
    const bx = crossX(o, t, hw);
    return bx !== null && (x - bx) ** 2 + (z - o.z) ** 2 < (CROSS.r + 0.85) ** 2;
}
// would someone at x running in at v from z be in its row while it rolls through x? (the bots' patience)
export function crossBlocks(o, x, z, v, t, hw) {
    const t1 = t + Math.max(0, z - (o.z + CROSS.r + 1.6)) / Math.max(1, v) - 0.05, t2 = t1 + (CROSS.r * 2 + 3.2) / Math.max(1, v) + 0.12;
    for (let tt = t1; tt <= t2; tt += 0.04) { const bx = crossX(o, tt, hw); if (bx !== null && Math.abs(bx - x) < CROSS.r + 2.6) return true; }
    return false;
}

// ----- the Lava Flood: every period the lava wells up over the keys between z0 and z1 (rise), stays up (hold) and sinks back (fall);
// warn seconds before, it bubbles and glows. h: how high it comes over the floor; the key pillars stand higher (FLOOD.pillar) -----
export const FLOOD = { h: 1.5, rise: 0.8, hold: 1.7, fall: 0.9, warn: 1.3, pillar: 2.4 };
const floodU = (o, t) => { const P = o.period; return (((t + o.phase) % P) + P) % P; };
// how high the lava is over the floor at server time t (0 .. h)
export function floodLevel(o, t) {
    const u = floodU(o, t), dry = o.period - FLOOD.rise - FLOOD.hold - FLOOD.fall;
    if (u < dry) return 0;
    let v = u - dry;
    if (v < FLOOD.rise) return FLOOD.h * (v / FLOOD.rise);
    v -= FLOOD.rise;
    if (v < FLOOD.hold) return FLOOD.h;
    return FLOOD.h * Math.max(0, 1 - (v - FLOOD.hold) / FLOOD.fall);
}
// bubbling before it rises (0..1, how close)
export function floodWarn(o, t) { const u = floodU(o, t), dry = o.period - FLOOD.rise - FLOOD.hold - FLOOD.fall; return u < dry && u > dry - FLOOD.warn ? (u - (dry - FLOOD.warn)) / FLOOD.warn : 0; }
// seconds of dry floor left from now (0 while it's up)
export function floodDry(o, t) { const u = floodU(o, t), dry = o.period - FLOOD.rise - FLOOD.hold - FLOOD.fall; return u < dry ? dry - u : 0; }
// caught in it: feet (y over the floor) under its surface while it's deep enough to burn
export const floodHits = (o, x, z, y, t) => z < o.z1 && z > o.z0 && floodLevel(o, t) > 0.55 && y < floodLevel(o, t) - 0.2;

// ----- building a stage of a kind: what's in the way, the rift lakes, the platforms (golden keys: none any more) -----
// g: { w, k, a (the zone's south end: the gate you came in by), b (its north end: the stage's end gate), v (the stage's pace: the
// top walk speed at its Recommended Level), hw (half its width), r (its random numbers), d (0..1: how far into the world) };
// returns { list, lakes, plats, candies (always empty), icy }
export function buildStage(type, g) {
    const out = { list: [], lakes: [], plats: [], candies: [], icy: [] };
    const B = BUILD[type] || BUILD.field;
    B(g, out, g.a, g.b);
    return out;
}
// a jump at this pace, from the ground: how far it carries (a full jump is in the air about 0.79 s)
export const jumpDist = (v) => v * 0.79;
// the gap (edge to edge) between two floating keys at a stage's pace, the speed gate of the Test Track: at the Recommended Level a
// jump from a few studs short of the edge makes it; at four fifths of its walk speed only a jump from the very edge does (the
// body's width and a moment's coyote time count for you); slower than that, without a well-timed DASH, you fall short
// a gap to jump: about 0.68 s of running at the stage's pace (a walking jump at the Recommended Level clears it with ~10% to spare)
export const islandGap = (v) => Math.max(7, Math.min(64, v * 0.68));
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
// a lake right across the way between z0 and z1 (the rift: falling in is the end of this life)
const lake = (out, g, z0, z1) => { const o = { x0: -g.hw - 1, x1: g.hw + 1, z0, z1 }; out.lakes.push(o); return o; };
// a rift right across the way to jump (a pool): as deep as a gap between islands, times k
const jumpPit = (out, g, zc, k) => { const dd = islandGap(g.v) * (k || 1); out.list.push({ kind: 'pool', z0: zc - dd / 2, z1: zc + dd / 2, x0: -g.hw - 1, x1: g.hw + 1 }); return dd; };
// a walkway of keycaps (stone platforms, each tile long, edge to edge) from z1 down to z0, its middle following path(z) -> x
function walkway(out, z0, z1, w, top, path) {
    const n = Math.max(1, Math.round((z1 - z0) / 4)), sz = (z1 - z0) / n;
    for (let i = 0; i < n; i++) { const z = z1 - sz * (i + 0.5); out.plats.push({ kind: 'stone', x: +path(z).toFixed(2), z: +z.toFixed(2), sx: w, sz: +(sz + 0.02).toFixed(2), top }); }
}

const BUILD = {
    // a field of keys: pillars to weave round, a low wall to hop, boosts; after the first stage, rifts (sized to the pace) as well
    field(g, out, a, b) {
        const { r, v, k, hw, d } = g, L = a - b;
        const pillars = (z, m) => { const pz = []; for (let j = 0; j < m; j++) pz.push({ x: +(-hw + 4 + ((j + 0.5) / m) * (hw * 2 - 8) + (r() - 0.5) * 3).toFixed(2), z: +(z + (r() - 0.5) * 6).toFixed(2), s: 3.4 }); out.list.push({ kind: 'pillars', z, list: pz }); };
        const boost = (z) => out.list.push({ kind: 'boost', z, x: +((r() - 0.5) * (hw * 2 - 12)).toFixed(2), hw: 5, hd: 4 });
        if (k === 0) {
            // the very first: nothing that can end you. Run, weave, hop
            boost(a - L * 0.18); pillars(a - L * 0.4, 3);
            out.list.push({ kind: 'hurdle', z: a - L * 0.62, h: 1.6, d: 1.4 });
            pillars(a - L * 0.78, 2); boost(a - L * 0.9);
            return;
        }
        const n = cl(Math.min(5 + Math.floor(d * 4), Math.floor(L / (jumpDist(v) + 13))), 4, 9), span = L / n;
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.5) + (r() - 0.5) * span * 0.2, kind = i % 3;
            if (kind === 0) jumpPit(out, g, z, 0.86);
            else if (kind === 1) {
                // a rift on one side (go round it, or over it), pillars on the other
                const side = r() < 0.5 ? -1 : 1, dd = cl(span * 0.55, 8, 30), x0 = side < 0 ? -hw - 1 : -hw * 0.25, x1 = side < 0 ? hw * 0.25 : hw + 1;
                out.list.push({ kind: 'pool', z0: z - dd / 2, z1: z + dd / 2, x0, x1 });
                out.list.push({ kind: 'pillars', z, list: [{ x: +(-side * (hw - 5)).toFixed(2), z: +z.toFixed(2), s: 3.4 }] });
            } else if (r() < 0.5) boost(z); else pillars(z, 3);
        }
    },
    // rifts right across the way, key bridges over them (wide and three early on, narrower and two later); further in, a laser gate
    // and a second rift with no bridge: one keycap island in it, a jump either side (the stage's speed gate)
    moat(g, out, a, b) {
        const { r, v, d, hw } = g, L = a - b, nm = d < 0.4 ? 1 : 2, ml = cl(12 + v * 0.3, 14, 34);
        const nb = d < 0.2 ? 3 : 2, bw = cl(5.0 - d * 2.4, 3.0, 5.0);
        for (let j = 0; j < nm; j++) {
            const zc = a - L * (nm === 1 ? 0.5 : j ? 0.76 : 0.26);
            if (j === 1) {
                const gp = islandGap(v), dz = 8, o = lake(out, g, zc - gp - dz / 2, zc + gp + dz / 2);
                out.plats.push({ kind: 'stone', x: +((r() - 0.5) * 10).toFixed(2), z: +zc.toFixed(2), sx: 9, sz: dz, top: 1 });
                void o;
                continue;
            }
            const o = lake(out, g, zc - ml / 2, zc + ml / 2);
            const xs = nb === 3 ? [-hw + 4 + r() * 2, (r() - 0.5) * 4, hw - 4 - r() * 2] : [-(5 + r() * 7), 5 + r() * 7];
            for (const x0 of xs) {
                // a bridge a little crooked: its middle wanders across a few studs from one bank to the other
                const lean = (r() - 0.5) * 6, xa = cl(x0, -hw + bw / 2 + 1, hw - bw / 2 - 1);
                walkway(out, o.z0 - 0.6, o.z1 + 0.6, bw, 1, (z) => cl(xa + lean * ((o.z1 - z) / ml - 0.5), -hw + bw / 2 + 0.5, hw - bw / 2 - 0.5));
            }
        }
        if (nm === 2) out.list.push({ kind: 'crusher', z: +(a - L * 0.5).toFixed(2), period: +(Math.max(2.4, 3.3 - d * 0.8) + r() * 0.5).toFixed(3), phase: +(r() * 9).toFixed(3) });
        else out.list.push({ kind: 'boost', z: a - L * 0.82, x: 0, hw: 5, hd: 4 });
    },
    // lasers turning round their pylons, right across the way: two at first, three later (the later ones two beams crossed)
    sweeper(g, out, a, b) {
        const { r, d, k } = g, room = SWEEP.r * 2 + 6, n = Math.max(1, Math.min(2 + Math.floor(d * 3.4), Math.floor((a - b) / room))), span = (a - b) / n;
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.5);
            out.list.push({ kind: 'sweeper', z, x: 0, period: Math.max(1.45, 2.6 - d * 1.2 - i * 0.15), dir: i % 2 ? -1 : 1, phase: r() * 6.283, bars: (k >= 7 && i > 0) || d > 0.65 ? 2 : 1 });
        }
    },
    // laser panels sliding across, one after another; further in, a rift to jump between two of them (sized to the pace)
    sliders(g, out, a, b) {
        const { r, d } = g, n = Math.max(g.nMin || 3, Math.min(g.nMax || 6, 3 + Math.floor(d * 4), Math.floor((a - b) / (0.9 * g.v + 14)))), span = (a - b) / n, pit = d >= 0.4 && n >= 3 && span > 1.62 * g.v + 8;
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.5);
            out.list.push({ kind: 'slider', z, period: Math.max(1.8, 3.0 - d * 1.1) + r() * 0.6, phase: r() * 6.283 });
            // a rift after a gate only with room for it all at the stage's pace: land after the gate, run up, jump the rift, land, take off for the next gate
            if (pit && i === n - 2) jumpPit(out, g, z - (0.45 * g.v + 4) - islandGap(g.v) / 2, 1);
        }
    },
    // the giant's room: Dr. Mutagen on his round (one at first; two, then three of him further in, each the other way round and
    // quicker), a boost between two rounds
    giant(g, out, a, b) {
        const { r, d, v, hw } = g, L = a - b, az = cl(6.5 + v * 0.05, 7, 11), n = cl(1 + Math.floor(d * 2.6), 1, Math.max(1, Math.floor(L / (az * 2 + GIANT.r * 2 + 0.6 * v + 14)))), span = L / n;
        // (his round takes him right up to both walls: no strip along them he never treads)
        const ax = +(hw - GIANT.r + 1.4).toFixed(2);
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.5);
            out.list.push({ kind: 'giant', z: +z.toFixed(2), ax, az: +az.toFixed(2), period: +(Math.max(3.0, 4.8 - d * 1.9) + r() * 0.4).toFixed(3), phase: +(r() * 6.283).toFixed(3), dir: i % 2 ? -1 : 1 });
            if (i > 0) out.list.push({ kind: 'boost', z: +(z + span / 2).toFixed(2), x: +((r() - 0.5) * (hw * 2 - 14)).toFixed(2), hw: 5, hd: 4 });
        }
    },
    // spike presses right across the way, one after another (room to stop and wait between two); further in, a pit to jump between two
    // of them (sized to the pace)
    crusher(g, out, a, b) {
        const { r, d, v } = g, n = Math.max(g.nMin || 2, Math.min(g.nMax || 6, 3 + Math.floor(d * 4), Math.floor((a - b) / (0.9 * v + 16)))), span = (a - b) / n;
        const pit = d >= 0.3 && n >= 3 && span > 1.62 * v + 12, period = Math.max(1.95, 2.7 - d * 0.8);
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.5);
            out.list.push({ kind: 'crusher', z: +z.toFixed(2), period: +(period + r() * 0.5).toFixed(3), phase: +(r() * 9).toFixed(3) });
            if (pit && i === n - 2) jumpPit(out, g, z - (CRUSH.d / 2 + 0.45 * v + 4) - islandGap(v) / 2, 1);
        }
    },
    // one narrow winding walkway of keycaps over the rift; further in, gaps in it (sized to the pace) and two rifts with a laser between
    bridge(g, out, a, b) {
        const { r, v, d, hw } = g, L = a - b, band = (SWEEP.r + 1.5) * 2 + 2, two = d >= 0.4 && L > band + 90;
        // (wide enough and gently enough curved to steer at the stage's pace: 7 studs early, 5 at the end, never more than ~15 studs/s sideways)
        const bw = cl(5.4 - d * 2, 3.8, 5.4), gap = islandGap(v) * (d >= 0.5 ? 0.94 : 0.84), lim = hw - bw / 2 - 1.5;
        const span = (z0, z1) => {
            const o = lake(out, g, z0, z1), A = r() * 6.283, B = r() * 6.283, amp = Math.min(lim, 2 + d * 4), wav = 0.025 + r() * 0.015;
            const path = (z) => cl(Math.sin(z * wav + A) * amp * 0.7 + Math.sin(z * wav * 2.3 + B) * amp * 0.3, -lim, lim);
            // the walkway in runs, a gap between (none early on): the first run starts on the near bank, the last ends on the far one
            const run = d < 0.2 ? 1e9 : cl(v * 1.3, 24, 84), end = o.z0 - 0.6;
            for (let z = o.z1 + 0.6; ;) {
                const z2 = z - run;
                // not room for another gap and a run after this one: this one goes on to the far bank
                if (z2 - gap - 10 < end) { walkway(out, end, z, bw, 1, path); break; }
                walkway(out, z2, z, bw, 1, path);
                z = z2 - gap;
            }
        };
        if (two) {
            const m = a - L * 0.5;
            span(m + band / 2, a);
            out.list.push({ kind: 'sweeper', z: m, x: 0, period: Math.max(2, 3.4 - d * 1.2), dir: r() < 0.5 ? -1 : 1, phase: r() * 6.283, bars: 1 });
            span(b, m - band / 2);
        } else span(b, a);
    },
    // giant floating keycaps over a rift: a path of them, each a gap (sized to the pace) on from the last
    stones(g, out, a, b) {
        const { r, v, d, hw } = g, gap = islandGap(v), depth = cl(6 + v * 0.04, 6.5, 10), o = lake(out, g, b + 1, a - 1);
        // (the first jump, off the bank, a little shorter; then a full gap each time)
        let edge = o.z1 - gap * 0.78, cx = 0, i = 0, far = o.z1;
        while (edge - depth > b + 1 + gap * 0.85) {
            const big = i % 4 === 3, w = big ? 9 : Math.max(4.8, 7.4 - d * 2.6) + r() * 1.2, dz = big ? Math.max(depth, 9) : depth;
            const dx = (r() - 0.5) * Math.min(12, gap * 0.6);
            cx = cl(cx + dx, -hw + w / 2 + 1, hw - w / 2 - 1);
            const z = edge - dz / 2;
            out.plats.push({ kind: 'stone', x: +cx.toFixed(2), z: +z.toFixed(2), sx: +w.toFixed(2), sz: dz, top: +(0.9 + r() * 1.1).toFixed(2) });
            far = edge - dz;
            // (sideways the next one can be a few studs off: the jump's along z, a little less for it)
            edge = far - gap * (0.92 + r() * 0.08) * Math.cos(Math.min(0.5, Math.abs(dx) / Math.max(1, gap)));
            i++;
        }
        // the far bank comes up a jump after the last one
        o.z0 = Math.max(b + 1, far - gap * 0.92);
    },
    // spring spacebars over a rift: each one throws you on to the next
    bounce(g, out, a, b) {
        const { r, v, d, hw } = g, step = Math.max(16, Math.min(40, v * 0.86));
        lake(out, g, b + 1, a - 1);
        // the first one right at the shore: run onto it
        let z = a - 1 - TRAMP.w / 2, cx = (r() - 0.5) * 8;
        while (z - TRAMP.w / 2 > b + 2) {
            out.plats.push({ kind: 'tramp', x: cx, z, sx: TRAMP.w - d * 1.2, sz: TRAMP.w - d * 1.2, top: TRAMP.top });
            cx = Math.max(-hw + 6, Math.min(hw - 6, cx + (r() - 0.5) * 14));
            z -= step * (0.9 + r() * 0.2);
        }
    },
    // a bridge of keys over a rift, winding, two tiles wide (three early on)
    crumble(g, out, a, b) {
        const { r, d, hw } = g, S = TILE.s, wide = d < 0.15 ? 3 : 2, tiles = [], o = lake(out, g, b + 1, a - 1);
        let cx = 0;
        const path = [];
        // (after a step sideways the bridge runs straight for a while: time to see it and steer, at the stage's pace)
        const straight = Math.max(1, Math.ceil(g.v * 0.06));
        let px0 = null, since = straight;
        for (let z = a - S / 2 - 0.5, i = 0; z > b + 1 + S / 2; z -= S, i++) {
            if (i % 3 === 0) cx = Math.max(-hw + S * wide / 2 + 1, Math.min(hw - S * wide / 2 - 1, cx + (r() - 0.5) * 9));
            // (each row overlaps the one before by a whole key at least: never a step across a corner)
            let x0 = Math.round((cx - S * wide / 2) / S) * S + S / 2;
            if (px0 !== null) { x0 = since < straight ? px0 : Math.max(px0 - S * (wide - 1), Math.min(px0 + S * (wide - 1), x0)); if (x0 !== px0) since = 0; }
            since++;
            px0 = x0;
            path.push({ z, x: x0 + (wide - 1) * S / 2 });
            for (let j = 0; j < wide; j++) tiles.push({ x: x0 + j * S, z });
        }
        out.list.push({ kind: 'crumble', z: (a + b) / 2, tiles: tiles.filter((t) => Math.abs(t.x) < hw - 0.5), path });
        // the far shore comes right up to the bridge's last row (no rift between)
        if (path.length) o.z0 = Math.max(b + 1, path[path.length - 1].z - S / 2 + 0.5);
    },
    // the last stage: floating keys (the world's longest jumps), a laser sweep, the narrow bridge, two spike presses
    gauntlet(g, out, a, b) {
        // (the laser's strip between the islands and the bridge grows with the pace: room to land off the islands, time the beam, and run
        // up to the bridge, not one jump's length that drops you on the beam or over it into the rift)
        const L = a - b, band = Math.min(L * 0.3, SWEEP.r * 2 + 8 + 1.28 * g.v), z1 = a - L * 0.42, z2 = z1 - band, z3 = a - L * 0.86;
        BUILD.stones({ ...g, v: g.v * 0.97, d: Math.min(g.d, 0.55) }, out, a, z1);
        BUILD.sweeper({ ...g, k: 0, d: Math.min(g.d, 0.5) }, out, z1, z2);
        BUILD.bridge({ ...g, d: 0.15 }, out, z2, z3);
        BUILD.crusher({ ...g, d: 0, nMin: 2, nMax: 2 }, out, z3, b);
    },
    // Dr. Mutagen: a run of low walls, tanks and small slime pits (they cost you a moment), with him on your heels
    chase(g, out, a, b) {
        // (room between them for a jump at the pace, its landing and a run-up: never a wall's jump that comes down in the next pit)
        const { r, v, hw, d } = g, L = a - b, n = cl(Math.min(3 + Math.floor(d * 4), Math.floor(L / (jumpDist(v) * 1.35 + 14))), 2, 7), span = L / n;
        out.list.push({ kind: 'chaser', z: (a + b) / 2, z0: a + 16, z1: b - 6, v0: v * 0.8, v1: v * (0.96 + d * 0.02), acc: v * 0.06 });
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.6), kind = (i + (r() < 0.5 ? 0 : 1)) % 3;
            if (kind === 0) out.list.push({ kind: 'hurdle', z, h: 1.6, d: 1.4 });
            else if (kind === 1) { const m = 2 + (r() < 0.5 ? 1 : 0), pz = []; for (let j = 0; j < m; j++) pz.push({ x: +(-hw + 4 + ((j + 0.5) / m) * (hw * 2 - 8) + (r() - 0.5) * 3).toFixed(2), z: +(z + (r() - 0.5) * 4).toFixed(2), s: 3.4 }); out.list.push({ kind: 'pillars', z, list: pz }); }
            else if (i > 0) jumpPit(out, g, z, 0.6);
            else out.list.push({ kind: 'boost', z, x: 0, hw: 5, hd: 4 });
        }
    },
    // vanishing keys: a winding path (three keys across early, two later) over the goo; the wave's gap is sized to the pace
    // (a jump at the Recommended Level clears it as it comes at you) and the waves far enough apart to land between them
    blink(g, out, a, b) {
        const { r, v, d, hw } = g, S = BLINK.s, wide = d < 0.3 ? 3 : 2, o = lake(out, g, b + 1, a - 1);
        const gapLen = cl(v * 0.34, 9, 24), spacing = jumpDist(v) * 1.55 + gapLen, c = v * 0.46;
        const rows = [];
        let cx = 0;
        for (let z = a - S / 2 - 0.5, i = 0; z > b + 1 + S / 2; z -= S, i++) {
            if (i % 4 === 0) cx = cl(cx + (r() - 0.5) * 8, -hw + S * wide / 2 + 1, hw - S * wide / 2 - 1);
            rows.push({ z: +z.toFixed(2), x: +cx.toFixed(2), w: S * wide });
        }
        out.list.push({ kind: 'blink', z: (a + b) / 2, rows, dt: +(S / c).toFixed(3), period: +(spacing / c).toFixed(3), on: +((spacing - gapLen) / c).toFixed(3) });
        if (rows.length) o.z0 = Math.max(b + 1, rows[rows.length - 1].z - S / 2 + 0.5);
    },
    // ----- steel balls and falling crates; then the old kinds (in no world's order now) -----
    boulders(g, out, a, b) {
        const { r, d } = g, one = d < 0.05 ? [-10.5, 10.5] : [-13.2, 0, 13.2], z1 = a - 6, z0 = b + 4, L = z1 - z0 + 24;
        const two = d >= 0.62 && one.length === 3, lanes = two ? one.concat(one) : one, o0 = r() * L;
        // (lane order round the cycle shuffled once; every boulder a whole share of the cycle from the next)
        const order = [0, 1, 2].sort(() => r() - 0.5), ph = lanes.map((_, i) => o0 + ((two ? order[i % 3] + (i >= 3 ? 3 : 0) : (one.length === 3 ? order[i] : i) + 0.25) / lanes.length) * L);
        out.list.push({ kind: 'boulders', z: (z0 + z1) / 2, z0, z1, lanes, v: 15 + d * 14, ph });
    },
    gumballs(g, out, a, b) {
        const { d, hw, w, k } = g;
        out.list.push({ kind: 'gumballs', z: (a + b) / 2, z0: b + 3, z1: a - 3, x0: -hw + 2.5, x1: hw - 2.5, dt: Math.max(0.11, 0.21 - d * 0.1), seed: w * 1009 + k * 71 + 5 });
    },
    walls(g, out, a, b) {
        const { d } = g, n = Math.max(2, Math.min(6, 3 + Math.floor(d * 3))), span = (a - b) / n;
        for (let i = 0; i < n; i++) out.list.push({ kind: 'jwall', z: a - span * (i + 0.5), i });
    },
    ice(g, out, a, b) { out.icy.push({ x0: -g.hw - 1, x1: g.hw + 1, z0: b, z1: a + 4 }); BUILD.field(g, out, a, b); },
    axes(g, out, a, b) {
        const { r, d } = g, n = Math.max(3, Math.min(6, 3 + Math.floor(d * 4))), span = (a - b) / n;
        for (let i = 0; i < n; i++) out.list.push({ kind: 'blade', z: a - span * (i + 0.5), period: Math.max(1.9, 2.8 - d * 0.7) + r() * 0.6, phase: r() * 6.283 });
    },
    // walls right across the way, too high to jump, each with one gap: never on the same side as the last one's (you zig-zag), the
    // gaps narrower further in; room between two walls to turn at the stage's pace; later, a low barrier to hop between two of them
    maze(g, out, a, b) {
        const { r, d, hw, v } = g, room = Math.max(14, v * 0.48 + 7), n = cl(Math.min(5 + Math.floor(d * 5), Math.floor((a - b) / room)), 4, 10), span = (a - b) / n;
        let side = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < n; i++) {
            const gw = cl(7.4 - d * 2.6, 4.8, 7.4), off = side * (hw - gw / 2 - 1.5 - r() * Math.max(0, hw * 0.55 - gw / 2));
            out.list.push({ kind: 'slit', z: +(a - span * (i + 0.5)).toFixed(2), gx: +off.toFixed(2), gw: +gw.toFixed(2), h: 9, d: 2 });
            if (d >= 0.4 && i > 0 && i % 2 === 0 && span > 30) out.list.push({ kind: 'hurdle', z: +(a - span * i).toFixed(2), h: 1.6, d: 1.4 });
            side = -side;
        }
    },
    // the Maw: one mouth at first, two then three further in, each with room before it to stop and wait (out of its reach) and a
    // boost between two of them
    maw(g, out, a, b) {
        const { r, d, v } = g, L = a - b, room = MAW.d + 0.9 * v + 22, n = cl(Math.min(1 + Math.floor(d * 3), Math.floor(L / room)), 1, 3), span = L / n;
        for (let i = 0; i < n; i++) {
            const z = a - span * (i + 0.5);
            out.list.push({ kind: 'maw', z: +z.toFixed(2), period: +(Math.max(2.15, 3.0 - d * 0.9) + r() * 0.5).toFixed(3), phase: +(r() * 9).toFixed(3) });
            if (i > 0) out.list.push({ kind: 'boost', z: +(z + span / 2).toFixed(2), x: +((r() - 0.5) * (g.hw * 2 - 14)).toFixed(2), hw: 5, hd: 4 });
        }
    },
    // the Lava Gate: lava from just inside the door to the dock, crossed by key bridges (two early on, one later); the dock (solid
    // keys) and the gate a third of the way from the far end; past it keys again to the door (further in: a second lake with one
    // stepping key in it)
    lavagate(g, out, a, b) {
        const { r, v, d, hw } = g, L = a - b, gz = +(b + L * 0.32).toFixed(2), dock = 14;
        const o = lake(out, g, gz + GATE.t / 2 + dock, a - 6), ml = o.z1 - o.z0;
        const nb = d < 0.3 ? 2 : 1, bw = cl(6.4 - d * 2.4, 4.4, 6.4);
        const xs = nb === 2 ? [-(5 + r() * 6), 5 + r() * 6] : [(r() - 0.5) * 10];
        for (const x0 of xs) {
            const lean = (r() - 0.5) * 8, xa = cl(x0, -hw + bw / 2 + 1, hw - bw / 2 - 1);
            walkway(out, o.z0 - 0.6, o.z1 + 0.6, bw, 1, (z) => cl(xa + lean * ((o.z1 - z) / ml - 0.5), -hw + bw / 2 + 0.5, hw - bw / 2 - 0.5));
        }
        // shut most of the time: open long enough to get through from the dock, back soon enough that the wait isn't dull
        out.list.push({ kind: 'lavagate', z: gz, period: +(6.5 + r() * 2.5 - d * 1.2).toFixed(3), up: +Math.max(2, 3.1 - d * 0.9).toFixed(3), phase: +(r() * 9).toFixed(3) });
        if (d >= 0.45 && gz - b > islandGap(v) * 2 + 26) {
            const zc = gz - GATE.t / 2 - 8 - islandGap(v) - 4;
            lake(out, g, zc - islandGap(v) - 4, zc + islandGap(v) + 4);
            out.plats.push({ kind: 'stone', x: +((r() - 0.5) * 10).toFixed(2), z: +zc.toFixed(2), sx: 9, sz: 8, top: 1 });
        }
    },
    // the Vanishing Bridge: lava from just past the door to a bank short of the far door; one winding bridge of keys over it,
    // standing long enough to cross at the stage's pace (not much more further in), gone for a few seconds between
    vbridge(g, out, a, b) {
        const { r, v, d, hw } = g, z1 = a - 12, z0 = b + 18, o = lake(out, g, z0, z1);
        const bw = cl(9 - d * 3.4, 5.2, 9), lim = hw - bw / 2 - 1.5, A = r() * 6.283, amp = Math.min(lim, 1 + d * 5), n = Math.max(2, Math.round((z1 - z0 + 1.2) / VBRIDGE.s)), sz = (z1 - z0 + 1.2) / n;
        const tiles = [];
        for (let i = 0; i < n; i++) { const z = z1 + 0.6 - sz * (i + 0.5); tiles.push({ x: +cl(Math.sin(z * 0.027 + A) * amp, -lim, lim).toFixed(2), z: +z.toFixed(2), sx: +bw.toFixed(2), sz: +(sz + 0.02).toFixed(2) }); }
        const cross = (z1 - z0) / v, up = +Math.max(3.4, cross * (1.75 - d * 0.4) + 0.8).toFixed(3), gone = cl(3.4 - d * 1.2, 1.8, 3.4);
        out.list.push({ kind: 'vbridge', z: (z0 + z1) / 2, z0: o.z0, z1: o.z1, tiles, up, period: +(up + gone).toFixed(3), phase: +(r() * 9).toFixed(3) });
    },
    // the Grin Bridge: a narrow walkway over the lava from door to door, Grinball rows rolling across it (one after another, never
    // two too close to stop between: room for a stop and a sprint at the stage's pace)
    crossballs(g, out, a, b) {
        const { r, v, d, hw } = g, L = a - b, o = lake(out, g, b + 1, a - 1);
        const bw = cl(6.2 - d * 2.2, 4.2, 6.2), lim = hw - bw / 2 - 2, A = r() * 6.283, amp = Math.min(lim, 2.5 + d * 5);
        walkway(out, o.z0 - 0.6, o.z1 + 0.6, bw, 1, (z) => cl(Math.sin(z * 0.03 + A) * amp, -lim, lim));
        const room = CROSS.r * 2 + v * 0.6 + 9, n = cl(Math.min(3 + Math.floor(d * 4), Math.floor((L - 24) / room)), 2, 7), span = (L - 24) / n;
        for (let i = 0; i < n; i++) {
            out.list.push({ kind: 'cross', z: +(a - 12 - span * (i + 0.5)).toFixed(2), period: +(Math.max(1.95, 3.0 - d * 1.1) + r() * 0.5).toFixed(3), phase: +(r() * 9).toFixed(3), dir: r() < 0.5 ? -1 : 1 });
        }
    },
    // Molten Run: Clackjaw's chase, but what comes after you is a wall of lava right across the way (a little slower to start: it
    // can't be dodged round)
    lavachase(g, out, a, b) {
        BUILD.chase(g, out, a, b);
        const c = out.list.find((o) => o.kind === 'chaser');
        if (c) { c.wall = 1; c.v0 = +(c.v0 * 0.94).toFixed(3); }
    },
    // the Lava Flood: the stage's floor floods now and then; key pillars to stand on in pairs along the way (close enough apart to
    // reach the next one in the dry spell at the stage's pace), low barriers between later on
    flood(g, out, a, b) {
        const { r, v, d, hw } = g, period = +(Math.max(5.9, 7.4 - d * 1.5) + r() * 0.7).toFixed(3);
        const dry = period - FLOOD.rise - FLOOD.hold - FLOOD.fall, step = cl(v * dry * 0.62, 22, 64);
        out.list.push({ kind: 'flood', z: (a + b) / 2, z0: b + 2, z1: a - 8, period, phase: +(r() * 9).toFixed(3) });
        let i = 0;
        for (let z = a - 14; z > b + 10; z -= step * (0.92 + r() * 0.12), i++) {
            const pair = d < 0.5 || i % 2 === 0, x1 = (r() - 0.5) * (hw - 8);
            const xs = pair ? [x1 - (hw * 0.45), x1 + (hw * 0.45)] : [x1];
            for (const x of xs) out.plats.push({ kind: 'stone', x: +cl(x, -hw + 5, hw - 5).toFixed(2), z: +z.toFixed(2), sx: 7.5, sz: 7.5, top: FLOOD.pillar });
            if (d >= 0.5 && i % 3 === 1) out.list.push({ kind: 'hurdle', z: +(z + step * 0.5).toFixed(2), h: 1.6, d: 1.4 });
        }
    },
    boss(g, out, a, b) { BUILD.gauntlet(g, out, a, b); },
};

// ----- tests on the stage's ground, shared -----
export function inRect(o, x, z) { return x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1; }
// standing on a vanishing-keys row that's there at server time t?
export function onBlink(o, x, z, t) {
    for (let i = 0; i < o.rows.length; i++) { const q = o.rows[i]; if (Math.abs(z - q.z) < BLINK.s / 2 + 0.3 && Math.abs(x - q.x) < q.w / 2 + 0.3) return blinkOn(o, i, t); }
    return false;
}
export const onPlat = (p, x, z, pad) => Math.abs(x - p.x) < p.sx / 2 + (pad || 0) && Math.abs(z - p.z) < p.sz / 2 + (pad || 0);
void rngFrom;
