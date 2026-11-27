// The Grinballs: giant balls of old bone with a stitched grin of teeth, two hollow eyes (a red light burning deep inside) and thread
// seams, rolling down the Grinball Hill at you and across the Grin Bridge. A matte sphere with a painted bone (pitted, cracked,
// sutured, stained) and a normal map cut from the same relief, so the cracks, the sockets, the teeth and the stitches stand out under
// the light; its poles on the x axis: a ball rolls round x (or, turned, round z), so the faces (two, opposite each other) come round
// over the top and back down as it rolls, the grin looking at you every few turns. The lava's glow lights its underside.
import { T, texFrom, selfLit, renderer } from './engine.js';
import { nearFade } from './geo.js';
import { lavaU } from './lava.js';
import { noiseFields, at } from './textures.js';

const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// one face on the canvas, its middle at (cx, cy): hollow eyes, a nose, the grin with its teeth and stitches. h: the relief sheet (grey:
// up lighter), g: the colour sheet, glow: draws only what glows
function face(g, h, cx, cy, S, r) {
    for (const [x, kind] of [[g, 'col'], [h, 'height']]) {
        const col = kind === 'col', dark = col ? '#0c0507' : '#000000';
        x.save(); x.translate(cx, cy); x.scale(S, S); x.lineCap = 'round'; x.lineJoin = 'round';
        // cheek cracks and stitched scars running from the corners of the grin up to the eyes
        x.strokeStyle = col ? '#5a4632' : '#2a2a2a'; x.lineWidth = 3;
        for (const sx of [-1, 1]) {
            x.beginPath(); x.moveTo(sx * 112, 26); x.lineTo(sx * 122, 4); x.lineTo(sx * 106, -22); x.lineTo(sx * 116, -44); x.stroke();
            for (let i = 0; i < 4; i++) { const y = 20 - i * 17, px = sx * (114 + (i % 2) * 6); x.strokeStyle = col ? '#4a3626' : '#c0c0c0'; x.beginPath(); x.moveTo(px - 7, y - 3); x.lineTo(px + 7, y + 3); x.stroke(); }
        }
        // heavy brows over the sockets: a ridge
        for (const sx of [-1, 1]) {
            const gr = x.createLinearGradient(0, -100, 0, -62);
            if (col) { gr.addColorStop(0, 'rgba(255,240,210,0.0)'); gr.addColorStop(0.6, 'rgba(255,244,220,0.45)'); gr.addColorStop(1, 'rgba(50,34,22,0.65)'); } else { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
            x.fillStyle = gr; x.beginPath(); x.moveTo(sx * 18, -58); x.quadraticCurveTo(sx * 60, -102, sx * 108, -74); x.quadraticCurveTo(sx * 62, -76, sx * 18, -58); x.fill();
        }
        // the eyes: deep hollow sockets, a worn rim round each
        for (const sx of [-1, 1]) {
            x.save(); x.translate(sx * 60, -26); x.rotate(sx * 0.16);
            const rim = x.createRadialGradient(0, 0, 30, 0, 0, 50);
            if (col) { rim.addColorStop(0, '#3a2818'); rim.addColorStop(0.55, 'rgba(110,86,58,0.8)'); rim.addColorStop(0.8, 'rgba(240,226,196,0.5)'); rim.addColorStop(1, 'rgba(240,226,196,0)'); } else { rim.addColorStop(0, '#303030'); rim.addColorStop(0.7, 'rgba(230,230,230,0.9)'); rim.addColorStop(1, 'rgba(128,128,128,0)'); }
            x.fillStyle = rim; x.beginPath(); x.ellipse(0, 0, 50, 56, 0, 0, 7); x.fill();
            const hole = x.createRadialGradient(0, 8, 4, 0, 0, 38);
            hole.addColorStop(0, dark); hole.addColorStop(0.75, col ? '#160a0a' : '#0c0c0c'); hole.addColorStop(1, col ? '#2c1a10' : '#404040');
            x.fillStyle = hole; x.beginPath(); x.ellipse(0, 2, 34, 40, 0, 0, 7); x.fill();
            x.restore();
        }
        // the nose: two slits in a raised bridge
        x.fillStyle = col ? 'rgba(255,240,214,0.35)' : 'rgba(255,255,255,0.6)'; x.beginPath(); x.moveTo(-6, -8); x.lineTo(6, -8); x.lineTo(14, 12); x.lineTo(-14, 12); x.fill();
        x.fillStyle = dark;
        for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * 3, 8); x.quadraticCurveTo(sx * 20, 18, sx * 13, 34); x.quadraticCurveTo(sx * 5, 30, sx * 3, 8); x.fill(); }
        // the grin: a wide dark crescent, a mouthful of crooked teeth in it, stitched across with thread
        const yt = (u) => 36 + 24 * (1 - u * u), yb = (u) => 36 + 86 * (1 - u * u);
        x.fillStyle = dark;
        x.beginPath();
        for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; if (i === 0) x.moveTo(u * 114, yt(u)); else x.lineTo(u * 114, yt(u)); }
        for (let i = 24; i >= 0; i--) { const u = -1 + i / 12; x.lineTo(u * 114, yb(u)); }
        x.closePath(); x.fill();
        const rr = rnd(5);
        for (const top of [true, false]) for (let i = 0; i < 15; i++) {
            const u = -0.9 + 1.8 * i / 14 + (rr() - 0.5) * 0.05, px = u * 112, len = (top ? 16 : 15) + rr() * 16 - Math.abs(u) * 8, w = 5.6 + rr() * 2.6;
            const base = top ? yt(u) - 2 : yb(u) + 2, dir = top ? 1 : -1, tip = base + dir * len, lean = (rr() - 0.5) * 5;
            if (rr() < 0.1) continue;
            const grd = x.createLinearGradient(0, base, 0, tip);
            if (col) { grd.addColorStop(0, '#6a4a22'); grd.addColorStop(0.35, '#b8a070'); grd.addColorStop(1, rr() < 0.3 ? '#a89060' : '#e8dcbc'); } else { grd.addColorStop(0, '#606060'); grd.addColorStop(0.5, '#d0d0d0'); grd.addColorStop(1, '#a0a0a0'); }
            x.fillStyle = grd; x.beginPath(); x.moveTo(px - w, base); x.lineTo(px + w, base); x.quadraticCurveTo(px + w * 0.6 + lean, base + dir * len * 0.7, px + lean + (rr() - 0.5) * 3, tip); x.quadraticCurveTo(px - w * 0.6 + lean, base + dir * len * 0.7, px - w, base); x.fill();
            if (col) { x.strokeStyle = 'rgba(40,22,10,0.55)'; x.lineWidth = 1.4; x.stroke(); }
        }
        // the gums' rim above and below
        x.strokeStyle = col ? 'rgba(60,24,18,0.85)' : 'rgba(200,200,200,0.8)'; x.lineWidth = 6;
        for (const f of [yt, yb]) { x.beginPath(); for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; if (i === 0) x.moveTo(u * 114, f(u)); else x.lineTo(u * 114, f(u)); } x.stroke(); }
        // the stitches: coarse thread running up and down across the mouth, a knot at each end
        const n = 11;
        for (let i = 0; i < n; i++) {
            const u = -0.86 + 1.72 * i / (n - 1), px = u * 114, y0 = yt(u) - 8, y1 = yb(u) + 8, bx = px + (rr() - 0.5) * 6;
            x.strokeStyle = col ? '#241408' : '#9a9a9a'; x.lineWidth = 5.4; x.beginPath(); x.moveTo(px - 2, y0); x.quadraticCurveTo(bx + 4, (y0 + y1) / 2, px + 2, y1); x.stroke();
            x.strokeStyle = col ? '#9a845c' : '#e0e0e0'; x.lineWidth = 2.6; x.stroke();
            x.strokeStyle = col ? '#3a2814' : '#c0c0c0'; x.lineWidth = 3;
            for (const y of [y0, y1]) { x.beginPath(); x.moveTo(px - 6, y - 5); x.lineTo(px + 6, y + 5); x.moveTo(px + 6, y - 5); x.lineTo(px - 6, y + 5); x.stroke(); }
        }
        x.restore();
    }
    void r;
}
function glowFace(x, cx, cy, S) {
    x.save(); x.translate(cx, cy); x.scale(S, S);
    // the eyes: a red light a long way back in each socket, a hot point at its heart, its glow spilling over the bone round it
    for (const sx of [-1, 1]) {
        const halo = x.createRadialGradient(sx * 60, -24, 4, sx * 60, -24, 66);
        halo.addColorStop(0, 'rgba(255,70,30,0.75)'); halo.addColorStop(0.35, 'rgba(180,30,14,0.35)'); halo.addColorStop(0.62, 'rgba(100,12,6,0.14)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = halo; x.beginPath(); x.arc(sx * 60, -24, 66, 0, 7); x.fill();
        const core = x.createRadialGradient(sx * 60, -20, 0, sx * 60, -20, 11);
        core.addColorStop(0, 'rgba(255,226,160,1)'); core.addColorStop(0.35, 'rgba(255,110,40,0.95)'); core.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = core; x.beginPath(); x.arc(sx * 60, -20, 11, 0, 7); x.fill();
    }
    x.restore();
}
// the bone itself, pixel by pixel: mottled, pitted, stained; the same relief into the height sheet
function bone(g, h, W, H) {
    const f = noiseFields(), gi = g.createImageData(W, H), hi = h.createImageData(W, H), gd = gi.data, hd = hi.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = x / W, v = y / H, o = (y * W + x) * 4;
        // (the ball's poles squeeze the sheet: the noise stretched along u there, not seen as pinching)
        const m = at(f.mid, u * 3, v * 2), l = at(f.low, u * 2 + 0.3, v * 2 + 0.1), fi = at(f.fine, u * 8, v * 5), pit = at(f.fine, u * 16 + 0.5, v * 11 + 0.3);
        let r = 208 + (m - 0.5) * 60 + (fi - 0.5) * 34, gg = 193 + (m - 0.5) * 58 + (fi - 0.5) * 34, b = 164 + (m - 0.5) * 52 + (fi - 0.5) * 30;
        const stain = Math.max(0, l - 0.55) * 2.2;
        r -= stain * 62; gg -= stain * 80; b -= stain * 84;
        let height = 128 + (m - 0.5) * 70 + (fi - 0.5) * 40;
        if (pit > 0.8) { const p = (pit - 0.8) * 5; r -= p * 60; gg -= p * 62; b -= p * 56; height -= p * 70; }
        // hairline veining
        const crack = Math.abs(at(f.mid, u * 5 + at(f.fine, u * 3, v * 3) * 0.12, v * 4) - 0.5);
        if (crack < 0.012) { const c = 1 - crack / 0.012; r -= c * 70; gg -= c * 76; b -= c * 72; height -= c * 80; }
        gd[o] = r; gd[o + 1] = gg; gd[o + 2] = b; gd[o + 3] = 255;
        hd[o] = hd[o + 1] = hd[o + 2] = height; hd[o + 3] = 255;
    }
    g.putImageData(gi, 0, 0); h.putImageData(hi, 0, 0);
}
// (painted once for each quality and kept: every world's balls are the same bone)
const painted = new Map();
function paint(low) {
    const had = painted.get(!!low);
    if (had) return had;
    const W = low ? 512 : 1024, H = W / 2, S = W / 1024, r = rnd(7);
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const [cv, g] = mk(), [hv, h] = mk(), [ev, e] = mk();
    bone(g, h, W, H);
    // cracks, deep, branching
    for (let i = 0; i < 14; i++) {
        let x = r() * W, y = H * (0.1 + 0.8 * r()), dir = r() * 6.28;
        const pts = [[x, y]];
        for (let j = 0; j < 8; j++) { dir += (r() - 0.5) * 1.2; x += Math.cos(dir) * (6 + r() * 16) * S; y += Math.sin(dir) * (6 + r() * 16) * S; pts.push([x, y]); }
        for (const [c, col, lw, dx] of [[g, 'rgba(52,34,18,0.75)', 2.2, 0], [g, 'rgba(255,246,224,0.35)', 1.2, 2], [h, 'rgba(0,0,0,0.85)', 3, 0], [h, 'rgba(255,255,255,0.4)', 1.5, 3]]) {
            c.strokeStyle = col; c.lineWidth = lw * S; c.beginPath(); pts.forEach(([a, b], k) => (k ? c.lineTo(a + dx * S, b) : c.moveTo(a + dx * S, b))); c.stroke();
        }
    }
    // skull sutures: jagged seams over the crown and round the sides
    for (const y0 of [H * 0.17, H * 0.83]) {
        const pts = [];
        for (let x = 0; x <= W; x += 6 * S) pts.push([x, y0 + Math.sin(x * 0.07 / S) * 6 * S + (r() - 0.5) * 12 * S]);
        for (const [c, col, lw] of [[g, 'rgba(70,46,24,0.7)', 2], [h, 'rgba(0,0,0,0.6)', 3]]) { c.strokeStyle = col; c.lineWidth = lw * S; c.beginPath(); pts.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); }
    }
    // the seams: a thread-stitched line down the ball between the two faces (u 0 and 0.5), a dark seam under the stitches
    for (const x of [0, W / 2, W]) {
        g.strokeStyle = '#2c1c12'; g.lineWidth = 7 * S; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
        h.strokeStyle = '#101010'; h.lineWidth = 9 * S; h.beginPath(); h.moveTo(x, 0); h.lineTo(x, H); h.stroke();
        for (let y = 6 * S; y < H; y += 24 * S) for (const [c, col, lw] of [[g, '#1c1008', 5.4], [g, '#a8946a', 2.8], [h, '#e8e8e8', 4]]) {
            c.strokeStyle = col; c.lineWidth = lw * S; c.beginPath(); c.moveTo(x - 12 * S, y); c.lineTo(x + 12 * S, y + 14 * S); c.stroke(); c.beginPath(); c.moveTo(x + 12 * S, y); c.lineTo(x - 12 * S, y + 14 * S); c.stroke();
        }
    }
    // the two faces (u 0.25: +z, 0.75: -z), the grin in the lower half, the eyes above the equator; blood weeping from the sockets
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    for (const u of [0.25, 0.75]) {
        face(g, h, u * W, H / 2 + 6 * S, S, r);
        glowFace(e, u * W, H / 2 + 6 * S, S);
        g.save(); g.translate(u * W, H / 2 + 6 * S); g.scale(S, S);
        for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
            const x0 = sx * (48 + i * 12), y0 = 8 + r() * 8, len = 12 + r() * 22;
            const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, 'rgba(96,14,8,0.7)'); gr.addColorStop(1, 'rgba(96,14,8,0)');
            g.fillStyle = gr; g.fillRect(x0 - 1.8, y0, 3.6, len);
        }
        g.restore();
    }
    const map = texFrom(cv), glow = texFrom(ev), normal = new T.CanvasTexture(normalFrom(h, W, H));
    normal.colorSpace = T.NoColorSpace;
    for (const t of [map, glow, normal]) t.anisotropy = low ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    painted.set(!!low, { map, glow, normal });
    return { map, glow, normal };
}
// a tangent-space normal map from the height sheet (wrapping round u)
function normalFrom(h, W, H) {
    const src = h.getImageData(0, 0, W, H).data, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), img = x.createImageData(W, H), d = img.data;
    const at2 = (px, py) => src[(((py < 0 ? 0 : py >= H ? H - 1 : py) * W + ((px + W) % W)) * 4)];
    const k = 2.4 / 255;
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const dx = (at2(px + 1, py) - at2(px - 1, py)) * k, dy = (at2(px, py + 1) - at2(px, py - 1)) * k;
        const l = Math.hypot(dx, dy, 1), o = (py * W + px) * 4;
        d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return cv;
}

// the ball's mesh geometry (radius R: the poles on x, the equator in the yz plane: a face at +z and one at -z)
export function grinballGeo(R, low) {
    return new T.SphereGeometry(R, low ? 24 : 48, low ? 14 : 28).rotateZ(Math.PI / 2);
}
export function grinballMaterial(low) {
    const { map, glow, normal } = paint(low);
    const m = new T.MeshLambertMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.25, ...(low ? {} : { normalMap: normal, normalScale: new T.Vector2(1.1, 1.1) }) });
    // (rounder: darker towards its edges; the molten glow under it lighting its belly)
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uLvHot = lavaU.uLvHot;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLvHot;')
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
    vec3 gv = normalize(vViewPosition), gn = normalize(vNormal);
    float nv = clamp(dot(gn, gv), 0.0, 1.0), down = clamp(-dot(gn, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0);
    diffuseColor.rgb *= 0.55 + 0.45 * sqrt(nv);
    totalEmissiveRadiance += uLvHot * (down * down * 0.28 + pow(1.0 - nv, 3.0) * down * 0.3) * (0.4 + diffuseColor.r);
}`);
    };
    m.customProgramCacheKey = () => 'frk-grinball-bone' + (low ? '-l' : '');
    selfLit(m);
    // (dissolving in a fine checker when it's right on top of you: you see through it as it comes)
    nearFade(m, 'frk-grinball' + (low ? '-l' : ''), 5, 11);
    m.userData.textures = [map, glow, normal];
    return m;
}
