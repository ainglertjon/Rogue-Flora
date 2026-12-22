// Plays the whole game with scripted players and prints how it went.
//   node test/play.js [games per pair] [style]
require('../engine.js');
const C = globalThis.RogueFlora, M = globalThis.RogueBody, hyp = Math.hypot;
const PAIRS = []; M.LEVELS.forEach((l, i) => { for (const o in M.SCENARIOS[l.scen].orgs) PAIRS.push([i, o]); });

// good: spreads out, defends, reads the cards. fair: the same ideas, slower and less exact. plain: spreads out, random cards, no skills. sitter: never leaves home.
function play(sc, org, seed, style, trace, stop) {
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
    think -= dt;
    if (think <= 0 && w.down <= 0) {
      think = style === 'good' ? .5 : style === 'fair' ? 2 : 1.5; inp.plant = false;
      const site = C.freeSite(s);
      const want = style === 'sitter' ? 1 : style === 'good' ? (s.health < 45 ? 3 : 6) : 5;
      const home = C.nearBase(s), car = s.carrier, cn = car && M.NICHE[car.id];
      if (car && car.seen === undefined) car.seen = style === 'good' ? 1 : style === 'fair' ? r() < .55 : 0;
      if (car && car.seen && w.n > 14 && car.life - car.t > 3) { if (hyp(cn.x - w.x, cn.y - w.y) > 200 && !(goal === cn && s.auto)) { goal = cn; s.auto = C.route(w.x, w.y, cn.x, cn.y); } }
      else       if (site && nb.length < want && w.n > 16 && (style !== 'sitter' || site.id === M.SCENARIOS[M.LEVELS[sc].scen].start)) { inp.plant = true; s.auto = [[site.x, site.y]]; goal = null; }
      else if (home && w.n < 40) { s.auto = null; goal = null; }
      else if (nb.length < want && style !== 'sitter' && (!s.auto || !goal)) {
        const free = M.NICHES.filter(n => !(s.bases[n.id] && (s.bases[n.id].n > 0 || s.bases[n.id].ban > 0)));
        const val = n => (hyp(n.x - w.x, n.y - w.y) / 900) - (style === 'good' ? (M.HOME[org].includes(n.id) ? 1.2 : 0) + n.shed * 1.5 + (n.blood < .3 ? .8 : 0) - Math.max(0, n.harm - 1) * 1.5 : r() * 2);
        goal = free.sort((a, b) => val(a) - val(b))[0]; if (goal) s.auto = C.route(w.x, w.y, goal.x, goal.y);
      } else if ((style === 'good' || style === 'fair') && !s.auto && nb.length) {
        const b = nb.sort((a, b) => s.cells.filter(c => c.tgt === b.id).length - s.cells.filter(c => c.tgt === a.id).length)[0], n = M.NICHE[b.id];
        if (hyp(n.x - w.x, n.y - w.y) > 220) s.auto = C.route(w.x, w.y, n.x, n.y);
      }
      if (style === 'good' || (style === 'fair' && r() < .6)) {
        const close = s.cells.filter(c => hyp(c.x - w.x, c.y - w.y) < 230).length;
        if (close > 2) C.useSkill(s, 'toxin'); if (close > 1) C.useSkill(s, 'sign'); if (nb.length > 2) C.useSkill(s, 'qs'); if (s.ab > .5) C.useSkill(s, 'phase');
        for (const b of nb) { const hunted = s.intents.some(i => i.kind === 'scan' && i.target === b.id) || (s.health < (b.low ? 48 : 32) && M.NICHE[b.id].harm > .35 && s.trans < 92); if (b.low !== hunted) C.toggleLow(s, b.id); }
      }
    }
    C.tick(s, dt, inp); s.ev.length = 0;
    if (trace && Math.abs(s.t % 30) < dt) console.log(Math.round(s.t) + 's', 'sw', Math.round(w.n), 'hp', Math.round(s.health), 'tr', Math.round(s.trans), 'ab', s.ab.toFixed(1), 'cells', s.cells.length, s.doc.drugs.join('+'), C.live(s).map(b => b.id + Math.round(b.n)).join(' '));
  }
  return { how: s.over || 'timeout', t: s.t, s, drafts };
}
module.exports = { play, PAIRS };
if (require.main === module) {
  const only = process.argv[4] ? process.argv[4].split(',').map(Number) : null; if (only) { const k = PAIRS.filter(p => only.includes(p[0] + 1)); PAIRS.length = 0; PAIRS.push(...k); }
  const N = +process.argv[2] || 10, styles = process.argv[3] ? [process.argv[3]] : ['good', 'fair', 'plain', 'sitter'];
  for (const st of styles) {
    const tot = {}; let T = 0, k = 0;
    for (const [sc, o] of PAIRS) {
      const r = {}; let t = 0, d = 0, f = 0, l = 0, b = 0, rd = 0;
      for (let i = 1; i <= N; i++) { const g = play(sc, o, i * 7919, st); r[g.how] = (r[g.how] || 0) + 1; tot[g.how] = (tot[g.how] || 0) + 1; t += g.t; d += g.drafts.length; f += g.s.stat.founded; l += g.s.stat.lost; b += g.s.stat.best; rd += g.s.stat.rides; T += g.t; k++; }
      console.log(st.padEnd(7), ((sc + 1) + ' ' + M.LEVELS[sc].scen + '/' + o).padEnd(20), JSON.stringify(r).padEnd(44), (t / N / 60).toFixed(1) + ' min', 'drafts', (d / N).toFixed(1), 'founded', (f / N).toFixed(1), 'lost', (l / N).toFixed(1), 'best', (b / N).toFixed(1), 'rides', (rd / N).toFixed(1));
    }
    console.log(st, JSON.stringify(tot), (T / k / 60).toFixed(1) + ' min\n');
  }
}
