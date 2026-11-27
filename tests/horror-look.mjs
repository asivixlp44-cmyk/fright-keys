// Looks at the haunted world from set places: the spawn, the Foyer from four sides, a doorway, the halls of stages 1, 3, 5 and 8, a
// phone-sized portrait shot; draws and triangles with each. Run: TEST_PORT=3270 VITE_PORT=5791 OUT_DIR=... node tests/horror-look.mjs
// (ONLY=a,b limits the shots; W/H/Q as in look.mjs; PERF=1 also measures the frame rate at the spawn and in a hall; MOOD=1 previews a dark haze;
// SWITCH=medium boots on Low and switches; PATCHUI=1 patches one line of the served ui.js, see openPatched)
import { startServer, startVite, stopAll, launch, open, shot, sleep, measure, TEST_PORT } from './lib.mjs';
await startServer(TEST_PORT, { QA: '1', NO_BOTS: '1' });
await startVite();
const b = await launch();
const W0 = +(process.env.W || 1280), H0 = +(process.env.H || 720);
// (PATCHUI=1: the menus' warm-up on Medium and High throws while the Eggs tab is being reworked (JAWBREAKERS is empty): patch that one line
// in the served source, for this run only, so the world can be seen at those qualities)
const openPatched = async (url) => {
    const ctx = await b.createBrowserContext(), pg = await ctx.newPage(), errors = [];
    pg.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_|net::|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
    await pg.setViewport({ width: W0, height: H0, deviceScaleFactor: 1 });
    await pg.evaluateOnNewDocument((q, uid) => { localStorage.setItem('frk1_quality', q); localStorage.setItem('frk1_uid', uid); }, process.env.Q || 'medium', 'horror' + Date.now());
    await pg.setRequestInterception(true);
    pg.on('request', async (r) => {
        if (r.url().includes('/src/ui.js')) {
            const src = (await (await fetch(r.url())).text()).replace('const J = JAWBREAKERS[jawOpen],', 'const J = JAWBREAKERS[jawOpen] || { name: "-", wins: 0 },');
            r.respond({ status: 200, contentType: 'application/javascript', body: src });
        } else r.continue();
    });
    await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await pg.waitForFunction(() => !document.querySelector('#start') || document.querySelector('#start').hidden, { timeout: 180000, polling: 200 });
    pg.errors = errors;
    return pg;
};
const page = process.env.PATCHUI ? await openPatched('http://localhost:' + (process.env.VITE_PORT || 5789) + '/') : await open(b, 'http://localhost:5789/', { w: W0, h: H0, q: process.env.Q || 'medium', uid: 'horror' + Date.now() });
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const log = async (name) => {
    if (only && !only.has(name)) return;
    await shot(page, name);
    console.log(name, JSON.stringify(await ev(() => { const s = window.__qa.state(), d = window.__qa.diag(); return { x: s.x, z: s.z, stage: s.stage, ...d }; })));
};
// stand somewhere, facing yaw (cam.yaw: PI looks north), the camera pitch and distance
const at = async (x, z, yaw, pitch, dist, hold) => { await ev((x2, z2, y2, p2, d2) => { const q = window.__qa; q.close(); q.teleport(x2, 0, z2, y2 + Math.PI); q.look(y2, p2, d2); }, x, z, yaw, pitch, dist); await sleep(hold || 900); };
await sleep(800);
// (SWITCH=medium: boot on low, then switch: skips the loading warm-up of the menus)
if (process.env.SWITCH) { await ev((q2) => window.__qa.quality(q2), process.env.SWITCH); await sleep(5000); }
// (MOOD=1: preview the darker sky and haze a haunted world wants: the engine's moods are still the day's)
if (process.env.MOOD) await ev(async () => { const E = await import('/src/engine.js'); for (const m of Object.values(E.MOODS)) Object.assign(m, { fog: 0x1a1226, hor: 0x1a1226, zen: 0x0a0814, nad: 0x0a0814, sky: 0x8a80b0, ground: 0x302848, hemi: 0.9, amb: 0.3, near: 120, far: 520 }); window.__qa.mood('hazard'); });
await ev(() => { const q = window.__qa; q.close(); q.give({ speed: 1e30, noShade: true }); q.hud(false); });
await sleep(600);
await ev(() => window.__qa.close());
// (a new viewport that changes the device reloads the page: wait until the game is up again, then as at the start)
const ready = async () => {
    await sleep(1500);
    await page.waitForFunction(() => window.__qa && window.__qa.view() && (!document.querySelector('#start') || document.querySelector('#start').hidden), { timeout: 120000, polling: 250 });
    await sleep(2500);
    await ev(() => { const q = window.__qa; q.close(); q.give({ speed: 1e30, noShade: true }); q.hud(false); });
    await sleep(800);
};
const ck = (k) => ev((kk) => window.__qa.checkpoint(kk).z, k);
// the spawn, looking north up the keys to the course's mouth
await log('a_spawn');
if (process.env.PERF) console.log('perf spawn', JSON.stringify(await measure(page, 4)));
// the Foyer from its four sides (cam.yaw: PI looks north, 0 south, PI/2 west, 3PI/2 east; the camera sits behind the runner)
const N = 0, S2 = Math.PI, WW = Math.PI / 2, EE = Math.PI * 1.5;
await at(0, 112, N, 0.22, 24); await log('b_foyer_south');
await at(-70, 70, EE, 0.2, 24); await log('b_foyer_west');
await at(70, 70, WW, 0.2, 24); await log('b_foyer_east');
await at(0, 52, S2, 0.2, 26); await log('b_foyer_north');
// the shop, the altar, the bench, the cage, the portal, the treadmills, the mouth
await at(-82, 98, WW, 0.12, 20); await log('c_shop');
await at(88, 74, EE, 0.12, 20); await log('c_altar');
await at(88, 122, EE, 0.12, 20); await log('c_bench');
await at(-76, 62, WW, 0.2, 24); await log('c_cage');
await at(-90, 98, WW, 0.1, 9); await log('c_shop_close');
await at(90, 74, EE, 0.1, 9); await log('c_altar_close');
await at(90, 122, EE, 0.1, 9); await log('c_bench_close');
await at(-72, 60, WW, 0.16, 10); await log('c_cage_close');
await at(0, 128, S2, 0.15, 22); await log('c_portal');
await at(-38, 118, S2, 0.18, 18); await log('c_treadmills');
await at(0, 56, N, 0.14, 20); await log('c_mouth');
await at(46, 62, N, 0.18, 20); await log('c_boards');
// a doorway (stage 2's), from the south
{ const z = await ck(1); await at(0, z + 38, N, 0.1, 22); await log('d_doorway'); await at(10, z + 12, N, 0.05, 14); await log('d_doorway_close'); }
// stage halls: 1, 3, 5, 8
for (const k of [0, 2, 4, 7]) { const z = await ck(k); await at(0, z - 8, N, 0.18, 22); await log('e_stage' + (k + 1)); if (process.env.PERF && k === 2) console.log('perf hall', JSON.stringify(await measure(page, 4))); }
// a Recommended Level board, the middle of a hall, a wall maze, the far end of the course
{ const z = await ck(2); await at(-8, z + 30, N, 0.12, 18); await log('e_recboard'); }
{ const z0 = await ck(2), z1 = await ck(3); await at(0, (z0 + z1) / 2, N, 0.16, 20); await log('e_mid3'); }
{ const z = await ck(6); await at(0, z + 20, N, 0.2, 22); await log('e_maze'); }
{ const ne = await ev(() => window.__qa.northEnd); await at(0, ne + 70, N, 0.15, 24); await log('h_end'); }
// a phone in portrait
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ready();
await at(0, 100, N, 0.22, 30); await log('f_portrait_spawn');
{ const z = await ck(2); await at(0, z - 8, N, 0.18, 24); await log('f_portrait_hall'); }
if (process.env.WORLDS) for (const w of [1, 2, 3]) {
    await page.setViewport({ width: W0, height: H0, deviceScaleFactor: 1 });
    await ready();
    await ev((ww) => { const q = window.__qa; q.give({ openWorlds: true }); q.send('world', { w: ww }); }, w);
    await page.waitForFunction((ww) => window.__qa && window.__qa.view() && window.__qa.view().w === ww, { timeout: 60000, polling: 250 }, w);
    await sleep(3000);
    await ev(() => { window.__qa.close(); window.__qa.hud(false); });
    await at(0, 100, N, 0.22, 26); await log('g_world' + (w + 1) + '_foyer');
    const z = await ck(0); await at(0, z - 8, N, 0.18, 22); await log('g_world' + (w + 1) + '_hall1');
    const z3 = await ck(2); await at(0, z3 - 8, N, 0.18, 22); await log('g_world' + (w + 1) + '_hall3');
}
console.log('load', page.loadSecs, 'errors', page.errors);
await b.close(); stopAll();
process.exit(0);
