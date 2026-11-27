// Procedural textures (all drawn here, nothing downloaded): tileable noise built once from periodic value noise and cellular noise,
// and the surfaces made from it: wallpapered plaster with stains and peeling, planked timber with grain, knots and nails, worn
// flagstones, a detail sheet (stone pits, grime, fibres, grain) for props and creatures, and the molten surface's crack sheet.
// Each is made the first time it's asked for and kept (a world rebuilt reuses it).
import { T, renderer } from './engine.js';

const mod = (a, n) => ((a % n) + n) % n;
const hashI = (i, j, s) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sm = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// periodic value noise: x, y in lattice units, the lattice repeating every px, py
function vnoise(x, y, px, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = mod(xi, px), x1 = mod(xi + 1, px), y0 = mod(yi, py), y1 = mod(yi + 1, py);
    const a = hashI(x0, y0, s), b = hashI(x1, y0, s), c = hashI(x0, y1, s), d = hashI(x1, y1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// a tileable field of fractal noise, N x N, its lowest octave `base` cells across, `oct` octaves, each `gain` as strong
function field(N, base, oct, seed, gain) {
    const out = new Float32Array(N * N);
    let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
        const f = base << o;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] += amp * vnoise(x / N * f, y / N * f, f, f, seed + o * 31);
        tot += amp; amp *= gain ?? 0.55;
    }
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < out.length; i++) { out[i] /= tot; if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    // (stretched to the full 0..1: the octaves averaged bunch round the middle)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
    return out;
}
const N0 = 256;
let F = null;
// the three fields every texture here reads: fine (grain), mid (mottling), low (broad patches)
export function noiseFields() {
    if (!F) F = { fine: field(N0, 32, 3, 11, 0.6), mid: field(N0, 8, 4, 47, 0.55), low: field(N0, 3, 4, 83, 0.55) };
    return F;
}
// a field read at u, v (in tiles; wraps), smoothly between its texels (N0 a power of two: wrapped with a mask, called a million times)
export function at(f, u, v) {
    const x = u * N0, y = v * N0, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, M = N0 - 1;
    const x0 = xi & M, x1 = (xi + 1) & M, r0 = (yi & M) * N0, r1 = ((yi + 1) & M) * N0;
    const a = f[r0 + x0], b = f[r0 + x1], c = f[r1 + x0], d = f[r1 + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const ANISO = () => Math.min(8, renderer.capabilities.getMaxAnisotropy());
const dataTex = (data, N, aniso) => {
    const t = new T.DataTexture(data, N, N, T.RGBAFormat, T.UnsignedByteType);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = aniso ?? ANISO(); t.colorSpace = T.NoColorSpace; t.needsUpdate = true;
    return t;
};
const canvasTex = (cv, aniso) => {
    const t = new T.CanvasTexture(cv);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso ?? ANISO();
    return t;
};

// ----- the molten surface's sheet (lava.js): R the glowing cracks between cooled plates (cellular noise, its cells pulled out of
// shape), G broad heat (slow patches), B the crust's grain, A each plate's own shade -----
let lavaT = null;
export function lavaNoise() {
    if (lavaT) return lavaT;
    const N = 256, f = noiseFields(), d = new Uint8Array(N * N * 4), C = 6;
    const pts = [];
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([i + 0.15 + 0.7 * hashI(i, j, 5), j + 0.15 + 0.7 * hashI(i, j, 6), hashI(i, j, 7)]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N;
        // (the sample pulled about, so the cracks wander instead of running straight)
        const wx = (at(f.mid, u + 0.13, v + 0.71) - 0.5) * 0.85 + (at(f.fine, u, v + 0.3) - 0.5) * 0.22;
        const wy = (at(f.mid, u + 0.57, v + 0.19) - 0.5) * 0.85 + (at(f.fine, u + 0.3, v) - 0.5) * 0.22;
        const px = u * C + wx, py = v * C + wy, ci = Math.floor(px), cj = Math.floor(py);
        let f1 = 9, f2 = 9, id = 0;
        for (let oj = -1; oj <= 1; oj++) for (let oi = -1; oi <= 1; oi++) {
            const gi = ci + oi, gj = cj + oj, mi = gi < 0 ? gi + C : gi >= C ? gi - C : gi, mj = gj < 0 ? gj + C : gj >= C ? gj - C : gj, P = pts[mj * C + mi];
            const qx = P[0] + (gi - mi) - px, qy = P[1] + (gj - mj) - py, dd = qx * qx + qy * qy;
            if (dd < f1) { f2 = f1; f1 = dd; id = P[2]; } else if (dd < f2) f2 = dd;
        }
        const e = Math.sqrt(f2) - Math.sqrt(f1);
        // the crack: a thin hot core and a dim halo round it, its width breathing with the noise
        const w = 0.035 + 0.075 * at(f.mid, u * 2 + 0.31, v * 2 + 0.17);
        const core = 1 - sm(w * 0.35, w, e), halo = Math.pow(1 - clamp01(e / (w * 4.5)), 2) * 0.42;
        const o = (y * N + x) * 4;
        d[o] = Math.round(clamp01(Math.max(core, halo) * (0.75 + 0.5 * at(f.low, u * 2, v * 2))) * 255);
        d[o + 1] = Math.round(at(f.low, u, v) * 255);
        d[o + 2] = Math.round(clamp01(at(f.mid, u * 3 + 0.5, v * 3 + 0.5) * 0.65 + at(f.fine, u, v) * 0.35) * 255);
        d[o + 3] = Math.round(id * 255);
    }
    lavaT = dataTex(d, N);
    return lavaT;
}

// ----- the detail sheet (props, creatures): R stone (speckles and pits), G grime in blotches, B fibres and streaks running up and
// down, A fine grain -----
let grainT = null;
export function grainNoise() {
    if (grainT) return grainT;
    const N = 256, f = noiseFields(), d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N, o = (y * N + x) * 4;
        const speck = at(f.fine, u * 2 + 0.2, v * 2 + 0.6), pit = hashI(x >> 1, y >> 1, 91);
        d[o] = Math.round(clamp01(0.2 + speck * 0.75 + at(f.mid, u, v) * 0.15 - (pit > 0.965 ? 0.5 : 0)) * 255);
        d[o + 1] = Math.round(clamp01(sm(0.3, 0.78, at(f.low, u + 0.37, v + 0.11) * 0.62 + at(f.mid, u * 2, v * 2) * 0.38)) * 255);
        d[o + 2] = Math.round(clamp01(at(f.fine, u * 6 + at(f.mid, u, v) * 0.1, v) * 0.7 + at(f.mid, u * 5, v + 0.3) * 0.3) * 255);
        d[o + 3] = Math.round(clamp01(hashI(x, y, 17) * 0.45 + at(f.fine, u * 4, v * 4) * 0.55) * 255);
    }
    grainT = dataTex(d, N);
    return grainT;
}

// ----- the surfaces (albedo, light: the wall's own colour tints them). One tile of the plaster is 8 x 8 studs, of the timber 4 x 4
// studs (a plank a stud wide), of the flagstones 12 x 12 -----
const paint = (N, fn) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), img = x.createImageData(N, N), d = img.data, out = [0, 0, 0];
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
        fn(px / N, py / N, px, py, out);
        const o = (py * N + px) * 4;
        d[o] = out[0] < 0 ? 0 : out[0] > 255 ? 255 : out[0]; d[o + 1] = out[1] < 0 ? 0 : out[1] > 255 ? 255 : out[1]; d[o + 2] = out[2] < 0 ? 0 : out[2] > 255 ? 255 : out[2]; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return [c, x];
};
// (drawn again a tile over each way, so what runs off one edge comes in at the other)
const wrapDraw = (x, N, fn) => { for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) { x.save(); x.translate(dx, dy); fn(); x.restore(); } };
const seeded = (s) => { let a = s >>> 0 || 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };

const cache = new Map();
export function plasterTexture(low) {
    const key = 'plaster' + (low ? '-l' : '');
    if (cache.has(key)) return cache.get(key);
    const N = low ? 256 : 512, f = noiseFields(), R = seeded(7717), k = N / 512;
    // the damask motif's ink: drawn on its own sheet, then laid on worn (faded in patches)
    const ink = document.createElement('canvas'); ink.width = ink.height = N;
    const ix = ink.getContext('2d'); ix.scale(k, k);
    ix.strokeStyle = '#000'; ix.fillStyle = '#000'; ix.lineCap = 'round';
    for (let i = -1; i < 5; i++) for (let j = -1; j < 5; j++) {
        const cx = i * 128 + 64, cy = j * 128 + (i % 2 ? 64 : 0) + 32;
        ix.lineWidth = 3;
        // a pointed ogee frame, a bloom in the middle with curling leaves
        ix.beginPath(); ix.moveTo(cx, cy - 50); ix.bezierCurveTo(cx + 10, cy - 30, cx + 34, cy - 22, cx + 30, cy); ix.bezierCurveTo(cx + 26, cy + 22, cx + 10, cy + 30, cx, cy + 50);
        ix.bezierCurveTo(cx - 10, cy + 30, cx - 26, cy + 22, cx - 30, cy); ix.bezierCurveTo(cx - 34, cy - 22, cx - 10, cy - 30, cx, cy - 50); ix.stroke();
        for (let p = 0; p < 6; p++) { const a = p / 6 * Math.PI * 2; ix.beginPath(); ix.ellipse(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 8, 4, a, 0, Math.PI * 2); ix.fill(); }
        ix.beginPath(); ix.arc(cx, cy, 4, 0, Math.PI * 2); ix.fill();
        ix.lineWidth = 2.4;
        for (const s of [-1, 1]) {
            for (const t of [-1, 1]) {
                ix.beginPath(); ix.moveTo(cx, cy + t * 14); ix.bezierCurveTo(cx + s * 22, cy + t * 14, cx + s * 22, cy + t * 34, cx + s * 8, cy + t * 32); ix.stroke();
                ix.beginPath(); ix.ellipse(cx + s * 17, cy + t * 24, 6, 3, s * t * 0.7, 0, Math.PI * 2); ix.fill();
            }
            ix.beginPath(); ix.arc(cx + s * 44, cy, 3, 0, Math.PI * 2); ix.fill();
        }
        ix.beginPath(); ix.moveTo(cx - 6, cy - 62); ix.lineTo(cx, cy - 54); ix.lineTo(cx + 6, cy - 62); ix.stroke();
    }
    const inkData = ix.getImageData(0, 0, N, N).data;
    const [cv, x] = paint(N, (u, v, px, py, out) => {
        const m = at(f.mid, u, v), l = at(f.low, u + 0.21, v + 0.67), g = at(f.fine, u * 3, v * 3), g2 = at(f.fine, u * 9 + 0.5, v * 9);
        let val = 206 + (m - 0.5) * 38 + (g - 0.5) * 24 + (g2 - 0.5) * 16;
        // wallpaper stripes, two studs each, a pin line between them
        const su = u * 4, si = Math.floor(su), sf = su - si;
        if (si % 2) val -= 17;
        if (sf < 0.018) val += 20; else if (sf < 0.035) val -= 26;
        // the damask, faded where the broad noise says
        const ia = inkData[(py * N + px) * 4 + 3] / 255;
        if (ia > 0) val -= ia * 40 * sm(0.18, 0.62, l + (m - 0.5) * 0.5);
        // peeling: where the paper has come away, the darker, rough plaster under it, with a torn light edge above and a shadow
        const peel = at(f.low, u * 2 + 0.53, v * 2 + 0.29) * 0.7 + at(f.mid, u * 3, v * 3 + 0.4) * 0.3;
        let r = val, gg = val - 4, b = val - 1;
        if (peel > 0.74) {
            const inner = 150 + (g - 0.5) * 60 + (g2 - 0.5) * 44 + (m - 0.5) * 30;
            r = inner * 1.02; gg = inner * 0.96; b = inner * 0.9;
            if (peel < 0.752) { r += 58; gg += 52; b += 46; }
        } else if (peel > 0.715) { const sh = sm(0.715, 0.74, peel) * 34; r -= sh; gg -= sh; b -= sh; }
        // damp: brown-green blooms low in the broad noise
        const damp = sm(0.66, 0.92, at(f.low, u + 0.71, v * 1.0 + 0.13));
        r -= damp * 34; gg -= damp * 30; b -= damp * 42;
        // streaks running down
        const st = sm(0.62, 0.9, at(f.mid, u * 7 + at(f.low, u, v) * 0.2, v));
        r -= st * 16; gg -= st * 17; b -= st * 16;
        out[0] = r; out[1] = gg; out[2] = b;
    });
    x.save(); x.scale(k, k);
    // water stains: a ragged ring, darker at its edge
    for (let i = 0; i < 6; i++) {
        const px = R() * 512, py = R() * 512, r = 26 + R() * 62, seed = R() * 10;
        wrapDraw(x, 512, () => {
            x.beginPath();
            for (let a = 0; a <= 36; a++) { const an = a / 36 * Math.PI * 2, rr = r * (0.75 + 0.25 * Math.sin(an * 3 + seed) + 0.14 * Math.sin(an * 7 + seed * 3)); const qx = px + Math.cos(an) * rr, qy = py + Math.sin(an) * rr * 1.18; if (a) x.lineTo(qx, qy); else x.moveTo(qx, qy); }
            x.closePath();
            const grd = x.createRadialGradient(px, py, r * 0.2, px, py, r * 1.2); grd.addColorStop(0, 'rgba(92,66,38,0.05)'); grd.addColorStop(0.85, 'rgba(88,60,34,0.13)'); grd.addColorStop(1, 'rgba(70,46,26,0.2)');
            x.fillStyle = grd; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(70,44,22,0.2)'; x.stroke();
        });
    }
    // hairline cracks, a shadow and a highlight side by side
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 0; i < 7; i++) {
        let px = R() * 512, py = R() * 512; const pts = [[px, py]];
        let dir = Math.PI / 2 + (R() - 0.5) * 1.4;
        for (let s = 0; s < 9; s++) { dir += (R() - 0.5) * 0.9; px += Math.cos(dir) * (8 + R() * 16); py += Math.sin(dir) * (8 + R() * 16); pts.push([px, py]); }
        wrapDraw(x, 512, () => {
            for (const [dx, col, w] of [[0, 'rgba(28,18,30,0.55)', 1.5], [1.6, 'rgba(255,246,236,0.35)', 1]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], q) => (q ? x.lineTo(a + dx, b) : x.moveTo(a + dx, b))); x.stroke(); }
        });
    }
    x.restore();
    const t = canvasTex(cv);
    cache.set(key, t);
    return t;
}
export function woodTexture(low) {
    const key = 'wood' + (low ? '-l' : '');
    if (cache.has(key)) return cache.get(key);
    const N = low ? 256 : 512, f = noiseFields(), R = seeded(4129);
    // four planks across, each its own tone, grain phase and (some) a knot
    const planks = [];
    for (let i = 0; i < 4; i++) planks.push({ tone: 0.82 + R() * 0.26, warm: R(), off: R(), knot: R() > 0.4 ? [0.25 + R() * 0.5, R()] : null, kr: 0.09 + R() * 0.06 });
    const [cv, x] = paint(N, (u, v, px, py, out) => {
        const pi = Math.floor(u * 4), pu = u * 4 - pi, P = planks[pi & 3];
        // the grain: growth rings drawn long (bunched noise across, stretched along), bending round a knot
        let wu = pu + (at(f.low, u * 1.0 + P.off, v) - 0.5) * 0.55 + (at(f.mid, u * 2 + P.off, v) - 0.5) * 0.16;
        let kd = 9;
        if (P.knot) {
            let dv = v - P.knot[1]; dv -= Math.round(dv);
            const dx = pu - P.knot[0], dy = dv * 4 * 0.45;
            kd = Math.hypot(dx, dy) / P.kr;
            wu += Math.sign(dx || 1) * 0.16 * Math.exp(-kd * kd * 0.35);
        }
        const rings = wu * (4.5 + P.off * 3) + P.off * 7, fr = rings - Math.floor(rings);
        const line = sm(0.0, 0.16, fr) * (1 - sm(0.5, 0.98, fr));
        const fib = at(f.fine, u * 22 + P.off, v), g = at(f.fine, u * 5, v * 5);
        let val = (150 + (at(f.mid, u + P.off, v) - 0.5) * 46) * P.tone - line * 42 + (fib - 0.5) * 46 + (g - 0.5) * 16;
        let r = val * (1.02 + P.warm * 0.05), gg = val * (0.94 - P.warm * 0.01), b = val * (0.86 - P.warm * 0.05);
        if (kd < 1.7) {
            const core = 1 - sm(0.45, 1.0, kd), ring = Math.sin(kd * 11) * 0.5 + 0.5;
            r -= core * 78 + (1 - sm(1, 1.7, kd)) * ring * 26; gg -= core * 74 + (1 - sm(1, 1.7, kd)) * ring * 25; b -= core * 66 + (1 - sm(1, 1.7, kd)) * ring * 22;
        }
        // the gap between planks and the dark either side of it, a worn lit edge just inside
        const edge = Math.min(pu, 1 - pu) * 128;
        const gap = edge < 1.6 + at(f.fine, u * 3, v * 7) * 1.4;
        if (gap) { r = 22; gg = 15; b = 12; } else {
            const ao = sm(1.5, 13, edge);
            r *= 0.62 + 0.38 * ao; gg *= 0.62 + 0.38 * ao; b *= 0.62 + 0.38 * ao;
            if (pu < 0.5 && edge > 2.5 && edge < 5) { const w = 20 * at(f.mid, u * 3, v * 5); r += w; gg += w * 0.92; b += w * 0.8; }
        }
        // grime in broad patches
        const grime = sm(0.55, 0.9, at(f.low, u + 0.4, v + 0.8));
        r *= 1 - grime * 0.22; gg *= 1 - grime * 0.23; b *= 1 - grime * 0.2;
        out[0] = r; out[1] = gg; out[2] = b;
    });
    const k = N / 512; x.save(); x.scale(k, k);
    // scratches, and nails with a rust halo near the planks' ends
    x.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const px = R() * 512, py = R() * 512, a = (R() - 0.5) * 0.8 + (R() < 0.8 ? 0 : 1.4), l = 10 + R() * 40; wrapDraw(x, 512, () => { x.strokeStyle = R() < 0.5 ? 'rgba(255,236,214,0.18)' : 'rgba(20,10,6,0.28)'; x.lineWidth = 0.8 + R(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(a) * l, py + Math.cos(a) * l); x.stroke(); }); }
    for (let i = 0; i < 4; i++) for (const ny of [26, 486]) for (const off of [30, 98]) {
        const nx = i * 128 + off + (R() - 0.5) * 8, yy = ny + (R() - 0.5) * 10;
        const g = x.createRadialGradient(nx, yy + 4, 1, nx, yy + 4, 17); g.addColorStop(0, 'rgba(120,52,18,0.55)'); g.addColorStop(1, 'rgba(120,52,18,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(nx, yy + 8, 9, 20, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(16,10,8,0.92)'; x.beginPath(); x.arc(nx, yy, 5, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(190,170,150,0.55)'; x.beginPath(); x.arc(nx - 1.4, yy - 1.6, 1.8, 0, Math.PI * 2); x.fill();
    }
    x.restore();
    const t = canvasTex(cv);
    cache.set(key, t);
    return t;
}
export function flagstoneTexture(low) {
    const key = 'flag' + (low ? '-l' : '');
    if (cache.has(key)) return cache.get(key);
    const N = low ? 256 : 512, f = noiseFields(), R = seeded(9931);
    // rows of unequal heights, each split into stones of unequal widths (the rows and the stones wrap)
    const hs = [0.22, 0.3, 0.2, 0.28], rows = [];
    let acc = 0;
    for (const h of hs) {
        const cuts = [];
        let u = R() * 0.3;
        while (u < 1) { cuts.push(u); u += 0.2 + R() * 0.22; }
        if (cuts.length > 1 && cuts[0] + 1 - cuts[cuts.length - 1] < 0.14) cuts.pop();
        rows.push({ y0: acc, y1: acc + h, cuts, tone: cuts.map(() => [0.82 + R() * 0.3, R()]) });
        acc += h;
    }
    const [cv, x] = paint(N, (u, v, px, py, out) => {
        const wu = u + (at(f.mid, u * 2 + 0.3, v * 2) - 0.5) * 0.022 + (at(f.fine, u * 3, v * 3) - 0.5) * 0.01;
        const wv = v + (at(f.mid, u * 2, v * 2 + 0.6) - 0.5) * 0.022 + (at(f.fine, u * 3 + 0.5, v * 3) - 0.5) * 0.01;
        const vv = mod(wv, 1);
        let row = rows[0];
        for (const r of rows) if (vv >= r.y0 && vv < r.y1) { row = r; break; }
        const uu = mod(wu, 1);
        let si = row.cuts.length - 1, left = row.cuts[si] - 1, right = row.cuts[0];
        for (let i = 0; i < row.cuts.length; i++) if (uu >= row.cuts[i]) { si = i; left = row.cuts[i]; right = i + 1 < row.cuts.length ? row.cuts[i + 1] : row.cuts[0] + 1; }
        if (uu < row.cuts[0]) { left = row.cuts[row.cuts.length - 1] - 1; right = row.cuts[0]; si = row.cuts.length - 1; }
        const dx = Math.min(uu - left, right - uu), dy = Math.min(vv - row.y0, row.y1 - vv), d = Math.min(dx, dy) * 512;
        const [tone, warm] = row.tone[si];
        const m = at(f.mid, u + warm, v), g = at(f.fine, u * 4, v * 4), g2 = at(f.fine, u * 11, v * 11 + 0.3);
        let val = (158 + (m - 0.5) * 60 + (g - 0.5) * 36 + (g2 - 0.5) * 26) * tone;
        let r = val * (1.0 + warm * 0.04), gg = val * 0.97, b = val * (1.0 - warm * 0.05);
        if (d < 3.2 + g * 2) { const grit = 44 + (g2 - 0.5) * 40; r = grit * 1.05; gg = grit; b = grit * 0.95; } else {
            // a worn bevel round each stone: lit at its top and left, shaded at its bottom and right
            const bev = 1 - sm(4, 22, d);
            const lit = (uu - left < right - uu && dx <= dy) || (vv - row.y0 < row.y1 - vv && dy < dx) ? 1 : -1;
            const k = 1 - bev * 0.22 + bev * lit * 0.16;
            r *= k; gg *= k; b *= k;
            if (hashI(px >> 1, py >> 1, 3) > 0.987) { r *= 0.55; gg *= 0.55; b *= 0.55; }
        }
        // dirt gathered in the joints and in patches, a little green damp
        const dirt = sm(0.5, 0.9, at(f.low, u + 0.2, v + 0.4)) * (d < 18 ? 1 : 0.55);
        r *= 1 - dirt * 0.3; gg *= 1 - dirt * 0.22; b *= 1 - dirt * 0.3;
        out[0] = r; out[1] = gg; out[2] = b;
    });
    const k = N / 512; x.save(); x.scale(k, k); x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 0; i < 9; i++) {
        let px = R() * 512, py = R() * 512; const pts = [[px, py]]; let dir = R() * Math.PI * 2;
        for (let s = 0; s < 5; s++) { dir += (R() - 0.5) * 1.1; px += Math.cos(dir) * (6 + R() * 14); py += Math.sin(dir) * (6 + R() * 14); pts.push([px, py]); }
        wrapDraw(x, 512, () => { for (const [dx, col, w] of [[0, 'rgba(20,14,22,0.6)', 1.6], [1.4, 'rgba(236,228,236,0.25)', 1]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], q) => (q ? x.lineTo(a + dx, b + dx) : x.moveTo(a + dx, b + dx))); x.stroke(); } });
    }
    x.restore();
    const t = canvasTex(cv);
    cache.set(key, t);
    return t;
}
