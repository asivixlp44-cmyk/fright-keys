// QA helper: every moving hazard of the haunted halls, in action, from set places: Clackjaw (close up, running, biting, bursting, asleep in
// his Foyer cage, and chasing the autopilot), the red laser, the Grinball hill and bridge, the Lava Gate (down with its count, rising, up),
// the Maw (open, quivering, shut), the molten wall, the Cable Spider (three moments of its walk), the spiked ceiling, the lava flood (dry,
// seeping, up), the flicker and rotten keys, the skull lanterns. Server time is frozen (net.fixedNow) so a pose is exactly the one asked
// for. A picture of each (OUT_DIR/hz-*.png), the draws and triangles of the whole screen with each, the triangles of the stages' own art,
// and any console error (exit 1 on one).
// Run: node tests/hazard-look.mjs
//   ONLY=maw,gate     pick shots: clack, sleeper, chase, laser, balls, bridge, gate, maw, wall, spider, press, flood, keys, lantern, stats
//   Q=low             the Low quality;  W / H: the window;  OUT_DIR: where the pictures go;  TEST_PORT / VITE_PORT: the ports
//   VITE_CONFIG=file  start the dev client with a vite config of its own instead of client/vite.config.js
import { spawn } from 'node:child_process';
import path from 'node:path';
import { startServer, startVite, stopAll, launch, open, shot, sleep, TEST_PORT, VITE_PORT, ROOT } from './lib.mjs';
import { stagePlan, floorY, wallZ } from '../shared/world.js';
import * as SG from '../shared/stages.js';
import { recLevel } from '../shared/config.js';

const only = (process.env.ONLY || '').split(',').filter(Boolean), want = (n) => !only.length || only.includes(n);
const HW = 21;
await startServer(TEST_PORT, { QA: '1', NO_BOTS: '1' });
let vite = null;
if (process.env.VITE_CONFIG) {
    // (the dev client with a config of its own)
    const bin = path.join(ROOT, 'client', 'node_modules', 'vite', 'bin', 'vite.js');
    vite = spawn(process.execPath, [bin, '--port', String(VITE_PORT), '--strictPort', '--config', process.env.VITE_CONFIG], { cwd: path.join(ROOT, 'client'), env: { ...process.env, VITE_SERVER_URL: 'http://localhost:' + TEST_PORT, NO_HMR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
    vite.stderr.on('data', (d) => process.stderr.write(d));
    for (let i = 0; i < 160; i++) { try { if ((await fetch('http://localhost:' + VITE_PORT + '/')).ok) break; } catch (e) { /* not yet */ } await sleep(150); }
} else await startVite();
const b = await launch();
const stop = () => { stopAll(); if (vite) try { vite.kill(); } catch (e) { /* gone */ } };
const page = await open(b, 'http://localhost:5789/', { w: +(process.env.W || 1280), h: +(process.env.H || 720), q: process.env.Q || 'medium', uid: 'hz' + Date.now() });
const ev = (fn, ...a) => page.evaluate(fn, ...a);
// (every screen of the page's own off: the pictures are of the 3D view)
await page.addStyleTag({ content: 'body > *:not(#app), #app > *:not(#view) { display: none !important; }' });
const stageOf = (w, type, nth = 0) => { let n = 0; for (let k = 0; k < 20; k++) if (stagePlan(w, k).type === type && n++ === nth) return k; return -1; };
const hz = (w, k, kind) => stagePlan(w, k).list.find((o) => o.kind === kind);
let world = 0, BASE = 1000;
async function toWorld(w, k) {
    if (w !== world) {
        await ev((ww) => { const q = window.__qa; q.give({ openWorlds: true }); q.send('world', { w: ww }); }, w);
        await sleep(3500);
        world = w;
    }
    await ev((a) => { const q = window.__qa; q.close(); q.give({ lv: a.lv, best: 20, world: a.w, reviveAt: 0 }); }, { lv: recLevel(w, k), w });
    await sleep(w === 0 && k < 0 ? 200 : 600);
}
// freeze the server's clock at t seconds (everything on it holds still: the hazards' poses, the shaders)
const freeze = (t) => ev((s) => { window.__qa.net.fixedNow = s * 1000; }, t);
const thaw = () => ev(() => { delete window.__qa.net.fixedNow; });
// stand at (x, z) on stage floor, the camera `dist` away, yaw (0: looking north), pitch (down); the runner (o.shield) shielded, unseen
// unless o.hide is false; the HUD is off
async function stand(w, x, z, yaw, pitch, dist, o) {
    o = o || {};
    await ev((a) => {
        const q = window.__qa; q.close(); q.hud(false); q.P.shieldUntil = a.shield ? 1e12 : -9;
        q.teleport(a.x, a.y, a.z, a.py); q.look(a.yaw, a.pitch, a.dist);
        // (the runner's own avatar is taken off the camera's layer: it would stand in the picture's middle)
        try { const m = q.me(); if (m && m.root) m.root.traverse((n) => n.layers.set(a.hide ? 20 : 0)); } catch (e) { /* no avatar */ }
    }, { x, y: floorY(w, z) + 0.2 + (o.dy || 0), z, py: Math.PI, yaw, pitch, dist, hide: o.hide !== false, shield: !!o.shield });
    await sleep(o.wait || 900);
}
const snap = async (name) => { const f = await shot(page, 'hz-' + name); const d = await ev(() => { const q = window.__qa, g = q.diag(); return { calls: g.calls, tris: g.tris, programs: g.programs }; }); console.log(name, JSON.stringify(d)); return f; };
// a time (seconds) at which f(o, t) is v (within the cycle): found by walking the clock
const timeWhere = (o, f, from = BASE) => { for (let t = from; t < from + 60; t += 0.01) if (f(o, t)) return t; return from; };
const errs = [];
// (the frozen clocks stay near the real one: the shaders' own clock counts from the server's epoch, and a time far from it loses their precision)
BASE = Math.floor(await ev(() => window.__qa.net.now() / 1000));
try {
    await ev(() => { const q = window.__qa; q.give({ speed: 1e30, noShade: true }); });
    await sleep(500);

    // ----- Clackjaw: close up, running, biting, bursting; and the real chase -----
    if (want('clack')) {
        await toWorld(0, 1);
        const k = 1, zm = wallZ(k) - 60, fy = floorY(0, zm);
        const set = (a) => ev((a) => { const q = window.__qa, fx = q.view().stageFx; clearInterval(window.__mon); if (a.mode === 'burst') fx.chaser(true, a.x, a.y, a.z, a.ry, a.t - 0.45, a.mode, 'monster'); window.__mon = setInterval(() => fx.chaser(true, a.x, a.y, a.z, a.ry, a.t, a.mode, 'monster'), 16); }, a);
        // the camera orbits the runner (unseen) standing in the middle of him
        const shots = [['clack-run', 'run', 3.37, Math.PI, 0.08, 12], ['clack-run2', 'run', 3.62, Math.PI + 0.7, 0.12, 14], ['clack-bite', 'bite', 3.5, Math.PI + 0.2, 0.06, 11], ['clack-bite2', 'bite', 3.62, Math.PI - 0.6, 0.06, 11], ['clack-burst', 'burst', BASE + 0.45, Math.PI + 0.3, 0.02, 16], ['clack-side', 'run', 3.45, Math.PI / 2, 0.05, 15], ['clack-back', 'run', 3.37, 0, 0.3, 16], ['clack-face', 'bite', 3.5, Math.PI + 0.35, -0.05, 7, 2.6], ['clack-face2', 'run', 3.4, Math.PI - 0.5, 0.0, 7, 2.6]];
        for (const [name, mode, t, yaw, pitch, dist, dy] of shots) {
            await set({ x: 0, y: fy, z: zm + 4, ry: 0, t, mode });
            await stand(0, 0, zm + 4, yaw, pitch, dist, { wait: 800, dy });
            await snap(name);
        }
        await ev(() => { clearInterval(window.__mon); window.__qa.view().stageFx.chaser(false); });
    }

    // ----- Clackjaw asleep in his iron cage in the Foyer (monster.js scorpionGeo, pose 1: world.js builds it) -----
    if (want('sleeper')) {
        await toWorld(0, -1);
        await thaw();
        await stand(0, -96, 86, 0, 0.12, 16, { wait: 1500 });
        await snap('sleeper');
        await stand(0, -96, 74, 0.5, 0.0, 6, { wait: 1000, dy: 5 });
        await snap('sleeper-close');
    }
    // ----- the real chase: Clackjaw bursting out behind the door and coming after the autopilot -----
    if (want('chase')) {
        await toWorld(0, 2);
        await thaw();
        const k = stageOf(0, 'chase');
        await ev((a) => { const q = window.__qa; q.close(); q.hud(false); q.teleport(0, 0, q.wallZ(a.k) + 10, Math.PI); q.auto(true); }, { k });
        for (let i = 0; i < 8; i++) { await sleep(450); if (i % 2 === 1) await snap('chase-' + i); }
        await ev(() => { const q = window.__qa; q.auto(false); });
    }
    // ----- the red laser (stage 4) -----
    if (want('laser')) {
        await toWorld(0, 3);
        const k = stageOf(0, 'sweeper'), o = hz(0, k, 'sweeper');
        await freeze(BASE + o.period * 0.3);
        await stand(0, 0, o.z + 27, 0, 0.22, 13);
        await snap('laser');
        await stand(0, 6, o.z + 9, 0.5, 0.12, 5);
        await snap('laser-post');
    }
    // ----- Grinball Hill (stage 5): the balls coming down at you, and from the side -----
    if (want('balls')) {
        await toWorld(0, 4);
        const k = stageOf(0, 'boulders'), o = hz(0, k, 'boulders');
        // a time when lane 0's ball is 30 studs up the hill from the foot of it
        const t0 = timeWhere(o, (oo, t) => Math.abs(SG.ballZ(oo, 0, t) - (oo.z1 - 38)) < 1.2 && SG.ballZ(oo, 1, t) < oo.z1 - 70);
        await freeze(t0);
        await stand(0, 0, o.z1 + 4, 0, 0.14, 12);
        await snap('balls-hill');
        // the ball up close: rolling (a quarter turn later)
        for (const [n, dt] of [['a', 0], ['b', 0.28], ['c', 0.56]]) {
            await freeze(t0 + dt);
            const z0 = SG.ballZ(o, 0, t0 + dt);
            await stand(0, o.lanes[0], z0 + 17, 0, 0.1, 6);
            await snap('balls-roll-' + n);
        }
    }
    // ----- the Grin Bridge (stage 6): a Grinball crossing the walkway, and dropping off its side -----
    if (want('bridge')) {
        await toWorld(0, 5);
        const k = stageOf(0, 'crossballs'), o = hz(0, k, 'cross');
        const roll = o.period * SG.CROSS.frac, tAt = (f) => { for (let t = BASE; t < BASE + o.period * 2; t += 0.005) { const u = (((t + o.phase) % o.period) + o.period) % o.period; if (Math.abs(u - roll * f) < 0.006) return t; } return BASE; };
        const plats = stagePlan(0, k).plats, wk = plats.find((p) => Math.abs(p.z - o.z) <= p.sz / 2 + 0.3);
        await freeze(tAt(0.5));
        await stand(0, wk ? wk.x : 0, o.z + 30, 0, 0.3, 13);
        await snap('bridge-mid');
        // the ball just past the walkway's side, dropping into the lava
        const edge = wk ? (wk.sx / 2 + 3.5) : 8, want0 = (o.dir > 0 ? (wk ? wk.x : 0) + edge : (wk ? wk.x : 0) - edge);
        const f = (want0 / o.dir + (HW + SG.CROSS.over)) / ((HW + SG.CROSS.over) * 2);
        await freeze(tAt(Math.max(0.05, Math.min(0.95, f))));
        await stand(0, wk ? wk.x : 0, o.z + 22, o.dir > 0 ? -0.5 : 0.5, 0.25, 11);
        await snap('bridge-drop');
    }
    // ----- the Lava Gate (stage 8): down with the count, and up -----
    if (want('gate')) {
        await toWorld(0, 7);
        const k = stageOf(0, 'lavagate'), o = hz(0, k, 'lavagate');
        await freeze(timeWhere(o, (oo, t) => SG.gateWait(oo, t) > 4.45 && SG.gateWait(oo, t) < 4.55));
        await stand(0, 0, o.z + 22, 0, 0.12, 12);
        await snap('gate-down');
        await stand(0, 7, o.z + 9, -0.4, 0.2, 7);
        await snap('gate-down-close');
        await stand(0, 0, o.z + 13, 0, -0.5, 8);
        await snap('gate-sign-down');
        await freeze(timeWhere(o, (oo, t) => SG.gateLift(oo, t) > 0.999 && SG.gateLeft(oo, t) > 1.2));
        await stand(0, 0, o.z + 22, 0, 0.12, 12);
        await snap('gate-up');
        await stand(0, 0, o.z + 13, 0, -0.5, 8);
        await snap('gate-sign-up');
        await freeze(timeWhere(o, (oo, t) => SG.gateLift(oo, t) > 0.45 && SG.gateLift(oo, t) < 0.55 && SG.gateWait(oo, t) === 0));
        await stand(0, 0, o.z + 22, 0, 0.12, 12);
        await snap('gate-rising');
    }
    // ----- the Maw (stage 9): wide open, quivering, shut -----
    if (want('maw')) {
        await toWorld(0, 8);
        const k = stageOf(0, 'maw'), o = hz(0, k, 'maw');
        await freeze(timeWhere(o, (oo, t) => SG.mawOpen(oo, t) > 0.999));
        await stand(0, 0, o.z + 25, 0, 0.14, 12);
        await snap('maw-open');
        await stand(0, 0, o.z + 11, 0.3, 0.05, 6);
        await snap('maw-open-close');
        await freeze(timeWhere(o, (oo, t) => SG.mawWarn(oo, t) > 0.7));
        await stand(0, 0, o.z + 25, 0, 0.14, 12);
        await snap('maw-warn');
        await freeze(timeWhere(o, (oo, t) => SG.mawOpen(oo, t) < 0.001));
        await stand(0, 0, o.z + 25, 0, 0.14, 12);
        await snap('maw-shut');
        await freeze(timeWhere(o, (oo, t) => SG.mawOpen(oo, t) < 0.001));
        await stand(0, 9, o.z + 12, -0.55, 0.12, 6);
        await snap('maw-shut-close');
    }
    // ----- the molten wall (stage 10): placed by hand (a stage that is not chasing us) -----
    if (want('wall')) {
        await toWorld(0, 1);
        const k = 1, zm = wallZ(k) - 60, fy = floorY(0, zm);
        const set = (a) => ev((a) => { const q = window.__qa, fx = q.view().stageFx; clearInterval(window.__mon); if (a.mode === 'burst') fx.chaser(true, 0, a.y, a.z, 0, a.t - 0.4, a.mode, 'wall'); window.__mon = setInterval(() => fx.chaser(true, 0, a.y, a.z, 0, a.t, a.mode, 'wall'), 16); }, a);
        for (const [name, mode, t, yaw, pitch, dist, dz] of [['wall-front', 'run', BASE + 12.3, Math.PI, 0.12, 26, 0], ['wall-three', 'run', BASE + 12.7, Math.PI + 0.9, 0.18, 30, 0], ['wall-burst', 'burst', BASE + 0.4, Math.PI, 0.1, 30, 0], ['wall-back', 'run', BASE + 12.3, 0, 0.25, 22, 24]]) {
            await freeze(t);
            await set({ y: fy, z: zm, t, mode });
            await stand(0, 0, zm + dz - (yaw === Math.PI ? 20 : 0) , yaw, pitch, dist, { wait: 800 });
            await snap(name);
        }
        await ev(() => { clearInterval(window.__mon); window.__qa.view().stageFx.chaser(false); });
    }
    // ----- the Cable Spider (stage 11): in its room, three moments of its walk, and close -----
    if (want('spider')) {
        await toWorld(0, 10);
        const k = stageOf(0, 'giant'), o = hz(0, k, 'giant'), q = { x: 0, z: 0, ry: 0 };
        const t0 = BASE + o.period * 0.13;
        SG.giantAt(o, t0, q);
        // three moments a tenth of a second apart (the legs: a foot down, lifting, swinging forward), the camera on the spider's side
        for (const [n, dt] of [['a', 0], ['b', 0.1], ['c', 0.2]]) {
            await freeze(t0 + dt);
            SG.giantAt(o, t0 + dt, q);
            await stand(0, q.x > 0 ? q.x - 20 : q.x + 20, q.z + 8, q.x > 0 ? -Math.PI / 2 : Math.PI / 2, 0.1, 7, { wait: 600, dy: 4 });
            await snap('spider-' + n);
        }
        await freeze(t0);
        SG.giantAt(o, t0, q);
        // from the side, near the spider (outside its reach)
        await stand(0, q.x + (q.x > 0 ? -13 : 13), q.z + 6, q.x > 0 ? -Math.PI / 2 : Math.PI / 2, 0.1, 9);
        await snap('spider-close');
        await stand(0, q.x, q.z + 15, 0, 0.0, 5, { dy: 6 });
        await snap('spider-front');
    }
    // ----- the spiked ceiling (stage 12), up and slammed down -----
    if (want('press')) {
        await toWorld(0, 11);
        const k = stageOf(0, 'crusher'), o = hz(0, k, 'crusher');
        await freeze(timeWhere(o, (oo, t) => SG.crusherY(oo, t) > 14.9));
        await stand(0, 0, o.z + 24, 0, 0.12, 12);
        await snap('press-up');
        await freeze(timeWhere(o, (oo, t) => SG.crusherY(oo, t) === 0));
        await stand(0, 0, o.z + 24, 0, 0.12, 12);
        await snap('press-down');
        await stand(0, 7, o.z + 10, -0.5, 0.1, 5);
        await snap('press-down-close');
    }
    // ----- the lava flood (stage 13): dry, seeping, up -----
    if (want('flood')) {
        await toWorld(0, 12);
        const k = stageOf(0, 'flood'), o = hz(0, k, 'flood');
        await freeze(timeWhere(o, (oo, t) => SG.floodDry(oo, t) > o.period * 0.5));
        await stand(0, 0, o.z1 + 8, 0, 0.3, 14);
        await snap('flood-dry');
        await freeze(timeWhere(o, (oo, t) => SG.floodWarn(oo, t) > 0.75));
        await stand(0, 0, o.z1 + 8, 0, 0.3, 14);
        await snap('flood-warn');
        await freeze(timeWhere(o, (oo, t) => SG.floodLevel(oo, t) >= SG.FLOOD.h - 0.001));
        await stand(0, 0, o.z1 + 8, 0, 0.3, 14);
        await snap('flood-up');
        await stand(0, 0, o.z1 + 8, 0.6, 0.18, 6);
        await snap('flood-up-close');
    }
    // ----- the flicker keys and the rotten keys -----
    if (want('keys')) {
        await toWorld(0, 14);
        const k = stageOf(0, 'blink'), o = hz(0, k, 'blink');
        await freeze(BASE + o.period * 0.37);
        await stand(0, 0, wallZ(k) - 22, 0, 0.35, 14);
        await snap('blink');
        const k2 = stageOf(0, 'crumble');
        await toWorld(0, k2);
        await freeze(BASE);
        await stand(0, 0, wallZ(k2) - 24, 0, 0.35, 14);
        await snap('crumble');
        const k3 = stageOf(0, 'bounce');
        await toWorld(0, k3);
        await stand(0, 0, wallZ(k3) - 20, 0, 0.3, 14);
        await snap('bounce');
    }
    // ----- what the stages' own art costs (world 0: every mesh of it shown, its triangles and the instances it holds) -----
    if (want('stats')) {
        await toWorld(0, 10);
        const st = await ev(() => {
            const q = window.__qa, fx = q.view().stageFx, out = [];
            fx.showAll(true);
            q.scene.traverse((o) => {
                if (!(o.isMesh || o.isPoints) || !o.geometry || !o.geometry.attributes.position) return;
                const m = o.material, key = m && m.customProgramCacheKey ? String(m.customProgramCacheKey()) : '';
                if (!/^frk-/.test(key) && !(m && m.isShaderMaterial)) return;
                const g = o.geometry, tris = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);
                out.push([key.slice(0, 22) || 'shader', tris, o.isInstancedMesh ? o.count : 1]);
            });
            fx.showAll(false);
            return out.sort((x, y) => y[1] - x[1]);
        });
        console.log('stage art [program, triangles, instances]:', JSON.stringify(st));
    }
    // ----- the skull lanterns (the Crimson Crypt's Lantern Drop) -----
    if (want('lantern')) {
        const k = stageOf(1, 'gumballs');
        await toWorld(1, k);
        const o = hz(1, k, 'gumballs');
        const t0 = BASE + SG.GUM.warn + SG.GUM.fall * 0.6;
        // a time with a few lanterns in the air and a few shadows growing
        let best = t0, bn = 0;
        for (let t = BASE; t < BASE + 4; t += 0.05) { const l = SG.gumballsAt(o, t); const air = l.filter((d) => t - d.t0 > SG.GUM.warn && t - d.t0 < SG.GUM.warn + SG.GUM.fall).length; if (air > bn) { bn = air; best = t; } }
        await freeze(best);
        await stand(1, 0, o.z1 + 12, 0, 0.3, 12);
        await snap('lantern');
        await freeze(best + 0.5);
        await stand(1, 0, o.z1 + 12, 0, 0.3, 12);
        await snap('lantern-landed');
    }
} catch (e) { console.error(e); errs.push(String(e)); }
console.log('errors', page.errors, errs);
await b.close(); stop();
process.exit(page.errors.length || errs.length ? 1 : 0);
