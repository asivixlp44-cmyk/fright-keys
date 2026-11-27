// Fright Keys' own voices: the sounds that were a cheerful lab's, made again for a haunted house, and the quiet ambient bed of the halls.
// Synthesised sample by sample (no files) into Float32Arrays once, off the page's thread (fk-sound-worker.js; audio.js starts it), then
// played as buffer sources like every other effect. Everything not made here (the key clicks, footsteps, coins and the like) still comes
// from asmr.js: audio.js looks here first.
//
// asmr (playAsmr's keys):
//   thud     heavy iron and stone: the gate slamming, the Cable Spider's footfalls
//   crunch   the Maw's big chomp (a keycap-toothed jaw snapping shut). Played quickly (rate 0.75 up) it's a footstep on stone: see tap
//   tap      a soft heel on stone or old boards
//   roar     Clackjaw's screech-roar: a raspy cry, a growl under it, its teeth clattering
//   whoosh   a ghost gliding past (the dash)
//   splash   the lava: a bloop and a hiss of steam
// fx (sfx's names): reward, trophy (a spooky-sweet music-box chime), caught (a short jump-scare sting), whoosh (a portal's), zap,
//   win, go, respawn, revive, levelup, rankup, tick
// amb (the course's ambient bed): wind (a seamless stereo loop), creak, whisper (one-shots, played now and then)
let SR = 44100;
const TAU = Math.PI * 2;
let seed = 987654321;
const nz = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
const rnd = (a, b) => a + (nz() * 0.5 + 0.5) * (b - a);
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// ----- little DSP kit (in place on Float32Arrays) -----
const buf = (secs) => new Float32Array(Math.max(1, Math.round(secs * SR)));
function biquad(x, type, f, q) {
    const w = TAU * Math.min(f, SR * 0.45) / SR, cs = Math.cos(w), al = Math.sin(w) / (2 * (q || 0.707));
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; } else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
    return x;
}
// a band-pass whose centre moves (f(t) in Hz)
function sweepBP(x, fOf, q) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, cs = 0, al = 0, a0 = 1;
    for (let i = 0; i < x.length; i++) {
        if ((i & 3) === 0) { const w = TAU * Math.min(fOf(i / SR), SR * 0.45) / SR; cs = Math.cos(w); al = Math.sin(w) / (2 * q); a0 = 1 + al; }
        const v = x[i], y = (al * v - al * x2 + 2 * cs * y1 - (1 - al) * y2) / a0;
        x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
    }
    return x;
}
function rmsTo(x, r) {
    let e = 0;
    for (let i = 0; i < x.length; i++) e += x[i] * x[i];
    const k = e > 0 ? r / Math.sqrt(e / x.length) : 0;
    for (let i = 0; i < x.length; i++) x[i] *= k;
    return x;
}
const peakOf = (x) => { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; };
// to a peak, with a fade at the end and a soft ramp in (no clicks)
function norm(x, peak, fade, att) {
    const m = peakOf(x), k = m > 0 ? peak / m : 0, F = Math.min(x.length, Math.max(220, Math.round((fade || 0) * SR))), A = Math.max(1, Math.round((att || 0.0008) * SR));
    for (let i = 0; i < x.length; i++) x[i] *= k * (i > x.length - F ? (x.length - i) / F : 1) * (i < A ? (i + 1) / A : 1);
    return x;
}
const CR = 8;
// noise (through the filters [type, Hz, q]) from `at` s for len s, amplitude amp, shaped by env(t, len)
function addNoise(x, at, len, amp, env, filt) {
    const n = buf(len);
    for (let i = 0; i < n.length; i++) n[i] = nz();
    if (filt) { for (const f of filt) biquad(n, f[0], f[1], f[2]); rmsTo(n, 0.33); }
    const i0 = Math.round(at * SR), m = Math.min(n.length, x.length - i0);
    for (let i = 0, ea = env(0, len); i < m; i += CR) {
        const eb = env((i + CR) / SR, len);
        for (let j = 0; j < CR && i + j < m; j++) x[i0 + i + j] += n[i + j] * amp * (ea + (eb - ea) * j / CR);
        ea = eb;
    }
}
// a sine whose frequency follows f(t), amplitude env(t, len)
function addTone(x, at, len, f, amp, env) {
    const i0 = Math.round(at * SR), m = Math.min(Math.ceil(len * SR), x.length - i0), k = TAU / SR;
    let ph = 0;
    for (let i = 0, fa = f(0), ea = env(0, len); i < m; i += CR) {
        const t = (i + CR) / SR, fb = f(t), eb = env(t, len);
        for (let j = 0; j < CR && i + j < m; j++) { const u = j / CR; ph += k * (fa + (fb - fa) * u); if (ph > TAU) ph -= TAU; x[i0 + i + j] += Math.sin(ph) * amp * (ea + (eb - ea) * u); }
        fa = fb; ea = eb;
    }
}
const dec = (k, a) => (t) => (a && t < a ? t / a : 1) * Math.exp(-(t - (a && t > a ? a : 0)) * k);
const hump = (t, l) => Math.sin(Math.PI * Math.min(1, t / l));
// a steady sine dying away: f Hz, amplitude amp, d per second (a running recurrence)
function addPartial(x, at, f, amp, d, att) {
    if (f >= SR * 0.45) return;
    const w = TAU * f / SR, c = 2 * Math.cos(w), e = Math.exp(-d / SR), A = Math.max(1, (att || 0) * SR), i0 = Math.round(at * SR);
    let s1 = 0, s2 = -Math.sin(w), env = amp;
    for (let i = 0; i0 + i < x.length && env > 1e-5; i++) { x[i0 + i] += s1 * env * (i < A ? i / A : 1); const s0 = c * s1 - s2; s2 = s1; s1 = s0; env *= e; }
}
const addThump = (x, at, f, drop, k, len, amp, d) => addTone(x, at, len, (t) => f * (1 + drop * Math.exp(-t * k)), amp, dec(d, 0.0012));
// grit: n tiny crackles scattered over span s, between lo and hi Hz
function addGrit(x, at, span, n, amp, lo, hi) {
    const g = buf(span + 0.004);
    for (let k = 0; k < n; k++) {
        const t0 = Math.pow(nz() * 0.5 + 0.5, 1.6) * span, i0 = Math.round(t0 * SR), m = Math.max(2, Math.round(rnd(0.0003, 0.0015) * SR)), a = rnd(0.2, 1) * (1 - 0.7 * t0 / span);
        for (let i = 0; i < m && i0 + i < g.length; i++) g[i0 + i] += nz() * a * (1 - i / m);
    }
    biquad(g, 'hp', lo, 0.7); biquad(g, 'lp', hi, 0.7);
    const m = peakOf(g), i0 = Math.round(at * SR);
    if (m > 0) for (let i = 0; i < g.length && i0 + i < x.length; i++) x[i0 + i] += g[i] * amp / m;
}
// a whoosh: noise through a band-pass sweeping f0 to f1 over len s (q its sharpness), swelling in and out
function swish(x, at, len, f0, f1, q, amp, flut) {
    const n = buf(len);
    for (let i = 0; i < n.length; i++) n[i] = nz();
    sweepBP(n, (t) => f0 * Math.pow(f1 / f0, Math.min(1, t / len)), q);
    rmsTo(n, 0.33);
    const i0 = Math.round(at * SR);
    for (let i = 0; i < n.length && i0 + i < x.length; i++) { const p = i / n.length; x[i0 + i] += n[i] * amp * Math.pow(Math.sin(Math.PI * p), 1.3) * (flut ? 1 - flut * (0.5 + 0.5 * Math.sin(TAU * 17 * i / SR)) : 1); }
}
// a sparkle: a high hiss fading, a few tiny pings in it
function addSparkle(x, at, len, a) {
    addNoise(x, at, len, a * 0.4, (t, l) => hump(t, l) * Math.exp(-t * 2.5), [['hp', 6500, 0.7], ['lp', 11000, 0.7]]);
    for (let k = 0; k < 8; k++) addPartial(x, at + nz() * 0.5 * len + len * 0.5 * 0.3, rnd(4200, 8400), a * rnd(0.1, 0.3), rnd(22, 45), 0.001);
}

// ----- instruments the effects share -----
// a music-box tine: a clean, slightly bright pluck (its overtones gone quickly), a tick of the comb on its front, ringing T s
function tine(x, at, n, a, T) {
    const f = midi(n), d = 6.4 / (T || 1.2);
    addPartial(x, at, f, a, d, 0.0012); addPartial(x, at, f * 2.0, a * 0.22, d * 1.7, 0.0008); addPartial(x, at, f * 4.1, a * 0.1, d * 3.4, 0.0006); addPartial(x, at, f * 6.3, a * 0.04, d * 6, 0.0004);
    addNoise(x, at, 0.004, a * 0.22, dec(1800), [['bp', 5200, 1], ['lp', 8000, 0.7]]);
}
// a glass chime (its overtones not in tune: the sparkle)
function glass(x, at, n, a, T) {
    const f = midi(n), d = 7.5 / (T || 1.4);
    for (const [k, aa, m] of [[1, 1, 1], [2.756, 0.34, 2.2], [5.404, 0.12, 4.6]]) addPartial(x, at, f * k, a * aa, d * m, 0.0015);
}
// a church bell struck (its minor-third overtone is the shiver): the hum an octave below, T s
function toll(x, at, n, a, T) {
    const f = midi(n), d = 5.2 / (T || 2);
    for (const [k, aa, m] of [[0.5, 0.45, 0.5], [1, 1, 1], [1.19, 0.6, 1.3], [1.5, 0.3, 1.7], [2, 0.5, 2.1], [2.5, 0.18, 3], [3, 0.1, 4]]) addPartial(x, at, f * k, a * aa, d * m, 0.003);
    addNoise(x, at, 0.012, a * 0.3, dec(500), [['bp', 2600, 0.9], ['lp', 6000, 0.7]]);
}
// a big drum: a deep boom falling into its note, the skin's slap
function boom(x, at, a) {
    addTone(x, at, 1.0, (t) => 54 * (1 + 1.2 * Math.exp(-t * 24)), a, dec(4.4, 0.001));
    addPartial(x, at, 88, 0.3 * a, 9, 0.001);
    addNoise(x, at, 0.1, 0.4 * a, dec(30, 0.001), [['lp', 1100, 0.7]]);
}
// a held voice ("ah"/"oh"): three saws a few cents apart through two vowel formants, a slow vibrato, swelling in and out
const VOWEL = { ah: [750, 1150], oh: [480, 840], oo: [330, 780] };
function voiceAh(x, at, f, len, amp, vowel) {
    const n = buf(len + 0.3), fm = VOWEL[vowel || 'ah'];
    for (let i = 0, p1 = 0, p2 = 0.3, p3 = 0.65; i < n.length; i++) {
        const t = i / SR, vib = 1 + 0.008 * Math.sin(TAU * 5.1 * t) * Math.min(1, t / 0.4), d = f * vib / SR;
        p1 += d * 1.004; p2 += d * 0.997; p3 += d; if (p1 >= 1) p1 -= 1; if (p2 >= 1) p2 -= 1; if (p3 >= 1) p3 -= 1;
        n[i] = (2 * p1 - 1) + (2 * p2 - 1) + (2 * p3 - 1);
    }
    const a = Float32Array.from(n), b = Float32Array.from(n);
    biquad(a, 'bp', fm[0], 4); biquad(b, 'bp', fm[1], 5);
    const i0 = Math.round(at * SR);
    for (let i = 0; i < n.length && i0 + i < x.length; i++) { const t = i / SR; x[i0 + i] += (a[i] * 0.9 + b[i] * 0.6) * amp * 0.12 * Math.min(1, t / (len * 0.35)) * (t > len ? Math.max(0, 1 - (t - len) / 0.3) : 1); }
}
// a keycap clacking (one of Clackjaw's teeth, or a loose cap landing on stone)
function capClack(x, at, a, p) {
    addNoise(x, at, 0.003, a, dec(1300), [['bp', rnd(1700, 3300) * p, 1.2]]);
    addPartial(x, at, rnd(1050, 1700) * p, 0.16 * a, rnd(110, 190), 0.0002);
    addPartial(x, at, rnd(2300, 3300) * p, 0.07 * a, rnd(190, 300), 0.0002);
}
// an iron bar struck: its inharmonic modes [ratio, amplitude, damping]
const CLANG = [[1, 0.6, 7], [1.48, 0.4, 9], [2.13, 0.45, 11], [2.69, 0.28, 14], [3.47, 0.22, 18], [4.31, 0.14, 24], [5.6, 0.08, 32]];
// a buzzy voice sliding f0 up to f1 and back (a rasp: a saw through two formants, a wobble, a breath of noise)
function rasp(x, at, len, f0, f1, amp, vow) {
    const n = buf(len), fm = vow || [900, 2300];
    for (let i = 0, ph = 0, d = 0; i < n.length; i++) {
        if ((i & 7) === 0) { const t = i / SR; d = f0 * Math.pow(f1 / f0, Math.sin(Math.PI * Math.min(1, t / len * 1.1))) * (1 + 0.04 * Math.sin(TAU * 8 * t) + 0.012 * nz()) / SR; }
        ph += d; if (ph >= 1) ph -= 1;
        n[i] = 2 * ph - 1 + nz() * 0.14;
    }
    const a = Float32Array.from(n), b = Float32Array.from(n);
    biquad(a, 'bp', fm[0], 4.5); biquad(b, 'bp', fm[1], 5);
    for (let i = 0; i < n.length; i++) n[i] = a[i] + b[i] * 0.55;
    biquad(n, 'lp', 5200, 0.7);
    rmsTo(n, 0.33);
    const i0 = Math.round(at * SR);
    for (let i = 0; i < n.length && i0 + i < x.length; i++) { const t = i / SR; x[i0 + i] += n[i] * amp * Math.min(1, t / 0.035) * Math.pow(Math.max(0, 1 - t / len), 0.8); }
}
// a growl: a low buzz whose pitch wanders and whose loudness shudders, through a throat's resonances
function growl(x, at, len, f, amp) {
    const n = buf(len);
    for (let i = 0, ph = 0, w = 0, d = 0, am = 1; i < n.length; i++) {
        if ((i & 7) === 0) {
            const t = i / SR;
            if ((i & 63) === 0) w = w * 0.94 + (nz() * 0.5) * 0.05;
            d = f * (1 + w + 0.25 * Math.sin(Math.PI * t / len)) / SR; am = 0.6 + 0.4 * Math.sin(TAU * 27 * t + 3 * Math.sin(TAU * 5 * t));
        }
        ph += d; if (ph >= 1) ph -= 1;
        n[i] = (2 * ph - 1) * am;
    }
    const a = Float32Array.from(n), b = Float32Array.from(n);
    biquad(a, 'bp', 300, 2.2); biquad(b, 'bp', 700, 3); biquad(n, 'lp', 220, 0.7);
    for (let i = 0; i < n.length; i++) n[i] = n[i] * 0.8 + a[i] * 1.2 + b[i] * 0.6;
    rmsTo(n, 0.33);
    const i0 = Math.round(at * SR);
    for (let i = 0; i < n.length && i0 + i < x.length; i++) { const t = i / SR; x[i0 + i] += n[i] * amp * Math.min(1, t / 0.12) * Math.pow(Math.max(0, 1 - t / len), 0.8); }
}
// a held saw chord note through a low-pass (an orchestra's stab), len s
function stabNote(x, at, f, len, amp, cut) {
    const n = buf(len + 0.1);
    for (let i = 0, p1 = 0, p2 = 0.4; i < n.length; i++) { const d = f / SR; p1 += d * 1.003; p2 += d * 0.996; if (p1 >= 1) p1 -= 1; if (p2 >= 1) p2 -= 1; n[i] = (2 * p1 - 1) + (2 * p2 - 1); }
    biquad(n, 'lp', cut, 0.8);
    const i0 = Math.round(at * SR);
    for (let i = 0; i < n.length && i0 + i < x.length; i++) { const t = i / SR; x[i0 + i] += n[i] * amp * 0.5 * Math.min(1, t / 0.008) * Math.exp(-t * 5.5 / len); }
}

// ----- the effects playAsmr plays -----
const MK = {
    // a gate slamming, a stone foot coming down: the weight (a deep boom), a hollow stone knock, the iron ringing a long moment, dust
    thud() {
        const x = buf(1.0), p = rnd(0.9, 1.1);
        addThump(x, 0, 66 * p, 1.1, 26, 0.8, 0.9, 5.5);
        addThump(x, 0.003, 150 * p, 0.8, 38, 0.32, 0.85, 15);
        addNoise(x, 0, 0.22, 1.0, dec(22, 0.0008), [['lp', 1200, 0.8]]);
        addNoise(x, 0, 0.014, 1.0, dec(450, 0.0004), [['bp', 1800 * p, 0.9]]);
        for (const [k, a, d] of CLANG) { addPartial(x, 0.001, 230 * p * k, a * 0.4, d * 0.9, 0.0004); addPartial(x, 0.001, 230 * p * k * 1.006 + 0.8, a * 0.26, d, 0.0004); }
        addGrit(x, 0.02, 0.35, 30, 0.3, 600, 4000);
        biquad(x, 'hp', 26, 0.7);
        return norm(x, 0.6, 0.1);
    },
    // the Maw's chomp (played at half speed, so everything here is an octave higher than it ends up): a hollow slam of the jaw, the
    // keycap teeth all biting at once, gravel in it, the teeth clattering shut after
    crunch() {
        const x = buf(0.62), p = rnd(0.92, 1.08);
        addThump(x, 0, 130 * p, 0.9, 40, 0.3, 0.6, 14);
        addNoise(x, 0, 0.12, 0.8, dec(26, 0.001), [['lp', 1800, 0.8]]);
        for (let k = 0; k < 20; k++) capClack(x, Math.pow(nz() * 0.5 + 0.5, 1.5) * 0.12, rnd(0.6, 1.4), rnd(0.55, 0.9));
        addGrit(x, 0.005, 0.2, 40, 0.6, 900, 6000);
        addNoise(x, 0.01, 0.2, 0.3, dec(14, 0.004), [['bp', 700, 1.1]]);
        for (let k = 0; k < 9; k++) capClack(x, 0.14 + k * 0.035 + nz() * 0.01, 0.75 * Math.pow(0.82, k), rnd(0.6, 1));
        biquad(x, 'hp', 40, 0.7); biquad(x, 'lp', 7000, 0.7);
        return norm(x, 0.6, 0.06);
    },
    // a soft heel on old stone: a dull knock, a breath of grit
    tap(i) {
        const x = buf(0.13), p = rnd(0.88, 1.12);
        addThump(x, 0, 120 * p, 0.5, 80, 0.07, 0.8, 55);
        addNoise(x, 0, 0.01, 0.55, dec(700, 0.0004), [['bp', 1500 * p, 0.9]]);
        addNoise(x, 0, 0.025, 0.4, dec(120, 0.0005), [['lp', 700 * p, 0.7]]);
        addGrit(x, 0.004, 0.04, 5, 0.06, 1500, 5000);
        if (i % 3 === 2) addNoise(x, 0.04, 0.003, 0.2, dec(1200), [['bp', 2400 * p, 1]]);
        biquad(x, 'hp', 60, 0.7);
        return norm(x, 0.3, 0.02);
    },
    // Clackjaw: the teeth snapping open, a raspy screech sliding up, a growl under it, the jaw chattering through the cry, one last snap
    roar() {
        const x = buf(1.45), p = rnd(0.94, 1.06);
        for (let k = 0; k < 5; k++) capClack(x, k * 0.022 + rnd(0, 0.008), rnd(0.35, 0.7), rnd(0.8, 1.2));
        rasp(x, 0.08, 0.72, 380 * p, 930 * p, 0.7);
        rasp(x, 0.12, 0.62, 190 * p, 460 * p, 0.35, [650, 1500]);
        growl(x, 0.18, 1.05, 68 * p, 0.8);
        for (let t = 0.32; t < 1.12; t += rnd(0.05, 0.09)) capClack(x, t, rnd(0.1, 0.28) * (1 - (t - 0.3) / 1.0), rnd(0.7, 1.1));
        capClack(x, 1.2, 0.5, 0.85); addThump(x, 1.2, 90, 0.8, 40, 0.2, 0.5, 20);
        biquad(x, 'hp', 28, 0.7); biquad(x, 'lp', 6500, 0.7);
        return norm(x, 0.42, 0.14);
    },
    // a ghost gliding by: breath through a sliding "ooo", a hush of air, a thin wail falling away
    whoosh() {
        const x = buf(0.62), p = rnd(0.92, 1.08);
        swish(x, 0, 0.55, 380 * p, 1500 * p, 3.2, 0.9, 0.12);
        swish(x, 0.02, 0.5, 2600, 900, 1.2, 0.18);
        addTone(x, 0.05, 0.5, (t) => 620 * p * (1 - 0.35 * t / 0.5) * (1 + 0.02 * Math.sin(TAU * 7 * t)), 0.1, (t, l) => hump(t, l) * 0.9);
        addNoise(x, 0, 0.5, 0.18, (t, l) => hump(t, l), [['lp', 260, 0.8]]);
        biquad(x, 'hp', 60, 0.7);
        return norm(x, 0.4, 0.1, 0.01);
    },
    // lava: a fat bloop (a low tone rising), smaller bloops rising after it, steam hissing off it, a slow gurgle
    splash() {
        const x = buf(0.95), p = rnd(0.92, 1.08);
        addTone(x, 0, 0.24, (t) => 80 * p * (1 + 1.3 * Math.min(1, t / 0.2)), 0.8, (t, l) => hump(t, l));
        addThump(x, 0, 52 * p, 0.7, 30, 0.35, 0.8, 11);
        for (let k = 0; k < 6; k++) { const at = 0.12 + k * rnd(0.07, 0.11), f = rnd(140, 360); addTone(x, at, 0.09, (t) => f * (1 + 1.4 * t / 0.09), rnd(0.25, 0.45), (t, l) => hump(t, l)); }
        addNoise(x, 0.03, 0.8, 0.6, (t, l) => Math.min(1, t / 0.12) * Math.exp(-t * 3.4), [['hp', 2000, 0.7], ['lp', 8000, 0.7]]);
        addNoise(x, 0.01, 0.5, 0.35, (t) => Math.exp(-t * 6) * (0.6 + 0.4 * Math.sin(TAU * 13 * t)), [['lp', 380, 0.8]]);
        addGrit(x, 0.2, 0.6, 16, 0.06, 1500, 5000);
        biquad(x, 'hp', 35, 0.7);
        return norm(x, 0.5, 0.15);
    },
};
const COUNT = { thud: 3, crunch: 3, tap: 5, roar: 2, whoosh: 4, splash: 3 };

// ----- the effects sfx plays -----
const FXM = {
    // a spooky-sweet chime: a music-box run up a minor chord that ends sweetly, a little church bell under it, a glint of glass
    reward() {
        const x = buf(1.7);
        [81, 84, 88, 91, 96].forEach((n, i) => tine(x, i * 0.075, n, 0.72 - 0.04 * i, 1.2));
        glass(x, 0.32, 100, 0.2, 1.3); toll(x, 0.02, 57, 0.32, 1.5);
        addSparkle(x, 0.2, 0.9, 0.09);
        return norm(x, 0.19, 0.2);
    },
    // a door passed: three quick tines and a bell
    trophy() {
        const x = buf(1.15);
        [88, 91, 95, 100].forEach((n, i) => tine(x, i * 0.055, n, 0.78, 0.9));
        toll(x, 0, 64, 0.22, 1.0); glass(x, 0.18, 107, 0.12, 0.8);
        addSparkle(x, 0.12, 0.55, 0.08);
        return norm(x, 0.17, 0.14);
    },
    // Clackjaw's got you: a hit that comes from nowhere (a low boom, a cluster of strings a semitone apart, a violin shriek) and its
    // teeth snapping. Short, and nothing above 4 kHz
    caught() {
        const x = buf(1.05);
        addThump(x, 0, 62, 1.0, 30, 0.5, 0.7, 8);
        for (const n of [45, 46, 59, 60, 65, 66]) stabNote(x, 0, midi(n), 0.7, 0.55, 2000);
        for (const [n, a] of [[88, 0.5], [89, 0.4]]) addTone(x, 0.005, 0.55, (t) => midi(n) * (1 + 0.012 * Math.sin(TAU * 9 * t)) * (1 - 0.02 * t), a * 0.3, (t, l) => Math.min(1, t / 0.01) * Math.pow(Math.max(0, 1 - t / l), 1.4) * (0.8 + 0.2 * Math.sin(TAU * 11 * t)));
        for (let k = 0; k < 4; k++) capClack(x, 0.01 + k * 0.028 + nz() * 0.006, rnd(0.3, 0.6), rnd(0.8, 1));
        addNoise(x, 0, 0.35, 0.18, dec(9, 0.004), [['bp', 1400, 0.8]]);
        biquad(x, 'hp', 30, 0.7); biquad(x, 'lp', 3800, 0.7);
        return norm(x, 0.3, 0.2);
    },
    // a portal: a ghost's breath rising, a glint of glass at its end
    whoosh() {
        const x = buf(0.75);
        swish(x, 0, 0.6, 320, 2000, 2.6, 1, 0.1);
        addTone(x, 0.08, 0.55, (t) => 360 * (1 + 0.8 * t / 0.55) * (1 + 0.02 * Math.sin(TAU * 6 * t)), 0.07, (t, l) => hump(t, l));
        glass(x, 0.3, 96, 0.14, 0.5); addSparkle(x, 0.28, 0.35, 0.07);
        return norm(x, 0.12, 0.12, 0.01);
    },
    // a laser: a crackle, a falling buzz, a dull thump, two little tines sinking
    zap() {
        const x = buf(0.95);
        addNoise(x, 0, 0.004, 0.7, dec(1200), [['bp', 4800, 1]]);
        addGrit(x, 0, 0.2, 40, 0.4, 2200, 7500);
        addTone(x, 0, 0.26, (t) => 1500 * Math.pow(140 / 1500, t / 0.26) * (1 + 0.07 * Math.sign(Math.sin(TAU * 55 * t))), 0.4, (t, l) => Math.min(1, t / 0.004) * (1 - t / l));
        addThump(x, 0.01, 110, 0.8, 40, 0.2, 0.7, 20);
        tine(x, 0.28, 83, 0.4, 0.6); tine(x, 0.4, 79, 0.36, 0.7);
        biquad(x, 'lp', 8500, 0.7);
        return norm(x, 0.22, 0.14);
    },
    // a win: a bell tolling, a run of music-box tines, a choir's "ah" swelling under it from minor into major
    win() {
        const x = buf(2.0);
        toll(x, 0, 52, 0.4, 1.8);
        [76, 79, 83, 88, 91, 95].forEach((n, i) => tine(x, 0.06 + i * 0.07, n, 0.6, 1.3));
        for (const n of [57, 64, 69]) voiceAh(x, 0.3, midi(n), 1.1, 0.5, 'ah');
        voiceAh(x, 0.8, midi(73), 0.7, 0.4, 'oh');
        glass(x, 0.5, 100, 0.2, 1.4); addSparkle(x, 0.3, 1.0, 0.08);
        return norm(x, 0.3, 0.3);
    },
    // a run begins: a deep bell, a drum, a ghost's breath going by
    go() {
        const x = buf(1.5);
        boom(x, 0, 1); toll(x, 0, 45, 0.6, 1.6); toll(x, 0.02, 57, 0.25, 1.2);
        swish(x, 0.05, 0.5, 300, 2400, 1.8, 0.4, 0.1);
        glass(x, 0.18, 93, 0.14, 0.9);
        return norm(x, 0.3, 0.2);
    },
    // back from the dead: a ghost's tone rising, glassy chimes climbing after it
    respawn() {
        const x = buf(0.95);
        addTone(x, 0, 0.35, (t) => 180 * Math.pow(520 / 180, t / 0.35) * (1 + 0.05 * Math.sin(TAU * 14 * t)), 0.35, (t, l) => Math.min(1, t / 0.03) * (1 - t / l));
        swish(x, 0, 0.3, 400, 2400, 2, 0.3, 0.1);
        [79, 83, 86, 91, 95].forEach((n, i) => glass(x, 0.1 + i * 0.05, n, 0.34, 0.6));
        addSparkle(x, 0.1, 0.5, 0.08);
        return norm(x, 0.15, 0.12);
    },
    revive() {
        const x = buf(1.1);
        addTone(x, 0, 0.4, (t) => 190 * Math.pow(560 / 190, t / 0.4) * (1 + 0.05 * Math.sin(TAU * 14 * t)), 0.35, (t, l) => Math.min(1, t / 0.03) * (1 - t / l));
        swish(x, 0, 0.35, 350, 2600, 2, 0.3, 0.1);
        [67, 74, 79, 83, 86, 91].forEach((n, i) => tine(x, 0.08 + i * 0.055, n, 0.55, 1.0));
        toll(x, 0.3, 64, 0.2, 1.0); addSparkle(x, 0.1, 0.6, 0.09);
        return norm(x, 0.235, 0.14);
    },
    // a Level: music-box tines up two octaves of a minor chord, glass over them, a bell, glitter
    levelup() {
        const x = buf(2.0);
        [69, 72, 76, 79, 81, 84, 88, 91].forEach((n, i) => { tine(x, i * 0.06, n, 0.6, 1.4); glass(x, i * 0.06, n + 12, 0.14, 0.9); });
        toll(x, 0.45, 57, 0.3, 1.6); [76, 81, 84, 88].forEach((n) => glass(x, 0.48, n, 0.18, 1.6));
        voiceAh(x, 0.46, midi(69), 0.9, 0.3, 'oh');
        addSparkle(x, 0.4, 1.0, 0.1);
        return norm(x, 0.23, 0.3);
    },
    // a Rebirth: higher, bigger: a deep bell, the tines racing up, the choir
    rankup() {
        const x = buf(2.6);
        [64, 67, 71, 76, 79, 83, 88, 91, 95].forEach((n, i) => { tine(x, i * 0.062, n, 0.55, 1.5); glass(x, i * 0.062, n + 12, 0.13, 1.0); });
        toll(x, 0.55, 40, 0.5, 2.2); toll(x, 0.56, 52, 0.3, 1.8); boom(x, 0.55, 0.7);
        for (const n of [52, 59, 64, 68]) voiceAh(x, 0.56, midi(n), 1.5, 0.4, n === 68 ? 'oh' : 'ah');
        [83, 88, 92, 95].forEach((n) => glass(x, 0.6, n, 0.16, 1.8));
        addSparkle(x, 0.5, 1.4, 0.12);
        return norm(x, 0.215, 0.4);
    },
    // Wins ticking into the counter: a small tine and a woody tick
    tick() {
        const x = buf(0.3);
        addNoise(x, 0, 0.004, 0.4, dec(1800), [['bp', 3600, 1.2]]);
        addPartial(x, 0, 330, 0.3, 60, 0.001);
        tine(x, 0, 88, 0.6, 0.35);
        return norm(x, 0.15, 0.04);
    },
};
const WET = { reward: 1, trophy: 1, whoosh: 1, win: 1, go: 1, respawn: 1, revive: 1, levelup: 1, rankup: 1 };

// ----- the ambient bed (22.05 kHz is plenty: it is all low and breathy) -----
// wind: a stereo loop, `L` s, that joins itself: a bandpassed hush whose pitch and strength swell in slow gusts (whole numbers of cycles
// in the loop), a deep rumble under it and, now and then, a thin howl. The seam is a cross-fade of the tail into the head.
function windLoop(L) {
    const X = 1.5, n = Math.round((L + X) * SR), out = [];
    for (let c = 0; c < 2; c++) {
        const x = new Float32Array(n);
        for (let i = 0; i < n; i++) x[i] = nz();
        const ph = c * 1.3, w1 = TAU / L, hush = Float32Array.from(x), rum = Float32Array.from(x), howl = Float32Array.from(x);
        sweepBP(hush, (t) => 330 + 170 * Math.sin(w1 * t + ph) + 80 * Math.sin(w1 * 2 * t + 1 + ph), 1.6);
        sweepBP(howl, (t) => 520 + 160 * Math.sin(w1 * 3 * t + 2 + ph), 14);
        biquad(rum, 'lp', 110, 0.8);
        rmsTo(hush, 0.33); rmsTo(howl, 0.33); rmsTo(rum, 0.33);
        for (let i = 0; i < n; i++) {
            const t = i / SR, g = Math.pow(0.5 + 0.5 * Math.sin(w1 * t * 2 + ph + 0.5), 1.6), g2 = Math.pow(0.5 + 0.5 * Math.sin(w1 * t * 3 + 1.7 + ph * 2), 3);
            x[i] = hush[i] * (0.35 + 0.65 * g) + rum[i] * (0.5 + 0.3 * g) + howl[i] * 0.22 * g2;
        }
        const y = new Float32Array(Math.round(L * SR)), xn = Math.round(X * SR);
        for (let i = 0; i < y.length; i++) {
            if (i < xn) { const u = i / xn, a = Math.sin(u * Math.PI / 2), b = Math.cos(u * Math.PI / 2); y[i] = x[i] * a + x[y.length + i] * b; } else y[i] = x[i];
        }
        out.push(y);
    }
    const m = Math.max(peakOf(out[0]), peakOf(out[1])), k = m > 0 ? 1 / m : 0;
    for (const y of out) for (let i = 0; i < y.length; i++) y[i] *= k;
    return out;
}
// a creak: an old timber's stick-slip (tiny clicks, their rate sliding r0 to r1 a second) ringing the wood's low resonances, swelling in and out
function creak(len, r0, r1, f0) {
    const x = buf(len);
    for (let i = 0, next = 0; i < x.length; i++) if (i >= next) { x[i] = rnd(0.5, 1); next = i + Math.max(6, Math.round(SR / (r0 + (r1 - r0) * i / x.length) * rnd(0.75, 1.25))); }
    const a = Float32Array.from(x), b = Float32Array.from(x), c = Float32Array.from(x);
    biquad(a, 'bp', f0, 7); biquad(b, 'bp', f0 * 2.1, 8); biquad(c, 'bp', f0 * 3.7, 9);
    for (let i = 0; i < x.length; i++) x[i] = a[i] + b[i] * 0.6 + c[i] * 0.3;
    biquad(x, 'lp', 2400, 0.7);
    const m = peakOf(x);
    for (let i = 0; i < x.length; i++) x[i] = (m > 0 ? x[i] / m : 0) * Math.pow(Math.sin(Math.PI * i / x.length), 0.8);
    return x;
}
// a whisper: breath shaped by vowels (two formants that move) and a hiss of "s", in a few soft syllables (no words)
function whisper(syl) {
    const L = 0.28 * syl + 0.9, x = buf(L), a = buf(L), b = buf(L), s = buf(L);
    for (let i = 0; i < x.length; i++) { const v = nz(); a[i] = v; b[i] = nz(); s[i] = nz(); }
    biquad(a, 'bp', 600, 6); biquad(b, 'bp', 1700, 7); biquad(s, 'bp', 4300, 3);
    rmsTo(a, 0.33); rmsTo(b, 0.33); rmsTo(s, 0.33);
    let at = 0.1;
    for (let k = 0; k < syl; k++) {
        const d = rnd(0.16, 0.26), w1 = rnd(0.8, 1.35), i0 = Math.round(at * SR), hiss = k % 2 === 1 || k === syl - 1;
        for (let i = 0; i < Math.round(d * SR) && i0 + i < x.length; i++) {
            const u = i / (d * SR), env = Math.pow(Math.sin(Math.PI * u), 1.4);
            x[i0 + i] += (a[i0 + i] * 0.9 * (1 - u * 0.3) * w1 + b[i0 + i] * 0.55 * (0.7 + 0.5 * u)) * env * (hiss ? 0.5 : 1) + (hiss ? s[i0 + i] * 0.8 * Math.pow(u, 1.5) * env : 0);
        }
        at += d + rnd(0.04, 0.12);
    }
    biquad(x, 'lp', 6500, 0.7); biquad(x, 'hp', 300, 0.7);
    return norm(x, 1, 0.1, 0.03);
}

// ----- the bank -----
// jobs: [kind, key, how many]
export function fkJobs(low) {
    const j = [];
    for (const k of Object.keys(MK)) j.push(['asmr', k, low ? Math.max(1, Math.ceil(COUNT[k] / 2)) : COUNT[k]]);
    for (const k of Object.keys(FXM)) j.push(['fx', k, 1]);
    j.push(['amb', 'wind', 1], ['amb', 'creak', low ? 2 : 4], ['amb', 'whisper', low ? 2 : 3]);
    return j;
}
// one job made: an array of variations, each an array of channels
export function fkMake(kind, key, n) {
    const out = [];
    const sr = kind === 'amb' ? 22050 : 44100;
    SR = sr;
    try {
        for (let i = 0; i < n; i++) {
            if (kind === 'asmr') out.push([MK[key](i)]);
            else if (kind === 'fx') out.push([FXM[key]()]);
            else if (key === 'wind') out.push(windLoop(14));
            else if (key === 'creak') out.push([creak([1.5, 2.3, 1.1, 1.9][i % 4], [14, 22, 30, 18][i % 4], [30, 16, 22, 40][i % 4], [210, 330, 140, 260][i % 4])]);
            else out.push([whisper([4, 3, 5][i % 3])]);
        }
    } finally { SR = 44100; }
    return { sr, list: out };
}
export const fkWet = (name) => !!WET[name];
export const fkHas = (kind, key) => (kind === 'asmr' ? !!MK[key] : kind === 'fx' ? !!FXM[key] : true);
// everything at once (what the worker runs)
export function fkAll(low) {
    const bank = { asmr: {}, fx: {}, amb: {} };
    for (const [kind, key, n] of fkJobs(low)) bank[kind][key] = fkMake(kind, key, n);
    return bank;
}
