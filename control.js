// Rogue Flora — stage 4, the hospital stops the outbreak. The rules, with no DOM. The ward and its floor plan come from outbreak.js.
// You can't see who carries it. Swabs, a line-up and gene fingerprints tell you, and a few team hours a day are all you have to act with.
(function (root) {
  if (!root.RogueOutbreak && typeof require !== 'undefined') require('./outbreak.js');
  const B = root.RogueBio, W = root.RogueOutbreak, { BEDS, BAY } = W;
  // CLEAR days with no new case wins.  SHUT new cases, or day LAST, closes the ward.  GRACE: people found this soon were already carrying it.  LIVE: a drain or trolley below this no longer spreads
  const DAY = 12, CLEAR = 14, SHUT = 9, LAST = 50, HOURS = 2, BANK = 6, GRACE = 3, LIVE = 10, TROLLEY = 3;
  // up  a carrier's bacteria get onto a hand, per touch   down  and off it onto the next patient   hot  days they last there   splash  a drain gets back onto a washed hand   spray  onto a bed in its bay, per day   ride  the trolley passes them on, per visit
  const RATE = { saureus: { up: .7, down: .65, hot: 1.6, ride: .3 }, paer: { up: .7, down: .65, hot: 1.6, splash: .85, spray: .2 } };
  const has = (s, g) => s.traits.includes(g), rnd = s => (s.seed = s.seed * 16807 % 2147483647) / 2147483647, pick = (s, a) => a[Math.floor(rnd(s) * a.length)], shuffle = (s, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const day = s => Math.floor(s.t / DAY) + 1, drugs = s => W.ORG[s.org].drugs, works = (s, i) => B.efficacy(s, drugs(s)[i]).e >= .5, washes = s => !!W.ORG[s.org].wash;
  const rec = (s, x, k) => { s.log.unshift({ d: day(s), x, k }); s.log.length = Math.min(s.log.length, 60); }, ev = (s, k, u, v, x, bad) => s.ev.push({ k, u, v, x, bad }), at = i => [BEDS[i].u, BEDS[i].v], did = (s, t, x, m) => s.did.push([day(s), t, x, m]);
  const place = i => i === TROLLEY ? 'the trolley' : `the sink in bay ${i + 1}`, name = id => id[0] === 'n' ? `${W.NAMES[+id[1]]}’s hands` : place(+id[1]), clearDays = s => Math.max(0, (s.t - s.clean) / DAY);

  // ---------------------------------------------------------------- the ward on day 1
  const person = s => ({ id: s.ids++, load: 0, ill: 0, known: 0, resAt: 0, hit: false, neg: 0, prior: false, gloves: false, wash: false, leave: 0, in: 0, ep: -1, look: [Math.floor(rnd(s) * 4), Math.floor(rnd(s) * 4), Math.floor(rnd(s) * 3)] });
  // carry: what stage 2 left behind. sink: the drain you lived in
  function newGame(org, traits, carry, seed) {
    const s = { v: 1, org, traits: (traits || []).slice(), seed: (seed || Date.now()) % 2147483646 + 1, t: 0, ids: 0, from: 0, ask: 'real', def: null, hours: HOURS, clean: 0, news: 0, caught: 0, stock: 0, spots: [0, 0, 0, 0], seen: [false, false, false, false], used: [0, 0, 0, 0], guard: [false, false, false], labs: [], tried: [], suspect: null, proof: 0, fixed: 0,
      rub: 0, soap: 0, cohort: 0, wipe: 0, push: 0, short: 0, shortAt: 8 * DAY, drug: 0, report: 0, retry: 0, rooms: [null, null], log: [], ev: [], did: [], eps: [], over: null, waited: 0, back: 0, resets: 0, icu: 0, mine: !!carry };
    s.src = org === 'paer' ? carry && carry.sink >= 0 ? carry.sink : Math.floor(rnd(s) * 3) : TROLLEY; s.spots[s.src] = 100;
    s.beds = BEDS.map(() => ({ ...person(s), in: 1 })); const near = shuffle(s, [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]).sort((a, b) => s.src < 3 ? (BEDS[b].b === s.src) - (BEDS[a].b === s.src) : 0), four = [5, near[0], near[1], near[s.src < 3 ? 5 : 2], near[s.src < 3 ? 8 : 3]];
    four.forEach((i, k) => { colonise(s, i, 'start', k ? 0 : -1); const b = s.beds[i]; b.load = 70 - k * 11; if (k < 2) { b.ill = s.t + .01; b.known = .01; b.leave = DAY * (washes(s) ? 10 : 6); b.prior = true; s.eps[b.ep].found = 0; } }); s.caught = 0;
    s.car = W.NAMES.map((n, k) => ({ k, n, troll: k === TROLLEY, u: W.HOME.u - 60 + k * 40, v: W.HOME.v, a: 0, plan: [], path: [], st: 'walk', t: 0, hot: 0, from: 'hand', src: -1, last: -1 })); for (const c of s.car) go(s, c);
    s.line = lineup(s); s.prints = prints(s); rec(s, `Two patients are ill with ${B.ORGS[org].short}. The lab has called infection control.`, 'r'); return s;
  }
  function colonise(s, i, via, src) { const b = s.beds[i]; b.load = 6; b.ep = s.eps.length; s.eps.push({ bed: i, id: b.id, a: s.t, z: null, via, src, found: null }); s.caught++; }
  const endEp = (s, b) => { if (b.ep >= 0) { s.eps[b.ep].z = s.t; b.ep = -1; } };
  function swapIn(s, i) { endEp(s, s.beds[i]); s.beds[i] = person(s); }

  // ---------------------------------------------------------------- the line-up: twelve recent patients, six who got it and six who didn't, and everything they might share
  const SUS = ['n0', 'n1', 'n2', 's3', 's0', 's1', 's2'];
  function lineup(s) {
    const truth = 's' + s.src, beds = () => shuffle(s, [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]).slice(0, 6), bs = [5, ...beds().slice(1), ...beds()], P = Array.from({ length: 12 }, (_, i) => ({ bed: bs[i], sick: i < 6, ill: i < 3, by: {} }));
    for (const id of SUS) { const yes = [], no = [0, 1, 2, 3, 4, 5]; if (id === truth) { yes.push(0, 1, 2, 3, 4); no.length = 0; no.push(...shuffle(s, [0, 1, 2, 3, 4, 5]).slice(0, 1)); } else { const n = 2 + Math.floor(rnd(s) * 2); yes.push(...shuffle(s, [0, 1, 2, 3, 4, 5]).slice(0, n)); shuffle(s, no); no.length = n + (rnd(s) < .5 ? 1 : 0); } yes.forEach(i => P[i].by[id] = 1); no.forEach(i => P[6 + i].by[id] = 1); }
    return P;
  }
  // who shared it: [with it, of how many, without it, of how many]. Only counting ill people hides half of them, and counting every fever adds people who never had it
  const listed = s => s.line.filter(p => s.def !== 'narrow' || p.ill || !p.sick), isCase = (s, p) => p.sick || s.def === 'wide' && s.line.indexOf(p) > 8;
  function tally(s, id) { const l = listed(s), a = l.filter(p => isCase(s, p)), b = l.filter(p => !isCase(s, p)); return [a.filter(p => p.by[id]).length, a.length, b.filter(p => p.by[id]).length, b.length]; }
  function link(s, id) {
    if (s.ask !== 'link' || !SUS.includes(id)) return false; const first = !s.suspect, good = id === 's' + s.src, t = tally(s, id), near = t[0] / t[1] - t[2] / t[3] > .25; s.suspect = id; s.ask = null;
    if (first) did(s, `Suspected ${name(id)}`, good ? 'Most people who caught it shared this, and few others did.' : near ? 'It looked likely, but the fevers you counted as cases misled you.' : 'Just as many people without it shared this, so it wasn’t a strong lead.', good ? 'y' : 'm');
    if (!s.labs.some(l => l.id === id)) { s.hours--; probe(s, id); } return true;
  }
  const relook = s => { if (s.over || s.ask || s.proof || !s.def || s.hours < 1) return false; s.ask = 'link'; return true; }, unlook = s => { if (s.ask === 'link' && s.suspect) s.ask = null; };

  // ---------------------------------------------------------------- gene fingerprints: the same strain differs by a letter or two at most
  function prints(s) {
    const ref = Array.from({ length: 16 }, () => Math.floor(rnd(s) * 4)), like = n => { const a = ref.slice(); for (const i of shuffle(s, a.map((_, i) => i)).slice(0, n)) a[i] = (a[i] + 1 + Math.floor(rnd(s) * 3)) % 4; return a; };
    const two = shuffle(s, [{ a: like(1), same: true }, { a: like(7 + Math.floor(rnd(s) * 2)), same: false }]);
    return { ref, rows: [{ who: 'A patient who got well', ...two[0] }, { who: 'A patient who went home', ...two[1] }, { who: 'src', a: like(rnd(s) < .5 ? 0 : 1), same: true }] };
  }
  function match(s, l) {   // l: which rows the player calls the same strain
    if (s.ask !== 'print') return null; const ok = s.prints.rows.map((r, i) => r.same === !!l[i]), miss = ok.filter(x => !x).length, all = !miss; s.ask = null; s.proof = s.t;
    did(s, 'Compared the gene fingerprints', all ? 'You read all three right. One patient just happened to have a different strain.' : `You missed ${['', 'one', 'two', 'all three'][miss]}. A single changed letter is still the same strain, and seven is not.`, all ? 'y' : 'm'); rec(s, `Same strain in ${place(s.src)} and in the patients. That is the source.`, 'g'); return ok;
  }

  // ---------------------------------------------------------------- the first questions
  const DEFS = { narrow: 'Only people who are ill with it', right: 'Everyone on this ward who carries it, ill or not', wide: 'Anyone in the hospital with a fever' };
  function answer(s, id) {
    if (s.ask === 'real') {
      if (id === 'yes') { did(s, 'Called it an outbreak', s.waited ? 'But it had days to spread before anyone looked.' : 'A ward that sees two a year had six in four weeks.', s.waited ? 'm' : 'y'); s.from = s.t; s.clean = s.t; s.hours = HOURS; s.ask = 'define'; return true; }
      if (s.waited) return false; s.waited = 1; did(s, 'Waited to be sure', 'Five days went by with nobody looking for the cause.', 'n'); s.ask = null; const e = s.t + DAY * 5; s.sleep = true; while (s.t < e && !s.over) step(s, .05); s.sleep = false; s.ev.length = 0; if (!s.over) s.ask = 'real'; return true;
    }
    if (s.ask !== 'define' || !DEFS[id]) return false; s.def = id; s.ask = 'link'; s.report = s.t + DAY * 1.6;
    if (id !== 'narrow') { const i = s.beds.findIndex(b => b.load >= 15 && !b.known); if (i >= 0) { s.beds[i].prior = true; found(s, i); } } if (id === 'wide') s.hours = 1;
    did(s, 'Decided who counts', { narrow: 'People who carry it and feel well were left out, so they went on spreading it.', right: 'It covers people who feel well, and leaves out people with other illnesses.', wide: 'Most fevers were something else, and checking them used up the first day.' }[id], id === 'right' ? 'y' : 'm'); return true;
  }

  // ---------------------------------------------------------------- staff on their rounds
  const comp = s => Math.max(.1, Math.min(.92, .4 + (s.rub ? .15 : 0) + (s.soap ? .15 : 0) + (s.push > s.t ? .2 : 0) - (s.short > s.t ? .2 : 0))), atSink = s => s.soap ? s.rub ? .5 : .85 : s.rub ? .1 : .55;
  function fill(s, c) {
    while (c.plan.length < 3) { const lb = [...c.plan].reverse().find(p => p.bed != null), L = lb ? lb.bed : c.last, own = s.cohort && !c.troll; let i; do { const b = own ? c.k : L >= 0 && rnd(s) < .5 ? BEDS[L].b : Math.floor(rnd(s) * 3); i = b * 4 + Math.floor(rnd(s) * 4); } while (i === L);
      c.plan.push({ bed: i }); if (c.troll) { if (s.wipe) c.plan.push({ wipe: i }); } else if (rnd(s) < comp(s)) c.plan.push(rnd(s) < atSink(s) ? { sink: BEDS[i].b } : { rub: i }); }
  }
  function go(s, c) { fill(s, c); c.st = 'walk'; c.path = W.wayTo(c, c.plan[0]); }
  function begin(s, c) {
    const p = c.plan[0], R = RATE[s.org]; c.st = 'stop'; if (p.bed == null) { c.t = p.sink != null ? 1.1 : .7; if (!c.troll) ev(s, 'wash', c.u, c.v, null, p.sink != null); return; }
    c.t = c.troll ? 1.5 : 1.3; c.last = p.bed; const b = s.beds[p.bed], g = b.gloves ? .15 : 1; c.glove = b.gloves;
    if (c.troll) { if (s.org !== 'saureus') return; if (!b.load && rnd(s) < R.ride * s.spots[TROLLEY] / 100) colonise(s, p.bed, 'trolley', -1); else if (b.load >= 15) s.spots[TROLLEY] = Math.min(100, s.spots[TROLLEY] + 14 * g); return; }
    if (c.hot > 0 && !b.load && rnd(s) < R.down * (b.gloves ? .3 : 1)) colonise(s, p.bed, c.from, c.src);
    if (b.load >= 15 && rnd(s) < R.up * g * (b.ill ? 1.8 : 1) * (has(s, 'adhesin') ? 1.3 : 1)) { c.hot = R.hot * DAY * (has(s, 'capsule') ? 1.5 : 1); c.from = 'hand'; c.src = b.ep; }
  }
  function leaveStop(s, c) {
    const p = c.plan.shift(); if (p.bed == null) { if (!c.troll) c.hot = 0; if (p.wipe != null) spotLoad(s, TROLLEY, s.spots[TROLLEY] * (has(s, 'biofilm') ? .65 : .3), 'Wiping the trolley between patients');
      if (p.sink != null && s.spots[p.sink] >= LIVE && rnd(s) < RATE.paer.splash * s.spots[p.sink] / 100 * (s.guard[p.sink] ? .25 : 1)) { c.hot = RATE.paer.hot * DAY; c.from = 'sink'; c.src = -1; } } go(s, c);
  }
  function spotLoad(s, i, n, how) {   // a source that falls below LIVE has been dealt with
    const was = s.spots[i]; s.spots[i] = n < 4 ? 0 : n; if (i !== s.src || was < LIVE || n >= LIVE) return; if (!s.fixed && !s.back) { const d = (s.t - s.from) / DAY; did(s, how, `${d < 10 ? 'The source was dealt with early.' : 'This dealt with the source, but it had time to spread.'}`, d < 10 ? 'y' : 'm'); } s.fixed = s.t || .01;
  }

  // ---------------------------------------------------------------- the lab
  const swab = (s, b) => { b.resAt = s.t + DAY; b.hit = b.load >= 5; b.early = s.sleep !== true && s.def !== null && s.t < s.from + GRACE * DAY; };
  // a source dealt with before its swab still leaves enough behind to grow
  function probe(s, id) { s.labs.push({ id, at: s.t + DAY * 2, hit: id[0] === 's' && s.spots[+id[1]] >= LIVE || !s.proof && id === 's' + s.src }); rec(s, `Swabbed ${name(id)}. Growing it takes two days.`); }
  function found(s, i) {
    const b = s.beds[i], e = s.eps[b.ep]; b.known = s.t || .01; if (e) e.found = s.t; const old = b.prior || b.early; if (!old) s.news++; s.clean = s.t; b.leave = s.t + DAY * (washes(s) ? 10 : 6);
    rec(s, `Bed ${i + 1} carries it${b.ill ? ' and is ill' : ''}. ${old ? 'Already there before you started.' : 'A new case.'}`, 'r'); ev(s, 'found', ...at(i), old ? 'Carrier found' : 'New case', true);
  }
  function result(s, l) {
    s.labs.splice(s.labs.indexOf(l), 1); const u = l.id === 's3' ? [s.car[3].u, s.car[3].v] : l.id[0] === 's' ? [+l.id[1] * BAY + 165, W.SINKV + 30] : [s.car[+l.id[1]].u, s.car[+l.id[1]].v];
    if (!l.hit) { s.tried.push(l.id); rec(s, `${name(l.id)[0].toUpperCase() + name(l.id).slice(1)}: the outbreak strain didn’t grow.`, 'w'); ev(s, 'no', ...u, 'Not here'); return; }
    s.seen[+l.id[1]] = true; ev(s, 'found', ...u, 'It grew', true); if (!s.proof) s.ask = 'print'; else rec(s, `${name(l.id)[0].toUpperCase() + name(l.id).slice(1)} still carries it.`, 'r');
  }
  function drug(s, i) {   // the susceptibility report is back: pick what ill patients get
    if (s.ask !== 'drug' || !drugs(s)[i]) return false; s.ask = null; s.drug = i; const n = B.DRUGS[drugs(s)[i]].name.toLowerCase(), ok = works(s, i); if (!ok) s.retry = s.t + DAY * 3; else s.report = 0;
    did(s, `Treated the ill with ${n}`, ok ? 'The lab report says it works.' : 'The lab report says this strain resists it.', ok ? 'y' : 'n'); rec(s, `Ill patients are on ${n} now.`); return true;
  }

  // ---------------------------------------------------------------- what the team can do. target: ward, bed 0–11, spot 0–3 (sinks and the trolley), nurse 0–2
  const A = (id, cost, t, d, u, off) => ({ id, cost, t, d, u: u || '', off: off || '' });
  function actions(s, k, i) {
    const b = k === 'bed' && s.beds[i], x = [];
    if (k === 'ward') {
      x.push(A('rub', 1, 'Alcohol rub at every bed', 'Hands get cleaned more often, and without going to the sink.', 'Usual first step', s.rub && 'In place'), A('push', 1, 'Watch and remind', 'A colleague checks hand cleaning for 5 days, then it fades.', 'Usual in an outbreak', s.push > s.t && 'Under way'),
        A('cohort', 2, 'One nurse per bay', 'Hands stop carrying it from bay to bay.', 'Usual when it keeps spreading', s.cohort && 'In place'), A('soap', 1, 'More washing at the sinks', 'Soap and water, for hands that look dirty.', 'Usual only for visible dirt', s.soap && 'In place'));
      if (s.short > s.t) x.unshift(A('borrow', 1, 'Borrow a nurse', 'Two staff are off sick, so hands are being cleaned less.', 'Usual when short-staffed'));
    } else if (k === 'bed' && b.known) {
      const free = s.rooms.some(r => !r); x.push(A('room', 1, 'Move to a single room', 'A new patient takes the bed.', 'Usual for a known carrier', !free && 'Both rooms are full'), A('gloves', 1, 'Gloves and gowns here', 'Staff put them on for this patient only.', 'Usual for a known carrier', b.gloves && 'In place'));
      if (washes(s) && !b.ill) x.push(A('wash', 1, 'Antiseptic skin washes', 'Clears staph from the skin in about 5 days.', 'Common for staph carriers', b.wash && 'Under way'));
    } else if (k === 'bed') x.push(A('swab', 1, 'Swab this patient', 'Finds carriers who feel well. Back tomorrow.', 'Usual if they shared a bay or a nurse', b.resAt && 'At the lab'), A('bay', 2, `Swab all of bay ${BEDS[i].b + 1}`, 'Everyone at once. Back tomorrow.', 'Usual when a new case turns up', s.beds.every((q, j) => BEDS[j].b !== BEDS[i].b || q.known || q.resAt) && 'At the lab'));
    else if (k === 'nurse') x.push(A('hands', 1, `Swab ${W.NAMES[i]}’s hands`, 'Shows if one person keeps carrying it. Back in 2 days.', 'Usual only if the line-up points here', s.labs.some(l => l.id === 'n' + i) && 'At the lab'));
    else {
      x.push(A('test', 1, i === TROLLEY ? 'Swab the trolley' : 'Swab the drain', 'Shows if the outbreak strain lives here. Back in 2 days.', 'Usual if the line-up points here', s.labs.some(l => l.id === 's' + i) && 'At the lab'));
      if (i === TROLLEY) x.push(A('wipe', 1, 'Wipe it between patients', 'Every time, from now on.', 'Should always happen', s.wipe && 'In place'));
      else x.push(A('foam', 1, 'Disinfect the drain', 'It grows back in days, so keep repeating it.', 'Usual for a drain that carries it', s.used[i] > s.t + DAY ? 'New pipe' : s.used[i] > s.t && 'Done today'), A('guard', 1, 'Fit a splash guard', 'Far less spray reaches hands and beds.', 'Usual for a drain that carries it', s.guard[i] && 'Fitted'), A('pipe', 3, 'Replace the drain', 'New pipe, no slime. Takes most of a day.', 'Usual if disinfecting isn’t enough', s.used[i] > s.t + DAY && 'New pipe'));
    }
    for (const a of x) if (!a.off && a.cost > s.hours) a.off = a.cost > HOURS ? `Needs ${a.cost} hours. Save them up` : 'No hours left today'; return x;
  }
  function act(s, k, i, id) {
    if (s.over || s.ask) return false; const a = actions(s, k, i).find(q => q.id === id); if (!a || a.off) return false; s.hours -= a.cost; const b = k === 'bed' && s.beds[i];
    if (id === 'rub') { s.rub = s.t || .01; rec(s, 'Alcohol rub is at every bed.'); } else if (id === 'push') { s.push = s.t + DAY * 5; rec(s, 'Hand cleaning is being watched for 5 days.'); }
    else if (id === 'cohort') { s.cohort = s.t || .01; for (const c of s.car) if (!c.troll) c.plan.length = 1; rec(s, 'Each nurse keeps to one bay.'); } else if (id === 'soap') { s.soap = s.t || .01; rec(s, 'Staff are washing at the sinks more often.'); did(s, 'Pushed washing at the sinks', s.spots.some((n, j) => j < 3 && n >= LIVE) ? 'The drain splashed back onto washed hands, so this helped it spread.' : 'It works, but alcohol rub is quicker and gets used more.', s.spots.some((n, j) => j < 3 && n >= LIVE) ? 'n' : 'm'); }
    else if (id === 'borrow') { s.short = 0; rec(s, 'A nurse came over from another ward.'); }
    else if (id === 'swab') { swab(s, b); ev(s, 'swab', ...at(i), 'Swabbed'); } else if (id === 'bay') { const q = s.beds.filter((p, j) => BEDS[j].b === BEDS[i].b && !p.known && !p.resAt); q.forEach(p => swab(s, p)); ev(s, 'swab', ...at(i), `${q.length} swabbed`); rec(s, `Swabbed bay ${BEDS[i].b + 1}.`); }
    else if (id === 'gloves') { b.gloves = true; rec(s, `Gloves and gowns at bed ${i + 1}.`); } else if (id === 'wash') { b.wash = true; rec(s, `Skin washes started at bed ${i + 1}.`); }
    else if (id === 'room') { const q = s.rooms.findIndex(r => !r); s.rooms[q] = b; s.beds[i] = person(s); if (b.ep >= 0) s.eps[b.ep].z = s.t; b.ep = -1; rec(s, `Bed ${i + 1} moved to single room ${'AB'[q]}.`); }
    else if (id === 'hands') probe(s, 'n' + i); else if (id === 'test') probe(s, 's' + i);
    else if (id === 'wipe') { s.wipe = s.t || .01; for (const c of s.car) if (c.troll) c.plan.length = 1; rec(s, 'The trolley is wiped between patients now. It should have been all along.'); }
    else if (id === 'foam') { s.used[i] = s.t + DAY * .8; rec(s, `Disinfected the drain in bay ${i + 1}.`); spotLoad(s, i, s.spots[i] * (has(s, 'biofilm') ? .42 : .3), 'Kept disinfecting the drain'); ev(s, 'clean', i * BAY + 165, W.SINKV + 30, 'Disinfected'); }
    else if (id === 'guard') { s.guard[i] = true; rec(s, `Splash guard fitted in bay ${i + 1}.`); ev(s, 'clean', i * BAY + 165, W.SINKV + 30, 'Splash guard'); }
    else if (id === 'pipe') { s.used[i] = 1e9; rec(s, `New drain in bay ${i + 1}.`); spotLoad(s, i, 0, 'Replaced the drain'); ev(s, 'clean', i * BAY + 165, W.SINKV + 30, 'New drain'); }
    return true;
  }

  // ---------------------------------------------------------------- one step of time
  function sick(s, b, dt) {   // true when this patient leaves the ward
    if (b.known && b.ill) { if (works(s, s.drug)) { b.load -= 100 / (4.5 * DAY) * dt; } else if (s.t - b.known > DAY * 6) { s.icu++; rec(s, 'A patient on a drug that doesn’t work went to intensive care.', 'r'); return true; } } else if (b.known && b.wash) b.load -= 100 / (5 * DAY) * dt; else b.load = Math.min(100, b.load + b.load * (has(s, 'sidero') ? 1.3 : 1) / DAY * (1 - b.load / 110) * dt);
    return !!b.known && s.t > b.leave;
  }
  function step(s, dt) {
    if (s.over || s.ask) return; const d0 = day(s); s.t += dt;
    for (const c of s.car) { if (c.st === 'walk') { if (W.move(c, (c.troll ? 150 : 185) * dt)) begin(s, c); } else if ((c.t -= dt) <= 0) leaveStop(s, c); if (c.hot > 0) c.hot -= dt; }
    for (let k = 0; k < 3; k++) { const n = s.spots[k]; if (!n) continue; const up = s.spots[k] = Math.min(100, n + n * .3 / DAY * (1 - n / 105) * dt); if (n < LIVE && up >= LIVE && k === s.src && s.fixed) { s.fixed = 0; s.back++; if (s.proof) rec(s, `The slime in ${place(k)} has grown back. It needs disinfecting again, or a new drain.`, 'r'); ev(s, 'found', k * BAY + 165, W.SINKV + 30, 'Grown back', true); } if (n >= LIVE && rnd(s) < RATE.paer.spray * n / 100 * (s.guard[k] ? .12 : 1) / DAY * dt) { const i = k * 4 + Math.floor(rnd(s) * 4); if (!s.beds[i].load) colonise(s, i, 'sink', -1); } }
    s.beds.forEach((b, i) => {
      if (b.in < 1) b.in = Math.min(1, b.in + dt); if (b.resAt && s.t > b.resAt) { b.resAt = 0; if (b.hit && b.load > 0) found(s, i); else { b.neg = s.t; ev(s, 'no', ...at(i)); } }
      if (b.load > 0) {
        if (!b.ill && !b.known && b.load > 55 && rnd(s) < .09 * (has(s, 'toxin') ? 1.6 : 1) / DAY * dt) { b.ill = s.t; if (!b.resAt) swab(s, b); rec(s, `Bed ${i + 1} has a fever. The lab is checking.`, 'w'); ev(s, 'ill', ...at(i), 'Fever', true); }
        if (sick(s, b, dt)) { if (s.t > b.leave) rec(s, `The carrier in bed ${i + 1} went home.`); swapIn(s, i); return; } if (b.load < 1) { endEp(s, b); rec(s, `Bed ${i + 1} is clear.`, 'g'); ev(s, 'clear', ...at(i), 'Clear'); Object.assign(b, { load: 0, ill: 0, known: 0, gloves: false, wash: false, leave: 0, prior: false, early: false, neg: s.t }); if (has(s, 'persister') && rnd(s) < .3) { colonise(s, i, 'start', -1); s.caught--; } }
      }
    });
    s.rooms.forEach((b, q) => { if (b && (sick(s, b, dt) || b.load < 1)) s.rooms[q] = null; });
    for (const l of s.labs.slice()) if (s.t > l.at) result(s, l);
    if (!s.ask && s.report && s.t > s.report && !s.sleep) { if (works(s, 0) && !s.drug) { s.report = 0; rec(s, `Lab report: ${B.DRUGS[drugs(s)[0]].name.toLowerCase()} works on this strain.`, 'g'); } else { s.report = 0; s.ask = 'drug'; } }
    if (!s.ask && s.retry && s.t > s.retry) { s.retry = 0; s.ask = 'drug'; }
    if (s.t > s.shortAt) { s.shortAt += DAY * 13; s.short = s.t + DAY * 3; rec(s, 'Two staff are off sick. Hands are being cleaned less.', 'w'); ev(s, 'short'); }
    if (day(s) !== d0) morning(s);
    if (s.news >= SHUT) finish(s, 'closed'); else if (day(s) > LAST) finish(s, 'late'); else if (s.def && clearDays(s) >= CLEAR && !s.labs.length) last(s);
  }
  function morning(s) {
    const d = day(s); s.hours = Math.min(BANK, s.hours + HOURS); ev(s, 'day'); if (d % 2 === 0) { const bay = d / 2 % 3; s.beds.forEach((b, i) => { if (BEDS[i].b === bay && !b.known && !b.resAt) swab(s, b); }); rec(s, `Weekly screening: bay ${bay + 1} swabbed.`); }
    if (d % 2 === 1) { const f = s.beds.map((_, i) => i).filter(i => !s.beds[i].known && !s.beds[i].ill && !s.beds[i].resAt && s.t > DAY * 2); if (f.length) swapIn(s, pick(s, f)); }
  }
  // before anyone says it's over, everyone and everything is swabbed once more
  function last(s) {
    const hid = s.beds.map((b, i) => i).filter(i => s.beds[i].load >= 5 && !s.beds[i].known), live = s.spots.findIndex((n, i) => n >= LIVE && !(i === TROLLEY && s.wipe && s.fixed));
    if (!hid.length && live < 0) return finish(s, 'win'); s.resets++; hid.forEach(i => { s.beds[i].early = false; found(s, i); }); s.clean = s.t - (hid.length ? 0 : DAY * 7); s.last = { live, hid: hid.length };
    if (live >= 0) { s.seen[live] = true; if (!s.proof) s.proof = s.t; did(s, 'Nearly called it over too soon', `${place(live)[0].toUpperCase() + place(live).slice(1)} still carried it, so it would have come back.`, 'n'); } if (s.news >= SHUT) finish(s, 'closed'); else s.ask = 'final';
  }
  const seenLast = s => { if (s.ask === 'final') s.ask = null; };
  function finish(s, how) {
    s.over = how; s.ask = null; for (const e of s.eps) if (e.z == null) e.z = s.t;
    if (!s.rub) did(s, 'Never put alcohol rub at the beds', 'It is quicker than the sink, so hands get cleaned more often.', 'm'); if (!s.fixed && s.def) did(s, 'Never dealt with the source', `${place(s.src)[0].toUpperCase() + place(s.src).slice(1)} kept handing it to new patients.`, 'n');
  }

  root.RogueControl = { DAY, CLEAR, SHUT, LAST, HOURS, BANK, GRACE, LIVE, TROLLEY, SUS, DEFS, RATE, newGame, step, day, drugs, works, washes, comp, clearDays, listed, isCase, tally, link, relook, unlook, match, answer, drug, actions, act, seenLast, place, name, has };
})(typeof window !== 'undefined' ? window : globalThis);
