// Fright Keys: the game's data and formulas, shared by the client and the server.
// The loop: every step is +1 Speed and +1 XP, times all your boosts (your daily Streak among them: x1.1 on day 1, more every day you
// come back in a row). XP fills your Level, and your Level is how fast you can walk. Run the Nightmare Run, a giant haunted keyboard
// course of dark halls cut into stages by X-braced timber doors, every stage's keys a colourway of its own: Clackjaw (a hunched
// creature with a jaw full of keycap teeth) bursts out after you, a red laser sweeps, giant Grinballs roll at you (down a hill, then
// across a narrow bridge over the lava), wall mazes turn you, a Vanishing Bridge comes and goes over the lava, the Maw (a giant
// mouth) chomps shut, a wall of lava runs you down, the Cable Spider crawls round its room, spiked ceilings slam, the lava floods, and
// stepping keys hop the gaps (sized for the stage's Recommended Level: too slow and you fall short). Get knocked out and Boxity's
// death screen counts down; then revive to the stage you were in (FREE every 3 minutes, a short ad, or Gems) or go back to the
// Foyer. Every door you pass pays Wins; Wins buy upgrades, trails and items in Mortis's Items Shop (it restocks every 5 minutes: the
// items you carry add their Items Boost to every step), and the Wins you've earned all told open the faster treadmills (X2 SPEED,
// X3 SPEED ...) in the Foyer. Rebirth at Level 10 (then 15, 20 ...) for a permanent multiplier; clearing the last stage of a world
// opens the next. Everything is bought with Wins or Gems, all earned in the game. There are no in-app purchases.
export const lookup = (o) => Object.assign(Object.create(null), o);

export const CFG = {
    // (this game has no Team Battle and no race: their old code paths stay off)
    battle: 0, race: 0,
    // Mortis's Items Shop: a new stock every so many seconds, this many offers in it
    stockSecs: 300, stockN: 6,
    maxPlayers: 16,
    // moving: base walk speed (Level 1), gravity, the fastest fall, a jump's power; the fastest your Level ever makes you walk
    walk: 16, vMax: 93, lvV: 1.75, grav: 110, fallMax: 210, airDash: 46, hopV: 22, power: 58,
    // steps the server counts: this many a second, a couple of seconds' worth saved for a hiccup in the network
    stepRate: 14, stepBurst: 26,
    // on the ground a step is a stride (longer the faster you go, so a step takes at least 1/4 s: about 4 steps a second, the
    // pace the Level curve is made for)
    stride: 4.2, strideHz: 4,
    // a treadmill: steps a second by itself, and sprinting (holding DASH)
    treadRate: 3, treadSprint: 5.5,
    // a stage's gate pays again after this long
    padCool: 30,
    // (unused: kept for callers that still read them)
    megaEvery: 20, megaK: 20,
    // DASH: how much faster, how long, how long before the next
    dashK: 1.65, dashSecs: 0.6, dashCool: 2.4,
    // (unused)
    shadeDelay: 1.3, shadeDelayEarly: 2.6, shadeBack: 14, reviveSecs: 4,
    // knocked out: one FREE revive (back to the stage you were in) every so many seconds, else a rewarded ad or Gems; the offer stays
    // open this long while Boxity's death screen is up (the player picks: nothing respawns them by itself)
    reviveFreeSecs: 180, reviveGems: 5, reviveOffer: 120,
    // a rewarded ad's x2 Speed: this many minutes
    adX2Mins: 10,
    // the server keeps this many bots about when it's quiet (one leaves per player who joins)
    bots: 3,
    boostP2Gems: 25, boostP2Mins: 15, boostW2Gems: 40, boostW2Mins: 10,
    spinMins: 7, spinMax: 3,
    // Slime Rush: places, how long the queue stays open, how long the start line waits
    matchSpots: 6, matchQueue: 9, matchFull: 3, matchReady: 6,
    // SKIP: the stage you're in, for Gems (you land just inside the next door; the skipped door pays nothing)
    skipGems: 8,
    // the squad boost (the Friend Bonus): every other real player in your server adds this much Speed a step, up to sqMax
    sqEach: 0.1, sqMax: 0.5,
    // the Team Battle: a round's length, the break between rounds (the results are up, nobody scores), the MVP's extra Gems
    battleSecs: 300, battleBreak: 12, mvpGems: 2,
};

// ----- the Team Battle: the two labs. Everyone in a server is in one (bots too: they fill the smaller lab) -----
export const LABS = [
    { id: 'red', name: 'RED LAB', short: 'RED', col: 0xff4a5a, css: '#ff4a5a', dark: '#b81e2e' },
    { id: 'blue', name: 'BLUE LAB', short: 'BLUE', col: 0x3a9cff, css: '#3a9cff', dark: '#1a5ab8' },
];
// the points a door scores for your lab: its stage number, counted across the sectors (Stage 4 of the Green Lab is 4 points, Stage 1
// of the Frost Lab 16)
export const labPoints = (w, k) => Math.max(1, ((w | 0) * WALLS_N) + (k | 0) + 1);
// what a round pays (Wins grow with the furthest stage you've passed, like a race's prize): the winning lab's players a lot more than
// the losers', nothing much for one who never scored. A draw pays both labs as winners
export function battlePrize(won, pts, p) {
    const best = padWins(p.world || 0, Math.min(WALLS_N - 1, Math.max(0, ((p.bests && p.bests[p.world || 0]) || 1) - 1)));
    const scored = (pts | 0) > 0;
    return { wins: Math.max(1, Math.round((1 + best) * (won ? 4 : 1.5) * (scored ? 1 : 0.35))), gems: won ? (scored ? 3 : 1) : (scored ? 1 : 0) };
}

// ----- jump power -> height (studs) -----
export const jumpH = (p) => Math.max(0, p) * Math.max(0, p) / 392;
export const jumpV = (p) => Math.sqrt(2 * CFG.grav * jumpH(p));

export const RARITIES = lookup({
    common: { name: 'Common', color: '#c8d0dc' }, uncommon: { name: 'Uncommon', color: '#7dff6b' }, rare: { name: 'Rare', color: '#3ab4ff' }, epic: { name: 'Epic', color: '#b45aff' },
    legendary: { name: 'Legendary', color: '#ffc42a' }, mythic: { name: 'Mythic', color: '#ff4a8a' },
});

// ----- (footwear: not part of this game; one plain entry so the profile's field and the avatar code have something to read) -----
export const SHOES = [{ id: 'none', name: 'Old Sneakers', rarity: 'common', add: 0, wins: 0, c1: 0xf4f6fa, c2: 0x8a5ad8, glow: 0, wing: 0 }];
export const shoeOf = () => SHOES[0];

// ----- a step: +1 Speed and +1 XP, times all your boosts -----
export const STEP = 1;
// (no x5 event in this game: the daily Streak takes its place. Kept at 1 for callers that still multiply by it)
export const EVENT = 1;
// (the name the tests and older callers know it by)
export const X20 = STEP;
// the Streak: the days in a row you've played (1 today if you missed a day). Day 1 is x1.1 Speed, every day after +0.1, up to x1.7
// on day 7 and after
export const STREAK_MAX = 7;
export const streakMult = (n) => Math.round((1 + 0.1 * Math.max(1, Math.min(STREAK_MAX, (n | 0) || 1))) * 100) / 100;
export const upLevel = (p, id) => (p && p.ups && p.ups[id]) || 0;
export const rebirthMult = (r) => 1 + 0.5 * (r || 0);
// ----- Level: XP fills it (no cap; XP carries over). Your Level is your top walking speed -----
// the XP a Level wants: 20 at Level 1, then 15% more each Level (23, 26, 30 ... 70 at Level 10, 285 at Level 20); past Level 20,
// through the Levels the last stages are laid out for, 6% more again on top each Level (the climb to the end of a world takes a
// treadmill, pets and a rebirth or two)
export const xpNeed = (lv) => { const L = Math.max(1, Math.min(400, lv | 0)) - 1; return Math.max(1, Math.round(20 * Math.pow(1.15, L) * Math.pow(1.06, Math.max(0, L - 19)))); };
// what every Level adds to the XP of a step (a hundredth each)
export const levelK = (lv) => 1 + 0.01 * (Math.max(1, lv | 0) - 1);
// XP a step (before a treadmill's multiplier): rebirths, Lab Notes (+10% each), your Level
export const xpGain = (p) => STEP * EVENT * rebirthMult(p.rebirths) * (1 + 0.1 * upLevel(p, 'scholar')) * levelK(p.lv);
// your top walking speed (studs/s): +1.75 a Level (Long Strides add Levels' worth, up to the cap), Lab Sneakers +2% each on top
export const maxWalk = (p) => Math.min(CFG.vMax, CFG.walk + CFG.lvV * (Math.max(1, (p && p.lv) | 0) - 1 + upLevel(p, 'reach'))) * (1 + 0.02 * upLevel(p, 'feet'));
// (no Level cap: a big number for anything that still asks)
export const lvCap = () => 999;
// rebirth: Level 10 the first time, 5 more each time after, never more than Level 45; how far you are (0..100). It costs nothing
export const rebirthLv = (r) => Math.min(45, 10 + 5 * (r || 0));
export const rebirthPct = (p) => Math.min(100, Math.floor(((p.lv | 0) || 1) / rebirthLv(p.rebirths) * 100));
export const rebirthCost = () => 0;
// the Upgrades, for Wins (kept when you rebirth), at the Upgrade bench. feet: +2% top walk speed each (goes past the cap); reach: a
// Level's worth of walk speed each (+2.2, up to the cap: the early stages' friend); scholar: +10% XP a step; den: one more item carried
export const UPGRADES = [
    { id: 'soles', name: 'Ghost Sneakers', icon: '👟', text: 'More Speed from every step', base: 6, grow: 2.3, max: 18, stat: (n) => '+' + n * 15 + '% Speed a step' },
    { id: 'feet', name: 'Shadow Serum', icon: '🧪', text: 'Walk faster', base: 40, grow: 3.4, max: 10, stat: (n) => '+' + n * 2 + '% walk speed' },
    { id: 'scholar', name: 'Spell Book', icon: '📖', text: 'More XP from every step', base: 12, grow: 2.5, max: 10, stat: (n) => '+' + n * 10 + '% XP a step' },
    { id: 'spring', name: 'Spring Boots', icon: '🦘', text: 'You jump higher and further', base: 18, grow: 2.6, max: 6, stat: (n) => '+' + n * 5 + '% jump' },
    { id: 'reach', name: 'Long Legs', icon: '🦿', text: 'Walk faster: a Level\'s worth each', base: 50, grow: 3.5, max: 6, stat: (n) => '+' + (Math.round(n * 22) / 10) + ' walk speed' },
    { id: 'luck', name: 'Lucky Bone', icon: '🦴', text: 'More Wins from every door', base: 25, grow: 2.6, max: 12, stat: (n) => '+' + n * 10 + '% Wins' },
    { id: 'den', name: 'Item Pouch', icon: '👜', text: 'Carry one more item', base: 120, grow: 8, max: 3, stat: (n) => (3 + n) + ' items carried' },
];
export const upgradeById = lookup(Object.fromEntries(UPGRADES.map((u) => [u.id, u])));
export const upgradeCost = (u, n) => Math.round(u.base * Math.pow(u.grow, n));
export const jumpPowerOf = (p) => CFG.power * Math.sqrt(1 + 0.05 * upLevel(p, 'spring'));
// (unused: kept so old callers still link)
export const megaEveryOf = () => CFG.megaEvery;
export const isMega = () => false;
export const teamMax = (p) => 3 + upLevel(p, 'den');

// ----- trails and auras: what you wear, and what it's worth. Trails for Wins, auras for Gems. Both more Speed -----
export const TRAILS = [
    { id: 'none', name: 'No Trail', rarity: 'common', wins: 0, gems: 0, c1: 0xffffff, mult: 1 },
    { id: 'dust', name: 'Cobweb Wisps', rarity: 'common', wins: 15, gems: 0, c1: 0xe8e4f0, mult: 1.1 },
    { id: 'ion', name: 'Ecto Drips', rarity: 'uncommon', wins: 90, gems: 0, c1: 0x7aff5a, mult: 1.25 },
    { id: 'comet', name: 'Ghost Fire', rarity: 'uncommon', wins: 450, gems: 0, c1: 0x6ad8ff, mult: 1.5 },
    { id: 'solar', name: 'Pumpkin Glow', rarity: 'rare', wins: 2500, gems: 0, c1: 0xff9a2a, mult: 2 },
    { id: 'plasma', name: 'Blood Moon', rarity: 'epic', wins: 15000, gems: 0, c1: 0xff3a4a, mult: 3 },
    { id: 'nebula', name: 'Shadow Mist', rarity: 'epic', wins: 1e5, gems: 0, c1: 0xa87aff, mult: 5 },
    { id: 'nova', name: 'Phantom Flames', rarity: 'legendary', wins: 8e5, gems: 0, c1: 0xff5ae0, mult: 9 },
    { id: 'rainbow', name: 'Rainbow Nightmare', rarity: 'mythic', wins: 1e7, gems: 0, c1: 0xffffff, rainbow: 1, mult: 16 },
];
export const trailById = lookup(Object.fromEntries(TRAILS.map((s) => [s.id, s])));
export const AURAS = [
    { id: 'none', name: 'No Aura', rarity: 'common', wins: 0, gems: 0, c1: 0xffffff, mult: 1 },
    { id: 'ice', name: 'Haunted Halo', rarity: 'uncommon', wins: 0, gems: 20, c1: 0xd8f0ff, mult: 1.25 },
    { id: 'corona', name: 'Ember Ring', rarity: 'rare', wins: 0, gems: 60, c1: 0xff8a2a, mult: 1.6 },
    { id: 'aurora', name: 'Ecto Shield', rarity: 'epic', wins: 0, gems: 150, c1: 0x5aff8a, mult: 2.2 },
    { id: 'pulsar', name: 'Void Core', rarity: 'legendary', wins: 0, gems: 350, c1: 0xb46aff, mult: 3.2 },
    { id: 'rainbow', name: 'Pure Nightmare', rarity: 'mythic', wins: 0, gems: 800, c1: 0xffffff, rainbow: 1, mult: 5 },
];
export const auraById = lookup(Object.fromEntries(AURAS.map((s) => [s.id, s])));

// ----- the treadmills in the Foyer, four either side of the Worlds portal. Run on one and every step counts xN (its sign: "X2 SPEED"
// is twice a plain step, times all your boosts): mult for Speed, xp for XP (less: a treadmill is the steady way up, not a shortcut
// past the Levels). need: the Wins you've earned all told (never spent down) that open it; reb: the rebirths it wants as well; gems:
// its price instead -----
export const POSTS = [
    { id: 'moon', name: 'Rusty Treadmill', mult: 1, xp: 1, need: 0, gems: 0, c: 0x8a8490, c2: 0xd8d0e0 },
    { id: 'mars', name: 'Creaky Treadmill', mult: 2, xp: 1.25, need: 10, gems: 0, c: 0x8a5ad8, c2: 0xf2ecfa },
    { id: 'venus', name: 'Bone Treadmill', mult: 3, xp: 1.5, need: 60, gems: 0, c: 0xf2ead8, c2: 0x3a2e28 },
    { id: 'jupiter', name: 'Pumpkin Treadmill', mult: 5, xp: 1.75, need: 300, gems: 0, c: 0xff8a1a, c2: 0x2a1a0e },
    { id: 'saturn', name: 'Ghost Treadmill', mult: 8, xp: 2, need: 1500, reb: 1, gems: 0, c: 0x6ad8ff, c2: 0x1e3a5a },
    { id: 'neptune', name: 'Blood Treadmill', mult: 12, xp: 2.4, need: 25000, reb: 2, gems: 0, c: 0xd8282e, c2: 0xffd0c8 },
    { id: 'nebula', name: 'Gold Treadmill', mult: 35, xp: 3.2, need: 0, gems: 120, c: 0xffc82a, c2: 0x6a4a0a },
    { id: 'quasar', name: 'Nightmare Treadmill', mult: 60, xp: 3.6, need: 0, gems: 400, c: 0x6a3ad8, c2: 0xff5ae0 },
];
// what a treadmill's sign says: "X2 SPEED"
export const postLabel = (c) => 'X' + c.mult + ' SPEED';
// what it still wants (its sign's second line), or '' when it's open
export function postWant(p, i) {
    const c = POSTS[i];
    if (!c || postOpen(p, i)) return '';
    if (c.gems) return c.gems + ' GEMS';
    if ((p.totalWins || 0) < c.need) return 'NEEDS ' + fmtComma(c.need) + ' WINS';
    return 'NEEDS ' + c.reb + (c.reb > 1 ? ' REBIRTHS' : ' REBIRTH');
}
export const postXp = (i) => (POSTS[i] && POSTS[i].xp) || 1;
export const postOpen = (p, i) => { const c = POSTS[i]; return !!c && (c.gems ? !!(p.posts && p.posts[c.id]) : (p.totalWins || 0) >= c.need && (p.rebirths || 0) >= (c.reb || 0)); };
// the next treadmill your Wins will open (or null)
export const nextPost = (p) => POSTS.find((c) => !c.gems && ((p.totalWins || 0) < c.need || (p.rebirths || 0) < (c.reb || 0))) || null;

// ----- items: Mortis's Items Shop. Haunted trinkets you buy outright (no eggs); the ones you carry (up to teamMax) float round you
// and add their Items Boost to every step. Eight sets, each pricier and stronger than the last, four in each (common, rare, epic,
// legendary; the last set's best is mythic). shape: the model the client builds (client/src/pals.js): key, candle, lantern, box
// (music box), skull, bell, raven, orb (crystal ball), tome, hourglass, doll, mask, coffin, potion, pumpkin, spider, moon, clock, eye,
// bat, ghost, crown, heart (a locket), star. c1: its main colour, c2: its trim, glow: what shines on it.
// (in the code they are still PALS / p.pals / p.team: the lists every system already knows; JAWBREAKERS, the eggs, is empty)
export const JAWBREAKERS = [];
const PT = ['common', 'rare', 'epic', 'legendary'], PM = [0.12, 0.25, 0.5, 1.1], PK = [1, 4, 15, 60];
export const ITEM_SETS = [
    { id: 'attic', name: 'Attic', wins: 5, list: [['key', 'Rusty Key', 'key', 0xb87a3a, 0x5a3a1e, 0xffd08a], ['stub', 'Candle Stub', 'candle', 0xf4ead0, 0x6a4a2a, 0xffb43a], ['lamp', 'Old Lantern', 'lantern', 0x3a3a42, 0xc8a46a, 0xffc85a], ['mbox', 'Music Box', 'box', 0x8a3a5a, 0xffd23a, 0xff9ad8]] },
    { id: 'cellar', name: 'Cellar', wins: 40, list: [['skull', 'Grinning Skull', 'skull', 0xf2ead8, 0x2a2420, 0xff5a3a], ['bell', 'Bat Bell', 'bell', 0xc8a03a, 0x3a2a1a, 0xfff0a0], ['raven', 'Black Raven', 'raven', 0x22202a, 0x5a4a7a, 0xff3a3a], ['orb', 'Crystal Ball', 'orb', 0x9ad8ff, 0x4a3a6a, 0xc8f0ff]] },
    { id: 'chapel', name: 'Chapel', wins: 260, list: [['tome', 'Spell Tome', 'tome', 0x5a2a6a, 0xd8b45a, 0xc87aff], ['glass', 'Hourglass', 'hourglass', 0xd8c8a0, 0x6a4a2a, 0xffe08a], ['doll', 'Porcelain Doll', 'doll', 0xf6efe8, 0x8a2a3a, 0xff6a8a], ['mask', 'Cursed Mask', 'mask', 0xf0e8f8, 0x2a1a3a, 0xb45aff]] },
    { id: 'crypt', name: 'Crypt', wins: 1700, list: [['coffin', 'Tiny Coffin', 'coffin', 0x4a2a1e, 0xc8a46a, 0xffb43a], ['jar', 'Ghost Jar', 'potion', 0x7aff9a, 0x3a5a4a, 0xb8ffd0], ['pump', 'Pumpkin Lamp', 'pumpkin', 0xff8a1a, 0x2a4a1a, 0xffd23a], ['spider', 'Spider Queen', 'spider', 0x2a1e2e, 0xd8282e, 0xff4a5a]] },
    { id: 'tower', name: 'Tower', wins: 11000, list: [['moon', 'Moon Locket', 'moon', 0xfff4c8, 0x8a7a5a, 0xfff8e0], ['clock', 'Stopped Clock', 'clock', 0xc8a46a, 0x3a2a1a, 0xfff0c0], ['eye', 'All-Seeing Eye', 'eye', 0xf6f0f0, 0xd82a3a, 0xff5a6a], ['batk', 'Bat King', 'bat', 0x3a2a4a, 0xffd23a, 0xff3a3a]] },
    { id: 'abyss', name: 'Abyss', wins: 75000, list: [['ghost', 'Little Ghost', 'ghost', 0xf4f8ff, 0x6a7a9a, 0xc8e8ff], ['gskull', 'Golden Skull', 'skull', 0xffc82a, 0x6a4a0a, 0xfff07a], ['vorb', 'Void Orb', 'orb', 0x6a2ad8, 0x1a0e3a, 0xd87aff], ['crown', 'Bone Crown', 'crown', 0xf2ead8, 0xd8282e, 0xffd23a]] },
    { id: 'eclipse', name: 'Eclipse', wins: 500000, list: [['heart', 'Locket Heart', 'heart', 0xd8283a, 0xffd23a, 0xff6a7a], ['glamp', 'Ghost Lantern', 'lantern', 0x2a3a4a, 0x7af0ff, 0x7af0ff], ['gmask', 'Golden Mask', 'mask', 0xffd23a, 0x6a2a0a, 0xfff07a], ['star', 'Dead Star', 'star', 0xb8a4ff, 0x2a1e5a, 0xffffff]] },
    { id: 'nightmare', name: 'Nightmare', wins: 3500000, list: [['vtome', 'Void Tome', 'tome', 0x14102a, 0xff5ae0, 0xff7af0], ['ncrown', 'Nightmare Crown', 'crown', 0x2a1e3a, 0x7af0ff, 0x7af0ff], ['phant', 'Phantom', 'ghost', 0xc8a8ff, 0xff5ae0, 0xffd0ff], ['neye', 'Eye of the Void', 'eye', 0x1a1030, 0xff3ad8, 0xffffff]] },
];
export const PALS = [];
ITEM_SETS.forEach((S, j) => S.list.forEach(([id, name, shape, c1, c2, glow], i) => {
    const k = Math.pow(2.3, j), rarity = j === ITEM_SETS.length - 1 && i === 3 ? 'mythic' : PT[i];
    PALS.push({ id, name, shape, c1, c2, glow, jb: j, tier: i, rarity, mult: Math.round((1 + PM[i] * k) * 100) / 100, wins: Math.round(S.wins * PK[i]) });
}));
export const ITEMS = PALS;
export const palById = lookup(Object.fromEntries(PALS.map((a) => [a.id, a])));
export const itemById = palById;
// (no eggs: kept so old callers still link)
export const palsOf = (j) => PALS.filter((a) => a.jb === j);
// what the items you carry add, together (x1.35: "Items Boost +35%")
export function teamMult(team) {
    let m = 1;
    for (const id of team || []) { const a = palById[id]; if (a) m += a.mult - 1; }
    return Math.round(m * 100) / 100;
}
export const itemBoostPct = (team) => Math.round((teamMult(team) - 1) * 100);
// what an item adds on its own, as the shop shows it ("+12%")
export const itemPct = (a) => Math.round(((a && a.mult) || 1) * 100 - 100);
// (a finished egg's collection: no eggs any more)
export const jbGems = (j) => 5 + j * 5;
// ----- the Items Shop's stock: a new one every CFG.stockSecs, the same for everyone at the same stage of the game (the set you can
// afford, tier: the last set whose price is within the Wins you've earned all told). Six offers: a cheap one from the set below,
// the set's common, rare and (sometimes) epic, the next set's common, and a lucky slot (sometimes the set's legendary). qty: how
// many of it each player can buy from this stock -----
export const stockSlot = (ms) => Math.floor(ms / (CFG.stockSecs * 1000));
export const stockLeft = (ms) => CFG.stockSecs - Math.floor(ms / 1000) % CFG.stockSecs;
export function stockTier(p) {
    const tw = Math.max(5, (p && p.totalWins) || 0);
    let t = 0;
    for (let j = 0; j < ITEM_SETS.length; j++) if (ITEM_SETS[j].wins <= tw) t = j;
    return t;
}
export function stockFor(slot, tier) {
    const t = Math.max(0, Math.min(ITEM_SETS.length - 1, tier | 0)), r = rngFrom(((slot | 0) * 7919 + t * 104729 + 17) >>> 0);
    const N = ITEM_SETS.length, at = (j, i) => ITEM_SETS[j].list[i][0], seen = new Set();
    const lo = Math.max(0, t - 1), hi = Math.min(N - 1, t + 1);
    // the first of prefs (item places in set j) not already in the stock; else anything not in it from the sets round j
    const pick = (j, prefs) => {
        for (const i of prefs) { const id = at(j, i); if (!seen.has(id)) { seen.add(id); return id; } }
        for (const jj of [j, j + 1, j - 1, j + 2, j - 2]) { if (jj < 0 || jj >= N) continue; for (let i = 0; i < 4; i++) { const id = at(jj, i); if (!seen.has(id)) { seen.add(id); return id; } } }
        return at(j, prefs[0]);
    };
    const out = [];
    out.push({ id: pick(lo, r() < 0.5 ? [0, 1] : [1, 0]), qty: 3 });
    out.push({ id: pick(t, [0, 1]), qty: 3 });
    out.push({ id: pick(t, [1, 0, 2]), qty: 2 });
    out.push({ id: pick(t, r() < 0.6 ? [2, 1] : [1, 2]), qty: 1 });
    out.push({ id: pick(hi, [0, 1]), qty: 2 });
    const lucky = r() < 0.25, mix = r() < 0.5;
    out.push({ id: pick(lucky ? t : hi, lucky ? [3, 2] : mix ? [1, 0, 2] : [0, 1, 2]), qty: 1 });
    return out;
}

// ----- the Speed a step gives (before a treadmill's xN): +1, times your Streak, rebirths, items, trail, aura, Ghost Sneakers, the
// world, x2, and the squad boost (the Friend Bonus; sq: 0..sqMax, from the other players in your server; the server says how much) -----
export function stepGain(p, x2, w, sq) {
    const world = WORLDS[w === undefined ? (p.world || 0) : w] || WORLDS[0];
    return STEP * streakMult(p.streak) * rebirthMult(p.rebirths) * teamMult(p.team) * (TRAILS[p.trail | 0] || TRAILS[0]).mult * (AURAS[p.aura | 0] || AURAS[0]).mult * (1 + 0.15 * upLevel(p, 'soles')) * world.pow * (x2 ? 2 : 1) * (1 + Math.max(0, Math.min(CFG.sqMax, sq || 0)));
}
// "All Your Boosts: x1.35 Speed": everything that multiplies a step's Speed together
export const allBoosts = (p, x2, w, sq) => stepGain(p, x2, w, sq) / STEP;
// the squad boost for this many other real players in the server
export const squadOf = (others) => Math.min(CFG.sqMax, Math.max(0, others | 0) * CFG.sqEach);
// ----- Speed packs for Gems (the +SPEED buttons): sp is in reward units (100: a whole Level's XP at your Level; it comes with as
// much XP), so a pack is always worth the same few Levels -----
export const SPEED_PACKS = [{ id: 's1', gems: 5, sp: 250 }, { id: 's2', gems: 15, sp: 900 }, { id: 's3', gems: 40, sp: 3000 }];
// ----- your run: every door you pass adds its Wins to the run; they're yours once you step on a gold CLAIM pad (just past each door:
// you go home with them) or pass a world's last door. The deeper you go without claiming, the bigger the multiplier (+10% a door, up
// to x2); knocked out and not revived, or leaving, the run's Wins are gone -----
export const runMult = (doors) => Math.round((1 + Math.min(1, 0.1 * Math.max(0, (doors | 0) - 1))) * 100) / 100;
export const runValue = (run) => (run && run.wins > 0 ? Math.max(1, Math.round(run.wins * runMult(run.doors))) : 0);
// ----- BLACKOUT: every so often (everyone together, on the server's clock) the lights go out on the Nightmare Run for a while: you see only
// what's near you, eyes glow in the dark, and a run claimed while it lasts pays double -----
export const BLACKOUT = { every: 170, secs: 30, warn: 8, offset: 83, wins: 2 };
export function blackoutAt(ms) {
    const t = (ms / 1000 + BLACKOUT.offset) % BLACKOUT.every, from = BLACKOUT.every - BLACKOUT.secs;
    return { on: t >= from, left: t >= from ? BLACKOUT.every - t : 0, in: t < from ? from - t : 0 };
}
export const padPay = (p, w, k, first, w2) => Math.max(1, Math.round(padWins(w, k) * (first ? FIRST_PAD : 1) * (1 + 0.1 * upLevel(p, 'luck')) * (w2 ? 2 : 1)));

// ----- the worlds: 20 stages each, every one laid out for a higher Level and paying more than the last. Clearing the last opens the
// next -----
export const WALLS_N = 20;
// keys: the Foyer's keycap colourway (each stage has its own: keywayOf); floor/floor2/path/rim: tiles, guide lines and edges where
// there are no keys; wall/wall2: the halls' walls, dark and darker; trim: the painted boards along the walls; moss: what caps the
// tops of things; hazard/hazard2: the pits (lava, crypt magma, toxic sludge, void plasma); sea/sea2: the world's two accent colours
// (the menus' cards use sea); glow: portals, candles and lamps; banner: the accent colour (warning signs, stripes, arrows).
// (id: the look's key in the art code: Midnight Manor draws with the 'hazard' set, the Crimson Crypt 'cryo', the Toxic Asylum
// 'biolab', the Shadow Realm 'void'. Players only ever see the name)
export const WORLDS = [
    {
        id: 'hazard', name: 'Midnight Manor', rank: 'I', icon: '🌙', pow: 1, wins: 1, mood: 'hazard',
        floor: 0x3a2e52, floor2: 0x30264a, path: 0x8a5ad8, rim: 0x1a1426, wall: 0x2e2640, wall2: 0x1c1628, trim: 0x8a5ad8, moss: 0xd8ccf0, hazard: 0xff5a12, hazard2: 0xffd23a, sea: 0x8a5ad8, sea2: 0xff8a2a, glow: 0xb48aff,
        keys: [0xf2ecfa, 0x8a5ad8, 0x3a2466], legend: 0x1a0e2a, legendGlow: 0, rgb: 0, banner: 0xff4a4a,
        stages: ['The Front Door', 'Creaky Hall', "Clackjaw's Den", 'Red Laser Room', 'Grinball Hill', 'Grin Bridge', 'The Wall Maze', 'Vanishing Bridge', 'The Maw', 'Molten Run', 'Spider Nursery', 'Spike Ceiling', 'Flooded Cellar', 'Lava Pools', 'Flicker Hall', 'Stepping Keys', 'Rotten Keys', 'Double Maw', 'Spring Keys', 'The Last Door'],
    },
    {
        id: 'cryo', name: 'Crimson Crypt', rank: 'II', icon: '🦇', pow: 40, wins: 120, mood: 'cryo',
        floor: 0x4a2a2e, floor2: 0x3e2226, path: 0xd8282e, rim: 0x1e0e10, wall: 0x3a2226, wall2: 0x22141a, trim: 0xd8282e, moss: 0xf2e2d8, hazard: 0xff4a12, hazard2: 0xffc23a, sea: 0xd8282e, sea2: 0xffd0a0, glow: 0xff6a5a,
        keys: [0xf6efe2, 0xd8282e, 0x2a1416], legend: 0x1a0a0a, legendGlow: 0, rgb: 0, banner: 0xffd23a,
        stages: ['Crypt Gate', 'Hungry Tomb', 'Bone Chase', 'Rolling Grins', 'Blood Laser', 'Vanishing Crypt', 'Skull Hill', 'Web Chamber', 'Catacomb Maze', 'Crypt Flood', 'Magma Run', 'Lantern Drop', 'Coffin Press', 'Flicker Crypt', 'Ember Pools', 'Grave Steps', 'Grin Crossing', 'Rotten Floor', 'Bone Springs', 'The Last Coffin'],
    },
    {
        id: 'biolab', name: 'Toxic Asylum', rank: 'III', icon: '☣️', pow: 1600, wins: 14000, mood: 'biolab',
        floor: 0x2e3a30, floor2: 0x26322a, path: 0x7ac83a, rim: 0x0e1a10, wall: 0x2a3a2e, wall2: 0x18241c, trim: 0x7ac83a, moss: 0xe8f4dc, hazard: 0x5ad81e, hazard2: 0xd8ff6a, sea: 0x7ac83a, sea2: 0xb45aff, glow: 0x9aff5a,
        keys: [0xeef6e2, 0x7ac83a, 0x2a4a1a], legend: 0x0e2008, legendGlow: 0, rgb: 0, banner: 0xb45aff,
        stages: ['Asylum Doors', 'Ward Laser', 'Toxic Crossing', 'Lockdown Chase', 'Feeding Room', 'Grin Ramp', 'Sludge Flood', 'Grin Corridor', 'Spider Ward', 'Padded Maze', 'Lantern Ward', 'Toxic Run', 'Ceiling Press', 'Flicker Ward', 'Sludge Steps', 'Twin Maws', 'The Long Walkway', 'Rotten Ward', 'Spring Beds', 'The Last Ward'],
    },
    {
        id: 'void', name: 'Shadow Realm', rank: 'IV', icon: '👁️', pow: 64000, wins: 1.7e6, mood: 'void',
        floor: 0x241e3e, floor2: 0x1e1836, path: 0x2a2450, rim: 0x0e0a22, wall: 0x1a1630, wall2: 0x0e0a1e, trim: 0xff4ad8, moss: 0xe8d0ff, hazard: 0x8a1aff, hazard2: 0xff6ae8, sea: 0xd83ad8, sea2: 0x3af0ff, glow: 0xff7ae8,
        keys: [0x1e1a3a, 0x2e2a62, 0xff5ae0], legend: 0xffa8f4, legendGlow: 1, rgb: 1, banner: 0x3af0ff,
        stages: ['Shadow Gate', 'Clackjaw Unleashed', 'Void Maw', 'Night Crossing', 'Grin Abyss', 'Grinball Peak', 'Shadow Maze', 'Void Flood', 'Nightmare Laser', 'Spider Throne', 'Molten Void', 'Crushing Dark', 'The Deep Maw', 'Falling Stars', 'Flicker Void', 'Void Steps', 'Grin Gauntlet', 'Crumbling Dark', 'Eclipse Crossing', 'The Final Door'],
    },
];
// ----- every stage's keys a colourway of its own (like a custom keyboard): keys [light, main, dark], legend: the letters, glow 1: the
// legends glow (the Shadow Realm's). Midnight Manor goes purple, teal, red and cream, green, retro, lilac, red and cream, teal,
// retro, lilac, then on round the rest -----
export const KEYWAYS = lookup({
    grape: { keys: [0xf2ecfa, 0x8a5ad8, 0x3a2466], legend: 0x1a0e2a },
    teal: { keys: [0xeafaf8, 0x3ac8c0, 0x0e5a5c], legend: 0x062a2a },
    crimson: { keys: [0xf6efe2, 0xd8282e, 0x2a1416], legend: 0x1a0a0a },
    moss: { keys: [0xeef6e2, 0x7ac83a, 0x2a4a1a], legend: 0x0e2008 },
    retro: { keys: [0xf0e6d0, 0xc8a46a, 0x8a3a24], legend: 0x2a1a0e },
    lilac: { keys: [0xf4f0ff, 0xb8a4ff, 0x5a4a9a], legend: 0x1e163a },
    bone: { keys: [0xf2ead8, 0x8a8078, 0x1a1614], legend: 0x0e0a08 },
    pumpkin: { keys: [0xfff0dc, 0xff8a1a, 0x221a14], legend: 0x1a0e04 },
    void: { keys: [0x1e1a3a, 0x2e2a62, 0xff5ae0], legend: 0xffa8f4, glow: 1 },
});
const KEY_ORDER = [
    ['grape', 'teal', 'crimson', 'moss', 'retro', 'lilac', 'crimson', 'teal', 'retro', 'lilac', 'grape', 'bone', 'pumpkin', 'teal', 'moss', 'crimson', 'lilac', 'retro', 'grape', 'bone'],
    ['crimson', 'bone', 'retro', 'crimson', 'pumpkin', 'teal', 'crimson', 'grape', 'bone', 'retro', 'lilac', 'crimson', 'moss', 'pumpkin', 'teal', 'bone', 'crimson', 'retro', 'grape', 'crimson'],
    ['moss', 'teal', 'moss', 'retro', 'lilac', 'moss', 'bone', 'teal', 'grape', 'moss', 'pumpkin', 'crimson', 'moss', 'teal', 'retro', 'lilac', 'moss', 'bone', 'teal', 'moss'],
    ['void', 'grape', 'void', 'lilac', 'void', 'teal', 'void', 'crimson', 'void', 'grape', 'void', 'moss', 'void', 'lilac', 'void', 'pumpkin', 'void', 'grape', 'void', 'void'],
];
// stage k of world w's keys (k < 0: the Foyer's, the world's own)
export const keywayOf = (w, k) => (k < 0 ? { keys: (WORLDS[w] || WORLDS[0]).keys, legend: (WORLDS[w] || WORLDS[0]).legend, glow: (WORLDS[w] || WORLDS[0]).legendGlow } : KEYWAYS[KEY_ORDER[(w | 0) % KEY_ORDER.length][Math.max(0, Math.min(WALLS_N - 1, k | 0))] || 'grape']);
// how scary a stage is, for its sign (1..5 skulls): the Recommended Level's share of the world's last
export const stageSkulls = (k) => Math.max(1, Math.min(5, 1 + Math.floor((k | 0) / 4)));
// the Level a stage is laid out for (its "Recommended Level" sign): every sector the same curve (later ones also want the sector open)
const REC = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 27, 30, 33, 36, 38, 40, 42];
export const recLevel = (w, k) => REC[Math.max(0, Math.min(WALLS_N - 1, k | 0))];
// what passing a stage's gate pays (x the sector's Wins)
const STAGE_WINS = [1, 1, 2, 3, 4, 6, 8, 10, 13, 17, 22, 28, 35, 44, 55, 68, 82, 96, 110, 125];
export const stageName = (w, k) => WORLDS[w].stages[k];
export const padWins = (w, k) => STAGE_WINS[k] * WORLDS[w].wins;
// the first time through a gate each rebirth pays this much more
export const FIRST_PAD = 3;
// a sector opens when the last gate of the one before is passed and you've been reborn enough times (worldReb)
const WORLD_REB = [0, 1, 4, 8];
export const worldReb = (w) => WORLD_REB[w] || 0;
export const worldOpen = (p, w) => w === 0 || (((p.bests && p.bests[w - 1]) || 0) >= WALLS_N && (p.rebirths || 0) >= worldReb(w));
// (the gates never lock: kept so old callers still link)
export const stageNeed = () => 0;
export function gateLock() { return WALLS_N; }
// how fast you run, studs a second: your top walking speed (the screen's Custom Speed may ask for less: min(custom, this))
export const runSpeed = (p) => maxWalk(p || {});
// a step on the ground: a stride, longer the faster you go
export const strideOf = (v) => Math.max(CFG.stride, v / CFG.strideHz);
// (unused)
export const shadeRel = () => 0;
// how fast the stage is meant to be run (its gaps and layout are sized for this): the top walk speed at its Recommended Level
export const stageV = (k) => Math.min(CFG.vMax, CFG.walk + CFG.lvV * (recLevel(0, k) - 1));

// ----- a title over your head: how far you've come (stages cleared, all told) -----
const TITLES = [[0, 'Scaredy Cat'], [3, 'Key Creeper'], [8, 'Night Runner'], [15, 'Door Dasher'], [25, 'Lava Jumper'], [40, 'Ghost Racer'], [60, 'Clackjaw Dodger'], [100, 'Nightmare Legend'], [160, 'Master of Keys']];
export const titleOf = (cleared) => { let t = TITLES[0][1]; for (const [n, name] of TITLES) if ((cleared || 0) >= n) t = name; return t; };

// ----- Slime Rush: what a race is like at a Level. Longer and tougher as you level up, and better paid -----
// your Level for this: your Level plus what you've left behind in rebirths
export const matchLv = (p) => (p.lv || 1) + 3 * (p.rebirths || 0);
export function matchInfo(lv) {
    const L = Math.max(1, lv | 0), segs = Math.min(14, 5 + Math.floor(L / 6));
    return {
        segs,
        // the clock runs out long after a good run; that's for the ones who stop
        secs: Math.round(Math.min(150, 24 + segs * 6.5)),
        // what's in the way: slime pits and low barriers from the start, swinging hammers from Level 4, sliding crates from Level 6, pillars
        // from Level 8
        blades: L < 4 ? 0 : Math.min(segs - 1, 1 + Math.floor(L / 7)),
        sliders: L < 6 ? 0 : Math.min(segs - 2, 1 + Math.floor(L / 9)),
        pillars: L < 8 ? 0 : Math.min(segs - 1, 1 + Math.floor(L / 10)),
        // the slime wave behind: when it sets off, how fast, how fast it speeds up
        surgeAt: Math.max(3.5, 6 - L * 0.05), surgeV: Math.min(22, 15 + L * 0.12), surgeA: Math.min(0.55, 0.22 + L * 0.006),
        // how good the bots are: how they run, how often they trip
        botPace: Math.min(1, 0.86 + L * 0.004), botTrip: Math.max(0.12, 0.45 - L * 0.006),
    };
}
// in a race your Speed counts only so much (a log scale): a new player with quick feet can beat a veteran
export const matchPower = (p) => Math.round((1 + Math.min(0.2, Math.log10(1 + (p.speed || 0)) * 0.015)) * 100) / 100;
export const MATCH = { v: 27, boostSecs: 1.6, boostK: 1.45, stunSecs: 0.7, r: 3.2 };
export const PLACES = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
const PLACE_K = [4.5, 3.2, 2.4, 1.8, 1.4, 1.1], PLACE_GEMS = [8, 5, 3, 2, 1, 1];
export function matchPrize(place, segs, lv, p) {
    const best = padWins(p.world || 0, Math.min(WALLS_N - 1, Math.max(0, ((p.bests && p.bests[p.world || 0]) || 1) - 1)));
    const k = PLACE_K[place] ?? 1.1, grow = 1 + Math.min(1.5, (lv | 0) * 0.015);
    return {
        wins: Math.max(1, Math.round((1 + best) * k * grow)),
        gems: (PLACE_GEMS[place] ?? 1) + (place === 0 ? Math.min(12, Math.floor((lv | 0) / 12)) : 0),
        // Speed and as much XP (a quarter of your Level's XP x the place's share x how far you got)
        speed: Math.max(1, Math.round(Math.max(1, xpNeed(p.lv || 1) * 0.25) * k * Math.min(2.5, 0.5 + (segs || 0) / 6))),
    };
}
// everyone's colour in a race: their lane, their lights, their name on the board
export const SPOT_COL = [0xff4a6a, 0x3ab4ff, 0xffd23a, 0x46ec50, 0xc45aff, 0xff8a2a];
export const SPOT_CSS = SPOT_COL.map((c) => '#' + c.toString(16).padStart(6, '0'));

// ----- the wheel: one spin's prizes (weights) -----
export const SPIN = [
    { w: 22, xp: 1, text: 'Speed', color: '#3ad8ff' }, { w: 18, wins: 1, text: 'Wins', color: '#ffd028' }, { w: 14, gems: 5, text: '5 Gems', color: '#b45aff' },
    { w: 12, xp: 3, text: 'Big Speed', color: '#7ae8ff' }, { w: 10, wins: 3, text: 'Big Wins', color: '#ff9a1a' }, { w: 10, x2: 10, text: 'x2 Speed', color: '#46ec50' },
    { w: 8, gems: 15, text: '15 Gems', color: '#7a4aff' }, { w: 6, wins: 10, text: 'Huge Wins', color: '#ff4a8a' },
];
// a spin's prize grows with what you've reached (its Speed comes with as much XP)
export function spinPrize(s, p) {
    const best = padWins(p.world || 0, Math.min(WALLS_N - 1, Math.max(0, ((p.bests && p.bests[p.world || 0]) || 1) - 1)));
    return { speed: s.xp ? Math.max(1, Math.round(s.xp * xpNeed(p.lv || 1) * 0.35)) : 0, wins: s.wins ? Math.round(s.wins * (1 + best)) : 0, gems: s.gems || 0, x2: s.x2 || 0 };
}

// ----- daily tasks -----
// (pads: doors passed from Stage 5 on; tread: steps on a treadmill; hatch: items bought in the Items Shop)
export const TASKS = lookup({
    wins: { text: 'Collect Wins', icon: '🏆', n: 40, gems: 6, wins: 6 },
    steps: { text: 'Take 800 steps', icon: '👟', n: 800, gems: 5, wins: 4 },
    cleared: { text: 'Pass Nightmare Run doors', icon: '🚪', n: 12, gems: 6, wins: 5 },
    levels: { text: 'Level Up', icon: '⭐', n: 15, gems: 6, wins: 5 },
    pads: { text: 'Pass doors from Stage 5 on', icon: '🏁', n: 5, gems: 6, wins: 6 },
    hatch: { text: 'Buy items in the Items Shop', icon: '🕯️', n: 3, gems: 5, wins: 4 },
    spins: { text: 'Spin the Wheel', icon: '🎡', n: 2, gems: 5, wins: 3 },
    tread: { text: 'Take 400 steps on a treadmill', icon: '🏃', n: 400, gems: 5, wins: 4 },
    rebirth: { text: 'Rebirth', icon: '🔁', n: 1, gems: 8, wins: 6 },
});
// (every day: doors to pass, and four from the rest)
const TASK_POOL = ['wins', 'steps', 'levels', 'pads', 'hatch', 'spins', 'tread', 'rebirth'];
export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
export const dayLeft = (ms) => 86400 - Math.floor(ms / 1000) % 86400;
// how many Daily Quests a day
export const TASKS_N = 5;
export function tasksFor(day) {
    let h = 2166136261;
    for (let i = 0; i < day.length; i++) { h ^= day.charCodeAt(i); h = Math.imul(h, 16777619); }
    const r = rngFrom(h >>> 0), pool = TASK_POOL.slice(), out = ['cleared'];
    while (out.length < TASKS_N) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return out;
}

// ----- quests: always a next goal (shown at the top of the screen); they pay as soon as they're done -----
// kind: what's counted (best: stages passed in the world you're in; pads: doors passed, all told; tread: steps on a treadmill;
// totalWins: Wins earned all told, what opens the treadmills; hatch: items bought)
export const QUESTS = [
    { kind: 'speed', n: 15, text: 'Take your first steps: reach 15 Speed!', gems: 2 },
    { kind: 'best', n: 1, text: 'Run through the Stage 1 door', wins: 1 },
    { kind: 'lv', n: 5, text: 'Reach Level 5: Levels make you walk faster!', gems: 2 },
    { kind: 'best', n: 2, text: 'Jump the gap: pass Stage 2', gems: 3 },
    { kind: 'best', n: 3, text: 'Outrun Clackjaw: pass Stage 3', gems: 3 },
    { kind: 'upgrades', n: 1, text: 'Buy an upgrade at the Upgrade bench', gems: 3 },
    { kind: 'hatch', n: 1, text: "Buy an item in Mortis's Items Shop", wins: 2 },
    { kind: 'best', n: 4, text: 'Jump the red laser: pass Stage 4', wins: 3 },
    { kind: 'totalWins', n: 10, text: 'Earn 10 Wins: the X2 SPEED treadmill opens!', gems: 3 },
    { kind: 'best', n: 5, text: 'Dodge the Grinballs: pass Stage 5', gems: 4 },
    { kind: 'lv', n: 10, text: 'Reach Level 10', gems: 3 },
    { kind: 'best', n: 6, text: 'Cross the Grin Bridge: pass Stage 6', gems: 4 },
    { kind: 'speed', n: 700, text: 'Reach 700 Speed', wins: 6 },
    { kind: 'totalWins', n: 60, text: 'Earn 60 Wins: the X3 SPEED treadmill opens!', gems: 4 },
    { kind: 'best', n: 7, text: 'Find the way through the Wall Maze: pass Stage 7', gems: 4 },
    { kind: 'best', n: 8, text: 'Cross the Vanishing Bridge: pass Stage 8', wins: 12 },
    { kind: 'lv', n: 20, text: 'Reach Level 20', gems: 5 },
    { kind: 'best', n: 9, text: 'Run through the Maw: pass Stage 9', gems: 6 },
    { kind: 'trail', n: 1, text: 'Get a trail', wins: 8 },
    { kind: 'best', n: 10, text: 'Outrun the wall of lava: pass Stage 10', gems: 8 },
    { kind: 'hatch', n: 5, text: 'Buy 5 items', gems: 5 },
    { kind: 'totalWins', n: 300, text: 'Earn 300 Wins: the X5 SPEED treadmill opens!', gems: 6 },
    { kind: 'lv', n: 25, text: 'Reach Level 25', wins: 40 },
    { kind: 'rebirths', n: 1, text: 'Rebirth: x1.5 Speed and XP for good', gems: 10 },
    { kind: 'tread', n: 300, text: 'Take 300 steps on a treadmill', wins: 10 },
    { kind: 'best', n: 12, text: 'Duck the spiked ceiling: pass Stage 12', gems: 12 },
    { kind: 'spins', n: 5, text: 'Spin the wheel 5 times', gems: 6 },
    { kind: 'lv', n: 30, text: 'Reach Level 30', wins: 120 },
    { kind: 'best', n: 15, text: 'Pass Stage 15', gems: 15 },
    { kind: 'hatch', n: 15, text: 'Buy 15 items', gems: 12 },
    { kind: 'lv', n: 40, text: 'Reach Level 40', wins: 300 },
    { kind: 'best', n: 18, text: 'Pass Stage 18', gems: 18 },
    { kind: 'best', n: 20, text: 'Escape through the last door: a new world!', gems: 40 },
    { kind: 'rebirths', n: 2, text: 'Rebirth twice', gems: 12 },
    { kind: 'totalWins', n: 1500, text: 'Earn 1,500 Wins (and rebirth once): the X8 SPEED treadmill opens!', gems: 12 },
    { kind: 'rebirths', n: 3, text: 'Rebirth 3 times', gems: 15 },
    { kind: 'steps', n: 5000, text: 'Take 5,000 steps', wins: 120 },
    { kind: 'lv', n: 45, text: 'Reach Level 45', gems: 20 },
    { kind: 'rebirths', n: 5, text: 'Rebirth 5 times', gems: 30 },
    { kind: 'hatch', n: 50, text: 'Buy 50 items', gems: 40 },
    { kind: 'steps', n: 50000, text: 'Take 50,000 steps', gems: 60 },
];

// ----- rewards: the 7-day daily reward, playtime gifts, codes, the Gem shop -----
export const DAILY = [
    { speed: 40 }, { spins: 2 }, { wins: 15 }, { gems: 10 }, { speed: 400 }, { x2: 30 }, { wins: 150, gems: 30 },
];
export function dailyStatus(d, now) {
    const today = dayKey(now), yest = dayKey(now - 86400000);
    if (!d || !d.last) return { can: true, day: 0, streak: 0 };
    if (d.last === today) return { can: false, day: d.streak % 7, streak: d.streak };
    const streak = d.last === yest ? d.streak : 0;
    return { can: true, day: streak % 7, streak };
}
// FREE gifts for playing (minutes into this session)
export const GIFTS = [
    { min: 2, speed: 150 }, { min: 5, wins: 12 }, { min: 9, spins: 1 }, { min: 14, gems: 8 }, { min: 20, wins: 50 }, { min: 30, x2: 15 }, { min: 45, wins: 200, gems: 10 },
    { min: 60, gems: 15 }, { min: 80, spins: 2, wins: 400 }, { min: 100, x2: 20, gems: 15 }, { min: 120, wins: 1000, gems: 25 },
];
export const CODES = lookup({
    FRIGHTKEYS: { speed: 200 }, SPOOKY: { wins: 10 }, MIDNIGHT: { wins: 10 }, GRINBALL: { gems: 5 }, BLOXITY: { spins: 2 }, LEGION: { gems: 5 }, CLACKJAW: { wins: 8, speed: 100 },
});
export const PACKS = [
    { id: 'p1', gems: 10, wins: 20 }, { id: 'p2', gems: 30, wins: 90 }, { id: 'p3', gems: 80, wins: 320 },
];
// a reward's Speed grows with your Level (what the server pays, and what the screen promises): speed 100 is a whole Level's XP.
// It comes with as much XP
export const rewardSpeed = (r, lv) => (r.speed ? Math.max(1, Math.round(r.speed * 0.01 * xpNeed(lv || 1))) : 0);
// HTML: a Win (a trophy) and Speed (a bolt) are drawn (classes "wc", "pc"), Gems are 💎
export function rewardText(r, plain) {
    return [r.speed ? fmt(r.speed) + (plain ? ' Speed' : ' <i class="pc"></i>') : '', r.wins ? fmtComma(r.wins) + (plain ? ' Wins' : ' <i class="wc"></i>') : '', r.gems ? r.gems + ' 💎' : '', r.spins ? r.spins + (r.spins > 1 ? ' spins' : ' spin') : '', r.x2 ? 'x2 Speed ' + r.x2 + ' min' : ''].filter(Boolean).join(' + ');
}

// ----- Boxity leaderboards (declared by the client right after init, reported by the server from server-owned state). The first
// declaration creates a board; later edits happen in the Boxity dashboard, so these ids and settings are permanent -----
export const LEADERBOARDS = [
    { id: 'wins', label: 'Wins', order: 'desc', mode: 'sum', format: 'compact', reset: 'weekly' },
    { id: 'speed', label: 'Top Speed', order: 'desc', mode: 'best', format: 'compact', reset: 'none' },
    { id: 'stage', label: 'Highest Stage', order: 'desc', mode: 'best', format: 'number', reset: 'weekly' },
];
// the Highest Stage board's score: stages cleared, counted across the worlds (Stage 20 of Midnight Manor is 20, Stage 1 of the Crimson
// Crypt 21)
export const stageScore = (p) => { let s = 0; for (let w = 0; w < WORLDS.length; w++) s = Math.max(s, w * WALLS_N + (((p && p.bests && p.bests[w]) || 0) | 0)); return s; };

export const BOT_NAMES = [
    'GhostGabe', 'SpookySue', 'CreepyCal', 'BatBella', 'NightNate', 'SkullSam', 'RavenRia', 'FangFinn', 'HowlHank', 'EerieEmi',
    'MothMo', 'GraveGus', 'WispWen', 'CryptCora', 'LanternLu', 'ShadeShay', 'KeyKai', 'TabTom', 'ShiftSid', 'EnterElla',
];

// ----- helpers -----
export function rngFrom(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function fmt(v) {
    v = Math.floor(v || 0);
    if (v < 1000) return String(v);
    const u = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
    let i = 0, x = v;
    while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; }
    return (x >= 100 ? Math.floor(x) : Math.floor(x * 100) / 100) + u[i];
}
// a small number with a decimal when it has one (a step's "+1.5"), a big one as fmt
export const fmtStep = (v) => (v >= 1000 ? fmt(v) : String(Math.round(v * 10) / 10));
export const fmtComma = (v) => { const s = String(Math.floor(v || 0)); return s.length < 4 || /e/.test(s) ? s : s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
export function clock(s) {
    s = Math.max(0, Math.floor(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0');
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
