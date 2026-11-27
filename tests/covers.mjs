// The two store covers (1920x1080, 800x800), rendered from the game itself at High: a runner sprinting down Clackjaw's Den (Stage 3
// of Midnight Manor), Clackjaw lunging after them a few studs behind (his keycap teeth, his long clawed arms), the stage's keycap
// colourway and the haunted walls, with the FRIGHT KEYS title, the +1 SPEED badge, "+1" pops and the tagline over it.
// How: no floating numbers or name tag, the HUD hidden; the runner comes through Stage 3's door at the stage's own pace (so
// Clackjaw keeps close), the camera in front of them looking back; the frame is held (the game's next animation frame is kept back)
// the moment Clackjaw is the wanted distance behind (a run that misses it, or a catch, goes again). Then the lettering.
// Run: node tests/covers.mjs   (TEST_PORT / VITE_PORT move it)
import fs from 'node:fs';
import path from 'node:path';
import { startServer, startVite, stopAll, launch, open, qa, sleep, ROOT, TEST_PORT } from './lib.mjs';

await startServer(TEST_PORT, { QA: '1', NO_BOTS: '1' });
await startVite();
const browser = await launch();
const dir = path.join(ROOT, 'covers');
fs.mkdirSync(dir, { recursive: true });

// ----- the lettering (SVG: a thick navy outline under a gradient fill, a hard drop under that) -----
const N = '#141428', F = "'Russo One', 'Arial Black', sans-serif";
let gid = 0;
// one line of words, centred: spans [{ t, c: [top, bottom] }], baseline y, outline width
const words = (spans, size, y, stroke, ls) => {
    const id = 'w' + (gid++);
    const grads = spans.map((s, i) => `<linearGradient id="${id}${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.c[0]}"/><stop offset="1" stop-color="${s.c[1]}"/></linearGradient>`).join('');
    const line = (fill, extra) => `<text x="50%" y="${y}" text-anchor="middle" font-family="${F}" font-size="${size}" letter-spacing="${ls}" ${extra}>${spans.map((s, i) => `<tspan fill="${fill || `url(#${id}${i})`}">${s.t}</tspan>`).join(' ')}</text>`;
    const out = `stroke="${N}" stroke-width="${stroke * 2}" stroke-linejoin="round"`;
    return `<defs>${grads}</defs>${line(N, out + ` transform="translate(0 ${Math.round(size * 0.075)})"`)}${line(N, out)}${line('', '')}`;
};
// a "+1" popping off the runner: the game's bolt, then the number white to gold (like the game's own step numbers)
const pop = ([px, py, size, rot, text]) => {
    const id = 'p' + (gid++), tw = size * (0.62 * text.length + 0.7), th = size * 1.3, x = size * 0.66, y = th * 0.5 + size * 0.36, b = size * 0.84;
    const num = (extra) => `<text x="${x}" y="${y}" font-family="${F}" font-size="${size}" stroke="${N}" stroke-width="${size * 0.16}" stroke-linejoin="round" ${extra}>${text}</text>`;
    return `<svg style="position:absolute;left:${px}%;top:${py}%;transform:translate(-50%,-50%) rotate(${rot}deg);overflow:visible;filter:drop-shadow(0 ${size * 0.06}px ${size * 0.08}px rgba(0,0,40,.45))" width="${tw}" height="${th}" viewBox="0 0 ${tw} ${th}">`
        + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0.15" stop-color="#ffffff"/><stop offset="1" stop-color="#ffd23a"/></linearGradient></defs>`
        + `<g transform="translate(0 ${th * 0.5 - size * 0.42}) scale(${b / 100})"><path d="M58 0 L14 58 L44 58 L30 100 L82 36 L52 36 L66 0 Z" fill="#3ad8ff" stroke="${N}" stroke-width="10" stroke-linejoin="round" paint-order="stroke"/><path d="M58 6 L22 54 L36 54" fill="none" stroke="#c8f6ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`
        + num(`fill="${N}" transform="translate(0 ${size * 0.06})"`) + num(`paint-order="stroke" fill="url(#${id})"`) + '</svg>';
};
// the whole overlay for a w x h cover: pops, the title (two lines on the square), the badge over it, the tagline ribbon at the bottom
function lettering(w, h, pops) {
    const sq = w < 1000, L = sq ? { badge: 38, bh: 58, t: 98, gap: 0, top: 16, st: 8 } : { badge: 50, bh: 76, t: 150, gap: 0, top: 22, st: 10 };
    const y1 = L.bh + 6 + L.t * 0.86, H = y1 + 40;
    const SAND = ['#f4ecff', '#b48aff'], SUN = ['#ffd0a0', '#ff3a4a'];
    // (one line on both: on the square too, so Clackjaw behind the runner isn't under it)
    const title = words([{ t: 'FRIGHT', c: SAND }, { t: 'KEYS', c: SUN }], L.t, y1, L.st, 3);
    const tag = sq ? 40 : 66;
    return `<div id="cover" style="position:fixed;inset:0;z-index:99;pointer-events:none;overflow:hidden">${pops.map(pop).join('')}`
        + `<svg style="position:absolute;left:0;top:${L.top}px;overflow:visible;filter:drop-shadow(0 10px 18px rgba(0,0,40,.45))" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}">${title}</svg>`
        + `<div style="position:absolute;left:50%;top:${L.top}px;transform:translateX(-50%) rotate(-2deg);height:${L.bh}px;box-sizing:border-box;padding:${L.badge * 0.12}px ${L.bh * 0.42}px 0;border-radius:${L.bh * 0.3}px;border:${sq ? 5 : 6}px solid ${N};background:linear-gradient(90deg,#6a2ad8 0%,#8a3ae8 45%,#d8283a 100%);box-shadow:0 ${sq ? 6 : 8}px 0 ${N},0 12px 22px rgba(40,10,0,.4);display:flex;align-items:center;gap:${L.bh * 0.2}px;font-family:${F};font-size:${L.badge}px;line-height:1;color:#fff;white-space:nowrap;text-shadow:0 3px 0 rgba(0,40,40,.55)"><span style="color:#ffe24a">+1 SPEED</span><span>· HORROR ESCAPE</span></div>`
        + `<div style="position:absolute;left:50%;bottom:${sq ? 22 : 34}px;transform:translateX(-50%);white-space:nowrap;font-family:${F};font-size:${tag}px;line-height:1;padding:${tag * 0.26}px ${tag * 0.55}px ${tag * 0.12}px;border-radius:${tag * 0.32}px;background:linear-gradient(rgba(34,40,78,.95),rgba(18,20,44,.95));border:${sq ? 5 : 6}px solid #ffd23a;box-shadow:0 8px 0 ${N},0 14px 26px rgba(30,10,0,.5);color:#fff;letter-spacing:.02em">${sq ? '' : 'ESCAPE THE KEYS · '}<span style="color:#ff6a5a">RUN</span> FROM CLACKJAW!</div></div>`;
}

// ----- the shots: Midnight Manor's Clackjaw's Den (Stage 3, index 2). cam: [yaw, pitch, distance] (yaw near PI: in front, looking
// back); gap: how far behind the runner Clackjaw's jaws are (studs, a range); strides: where in the run cycle
const STAGE = 2;
const SHOTS = [
    { w: 1920, h: 1080, name: 'cover-1920x1080.png', cam: [Math.PI - 0.22, 0.42, 18], gap: [5.5, 9.5], strides: [0.9, 3.95],
        pops: [[22, 50, 118, -8, '+1'], [78, 47, 96, 7, '+1'], [14, 70, 78, -5, '+1'], [86, 68, 70, 6, '+1']] },
    { w: 800, h: 800, name: 'cover-800x800.png', cam: [Math.PI - 0.22, 0.42, 18], gap: [5.5, 9.5], strides: [0.9, 3.95],
        pops: [[14, 56, 76, -9, '+1'], [86, 54, 64, 8, '+1']] },
];
try {
    for (const s of SHOTS.filter((x) => !process.env.ONLY || String(x.w) === process.env.ONLY)) {
        const page = await open(browser, 'http://localhost:5789/', { w: s.w, h: s.h, dpr: 1, q: 'high', uid: 'cover' + s.w + Date.now() });
        // Level 1, the guide's chevrons gone (they stop for a seasoned player), a rainbow trail
        await qa(page, () => { const q = window.__qa; q.noWatch(true); q.close(); window.__noFloat = true; q.give({ wins: 5e6, gems: 3000, lv: 8, best: 9, steps: 10000 }); });
        await sleep(2500);
        await qa(page, () => { window.__qa.send('trail', { i: 8 }); });
        await sleep(800);
        await qa(page, () => {
            const q = window.__qa; q.close();
            const me = q.me(); if (me && me.label) me.label.visible = false;
            for (const sel of ['#hud', '#touch', '#toasts', '#bigText', '#popup', '#winPop', '#lvlUp', '#fps', '#tips', '#wallBar', '#revive', '#padHint', '#promptBtn', '#flyLayer', '#queueBar', '#flash']) { const e = document.querySelector(sel); if (e) e.style.display = 'none'; }
        });
        const got = await page.evaluate(async (s, STAGE) => {
            const q = window.__qa, plan = q.stagePlan(STAGE);
            // (a chemical tank between the camera and the runner, or Clackjaw behind them: not this frame; nor one where he's still coming up
            // out of his vent: 1.4 s after the run starts he's out and running)
            const blocked = (tx, tz, chaser) => {
                const c = q.camera.position, dx = tx - c.x, dz = tz - c.z, L2 = dx * dx + dz * dz || 1;
                for (const o of plan.list) {
                    // (a low barrier between the camera and them, or one they're at; a slime pit they're about to jump or over)
                    if (!chaser && o.kind === 'hurdle' && ((o.z - c.z) * (o.z - tz) < 0 || Math.abs(o.z - tz) < 5)) return true;
                    if (!chaser && o.kind === 'pool' && tz < o.z1 + 10 && tz > o.z0 - 6) return true;
                    if (o.kind !== 'pillars') continue;
                    for (const p of o.list) { const t = Math.max(0, Math.min(1, ((p.x - c.x) * dx + (p.z - c.z) * dz) / L2)); if (Math.hypot(p.x - (c.x + t * dx), p.z - (c.z + t * dz)) < p.s / 2 + 1.4) return true; }
                }
                return false;
            };
            const stride = () => { const m = q.me(), r = m && m.blox && m.blox.motion ? m.blox.motion.anim.loco.phase : 0; return s.strides.some((x) => { const d = Math.abs(r - x); return Math.min(d, Math.PI * 2 - d) < 0.15; }); };
            let wait = false, goAt = 0, jumpHeld = false;
            // (the stage's own Recommended Level: Clackjaw runs nearly as fast as the runner, so it stays close)
            const go = () => { goAt = performance.now(); q.camFree(true); q.give({ lv: 4 }); q.teleport(0, 0, q.wallZ(STAGE) + 6, Math.PI); q.look(s.cam[0], s.cam[1], s.cam[2]); q.key('KeyS', true); };
            // (the camera's in front looking back: S runs the runner up the course, towards it)
            go();
            const t0 = performance.now();
            return await new Promise((res) => {
                const f = () => {
                    const b = q.P.b, st = q.state(), c = q.chase();
                    q.look(s.cam[0], s.cam[1], s.cam[2]);
                    // (over the low barriers and the slime pits as a player would: JUMP held from just short of one until the landing)
                    { let j = jumpHeld && !b.onGround; for (const o of plan.list) { const d = b.z - (o.kind === 'pool' ? o.z1 : o.z); if ((o.kind === 'hurdle' || o.kind === 'pool') && d > 0.4 && d < 4.6) j = true; } if (j !== jumpHeld) { jumpHeld = j; q.key('Space', j); } }
                    if (!wait && c.on && performance.now() - goAt > 1400 && c.gap >= s.gap[0] && c.gap <= s.gap[1] && b.z < q.wallZ(STAGE) - 4 && !st.dead && !blocked(b.x, b.z) && !blocked(b.x, b.z + c.gap, true)) {
                        // hold this frame: the game's next one is kept back (and given back after the screenshot)
                        window.__raf = window.requestAnimationFrame; window.__held = [];
                        window.requestAnimationFrame = (cb) => { window.__held.push(cb); return 0; };
                        return res({ gap: c.gap, secs: +((performance.now() - t0) / 1000).toFixed(1) });
                    }
                    if (performance.now() - t0 > 200000) return res({ failed: true });
                    // too far up the stage with no shot, or caught: again (the death card's BACK TO LAB HQ first)
                    if (!wait && (b.z < q.wallZ(STAGE + 1) + 20 || st.dead)) {
                        wait = true;
                        setTimeout(() => { if (q.P.dead) q.actions.giveUp(); setTimeout(() => { wait = false; go(); }, 3600); }, st.dead ? 400 : 50);
                    }
                    requestAnimationFrame(f);
                };
                requestAnimationFrame(f);
            });
        }, s, STAGE);
        await sleep(150);
        await page.evaluate((html) => { const d = document.createElement('div'); d.innerHTML = html; document.body.appendChild(d.firstChild); }, lettering(s.w, s.h, s.pops));
        await page.evaluate(() => document.fonts.ready);
        await sleep(300);
        await page.screenshot({ path: path.join(dir, s.name), type: 'png' });
        console.log('wrote', s.name, JSON.stringify(got), page.errors);
        await page.evaluate(() => { if (window.__raf) window.requestAnimationFrame = window.__raf; for (const cb of window.__held || []) requestAnimationFrame(cb); window.__qa.key('KeyS', false); });
        await page.close();
    }
} catch (e) { console.error(e); } finally { await browser.close(); stopAll(); }
process.exit(0);
