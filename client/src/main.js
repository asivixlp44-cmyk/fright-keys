import { Client } from '@colyseus/sdk';
import { seeAt } from './seethrough.js';
import {
    T, V3, $, canvas, scene, camera, sun, renderer, updateSky, SUN_DIRECTION, GPU_NAME, setMood, setFogScale, updateEffects, floatText, setFloatCap, billboard, prompts, VIEW,
} from './engine.js';
import { S, actions, net, prof } from './state.js';
import { CU, setEpoch, rel } from './clock.js';
import { initAudio, resumeAudio, audioAway, audioDebug, startMusic, sfx, setVolume, audioSuspended, setMusicMode, setMusicIntensity, toggleMusic, toggleSound, playAsmr, prerenderMusic, allowLiveMusic, musicLite } from './audio.js';
import { buildAsmr, adoptAsmr } from './asmr.js';
import * as BX from './bloxity.js';
import { createAvatar, loadBase, packAvatar } from './avatar.js';
import { pad, pollGamepad, onGamepadConnection, rumble } from './gamepad.js';
import { padNav } from './padnav.js';
import * as FX from './fx.js';
import { render, updateFx, setQuality, getQuality, autoQualityAllowed, shadowDue, setResScale, getResScale, fxWarmGroup, fxShowAll, updateAmbient, setSpeedLines, confetti, screenConfetti, shieldFx } from './fx.js';
import { buildHub, onJellyBed } from './world.js';
import { buildClaimPads } from './claimpads.js';
import { jellyHit, pressBegin, pressAt, pressEnd, rideOn, FOOT, KEY_TOP, jellyU } from './keycaps.js';
import { buildArena } from './arenaview.js';
import { installIcons } from './icons.js';
import * as SH from './shadows.js';
import { chipBurst, chipsWarm, chipsTick } from './bits.js';
import { beginPals, endPals, palsWarm, Team } from './pals.js';
import { Char, pumpAvatars, avatarsPending } from './chars.js';
import { Track, pingSend, onPong, pingEvery } from './smooth.js';
import {
    toast, bigText, popup, notEnough, animateCounters, bump, updateHud, openPanel, openJaw, panelIs, refreshPanels, closeTop, anyPopup, codeResult, warmPanels,
    levelUp, measureHud, onSpun, askConfirm, flyWins, stepTick, queueState, matchHud, setScores, showCount, matchResults, questDone, dashFill, stageBar, hatchShow, reviveShow, reviveHide, reviveOpen, reviveCount, reviveBusy, walkTop,
    labHud, labBanner, battleResults, battleResultsHide, battleResultsOpen, escapedResults, runHud,
} from './ui.js';
// (namespaces: shared/ is being remade alongside, and a name missing for a moment mustn't stop the page loading)
import * as CF from '../../shared/config.js';
import * as WD from '../../shared/world.js';
import * as SG from '../../shared/stages.js';
import { newBody, stepBody } from '../../shared/physics.js';
import { ARENA, arenaPlan, arenaPhysics, laneX, caneAt, laneBoxAt, LANE_BOX, surgeAt, segStart, poolAt } from '../../shared/arena.js';
const { blackoutAt } = CF;
const {
    CFG, WORLDS, WALLS_N, POSTS, postOpen, JAWBREAKERS, TASKS, QUESTS, UPGRADES, upgradeCost, stepGain, strideOf, jumpPowerOf, stageName, xpNeed, dailyStatus, fmt, clamp, titleOf, rebirthMult, stageV,
    matchInfo, MATCH, SPOT_COL, SPOT_CSS, worldOpen, worldReb, postWant,
} = CF;
const upLevel = CF.upLevel || ((p, id) => (p.ups && p.ups[id]) || 0);
// the remake's: XP a step, your top walking speed (your Level's), how far to a rebirth, a stage's Recommended Level
const xpGain = CF.xpGain || ((p) => 20 * rebirthMult(p.rebirths) * (1 + 0.01 * (Math.max(1, p.lv | 0) - 1)));
const maxWalk = CF.maxWalk || ((p) => Math.min(CFG.vMax, CFG.walk + 2.2 * (Math.max(1, p.lv | 0) - 1)) * (1 + 0.04 * upLevel(p, 'feet')));
const rebirthPct = CF.rebirthPct || ((p) => Math.min(100, Math.floor(((p.lv | 0) || 1) / (10 + 5 * (p.rebirths || 0)) * 100)));
const recLevel = CF.recLevel || (() => 1);
const postXp = CF.postXp || (() => 1);
const { claimPad, W, wallZ, northEnd, endPortal, postSpot, postAt, BELT, jbSpot, upgradeShed, tongueBar, playGate, worldsPortal, stageAt, stagePlan, bladeAt, sliderAt, SLIDER, inPool, onIce, BLADE, checkpoint, STAGE_TYPES } = WD;
const { SWEEP, sweeperAngle, BALL, ballZ, GUM, gumballsAt, JWALL, TRAMP, TILE, onPlat } = SG;
// the Test Track climbs (its floor's height here), Dr. Mutagen, the vanishing keys
const floorY = WD.floorY || (() => 0);
const CHASER = SG.CHASER || { delay: 0.8, reach: 5.5, len: 20, gap: 9, press: 4.5, sprint: 1.7 };
const blinkOn = SG.blinkOn || (() => true), onBlink = SG.onBlink || (() => false), BLINK = SG.BLINK || { s: 4, warn: 0.32 };
// the spike presses: how high their spikes hang at server time t, whether they get you
const crusherY = SG.crusherY || (() => 99), crusherHits = SG.crusherHits || (() => false), CRUSH = SG.CRUSH || { d: 7, up: 15.5 };
const doorLimit = WD.doorLimit || (() => 1e9), ROOM = WD.ROOM || { h: 34, lobbyH: 50 };
const GIANT = SG.GIANT || { r: 4.8 }, giantHits = SG.giantHits || (() => false), giantBlocks = SG.giantBlocks || (() => false), giantAt = SG.giantAt || (() => ({ x: 0, z: 0, ry: 0 }));
// the Maw, the Lava Gate, the Grin Bridge's rows, the Lava Flood (shared/stages.js)
const { mawOpen, mawHits, mawBlocks, MAW, GATE, gateLift, gateBlocks, gateHits, gateHolds, CROSS, crossHits, crossBlocks, floodLevel, floodHits, floodWarn, floodDry } = SG;
const { vbridgeOn, vbridgeWarn, vbridgeLeft, vbridgeMakes, onVBridge } = SG;
// (each Vanishing Bridge: was it standing last frame; its warning said)
const vbPrev = new Map(), vbWarned = new Set();
// (each press's height last frame: a slam is the frame it reaches the floor; each Maw's openness, each gate's lift, likewise)
const crushPrev = new Map(), mawPrev = new Map(), gatePrev = new Map(), floodWarned = new Set();
// the floor's height under z where you are (0 in a race: its lanes are flat)
const flY = (z) => (A ? 0 : floorY(S.world || 0, z));

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
function storageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function storageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pause = () => new Promise((r) => setTimeout(r, 0));
const RND = Math.random;
// a dash and a boost together make you go at most this much faster
const BURST = 2.0;

// =====================================================================================
// The world you're in (its doors are always open: nothing holds you back but the fire, the steel balls and the goo)
// =====================================================================================
let view = null, A = null;
const lockBox = { z: -1e9 };
const gates = { open: WALLS_N };
const worldOpts = {
    // (a stage's SKIP STAGE pad: the same offer as the SKIP button's)
    skip: () => askSkip(),
    // (the x2 WINS trophy pad in the Foyer: the same offer as its card's)
    w2: () => askW2(),
    // (the old boot shop's booth, the UPGRADES booth now, calls shed; the FREE GIFT chest by the spawn; the REBIRTH booth)
    tongues: () => openPanel('work'),
    shed: () => openPanel('work'),
    gift: () => openPanel('gifts'),
    rebirth: () => openPanel('rebirth'),
    worlds: () => openPanel('worlds'),
    play: () => pressPlay(),
    jaw: (i) => openJaw(i),
    // (Mortis's ITEMS SHOP counter in the Foyer)
    shop: () => openPanel('items'),
    post: (i) => buyPost(i),
};
function buyPost(i) {
    const c = POSTS[i];
    if (!c.gems) return;
    askConfirm('🏃', c.name, 'Running on it gives x' + c.mult + ' Speed a step, for good.', c.gems + ' 💎', () => net.send('post', { i }));
}
function buildView(w) {
    if (view && view.w === w) return view;
    if (view) { view.dispose(); view = null; }
    if (pads) { pads.dispose(); pads = null; }
    worldOpts.low = getQuality() === 'low';
    view = buildHub(w, worldOpts);
    pads = buildClaimPads(w);
    P.hub = view.T.make(lockBox); if (!A) P.world = P.hub;
    setMood(WORLDS[w].mood, true);
    setFogScale(1);
    view.setProgress(S, postOpen);
    view.setBoards(boards);
    if (view.stageFx && view.stageFx.setCandies) view.stageFx.setCandies(S.candies && S.candies[w]);
    updateGates();
    return view;
}
function setProgress() { if (view) view.setProgress(S, postOpen); }
// every gate open, always (a world's drawing told once)
function updateGates() { if (view && view.setGates) view.setGates(WALLS_N); }
// a Lava Gate that's down in the stage you're in, still ahead of you: its south face (the hub's clamp keeps your body short of it);
// up, or already behind you: nothing (-1e9)
function gateLockZ(b) {
    if (A || b.z >= W.plaza.z0) return -1e9;
    const k = stageAt(b.z);
    if (k < 0 || k >= WALLS_N) return -1e9;
    const nowS = net.now() / 1000;
    for (const o of stagePlan(S.world || 0, k).list) if (o.kind === 'lavagate' && b.z > o.z + GATE.t / 2 - 0.5 && gateBlocks(o, nowS)) return o.z + GATE.t / 2 + 1.05;
    return -1e9;
}
// a world switch: behind the fade, built, drawn once with nothing culled (its shaders and textures on the
// graphics card before you see it)
async function drawHidden(group) {
    const culled = [];
    group.traverse((o) => { if ((o.isMesh || o.isPoints) && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    try { await Promise.race([renderer.compileAsync(scene, camera), sleep(1200)]); } catch (e) { /* compiles when drawn */ }
    render();
    for (const o of culled) o.frustumCulled = true;
}
async function switchWorld(w, x, z) {
    switching = true;
    holdFpsWatch(6);
    closeTop(); closeTop();
    await fadeOut();
    try { buildView(w); await drawHidden(view.group); } catch (e) { console.error('[world]', e); noteError('[world] ' + (e && e.message)); }
    for (const r of remotes.values()) r.char.setVisible(false);
    switching = false;
    teleport(x, 0, z, Math.PI);
    fadeIn();
    bigText(WORLDS[w].icon + ' ' + WORLDS[w].name.toUpperCase(), '#7af4ff');
}

// =====================================================================================
// You: the shared physics (shared/physics.js) on your screen, every frame
// =====================================================================================
const P = {
    b: newBody(W.spawn.x, 0, W.spawn.z), facing: Math.PI, moving: false, world: null, hub: null,
    jumpPress: -9, lastJump: -9, minVy: 0, auto: null, frozen: false, snaps: 0, groundY: 0, floatT: -9, sndT: -9, ride: 0, rideT: 0,
    portalAt: -9, gateAt: -9, endAt: -9, stunUntil: -9, boostUntil: -9, dashUntil: -9, dashReady: 0, holdDash: false, pilotDash: false,
    tread: -1, treadK: 0, treadAcc: 0, treadLast: -1, distAcc: 0, lastX: W.spawn.x, lastZ: W.spawn.z,
    padT: new Float64Array(WALLS_N).fill(-99), fellAt: -9, v: CFG.walk, stepK: 0,
    vx: 0, vy: 0, vz: 0,
    // dying: a moment's flash (dead), then a bubble at the spawn (nothing hurts you till shieldUntil); the stage you were last in (archFrom:
    // a step into the next one, past its gate's line, is that gate passed)
    dead: false, shieldUntil: -9, archFrom: -1,
};
// your Custom Speed (this device's: 0 is your top speed, whatever your Level makes it)
S.cs = Math.max(0, Math.round(+(storageGet('frk1_cs') || 0)) || 0);
const myTeam = new Team();
let me = null, localAvatarReq = 0;
function buildMe() {
    if (me) me.dispose();
    me = new Char({ name: S.name, lv: S.lv, tr: titleOf(S.cleared), labelW: 4.8 });
    if (me.setShoe) me.setShoe(S.shoe || 0);
    setupLocalAvatar();
}
async function setupLocalAvatar() {
    const req = ++localAvatarReq;
    const a = await createAvatar(BX.currentAvatar(), BX.getSkinTextureUrl());
    if (!a) return;
    if (req !== localAvatarReq || !me) { a.dispose(); return; }
    me.wear(a);
    if (me.setShoe) me.setShoe(S.shoe || 0);
}
function syncMyAvatar() {
    const av = BX.currentAvatar();
    if (me && me.blox && av) { me.blox.setProportions(av.proportions); me.blox.setEquipped(av, BX.getSkinTextureUrl()); }
    net.send('avatar', { av: packAvatar(av) });
}
function teleport(x, y, z, yaw) {
    const b = P.b;
    b.x = x; b.y = A ? y : Math.max(y || 0, flY(z)); b.z = z; b.vx = b.vy = b.vz = 0; b.onGround = true; b.pound = false;
    camSnap = true;
    P.tpN = (P.tpN || 0) + 1;
    P.tread = -1; P.treadK = 0; P.passed = -1; P.archFrom = stageAt(z);
    P.lastX = x; P.lastZ = z; P.distAcc = 0;
    if (me && me.trail) me.trail.reset();
    if (yaw !== undefined) { P.facing = yaw; cam.yaw = yaw + Math.PI; }
    sendMove(true);
}
const goTo = (to, k) => { if (A || P.dead) return; leaveRun(() => { if (!A && !P.dead) { flushSteps(); net.send('warp', { to, k }); } }); };
actions.respawn = () => goTo('spawn');
actions.go = goTo;

// =====================================================================================
// A step: on your screen straight away (its numbers, its sound), on its way to the server a few times a second
// =====================================================================================
const pending = [];
// what's on its way: steps, their Speed (xp: the server's old name for it) and their XP (lx)
const out = { n: 0, post: -1, xp: 0, lx: 0 };
let seq = 0, outAt = 0, lowQ = false;
const speedNow = () => (S.speed || 0) + (S.pendXp || 0);
const fmtNum = (v) => (v >= 1000 ? fmt(v) : String(Math.round(v * 10) / 10));
function panOf(x, z) {
    const dx = x - camera.position.x, dz = z - camera.position.z;
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    return clamp((dx * rx + dz * rz) / 40, -0.8, 0.8);
}
function flushSteps() {
    if (out.n) {
        pending.push({ s: ++seq, xp: out.xp, lx: out.lx, n: out.n });
        net.send('step', { n: out.n, post: out.post, s: seq });
        out.n = 0; out.xp = 0; out.lx = 0;
    }
    outAt = performance.now();
}
// a step: +1 Speed and +1 XP (and everything that multiplies them; a treadmill's belt x its own), a "+1" by your feet
function takeStep(post) {
    const t = clockT, b = P.b;
    if ((post !== out.post) && out.n) flushSteps();
    const k = post >= 0 ? POSTS[post].mult : 1, gain = stepGain(S, S.x2, S.world, S.sq) * k, xg = xpGain(S) * (post >= 0 ? postXp(post) : 1);
    out.n++; out.post = post; out.xp += gain; out.lx += xg;
    S.pendXp = (S.pendXp || 0) + gain; S.pendN = (S.pendN || 0) + 1; S.pendLx = (S.pendLx || 0) + xg;
    S.xp = Math.min((S.need || xpNeed(S.lv, S.rebirths)) - 0.01, (S.xp || 0) + xg);
    S.stepsShown = (S.stepsShown || 0) + 1;
    P.stepK = 1;
    stepTick();
    // (the numbers are one instanced glyph sheet, a single draw for them all: one every step, on Low too). Beside you, as the
    // camera sees you, left and right in turn, at chest height: clear of the big words over your head
    if (t - P.floatT > 0.06 && !window.__noFloat) {
        P.floatT = t; P.floatSide = -(P.floatSide || 1);
        const sd = P.floatSide * (2.2 + RND() * 1.6), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
        floatText('+' + fmtNum(gain), post >= 0 ? '#7dff6b' : '#ffffff', FX.tmpV.set(P.vx + rx * sd, P.vy + 3.6 + RND() * 1.8, P.vz + rz * sd), 3, false, 'speed');
    }
    if (out.n >= 12) flushSteps();
}
// DASH: a burst of speed (on a treadmill: hold it to sprint)
function dash() {
    const t = clockT;
    if (P.frozen) return;
    if (P.tread >= 0) { P.sprintAt = t; return; }
    if (t < P.dashReady || (A && A.phase !== 'play')) return;
    P.dashUntil = t + CFG.dashSecs; P.dashReady = t + CFG.dashCool;
    fovKick = Math.max(fovKick, 5);
    playAsmr('whoosh', 0.5, 1.1 + RND() * 0.1);
    rumble(0.3, 80);
    if (me) me.stretch(0.4);
    FX.ring(FX.tmpV.set(P.b.x, P.b.y + 0.4, P.b.z), 0x7af4ff, 7, 0.35);
}
actions.dash = dash;
const padReady = (k) => clockT - P.padT[k] >= CFG.padCool;

// ----- moving -----
// (the same objects every frame: read straight away, never kept)
const meSt = { x: 0, y: 0, z: 0, ry: 0, snapRy: true, air: false, moving: false, speed: 0, vy: 0, jump: false, airJump: false, pose: null, lick: 0, tilt: 0, sprint: false };
const remSt = { x: 0, y: 0, z: 0, ry: 0, air: false, moving: false, speed: 0, vy: 0, far: false, pose: null, lick: 0, sprint: false };
let teamRef = null, teamStr = '';
function updateMe(dt) {
    const t = clockT, b = P.b;
    let f = 0, r = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) r += 1;
    if (keys.KeyA || keys.ArrowLeft) r -= 1;
    f -= touchMove.y + pad.ly; r += touchMove.x + pad.lx;
    // the camera's stick: slow near the middle for aiming, quick at the edge
    if (pad.rx || pad.ry) {
        if (!anyPopup()) { cam.yaw -= pad.rx * Math.abs(pad.rx) * 3.2 * dt * camSens; cam.pitch = clamp(cam.pitch + pad.ry * Math.abs(pad.ry) * 2 * dt * camSens, -0.5, 1.3); }
    }
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    let mx = fx * f + rx * r, mz = fz * f + rz * r;
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    let hold = !!(keys.Space || touchJump || (pad.held.has('A') && !padNav.hud));
    let pressed = t - P.jumpPress < 0.15;
    // the QA autopilot drives instead
    P.pilotDash = false;
    if (P.auto) { const a = pilot(dt); mx = a.mx; mz = a.mz; hold = a.hold; pressed = a.jump; }
    // sent to a treadmill (the Treadmill button): a few steps onto its belt by yourself, unless you steer
    if (P.walkTo) {
        const dx = P.walkTo.x - b.x, dz = P.walkTo.z - b.z, d = Math.hypot(dx, dz);
        if (mx * mx + mz * mz > 0.01 || t > P.walkTo.until || d < 0.6 || postAt(b.x, b.z) >= 0) P.walkTo = null;
        else { mx = dx / d; mz = dz / d; }
    }
    const outRace = A && A.out;
    P.frozen = anyPopup() || switching || (A && A.phase === 'wait') || t < P.stunUntil || P.dead || outRace || (A && A.done);
    if (P.frozen) { mx = 0; mz = 0; pressed = false; hold = false; }
    P.moving = mx * mx + mz * mz > 0.01;
    if (P.moving) { b.lastMx = mx; b.lastMz = mz; }
    // steering or jumping steps off the treadmill
    if (P.tread >= 0 && (P.moving || pressed)) { P.tread = -1; P.treadAcc = 0; }
    // holding JUMP keeps jumping
    if (hold && b.onGround && !pressed && t - P.lastJump > 0.12) pressed = true;
    const dashing = t < P.dashUntil, boosted = t < P.boostUntil;
    // the stage you're in (its kind changes how you move): on ice you slide where you were going
    const kIce = !A && b.z < W.plaza.z0 ? stageAt(b.z) : -1, icy = kIce >= 0 && kIce < WALLS_N && b.onGround && onIce(S.world || 0, kIce, b.x, b.z);
    // (how fast you walk: your Custom Speed, under the top your Level gives; a dash and a boost on top, never past BURST of the top)
    const base = A ? MATCH.v * (A.power || 1) * (boosted ? MATCH.boostK : 1) : walkTop() * (boosted ? 1.45 : 1);
    P.v = Math.min(base * (dashing ? CFG.dashK : 1), (A ? MATCH.v * MATCH.boostK : maxWalk(S)) * BURST);
    if (kIce >= 0 && kIce < WALLS_N && stagePlan(S.world || 0, kIce).type === 'stones') P.v = Math.min(P.v, stageV(kIce) * 1.15 + 6);
    const inp = { mx, mz, jump: pressed, hold, power: jumpPowerOf(S), double: false, speed: P.v / CFG.walk, grip: icy ? 0.09 : 1 };
    if (!b.onGround) P.minVy = Math.min(P.minVy, b.vy);
    const px = b.x, pz = b.z;
    // your body moves in real time down to 10 frames a second (a slow frame is two steps): the frame clock stops at 20, and
    // below that a weak device would run in slow motion while the Wobblers, on the server's clock, don't
    const dtB = Math.max(dt, Math.min(0.1, frameDt));
    lockBox.z = gateLockZ(b);
    let ev = stepBody(b, inp, dtB > 0.05 ? dtB / 2 : dtB, P.world);
    if (dtB > 0.05) { const ev2 = stepBody(b, inp.jump ? { ...inp, jump: false } : inp, dtB / 2, P.world); if (!ev) ev = ev2; }
    if (!A && b.onGround && b.ground && b.ground.tramp) {
        b.vy = TRAMP.bounce; b.onGround = false; b.ground = null; b.rising = false;
        const kt = stageAt(b.z), pl = kt >= 0 && kt < WALLS_N ? stagePlan(S.world || 0, kt) : null;
        if (pl) {
            let next = null;
            for (const p of pl.plats) if (p.kind === 'tramp' && p.z < b.z - 4 && (!next || p.z > next.z)) next = p;
            const lake = pl.lakes[0], tx = next ? next.x : b.x * 0.5, tz = next ? next.z : (lake ? lake.z0 - 5 : b.z - 30), T2 = 2 * TRAMP.bounce / CFG.grav;
            b.vx = (tx - b.x) / T2; b.vz = (tz - b.z) / T2; b.dashT = T2 - 0.05;
        }
        if (me) me.stretch(1);
        jellyHit(b.x, b.z, 2.6);
        playAsmr('jump', 0.55, 0.7 + RND() * 0.1);
        fovKick = Math.max(fovKick, 3); shake = Math.max(shake, 0.15);
        if (!lowQ) FX.ring(FX.tmpV.set(b.x, b.y + KEY_TOP + 0.1, b.z), 0xffffff, 7, 0.35);
    }
    if (ev === 1 || ev === 2) {
        // that press is used up: one press, one jump
        P.jumpPress = -9; P.lastJump = t;
        me.stretch(0.6);
        playAsmr('jump', 0.3, 1.05 + RND() * 0.1);
        P.minVy = 0;
        fovKick = Math.max(fovKick, 2.2);
    } else if (ev === 3 || ev === 4) {
        const k = clamp(-P.minVy / 60, 0.3, 1.4);
        me.squash(k);
        jellyHit(b.x, b.z, 0.9 + k * 1.1);
        playAsmr('land', 0.5, 0.9);
        if (!lowQ && k > 0.6) FX.dust(FX.tmpV.set(b.x, b.y + KEY_TOP, b.z), 6, 0.6);
        P.minVy = 0;
    }
    if (P.moving) P.facing = lerpA(P.facing, Math.atan2(mx, mz), 1 - Math.exp(-dt * 14));
    // steps on the ground: a stride at a time (longer the faster you go)
    const moved = Math.hypot(b.x - px, b.z - pz);
    if (b.onGround && P.moving && !A && moved < 6) {
        P.distAcc += moved;
        const st = strideOf(P.v);
        const onKeys = !!(view && view.jelly && view.jelly.keyTopAt(b.x, b.z, FOOT) !== null);
        while (P.distAcc >= st) {
            P.distAcc -= st; takeStep(-1);
            if (!onKeys && !window.__noStepSound && t - P.sndT > (lowQ ? 0.16 : 0.07)) { P.sndT = t; playAsmr('crunch', 0.34, 0.95 + RND() * 0.2); }
        }
    }
    // on a treadmill: your legs go by themselves (faster while you hold DASH); every step x the belt
    if (!A) {
        const i = postAt(b.x, b.z);
        if (P.tread < 0 && i >= 0 && !P.moving && b.onGround && t - (P.treadOff || -9) > 0.3) {
            if (postOpen(S, i)) { P.tread = i; P.treadAcc = 0; P.facing = BELT.face ?? Math.PI; playAsmr('belt', 0.35, 1); }
            else if (t - (P.lockT || -9) > 3) { P.lockT = t; const c = POSTS[i]; toast('🔒 ' + c.name + ' (X' + c.mult + ' SPEED)' + (c.gems ? ': open it with ' + c.gems + ' Gems' : (S.totalWins || 0) < c.need ? ' opens when you have earned ' + fmt(c.need) + ' Wins (you have ' + fmt(S.totalWins || 0) + ')' : ' also needs ' + c.reb + (c.reb > 1 ? ' rebirths' : ' rebirth') + ' (you have ' + (S.rebirths || 0) + ')'), '#ff9a8a'); }
        }
        if (P.tread >= 0 && i !== P.tread) { P.tread = -1; P.treadOff = t; }
        if (P.tread >= 0) {
            const sprint = P.holdDash || P.pilotDash || keys.ShiftLeft || keys.ShiftRight || keys.KeyF || keys.Enter || pad.held.has('X') || pad.held.has('RT') || t - (P.sprintAt || -9) < 0.35;
            P.treadAcc += dt * (sprint ? CFG.treadSprint : CFG.treadRate);
            P.sprinting = sprint;
            while (P.treadAcc >= 1) { P.treadAcc -= 1; takeStep(P.tread); if (t - P.sndT > 0.1) { P.sndT = t; playAsmr('space', 0.3, 1 + RND() * 0.1); } }
        }
    }
    if (!A) hubTouch(t, dt); else raceTouch(t, dt);
    if (b.y < -40) { if (A) teleport(laneX(A.spot), 0, b.z + 2, Math.PI); else if (b.z < W.plaza.z0) die(Math.max(0, Math.min(WALLS_N - 1, stageAt(b.z))), 'pit'); else goTo('spawn'); }
    if (b.onGround) P.groundY = b.y;
    S.inGauntlet = !A && b.z < W.plaza.z0;
    // where you're drawn: on the ground, or centred on the belt running in place
    P.treadK += ((P.tread >= 0 ? 1 : 0) - P.treadK) * Math.min(1, dt * 10);
    let dx = b.x, dy = b.y, dz = b.z, ry = P.facing;
    if (P.treadK > 0.002 && (P.tread >= 0 || P.treadLast >= 0)) {
        const i = P.tread >= 0 ? P.tread : P.treadLast, s = postSpot(i), e = P.treadK;
        dx += (s.x - dx) * e; dz += (s.z + ((BELT.face ?? Math.PI) === 0 ? -1 : 1) - dz) * e; dy += (0.55 - dy) * e;
        ry = lerpA(ry, BELT.face ?? Math.PI, e);
    }
    if (P.tread >= 0) P.treadLast = P.tread;
    // on keys you stand on the pressed key's top (it goes down under you), never with your feet inside it
    if (b.onGround) { const top = !A && P.tread < 0 && view && view.jelly ? view.jelly.keyTopAt(b.x, b.z, FOOT) : null; P.rideT = rideOn(top, b.y - flY(b.z)); }
    P.ride += ((P.rideT || 0) - P.ride) * (1 - Math.exp(-dt * 20));
    dy += P.ride * (1 - P.treadK);
    if (cine.on && cine.sink) dy -= cine.sink;
    P.vx = dx; P.vy = dy; P.vz = dz;
    P.stepK = Math.max(0, P.stepK - dt * 6);
    const onTread = P.treadK > 0.5;
    if (me) {
        const q = meSt; q.x = dx; q.y = dy; q.z = dz; q.ry = ry; q.air = !b.onGround && !onTread; q.moving = (P.moving && b.onGround) || onTread;
        q.speed = onTread ? (P.sprinting ? 34 : 20) : Math.hypot(b.vx, b.vz); q.vy = b.vy; q.jump = ev === 1; q.airJump = ev === 2; q.pose = A && A.out ? 'down' : null; q.lick = 0; q.tilt = 0; q.sprint = dashing || q.speed > 30;
        me.update(dt, t, q);
    }
    // your Familiars
    if (!A) { if (S.team !== teamRef) { teamRef = S.team; teamStr = (S.team || []).join(','); } myTeam.set(teamStr); myTeam.update(dt, t, b.x, b.y, b.z, ry, onTread || (P.moving && b.onGround)); }
    sendMove(false);
}
const lerpA = (a, b2, k) => { let d = (b2 - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
function updateSteps() {
    // what's gone to the server: a few times a second
    if (performance.now() - outAt > 120 && out.n) flushSteps();
    // the DASH button fills back up after a dash; on a treadmill it's always ready to sprint
    const t = clockT;
    dashFill(P.tread >= 0 ? 1 : clamp(1 - (P.dashReady - t) / CFG.dashCool, 0, 1), P.tread >= 0);
    const holding = P.holdDash || keys.ShiftLeft || keys.ShiftRight || keys.KeyF || keys.Enter || pad.held.has('X') || pad.held.has('RT') || P.pilotDash;
    if (holding && P.tread < 0 && t >= P.dashReady && P.moving) dash();
}
// the giant's footfalls: twice a stride (monster.js walks him at GIANT_STEP strides a second), a thud and a little shake when he's near
const GIANT_STEP = 0.75, giantFoot = new Map(), giantQ = { x: 0, z: 0, ry: 0 };
function giantStomp(o, nowS, b) {
    const n = Math.floor(nowS * GIANT_STEP * 2), was = giantFoot.get(o);
    if (was === n) return;
    giantFoot.set(o, n);
    if (was === undefined) return;
    giantAt(o, nowS, giantQ);
    const d = Math.hypot(giantQ.x - b.x, giantQ.z - b.z), kk = Math.max(0, 1 - d / 55);
    if (kk <= 0) return;
    playAsmr('thud', 0.4 * kk, 0.5, panOf(giantQ.x, giantQ.z)); shake = Math.max(shake, 0.22 * kk * kk); rumble(0.2 * kk, 60);
    if (!lowQ && d < 40) FX.dust(FX.tmpV.set(giantQ.x, flY(giantQ.z) + 0.4, giantQ.z), 3, 2.2, 0xffffff);
}
// ----- what you're standing on: a gate passed, a boost, a laser, a rift, the portal, the gate -----
function hubTouch(t, dt) {
    const b = P.b;
    if (!view || switching || P.dead) return;
    if (b.z < W.plaza.z0) {
        const k = stageAt(b.z), w = S.world || 0;
        archCheck(t, b, k);
        let chased = false;
        // on the gold CLAIM pad just past your last door: home with your run
        // (stand on it a moment: running over it claims nothing)
        if (S.run && S.run.v > 0 && S.run.door === k && k >= 1) {
            const q = claimPad(k), on = b.onGround && Math.abs(b.x - q.x) < q.r && Math.abs(b.z - q.z) < q.r;
            if (!on) claimHold = 0;
            else {
                if (claimHold === 0) playAsmr('tick', 0.6, 1.4);
                claimHold += Math.min(0.05, dt || 0.016);
                if (claimHold > 0.4 && t - claimAt > 1.5) { claimAt = t; claimHold = 0; flushSteps(); sendMove(true); net.send('claim', { j: k }); }
            }
        } else claimHold = 0;
        if (k >= 0 && k < WALLS_N) {
            const nowS = net.now() / 1000, safe = t < P.shieldUntil, ry = b.y - flY(b.z);
            for (const o of stagePlan(w, k).list) {
                if (o.kind === 'boost') { if (b.onGround && Math.abs(b.x - o.x) < o.hw && Math.abs(b.z - o.z) < o.hd && t > P.boostUntil - 1.2) { P.boostUntil = t + 1.5; playAsmr('boost', 0.5, 1); fovKick = Math.max(fovKick, 4); if (!lowQ) FX.ring(FX.tmpV.set(b.x, b.y + 0.3, b.z), 0x7dff6b, 8, 0.3); } }
                else if (o.kind === 'blade' && t > P.stunUntil + 0.6 && Math.abs(b.z - o.z) < BLADE.depth + 0.6 && ry < 6) {
                    // the axe's head is low only through the middle of its swing (it hangs from high up)
                    const bv = bladeAt(o, nowS), bx = bv * (W.halfW - 3);
                    if (Math.abs(bv) < 0.75 && Math.abs(b.x - bx) < 3.2) knock(b, 'BONK!');
                }
                // a sliding laser panel: touch it and you're done (over the top of it, at a jump's height, is clear)
                else if (o.kind === 'slider' && !safe && Math.abs(b.z - o.z) < SLIDER.d / 2 + 0.4 && ry < SLIDER.h - 0.6) {
                    if (Math.abs(b.x - sliderAt(o, nowS)) < SLIDER.w / 2 + 0.4) die(k, 'door');
                }
                // a spike press: slammed down (or coming down) on you and you're done; a thud and a shake when one lands near you
                else if (o.kind === 'crusher') {
                    const cy = crusherY(o, nowS), was = crushPrev.get(o) ?? 99, dz = Math.abs(b.z - o.z);
                    crushPrev.set(o, cy);
                    if (cy <= 0 && was > 0 && dz < 70) { const kk = 1 - dz / 70; playAsmr('thud', 0.55 * kk, 0.62, panOf(0, o.z)); shake = Math.max(shake, 0.35 * kk); rumble(0.3 * kk, 90); if (!lowQ && dz < 30) for (let i = 0; i < 3; i++) FX.dust(FX.tmpV.set((i - 1) * 9, flY(o.z) + 0.4, o.z + (RND() - 0.5) * CRUSH.d), 3, 1.6, 0xffffff); }
                    if (!safe && crusherHits(o, b.x, b.z, ry, nowS)) { if (!window.__noFloat) floatText('SQUISH!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'press'); }
                }
                // the giant on his round: his boots come down near you with a thud; touch him and you're done
                else if (o.kind === 'giant') {
                    if (Math.abs(b.z - o.z) < 60) giantStomp(o, nowS, b);
                    if (!safe && giantHits(o, b.x, b.z, ry, nowS)) { if (!window.__noFloat) floatText('STOMPED!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'giant'); }
                }
                // the Maw: its teeth meet while you're inside it and you're done; a crunch and a shake when it snaps shut near you
                else if (o.kind === 'maw') {
                    const op = mawOpen(o, nowS), was = mawPrev.get(o) ?? 1, dz = Math.abs(b.z - o.z);
                    mawPrev.set(o, op);
                    if (op <= 0.02 && was > 0.02 && dz < 60) { const kk = 1 - dz / 60; playAsmr('crunch', 0.65 * kk, 0.5, panOf(0, o.z)); playAsmr('thud', 0.35 * kk, 0.7, panOf(0, o.z)); shake = Math.max(shake, 0.3 * kk); rumble(0.25 * kk, 80); }
                    if (!safe && mawHits(o, b.x, b.z, ry, nowS)) { if (!window.__noFloat) floatText('CHOMP!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'maw'); }
                }
                // the Lava Gate: a wall while it's down (its face stops you: gateLockZ), and it crushes you if it comes down on you
                else if (o.kind === 'lavagate') {
                    const lf = gateLift(o, nowS), was = gatePrev.get(o) ?? 0, dz = Math.abs(b.z - o.z);
                    gatePrev.set(o, lf);
                    if (lf <= 0.01 && was > 0.01 && dz < 70) { const kk = 1 - dz / 70; playAsmr('thud', 0.65 * kk, 0.45, panOf(0, o.z)); shake = Math.max(shake, 0.32 * kk); rumble(0.25 * kk, 90); }
                    if (lf > 0.02 && was <= 0.02 && dz < 70) playAsmr('belt', 0.45 * (1 - dz / 70), 0.55, panOf(0, o.z));
                    if (!safe && gateHits(o, b.x, b.z, ry, nowS)) { if (!window.__noFloat) floatText('CRUSHED!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'gate'); }
                }
            }
            chased = stageTouch(t, k, w, b, nowS, safe, ry);
            // a pit (goo, lava, the river, the mirage: a pool, a lake under the keys or the bridge): done
            if (!safe && !P.dead && b.onGround && ry < 0.45 && inPool(w, k, b.x, b.z) && !onTile(k, b.x, b.z, t)) die(k, 'pit');
        }
        if (!chased) chaseOff();
        // the far end: on to the next world
        if (Math.abs(b.z - endPortal.z) < 2 && Math.abs(b.x - endPortal.x) < endPortal.r) { if (t - P.endAt > 3 && !anyPopup()) { sfx('whoosh'); openPanel('tele', 'worlds'); } P.endAt = t; }
    } else {
        P.archFrom = -1;
        chaseOff();
        // walking through the portal's gate, or the gate's
        if (Math.abs(b.x - worldsPortal.x) < 7 && Math.abs(b.z - worldsPortal.z) < 1.6) { if (t - P.portalAt > 3 && !anyPopup()) { sfx('whoosh'); openPanel('tele', 'worlds'); } P.portalAt = t; }
        if (Math.abs(b.x - playGate.x) < 7 && Math.abs(b.z - playGate.z) < 1.6) { if (t - P.gateAt > 3 && !S.queued && !anyPopup()) { sfx('whoosh'); pressPlay(); } P.gateAt = t; }
    }
}
// through a stage's end gate (into the next stage, heading north, a stud or two past its line): Wins. The server checks it saw you
// past it, in that stage this life; each gate pays again only after a cool-down
function archCheck(t, b, k) {
    if (k === P.archFrom) return;
    if (k === P.archFrom + 1 && k >= 1) {
        if (b.z > wallZ(k) - 1.5) return;
        if (padReady(k - 1)) { P.padT[k - 1] = t; flushSteps(); sendMove(true); net.send('pad', { k: k - 1 }); }
    }
    P.archFrom = k;
}
// a crumbling key tile under you (standing on one cracks it)
function onTile(k, x, z, t) {
    const fx = view && view.stageFx;
    for (const o of stagePlan(S.world || 0, k).list) if ((o.kind === 'blink' && onBlink(o, x, z, net.now() / 1000)) || (o.kind === 'vbridge' && vbridgeOn(o, net.now() / 1000) && onVBridge(o, x, z))) return true;
    if (!fx || !fx.tiles) return false;
    for (const ti of fx.tiles) if (ti.k === k && Math.abs(ti.x - x) < TILE.s / 2 + 0.6 && Math.abs(ti.z - z) < TILE.s / 2 + 0.6 && fx.tileSolid(ti, t)) return true;
    return false;
}
const gumSeen = new Set(), gumList = [];
let stageTipK = -1;
const tipsShown = new Set();
// the stages' own challenges: laser sweepers, crumbling keys (and the old kinds, should a plan still hold one)
function stageTouch(t, k, w, b, nowS, safe, ry) {
    const plan = stagePlan(w, k), fx = view.stageFx, free = t > P.stunUntil + 0.6;
    let chased = false;
    // a new kind of stage: what to do in it (once a session each)
    if (stageTipK !== k) { stageTipK = k; const T2 = STAGE_TYPES && STAGE_TYPES[plan.type]; if (T2 && !tipsShown.has(plan.type) && b.z < wallZ(k) - 2) { tipsShown.add(plan.type); toast('🎯 ' + T2.title + ': ' + T2.tip, '#ffe24a'); } }
    for (const o of plan.list) {
        if (o.kind === 'sweeper') {
            // a laser beam turning round its pylon: touch it and you're done (jump it as it comes round)
            if (safe || ry > SWEEP.y + SWEEP.t / 2 + 0.2 || Math.abs(b.z - o.z) > SWEEP.r + 2) continue;
            for (let j = 0; j < o.bars; j++) {
                const a = sweeperAngle(o, nowS) + j * Math.PI / 2, dx = b.x - o.x, dz = b.z - o.z;
                const along = dx * Math.cos(a) - dz * Math.sin(a), perp = dx * Math.sin(a) + dz * Math.cos(a);
                if (Math.abs(along) < SWEEP.r + 0.4 && Math.abs(perp) < SWEEP.t / 2 + 0.55) { die(k, 'laser'); return chased; }
            }
        } else if (o.kind === 'boulders') {
            if (!free || b.z < o.z0 - 14 || b.z > o.z1 + 14) continue;
            for (let i = 0; i < o.lanes.length; i++) {
                const z = ballZ(o, i, nowS);
                if (z < o.z0 - 2 || z > o.z1 + 2) continue;
                if (!safe && Math.hypot(b.x - o.lanes[i], b.z - z) < BALL.r + 0.7 && b.y < flY(z) + BALL.r * 2 - 0.5) { if (!window.__noFloat) floatText('SPLAT!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'boulder'); return chased; }
            }
        } else if (o.kind === 'gumballs') {
            if (b.z < o.z0 - 8 || b.z > o.z1 + 8) continue;
            gumballsAt(o, nowS, gumList);
            for (const d of gumList) {
                const land = d.t0 + GUM.warn + GUM.fall;
                if (nowS < land || nowS > land + 0.2 || gumSeen.has(d.s)) continue;
                gumSeen.add(d.s); if (gumSeen.size > 64) gumSeen.clear();
                const dd = Math.hypot(b.x - d.x, b.z - d.z);
                if (dd < 12) { shake = Math.max(shake, 0.25 * (1 - dd / 12)); playAsmr('thud', 0.35 * (1 - dd / 12), 0.9, panOf(d.x, d.z)); playAsmr('smash', 0.22 * (1 - dd / 12), 1.5, panOf(d.x, d.z)); }
                // the flask's potion splashing out where it lands (its colour: stagefx.js flaskColors)
                if (!lowQ && dd < 45) { const Wd2 = WORLDS[S.world || 0]; FX.splash(FX.tmpV.set(d.x, flY(d.z) + 0.8, d.z), [Wd2.hazard2, Wd2.sea, Wd2.glow, Wd2.sea2, 0xff5ab8, Wd2.banner, 0xffd23a, 0x7af0ff][d.c & 7], 7, 1); }
                if (!safe && dd < GUM.hit && ry < 4.5) { if (!window.__noFloat) floatText('BONK!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'rock'); return chased; }
            }
        } else if (o.kind === 'cross') {
            // a Grinball rolling across the bridge: bowled over (over its top, at a jump's height, is clear)
            if (safe || !free || Math.abs(b.z - o.z) > CROSS.r + 2) continue;
            if (crossHits(o, b.x, b.z, ry, nowS, W.halfW)) { if (!window.__noFloat) floatText('SPLAT!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true); die(k, 'boulder'); return chased; }
        } else if (o.kind === 'flood') {
            // the lava welling up: a warning (once a flood), then off the floor or you're done
            if (b.z > o.z1 + 6 || b.z < o.z0 - 6) continue;
            const fw = floodWarn(o, nowS);
            if (fw > 0 && !floodWarned.has(o)) { floodWarned.add(o); playAsmr('roar', 0.22, 1.7); if (!window.__noFloat) floatText('LAVA RISING!', '#ffb43a', FX.tmpV.set(b.x, b.y + 9, b.z), 4, true); }
            else if (fw === 0 && floodLevel(o, nowS) === 0) floodWarned.delete(o);
            if (!safe && floodHits(o, b.x, b.z, ry, nowS)) { die(k, 'flood'); return chased; }
        } else if (o.kind === 'vbridge') {
            if (b.z > o.z1 + 60 || b.z < o.z0 - 10) continue;
            const on = vbridgeOn(o, nowS), was = vbPrev.get(o);
            vbPrev.set(o, on);
            if (was !== undefined && on !== was) { playAsmr(on ? 'belt' : 'splash', on ? 0.5 : 0.7, on ? 0.5 : 0.7); if (!on && b.z < o.z1 && b.z > o.z0) { shake = Math.max(shake, 0.4); rumble(0.5, 200); } }
            const w = vbridgeWarn(o, nowS);
            if (w > 0 && b.z < o.z1 && b.z > o.z0 && !vbWarned.has(o)) { vbWarned.add(o); playAsmr('tick', 0.8, 0.8); if (!window.__noFloat) floatText('IT\'S GOING! RUN!', '#ff6a4a', FX.tmpV.set(b.x, b.y + 9, b.z), 4.5, true); }
            else if (w === 0) vbWarned.delete(o);
        } else if (o.kind === 'chaser') {
            chased = true;
            if (chaseTick(t, k, o, b, safe, ry)) return true;
        } else if (o.kind === 'jwall') {
            if (Math.abs(b.z - o.z) > JWALL.d / 2 + 1.1 || !fx || !fx.walls) continue;
            const wl = fx.walls.find((x) => x.k === k && x.i === o.i);
            if (!wl || !fx.wallUp(wl, t)) continue;
            if (t < P.dashUntil || t < P.boostUntil - 0.6) {
                // dashing into it: SPLAT, through, and your DASH is ready again at once (chain them: one DASH a wall)
                fx.burst(wl, t);
                P.dashReady = Math.min(P.dashReady, t + 0.15);
                playAsmr('smash', 0.65, 0.95 + RND() * 0.1);
                shake = Math.max(shake, 0.4); rumble(0.5, 140);
            } else {
                // walking into it: it wobbles and bounces you back (and never lets you through without a DASH)
                const side = b.z >= o.z ? 1 : -1, face = o.z + side * (JWALL.d / 2 + 1.3);
                if (t - (P.wallBonk || -9) > 0.5) {
                    P.wallBonk = t; fx.bonk(wl, t);
                    b.z = face; b.vz = 20 * side; b.vy = 12; b.onGround = false;
                    playAsmr('jump', 0.5, 0.8);
                    if (me) me.squash(0.8);
                } else { b.z = face; if (b.vz * side < 0) b.vz = 0; }
            }
        } else if (o.kind === 'crumble') {
            if (!fx || !fx.tiles || !b.onGround || ry > 0.5) continue;
            for (const ti of fx.tiles) if (ti.k === k && ti.state === 0 && Math.abs(ti.x - b.x) < TILE.s / 2 + 0.3 && Math.abs(ti.z - b.z) < TILE.s / 2 + 0.3) { fx.touch(ti, t); playAsmr('crunch', 0.25, 0.8 + RND() * 0.3); }
        }
    }
    return chased;
}
// ----- Dr. Mutagen: it bursts out of the sand behind the door the moment you come through it (or are put just inside it),
// sprints after you and stays on your heels (CHASER.gap behind you) up the stage; whenever you stall it closes in (CHASER.press
// studs a second) and it has you if it gets within reach. Past the far door it stays behind. The camera rises over it while it's
// close, so you see it at your back. Only your own (each player has theirs, on their own screen) -----
const chase = { k: -1, tp: -1, t0: 0, at: 0, jz: 0, x: 0, on: false, near: false, roared: false, veil: -1 };
let chaseCam = 0, camFree = false;
function chaseTick(t, k, o, b, safe, ry) {
    const fx = view && view.stageFx;
    if (chase.k !== k || chase.tp !== P.tpN) {
        // not through the door yet: asleep under the sand
        if (b.z > o.z0 - 1 || P.dead) { chaseOff(); return false; }
        chase.k = k; chase.tp = P.tpN; chase.t0 = t; chase.at = t; chase.x = b.x; chase.roared = false;
        // (it comes up out of the sand just behind the door)
        chase.jz = o.z0 + 4;
    }
    const el = t - chase.t0, dt = Math.min(0.05, Math.max(0, t - chase.at));
    chase.at = t;
    if (el > CHASER.delay) {
        // its own speed (fallen back, it sprints; now and then it lunges): stumble and it has you
        chase.jz = Math.max(chase.jz - SG.chaserSpeed(o, chase.jz - b.z, el) * dt, o.z1);
        const lg = SG.chaserLunge(el) && chase.jz - b.z < 25;
        if (lg && !chase.lunging) { playAsmr('roar', 0.55, 1.1); shake = Math.max(shake, 0.3); rumble(0.35, 140); }
        chase.lunging = lg;
    }
    const jz = chase.jz, gap = jz - b.z;
    chase.x += (b.x - chase.x) * Math.min(1, dt * 2.2);
    chase.near = el > CHASER.delay * 0.35 && gap < 36;
    chase.wall = !!o.wall;
    if (!chase.roared && el > CHASER.delay * 0.5) {
        chase.roared = true;
        playAsmr('roar', 0.8, 0.85); shake = Math.max(shake, 0.5); rumble(0.6, 260);
        bigText(o.wall ? '🔥 RUN!' : '🚨 RUN!', o.wall ? '#ffb43a' : '#ff6a7a');
    }
    const mode = el < CHASER.delay + 0.5 ? 'burst' : 'run';
    if (fx && fx.chaser) fx.chaser(true, o.wall ? 0 : chase.x, flY(jz), jz, 0, t, gap < CHASER.reach + 1 ? 'bite' : mode, o.wall ? 'wall' : 'monster');
    chase.on = true;
    // the screen's edges glow as it closes in
    const vk = clamp(1 - (gap - CHASER.reach) / 34, 0, 1) * (el > CHASER.delay ? 0.85 : 0);
    if (Math.abs(vk - chase.veil) > 0.03) { chase.veil = vk; $('#veil').style.opacity = vk.toFixed(2); }
    if (!safe && !P.dead && el > CHASER.delay && gap < CHASER.reach && ry < 8) {
        if (!window.__noFloat) floatText('GOTCHA!', '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true);
        sfx('caught');
        die(k, o.wall ? 'lava' : 'monster');
        return true;
    }
    return false;
}
function chaseOff() {
    if (!chase.on) return;
    chase.on = false; chase.near = false; chase.k = -1;
    const fx = view && view.stageFx;
    if (fx && fx.chaser) fx.chaser(false);
    if (chase.veil > 0 && !A) { chase.veil = 0; $('#veil').style.opacity = '0'; }
}
function knock(b, word) {
    P.stunUntil = clockT + 0.7;
    rumble(0.7, 180);
    b.z += 5; b.vz = 18; b.vy = 18; b.onGround = false;
    playAsmr('bonk', 0.7, 1);
    shake = Math.max(shake, 0.5);
    if (me) me.squash(1);
    if (!window.__noFloat) floatText(word, '#ff9a8a', FX.tmpV.set(b.x, b.y + 8, b.z), 5, true);
    if (A) net.send('mHit', {});
}
// Goo, a laser, a steel ball, a crate, a blast door or Dr. Mutagen: KNOCKED OUT. A flash, then Boxity's death screen (it shows ads round
// the game while you're down) and our own card in the middle of the screen: REVIVE into the stage (FREE every few minutes, a rewarded
// ad, or Gems) or BACK TO LAB HQ. Both wait for Boxity's countdown (death.respawn() is true only once it's over), and nothing ever
// respawns you by itself. The server hears which stage it was straight away ('fell'), puts you at the spawn on its side and offers the
// revive ('died'); you stay where it happened on your screen until you pick
const SHIELD = 3;
let death = null, deathCount = 0, deathWhy = 'pit', deathBusy = false;
// the cinematic when something gets you (a second or so, then the card): the camera turns to what did it
const cine = { on: false, t0: 0, why: '', x: 0, z: 0, wall: false, sink: 0 };
const CINE_SECS = 1.25;
function cineStart(why) {
    const b = P.b;
    cine.on = true; cine.t0 = clockT; cine.why = why; cine.x = b.x; cine.z = b.z; cine.sink = 0; cine.wall = !!chase.wall;
    $('#veil').style.opacity = why === 'monster' || why === 'maw' ? '0.75' : '0.4';
    if (why === 'monster') { playAsmr('roar', 1, 0.75); rumble(1, 600); }
    if (why === 'maw') { document.body.classList.remove('chomp'); void $('#jaws').offsetWidth; document.body.classList.add('chomp'); playAsmr('crunch', 1, 0.45); }
}
const cineEnd = () => { cine.on = false; cine.sink = 0; document.body.classList.remove('chomp'); if (chase.veil <= 0) $('#veil').style.opacity = '0'; };
// where the camera goes during it: eye (out), what it looks at (look)
function cineCamera(out, look) {
    const e = Math.min(1, (clockT - cine.t0) / CINE_SECS), k = e * e * (3 - 2 * e), b = P.b, f = flY(b.z);
    if (cine.why === 'monster') {
        // face to face: the camera between you and it, looking back at its jaws as they come in
        const jz = Math.max(b.z + 4.5, chase.jz - k * 5);
        const fx = view && view.stageFx;
        if (fx && fx.chaser) fx.chaser(true, b.x, f, jz, 0, clockT, 'bite', 'monster');
        out.set(b.x + Math.sin(k * 2.6) * 1.2, f + 7.2 - k * 0.8, jz - 11 + k * 4.5);
        look.set(b.x, f + 8.4, jz);
    } else if (cine.why === 'lava' || cine.why === 'pit' || cine.why === 'flood') {
        cine.sink = Math.min(4.6, k * 6);
        out.set(b.x + 7 - k * 2, f + 11 - k * 3, b.z + 11);
        look.set(b.x, f + 1.2, b.z - 1);
    } else {
        // from the side and a little above, closing in
        out.set(b.x + 9 - k * 3, f + 9 - k * 2, b.z + 10 - k * 3);
        look.set(b.x, f + 2.5, b.z);
    }
}
function die(k, why) {
    const b = P.b;
    if (P.dead || A || switching || clockT < P.shieldUntil) return;
    P.dead = true;
    battleResultsHide();
    b.vx = b.vz = 0;
    if (why === 'pit' || why === 'flood' || why === 'lava') { playAsmr('splash', 0.6, 0.9); FX.splash(FX.tmpV.set(b.x, b.y + 0.4, b.z), WORLDS[S.world || 0].hazard2, lowQ ? 8 : 16, 1); }
    else if (why === 'monster') { if (me) me.squash(1); FX.ring(FX.tmpV.set(b.x, b.y + 0.6, b.z), 0xff3a6a, 9, 0.45); }
    else if (why === 'boulder' || why === 'rock' || why === 'door' || why === 'press' || why === 'giant' || why === 'maw' || why === 'gate') { playAsmr('smash', 0.7, 0.8); if (me) me.squash(1); FX.ring(FX.tmpV.set(b.x, b.y + 0.4, b.z), 0xfff0c8, 9, 0.45); }
    else { sfx('zap'); FX.ring(FX.tmpV.set(b.x, b.y + 1.2, b.z), 0xff3a5a, 7, 0.4); }
    rumble(0.8, 220); shake = Math.max(shake, 0.55);
    // (the flash's animation started over: one forced style flush, once a death, never in a plain frame)
    const fl = $('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    flushSteps();
    P.deaths = (P.deaths || 0) + 1;
    deathWhy = why; deathBusy = false;
    net.send('fell', { k, why });
    // Boxity's death screen and its countdown (0 at once outside Boxity): the card shows it on its buttons
    closeTop(); closeTop();
    death = BX.deathShow();
    deathCount = 4;
    const unsub = death.onCountdown((n) => { deathCount = Math.max(0, n | 0); reviveCount(deathCount); });
    death.unsub = unsub;
    cineStart(why);
    reviveShow({ k, why, free: (S.freeReviveAt || 0) <= net.now(), cost: CFG.reviveGems || 5, until: net.now() + (CFG.reviveOffer || 120) * 1000, ads: BX.adsAvailable(), count: deathCount, stage: stageName(S.world || 0, k), hazard: WORLDS[S.world || 0].hazard2 });
    reviveCount(deathCount);
    adShown = '';
    BX.gameplayEnd();
}
// the death screen goes (respawned, or something else took over: a race, a world switch, a rebirth); never respawns you by itself
function endDeath(respawned) {
    if (death && death.unsub) { try { death.unsub(); } catch (e) { /* gone */ } }
    if (death && !respawned) BX.deathHide();
    death = null; deathBusy = false; deathAsk = null; clearTimeout(deathAskT);
    cineEnd();
    reviveHide();
    if (P.dead) { P.dead = false; if (running && !A) { if (anyPopup()) adNow('panel'); else { adNow(); BX.gameplayStart(); } } }
}
// a revive asked for: the server answers 'revived' (or 'broke' / 'adfail'). No answer in 5 s (its offer gone, a message lost while
// the connection came back): asked once more; still none: back to Lab HQ (Boxity's death screen was let go when it was asked)
let deathAsk = null, deathAskT = 0;
function askRevive(type, msg) {
    deathAsk = { type, msg, tries: 1 };
    net.send(type, msg);
    clearTimeout(deathAskT);
    deathAskT = setTimeout(reviveWatch, 5000);
}
function reviveWatch() {
    if (!P.dead || !deathBusy || !deathAsk) return;
    if (deathAsk.tries < 2 && deathAsk.type === 'revive') { deathAsk.tries++; net.send(deathAsk.type, deathAsk.msg); deathAskT = setTimeout(reviveWatch, 5000); return; }
    toast('📶 No answer from the server: back to the Foyer', '#ffe24a');
    net.send('respawn', {});
    toHQ();
}
// a button on the card: only once Boxity's countdown is over (respawn() says so); false: not yet
function deathGo() {
    if (!death || deathBusy) return false;
    if (!death.respawn()) return false;
    return true;
}
// the bubble round you while it lasts (fading out at its end)
let shieldOn = false;
function updateShield(t) {
    const left = P.shieldUntil - t;
    if (left > 0 && !A) { shieldOn = true; shieldFx(P.vx, P.vy + 2.8, P.vz, Math.min(1, left / 0.5), t, 4.2); }
    else if (shieldOn) { shieldOn = false; shieldFx(0, 0, 0, 0); }
}

// ----- the guide: chevrons on the ground, flowing from you to what to do next -----
const GUIDE_N = 12;
let guide = null, guideOn = false;
const guideM = new T.Matrix4(), guideQ = new T.Quaternion(), guideV = new V3(), guideS = new V3(1, 1, 1), guideUp = new V3(0, 1, 0);
function guideMesh() {
    const s = new T.Shape();
    s.moveTo(-2.2, -1); s.lineTo(0, 0.8); s.lineTo(2.2, -1); s.lineTo(2.2, 0.2); s.lineTo(0, 2); s.lineTo(-2.2, 0.2); s.closePath();
    const g = new T.ShapeGeometry(s).rotateX(-Math.PI / 2);
    const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false }), GUIDE_N);
    m.frustumCulled = false; m.renderOrder = 2; m.count = 0;
    scene.add(m);
    return m;
}
function bestPost() {
    let best = 0;
    for (let i = 0; i < POSTS.length; i++) if (postOpen(S, i) && POSTS[i].mult >= POSTS[best].mult) best = i;
    return best;
}
// the furthest stage you've reached in this world (where TO STAGE and the Teleport's last stop go)
const frontier = () => Math.max(0, Math.min(WALLS_N - 1, (S.bests && S.bests[S.world || 0]) || 0));
// short of Levels for the stage ahead (its Recommended Level, and a bit): a while on a treadmill first
function needTraining() {
    const k = frontier();
    return k > 0 && (S.lv || 1) < recLevel(S.world || 0, k) - 1;
}
function guideTarget() {
    const g = guideGoal(), b = P.b;
    if ((b.z > 54) !== (g.z > 54)) {
        if (b.z > 54) { if (Math.abs(b.x) > 13) return { x: 0, z: 56 }; } else if (b.z >= W.plaza.z0 - 6) return { x: clamp(b.x, -9, 9), z: 56 };
    }
    return g;
}
function guideGoal() {
    const b = P.b, Q = QUESTS[S.qi];
    if (b.z < W.plaza.z0) {
        // in the Keyway: north, through the next gate (the last one: the portal to the next world)
        const k = Math.max(0, stageAt(b.z));
        if (k + 1 < WALLS_N) return { x: 0, z: wallZ(k + 1) - 10 };
        return { x: 0, z: endPortal.z };
    }
    if (Q && Q.kind === 'matches') return { x: playGate.x, z: playGate.z + 6 };
    if (Q && Q.kind === 'upgrades' && UPGRADES.some((u) => S.wins >= upgradeCost(u, (S.ups && S.ups[u.id]) || 0))) return { x: tongueBar.x, z: tongueBar.z + 8 };
    if (Q && Q.kind === 'hatch' && cheapestOffer()) { const s = WD.shopPrompt || { x: -100, z: 98 }; return { x: s.x + 3, z: s.z }; }
    if (needTraining()) { const s = postSpot(bestPost()); return { x: s.x, z: s.z + 1 }; }
    return { x: 0, z: wallZ(0) + 8 };
}
function updateGuide(t) {
    if (!guide) guide = guideMesh();
    const b = P.b;
    const on = !A && !switching && !anyPopup() && P.tread < 0 && !P.dead && (S.steps || 0) < 6000;
    const g = on ? guideTarget() : null;
    if (!g) { if (guideOn) { guideOn = false; guide.count = 0; guide.visible = false; } return; }
    const dx = g.x - b.x, dz = g.z - b.z, d = Math.hypot(dx, dz);
    if (d < 7) { guide.count = 0; guide.visible = false; guideOn = false; return; }
    guideOn = true; guide.visible = true;
    const ux = dx / d, uz = dz / d, gap = 6, off = (t * 11) % gap, y = (b.onGround ? b.y : P.groundY) + KEY_TOP + 0.14;
    guideQ.setFromAxisAngle(guideUp, Math.atan2(ux, uz) + Math.PI);
    let n = 0;
    for (let i = 0; i < GUIDE_N; i++) {
        const s = 3 + i * gap + off;
        if (s > d - 2) break;
        const fade = Math.min(1, (d - 2 - s) / 3) * Math.min(1, (s - 1) / 2);
        guide.setMatrixAt(n++, guideM.compose(guideV.set(b.x + ux * s, y, b.z + uz * s), guideQ, guideS.setScalar(Math.max(0.05, fade))));
    }
    guide.count = n;
    guide.instanceMatrix.needsUpdate = true;
}
// the stage you're in, at the top of the screen: its name, how far through it to its gate, its Recommended Level when you're under it
let stageNameK = -1, stageNameS = '', stageTxtS = '';
function stageHud() {
    const b = P.b;
    if (A || b.z > W.plaza.z0 + 2) { stageBar(false); return; }
    const k = stageAt(b.z), w = S.world || 0;
    if (k < 0 || k >= WALLS_N) { stageBar(false); return; }
    const z0 = wallZ(k), z1 = wallZ(k + 1), f = clamp((z0 - b.z) / (z0 - z1), 0, 1), rec = recLevel(w, k), low = (S.lv || 1) < rec;
    // (the words made again only when the stage or your Level against it changes)
    const nk = w * 1000 + k * 2 + (low ? 1 : 0);
    if (nk !== stageNameK) { stageNameK = nk; stageNameS = 'STAGE ' + (k + 1) + ' · ' + stageName(w, k); stageTxtS = low ? 'Recommended Level ' + rec : k + 1 < WALLS_N ? 'to the next door!' : 'the last door!'; }
    // a Vanishing Bridge ahead of you: the bar counts it down
    const vb = vbridgeOf(w, k);
    if (vb && b.z > vb.z0 + 1) {
        const nowS = net.now() / 1000, wait = SG.vbridgeWait(vb, nowS), n = Math.max(1, Math.ceil(wait > 0 ? wait : SG.vbridgeLeft(vb, nowS))), key = (wait > 0 ? 'w' : 'g') + n;
        if (key !== vbTxtK) { vbTxtK = key; vbTxt = wait > 0 ? 'BRIDGE IN ' + n + 's: WAIT!' : 'CROSS NOW! ' + n + 's'; }
        stageBar(true, stageNameS, f, vbTxt, wait > 0, k);
        return;
    }
    stageBar(true, stageNameS, f, stageTxtS, low, k);
}
let vbTxt = '', vbTxtK = '';
const vbCache = new Map();
function vbridgeOf(w, k) { const key = w * 100 + k; if (!vbCache.has(key)) vbCache.set(key, stagePlan(w, k).list.find((o) => o.kind === 'vbridge') || null); return vbCache.get(key); }
// =====================================================================================
// Slime Rush: the queue, the start line, your race
// =====================================================================================
let qaMap = null;
function pressPlay() {
    if (!CFG.race || A || switching || P.dead) return;
    if (S.queued) { net.send('unplay', {}); return; }
    sfx('queue');
    flushSteps();
    net.send('play', qaMap || {});
}
actions.pressPlay = pressPlay;
let enteringMatch = false;
async function enterMatch(m) {
    enteringMatch = true;
    switching = true;
    holdFpsWatch(6);
    closeTop(); closeTop();
    battleResultsHide();
    endDeath(false);
    S.queued = false; queueState(null);
    flushSteps();
    await fadeOut();
    if (A) leaveMatchView();
    const plan = arenaPlan(m.seed, m.lv);
    A = { id: m.id, seed: m.seed, lv: m.lv, w: m.w, plan, spot: m.spot, power: m.power, phase: 'wait', goAt: m.goAt, endsAt: 0, scores: [], names: m.names || [], found: m.found, D: matchInfo(m.lv), done: false, sent: false, out: false, items: {}, countShown: -1 };
    S.matchId = m.id;
    P.tread = -1; P.boostUntil = -9; P.stunUntil = -9; P.dead = false; P.shieldUntil = -9;
    if (view) view.group.visible = false;
    try {
        A.view = buildArena(plan, m.w, SPOT_COL, getQuality() === 'low', m.spot);
        P.world = arenaPhysics(m.spot, plan);
        setMood(WORLDS[m.w].mood, true);
        setFogScale(1);
        for (const r of remotes.values()) r.char.setVisible(false);
        await drawHidden(A.view.group);
        const t0 = performance.now();
        while (avatarsPending() && performance.now() - t0 < 1500) await sleep(30);
    } catch (e) { console.error('[race]', e); noteError('[race] ' + (e && e.message)); }
    switching = false; enteringMatch = false;
    teleport(m.x, 0, m.z, m.ry);
    fadeIn();
    document.body.classList.add('inmatch');
    matchHud({ on: true, names: A.names, spot: A.spot, lv: A.lv, map: WORLDS[A.w].name });
    if (!anyPopup()) adNow();
    setScores(A);
    setMusicMode('climb');
    A.music = 0; setMusicIntensity(0);
    if (pendingSync && pendingSync.start.id === A.id) applySync(pendingSync);
    pendingSync = null;
}
// back from a dropped connection into a race: the clock, who's where, as they are now
let pendingSync = null;
function applySync(m) {
    if (m.phase === 'play') { A.phase = 'play'; A.endsAt = m.endAt; showCount(null); } else if (m.phase === 'done') A.phase = 'done';
    A.scores = m.lanes || [];
    const mine = A.scores.find((r) => r[0] === A.spot);
    if (mine && mine[3]) A.out = true;
    for (const i of m.items || []) A.items[i] = 1;
    setScores(A);
}
function leaveMatchView() {
    if (A && A.view) A.view.dispose();
    A = null; S.matchId = 0;
}
async function leaveMatch(m, results) {
    if (!A) return;
    switching = true;
    // (a question still open, "Leave the race?" say, has nothing left to ask)
    closeTop(); closeTop();
    await fadeOut();
    leaveMatchView();
    document.body.classList.remove('inmatch');
    matchHud({ on: false }); showCount(null); stageBar(false);
    $('#veil').style.opacity = '0';
    if (view) view.group.visible = true;
    if (m.w !== (view && view.w)) buildView(m.w); else updateGates(true);
    P.world = P.hub;
    setMood(WORLDS[m.w].mood, true);
    switching = false;
    teleport(m.x, 0, m.z, Math.PI);
    setMusicMode('plaza'); musicZoneNow = 'plaza';
    setMusicIntensity(1);
    fadeIn();
    if (results) matchResults(results); else if (!anyPopup()) adNow();
}
// the start line's count, the clock, the dark behind
function matchTick(dt) {
    const nowS = net.now();
    if (A.phase === 'wait') {
        const left = Math.ceil((A.goAt - nowS) / 1000);
        if (left !== A.countShown) { A.countShown = left; showCount(left > 0 ? String(left) : null); if (left > 0 && left <= 3) sfx('tick3'); }
        // the start line: the camera looks back at the slime wave waiting behind you, then swings round to the front for the gun
        const tl = (A.goAt - nowS) / 1000, back = tl > 1.7;
        cam.yaw += ((back ? Math.PI * 0.9 : 0) - cam.yaw) * (1 - Math.exp(-(dt || 0.016) * (back ? 2.4 : 5.5)));
        if (tl < 0.25) cam.yaw = 0;
        // the gun's message has had a second to get here and hasn't: the clock says it went
        if (nowS > A.goAt + 1000) { A.phase = 'play'; A.endsAt = A.goAt + A.D.secs * 1000; if (!anyPopup()) adNow(); }
    } else if (A.phase === 'play') {
        const left = Math.max(0, Math.ceil((A.endsAt - nowS) / 1000));
        if (left !== A.leftShown) { A.leftShown = left; matchHud({ left }); if (left <= 5 && left > 0) sfx('tick3'); }
    }
    const sz = surgeAt(A.D, (nowS - A.goAt) / 1000);
    A.surgeZ = sz;
    if (A.view) A.view.update(nowS / 1000, sz);
    // the dark at your heels: the screen rumbles, the word goes up
    const gap = sz - P.b.z;
    A.gap = gap;
    if (A.phase === 'play' && !A.out && !A.done && gap < 0.5 && !A.outPred) { A.outPred = true; flushSteps(); sendMove(true); }
    if (A.phase === 'play' && !A.out && !A.done && gap < 14) shake = Math.max(shake, 0.12 * (1 - gap / 14));
    // the heat closing in round the screen's edges (written only when it changes by a step)
    const vk = A.out ? 0.7 : A.done ? 0 : clamp((10 - gap) / 10, 0, 1) * 0.55;
    if (Math.abs(vk - (A.veil ?? -1)) > 0.03) { A.veil = vk; $('#veil').style.opacity = vk.toFixed(2); }
    // the music builds: calm on the line, the full chase at the gun, everything when the slime wave is close or the clock nearly out
    const mk = A.phase !== 'play' || A.out || A.done ? (A.phase === 'wait' ? 0 : 1) : gap < 22 || (A.leftShown !== undefined && A.leftShown <= 10) ? 2 : 1;
    if (mk !== A.music) { A.music = mk; setMusicIntensity(mk); }
    void dt;
}
// what's in your lane: a pool, a bar, a blade, a boost, the portal
function raceTouch(t) {
    const b = P.b, cx = laneX(A.spot), plan = A.plan;
    if (A.phase !== 'play' || A.out || A.done) return;
    const nowS = net.now() / 1000;
    for (let i = 0; i < plan.obs.length; i++) {
        const o = plan.obs[i];
        if (o.kind === 'boost') {
            if (A.items[i] || Math.abs(b.z - o.z) > 4 || Math.hypot(b.x - (cx + o.x), b.z - o.z) > MATCH.r) continue;
            A.items[i] = 1;
            net.send('mItem', { i });
            P.boostUntil = t + MATCH.boostSecs;
            playAsmr('boost', 0.6, 1);
            bigText('BOOST!', '#7dff6b');
            fovKick = Math.max(fovKick, 5);
        } else if (o.kind === 'blade' && t > P.stunUntil + 0.6 && Math.abs(b.z - o.z) < 1.6 && b.y < 6) {
            const cv = caneAt(o, nowS), x = cx + cv * ARENA.hw;
            if (Math.abs(cv) < 0.8 && Math.abs(b.x - x) < 2.6) knock(b, 'BONK!');
        } else if (o.kind === 'slider' && t > P.stunUntil + 0.6 && Math.abs(b.z - o.z) < LANE_BOX.d / 2 + 0.6 && b.y < LANE_BOX.h - 0.5) {
            if (Math.abs(b.x - (cx + laneBoxAt(o, nowS))) < LANE_BOX.w / 2 + 0.6) knock(b, 'WHUMP!');
        }
    }
    if (b.onGround && t - P.fellAt > 1) {
        const o = poolAt(plan, b.x - cx, b.z);
        if (o) {
            P.fellAt = t;
            playAsmr('splash', 0.6, 0.9);
            FX.splash(FX.tmpV.set(b.x, 0.4, b.z), WORLDS[A.w].hazard2, lowQ ? 8 : 16, 1);
            net.send('mFell', { i: o.seg });
            teleport(cx, 0, segStart(o.seg), Math.PI);
            P.stunUntil = t + 0.45;
        }
    }
    if (!A.sent && b.z <= plan.finish + 4) { A.sent = true; flushSteps(); sendMove(true); net.send('mFinish', {}); }
}

// =====================================================================================
// The QA autopilot: plays the loop by itself (trains, buys, runs the Rift, takes its pads; in a race, runs for the end)
// =====================================================================================
let pilotBuyAt = 0;
// the next thing in the way, a little ahead, and where to go round it
function pilotAhead(list, z, cx) {
    let best = null;
    for (const o of list) {
        // a rift across part of the way: the one to mind from its near edge to its far one (the way round runs alongside it), and the lone
        // pillar standing in its open side is part of it (the widest gap would be over the rift)
        const hwX = (A ? ARENA.hw : W.halfW - 1) * 2 - 2, part = (q) => q.kind === 'pool' && q.x1 - q.x0 < hwX;
        if (o.kind === 'pillars' && o.list.length === 1 && list.some((q) => part(q) && Math.abs((q.z0 + q.z1) / 2 - o.z) < 3)) continue;
        if (o.kind === 'chaser' || o.kind === 'blink' || o.kind === 'crumble' || o.kind === 'boulders' || o.kind === 'gumballs' || o.kind === 'giant' || o.kind === 'maw' || o.kind === 'lavagate' || o.kind === 'vbridge' || o.kind === 'cross' || o.kind === 'flood') continue;
        const oz = o.kind === 'pool' ? o.z1 : o.z;
        let d = z - oz;
        if (part(o) && z <= o.z1 && z > o.z0 - 2) d = 0;
        if (d < -2 || d > (o.kind === 'slit' ? 64 : 26)) continue;
        if (o.kind === 'slit' && d < 0) continue;
        if (!best || d < best.d) best = { o, d };
    }
    if (!best) return { x: cx, jump: false };
    const o = best.o, d = best.d;
    if (o.kind === 'pool') {
        const hw2 = A ? ARENA.hw : W.halfW - 1;
        if (o.x1 - o.x0 < hw2 * 2 - 2) {
            // a rift on one side: round it, between its edge and the pillar standing in the open side
            const openLeft = o.x0 > -hw2, edge = openLeft ? o.x0 : o.x1, zc = (o.z0 + o.z1) / 2;
            const pil = list.find((q) => q.kind === 'pillars' && Math.abs(q.z - zc) < 3 && q.list.length === 1);
            const px = pil ? pil.list[0].x : openLeft ? -hw2 : hw2;
            return { x: cx + (edge + px) / 2, jump: false, dash: false };
        }
        // (holding JUMP keeps jumping: held only from the take-off on, or it would hop early and come down in the pit)
        const go = d < Math.max(3, P.v * 0.12) && d > 0;
        return { x: cx, jump: go, hold: go || !P.b.onGround };
    }
    if (o.kind === 'hurdle') return { x: cx, jump: d < Math.max(2.5, P.v * 0.08) && d > 0 };
    // a sliding gift box: over the top of it (a jump is in the air above it for half a second)
    // a laser gate: no DASH into it (one running out mid-air brings you down on the beams); take off so the top of the jump comes over it
    if (o.kind === 'slider') { const hv = Math.max(8, Math.hypot(P.b.vx, P.b.vz)); return { x: cx, jump: d < Math.max(3.2, 1 + hv * 0.38) && d > 0.5, hold: true, dash: false }; }
    if (o.kind === 'slit') return { x: cx + o.gx, jump: false };
    if (o.kind === 'pillars') {
        // the widest way between them
        const xs = o.list.map((p) => p.x).sort((a, b) => a - b), edges = [cx - (A ? ARENA.hw : W.halfW - 1), ...xs.map((x) => cx + x), cx + (A ? ARENA.hw : W.halfW - 1)];
        let bx = cx, bw = 0;
        for (let i = 0; i < edges.length - 1; i++) if (edges[i + 1] - edges[i] > bw) { bw = edges[i + 1] - edges[i]; bx = (edges[i] + edges[i + 1]) / 2; }
        return { x: bx, jump: false };
    }
    if (o.kind === 'boost') return { x: cx + o.x, jump: false };
    return { x: cx, jump: false };
}
// the autopilot in a stage of its own kind: where to steer, when to jump or dash (null: the plain way, pilotAhead)
const pilotGum = [];
function sweepSoon(plan, b, nowS) {
    for (const o of plan.list) {
        if (o.kind !== 'sweeper' || Math.abs(b.z - o.z) > SWEEP.r + 2) continue;
        for (let j = 0; j < o.bars; j++) {
            const a = sweeperAngle(o, nowS + 0.16) + j * Math.PI / 2, dx = b.x - o.x, dz = b.z - o.z;
            if (Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < SWEEP.r + 1 && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 3.2) return true;
        }
    }
    return false;
}
// a spike press just ahead that would be down on you while you ran under it: wait short of it (never under one)
function pressWait(plan, b, nowS) {
    const v = Math.max(10, P.v, Math.hypot(b.vx || 0, b.vz || 0));
    for (const o of plan.list) {
        if (o.kind !== 'crusher') continue;
        const rel = b.z - o.z, front = rel - CRUSH.d / 2 - 0.7;
        if (front < 0 || front > Math.max(4, v * 0.35)) continue;
        const t0 = nowS + front / v - 0.06, t1 = nowS + (rel + CRUSH.d / 2 + 1.2) / v + 0.1;
        for (let tt = t0; tt <= t1; tt += 0.03) if (crusherY(o, tt) < 6.6) return true;
    }
    // (the Maw about to bite, the Lava Gate down or about to drop, a Grinball about to roll through where it's going: it waits)
    for (const o of plan.list) {
        if (o.kind === 'maw') { const front = b.z - (o.z + MAW.d / 2 + 0.7); if (front >= 0 && front <= Math.max(4, v * 0.35) && mawBlocks(o, b.z, v, nowS)) return true; }
        else if (o.kind === 'lavagate') { const front = b.z - (o.z + GATE.t / 2 + 1); if (front >= -0.6 && front <= Math.max(4, v * 0.35) && gateHolds(o, b.z, v, nowS)) return true; }
        else if (o.kind === 'cross') { const front = b.z - (o.z + CROSS.r + 1.6); if (front >= 0 && front <= Math.max(4, v * 0.3) && crossBlocks(o, b.x, b.z, v, nowS, W.halfW)) return true; }
    }
    // (the giant on his round just ahead: wait short of it until he's walked on)
    for (const o of plan.list) {
        if (o.kind !== 'giant') continue;
        const front = b.z - (o.z + o.az + GIANT.r + 1.2);
        if (front < 0 || front > Math.max(4, v * 0.35)) continue;
        if (giantBlocks(o, b.x, b.z, v, nowS)) return true;
    }
    return false;
}
function pilotStage(plan, b, k, t) {
    const T2 = plan.type, nowS = net.now() / 1000, fx = view && view.stageFx;
    const lkA = plan.lakes.find((l) => b.z < l.z1 + 14 && b.z > l.z0 - 3), sw = sweepSoon(plan, b, nowS);
    if (T2 === 'stones' || T2 === 'bounce' || ((T2 === 'moat' || T2 === 'bridge' || T2 === 'gauntlet' || T2 === 'crossballs' || T2 === 'lavagate') && lkA)) {
        // what it stands on (a platform, or the shore), the next platform ahead: chosen on the ground, kept till it lands
        const on = b.onGround ? plan.plats.find((p) => onPlat(p, b.x, b.z, 0.3) && b.y - flY(p.z) > p.top - 0.6) : null;
        // a walkway of touching keycaps counts as one: where its run ends (the next gap), and the keycap a little way along it to steer for
        let runEnd = on, look = on;
        const la = Math.max(4, P.v * 0.15);
        if (on) for (let g2 = 0; g2 < 90; g2++) { const e = runEnd.z - runEnd.sz / 2, nx = plan.plats.find((p) => p !== runEnd && Math.abs(p.z + p.sz / 2 - e) < 0.8 && Math.abs(p.x - runEnd.x) < (p.sx + runEnd.sx) / 2); if (!nx) break; runEnd = nx; if (nx.z + nx.sz / 2 >= b.z - la) look = nx; }
        // a laser strip between this rift and the next (a bridge's two halves): fast enough, a player takes the whole strip in one
        // jump off the end of this walkway onto the next, over the beam all the way. Where that jump sets off and comes down.
        let band = null;
        if (on && lkA && runEnd.z - runEnd.sz / 2 <= lkA.z0 + 1.2) {
            const sw2 = plan.list.find((o) => o.kind === 'sweeper' && o.z < lkA.z0 && lkA.z0 - o.z < SWEEP.r + 6);
            const lk2 = sw2 && plan.lakes.find((l) => l !== lkA && l.z1 < sw2.z && sw2.z - l.z1 < SWEEP.r + 6);
            const reach2 = P.v * 0.79, land = Math.max(8, Math.min(16, P.v * 0.16));
            if (lk2 && reach2 > lkA.z0 - lk2.z1 + land + 6) band = { lk: lk2, off: lk2.z1 - land + reach2, zLand: Math.min(lk2.z1 - land, b.z - reach2) };
        }
        // (in the air with what it was heading for already behind it, a long jump having carried it on over a laser strip: where it's
        // coming down decides what it steers for, not what's nearest)
        const stale = !b.onGround && !!P.pTarget && P.pTarget.k === k && P.pTarget.p.z - P.pTarget.p.sz / 2 > b.z + 2;
        if (b.onGround || !P.pTarget || P.pTarget.k !== k || stale) {
            let next = null, far = false;
            let cost = 1e9;
            if (stale && lkA) {
                const h = Math.max(0, b.y - flY(b.z) - 1), tf = (b.vy + Math.sqrt(b.vy * b.vy + 2 * CFG.grav * h)) / CFG.grav, zl = b.z - Math.max(P.v, Math.abs(b.vz || 0)) * tf;
                if (zl > lkA.z0) for (const p of plan.plats) { if (p.z > lkA.z1 + 3 || p.z < lkA.z0 - 3) continue; const c = Math.abs(p.z - zl); if (c < cost) { cost = c; next = p; } }
            }
            if (band && !next) for (const p of plan.plats) { if (p.z > band.lk.z1 + 1 || p.z < band.lk.z0 - 1) continue; const c = Math.abs(p.z - band.zLand); if (c < cost) { cost = c; next = p; far = true; } }
            if (!next) for (const p of plan.plats) { if (p === on || p.z > b.z - 1 || (runEnd && p.z > runEnd.z - runEnd.sz / 2) || (lkA && (p.z < lkA.z0 - 3 || p.z > lkA.z1 + 3))) continue; const c = (b.z - p.z) + 1.6 * Math.abs(p.x - b.x); if (c < cost) { cost = c; next = p; } }
            // past the last platform: the far shore, straight ahead
            const lk = lkA || plan.lakes[0];
            if (!next && lk && b.z > lk.z0) next = { x: on ? on.x : b.x, z: lk.z0 - 5, sx: 30, sz: 10, top: 0 };
            P.pTarget = next ? { k, p: next, band: far } : null;
        }
        const next = P.pTarget && P.pTarget.p;
        if (!next) return null;
        const over = !b.onGround && Math.abs(b.z - next.z) < next.sz * 0.32 && b.y - flY(next.z) > next.top - 0.3;
        if (T2 === 'bounce') return { x: next.x, jump: false, brake: over, dash: false };
        // the edge of the ground under it: its platform's far side, or the shore where the syrup starts
        const lake = lkA || plan.lakes[0], ground = on ? runEnd.z - runEnd.sz / 2 : lake ? lake.z1 : b.z - 50, toEdge = b.z - ground;
        const reach = P.v * 0.79, toNext = b.z - (next.z + next.sz / 2);
        // (a run that goes right onto the far bank needs no jump off its end)
        const bank = !!on && !!lake && ground <= lake.z0 + 1.2;
        const jump = b.onGround && (P.pTarget.band && band ? b.z - band.off < Math.max(0.6, P.v * 0.02) : (sw || (!bank && (toEdge < Math.max(0.9, P.v * 0.04) || (toNext < reach * 0.55 && toNext > 0.5)))));
        return { x: on ? (toEdge > Math.max(6, P.v * 0.2) ? look.x : clamp(next.x, runEnd.x - runEnd.sx / 2 + 1, runEnd.x + runEnd.sx / 2 - 1)) : next.x, jump, hold: jump || !b.onGround, brake: over, dash: false };
    }
    if (T2 === 'flood') {
        const o = plan.list.find((x) => x.kind === 'flood');
        if (!o || b.z > o.z1 + 8 || b.z < o.z0 - 2) return null;
        const on = b.onGround ? plan.plats.find((p) => onPlat(p, b.x, b.z, 0.2) && b.y - flY(p.z) > p.top - 0.6) : null;
        let next = null, nd = 1e9;
        for (const p of plan.plats) { const ahead = b.z - p.z; if (p === on || ahead < 2 || ahead > 140) continue; const c = ahead + Math.abs(p.x - b.x) * 0.6; if (c < nd) { nd = c; next = p; } }
        const dry = floodDry(o, nowS), v = Math.max(10, P.v), need = next ? (b.z - next.z) / v + 0.7 : 99;
        // on a pillar with not enough dry floor left to reach the next one: it waits up there
        if (on && dry < need) return { x: on.x, jump: false, brake: true, dash: false };
        // the next pillar (onto it with a jump: it stands higher than a step); none left: the far door
        if (next) { const d = b.z - (next.z + next.sz / 2); return { x: next.x, jump: b.onGround && d < Math.max(2.6, P.v * 0.1) && d > -next.sz / 2, hold: true, dash: dry > need + 0.6 }; }
        return null;
    }
    if (T2 === 'vbridge') {
        const o = plan.list.find((x) => x.kind === 'vbridge');
        if (!o || b.z < o.z0 - 3 || b.z > o.z1 + 40) return null;
        const zt = b.z - Math.max(3, P.v * 0.12);
        let best = o.tiles[0];
        for (const q of o.tiles) if (Math.abs(q.z - zt) < Math.abs(best.z - zt)) best = q;
        if (b.z > o.z1 + 0.2) {
            // (on the near bank: a couple of studs short of the lava until it will stand long enough)
            const go = vbridgeMakes(o, o.z1 + 2, P.v, nowS);
            if (!go && b.z < o.z1 + 7) return { x: o.tiles[0].x, jump: false, brake: true, dash: false };
            return { x: o.tiles[0].x, jump: false, dash: go };
        }
        return { x: best.x, jump: false, dash: true };
    }
    if (T2 === 'blink') {
        const o = plan.list.find((x) => x.kind === 'blink');
        if (!o || !o.rows.length || b.z > o.rows[0].z + BLINK.s * 3) return null;
        const zt = b.z - Math.max(3, P.v * 0.12);
        let best = o.rows[0], bi = 0;
        o.rows.forEach((r2, i) => { if (Math.abs(r2.z - zt) < Math.abs(best.z - zt)) { best = r2; bi = i; } });
        // the row under you and the next few: is the wave there now, or there by the time you'd reach it?
        let jump = false;
        if (b.onGround) {
            const look = Math.max(BLINK.s * 1.6, P.v * 0.16);
            o.rows.forEach((r2, i) => { const d = b.z - r2.z; if (d > -BLINK.s * 0.6 && d < look && (!blinkOn(o, i, nowS) || !blinkOn(o, i, nowS + Math.max(0, d) / Math.max(8, P.v) + 0.08))) jump = true; });
        }
        return { x: best.x, jump, hold: jump || !b.onGround, dash: false };
    }
    if (T2 === 'crumble') {
        // along the bridge: its middle a little way ahead (further the faster it goes)
        const o = plan.list.find((x) => x.kind === 'crumble');
        if (!o || !o.path.length) return null;
        const zt = b.z - Math.max(3, P.v * 0.12);
        let best = o.path[0];
        for (const r2 of o.path) if (Math.abs(r2.z - zt) < Math.abs(best.z - zt)) best = r2;
        return { x: best.x, jump: false, dash: false };
    }
    if ((T2 === 'walls' || T2 === 'boss') && fx) {
        // dash into a jelly wall just ahead
        const wl = fx.walls.find((x) => x.k === k && fx.wallUp(x, t) && b.z - x.o.z > 0 && b.z - x.o.z < 9);
        if (wl) return { x: 0, jump: false, dash: true };
        if (T2 === 'walls') return { x: 0, jump: false, dash: false };
    }
    if (T2 === 'sweeper' || T2 === 'boss' || T2 === 'bridge' || T2 === 'gauntlet') {
        // flying a laser strip from one walkway to the next: on to where it means to come down
        if (!b.onGround && P.pTarget && P.pTarget.k === k && P.pTarget.band) return { x: P.pTarget.p.x, jump: false, dash: false };
        // a laser sweep: over to the side where its beam comes at you head-on (on the other it follows you along, and can sit on
        // you through a whole jump); jump a bar about to sweep through where you are; and where the floor goes on beyond it and
        // you're fast enough to clear its whole circle in one jump, take off at its edge (as a player does). No dashing through a
        // strip with a rift after it.
        const open = T2 === 'sweeper';
        for (const o of plan.list) {
            if (o.kind !== 'sweeper') continue;
            const rel = b.z - o.z, RR = SWEEP.r + 2, sp = Math.max(P.v, Math.hypot(b.vx || 0, b.vz || 0));
            if (rel < -RR || rel > RR + Math.max(16, P.v * 0.5)) continue;
            const dx0 = b.x - o.x, side = rel < 6 && dx0 * o.dir > 2 ? o.x + 7 * o.dir : o.x - 7 * o.dir;
            if (open && b.onGround && rel > 0 && sp * 0.66 > 34 && Math.abs(dx0) > 4.5) {
                const rad = Math.hypot(dx0, rel);
                if (rad > SWEEP.r + 0.6 && rad < SWEEP.r + 1.2 + sp * 0.09) return { x: side, jump: true, hold: true };
            }
            if (Math.abs(rel) <= RR && b.onGround) for (let j = 0; j < o.bars; j++) {
                const a = sweeperAngle(o, nowS + 0.16) + j * Math.PI / 2;
                const perp = dx0 * Math.sin(a) + rel * Math.cos(a), along = dx0 * Math.cos(a) - rel * Math.sin(a);
                if (Math.abs(along) < SWEEP.r + 1 && Math.abs(perp) < 3.2) return { x: side, jump: true, hold: true, dash: open };
            }
            return { x: side, jump: false, dash: open };
        }
        return null;
    }
    if (T2 === 'boulders') {
        // the lane whose ball has just gone by (or is furthest off)
        const o = plan.list.find((x) => x.kind === 'boulders');
        if (!o || b.z < o.z0 - 2) return null;
        let bx = b.x, best = -1e9;
        // (a lane is only as good as the worst of its steel balls: two can share one)
        const byX = new Map();
        o.lanes.forEach((lx, i) => { const z = ballZ(o, i, nowS), rel = z - b.z, score = rel > BALL.r + 2 ? 1000 - rel : -rel; byX.set(lx, Math.min(byX.has(lx) ? byX.get(lx) : Infinity, score)); });
        for (const [lx, sc] of byX) if (sc > best) { best = sc; bx = lx; }
        return { x: bx, jump: false };
    }
    if (T2 === 'gumballs') {
        // keep out from under the shadows about to land
        const o = plan.list.find((x) => x.kind === 'gumballs');
        if (!o || b.z > o.z1 + 4 || b.z < o.z0) return null;
        gumballsAt(o, nowS, pilotGum);
        let x = b.x * 0.9;
        for (const d of pilotGum) { const land = d.t0 + GUM.warn + GUM.fall - nowS; if (land < -0.1 || land > 1.1 || Math.abs(d.z - b.z) > 10) continue; x += (b.x >= d.x ? 1 : -1) * 6; }
        return { x: clamp(x, -W.halfW + 3, W.halfW - 3), jump: false };
    }
    return null;
}
// the cheapest offer in the Items Shop's stock you can afford now (or null)
function cheapestOffer() {
    const st = CF.stockFor(CF.stockSlot(net.now()), CF.stockTier(S)), slot = CF.stockSlot(net.now()), got = S.stock && S.stock.slot === slot ? S.stock.n || {} : {};
    let best = null;
    for (const o of st) { const a = CF.itemById[o.id]; if (a && (got[o.id] || 0) < o.qty && S.wins >= a.wins && (!best || a.wins < best.wins)) best = a; }
    return best;
}
function pilot() {
    const o = { mx: 0, mz: 0, jump: false, hold: false }, b = P.b, t = clockT;
    if (switching || anyPopup()) return o;
    let tgt = null;
    if (A) {
        if (A.phase !== 'play' || A.out || A.done) return o;
        const cx = laneX(A.spot), a = pilotAhead(A.plan.obs, b.z, 0);
        tgt = { x: cx + a.x, z: A.plan.finish - 4 };
        o.jump = a.jump; o.hold = a.jump || (!b.onGround && b.vy > 0);
        P.pilotDash = true;
    } else if (view) {
        // knocked out: back into the stage (a revive) as a player would, or back to Lab HQ when it can't pay
        if (reviveOpen() && t - (P.pilotRv || -9) > 1.5) { P.pilotRv = t; if ((S.freeReviveAt || 0) <= net.now() || (S.gems || 0) >= (CFG.reviveGems || 5)) actions.revive(); else actions.giveUp(); }
        if (t > pilotBuyAt) {
            pilotBuyAt = t + 1.2;
            if (rebirthPct(S) >= 100 && b.z > W.plaza.z0) net.send('rebirth', {});
            else if (QUESTS[S.qi] && QUESTS[S.qi].kind === 'hatch' && cheapestOffer()) net.send('item', { id: cheapestOffer().id });
            else if (QUESTS[S.qi] && QUESTS[S.qi].kind === 'upgrades') { const u = UPGRADES.find((x) => S.wins >= upgradeCost(x, (S.ups && S.ups[x.id]) || 0)); if (u) net.send('upgrade', { id: u.id }); }
            else if (QUESTS[S.qi] && QUESTS[S.qi].kind === 'trail' && S.wins >= 15) net.send('trail', { i: 1 });
            else if ((S.hatched || 0) < 5 && cheapestOffer() && S.wins >= cheapestOffer().wins * 2) net.send('item', { id: cheapestOffer().id });
        }
        tgt = guideTarget();
        // on a treadmill: train (sprinting) while it's short of Levels for the stage ahead
        if (P.tread >= 0 && needTraining()) { P.pilotDash = true; return o; }
        if (b.z < W.plaza.z0) {
            const k = stageAt(b.z);
            if (k >= 0 && k < WALLS_N) {
                const plan = stagePlan(S.world || 0, k), a = pilotStage(plan, b, k, t) || pilotAhead(plan.list, b.z, 0);
                tgt = { x: a.x, z: tgt.z };
                o.jump = a.jump; o.hold = a.hold ?? (a.jump || (!b.onGround && b.vy > 0)); o.brake = !!a.brake;
                P.pilotDash = a.dash ?? (plan.type !== 'walls' && plan.type !== 'boss');
                // (a spike press coming down where it's about to run: it waits for it to lift)
                if (b.onGround && pressWait(plan, b, net.now() / 1000)) { o.brake = true; o.jump = false; P.pilotDash = false; tgt = { x: b.x, z: tgt.z }; }
                // (a doorway coming up: in towards its opening in good time)
                { const lim = Math.min(doorLimit(b.z), doorLimit(b.z - Math.max(6, P.v * 0.35))) - 1.4; if (Math.abs(tgt.x) > lim) tgt = { x: Math.sign(tgt.x) * lim, z: tgt.z }; }
            }
        }
    }
    if (tgt) {
        const dx = tgt.x - b.x, dz = tgt.z - b.z, d = Math.hypot(dx, dz);
        // (heading up the Rift: mostly forward, steering to the side as it comes)
        if (d > 0.8) { if (b.z < W.plaza.z0 || A) { const sx = clamp(dx * 0.25, -1, 1), sz = dz < 0 ? -1 : 1; const l = Math.hypot(sx, sz); o.mx = sx / l; o.mz = sz / l; if (Math.abs(dz) < 2) { o.mx = dx / d; o.mz = dz / d; } } else { o.mx = dx / d; o.mz = dz / d; } }
        // in the air over where it means to land: ease off going forward (as a player does)
        if (o.brake) { o.mz = 0; o.mx = clamp(dx * 0.4, -1, 1); }
    }
    cam.yaw = A || b.z < W.plaza.z0 ? 0 : cam.yaw;
    return o;
}

// =====================================================================================
// The camera: close behind you (drag to turn, wheel / pinch to zoom); wider the faster you go
// =====================================================================================
const cam = { yaw: 0, pitch: 0.2, dist: isTouch ? 22 : 20 };
let camD = 18, camSens = 1, camSnap = true, shake = 0, fovKick = 0, speedFov = 0;
const dirV = new V3(), pivotV = new V3(), backV = new V3(), camPos = new V3(), lookV = new V3();
let pivotY = 5;
function lookDir(out_) { const p = cam.pitch + chaseCam * Math.max(0, 0.62 - cam.pitch), cp = Math.cos(p); return out_.set(-Math.sin(cam.yaw) * cp, -Math.sin(p), -Math.cos(cam.yaw) * cp); }
const LZD = SUN_DIRECTION.clone().normalize(), LX = new V3(0, 1, 0).cross(LZD).normalize(), LY = LZD.clone().cross(LX), snapV = new V3();
function snapShadow(p) {
    const c = sun.shadow.camera, texel = (c.right - c.left) / sun.shadow.mapSize.x;
    const a = Math.round(p.dot(LX) / texel) * texel, b = Math.round(p.dot(LY) / texel) * texel;
    snapV.copy(LX).multiplyScalar(a).addScaledVector(LY, b).addScaledVector(LZD, p.dot(LZD));
    sun.target.position.copy(snapV);
    sun.position.copy(snapV).addScaledVector(LZD, 200);
}
const AX = [0, 1, 2], oA = [0, 0, 0], dA = [0, 0, 0];
function rayHit(o, d, maxT) {
    let best = maxT;
    oA[0] = o.x; oA[1] = o.y; oA[2] = o.z; dA[0] = d.x; dA[1] = d.y; dA[2] = d.z;
    for (const c of P.world.solids) {
        if (c.max[1] - c.min[1] < 3 || c.max[1] < o.y + 8 || Math.max(c.max[0] - c.min[0], c.max[2] - c.min[2]) < 4) continue;
        // (a pillar right behind you doesn't pull the camera in front of your face: only what's taller than you are wide counts)
        if (Math.abs(c.min[2] - o.z) > 60 && Math.abs(c.max[2] - o.z) > 60) continue;
        let t0 = 0, t1 = best, miss = false;
        for (const a of AX) {
            if (Math.abs(dA[a]) < 1e-9) { if (oA[a] < c.min[a] || oA[a] > c.max[a]) { miss = true; break; } continue; }
            let ta = (c.min[a] - oA[a]) / dA[a], tb = (c.max[a] - oA[a]) / dA[a];
            if (ta > tb) { const q = ta; ta = tb; tb = q; }
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
            if (t0 > t1) { miss = true; break; }
        }
        if (!miss && t0 > 0 && t0 < best) best = t0;
    }
    return best;
}
// a low wall (a maze wall, a counter) between you and the camera: how high the camera has to be to look over it
function liftOver(o, c) {
    let y = c.y;
    const dx = c.x - o.x, dz = c.z - o.z;
    for (const s of P.world.solids) {
        const top = s.max[1];
        if (top >= o.y + 8 || top - s.min[1] < 3.5 || s.max[0] - s.min[0] < 5.5) continue;
        if (Math.abs(s.min[2] - o.z) > 50 && Math.abs(s.max[2] - o.z) > 50) continue;
        let t0 = 0, t1 = 1;
        if (Math.abs(dx) > 1e-6) { let a = (s.min[0] - o.x) / dx, b = (s.max[0] - o.x) / dx; if (a > b) { const q = a; a = b; b = q; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); } else if (o.x < s.min[0] || o.x > s.max[0]) continue;
        if (Math.abs(dz) > 1e-6) { let a = (s.min[2] - o.z) / dz, b = (s.max[2] - o.z) / dz; if (a > b) { const q = a; a = b; b = q; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); } else if (o.z < s.min[2] || o.z > s.max[2]) continue;
        if (t0 > t1 || t0 >= 1 || t1 <= 0) continue;
        y = Math.max(y, o.y + (top + 1.4 - o.y) / Math.max(0.14, t0));
    }
    return Math.min(y, c.y + 13);
}
let camUp = 0;
function updateCamera(dt) {
    const b = P.b, portrait = VIEW.portrait;
    chaseCam += ((chase.near && !A ? 1 : 0) - chaseCam) * (1 - Math.exp(-dt * 2.5));
    lookDir(dirV);
    // (a chase looks a little behind you, so the chaser shows under you, above the bottom HUD)
    const fx = P.vx, fz = P.vz + chaseCam * 3, gy = (b.y + (P.vy - b.y) * 0.72) + 5.2;
    if (camSnap || (pivotV.x - fx) ** 2 + (pivotV.z - fz) ** 2 > 900) { pivotV.set(fx, gy, fz); pivotY = gy; camSnap = false; }
    else {
        const kx = 1 - Math.exp(-dt * 16);
        pivotV.x += (fx - pivotV.x) * kx; pivotV.z += (fz - pivotV.z) * kx;
        pivotY += (gy - pivotY) * (1 - Math.exp(-dt * (b.onGround ? 10 : 6)));
        pivotV.y = pivotY;
    }
    backV.copy(dirV).negate();
    // (high behind you and the chaser, so it fills the bottom of the picture at your heels)
    const chaseD = chase.on ? clamp((chase.jz - b.z) * 1.2 + 17, 28, 34) : cam.dist;
    let lim = cam.dist + chaseCam * Math.max(0, chaseD - cam.dist) + (portrait ? 7 : 0) + Math.min(10, Math.max(0, b.y - P.groundY) * 0.08) + speedFov * 0.3;
    // (QA only, the store covers: camFree keeps the camera where it was asked, through whatever is in the way)
    if (!camFree) lim = Math.min(lim, rayHit(pivotV, backV, lim + 1) - 0.8);
    // the Rift's sides, a gate still shut, a race's outer rails: the camera stays on your side of them
    if (A) {
        const m = CFG.matchSpots * ARENA.laneW / 2 - 0.8;
        if (Math.abs(backV.x) > 1e-4) lim = Math.min(lim, (Math.sign(backV.x) * m - pivotV.x) / backV.x);
    } else if (pivotV.z >= W.plaza.z0 + 4 && !camFree) {
        // Lab HQ: a hall. The camera stays this side of its walls
        const Pz = W.plaza, m = 1.4;
        if (backV.x > 1e-4) lim = Math.min(lim, (Pz.x1 - m - pivotV.x) / backV.x); else if (backV.x < -1e-4) lim = Math.min(lim, (Pz.x0 + m - pivotV.x) / backV.x);
        if (backV.z > 1e-4) lim = Math.min(lim, (Pz.z1 - m - pivotV.z) / backV.z);
        else if (backV.z < -1e-4 && Math.abs(pivotV.x + backV.x * lim) > W.halfW - 0.8) lim = Math.min(lim, (Pz.z0 - 0.2 - pivotV.z) / backV.z);
    }
    if (!A && (pivotV.z - backV.z * -lim < W.plaza.z0 + 4 || pivotV.z < W.plaza.z0 + 4)) {
        const m = W.halfW - 0.8;
        if (Math.abs(backV.x) > 1e-4 && pivotV.z + backV.z * lim < W.plaza.z0 + 4) lim = Math.min(lim, (Math.sign(backV.x) * m - pivotV.x) / backV.x);
        if (backV.z < -1e-4) lim = Math.min(lim, (lockBox.z - 0.4 - pivotV.z) / backV.z);
    }
    lim = Math.max(2, lim);
    camD = lim < camD ? lim : camD + (lim - camD) * (1 - Math.exp(-dt * 4));
    camPos.copy(pivotV).addScaledVector(backV, camD);
    { const cf = flY(camPos.z) + 0.8; if (camPos.y < cf) camPos.y = cf; }
    // (over a low wall behind you, eased)
    if (!camFree) { const need = Math.max(0, liftOver(pivotV, camPos) - camPos.y); camUp += (need - camUp) * (1 - Math.exp(-dt * (need > camUp ? 9 : 3))); camPos.y += camUp; }
    if (!A && !camFree) { const hall = camPos.z > W.plaza.z0 - 1.5 && Math.abs(camPos.x) > W.halfW, top = (hall || camPos.z > W.plaza.z0 + 2 ? ROOM.lobbyH : flY(camPos.z) + ROOM.h) - 1.4; if (camPos.y > top) camPos.y = top; }
    camera.position.copy(camPos);
    camera.lookAt(lookV.copy(camPos).addScaledVector(dirV, 30));
    if (cine.on && !camFree) { if (clockT - cine.t0 > CINE_SECS + 0.4) cineEnd(); else { cineCamera(camera.position, lookV); camera.lookAt(lookV); shake = Math.max(shake, cine.why === 'monster' ? 0.35 : 0.2); } }
    if (shake > 0.001) { const s = shake * shake * 0.8; camera.position.x += (RND() * 2 - 1) * s; camera.position.y += (RND() * 2 - 1) * s; shake = Math.max(0, shake - dt * 2.4); }
    // every takeoff and dash widens the view a touch, easing back; and the faster you run, the wider it stays
    fovKick = Math.max(0, fovKick - dt * 9);
    const hv = Math.hypot(b.vx, b.vz), sfTarget = clamp((hv - 22) * 0.16, 0, 9);
    speedFov += (sfTarget - speedFov) * Math.min(1, dt * 2.5);
    const want = (portrait ? 86 : 70) + fovKick + speedFov;
    if (Math.abs(camera.fov - want) > 0.01) { camera.fov += (want - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    if (me) me.root.visible = camD > 2.2 && !(cine.on && cine.why === 'monster');
    // (anything between you and the camera dithers away round you)
    seeAt(renderer, camera, P.vx, P.vy, P.vz, !camFree && !!view && !A && !switching && !cine.on);
}

// =====================================================================================
// Input
// =====================================================================================
const keys = {};
const touchMove = { x: 0, y: 0 };
let running = false, touchJump = false;
actions.onPanel = (open, kind) => {
    for (const k in keys) keys[k] = false; touchJump = false; P.holdDash = false;
    // (knocked out: Boxity's death screen is what's up; endDeath reports play again)
    if (!running || P.dead) return;
    if (open) { adNow(kind === 'results' ? 'results' : 'panel'); BX.gameplayEnd(); } else { adNow(); BX.gameplayStart(); }
};
// which of the declared screens is up now (Boxity puts its banners round it; gameplay has none: the developer's choice).
// A knocked-out player's death screen draws over these
let adShown = '';
function adNow(kind) {
    const k = kind || (A && A.phase === 'wait' ? 'lobby' : 'gameplay');
    if (k === adShown) return;
    adShown = k;
    BX.adScreen(k);
}
addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); if (e.key === 'Escape') closeTop(); return; }
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
    if (!running) return;
    if (e.code === 'Escape' && !e.repeat) { if (battleResultsHide()) return; if (closeTop()) return; if (BX.isEmbedded()) BX.showPortalMenu(); else openPanel('settings'); return; }
    keys[e.code] = true;
    if (e.repeat || anyPopup()) return;
    if (e.code === 'Space') P.jumpPress = clockT;
    // (E: the revive offer first, while it's up; else what you're next to)
    if (e.code === 'KeyE') { if (!A && reviveOpen()) actions.revive(); else if (activePrompt) usePrompt(); }
    if (e.code === 'KeyR' && reviveOpen()) { actions.giveUp(); return; }
    if (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') dash();
    if (e.code === 'KeyM') actions.toggleSound();
    if (A) return;
    if (e.code === 'KeyR') goTo('spawn');
    if (e.code === 'KeyB') goStage();
    if (e.code === 'KeyQ') openPanel('quests');
    if (e.code === 'KeyC') openPanel('spin');
    if (e.code === 'KeyG') openPanel('shop');
    if (e.code === 'KeyT') openPanel('tele');
    if (e.code === 'KeyJ') openPanel('inv');
    if (e.code === 'KeyU') openPanel('work');
    // (never P: on CrazyGames it opens Boxity's pause menu)
    if (e.code === 'KeyV') pressPlay();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; touchJump = false; drags.clear(); pinchD = 0; P.holdDash = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const drags = new Map();
let pinchD = 0, holdId = null;
canvas.addEventListener('pointerdown', (e) => {
    canvas.focus();
    if (!running || anyPopup()) return;
    canvas.setPointerCapture(e.pointerId);
    drags.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, at: performance.now() });
    if (drags.size === 2) { const [a, b] = [...drags.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); P.holdDash = false; holdId = null; }
    // a click on the world on a treadmill is a sprint (held: keep sprinting). The right button is only ever the camera
    else if (e.button === 0 && P.tread >= 0) { dash(); holdId = e.pointerId; P.holdDash = true; }
});
canvas.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId);
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 6) { d.moved = true; if (holdId === e.pointerId) { holdId = null; P.holdDash = false; } }
    if (drags.size === 2) {
        const [a, b] = [...drags.values()], nd = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchD) cam.dist = clamp(cam.dist * pinchD / Math.max(20, nd), 10, 46);
        pinchD = nd;
    } else if (d.moved) {
        const k = (e.pointerType === 'touch' ? 0.0068 : 0.0045) * camSens;
        cam.yaw -= (e.clientX - d.x) * k;
        cam.pitch = clamp(cam.pitch + (e.clientY - d.y) * k, -0.5, 1.3);
    }
    d.x = e.clientX; d.y = e.clientY;
});
const endDrag = (e) => { drags.delete(e.pointerId); if (drags.size < 2) pinchD = 0; if (holdId === e.pointerId) { holdId = null; P.holdDash = false; } };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist + Math.sign(e.deltaY) * 2, 10, 46); e.preventDefault(); }, { passive: false });
(function touchControls() {
    const stick = $('#stick'), knob = $('#knob');
    let id = null, rect = null;
    const set = (e) => {
        const r = rect;
        let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const max = r.width / 2, l = Math.hypot(dx, dy);
        if (l > max) { dx *= max / l; dy *= max / l; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        touchMove.x = dx / max; touchMove.y = dy / max;
    };
    stick.addEventListener('pointerdown', (e) => { id = e.pointerId; rect = stick.getBoundingClientRect(); stick.setPointerCapture(id); set(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; touchMove.x = touchMove.y = 0; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    const jb = $('#jumpBtn'), wb = $('#lickBtn');
    jb.addEventListener('pointerdown', (e) => { e.preventDefault(); jb.setPointerCapture(e.pointerId); P.jumpPress = clockT; touchJump = true; jb.classList.add('on'); });
    const jEnd = () => { touchJump = false; jb.classList.remove('on'); };
    jb.addEventListener('pointerup', jEnd); jb.addEventListener('pointercancel', jEnd);
    wb.addEventListener('pointerdown', (e) => { e.preventDefault(); wb.setPointerCapture(e.pointerId); wb.classList.add('on'); dash(); P.holdDash = true; });
    const wEnd = () => { wb.classList.remove('on'); P.holdDash = false; };
    wb.addEventListener('pointerup', wEnd); wb.addEventListener('pointercancel', wEnd);
})();

// A button: a click. A browser makes no click for a second finger, though, and a thumb on the stick is the first: then the lift of
// that finger is the tap.
let touchesDown = 0;
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchesDown++; }, true);
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerType === 'touch') touchesDown = Math.max(0, touchesDown - 1); }, true);
addEventListener('blur', () => { touchesDown = 0; });
function tapOn(el, fn) {
    let id = null, at = 0;
    el.addEventListener('pointerdown', (e) => { id = e.pointerType === 'touch' && touchesDown > 1 ? e.pointerId : null; });
    el.addEventListener('pointerup', (e) => {
        if (e.pointerId !== id) return;
        id = null;
        const r = el.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { at = performance.now(); fn(); }
    });
    el.addEventListener('pointercancel', () => { id = null; });
    el.addEventListener('click', () => { if (performance.now() - at > 700) fn(); });
}
actions.tapOn = tapOn;
// ----- proximity prompts (the Shoe Shop, the Upgrades, the portal, the gate, a Rift Core, a treadmill with a price) -----
let activePrompt = null, promptX = -1, promptY = -1;
const pv = new V3();
function updatePrompt() {
    let best = null, bd = 1e9;
    const b = P.b;
    // (Lab HQ's prompts in Lab HQ; a stage's own, its SKIP STAGE pad, on the Test Track)
    if (!A && !anyPopup() && P.tread < 0 && !P.dead) { const hub = b.y < 6 && b.z > W.plaza.z0 - 4; for (const p of prompts) { if (!!p.course === hub || (p.on && !p.on()) || (p.course && Math.abs(b.y - p.pos.y) > 5)) continue; const d = Math.hypot(p.pos.x - b.x, p.pos.z - b.z); if (d < p.r && d < bd) { bd = d; best = p; } } }
    activePrompt = best;
    const el = $('#promptBtn');
    if (!best) { if (!el.hidden) el.hidden = true; return; }
    pv.copy(best.pos).setY(best.pos.y + 6).project(camera);
    if (pv.z > 1) { el.hidden = true; return; }
    el.hidden = false;
    const lbl = best.label();
    if ($('#promptTxt').textContent !== lbl) $('#promptTxt').textContent = lbl;
    const px = Math.round(clamp((pv.x + 1) / 2, 0.24, 0.76) * VIEW.w), py = Math.round(clamp((1 - pv.y) / 2, 0.24, 0.74) * VIEW.h);
    if (px !== promptX || py !== promptY) { promptX = px; promptY = py; el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -110%)`; }
}
function usePrompt() { if (activePrompt) { sfx('click'); activePrompt.act(); } }
tapOn($('#promptBtn'), usePrompt);

// ----- controller -----
let padMode = false, padSeen = 0, padTipsShown = false, padMenu = false, padHud = false;
function setPadMode(on) {
    if (padMode === on) return;
    padMode = on;
    document.body.classList.toggle('pad', on);
    $('#promptBtn').querySelector('kbd').textContent = on ? 'Y' : 'E';
    if (!on) { padNav.clear(); setPadMenu(false); }
    else if (running && !padTipsShown) { padTipsShown = true; showTips(); }
}
function setPadMenu(on) {
    if (padMenu !== on) { padMenu = on; document.body.classList.toggle('padmenu', on); }
    const h = on && padNav.hud && !anyPopup();
    if (padHud !== h) { padHud = h; document.body.classList.toggle('padhud', h); }
}
// a mouse, a key, a finger: the ring and the controller's hints get out of the way until the controller's used again
const padOff = () => { if (padMode) setPadMode(false); };
addEventListener('keydown', padOff, true);
addEventListener('pointerdown', padOff, true);
addEventListener('pointermove', (e) => { if (padMode && e.pointerType === 'mouse' && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) padOff(); }, true);
onGamepadConnection((g, on) => {
    if (on) { toast('🎮 Controller ready!', '#7dff6b'); setPadMode(true); } else { toast('🎮 Controller disconnected', '#ffc27a'); setPadMode(false); }
});
const ZOOMS = [14, 20, 30];
function padButtons(dt) {
    if (!pad.connected) return;
    if (pad.lastUsed !== padSeen) {
        padSeen = pad.lastUsed;
        setPadMode(true);
        // a button on a controller doesn't count as a tap for the browser's sound rules everywhere
        if (pad.pressed.size && audioSuspended()) resumeAudio();
    }
    if (!running) return;
    const menu = padNav.frame(performance.now(), dt, padMode);
    setPadMenu(!!menu && padMode);
    if (!padMode) return;
    if (pad.pressed.has('START')) { if (!closeTop()) openPanel('settings'); return; }
    if (menu === 'back') { closeTop(); return; }
    if (menu) return;
    if (pad.pressed.has('A')) P.jumpPress = clockT;
    if (pad.pressed.has('X') || pad.pressed.has('RT') || pad.pressed.has('LT')) dash();
    for (const d of ['UP', 'DOWN', 'LEFT', 'RIGHT']) if (pad.pressed.has(d)) { padNav.enterHud(d); return; }
    if (pad.pressed.has('R3')) { const i = ZOOMS.findIndex((z) => z >= cam.dist - 0.5); cam.dist = ZOOMS[(i + 1) % ZOOMS.length] || ZOOMS[0]; }
    if (A) return;
    if (pad.pressed.has('Y')) { if (reviveOpen()) actions.revive(); else if (activePrompt) usePrompt(); else goStage(); }
    if (pad.pressed.has('LB')) pressPlay();
    if (pad.pressed.has('BACK')) openPanel('quests');
    if (pad.pressed.has('L3')) goTo('spawn');
}

// =====================================================================================
// Everyone else in your world or your race (smoothed on the server's clock)
// =====================================================================================
const remotes = new Map();
const smp = { x: 0, y: 0, z: 0, ry: 0, a: 0, speed: 0 };
class Remote {
    constructor(p, id) {
        this.id = id;
        this.char = new Char({ name: p.name, lv: p.lv, tr: p.title });
        this.char.setAvatar(p.av);
        this.av = p.av; this.track = new Track(); this.air = false; this.prevY = p.y; this.vy = 0; this.minVy = 0; this.here = false;
        this.team = new Team(); this.treadK = 0; this.treadI = -1; this.shoe = -1; this.p = p;
    }
    update(p, dt, t) {
        this.p = p;
        this.track.push(p.t, p.x, p.y, p.z, p.ry, p.anim);
        const matchNow = A ? A.id : 0;
        this.here = p.match === matchNow && (matchNow > 0 || p.world === S.world);
        if (!this.here || switching) { this.char.setVisible(false); this.onGround = false; return; }
        const rt = net.now() - this.track.delayFor(dt);
        if (!this.track.sample(rt, smp, dt)) { smp.x = p.x; smp.y = p.y; smp.z = p.z; smp.ry = p.ry; smp.a = p.anim; smp.speed = 0; }
        // past a gate that's shut for you, in your world: out of sight anyway, the barrier's in the way
        const behind = !A && smp.z < lockBox.z - 8;
        const air = smp.a === 2, vy = dt > 0 ? (smp.y - this.prevY) / dt : 0;
        this.vy += (vy - this.vy) * Math.min(1, dt * 12);
        if (air) this.minVy = Math.min(this.minVy, this.vy);
        if (this.air && !air) { this.char.squash(0.6); this.minVy = 0; }
        if (!this.air && air && this.vy > 3) this.char.stretch(0.5);
        this.air = air; this.prevY = smp.y;
        if (p.av !== this.av) { this.av = p.av; this.char.setAvatar(p.av); }
        if (p.shoe !== this.shoe && this.char.setShoe) { this.shoe = p.shoe; this.char.setShoe(p.shoe); }
        // (their tag, when something on it has changed)
        const raceId = A ? A.id : 0;
        // (in Lab HQ and on the Test Track their lab on top; in a race their lane's colour)
        if (p.lv !== this.tagLv || p.name !== this.tagName || p.title !== this.tagTr || raceId !== this.tagRace || p.lab !== this.tagLab) { this.tagLv = p.lv; this.tagName = p.name; this.tagTr = p.title; this.tagRace = raceId; this.tagLab = p.lab; this.char.setLabel(p.name, p.lv, p.title, A ? SPOT_CSS[A.names.find((n) => n.n === p.name)?.spot ?? 0] : undefined, A ? undefined : p.lab); }
        this.char.setTrail(p.trail); this.char.setAura(p.aura);
        // (right up against the camera a rival would fill the screen and hide you: they aren't drawn there)
        const d2 = camera.position.distanceToSquared(FX.tmpV.set(smp.x, smp.y + 3, smp.z)), near = !behind && d2 < (lowQ ? 150 * 150 : 240 * 240) && d2 > 64;
        this.char.setVisible(near);
        if (near) {
            this.char.fitLabel(Math.sqrt(d2));
            const far = d2 > 90 * 90;
            // on a treadmill: on the belt, running in place
            const tread = p.post !== 255 && p.anim === 3;
            this.treadK += ((tread ? 1 : 0) - this.treadK) * Math.min(1, dt * 8);
            if (tread) this.treadI = p.post;
            let x = smp.x, y = smp.y, z = smp.z, ry = smp.ry;
            if (this.treadK > 0.01 && this.treadI >= 0) {
                const s = postSpot(this.treadI), e = this.treadK;
                x += (s.x - x) * e; y += (0.55 - y) * e; z += (s.z + 1 - z) * e; ry = lerpA(ry, Math.PI, e);
            }
            const down = smp.a === 4, spd = this.treadK > 0.35 ? 22 : smp.speed;
            // (on keys: on the pressed key's top, like you)
            if (!air && !A && view && view.jelly) { const top = this.treadK > 0.3 ? null : view.jelly.keyTopAt(x, z, FOOT); this.rideT = rideOn(top, y - flY(z)); }
            this.ride = (this.ride || 0) + ((this.rideT || 0) - (this.ride || 0)) * Math.min(1, dt * 20);
            y += this.ride;
            const q = remSt; q.x = x; q.y = y; q.z = z; q.ry = ry; q.air = air && this.treadK < 0.3; q.moving = ((smp.a === 1 || smp.speed > 2) || this.treadK > 0.35) && !down; q.speed = spd; q.vy = this.vy; q.far = far; q.pose = down ? 'down' : null; q.lick = 0; q.sprint = spd > 30;
            this.char.update(dt, t, q);
            if (!far && !A) { this.team.set(p.team); this.team.update(dt, t, smp.x, smp.y, smp.z, this.char.root.rotation.y, q.moving); }
            if (!far && q.moving && !q.air && d2 < 60 * 60 && t - (this.sndT || -9) > 0.28) {
                this.sndT = t;
                if (d2 < 40 * 40) playAsmr('step', 0.12 * (1 - Math.sqrt(d2) / 45), 0.95 + RND() * 0.2, panOf(x, z));
            }
            this.x = x; this.y = y; this.z = z;
        }
        this.onGround = !air;
    }
    dispose() { this.char.dispose(); }
}
const seenIds = new Set();
function syncRemotes(dt, t) {
    const room = net.room;
    if (!room || !room.state || !room.state.players) return;
    seenIds.clear();
    room.state.players.forEach((p, id) => {
        if (id === room.sessionId) {
            if (S.name !== p.name || S.lab !== p.lab || S.labPtsRound !== p.pts) { const labChanged = S.lab !== undefined && S.lab !== p.lab; S.name = p.name; S.lab = p.lab; S.labPtsRound = p.pts; myLabel(); if (labChanged) labJoined(false); }
            return;
        }
        seenIds.add(id);
        let r = remotes.get(id);
        if (!r) { r = new Remote(p, id); remotes.set(id, r); }
        r.update(p, dt, t);
    });
    for (const [id, r] of remotes) if (!seenIds.has(id)) { r.dispose(); remotes.delete(id); }
}

// =====================================================================================
// HUD buttons
// =====================================================================================
let switching = false;
// (the button lets go of the keyboard: SPACE jumps, it never presses the last button clicked again)
const bind = (sel, fn) => { const el = $(sel); tapOn(el, () => { sfx('click'); el.blur(); fn(); }); };
// the left column's big buttons
bind('#bRebirth', () => openPanel('rebirth'));
bind('#bWork', () => openPanel('work'));
bind('#bPals', () => openPanel('inv'));
bind('#bTele', () => openPanel('tele'));
bind('#bSound', () => actions.toggleSound());
bind('#bTread', () => actions.toTread());
let treadAskAt = -9;
actions.toTread = () => { if (A || P.dead) return; treadAskAt = clockT; goTo('post'); toast('🏃 To your best treadmill!', '#7af4ff'); };
// the round ones up top
bind('#bQuests', () => openPanel('quests'));
bind('#bDQ', () => openPanel('quests'));
bind('#bDaily', () => openPanel('daily'));
bind('#bSpin', () => openPanel('spin'));
bind('#bCodes', () => openPanel('shop', 'codes'));
bind('#bSettings', () => openPanel('settings'));
// the right column, top right
bind('#bShop', () => openPanel('shop'));
bind('#bX2', () => { if (S.x2) { toast('⚡ 2X SPEED is on: ' + Math.ceil(((S.x2Until || 0) - net.now()) / 60000) + ' min left', '#7dff6b'); return; } askConfirm('⚡', '2X SPEED', 'Double Speed from every step for ' + CFG.boostP2Mins + ' minutes' + (BX.adsAvailable() ? ' (or ' + CFG.adX2Mins + ' minutes for a short ad)' : '') + '.', '💎 ' + CFG.boostP2Gems, () => net.send('x2', {}), BX.adsAvailable() ? { label: '▶ FREE', act: () => actions.adX2() } : null); });
bind('#bGift', () => openPanel('gifts'));
bind('#bPlay', () => pressPlay());
// x2 WINS (Gems), STATS, the bar's + (Upgrades), the three +SPEED buttons (Gems), SKIP the stage you're in (Gems)
const askW2 = () => { if ((S.w2Until || 0) > net.now()) { toast('🏆 x2 WINS is on: ' + Math.ceil(((S.w2Until || 0) - net.now()) / 60000) + ' min left', '#7dff6b'); return; } askConfirm('🏆', 'x2 WINS', 'Double the Wins from every door for ' + CFG.boostW2Mins + ' minutes.', '💎 ' + CFG.boostW2Gems, () => net.send('w2', {})); };
bind('#bW2', askW2);
bind('#bStats', () => openPanel('stats'));
bind('#bLvPlus', () => openPanel('work'));
for (let i = 0; i < 3; i++) bind('#sp' + i, () => {
    const k = (CF.SPEED_PACKS || [])[i];
    if (!k) return;
    const n = fmt(CF.rewardSpeed({ speed: k.sp }, S.lv));
    askConfirm('⚡', '+' + n + ' SPEED', 'Get ' + n + ' Speed (and as much XP) right now.', '💎 ' + k.gems, () => net.send('spack', { i }));
});
const askSkip = () => { if (A || P.dead) return; askConfirm('⏩', 'SKIP THIS STAGE?', 'Jump straight past this stage\'s door (it pays no Wins).', '💎 ' + (CFG.skipGems || 8), () => net.send('skip', {}), BX.adsAvailable() ? { label: '▶ FREE', act: () => actions.adSkip() } : null); };
bind('#bSkip', askSkip);
bind('#questLine', () => openPanel('quests'));
bind('#winsBox', () => openPanel('boards'));
bind('#gemsBox', () => openPanel('shop'));
bind('#rvBtn', () => actions.revive());
bind('#rvAd', () => actions.adRevive());
bind('#rvHome', () => actions.giveUp());
bind('#qCancel', () => net.send('unplay', {}));
bind('#bQuit', () => askConfirm('🏳️', 'Leave the race?', 'A bot takes your place and you get no prize.', 'Leave', () => net.send('quit', {})));
// Custom Speed: type a walking speed (up to the top your Level gives), OK or Enter. The keys go to the box, never to your feet; a phone
// shows its number pad
(function customSpeed() {
    const box = $('#csIn');
    const apply = (quiet) => {
        const v = parseInt(box.value, 10), top = maxWalk(S);
        if (!isFinite(v)) { updateHud(); return; }
        const c = clamp(v, 8, Math.floor(top));
        // (your top speed: 0, so it keeps up with your Level)
        S.cs = c >= Math.floor(top) ? 0 : c;
        storageSet('frk1_cs', String(S.cs));
        box.value = String(Math.round(walkTop()));
        updateHud();
        if (quiet === true) return;
        toast('🏃 Walking speed: ' + Math.round(walkTop()) + (S.cs ? '' : ' (your max)'), '#7af4ff');
    };
    box.addEventListener('focus', () => { for (const k in keys) keys[k] = false; touchJump = false; P.holdDash = false; box.select(); });
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { apply(); box.blur(); } else if (e.key === 'Escape') { box.blur(); updateHud(); } });
    box.addEventListener('input', () => { const d = box.value.replace(/\D/g, '').slice(0, 3); if (d !== box.value) box.value = d; });
    box.addEventListener('change', apply);
    tapOn($('#csOk'), () => { sfx('click'); apply(); box.blur(); });
    // − / + (touch screens): a step a tap, held it keeps going; applied at once, the box shows the speed
    const step = (d) => { const top = Math.floor(maxWalk(S)), v = clamp((parseInt(box.value, 10) || Math.round(walkTop())) + d, 8, top); box.value = String(v); apply(true); sfx('tick'); };
    for (const [id, d] of [['#csDn', -1], ['#csUp', 1]]) {
        const el = $(id); let t0 = 0, t1 = 0;
        const stop = () => { clearTimeout(t0); clearInterval(t1); };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); stop(); step(d); t0 = setTimeout(() => { t1 = setInterval(() => step(d), 70); }, 380); });
        for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, stop);
        el.addEventListener('click', (e) => { if (e.detail === 0) step(d); });
    }
})();
function goStage() {
    if (A || P.dead) return;
    if (S.inGauntlet) actions.toTread(); else goTo('stage', frontier());
}
function fadeOut() { $('#fade').style.opacity = 1; return sleep(260); }
function fadeIn() { $('#fade').style.opacity = 0; }
let showFps = false;
actions.fpsOn = () => showFps;
actions.toggleFps = () => { showFps = !showFps; $('#fps').hidden = !showFps; };
let boards = { wins: [], speed: [], race: [] };
actions.boards = () => boards;
actions.world = (w) => { if (w === S.world) { closeTop(); goTo('spawn'); return; } net.send('world', { w }); };
actions.toggleMusic = () => toggleMusic();
actions.toggleSound = () => { const on = toggleSound(); toast(on ? '🔊 Sound on' : '🔇 Sound off', '#7de8ff'); updateHud(); };
// the revive offer taken (the server says yes: 'revived'; no Gems: 'broke')
let reviveAskAt = -9;
actions.revive = () => {
    if (!reviveOpen() || A || deathBusy || deathCount > 0) return;
    const free = (S.freeReviveAt || 0) <= net.now(), cost = CFG.reviveGems || 5;
    // (short of Gems: say so here, before the death screen is let go)
    if (!free && (S.gems || 0) < cost) { sfx('denied'); toast('💎 Not enough Gems to revive: ' + (cost - (S.gems || 0)) + ' more', '#ff9a8a'); return; }
    if (!deathGo()) return;
    deathBusy = true; reviveAskAt = clockT;
    reviveBusy('Reviving…');
    askRevive('revive', {});
};
// a rewarded ad for a FREE revive: the server checks Boxity's token before it revives you
let adAsking = false;
actions.adRevive = async () => {
    if (!reviveOpen() || A || deathBusy || adAsking || deathCount > 0) return;
    if (!BX.adsAvailable()) { toast('No ad right now: try again later!', '#ff9a8a'); return; }
    adAsking = true;
    const r = await BX.showRewarded('revive');
    adAsking = false;
    if (!(r && r.status === 'completed' && r.rewardToken)) { toast('No ad was watched: try again later!', '#ff9a8a'); return; }
    if (!reviveOpen() || !deathGo()) return;
    deathBusy = true; reviveAskAt = clockT;
    reviveBusy('Reviving…');
    // (a reward token is good once: never sent twice; no answer and it's back to Lab HQ)
    askRevive('adrevive', { token: r.rewardToken });
};
// back to Lab HQ (the server has you there already)
actions.giveUp = () => {
    if (!reviveOpen() || deathBusy || deathCount > 0) return;
    if (!deathGo()) return;
    net.send('respawn', {});
    toHQ();
};
function toHQ() {
    endDeath(true);
    teleport(W.spawn.x, 0, W.spawn.z, Math.PI);
    P.shieldUntil = clockT + SHIELD;
    sfx('respawn');
}
// a FREE skip for an ad, x2 Speed for an ad (both granted on the server once Boxity's token checks out)
actions.adsOk = () => BX.adsAvailable();
actions.adSkip = async () => {
    if (A || P.dead || adAsking) return;
    if (!BX.adsAvailable()) { toast('No ad right now: try again later!', '#ff9a8a'); return; }
    adAsking = true;
    const r = await BX.showRewarded('skip-stage');
    adAsking = false;
    if (r && r.status === 'completed' && r.rewardToken) { flushSteps(); net.send('adskip', { token: r.rewardToken }); } else toast('No ad was watched: try again later!', '#ff9a8a');
};
actions.adX2 = async () => {
    if (adAsking) return;
    if (!BX.adsAvailable()) { toast('No ad right now: try again later!', '#ff9a8a'); return; }
    adAsking = true;
    const r = await BX.showRewarded('x2-speed');
    adAsking = false;
    if (r && r.status === 'completed' && r.rewardToken) net.send('adx2', { token: r.rewardToken }); else toast('No ad was watched: try again later!', '#ff9a8a');
};
actions.openBoard = (id) => { if (!BX.openLeaderboard(id || 'wins')) toast('The full leaderboards are on Bloxity', '#ffffff'); };
actions.myZ = () => P.b.z;
addEventListener('resize', () => measureHud());

// =====================================================================================
// Networking
// =====================================================================================
const BLOXITY_GAME_ID = import.meta.env.VITE_BLOXITY_GAME_ID || '';
// Hosted on Boxity: every connect resolves a pod through the Boxity matchmaker (never the fixed <id>.host route), a new Client from each
// answer, retried with a backoff while a server wakes up (up to a minute). Locally: the server that serves the page (or the dev server's
// game port). The page never works out where it is from its own address: Boxity tells it (BX.env()).
let relayId = '';
async function serverEndpoint() {
    if (BLOXITY_GAME_ID && BX.bloxity.available()) {
        const t0 = Date.now();
        let wait = 1200;
        while (Date.now() - t0 < 60000) {
            const r = await BX.resolveEndpoint(BLOXITY_GAME_ID);
            if (r && r.endpoint) { relayId = r.roomId || ''; if (r.cold) loadingText('Waking up a server…'); return r.endpoint; }
            loadingText('Waking up a server…');
            await sleep(wait); wait = Math.min(8000, wait * 1.6);
        }
        throw new Error('the Boxity matchmaker did not answer');
    }
    // (VITE_SERVER_URL: local test runs only, a game server on another local port)
    return import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3261` : location.origin);
}
// a room by its id (?roomId= from Boxity's Open Rooms, a friend's invite, a CrazyGames invite): 'relay~colyseus' joins that pod's room
// straight away; a bare id is looked up in the room directory first (a bare joinById could land on another pod)
async function joinById(roomParam, opts) {
    const [relay, rid] = roomParam.includes('~') ? roomParam.split('~') : ['', roomParam];
    if (relay) { const c = new Client(BX.env().playUrl.replace(/^http/, 'ws') + '/v1/ws/' + relay); relayId = relay; return c.joinById(rid, opts); }
    if (BLOXITY_GAME_ID) {
        const r = await fetch(BX.env().playUrl + '/v1/dir/' + BLOXITY_GAME_ID + '/list').then((x) => x.json()).catch(() => null);
        const e = r && Array.isArray(r.rooms) ? r.rooms.find((x) => x.id === rid || x.roomId === rid || x.colyseusRoomId === rid) : null;
        if (e && e.joinUrl) return new Client(e.joinUrl).joinById(rid, opts);
    }
    return null;
}
let lastMoveSent = 0, lastMoveKey = '';
function sendMove(force) {
    // (knocked out: you stay where it happened on your screen; the server has you at the spawn until you pick)
    if (switching || P.dead) return;
    const now = performance.now();
    if (!force && now - lastMoveSent < 66) return;
    const b = P.b, tread = P.tread >= 0 && P.treadK > 0.3;
    const a = tread ? 3 : !b.onGround ? 2 : P.moving ? 1 : 0;
    const m = { x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), ry: +P.facing.toFixed(3), a, v: Math.round(Math.hypot(b.vx, b.vz)) };
    if (tread) m.post = P.tread;
    const key = m.x + ',' + m.y + ',' + m.z + ',' + m.ry + ',' + a;
    if (!force && key === lastMoveKey && now - lastMoveSent < 500) return;
    lastMoveKey = key; lastMoveSent = now;
    m.ts = Math.round(net.now());
    net.send('move', m);
}
function playerUid() {
    let uid = storageGet('frk1_uid');
    if (!uid) { uid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); storageSet('frk1_uid', uid); }
    return uid;
}
// an answer from the server: its numbers, plus what you've stepped since that it hasn't seen yet
function reconcile(m) {
    if (m.ack !== undefined) while (pending.length && pending[0].s <= m.ack) pending.shift();
    let x = out.xp, n = out.n, lx = out.lx;
    for (const p of pending) { x += p.xp; n += p.n; lx += p.lx || 0; }
    S.pendXp = x; S.pendN = n; S.pendLx = lx;
    if (m.xp !== undefined) S.xp = Math.min((m.need || S.need) - 0.01, m.xp + lx);
    delete m.xp; delete m.ack;
}
let gotProfile = false, lastGems = 0, lastWins = 0, lastReb = -1, epochSet = false, connLost = false;
async function connect(name, endpoint) {
    const id = BX.identity();
    const opts = { uid: playerUid(), name: name || id.name, token: id.token, av: packAvatar(BX.currentAvatar()), save: storageGet('frk1_save') || '' };
    let room = null;
    // Boxity's Join button and invites open the game with ?roomId=: that room first (gone or full: normal matchmaking)
    const wantRoom = new URLSearchParams(location.search).get('roomId');
    if (wantRoom && !connect.tried) { connect.tried = true; try { room = await joinById(wantRoom, opts); } catch (e) { room = null; } }
    if (!room) { const url = endpoint || await serverEndpoint(); room = await new Client(url).joinOrCreate('run', opts); }
    net.room = room;
    net.bloxity = false;
    BX.updateRoom(relayId ? relayId + '~' + room.roomId : room.roomId);
    room.onMessage('hello', (m) => { net.offset = m.now - Date.now(); if (!epochSet) { epochSet = true; setEpoch(m.now - 300000); } net.bloxity = !!m.bloxity; if (m.lab !== undefined) S.lab = m.lab ? 1 : 0; pingSend(); });
    // ----- the Team Battle: a new round (the results go), a round over (the results card) -----
    room.onMessage('round', (m) => { battleResultsHide(); if (running && !A && m.round > 1) { bigText('ROUND ' + m.round + ': GO!', (CF.LABS || [])[S.lab ? 1 : 0]?.css || '#ffe24a'); sfx('go'); } });
    room.onMessage('battleEnd', (m) => {
        if (A || !running) return;
        const won = m.red + m.blue > 0 && (m.winner < 0 || m.winner === (m.lab ? 1 : 0));
        // (a panel open: the result as a toast, the card doesn't cover what you're doing)
        if (anyPopup()) {
            const L = CF.LABS || [];
            toast('⚗️ ' + (m.red + m.blue <= 0 ? 'Round over: no points' : m.winner < 0 ? "Round over: it's a draw!" : L[m.winner].name + ' WINS!') + (m.prize ? ' +' + fmt(m.prize.wins) + ' Wins' + (m.prize.gems ? ' +' + m.prize.gems + ' 💎' : '') : ''), m.winner >= 0 ? L[m.winner].css : '#ffe24a');
        } else {
            battleResults(m);
            if (!P.dead) adNow('results');
        }
        if (won && m.pts > 0) { sfx('win'); screenConfetti(lowQ ? 40 : 90); } else sfx('whoosh');
        if (m.prize && m.prize.wins) flyWins(m.prize.wins);
    });
    room.onDrop(() => { toast('📶 Connection lost: reconnecting…', '#ffe24a'); });
    room.onReconnect(() => { toast('📶 Back online!', '#7dff6b'); });
    room.onMessage('pong', onPong);
    room.onMessage('profile', (m) => {
        const first = !gotProfile;
        if (m.save) storageSet('frk1_save', m.save);
        delete m.now;
        const prevWorld = S.world, prevShoe = S.shoe;
        // (which treadmills were open: the Wins in this message may open the next one)
        const wasOpen = first ? null : POSTS.map((c, i) => postOpen(S, i));
        reconcile(m);
        Object.assign(S, m);
        if (wasOpen) for (let i = POSTS.length - 1; i > 0; i--) if (!wasOpen[i] && !POSTS[i].gems && postOpen(S, i)) { popup('🔓', 'X' + POSTS[i].mult + ' SPEED TREADMILL OPEN!', 'Every step on the ' + POSTS[i].name + ' counts x' + POSTS[i].mult + ': press Train', '#7dff6b'); sfx('reward'); break; }
        S.x2 = (S.x2Until || 0) > net.now();
        S.profileAt = Date.now();
        gotProfile = true;
        if (!first && m.gems > lastGems) { bump('#gemsBox'); sfx('gem'); }
        if (!first && m.wins > lastWins + 0.5) bump('#winsBox');
        lastGems = m.gems; lastWins = m.wins;
        if (me) { myLabel(); me.setTrail(S.trail); me.setAura(S.aura); if (prevShoe !== S.shoe && me.setShoe) me.setShoe(S.shoe); }
        setProgress();
        if (lastReb !== S.rebirths) { lastReb = S.rebirths; document.body.classList.toggle('reborn', S.rebirths > 0); }
        // a world switch made elsewhere (another tab) shows up here
        if (!first && running && !switching && !A && prevWorld !== S.world && view && view.w !== S.world) switchWorld(S.world, W.spawn.x, W.spawn.z);
        refreshPanels();
        updateHud();
    });
    // while running: only what changes then, four times a second
    room.onMessage('lite', (m) => {
        reconcile(m);
        S.lv = m.lv; S.need = m.need; S.wins = m.wins; S.totalSpeed = m.totalSpeed; S.speed = m.speed; S.steps = m.steps; S.megas = m.megas; S.cleared = m.cleared; S.escapes = m.escapes;
        if (m.qv !== undefined) S.qv = m.qv;
        if (m.sq !== undefined) S.sq = m.sq;
        if (m.bests) S.bests = m.bests;
        S.profileAt = S.profileAt || Date.now();
        updateHud();
    });
    room.onMessage('toast', (m) => toast(m.text, m.color));
    // the squad boost: players came or went
    room.onMessage('sq', (m) => { const was = S.sq || 0; S.sq = +m.sq || 0; if (gotProfile && S.sq > was) toast('🤝 Friend Bonus: +' + Math.round(S.sq * 100) + '% Speed a step!', '#7dff6b'); updateHud(); });
    // (short of Gems for a revive you just asked for: a toast, the offer stays up; anything else: the "not enough" question)
    // (short of Gems for a revive already asked for: the death screen's been let go, so it's back to Lab HQ)
    room.onMessage('broke', (m) => { if (clockT - reviveAskAt < 4 && P.dead) { sfx('denied'); toast('💎 Not enough Gems to revive' + (m.need ? ': ' + m.need + ' more' : ''), '#ff9a8a'); net.send('respawn', {}); toHQ(); } else notEnough(m); });
    // a revive ad the server couldn't check: back to Lab HQ (the death screen's been let go)
    room.onMessage('adfail', () => { if (P.dead) { net.send('respawn', {}); toHQ(); } });
    room.onMessage('code', (m) => codeResult(m));
    room.onMessage('boards', (m) => { boards = m; if (view) view.setBoards(m); if (panelIs('boards')) refreshPanels(); });
    room.onMessage('reward', (m) => { popup(m.gems && !/pc|wc/.test(m.text) ? '💎' : '🧰', m.why || 'Reward!', m.text, '#ffe24a', true); sfx('reward'); confetti(P.b); if (/wc/.test(m.text)) flyWins(8); });
    room.onMessage('levelup', (m) => {
        const was = S.lv;
        S.lv = m.lv; S.need = m.need || xpNeed(m.lv, S.rebirths); S.xp = m.xp !== undefined ? Math.min(S.need - 0.01, m.xp) : 0;
        sfx('levelup');
        levelUp(was, m.lv);
        if (me) { FX.sparkleColumn(P.b, 0x7af4ff); myLabel(); }
        updateHud();
    });
    room.onMessage('padok', (m) => onPadOk(m));
    room.onMessage('claimed', (m) => onClaimed(m));
    room.onMessage('lost', (m) => onLost(m));
    room.onMessage('warped', (m) => {
        if ((m.why === 'fell' || m.why === 'back') && P.dead) endDeath(!death);
        const tread = clockT - treadAskAt < 3;
        warpTo(m.x, m.y, m.z).then(() => { if (tread && !A) { treadAskAt = -9; const s = postSpot(bestPost()); P.walkTo = { x: s.x, z: s.z, until: clockT + 2.5 }; } });
    });
    // dead (you told it: 'fell'): the revive offer, top middle, till it runs out
    // the server's word on the offer (FREE or Gems, how long it stays open): the card says so
    room.onMessage('died', (m) => { if (A || !P.dead) return; S.freeReviveAt = m.freeAt || 0; reviveShow({ k: m.k | 0, why: deathWhy, free: !!m.free, cost: m.cost || CFG.reviveGems || 5, until: m.until || net.now() + (CFG.reviveOffer || 120) * 1000, ads: BX.adsAvailable(), count: deathCount, stage: stageName(S.world || 0, m.k | 0), hazard: WORLDS[S.world || 0].hazard2 }); });
    // revived: into the stage you died in (behind a short fade), in a bubble for a moment
    room.onMessage('revived', (m) => {
        endDeath(true);
        sfx('revive');
        P.revives = (P.revives || 0) + 1;
        warpTo(m.x, m.y || 0, m.z).then(() => { P.shieldUntil = clockT + SHIELD; bigText('STAGE ' + ((m.k | 0) + 1) + '! RUN!', '#7dff6b'); });
    });
    room.onMessage('reborn', (m) => {
        sfx('rankup');
        popup('🔄', 'REBIRTH ' + m.r + '!', 'Every step now gives x' + rebirthMult(m.r) + ' Speed and XP', '#e0a8ff');
        screenConfetti(90);
        pending.length = 0; out.n = 0; out.xp = 0; out.lx = 0; S.pendXp = 0; S.pendN = 0; S.pendLx = 0;
        P.padT.fill(-99);
        endDeath(false);
        teleport(m.x, 0, m.z, Math.PI);
        updateGates();
    });
    room.onMessage('warp', (m) => { S.world = m.w; pending.length = 0; out.n = 0; out.xp = 0; out.lx = 0; S.pendXp = 0; S.pendN = 0; S.pendLx = 0; P.padT.fill(-99); endDeath(false); switchWorld(m.w, m.x, m.z); });
    room.onMessage('spun', (m) => onSpun(m));
    room.onMessage('hatched', (m) => { hatchShow(m); });
    room.onMessage('bought', (m) => {
        sfx('buy');
        screenConfetti(60);
        if (m.what === 'upgrade') toast('⬆️ Upgraded!', '#7dff6b');
        else if (m.what === 'post') toast('🏃 The ' + POSTS[m.i].name + ' is open: go and run on it!', '#7dff6b');
        // an item from Mortis's Items Shop: what it adds, and what everything you carry adds now
        else if (m.id && CF.itemById && CF.itemById[m.id]) { const it = CF.itemById[m.id]; popup('🕯️', (m.fresh ? 'NEW! ' : '') + it.name.toUpperCase(), '+' + CF.itemPct(it) + '% Items Boost · all you carry: +' + Math.round(((m.mult || 1) - 1) * 100) + '%', '#b48aff'); refreshPanels(); }
    });
    room.onMessage('taskdone', (m) => { sfx('task'); toast('✅ Daily task done: ' + TASKS[m.k].text + '! Claim it in Quests', '#7dff6b'); });
    room.onMessage('questdone', (m) => { sfx('task'); questDone(m); if (m.wins) flyWins(m.wins); });
    room.onMessage('authed', (m) => { S.name = m.name; });
    room.onMessage('snap', (m) => { P.snaps++; teleport(m.x, m.y, m.z); });
    room.onMessage('emote', (m) => { const r = remotes.get(m.s); if (r && r.char.blox) playEmoteOn(r.char.blox, m.id); });
    room.onMessage('chat', (m) => { if (BX.hasChat()) return; const r = remotes.get(m.s); if (r) chatBubble(r.char.root, m.text); else if (m.s === room.sessionId && me) chatBubble(me.root, m.text); });
    // ----- Slime Rush -----
    room.onMessage('mQueue', (m) => {
        if (m.off) { S.queued = false; queueState(null); return; }
        const was = S.queued ? S.qFound : 0;
        S.queued = true; S.qFound = m.found;
        if (was && m.found > was) sfx('found');
        queueState(m);
    });
    room.onMessage('mStart', (m) => enterMatch(m));
    room.onMessage('mSync', (m) => { if (A && A.id === m.start.id) applySync(m); else { pendingSync = m; enterMatch(m.start); } });
    room.onMessage('mNone', (m) => { if (A) leaveMatch(m, null); });
    room.onMessage('mJoined', (m) => { toast('🏃 ' + m.name + ' joined the race!', '#7af4ff'); sfx('found'); if (A) { const n = A.names.find((x) => x.spot === m.spot); if (n) n.n = m.name; setScores(A); } });
    room.onMessage('mLeft', (m) => { toast(m.name + ' left: a bot takes over', '#c8d0dc'); });
    room.onMessage('mGo', (m) => {
        if (!A) return;
        A.phase = 'play'; A.endsAt = m.at + m.secs * 1000;
        if (!anyPopup()) adNow();
        showCount('RUN!'); setTimeout(() => showCount(null), 800);
        sfx('go');
        matchHud({ left: m.secs });
    });
    room.onMessage('mScore', (m) => { if (!A) return; A.scores = m.s; setScores(A); });
    room.onMessage('mOut', (m) => {
        if (!A) return;
        if (m.spot === A.spot) { A.out = true; sfx('caught'); rumble(0.9, 300); bigText('THE SLIME WAVE GOT YOU!', '#ff9ac8'); }
        else toast('☣️ ' + m.name + ' was caught by the slime wave!', '#ff9ac8');
        const row = A.scores.find((r) => r[0] === m.spot);
        if (row) row[3] = 1;
        setScores(A);
    });
    room.onMessage('mDone', (m) => {
        if (!A) return;
        A.endsAt = m.endAt;
        if (m.spot === A.spot) { A.done = true; sfx('win'); screenConfetti(90); bigText(m.place === 0 ? 'YOU WIN!' : 'ESCAPED!', '#ffe24a'); }
        else toast('🏁 ' + m.name + ' escaped!', '#ffe24a');
        const row = A.scores.find((r) => r[0] === m.spot);
        if (row) row[2] = m.place;
        setScores(A);
    });
    room.onMessage('mTime', () => { if (A) { A.phase = 'done'; showCount('TIME!'); sfx('whoosh'); } });
    room.onMessage('mEnd', (m) => leaveMatch(m, m));
    room.onMessage('mBack', (m) => leaveMatch(m, null));
    room.onLeave((code) => {
        if (code === 4000) { $('#connectErr').textContent = 'You joined from somewhere else.'; }
        else $('#connectErr').textContent = 'Lost the connection to the server.';
        $('#start').hidden = false; $('#connectErr').hidden = false; $('#retryBtn').hidden = false; $('#loading').textContent = '';
        running = false; connLost = true;
        audioAway(true);
    });
    return room;
}
// a quick way round: behind a short fade (no moves go out meanwhile: the server has you where you're going already)
async function warpTo(x, y, z) {
    if (A || enteringMatch) return;
    switching = true;
    await fadeOut();
    if (A || enteringMatch) return;
    switching = false;
    teleport(x, y || 0, z, Math.PI);
    fadeIn();
    FX.sparkleColumn(P.b, 0x7dff6b);
}
// through a stage's gate: "+N Wins", trophies flying into the counter
function onPadOk(m) {
    const n = m.n ?? m.wins ?? 0;
    sfx('trophy');
    // (into your run: yours when you step on a gold CLAIM pad)
    S.run = { v: m.run || 0, door: m.k + 1, mult: m.mult || 1 };
    toast('🏆 +' + fmt(n) + ' to your run' + (m.first ? ' (first time: x3!)' : '') + (m.k + 1 < WALLS_N ? ' · claim it on a gold pad' : ''), '#ffe24a', false, true);
    // (the first time: what the gold pad is for)
    if (!claimTip && m.k + 1 < WALLS_N && !S.claims && (S.cleared || 0) < 6) { claimTip = true; popup('💰', 'CLAIM OR KEEP GOING?', "Stand on the gold pad to take your run's Wins home. Run on for a bigger multiplier: get caught and they are gone!", '#ffd23a'); }
    // points for your lab: over your head in its colour
    if (m.pts) { const L = (CF.LABS || [])[m.lab ? 1 : 0]; if (L && !window.__noFloat) floatText('+' + m.pts + ' ' + L.short + '!', L.css, FX.tmpV.set(P.b.x, P.b.y + 10.5, P.b.z), 4.2, true); }
    FX.coinBurst(FX.tmpV.set(P.b.x, P.b.y + 3, P.b.z));
    if (!lowQ) screenConfetti(m.first ? 30 : 10);
    P.padT[m.k] = clockT;
    if (view && view.setPad) view.setPad(m.k, false);
    const best = (S.bests && S.bests[S.world || 0]) || 0;
    if (m.k + 1 > best) S.bests = { ...S.bests, [S.world || 0]: m.k + 1 };
    updateHud();
    // the world's last door: WORLD ESCAPED! (once you've landed past it; the next world, and what it wants)
    if (m.k === WALLS_N - 1) {
        const w = S.world || 0, nx = w + 1 < WORLDS.length ? w + 1 : -1;
        setTimeout(() => { if (running && !A && !P.dead && !anyPopup()) escapedResults({ w, wins: n, next: nx, open: nx >= 0 && worldOpen(S, nx), reb: nx >= 0 ? worldReb(nx) : 0 }); }, 900);
        return;
    }
    setTimeout(offerDaily, 2500);
}
// your run banked (a gold pad, or the world's last door)
function onClaimed(m) {
    S.run = null;
    S.wins += m.n; S.totalWins = (S.totalWins || 0) + m.n;
    sfx('win'); flyWins(m.n); screenConfetti(m.auto ? 60 : 110);
    if (!m.auto) bigText((m.dark ? '💀 x2! ' : '') + '+' + fmt(m.n) + ' WINS CLAIMED!', '#ffe24a');
    toast('💰 +' + fmt(m.n) + ' Wins banked' + (m.mult > 1 ? ' (x' + m.mult + ' for ' + m.doors + ' doors in a row)' : ''), '#7dff6b', false, true);
    updateHud();
}
function onLost(m) {
    S.run = null;
    sfx('denied');
    toast('💔 Your run of ' + fmt(m.n) + ' Wins is gone: claim on a gold pad next time!', '#ff7a6a', false, true);
}
// leaving a run with Wins in it (a teleport, a world, a rebirth): asked first
function leaveRun(then) {
    if (!S.run || !S.run.v || P.dead || P.auto) { then(); return; }
    askConfirm('💰', 'Leave your run?', 'Your run holds ' + fmt(S.run.v) + ' Wins: leaving loses them. Step on a gold pad (just past each door) to claim them.', 'LEAVE', then);
}
// the gold pads in the world you're in (client/src/claimpads.js)
let pads = null, claimAt = -9, claimTip = false, claimHold = 0;
// the daily reward pops up only on the ground, between things
function offerDaily() {
    if (!running || A || !P.b.onGround || anyPopup() || offerDaily.done || P.b.z < W.plaza.z0) return;
    if (!dailyStatus(S.daily, net.now()).can) return;
    offerDaily.done = true;
    openPanel('daily');
}
async function playEmoteOn(avatar, id) {
    if (!avatar) return;
    const cat = await BX.loadEmotes();
    const e = cat.get(id);
    if (e && e.clip) avatar.playEmote(e.clip);
}
function chatBubble(group, text) {
    if (!group) return;
    if (group.userData.bubbleLbl) { group.remove(group.userData.bubbleLbl); group.userData.bubbleLbl.material.map.dispose(); }
    const lb = billboard([{ t: '💬 ' + text, c: '#ffffff', s: '#10203a', px: 44 }], 9, 1024, new V3(0, 11, 0), group);
    group.userData.bubbleLbl = lb;
    setTimeout(() => { if (group.userData.bubbleLbl === lb) { group.remove(lb); lb.material.map.dispose(); group.userData.bubbleLbl = null; } }, BX.bubbleSeconds() * 1000);
}
// a Boxity chat line over its sender's head (found by their Boxity account id; a newer line replaces it)
function onBoxityChat(m) {
    let root = null;
    if (m.isLocalPlayer) root = me && me.root;
    else { const uid = String(m.userId || '').replace(/^legion_/, ''); const room = net.room; if (uid && room && room.state) room.state.players.forEach((p, id) => { if (p.bx && p.bx === uid) { const r = remotes.get(id); if (r) root = r.char.root; } }); }
    if (!root) return;
    const text = BX.bubbleText(m);
    if (!BX.attachBubble(T, root, text)) chatBubble(root, text);
}

// =====================================================================================
// Every frame
// =====================================================================================
let clockT = 0, slowT = 0, pingT = 0, metaT = 20;
// the keys under every foot this frame go down: yours (a touch ahead of your stride), the nearest others', Clackjaw's; your own key
// going down clacks (sound and key together: the keyboard's feel)
function jellyPresses(dt) {
    const J = A ? A.view && A.view.jelly : view && view.jelly;
    pressBegin();
    let fresh = 0;
    if (J && J.keysAt) {
        const b = P.b;
        // (the key you're on, and the one your next stride is coming down on)
        if (b.onGround && !P.dead && P.treadK < 0.3) fresh = pressAt(J, P.vx, P.vz, FOOT, true) + pressAt(J, P.vx + b.vx * 0.055, P.vz + b.vz * 0.055, 0.45, true);
        let n = 0;
        for (const r of remotes.values()) {
            if (n >= 4) break;
            if (!r.here || r.x === undefined || Math.abs(r.z - P.vz) > 70 || Math.abs(r.x - P.vx) > 60 || r.y - flY(r.z) > 1.6) continue;
            pressAt(J, r.x, r.z, FOOT);
            n++;
        }
        if (chase.on && !chase.wall) pressAt(J, chase.x, chase.jz, 1.6);
    }
    pressEnd(dt);
    if (fresh && !window.__noStepSound && clockT - (P.keyT || -9) > (lowQ ? 0.09 : 0.055)) { P.keyT = clockT; playAsmr('step', 0.36, 0.9 + RND() * 0.22); }
}
// BLACKOUT (shared/config.js): the lights out on the course, a lantern's circle round you, eyes in the dark; a run claimed now pays double
let dark = 0, darkWarned = false, darkTxtK = '';
const darkV = new V3();
function blackoutTick(dt) {
    if (!running) return;
    const bo = blackoutAt(net.now()), inRun = !A && !!view && P.b.z < W.plaza.z0 - 4;
    if (bo.on) darkWarned = false;
    else if (bo.in < 8 && inRun && !darkWarned) { darkWarned = true; toast('💀 BLACKOUT in ' + Math.ceil(bo.in) + ' seconds! Runs claimed in the dark pay x2', '#ff8a7a', false, true); playAsmr('tick', 0.8, 0.6); }
    const want = inRun && bo.on && !P.dead && !cine.on ? 1 : 0;
    if (want && dark < 0.05) { playAsmr('roar', 0.7, 0.55); playAsmr('whoosh', 0.8, 0.6); rumble(0.6, 400); shake = Math.max(shake, 0.4); }
    dark += (want - dark) * Math.min(1, dt * (want ? 3.2 : 5));
    const on = dark > 0.02, el = $('#dark');
    if (el.classList.contains('on') !== on) el.classList.toggle('on', on);
    if (on) {
        el.style.opacity = dark.toFixed(3);
        darkV.set(P.vx, P.vy + 3, P.vz).project(camera);
        $('#lamp').style.transform = 'translate(' + ((darkV.x * 0.5 + 0.5) * innerWidth).toFixed(0) + 'px,' + ((-darkV.y * 0.5 + 0.5) * innerHeight).toFixed(0) + 'px)';
    }
    const bar = inRun && bo.on && !P.dead, key = bar ? 'b' + Math.ceil(bo.left) : '';
    if (key !== darkTxtK) { darkTxtK = key; $('#darkBar').hidden = !bar; if (bar) $('#darkTxt').textContent = '💀 BLACKOUT ' + Math.ceil(bo.left) + 's · CLAIM = x2 WINS'; }
}
// the Foyer's song in the Foyer, the run song on the Nightmare Run (it changes over at the next bar); everything in it (intensity 2)
// while something is chasing you (Clackjaw, the molten wall)
let musicZoneNow = 'plaza', musicIk = 1;
function musicZone() {
    if (A || switching || !running) return;
    const z = P.b.z < W.plaza.z0 ? 'run' : 'plaza';
    if (z !== musicZoneNow) { musicZoneNow = z; setMusicMode(z); }
    const ik = z === 'run' && ((chase.on && chase.near) || dark > 0.5) ? 2 : 1;
    if (ik !== musicIk) { musicIk = ik; setMusicIntensity(ik); }
}
function update(dt) {
    clockT += dt;
    const t = clockT;
    CU.uNow.value = rel(net.now());
    if (lowQ !== (getQuality() === 'low')) { lowQ = !lowQ; setFloatCap(lowQ ? 4 : 12); }
    pumpAvatars();
    beginPals();
    updateMe(dt);
    updateShield(t);
    updateSteps();
    updatePrompt();
    syncRemotes(dt, t);
    jellyPresses(dt);
    stageHud();
    musicZone();
    updateGuide(t);
    contactShadows();
    endPals();
    chipsTick();
    // (the blades swing on the server's own seconds: the same clock the hits below use)
    if (view && !A) view.update(net.now() / 1000, camera.position.x, camera.position.z, clockT);
    if (pads) pads.update(clockT, A || P.dead ? null : S.run, P.b.z < W.plaza.z0 ? stageAt(P.b.z) : -1);
    blackoutTick(dt);
    runHud();
    updateEffects(dt);
    updateFx(dt);
    S.powerShown = speedNow();
    S.runV = P.v;
    animateCounters(dt);
    battleTick();
    if (A) matchTick(dt);
    slowT -= dt;
    if (slowT <= 0) {
        slowT = 1;
        S.x2 = (S.x2Until || 0) > net.now();
        // (each gate's trophy plate greyed while its Wins are cooling down)
        if (view && !A && view.setPad) for (let k = 0; k < WALLS_N; k++) view.setPad(k, padReady(k));
        updateHud();
    }
    pingT -= dt;
    if (pingT <= 0) { pingT = pingEvery(); pingSend(); }
    metaT -= dt;
    if (metaT <= 0) { metaT = 30; sendMeta(); }
}
// ----- the Team Battle: the bar at the top (both labs' points and the round's clock, from the room's state), your tag, the banners -----
const battleSt = { on: false, red: 0, blue: 0, left: 0, brk: false, lab: 0, pts: 0 };
function battleTick() {
    const st = net.room && net.room.state, b = battleSt;
    b.on = !!st && running && !A && !!st.bEnd;
    if (b.on) { b.red = st.red | 0; b.blue = st.blue | 0; b.left = (st.bEnd - net.now()) / 1000; b.brk = !!st.bBreak; b.lab = S.lab | 0; b.pts = S.labPtsRound | 0; }
    if (CFG.battle) labHud(b);
    // (the screens on the Test Track's gate towers: only while they can be seen, from Lab HQ and the first stages)
    if (b.on && view && view.setBattle && P.b.z > -260) view.setBattle(b);
    if (!b.on || b.brk) { battleCall.warned = false; battleCall.lead = -1; return; }
    const L = CF.LABS || [], mine = b.lab ? 1 : 0, lead = b.red === b.blue ? -1 : b.red > b.blue ? 0 : 1;
    // the round's last half minute: called out once
    if (!battleCall.warned && b.left <= 30 && b.left > 25) { battleCall.warned = true; bigText('30 SECONDS LEFT!', L[mine] ? L[mine].css : '#ffe24a'); sfx('whoosh'); }
    // your lab just took the lead (or lost it): a toast, not more than every 12 s
    if (lead >= 0 && lead !== battleCall.lead) {
        if (battleCall.lead !== -1 && clockT - battleCall.at > 12 && !P.dead) { battleCall.at = clockT; toast(lead === mine ? '⚗️ Your lab took the lead!' : '⚗️ The ' + L[lead].name + ' took the lead: score some points!', L[lead].css); }
        battleCall.lead = lead;
    }
}
// (what's been called out this round)
const battleCall = { warned: false, lead: -1, at: -99 };
// your own tag: your lab (the Team Battle; none in a race), your Level, your name
function myLabel() { if (me) me.setLabel(S.name, S.lv, titleOf(S.cleared), undefined, A ? undefined : S.lab); }
// joined (first: just came in) or moved to the other lab: the big banner
function labJoined(first) { if (CFG.battle && running && !A && S.lab !== undefined) labBanner(S.lab, first); }
// the results card closed (or the next round started): Boxity's screen back to playing (or the panel that's open)
actions.battleClosed = () => { if (running && !A && !P.dead) { if (anyPopup()) adNow('panel'); else adNow(); } };
// the contact shadows (Low quality): under you and everyone near
function contactShadows() {
    SH.shadowsOn(lowQ);
    if (!lowQ) { SH.begin(); SH.end(); return; }
    SH.begin();
    { const gy = P.b.onGround ? P.vy : (P.groundY || flY(P.vz)) + P.ride; SH.add(P.vx, gy, P.vz, Math.max(0, P.vy - gy), 3); }
    for (const r of remotes.values()) if (r.here && r.x !== undefined) { const gy = flY(r.z) + (r.ride || 0); SH.add(r.x, gy, r.z, Math.max(0, r.y - gy), 3); }
    SH.end();
}
const AMB = { hazard: { color: 0xfff4c8, dir: 0.08, snow: false }, biolab: { color: 0xffc8ec, dir: 0.12, snow: false }, cryo: { color: 0xeaf8ff, dir: 0.16, snow: true }, void: { color: 0xc8b8ff, dir: 0.22, snow: false } };
function updateCameraAll(dt) {
    updateCamera(dt);
    const t = clockT;
    if (shadowDue()) snapShadow(FX.tmpV.set(P.b.x, P.b.y, P.b.z));
    updateSky(camera.position, t, dt);
    const w = A ? A.w : S.world;
    updateAmbient(camera.position, t, AMB[WORLDS[w || 0].mood] || AMB.hazard);
    // speed lines at the edges: running fast, dashing, boosted
    const hv = Math.hypot(P.b.vx, P.b.vz);
    // (not on Low: drawing them is a canvas's worth of work every frame)
    setSpeedLines(lowQ ? 0 : clamp((hv - 30) / 40, 0, 1), dt);
}

// ----- play stats: how the game runs on this device and any error it hit -----
const fpsWin = { sum: 0, n: 0 }, errSeen = new Set(), errQueue = [];
let metaFirst = true, loadSecs = 0, lastFps = 60;
function noteError(msg, src, line, col) {
    const file = src ? String(src).split('/').pop().split('?')[0] : '';
    const k = String(msg || '?').slice(0, 150) + (file ? ' @' + file + ':' + (line || 0) + ':' + (col || 0) : '');
    if (errSeen.has(k) || errSeen.size >= 20) return;
    errSeen.add(k); errQueue.push(k);
}
window.addEventListener('error', (e) => noteError(e.message, e.filename, e.lineno, e.colno));
window.addEventListener('unhandledrejection', (e) => noteError('promise: ' + ((e.reason && e.reason.message) || e.reason)));
addEventListener('pagehide', () => { if (running) sendMeta(); });
let gpuNameCache = null;
function gpuName() {
    if (gpuNameCache !== null) return gpuNameCache;
    gpuNameCache = GPU_NAME.slice(0, 90) + (renderer.getContext().getContextAttributes().antialias ? '' : ' (no AA)');
    return gpuNameCache;
}
function sendMeta() {
    const m = { touch: isTouch, fps: fpsWin.n ? Math.round(fpsWin.sum / fpsWin.n) : lastFps, q: getQuality(), errs: errQueue.splice(0, 5) };
    fpsWin.sum = 0; fpsWin.n = 0;
    if (metaFirst) { metaFirst = false; Object.assign(m, { gpu: gpuName(), load: loadSecs, dpr: Math.round(devicePixelRatio * 100) / 100, w: innerWidth, h: innerHeight, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0 }); }
    net.send('meta', m);
}

// ----- the smoothness watch (every half second): the resolution adapts first, then the quality -----
const fpsWatch = { t: 0, avg: 60, low: 0, good: 0, trial: null, cpuUntil: 0, fails: 0, upAt: -99, upFrom: 1, ceil: 1, ceilUntil: 0, holdUntil: 0, lows: 0 };
// a world switch builds things for a moment: the watcher looks away for a few seconds
function holdFpsWatch(secs) { fpsWatch.holdUntil = fpsWatch.t + (secs || 4); fpsWatch.avg = Math.max(fpsWatch.avg, 58); }
let watchOff = false;
function watchFps(fps) {
    if (!running || document.hidden || watchOff) return;
    const w = fpsWatch;
    w.t += 0.5;
    // a single stall (one slow half-second) doesn't count: only two in a row do
    w.lows = fps < 45 ? w.lows + 1 : 0;
    if (w.lows === 1 && fps < 45) return;
    w.avg += (fps - w.avg) * 0.35;
    if (w.t < 3 || w.t < w.holdUntil) return;
    if (w.t > w.ceilUntil) w.ceil = 1;
    if (w.trial) {
        if (w.t - w.trial.at < 2) return;
        if (w.avg < w.trial.fps * 1.06) { setResScale(w.trial.prev); w.fails++; w.cpuUntil = w.t + Math.min(240, 30 * w.fails); } else w.fails = 0;
        w.trial = null;
        return;
    }
    const scale = getResScale();
    // high frame rates first: below 54 a 60 Hz screen is already missing frames
    if (w.avg < 54 && w.t > w.cpuUntil && scale > 0.56) {
        if (w.t - w.upAt < 6) { w.ceil = w.upFrom; w.ceilUntil = w.t + 60; }
        w.trial = { at: w.t, fps: w.avg, prev: scale };
        setResScale(scale * 0.85);
        w.good = 0;
        return;
    }
    if (w.avg >= 57) {
        w.good += 0.5;
        if (w.good >= 6 && scale < w.ceil - 0.01) { w.good = 0; w.upAt = w.t; w.upFrom = scale; setResScale(Math.min(w.ceil, scale / 0.88)); }
    } else w.good = 0;
    if (!autoQualityAllowed()) return;
    w.low = w.avg < 45 && (scale <= 0.56 || w.t < w.cpuUntil) ? w.low + 0.5 : 0;
    if (w.low < 3) return;
    w.low = 0;
    const next = { high: 'medium', medium: 'low' }[getQuality()];
    if (!next) return;
    setQuality(next, true, w.t < 45);
    if (next === 'low') musicLite(true);
    toast('⚙️ Graphics set to ' + (next === 'medium' ? 'Medium' : 'Low') + ' for smoother play', '#7de8ff');
}
// Even frame pacing: on a fast screen (120 Hz and up) a frame that misses the refresh waits for the next one, so
// a game running between half and full rate shows frames of uneven length (a stutter, though the FPS is high).
// When most frames miss and some don't, it draws every other refresh instead: an even 72 on a 144 Hz screen.
const ivs = [];
let refreshMs = 0, paceN = 0, strikes = 0, pacedAt = 0, paced = false, trial = false;
function noteInterval(ms) { if (ms > 2 && ms < 60 && ivs.length < 400) ivs.push(ms); }
function paceFrames() {
    if (!running || document.hidden || isTouch) return;
    const now = performance.now();
    if (paced) { if (now - pacedAt > 30000) { paced = false; skipOdd = false; trial = true; ivs.length = 0; } return; }
    if (ivs.length < 200) return;
    paceN++;
    const s = ivs.slice().sort((a, b) => a - b), p10 = s[Math.floor(s.length * 0.1)];
    refreshMs = refreshMs ? Math.min(refreshMs, p10) : p10;
    const late = s.filter((v) => v > refreshMs * 1.5).length / s.length;
    ivs.length = 0;
    const uneven = refreshMs < 9 && late > 0.25 && late < 0.9;
    strikes = uneven ? strikes + 1 : 0;
    if ((trial && uneven) || (paceN > 3 && strikes >= 2 && fpsWatch.t >= fpsWatch.holdUntil)) {
        paced = true; skipOdd = true; pacedAt = now; strikes = 0;
        console.info('[pace] every other refresh (' + Math.round(500 / refreshMs) + ' FPS), ' + Math.round(late * 100) + '% of frames were late');
    }
    trial = false;
}
const perf = { n: 0, sum: 0, max: 0, last: 0 };
const spikes = [], slowParts = [];
let secAvg = {};
let frameErrors = 0, lastFrame = 0, loadingSignaled = false, fpsAcc = 0, fpsFrames = 0, skipOdd = false, oddFrame = false;
let rafN = 0, frameDt = 0;
// scrolled out of view in a feed (the page doesn't count as hidden then): no sound, nothing worked out or drawn
let offscreen = false, paused = false;
if ('IntersectionObserver' in window) new IntersectionObserver((es) => { offscreen = !es[es.length - 1].isIntersecting; audioAway(offscreen || connLost); }).observe($('#app'));
function frame(now) {
    requestAnimationFrame(frame);
    if (offscreen || paused) { lastFrame = 0; return; }
    rafN++;
    if (skipOdd) { oddFrame = !oddFrame; if (oddFrame) return; }
    frameDt = (now - (lastFrame || now)) / 1000;
    const dt = Math.min(0.05, frameDt);
    if (lastFrame && !skipOdd) noteInterval(now - lastFrame);
    fpsAcc += (now - (lastFrame || now)) / 1000; fpsFrames++;
    if (fpsAcc >= 0.5) {
        const fps = fpsFrames / fpsAcc;
        lastFps = Math.round(fps);
        if (running && !document.hidden) { fpsWin.sum += fps; fpsWin.n++; }
        if (showFps) $('#fps').textContent = lastFps + ' FPS';
        if (isTouch && !skipOdd && fps > 100) skipOdd = true;
        // drawing every other refresh only makes sense on a fast screen keeping up: if the refreshes themselves are slow, draw them all
        if (skipOdd && rafN / fpsAcc < 95) { skipOdd = false; paced = false; pacedAt = 0; }
        rafN = 0;
        paceFrames();
        watchFps(fps); fpsAcc = 0; fpsFrames = 0;
    }
    if (lastFrame && now - lastFrame > 45 && spikes.length < 60) spikes.push({ at: Math.round(now), ms: Math.round(now - lastFrame), work: +perf.last.toFixed(1), res: getResScale() });
    lastFrame = now;
    if (!loadingSignaled) { loadingSignaled = true; BX.triggerAllSettings(); }
    if (epochSet) CU.uNow.value = rel(net.now());
    pollGamepad();
    padButtons(dt);
    if (running) {
        const w0 = performance.now();
        try {
            prof.start();
            update(dt);
            prof.mark('update');
            updateCameraAll(dt);
            // the jelly in view (its chunks are re-chosen only when the camera's view of them changes)
            if (A) { if (A.view && A.view.jelly) A.view.jelly.update(camera); } else if (view && view.jelly) view.jelly.update(camera);
            prof.mark('camera+sky');
            render();
            prof.mark('render');
        } catch (e) {
            if (frameErrors++ < 5) console.error('[frame]', e);
            const at = String((e && e.stack) || '').split('\n').find((l) => /:\d+:\d+/.test(l)) || '';
            noteError('[frame] ' + ((e && e.message) || e), '', 0, 0);
            if (at) noteError('[frame at] ' + at.trim().slice(-120));
        }
        const w = performance.now() - w0;
        perf.n++; perf.sum += w; perf.max = Math.max(perf.max, w); perf.last = w;
        for (let i = 0; i < prof.parts.length; i += 2) secAvg[prof.parts[i]] = (secAvg[prof.parts[i]] || 0) + prof.parts[i + 1];
        secAvg.n = (secAvg.n || 0) + 1;
        if (w > 50 && slowParts.length < 20) { const o = {}; for (let i = 0; i < prof.parts.length; i += 2) o[prof.parts[i]] = +(o[prof.parts[i]] || 0) + +prof.parts[i + 1].toFixed(1); slowParts.push({ at: Math.round(now), ms: Math.round(w), calls: renderer.info.render.calls, prog: renderer.info.programs.length, ...o }); }
    }
}

// =====================================================================================
// Boot: build everything behind the loading screen, join, play (no start menu)
// =====================================================================================
function loadingText(t) { window.__gameRunning = true; const el = $('#loading'); el.textContent = t; delete el.dataset.pre; }
let joining = false, joinTask = null, worldReady = null;
async function joinServer() {
    const endpointTask = serverEndpoint();
    endpointTask.catch(() => {});
    await waitForLogin(400);
    const saved = (storageGet('frk1_name') || '').slice(0, 20);
    for (let attempt = 0; ; attempt++) {
        try { return await connect(BX.identity().loggedIn ? '' : saved, attempt === 0 ? await endpointTask : null); } catch (e) {
            if (attempt >= 4) throw e;
            console.warn('[join] attempt', attempt + 1, 'failed:', e && e.message);
            loadingText('Waking up a server…');
            await sleep(2000 * (attempt + 1));
        }
    }
}
function waitForLogin(ms) {
    if (!BX.bloxity.ready || BX.identity().loggedIn) return Promise.resolve();
    return new Promise((res) => { const t0 = performance.now(); (function check() { if (BX.identity().loggedIn || performance.now() - t0 > ms) res(); else setTimeout(check, 100); })(); });
}
async function play() {
    if (joining || running) return;
    joining = true;
    $('#connectErr').hidden = true; $('#retryBtn').hidden = true;
    if (!joinTask) joinTask = joinServer();
    initAudio();
    try {
        await worldReady;
        loadingText('Joining a server…');
        $('#loadBar').style.width = '92%';
        BX.loadingStep('Joining a server…');
        await joinTask;
        const t0 = performance.now();
        while (!gotProfile && performance.now() - t0 < 6000) await sleep(50);
    } catch (e) {
        joinTask = null;
        console.error(e);
        joining = false;
        loadingText('');
        $('#connectErr').hidden = false;
        $('#connectErr').textContent = 'Could not reach the game server. Check your connection and try again.';
        $('#retryBtn').hidden = false;
        BX.loadingEnd();
        return;
    }
    joining = false;
    if (connLost) { BX.loadingEnd(); return; }
    // your world (the one you were in last time)
    if (S.world !== view.w) buildView(S.world);
    updateGates(true);
    setProgress();
    running = true;
    S.joinedAt = Date.now();
    if (!me) buildMe();
    me.setTrail(S.trail); me.setAura(S.aura);
    const p = net.room.state.players.get(net.room.sessionId);
    teleport(p ? p.x : W.spawn.x, 0, p ? p.z : W.spawn.z, Math.PI);
    cam.yaw = 0; cam.pitch = 0.2;
    loadingText('Almost there…');
    $('#loadBar').style.width = '100%';
    await primeFrames();
    if (connLost) { BX.loadingEnd(); return; }
    // everyone's avatar made behind the loading screen too
    { const t0 = performance.now(); while (avatarsPending() && performance.now() - t0 < 2000) await sleep(30); }
    fpsAcc = 0; fpsFrames = 0;
    // until a song's first loop is rendered it plays note by note (~100 audio nodes a second): fine on a PC, not on
    // a phone or a weak laptop (Low), which waits for the loop in silence
    allowLiveMusic(getQuality() !== 'low');
    startMusic();
    setMusicMode('plaza');
    $('#start').hidden = true;
    $('#start').style.opacity = '';
    $('#hud').hidden = false;
    measureHud();
    updateHud();
    showTips();
    const fresh = !S.steps && !S.pads;
    if (fresh) {
        setTimeout(() => bigText('+1 SPEED EVERY STEP!', '#ffe24a'), 500);
        setTimeout(() => labJoined(true), 900);
        setTimeout(() => toast(isTouch ? '👻 Run the Nightmare Run! Every door adds Wins to your run: claim them on a gold pad before something gets you!' : '👻 Run the Nightmare Run (WASD)! Every door adds Wins to your run: claim them on a gold pad before something gets you!', '#ffffff'), 3200);
    } else toast('👋 Welcome back, ' + (S.name || 'Runner') + '!', '#ffffff');
    setTimeout(() => { if (audioSuspended()) toast('🔊 Tap anywhere for sound!', '#7de8ff'); }, 3500);
    // the daily reward: straight away for someone back, after the first gate for someone new
    if (!fresh) setTimeout(offerDaily, 1500);
    canvas.focus();
    loadSecs = Math.round(performance.now() / 100) / 10;
    metaT = 8;
    BX.loadingEnd();
    adNow();
    BX.gameplayStart();
    console.info('[Bloxity] environment:', BX.env().env, '· SDK', BX.bloxity.ready ? 'ready' : 'missing');
}
async function primeFrames() {
    $('#start').style.opacity = '0.985';
    $('#hud').hidden = false;
    try { await Promise.race([renderer.compileAsync(scene, camera), sleep(1500)]); } catch (e) { /* compiles on first use */ }
    for (let i = 0; i < 4; i++) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 120); });
    const gl = renderer.getContext();
    if (!gl.fenceSync) return;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const t0 = performance.now();
    while (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 1500) await sleep(15);
    gl.deleteSync(sync);
}
let tipsT0 = 0, tipsT1 = 0;
function showTips() {
    if (isTouch && !padMode) return;
    const el = $('#tips');
    const k = (key, what) => `<span><kbd>${key}</kbd>${what}</span>`;
    el.innerHTML = padMode
        ? k('L stick', 'Run') + k('A', 'Jump') + k('RT', 'DASH / sprint') + k('R stick', 'Camera') + k('Y', 'Revive / use') + k('D-pad', 'Menus') + k('Start', 'Settings')
        : k('WASD', 'Run') + k('Space', 'Jump') + k('Shift', 'DASH / sprint') + k('Drag', 'Camera') + k('E', 'Revive / use') + k('T', 'Teleport') + k('R', 'Home');
    el.hidden = false; el.style.opacity = 1;
    clearTimeout(tipsT0); clearTimeout(tipsT1);
    tipsT0 = setTimeout(() => { el.style.opacity = 0; }, 12000);
    tipsT1 = setTimeout(() => { el.hidden = true; }, 12900);
}
function unlockAudioOnGesture() {
    // (kept on: a phone call or another app can stop the sound again, and only a touch brings it back)
    const unlock = () => { if (audioSuspended()) resumeAudio(); };
    for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click']) addEventListener(ev, unlock, true);
}
function wirePortalSettings() {
    const embedded = (fn) => (v) => { if (BX.isEmbedded()) fn(v); };
    const pct = (v) => { const n = parseFloat(String(v)); if (!isFinite(n)) return undefined; return clamp(n > 1 ? n / 100 : n, 0, 1); };
    BX.listenSetting('master_volume', embedded((v) => { const p = pct(v); if (p !== undefined) setVolume('master', p); }));
    BX.listenSetting('music_volume', embedded((v) => { const p = pct(v); if (p !== undefined) setVolume('music', p); }));
    BX.listenSetting('graphics_quality', embedded((v) => { setQuality(v === 'Low' ? 'low' : v === 'Medium' ? 'medium' : 'high', true); musicLite(v === 'Low'); }));
    BX.listenSetting('camera_sensitivity', embedded((v) => { camSens = clamp(parseFloat(v) || 1, 0.1, 5); }));
    BX.listenSetting('show_fps', (v) => { showFps = v === 'true'; $('#fps').hidden = !showFps; });
}
function wirePortalEvents() {
    BX.onPortalEvent((event, data) => {
        // Boxity's "Reset Character": straight back to Lab HQ (the death screen has its own buttons while you're knocked out)
        if (event === 'respawn_request') { if (running && !P.dead) goTo('spawn'); }
        else if (event === 'open_daily') openPanel('daily');
        else if (event === 'chat_message_sent' && data && !BX.hasChat()) net.send('chat', { text: String(data) });
        else if (event === 'play_emote' && data) { if (me) playEmoteOn(me.blox, String(data)); net.send('emote', { id: String(data) }); }
    });
    BX.onAvatarChanged(() => syncMyAvatar());
    BX.onProportionsChanged(() => syncMyAvatar());
    if (BX.hasChat()) BX.onChat(onBoxityChat);
    // an ad break (Boxity may start one at any time): everything stops and goes quiet, then carries on
    BX.onAdBreak(() => { paused = true; audioAway(true); for (const k in keys) keys[k] = false; touchJump = false; P.holdDash = false; }, () => { paused = false; lastFrame = 0; audioAway(offscreen || connLost); });
}
// The HUD's words and emoji painted for a few frames behind the loading screen, in the fonts and sizes
// the game uses: the first time a glyph (an emoji above all, on Windows) is drawn costs a long pause.
async function warmHudText() {
    const lines = [['🔄✨🌈🌍⚙️🎁❄️🌟🧰🚀🛸🌙🪐🌌🌀🔁🚧🧪❄️⚡📋🥾🦿🪪📦🥚🤝⏩☣️🚨🚪', 2.3], ['🔊🔇🏆🎯✅⭐🎡🏁👟🎟️🏠🔥📍🚩🍀♥', 1.8], ['🥉🥈🥇🔒🔓💬👋🏃🎉📶🐾💎⚡⬆️🏳️🎮⏱️', 1.4], ['⚡🍀🏠🎟️✓✕−+🎮🚩🔥📍💎🏆🚀🌀🔒', 2.6]];
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:0;top:0;width:3000px;opacity:0.01;pointer-events:none;z-index:1';
    d.innerHTML = lines.map(([em, s]) => `<div style="font-size:${s}rem;white-space:nowrap">${em}</div>`).join('')
        + [['var(--chunky)', 3, 400, 'o'], ['var(--chunky)', 2, 400, 'o'], ['var(--font)', 2.3, 700, 'o'], ['var(--font)', 1.1, 700, 'o1']]
            .map(([f, s, w, c]) => `<div class="${c}" style="font-family:${f};font-size:${s}rem;font-weight:${w};white-space:nowrap">LEVEL UP Level SPEED 2X WALK · MAX Walking at OK PETS TRAIL &amp; AURA UPGRADES REBIRTHS x / STEP XP RACE CLAIM! KNOCKED OUT! REVIVE at Stage 0123456789 FREE! WATCH AD BACK TO Lab HQ Shop SHOP Rebirth Upgrade Pets Teleport Train Sound WINS OPEN! ALL YOUR BOOSTS: CUSTOM SPEED Your Max Speed: Current: STATS SKIP FREE SPIN Next in SPIN! Slime Rush FRIEND BONUS: LAB STREAK DAY TEAM BATTLE RED BLUE YOUR LAB: pts NEXT ROUND IN MVP WINS! MIN left x2 +1.5 K M B / %</div>`).join('');
    document.body.appendChild(d);
    for (let i = 0; i < 3; i++) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 150); });
    d.remove();
    // and once in a canvas (name tags, chat bubbles and signs are drawn there)
    const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 140;
    const cx = cv.getContext('2d');
    for (const px of [36, 44, 52, 70, 76]) { cx.font = '700 ' + px + 'px Fredoka, "Arial Rounded MT Bold", sans-serif'; cx.fillText('💬💎🔒🔓🏆🚀⭐✓🥚🚧🧪 Lv. 0123456789 Speed Wins Stage', 4, 100); }
}
// The sound bank: made by a worker on another core while the world is built here (on a weak phone that was over a second of loading
// on this thread). Should the worker not start, or not answer in time, it's made here as before.
function startSounds(low) {
    const here = () => buildAsmr(pause, low);
    let w = null;
    try { w = new Worker(new URL('./asmr-worker.js', import.meta.url), { type: 'module' }); } catch (e) { return null; }
    return new Promise((done) => {
        let over = false;
        const end = (res) => { if (over) return; over = true; clearTimeout(tm); try { w.terminate(); } catch (e) { /* gone */ } if (res) { adoptAsmr(res, low); done(); } else here().then(done, done); };
        const tm = setTimeout(() => end(null), 20000);
        w.onmessage = (e) => end(e.data && e.data.bank ? e.data : null);
        w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); end(null); };
        w.postMessage({ low });
    });
}
async function prepareWorld() {
    const sounds = startSounds(getQuality() === 'low');
    const step = (t, k) => { loadingText(t); BX.loadingStep(t); if (k) $('#loadBar').style.width = Math.round(k * 100) + '%'; };
    step('Loading fonts…', 0.08);
    try { await Promise.race([Promise.all([document.fonts.load('700 40px Fredoka'), document.fonts.load('400 40px "Lilita One"')]), sleep(1500)]); } catch (e) { /* fallback font */ }
    await warmHudText();
    step('Lighting the candles…', 0.18);
    buildView(0);
    SH.initShadows();
    await pause();
    step('Waking the keys…', 0.36);
    if (!sounds) await buildAsmr(pause, getQuality() === 'low');
    musicLite(getQuality() === 'low');
    prerenderMusic();
    // every HUD screen and panel painted once, invisibly (the browser compiles how to draw them now)
    step('Oiling the creaky hinges…', 0.55);
    {
        const hud = $('#hud');
        hud.hidden = false; hud.classList.add('warmui');
        measureHud();
        const lite = getQuality() === 'low', endPanels = warmPanels(lite);
        for (let i = 0; i < (lite ? 2 : 4); i++) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 120); });
        endPanels();
        hud.classList.remove('warmui'); hud.hidden = true;
    }
    // the warm-up: every shader the game uses (the Keyway's, the lasers', the pets', a race's, every effect, the bubble) compiled and drawn
    // once now, not in play
    step('Something is waiting in the dark…', 0.75);
    const extras = [fxWarmGroup()];
    for (const g of extras) { g.position.set(0, -60, 0); scene.add(g); }
    beginPals(); chipsWarm(); palsWarm();
    let warmA = null;
    try { warmA = buildArena(arenaPlan(7, 14), 0, SPOT_COL, getQuality() === 'low', 0); } catch (e) { console.warn('[warm]', e); }
    try {
        const base = await Promise.race([loadBase(), sleep(4000)]);
        const a = base ? await createAvatar(null) : null;
        if (a) { a.root.position.set(0, -60, 10); a.update(1 / 60, { t: 0 }); scene.add(a.root); extras.push(a.root); }
    } catch (e) { /* the avatar's shaders compile when it first shows */ }
    fxShowAll(true);
    if (view && view.jelly) view.jelly.showAll();
    if (view && view.stageFx) view.stageFx.showAll(true);
    if (pads) pads.warm(true);
    if (warmA && warmA.jelly) warmA.jelly.showAll();
    camera.position.set(0, 60, 130); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    gpuName();
    try { await Promise.race([renderer.compileAsync(scene, camera), sleep(1500)]); } catch (e) { /* later */ }
    const culled = [];
    scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    render();
    for (const o of culled) o.frustumCulled = true;
    await pause();
    fxShowAll(false);
    if (view && view.stageFx) view.stageFx.showAll(false);
    if (pads) pads.warm(false);
    for (const g of extras) scene.remove(g);
    if (warmA) warmA.dispose();
    beginPals(); endPals();
    setMood(WORLDS[view.w].mood, true);
    if (sounds) await sounds;
    console.info('[prewarm] ready,', renderer.info.programs.length, 'shaders');
}
async function boot() {
    installIcons();
    BX.initBloxity();
    joinTask = joinServer();
    joinTask.catch(() => {});
    loadBase().catch(() => {});
    worldReady = prepareWorld();
    wirePortalSettings();
    wirePortalEvents();
    // ONE identity listener (bloxity.js holds the only onUserChanged subscription): a sign-in mid-game is verified on this same
    // connection (the server swaps in the account's progress), so nobody is pulled out of their room
    BX.onIdentity((id) => {
        if (net.room && id.loggedIn && id.token && !net.bloxity) net.send('auth', { token: id.token });
        if (net.room) { setupLocalAvatar(); syncMyAvatar(); }
    });
    BX.onEnvironmentChanged(() => console.info('[Bloxity] environment:', BX.env().env));
    addEventListener('pagehide', () => { try { if (net.room) net.room.leave(true); } catch (e) { /* closing anyway */ } });
    $('#retryBtn').addEventListener('click', () => location.reload());
    unlockAudioOnGesture();
    requestAnimationFrame(frame);
    play();
}
boot();

// =====================================================================================
// QA: the autopilot and hooks for the test scripts
// =====================================================================================
if (import.meta.env.DEV || import.meta.env.VITE_QA) {
    window.__qa = {
        P, S, cam, net, scene, camera, Raycaster: T.Raycaster, me: () => me, renderer: () => renderer, audio: () => audioDebug(), actions, view: () => view, match: () => A, gates,
        signs: () => (view && view.signList ? view.signList() : []),
        state: () => ({ run: (S.run && S.run.v) || 0, world: S.world, x: +P.b.x.toFixed(2), y: +P.b.y.toFixed(2), z: +P.b.z.toFixed(2), onGround: P.b.onGround, wins: S.wins, gems: S.gems, lv: S.lv, xp: S.xp, speed: S.powerShown, v: +P.v.toFixed(1), rebirths: S.rebirths, shoe: S.shoe, steps: S.steps, cleared: S.cleared, escapes: S.escapes, catches: S.catches, megas: S.megas, pads: S.pads, bests: S.bests, gateOpen: gates.open, stage: stageAt(P.b.z), tread: P.tread, down: P.dead, dead: P.dead, deaths: P.deaths || 0, revives: P.revives || 0, shield: clockT < P.shieldUntil, revive: reviveOpen(), walk: +walkTop().toFixed(1), maxWalk: +maxWalk(S).toFixed(1), cs: S.cs, rebirthPct: rebirthPct(S), snaps: P.snaps, programs: renderer.info.programs.length, prompt: activePrompt && activePrompt.label(), q: getQuality(), others: remotes.size, qi: S.qi, queued: !!S.queued, match: A ? { phase: A.phase, lv: A.lv, w: A.w, spot: A.spot, n: A.plan.n, secs: A.D.secs, done: A.done, out: A.out, scores: A.scores, finish: A.plan.finish } : null, matches: S.matches, matchWins: S.matchWins, hatched: S.hatched, team: S.team }),
        auto: (on) => { P.auto = on === false ? null : true; },
        key: (code, down) => { keys[code] = !!down; if (down && code === 'Space') P.jumpPress = clockT; },
        jump: () => { P.jumpPress = clockT; },
        dash,
        // (the server's QA teleport ends a knock-out there too: the card goes with it)
        teleport: (x, y, z, yaw) => { net.send('qa', { tp: [x, y, z] }); if (P.dead) endDeath(false); teleport(x, y, z, yaw); },
        look: (yaw, pitch, dist) => { cam.yaw = yaw; cam.pitch = pitch; if (dist !== undefined) cam.dist = dist; },
        camFree: (on) => { camFree = on !== false; },
        quality: (q) => setQuality(q),
        give: (o) => net.send('qa', o),
        send: (type, m) => net.send(type, m || {}),
        panel: (k, tab) => openPanel(k, tab),
        close: () => { let n = 0; while (closeTop() && n < 9) n++; return n; },
        world: (w) => switchWorld(w, W.spawn.x, W.spawn.z),
        play: (m) => { qaMap = m || null; pressPlay(); },
        perf: (reset) => { const r = { frames: perf.n, avgMs: +(perf.sum / Math.max(1, perf.n)).toFixed(2), maxMs: +perf.max.toFixed(1), fps: lastFps, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, paced: skipOdd }; if (reset) { perf.n = 0; perf.sum = 0; perf.max = 0; } return r; },
        diag: () => { renderer.info.reset(); renderer.info.autoReset = false; render(); const r = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ratio: renderer.getPixelRatio(), programs: renderer.info.programs.length }; renderer.info.autoReset = true; return r; },
        errors: () => [...errSeen],
        noWatch: (on) => { watchOff = on === undefined ? true : !!on; },
        hud: (on) => { $('#hud').style.display = on ? '' : 'none'; $('#touch').style.display = on ? '' : 'none'; },
        mood: (m) => setMood(m, true),
        res: (k) => setResScale(k),
        gpu: () => gpuName(),
        spikes: () => spikes.splice(0),
        slow: () => slowParts.splice(0),
        sections: () => { const n = secAvg.n || 1, o = {}; for (const k in secAvg) if (k !== 'n') o[k] = +(secAvg[k] / n).toFixed(2); secAvg = {}; return o; },
        avatars: () => avatarsPending(),
        remotes: () => remotes,
        delays: () => [...remotes.values()].map((r) => Math.round(r.track.delay)),
        ui: { toast, bigText, popup, levelUp, hatchShow, reviveShow, reviveHide, flyWins, battleResults, battleResultsHide, escapedResults },
        die: (k, why) => die(k, why || 'pit'),
        padNav,
        guideTarget,
        checkpoint,
        floorAt: (z) => flY(z),
        northEnd,
        stageType: (k) => stagePlan(S.world || 0, k).type,
        stagePlan: (k) => stagePlan(S.world || 0, k),
        ballZ,
        tpPost: (i) => { const sp = postSpot(i || 0); teleport(sp.x, 0, sp.z + 1, Math.PI); },
        chase: () => ({ on: chase.on, gap: +(chase.jz - P.b.z).toFixed(1), cam: +chaseCam.toFixed(2) }),
        camAt: () => camera.position.toArray().map((v) => +v.toFixed(1)),
        // (QA: the key under your foot: how far down it is, how high your feet are drawn over your body's)
        keyUnder: (r) => { let hit = null, hi = -1e9, d = 0; if (view && view.jelly) view.jelly.keysAt(P.vx, P.vz, r ?? FOOT, (k) => { const u = jellyU.uKeys.value.find((v) => v.w > 0.5 && Math.abs(v.x - k.x) < 0.05 && Math.abs(v.y - k.z) < 0.05), kd = u ? u.z : 0, h = k.top - 0.42 * kd; if (h > hi) { hi = h; hit = k; d = kd; } }); if (!hit) return { ride: P.ride, d: null }; return { ride: P.vy - P.b.y, d, top: hit.top, y: P.b.y, vy: P.vy, key: hit.x + ',' + hit.z, n: jellyU.uKeys.value.filter((v) => v.w > 0.5).length }; },
        // (QA: what stands between the camera and your runner: rays to your feet, waist and head; the first thing each one meets, if
        // it's not you)
        occl: () => {
            const rc = new T.Raycaster(), mine = me && me.root, tgt = new V3(), dir = new V3();
            rc.camera = camera;
            return [1, 3, 5].map((h) => {
                tgt.set(P.vx, P.vy + h, P.vz); dir.subVectors(tgt, camera.position);
                const d = dir.length(); rc.set(camera.position, dir.divideScalar(d)); rc.near = 0; rc.far = d - 1.2;
                const hit = rc.intersectObjects(scene.children, true).find((x) => { for (let o = x.object; o; o = o.parent) if (o === mine || !o.visible) return false; return true; });
                return hit ? (hit.object.name || hit.object.type) + '@' + hit.distance.toFixed(0) + '/' + d.toFixed(0) : '';
            });
        },
        wallZ,
    };
}
void panelIs; void refreshPanels; void toggleMusic; void popup; void flyWins; void chipBurst; void sun; void BELT; void jellyHit; void stageV; void onPlat;
