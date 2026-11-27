// The realism pass's look at the haunted world: the spawn and the Foyer, the halls, the lava (pits, lakes, the flood, the molten wall),
// the monsters close up and chasing, the spring keys and the keys close up; draws and triangles with each, and any console error.
// A copy of horror-look.mjs with the hazard shots of hazard-look.mjs. Run: TEST_PORT=3280 VITE_PORT=5801 OUT_DIR=... node tests/real-look.mjs
// (ONLY=a,b limits the shots by group: foyer, halls, lava, flood, wall, clack, chase, maw, spider, balls, spring, keys; Q=low; PERF=1 measures
// the frame rate at the spawn and in a hall; W / H: the window; HUD=1 keeps the HUD; WORLDS=1 also looks at the other worlds)
import { startServer, startVite, stopAll, launch, open, shot, sleep, measure, TEST_PORT, VITE_PORT } from './lib.mjs';
import { stagePlan, floorY, wallZ } from '../shared/world.js';
import * as SG from '../shared/stages.js';
import { recLevel } from '../shared/config.js';

const only = (process.env.ONLY || '').split(',').filter(Boolean), want = (n) => !only.length || only.includes(n);
await startServer(TEST_PORT, { QA: '1', NO_BOTS: '1' });
await startVite();
const b = await launch();
const W0 = +(process.env.W || 1280), H0 = +(process.env.H || 720);
const page = await open(b, 'http://localhost:' + VITE_PORT + '/', { w: W0, h: H0, q: process.env.Q || 'medium', uid: 'real' + Date.now() });
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const stats = [];
const snap = async (name) => {
    await shot(page, name);
    const d = await ev(() => { const q = window.__qa, g = q.diag(); return { calls: g.calls, tris: g.tris, programs: g.programs, ratio: g.ratio, q: q.state().q }; });
    stats.push([name, d]);
    console.log(name, JSON.stringify(d));
};
const HUD = process.env.HUD === '1';
const hudOff = () => ev((h) => { const q = window.__qa; q.close(); if (!h) q.hud(false); }, HUD);
// stand somewhere, facing yaw (cam.yaw 0: north), the camera pitch and distance; hide: the runner's avatar off the picture
const stand = async (w, x, z, yaw, pitch, dist, o) => {
    o = o || {};
    await ev((a) => {
        const q = window.__qa; q.close(); if (!a.hud) q.hud(false); q.P.shieldUntil = a.shield ? 1e12 : -9;
        q.teleport(a.x, a.y, a.z, Math.PI); q.look(a.yaw, a.pitch, a.dist);
        try { const m = q.me(); if (m && m.root) m.root.traverse((n) => n.layers.set(a.hide ? 20 : 0)); } catch (e) { /* no avatar */ }
    }, { x, y: floorY(w, z) + 0.2 + (o.dy || 0), z, yaw, pitch, dist, hide: !!o.hide, hud: HUD, shield: !!o.shield });
    await sleep(o.wait || 1000);
};
let world = 0;
const toWorld = async (w, k) => {
    if (w !== world) {
        await ev((ww) => { const q = window.__qa; q.give({ openWorlds: true }); q.send('world', { w: ww }); }, w);
        await page.waitForFunction((ww) => window.__qa && window.__qa.view() && window.__qa.view().w === ww, { timeout: 60000, polling: 250 }, w);
        await sleep(3000);
        world = w;
    }
    await ev((a) => { const q = window.__qa; q.close(); q.give({ lv: a.lv, best: 20, world: a.w, reviveAt: 0 }); }, { lv: recLevel(w, Math.max(0, k)), w });
    await sleep(300);
};
const stageOf = (w, type, nth = 0) => { let n = 0; for (let k = 0; k < 20; k++) if (stagePlan(w, k).type === type && n++ === nth) return k; return -1; };
const hz = (w, k, kind) => stagePlan(w, k).list.find((o) => o.kind === kind);
let BASE = 1000;
const freeze = (t) => ev((s) => { window.__qa.net.fixedNow = s * 1000; }, t);
const thaw = () => ev(() => { delete window.__qa.net.fixedNow; });
const timeWhere = (o, f, from = BASE) => { for (let t = from; t < from + 60; t += 0.01) if (f(o, t)) return t; return from; };

await sleep(800);
// (the blackout's own dark screen off: these pictures are of the world's art)
await page.addStyleTag({ content: '#dark, #darkBar { display: none !important }' });
// (the automatic step-down held off: the pictures are of the quality asked for)
await ev(() => { const q = window.__qa; q.noWatch(true); q.close(); q.give({ speed: 1e30, noShade: true }); });
await hudOff();
await sleep(600);
BASE = Math.floor(await ev(() => window.__qa.net.now() / 1000));
const N = 0, S = Math.PI, WW = Math.PI / 2, EE = Math.PI * 1.5;
try {
    if (want('foyer')) {
        await stand(0, 0, 100, N, 0.22, 24); await snap('a_spawn');
        if (process.env.PERF) console.log('perf spawn', JSON.stringify(await measure(page, 4)));
        await stand(0, -70, 70, EE, 0.2, 24); await snap('b_foyer_west');
        await stand(0, 0, 52, S, 0.2, 26); await snap('b_foyer_north');
        await stand(0, 0, 112, N, 0.05, 20); await snap('b_foyer_mouth');
        await stand(0, -72, 60, WW, 0.16, 10, { hide: true }); await snap('c_cage_close');
        await stand(0, -90, 98, WW, 0.1, 9, { hide: true }); await snap('c_shop_close');
        await stand(0, -38, 118, S, 0.18, 18); await snap('c_treadmills');
        await stand(0, 88, 100, EE, 0.14, 20); await snap('c_east');
    }
    if (want('halls')) {
        { const z = wallZ(1); await stand(0, 0, z + 30, N, 0.1, 20); await snap('d_doorway'); }
        for (const k of [0, 2, 4, 6]) { await toWorld(0, k); const z = wallZ(k) - 14; await stand(0, 0, z, N, 0.18, 22, { shield: stagePlan(0, k).type === 'chase' }); await snap('e_stage' + (k + 1)); if (process.env.PERF && k === 2) console.log('perf hall', JSON.stringify(await measure(page, 4))); }
        { await toWorld(0, 2); const z = (wallZ(2) + wallZ(3)) / 2; await stand(0, -8, z, 0.5, 0.15, 18); await snap('e_hall_side'); }
        { await toWorld(0, 8); const z = wallZ(8) - 30; await stand(0, 0, z, N, 0.35, 12, { hide: true }); await snap('e_keys_close'); }
    }
    if (want('keys')) {
        await toWorld(0, 1);
        await stand(0, -4, wallZ(1) - 24, 0.45, 0.62, 9, { hide: true }); await snap('k_keys_top');
        await stand(0, 6, wallZ(1) - 40, -0.7, 0.24, 7, { hide: true }); await snap('k_keys_low');
    }
    if (want('lava')) {
        { const k = stageOf(0, 'crossballs'); await toWorld(0, k); const o = hz(0, k, 'cross'); await freeze(BASE + 0.3); await stand(0, 0, wallZ(k) - 20, N, 0.3, 20); await snap('f_lava_bridge'); await stand(0, 9, o.z + 20, 0.35, 0.55, 14, { hide: true }); await snap('f_lava_top'); await thaw(); }
        { const k = stageOf(0, 'vbridge') >= 0 ? stageOf(0, 'vbridge') : stageOf(0, 'lavagate'); await toWorld(0, k); const lk = stagePlan(0, k).lakes[0]; await freeze(BASE + 1.2); await stand(0, 0, lk.z1 + 9, N, 0.28, 16); await snap('f_lava_gate'); await stand(0, -12, lk.z1 - 8, -0.35, 0.2, 7, { hide: true, dy: 1 }); await snap('f_lava_close'); await thaw(); }
        { const k = stageOf(0, 'field', 1); await toWorld(0, k); const p = stagePlan(0, k).list.find((o) => o.kind === 'pool'); await stand(0, 0, p.z1 + 12, N, 0.4, 14); await snap('f_pit'); }
        { const k = stageOf(0, 'moat'); await toWorld(0, k); await stand(0, 0, wallZ(k) - 30, N, 0.24, 20); await snap('f_moat'); }
    }
    if (want('flood')) {
        const k = stageOf(0, 'flood'); await toWorld(0, k); const o = hz(0, k, 'flood');
        await freeze(timeWhere(o, (oo, t) => SG.floodWarn(oo, t) > 0.75)); await stand(0, 0, o.z1 + 8, N, 0.3, 14); await snap('g_flood_warn');
        await freeze(timeWhere(o, (oo, t) => SG.floodLevel(oo, t) >= SG.FLOOD.h - 0.001)); await stand(0, 0, o.z1 + 8, N, 0.3, 14); await snap('g_flood_up');
        await stand(0, 0, o.z1 + 8, 0.6, 0.18, 6, { hide: true }); await snap('g_flood_close');
        await thaw();
    }
    if (want('wall')) {
        await toWorld(0, 0);
        // (in the first hall, where nothing can end you)
        const zm = wallZ(0) - 34, fy = floorY(0, zm);
        const set = (a) => ev((a) => { const q = window.__qa, fx = q.view().stageFx; clearInterval(window.__mon); if (a.mode === 'burst') fx.chaser(true, 0, a.y, a.z, 0, a.t - 0.4, a.mode, 'wall'); window.__mon = setInterval(() => fx.chaser(true, 0, a.y, a.z, 0, a.t, a.mode, 'wall'), 16); }, a);
        for (const [name, mode, t, yaw, pitch, dist, dz] of [['h_wall_front', 'run', 12.3, Math.PI, 0.12, 22, -20], ['h_wall_three', 'run', 12.7, Math.PI + 0.75, 0.2, 26, -14], ['h_wall_close', 'run', 13.1, Math.PI, 0.02, 10, -6], ['h_wall_back', 'run', 12.3, 0, 0.3, 26, -6], ['h_wall_burst', 'burst', 0.45, Math.PI, 0.1, 30, -20]]) {
            await freeze(BASE + t);
            await set({ y: fy, z: zm, t: BASE + t, mode });
            await stand(0, 0, zm + dz, yaw, pitch, dist, { wait: 900, hide: false });
            await snap(name);
        }
        await ev(() => { clearInterval(window.__mon); window.__qa.view().stageFx.chaser(false); });
        await thaw();
    }
    if (want('clack')) {
        await toWorld(0, 0);
        // (in the first hall, where nothing can end you)
        const zm = wallZ(0) - 34, fy = floorY(0, zm);
        const set = (a) => ev((a) => { const q = window.__qa, fx = q.view().stageFx; clearInterval(window.__mon); if (a.mode === 'burst') fx.chaser(true, a.x, a.y, a.z, a.ry, a.t - 0.45, a.mode, 'monster'); window.__mon = setInterval(() => fx.chaser(true, a.x, a.y, a.z, a.ry, a.t, a.mode, 'monster'), 16); }, a);
        const shots = [['i_clack_run', 'run', 3.37, Math.PI, 0.08, 12], ['i_clack_three', 'run', 3.62, Math.PI + 0.7, 0.12, 14], ['i_clack_bite', 'bite', 3.5, Math.PI + 0.2, 0.06, 11], ['i_clack_face', 'bite', 3.5, Math.PI + 0.35, -0.05, 7, 2.6], ['i_clack_above', 'run', 3.4, Math.PI + 0.3, 0.75, 14, 1], ['i_clack_back', 'run', 3.37, 0, 0.4, 18], ['i_clack_close', 'bite', 3.5, Math.PI + 0.25, 0.05, 6, 3.4, -8], ['i_clack_down', 'run', 3.4, Math.PI + 0.2, 0.62, 11, 1, -7]];
        // (dz: the runner stood in front of him, so the see-through window round them takes nothing of him)
        for (const [name, mode, t, yaw, pitch, dist, dy, dz] of shots) {
            await freeze(BASE + t);
            await set({ x: 0, y: fy, z: zm + 4, ry: 0, t: BASE + t, mode });
            await stand(0, 0, zm + 4 + (dz || 0), yaw, pitch, dist, { wait: 800, dy, hide: true });
            await snap(name);
        }
        await ev(() => { clearInterval(window.__mon); window.__qa.view().stageFx.chaser(false); });
        await thaw();
    }
    if (want('chase')) {
        const k = stageOf(0, 'chase'); await toWorld(0, k);
        await ev((a) => { const q = window.__qa; q.close(); if (!a.hud) q.hud(false); q.P.shieldUntil = 1e12; q.teleport(0, 0, q.wallZ(a.k) + 10, Math.PI); q.look(0, 0.2, 14); q.auto(true); const m = q.me(); if (m && m.root) m.root.traverse((n) => n.layers.set(0)); }, { k, hud: HUD });
        for (let i = 0; i < 6; i++) { await sleep(600); if (i >= 1) await snap('j_chase_' + i); }
        await ev(() => { const q = window.__qa; q.auto(false); });
        const kw = stageOf(0, 'lavachase'); await toWorld(0, kw);
        await ev((a) => { const q = window.__qa; q.close(); if (!a.hud) q.hud(false); q.P.shieldUntil = 1e12; q.teleport(0, 0, q.wallZ(a.k) + 10, Math.PI); q.look(0, 0.2, 14); q.auto(true); }, { k: kw, hud: HUD });
        for (let i = 0; i < 6; i++) { await sleep(600); if (i >= 1) await snap('j_molten_' + i); }
        await ev(() => { const q = window.__qa; q.auto(false); });
    }
    if (want('maw')) {
        const k = stageOf(0, 'maw'); await toWorld(0, k); const o = hz(0, k, 'maw');
        await freeze(timeWhere(o, (oo, t) => SG.mawOpen(oo, t) > 0.999)); await stand(0, 0, o.z + 25, N, 0.14, 12); await snap('l_maw_open');
        await stand(0, 0, o.z + 11, 0.3, 0.05, 6, { hide: true }); await snap('l_maw_close');
        await freeze(timeWhere(o, (oo, t) => SG.mawOpen(oo, t) < 0.001)); await stand(0, 0, o.z + 25, N, 0.14, 12); await snap('l_maw_shut');
        await thaw();
    }
    if (want('spider')) {
        const k = stageOf(0, 'giant'); await toWorld(0, k); const o = hz(0, k, 'giant'), q = { x: 0, z: 0, ry: 0 };
        const t0 = BASE + o.period * 0.13; await freeze(t0); SG.giantAt(o, t0, q);
        await stand(0, q.x + (q.x > 0 ? -13 : 13), q.z + 6, q.x > 0 ? -Math.PI / 2 : Math.PI / 2, 0.12, 9, { hide: true }); await snap('m_spider_side');
        await stand(0, q.x, q.z + 15, N, 0.0, 5, { dy: 6, hide: true }); await snap('m_spider_front');
        await thaw();
    }
    if (want('balls')) {
        const k = stageOf(0, 'boulders'); await toWorld(0, k); const o = hz(0, k, 'boulders');
        const t0 = timeWhere(o, (oo, t) => Math.abs(SG.ballZ(oo, 0, t) - (oo.z1 - 38)) < 1.2 && SG.ballZ(oo, 1, t) < oo.z1 - 70);
        await freeze(t0); await stand(0, 0, o.z1 + 4, N, 0.14, 12); await snap('n_balls_hill');
        await freeze(t0 + 0.3); const z0 = SG.ballZ(o, 0, t0 + 0.3); await stand(0, o.lanes[0], z0 + 17, N, 0.08, 6, { hide: true }); await snap('n_ball_close');
        await thaw();
    }
    if (want('spring')) {
        const k = stageOf(0, 'bounce'); await toWorld(0, k); const p = stagePlan(0, k).plats[0];
        await stand(0, 0, wallZ(k) - 6, N, 0.22, 14); await snap('o_spring');
        await stand(0, p.x + 9, p.z + 6, 0.9, 0.18, 9, { hide: true }); await snap('o_spring_close');
        const k2 = stageOf(0, 'crusher'); await toWorld(0, k2); const o2 = hz(0, k2, 'crusher');
        await freeze(timeWhere(o2, (oo, t) => SG.crusherY(oo, t) > 14.9)); await stand(0, 0, o2.z + 24, N, 0.12, 12); await snap('o_press'); await thaw();
    }
    if (process.env.WORLDS) for (const w of [1, 2, 3]) {
        await toWorld(w, 0);
        await stand(w, 0, 100, N, 0.22, 26); await snap('w' + (w + 1) + '_foyer');
        await stand(w, 0, wallZ(0) - 14, N, 0.18, 22); await snap('w' + (w + 1) + '_hall1');
        const k = stageOf(w, 'crossballs'); await toWorld(w, k); await stand(w, 0, wallZ(k) - 20, N, 0.3, 20); await snap('w' + (w + 1) + '_lava');
    }
} catch (e) { console.error(e); }
console.log('programs', await ev(() => window.__qa.diag().programs));
if (stats.length) console.log('calls/tris', JSON.stringify(Object.fromEntries(stats.map(([n, d]) => [n, d.calls + '/' + d.tris]))));
console.log('load', page.loadSecs, 'errors', JSON.stringify(page.errors), JSON.stringify(await ev(() => window.__qa.errors())));
await b.close(); stopAll();
process.exit(page.errors.length ? 1 : 0);
