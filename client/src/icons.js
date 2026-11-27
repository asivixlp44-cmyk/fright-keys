// The HUD's icons, drawn: chunky haunted-house art (SVG with gradients, a dark plum outline and a pale shine), made once at load and set as
// CSS classes (.ic-spin, .ic-rebirth...). The menus never show an emoji for what is on screen all the time. Every ITEM in Mortis's Items
// Shop has its picture made here too (palSvg draws it by its shape: key, candle, lantern, box, skull, bell, raven, orb, tome, hourglass,
// doll, mask, coffin, potion, pumpkin, spider, moon, clock, eye, bat, ghost, crown, heart, star).
const O = '#170a1e';
const f = (n) => +n.toFixed(1);
const svg = (body, defs) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
const stops = (s) => s.map((c, i) => `<stop offset='${f(i / (s.length - 1))}' stop-color='${c}'/>`).join('');
const grad = (id, s, x2, y2) => `<linearGradient id='${id}' x1='0' y1='0' x2='${x2 ?? 0}' y2='${y2 ?? 1}'>${stops(s)}</linearGradient>`;
const radial = (id, s, cx, cy, r) => `<radialGradient id='${id}' cx='${cx ?? 0.5}' cy='${cy ?? 0.5}' r='${r ?? 0.5}'>${stops(s)}</radialGradient>`;
const shine = (cx, cy, rx, ry, rot, o) => `<ellipse cx='${cx}' cy='${cy}' rx='${rx}' ry='${ry}' fill='#fff' opacity='${o || 0.55}'${rot ? ` transform='rotate(${rot} ${cx} ${cy})'` : ''}/>`;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
// a colour (0xRRGGBB) toward white (t > 0) or black (t < 0); how light one is (0..1)
const tint = (c, t) => { const k = Math.abs(t), w = t > 0 ? 255 : 0, ch = (s) => Math.round(((c >> s) & 255) * (1 - k) + w * k); return hex((ch(16) << 16) | (ch(8) << 8) | ch(0)); };
const lum = (c) => (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
const uri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s.replace(/\s*\n\s*/g, ''));
const pt = (cx, cy, r, a) => f(cx + r * Math.cos(a)) + ' ' + f(cy + r * Math.sin(a));
// a star with n points (radii R, r)
const star = (cx, cy, R, r, n) => { let d = ''; for (let i = 0; i < (n || 5) * 2; i++) d += (i ? 'L' : 'M') + pt(cx, cy, i % 2 ? r : R, -Math.PI / 2 + i * Math.PI / (n || 5)); return d + 'Z'; };
const sparkle = (x, y, s, c) => `<path d='M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z' fill='${c || '#fff'}' stroke='${O}' stroke-width='1.4' stroke-linejoin='round'/>`;
// a thick outlined stroke along a path (a cord, a leg)
const band = (d, w, c) => `<g fill='none' stroke-linecap='round' stroke-linejoin='round'><path d='${d}' stroke='${O}' stroke-width='${w + 3.2}'/><path d='${d}' stroke='${c}' stroke-width='${w}'/></g>`;
const ink = (w) => `stroke='${O}' stroke-width='${w}' stroke-linejoin='round'`;
const GOLD = grad('y', ['#fff3b0', '#ffc02a', '#c8780a']);
const M = `transform='matrix(-1 0 0 1 64 0)'`;

// =====================================================================================
// The items (Mortis's Items Shop): one picture per shape, in the item's own colours (c1 main, c2 trim, glow what shines on it)
// =====================================================================================
// (kept: pals.js reads it to shape its 3D critters)
const BIRD = /\b(owl|owlet|raven|crow|penguin|griffin|gryphon|phoenix|hawk|eagle|falcon|parrot|duck|duckling|chick|swan)s?\b/i;
export function palLook(a) {
    const beak = BIRD.test((a && a.name) || '');
    return { beak, wing: beak || !!(a.spike && a.tail && a.horn), crown: (a.tier | 0) >= 4 || /crown/i.test(a.name || ''), hornB: a.horn === 2 && !!(a.spike || a.ear === 2), ant: !!a.ant };
}
const ITEM = {
    // a rusty key lying on a slant: a ring bow, a shaft, a collar and teeth
    key: (k) => `<g transform='rotate(38 32 34) translate(0 2)'>
        <path d='M32 4A11 11 0 1 1 32 26A11 11 0 1 1 32 4ZM32 10.4A4.6 4.6 0 1 0 32 19.6A4.6 4.6 0 1 0 32 10.4Z' fill-rule='evenodd' fill='url(#g1)' ${ink(3.4)}/>
        <rect x='29' y='25' width='6' height='33' rx='2.2' fill='url(#g1)' ${ink(3)}/><path d='M35 43H44V48.5H38.5V51.5H44V57H35Z' fill='url(#g1)' ${ink(3)}/>
        <rect x='26' y='28' width='12' height='4.4' rx='2.2' fill='url(#g2)' ${ink(2.4)}/>${shine(26.5, 11, 4.5, 2, -35, 0.5)}<rect x='30.2' y='34' width='1.6' height='20' rx='.8' fill='#fff' opacity='.35'/></g>${sparkle(55, 12, 5, k.GL)}`,
    // a candle stub in a brass dish, a flame on it
    candle: (k) => `<circle cx='32' cy='15' r='15' fill='${k.GL}' opacity='.28'/>
        <ellipse cx='32' cy='54' rx='21' ry='6' fill='url(#g2)' ${ink(3)}/><ellipse cx='32' cy='52.5' rx='15' ry='3.6' fill='${tint(k.c2, -0.45)}'/>
        <path d='M21 30V50C21 52.5 26 54 32 54S43 52.5 43 50V30Z' fill='url(#g1)' ${ink(3.2)}/><ellipse cx='32' cy='30' rx='11' ry='4.4' fill='${tint(k.c1, 0.35)}' ${ink(3)}/>
        <path d='M21 34C24 36 24 44 27 44C29 44 28 38 31 38' fill='none' stroke='${tint(k.c1, -0.18)}' stroke-width='2.2' stroke-linecap='round'/>
        <path d='M32 29V22' stroke='${O}' stroke-width='2.6' stroke-linecap='round'/>
        <path d='M32 4C37 11 39.5 14.5 39.5 19C39.5 23 36.5 25 32 25C27.5 25 24.5 23 24.5 19C24.5 14.5 27.5 11 32 4Z' fill='url(#fl)' ${ink(2.4)}/>
        <path d='M32 13C34.5 16.5 35.5 18.5 35.5 20.5C35.5 22.4 34 23.5 32 23.5C30 23.5 28.5 22.4 28.5 20.5C28.5 18.5 29.5 16.5 32 13Z' fill='#fffbe8'/>${shine(25, 40, 1.8, 6, 6, 0.45)}`,
    // an old lantern: a handle, a cap, glass full of light, a base
    lantern: (k) => `<path d='M22 15C22 4 42 4 42 15' fill='none' stroke='${O}' stroke-width='5.4' stroke-linecap='round'/><path d='M22 15C22 4 42 4 42 15' fill='none' stroke='${k.C2}' stroke-width='2.4' stroke-linecap='round'/>
        <path d='M18 23L24 13H40L46 23Z' fill='url(#g1)' ${ink(3.2)}/><rect x='21' y='22' width='22' height='27' fill='url(#lt)'/>
        <path d='M32 28C35 32 36.5 34 36.5 37C36.5 40 34.5 42 32 42C29.5 42 27.5 40 27.5 37C27.5 34 29 32 32 28Z' fill='#fffbe8' ${ink(1.6)}/>
        <path d='M21 22V49M43 22V49' stroke='${O}' stroke-width='6'/><path d='M21 22V49M43 22V49' stroke='${k.C2}' stroke-width='3'/><path d='M32 22V49' stroke='${O}' stroke-width='1.6' opacity='.5'/>
        <rect x='17' y='20.5' width='30' height='5' rx='2' fill='url(#g1)' ${ink(2.8)}/><path d='M18 49H46L49 57H15Z' fill='url(#g1)' ${ink(3.2)}/>${shine(25, 17, 4, 1.4, -20, 0.5)}<rect x='24' y='28' width='2' height='14' rx='1' fill='#fff' opacity='.55'/>`,
    // a music box: its lid, gold trim, a winding key, notes floating up
    box: (k) => `<g fill='none' stroke='${O}' stroke-linecap='round'><path d='M44 22V8L52 6V19' stroke-width='5'/></g><path d='M44 22V8L52 6V19' fill='none' stroke='${k.GL}' stroke-width='2.4' stroke-linecap='round'/>
        <ellipse cx='41' cy='23' rx='4.5' ry='3.4' fill='${k.GL}' ${ink(2)}/><ellipse cx='49.5' cy='20' rx='4.5' ry='3.4' fill='${k.GL}' ${ink(2)}/>
        <rect x='9' y='33' width='46' height='23' rx='3' fill='url(#g1)' ${ink(3.2)}/><rect x='7' y='25' width='50' height='11' rx='3.5' fill='url(#g1)' ${ink(3.2)}/>
        <rect x='7' y='33' width='50' height='4' fill='url(#g2)' ${ink(2)}/><rect x='28' y='30' width='8' height='9' rx='2' fill='url(#g2)' ${ink(2.2)}/><circle cx='32' cy='34.5' r='1.5' fill='${O}'/>
        <path d='M12 39H12.1M52 39H52.1' stroke='${k.C2}' stroke-width='3.4' stroke-linecap='round'/><path d='M57 42H62M62 42V50' fill='none' stroke='${O}' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/><path d='M57 42H62M62 42V50' fill='none' stroke='${k.C2}' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/>
        <rect x='12' y='56' width='6' height='4' rx='1.5' fill='url(#g2)' ${ink(2)}/><rect x='46' y='56' width='6' height='4' rx='1.5' fill='url(#g2)' ${ink(2)}/>${shine(16, 28.5, 6, 1.6, 0, 0.5)}<rect x='10.5' y='41' width='2.4' height='12' rx='1.2' fill='#fff' opacity='.3'/>`,
    // a grinning skull, its eyes lit
    skull: (k) => `<path d='M32 5C18 5 9 14 9 26C9 33 12 38 17 40.5V51C17 53 18.5 54.5 20.5 54.5H43.5C45.5 54.5 47 53 47 51V40.5C52 38 55 33 55 26C55 14 46 5 32 5Z' fill='url(#g1)' ${ink(3.6)}/>
        <ellipse cx='22.5' cy='28' rx='6.8' ry='7.8' fill='${k.C2}' ${ink(2.4)}/><ellipse cx='41.5' cy='28' rx='6.8' ry='7.8' fill='${k.C2}' ${ink(2.4)}/>
        <circle cx='23' cy='29.5' r='3.2' fill='${k.GL}'/><circle cx='42' cy='29.5' r='3.2' fill='${k.GL}'/><circle cx='22' cy='28.4' r='1.1' fill='#fff'/><circle cx='41' cy='28.4' r='1.1' fill='#fff'/>
        <path d='M32 35L28 42H36Z' fill='${k.C2}' ${ink(1.8)}/><path d='M24 46.5H40M28.5 46.5V54M32 46.5V54M35.5 46.5V54' stroke='${k.C2}' stroke-width='2.2' stroke-linecap='round'/>
        <path d='M40 7L37 13L41 17' fill='none' stroke='${tint(k.c1, -0.4)}' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/>${shine(20, 14, 6, 2.6, -35, 0.55)}`,
    // a brass bell with a bat's wings
    bell: (k) => `<g ${ink(2.6)} fill='url(#g2)'><path d='M22 17C16 11 8 11 3 15C7 15 8 18 7 20C10 19 12 20 13 23C16 21 19 21 22 23Z'/><path d='M22 17C16 11 8 11 3 15C7 15 8 18 7 20C10 19 12 20 13 23C16 21 19 21 22 23Z' ${M}/></g>
        <path d='M28.5 9A3.8 3.8 0 1 1 35.5 9' fill='none' stroke='${O}' stroke-width='5' stroke-linecap='round'/><path d='M28.5 9A3.8 3.8 0 1 1 35.5 9' fill='none' stroke='${k.C2}' stroke-width='2.2' stroke-linecap='round'/>
        <path d='M32 9C23.5 9 18 15 18 24V35C18 41 14 44 10 48V51H54V48C50 44 46 41 46 35V24C46 15 40.5 9 32 9Z' fill='url(#g1)' ${ink(3.4)}/>
        <rect x='8' y='47' width='48' height='7' rx='3.5' fill='url(#g1)' ${ink(3)}/><circle cx='32' cy='57.5' r='4.6' fill='url(#g2)' ${ink(2.6)}/>
        <path d='M23 22C23 18 26 15 29 14' fill='none' stroke='${k.GL}' stroke-width='3' stroke-linecap='round' opacity='.8'/><rect x='23.5' y='28' width='3' height='15' rx='1.5' fill='#fff' opacity='.35'/>`,
    // a black raven, a red eye
    raven: (k) => `<path d='M16 38L1 47L9 48L3 56L18 49Z' fill='url(#g1)' ${ink(2.8)}/>
        <ellipse cx='29' cy='38' rx='20' ry='14.5' transform='rotate(-14 29 38)' fill='url(#g1)' ${ink(3.4)}/>
        <path d='M17 35C26 29 38 32 43 42C34 49 21 46 17 35Z' fill='url(#g2)' ${ink(2.6)}/><path d='M22 38C27 36 33 37 37 41M24 42C28 41 31 42 34 44' fill='none' stroke='${tint(k.c2, 0.45)}' stroke-width='1.4' stroke-linecap='round'/>
        <circle cx='45' cy='21' r='10.5' fill='url(#g1)' ${ink(3.4)}/><path d='M53 17.5L63 22L53 26Z' fill='${tint(k.c2, 0.55)}' ${ink(2.4)}/>
        <circle cx='47.5' cy='19.5' r='3.6' fill='${k.GL}' ${ink(1.6)}/><circle cx='48.2' cy='19' r='1.4' fill='${O}'/><circle cx='48.7' cy='18.4' r='.6' fill='#fff'/>
        <path d='M28 51V58M35 51V58' stroke='${O}' stroke-width='4.6' stroke-linecap='round'/><path d='M28 51V58M35 51V58' stroke='#c8a03a' stroke-width='1.8' stroke-linecap='round'/><path d='M23.5 58.5H31M31 58.5H38.5' stroke='${O}' stroke-width='3.2' stroke-linecap='round'/>${shine(37, 15, 4, 1.8, -30, 0.4)}`,
    // a crystal ball on a dark stand, wisps swirling inside
    orb: (k) => `<path d='M14 59C14 52 22 49 32 49C42 49 50 52 50 59Z' fill='url(#g2)' ${ink(3.2)}/><ellipse cx='32' cy='49.5' rx='15' ry='4' fill='${tint(k.c2, 0.3)}' ${ink(2.4)}/>
        <circle cx='32' cy='28' r='21.5' fill='url(#sp)' ${ink(3.6)}/><path d='M19 31C22 21 36 22 38 30C40 38 28 40 27 33' fill='none' stroke='${k.GL}' stroke-width='2.6' stroke-linecap='round' opacity='.85'/>
        <path d='M40 40C47 38 49 31 46 26' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round' opacity='.6'/><circle cx='26' cy='36' r='1.5' fill='#fff' opacity='.85'/><circle cx='42' cy='20' r='1.2' fill='#fff' opacity='.85'/>${shine(22.5, 17, 7.5, 3.6, -38, 0.7)}`,
    // a spell tome: its sigil lit, gold corners, cream pages
    tome: (k) => `<path d='M14 10C14 7.5 15.5 6 18 6H47C49.5 6 51 7.5 51 10V52C51 54.5 49.5 56 47 56H18C15.5 56 14 54.5 14 52Z' fill='url(#g1)' ${ink(3.6)}/>
        <path d='M51 9H56V53H51' fill='#f4ead0' ${ink(2.8)}/><path d='M53 14V50M54.6 14V50' stroke='#c8b48a' stroke-width='1'/><path d='M14 52H52V58H18C15.5 58 14 56 14 54Z' fill='#f4ead0' ${ink(2.8)}/>
        <rect x='14' y='6' width='8' height='50' rx='2.5' fill='url(#g2)' ${ink(2.6)}/><path d='M18 11V51' stroke='${tint(k.c2, 0.45)}' stroke-width='1.4' stroke-dasharray='3 3'/>
        <path d='M51 6H42L51 15Z' fill='url(#g2)' ${ink(2)}/><path d='M51 56H42L51 47Z' fill='url(#g2)' ${ink(2)}/>
        <circle cx='35' cy='31' r='11.5' fill='url(#lt)' opacity='.8'/><circle cx='35' cy='31' r='11' fill='none' stroke='${k.C2}' stroke-width='2.2'/><path d='${star(35, 31, 9, 3.6, 5)}' fill='${k.GL}' ${ink(1.8)}/>${shine(30, 11, 6, 1.6, 0, 0.35)}`,
    // an hourglass: wooden ends, glass, the sand running
    hourglass: (k) => `<rect x='11' y='5' width='42' height='7' rx='2.6' fill='url(#g2)' ${ink(3)}/><rect x='11' y='52' width='42' height='7' rx='2.6' fill='url(#g2)' ${ink(3)}/>
        <path d='M20 12H44C44 24 36 28.5 33 32C36 35.5 44 40 44 52H20C20 40 28 35.5 31 32C28 28.5 20 24 20 12Z' fill='#e8f4ff' fill-opacity='.55' ${ink(3.2)}/>
        <path d='M23 14H41C40 20 36 24.5 32 27C28 24.5 24 20 23 14Z' fill='url(#g1)'/><path d='M22 51C22 45 28 42.5 32 38C36 42.5 42 45 42 51Z' fill='url(#g1)' ${ink(1.6)}/><path d='M32 27V39' stroke='${k.c1}' stroke-width='1.8'/>
        <path d='M14 12V52M50 12V52' stroke='${O}' stroke-width='6'/><path d='M14 12V52M50 12V52' stroke='${k.C2}' stroke-width='3'/><circle cx='32' cy='39' r='2.4' fill='${k.GL}' opacity='.9'/>${shine(24, 18, 1.6, 5, 10, 0.55)}`,
    // a porcelain doll: black hair and a bow, wide dark eyes, rosy cheeks, a crack
    doll: (k) => `<path d='M18 54Q32 62 46 54L50 63H14Z' fill='url(#g2)' ${ink(3)}/><path d='M24 54L28 59L32 54L36 59L40 54' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' opacity='.8'/>
        <path d='M14 31C11 11 22 5 32 5S53 11 50 31C48 24 44 20 32 20C20 20 16 24 14 31Z' fill='#241628' ${ink(3.2)}/>
        <ellipse cx='32' cy='33' rx='17' ry='19' fill='url(#g1)' ${ink(3.4)}/>
        <path d='M15 30C16 22 22 18 32 18S48 22 49 30C44 24 38 23 32 23S20 24 15 30Z' fill='#241628'/>
        <circle cx='25' cy='33' r='4.6' fill='${O}'/><circle cx='39' cy='33' r='4.6' fill='${O}'/><circle cx='26.2' cy='31.6' r='1.6' fill='#fff'/><circle cx='40.2' cy='31.6' r='1.6' fill='#fff'/>
        <circle cx='25' cy='33' r='4.6' fill='none' stroke='${k.GL}' stroke-width='1' opacity='.7'/><circle cx='39' cy='33' r='4.6' fill='none' stroke='${k.GL}' stroke-width='1' opacity='.7'/>
        <circle cx='20.5' cy='41' r='3.4' fill='${k.GL}' opacity='.6'/><circle cx='43.5' cy='41' r='3.4' fill='${k.GL}' opacity='.6'/><path d='M28.5 46Q32 48.6 35.5 46' fill='none' stroke='${k.C2}' stroke-width='2.4' stroke-linecap='round'/>
        <path d='M41 8L38.5 17L43 24' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' opacity='.8'/>
        <path d='M45 9L56 3L54 15Z' fill='url(#g2)' ${ink(2.2)}/><path d='M45 9L35 4L38 14Z' fill='url(#g2)' ${ink(2.2)}/><circle cx='45' cy='9' r='3' fill='${tint(k.c2, 0.3)}' ${ink(1.8)}/>`,
    // a cursed mask: eye slits, a lit rune on the brow, a thin grin
    mask: (k) => `<path d='M6 22C6 13 17 9 32 9S58 13 58 22C58 37 47 51 32 58C17 51 6 37 6 22Z' fill='url(#g1)' ${ink(3.6)}/>
        <path d='M12 23C16 17 26 18 29 26C24 32 15 31 12 23Z' fill='${k.C2}' ${ink(2.4)}/><path d='M52 23C48 17 38 18 35 26C40 32 49 31 52 23Z' fill='${k.C2}' ${ink(2.4)}/>
        <circle cx='22' cy='25' r='2.4' fill='${k.GL}'/><circle cx='42' cy='25' r='2.4' fill='${k.GL}'/>
        <path d='M32 11L36.5 18L32 25L27.5 18Z' fill='${k.GL}' ${ink(1.8)}/><path d='M12 35Q18 41 23 47M52 35Q46 41 41 47' fill='none' stroke='${k.GL}' stroke-width='2.2' stroke-linecap='round'/>
        <path d='M21 44Q32 52 43 44' fill='none' stroke='${k.C2}' stroke-width='2.6' stroke-linecap='round'/><path d='M26 47.6V44.6M32 49V45.6M38 47.6V44.6' stroke='${k.C2}' stroke-width='1.8' stroke-linecap='round'/>${shine(17, 14, 6, 2, -20, 0.5)}`,
    // a tiny coffin, a cross on its lid
    coffin: (k) => `<path d='M32 2L50 17L44 61H20L14 17Z' fill='url(#g1)' ${ink(3.6)}/><path d='M32 8L45 19L40 55H24L19 19Z' fill='${tint(k.c1, -0.16)}' stroke='${tint(k.c1, -0.45)}' stroke-width='1.6' stroke-linejoin='round'/>
        <rect x='29.4' y='17' width='5.2' height='28' rx='1.2' fill='url(#g2)' ${ink(2)}/><rect x='23' y='23' width='18' height='5.2' rx='1.2' fill='url(#g2)' ${ink(2)}/><circle cx='32' cy='25.6' r='2.2' fill='${k.GL}'/>
        <path d='M32 2L14 17M32 2L50 17' fill='none' stroke='#fff' stroke-opacity='.35' stroke-width='1.8' stroke-linecap='round'/><circle cx='17' cy='19' r='1.6' fill='${k.C2}'/><circle cx='47' cy='19' r='1.6' fill='${k.C2}'/><circle cx='22' cy='57' r='1.6' fill='${k.C2}'/><circle cx='42' cy='57' r='1.6' fill='${k.C2}'/>`,
    // a ghost jar: cork, glass, glowing liquid with a face in it, bubbles
    potion: (k) => `<rect x='25.5' y='6' width='13' height='15' fill='#e8f4ff' fill-opacity='.5' ${ink(3)}/>
        <path d='M26 21V28C14 34 10 42 12 50C14 57 22 61 32 61S50 57 52 50C54 42 50 34 38 28V21Z' fill='#e8f4ff' fill-opacity='.5' ${ink(3.4)}/>
        <path d='M13 42C20 38 26 46 32 42C38 38 44 46 51 42C52 44 52.5 47 52 50C50 57 42 61 32 61S14 57 12 50C11.6 47 12 44 13 42Z' fill='url(#g1)'/>
        <path d='M26 21V28C14 34 10 42 12 50C14 57 22 61 32 61S50 57 52 50C54 42 50 34 38 28V21Z' fill='none' ${ink(3.4)}/>
        <circle cx='25' cy='50' r='2.6' fill='${k.C2}'/><circle cx='39' cy='50' r='2.6' fill='${k.C2}'/><ellipse cx='32' cy='55.5' rx='2.6' ry='2' fill='${k.C2}'/>
        <circle cx='21' cy='40' r='2.4' fill='${k.GL}' stroke='${O}' stroke-width='1'/><circle cx='40' cy='36' r='1.8' fill='${k.GL}' stroke='${O}' stroke-width='1'/><circle cx='34' cy='44' r='1.5' fill='${k.GL}' stroke='${O}' stroke-width='1'/>
        <rect x='23.5' y='2.5' width='17' height='8' rx='2.6' fill='url(#g2)' ${ink(2.8)}/><rect x='28.5' y='9' width='1.8' height='14' rx='.9' fill='#fff' opacity='.7'/>${shine(19, 40, 2.2, 7, 24, 0.5)}`,
    // a pumpkin lamp: ribs, a stem, a candle-lit grin
    pumpkin: (k) => `<ellipse cx='19.5' cy='39' rx='13' ry='17.5' fill='url(#g1)' ${ink(3.2)}/><ellipse cx='44.5' cy='39' rx='13' ry='17.5' fill='url(#g1)' ${ink(3.2)}/><ellipse cx='32' cy='39' rx='14' ry='19.5' fill='url(#g1)' ${ink(3.4)}/>
        <path d='M28 20.5C28 14 30 9 35 6L39 10.5C36.5 12.5 36.5 16 36.5 20.5Z' fill='url(#g2)' ${ink(2.8)}/><path d='M37 14C42 10 48 12 49 18C45 19 40 18 37 14Z' fill='url(#g2)' ${ink(2.2)}/>
        <path d='M21 33L28 37L20 40.5Z' fill='${k.GL}' ${ink(2)}/><path d='M43 33L36 37L44 40.5Z' fill='${k.GL}' ${ink(2)}/><path d='M32 40L29 45H35Z' fill='${k.GL}' ${ink(1.8)}/>
        <path d='M20 47H44L40.5 55L36.5 50.5L32 56L27.5 50.5L23.5 55Z' fill='${k.GL}' ${ink(2.2)}/>${shine(25, 27, 2.2, 6, 25, 0.4)}`,
    // the Spider Queen: eight legs, a red mark, a tiny gold crown, four lit eyes
    spider: (k) => {
        const L = ['M25 28C16 18 8 15 3 19', 'M23 32C13 27 6 29 2 37', 'M23 37C14 38 8 44 6 55', 'M26 41C20 46 17 52 17 61'];
        return L.map((d) => band(d, 2.6, tint(k.c1, 0.3)) + `<g ${M}>${band(d, 2.6, tint(k.c1, 0.3))}</g>`).join('')
            + `<ellipse cx='32' cy='43' rx='13.5' ry='15.5' fill='url(#g1)' ${ink(3.3)}/><path d='M26.5 35H37.5L32 43L37.5 51H26.5L32 43Z' fill='${k.C2}' ${ink(1.6)}/>
        <circle cx='32' cy='24.5' r='9.5' fill='url(#g1)' ${ink(3.2)}/><circle cx='28' cy='22.6' r='2.5' fill='${k.GL}'/><circle cx='36' cy='22.6' r='2.5' fill='${k.GL}'/><circle cx='29.6' cy='27' r='1.5' fill='${k.GL}'/><circle cx='34.4' cy='27' r='1.5' fill='${k.GL}'/>
        <path d='M29.5 30L30.3 33.5L31.6 30.4M34.5 30L33.7 33.5L32.4 30.4' fill='#fff' stroke='${O}' stroke-width='1'/>
        <path d='M24.5 17L25.5 9.5L29 13L32 7.5L35 13L38.5 9.5L39.5 17Z' fill='url(#y)' ${ink(2)}/>${shine(26, 37, 3, 6, 15, 0.3)}`;
    },
    // a moon locket: a gold frame round a night sky and a crescent, on a chain
    moon: (k) => `<path d='M19 17C19 3 45 3 45 17' fill='none' stroke='${O}' stroke-width='5' stroke-linecap='round'/><path d='M19 17C19 3 45 3 45 17' fill='none' stroke='${k.C2}' stroke-width='2.2' stroke-linecap='round' stroke-dasharray='3.6 1.6'/>
        <circle cx='32' cy='39' r='21' fill='url(#g2)' ${ink(3.6)}/><circle cx='32' cy='39' r='16.5' fill='#1a1236' ${ink(2.4)}/><circle cx='32' cy='39' r='14' fill='url(#lt)' opacity='.45'/>
        <circle cx='31' cy='39' r='12.2' fill='url(#g1)'/><circle cx='36.5' cy='34.5' r='10.6' fill='#1a1236'/>
        <path d='${star(43, 49, 3, 1.2, 4)}' fill='#fff'/><path d='${star(24, 28, 2.4, 1, 4)}' fill='#fff'/><circle cx='45' cy='30' r='1' fill='#fff'/>
        <rect x='28' y='14' width='8' height='6' rx='2' fill='url(#g2)' ${ink(2.2)}/>${shine(21, 27, 5, 1.6, -45, 0.55)}`,
    // a stopped clock: brass case, bells on top, hands stuck at ten past ten
    clock: (k) => {
        let tk = '';
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; tk += `<path d='M${pt(32, 35, 15.2, a)}L${pt(32, 35, 17.4, a)}' stroke='${k.C2}' stroke-width='${i % 3 ? 1.4 : 2.4}' stroke-linecap='round'/>`; }
        return `<circle cx='16' cy='13' r='7' fill='url(#g1)' ${ink(2.8)}/><circle cx='48' cy='13' r='7' fill='url(#g1)' ${ink(2.8)}/><path d='M32 9V3M29.5 5L32 3L34.5 5' fill='none' stroke='${O}' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/>
        <path d='M19 57L14 62M45 57L50 62' stroke='${O}' stroke-width='5' stroke-linecap='round'/><path d='M19 57L14 62M45 57L50 62' stroke='${k.c1}' stroke-width='2.2' stroke-linecap='round'/>
        <circle cx='32' cy='35' r='24' fill='url(#g1)' ${ink(3.6)}/><circle cx='32' cy='35' r='19' fill='#f6ecd2' ${ink(2.6)}/><circle cx='32' cy='35' r='19' fill='url(#lt)' opacity='.35'/>${tk}
        <path d='M32 35L25 28.5' stroke='${O}' stroke-width='3.4' stroke-linecap='round'/><path d='M32 35L40 27.5' stroke='${O}' stroke-width='2.6' stroke-linecap='round'/><circle cx='32' cy='35' r='2.6' fill='${k.C2}' ${ink(1.2)}/>
        <path d='M38 18L35 26L40 31L36 38' fill='none' stroke='${k.GL}' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round' opacity='.8'/>${shine(21, 20, 6, 2, -40, 0.5)}`;
    },
    // the all-seeing eye: an almond, a lit iris and a slit pupil, rays round it
    eye: (k) => `<path d='M32 2V8M15 6.5L18 12M49 6.5L46 12M3 18L8.5 20.5M61 18L55.5 20.5' stroke='${O}' stroke-width='5.4' stroke-linecap='round'/><path d='M32 2V8M15 6.5L18 12M49 6.5L46 12M3 18L8.5 20.5M61 18L55.5 20.5' stroke='${k.GL}' stroke-width='2.4' stroke-linecap='round'/>
        <path d='M2 36C12 18 22 14 32 14S52 18 62 36C52 54 42 58 32 58S12 54 2 36Z' fill='url(#g1)' ${ink(3.6)}/>
        <path d='M6 36C11 34 14 35 18 33M58 36C53 34 50 35 46 33' fill='none' stroke='${k.C2}' stroke-width='1.2' stroke-linecap='round' opacity='.6'/>
        <circle cx='32' cy='36' r='15.5' fill='url(#iris)' ${ink(2.6)}/><ellipse cx='32' cy='36' rx='4.6' ry='11' fill='${O}'/><circle cx='36.5' cy='30.5' r='3.1' fill='#fff'/><circle cx='28' cy='42' r='1.3' fill='#fff' opacity='.8'/>${shine(20, 24, 6, 1.8, -25, 0.5)}`,
    // the Bat King: wings spread, a gold crown, red eyes
    bat: (k) => `<g fill='url(#g1)' ${ink(3)}><path d='M28 29C20 14 8 11 1 16C6 18 6 22 5 27C8 26 10.5 28 11.5 32C14.5 30 17.5 31 18.5 35C22.5 33 25.5 34 28 38Z'/><path d='M28 29C20 14 8 11 1 16C6 18 6 22 5 27C8 26 10.5 28 11.5 32C14.5 30 17.5 31 18.5 35C22.5 33 25.5 34 28 38Z' ${M}/></g>
        <path d='M27 31C20 24 12 20 6 19M27 34C20 31 15 31 12 33' fill='none' stroke='${tint(k.c1, -0.4)}' stroke-width='1.4' stroke-linecap='round'/><path d='M27 31C20 24 12 20 6 19M27 34C20 31 15 31 12 33' fill='none' stroke='${tint(k.c1, -0.4)}' stroke-width='1.4' stroke-linecap='round' ${M}/>
        <ellipse cx='32' cy='39' rx='9' ry='13' fill='url(#g1)' ${ink(3.2)}/><path d='M24.5 22L23 9L31 16ZM39.5 22L41 9L33 16Z' fill='url(#g1)' ${ink(2.6)}/><circle cx='32' cy='25' r='9' fill='url(#g1)' ${ink(3.2)}/>
        <circle cx='28.2' cy='25' r='2.3' fill='${k.GL}'/><circle cx='35.8' cy='25' r='2.3' fill='${k.GL}'/><path d='M29.5 31L30.4 35L31.6 31.4M34.5 31L33.6 35L32.4 31.4' fill='#fff' stroke='${O}' stroke-width='1'/>
        <path d='M24 17L25 9L28.6 12.6L32 6.5L35.4 12.6L39 9L40 17Z' fill='url(#g2)' ${ink(2.2)}/><circle cx='32' cy='13.8' r='1.8' fill='${k.GL}' stroke='${O}' stroke-width='.9'/>${shine(27, 20, 3, 1.6, -30, 0.4)}`,
    // a little ghost: a sheet, a wavy hem, dark eyes, rosy cheeks
    ghost: (k) => `<path d='M9 59V28C9 13 19 3 32 3S55 13 55 28V59L48 52.5L40 59L32 52.5L24 59L16 52.5Z' fill='none' stroke='${k.GL}' stroke-width='8' stroke-linejoin='round' opacity='.35'/>
        <path d='M9 59V28C9 13 19 3 32 3S55 13 55 28V59L48 52.5L40 59L32 52.5L24 59L16 52.5Z' fill='url(#g1)' ${ink(3.6)}/>
        <ellipse cx='23.5' cy='28' rx='4.2' ry='5.8' fill='${O}'/><ellipse cx='40.5' cy='28' rx='4.2' ry='5.8' fill='${O}'/><circle cx='24.8' cy='25.8' r='1.6' fill='#fff'/><circle cx='41.8' cy='25.8' r='1.6' fill='#fff'/>
        <ellipse cx='32' cy='40' rx='4.2' ry='5.2' fill='${O}'/><circle cx='17.5' cy='37.5' r='3.4' fill='${k.GL}' opacity='.55'/><circle cx='46.5' cy='37.5' r='3.4' fill='${k.GL}' opacity='.55'/>${shine(19, 14, 5, 2.4, -35, 0.7)}`,
    // a bone crown: five points tipped with gems, a band
    crown: (k) => `<path d='M5 52L8 21L22 33L32 11L42 33L56 21L59 52Z' fill='url(#g1)' ${ink(3.6)}/><path d='M16 46L13 28M32 46V20M48 46L51 28' fill='none' stroke='${tint(k.c1, -0.25)}' stroke-width='1.6' stroke-linecap='round'/>
        <rect x='5' y='46' width='54' height='11' rx='3' fill='url(#g2)' ${ink(3.2)}/><circle cx='16' cy='51.5' r='2.8' fill='${k.GL}' ${ink(1.4)}/><circle cx='32' cy='51.5' r='2.8' fill='${k.GL}' ${ink(1.4)}/><circle cx='48' cy='51.5' r='2.8' fill='${k.GL}' ${ink(1.4)}/>
        <circle cx='8' cy='19' r='4.4' fill='${k.GL}' ${ink(2.4)}/><circle cx='32' cy='9' r='4.8' fill='${k.GL}' ${ink(2.4)}/><circle cx='56' cy='19' r='4.4' fill='${k.GL}' ${ink(2.4)}/>${shine(19, 36, 5, 2, -50, 0.5)}<circle cx='7' cy='17.8' r='1.3' fill='#fff'/><circle cx='31' cy='7.6' r='1.4' fill='#fff'/><circle cx='55' cy='17.8' r='1.3' fill='#fff'/>`,
    // a heart locket: a gold keyhole lock, a chain
    heart: (k) => `<path d='M23 12C24 1 40 1 41 12' fill='none' stroke='${O}' stroke-width='5' stroke-linecap='round'/><path d='M23 12C24 1 40 1 41 12' fill='none' stroke='${k.C2}' stroke-width='2.2' stroke-linecap='round' stroke-dasharray='3.6 1.6'/>
        <path d='M32 58C14 46 4 36 4 23C4 14 11 8 19 8C25 8 29 11 32 16C35 11 39 8 45 8C53 8 60 14 60 23C60 36 50 46 32 58Z' fill='url(#g1)' ${ink(3.8)}/>
        <path d='M32 51C19 42 11 34 11 24C11 18 15.5 14 20 14C25 14 29 17 32 22C35 17 39 14 44 14C48.5 14 53 18 53 24C53 34 45 42 32 51Z' fill='none' stroke='${k.C2}' stroke-width='2.2' stroke-dasharray='4 2.4'/>
        <circle cx='32' cy='29' r='6.2' fill='url(#g2)' ${ink(2.4)}/><path d='M29.6 31H34.4L35.6 40H28.4Z' fill='url(#g2)' ${ink(2.2)}/><circle cx='32' cy='29' r='2.2' fill='${O}'/>${shine(17, 20, 6, 3.2, -35, 0.55)}`,
    // a dead star: cracked, ringed by a pale orbit
    star: (k) => `<g transform='rotate(-18 32 36)'><path d='M3 36A29 9 0 0 1 61 36' fill='none' stroke='${O}' stroke-width='6.4' stroke-linecap='round'/><path d='M3 36A29 9 0 0 1 61 36' fill='none' stroke='${k.C2}' stroke-width='3'/></g>
        <path d='${star(32, 34, 28, 12.5, 5)}' fill='url(#g1)' ${ink(3.8)}/><path d='M32 8L29 22L35 30L28 41L33 49' fill='none' stroke='${k.C2}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/>
        <g transform='rotate(-18 32 36)'><path d='M3 36A29 9 0 0 0 61 36' fill='none' stroke='${O}' stroke-width='6.4' stroke-linecap='round'/><path d='M3 36A29 9 0 0 0 61 36' fill='none' stroke='${k.C2}' stroke-width='3'/></g>
        ${shine(25, 24, 4, 1.8, -50, 0.6)}${sparkle(55, 10, 5, k.GL)}${sparkle(8, 56, 3.6, k.GL)}`,
};
// an item's picture (by its shape): its colours, a soft glow behind it; an unknown shape is a plain skull
export function palSvg(a) {
    const k = { c1: a.c1, c2: a.c2, GL: hex(a.glow || a.c1), C1: hex(a.c1), C2: hex(a.c2) };
    const draw = ITEM[a.shape] || ITEM.skull;
    const defs = grad('g1', [tint(a.c1, 0.4), hex(a.c1), tint(a.c1, -0.3)]) + grad('g2', [tint(a.c2, 0.3), hex(a.c2), tint(a.c2, -0.28)])
        + radial('halo', [k.GL + 'aa', k.GL + '00'], 0.5, 0.5, 0.5) + radial('lt', [tint(a.glow || a.c1, 0.8), k.GL + 'dd', tint(a.glow || a.c1, -0.45)], 0.5, 0.5, 0.65)
        + radial('fl', ['#ffffff', tint(a.glow || a.c1, 0.5), k.GL, tint(a.glow || a.c1, -0.25)], 0.5, 0.75, 0.7)
        + radial('sp', [tint(a.c1, 0.85), tint(a.c1, 0.2), hex(a.c1), tint(a.c1, -0.4)], 0.38, 0.32, 0.8)
        + radial('iris', [k.GL, hex(a.c2), tint(a.c2, -0.55)], 0.5, 0.5, 0.55) + GOLD;
    return uri(svg(`<circle cx='32' cy='32' r='31' fill='url(#halo)'/>${draw(k)}`, defs));
}
// (the Eggs are gone from this game: a plain candle stands in for a caller that still asks for one)
export function jawSvg() { return palSvg({ shape: 'candle', c1: 0xf4ead0, c2: 0x6a4a2a, glow: 0xffb43a }); }

// =====================================================================================
// The HUD's icons
// =====================================================================================
// the Lucky Wheel: plum, cream, blood and gold, a studded rim, a red pennant pointing at the prize
function wheel() {
    const C = ['#8a5ad8', '#fff0c8', '#d8282e', '#ffd23a', '#8a5ad8', '#fff0c8', '#d8282e', '#ffd23a'];
    let p = '', s = '', b = '';
    for (let i = 0; i < 8; i++) {
        const a0 = i / 8 * Math.PI * 2 - Math.PI / 2, a1 = a0 + Math.PI / 4;
        p += `<path d='M32 35L${pt(32, 35, 21, a0)}A21 21 0 0 1 ${pt(32, 35, 21, a1)}Z' fill='${C[i]}'/>`;
        s += `M32 35L${pt(32, 35, 21, a0)}`;
    }
    for (let i = 0; i < 12; i++) b += `<circle cx='${f(32 + 24.6 * Math.cos(i * Math.PI / 6))}' cy='${f(35 + 24.6 * Math.sin(i * Math.PI / 6))}' r='1.9' fill='${i % 2 ? '#fff' : '#ffe24a'}'/>`;
    return svg(`<circle cx='32' cy='35' r='27.5' fill='url(#r)' stroke='${O}' stroke-width='3.5'/>${b}<circle cx='32' cy='35' r='21' fill='${O}'/>${p}
        <path d='${s}' fill='none' stroke='${O}' stroke-width='1.6'/><circle cx='32' cy='35' r='21' fill='none' stroke='${O}' stroke-width='2.5'/>
        ${shine(24, 26, 10, 4.5, -30, 0.4)}<circle cx='32' cy='35' r='6' fill='url(#y)' stroke='${O}' stroke-width='3'/>
        <path d='M23.5 1.5L40.5 1.5L40.5 8L32 17L23.5 8Z' fill='url(#g)' stroke='${O}' stroke-width='3' stroke-linejoin='round'/>${shine(28, 5, 2.6, 1.4)}`,
    grad('r', ['#b48aff', '#3a1a6a']) + GOLD + grad('g', ['#ff7a8a', '#c8102e']));
}
const ICONS = {
    spin: wheel(),
    // rebirth: two gold arrows chasing each other round a gold star, on a violet orb
    rebirth: svg(`<circle cx='32' cy='32' r='27' fill='url(#b)' stroke='${O}' stroke-width='4'/>
        ${band('M16 32A16 16 0 0 1 40 18M48 32A16 16 0 0 1 24 46', 5.5, '#ffd23a')}<path d='M17.6 30A14.5 14.5 0 0 1 34 17.6M46.4 34A14.5 14.5 0 0 1 30 46.4' fill='none' stroke='#fff6c0' stroke-width='1.6' stroke-linecap='round'/>
        <path d='M34.7 24.3L48.7 23.1L42.7 10.5ZM29.3 39.7L15.3 40.9L21.3 53.5Z' fill='#ffc21e' stroke='${O}' stroke-width='3' stroke-linejoin='round'/>
        <path d='${star(32, 32, 9, 4)}' fill='url(#y)' stroke='${O}' stroke-width='2.5' stroke-linejoin='round'/>
        ${shine(21, 15, 9, 4, -30, 0.4)}`, grad('b', ['#e0b8ff', '#9a4ae0', '#3a1478']) + GOLD),
    // a present (the daily rewards, FREE!): plum with a gold ribbon and bow
    gift: svg(`<rect x='8' y='27' width='48' height='31' rx='4' fill='url(#b)' ${ink(3.5)}/><rect x='5' y='19' width='54' height='11' rx='3.5' fill='url(#l)' ${ink(3.5)}/>
        <rect x='28' y='19' width='8' height='39' fill='url(#y)' stroke='${O}' stroke-width='2.5'/>
        <path d='M32 19C24 5 11 8 15.5 15.5C18.5 19.5 27 19.5 32 19ZM32 19C40 5 53 8 48.5 15.5C45.5 19.5 37 19.5 32 19Z' fill='url(#y)' ${ink(3)}/>
        ${shine(15, 22.5, 5, 1.6)}<rect x='11.5' y='33' width='2.6' height='18' rx='1.3' fill='#fff' opacity='.3'/>${sparkle(57, 8, 4.5, '#fffbe0')}`, grad('b', ['#a47ae8', '#4a1ea0']) + grad('l', ['#c0a0ff', '#6a30c8']) + GOLD),
    // the playtime gifts: a present with a clock on its corner
    giftclock: svg(`<g transform='translate(-3 -2) scale(.9)'><rect x='8' y='27' width='48' height='31' rx='4' fill='url(#b)' ${ink(3.8)}/><rect x='5' y='19' width='54' height='11' rx='3.5' fill='url(#l)' ${ink(3.8)}/>
        <rect x='28' y='19' width='8' height='39' fill='url(#y)' stroke='${O}' stroke-width='2.6'/>
        <path d='M32 19C24 5 11 8 15.5 15.5C18.5 19.5 27 19.5 32 19ZM32 19C40 5 53 8 48.5 15.5C45.5 19.5 37 19.5 32 19Z' fill='url(#y)' ${ink(3.2)}/>${shine(15, 22.5, 5, 1.6)}</g>
        <circle cx='47' cy='47' r='14' fill='url(#c)' ${ink(3.5)}/><circle cx='47' cy='47' r='10' fill='#fff8e4' stroke='${O}' stroke-width='1.5'/><path d='M47 40V47L52 50' fill='none' stroke='${O}' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/>`,
    grad('b', ['#a47ae8', '#4a1ea0']) + grad('l', ['#c0a0ff', '#6a30c8']) + GOLD + grad('c', ['#ffe48a', '#e8a010'])),
    // the worlds: a haunted manor in a round window of night: a moon, a tower, lit windows
    world: svg(`<circle cx='32' cy='32' r='27' fill='url(#s)'/><g clip-path='url(#cw)'>
        <circle cx='46' cy='17' r='8' fill='#fff4c8'/><circle cx='49' cy='14.5' r='7' fill='url(#s)' opacity='.55'/><path d='${star(14, 14, 3, 1.2, 4)}' fill='#fff'/><path d='${star(28, 9, 2.4, 1, 4)}' fill='#fff'/><path d='${star(56, 32, 2, .8, 4)}' fill='#fff'/>
        <path d='M4 60V40L20 25L36 40V60Z' fill='#1a1030' stroke='${O}' stroke-width='2'/><rect x='33' y='28' width='13' height='34' fill='#221640' stroke='${O}' stroke-width='2'/><path d='M31 30L39.5 12L48 30Z' fill='#2e1d54' stroke='${O}' stroke-width='2' stroke-linejoin='round'/>
        <rect x='10' y='42' width='5' height='7' rx='1.4' fill='#ffd25a'/><rect x='24' y='42' width='5' height='7' rx='1.4' fill='#ffd25a'/><rect x='37' y='36' width='5' height='7' rx='1.4' fill='#ffd25a'/><rect x='17' y='30' width='5' height='5' rx='2.5' fill='#ff8a3a'/><rect x='17' y='50' width='6' height='10' rx='3' fill='#0e0818'/>
        <rect x='0' y='56' width='64' height='8' fill='#0e0818'/><path d='M3 56V50M9 56V50M54 56V49M60 56V49' stroke='#0e0818' stroke-width='2.4'/></g>
        <circle cx='32' cy='32' r='27' fill='none' stroke='${O}' stroke-width='4'/>${shine(18, 17, 6, 2.6, -35, 0.4)}`,
    grad('s', ['#7a4ac0', '#2a1458', '#150a30']) + GOLD + `<clipPath id='cw'><circle cx='32' cy='32' r='25.5'/></clipPath>`),
    // quests: a rolled parchment, lines of writing, a blood-red wax seal
    quest: svg(`<path d='M14 13H50V53H14Z' fill='url(#p)' stroke='${O}' stroke-width='3'/><rect x='9' y='5' width='46' height='11' rx='5.5' fill='url(#w)' ${ink(3.2)}/><rect x='9' y='49' width='46' height='11' rx='5.5' fill='url(#w)' ${ink(3.2)}/>
        <path d='M20 24H44M20 31H40M20 38H34' stroke='#6a4a3a' stroke-width='3' stroke-linecap='round'/><circle cx='11' cy='10.5' r='2.4' fill='#f6e8c8' stroke='${O}' stroke-width='1.6'/><circle cx='53' cy='54.5' r='2.4' fill='#f6e8c8' stroke='${O}' stroke-width='1.6'/>
        <circle cx='46' cy='45' r='10' fill='url(#r)' ${ink(3)}/><path d='${star(46, 45.5, 5.4, 2.4)}' fill='#ffd8a8' stroke='${O}' stroke-width='1.2' stroke-linejoin='round'/>${shine(20, 9.5, 8, 1.4, 0, 0.4)}`,
    grad('p', ['#fff4d8', '#e4cfa0']) + grad('w', ['#d8a46a', '#8a5a30']) + grad('r', ['#ff6a5a', '#9a1420'])),
    // settings: an iron gear with a gold hub
    gear: svg(`<g fill='url(#m)' stroke='${O}' stroke-width='3.5' stroke-linejoin='round'>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x='26' y='3' width='12' height='16' rx='3' transform='rotate(${a} 32 32)'/>`).join('')}<circle cx='32' cy='32' r='19'/></g>
        <circle cx='32' cy='32' r='10.5' fill='url(#y)' stroke='${O}' stroke-width='3'/><circle cx='32' cy='32' r='4.2' fill='${O}'/>
        ${shine(23, 20, 7, 3.2, -35, 0.45)}${shine(28.5, 27.5, 2.6, 1.3, -35, 0.7)}`, grad('m', ['#e8e0f4', '#a098b8', '#4a4268']) + GOLD),
    // the shop: a velvet sack with a gold drawstring and a coin on it
    shop: svg(`<path d='M21 12C26 17 38 17 43 12L48 20C58 31 60 44 55 52C51 59 42 61 32 61S13 59 9 52C4 44 6 31 16 20Z' fill='url(#v)' ${ink(3.6)}/>
        <path d='M20 17C26 22 38 22 44 17' fill='none' stroke='${O}' stroke-width='6' stroke-linecap='round'/><path d='M20 17C26 22 38 22 44 17' fill='none' stroke='#ffd23a' stroke-width='3' stroke-linecap='round'/>
        <path d='M32 20L24 8C21 4 14 6 17 12ZM32 20L40 8C43 4 50 6 47 12Z' fill='url(#y)' ${ink(2.8)}/><circle cx='32' cy='20' r='3.6' fill='url(#y)' ${ink(2.4)}/>
        <circle cx='32' cy='42' r='12' fill='url(#y)' ${ink(3)}/><circle cx='32' cy='42' r='8.4' fill='none' stroke='#c8780a' stroke-width='1.6'/><path d='${star(32, 42.5, 6, 2.6)}' fill='#fff6c0' stroke='#c8780a' stroke-width='1.2' stroke-linejoin='round'/>
        ${shine(17, 38, 2.4, 8, 18, 0.35)}${sparkle(55, 9, 4.5, '#fffbe0')}`, grad('v', ['#b48aff', '#6a2ec8', '#2e0e6a']) + GOLD),
    // upgrades: a bottle of violet elixir, bubbles and sparks
    work: svg(`<path d='M25.5 21V9H38.5V21L52 50C54.5 55.5 51 60 45.5 60H18.5C13 60 9.5 55.5 12 50Z' fill='url(#g)' ${ink(3.5)}/>
        <path d='M16.6 40H47.4L52 50C54.5 55.5 51 60 45.5 60H18.5C13 60 9.5 55.5 12 50Z' fill='url(#l)' stroke='${O}' stroke-width='2.2'/>
        <path d='M16.6 40Q24 43 32 40T47.4 40' fill='none' stroke='#f0d0ff' stroke-width='2' stroke-linecap='round'/>
        ${[[24, 50, 2.6], [36, 47, 2], [41, 54, 1.6], [30, 33, 2], [34, 25, 1.5]].map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}' fill='#f8e8ff' stroke='${O}' stroke-width='1.1'/>`).join('')}
        <rect x='22' y='4' width='20' height='6.5' rx='2.5' fill='url(#c)' ${ink(3)}/>${shine(19, 47, 1.8, 5, 25, 0.5)}${sparkle(51, 16, 5, '#f0d0ff')}${sparkle(57, 27, 3.2, '#ffe24a')}`,
    grad('g', ['#ffffff', '#e0e4f4']) + grad('l', ['#e0a8ff', '#a83ae8', '#4a1470']) + grad('c', ['#ffe48a', '#c8841a'])),
    // a Gem: a blue jewel
    gem: svg(`<path d='M14 10L50 10L61 26L32 58L3 26Z' fill='url(#g)' stroke='${O}' stroke-width='4' stroke-linejoin='round'/>
        <path d='M3 26L61 26M14 10L22 26L32 58L42 26L50 10M22 26L32 10L42 26' fill='none' stroke='#fff' stroke-opacity='.55' stroke-width='2'/>
        <path d='M14 10L22 26L3 26Z' fill='#fff' opacity='.35'/>${shine(20, 16, 5, 2.5, -20, 0.7)}${sparkle(53, 50, 5.5)}`, grad('g', ['#e8ffff', '#5ad8ff', '#1a6ae8'])),
    // a keycap (the floor's keys): violet, a +1 on it
    keycap: svg(`<path d='M8 18C8 12 12 9 18 9L46 9C52 9 56 12 56 18L58 51C58 56.5 54.5 59.5 49 59.5L15 59.5C9.5 59.5 6 56.5 6 51Z' fill='url(#k)' stroke='${O}' stroke-width='4' stroke-linejoin='round'/>
        <path d='M15.5 12.5L48.5 12.5C51.5 12.5 53 14.5 53 17.5L51.5 40C51.3 43 49.5 45 46.5 45L17.5 45C14.5 45 12.7 43 12.5 40L11 17.5C11 14.5 12.5 12.5 15.5 12.5Z' fill='url(#t)' stroke='${O}' stroke-width='2.5' stroke-linejoin='round'/>
        <path d='M18.5 29H29.5M24 23.5V34.5M35 25.5L39.5 22.5V35M35.5 35H43.5' fill='none' stroke='#2a1450' stroke-width='3.8' stroke-linecap='round' stroke-linejoin='round'/>
        ${shine(19, 16.5, 5, 1.6)}`, grad('k', ['#a47ae8', '#4a2a8a']) + grad('t', ['#faf6ff', '#d8c8f0'])),
    // Wins: a gold trophy with handles, a star on it, on a plum base
    trophy: svg(`<path d='M14 14H6C6 26 11 31 18 32M50 14H58C58 26 53 31 46 32' fill='none' stroke='${O}' stroke-width='8' stroke-linecap='round'/>
        <path d='M14 14H6C6 26 11 31 18 32M50 14H58C58 26 53 31 46 32' fill='none' stroke='#ffc21e' stroke-width='4' stroke-linecap='round'/>
        <path d='M13 8H51V22C51 34 42 42 32 42C22 42 13 34 13 22Z' fill='url(#y)' ${ink(3.5)}/><path d='M27 41H37L39 50H25Z' fill='#ffb21e' ${ink(3)}/>
        <rect x='16' y='49' width='32' height='10' rx='2.5' fill='url(#b)' ${ink(3)}/><path d='${star(32, 23, 8, 3.6)}' fill='#fff6c0' stroke='${O}' stroke-width='2' stroke-linejoin='round'/>
        ${shine(19.5, 16, 2.6, 6, 0, 0.6)}${sparkle(56, 7, 4.5, '#fffbe0')}`, GOLD + grad('b', ['#b48aff', '#4a2a8a'])),
    // Upgrade: a fat green arrow pointing up
    up: svg(`<path d='M32 4L59 31L44 31L44 59L20 59L20 31L5 31Z' fill='url(#g)' ${ink(4)}/><path d='M32 11L49 27.5' stroke='#fff' stroke-opacity='.6' stroke-width='3' stroke-linecap='round'/>
        ${shine(25.5, 42, 2.4, 9, 0, 0.4)}${sparkle(55, 50, 4.5, '#fffbe0')}`, grad('g', ['#c8ff9a', '#3ad84a', '#168a2a'])),
    // Inventory: a leather satchel, a gold buckle, a violet glow spilling from it
    bag: svg(`<circle cx='32' cy='36' r='26' fill='#b48aff' opacity='.22'/>
        <path d='M19 25C19 5 45 5 45 25' fill='none' stroke='${O}' stroke-width='7' stroke-linecap='round'/><path d='M19 25C19 5 45 5 45 25' fill='none' stroke='#8a5a30' stroke-width='3.4' stroke-linecap='round'/>
        <path d='M10 31C10 25 14 22 20 22H44C50 22 54 25 54 31L57 54C57 58 54 60.5 50 60.5H14C10 60.5 7 58 7 54Z' fill='url(#g)' ${ink(3.6)}/>
        <path d='M10 31C10 25 14 22 20 22H44C50 22 54 25 54 31C54 41 46 47 32 47C18 47 10 41 10 31Z' fill='url(#f)' ${ink(3.2)}/><path d='M16 28C22 32 42 32 48 28' fill='none' stroke='#6a3a1e' stroke-width='1.6' stroke-dasharray='3 2.4' opacity='.8'/>
        <rect x='27' y='40' width='10' height='12' rx='2.5' fill='url(#y)' ${ink(2.6)}/><circle cx='32' cy='46' r='2' fill='${O}'/>${shine(17, 30, 4.4, 1.6, -15, 0.4)}${sparkle(52, 12, 4.4, '#e8d0ff')}`,
    grad('g', ['#b87a48', '#6a3a1e']) + grad('f', ['#d8985a', '#8a4e26']) + GOLD),
    // Teleport: a haunted arched door in stone, a violet portal swirling in it, a candle flame over it
    portal: svg(`<path d='M6 61V30C6 14 18 3 32 3C46 3 58 14 58 30V61Z' fill='url(#a)' ${ink(3.6)}/><path d='M6 26H14M50 26H58M6 42H12M52 42H58M6 54H14M50 54H58' stroke='${O}' stroke-width='1.8' opacity='.7'/>
        <path d='M16 61V32C16 22 23 14 32 14C41 14 48 22 48 32V61Z' fill='url(#p)' stroke='${O}' stroke-width='2.8'/>
        <path d='M29.5 41A2.5 2.5 0 0 1 34.5 41A5.5 5.5 0 0 1 23.5 41A8.5 8.5 0 0 1 40.5 41A11 11 0 0 1 20 41' fill='none' stroke='#f4e4ff' stroke-width='2.8' stroke-linecap='round'/>
        <path d='M32 3C34 6 35.5 7.5 35.5 9.5C35.5 11.5 34 12.5 32 12.5C30 12.5 28.5 11.5 28.5 9.5C28.5 7.5 30 6 32 3Z' fill='#ffd25a' stroke='${O}' stroke-width='1.6'/>
        ${shine(11, 22, 2.2, 6, 10, 0.4)}${sparkle(55, 9, 4.5, '#fffbe0')}`,
    grad('a', ['#cfc4e0', '#8a7ea8', '#4a4068']) + `<radialGradient id='p' cy='.62'><stop offset='0' stop-color='#f4e4ff'/><stop offset='.5' stop-color='#b46aff'/><stop offset='1' stop-color='#2a1470'/></radialGradient>` + GOLD),
    // Sound: a gold speaker sending out waves; mute: the same with a red cross
    sound: svg(`<path d='M7 23H19L34 9V55L19 41H7Z' fill='url(#s)' ${ink(4)}/>
        <path d='M42 22C46.5 26.5 46.5 37.5 42 42M49 15C57 22 57 42 49 49' fill='none' stroke='${O}' stroke-width='8' stroke-linecap='round'/>
        <path d='M42 22C46.5 26.5 46.5 37.5 42 42M49 15C57 22 57 42 49 49' fill='none' stroke='#fff' stroke-width='4' stroke-linecap='round'/>${shine(14, 27, 3.5, 1.5)}`,
    grad('s', ['#fff4d8', '#ffc858', '#c8781a'])),
    mute: svg(`<path d='M7 23H19L34 9V55L19 41H7Z' fill='url(#s)' ${ink(4)}/>
        <path d='M41 23L58 41M58 23L41 41' stroke='${O}' stroke-width='9' stroke-linecap='round'/><path d='M41 23L58 41M58 23L41 41' stroke='#ff3a5a' stroke-width='5' stroke-linecap='round'/>${shine(14, 27, 3.5, 1.5)}`,
    grad('s', ['#e8dcc8', '#b8a888', '#6a5c48'])),
    // Music: two beamed notes; music off: the same with a red slash
    music: svg(`<path d='M24 14L52 8V44' fill='none' stroke='${O}' stroke-width='11' stroke-linecap='round' stroke-linejoin='round'/><path d='M24 14L52 8V44M24 26L52 20' fill='none' stroke='#ffd23a' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/><path d='M24 14V48' stroke='${O}' stroke-width='11' stroke-linecap='round'/><path d='M24 14V48' stroke='#ffd23a' stroke-width='5' stroke-linecap='round'/>
        <ellipse cx='17' cy='49' rx='9.5' ry='7.5' fill='url(#y)' ${ink(3.4)}/><ellipse cx='45' cy='45' rx='9.5' ry='7.5' fill='url(#y)' ${ink(3.4)}/>${shine(14, 46.5, 3.4, 1.8, -20, 0.6)}${shine(42, 42.5, 3.4, 1.8, -20, 0.6)}`, GOLD),
    musicoff: svg(`<path d='M24 14L52 8V44' fill='none' stroke='${O}' stroke-width='11' stroke-linecap='round' stroke-linejoin='round'/><path d='M24 14L52 8V44M24 26L52 20' fill='none' stroke='#b8a888' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/><path d='M24 14V48' stroke='${O}' stroke-width='11' stroke-linecap='round'/><path d='M24 14V48' stroke='#b8a888' stroke-width='5' stroke-linecap='round'/>
        <ellipse cx='17' cy='49' rx='9.5' ry='7.5' fill='url(#g)' ${ink(3.4)}/><ellipse cx='45' cy='45' rx='9.5' ry='7.5' fill='url(#g)' ${ink(3.4)}/>
        <path d='M8 8L58 58' stroke='${O}' stroke-width='10' stroke-linecap='round'/><path d='M8 8L58 58' stroke='#ff3a5a' stroke-width='5.4' stroke-linecap='round'/>`, grad('g', ['#e8dcc8', '#8a7a62'])),
    // Treadmill: an iron treadmill, a dark belt with violet marks, its handle up behind
    tread: svg(`<path d='M45 8L53 8L51 40' fill='none' stroke='${O}' stroke-width='8' stroke-linecap='round' stroke-linejoin='round'/><path d='M45 8L53 8L51 40' fill='none' stroke='#c8c0d8' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/>
        <rect x='3' y='38' width='58' height='19' rx='9.5' fill='url(#m)' ${ink(4)}/><rect x='9' y='43' width='46' height='9' rx='4.5' fill='#221a30'/>
        <path d='M15 47.5H23M29 47.5H37M43 47.5H49' stroke='#b48aff' stroke-width='2.8' stroke-linecap='round'/>
        <path d='M10 24C10 21 12 19 15 19L41 19C44 19 46 21 46 24L46 33C46 35 45 36 43 36L13 36C11 36 10 35 10 33Z' fill='url(#k)' ${ink(3)}/><path d='M19 27.5H23.5M21.2 25.2V29.8M29 25.5L31.5 24V31' fill='none' stroke='#2a1450' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/>`,
    grad('m', ['#e8e0f4', '#a098b8', '#4a4268']) + grad('k', ['#faf6ff', '#d8c8f0'])),
    // (hidden in this game: kept because main.js still binds the race button) an alarm bell
    race: svg(`<path d='M16 45C16 27 22 16 32 16C42 16 48 27 48 45Z' fill='url(#r)' ${ink(3.5)}/><rect x='10' y='44' width='44' height='8' rx='2.5' fill='url(#m)' ${ink(3)}/><rect x='13' y='51' width='38' height='9' rx='2' fill='#ffc21a' ${ink(3)}/>`,
    grad('r', ['#ffb0a0', '#ff3a2a', '#a80c12']) + grad('m', ['#f0f4f8', '#8a96a8'])),
    // Codes: a golden ticket
    code: svg(`<path d='M5 17H59V27A5 5 0 0 0 59 37V47H5V37A5 5 0 0 0 5 27Z' fill='url(#t)' ${ink(3.5)}/><path d='M43 20V44' stroke='${O}' stroke-width='2.2' stroke-dasharray='3 3'/>
        <path d='M13 28H34M13 36H27' stroke='#8a4a1a' stroke-width='3.2' stroke-linecap='round'/><path d='${star(51, 32, 4.5, 2)}' fill='#d8282e' stroke='${O}' stroke-width='1.4'/>${shine(13, 21, 5, 1.5)}`,
    grad('t', ['#fff0a0', '#ffb21e'])),
    // a revive: a red heart
    heart: svg(`<path d='M32 57C14 44 5 34 5 21C5 12 12 6 20 6C26 6 30 9 32 14C34 9 38 6 44 6C52 6 59 12 59 21C59 34 50 44 32 57Z' fill='url(#r)' ${ink(4)}/>
        ${shine(18, 17, 6.5, 3.5, -30, 0.6)}`, grad('r', ['#ff9aaa', '#e8183c', '#a00c22'])),
    // x2 Speed: a fat gold lightning bolt
    bolt: svg(`<path d='M39 3L11 37H29L22 61L53 24H35Z' fill='url(#y)' ${ink(4)}/><path d='M35 9L19 31' stroke='#fff' stroke-opacity='.6' stroke-width='2.6' stroke-linecap='round'/>${sparkle(54, 49, 5, '#fffbe0')}${sparkle(9, 13, 3.6, '#fffbe0')}`, GOLD),
    // STATS: three bars rising, a gold star over the tallest
    stats: svg(`<rect x='5' y='54' width='54' height='6' rx='3' fill='#6a4a8a' ${ink(2.6)}/><rect x='9' y='34' width='12' height='21' rx='2.5' fill='url(#a)' ${ink(3)}/><rect x='26' y='24' width='12' height='31' rx='2.5' fill='url(#b)' ${ink(3)}/><rect x='43' y='14' width='12' height='41' rx='2.5' fill='url(#c)' ${ink(3)}/>
        <path d='${star(49, 7, 6, 2.6)}' fill='url(#y)' stroke='${O}' stroke-width='2' stroke-linejoin='round'/>${shine(13, 38, 1.4, 4)}${shine(30, 28, 1.4, 5)}${shine(47, 17, 1.4, 6)}`,
    grad('a', ['#ffb0a0', '#e8402e']) + grad('b', ['#ffe08a', '#f0a010']) + grad('c', ['#d8b8ff', '#8a4ae0']) + GOLD),
    // the Streak: a flame
    flame: svg(`<path d='M33 3C34 13 46 19 46 36C46 48 40 60 32 60C23 60 17 52 17 42C17 34 21 29 25 25C25 31 28 33 30 32C28 24 29 12 33 3Z' fill='url(#o)' ${ink(3.6)}/>
        <path d='M32 28C33 35 40 39 40 47C40 54 36 58 32 58C27 58 24 54 24 49C24 44 27 41 29 38C30 41 31 42 32 41C31 36 31 32 32 28Z' fill='url(#i)'/>${shine(25, 40, 1.6, 5, 15, 0.5)}`,
    grad('o', ['#ffd23a', '#ff7a1a', '#d8282e']) + grad('i', ['#fff8c8', '#ffd23a'])),
    // the Friend Bonus: a little ghost with a green plus
    friends: svg(`<path d='M6 56V26C6 13 15 5 26 5S46 13 46 26V56L40 51L33 56L26 51L19 56L12 51Z' fill='url(#g)' ${ink(3.4)}/>
        <ellipse cx='19' cy='26' rx='3.4' ry='4.8' fill='${O}'/><ellipse cx='33' cy='26' rx='3.4' ry='4.8' fill='${O}'/><ellipse cx='26' cy='37' rx='3.4' ry='4.2' fill='${O}'/><circle cx='20' cy='24' r='1.2' fill='#fff'/><circle cx='34' cy='24' r='1.2' fill='#fff'/>
        <circle cx='49' cy='47' r='13' fill='url(#n)' ${ink(3.2)}/><path d='M49 40V54M42 47H56' stroke='#fff' stroke-width='4.4' stroke-linecap='round'/>${shine(15, 12, 4, 1.8, -35, 0.7)}`,
    grad('g', ['#ffffff', '#c8d4f0']) + grad('n', ['#9aff8a', '#18a83a'])),
    // a skull (the death card, panels)
    skull: svg(`<path d='M32 4C17 4 8 13 8 25C8 32 11 37 16 40V51C16 53 17.5 55 20 55H44C46.5 55 48 53 48 51V40C53 37 56 32 56 25C56 13 47 4 32 4Z' fill='url(#g)' ${ink(3.8)}/>
        <ellipse cx='22' cy='27' rx='7' ry='8' fill='${O}'/><ellipse cx='42' cy='27' rx='7' ry='8' fill='${O}'/><circle cx='22.6' cy='28.6' r='3' fill='#ff4a5a'/><circle cx='42.6' cy='28.6' r='3' fill='#ff4a5a'/>
        <path d='M32 35L28 42H36Z' fill='${O}'/><path d='M23 47H41M27.5 47V55M32 47V55M36.5 47V55' stroke='${O}' stroke-width='2.4' stroke-linecap='round'/>${shine(19, 13, 6, 2.6, -35, 0.6)}`,
    grad('g', ['#ffffff', '#e8dcc8', '#a89c88'])),
};
// one icon by name (the contact sheets in the tests)
export const iconSvg = (k) => uri(ICONS[k] || ICONS.skull);
export const ICON_NAMES = Object.keys(ICONS);
export function installIcons() {
    const st = document.createElement('style');
    st.textContent = Object.entries(ICONS).map(([k, s]) => `.ic-${k}{background-image:url("${uri(s)}")}`).join('\n');
    document.head.appendChild(st);
}
