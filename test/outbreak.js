// Scripted players for stage 2, the hospital outbreak.   node test/outbreak.js saureus reader,button,idle 40 [gene+gene]
// reader: rides whoever visits the most empty beds.  button: keeps pressing the one big button.  idle: does nothing.
require('../outbreak.js');
const W = globalThis.RogueOutbreak;
function play(org, kind, seed, genes) {
  const s = W.newGame(org, genes || [], seed), sink = W.ORG[org].sink; let q = seed * 7 + 3, wait = 0, aim = null; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
  const empty = i => s.beds[i].load < 10 && !s.beds[i].leave;
  const worth = c => { let v = 0, w = 1; for (const p of c.plan.slice(c.st === 'stop' ? 1 : 0, 4)) { if (p.bed == null) w *= sink && p.sink != null ? .9 : .6; else if (empty(p.bed)) v += w; } return v; };
  while (!s.over) {
    W.step(s, .05); s.ev.length = 0; if (s.draft) { W.take(s, s.draft[kind === 'reader' ? 0 : Math.floor(r() * s.draft.length)]); continue; } if (kind === 'idle') continue;
    const c = W.ride(s), d = c && c.dial; if (!d) aim = null;
    if (d && d.hit == null) { if (aim == null) aim = r() < (kind === 'reader' ? .8 : .4) ? (d.z0 + d.z1) / 2 : r(); if (W.needle(d) >= aim) W.dodge(s); continue; }
    if ((wait -= .05) > 0) continue; wait = .6; if (kind === 'button') { W.act(s); continue; }
    if (s.next && s.next.k === 'swab' && s.next.at - s.t < 6) W.hideBay(s, s.next.bay);
    if (c && W.canPlant(s) && empty(c.plan[0].bed)) W.plant(s);
    const now = c && c.cells >= 12 ? worth(c) : -1, best = s.car.filter(k => W.canClimb(s, k) >= 12).map(k => [k, worth(k)]).sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] && best[1] > now + .3) W.climb(s, best[0].k);
  }
  return s;
}
module.exports = play;
if (require.main === module) {
  const [, , org = 'saureus', kinds = 'reader,button,idle', n = 40, genes] = process.argv;
  for (const kind of kinds.split(',')) {
    const g = Array.from({ length: +n }, (_, i) => play(org, kind, (i + 1) * 7919, genes ? genes.split('+') : [])), w = g.filter(s => s.over === 'win').map(s => s.t / 60).sort((a, b) => a - b), av = f => (g.reduce((a, s) => a + f(s), 0) / g.length).toFixed(1);
    console.log(org, kind, 'won', w.length, 'of', g.length, w.length ? `median win ${w[w.length >> 1].toFixed(1)} min` : '', '| gone', g.filter(s => s.over === 'gone').length, '| best', av(s => s.best), 'reached', av(s => s.reached), 'found', av(s => s.found), 'hand/trolley/sink', av(s => s.via.hand), av(s => s.via.trolley), av(s => s.via.sink));
  }
}
