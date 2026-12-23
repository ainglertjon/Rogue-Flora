// Plays the whole game with scripted players and prints how it went.
//   node test/play.js [games per pair] [style]
require('../engine.js');
const C = globalThis.RogueFlora, M = globalThis.RogueBody, hyp = Math.hypot;
const X = globalThis.RogueBoss, PAIRS = []; M.LEVELS.forEach((l, i) => { for (const o in M.SCENARIOS[l.scen].orgs) PAIRS.push([i, o]); });

// good: spreads out, defends, reads the cards. fair: the same ideas, slower and less exact. plain: spreads out, random cards, no skills. sitter: never leaves home.
// good/nursery, good/toxin, good/decoy and good/none play like good but use that one role only, or none.
function play(sc, org, seed, how, trace, stop) {
  const [style, only] = how.split('/');
  const s = C.newGame(sc, org, seed), dt = 1 / 20; let goal = null, think = 0, inp = { x: 0, y: 0 }, drafts = [];
  const r = () => C.rand(s);
  while (!s.over && !(stop && stop(s))) {
    if (s.draft) {
      drafts.push(Math.round(s.t));
      const rank = ['persister', 'biofilm', 'toxin', 'adhesin', 'chips', 'coag', 'cinh', 'sidero', 'qs', 'oag', 'capsule', 'cprot', 'phase'];
      let p = s.draft[Math.floor(r() * s.draft.length)];
      if (style === 'fair') p = s.draft.find(i => C.answers(s, i)) || p;
      if (style === 'good') p = s.draft.find(i => C.answers(s, i)) || rank.find(i => s.draft.includes(i)) || p;
      C.pick(s, p);
    }
    const w = s.sw, nb = C.live(s);
    // a player who has learnt about sepsis waits out of the blood until it settles
    if (style === 'good' || style === 'fair') { const lim = style === 'good' ? .55 : .8; if (!w.inV && w.down <= 0 && s.sep > lim) s.rest = 1; if (s.sep < lim * .45) s.rest = 0; if (s.rest && !w.inV && !s.boss) { const h = C.nearBase(s); if (h || !s.auto) { s.auto = null; inp.plant = !!C.freeSite(s) && w.n > 16; C.tick(s, dt, inp); if (s.meet) s.meet = false; s.ev.length = 0; if (s.draft) think = 0; else continue; } } }
    think -= dt;
    if (think <= 0 && w.down <= 0) {
      think = style === 'good' ? .5 : style === 'fair' ? 2 : 1.5; inp.plant = false;
      const site = C.freeSite(s);
      const want = style === 'sitter' ? 1 : style === 'good' ? (s.health < 45 ? 3 : 6) : 5;
      const home = C.nearBase(s), car = s.carrier, cn = car && M.NICHE[car.id];
      if (car && car.seen === undefined) car.seen = style === 'good' ? 1 : style === 'fair' ? r() < .55 : 0;
      if (car && car.seen && w.n > 14 && car.life - car.t > 3) { if (hyp(cn.x - w.x, cn.y - w.y) > 200 && !(goal === cn && s.auto)) { goal = cn; s.auto = C.path(s, cn.x, cn.y); } }
      else       if (site && nb.length < want && w.n > 16 && (style !== 'sitter' || site.id === M.SCENARIOS[M.LEVELS[sc].scen].start)) { inp.plant = true; s.auto = [[site.x, site.y]]; goal = null; }
      else if (home && w.n < 40) { s.auto = null; goal = null; }
      else if (nb.length < want && style !== 'sitter' && (!s.auto || !goal)) {
        const free = M.NICHES.filter(n => !(s.bases[n.id] && (s.bases[n.id].n > 0 || s.bases[n.id].ban > 0)));
        const val = n => (hyp(n.x - w.x, n.y - w.y) / 900) - (style === 'good' ? (M.HOME[org].includes(n.id) ? 1.2 : 0) + n.shed * 1.5 + (n.blood < .3 ? .8 : 0) - Math.max(0, n.harm - 1) * 1.5 : r() * 2);
        goal = free.sort((a, b) => val(a) - val(b))[0]; if (goal) s.auto = C.path(s, goal.x, goal.y);
      } else if ((style === 'good' || style === 'fair') && !s.auto && nb.length) {
        const b = nb.sort((a, b) => s.cells.filter(c => c.tgt === b.id).length - s.cells.filter(c => c.tgt === a.id).length)[0], n = M.NICHE[b.id];
        if (hyp(n.x - w.x, n.y - w.y) > 220) s.auto = C.path(s, n.x, n.y);
      }
      if (style === 'good' || (style === 'fair' && r() < .6)) {
        const close = s.cells.filter(c => hyp(c.x - w.x, c.y - w.y) < 230).length;
        if (close > 2) C.useSkill(s, 'toxin'); if (close > 1) C.useSkill(s, 'sign'); if (nb.length > 2) C.useSkill(s, 'qs'); if (s.ab > .5) C.useSkill(s, 'phase');
        roles(s, nb, style, only, r);
        const hunt = s.intents.some(i => i.kind === 'hunt');
        for (const b of nb) { if (b.lowT || (s.boss && s.boss.id === 'phage')) continue; if (hunt && b.low && (b.hid || 0) > C.HID - 20) { C.toggleLow(s, b.id); continue; } const hunted = !hunt && s.intents.some(i => i.kind === 'scan' && i.target === b.id) || (s.health < (b.low ? 48 : 32) && M.NICHE[b.id].harm > .35 && s.trans < 92); if (b.low !== hunted) C.toggleLow(s, b.id); }
      }
    }
    if (s.meet) s.meet = false;
    let use = inp; if (s.boss && style !== 'plain' && style !== 'sitter' && w.down <= 0) use = fight(s, style, dt) || inp;
    C.tick(s, dt, use); s.ev.length = 0;
    if (trace && Math.abs(s.t % 30) < dt) console.log(Math.round(s.t) + 's', 'sw', Math.round(w.n), 'hp', Math.round(s.health), 'tr', Math.round(s.trans), 'ab', s.ab.toFixed(1), 'cells', s.cells.length, s.doc.drugs.join('+'), C.live(s).map(b => b.id + Math.round(b.n)).join(' '));
  }
  return { how: s.over || 'timeout', t: s.t, s, drafts };
}
// how a player who has read the roles card uses them: two factories while the patient can take it, a decoy where nothing spreads, nurseries for the rest
function roles(s, nb, style, only, r) {
  if (only === 'none') return;
  const can = id => !only || only === id, set = (b, id) => { if (b && C.roleOf(b) !== id && !(b.next && b.next.role === id) && !b.low) C.setRole(s, b.id, id); };
  const big = nb.filter(b => b.n >= C.ROLE_N && !b.low), deep = big.filter(b => !M.NICHE[b.id].surface), room = style === 'fair' ? 55 : 50;
  if (only) { for (const b of big) set(b, M.NICHE[b.id].surface && only !== 'nursery' ? null : only); return; }
  const as = (b, id) => b.role === id || (b.next && b.next.role === id);
  const facs = deep.filter(b => as(b, 'toxin'));
  if (facs.length && s.health < room - 8) set(facs[0], 'nursery');
  else if (facs.length < 2 && s.health > room + 8 && s.trans < 90 && s.sep < .5) set(deep.filter(b => !as(b, 'toxin') && !as(b, 'decoy') && b.n > 45).sort((p, q) => M.NICHE[q.id].harm - M.NICHE[p.id].harm)[0], 'toxin');
  const dec = deep.find(b => as(b, 'decoy')), idle = deep.filter(b => !as(b, 'toxin') && !as(b, 'decoy') && !C.worn(b) && M.NICHE[b.id].shed < .3);
  if (dec && C.worn(dec)) set(dec, 'nursery'); else if (!dec && nb.length > 3) set(idle.sort((p, q) => M.NICHE[p.id].shed - M.NICHE[q.id].shed || p.n - q.n)[0], 'decoy');
  for (const b of big) if (!b.role && !b.next) set(b, 'nursery');
}
// how a player who has read the boss card fights it. fair reacts late.
function fight(s, style, dt) {
  const b = s.boss, w = s.sw, m = s.mind || (s.mind = {}), slow = style === 'fair' ? .55 : .15, go = (x, y, k) => { const d = hyp(x - w.x, y - w.y) || 1, f = Math.min(1, d / 60) * (k || 1); return { x: (x - w.x) / d * f, y: (y - w.y) / d * f }; };
  const walk = (x, y, r) => { if (hyp(x - w.x, y - w.y) < (r || 420)) { s.auto = null; return 1; } if (!s.auto || m.tx !== x || m.ty !== y) { m.tx = x; m.ty = y; s.auto = C.path(s, x, y); } return 0; };
  const away = (x, y) => { const d = hyp(x - w.x, y - w.y) || 1; return { x: (w.x - x) / d, y: (w.y - y) / d }; };
  if (w.n < 17) { const l = C.live(s).map(e => M.NICHE[e.id]).sort((p, q) => hyp(p.x - w.x, p.y - w.y) - hyp(q.x - w.x, q.y - w.y))[0]; m.heal = 1; if (l && b.id !== 'pet' && b.id !== 'phage') { if (walk(l.x, l.y, 200)) return { x: 0, y: 0 }; return null; } }
  if (m.st !== b.st) { m.st = b.st; m.d = 0; } m.d += dt; const late = m.d < slow, d = hyp(b.x - w.x, b.y - w.y);
  if (b.id === 'maggot') { if (!walk(1600, 5470, 520)) return null; if (late) return { x: 0, y: 0 }; if (b.st === 'rest') return go(b.x, b.y); if (b.st === 'aim' || b.st === 'lunge') { const a = Math.atan2(w.y - b.y, w.x - b.x) + 1.57; return { x: Math.cos(a), y: Math.sin(a) }; } return d < 240 ? away(b.x, b.y) : d > 400 ? go(b.x, b.y) : { x: 0, y: 0 }; }
  if (b.id === 'phage') { const l = C.live(s).map(e => M.NICHE[e.id]).sort((p, q) => hyp(p.x - w.x, p.y - w.y) - hyp(q.x - w.x, q.y - w.y))[0]; if (!l) return null; if (!walk(l.x, l.y, 150)) return null; const e = s.bases[l.id], inn = b.ph.filter(p => p.go === l.id && !p.on), c = inn.some(p => hyp(p.x - l.x, p.y - l.y) < (style === 'fair' ? 190 : 260)); if (e.low !== c) C.toggleLow(s, l.id); return { x: 0, y: 0 }; }
  if (b.id === 'drain') { if (!walk(b.x, b.y, 480)) return null; if (b.st === 'flush' && !late) return away(b.x, b.y); return d < 200 ? away(b.x, b.y) : d > 290 ? go(b.x, b.y) : { x: 0, y: 0 }; }
  if (b.id === 'infusion') { const k = X.KID.map(i => M.NICHE[i]).sort((p, q) => hyp(p.x - w.x, p.y - w.y) - hyp(q.x - w.x, q.y - w.y))[0]; if (!walk(k.x, k.y, 200)) return null; const g = go(k.x, k.y); return { x: g.x, y: g.y, plant: !(s.bases[k.id] && s.bases[k.id].n > 0) && w.n > 30 }; }
  if (b.id === 'surgeon') { if (b.st === 'mark' && !late) { const a = b.a + 1.57, q = (w.x - b.cx) * Math.cos(a) + (w.y - b.cy) * Math.sin(a) >= 0 ? 1 : -1; return { x: Math.cos(a) * q, y: Math.sin(a) * q }; } const v = M.vesselAt(w.x, w.y), a = Math.atan2(w.y - v.y, w.x - v.x); if (w.inV) return { x: Math.cos(a) || 1, y: Math.sin(a) }; return v.d > 150 ? go(v.x, v.y) : v.d < 80 ? away(v.x, v.y) : { x: 0, y: 0 }; }
  if (b.id === 'giant') { if (b.st === 'choke') return go(b.x, b.y); const l = C.live(s).filter(e => e.n >= 55 && !M.NICHE[e.id].surface).map(e => M.NICHE[e.id]).sort((p, q) => hyp(p.x - w.x, p.y - w.y) - hyp(q.x - w.x, q.y - w.y))[0]; if (!l) return d < 320 ? away(b.x, b.y) : null; const a = Math.atan2(l.y - b.y, l.x - b.x); if (!walk(l.x, l.y, 420)) return null; return go(l.x + Math.cos(a) * 190, l.y + Math.sin(a) * 190); }
  if (b.id === 'plasma') { if (!walk(b.x, b.y, 420)) return null; const a = Math.atan2(w.y - b.y, w.x - b.x) + (style === 'fair' ? .5 : 1); return go(b.x + Math.cos(a) * 150, b.y + Math.sin(a) * 150); }
  if (b.id === 'pet') { const c = C.live(s).some(e => { const q = (M.NICHE[e.id].y - b.y) * b.dir; return b.st === 'sweep' && !e.low && q > 0 && q < (style === 'fair' ? 420 : 700); }); if (c) C.hush(s); const q = (w.y - b.y) * b.dir; if (b.st === 'sweep' && q > -90 && q < 420) { s.auto = null; return { x: 0, y: 0 }; } return null; }
  return null;
}
module.exports = { play, PAIRS };
if (require.main === module) {
  const only = process.argv[4] ? process.argv[4].split(',').map(Number) : null; if (only) { const k = PAIRS.filter(p => only.includes(p[0] + 1)); PAIRS.length = 0; PAIRS.push(...k); }
  const N = +process.argv[2] || 10, styles = process.argv[3] ? [process.argv[3]] : ['good', 'fair', 'plain', 'sitter'];
  for (const st of styles) {
    const tot = {}; let T = 0, k = 0;
    for (const [sc, o] of PAIRS) {
      const r = {}; let t = 0, d = 0, f = 0, l = 0, b = 0, rd = 0, bw = 0, bt = 0, bl = 0;
      for (let i = 1; i <= N; i++) { const g = play(sc, o, i * 7919, st); r[g.how] = (r[g.how] || 0) + 1; tot[g.how] = (tot[g.how] || 0) + 1; t += g.t; d += g.drafts.length; f += g.s.stat.founded; l += g.s.stat.lost; b += g.s.stat.best; rd += g.s.stat.rides; if (g.s.bossDone === 'beaten') bw++; bt += g.s.bossT || 0; bl += g.s.toll.boss || 0; T += g.t; k++; }
      console.log(st.padEnd(7), ((sc + 1) + ' ' + M.LEVELS[sc].scen + '/' + o).padEnd(20), JSON.stringify(r).padEnd(44), (t / N / 60).toFixed(1) + ' min', 'drafts', (d / N).toFixed(1), 'founded', (f / N).toFixed(1), 'lost', (l / N).toFixed(1), 'best', (b / N).toFixed(1), 'rides', (rd / N).toFixed(1), M.LEVELS[sc].boss, 'beaten', bw + '/' + N, (bt / N).toFixed(0) + ' s', 'cost', (bl / N).toFixed(0));
    }
    console.log(st, JSON.stringify(tot), (T / k / 60).toFixed(1) + ' min\n');
  }
}
