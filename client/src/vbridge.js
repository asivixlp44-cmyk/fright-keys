// The Vanishing Bridges (shared/stages.js): rows of keycaps that rise out of the lava, stand, shudder and flash red before they drop,
// and the sign over each far bank counting down: "BRIDGE IN 3" while it's gone, "CROSS NOW! 4" while it stands.
import { T, texFrom } from './engine.js';
import { merge } from './geo.js';
import * as SG from '../../shared/stages.js';
import { keywayOf } from '../../shared/config.js';

const m4 = new T.Matrix4(), q4 = new T.Quaternion(), vP = new T.Vector3(), vS = new T.Vector3(), UP = new T.Vector3(0, 1, 0), col = new T.Color(), tc = new T.Color();

// a keycap: a tapered block, its top a little dished, the sides darker (vertex colours; the instance's colour tints it)
function capGeo() {
    const g = new T.BoxGeometry(1, 1, 1, 2, 1, 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), top = y > 0;
        if (top) { p.setX(i, x * 0.82); p.setZ(i, z * 0.82); if (Math.abs(x) < 0.1 && Math.abs(z) < 0.1) p.setY(i, y - 0.09); }
        const k = top ? 1 : 0.5;
        c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    g.computeVertexNormals();
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    return g;
}
// the sign: a canvas redrawn only when its words change
function makeSign(low) {
    const w = low ? 256 : 512, h = w / 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), tex = texFrom(cv);
    let shown = null;
    return {
        tex,
        draw(top, big, go) {
            const key = top + big;
            if (shown === key) return;
            shown = key;
            const k = w / 512;
            g.setTransform(k, 0, 0, k, 0, 0);
            g.fillStyle = '#12081c'; g.fillRect(0, 0, 512, 256);
            g.strokeStyle = go ? '#58ff6a' : '#ff5a2a'; g.lineWidth = 12; g.strokeRect(8, 8, 496, 240);
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillStyle = '#e8dcff'; g.font = '400 56px "Lilita One", "Arial Black", Impact, sans-serif'; g.fillText(top, 256, 62);
            g.fillStyle = go ? '#58ff6a' : '#ff6a3a'; g.shadowColor = g.fillStyle; g.shadowBlur = 24;
            g.font = '400 138px "Lilita One", "Arial Black", Impact, sans-serif'; g.fillText(big, 256, 164);
            g.shadowBlur = 0;
            tex.needsUpdate = true;
        },
    };
}

// list: [{ k, o, f }] (a stage, its plan item, the floor's height there)
export function buildVBridges(group, wi, list, low) {
    if (!list.length) return null;
    // every key of every bridge: its row's tile, its place across
    const keys = [];
    for (const b of list) {
        const kw = keywayOf(wi, b.k);
        for (const t of b.o.tiles) {
            const n = Math.max(2, Math.round(t.sx / 2.8)), s = t.sx / n;
            for (let i = 0; i < n; i++) keys.push({ b, x: t.x - t.sx / 2 + s * (i + 0.5), z: t.z, sx: s * 0.92, sz: t.sz * 0.92, c: kw.keys[(i * 5 + Math.floor(Math.abs(t.z) / 4)) % 3], ph: Math.random() * 6.28 });
        }
    }
    const mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 });
    const mesh = new T.InstancedMesh(capGeo(), mat, keys.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.castShadow = false;
    for (let i = 0; i < keys.length; i++) { mesh.setColorAt(i, tc.set(keys[i].c)); mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); }
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    // the signs: over the far bank, facing back at you
    const signs = list.map((b) => {
        const s = makeSign(low), mb = new T.Mesh(new T.PlaneGeometry(13, 6.5), new T.MeshBasicMaterial({ map: s.tex, fog: true }));
        // (over the near edge of the lava, where you are when you need it)
        mb.position.set(0, b.f + 19, b.o.z1 - 6);
        const post = new T.Mesh(merge([new T.BoxGeometry(0.5, 10, 0.5).translate(-6.8, -8, -0.1), new T.BoxGeometry(0.5, 10, 0.5).translate(6.8, -8, -0.1)]), new T.MeshLambertMaterial({ color: 0x2a1c14 }));
        mb.add(post);
        group.add(mb);
        s.draw('BRIDGE IN', '3', false);
        return { b, s, mesh: mb };
    });
    const NEAR = 300;
    return {
        mesh,
        update(t, camZ) {
            let dirty = false;
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i], o = k.b.o;
                if (Math.abs(o.z - camZ) > NEAR) continue;
                const form = SG.vbridgeForm(o, t), warn = SG.vbridgeWarn(o, t);
                if (form <= 0) { mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); dirty = true; continue; }
                // rising out of the lava; shaking and reddening before it drops
                const rise = (1 - form) * (1 - form), jit = warn > 0 ? Math.sin(t * 46 + k.ph) * 0.18 * warn : 0;
                // (its top just over the floor you walk on)
                vP.set(k.x + jit, k.b.f - 0.44 - rise * 2.6 + (warn > 0 ? Math.sin(t * 31 + k.ph * 3) * 0.12 * warn : 0), k.z);
                vS.set(k.sx, 0.95 * Math.max(0.3, form), k.sz);
                q4.setFromAxisAngle(UP, jit * 0.25);
                mesh.setMatrixAt(i, m4.compose(vP, q4, vS));
                col.set(k.c);
                if (warn > 0) col.lerp(tc.set(0xff2a14), Math.min(0.85, warn * (0.55 + 0.45 * Math.sin(t * 22))));
                mesh.setColorAt(i, col);
                dirty = true;
            }
            if (dirty) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
            for (const g of signs) {
                const o = g.b.o, near = Math.abs(o.z - camZ) < NEAR;
                g.mesh.visible = near;
                if (!near) continue;
                const w = SG.vbridgeWait(o, t);
                if (w > 0) g.s.draw('BRIDGE IN', String(Math.max(1, Math.ceil(w))), false);
                else g.s.draw('CROSS NOW!', String(Math.max(1, Math.ceil(SG.vbridgeLeft(o, t)))), true);
            }
        },
        warm(on) { for (const g of signs) g.mesh.visible = on || g.mesh.visible; if (on) { mesh.setMatrixAt(0, m4.makeTranslation(0, -60, 0)); mesh.instanceMatrix.needsUpdate = true; } },
        dispose() { group.remove(mesh); mesh.geometry.dispose(); mat.dispose(); for (const g of signs) { group.remove(g.mesh); g.s.tex.dispose(); g.mesh.geometry.dispose(); g.mesh.material.dispose(); } },
    };
}
