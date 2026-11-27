// The wall decor of the haunted halls and the Foyer: a canvas-drawn atlas of sixteen little horror trinkets (cracked porcelain masks,
// a horned skull on a shield, stitched-grin plates, two portraits whose eyes glow, a broken clock, candles, a cobweb for the corners,
// a bat, a raven, a glowing handprint, an eyeball, chains, a little coffin that something peeks out of, an iron sconce and a moonlit
// window) and the way they are hung: every one is a flat quad on a wall, all of a stage's in one Kit, all the Kits one material and
// one batched draw, each stage's culled like the rest of the hall. Kid-friendly creepy, nothing gory, all original.
// The look is baked into the atlas: drawn, then weathered (grain, grime, every edge bevelled as if carved, thinner dark lines). The
// shader lights what doesn't glow with the halls' baked light (lightfield.js: the candle pools, the moon, the dark corners), keeps the
// bright pixels (the glow: eyes, the moon) at full strength, and flickers the glow of a quad flagged 1 (candles) from the shared clock,
// so no light costs the CPU anything. Candle flames are real ones (atmos.js: where each candle's wick is, flames) and every trinket casts
// a soft shadow on its wall (shadows). (The art's rule: nothing that doesn't glow has a channel over 215, everything that does has one
// over 245.)
import { T, texFrom } from './engine.js';
import { Kit, batchKits } from './geo.js';
import { CU } from './clock.js';
import { drawSkull } from './signs.js';
import { lightU, LF_VERT_LIT_PARS, LF_VERT_LIT, LF_FRAG_LIT } from './lightfield.js';
import { noiseFields, at } from './textures.js';

const C = 256, COLS = 4, ATLAS = C * COLS;
// the cells (their crop: the part of the 256 x 256 cell that has art in it, so a quad is as wide as the art is), their wall height in
// studs (min, max), how often they're picked, and whether their glow flickers
export const CELL = { mask: 0, ram: 1, grin: 2, portA: 3, portB: 4, clock: 5, candles: 6, web: 7, bat: 8, raven: 9, hand: 10, eye: 11, chains: 12, coffin: 13, sconce: 14, window: 15 };
const DEF = [
    { id: 'mask', crop: [26, 16, 230, 244], h: [4.8, 6.4], w: 1.3 },
    { id: 'ram', crop: [4, 14, 252, 242], h: [5, 6.8], w: 1.0 },
    { id: 'grin', crop: [18, 18, 238, 238], h: [4.4, 6], w: 1.2 },
    { id: 'portA', crop: [30, 14, 226, 242], h: [6, 7.8], w: 1.2 },
    { id: 'portB', crop: [28, 8, 228, 248], h: [6, 7.8], w: 1.0 },
    { id: 'clock', crop: [18, 22, 238, 242], h: [4.8, 6.4], w: 0.8 },
    { id: 'candles', crop: [34, 24, 222, 240], h: [4.4, 6], w: 1.0, flick: 1 },
    { id: 'web', crop: [0, 0, 256, 256], h: [6, 8], w: 0 },
    { id: 'bat', crop: [8, 40, 248, 196], h: [2.8, 4.4], w: 1.1 },
    { id: 'raven', crop: [10, 24, 246, 232], h: [4.4, 6], w: 1.0 },
    { id: 'hand', crop: [18, 18, 238, 238], h: [4.4, 6], w: 1.0 },
    { id: 'eye', crop: [14, 14, 242, 242], h: [4.4, 6], w: 1.0 },
    { id: 'chains', crop: [64, 6, 192, 226], h: [6, 8], w: 0.7 },
    { id: 'coffin', crop: [56, 10, 200, 246], h: [5.6, 7.6], w: 0.8 },
    { id: 'sconce', crop: [60, 20, 196, 240], h: [4.5, 5.5], w: 0, flick: 1 },
    { id: 'window', crop: [52, 6, 204, 250], h: [10, 13], w: 0 },
];
const WEIGHTS = DEF.map((d) => d.w);
const W_SUM = WEIGHTS.reduce((a, b) => a + b, 0);

// ----- the art -----
const OUTL = '#150d1c';
const poly = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
const grad = (x, y0, y1, a, b) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
function drawMask(x) {
    const cx = 128;
    x.beginPath(); x.moveTo(cx, 22);
    x.bezierCurveTo(cx + 64, 22, cx + 80, 72, cx + 66, 120); x.bezierCurveTo(cx + 58, 164, cx + 36, 214, cx, 240);
    x.bezierCurveTo(cx - 36, 214, cx - 58, 164, cx - 66, 120); x.bezierCurveTo(cx - 80, 72, cx - 64, 22, cx, 22); x.closePath();
    x.fillStyle = grad(x, 22, 240, '#d4ccc4', '#a49c9a'); x.fill(); x.lineWidth = 8; x.strokeStyle = OUTL; x.stroke();
    x.fillStyle = 'rgba(214,208,202,0.45)'; x.beginPath(); x.ellipse(cx - 28, 70, 16, 30, 0.35, 0, Math.PI * 2); x.fill();
    // the crack: from the brow down across the cheek, edged light
    for (const [w, c, dx] of [[6, OUTL, 0], [2.4, '#d0c8c0', 3]]) {
        x.beginPath(); x.moveTo(cx + 14 + dx, 26); x.lineTo(cx + 4 + dx, 62); x.lineTo(cx + 22 + dx, 86); x.lineTo(cx + 10 + dx, 118); x.lineTo(cx + 34 + dx, 150); x.lineTo(cx + 26 + dx, 178);
        x.lineWidth = w; x.strokeStyle = c; x.stroke();
    }
    // rosy cheeks, hollow eyes with a tear, a stitched grin
    x.fillStyle = 'rgba(176,92,92,0.7)'; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * 46, 148, 14, 0, Math.PI * 2); x.fill(); }
    for (const s of [-1, 1]) {
        x.beginPath(); x.ellipse(cx + s * 28, 108, 16, 24, -s * 0.3, 0, Math.PI * 2); x.fillStyle = '#120a18'; x.fill();
        x.beginPath(); x.moveTo(cx + s * 28, 130); x.quadraticCurveTo(cx + s * 34, 152, cx + s * 30, 162); x.lineWidth = 4; x.strokeStyle = '#2a2034'; x.stroke();
    }
    x.beginPath(); x.moveTo(cx - 40, 178); x.quadraticCurveTo(cx, 214, cx + 40, 178); x.lineWidth = 7; x.strokeStyle = OUTL; x.stroke();
    for (let i = -4; i <= 4; i++) { const t = i / 4, px = cx + t * 40, py = 178 + (1 - t * t) * 18; x.beginPath(); x.moveTo(px, py - 9); x.lineTo(px, py + 9); x.lineWidth = 4; x.stroke(); }
}
function drawRam(x) {
    // a wooden shield with an iron rim, a horned skull on it, its eyes glowing
    x.beginPath(); x.moveTo(34, 26); x.lineTo(222, 26); x.lineTo(222, 130); x.bezierCurveTo(222, 196, 170, 226, 128, 244); x.bezierCurveTo(86, 226, 34, 196, 34, 130); x.closePath();
    x.fillStyle = grad(x, 26, 244, '#5e3e2c', '#3a2418'); x.fill();
    x.save(); x.clip(); x.strokeStyle = 'rgba(30,16,10,0.55)'; x.lineWidth = 3; for (const px of [78, 128, 178]) { x.beginPath(); x.moveTo(px, 20); x.lineTo(px, 250); x.stroke(); } x.restore();
    x.lineWidth = 11; x.strokeStyle = OUTL; x.stroke(); x.lineWidth = 5; x.strokeStyle = '#5a5468'; x.stroke();
    // the horns: thick curls out and up, ringed
    for (const s of [-1, 1]) {
        x.beginPath(); x.moveTo(128 + s * 34, 98); x.bezierCurveTo(128 + s * 96, 78, 128 + s * 112, 138, 128 + s * 80, 168); x.bezierCurveTo(128 + s * 66, 180, 128 + s * 52, 168, 128 + s * 62, 152);
        x.lineWidth = 24; x.strokeStyle = OUTL; x.stroke(); x.lineWidth = 15; x.strokeStyle = '#cfc4a8'; x.stroke();
        x.lineWidth = 3; x.strokeStyle = 'rgba(120,104,80,0.8)'; for (const [a, b] of [[0.2, 0.5], [0.45, 0.4], [0.7, 0.3]]) { void b; const px = 128 + s * (60 + a * 40), py = 96 + a * 70; x.beginPath(); x.moveTo(px - s * 7, py - 9); x.lineTo(px + s * 7, py + 9); x.stroke(); }
    }
    drawSkull(x, 128, 134, 50, { bone: '#d4cbb2', bone3: '#b2a78c', eye: '#ff4a3a' });
}
function drawGrin(x) {
    x.beginPath(); x.arc(128, 128, 108, 0, Math.PI * 2); x.fillStyle = '#4a3a28'; x.fill(); x.lineWidth = 8; x.strokeStyle = OUTL; x.stroke();
    x.beginPath(); x.arc(128, 128, 94, 0, Math.PI * 2); x.fillStyle = grad(x, 34, 222, '#b6a272', '#8e7c52'); x.fill();
    // sewn patches
    for (const [px, py, c] of [[58, 66, '#6a5a82'], [194, 188, '#7a4a4a']]) { x.fillStyle = c; x.fillRect(px - 20, py - 20, 40, 40); x.setLineDash([5, 4]); x.lineWidth = 2.4; x.strokeStyle = '#d0c4a0'; x.strokeRect(px - 16, py - 16, 32, 32); x.setLineDash([]); }
    // button eyes sewn on with crosses, a stitched nose
    for (const s of [-1, 1]) { x.beginPath(); x.arc(128 + s * 38, 100, 17, 0, Math.PI * 2); x.fillStyle = '#241a12'; x.fill(); x.lineWidth = 3.5; x.strokeStyle = '#d0c4a0'; x.beginPath(); x.moveTo(128 + s * 38 - 9, 91); x.lineTo(128 + s * 38 + 9, 109); x.moveTo(128 + s * 38 + 9, 91); x.lineTo(128 + s * 38 - 9, 109); x.stroke(); }
    poly(x, [[128, 116], [118, 136], [138, 136]]); x.fillStyle = '#6a5636'; x.fill(); x.lineWidth = 3; x.strokeStyle = OUTL; x.stroke();
    // the grin: a wide dark crescent of teeth, stitched across
    x.beginPath(); x.moveTo(46, 142); x.quadraticCurveTo(128, 238, 210, 142); x.quadraticCurveTo(128, 174, 46, 142); x.closePath();
    x.fillStyle = '#1a1210'; x.fill(); x.lineWidth = 6; x.strokeStyle = OUTL; x.stroke();
    x.save(); x.clip(); x.fillStyle = '#d6ceb4'; for (let i = 0; i < 9; i++) { x.fillRect(54 + i * 17, 140, 12, 22); x.fillRect(54 + i * 17, 176 - Math.abs(i - 4) * 3 + 14, 12, 18); } x.restore();
    x.lineWidth = 4; x.strokeStyle = '#d0c4a0'; for (let i = 0; i <= 8; i++) { const t = i / 8, px = 52 + t * 152, py = 142 + Math.sin(t * Math.PI) * 38; x.beginPath(); x.moveTo(px, py - 14); x.lineTo(px, py + 14); x.stroke(); }
}
function drawPortA(x) {
    // a gilt frame round a gentleman with a bow tie, his eyes glowing green
    x.fillStyle = '#8a6a2e'; x.fillRect(34, 16, 188, 224); x.lineWidth = 7; x.strokeStyle = OUTL; x.strokeRect(34, 16, 188, 224);
    x.fillStyle = '#5a4220'; x.fillRect(46, 28, 164, 200); x.fillStyle = grad(x, 32, 224, '#22302c', '#0e1614'); x.fillRect(54, 36, 148, 184);
    x.save(); x.beginPath(); x.rect(54, 36, 148, 184); x.clip();
    x.fillStyle = '#12101a'; x.beginPath(); x.moveTo(40, 224); x.quadraticCurveTo(46, 160, 100, 152); x.lineTo(156, 152); x.quadraticCurveTo(210, 160, 216, 224); x.closePath(); x.fill();
    poly(x, [[110, 152], [146, 152], [128, 196]]); x.fillStyle = '#c4bcac'; x.fill();
    poly(x, [[118, 160], [138, 160], [150, 176], [106, 176]]); x.fillStyle = '#7a1e2a'; x.fill();
    x.fillStyle = '#a6a098'; x.fillRect(116, 136, 24, 22);
    x.beginPath(); x.ellipse(128, 106, 33, 44, 0, 0, Math.PI * 2); x.fillStyle = '#beb6aa'; x.fill();
    x.beginPath(); x.moveTo(94, 100); x.quadraticCurveTo(100, 54, 128, 56); x.quadraticCurveTo(158, 54, 162, 100); x.quadraticCurveTo(150, 80, 128, 78); x.quadraticCurveTo(106, 80, 94, 100); x.fillStyle = '#14101a'; x.fill();
    for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 14, 106, 9, 6, 0, 0, Math.PI * 2); x.fillStyle = '#0c1612'; x.fill(); x.beginPath(); x.ellipse(128 + s * 14, 106, 5, 3.6, 0, 0, Math.PI * 2); x.fillStyle = '#7affa0'; x.fill(); }
    x.lineWidth = 3; x.strokeStyle = '#4a4440'; x.beginPath(); x.moveTo(128, 112); x.lineTo(124, 128); x.lineTo(132, 128); x.stroke();
    x.beginPath(); x.moveTo(116, 138); x.quadraticCurveTo(128, 144, 140, 138); x.stroke();
    x.restore();
}
function drawPortB(x) {
    // an oval frame round a lady in a wide veiled hat, her eyes glowing violet
    x.beginPath(); x.ellipse(128, 128, 98, 118, 0, 0, Math.PI * 2); x.fillStyle = '#8a6a2e'; x.fill(); x.lineWidth = 7; x.strokeStyle = OUTL; x.stroke();
    x.beginPath(); x.ellipse(128, 128, 86, 106, 0, 0, Math.PI * 2); x.fillStyle = '#5a4220'; x.fill();
    x.beginPath(); x.ellipse(128, 128, 78, 98, 0, 0, Math.PI * 2); x.fillStyle = grad(x, 30, 226, '#2c2038', '#120c1c'); x.fill();
    x.save(); x.beginPath(); x.ellipse(128, 128, 78, 98, 0, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#2a1e3e'; x.beginPath(); x.moveTo(40, 232); x.quadraticCurveTo(50, 168, 104, 160); x.lineTo(152, 160); x.quadraticCurveTo(206, 168, 216, 232); x.closePath(); x.fill();
    x.fillStyle = '#b4a8a8'; x.fillRect(116, 138, 24, 26);
    x.beginPath(); x.ellipse(128, 112, 31, 40, 0, 0, Math.PI * 2); x.fillStyle = '#c0b6b6'; x.fill();
    // hair in ringlets and the wide hat with its veil
    x.fillStyle = '#1a1220'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(128 + s * (30 + i * 3), 100 + i * 20, 10, 0, Math.PI * 2); x.fill(); }
    x.beginPath(); x.ellipse(128, 78, 62, 16, 0, 0, Math.PI * 2); x.fillStyle = '#3a2a52'; x.fill(); x.lineWidth = 3; x.strokeStyle = OUTL; x.stroke();
    x.beginPath(); x.ellipse(128, 66, 32, 22, 0, 0, Math.PI * 2); x.fillStyle = '#4a3a66'; x.fill(); x.stroke();
    x.fillStyle = 'rgba(58,42,82,0.55)'; x.beginPath(); x.moveTo(70, 80); x.lineTo(186, 80); x.lineTo(168, 122); x.lineTo(88, 122); x.closePath(); x.fill();
    for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 13, 108, 8, 5.4, 0, 0, Math.PI * 2); x.fillStyle = '#10081a'; x.fill(); x.beginPath(); x.ellipse(128 + s * 13, 108, 4.8, 3.4, 0, 0, Math.PI * 2); x.fillStyle = '#e888ff'; x.fill(); }
    x.beginPath(); x.moveTo(118, 134); x.quadraticCurveTo(128, 139, 138, 134); x.lineWidth = 3.4; x.strokeStyle = '#6a3a52'; x.stroke();
    x.restore();
}
function drawClock(x) {
    x.beginPath(); x.arc(128, 132, 104, 0, Math.PI * 2); x.fillStyle = '#8a6a34'; x.fill(); x.lineWidth = 8; x.strokeStyle = OUTL; x.stroke();
    x.beginPath(); x.arc(128, 132, 86, 0, Math.PI * 2); x.fillStyle = '#cabe9e'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#5a4424'; x.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.lineWidth = i % 3 ? 4 : 8; x.strokeStyle = '#2a2018'; x.beginPath(); x.moveTo(128 + Math.sin(a) * 70, 132 - Math.cos(a) * 70); x.lineTo(128 + Math.sin(a) * 80, 132 - Math.cos(a) * 80); x.stroke(); }
    // cracks across the glass, a hand each way stopped just short of twelve
    x.lineWidth = 3; x.strokeStyle = '#4a4030'; x.beginPath(); x.moveTo(128, 132); x.lineTo(160, 96); x.lineTo(176, 104); x.moveTo(128, 132); x.lineTo(96, 76); x.moveTo(128, 132); x.lineTo(84, 148); x.lineTo(70, 144); x.stroke();
    x.strokeStyle = '#d4cbb2'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(131, 134); x.lineTo(163, 98); x.moveTo(131, 134); x.lineTo(99, 78); x.stroke();
    x.lineCap = 'round'; x.strokeStyle = '#1e1610'; x.lineWidth = 8; x.beginPath(); x.moveTo(128, 132); x.lineTo(112, 84); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(128, 132); x.lineTo(124, 62); x.stroke();
    x.beginPath(); x.arc(128, 132, 8, 0, Math.PI * 2); x.fillStyle = '#8a6a34'; x.fill(); x.lineWidth = 3; x.strokeStyle = OUTL; x.stroke();
    // a bite out of it, a cog showing through
    x.save(); x.globalCompositeOperation = 'destination-out'; poly(x, [[196, 168], [244, 190], [226, 214], [236, 240], [190, 232], [176, 202], [188, 184]]); x.fill(); x.restore();
    x.lineWidth = 6; x.strokeStyle = OUTL; poly(x, [[196, 168], [244, 190], [226, 214], [236, 240], [190, 232], [176, 202], [188, 184]]); x.globalCompositeOperation = 'destination-over'; x.stroke(); x.globalCompositeOperation = 'source-over';
}
function drawCandles(x) {
    // a dish with three candles of different heights, wax dripping down them
    x.beginPath(); x.ellipse(128, 218, 92, 20, 0, 0, Math.PI * 2); x.fillStyle = '#7a5c28'; x.fill(); x.lineWidth = 6; x.strokeStyle = OUTL; x.stroke();
    x.beginPath(); x.ellipse(128, 212, 78, 13, 0, 0, Math.PI * 2); x.fillStyle = '#a07e3a'; x.fill();
    for (const [cx, h, w] of [[76, 86, 34], [128, 130, 40], [182, 64, 32]]) {
        const top = 212 - h;
        x.fillStyle = grad(x, top, 212, '#d6caa6', '#a89b78'); x.beginPath(); x.roundRect(cx - w / 2, top, w, h, 6); x.fill(); x.lineWidth = 5; x.strokeStyle = OUTL; x.stroke();
        x.beginPath(); x.ellipse(cx, top, w / 2, 7, 0, 0, Math.PI * 2); x.fillStyle = '#e0d6b4'; x.fill(); x.stroke();
        x.fillStyle = '#d6caa6'; for (const [dx, dl] of [[-0.3, 28], [0.18, 40], [0.36, 20]]) { x.beginPath(); x.roundRect(cx + dx * w - 4, top, 9, dl, 4); x.fill(); x.beginPath(); x.arc(cx + dx * w + 0.5, top + dl, 5, 0, Math.PI * 2); x.fill(); }
        x.lineWidth = 4; x.strokeStyle = '#1e160e'; x.beginPath(); x.moveTo(cx, top - 2); x.lineTo(cx, top - 14); x.stroke();
    }
}
function drawWeb(x) {
    // a cobweb for the top-left corner: spokes from it, loops between them sagging in
    const spokes = [0, 0.3, 0.62, 0.95, 1.27, Math.PI / 2], R = 300;
    x.lineCap = 'round'; x.strokeStyle = '#c6c6d2'; x.lineWidth = 3.4;
    for (const a of spokes) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); x.stroke(); }
    for (const r of [44, 84, 126, 170, 216, 262]) for (let i = 0; i < spokes.length - 1; i++) {
        const a0 = spokes[i], a1 = spokes[i + 1], am = (a0 + a1) / 2, sag = 0.84;
        x.lineWidth = 2.6; x.beginPath(); x.moveTo(Math.cos(a0) * r, Math.sin(a0) * r); x.quadraticCurveTo(Math.cos(am) * r * sag, Math.sin(am) * r * sag, Math.cos(a1) * r, Math.sin(a1) * r); x.stroke();
    }
    // a little spider on its thread
    x.lineWidth = 2; x.beginPath(); x.moveTo(150, 120); x.lineTo(150, 170); x.stroke();
    x.fillStyle = '#1c1424'; x.beginPath(); x.ellipse(150, 182, 9, 11, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(150, 168, 6, 0, Math.PI * 2); x.fill();
    x.lineWidth = 2.4; x.strokeStyle = '#1c1424'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(150, 178 + i * 2); x.lineTo(150 + s * (14 + i * 2), 170 + i * 6); x.lineTo(150 + s * (16 + i * 2), 184 + i * 6); x.stroke(); }
    x.fillStyle = '#ff5a4a'; for (const s of [-1, 1]) { x.beginPath(); x.arc(150 + s * 2.6, 167, 1.8, 0, Math.PI * 2); x.fill(); }
}
function drawBat(x) {
    // wings spread, scalloped underneath, a small body with ears, red eyes and fangs
    for (const s of [-1, 1]) {
        const X = (v) => 128 + s * v;
        x.beginPath(); x.moveTo(X(14), 104); x.quadraticCurveTo(X(60), 52, X(116), 62); x.quadraticCurveTo(X(100), 82, X(112), 104);
        x.quadraticCurveTo(X(92), 100, X(88), 128); x.quadraticCurveTo(X(70), 112, X(58), 138); x.quadraticCurveTo(X(42), 120, X(28), 148); x.quadraticCurveTo(X(20), 130, X(10), 130); x.closePath();
        x.fillStyle = '#3a2c4a'; x.fill(); x.lineWidth = 6; x.strokeStyle = OUTL; x.stroke();
        x.lineWidth = 3; x.strokeStyle = '#5a4a70'; x.beginPath(); x.moveTo(X(16), 104); x.lineTo(X(112), 66); x.moveTo(X(16), 106); x.lineTo(X(88), 126); x.moveTo(X(16), 108); x.lineTo(X(58), 138); x.stroke();
    }
    x.beginPath(); x.ellipse(128, 124, 22, 32, 0, 0, Math.PI * 2); x.fillStyle = '#2c2238'; x.fill(); x.lineWidth = 5; x.strokeStyle = OUTL; x.stroke();
    for (const s of [-1, 1]) poly(x, [[128 + s * 8, 82], [128 + s * 22, 56], [128 + s * 24, 90]]), x.fill(), x.stroke();
    x.beginPath(); x.arc(128, 96, 20, 0, Math.PI * 2); x.fillStyle = '#34283e'; x.fill(); x.stroke();
    for (const s of [-1, 1]) { x.beginPath(); x.arc(128 + s * 8, 94, 5.6, 0, Math.PI * 2); x.fillStyle = '#ff4a42'; x.fill(); }
    x.fillStyle = '#d6ceb4'; for (const s of [-1, 1]) poly(x, [[128 + s * 6, 106], [128 + s * 11, 106], [128 + s * 8.5, 116]]), x.fill();
}
function drawRaven(x) {
    // a raven on a branch, looking to the right, one eye glowing
    x.lineCap = 'round'; x.strokeStyle = OUTL; x.lineWidth = 17; x.beginPath(); x.moveTo(18, 222); x.quadraticCurveTo(128, 204, 238, 226); x.stroke();
    x.strokeStyle = '#4a3422'; x.lineWidth = 10; x.stroke();
    x.beginPath(); x.moveTo(176, 56); x.bezierCurveTo(206, 60, 200, 100, 188, 126); x.bezierCurveTo(176, 172, 130, 212, 88, 206);
    x.lineTo(18, 238); x.lineTo(70, 188); x.bezierCurveTo(48, 142, 86, 96, 132, 80); x.bezierCurveTo(144, 60, 160, 54, 176, 56); x.closePath();
    x.fillStyle = grad(x, 50, 220, '#3e3a5c', '#22203a'); x.fill(); x.lineWidth = 7; x.strokeStyle = OUTL; x.stroke();
    x.lineWidth = 3; x.strokeStyle = '#58547c'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(82 + i * 14, 150 + i * 4); x.quadraticCurveTo(110 + i * 12, 150 + i * 14, 146 + i * 6, 160 + i * 8); x.stroke(); }
    poly(x, [[196, 74], [246, 96], [196, 100]]); x.fillStyle = '#7a6a46'; x.fill(); x.lineWidth = 5; x.strokeStyle = OUTL; x.stroke();
    x.beginPath(); x.arc(182, 78, 7.5, 0, Math.PI * 2); x.fillStyle = '#ffd43a'; x.fill(); x.beginPath(); x.arc(184, 78, 3, 0, Math.PI * 2); x.fillStyle = '#1a1010'; x.fill();
    x.strokeStyle = '#7a6a46'; x.lineWidth = 5; for (const dx of [-6, 8]) { x.beginPath(); x.moveTo(124 + dx, 206); x.lineTo(124 + dx, 218); x.stroke(); }
}
function drawHand(x) {
    // a dark smear on the wall with a glowing handprint on it, dripping
    x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 104 + Math.sin(a * 5 + 1) * 8 + Math.sin(a * 9) * 5; const px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath();
    x.fillStyle = '#20162c'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#120a1a'; x.stroke();
    x.lineCap = 'round'; x.lineJoin = 'round';
    const hand = (col, w) => {
        x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w;
        x.beginPath(); x.ellipse(128, 154, 36 - (22 - w) * 0.3, 40 - (22 - w) * 0.3, 0, 0, Math.PI * 2); x.fill();
        for (const [a, b, c, d] of [[102, 128, 92, 70], [122, 120, 122, 54], [144, 124, 154, 64], [162, 140, 182, 92], [96, 158, 52, 128]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
    };
    hand('#2c6a5c', 22); hand('#b0ecd6', 5);
    x.fillStyle = '#3a8a74'; for (const [px, py, r] of [[112, 206, 5], [134, 214, 4], [150, 200, 3.4]]) { x.fillRect(px - 2, 190, 4, py - 190); x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill(); }
}
function drawEye(x) {
    // a great eyeball in an iron ring on a dark mount: bloodshot, a glowing green iris and a slit pupil
    x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.fillStyle = '#2a1620'; x.fill(); x.lineWidth = 15; x.strokeStyle = '#4c4658'; x.stroke(); x.lineWidth = 4; x.strokeStyle = OUTL; x.beginPath(); x.arc(128, 128, 119, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#7a748a'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; x.beginPath(); x.arc(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104, 4.5, 0, Math.PI * 2); x.fill(); }
    const g = x.createRadialGradient(118, 116, 10, 128, 128, 88); g.addColorStop(0, '#d8d2ce'); g.addColorStop(1, '#a89898');
    x.beginPath(); x.arc(128, 128, 86, 0, Math.PI * 2); x.fillStyle = g; x.fill(); x.lineWidth = 5; x.strokeStyle = OUTL; x.stroke();
    x.strokeStyle = '#b04444'; x.lineWidth = 2.6; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.2, r1 = 84, r2 = 50 + (i % 3) * 8; x.beginPath(); x.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); x.quadraticCurveTo(128 + Math.cos(a + 0.2) * (r1 + r2) / 2, 128 + Math.sin(a + 0.2) * (r1 + r2) / 2, 128 + Math.cos(a - 0.05) * r2, 128 + Math.sin(a - 0.05) * r2); x.stroke(); }
    const ig = x.createRadialGradient(128, 128, 6, 128, 128, 42); ig.addColorStop(0, '#d8ffb0'); ig.addColorStop(0.6, '#7aff6a'); ig.addColorStop(1, '#2ec84a');
    x.beginPath(); x.arc(128, 128, 42, 0, Math.PI * 2); x.fillStyle = ig; x.fill(); x.lineWidth = 3.4; x.strokeStyle = '#124a1a'; x.stroke();
    x.beginPath(); x.ellipse(128, 128, 8, 30, 0, 0, Math.PI * 2); x.fillStyle = '#0c0810'; x.fill();
    x.beginPath(); x.arc(112, 108, 8, 0, Math.PI * 2); x.fillStyle = '#ffffff'; x.fill();
}
function drawChains(x) {
    // a plate on the wall with two chains hanging from it to a pair of open manacles
    x.fillStyle = '#4a4454'; x.beginPath(); x.roundRect(72, 8, 112, 34, 8); x.fill(); x.lineWidth = 6; x.strokeStyle = OUTL; x.stroke();
    x.fillStyle = '#8a8498'; for (const px of [88, 128, 168]) { x.beginPath(); x.arc(px, 25, 5, 0, Math.PI * 2); x.fill(); }
    for (const cx of [96, 160]) {
        for (let i = 0; i < 6; i++) {
            const y = 54 + i * 24, edge = i % 2;
            x.beginPath(); x.ellipse(cx, y + 11, edge ? 5 : 11, 15, 0, 0, Math.PI * 2);
            x.lineWidth = edge ? 10 : 12; x.strokeStyle = OUTL; x.stroke(); x.lineWidth = edge ? 6 : 6.4; x.strokeStyle = edge ? '#6a657a' : '#8e889e'; x.stroke();
        }
        // the cuff
        x.beginPath(); x.arc(cx, 206, 24, 0.15 * Math.PI, 0.85 * Math.PI, true); x.lineWidth = 17; x.strokeStyle = OUTL; x.stroke(); x.lineWidth = 9.5; x.strokeStyle = '#7a758a'; x.stroke();
        x.fillStyle = '#5a5468'; x.beginPath(); x.roundRect(cx - 14, 190, 28, 16, 4); x.fill(); x.lineWidth = 4; x.strokeStyle = OUTL; x.stroke();
    }
}
function drawCoffin(x) {
    // a small upright coffin, a gold trim, a cross, and a dark gap at the top something is peeking out of (two glowing eyes)
    const P = [[98, 16], [158, 16], [194, 82], [162, 240], [94, 240], [62, 82]];
    poly(x, P); x.fillStyle = grad(x, 16, 240, '#62422e', '#3a2418'); x.fill();
    x.save(); x.clip(); x.strokeStyle = 'rgba(28,14,8,0.5)'; x.lineWidth = 3; for (const px of [96, 128, 160]) { x.beginPath(); x.moveTo(px, 10); x.lineTo(px, 246); x.stroke(); } x.restore();
    x.lineWidth = 9; x.strokeStyle = OUTL; poly(x, P); x.stroke();
    x.lineWidth = 4; x.strokeStyle = '#a88c3c'; poly(x, [[102, 26], [154, 26], [184, 84], [156, 228], [100, 228], [72, 84]]); x.stroke();
    x.fillStyle = '#0a060e'; x.beginPath(); x.roundRect(104, 44, 48, 38, 8); x.fill(); x.lineWidth = 4; x.strokeStyle = '#a88c3c'; x.stroke();
    for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 11, 62, 5.5, 7, 0, 0, Math.PI * 2); x.fillStyle = '#86ff9a'; x.fill(); }
    x.fillStyle = '#cabe9e'; x.fillRect(122, 112, 12, 74); x.fillRect(104, 128, 48, 12);
    x.lineWidth = 3; x.strokeStyle = OUTL; x.strokeRect(122, 112, 12, 74); x.strokeRect(104, 128, 48, 12);
    x.fillStyle = '#a88c3c'; for (const [px, py] of [[84, 100], [172, 100], [110, 214], [146, 214]]) { x.beginPath(); x.arc(px, py, 4.4, 0, Math.PI * 2); x.fill(); }
}
function drawSconce(x) {
    // an iron wall sconce: a shield-shaped back plate, a curled arm, a brass cup with a fat candle burning in it
    x.beginPath(); x.moveTo(98, 96); x.quadraticCurveTo(128, 82, 158, 96); x.lineTo(164, 190); x.quadraticCurveTo(128, 246, 92, 190); x.closePath();
    x.fillStyle = grad(x, 90, 240, '#4c4658', '#2c2836'); x.fill(); x.lineWidth = 7; x.strokeStyle = OUTL; x.stroke();
    x.fillStyle = '#8a8498'; for (const [px, py] of [[112, 108], [144, 108], [128, 214]]) { x.beginPath(); x.arc(px, py, 4.4, 0, Math.PI * 2); x.fill(); }
    x.lineCap = 'round'; x.strokeStyle = OUTL; x.lineWidth = 15; x.beginPath(); x.moveTo(128, 150); x.bezierCurveTo(84, 150, 74, 180, 100, 196); x.stroke(); x.beginPath(); x.moveTo(128, 150); x.bezierCurveTo(172, 150, 182, 180, 156, 196); x.stroke();
    x.strokeStyle = '#5a5468'; x.lineWidth = 8; x.beginPath(); x.moveTo(128, 150); x.bezierCurveTo(84, 150, 74, 180, 100, 196); x.stroke(); x.beginPath(); x.moveTo(128, 150); x.bezierCurveTo(172, 150, 182, 180, 156, 196); x.stroke();
    x.fillStyle = '#a07e3a'; x.beginPath(); x.moveTo(94, 128); x.lineTo(162, 128); x.lineTo(150, 156); x.lineTo(106, 156); x.closePath(); x.fill(); x.lineWidth = 5; x.strokeStyle = OUTL; x.stroke();
    x.fillStyle = grad(x, 70, 130, '#d6caa6', '#a89b78'); x.beginPath(); x.roundRect(110, 78, 36, 52, 6); x.fill(); x.lineWidth = 5; x.stroke();
    x.fillStyle = '#d6caa6'; x.beginPath(); x.roundRect(134, 76, 9, 30, 4); x.fill(); x.beginPath(); x.arc(138.5, 106, 5, 0, Math.PI * 2); x.fill();
    x.lineWidth = 4; x.strokeStyle = '#1e160e'; x.beginPath(); x.moveTo(128, 76); x.lineTo(128, 64); x.stroke();
}
function drawWindow(x) {
    // a tall arched window onto a violet night: a crescent moon, stars, a bat, iron bars
    const arch = (inset) => { x.beginPath(); x.moveTo(60 + inset, 244 - inset); x.lineTo(60 + inset, 82); x.arc(128, 82, 68 - inset, Math.PI, 0); x.lineTo(196 - inset, 244 - inset); x.closePath(); };
    arch(0); x.fillStyle = '#3c2c24'; x.fill(); x.lineWidth = 7; x.strokeStyle = OUTL; x.stroke();
    arch(12); x.fillStyle = grad(x, 10, 240, '#3a2478', '#150e34'); x.fill();
    x.save(); arch(12); x.clip();
    x.beginPath(); x.arc(150, 70, 28, 0, Math.PI * 2); x.fillStyle = '#fff2c4'; x.fill();
    x.beginPath(); x.arc(160, 62, 26, 0, Math.PI * 2); x.fillStyle = '#2c1c60'; x.fill();
    x.fillStyle = '#ffffff'; for (const [px, py, r] of [[98, 48, 3], [116, 108, 2.4], [170, 128, 2.8], [92, 150, 2.2], [128, 34, 2.4]]) { x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#0e0820'; x.beginPath(); x.moveTo(110, 138); x.quadraticCurveTo(124, 126, 128, 140); x.quadraticCurveTo(132, 126, 148, 138); x.quadraticCurveTo(132, 142, 128, 152); x.quadraticCurveTo(124, 142, 110, 138); x.fill();
    x.strokeStyle = '#2a2432'; x.lineWidth = 6; for (const px of [96, 128, 160]) { x.beginPath(); x.moveTo(px, 10); x.lineTo(px, 244); x.stroke(); } for (const py of [96, 170]) { x.beginPath(); x.moveTo(60, py); x.lineTo(196, py); x.stroke(); }
    x.restore();
    x.fillStyle = '#5a4638'; x.fillRect(52, 236, 152, 12); x.lineWidth = 4; x.strokeStyle = OUTL; x.strokeRect(52, 236, 152, 12);
}
const DRAW = [drawMask, drawRam, drawGrin, drawPortA, drawPortB, drawClock, drawCandles, drawWeb, drawBat, drawRaven, drawHand, drawEye, drawChains, drawCoffin, drawSconce, drawWindow];

let atlas = null;
// the atlas, drawn once for the page (a rebuilt world shares it)
export function decorAtlas() {
    if (atlas) return atlas;
    const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS;
    const x = cv.getContext('2d');
    // (the dark outlines drawn finer: carved things, not cartoons)
    const stroke = x.stroke.bind(x);
    x.stroke = (...a) => { if (x.strokeStyle === OUTL) { const w = x.lineWidth; x.lineWidth = w * 0.5; stroke(...a); x.lineWidth = w; } else stroke(...a); };
    DRAW.forEach((fn, i) => {
        x.save(); x.translate((i % COLS) * C, Math.floor(i / COLS) * C); x.beginPath(); x.rect(0, 0, C, C); x.clip();
        x.lineJoin = 'round'; x.lineCap = 'round';
        fn(x);
        x.restore();
    });
    weather(x);
    atlas = texFrom(cv);
    atlas.anisotropy = 4; atlas.generateMipmaps = true; atlas.minFilter = T.LinearMipmapLinearFilter; atlas.magFilter = T.LinearFilter;
    return atlas;
}
// every pixel that doesn't glow: grain and grime, and its shape's edges bevelled (lit from the top left, shaded at the bottom right), by
// how far it is from the edge
function weather(x) {
    const img = x.getImageData(0, 0, ATLAS, ATLAS), d = img.data, n = ATLAS * ATLAS, dist = new Float32Array(n), f = noiseFields();
    for (let i = 0; i < n; i++) dist[i] = d[i * 4 + 3] > 120 ? 1e3 : 0;
    // (the distance to the nearest empty pixel: two sweeps)
    const W = ATLAS, R2 = Math.SQRT2;
    for (let py = 1; py < W - 1; py++) for (let px = 1; px < W - 1; px++) { const i = py * W + px; if (!dist[i]) continue; dist[i] = Math.min(dist[i], dist[i - 1] + 1, dist[i - W] + 1, dist[i - W - 1] + R2, dist[i - W + 1] + R2); }
    for (let py = W - 2; py > 0; py--) for (let px = W - 2; px > 0; px--) { const i = py * W + px; if (!dist[i]) continue; dist[i] = Math.min(dist[i], dist[i + 1] + 1, dist[i + W] + 1, dist[i + W + 1] + R2, dist[i + W - 1] + R2); }
    const BEV = 13;
    for (let py = 1; py < W - 1; py++) for (let px = 1; px < W - 1; px++) {
        const i = py * W + px, o = i * 4;
        if (d[o + 3] < 8) continue;
        const r = d[o], g = d[o + 1], b = d[o + 2];
        // (what glows stays as drawn)
        if (Math.max(r, g, b) > 232) continue;
        const u = (px % C) / C, v = (py % C) / C;
        const grain = at(f.fine, u * 3 + px / W, v * 3 + py / W), blot = at(f.mid, u + (px / W) * 0.7, v * 1.0 + 0.3);
        let k = 0.8 + grain * 0.34 + (blot - 0.5) * 0.3;
        const di = dist[i];
        if (di < BEV) {
            const gx = dist[i + 1] - dist[i - 1], gy = dist[i + W] - dist[i - W], l = Math.hypot(gx, gy) || 1;
            // inward is the gradient: an edge facing up and left catches the light
            const lit = (gx * 0.55 + gy * 0.83) / l, e = 1 - di / BEV;
            k *= 1 + e * (lit > 0 ? 0.42 * lit : 0.55 * lit) - e * e * 0.22;
        }
        // grime gathering low down
        const dirt = Math.max(0, blot - 0.55) * 1.2;
        d[o] = Math.min(214, r * k * (1 - dirt * 0.25)); d[o + 1] = Math.min(214, g * k * (1 - dirt * 0.3)); d[o + 2] = Math.min(214, b * k * (1 - dirt * 0.32));
    }
    x.putImageData(img, 0, 0);
}

// ----- the material: cut out; what doesn't glow lit by the halls' baked light (tinted by the quad's colour), the bright pixels kept at
// full strength (the glow); a quad flagged 1 flickers -----
let mat = null;
export function decorMaterial() {
    if (mat) return mat;
    mat = new T.MeshBasicMaterial({ map: decorAtlas(), vertexColors: true, alphaTest: 0.45 });
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uNow = CU.uNow;
        Object.assign(sh.uniforms, lightU);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vFl; varying vec3 vWp;' + LF_VERT_LIT_PARS)
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = aGlow; vWp = position;')
            .replace('#include <fog_vertex>', LF_VERT_LIT('normal') + '\n#include <fog_vertex>');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNow; varying float vFl; varying vec3 vWp;' + LF_FRAG_LIT)
            .replace('#include <color_fragment>', `
float jl = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
float jem = smoothstep(0.72, 0.9, jl);
float jfl = vFl > 0.5 ? 0.8 + 0.2 * sin(uNow * 8.3 + vWp.x * 1.9 + vWp.z * 1.3) * sin(uNow * 3.1 + vWp.z * 0.7 + vWp.x * 0.4 + 1.0) + 0.06 * sin(uNow * 21.0 + vWp.x * 3.7 + vWp.z * 2.9) : 1.0;
vec3 jL; float jA;
lfLight(jL, jA);
diffuseColor.rgb *= mix(vColor.rgb * (vec3(0.36) + jL * 1.15) * (0.4 + 0.6 * jA), vec3(jfl), jem);`);
    };
    mat.customProgramCacheKey = () => 'frk-decor';
    return mat;
}

// ----- hanging them -----
// A set of decor for one world: Kits (a stage's each, so each is culled with its stage), all drawn in one batch
export class Decor {
    // o: { low (fewer of them), tint (a colour that dims them and warms them to the world) }
    constructor(o) {
        o = o || {};
        this.low = !!o.low; this.kits = []; this.tint = new T.Color(o.tint ?? 0xc8c0d0);
        this.mesh = null;
        // candle flames [x, y, z, size], candle light [x, y, z], shadows on the walls [x, y, z, hw, hh, nx, nz, strength]
        this.flames = []; this.glows = []; this.shadows = [];
    }
    // a Kit for a stretch of the world: drawn only within far studs of the camera
    kit(far) { const k = new Kit({ glow: true }); k.far = far || (this.low ? 220 : 320); this.kits.push(k); return k; }
    // hang a trinket (cell id or index) on a wall: its middle at cx, cy, cz, its height h studs, facing the way (nx, nz) (a unit normal
    // in the floor plane), lifted off the wall by lift. o: { flip (mirrored), rot (turned in its plane, radians), c (its colour: the
    // tint when missing), w (width, studs, when not the art's own) }
    put(kit, cell, cx, cy, cz, h, nx, nz, o) {
        o = o || {};
        const i = typeof cell === 'number' ? cell : CELL[cell], d = DEF[i], [x0, y0, x1, y1] = d.crop;
        const w = o.w ?? h * (x1 - x0) / (y1 - y0), lift = o.lift ?? 0.22;
        const rx = nz, rz = -nx, ca = Math.cos(o.rot || 0), sa = Math.sin(o.rot || 0);
        // right and up, turned in the plane by rot
        const Rx = rx * ca, Ry = sa, Rz = rz * ca, Ux = -rx * sa, Uy = ca, Uz = -rz * sa;
        const px = cx + nx * lift, pz = cz + nz * lift, hw = w / 2, hh = h / 2;
        const pt = (u, v) => [px + Rx * u * hw + Ux * v * hh, cy + Ry * u * hw + Uy * v * hh, pz + Rz * u * hw + Uz * v * hh];
        // a point of the cell's art (in its pixels), out from the wall by f
        const art = (ax, ay, f) => { let u = (ax - x0) / (x1 - x0) * 2 - 1; if (o.flip) u = -u; const p = pt(u, 1 - (ay - y0) / (y1 - y0) * 2); return [p[0] + nx * f, p[1], p[2] + nz * f]; };
        if (i === CELL.candles) {
            for (const [ax, ah] of [[76, 86], [128, 130], [182, 64]]) this.flames.push([...art(ax, 212 - ah - 11, 0.25), h * 0.085]);
            this.glows.push(art(128, 80, 1.3));
        } else if (i === CELL.sconce) this.flames.push([...art(128, 67, 0.32), h * 0.11]);
        if (i !== CELL.web && i !== CELL.window && i !== CELL.sconce) this.shadows.push([cx - rx * 0.2, cy - 0.38, cz - rz * 0.2, w * 0.56, h * 0.54, nx, nz, 0.5]);
        const cu = (px0) => (i % COLS * C + px0) / ATLAS, cv = (py0) => 1 - (Math.floor(i / COLS) * C + py0) / ATLAS;
        let u0 = cu(x0), u1 = cu(x1);
        if (o.flip) { const t = u0; u0 = u1; u1 = t; }
        kit.quad(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1), o.c ?? this.tint, { uv: [u0, cv(y1), u1, cv(y0)], glow: d.flick || 0 });
    }
    // a random trinket for a wall (not the cobweb or the sconce), by its weight
    pick(R) { let v = R() * W_SUM; for (let i = 0; i < DEF.length; i++) { v -= WEIGHTS[i]; if (v <= 0) return i; } return 0; }
    heightOf(i, R) { const [a, b] = DEF[i].h; return a + R() * (b - a); }
    widthOf(i, h) { const [x0, y0, x1, y1] = DEF[i].crop; return h * (x1 - x0) / (y1 - y0); }
    // A stretch of wall hung thick with them, the way the reference's halls are: rows at rowsY, each trinket picked at random, set a little
    // crooked, spaced along the wall with gaps. The wall stands at pos (its face: an x, or a z with o.axis 'x'), looking the way nn (+1 / -1),
    // a0 < a1 along it. avoid(a, w, y, h): true where one may not hang (a doorway, a sconce, a pillar). Returns the count.
    wall(kit, R, pos, nn, a0, a1, rowsY, avoid, o) {
        o = o || {};
        const dens = this.low ? 0.55 : (o.dens ?? 1), gap = o.gap ?? 2.4, ax = o.axis === 'x';
        let n = 0;
        rowsY.forEach((ry, row) => {
            let a = a0 + 3 + R() * 5;
            while (a < a1 - 3) {
                const i = this.pick(R), h = this.heightOf(i, R), w = this.widthOf(i, h), ac = a + w / 2;
                if (ac + w / 2 > a1 - 1.5) break;
                const y = ry + (R() - 0.5) * 1.2 + (o.fy ? o.fy(ac) : 0), rot = (R() - 0.5) * 0.16, flip = R() < 0.5;
                // (this one's turn, unless it's a gap or something's in the way)
                if (R() < dens && !(avoid && avoid(ac, w, y, h))) {
                    if (ax) this.put(kit, i, ac, y, pos, h, 0, nn, { rot, flip }); else this.put(kit, i, pos, y, ac, h, nn, 0, { rot, flip });
                    n++;
                }
                a += w + gap + R() * 2.2 + row * 0.1;
            }
        });
        return n;
    }
    // a sconce (its flame flickers) on a wall; returns where its flame is, for a halo
    sconce(kit, x, y, z, nx, nz, h) { h = h || 5; this.put(kit, 'sconce', x, y, z, h, nx, nz, { lift: 0.4, c: 0xd8d0d8 }); return [x + nx * 0.8, y + h * 0.4, z + nz * 0.8]; }
    // a cobweb in a corner: the corner at (cx, cy, cz) on a wall facing (nx, nz); 'left' (as seen from the front) its corner is at the
    // top left, else top right; s its size
    web(kit, cx, cy, cz, nx, nz, s, left) {
        // (the cell's art has its corner at the top left; a corner at the top right is the mirror)
        const rx = nz, rz = -nx, k = left ? 1 : -1;
        this.put(kit, 'web', cx + rx * s / 2 * k, cy - s / 2, cz + rz * s / 2 * k, s, nx, nz, { flip: !left, lift: 0.3, c: 0xe0e0e8 });
    }
    // every Kit of it as one batched draw
    build(parent) {
        this.mesh = batchKits(this.kits, decorMaterial(), false);
        // (drawn first: the walls behind them are never shaded)
        if (this.mesh) { this.mesh.castShadow = false; this.mesh.receiveShadow = false; this.mesh.renderOrder = -0.5; parent.add(this.mesh); }
        return this.mesh;
    }
    dispose() { if (this.mesh) { if (this.mesh.parent) this.mesh.parent.remove(this.mesh); (this.mesh.isBatchedMesh ? this.mesh.dispose() : this.mesh.geometry.dispose()); this.mesh = null; } }
}
