// Checks the rules of the body, the ward and the hospital side against worked examples.   node test/rules.js
require('../engine.js'); require('../hospital.js');
const play = require('./outbreak.js'), O = globalThis.RogueOutbreak;
const assert = require('assert'), C = globalThis.RogueFlora, M = globalThis.RogueBody, B = globalThis.RogueBio, H = globalThis.RogueHospital;
const near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(2)}, expected about ${b}`);
const DT = 1 / 20, still = { x: 0, y: 0 };
// a quiet patient: no squads, no hospital, no bosses, so one rule can be watched at a time
function lab(org, level, traits) {
  const s = C.newGame(level || 0, org, 11); s.traits.push(...(traits || []));
  Object.assign(s, { squadAt: 1e9, macAt: 1e9, careAt: 1e9, scanAt: 1e9, carAt: 1e9, opAt: 1e9, bossAt: 1e9 }); s.lv = { ...s.lv, first: 1e9 }; s.cells = []; return s;
}
const run = (s, sec, each) => { for (let t = 0; t < sec && !s.over; t += DT) { s.health = 100; s.draft = null; s.cells = []; each && each(s, t); C.tick(s, DT, still); s.ev.length = 0; } return s; };
const inBlood = s => { const v = M.SEGS[Math.floor(M.SEGS.length / 2)]; s.sw.x = v.x1; s.sw.y = v.y1; s.sw.inV = true; s.sep = 0; };
const base = (s, id, n) => (s.bases[id] = { id, n, home: false, sh: 0, shMax: 0, low: false, wall: 0, born: s.t, sleep: 0, ban: 0, hit: 0, tag: 0, emb: 1e9, said: 0 });
// plays hospital case 2, the catheter. plan is what to choose, in order; then keep going. The usual doctor reads the history
const LG = ['blac', 'pbp2a', 'erm', 'vanA', 'cfr', 'efflux', 'toxin', 'phase', 'nuclease', 'fh'];
// the pneumonia case, played by someone who does what teams usually do unless o says otherwise
function lung(genes, o = {}) {
  const s = H.newCase('lung', genes); let n = 0; s.low = 99; const first = o.first || (/more likely/.test(H.clue(s)) ? 'trio' : 'duo');
  while (!s.over && n++ < 20000) {
    s.low = Math.min(s.low, s.hp);
    if (s.view === 'run') H.step(s, .1); else if (s.view === 'xray') H.xray(s, 0, 0, true); else if (s.view === 'scope') H.stain(s, 'dip'); else if (s.view === 'plate') s.view = 'verdict'; else if (s.view === 'verdict') H.settle(s, o.final || H.best(s) || 'hold');
    else { const l = H.options(s).map(x => x.id); H.choose(s, ['oxygen', 'culture'].concat(!s.drug && s.t >= (o.wait || 0) ? [first] : [], 'fluid', o.icu === false ? [] : ['icu'], s.t < 3 || s.temp > 38.2 ? ['film'] : [], 'keep', 'wait').find(x => l.includes(x))); }
  }
  return s;
}
function tube(genes, o = {}) {
  const s = H.newCase('tube', genes, o.org, o.need), P = (o.plan || []).slice(), usual = !o.plan;
  for (let n = 0; !s.over && n < 9000; n++) {
    if (s.view === 'run') { H.step(s, .1); continue; }
    if (s.view === 'urine') H.urine(s, H.spots(s).includes(o.spot) ? o.spot : H.cleanest(s)); else if (s.view === 'scope') H.stain(s, 'rod'); else if (s.view === 'plate') s.view = 'verdict';
    else if (s.view === 'verdict') H.settle(s, o.final || H.verdict(s).opts.find(x => x.u[0] === 'use').id);
    else { const open = H.options(s).map(x => x.id), want = usual ? ['fluid', s.need ? 'swap' : 'out'].concat(s.drug ? [] : [/no antibiotics/.test(H.clue(s)) ? 'ceftriaxone' : 'mero']) : [P.shift()]; H.choose(s, want.concat('keep', 'wait').find(id => open.includes(id))); }
  }
  return s;
}
// plays case 4 to the end. o: line (hour the drip line comes out), look (hour the search starts), scan (what gets scanned first), early and final (drugs), fix
const BG = ['pbp2a', 'vanA', 'cfr', 'gyrA', 'parC', 'toxin', 'capsule', 'adhesin', 'coag', 'biofilm'];
function blood(genes, o = {}) {
  const s = H.newCase('blood', genes, null, o.need || 'spine'); let looked = -99, wrong = o.scan; s.low = 100;
  for (let n = 0; !s.over && n < 30000; n++) {
    s.low = Math.min(s.low, s.hp); if (s.view === 'run') { H.step(s, .1); continue; }
    if (s.view === 'body') { const hot = s.t >= 20 && !s.fixed, k = wrong || s.need; if (hot) { wrong = null; H.scan(s, k); } else { H.feel(s, 'heart'); H.leave(s); } }
    else if (s.view === 'scan') H.spotIt(s, 0, 0, 1); else if (s.view === 'scope') H.stain(s, 'clu'); else if (s.view === 'plate') s.view = 'verdict';
    else if (s.view === 'verdict') H.settle(s, o.final || (o.refuse && 'cefazolin') || H.verdict(s).opts.find(x => x.u[0] === 'use').id);
    else { const open = H.options(s).map(x => x.id), t = s.t, w = [t >= (o.line || 0) && 'out', o.fix !== false && 'fix', o.phage !== false && 'phage', o.early !== false && s.stage < 5 && s.stage && 'vanc', 'fluid', 'draw', t >= (o.look || 0) && t - looked > 5 && 'search', 'keep'].find(x => x && open.includes(x)); if (w === 'search') looked = t; H.choose(s, w); }
  }
  return s;
}
// plays hospital case 1 to the end with one way of choosing
function treat(genes, how) {
  const s = H.newCase('wound', genes), guess = genes.includes('pbp2a') || genes.includes('vanA') ? 'vanc' : 'cefazolin';
  for (let n = 0; !s.over && n < 200;) {
    if (s.view === 'run') { H.step(s, .1); continue; } n++;
    if (s.view === 'scope') H.stain(s, 'clu'); else if (s.view === 'plate') s.view = 'verdict'; else if (s.view === 'drain') H.cut(s, .9);
    else if (s.view === 'verdict') H.settle(s, how === 'stubborn' || how === 'patch' ? 'cefazolin' : H.verdict(s).opts.find(o => o.u[0] === 'use').id);
    else {
      const drug = s.drug ? [] : [['stubborn', 'nodrain', 'patch'].includes(how) ? 'cefazolin' : guess];
      const want = { wait: ['wait'], late: s.t < 20 ? ['wait'] : ['fluid', 'drain', ...drug, 'clean'], nodrain: ['fluid', ...drug], stubborn: ['fluid', 'drain', ...drug], patch: ['fluid', 'drain', ...drug, 'clean'], usual: ['fluid', 'drain', ...(s.stage >= 2 ? drug : []), 'clean'] }[how].concat('keep');
      const open = H.options(s).map(o => o.id); H.choose(s, want.find(id => open.includes(id)));
    }
  }
  return s;
}
const tests = {
  'an unprotected swarm in the blood is fully tagged in about 12 s, or 6 s with full antibody'() {
    for (const [ab, want] of [[0, 11.8], [1, 5.6]]) { const s = lab('saureus'); let at = 0; run(s, 20, (s, t) => { inBlood(s); s.ab = ab; if (!at && s.sw.tag >= 1) at = t; }); near(at, want, .5, `antibody ${ab}`); }
  },
  'nothing tags or attacks you on an open surface'() { const s = lab('saureus'); run(s, 60); assert.strictEqual(s.sw.tag, 0); const b = base(s, 'wound', 60); run(s, 60); assert.strictEqual(b.tag, 0); assert.strictEqual(C.noise(s, b), 0); },
  'Gram-negatives burst; Gram-positives and a long O-antigen do not'() {
    for (const [org, lv, tr, bursts] of [['ecoli', 1, [], true], ['paer', 1, [], true], ['ecoli', 1, ['oag'], false], ['saureus', 0, [], false], ['sepi', 0, [], false], ['spneumo', 2, [], false]]) {
      const s = lab(org, lv, tr); const b = base(s, 'liver', 60); run(s, 90, s => { inBlood(s); s.ab = 1; s.sw.n = 40; }); assert.strictEqual(s.toll.mac9 > 5, bursts, `${org} ${tr}: ${s.toll.mac9}`); assert(b.tag > .5); }
  },
  'a tagged swarm draws neutrophils from further off, and they bite; an open surface hides you'() {
    const chased = (tag, traits, surface) => { const s = lab('saureus', 0, traits), n = M.NICHE[surface ? 'wound' : 'liver'], w = s.sw; w.x = n.x; w.y = n.y; w.n = 40;
      s.cells = [{ k: 'n', x: n.x + 280, y: n.y, vx: 0, vy: 0, hp: 2, t: 3, a: 0, tgt: 'liver', st: 'fight', pi: 0, bite: 0, stun: 0, id: 1, life: 60 }];
      const n0 = s.toll.neut; for (let i = 0; i < 100; i++) { w.tag = tag; w.n = 40; C.tick(s, DT, still); } return s.toll.neut > n0; };
    assert.deepStrictEqual([chased(.9), chased(0), chased(.9, ['chips']), chased(.9, [], true)], [true, false, false, false]);
  },
  'the brain has almost no complement, the liver plenty'() { const s = lab('saureus', 2), a = base(s, 'mening', 50), b = base(s, 'liver', 50); run(s, 120); assert(a.tag < .06 && b.tag > .4, `${a.tag} ${b.tag}`); },
  'a dose goes in at the arm, reaches the heart, then the body'() {
    const s = lab('saureus'); s.doc.on = true; s.doc.drugs = ['cefazolin']; s.doc.due = { cefazolin: 0 }; C.tick(s, DT, still);
    const f = s.doses[0], p = C.doseAt(f); assert(Math.hypot(p.x - 4380, p.y - 3643) < 120, 'starts at the drip'); let last = p, heart = 0;
    while (C.doseAt(f).reach < 0) { last = C.doseAt(f); C.tick(s, DT, still); heart = f.t; } assert(Math.hypot(last.x - 2720, last.y - 2640) < 420, `arrives at the heart: ${last.x},${last.y}`); near(heart, 4.1, .3, 'seconds to the heart');
  },
  'each drug keeps its own timetable, and the chart agrees'() {
    for (const [d, secs] of [['cefazolin', 13.33], ['vanc', 20], ['ceftriaxone', 40]]) { const s = lab('saureus'); s.doc.on = true; s.doc.drugs = [d]; s.doc.due = { [d]: 0 }; const at = []; let n = 0; run(s, 170, s => { if (s.doc.mar.length > n) { n = s.doc.mar.length; at.push(s.t); } }); for (let i = 1; i < at.length; i++) near(at[i] - at[i - 1], secs, .11, d);
      const h = m => { const [, a, b, c] = m.at.match(/Day (\d+) (\d+):(\d+)/).map(Number); return a * 24 + b + c / 60; }, l = s.doc.mar; for (let i = 1; i < l.length; i++) near(h(l[i]) - h(l[i - 1]), B.DRUGS[d].q, .1, `${d} chart hours`); }
  },
  'cefazolin at village strength takes about 16% of a well-fed base per dose, and 40% a day'() {
    for (const [d, per] of [['cefazolin', .16], ['ceftriaxone', .42]]) { const s = lab('saureus'); const b = base(s, 'lungLu', 80); s.doc.on = true; s.doc.drugs = [d]; s.doc.due = { [d]: 0 }; const t0 = s.toll.drug; run(s, 12, s => { b.n = 80; b.tag = 0; s.sw.n = 5; s.sw.x = 1570; s.sw.y = 5470; }); near(1 - Math.exp(-(s.toll.drug - t0) / 80), per, .03, d); }
  },
  'a drug you resist does nothing, even to your slime, and a dose keeps the strength it was given at'() {
    const s = lab('sepi', 0, ['pbp2a']), b = base(s, 'lungLu', 80); s.doc.on = true; s.doc.drugs = ['cefazolin']; s.doc.due = { cefazolin: 0 }; s.sw.x = 1570; s.sw.y = 5470; run(s, 60); assert.strictEqual(s.toll.drug, 0); near(b.sh, b.shMax, .5, 'shield');
    const kills = add => { const s = lab('saureus'); base(s, 'lungLu', 80); s.doc.on = true; s.doc.drugs = ['ceftriaxone']; s.doc.due = { ceftriaxone: 0 }; run(s, 12, (s, t) => { if (add && t > 3) { s.doc.drugs = ['ceftriaxone', 'vanc']; s.doc.due.vanc = 1e9; } }); return s.toll.drug; };
    near(kills(true), kills(false), 1e-6, 'same dose, second drug ordered');
  },
  'bursting on a base costs what it shows'() {
    const s = lab('ecoli', 1), b = base(s, 'liver', 130); s.sw.x = 1570; s.sw.y = 5470; const n0 = s.toll.mac9; let shown = 0; run(s, 240, s => { s.ab = 1; }); const push = s.ev.push; s.ev.push = function (e) { if (e.k === 'holed') shown++; return push.apply(this, arguments); }; const n1 = s.toll.mac9; run(s, 240, s => { s.ab = 1; });
    const cost = s.toll.mac9 - n1; assert(cost > 60, `cells lost ${cost}`); assert(Math.abs(shown / cost - 1) < .3, `${shown} shown, ${cost} lost`); assert(b.n > 30 && b.n < 110, `base ${b.n}`);
  },
  'roles take 25 cells and 8 seconds, and open surfaces only take a nursery'() {
    const s = lab('saureus'), b = base(s, 'thigh', 24), w = base(s, 'wound', 60); assert(!C.setRole(s, 'thigh', 'toxin')); b.n = 30; assert(C.setRole(s, 'thigh', 'toxin')); run(s, 7.8); assert.strictEqual(C.roleOf(b), null); run(s, .4); assert.strictEqual(C.roleOf(b), 'toxin');
    assert(!C.setRole(s, 'wound', 'decoy') && C.setRole(s, 'wound', 'nursery')); C.toggleLow(s, 'thigh'); assert.strictEqual(C.roleOf(b), 'reservoir'); C.toggleLow(s, 'thigh'); assert.strictEqual(C.roleOf(b), 'toxin');
  },
  'a nursery grows from 25 to 80 cells in about 19 s instead of 36'() {
    const secs = r => { const s = lab('saureus'), b = base(s, 'thigh', 25); b.role = r; let at = 0; run(s, 60, (s, t) => { s.sw.x = 1570; s.sw.y = 5470; if (!at && b.n >= 80) at = t; }); return at; }; near(secs('nursery'), 19, 1.5, 'nursery'); near(secs(null), 36, 1.5, 'ordinary');
  },
  'a toxin factory in the lung makes level 5 sicker, and spreads you faster'() {
    const go = r => { const s = lab('saureus', 4); let rate = 0; const l = [base(s, 'wound', 90), base(s, 'lungRu', 90), base(s, 'thigh', 90)]; l[1].role = r; for (let t = 0; t < 180; t += DT) { for (const b of l) b.n = 90; s.sw.n = 30; s.sw.inV = false; s.sep = 0; s.draft = null; s.cells = []; C.tick(s, DT, still); s.ev.length = 0; } return [s.health, s.dtr * 60]; };
    const a = go(null), b = go('toxin'); near(a[0], 90, 3, 'health'); near(b[0], 45, 4, 'health, toxin'); near(a[1], 2.2, .4, 'spread'); near(b[1], 5.3, .6, 'spread, toxin');
  },
  'a 40-cell decoy outshouts a full liver, fools two squads, and works again after 60 s'() {
    const s = lab('saureus', 1), a = base(s, 'liver', 100), b = base(s, 'thigh', 40); near(C.noise(s, a), 85, 1, 'liver'); near(C.noise(s, b), 34, 1, 'thigh'); b.role = 'decoy'; near(C.noise(s, b), 102, 1, 'decoy');
    const watch = s => { a.n = 100; b.n = 40; a.tag = b.tag = 0; s.sw.x = 1570; s.sw.y = 5470; s.cells = []; };
    for (let i = 0; i < 3; i++) { s.squadAt = s.t; run(s, .2, watch); s.squadAt = 1e9; } const said = s.log.filter(l => l.text.includes('neutrophils sent')).map(l => l.text.includes('liver') ? 'liver' : 'thigh'); assert.deepStrictEqual(said, ['thigh', 'thigh', 'liver']);
    run(s, 40, watch); a.n = b.n = 0; b.n = 40; s.bases.liver.n = 0; s.squadAt = s.t; run(s, .2); s.squadAt = 1e9; run(s, 40, watch); assert(C.worn(b), 'a squad restarts the rest');
    run(s, 21, watch); near(C.noise(s, b), 102, 1, 'rested decoy'); b.fool = 1; b.foolT = s.t; run(s, 61, watch); assert.strictEqual(b.fool, 0);
  },
  'a base hidden for 90 s is found if the patient stays ill, and waking it first dodges the search'() {
    const go = (wake, level) => { const s = lab('saureus', level); const b = base(s, 'thigh', 60); s.doc.on = true; s.doc.since = 0; s.doc.drugs = []; C.toggleLow(s, 'thigh'); let asked = 0; for (let t = 0; t < 125; t += DT) { s.health = 60; s.draft = null; s.cells = []; s.opAt = 1e9; if (!s.intents.some(i => i.kind === 'hunt')) { if (!asked) b.n = 60; } else if (!asked) { asked = s.t; if (wake) C.toggleLow(s, 'thigh'); } C.tick(s, DT, still); s.ev.length = 0; } return [asked, s.toll.scan, b.low]; };
    const found = go(false, 1), dodged = go(true, 1), village = go(false, 0); assert(found[0] > 85 && found[1] > 40 && !found[2], String(found)); assert(dodged[0] && !dodged[1], String(dodged)); assert(!village[0] && village[2], String(village));
  },
  'waking a reservoir for a moment does not reset the search, and open surfaces are never searched'() {
    const s = lab('saureus', 1), b = base(s, 'thigh', 60), w = base(s, 'wound', 90); C.toggleLow(s, 'thigh'); C.toggleLow(s, 'wound'); const quiet = s => { s.cells = []; s.draft = null; };
    run(s, 100, quiet); assert.strictEqual(C.lurker(s), b); C.toggleLow(s, 'thigh'); run(s, .1, quiet); assert(!C.lurker(s)); C.toggleLow(s, 'thigh'); assert.strictEqual(C.lurker(s), b); C.toggleLow(s, 'thigh'); run(s, 40, quiet); C.toggleLow(s, 'thigh'); assert(!C.lurker(s));
  },
  'the listed causes add up to what the patient really loses, and the worst comes first'() {
    const s = lab('saureus', 3), a = base(s, 'lungRu', 80), b = base(s, 'thigh', 60); a.role = 'toxin'; s.sep = 1; s.shock = true; s.health = 80; const h0 = s.health; let sum = 0;
    for (let i = 0; i < 200; i++) { a.n = 80; b.n = 60; s.sep = 1; s.cells = []; s.draft = null; C.tick(s, DT, still); s.ev.length = 0; sum += s.why.net / 60 * DT; }
    near(s.health - h0, sum, .05, 'health change'); assert.deepStrictEqual(s.why.by.map(x => x.id), ['sepsis', 'lungRu', 'thigh']); near(s.why.net, s.why.heal - s.why.by.reduce((t, x) => t + x.v, 0), .01, 'net');
  },
  'harm that has healed is not blamed for a death, and a well patient is steady'() {
    const s = lab('saureus'), a = base(s, 'thigh', 30), hold = (sec, f) => { for (let i = 0; i < sec / DT; i++) { a.n = 30; f && f(); s.cells = []; s.draft = null; C.tick(s, DT, still); s.ev.length = 0; } };
    hold(300); assert.strictEqual(s.health, 100); assert.strictEqual(s.why.net, 0); assert(!(s.cause.thigh > .1), `thigh ${s.cause.thigh}`);
    hold(30, () => { s.sep = 1; s.shock = true; }); assert(s.cause.sepsis > s.cause.thigh, JSON.stringify(s.cause)); near(Object.values(s.cause).reduce((x, y) => x + y, 0), 100 - s.health, .1, 'causes');
  },
  // the hospital side: a doctor who makes the usual choices, and four who do not
  'the genes you evolved decide which drugs the hospital can use'() {
    const w = t => H.working(H.newCase('wound', t)).join(' ');
    assert.strictEqual(w([]), 'cefazolin vanc linezolid'); assert.strictEqual(w(['pbp2a']), 'vanc linezolid'); assert.strictEqual(w(['pbp2a', 'vanA', 'cfr']), 'cipro'); assert.strictEqual(w(['pbp2a', 'vanA', 'cfr', 'gyrA', 'parC']), '');
  },
  'usual choices save the patient from every strain, within twelve days'() {
    const T = ['pbp2a', 'vanA', 'cfr', 'gyrA', 'parC', 'toxin', 'capsule', 'biofilm'];
    for (let m = 0; m < 256; m++) { const tr = T.filter((x, i) => m >> i & 1), s = treat(tr, 'usual'); assert(s.over === 'well' && s.t < 288, `${tr.join('+')}: ${s.over} after ${Math.round(s.t)} h`); }
  },
  'waiting, never draining, or keeping a drug that fails loses the patient'() {
    for (const tr of [[], ['pbp2a']]) for (const how of ['wait', 'nodrain']) assert.strictEqual(treat(tr, how).over, 'dead', `${tr} ${how}`);
    for (const tr of [['pbp2a'], ['pbp2a', 'vanA']]) assert.strictEqual(treat(tr, 'stubborn').over, 'dead', `${tr}`);
    assert.strictEqual(treat([], 'late').over, 'well');   // one lost day can still be turned around
  },

  'the usual choices save the catheter patient from any strain'() {
    const R = ['esbl', 'kpc', 'ndm', 'gyrA', 'parC', 'ame', 'mcr'], O = ['toxin', 'capsule', 'biofilm', 'oag', 'adhesin'];
    for (const org of ['ecoli', 'paer']) for (let m = 0; m < 128; m++) for (const extra of [[], O]) { const need = !!(m & 1) !== !!extra.length, tr = R.filter((x, i) => m >> i & 1).concat(extra), s = tube(tr, { org, need }); assert(s.over === 'well' && s.t < 288, `${org} ${tr.join('+')}: ${s.over} after ${Math.round(s.t)} h`); }
  },
  'a drug alone cannot clear the catheter case while the old tube stays in'() {
    const fine = tube([]), stuck = tube([], { plan: ['ceftriaxone', 'sample'] }), late = tube([], { plan: ['wait', 'out', 'ceftriaxone'] });
    assert(fine.over === 'well' && fine.t < 72, `${fine.over} ${fine.t}`); assert(stuck.over === 'dead' && stuck.tube === 'old' && H.works(stuck, stuck.drug) > 0); assert.strictEqual(late.over, 'well'); assert.strictEqual(tube([], { plan: Array(9).fill('wait') }).over, 'dead');
  },
  'a patient who still needs the tube cannot go without one'() {
    const E = ['esbl', 'gyrA', 'parC']; assert.strictEqual(tube(E, { need: true, plan: ['out', 'mero'] }).over, 'dead');
    const s = tube(E, { need: true, plan: ['out', 'mero', 'swap'] }); assert(s.over === 'well' && s.log.some(l => /can’t empty/.test(l[1])));
    assert.strictEqual(tube(E, { need: true, plan: ['swap', 'ceftriaxone'], final: 'ceftriaxone' }).over, 'dead');
  },
  'the clock never runs on without asking after a sample is rejected'() {
    for (const [org, tr, d] of [['ecoli', ['esbl', 'gyrA', 'parC'], 'ceftriaxone'], ['paer', [], 'cipro']]) {
      const s = H.newCase('tube', tr, org, true); let gap = 0, worst = 0, n = 0; H.choose(s, 'swap'); H.urine(s, 'bag');
      while (!s.over && n++ < 6000) { if (s.view === 'run') { H.step(s, .1); worst = Math.max(worst, gap += .1); continue; } gap = 0; if (s.view === 'scope') H.stain(s, 'rod'); else H.choose(s, H.options(s).some(x => x.id === d) ? d : 'keep'); }
      assert(worst <= 40, `${org}: ${Math.round(worst)} h without a question`);
    }
  },
  'the nurse only takes urine from somewhere that exists'() {
    const s = H.newCase('tube', []); H.choose(s, 'ceftriaxone'); while (s.view === 'run') H.step(s, .1); H.choose(s, 'sample'); assert.strictEqual(H.cleanest(s), 'old');
    const q = H.newCase('tube', [], 'ecoli', true); H.choose(q, 'out'); assert(!H.spots(q).includes('new'));   // nobody who can't pass urine can fill a cup
  },
  'the usual choices save the pneumonia patient from any strain'() {
    for (let m = 0; m < 1024; m += 7) { const s = lung(LG.filter((g, i) => m >> i & 1)); assert.strictEqual(s.over, 'well', s.traits.join('+')); }
  },
  'in sepsis, waiting for the lab report costs days and health, and kills without intensive care'() {
    assert.strictEqual(lung([], { wait: 48, icu: false }).over, 'dead'); assert.strictEqual(lung([], { wait: 999, icu: false }).over, 'dead');
    const soon = lung([]), late = lung([], { wait: 48 }); assert(soon.low > late.low + 10 && soon.t + 36 < late.t, `${soon.low} ${late.low} ${soon.t} ${late.t}`);
  },
  'a resistant pneumonia needs the right drug or intensive care'() {
    assert.strictEqual(lung(['pbp2a', 'erm'], { first: 'duo', icu: false }).over, 'dead');
    const right = lung(['pbp2a', 'erm']), wrong = lung(['pbp2a', 'erm'], { first: 'duo', final: 'ceftriaxone' }); assert(right.low > wrong.low + 20 && right.t * 1.5 < wrong.t, `${right.low} ${wrong.low} ${right.t} ${wrong.t}`);
  },
  'a tap anywhere in the visible fluid drains it, and one in the lung above does not'() {
    for (const need of [false, true]) for (let dx = -64; dx <= 64; dx += 16) for (const y of [205, 215, 228, 160]) {
      const s = H.newCase('lung', [], null, need); Object.assign(s, { placed: true, pus: true, drug: 'duo', t: 60, view: 'xray' }); H.xray(s, H.film(s).x + dx, y); assert.strictEqual(s.drained, y > 160, `${dx} ${y}`);
    }
  },
  'rescues stay on offer until they are used'() {
    const s = H.newCase('lung', ['pbp2a']); Object.assign(s, { full: true, bp: 90, hp: 20, t: 17, sent: 0 }); s.why = 'review'; assert(H.options(s).some(o => o.id === 'icu'));
    const q = H.newCase('lung', ['blac', 'pbp2a', 'erm', 'vanA', 'cfr']); Object.assign(q, { stage: 5, drug: 'vanc', t: 60, sent: 0 }); assert(H.options(q).some(o => o.id === 'hold')); H.choose(q, 'hold'); q.view = 'decide'; assert(!H.options(q).some(o => o.id === 'hold'));
  },
  'the usual choices save the blood infection patient from any strain, wherever it hides'() {
    for (let m = 0; m < 1024; m += 5) for (const need of ['heart', 'spine', 'knee']) { const s = blood(BG.filter((g, i) => m >> i & 1), { need }); assert(s.over === 'well' && s.fixed, `${need} ${s.traits.join('+')}: ${s.over}`); }
  },
  'the right drug alone loses while the line stays in or the hiding place is left'() {
    for (const g of [[], ['pbp2a']]) for (const o of [{ line: 1e9 }, { look: 1e9 }, { fix: false }]) assert.strictEqual(blood(g, o).over, 'dead', `${g} ${Object.keys(o)}`);
    assert.strictEqual(blood(['pbp2a'], { early: false, final: 'cefazolin' }).over, 'dead');
  },
  'one wrong scan, a late search or no early drug change can still be turned around'() {
    for (const g of [['pbp2a'], ['pbp2a', 'vanA', 'toxin', 'adhesin']]) assert.strictEqual(blood(g, { need: 'heart', scan: 'spine' }).over, 'well', String(g));
    const soon = blood(['pbp2a']); for (const o of [{ look: 60 }, { early: false }]) { const s = blood(['pbp2a'], o); assert(s.over === 'well' && s.t > soon.t + 12, `${Object.keys(o)} ${s.over} ${s.t} ${soon.t}`); }
  },
  'phages stay on offer when no drug works, and turning them down at first is not fatal'() {
    for (const need of ['heart', 'spine', 'knee']) { const s = blood(BG.slice(0, 5), { need, refuse: true }); assert(s.phage && s.over === 'well', `${need} ${s.over}`); }
    assert.strictEqual(blood(BG.slice(0, 5), { phage: false, final: 'cefazolin' }).over, 'dead');
  },
  'a scan still comes up if something else interrupts it'() {
    const s = H.newCase('blood', ['pbp2a'], null, 'heart'); H.choose(s, 'out'); while (s.view === 'run') H.step(s, .1); H.stain(s, 'clu'); H.choose(s, 'search'); H.scan(s, 'heart'); const seen = [];
    for (let n = 0; s.view !== 'scan' && n < 400; n++) { if (s.view === 'run') H.step(s, .1); else { seen.push(s.view); assert(!H.options(s).some(o => o.id === 'search')); H.choose(s, 'keep'); } } assert(s.view === 'scan' && seen.length, `${s.view} ${seen}`);
  },
  'leaving an examination says what was really checked'() {
    const go = (t, l) => { const s = H.newCase('blood', [], null, 'spine'); s.t = t; s.stage = 5; H.choose(s, 'search'); for (const k of l) H.feel(s, k); H.leave(s); return s; }, all = ['line', 'heart', 'belly', 'spine', 'knee'];
    const none = go(25, []); assert(none.view === 'decide' && !none.log.some(l => /Examined/.test(l[1])) && none.t === 25); assert(/something new/.test(go(20.2, all).say[1])); assert(/Nothing new yet/.test(go(5, all).say[1])); assert(/2 places/.test(go(25, ['heart', 'knee']).say[1]));
  },
  'a new finding only shows at the hiding place, and a scan finds nothing anywhere else'() {
    for (const need of ['heart', 'spine', 'knee']) for (const k of ['heart', 'spine', 'knee']) { const s = H.newCase('blood', [], null, need), n = H.SITE[k].feel; s.t = 30; assert.strictEqual(H.feel(s, k) === n[0], k === need); s.view = 'scan'; s.scan = k; H.spotIt(s, ...H.SITE[k].spots[0]); assert.strictEqual(s.found, k === need); }
    const s = H.newCase('blood', [], null, 'spine'); s.view = 'scan'; s.scan = 'spine'; H.spotIt(s, 60, 60); assert(!s.found && s.wrong === 'miss');
  },
  'urine from the bag is rejected and costs a day'() {
    const a = tube([]), b = tube([], { spot: 'bag', plan: ['out', 'ceftriaxone', 'sample'] }); assert(b.log.some(l => /rejected/.test(l[1])) && b.over === 'well' && b.t > a.t + 20, `${a.t} ${b.t}`);
  },
  'feedback does not praise a missed drain, or blame a drug that was never given'() {
    const s = H.newCase('wound', []); H.choose(s, 'drain'); H.cut(s, .43); while (s.view === 'run') H.step(s, .1); assert(/missed/.test(s.say[2]) && H.options(s).some(o => o.id === 'drain'), s.say[2]);
    const q = H.newCase('wound', ['pbp2a', 'capsule', 'toxin']); H.choose(q, 'drain'); H.cut(q, .5); while (q.view === 'run') H.step(q, .1); H.choose(q, 'keep'); while (q.view === 'run') H.step(q, .1); H.stain(q, 'clu'); H.choose(q, 'keep'); while (q.view === 'run') H.step(q, .1); assert(!/drug may be wrong/.test(q.say[2]), q.say[2]);
  },
  'the right drug beats the wrong drug plus repeat surgery'() {
    const a = treat(['pbp2a'], 'usual'), b = treat(['pbp2a'], 'patch'); assert(a.over === 'well' && a.t < b.t - 12 && a.hp >= b.hp, `${a.t} ${b.t}`);
  },
  'outbreak: fewer than 6 cells never settle on a new patient'() {
    const s = O.newGame('saureus', [], 5); s.car.forEach(c => { c.hot = c.left = 0; }); s.ride = 0; const c = s.car[0]; c.st = 'stop'; c.t = 3; c.plan = [{ bed: 1 }, { bed: 2 }]; c.dropped = false;
    c.cells = 11; assert(!O.canPlant(s) && !O.plant(s) && s.beds[1].load === 0); c.cells = 12; assert(O.plant(s) && s.beds[1].load === 6 && s.reached === 2 && s.eps[1].via === 'hand');
  },
  'outbreak: washed-off Pseudomonas lives in the drain, and staph does not'() {
    const wash = (org, k) => { const s = O.newGame(org, [], 5), c = s.car[0]; s.ride = 0; c.cells = 30; c.plan = [k]; c.path = []; for (let i = 0; i < 80 && s.ride === 0; i++) O.step(s, .05); assert.strictEqual(s.ride, -1); return s.sinks[0]; };
    assert(wash('paer', { sink: 0 }) > 10); assert.strictEqual(wash('saureus', { sink: 0 }), 0);
  },
  'outbreak: a resisted drug leaves an ill patient ill until the lab report changes it'() {
    const s = O.newGame('saureus', ['pbp2a'], 5), b = s.beds[5]; b.load = 60; b.mode = 'ill'; b.known = true; b.illAt = s.t; s.outAt = 1e9; s.rooms = [{ load: 1e6, mode: 'quiet' }, { load: 1e6, mode: 'quiet' }];
    let n = 0; while (s.drug === 0 && n++ < 2000) O.step(s, .05); assert(s.drug === 1 && b.load > 30 && s.t > 2 * O.DAY, `${s.drug} ${b.load} ${s.t}`); const was = b.load; for (let i = 0; i < 200; i++) O.step(s, .05); assert(was - b.load > 20);
  },
  'outbreak: lying low hides most carriers from a swab round'() {
    let low = 0, open = 0; for (let n = 1; n <= 30; n++) for (const hide of [0, 1]) { const s = O.newGame('saureus', [], n * 77); s.found = 2; s.outAt = 1e9; s.beds.slice(4, 8).forEach(b => { b.load = 50; }); if (hide) O.hideBay(s, 1); s.next = { k: 'swab', bay: 1, at: 1 }; for (let i = 0; i < 900; i++) { O.step(s, .05); s.draft = null; } if (hide) low += s.found; else open += s.found; }
    assert(low < open * .5, `${low} ${open}`);
  },
  'outbreak: calming a feverish patient does not cancel their test'() {
    const s = O.newGame('saureus', [], 5); s.outAt = 1e9; s.evAt = 1e9; s.beds[5].load = 60; O.setMode(s, 5, 'ill'); for (let i = 0; i < 100; i++) O.step(s, .05); O.setMode(s, 5, 'quiet'); for (let i = 0; i < 600 && !s.found; i++) O.step(s, .05); assert.strictEqual(s.found, 1);
  },
  'outbreak: a few cells left on the trolley do not block a full bed'() {
    const s = O.newGame('saureus', [], 5), c = s.car[3]; s.beds[5].load = 100; c.st = 'stop'; c.t = 3; c.plan = [{ bed: 5 }]; c.left = 8; assert(O.canClimb(s, c) > 25); c.st = 'walk'; assert.strictEqual(O.canClimb(s, c), 8);
  },
  'outbreak: a saved game carries on exactly the same'() {
    const s = O.newGame('paer', ['biofilm'], 9), go = (s, n) => { for (let i = 0; i < n; i++) { if (s.draft) O.take(s, s.draft[0]); if (i % 12 === 0) O.act(s); O.step(s, .05); s.ev.length = 0; } }; go(s, 2400); const t = JSON.parse(JSON.stringify(s)); go(s, 2400); go(t, 2400); assert.strictEqual(JSON.stringify(t), JSON.stringify(s));
  },
  'outbreak: reading the routes wins most games, and pressing the button does not'() {
    for (const org of ['saureus', 'paer']) { const won = k => Array.from({ length: 10 }, (_, i) => play(org, k, (i + 1) * 7919)).filter(s => s.over === 'win').length, a = won('reader'), b = won('button'); assert(a >= 5 && b <= 2, `${org} ${a} ${b}`); }
  },
  'from level 5 a single room ends the game on its day'() { const s = lab('saureus', 4); base(s, 'wound', 60); s.t = s.lv.room * C.DAY - 1; run(s, .5); assert(!s.over); run(s, 1); assert.strictEqual(s.over, 'isolated'); },
  'a base on the drip line is hit first, and slime protects it'() {
    const lost = tr => { const s = lab('sepi', 0, tr); s.traits = s.traits.filter(t => t !== 'biofilm' || tr.includes('biofilm')); const l = base(s, 'line', 60), g = base(s, 'lungLu', 60); s.doc.on = true; s.doc.drugs = ['vanc']; s.doc.due = { vanc: 0 }; run(s, 3); const early = g.n; run(s, 4); assert(early >= 60, 'the lung is not hit yet'); return 60 - l.n; };
    const bare = lost([]), slime = lost(['biofilm']); assert(bare > 5 && slime < bare / 2, `${bare} ${slime}`);
  }
};
let bad = 0; for (const k in tests) try { tests[k](); console.log('ok   ' + k); } catch (e) { bad++; console.log('FAIL ' + k + '\n     ' + e.message); }
process.exit(bad ? 1 : 0);
