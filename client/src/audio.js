// Procedural soundtrack, effects and the ambient bed (Web Audio, no asset files).
//
// Music, two songs of our own:
// - "Mortis's Lullaby" ('plaza': the Foyer): a creepy-cute music-box lullaby in A minor, a slow waltz at 84 BPM, sixteen bars. A music
//   box has the tune over a soft dark pad, a felted bass note on the one and two soft celesta chords on the two and three; the busier
//   loop adds a celesta an octave up on the tune, distant glass chimes, a wordless ghostly sigh and a little vinyl crackle. The chords
//   go round the minor way (Am, Dm, Am, E), then lift into the major side of the key (F, C) and come home through E7.
// - "Nightmare Run" ('run', also 'climb': the course): a driving, dark track in E minor at 116 BPM, eight bars. Low pizzicato strings
//   have a syncopated ostinato (3+3+2), timpani and toms under it, a choir-ish pad, a church bell tolling its four-note motif. The
//   second loop is the full band; the third (a chaser close behind) adds a heartbeat, quick string stabs and a rising tension layer
//   that swells through the last four bars into a boom on the downbeat.
// Each song is rendered once in the background into a loop per intensity (an OfflineAudioContext), levelled to a known loudness and
// soft-limited, and plays from those (see "the songs as loops"): the loops are cross-faded as the intensity changes and the notes are
// never built at play time. Their instruments are synthesised a note at a time, sample by sample, the first time a note is needed.
//
// The ambient bed of the course (a wind through the halls, creaks of old timber, whispers) and the horror effects (Clackjaw's roar, the
// Maw's chomp, the gate's thud, the jump-scare sting...) are made in fk-sound.js (off the page's thread, in a worker) and played from
// buffers; the footsteps, key clicks and the rest of the effects are asmr.js's, played from buffers too. playAsmr and sfx look in the
// Fright Keys' bank first.
import { asmrBuffer, fxBuffer, fxWet } from './asmr.js';
import { fkJobs, fkMake, fkWet } from './fk-sound.js';

let ctx = null, master, comp, musicBus, musicOut, duckFilter, sfxBus, fxSend, asmrBus, reverb, roomVerb, delay, panL, panR, ambBus;
let meter = null;
let musicOn = false, schedTimer = null, seqStep = 0, nextTime = 0, ducked = false;
const settings = { music: 0.5, sfx: 0.8, asmr: 0.9, master: 1, muted: false, off: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem('frk1_audio') || '{}')); } catch (e) { /* defaults */ }

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
let intensity = 1;
// 0 calm (before GO), 1 running, 2 a chaser close behind
export function setMusicIntensity(k) { intensity = Math.max(0, Math.min(2, k | 0)); }

// a stereo pan into a bus (where there's no panner: the bus itself)
function panner(c, to, v) { if (!c.createStereoPanner) return to; const p = c.createStereoPanner(); p.pan.value = v; p.connect(to); return p; }
// a soft clip for the very last stage (nothing leaves above full scale): linear to 0.8, then a smooth bend towards 1
function softClipCurve() {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)); }
    return c;
}
export function initAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 1.0;
    const clip = ctx.createWaveShaper(); clip.curve = softClipCurve();
    comp.connect(master).connect(clip).connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 2048; master.connect(meter);
    musicBus = ctx.createGain();
    duckFilter = ctx.createBiquadFilter(); duckFilter.type = 'lowpass'; duckFilter.frequency.value = 20000; duckFilter.Q.value = 0.5;
    const warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 9500; warm.Q.value = 0.3;
    musicOut = ctx.createGain();
    musicBus.connect(warm).connect(duckFilter).connect(musicOut).connect(comp);
    panL = panner(ctx, musicBus, -0.4); panR = panner(ctx, musicBus, 0.4);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    asmrBus = ctx.createGain(); asmrBus.connect(comp);
    // the ambient bed: under the music (so a menu's muffle and the music's volume are its too)
    ambBus = ctx.createGain(); ambBus.gain.value = 1; ambBus.connect(musicBus);
    applyVolumes();
    reverb = ctx.createConvolver(); reverb.buffer = makeIR(ctx, 2.2, 3, true);
    const revGain = ctx.createGain(); revGain.gain.value = 0.3;
    reverb.connect(revGain).connect(musicBus);
    // the room the effects ring on in (a hall's stone): every effect that wants it sends into it through one gain
    roomVerb = ctx.createConvolver(); roomVerb.buffer = makeIR(ctx, 1.4, 3, true);
    const roomGain = ctx.createGain(); roomGain.gain.value = 0.25;
    roomVerb.connect(roomGain).connect(sfxBus);
    fxSend = ctx.createGain(); fxSend.gain.value = 0.8; fxSend.connect(roomVerb);
    delay = ctx.createDelay(1);
    // a beat of the lullaby (the song that plays live while its loops are still rendering)
    delay.delayTime.value = 0.714;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    const dlf = ctx.createBiquadFilter(); dlf.type = 'lowpass'; dlf.frequency.value = 3200;
    const dlGain = ctx.createGain(); dlGain.gain.value = 0.2;
    delay.connect(dlf).connect(fb).connect(delay);
    dlf.connect(dlGain).connect(musicBus);
    document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) ctx.suspend(); else if (!away) ctx.resume();
    });
    startFk();
}
function applyVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // (the Sound button: everything off)
    const m = (settings.master ?? 1) * (settings.off ? 0 : 1);
    musicOut.gain.setTargetAtTime(settings.muted ? 0 : settings.music * 1.5 * m * (ducked ? 0.6 : 1), t, 0.08);
    sfxBus.gain.setTargetAtTime(settings.sfx * m, t, 0.05);
    asmrBus.gain.setTargetAtTime((settings.asmr ?? 1) * 1.1 * m, t, 0.05);
}
function save() { try { localStorage.setItem('frk1_audio', JSON.stringify(settings)); } catch (e) { /* ignore */ } }
export function getVolumes() { return { ...settings }; }
export function setVolume(kind, v) { settings[kind] = Math.max(0, Math.min(1, v)); save(); applyVolumes(); }
export function toggleMusic() { settings.muted = !settings.muted; save(); applyVolumes(); return !settings.muted; }
export const musicMuted = () => !!settings.muted;
// the HUD's Sound button: every sound off (music, footsteps, effects), or back on
export function toggleSound() { settings.off = !settings.off; save(); applyVolumes(); return !settings.off; }
export const soundOff = () => !!settings.off;
// Browsers keep audio off until a click or key press: every gesture retries until it's running
// scrolled out of view, or the connection's gone: silence until told otherwise
let away = false;
export function audioAway(on) { away = !!on; if (!ctx) return; if (away) ctx.suspend(); else if (!document.hidden) ctx.resume(); }
export function resumeAudio() { if (away) return; initAudio(); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); if (ctx && !musicOn && wantMusic) startMusic(); }
const level = () => { if (!meter) return 0; const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); let p = 0; for (const v of a) p = Math.max(p, Math.abs(v)); return +p.toFixed(3); };
export const audioDebug = () => ({
    peak: level(), state: ctx && ctx.state, musicOn, settings: { ...settings }, intensity, song: nameOf(song),
    loops: { plaza: !!loops.plaza, run: !!loops.run, climb: !!loops.run }, loopStats, player: player ? nameOf(player.song) + ':' + player.k : '',
    voices: { asmr: voices, fx: fxVoices },
    fk: { bank: fkState, asmr: Object.keys(fkReady.asmr).length + Object.keys(fk.asmr).length, fx: Object.keys(fkReady.fx).length + Object.keys(fk.fx).length, amb: Object.keys(fkReady.amb).length + Object.keys(fk.amb).length },
    ambient: { want: ambWant, wind: !!wind, events: ambEvents },
});
export const audioSuspended = () => !ctx || ctx.state !== 'running';
// Menus open: the music goes muffled and a little quieter
export function setMusicDuck(on) {
    if (!ctx || on === ducked) return;
    ducked = on;
    duckFilter.frequency.setTargetAtTime(on ? 900 : 20000, ctx.currentTime, 0.12);
    applyVolumes();
}

// ----- the instruments -----
// Each note of each instrument is synthesised sample by sample the first time it's asked for, at the rate it plays at (the loops'
// while they render, the device's live), and kept. A note in play is then a buffer source and a gain, not a dozen oscillators,
// filters and envelopes.
const TAU = Math.PI * 2;
const kitCache = new Map();
function kit(name, n, len) {
    const sr = ctx.sampleRate, key = name + n + ':' + (len ? len.toFixed(3) : '') + '@' + sr;
    let b = kitCache.get(key);
    if (!b) {
        const x = SYN[name](n, sr, len);
        b = ctx.createBuffer(1, x.length, sr);
        b.copyToChannel(x, 0);
        kitCache.set(key, b);
    }
    return b;
}
// a note: a buffer from t at a gain into a bus (the music's by default), some of it into the reverb and the echo
function voice(buf, t, gain, out, wet, echo) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; g.gain.value = gain;
    src.connect(g).connect(out || musicBus);
    if (wet) send(g, reverb, wet);
    if (echo) send(g, delay, echo);
    src.start(Math.max(0, t));
    return g;
}
function send(g, to, amt) { if (amt >= 1) g.connect(to); else { const s = ctx.createGain(); s.gain.value = amt; g.connect(s).connect(to); } }
// a decaying sine added into x from `at` s: f Hz, amplitude a, dying away at d per second (a running recurrence, not a sin() a sample)
function partial(x, sr, f, a, d, at) {
    if (f >= sr * 0.45) return;
    const w = TAU * f / sr, c = 2 * Math.cos(w), e = Math.exp(-d / sr);
    let s1 = 0, s2 = -Math.sin(w), env = a;
    for (let i = Math.round((at || 0) * sr); i < x.length && env > 1e-5; i++) { x[i] += s1 * env; const s0 = c * s1 - s2; s2 = s1; s1 = s0; env *= e; }
}
// noise between lo and hi Hz, from `at` s for len s, amplitude a dying away at d per second (an attack of att s)
function hiss(x, sr, at, len, a, d, lo, hi, att) {
    const i0 = Math.round(at * sr), n = Math.round(len * sr), cl = 1 - Math.exp(-TAU * lo / sr), ch = 1 - Math.exp(-TAU * Math.min(hi, sr * 0.45) / sr), e = Math.exp(-d / sr), A = (att || 0) * sr;
    let l1 = 0, l2 = 0, h1 = 0, h2 = 0, env = a;
    for (let i = 0; i < n && i0 + i < x.length; i++, env *= e) {
        const w = Math.random() * 2 - 1;
        l1 += (w - l1) * cl; l2 += (l1 - l2) * cl; h1 += (w - l2 - h1) * ch; h2 += (h1 - h2) * ch;
        x[i0 + i] += h2 * env * (i < A ? i / A : 1);
    }
}
// the finish: an attack of att s, a short fade at the end, the peak at 1
function fin(x, sr, att) {
    let m = 0;
    for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; }
    const k = m > 0 ? 1 / m : 0, A = Math.max(1, Math.round(att * sr)), F = Math.min(x.length, Math.round(sr * 0.015));
    for (let i = 0; i < x.length; i++) x[i] *= k * (i < A ? (i + 1) / A : 1) * (i >= x.length - F ? (x.length - i) / F : 1);
    return x;
}
// a band-limited saw's correction at its jump (polyBLEP)
const blep = (p, dt) => (p < dt ? ((p /= dt), p + p - p * p - 1) : p > 1 - dt ? ((p = (p - 1) / dt), p * p + p + p + 1) : 0);
// a resonant low-pass (a state-variable filter): const lp = svf(); lp.set(cutoff, rate, q) now and then; y = lp.run(x) a sample
function svf() {
    let a = 0, b = 0, a1 = 0, a2 = 0, a3 = 0;
    return {
        set(fc, sr, q) { const g = Math.tan(Math.PI * Math.min(fc, sr * 0.45) / sr); a1 = 1 / (1 + g * (g + 1 / q)); a2 = g * a1; a3 = g * a2; },
        run(v) { const v3 = v - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b; return v2; },
    };
}
// the same filter as a band-pass (a vowel's formant)
function svfBP() {
    let a = 0, b = 0, a1 = 0, a2 = 0, a3 = 0, k = 1;
    return {
        set(fc, sr, q) { const g = Math.tan(Math.PI * Math.min(fc, sr * 0.45) / sr); k = 1 / q; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; },
        run(v) { const v3 = v - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b; return v1 * k; },
    };
}
const SYN = {
    // a music box's tine: a clean pluck with a few bright overtones that go quickly, a tick of the comb on its front, ringing T s
    mbox(n, sr, T) {
        const f = midi(n), R = T || 1.6, x = new Float32Array(Math.round(sr * R)), d = 5.2 / R;
        partial(x, sr, f, 1, d); partial(x, sr, f * 2.0, 0.2, d * 1.8); partial(x, sr, f * 4.08, 0.1, d * 3.6); partial(x, sr, f * 6.27, 0.05, d * 7);
        hiss(x, sr, 0, 0.004, 0.18, 1000, 3500, 9000, 0.0002);
        return fin(x, sr, 0.0008);
    },
    // a celesta: rounder, a soft attack, its fundamental and the two octaves above it
    celesta(n, sr, T) {
        const f = midi(n), R = T || 1.3, x = new Float32Array(Math.round(sr * R)), d = 4.4 / R;
        partial(x, sr, f, 1, d); partial(x, sr, f * 2, 0.26, d * 2); partial(x, sr, f * 3.01, 0.1, d * 2.8); partial(x, sr, f * 4, 0.2, d * 4.4); partial(x, sr, f * 5.97, 0.05, d * 8);
        hiss(x, sr, 0, 0.006, 0.08, 700, 2500, 7000, 0.001);
        return fin(x, sr, 0.003);
    },
    // a distant glass chime: overtones not quite in tune, a long ring
    chime(n, sr, T) {
        const f = midi(n), R = T || 4, x = new Float32Array(Math.round(sr * R)), d = 3.6 / R;
        partial(x, sr, f, 1, d); partial(x, sr, f * 2.756, 0.42, d * 1.8); partial(x, sr, f * 5.404, 0.18, d * 3.4); partial(x, sr, f * 8.93, 0.07, d * 6);
        return fin(x, sr, 0.004);
    },
    // a church bell struck: its hum an octave below, its minor third the shiver, ringing T s
    bell(n, sr, T) {
        const f = midi(n), R = T || 3.4, x = new Float32Array(Math.round(sr * R)), d = 3.8 / R;
        for (const [k, a, m] of [[0.5, 0.45, 0.5], [1, 1, 1], [1.19, 0.6, 1.3], [1.5, 0.3, 1.7], [2, 0.5, 2.1], [2.5, 0.18, 3], [3, 0.1, 4]]) partial(x, sr, f * k, a, d * m);
        hiss(x, sr, 0, 0.012, 0.3, 500, 1500, 6000, 0.001);
        return fin(x, sr, 0.003);
    },
    // a felted bass note: a round sine and its octave and twelfth, a soft attack, the pluck's thump
    harp(n, sr, T) {
        const f = midi(n), R = T || 1.8, x = new Float32Array(Math.round(sr * R)), d = 3.2 / R;
        partial(x, sr, f, 1, d); partial(x, sr, f * 2, 0.36, d * 1.6); partial(x, sr, f * 3, 0.1, d * 2.6); partial(x, sr, f * 4, 0.04, d * 4);
        hiss(x, sr, 0, 0.02, 0.12, 120, 150, 900, 0.004);
        return fin(x, sr, 0.006);
    },
    // the pad: two triangles a few cents apart and a sine an octave down through a low-pass that opens as it swells, held len s
    soft(n, sr, len) {
        const f = midi(n), x = new Float32Array(Math.round(sr * (len + 0.7))), lp = svf(), dt = f / sr, A = Math.min(0.8, len * 0.4);
        for (let i = 0, p1 = 0, p2 = 0.3, ps = 0; i < x.length; i++) {
            const t = i / sr;
            if ((i & 15) === 0) lp.set(420 + 520 * Math.min(1, t / (A + 0.3)), sr, 0.7);
            p1 += dt * 1.0035; p2 += dt * 0.9965; ps += dt * 0.5; if (p1 >= 1) p1 -= 1; if (p2 >= 1) p2 -= 1; if (ps >= 1) ps -= 1;
            const s = (4 * Math.abs(p1 - 0.5) - 1) * 0.6 + (4 * Math.abs(p2 - 0.5) - 1) * 0.6 + Math.sin(TAU * ps) * 0.45;
            const u = Math.min(1, t / A);
            x[i] = lp.run(s) * u * u * (3 - 2 * u) * (t > len ? Math.exp(-(t - len) * 7) : 1);
        }
        return fin(x, sr, 0);
    },
    // a "ghost": a sine with a little of its second and third harmonics, sliding up into its pitch, a slow wobble swelling in, held len s
    // (a wordless sigh)
    ghost(n, sr, len) {
        const f = midi(n), x = new Float32Array(Math.round(sr * (len + 0.25)));
        for (let i = 0, ph = 0, w = 0; i < x.length; i++) {
            const t = i / sr;
            if ((i & 15) === 0) w = TAU * f * (1 - 0.035 * Math.exp(-t * 16)) * (1 + 0.016 * Math.sin(TAU * 5.3 * t) * Math.min(1, Math.max(0, (t - 0.12) / 0.3))) / sr;
            ph += w; if (ph > TAU * 64) ph -= TAU * 64;
            const env = Math.min(1, t / 0.25) * (t > len ? Math.exp(-(t - len) * 8) : 1);
            x[i] = (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.07 * Math.sin(3 * ph)) * env;
        }
        return fin(x, sr, 0);
    },
    // vinyl crackle: a second of sparse little clicks (the same four every time round) over the faintest hiss
    crackle(v, sr) {
        const L = 1.0, x = new Float32Array(Math.round(sr * L));
        let s = ((v % 4) + 1) * 7919;
        const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        for (let k = 0; k < 14; k++) {
            const at = Math.floor(r() * (x.length - 40)), a = Math.pow(r(), 2.5) * 0.9 + 0.1, m = 4 + Math.floor(r() * 18);
            for (let j = 0; j < m; j++) x[at + j] += (r() * 2 - 1) * a * (1 - j / m);
        }
        hiss(x, sr, 0, L, 0.035, 0, 1500, 7000, 0.05);
        return fin(x, sr, 0.002);
    },
    // a plucked low string (Karplus-Strong, a fractional delay, the loop's averaging filter taking the highs off as it rings) with the
    // body's thump under it, ringing T s
    pizz(n, sr, T) {
        const f = midi(n), R = T || 0.4, L = Math.round(sr * R), D = sr / f - 0.5, N = Math.floor(D), fr = D - N, rho = Math.pow(0.001, 1 / (f * R)), cut = 1 - Math.exp(-TAU * Math.min(f * 6, 2600) / sr);
        const ex = new Float32Array(N + 1), y = new Float32Array(L);
        let lp = 0, mean = 0;
        for (let i = 0; i <= N; i++) { lp += (Math.random() * 2 - 1 - lp) * cut; ex[i] = lp; mean += lp / (N + 1); }
        for (let i = 0; i < L; i++) { const j = i - N; y[i] = (i <= N ? ex[i] - mean : 0) + (j >= 2 ? rho * 0.5 * ((1 - fr) * y[j] + y[j - 1] + fr * y[j - 2]) : 0); }
        let m = 0; for (let i = 0; i < L; i++) m = Math.max(m, Math.abs(y[i]));
        for (let i = 0; i < L; i++) y[i] /= m || 1;
        partial(y, sr, f, 0.5, 26); partial(y, sr, f * 2, 0.12, 40);
        return fin(y, sr, 0.0004);
    },
    // a choir's "oh/ah": four saws a few cents apart through two formants that drift, a slow vibrato, swelling in and out, held len s
    choir(n, sr, len) {
        const f = midi(n), x = new Float32Array(Math.round(sr * (len + 0.8))), A = Math.min(0.9, len * 0.45), b1 = svfBP(), b2 = svfBP(), lp = svf();
        const dets = [0.9930, 0.9975, 1.0028, 1.0072], ph = [0, 0.27, 0.55, 0.8];
        for (let i = 0; i < x.length; i++) {
            const t = i / sr;
            if ((i & 15) === 0) { b1.set(540 + 80 * Math.sin(TAU * 0.3 * t), sr, 5); b2.set(1000 + 160 * Math.sin(TAU * 0.21 * t + 1), sr, 6); lp.set(2800, sr, 0.7); }
            const vib = 1 + 0.006 * Math.sin(TAU * 5.3 * t) * Math.min(1, t / 0.8);
            let s = 0;
            for (let j = 0; j < 4; j++) { const dt = f * dets[j] * vib / sr; ph[j] += dt; if (ph[j] >= 1) ph[j] -= 1; s += 2 * ph[j] - 1 - blep(ph[j], dt); }
            const u = Math.min(1, t / A);
            x[i] = lp.run(b1.run(s) * 0.9 + b2.run(s) * 0.55) * u * u * (3 - 2 * u) * (t > len ? Math.exp(-(t - len) * 6) : 1);
        }
        return fin(x, sr, 0);
    },
    // a short stab on the strings: two saws a few cents apart through a low-pass that snaps shut, held len s
    stab(n, sr, len) {
        const f = midi(n), x = new Float32Array(Math.round(sr * (len + 0.08))), lp = svf(), dt = f / sr;
        for (let i = 0, p1 = 0, p2 = 0.4; i < x.length; i++) {
            const t = i / sr;
            if ((i & 15) === 0) lp.set(800 + 2600 * Math.exp(-t * 18), sr, 0.9);
            p1 += dt * 1.004; p2 += dt * 0.996; if (p1 >= 1) p1 -= 1; if (p2 >= 1) p2 -= 1;
            const s = (2 * p1 - 1 - blep(p1, dt)) + (2 * p2 - 1 - blep(p2, dt));
            x[i] = lp.run(s) * Math.min(1, t / 0.006) * Math.exp(-t * 3.5 / len) * (t > len ? Math.exp(-(t - len) * 60) : 1);
        }
        return fin(x, sr, 0);
    },
    // a timpani: the skin's modes (a membrane's not-quite-harmonic 1, 1.5, 2, 2.4, 2.9) with the pitch falling a little as it's struck, a
    // soft mallet's thump
    timp(n, sr) {
        const f = midi(n), x = new Float32Array(Math.round(sr * 1.3));
        for (const [r, a, d] of [[1, 1, 2.8], [1.5, 0.5, 4], [1.98, 0.35, 5], [2.44, 0.2, 6.5], [2.9, 0.12, 8]]) {
            for (let i = 0, ph = 0; i < x.length; i++) { const t = i / sr; ph += TAU * f * r * (1 + 0.1 * Math.exp(-t * 30)) / sr; if (ph > TAU) ph -= TAU; x[i] += Math.sin(ph) * a * Math.exp(-t * d); }
        }
        hiss(x, sr, 0, 0.05, 0.35, 50, 200, 1500, 0.001);
        hiss(x, sr, 0, 0.006, 0.12, 500, 500, 2500, 0.0004);
        return fin(x, sr, 0.001);
    },
    // a tom: 0 low, 1 middle, 2 high: a sine falling into its note and the skin's slap
    tom(v, sr) {
        v %= 3;
        const f0 = [88, 120, 165][v], x = new Float32Array(Math.round(sr * 0.5));
        for (let i = 0, ph = 0; i < x.length; i++) { const t = i / sr; ph += TAU * f0 * (1 + 0.6 * Math.exp(-t * 28)) / sr; if (ph > TAU) ph -= TAU; x[i] = Math.sin(ph) * Math.exp(-t * (6.5 + v * 1.5)); }
        partial(x, sr, f0 * 1.9, 0.1, 14);
        hiss(x, sr, 0, 0.02, 0.3, 140, 400, 3000, 0.0006);
        return fin(x, sr, 0.0008);
    },
    // a heartbeat: 0 the "lub", 1 the "dub" after it (softer, a little higher): a low sine falling a little, a soft thump
    heart(v, sr) {
        v %= 2;
        const f0 = v ? 72 : 60, x = new Float32Array(Math.round(sr * 0.35));
        for (let i = 0, ph = 0; i < x.length; i++) { const t = i / sr; ph += TAU * f0 * (1 + 0.5 * Math.exp(-t * 35)) / sr; if (ph > TAU) ph -= TAU; x[i] = Math.sin(ph) * Math.exp(-t * (v ? 20 : 16)); }
        hiss(x, sr, 0, 0.05, 0.3, 90, 50, 260, 0.003);
        return fin(x, sr, 0.003);
    },
    // a shaker: a breath of noise with a soft front
    shaker(v, sr) { v %= 2; const x = new Float32Array(Math.round(sr * 0.11)); hiss(x, sr, 0, 0.11, 1, 34, v ? 3500 : 4400, v ? 7000 : 9000, 0.008); return fin(x, sr, 0.006); },
    // a riser: two saws and a tritone above them (a dissonant cluster) gliding up an octave and a half, a low-pass opening, noise
    // swelling under them, loudest at the very end (len s)
    rise(v, sr, len) {
        const x = new Float32Array(Math.round(sr * len)), lp = svf(), N = x.length;
        let p1 = 0, p2 = 0, p3 = 0, l1 = 0, l2 = 0;
        for (let i = 0; i < N; i++) {
            const u = i / N, f1 = 164.8 * Math.pow(2, u * 1.5);
            if ((i & 15) === 0) lp.set(250 + 4200 * u * u, sr, 0.9);
            p1 += f1 / sr; p2 += f1 * 1.0595 / sr; p3 += f1 * 1.4142 / sr; if (p1 >= 1) p1 -= 1; if (p2 >= 1) p2 -= 1; if (p3 >= 1) p3 -= 1;
            const k = 1 - Math.exp(-TAU * (300 + 2600 * u * u) / sr), w = Math.random() * 2 - 1;
            l1 += (w - l1) * k; l2 += (l1 - l2) * k;
            x[i] = (lp.run((2 * p1 - 1) * 0.5 + (2 * p2 - 1) * 0.5 + (2 * p3 - 1) * 0.3) * 0.55 + l2 * 1.1) * Math.pow(u, 2.2);
        }
        return fin(x, sr, 0.05);
    },
    // a deep boom (the downbeat after the riser)
    boom(v, sr) {
        const x = new Float32Array(Math.round(sr * 1.4));
        for (let i = 0, ph = 0; i < x.length; i++) { const t = i / sr; ph += TAU * 46 * (1 + 1.0 * Math.exp(-t * 18)) / sr; if (ph > TAU) ph -= TAU; x[i] = Math.sin(ph) * Math.exp(-t * 3.2); }
        partial(x, sr, 92, 0.25, 6);
        hiss(x, sr, 0, 0.2, 0.5, 14, 40, 300, 0.002);
        return fin(x, sr, 0.002);
    },
};

// ----- the two songs -----
// the chords: a root (the bass's), the notes of the pad, and the chord's notes up high (the celesta's plucks, or the strings' stabs)
const CH = {
    // the lullaby, in A minor (A B C D E F G and the G# of its E chords)
    Am: { r: 45, pad: [57, 60, 64, 69], up: [69, 72, 76] }, Dm: { r: 50, pad: [57, 62, 65, 69], up: [74, 77, 81] },
    E: { r: 40, pad: [56, 59, 64, 68], up: [68, 71, 76] }, E7: { r: 40, pad: [56, 62, 64, 68], up: [68, 74, 76] },
    F: { r: 41, pad: [57, 60, 65, 69], up: [72, 77, 81] }, C: { r: 48, pad: [55, 60, 64, 67], up: [72, 76, 79] }, G: { r: 43, pad: [55, 59, 62, 67], up: [71, 74, 79] },
    // the run, in E minor (the F is the dark second degree; the B chords are the dominant)
    rEm: { r: 40, pad: [59, 64, 67], up: [64, 67, 71] }, rF: { r: 41, pad: [60, 65, 69], up: [65, 69, 72] }, rC: { r: 36, pad: [60, 64, 67], up: [64, 67, 72] },
    rB: { r: 35, pad: [59, 63, 66], up: [63, 66, 71] }, rB7: { r: 35, pad: [59, 63, 66, 69], up: [63, 66, 69, 71] },
};
const SONGS = {
    // the Foyer: "Mortis's Lullaby": 84 BPM in three, sixteen bars. spb: steps (sixteenths) a bar, delay: the echo's length in steps
    plaza: {
        bpm: 84, spb: 12, bars: 16, delay: 4, pre: 24,
        harm: ['Am', 'Dm', 'Am', 'E', 'Am', 'Dm', 'E', 'Am', 'F', 'C', 'Dm', 'Am', 'F', 'G', 'E', 'E7'],
        // the music box's tune: [step, note, steps long]
        lead: [
            [[0, 76, 4], [4, 81, 4], [8, 84, 4]], [[0, 81, 6], [6, 77, 2], [8, 74, 4]], [[0, 76, 4], [4, 79, 4], [8, 81, 4]], [[0, 80, 4], [4, 83, 4], [8, 80, 4]],
            [[0, 84, 6], [6, 81, 2], [8, 76, 4]], [[0, 77, 4], [4, 81, 4], [8, 86, 4]], [[0, 88, 4], [4, 83, 4], [8, 80, 4]], [[0, 81, 6], [6, 76, 2], [8, 72, 4]],
            [[0, 84, 4], [4, 81, 4], [8, 77, 4]], [[0, 79, 4], [4, 84, 4], [8, 88, 4]], [[0, 86, 6], [6, 84, 2], [8, 81, 4]], [[0, 84, 4], [4, 81, 4], [8, 76, 4]],
            [[0, 89, 6], [6, 88, 2], [8, 84, 4]], [[0, 86, 4], [4, 83, 4], [8, 79, 4]], [[0, 83, 4], [4, 80, 4], [8, 83, 4]], [[0, 88, 4], [4, 86, 4], [8, 83, 4]],
        ],
        // the distant chimes and the sigh: [bar, step, note]
        chimes: [[1, 6, 93], [5, 6, 96], [9, 6, 100], [13, 6, 91], [15, 8, 95]],
        sighs: [[3, 76], [7, 72], [11, 77], [15, 71]],
        // each loop's loudness (rms): the calm one and the full one
        rms: [0.033, 0.035], reverb: 0.34,
    },
    // the course: "Nightmare Run": 116 BPM in four, eight bars
    run: {
        bpm: 116, spb: 16, bars: 8, delay: 3, pre: 16,
        harm: ['rEm', 'rEm', 'rF', 'rEm', 'rEm', 'rC', 'rB', 'rB7'],
        // the bell's motif: [step, note]
        bell: [
            [[0, 76], [6, 79], [10, 83]], [[0, 78], [8, 76]], [[0, 77], [6, 81], [10, 84]], [[0, 83], [8, 79]],
            [[0, 76], [6, 79], [10, 83]], [[0, 84], [6, 83], [10, 79]], [[0, 78], [4, 75], [8, 71]], [[0, 81], [8, 78], [12, 75]],
        ],
        rms: [0.026, 0.032, 0.036], reverb: 0.26,
    },
};
// (other names main.js may ask for: the course is the run, and an old race's climb is too)
SONGS.climb = SONGS.run;
let song = SONGS.plaza, songNext = SONGS.plaza, STEP = 60 / song.bpm / 4;
// 'plaza' (the Foyer) or 'run' / 'climb' (the course): the song changes at the next bar
export function setMusicMode(name) { if (SONGS[name]) { songNext = SONGS[name]; ambWant = SONGS[name] === SONGS.run; } }
function playStep(s, t) {
    const sg = song, bar = Math.floor(s / sg.spb) % sg.bars, i = s % sg.spb;
    if (sg === SONGS.plaza) plazaStep(bar, i, t, intensity); else runStep(bar, i, t, intensity);
}
// the lullaby. Calm (0, and the only loop on Low): the pad, a felted bass note on the one, two soft celesta chords on the two and three,
// the music box's tune, a little vinyl crackle. Full (1): a celesta an octave up on the tune, glass chimes far off, a wordless sigh
// every fourth bar, the pad's top notes a little brighter, an echo on the box
function plazaStep(bar, i, t, k) {
    const sg = SONGS.plaza, ch = CH[sg.harm[bar]], bl = STEP * sg.spb;
    if (i === 0) {
        for (const n of ch.pad) voice(kit('soft', n, bl), t, k ? 0.02 : 0.022, musicBus, 0.5);
        voice(kit('harp', ch.r, 1.8), t, 0.1, musicBus, 0.25);
    }
    if (i === 4) { voice(kit('celesta', ch.up[0], 1.0), t, 0.04, panL, 0.5); voice(kit('celesta', ch.up[1], 1.0), t + 0.014, 0.036, panR, 0.5); }
    if (i === 8) { voice(kit('celesta', ch.up[1], 1.0), t, 0.036, panR, 0.5); voice(kit('celesta', ch.up[2], 1.0), t + 0.014, 0.04, panL, 0.5); }
    for (const [s0, n, len] of sg.lead[bar]) if (s0 === i) {
        voice(kit('mbox', n, len > 4 ? 2.2 : 1.7), t, 0.11, musicBus, 0.5, k ? 0.22 : 0.12);
        if (k) voice(kit('celesta', n + 12, 1.1), t, 0.026, panR, 0.55);
    }
    if (i === 0 || i === 6) voice(kit('crackle', bar * 2 + (i ? 1 : 0)), t, 0.014, musicBus);
    if (!k) return;
    for (const [b, st, n] of sg.chimes) if (b === bar && st === i) voice(kit('chime', n, 4), t, 0.032, b % 2 ? panL : panR, 0.9);
    for (const [b, n] of sg.sighs) if (b === bar && i === 0) voice(kit('ghost', n, bl * 0.8), t, 0.034, panL, 0.7, 0.2);
    // the bass doubles its note on the three in the second half
    if (i === 8 && bar >= 8) voice(kit('harp', ch.r + 12, 1.2), t, 0.04, panR, 0.25);
}
// the run. Calm (0): the dark drone, the bass on the one and three, a soft low tom on every other bar's one, the bell on bars 1 and 5. Running
// (1): the ostinato in full, a timpani on every one, toms round it, a shaker in eighths, the choir, the bell's whole motif, string stabs
// on the offbeats, a drum fill closing each four bars. The chase (2): a heartbeat on the one and three, the stabs quick (on every hit of
// the ostinato), the bell doubled an octave up, a higher voice in the choir, and a riser through the last four bars into a boom
const OST = [0, 3, 6, 8, 11, 14], OSTN = [0, 0, 12, 0, 0, 7];
function runStep(bar, i, t, k) {
    const sg = SONGS.run, ch = CH[sg.harm[bar]], r = ch.r, bl = STEP * sg.spb, last = bar === 7, fill = (bar === 3 || last) && i >= 12;
    if (i === 0) {
        for (const n of [r + 12, r + 19]) voice(kit('soft', n, bl), t, 0.02, musicBus, 0.6);
        if (k) { for (const n of ch.pad) voice(kit('choir', n, bl), t, k === 2 ? 0.026 : 0.02, musicBus, 0.8); if (k === 2) voice(kit('choir', ch.pad[2] + 12, bl), t, 0.012, panR, 0.8); }
    }
    // the ostinato: low pizzicato strings, 3+3+2 (the calm loop only on the one and three)
    for (let j = 0; j < OST.length; j++) if (OST[j] === i && (k || i % 8 === 0)) {
        const acc = i % 8 === 0, n = r + OSTN[j];
        voice(kit('pizz', n, 0.34), t, acc ? 0.15 : 0.1, musicBus, 0.2);
        if (k) voice(kit('pizz', n + 12, 0.26), t, acc ? 0.05 : 0.036, musicBus, 0.25);
    }
    // the drums
    if (!k) { if (i === 0 && bar % 2 === 0) voice(kit('tom', 0), t, 0.07, musicBus, 0.3); } else {
        if (i === 0) voice(kit('timp', r + (r < 38 ? 12 : 0)), t, 0.12, musicBus, 0.3);
        if (i === 8) voice(kit('tom', 0), t, 0.08, musicBus, 0.25);
        if (i === 6 || i === 11) voice(kit('tom', 1), t, 0.05, panR, 0.25);
        if (i === 14 && !fill && bar % 2) voice(kit('tom', 2), t, 0.045, panL, 0.25);
        if (fill) voice(kit('tom', i === 12 ? 1 : i === 13 ? 1 : i === 14 ? 0 : 0), t, 0.05 + (i - 12) * 0.012, i % 2 ? panL : panR, 0.3);
        if (last && i === 15) voice(kit('timp', r + 12), t, 0.1, musicBus, 0.3);
        if (i % 2 === 0) voice(kit('shaker', (i >> 1) & 1), t, i % 4 === 2 ? 0.016 : 0.01, i % 4 === 2 ? panR : panL);
    }
    // the stabs
    if (k === 1 && (i === 6 || i === 14)) for (const n of ch.up) voice(kit('stab', n, 0.16), t, 0.016, musicBus, 0.4);
    if (k === 2) {
        if (OST.includes(i)) for (const n of ch.up) voice(kit('stab', n, 0.13), t, i % 8 === 0 ? 0.022 : 0.016, musicBus, 0.35);
        if (i === 0 || i === 8) { voice(kit('heart', 0), t, 0.14, musicBus); voice(kit('heart', 1), t + STEP * 2, 0.09, musicBus); }
        if (bar === 4 && i === 0) voice(kit('rise', 0, STEP * 64 - 0.2), t, 0.075, musicBus, 0.4);
        if (bar === 0 && i === 0) voice(kit('boom', 0), t, 0.13, musicBus, 0.3);
    }
    // the bell
    for (const [s0, n] of sg.bell[bar]) if (s0 === i && (k || bar % 4 === 0)) {
        voice(kit('bell', n, 3.4), t, 0.05, musicBus, 0.7, 0.2);
        if (k === 2) voice(kit('bell', n + 12, 2.4), t + 0.01, 0.022, panR, 0.8);
    }
}

// ----- the songs as loops -----
// Every part repeats after the song's bars, so each song is rendered once per intensity (in the background, an
// OfflineAudioContext) into a loop, and the loops play from buffers, in step, crossfading as the
// intensity changes. Played live, a note at a time, a song builds a hundred-odd audio nodes a second: a few
// percent of every frame on a weak laptop's main thread, and the audio thread's work on top.
// Until a song's loops are ready it plays live, as it always did.
const LOOP_RATE = 24000;
const loopSteps = (sg) => sg.spb * sg.bars;
const KS = { plaza: [0, 1], run: [0, 1, 2] };
const loops = { plaza: null, run: null };
let player = null;     // the loops playing: { song, srcs, gains, k }
const nameOf = (sg) => (sg === SONGS.run ? 'run' : 'plaza');
// the loop for an intensity: the nearest one rendered so far
const loopK = (sg, k) => Math.min(k, (loops[nameOf(sg)] || KS[nameOf(sg)]).length - 1);
function scheduler() {
    ambTick();
    while (nextTime < ctx.currentTime + 0.2) {
        // (no live notes: the next song waits until its loops are ready, the one playing carries on)
        if (seqStep % song.spb === 0 && song !== songNext && (liveMusic || loops[nameOf(songNext)])) {
            // the new song from its first bar; the old one's loops stop there
            song = songNext; STEP = 60 / song.bpm / 4; seqStep = 0;
            delay.delayTime.setValueAtTime(STEP * song.delay, Math.max(ctx.currentTime, nextTime));
            if (player) stopPlayer(nextTime);
        }
        if (player && globalThis.__ovtLegacy) stopPlayer(nextTime);
        // more of this song's loops ready since it started: picked up at the bar line, seamlessly
        if (player && seqStep % song.spb === 0 && loops[nameOf(song)] && loops[nameOf(song)].length > player.srcs.length) stopPlayer(nextTime);
        if (!player && loops[nameOf(song)] && seqStep % song.spb === 0 && !globalThis.__ovtLegacy) startPlayer(nextTime, (seqStep % loopSteps(song)) * STEP);
        if (!player && liveMusic) playStep(seqStep, nextTime);
        nextTime += STEP;
        seqStep++;
    }
    if (player) {
        const k = Math.min(loopK(song, intensity), player.gains.length - 1);
        if (k !== player.k) { player.k = k; player.gains.forEach((g, i) => g.gain.setTargetAtTime(i === k ? 1 : 0, ctx.currentTime, 0.12)); }
    }
}
function startPlayer(t, offset) {
    const k = loopK(song, intensity), srcs = [], gains = [];
    loops[nameOf(song)].forEach((buf, i) => {
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = buf; src.loop = true;
        g.gain.value = i === k ? 1 : 0;
        src.connect(g).connect(musicBus);
        src.start(t, offset);
        srcs.push(src); gains.push(g);
    });
    player = { song, srcs, gains, k };
}
function stopPlayer(t) {
    for (const g of player.gains) { g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.06); }
    for (const src of player.srcs) src.stop(t + 0.08);
    player = null;
}
// a room's reverb from noise: dying away (decay: how fast), and if dark the highs dying faster than the rest
function makeIR(c, secs, decay, dark) {
    const len = Math.round(c.sampleRate * secs), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
            const u = i / len, w = Math.random() * 2 - 1;
            // (a one-pole low-pass that closes as the tail goes: 9 kHz down to 1.2 kHz)
            if (dark) { const k = 1 - Math.exp(-TAU * (9000 * Math.pow(0.133, Math.min(1, u * 1.4))) / c.sampleRate); lp += (w - lp) * k; d[i] = lp * Math.pow(1 - u, decay) * 1.6; } else d[i] = w * Math.pow(1 - u, decay);
        }
    }
    return b;
}
// the idle time left before the next frame; a game using all of every frame (a weak laptop) has none,
// so then a short slice every tenth of a second
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback((d) => r(d), { timeout: 100 }) : setTimeout(() => r(null), 50)));
// behind the loading screen the loops get big slices (nothing else is drawing yet); in play, idle moments only
let loadingFast = false;
// (on Low, what the loading screen didn't finish waits for the first 20 s of play: a player's first moments stay smooth)
let holdUntil = 0;
const slice = () => (loadingFast ? new Promise((r) => setTimeout(() => r({ fast: true }), 0)) : performance.now() < holdUntil ? new Promise((r) => setTimeout(r, holdUntil - performance.now())).then(idle) : idle());
let loopIR = null;
// One song at one intensity: its bars after a run-up (the end of the loop, so the loop starts with its own last notes' echoes still
// ringing, as it will when it goes round), the notes laid out a few at a time in idle moments (each instrument's notes synthesised as
// they're first needed), then the loop kept, levelled to the song's loudness and soft-limited (nothing in it near full scale).
// QA: how long each loop took (the notes laid out on the main thread, in ms; its slices; the audio rendering) and how loud it is
const loopStats = [];
async function renderLoop(sg, k) {
    const w0 = performance.now(); let js = 0, slices = 0;
    const LS = loopSteps(sg), PRE = sg.pre;
    const step = 60 / sg.bpm / 4, len = Math.round(LS * step * LOOP_RATE), pre = Math.round(PRE * step * LOOP_RATE);
    const oc = new OfflineAudioContext(2, pre + len, LOOP_RATE);
    const bus = oc.createGain(); bus.connect(oc.destination);
    const rv = oc.createConvolver(); rv.buffer = loopIR || (loopIR = makeIR(oc, 2.2, 3, true));
    const rg = oc.createGain(); rg.gain.value = sg.reverb; rv.connect(rg).connect(bus);
    // the echo, in time with the song
    const dl = oc.createDelay(1); dl.delayTime.value = step * sg.delay;
    const fb = oc.createGain(); fb.gain.value = 0.3;
    const lf = oc.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 3200;
    const dg = oc.createGain(); dg.gain.value = 0.2;
    dl.connect(lf).connect(fb).connect(dl); lf.connect(dg).connect(bus);
    const pl = panner(oc, bus, -0.4), pr = panner(oc, bus, 0.4);
    for (let s = -PRE; s < LS;) {
        const d = await slice(), until = performance.now() + (d && d.fast ? 12 : d && !d.didTimeout ? Math.min(6, Math.max(1, d.timeRemaining() - 1)) : 2);
        // the note builders draw on these: pointed at the offline graph while they build, all in one go
        // (the live music never sees them)
        const live = { ctx, musicBus, reverb, delay, panL, panR, song, STEP, intensity };
        ctx = oc; musicBus = bus; reverb = rv; delay = dl; panL = pl; panR = pr; song = sg; STEP = step; intensity = k;
        const j0 = performance.now(); slices++;
        try { do { playStep((s + LS) % LS, (s + PRE) * step); s++; } while (s < LS && performance.now() < until); } finally { ({ ctx, musicBus, reverb, delay, panL, panR, song, STEP, intensity } = live); }
        js += performance.now() - j0;
    }
    const r0 = performance.now(), out = await oc.startRendering();
    const L = out.getChannelData(0).subarray(pre, pre + len), R = out.getChannelData(1).subarray(pre, pre + len);
    // levelled: the rms (as the ear hears it: the low end below 120 Hz counted for little) to the song's, then a soft knee from 0.55 so no
    // peak goes near full scale
    let e = 0;
    for (const src of [L, R]) { const a = 1 / (1 + TAU * 120 / LOOP_RATE); let y = 0, xp = 0; for (let i = 0; i < len; i++) { y = a * (y + src[i] - xp); xp = src[i]; e += y * y; } }
    const rms = Math.sqrt(e / (2 * len)), gain = rms > 0 ? sg.rms[k] / rms : 1, knee = 0.55;
    const loop = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: LOOP_RATE });
    let peak = 0;
    for (let c = 0; c < 2; c++) {
        const src = c ? R : L, dst = loop.getChannelData(c);
        for (let i = 0; i < len; i++) { let v = src[i] * gain; const a = Math.abs(v); if (a > knee) v = Math.sign(v) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee))); dst[i] = v; if (Math.abs(v) > peak) peak = Math.abs(v); }
    }
    loopStats.push({ song: nameOf(sg), k, secs: +(len / LOOP_RATE).toFixed(1), js: Math.round(js), slices, render: Math.round(performance.now() - r0), wall: Math.round(performance.now() - w0), rms: sg.rms[k], peak: +peak.toFixed(3), gain: +gain.toFixed(2) });
    return loop;
}
// (QA) a rendered loop's samples, left and right
export function musicDump(name, k) { const b = loops[name === 'climb' ? 'run' : name] && loops[name === 'climb' ? 'run' : name][k]; return b ? [b.getChannelData(0).slice(), b.getChannelData(1).slice()] : null; }
let loopsStarted = false;
// on Low only the first (calm) loop of each song is made: the others are minutes of synthesis in a weak device's idle moments,
// and megabytes of notes for the garbage collector, all while you play (the song keeps one mood instead of rising with the chase)
let loopsMax = 9;
export function musicLite(on) { loopsMax = on ? 1 : 9; }
// on a slow device (Low quality) the music waits for its loops in silence rather than being played note by note
let liveMusic = true;
export function allowLiveMusic(on) { liveMusic = !!on; }
// each instrument's synthesis run once first on a throwaway note, a slice each, so its code is warmed up (compiled) before the
// loops need it: a first, slow run in the middle of play would hold a frame up
async function warmKit() { for (const name of Object.keys(SYN)) { await slice(); SYN[name](72, LOOP_RATE, 0.05); } }
async function renderLoops() {
    if (loopsStarted || typeof OfflineAudioContext === 'undefined') return;
    loopsStarted = true;
    try {
        await warmKit();
        // the calmest loop of the song playing now, then the other song's, then the rest: a song plays as soon as
        // it has one (the music starts several times sooner than waiting for all of them)
        const order = nameOf(song) === 'run' ? ['run', 'plaza'] : ['plaza', 'run'];
        for (let i = 0; i < Math.max(KS.plaza.length, KS.run.length) && i < loopsMax; i++) {
            for (const name of order) {
                if (i >= KS[name].length) continue;
                const buf = await renderLoop(SONGS[name], KS[name][i]);
                (loops[name] || (loops[name] = [])).push(buf);
            }
        }
    } catch (e) { console.warn('[music] loops', e); }
    // the notes synthesised for the loops aren't needed again
    for (const key of [...kitCache.keys()]) if (key.endsWith('@' + LOOP_RATE)) kitCache.delete(key);
}
let wantMusic = false;
export function startMusic() {
    wantMusic = true;
    if (!ctx || musicOn) return;
    musicOn = true;
    seqStep = 0; nextTime = ctx.currentTime + 0.1;
    schedTimer = setInterval(scheduler, 30);
    // a few seconds in, not while the game is still settling after loading
    loadingFast = false;
    holdUntil = performance.now() + (loopsMax === 1 ? 20000 : 0);
    if (!loopsStarted) setTimeout(renderLoops, 5000);
}
// while the game loads: the songs' loops start rendering now, in big slices, so the music never has to be
// played note by note (that builds a hundred-odd audio nodes a second: a real cost on a slow phone)
export function prerenderMusic() { if (!ctx || loopsStarted) return; loadingFast = true; renderLoops(); }
export function stopMusic() { musicOn = false; clearInterval(schedTimer); if (player) stopPlayer(ctx.currentTime); stopWind(); }

// =====================================================================================
// The Fright Keys' own sounds (fk-sound.js): the horror effects and the ambient bed. A worker makes them while the page loads; should it
// not start or not answer, they're made here a few at a time in idle moments. Until a sound is ready its asmr.js stand-in plays.
// =====================================================================================
const fk = { asmr: {}, fx: {}, amb: {} }, fkReady = { asmr: {}, fx: {}, amb: {} };
let fkState = '';
function fkAdopt(bank) { for (const kind of Object.keys(fk)) for (const key of Object.keys(bank[kind] || {})) if (!fk[kind][key] && !fkReady[kind][key]) fk[kind][key] = bank[kind][key]; }
async function fkHere(low) {
    fkState = 'idle';
    for (const [kind, key, n] of fkJobs(low)) { if (fk[kind][key] || fkReady[kind][key]) continue; await idle(); fk[kind][key] = fkMake(kind, key, n); }
    fkState = 'done';
}
function startFk() {
    if (fkState) return;
    const low = loopsMax === 1;
    let w = null;
    fkState = 'worker';
    try { w = new Worker(new URL('./fk-sound-worker.js', import.meta.url), { type: 'module' }); } catch (e) { fkHere(low); return; }
    const end = (res) => { clearTimeout(tm); try { w.terminate(); } catch (e) { /* gone */ } if (res) { fkAdopt(res); fkState = 'done'; } else fkHere(low); };
    const tm = setTimeout(() => end(null), 20000);
    w.onmessage = (e) => end(e.data && e.data.bank ? e.data.bank : null);
    w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); end(null); };
    w.postMessage({ low });
}
// a sound's AudioBuffer (made from its samples the first time it's wanted; one of its variations by chance)
function fkBuf(kind, key) {
    let list = fkReady[kind][key];
    if (!list) {
        const raw = fk[kind][key];
        if (!raw) return null;
        list = fkReady[kind][key] = raw.list.map((v) => { const b = ctx.createBuffer(v.length, v[0].length, raw.sr); v.forEach((ch, c) => b.copyToChannel(ch, c)); return b; });
        fk[kind][key] = null;
    }
    return list[Math.floor(Math.random() * list.length)];
}
const fkHas = (kind, key) => !!(fkReady[kind][key] || fk[kind][key]);

// ----- the ambient bed of the course: wind through the halls, now and then a creak or a whisper -----
// (levels are against the music's: the wind about eleven decibels under it, the creaks and whispers a few above the wind)
const WIND_LEVEL = 0.1, CREAK_LEVEL = 0.05, WHISPER_LEVEL = 0.035;
let ambWant = false, wind = null, ambNext = 0, ambEvents = 0;
function startWind() {
    const b = fkBuf('amb', 'wind');
    if (!b) return;
    const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    src.buffer = b; src.loop = true;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(WIND_LEVEL, t + 4);
    src.connect(g).connect(ambBus);
    src.start(t, Math.random() * b.duration);
    wind = { src, g };
    ambNext = t + 4 + Math.random() * 4;
}
function stopWind() {
    if (!wind || !ctx) { wind = null; return; }
    const w = wind, t = ctx.currentTime;
    wind = null;
    w.g.gain.cancelScheduledValues(t); w.g.gain.setValueAtTime(w.g.gain.value, t); w.g.gain.linearRampToValueAtTime(0, t + 1.8);
    w.src.stop(t + 1.9);
}
// a creak or a whisper from somewhere in the halls: a buffer, a gain, a pan, some of it into the reverb
function ambEvent() {
    const creak = Math.random() < 0.55, b = fkBuf('amb', creak ? 'creak' : 'whisper');
    if (!b) return;
    const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + 0.05;
    src.buffer = b;
    if (!creak) src.playbackRate.value = 0.92 + Math.random() * 0.16;
    g.gain.value = (creak ? CREAK_LEVEL : WHISPER_LEVEL) * (0.6 + Math.random() * 0.4);
    const p = panner(ctx, ambBus, (Math.random() * 2 - 1) * 0.85);
    src.connect(g).connect(p);
    const s = ctx.createGain(); s.gain.value = creak ? 0.5 : 0.9; g.connect(s).connect(reverb);
    src.onended = () => { src.disconnect(); g.disconnect(); s.disconnect(); if (p !== ambBus) p.disconnect(); };
    src.start(t);
    ambEvents++;
}
// (every tick of the scheduler: on the course the wind fades in and an event comes every so often; off it the wind fades out)
function ambTick() {
    if (ambWant && !wind && fkHas('amb', 'wind') && settings.music > 0) startWind();
    else if (!ambWant && wind) stopWind();
    if (wind && ctx.currentTime >= ambNext) { ambEvent(); ambNext = ctx.currentTime + 5 + Math.random() * 8; }
}


// =====================================================================================
// The ASMR sounds: key ('step', 'crunch', 'space', 'land', 'mega'...), gain, rate (pitch), pan -1..1, delay (s)
// =====================================================================================
let voices = 0;
const MAX_VOICES = 22;
export function playAsmr(key, gain, rate, pan, delay) {
    if (!ctx || ctx.state !== 'running' || settings.off || (settings.asmr ?? 1) <= 0 || voices >= MAX_VOICES) return;
    // ('crunch' is the Maw's chomp, played slowly (rate 0.5); played at a walking pace it is a footstep on stone)
    const fkey = key === 'crunch' && (rate || 1) >= 0.75 ? 'tap' : key;
    const b = fkBuf('asmr', fkey) || asmrBuffer(ctx, key);
    if (!b) return;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate || 1;
    const g = ctx.createGain();
    g.gain.value = gain ?? 1;
    let out = g;
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    src.connect(g);
    out.connect(asmrBus);
    voices++;
    src.onended = () => { voices--; src.disconnect(); g.disconnect(); if (out !== g) out.disconnect(); };
    src.start(ctx.currentTime + 0.003 + (delay || 0));
}

// =====================================================================================
// Sound effects (sfx(name, arg)): each one made once into a buffer (fk-sound.js's, else asmr.js's, while loading), played as a buffer
// source and a gain, some of it ringing on in the room; arg pitches 'wall' (its combo). The menus, Gems, doors, chests, fanfares,
// Clackjaw's jump-scare, races and the rest.
// =====================================================================================
let fxVoices = 0;
const MAX_FX = 12;
const FX_RATE = { wall: (n) => Math.pow(2, (Math.min(12, n || 1) - 1) / 12) };
export function sfx(name, arg) {
    // (a sound asked for while the tab's away would wait, and play with all the others when it's back)
    if (ctx && ctx.state !== 'running') return;
    if (!ctx || settings.off || settings.sfx <= 0 || fxVoices >= MAX_FX) return;
    const own = fkBuf('fx', name), b = own || fxBuffer(ctx, name);
    if (!b) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b;
    if (FX_RATE[name]) src.playbackRate.value = FX_RATE[name](arg);
    src.connect(g).connect(sfxBus);
    if (own ? fkWet(name) : fxWet(name)) g.connect(fxSend);
    fxVoices++;
    src.onended = () => { fxVoices--; src.disconnect(); g.disconnect(); };
    src.start(ctx.currentTime + 0.005);
}
