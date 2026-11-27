// The gold CLAIM pads, one just past every door on the left (shared/world.js claimPad): step on yours to take your run's Wins home.
// The pad you can claim now lights up, with a beam and a sign saying what it's worth.
import { T, scene, texFrom } from './engine.js';
import { claimPad, floorY } from '../../shared/world.js';
import { WALLS_N, fmt } from '../../shared/config.js';

function capGeo() {
    const g = new T.BoxGeometry(5.8, 0.7, 5.8, 2, 1, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.84); p.setZ(i, p.getZ(i) * 0.84); }
    g.computeVertexNormals();
    return g;
}
function labelTex() {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const g = cv.getContext('2d'), tex = texFrom(cv);
    let shown = null;
    return {
        tex,
        draw(v) {
            if (shown === v) return;
            shown = v;
            g.clearRect(0, 0, 512, 256);
            g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
            const line = (t, y, px, fill) => { g.font = `400 ${px}px "Lilita One", "Arial Black", Impact, sans-serif`; g.lineWidth = px * 0.2; g.strokeStyle = '#160a22'; g.strokeText(t, 256, y); g.fillStyle = fill; g.fillText(t, 256, y); };
            line('CLAIM', 56, 78, '#ffffff');
            line('+' + fmt(v) + ' WINS', 138, 96, '#ffd23a');
            line('stand on it to go home with it', 214, 34, '#d8c4ff');
            tex.needsUpdate = true;
        },
    };
}

export function buildClaimPads(w) {
    const group = new T.Group(); scene.add(group);
    const n = WALLS_N - 1, geo = capGeo();
    const mat = new T.MeshLambertMaterial({ color: 0xffc226, emissive: 0x6a3c00 });
    const mesh = new T.InstancedMesh(geo, mat, n);
    const ringGeo = new T.RingGeometry(3.6, 4.4, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2);
    const ringMat = new T.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending });
    const rings = new T.InstancedMesh(ringGeo, ringMat, n);
    const m4 = new T.Matrix4(), at = [];
    for (let j = 1; j < WALLS_N; j++) {
        const q = claimPad(j), y = floorY(w, q.z);
        at[j] = { x: q.x, y, z: q.z };
        mesh.setMatrixAt(j - 1, m4.makeTranslation(q.x, y + 0.42, q.z));
        rings.setMatrixAt(j - 1, m4.makeTranslation(q.x, y + 0.9, q.z));
    }
    mesh.computeBoundingSphere(); rings.computeBoundingSphere();
    group.add(mesh, rings);
    // the one you can claim: a beam of light and the sign
    const beam = new T.Mesh(new T.CylinderGeometry(3, 3.6, 22, 24, 1, true), new T.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, blending: T.AdditiveBlending }));
    const L = labelTex();
    const sign = new T.Sprite(new T.SpriteMaterial({ map: L.tex, transparent: true, depthWrite: false }));
    sign.scale.set(11, 5.5, 1);
    beam.visible = false; sign.visible = false;
    group.add(beam, sign);
    L.draw(0);
    return {
        // run: S.run ({ v, door }) or null; stage: the stage you're in
        update(t, run, stage) {
            const j = run && run.v > 0 && run.door === stage && at[stage] ? stage : -1;
            beam.visible = sign.visible = j > 0;
            ringMat.opacity = 0.35 + 0.25 * Math.sin(t * 4);
            if (j < 0) return;
            const p = at[j];
            beam.position.set(p.x, p.y + 11.4, p.z);
            beam.material.opacity = 0.16 + 0.1 * Math.sin(t * 5);
            sign.position.set(p.x + 1.5, p.y + 8.6 + Math.sin(t * 2.4) * 0.25, p.z);
            L.draw(run.v);
        },
        // (all of it shown for the warm-up, so nothing compiles mid-game)
        warm(on) { beam.visible = sign.visible = on; },
        dispose() { scene.remove(group); geo.dispose(); ringGeo.dispose(); mat.dispose(); ringMat.dispose(); beam.geometry.dispose(); beam.material.dispose(); sign.material.dispose(); L.tex.dispose(); },
    };
}
