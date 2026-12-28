// Rogue Flora — stage 2, the hospital outbreak. The rules and the ward's floor plan, with no DOM.
// You are the bacteria: ride hands and the trolley from bed to bed while infection control closes in.
(function (root) {
  if (!root.RogueBio && typeof require !== 'undefined') require('./biology.js');
  const B = root.RogueBio;
  const DAY = 14, HOLD = 25, NEED = 8, KEEP = 8, LAST = 50, DOSE = 6;   // win: NEED beds at once, for KEEP days in total. DOSE: fewer cells than this never settle
  // shed  climb on per touch   dry, tdry  lost per second on a hand, on the trolley   wash  how fast skin washes clear a quiet carrier (0: they don't, so carriers are kept apart until they go home)
  const ORG = {
    saureus: { shed: 1.6, dry: .012, tdry: .002, sink: false, wash: 1.1, drugs: ['cefazolin', 'vanc', 'linezolid', 'dapto'], resist: ['pbp2a', 'vanA', 'cfr'],
      how: 'Lasts for days on dry things, so the trolley is your friend. Dies in sinks.' },
    paer: { shed: 2.1, dry: .028, tdry: .09, sink: true, wash: 0, drugs: ['mero', 'cza', 'cefiderocol'], resist: ['kpc', 'ndm'],
      how: 'Dries out fast on hands, but washing at a sink sends it down the drain, where it lives and splashes back.' }
  };
  // what a gene does on a ward. The names and the biology come from biology.js
  const GENES = {
    adhesin: '40% more of you climb on at each touch.', capsule: 'You last twice as long on hands and on the trolley.', sidero: 'You grow 40% faster on every patient.',
    biofilm: 'Scrubbing drains and wiping the trolley barely touches you.', persister: 'Half the patients who look cured turn into carriers again a day later.',
    toxin: 'Ill patients shed twice as much, but are found sooner.'
  };
  // infection control, step by step. at: how many patients the lab has found   w: how often hands are cleaned   sink: how much of that is at a sink, not with alcohol rub
  const RESP = [
    { n: 'Usual care', w: .4, sink: .55, at: 0, d: 'Hands are cleaned about 4 times in 10, and often at the sink.' },
    { n: 'Alcohol rub at every bed', w: .55, sink: .35, at: 1, d: 'Hands are cleaned more often, and mostly with alcohol rub. Sinks are for visibly dirty hands.' },
    { n: 'Swab rounds', w: .6, sink: .35, at: 2, d: 'A whole bay is tested at once, even people who look well.' },
    { n: 'Gloves and single rooms', w: .65, sink: .35, at: 4, d: 'Known carriers are moved out or handled with gloves.' },
    { n: 'Deep cleans', w: .7, sink: .35, at: 7, d: 'Drains are scrubbed, and the trolley is wiped at last. It should have been wiped before every patient from the start.' },
    { n: 'One nurse per bay', w: .75, sink: .35, at: 11, d: 'Nurses stop crossing between bays. Only the trolley does.' }];

  const effect = (org, g) => GENES[g] || `Beats ${ORG[org].drugs.filter(d => B.efficacy({ org, traits: [g] }, d).e < .5).map(d => B.DRUGS[d].name.toLowerCase()).join(' and ')}. Ill patients stay ill until the hospital finds another drug.`;

  // ---------------------------------------------------------------- the floor plan: u along the corridor, v from the windows to the far wall
  const BAY = 330, SINKV = 24, BEDS = [], ROOMS = [{ u: 125, v: 505 }, { u: 865, v: 505 }], HOME = { u: 495, v: 455 };
  for (let b = 0; b < 3; b++) for (const [u, v] of [[66, 122], [264, 122], [66, 238], [264, 238]]) BEDS.push({ b, u: b * BAY + u, v, hd: u < 165 ? -1 : 1, su: b * BAY + (u < 165 ? 143 : 187) });
  const NAMES = ['Ana', 'Ben', 'Chidi', 'the trolley'];
  const spot = p => { const i = [p.bed, p.wipe, p.rub].find(x => x != null); if (i != null) { const b = BEDS[i]; return { u: b.su, v: b.v, bay: b.b }; } return { u: p.sink * BAY + 165, v: SINKV + 40, bay: p.sink }; };
  function wayTo(c, p) {
    const t = spot(p), out = []; if (c.u === t.u && c.v === t.v) return out;
    const here = c.v < BAY + 20 ? Math.floor(c.u / BAY) : -1, lane = 380 + (c.k || 0) * 8;
    if (here !== t.bay) { if (here >= 0) out.push({ u: here * BAY + 165, v: c.v }, { u: here * BAY + 165, v: lane }); out.push({ u: t.bay * BAY + 165, v: lane }); }
    out.push({ u: t.bay * BAY + 165, v: t.v }, { u: t.u, v: t.v }); return out;
  }
  function move(c, m) {   // walk m along the path; true on arrival
    while (m > 0 && c.path.length) { const q = c.path[0], du = q.u - c.u, dv = q.v - c.v, d = Math.hypot(du, dv); if (d > 1) c.a = Math.atan2(dv, du); if (d <= m) { c.u = q.u; c.v = q.v; m -= d; c.path.shift(); } else { c.u += du / d * m; c.v += dv / d * m; m = 0; } }
    return !c.path.length;
  }

  // ---------------------------------------------------------------- state: plain data, so it can be saved
  const rnd = s => (s.seed = s.seed * 16807 % 2147483647) / 2147483647, pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  const person = s => ({ id: s.ids++, load: 0, mode: 'quiet', known: false, testAt: 0, resAt: 0, leave: 0, illAt: 0, wake: 0, in: 0, ep: -1, look: [Math.floor(rnd(s) * 4), Math.floor(rnd(s) * 4), Math.floor(rnd(s) * 3)] });
  const day = s => Math.floor(s.t / DAY) + 1, has = (s, g) => s.traits.includes(g), O = s => ORG[s.org];
  const rec = (s, x, k) => { s.log.unshift({ d: day(s), x, k }); s.log.length = Math.min(s.log.length, 40); };
  const ev = (s, k, u, v, x, bad) => s.ev.push({ k, u, v, x, bad });
  const at = i => [BEDS[i].u, BEDS[i].v], ride = s => s.ride < 0 ? null : s.car[s.ride], holds = b => b.load >= HOLD && b.mode !== 'low', held = s => s.beds.filter(holds).length;

  function newGame(org, traits, seed) {
    const s = { v: 1, org, traits: (traits || []).slice(), seed: (seed || Date.now()) % 2147483646 + 1, t: 0, ids: 0, stage: 0, found: 0, ride: -1, sinks: [0, 0, 0], rooms: [null, null], log: [], ev: [], over: null,
      hold: 0, best: 1, reached: 1, rides: 0, via: { hand: 0, trolley: 0, sink: 0 }, eps: [], drug: 0, swapAt: 0, next: null, evAt: 62, short: 0, vis: null, outAt: 40, picks: 0, draft: null };
    s.beds = BEDS.map(() => person(s)); colonise(s, 5, 45, 'start', -1);
    s.car = NAMES.map((n, k) => ({ k, n, troll: k === 3, u: HOME.u - 60 + k * 40, v: HOME.v, a: 0, plan: [], marks: [], path: [], st: 'walk', t: 0, left: 0, cells: 0, hot: 0, from: 'hand', src: -1, dial: null, last: -1, glove: false, dropped: false }));
    s.car[0].plan = [{ bed: 5 }, { bed: 4 }, { bed: 7 }, { sink: 1 }]; s.car[1].plan = [{ bed: 1 }, { sink: 0 }]; s.car[2].plan = [{ bed: 10 }];
    for (const c of s.car) go(s, c); rec(s, 'Night handover. 12 patients, nothing unusual.'); return s;
  }
  // every spell of carrying you is kept as an episode: the ending draws the outbreak from them
  function colonise(s, i, n, via, src) {
    const b = s.beds[i]; if (b.ep < 0 && b.load + n >= DOSE) { b.ep = s.eps.length; s.eps.push({ bed: i, id: b.id, a: s.t, z: null, via, src }); if (via !== 'start') { s.via[via]++; if (!s.eps.some((e, k) => k < b.ep && e.id === b.id)) s.reached++; } }
    b.load = Math.min(100, b.load + n);
  }
  const endEp = (s, b) => { if (b.ep >= 0) { s.eps[b.ep].z = s.t; b.ep = -1; } };
  const settles = (s, i, n) => s.beds[i].load + n >= DOSE;
  const washing = s => RESP[s.stage].w - (s.short > s.t ? .25 : 0);

  // ---------------------------------------------------------------- staff rounds
  function fill(s, c) {
    while (c.plan.length < 5) {
      const lb = [...c.plan].reverse().find(p => p.bed != null), L = lb ? lb.bed : c.last, own = s.stage >= 5 && !c.troll;
      let i; do { const bay = own ? c.k : L >= 0 && rnd(s) < .55 ? BEDS[L].b : Math.floor(rnd(s) * 3); i = bay * 4 + Math.floor(rnd(s) * 4); } while (i === L);
      c.plan.push({ bed: i }); if (c.troll) { if (s.stage >= 4) c.plan.push({ wipe: i }); } else if (rnd(s) < washing(s)) c.plan.push(rnd(s) < RESP[s.stage].sink ? { sink: BEDS[i].b } : { rub: i });
    }
  }
  function go(s, c) { fill(s, c); c.st = 'walk'; c.path = wayTo(c, c.plan[0]); }
  const gloved = (s, b) => b.known && (s.stage >= 3 || !O(s).wash);   // carriers that washes can't clear get gloves from the first day
  function sheds(s, b) { return Math.min(50, (6 + b.load * .14) * O(s).shed * (has(s, 'adhesin') ? 1.4 : 1) * (b.mode === 'ill' ? 1.8 : 1)) * (b.mode === 'ill' && has(s, 'toxin') ? 2 : 1) * (gloved(s, b) ? .4 : 1); }
  function canClimb(s, c) {   // how many of you would get on, or 0
    if (s.over || c.k === s.ride) return 0; const p = c.plan[0], old = c.troll && c.left >= 4 ? c.left : 0; if (c.st !== 'stop') return old;
    if (p.bed != null) { const b = s.beds[p.bed]; return Math.max(old, b.load >= 15 && b.mode !== 'low' ? sheds(s, b) : 0); }
    return old || p.sink != null && s.sinks[p.sink] >= 20 ? 14 : 0;
  }
  function getOff(s) { const c = ride(s); if (!c) return; if (c.troll) c.left = c.cells; else c.hot = Math.max(c.hot, c.cells / 2); c.hs = false; c.cells = 0; c.marks = []; c.dial = null; s.ride = -1; }
  function climb(s, k) {
    const c = s.car[k], n = canClimb(s, c); if (!n) return false; const p = c.plan[0], here = c.st === 'stop' && p.bed != null && s.beds[p.bed].load >= 15 && s.beds[p.bed].mode !== 'low';
    getOff(s); s.ride = k; c.cells = n; c.src = here ? s.beds[p.bed].ep : c.troll || p.sink != null ? -1 : c.src; c.left = c.hot = 0; c.from = c.troll ? 'trolley' : p.sink != null ? 'sink' : 'hand'; c.dial = null; c.dropped = true; s.rides++;
    ev(s, 'on', c.u, c.v, `${Math.round(n)} climb on`); return true;
  }
  const canPlant = s => { const c = ride(s); return !!c && c.st === 'stop' && c.plan[0].bed != null && !c.dropped && settles(s, c.plan[0].bed, c.cells / 2); };
  function plant(s) { if (!canPlant(s)) return false; const c = ride(s), i = c.plan[0].bed, n = c.cells / 2; colonise(s, i, n, c.from, c.src); c.cells -= n; c.dropped = true; ev(s, 'off', ...at(i), `${Math.round(n)} settle on bed ${i + 1}`); return true; }
  function mark(s, i) { const c = ride(s); if (!c || c.cells < DOSE * 2 || !c.plan.some((p, k) => p.bed === i && (k || c.st !== 'stop'))) return false; const k = c.marks.indexOf(i); if (k < 0) c.marks.push(i); else c.marks.splice(k, 1); return true; }
  const needle = d => (d.t / d.dur * 2) % 1;
  function dodge(s) { const c = ride(s), d = c && c.dial; if (!d || d.hit != null) return false; d.at = needle(d); d.hit = d.at >= d.z0 && d.at <= d.z1; return true; }
  function act(s) { const c = ride(s); if (c) return c.dial ? dodge(s) : plant(s); const o = s.car.filter(x => canClimb(s, x)).sort((a, b) => canClimb(s, b) - canClimb(s, a))[0]; return o ? climb(s, o.k) : false; }
  // quiet: unnoticed.  ill: sheds more, gets tested.  low: hidden where a swab rarely reaches, but sheds and grows nothing
  function setMode(s, i, m) {
    const b = s.beds[i]; if (!b.load || b.known || b.mode === m) return false; if (m === 'ill') { b.illAt = s.t; if (!b.testAt && !b.resAt) b.testAt = s.t + DAY * (has(s, 'toxin') ? .6 : 1); } else b.illAt = 0; b.mode = m; return true;
  }
  const sample = (s, b) => { b.testAt = 0; b.resAt = s.t + DAY; b.miss = b.load < 5 || b.mode === 'low' && rnd(s) < .75; };   // the result is what was there when it was taken
  const hideBay = (s, bay) => { let n = 0; s.beds.forEach((b, i) => { if (BEDS[i].b === bay && setMode(s, i, 'low')) n++; }); return n; };

  function begin(s, c) {
    const p = c.plan[0], me = c.k === s.ride; c.st = 'stop'; c.dropped = false;
    if (p.bed != null) {
      c.t = c.troll ? 2.6 : 3.2; c.last = p.bed; const b = s.beds[p.bed]; c.glove = gloved(s, b); const g = c.glove ? .4 : 1;
      if (me && c.marks.includes(p.bed)) { c.marks = c.marks.filter(x => x !== p.bed); plant(s); }
      if (!me && Math.max(c.hot, c.left) > 2 && b.load < 1 && rnd(s) < .2 * g) { colonise(s, p.bed, 7, c.troll ? 'trolley' : c.hs ? 'sink' : 'hand', c.src); ev(s, 'off', ...at(p.bed), 'Spread without you'); }
      if (holds(b) && !me && rnd(s) < (b.mode === 'ill' ? .5 : .1) * g) { c.src = b.ep; if (c.troll) c.left = Math.max(c.left, 8); else { c.hot = 8; c.hs = false; } }
    } else {
      c.t = 3; if (me && !(p.wipe != null && has(s, 'biofilm')) && !(p.sink != null && s.sinks[p.sink] >= 20)) { const w = s.stage ? .2 : .26, z = .3 + rnd(s) * .4; c.dial = { t: 0, dur: 3, z0: z, z1: z + w, hit: null, at: 0 }; }
      ev(s, 'wash', c.u, c.v);
    }
  }
  function leaveStop(s, c) {
    const p = c.plan.shift(), me = c.k === s.ride;
    if (p.bed == null) {
      const own = p.sink != null && s.sinks[p.sink] >= 20, down = n => { if (O(s).sink && p.sink != null) s.sinks[p.sink] = Math.min(100, s.sinks[p.sink] + n); };
      if (me) {
        if (own) { c.cells = Math.max(c.cells, 14); ev(s, 'on', c.u, c.v, 'Your drain splashed back'); }
        else if (p.wipe != null && has(s, 'biofilm')) { c.cells *= .7; ev(s, 'on', c.u, c.v, 'Slime held on'); }
        else if (c.dial && c.dial.hit) { c.cells *= .6; ev(s, 'on', c.u, c.v, 'Survived under the nails'); }
        else { down(c.cells * .6); ev(s, 'lost', c.u, c.v, O(s).sink && p.sink != null ? 'Washed into the drain' : p.wipe != null ? 'Wiped off' : p.rub != null ? 'Killed by alcohol rub' : 'Washed away', !O(s).sink || p.sink == null); c.cells = 0; c.marks = []; s.ride = -1; }
      } else if (c.hot) down(5);
      c.dial = null; c.hot = 0; if (p.wipe != null) c.left = has(s, 'biofilm') ? c.left * .7 : 0; if (own && c.k !== s.ride && rnd(s) < .8) { c.hot = 8; c.hs = true; c.src = -1; }
    }
    go(s, c);
  }

  // ---------------------------------------------------------------- the hospital
  function found(s, i) { const b = s.beds[i]; b.known = true; if (b.mode === 'low') b.mode = 'quiet'; s.found++; rec(s, `Bed ${i + 1}: ${B.ORGS[s.org].short} found. ${b.mode === 'ill' ? `Started on ${B.DRUGS[O(s).drugs[s.drug]].name.toLowerCase()}.` : O(s).wash ? 'Skin washes started.' : 'Skin washes don’t clear it reliably, so gloves until they go home.'}`, 'r'); if (!O(s).wash && b.mode !== 'ill') b.leave = s.t + DAY * 5; ev(s, 'found', ...at(i), 'Found by the lab', true); }
  function empty(s, i, x) { const b = s.beds[i]; endEp(s, b); s.beds[i] = person(s); if (x) rec(s, x); return b; }
  function treat(s, b) {   // cells lost per second
    if (b.mode !== 'ill') return O(s).wash; const e = B.efficacy(s, O(s).drugs[s.drug]).e; return .35 + 2.6 * e;
  }
  function planEvent(s) {
    const l = ['short'], q = [0, 1, 2]; if (s.stage >= 2) l.push('swab', 'swab', 'swab'); if (s.stage >= 4) l.push('clean', 'clean');
    const k = pick(s, l), bay = k === 'swab' ? q.sort((a, b) => s.beds.filter((x, i) => BEDS[i].b === b && x.known).length - s.beds.filter((x, i) => BEDS[i].b === a && x.known).length || rnd(s) - .5)[0] : 0;
    s.next = { k, bay, at: s.t + (k === 'swab' ? 13 : 10) }; ev(s, 'alert', 0, 0);
  }
  function runEvent(s) {
    const e = s.next; s.next = null; s.evAt = s.t + (e.k === 'short' ? 60 : 30) + rnd(s) * 14;
    if (e.k === 'short') { s.short = s.t + DAY * 2.5; rec(s, 'Two staff off sick. Everyone is rushing.'); return; }
    const v = { k: e.k, bay: e.bay, u: HOME.u, v: HOME.v, a: 0, st: 'walk', t: 0, stops: e.k === 'swab' ? [0, 1, 3, 2].map(j => ({ bed: e.bay * 4 + j })) : [{ sink: 0 }, { sink: 1 }, { sink: 2 }] };
    v.path = wayTo({ ...v, k: 5 }, v.stops[0]); s.vis = v; rec(s, e.k === 'swab' ? `Everyone in bay ${e.bay + 1} is being swabbed.` : 'Deep clean started.', 'w');
  }
  function visitor(s, dt) {
    const v = s.vis; if (!v) return;
    if (v.st === 'walk') { if (move(v, 105 * dt)) { if (!v.stops.length) { s.vis = null; if (v.k === 'swab') s.beds.forEach((b, i) => { if (BEDS[i].b === v.bay && b.mode === 'low') b.mode = 'quiet'; }); return; } v.st = 'stop'; v.t = 2.4; } return; }
    if ((v.t -= dt) > 0) return; const p = v.stops.shift();
    if (p.bed != null) { const b = s.beds[p.bed]; if (!b.known && !b.resAt) { sample(s, b); ev(s, 'swab', ...at(p.bed), b.miss && b.load >= 5 ? 'The swab missed you' : 'Swabbed', !b.miss); } }
    else { const k = p.sink, h = s.sinks[k]; s.sinks[k] = h > 5 ? h * (has(s, 'biofilm') ? .7 : .22) : 0; if (h > 5) ev(s, 'wash', v.u, v.v, has(s, 'biofilm') ? 'Slime held on' : 'Drain scrubbed', true); if (k === 2) { const c = s.car[3]; if (!has(s, 'biofilm') && s.ride !== 3) c.left = 0; } }
    v.st = 'walk'; v.path = v.stops.length ? wayTo({ ...v, k: 5 }, v.stops[0]) : [{ u: Math.floor(v.u / BAY) * BAY + 165, v: v.v }, { u: Math.floor(v.u / BAY) * BAY + 165, v: 420 }, { u: HOME.u, v: 420 }];
  }

  // ---------------------------------------------------------------- picking up genes: at 3, 6, 10 and 15 patients reached
  const STEPS = [3, 6, 10, 15];
  function offer(s) {
    const all = Object.keys(GENES).filter(g => !has(s, g)), r = O(s).resist.find(g => !has(s, g) && B.efficacy({ org: s.org, traits: s.traits.concat(g) }, O(s).drugs[s.drug]).e < B.efficacy(s, O(s).drugs[s.drug]).e), out = [];
    if (r) out.push(r); while (out.length < 3 && all.length) out.push(all.splice(Math.floor(rnd(s) * all.length), 1)[0]);
    s.picks++; s.draft = out.length ? out : null;
  }
  function take(s, g) { if (!s.draft || !s.draft.includes(g)) return false; s.traits.push(g); s.draft = null; rec(s, `The strain picked up ${B.traitFor(B.ORGS[s.org], g).name.toLowerCase()}.`, 'g'); return true; }

  // ---------------------------------------------------------------- one step of time
  function step(s, dt) {
    if (s.over || s.draft) return; s.t += dt; const o = O(s), keep = has(s, 'capsule') ? .5 : 1, r = .05 * (has(s, 'sidero') ? 1.4 : 1);
    for (const c of s.car) {
      if (c.st === 'walk') { if (move(c, (c.troll ? 72 : 90) * dt)) begin(s, c); } else { c.t -= dt; if (c.dial) c.dial.t += dt; if (c.t <= 0) leaveStop(s, c); }
      c.hot = Math.max(0, c.hot - dt * .15); if (c.left) { c.left -= c.left * o.tdry * keep * dt; if (c.left < 1) c.left = 0; }
      if (c.k === s.ride) { c.cells -= c.cells * (c.troll ? o.tdry : o.dry) * keep * dt; if (c.cells < 2) { ev(s, 'lost', c.u, c.v, 'Too few left to ride', true); c.cells = 0; c.marks = []; c.dial = null; s.ride = -1; } }
    }
    for (let k = 0; k < 3; k++) if (s.sinks[k]) s.sinks[k] = Math.min(100, s.sinks[k] + s.sinks[k] * .05 * (1 - s.sinks[k] / 100) * dt);
    s.beds.forEach((b, i) => {
      if (b.in < 1) b.in = Math.min(1, b.in + dt * .8);
      if (b.wake && s.t > b.wake) { b.wake = 0; if (!b.load) { colonise(s, i, 9, 'start', b.old); ev(s, 'on', ...at(i), 'Persisters woke up'); } }
      if (b.load > 0) {
        b.load = Math.min(100, b.load + (b.known ? -treat(s, b) : b.load < DOSE ? -.4 : b.mode === 'low' ? 0 : b.load * r * (1 - b.load / 100)) * dt);
        if (b.load < .5) { const k = b.known; b.old = b.ep; endEp(s, b); b.load = b.testAt = b.illAt = 0; b.mode = 'quiet'; b.known = false; if (k) { rec(s, `Bed ${i + 1} is clear.`); if (has(s, 'persister') && rnd(s) < .5) b.wake = s.t + DAY; } }
      }
      if (b.mode === 'quiet' && !b.known && b.load > 60 && rnd(s) < .0028 * dt) { setMode(s, i, 'ill'); ev(s, 'ill', ...at(i), 'Fell ill', true); }
      if (b.testAt && s.t > b.testAt) { sample(s, b); rec(s, `Bed ${i + 1} has a fever. Sample sent.`, 'w'); }
      if (b.resAt && s.t > b.resAt) { b.resAt = 0; if (b.load >= 5 && !b.miss) found(s, i); else rec(s, `Bed ${i + 1}: test negative.`); b.miss = false; }
      if (b.mode === 'ill' && b.illAt && s.t - b.illAt > DAY * 7) { empty(s, i, `Bed ${i + 1} got worse and went to intensive care.`); ev(s, 'lost', ...at(i), 'Moved to intensive care', true); return; }
      if (b.known && s.stage >= 3 && b.load > 0) { const q = s.rooms.findIndex(x => !x); if (q >= 0) { s.rooms[q] = empty(s, i, `Bed ${i + 1} moved to single room ${'AB'[q]}.`); return; } }
      if (b.leave && s.t > b.leave) { if (b.known) rec(s, `Bed ${i + 1} went home, still carrying it.`); if (b.load) ev(s, 'lost', ...at(i), 'Went home with you', true); empty(s, i); }
    });
    s.rooms.forEach((b, q) => { if (b) { b.load -= treat(s, b) * dt; if (b.load <= 0 || b.leave && s.t > b.leave) s.rooms[q] = null; } });
    // the drug: when it plainly isn't working, the lab is asked again
    const stuck = B.efficacy(s, o.drugs[s.drug]).e < .5 && s.beds.concat(s.rooms).some(b => b && b.known && b.mode === 'ill');
    if (stuck && !s.swapAt && o.drugs.some(d => B.efficacy(s, d).e >= .5)) { s.swapAt = s.t + DAY * 3; rec(s, `${B.DRUGS[o.drugs[s.drug]].name} isn’t working. Susceptibility test sent.`, 'w'); }
    if (s.swapAt && s.t > s.swapAt) { s.swapAt = 0; const n = o.drugs.findIndex(d => B.efficacy(s, d).e >= .5); if (n >= 0) { s.drug = n; rec(s, `Lab report: resistant. Changed to ${B.DRUGS[o.drugs[n]].name.toLowerCase()}.`, 'r'); } }
    let st = 0; RESP.forEach((q, k) => { if (s.found >= q.at) st = k; });
    if (st > s.stage) { if (st >= 4 && s.stage < 4) rec(s, 'The trolley was never wiped between patients. It is now.', 'r'); s.stage = st; rec(s, `Infection control: ${RESP[st].n.toLowerCase()}.`, 'r'); ev(s, 'stage', 0, 0); for (const c of s.car) if (c.k !== s.ride) { c.plan.length = Math.min(c.plan.length, 2); } }
    if (s.next && s.t > s.next.at) runEvent(s); else if (!s.next && !s.vis && s.t > s.evAt) planEvent(s); visitor(s, dt);
    if (s.t > s.outAt) { s.outAt = s.t + 32; const f = s.beds.map((b, i) => i).filter(i => !s.beds[i].leave && !s.beds[i].known && s.beds[i].mode !== 'ill' && (i !== 5 || s.t > 120)); if (f.length) s.beds[pick(s, f)].leave = s.t + 12; }
    const h = held(s); s.best = Math.max(s.best, h); if (h >= NEED) s.hold += dt / DAY;
    if (s.picks < STEPS.length && s.reached >= STEPS[s.picks]) offer(s);
    if (s.hold >= KEEP) finish(s, 'win'); else if (s.ride < 0 && !s.beds.some(b => b.load || b.wake) && !s.sinks.some(x => x) && !s.car.some(c => c.hot || c.left >= 4)) finish(s, 'gone'); else if (day(s) > LAST) finish(s, 'closed');
  }
  function finish(s, how) { s.over = how; s.draft = null; for (const e of s.eps) if (e.z == null) e.z = s.t; }
  const topVia = s => Object.keys(s.via).sort((a, b) => s.via[b] - s.via[a])[0];

  root.RogueOutbreak = { DAY, HOLD, NEED, KEEP, LAST, DOSE, ORG, GENES, effect, RESP, BAY, SINKV, BEDS, ROOMS, HOME, NAMES, STEPS, spot, wayTo, move, newGame, step, day, held, holds, ride, canClimb, climb, canPlant, settles, plant, mark, needle, dodge, act, setMode, hideBay, washing, take, topVia, has };
})(typeof window !== 'undefined' ? window : globalThis);
