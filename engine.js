// Rogue Flora — the rules. The whole infection is simulated here, with no DOM, so it can be
// played by a script in Node (see test/play.js). Times are real seconds, distances world units.
(function (G) {
  if (typeof require !== 'undefined' && !G.RogueBio) { require('./biology.js'); require('./body.js'); require('./boss.js'); }
  const X = G.RogueBoss, B = G.RogueBio, M = G.RogueBody, { ORGS, DRUGS, TRAIT, SIGN, traitFor, canEvolve, efficacy } = B;
  const HARM = .2, SPREAD = .09, STAY = 1800;
  const DAY = 40, NMAX = 60, CELL = 40, GW = Math.ceil(M.W / CELL), GH = Math.ceil(M.H / CELL);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const hyp = Math.hypot;

  const SKILL = {
    sign:  { cd: 0 },
    toxin: { name: 'Toxin blast', cd: 15, eff: 'Kills every immune cell close to your swarm.' },
    qs:    { name: 'Quorum signal', cd: 42, dur: 9, eff: 'Every base attacks and spreads harder for 9 s.' },
    phase: { name: 'Switch coat', cd: 34, eff: 'Antibody and complement drop to zero.' }
  };

  function rand(s) { s.seed = (s.seed * 48271) % 2147483647; return s.seed / 2147483647; }
  const has = (s, id) => s.traits.includes(id);
  const org = s => ORGS[s.org];
  const duo = (s, id) => B.DUOS.find(d => d.id === id).need.every(g => has(s, g));
  const day = s => Math.floor(s.t / DAY) + 1;
  const stamp = s => { const m = Math.floor(s.t / DAY * 1440) + 480; return `Day ${Math.floor(m / 1440) + 1} ${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const say = (s, kind, text, bio) => { s.log.push({ at: stamp(s), kind, text, bio: bio || '' }); s.ev.push({ k: 'log', kind, text }); };
  const emr = (s, kind, text, bio) => { s.emr.push({ at: stamp(s), kind, text, bio: bio || '' }); };
  const lis = (s, kind, text, bio) => { s.lis.push({ at: stamp(s), kind, text, bio: bio || '' }); s.ev.push({ k: 'lis', text }); };

  // ---- the vessel network as a graph, for squads, autopilot and scripts ----
  const nodes = [], edges = [], key = {};
  const node = (x, y) => { const k = Math.round(x) + ',' + Math.round(y); if (key[k] === undefined) { key[k] = nodes.length; nodes.push([x, y]); edges.push([]); } return key[k]; };
  for (const g of M.SEGS) { const a = node(g.x1, g.y1), b = node(g.x2, g.y2); edges[a].push([b, g.L]); edges[b].push([a, g.L]); }
  const near = (x, y) => { let b = 0, bd = 1e9; nodes.forEach((n, i) => { const d = hyp(n[0] - x, n[1] - y); if (d < bd) { bd = d; b = i; } }); return b; };
  function route(ax, ay, bx, by) {
    if (hyp(ax - bx, ay - by) < 520) return [[bx, by]];
    const a = near(ax, ay), b = near(bx, by), D = nodes.map(() => 1e9), P = nodes.map(() => -1), done = [];
    D[a] = 0;
    for (;;) {
      let u = -1; for (let i = 0; i < D.length; i++) if (!done[i] && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i;
      if (u < 0 || u === b) break; done[u] = 1;
      for (const [v, L] of edges[u]) if (D[u] + L < D[v]) { D[v] = D[u] + L; P[v] = u; }
    }
    const out = [[bx, by]]; for (let u = b; u >= 0; u = P[u]) out.unshift(nodes[u]);
    return out;
  }
  const PATH = {}; for (const n of M.NICHES) PATH[n.id] = route(2720, 2640, n.x, n.y);

  // The way in for a drug: from the drip in the arm to the heart, then out along every vessel.
  const DRIP = 900, FLOW = 1000, DRIPS = {};                // speed towards the heart, and away from it
  for (const id of ['line', 'armL']) {
    const n = M.NICHE[id], p = [[n.vx, n.vy], ...PATH[id].slice(0, -1).reverse()], at = [0];
    for (let i = 1; i < p.length; i++) at.push(at[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    DRIPS[id] = { p, at, len: at[at.length - 1] };
  }
  // where a dose has got to: a point in the arm until it reaches the heart, then a distance along the vessels
  function doseAt(f) {
    const r = DRIPS[f.arm], d = f.t * DRIP; if (d >= r.len) return { reach: (f.t - r.len / DRIP) * FLOW };
    let i = 1; while (r.at[i] < d) i++; const k = (d - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1), a = r.p[i - 1], b = r.p[i];
    return { reach: -1, x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
  }

  // Getting into the blood. A wall takes seconds of pushing and costs cells, unless a grown base has
  // already eroded it: that weak spot is the base's door.
  const DOOR_N = 45, NEED = 14, TOLL = 4, DOOR = {};
  for (const n of M.NICHES) if (n.vd > 0 && n.vd < 260) { const v = M.vesselAt(n.x, n.y), d = hyp(n.x - v.x, n.y - v.y) || 1, ux = (n.x - v.x) / d, uy = (n.y - v.y) / d; DOOR[n.id] = { id: n.id, x: v.x + ux * v.r, y: v.y + uy * v.r, ix: v.x + ux * v.r * .3, iy: v.y + uy * v.r * .3, ox: v.x + ux * (v.r + 38), oy: v.y + uy * (v.r + 38), a: Math.atan2(v.ty, v.tx) }; }
  const doors = s => live(s).filter(b => b.door && DOOR[b.id]).map(b => DOOR[b.id]);
  const wallT = (s, r) => (2 + r / 46) * (1 + .04 * s.level) * (has(s, 'spread') ? .4 : 1) * (s.sep >= .6 ? .5 : 1);
  // the way there, going in and out through weak spots where there are any
  function path(s, x, y) {
    const w = s.sw, l = route(w.x, w.y, x, y); if (l.length < 2) return l;
    const D = doors(s), pick = (px, py) => D.filter(d => hyp(d.x - px, d.y - py) < 480).sort((a, b) => hyp(a.x - px, a.y - py) - hyp(b.x - px, b.y - py))[0];
    const b = pick(x, y), a = !w.inV && pick(w.x, w.y);
    if (b) l.splice(l.length - 1, 0, [b.ix, b.iy], [b.ox, b.oy]); if (a && a !== b) l.unshift([a.ox, a.oy], [a.ix, a.iy]);
    return l;
  }

  function newGame(level, orgId, seed, keep) {
    const lv = M.LEVELS[level], scen = lv.scen, sc = M.SCENARIOS[scen], o = ORGS[orgId], h = M.NICHE[sc.start];
    const s = {
      v: 6, level, lv, scen, org: orgId, t: 0, over: null, seed: seed || (Date.now() % 2147483647) || 1,
      sw: { x: h.x, y: h.y + 60, vx: 0, vy: 0, n: 30, tag: 0, pore: 0, wall: 0, plant: 0, inV: false, down: 0, sign: 0, stuck: 0, nid: null },
      bases: {}, cells: [], nets: [], picks: [], crew: [], trail: [], holes: [],
      health: 100, trans: 0, dna: 0, need: 9, draws: 0, draft: null, ab: lv.ab0, sick: 0, sep: 0, shock: false, sepS: 0,
      traits: o.start.concat((keep || []).filter(id => !o.start.includes(id) && canEvolve(o, id))), skill: { sign: 0, toxin: 0, qs: 0, phase: 0 }, surge: 0,
      squadAt: 48, macAt: 0, pickAt: 0, crewAt: 6, careAt: lv.care + 25, opAt: 0, scanAt: 210 + lv.scan * .3, act: 1,
      doc: { on: false, drugs: [], due: {}, since: 0, arm: 'line', mar: [], stage: -1, at: 0, cultures: 0, reAt: 1e9, ast: null, escAt: 0 },
      intents: [], doses: [], auto: null, carrier: null, carAt: 62, ways: {}, boss: null, bossAt: 0, bossDone: null, meet: false,
      toll: { neut: 0, mac: 0, mac9: 0, drug: 0, net: 0, care: 0, scan: 0 }, stat: { founded: 0, lost: 0, burst: 0, killed: 0, healed: 0, best: 0, deep: [], rides: 0, missed: 0 },
      emr: [], lis: [], log: [], ev: []
    };
    s.dmg = new Float32Array(GW * GH); s.gran = new Float32Array(GW * GH); s.scar = new Float32Array(GW * GH); s.hot = new Float32Array(GW * GH); s.row = 0;
    say(s, 'start', `${o.short}: ${sc.how}`, sc.bio);
    emr(s, 'note', `${sc.when}. ${sc.symptom}. Observations stable.`, 'Colonisation is not infection. Nothing in this chart changes until bacteria are established in tissue.');
    for (const g of M.ORGANS) for (let i = 0; i < g.macs; i++) spawnMac(s, g);
    for (let i = 0; i < 26; i++) spawnPick(s);
    return s;
  }

  // ---- things in the world ----
  function spawnMac(s, g) {
    const a = rand(s) * 6.28, r = .3 + rand(s) * .5;
    s.cells.push({ k: 'm', x: g.x + Math.cos(a) * g.rx * r, y: g.y + Math.sin(a) * g.ry * r, vx: 0, vy: 0, hp: 3, home: g.id, a, t: rand(s) * 9, st: 'patrol', bite: 0, stun: 0, id: s.seed });
  }
  function spawnPick(s) {
    for (let i = 0; i < 20; i++) {
      const x = 300 + rand(s) * (M.W - 600), y = 250 + rand(s) * (M.H - 500);
      if (M.bodyD(x, y) > -90) continue;
      s.picks.push({ k: rand(s) < .13 ? 'plasmid' : 'iron', x, y, t: rand(s) * 9 }); return;
    }
  }
  function squad(s, target, n) {
    const p = PATH[target], o = M.NICHE[target], d = s.bases[target];
    if (d && roleOf(d) === 'decoy') d.foolT = s.t;            // any squad here keeps the decoy from resting
    const swamp = has(s, 'sag') ? Math.round(n / 3) : 0;
    const from = Math.max(0, p.length - 1 - 24);             // they join the vessels a good way upstream
    for (let i = 0; i < n; i++) s.cells.push({
      k: 'n', x: p[from][0] + (rand(s) - .5) * 60, y: p[from][1] + (rand(s) - .5) * 60, vx: 0, vy: 0, hp: 1, tgt: target, pi: from + 1, a: rand(s) * 6.28,
      ox: (rand(s) - .5) * 70, oy: (rand(s) - .5) * 70, t: -i * .35, life: 21 + rand(s) * 7, st: 'travel', bite: 0, stun: 0, id: s.seed, mad: i < swamp
    });
    s.ev.push({ k: 'squad', target, n });
    say(s, 'immune', `${n} neutrophils sent to the ${o.name.toLowerCase()}.`, 'Neutrophils go where the chemical trail is strongest. A loud infection in one place pulls them away from everywhere else.');
  }

  const cellAt = (x, y) => clamp(Math.floor(y / CELL), 0, GH - 1) * GW + clamp(Math.floor(x / CELL), 0, GW - 1);
  function hurt(s, x, y, r, amt) {                          // damage tissue in a soft disc
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const cx = (i + .5) * CELL, cy = (j + .5) * CELL, f = 1 - hyp(cx - x, cy - y) / r;
      if (f <= 0) continue;
      const k = j * GW + i, was = s.dmg[k];
      s.dmg[k] = Math.min(1, was + amt * Math.min(1, f * 1.6)); s.hot[k] = 1; s.gran[k] *= .9;
      if (was < .7 && s.dmg[k] >= .7) { s.stat.burst++; s.dna += .05; s.ev.push({ k: 'burst', x: cx + (rand(s) - .5) * 30, y: cy + (rand(s) - .5) * 30 }); }
    }
  }

  // ---- bases ----
  const live = s => Object.values(s.bases).filter(b => b.n > 0);
  const stageOf = b => b.n < 25 ? 0 : b.n < 60 ? 1 : 2;
  const STAGE = ['Foothold', 'Colony', 'Stronghold'];
  // Complement. Three ways of starting it, one result: C3b on your surface.
  //   alternative  always ticking over    lectin  reads your sugars, unless a capsule covers them    classical  needs antibody
  // Then C5a calls neutrophils to whatever is tagged, and C5b-9 punches holes in Gram-negatives.
  const CALL = .4;
  const ways = s => ({ alternative: .6, lectin: has(s, 'capsule') ? .04 : .4, classical: 1.1 * s.ab });
  const tagging = (s, q) => { const w = ways(s); return q * (w.alternative + w.lectin + w.classical) * (has(s, 'cinh') ? .5 : 1); };
  const calls = s => !has(s, 'chips') && !has(s, 'cprot');
  const bursts = s => org(s).gram === '-' && !has(s, 'oag');
  const holing = (s, b) => b.tag > .5 && b.sh <= 0 && bursts(s);
  const calling = s => s.sw.tag >= CALL && calls(s);
  // how far off immune cells notice the swarm: further once C5a is calling, less under a capsule until antibody arrives
  const sight = s => s.sw.down > 0 || outside(s.sw) ? 0 : (215 + (calls(s) ? 115 * clamp((s.sw.tag - CALL) / .3, 0, 1) : 0)) * (has(s, 'capsule') && s.ab < .5 ? .45 : 1);

  // --- roles: what a base is for. A reservoir is the fourth (b.low), laid over whichever of the others the base has ---
  const PLAIN = { grow: 1, refill: 1, noise: 1, harm: 1, shed: 1, dna: 1, drug: 1, bite: 1 };
  const JOB = {}; for (const id in B.ROLES) JOB[id] = Object.assign({}, PLAIN, B.ROLES[id]);
  const roleOf = b => b.low ? 'reservoir' : b.role || null, job = b => JOB[roleOf(b)] || PLAIN;
  const ROLE_N = 25, SWITCH = 8, FOOLS = 2, REST = 60;       // cells needed, seconds to change over, squads a decoy fools, seconds until it works again
  const worn = b => (b.fool || 0) >= FOOLS;
  const loud = b => roleOf(b) === 'decoy' && worn(b) ? 1 : job(b).noise;
  function setRole(s, id, role) {
    const b = s.bases[id]; if (!b || b.n <= 0) return false;
    if (role && (b.n < ROLE_N || (M.NICHE[id].surface && role !== 'nursery'))) return false;
    if (b.low) toggleLow(s, id);
    if (role && (b.next ? b.next.role === role : b.role === role)) return true;
    b.role = null; b.next = role ? { role, t: SWITCH } : null; return true;
  }
  function roleTick(s, b, dt) {
    if (b.next && !b.low && (b.next.t -= dt) <= 0) {
      const n = M.NICHE[b.id]; b.role = b.next.role; b.next = null; s.ev.push({ k: 'role', role: b.role, x: n.x, y: n.y });
      say(s, 'base', `${n.name} is now a ${JOB[b.role].name.toLowerCase()}.`, JOB[b.role].bio);
    }
    if (b.fool && s.t - b.foolT > REST) { const was = worn(b); b.fool = 0; if (was && b.role === 'decoy') say(s, 'base', `Your ${M.NICHE[b.id].name.toLowerCase()} decoy works again.`, ''); }
    b.hid = Math.max(0, (b.hid || 0) + (b.low && !b.lowT ? dt : -3 * dt));   // a moment awake does not undo a long sleep
  }

  function noise(s, b) {
    const o = M.NICHE[b.id];
    if (o.surface) return 0;                                 // outside the body proper: only nursing care reaches you
    if (has(s, 'cprot') && hyp(s.sw.x - o.x, s.sw.y - o.y) < 420) return 0;
    return b.n * (has(s, 'chips') ? .85 : grip(b)) * (o.quiet || 1) * loud(b) * (has(s, 'qs') && b.n < 25 ? .3 : 1) * (s.surge > 0 ? 1.6 : 1);
  }
  const freeSite = s => { let b = null, bd = 175; for (const n of M.NICHES) { const e = s.bases[n.id]; if (e && (e.n > 0 || e.ban > 0)) continue; const d = hyp(n.x - s.sw.x, n.y - s.sw.y); if (d < bd) { bd = d; b = n; } } return b; };
  const nearBase = s => { let b = null, bd = 270; for (const e of live(s)) { const n = M.NICHE[e.id], d = hyp(n.x - s.sw.x, n.y - s.sw.y); if (d < bd) { bd = d; b = e; } } return b; };
  const COST = 12;
  function found(s, n) {
    const home = M.HOME[s.org].includes(n.id);
    s.bases[n.id] = { id: n.id, n: (has(s, 'adhesin') ? 24 : 12) + (home ? 6 : 0), home, sh: 0, shMax: 0, low: false, wall: has(s, 'coag') ? 6 : 0, born: s.t, sleep: 0, ban: 0, hit: 0, tag: 0, emb: 14, said: 0 };
    if (n.id === 'line' && s.doc.arm !== 'line') emr(s, 'note', 'Drip moved back to the left arm.', 'Every new line is another way in. Swapping sites does not help if the skin still carries the bug.');
    if (n.id === 'line') s.doc.arm = 'line';                // there is a drip here to infect, so doses go in through it
    s.sw.n -= COST; s.stat.founded++; if (!s.stat.deep.includes(n.id)) s.stat.deep.push(n.id);
    s.ev.push({ k: 'found', id: n.id, x: n.x, y: n.y });
    say(s, 'base', `Base founded: ${n.name}. ${n.perk}.`, n.bio);
    emr(s, 'dx', `Problem list updated: ${n.dx}.`, n.bio);
  }
  function loseBase(s, b, why, ban) {
    const n = M.NICHE[b.id];
    b.n = 0; b.sh = 0; b.low = false; b.role = null; b.next = null; b.ban = ban || 12; s.stat.lost++;
    if (has(s, 'persister') && !ban) { b.sleep = duo(s, 'relapse') ? 15 : 30; b.ban = b.sleep + 1; }
    s.ev.push({ k: 'lost', id: b.id, x: n.x, y: n.y, why });
    say(s, 'loss', `Base lost: ${n.name}. ${why}${b.sleep ? ' Sleepers remain.' : ''}`, b.sleep ? TRAIT.persister.bio : '');
    emr(s, 'note', `${n.dx}: resolving.`, '');
  }
  function toggleLow(s, id) {
    const b = s.bases[id]; if (!b || !b.n) return false;
    b.low = !b.low; s.ev.push({ k: 'low', id, on: b.low });
    if (b.low && !s.saidLow) { s.saidLow = 1; say(s, 'base', `${M.NICHE[id].name} is now a reservoir.`, JOB.reservoir.bio); }
    return true;
  }
  // when the swarm is gone, or by choice, take command of another base
  function takeOver(s, id, forced) {
    const b = s.bases[id], n = M.NICHE[id];
    if (!b || b.n < 14 || s.over) return false;
    if (!forced) { const h = nearBase(s); if (!h) return false; h.n = Math.min(M.NICHE[h.id].cap, h.n + s.sw.n * .5); }   // you can only hand over from a base
    const k = Math.min(30, b.n * .45); b.n -= k * .6;
    Object.assign(s.sw, { x: n.x, y: n.y + 40, vx: 0, vy: 0, n: Math.max(16, k), tag: 0, pore: 0, down: 0, wall: 0, plant: 0, stuck: 0 });
    s.auto = null; s.ev.push({ k: 'take', id, x: n.x, y: n.y }); return true;
  }

  // ---- skills ----
  function skills(s) {
    const g = SIGN[s.org], out = [{ id: 'sign', name: g.name, cd: g.cd, eff: g.eff, bio: g.bio }];
    for (const id of ['toxin', 'qs', 'phase']) if (has(s, id)) out.push(Object.assign({ id, bio: traitFor(org(s), id).bio }, SKILL[id]));
    return out;
  }
  function kill(s, c, how) { c.hp = 0; s.stat.killed++; if (c.k === 'n') s.toll.killedN = (s.toll.killedN || 0) + 1; s.ev.push({ k: 'pop', x: c.x, y: c.y, how, c: c.k }); s.dna += .25; }
  function useSkill(s, id) {
    if (s.over || s.sw.down > 0 || s.skill[id] > 0 || !skills(s).some(k => k.id === id)) return false;
    const w = s.sw;
    if (id === 'sign') {
      const g = SIGN[s.org]; s.skill.sign = g.cd; w.sign = g.dur;
      if (s.org === 'spneumo') { w.n = Math.max(1, w.n - 6); for (const c of s.cells) if (hyp(c.x - w.x, c.y - w.y) < 330) c.stun = 5; }
      s.ev.push({ k: 'skill', id, x: w.x, y: w.y, r: s.org === 'spneumo' ? 330 : 120 });
    } else if (id === 'toxin') {
      if (duo(s, 'raid')) { const g = w.inV ? 2.4 : 1.2; s.dna += g; s.ev.push({ k: 'raid', x: w.x, y: w.y }); }
      s.skill.toxin = SKILL.toxin.cd; for (const c of s.cells) if (c.hp > 0 && hyp(c.x - w.x, c.y - w.y) < 250) { c.hp -= 2; if (c.hp <= 0) kill(s, c, 'toxin'); }
      hurt(s, w.x, w.y, 190, .35); s.ev.push({ k: 'skill', id, x: w.x, y: w.y, r: 250 });
    } else if (id === 'qs') { s.skill.qs = SKILL.qs.cd; s.surge = SKILL.qs.dur; if (duo(s, 'disperse')) w.n = Math.min(NMAX, w.n + 20); s.ev.push({ k: 'skill', id, x: w.x, y: w.y, r: 400 }); }
    else { s.skill.phase = SKILL.phase.cd; s.ab = 0; w.tag = 0; w.pore = 0; for (const b of live(s)) b.tag = 0; s.ev.push({ k: 'skill', id, x: w.x, y: w.y, r: 140 }); }
    return true;
  }

  // ---- genes ----
  function answers(s, id) {
    for (const d of s.doc.drugs) { const e = efficacy(s, d).e; if (e > 0 && efficacy({ org: s.org, traits: s.traits.concat(id) }, d).e < e) return d; }
    return null;
  }
  function cards(s) {
    const o = org(s), pool = [];
    for (const t of B.TRAITS) {
      if (has(s, t.id) || !canEvolve(o, t.id) || (t.needs && !has(s, t.needs))) continue;
      let w = 2;
      if (t.group === 'resist') {                            // only ever a card that beats a drug this patient could be given
        const u = { org: s.org, traits: s.traits.concat(t.id) };
        const beats = o.ladder.filter(d => efficacy(u, d).e < efficacy(s, d).e);
        if (!beats.length || !s.doc.on) continue;
        w = answers(s, t.id) ? 5 : .5;
      }
      pool.push([t.id, w]);
    }
    const out = [], want = 3 + (live(s).some(b => M.NICHE[b.id].genes) ? 1 : 0);
    const ans = pool.filter(p => answers(s, p[0]));
    if (ans.length) out.push(ans[Math.floor(rand(s) * ans.length)][0]);
    while (out.length < want) {
      const left = pool.filter(p => !out.includes(p[0])); if (!left.length) break;
      let r = rand(s) * left.reduce((a, p) => a + p[1], 0), i = 0; while (i < left.length - 1 && (r -= left[i][1]) > 0) i++;
      out.push(left[i][0]);
    }
    return out.length ? out : null;
  }
  function pick(s, id) {
    if (!s.draft || !s.draft.includes(id)) return false;
    const t = traitFor(org(s), id); s.traits.push(id); s.draft = null; s.draws++;
    if (id === 'coag') for (const b of live(s)) b.wall = 6;
    say(s, 'gene', `${t.name} (${t.gene}). ${t.eff}.`, t.bio);
    s.ev.push({ k: 'gene', id });
    for (const d of B.DUOS) if (d.need.includes(id) && duo(s, d.id)) { s.ev.push({ k: 'duo', id: d.id }); say(s, 'gene', `Gene pair: ${d.name}. ${d.eff}.`, d.bio); }
    return true;
  }
  function reroll(s) { if (!s.draft || s.swapped) return false; const c = cards(s); if (c) { s.swapped = 1; s.draft = c; } return !!c; }   // one free swap per draft

  // ---- the hospital ----
  const GRAM = { saureus: 'Gram-positive cocci in clusters', sepi: 'Gram-positive cocci in clusters', ecoli: 'Gram-negative rods', paer: 'Gram-negative rods', spneumo: 'Gram-positive diplococci, lancet-shaped' };
  const GAP = [14, 26, 20, 24], LEAD = 13;
  const names = l => l.map(d => DRUGS[d].name).join(' + ');
  const script = l => l.map(d => `${DRUGS[d].name} ${DRUGS[d].iv} IV every ${DRUGS[d].q} h`).join(' + ');
  const gap = d => DRUGS[d].q / 24 * DAY;
  // a new prescription. A drug the patient is already on keeps its timetable; a second one is hung after the first.
  function order(s, l) { const D = s.doc, due = {}; l.forEach((d, i) => { due[d] = D.due[d] || s.t + i * 3; }); D.drugs = l; D.due = due; }
  const intent = (s, kind, label, lead, target) => { s.intents.push({ kind, label, at: s.t + lead, lead, target }); s.ev.push({ k: 'warn', kind, label, target }); };
  const best = (s, n) => org(s).ladder.map(d => [d, efficacy(s, d).e]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);

  function hospital(s) {
    const D = s.doc, sc = M.SCENARIOS[s.scen], o = org(s);
    if (!D.on && !s.intents.some(i => i.kind === 'empiric') && (s.t > s.lv.first || s.health < 94) && live(s).length) {
      intent(s, 'empiric', `${sc.symptom.toUpperCase()} → ${names(sc.empiric).toUpperCase()}`, LEAD + 4);
      emr(s, 'vital', `Temp 38.4. ${sc.symptom}. Reviewed by the team.`, 'Fever is the host’s own doing. Immune cells sensing bacterial wall fragments release signals that reset the brain’s thermostat.');
    }
    source(s, D); hunt(s, D);
    if (s.lv.room && !s.roomSaid && s.t > (s.lv.room - 2) * DAY) {
      s.roomSaid = 1; intent(s, 'room', 'MOVING TO A SINGLE ROOM', s.lv.room * DAY - s.t);
      emr(s, 'note', 'Resistant organism confirmed. Single room allocated, contact precautions from the move.', 'Hospitals prefer a single room, gloves and gowns for patients with resistant bacteria. Studies disagree on how much each part helps.');
      say(s, 'doctor', 'The patient is about to be moved to a single room. After that you can reach nobody.', '');
    }
    for (const i of s.intents.filter(i => s.t >= i.at)) {
      s.intents.splice(s.intents.indexOf(i), 1);
      if (i.kind === 'empiric') {
        D.on = true; D.since = s.t; order(s, sc.empiric.slice()); D.stage = 0; D.at = s.t;
        emr(s, 'med', `Started ${script(D.drugs)}: empiric, per ${sc.name.toLowerCase()} protocol.`, 'The first dose goes in before any result is back. It is chosen for where the infection is, not for what it is.');
        lis(s, 'collected', `Specimen collected: ${sc.specimen}`, 'Taken before the first dose, so the drug does not sterilise the culture.');
      } else if (i.kind === 'targeted' || i.kind === 'escalate') {
        const p = best(s, s.lv.combo || s.health < 45 || i.kind === 'escalate' ? 2 : 1);
        order(s, p.length ? p : [o.ladder[o.ladder.length - 1]]); D.reAt = s.t + 60 + 45 * s.lv.lab;
        emr(s, 'med', p.length ? `Changed to ${script(p)}.` : `No active agent on the panel. ${names(D.drugs)} given in hope. Infectious diseases consulted.`, p.length ? 'Targeted therapy: the narrowest drug the laboratory found still works.' : 'Pan-resistant infection leaves no reliable drug.');
        say(s, 'doctor', p.length ? `The doctor switched to ${names(p)}.` : 'Nothing on the panel works on you.', DRUGS[D.drugs[0]].mech);
      } else if (i.kind === 'care') {
        const b = s.bases[i.target], n = M.NICHE[i.target];
        if (b && b.n > 0) {
          if (has(s, 'adhesin')) s.ev.push({ k: 'text', x: n.x, y: n.y - 80, text: 'HELD ON', good: 1 });
          else { const cut = b.n * (b.sh > 5 ? .2 : .45); b.sh = 0; b.n -= cut; s.toll.care += cut; s.ev.push({ k: 'text', x: n.x, y: n.y - 80, text: `${n.care} −${Math.round(cut)}` }); }
          s.ev.push({ k: 'care', x: n.x, y: n.y }); emr(s, 'nurse', `${n.care[0] + n.care.slice(1).toLowerCase()} done.`, 'Simple physical care removes more bacteria from a surface than most drugs do.');
        }
      } else if (i.kind === 'source') operate(s, i);
      else if (i.kind === 'hunt') search(s);
      else if (i.kind === 'scan') {
        const b = s.bases[i.target], n = M.NICHE[i.target];
        if (b && b.n > 0) {
          const op = b.id === 'line' ? 'Line changed over a wire' : b.id === 'valve' ? 'Vegetation aspirated' : 'Aspirated under CT';
          if (b.low) { s.ev.push({ k: 'text', x: n.x, y: n.y - 80, text: 'SCAN MISSED IT', good: 1 }); emr(s, 'img', `CT ${n.name.toLowerCase()}: no collection seen.`, 'Small, quiet infections are easily missed on a scan.'); }
          else {
            const cut = b.n * .8; b.n -= cut; b.sh = 0; b.wall = 0; s.toll.scan += cut; s.ev.push({ k: 'drain', x: n.x, y: n.y }); s.ev.push({ k: 'text', x: n.x, y: n.y - 80, text: `${op.toUpperCase()} −${Math.round(cut)}` });
            emr(s, 'img', `${op}: ${n.name.toLowerCase()}. Specimen sent.`, 'Antibiotics penetrate pus badly, so it is taken out where a needle can reach. A needle or a wire empties the site without removing it, and what is left can grow back.');
            if (b.n < 5) loseBase(s, b, `${op}.`, 45);
          }
        }
      }
    }
    // the specimen moves through the laboratory
    if (D.stage >= 0 && D.stage < 4 && s.t >= D.at + GAP[D.stage] * s.lv.lab) {
      D.at = s.t; D.stage++;
      if (D.stage === 1) lis(s, 'gram', `Gram stain: ${GRAM[s.org]}`, 'Back within the hour. It splits bacteria in two and narrows the drug list before anything has grown.');
      if (D.stage === 2) lis(s, 'growth', 'Culture: growth at 24 h', 'Nothing can be tested until there is enough of you to test. This wait is why the first drug is a guess.');
      if (D.stage === 3) lis(s, 'id', `Organism identified: ${o.name}`, 'Usually by MALDI-TOF: the proteins of one colony are read as a mass spectrum and matched to a library in minutes.');
      if (D.stage === 4) {
        D.cultures++; D.ast = o.ladder.map(d => { const e = efficacy(s, d); return { d, r: e.e === 1 ? 'S' : e.e > 0 ? 'I' : 'R', why: e.why }; });
        lis(s, 'sens', `Susceptibility report (AST) final, isolate ${D.cultures}`, 'Each drug is tested against the isolate and reported S, I or R. Biofilm and persisters do not show up here: they are tolerance, not resistance.');
        const p = best(s, 1);
        if (!s.intents.some(i => i.kind === 'targeted')) intent(s, 'targeted', `LAB RESULT → ${(p[0] ? DRUGS[p[0]].name : 'NO DRUG LEFT').toUpperCase()}`, LEAD);
      }
    }
    if (s.t >= D.reAt) { D.reAt = 1e9; D.stage = 0; D.at = s.t; lis(s, 'collected', `Repeat specimen: ${sc.specimen}`, 'Not improving as expected, so the team tests again. Anything you have gained since the last report will show.'); }
    if (D.on && s.health < 42 && D.drugs.length < 2 && s.t > D.escAt) { D.escAt = s.t + 90; intent(s, 'escalate', 'SEPSIS → SECOND DRUG', LEAD); emr(s, 'vital', 'Blood pressure falling, lactate rising. Sepsis pathway activated.', 'In septic shock every hour without an active drug costs survival, so cover is broadened now and narrowed later.'); }
    // each drug goes in at the drip on its own timetable
    for (const d of D.drugs) if (s.t >= D.due[d]) {
      D.due[d] += gap(d); D.mar.push({ d, at: stamp(s) }); if (D.mar.length > 40) D.mar.shift();
      s.doses.push({ d, t: 0, arm: D.arm, share: Math.sqrt(D.drugs.length), swarm: false, hit: {} }); const p = DRIPS[D.arm].p[0]; s.ev.push({ k: 'dose', x: p[0], y: p[1] });
    }
    // nursing care on surfaces
    if (s.t >= s.careAt) { s.careAt = s.t + s.lv.care; const b = live(s).filter(b => M.NICHE[b.id].surface && b.n > 25)[0]; if (b) intent(s, 'care', M.NICHE[b.id].care, 11, b.id); }
    // imaging finds the biggest deep base
    if (s.lv.scan && s.t >= s.scanAt && D.on) {
      s.scanAt = s.t + s.lv.scan * (s.trans > 55 ? .75 : 1);
      const b = live(s).filter(b => !M.NICHE[b.id].surface && !b.low && b.n > 40 && !s.intents.some(i => i.target === b.id)).sort((a, b) => b.n - a.n)[0];
      if (b) { intent(s, 'scan', `CT SCAN → ${M.NICHE[b.id].name.toUpperCase()}`, 17, b.id); emr(s, 'img', `CT requested: ${M.NICHE[b.id].name.toLowerCase()}.`, 'Imaging looks for a collection big enough to drain.'); }
    }
  }

  // A patient who stays ill on treatment with nothing to show for it is searched again, properly. Only a base that has hidden for a long time is found, and only if it is still hiding.
  const HID = 90, lurker = s => live(s).filter(b => b.low && !b.lowT && !M.NICHE[b.id].surface && (b.hid || 0) > HID).sort((a, b) => b.n - a.n)[0];
  function hunt(s, D) {
    if (!s.lv.scan || !D.on || s.boss || s.health > ILL || s.t < (s.huntAt || 0) || !lurker(s)) return;
    s.huntAt = s.t + s.lv.scan; intent(s, 'hunt', 'SEARCH FOR A HIDDEN SOURCE', 17);
    emr(s, 'img', 'Still ill on treatment with no source found. Whole-body imaging requested.', 'When blood infection does not settle, there is usually a focus nobody has found: a heart valve, a vertebra, a joint. Many of them cause no symptoms at the site.');
  }
  function search(s) {
    const b = lurker(s); if (!b) { emr(s, 'img', 'Whole-body imaging: no hidden focus seen.', 'A focus that has become active again shows up as ordinary inflammation, not as a hidden one.'); return; }
    const n = M.NICHE[b.id], cut = b.n * .8; b.n -= cut; b.sh = 0; b.wall = 0; b.low = false; b.hid = 0; s.toll.scan += cut; s.ev.push({ k: 'drain', x: n.x, y: n.y }); s.ev.push({ k: 'text', x: n.x, y: n.y - 80, text: `RESERVOIR FOUND −${Math.round(cut)}` });
    emr(s, 'img', `Hidden focus found: ${n.name.toLowerCase()}. Drained.`, 'Finding and draining a silent focus is often what finally clears a blood infection.');
    say(s, 'doctor', `The search found your ${n.name.toLowerCase()} reservoir.`, 'A base is only hard to find for so long. Wake one and let another go quiet before they look.');
  }

  // Source control. When drugs have had a few days and the patient is still ill, the site itself is taken out.
  // Biofilm and a poor blood supply are what make drugs fail, so both bring the surgeon sooner.
  // A reservoir is not chosen, but once the order is written hiding does not help: they know where it is.
  const OLD = 3 * DAY, ILL = 70, OPLEAD = 28, OPBAN = 90;
  function source(s, D) {
    if (s.boss) {                                            // one thing at a time: a boss puts surgery off, as it does scans
      const i = s.intents.find(i => i.kind === 'source');
      if (i) { const o = M.SOURCE[i.target]; s.intents.splice(s.intents.indexOf(i), 1); emr(s, 'op', `${o.op[0] + o.op.slice(1).toLowerCase()} postponed. To be booked again.`, ''); }
      s.opAt = s.t + 12; return;
    }
    if (s.bossAt && !s.bossDone) return;
    if (!D.on || s.t < D.since + 27 || s.t < (s.opAt || 0) || s.intents.some(i => i.kind === 'source')) return;
    const film = has(s, 'biofilm'); if (s.health > ILL + (film ? 12 : 0)) return;
    const worth = b => b.n * (1.6 - Math.min(1, M.NICHE[b.id].blood)) * (M.NICHE[b.id].plastic ? 1.5 : 1);
    const b = live(s).filter(b => { const o = M.SOURCE[b.id]; return o && (o.bed || s.lv.scan) && !b.low && b.n > 25 && s.t - b.born > OLD * (film ? .65 : 1) && !s.intents.some(i => i.target === b.id); }).sort((p, q) => worth(q) - worth(p))[0];
    if (!b) return;
    const o = M.SOURCE[b.id]; s.opAt = s.t + (s.lv.scan ? s.lv.scan * 1.6 : 200);
    intent(s, 'source', `${o.op} → ${M.NICHE[b.id].name.toUpperCase()}`, OPLEAD, b.id); s.intents[s.intents.length - 1].born = b.born;
    emr(s, 'op', o.order, `Source control. ${film ? 'Biofilm shelters bacteria from drugs that work well in the laboratory, so the site is not clearing.' : 'The site is not clearing on drugs alone.'} The next step is to remove it.`);
  }
  function operate(s, i) {
    const b = s.bases[i.target], n = M.NICHE[i.target], o = M.SOURCE[i.target], w = s.sw;
    if (!b || b.n <= 0 || b.born !== i.born) { emr(s, 'op', `${o.op[0] + o.op.slice(1).toLowerCase()} cancelled: ${n.name.toLowerCase()} already clear.`, ''); return; }
    const was = b.n; s.toll.scan += was; s.stat.cut = (s.stat.cut || 0) + 1;
    s.ev.push({ k: 'drain', x: n.x, y: n.y }); s.ev.push({ k: 'text', x: n.x, y: n.y - 175, text: `${o.fx} −${Math.round(was)}` });
    emr(s, 'op', `Procedure note: ${o.done}`, o.bio);
    if (w.down <= 0 && hyp(n.x - w.x, n.y - w.y) < 270) {     // handling infected tissue showers the blood, and you can go with it
      const k = Math.min(NMAX - w.n, was * .3); w.n += k;
      if (k >= 1) s.ev.push({ k: 'text', x: w.x, y: w.y - 110, text: `+${Math.round(k)} CELLS GOT OUT`, good: 1 });
    }
    if (b.id === 'line') s.doc.arm = 'armL';                 // new access goes in the other arm
    loseBase(s, b, `${o.fx[0] + o.fx.slice(1).toLowerCase()}.`, OPBAN);
  }

  // ---- one step ----
  // input: { x, y } steering, each -1..1; plant: held down
  function tick(s, dt, inp) {
    s.stray = 0;                                             // harm this step by immune cells a superantigen has confused
    if (s.over || s.draft || s.meet) return;
    s.t += dt;
    const w = s.sw, o = org(s), down = w.down > 0;
    for (const k in s.skill) s.skill[k] = Math.max(0, s.skill[k] - dt);
    s.surge = Math.max(0, s.surge - dt); w.sign = Math.max(0, w.sign - dt);
    const hidden = w.sign > 0 && (s.org === 'saureus' || s.org === 'sepi');

    // --- steering ---
    let ix = inp ? inp.x || 0 : 0, iy = inp ? inp.y || 0 : 0;
    if (hyp(ix, iy) > .15) s.auto = null;
    else if (s.auto) {
      while (s.auto.length && hyp(s.auto[0][0] - w.x, s.auto[0][1] - w.y) < (s.auto.length > 1 ? 75 : 20)) s.auto.shift();
      if (s.auto.length) { const d = hyp(s.auto[0][0] - w.x, s.auto[0][1] - w.y); ix = (s.auto[0][0] - w.x) / d; iy = (s.auto[0][1] - w.y) / d; } else s.auto = null;
    }
    const il = hyp(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    const V = M.vesselAt(w.x, w.y), R = 22 + 5 * Math.sqrt(w.n);
    if (!down) {
      let sp = 215 + 22 * Math.min(1.3, o.swim);
      if (has(s, 'spread')) sp *= 1.25;
      if (w.sign > 0) sp *= { ecoli: 2.1, paer: 1.8, saureus: 1.35, sepi: .8, spneumo: 1 }[s.org];
      sp *= 1 - .25 * s.scar[cellAt(w.x, w.y)];              // scar is tough going
      const netted = s.nets.find(n => hyp(n.x - w.x, n.y - w.y) < n.r);
      if (netted) { if (has(s, 'nuclease')) { netted.t = 0; s.ev.push({ k: 'cut', x: netted.x, y: netted.y }); } else { sp *= .38; w.n -= .8 * dt; s.toll.net += .8 * dt; if (!w.netted) s.ev.push({ k: 'text', x: w.x, y: w.y - 70, text: 'CAUGHT IN A DNA WEB' }); } }
      w.netted = !!netted;
      if (w.inV) { const al = ix * V.tx + iy * V.ty; sp *= (1.15 + .7 * Math.abs(al)) * (s.shock ? .7 : 1); }   // in shock the flow fails
      const k = 1 - Math.exp(-dt * 6);
      w.vx += (ix * sp - w.vx) * k; w.vy += (iy * sp - w.vy) * k;
      let nx = w.x + w.vx * dt, ny = w.y + w.vy * dt;
      // vessel walls have to be torn open; the hole is clotted shut again behind you
      const N = M.vesselAt(nx, ny), inside = N.d < 0;
      if (inside !== w.inV) {
        const open = s.holes.some(h => hyp(h.x - nx, h.y - ny) < 110) ; const weak = !open && doors(s).some(d => hyp(d.x - nx, d.y - ny) < 90);
        if (!open) {
          const thin = !w.inV && !weak && w.n < NEED; w.wx = N.x + (nx - N.x); w.wy = N.y + (ny - N.y); w.thin = thin ? s.t : 0;
          if (!thin) w.wall += dt / (weak ? .55 : w.inV ? .8 : wallT(s, N.r));
          if (w.wall < 1) { nx = w.x; ny = w.y; }
        }
        if (open || w.wall >= 1) {
          if (!open && !weak && !w.inV) { w.n -= TOLL; s.stat.torn = (s.stat.torn || 0) + 1; }
          if (!open) s.holes.push({ x: N.x + (nx - N.x), y: N.y + (ny - N.y), t: 22 });
          w.wall = 0; w.inV = inside; s.ev.push({ k: inside ? 'enter' : 'exit', x: nx, y: ny });
          if (inside && !s.saidB) { s.saidB = 1; say(s, 'blood', 'You are in the bloodstream.', 'Bacteraemia. The blood reaches every organ in under a minute, but complement and antibody are at their strongest here.'); emr(s, 'vital', 'Shivering. Temperature being checked hourly.', 'Shaking chills, called rigors, often mean bacteria have just entered the blood.'); }
        }
      } else w.wall = Math.max(0, w.wall - dt * 2);
      const e = 22, bd = M.bodyD(nx, ny);
      if (bd > -45) { const gx = M.bodyD(nx + e, ny) - bd, gy = M.bodyD(nx, ny + e) - bd, gl = hyp(gx, gy) || 1; nx -= gx / gl * (bd + 45); ny -= gy / gl * (bd + 45); }
      w.x = nx; w.y = ny;

      // --- what the swarm does to the tissue, and what it leaves behind ---
      const mv = hyp(w.vx, w.vy);
      if (!w.inV) {
        hurt(s, w.x, w.y, 62 + R * .5, dt * (.85 + (w.sign > 0 ? .5 : 0)));
        w.drop = (w.drop || 0) + mv * dt;
        if (w.drop > 95 && s.trail.length < 90) { w.drop = 0; s.trail.push({ x: w.x + (rand(s) - .5) * 60, y: w.y + (rand(s) - .5) * 60, n: 2 + Math.floor(rand(s) * 4), a: rand(s) * 6.28, t: 0 }); }
      }
      // complement on the swarm: tagged, then calling, then holed. None of it reaches you on an open surface.
      const nb = nearBase(s);
      let ex = nb ? -.35 : outside(w) ? -.05 : tagging(s, w.inV ? (duo(s, 'serum') ? .028 : .085) : has(s, 'fh') ? 0 : .02);
      if (hidden) ex = Math.min(0, ex);
      w.tag = clamp(w.tag + ex * dt, 0, 1);
      w.pore = clamp(w.pore + (w.tag >= 1 && bursts(s) ? dt / 1.5 : -dt), 0, 1);
      if (w.pore >= 1) { w.n -= 2.1 * dt; s.toll.mac9 += 2.1 * dt; if (rand(s) < 2.1 * dt) { const a = rand(s) * 6.28, q = rand(s) * R; s.ev.push({ k: 'holed', x: w.x + Math.cos(a) * q, y: w.y + Math.sin(a) * q }); } if (!w.macSaid || s.t - w.macSaid > 14) { w.macSaid = s.t; s.ev.push({ k: 'text', x: w.x, y: w.y - 110, text: 'PORES ARE BURSTING YOU: GET TO A BASE' }); } }
      if (w.tag >= CALL && !s.saidC) { s.saidC = 1; say(s, 'immune', 'Complement is coating your swarm.', o.gram === '-' ? 'C3b tags you, and C5a calls neutrophils to the tag. At full coat, C5b-9 assembles into pores in your outer membrane. A long O-antigen holds the pore out of reach.' : 'C3b tags you, and C5a calls neutrophils to the tag. The membrane attack pore has no outer membrane to sit in on a Gram-positive, so you will not burst, but every immune cell can now see you from further away.'); }
      // regrowth
      let gr = nb ? 5.5 * job(nb).refill : w.inV ? (has(s, 'sidero') ? 2 : 0) : .45;
      if (nb && w.n < NMAX) nb.n = Math.max(6, nb.n - gr * dt * .12);
      w.n = Math.min(NMAX, w.n + gr * dt);
      // planting
      const q = freeSite(s), f = q && (!w.inV || q.vd < 0) && q; w.site = f ? f.id : null;
      if (f && inp && inp.plant && w.n > COST + 3) { w.plant += dt / 1.3; hurt(s, f.x, f.y, 110, dt * .5); if (w.plant >= 1) { w.plant = 0; found(s, f); } } else w.plant = Math.max(0, w.plant - dt * 2);
      for (const p of s.picks) if (hyp(p.x - w.x, p.y - w.y) < R + 34) {
        p.got = 1;
        if (p.k === 'iron') { const g = has(s, 'sidero') ? 1.6 : .8; s.dna += g; w.n = Math.min(NMAX, w.n + 1); } else { s.dna += s.need * .5; say(s, 'gene', 'Picked up a plasmid: half a gene draft.', 'Plasmids are loops of DNA that pass between bacteria, even between species. Most of the resistance genes in this game travel on them.'); }
        s.ev.push({ k: 'pick', x: p.x, y: p.y, what: p.k });
      }
    } else {
      w.down -= dt;
      if (w.down <= 0) { const b = live(s).filter(b => b.n >= 14).sort((a, b) => b.n - a.n)[0]; if (b) { takeOver(s, b.id, true); } else if (live(s).length) w.down = 1; else { finish(s, 'cleared'); return; } }
    }
    s.picks = s.picks.filter(p => !p.got);
    if (s.t > s.pickAt) { s.pickAt = s.t + 4; if (s.picks.length < 30) spawnPick(s); }
    for (const h of s.holes) h.t -= dt; s.holes = s.holes.filter(h => h.t > 0);
    for (const n of s.nets) n.t -= dt; s.nets = s.nets.filter(n => n.t > 0);

    // --- bases ---
    let load = 0, B4 = live(s), income = 0;
    for (const b of Object.values(s.bases)) {
      const n = M.NICHE[b.id]; b.ban = Math.max(0, b.ban - dt);
      if (b.sleep > 0) { b.sleep -= dt; if (b.sleep <= 0) { b.n = duo(s, 'relapse') ? 30 : 15; b.ban = 0; b.sleep = 0; s.ev.push({ k: 'wake', id: b.id, x: n.x, y: n.y }); say(s, 'base', `Sleepers woke: ${n.name} is back.`, TRAIT.persister.bio); } }
      if (b.n > 0 && !n.surface) coat(s, b, n, dt);
      if (b.n <= 0) continue;
      roleTick(s, b, dt); const surge = s.surge > 0 ? 3 : 1, J = job(b);
      let g = .034 * n.grow * (b.home ? 1.25 : 1) * J.grow * surge;
      b.n = Math.min(n.cap, b.n + (g * b.n * (1 - b.n / n.cap) + .12) * dt);
      if (has(s, 'biofilm')) { b.shMax = 12 + b.n * .35; b.hit -= dt; if (b.hit <= 0) b.sh = Math.min(b.shMax, b.sh + 2.2 * dt); }
      b.harm = b.n / 100 * n.harm * J.harm; load += b.harm; b.shed = b.n / 100 * n.shed * J.shed * (s.surge > 0 ? 2 : 1);
      income += b.n / 100 * (n.dna || 1) * J.dna;
      b.dt = (b.dt || 0) + dt; if (b.dt > .25) { hurt(s, n.x, n.y, 70 + b.n * 1.5, b.dt * .22); b.dt = 0; }
      if (DOOR[b.id] && !b.door && b.n >= (duo(s, 'clots') ? 25 : DOOR_N)) { b.door = true; s.ev.push({ k: 'door', id: b.id, x: DOOR[b.id].x, y: DOOR[b.id].y }); say(s, 'blood', `Your ${n.name.toLowerCase()} base has weakened the vessel beside it.`, 'Infection next to a vein inflames its wall and can break through it. The infected clot that forms there is called septic thrombophlebitis.'); } else if (b.door && b.n < 20) b.door = false;
      if (n.emboli) { b.emb -= dt; if (b.emb <= 0) { b.emb = 20; const t = B4.filter(e => e !== b).sort((p, q) => p.n - q.n)[0]; if (w.down <= 0 && w.n < 32) { w.n = Math.min(NMAX, w.n + 12); s.ev.push({ k: 'emboli', x: w.x, y: w.y }); } else if (t) { t.n = Math.min(M.NICHE[t.id].cap, t.n + 10); s.ev.push({ k: 'emboli', x: M.NICHE[t.id].x, y: M.NICHE[t.id].y }); } } }
    }
    s.stat.best = Math.max(s.stat.best, B4.length);
    s.dna += income * .085 * dt;
    if (s.dna >= s.need) { const c = cards(s); s.dna -= s.need; s.need = Math.min(26, s.need * 1.17); if (c) { s.draft = c; s.swapped = 0; s.ev.push({ k: 'draft' }); } }

    drugs(s, dt, V, R, hidden);

    // --- immune cells ---
    const seeR = hidden ? 0 : sight(s);
    for (const c of s.cells) {
      if (c.hp <= 0) continue;
      c.t += dt; if (c.stun > 0) { c.stun -= dt; c.vx *= .9; c.vy *= .9; continue; }
      if (c.t < 0) continue;
      const dw = down ? 1e9 : hyp(c.x - w.x, c.y - w.y);
      let tx = c.x, ty = c.y, sp = 60;
      const sees = dw < seeR;
      if (c.k === 'n') {
        c.life -= c.st === 'travel' ? 0 : dt;
        if (c.life <= 0) { c.hp = 0; if (rand(s) < .3 && s.nets.length < 14) s.nets.push({ x: c.x, y: c.y, r: 62, t: 15, a: c.a }); s.ev.push({ k: 'pop', x: c.x, y: c.y, how: 'old', c: 'n' }); continue; }
        const b = s.bases[c.tgt], n = M.NICHE[c.tgt];
        if (c.mad && c.st !== 'travel') { s.health -= .07 * dt; s.stray += .07; tx = c.x + Math.cos(c.t * 2 + c.a) * 60; ty = c.y + Math.sin(c.t * 2.4 + c.a) * 60; }
        else if (sees && (c.st !== 'fight' || !b || !b.n) && c.st !== 'travel' || (sees && dw < 120)) { tx = w.x; ty = w.y; sp = 178; }
        else if (c.st === 'travel') {
          const p = PATH[c.tgt], q = p[Math.min(c.pi, p.length - 1)]; tx = q[0] + c.ox; ty = q[1] + c.oy; sp = 245;
          if (hyp(tx - c.x, ty - c.y) < 50) { c.pi++; if (c.pi >= p.length) c.st = 'fight'; }
        } else if (b && b.n > 0) { const a = c.a + c.t * .25, r = 36 + 8.5 * Math.sqrt(b.n); tx = n.x + Math.cos(a) * r; ty = n.y + Math.sin(a) * r; sp = 110; if (hyp(tx - c.x, ty - c.y) < 60) {
          if (b.wall > 0) { b.wall--; kill(s, c, 'wall'); s.ev.push({ k: 'text', x: c.x, y: c.y - 30, text: 'STOPPED BY FIBRIN', good: 1 }); continue; }
          bite(s, b, .95 * grip(b) * Math.min(1, .35 + n.blood * .65) * (n.plastic ? .5 : 1) * (has(s, 'cinh') ? .75 : 1) * job(b).bite * dt, 'neut');
          if (s.surge > 0 && rand(s) < .3 * dt) { kill(s, c, 'surge'); continue; }
          if (rand(s) < b.n * .00045 * dt) { kill(s, c, 'base'); continue; } } }
        else { const t = s.trail.find(t => hyp(t.x - c.x, t.y - c.y) < 400); if (t) { tx = t.x; ty = t.y; sp = 120; if (hyp(tx - c.x, ty - c.y) < 26) { t.n = 0; } } else c.life -= dt * 2; }
      } else {
        const g = M.ORGANS.find(g => g.id === c.home);
        c.leash = Math.max(0, (c.leash || 0) - dt);
        if (sees && c.leash <= 0 && hyp((c.x - g.x) / (g.rx + 120), (c.y - g.y) / (g.ry + 120)) < 1.1) { tx = w.x; ty = w.y; sp = 150; c.chase = (c.chase || 0) + dt; if (c.chase > 7) { c.leash = 5; c.chase = 0; } }
        else {
          const b = B4.find(b => b.n > 0 && M.NICHE[b.id].org === c.home && !M.NICHE[b.id].surface), t = s.trail.find(t => hyp(t.x - c.x, t.y - c.y) < 420);
          if (b) { const n = M.NICHE[b.id], a = c.a + c.t * .2; tx = n.x + Math.cos(a) * (40 + b.n * .5); ty = n.y + Math.sin(a) * (40 + b.n * .5); sp = 75; if (hyp(tx - c.x, ty - c.y) < 60) { bite(s, b, .16 * grip(b) * (has(s, 'cinh') ? .75 : 1) * dt, 'mac'); if (rand(s) < b.n * .00016 * dt) { kill(s, c, 'base'); continue; } } }
          else if (t) { tx = t.x; ty = t.y; sp = 80; if (hyp(tx - c.x, ty - c.y) < 30) t.n = 0; }
          else { const a = c.a + c.t * .11; tx = g.x + Math.cos(a) * g.rx * .6; ty = g.y + Math.sin(a * 1.3) * g.ry * .6; sp = 55; }
        }
      }
      const d = hyp(tx - c.x, ty - c.y) || 1, k = 1 - Math.exp(-dt * 4);
      c.vx += ((d > 6 ? (tx - c.x) / d * sp : 0) - c.vx) * k; c.vy += ((d > 6 ? (ty - c.y) / d * sp : 0) - c.vy) * k;
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (!down && dw < R + 24) {
        if (s.org === 'paer' && w.sign > 0) { kill(s, c, 'raid'); continue; }
        c.bite -= dt;
        if (seeR && c.bite <= 0) { c.bite = .85; const q = (c.k === 'm' ? 1.7 : 1.15) * (1 + .7 * w.tag); w.n -= q; s.toll[c.k === 'm' ? 'mac' : 'neut'] += q; c.ate = 1; s.ev.push({ k: 'hit', x: c.x, y: c.y, n: q, how: 'eat' }); }
      }
    }
    // cells push apart a little so a squad reads as a crowd
    for (let i = 0; i < s.cells.length; i++) for (let j = i + 1; j < s.cells.length; j++) { const a = s.cells[i], b = s.cells[j], dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) < 40 && Math.abs(dy) < 40) { const d = hyp(dx, dy) || 1; if (d < 40) { const f = (40 - d) * .04; a.x -= dx / d * f; a.y -= dy / d * f; b.x += dx / d * f; b.y += dy / d * f; } } }
    s.cells = s.cells.filter(c => c.hp > 0);
    if (s.t > s.macAt) { s.macAt = s.t + 21; const g = M.ORGANS.filter(g => s.cells.filter(c => c.home === g.id).length < g.macs)[0]; if (g) spawnMac(s, g); }

    // --- who gets the next squad: the loudest base ---
    if (s.t > s.squadAt) {
      const l = B4.map(b => [b, noise(s, b)]).sort((a, b) => b[1] - a[1]), tot = l.reduce((a, x) => a + x[1], 0);
      const hard = Math.min(1, s.t / 540);
      s.squadAt = s.t + 33 - 11 * hard - Math.min(6, tot / 60);
      if (l.length && l[0][1] > 7) {
        let n = (2.4 + tot / 55 + 4.2 * hard) * s.lv.imm;
        for (const b of B4) if (M.NICHE[b.id].node) n *= .75;
        if (has(s, 'chips')) n *= .67;
        squad(s, l[0][0].id, clamp(Math.round(n), 2, 14));
        const d = l[0][0]; if (roleOf(d) === 'decoy' && !worn(d)) {
          d.fool = (d.fool || 0) + 1; const n = M.NICHE[d.id]; s.ev.push({ k: 'fooled', x: n.x, y: n.y, last: worn(d) });
          if (worn(d)) say(s, 'immune', `Neutrophils are getting used to your ${n.name.toLowerCase()} decoy.`, 'Neutrophils that sit in a strong signal for long enough pull in the receptors that sense it. That stops a swarm growing for ever, and here it means the same trick stops working.');
        }
        if (hard > .45 && l[1] && l[1][1] > 25) squad(s, l[1][0].id, clamp(Math.round(n * .6), 2, 9));   // later on they can fight on two fronts
      } else s.squadAt = s.t + 8;
    }
    // antibody
    const wasAb = s.ab;
    if (s.t > 200 && B4.length) s.ab = Math.min(1, s.ab + dt / 230 * s.lv.ab * (s.bases.spleen && s.bases.spleen.n > 0 ? .5 : 1));
    if (wasAb < .5 && s.ab >= .5) { s.ev.push({ k: 'ab' }); say(s, 'immune', 'Antibody has reached a useful level.', 'IgG takes most of a week to appear on first contact. It re-marks the outside of a capsule, so phagocytes can grip again, and it switches on the classical complement pathway.'); }

    // --- repair in your wake: scavengers first, then fibroblasts, then scar ---
    repair(s, dt, down);

    // --- the patient ---
    sepsis(s, dt, down);
    s.load = load; s.sick = 1 - s.health / 100;
    const heal = .3 * s.lv.heal * (s.doc.on ? 1.2 : 1) * (s.shock ? 0 : s.sep >= .6 ? .6 : 1);   // nobody mends while in shock
    s.icu = s.doc.on && s.health < 42;                       // organ support buys time, for them and for you
    const up = heal + (s.icu && !s.shock ? .2 : 0), lost = load * HARM * (.45 + .55 * s.health / 100) + heal * Math.min(1, load * .22);   // infection harms, and holds back healing
    s.dh = up - lost;
    s.health = clamp(s.health + s.dh * dt, 0, 100);
    blame(s, up, lost, load, dt);
    X.tick(s, dt, API, down);
    transmit(s, dt, down);
    for (const [h, t, bio] of VIT) if (s.health < h && (s.vit === undefined || s.vit > h)) { s.vit = h; emr(s, 'vital', t, bio); s.ev.push({ k: 'vital', h, text: t }); }
    const act = s.trans > 55 ? 4 : B4.length >= 3 || s.act >= 3 ? 3 : B4.length >= 2 || s.act >= 2 ? 2 : 1;
    if (act > s.act) { s.act = act; s.ev.push({ k: 'act', act }); }
    hospital(s);

    if (!down && w.n <= 0) {
      w.n = 0; w.down = 3.2; s.auto = null; s.ev.push({ k: 'swarmdead', x: w.x, y: w.y });
      if (!live(s).length && !Object.values(s.bases).some(b => b.sleep > 0)) finish(s, 'cleared');
      else say(s, 'loss', 'Your swarm was destroyed. A base is sending out a new one.', '');
    }
    if (s.trans >= 100) finish(s, 'spread'); else if (s.health <= 0) finish(s, 'dead'); else if (s.lv.room && s.t > s.lv.room * DAY) finish(s, 'isolated'); else if (s.t > STAY) finish(s, 'home');
  }
  const VIT = [[80, 'Temp 38.9, heart rate 108. Feels unwell.', 'Early signs come from the host’s own signalling molecules, not from the bacteria directly.'], [60, 'Temp 39.4, heart rate 122, breathing fast.', 'Systemic inflammation: signals meant for one site are now in the whole circulation.'], [40, 'Blood pressure 88/50. Confused.', 'Vessels leak and relax. This is sepsis turning into septic shock.'], [20, 'Moved to intensive care. On vasopressors.', 'At this point the host response is doing more harm than the bacteria.']];

  const outside = w => !w.inV && M.NICHES.some(n => n.surface && hyp(n.x - w.x, n.y - w.y) < 250);
  const grip = b => .85 + .3 * b.tag;                      // phagocytes hold on to what is tagged
  // Complement on a base. Good blood supply brings more of it, slime keeps it out, and growth dilutes it.
  function coat(s, b, n, dt) {
    const q = has(s, 'fh') ? 0 : tagging(s, .02 * (n.serum || Math.min(1, n.blood))) * (b.sh > 5 ? .5 : 1);
    b.tag = clamp(b.tag + (q * (1 - b.tag) - .02 * b.tag) * dt, 0, 1);
    if (!holing(s, b)) return;
    const cut = b.n * .11 * (b.tag - .5) * dt; b.n -= cut; s.toll.mac9 += cut;
    if (rand(s) < cut) { const a = rand(s) * 6.28, r = 8 * Math.sqrt(b.n); s.ev.push({ k: 'holed', x: n.x + Math.cos(a) * r, y: n.y + Math.sin(a) * r }); }
    if (b.n < 2) loseBase(s, b, 'Burst by complement.');
  }

  // Drugs. Each dose is one wave: in at the drip, through the heart, out along the vessels, soaking into whatever they feed.
  // A rarer dose is a bigger one, so every timetable gives the same strength in a day.
  function drugs(s, dt, V, R, hidden) {
    const w = s.sw, down = w.down > 0;
    for (const f of s.doses) {
      f.t += dt; const at = doseAt(f), reach = at.reach;
      const pow = efficacy(s, f.d).e * DRUGS[f.d].k / f.share * s.lv.dose * gap(f.d) / 27;
      for (const b of live(s)) {
        const n = M.NICHE[b.id], drip = b.id === 'line' && f.arm === 'line' && f.t < 1; let h = f.hit[b.id];
        if (!h && (drip || reach > n.hd)) { h = f.hit[b.id] = { t: 5, lost: 0, k: drip ? (has(s, 'biofilm') ? .25 : 1) : Math.min(1, n.blood) }; if (!pow && !(s.t - b.res < 45)) { b.res = s.t; s.ev.push({ k: 'text', x: n.x, y: n.y - 90, text: `RESISTS ${DRUGS[f.d].name.toUpperCase()}`, good: 1 }); } }
        if (!h || h.t <= 0) continue;
        // the drip line gets the whole dose first, and only its slime saves it
        h.t -= dt; const cut = b.n * pow * .062 * h.k * job(b).drug * dt; if (cut > 0) bite(s, b, cut, 'drug'); h.lost += cut;
        if (h.t <= 0 && h.lost > 4) s.ev.push({ k: 'text', x: n.x, y: n.y - 90, text: `${DRUGS[f.d].name.toUpperCase()} −${Math.round(h.lost)}` });
      }
      if (!f.swarm && !down && (reach > V.dist || (reach < 0 && w.inV && hyp(at.x - w.x, at.y - w.y) < R + 90))) {
        f.swarm = true; const nb = nearBase(s), bl = w.inV ? 1.2 : clamp(1 - V.d / 500, .15, 1), cut = Math.min(w.n * .45, pow * 9 * bl * (nb && has(s, 'biofilm') ? .25 : 1) * (hidden ? .3 : 1));
        if (cut > 1) { w.n -= cut; s.toll.drug += cut; s.ev.push({ k: 'hit', x: w.x, y: w.y, n: cut, how: 'drug' }); }
      }
    }
    s.doses = s.doses.filter(f => f.t < 14);
  }

  function bite(s, b, q, how) {
    if (how !== 'drug') b.hit = 4;                          // immune cells tear slime; a drug only soaks into it
    if (b.sh > 0) { const k = Math.min(b.sh, q); b.sh -= k; q -= k; }
    b.n -= q; s.toll[how] += q;
    if (b.n < 2) loseBase(s, b, how === 'drug' ? 'Cleared by antibiotics.' : 'Eaten by immune cells.');
  }

  // ---- getting out: a trickle from every base that opens to the outside, and moments when many can leave at once ----
  const API = { live, say, emr, hurt, kill, rand, loseBase, nearBase, bonus(s, q) { const b = live(s).sort((a, b) => (b.shed || 0) - (a.shed || 0))[0]; leave(s, b && M.NICHE[b.id].way ? b.id : M.SCENARIOS[s.scen].start, q); } };
  const BLOCK = .35;                                         // while a boss is at work the ward is on alert
  // who is to blame: health per minute gained by healing and lost to each base and to sepsis, now, and for the harm not yet healed
  function blame(s, up, lost, load, dt) {
    const by = live(s).filter(b => b.harm > 0).map(b => ({ id: b.id, v: lost * b.harm / load * 60 })); if (s.sepHurt) by.push({ id: 'sepsis', v: s.sepHurt * 60 }); if (s.stray) by.push({ id: 'immune', v: s.stray * 60 });
    by.sort((a, b) => b.v - a.v); const net = (up - lost - s.sepHurt - s.stray) * 60; s.why = { net: s.health >= 100 && net > 0 ? 0 : net, heal: up * 60, by };
    s.cause = s.cause || {}; for (const x of by) s.cause[x.id] = (s.cause[x.id] || 0) + x.v / 60 * dt;
    let sum = 0; for (const k in s.cause) sum += s.cause[k];
    for (const k in s.cause) s.cause[k] *= (100 - s.health) / (sum || 1);   // healing pays back every cause in proportion
  }
  // ---- sepsis: what the body does to itself when bacteria are in the blood ----
  function sepsis(s, dt, down) {
    const w = s.sw, D = s.doc, v = s.bases.valve, neg = org(s).gram === '-' ? 1.25 : 1;
    let g = !down && w.inV ? .028 * neg * (.4 + .6 * w.n / 45) : -.024;
    if (v && v.n > 0) g += v.n / 100 * .014 * (v.low ? .3 : 1);     // a heart valve sheds into the blood all day
    s.sep = clamp(s.sep + g * dt, 0, 1);
    const up = s.sep >= .6 ? 2 : s.sep >= .3 ? 1 : 0;
    if (up > s.sepS) {
      s.sepS = up; s.ev.push({ k: 'sepsis', n: up });
      if (up === 1) { say(s, 'doctor', 'The patient is shivering. Blood cultures are drawn.', 'Bacteria in the blood is bacteraemia. The laboratory treats a blood culture as urgent, so results come back faster.'); emr(s, 'vital', 'Temp 39.2, heart rate 115. Two sets of blood cultures sent.', 'Two sets from two sites, because one bottle can be contaminated by skin bacteria.'); if (!D.on && !s.intents.some(i => i.kind === 'empiric')) intent(s, 'empiric', `FEVER → ${names(M.SCENARIOS[s.scen].empiric).toUpperCase()}`, 10); }
      if (up === 2) { say(s, 'doctor', 'Sepsis. Vessels are leaking and the patient is failing.', 'Sepsis is the body’s own response to infection turning on its organs. Signals meant for one site flood the whole circulation, so vessels everywhere leak and widen.'); emr(s, 'vital', 'Sepsis: blood pressure 88/50, lactate 4.1, confused. Antibiotics and fluids within the hour.', 'Lactate rises when tissues are short of oxygen. Early antibiotics save lives in sepsis.'); if (D.on && D.drugs.length < 2 && s.t > D.escAt) { D.escAt = s.t + 90; intent(s, 'escalate', 'SEPSIS → SECOND DRUG', LEAD); } }
    } else if (s.sep < [0, .18, .45][s.sepS]) s.sepS--;
    if (s.sepS >= 1 && D.stage >= 0 && D.stage < 4) D.at -= dt * .8;
    if (!s.shock && s.sep >= .97) { s.shock = true; s.stat.shock = (s.stat.shock || 0) + 1; s.ev.push({ k: 'shock' }); say(s, 'doctor', 'Septic shock. This patient is dying.', 'In septic shock blood pressure stays low even after fluids. Around a third or more of patients die.'); emr(s, 'vital', 'Septic shock. Noradrenaline started, moved to intensive care.', 'Noradrenaline squeezes the widened vessels to bring the pressure back up.'); }
    if (s.shock && s.sep < .7) { s.shock = false; emr(s, 'vital', 'Blood pressure holding. Noradrenaline being weaned.', ''); }
    s.sepHurt = s.shock ? .36 : s.sep >= .6 ? .07 : 0; s.health -= s.sepHurt * dt;
  }
  const illness = s => 1 + SPREAD / .02 * s.sick;            // an ill patient coughs, leaks and is handled more
  function leave(s, id, q) { const w = M.NICHE[id].way; s.trans = Math.min(100, s.trans + q); s.ways[w] = (s.ways[w] || 0) + q; }
  function transmit(s, dt, down) {
    const w = s.sw; s.dtr = 0;
    for (const b of live(s)) {
      b.rate = (b.shed || 0) * .016 * illness(s) * s.lv.iso * (s.boss ? BLOCK : 1); if (!b.rate) continue;
      s.dtr += b.rate; leave(s, b.id, b.rate * dt); b.out = (b.out || 0) + b.rate * dt;
      if (b.out > .4) { const n = M.NICHE[b.id]; s.ev.push({ k: 'shed', id: b.id, way: n.way, x: n.x, y: n.y, q: b.out }); b.out = 0; }
    }
    const c = s.carrier;
    if (!c) {
      if (s.t < s.carAt) return;
      const l = live(s).filter(b => M.NICHE[b.id].shed >= .25 && b.n > 16 && !b.low && b.role !== 'decoy' && !s.intents.some(i => i.target === b.id));
      if (!l.length) { s.carAt = s.t + 4; return; }
      let r = rand(s) * l.reduce((a, b) => a + M.NICHE[b.id].shed, 0), i = 0; while (i < l.length - 1 && (r -= M.NICHE[l[i].id].shed) > 0) i++;
      const n = M.NICHE[l[i].id]; s.carrier = { id: n.id, way: n.way, t: 0, life: s.stat.rides ? 21 : 34, fill: 0 };
      s.ev.push({ k: 'carrier', id: n.id, way: n.way, x: n.x, y: n.y });
      if (!s.saidW) s.saidW = {}; if (!s.saidW[n.way]) { s.saidW[n.way] = 1; say(s, 'spread', `${M.WAYS[n.way].carrier} at the ${n.name.toLowerCase()}: a way to the next patient.`, M.WAYS[n.way].bio); }
      return;
    }
    const n = M.NICHE[c.id], b = s.bases[c.id]; c.t += dt;
    if (!b || b.n <= 0 || b.role === 'decoy' || c.t > c.life) { s.carrier = null; s.carAt = s.t + 15 / s.lv.iso; s.stat.missed++; s.ev.push({ k: 'missed', id: c.id, way: c.way, x: n.x, y: n.y }); return; }
    if (!down && w.n > 10 && c.t > 1.2 && hyp(n.x - w.x, n.y - w.y) < 250) c.fill += dt / 2.2; else c.fill = Math.max(0, c.fill - dt / 3);
    if (c.fill >= 1) {
      const go = Math.min(12, w.n - 6), q = (1.2 + 2.9 * s.sick) * Math.min(1, .45 + b.n / 100) * s.lv.iso; w.n -= go; s.dna += 1; s.stat.rides++;
      leave(s, c.id, q); s.carrier = null; s.carAt = s.t + 23 / s.lv.iso;
      s.ev.push({ k: 'board', id: c.id, way: c.way, x: n.x, y: n.y, q, n: Math.round(go) });
    }
  }

  function repair(s, dt, down) {
    const w = s.sw;
    // a slice of the grid each step; wounds close from their edges
    const rows = 24, k = dt * GH / rows;
    for (let r = 0; r < rows; r++) {
      const j = s.row; s.row = (s.row + 1) % GH;
      for (let i = 0; i < GW; i++) {
        const c = j * GW + i;
        if (s.hot[c] > 0) {
          s.hot[c] = Math.max(0, s.hot[c] - k * .19);
          const d = s.dmg[c];                                // bacteria left inside a cell go on multiplying until it bursts
          if (d > .24 && d < .86) { s.dmg[c] = d + k * .14; if (d < .7 && s.dmg[c] >= .7) { s.stat.burst++; s.dna += .05; s.ev.push({ k: 'burst', x: (i + rand(s)) * CELL, y: (j + rand(s)) * CELL }); } }
        }
        if (s.dmg[c] <= 0) { if (s.gran[c] > 0) s.gran[c] = Math.max(0, s.gran[c] - k * .05); if (s.scar[c] > 0) s.scar[c] = Math.max(0, s.scar[c] - k * .004); continue; }
        if (s.hot[c] > 0) continue;
        const nb = Math.min(i ? s.dmg[c - 1] : 0, i < GW - 1 ? s.dmg[c + 1] : 0, j ? s.dmg[c - GW] : 0, j < GH - 1 ? s.dmg[c + GW] : 0);
        const edge = clamp(1.15 - nb, .12, 1);
        s.gran[c] = Math.min(1, s.gran[c] + k * .25 * edge);
        s.dmg[c] = Math.max(0, s.dmg[c] - k * .06 * s.lv.rep * edge * s.gran[c]);
        if (s.dmg[c] <= 0) { s.scar[c] = 1; s.stat.healed++; }
      }
    }
    for (const t of s.trail) { t.t += dt; if (t.t % 1 < dt) hurt(s, t.x, t.y, 44, .06); }
    s.trail = s.trail.filter(t => t.n > 0);
    // the crew: k 'p' scavenging macrophage, 'f' fibroblast
    if (s.t > s.crewAt && s.crew.length < 16 && !down) {
      s.crewAt = s.t + .8 / s.lv.rep;
      const t = s.trail.find(t => t.t > 5 && !t.by && hyp(t.x - w.x, t.y - w.y) < 1500);
      let q = null;
      if (t && s.crew.filter(c => c.k === 'p').length < 6) { t.by = 1; q = { k: 'p', tx: t.x, ty: t.y, job: t }; }
      else for (let i = 0; i < 40; i++) {
        const x = w.x + (rand(s) - .5) * 1700, y = w.y + (rand(s) - .5) * 1300, c = cellAt(x, y);
        if (s.dmg[c] > .45 && s.hot[c] <= 0 && hyp(x - w.x, y - w.y) > 190 && M.vesselAt(x, y).d > 25) { q = { k: 'f', tx: x, ty: y }; break; }
      }
      if (q) { const a = rand(s) * 6.28; s.crew.push(Object.assign(q, { x: q.tx + Math.cos(a) * 260, y: q.ty + Math.sin(a) * 260, a, t: 0, life: 24 })); }
    }
    for (const c of s.crew) {
      c.t += dt; c.life -= dt;
      const d = hyp(c.tx - c.x, c.ty - c.y);
      if (d > 14) { const sp = c.k === 'p' ? 95 : 70; c.x += (c.tx - c.x) / d * sp * dt; c.y += (c.ty - c.y) / d * sp * dt; c.a = Math.atan2(c.ty - c.y, c.tx - c.x); c.work = 0; }
      else {
        c.work = 1;
        if (c.k === 'p') { if (c.job.n > 0) { c.eat = (c.eat || 0) + dt; if (c.eat > 1.1) { c.eat = 0; c.job.n--; s.ev.push({ k: 'gulp', x: c.x, y: c.y }); } } else c.life = Math.min(c.life, 1); }
        else {
          const g = cellAt(c.x, c.y);
          for (const o2 of [0, 1, -1, GW, -GW]) { const q = g + o2; if (q >= 0 && q < s.dmg.length && s.dmg[q] > 0) { s.gran[q] = Math.min(1, s.gran[q] + dt * .8); s.dmg[q] = Math.max(0, s.dmg[q] - dt * .16); if (s.dmg[q] <= 0) { s.scar[q] = 1; s.stat.healed++; } } }
          if (s.dmg[g] <= .05) { const a = c.a + (rand(s) - .5) * 2.4; const x = c.x + Math.cos(a) * 62, y = c.y + Math.sin(a) * 62; if (s.dmg[cellAt(x, y)] > .1) { c.tx = x; c.ty = y; } else c.life -= dt * 6; }
        }
      }
      if (!down && hyp(c.x - w.x, c.y - w.y) < 40 + 5 * Math.sqrt(w.n) && w.down <= 0) { c.life = 0; s.dna += .4; s.ev.push({ k: 'crew', x: c.x, y: c.y, c: c.k }); if (!s.saidR) { s.saidR = 1; say(s, 'repair', 'You broke up a repair crew. Their cells feed you.', 'Healing runs in order: clot, then macrophages clearing debris, then fibroblasts laying collagen, then slow remodelling into scar. Infection keeps a wound stuck at the second step.'); } }
    }
    s.crew = s.crew.filter(c => c.life > 0);
  }

  function finish(s, how) {
    if (s.over) return; s.over = how; s.overAt = s.t; s.intents = [];
    if (how === 'dead') emr(s, 'vital', 'Time of death recorded.', 'A pathogen that kills its host before it spreads dies with it.');
    if (how === 'isolated') emr(s, 'note', 'Moved to a single room. Contact precautions in place.', '');
    if (how === 'home') emr(s, 'note', 'Well enough to go home. Discharged with a follow-up appointment.', '');
    if (how === 'cleared') emr(s, 'note', 'Cultures negative. Plan for discharge.', '');
    if (how === 'spread') emr(s, 'note', 'Second patient on the ward with the same organism. Infection control informed.', 'Transmission is the only score natural selection keeps.');
    s.ev.push({ k: 'over', how });
  }
  function resembles(s) {
    const h = id => has(s, id);
    return { saureus: h('vanA') ? 'VRSA: vancomycin-resistant S. aureus. Fewer than 20 US cases have been confirmed.' : h('pbp2a') ? 'MRSA: methicillin-resistant S. aureus.' : 'MSSA: methicillin-susceptible S. aureus.',
      sepi: h('pbp2a') ? 'MRSE: the usual hospital form of S. epidermidis.' : 'A methicillin-susceptible S. epidermidis.',
      ecoli: h('ndm') || h('kpc') ? 'CRE: a carbapenem-resistant Enterobacterales.' : h('esbl') ? 'An ESBL-producing E. coli.' : 'An ordinary uropathogenic E. coli.',
      paer: h('ndm') || h('kpc') ? 'A carbapenem-resistant P. aeruginosa.' : 'A wild-type P. aeruginosa, which is already hard to treat.',
      spneumo: h('pbp2a') ? 'DRSP: drug-resistant S. pneumoniae.' : 'A penicillin-susceptible pneumococcus.' }[s.org];
  }
  // plain-object snapshot, for hot reload
  function save(s) { const o = Object.assign({}, s, { ev: [] }); for (const k of ['dmg', 'gran', 'scar', 'hot']) o[k] = Array.from(s[k], x => Math.round(x * 100) / 100); return o; }
  function load(o) { for (const k of ['dmg', 'gran', 'scar', 'hot']) o[k] = Float32Array.from(o[k]); o.ev = []; return o; }

  G.RogueFlora = { DAY, CALL, ways, calls, calling, bursts, holing, sight, doseAt, gap, DRIPS, STAY, NMAX, CELL, GW, GH, COST, STAGE, newGame, tick, useSkill, skills, takeOver, toggleLow, setRole, roleOf, worn, lurker, ROLE_N, REST, HID, pick, reroll, cards, answers, live, noise, stageOf, freeSite, nearBase, route, path, doors, DOOR, DOOR_N, NEED, illness, hush: s => X.hush(s, API), day, has, efficacy, resembles, save, load, names, rand };
})(typeof window !== 'undefined' ? window : globalThis);
