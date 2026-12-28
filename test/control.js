// Plays stage 4, the hospital against the outbreak, from the command line. node test/control.js [saureus|paer] [player,player] [games] [gene+gene]
//   reader  investigates, finds the source and deals with it   novice  suspects the wrong thing first, disinfects the drain instead of replacing it, swabs little   people  the same, but never touches the sink or the trolley   careless  waits, counts only the ill, then acts at random   idle  answers the questions and does nothing
require('../control.js');
const C = RogueControl, W = RogueOutbreak;
function play(org, kind, seed, traits, carry, each) {
  const s = C.newGame(org, traits || [], carry || null, seed), good = kind !== 'careless' && kind !== 'idle', finds = kind === 'reader' || kind === 'novice', best = () => C.SUS.filter(id => !s.tried.includes(id)).map(id => { const t = C.tally(s, id); return [t[0] / t[1] - t[2] / t[3], id]; }).sort((a, b) => b[0] - a[0])[0][1]; let next = 0, n = seed; const r = () => (n = n * 48271 % 2147483647) / 2147483647, src = s.src;
  while (!s.over) {
    if (s.ask === 'real') C.answer(s, kind === 'careless' && !s.waited ? 'wait' : 'yes'); else if (s.ask === 'define') C.answer(s, kind === 'careless' ? 'narrow' : 'right'); else if (s.ask === 'link') C.link(s, kind === 'people' || kind === 'novice' && !s.suspect ? 'n0' : best()); else if (s.ask === 'print') C.match(s, s.prints.rows.map(q => q.same)); else if (s.ask === 'drug') C.drug(s, C.drugs(s).findIndex((_, i) => C.works(s, i))); else if (s.ask === 'final') C.seenLast(s);
    else {
      if (s.t > next) { next = s.t + C.DAY * .8; if (each) each(s);
        if (good) { const go = []; if (s.short > s.t) go.push(['ward', 0, 'borrow']); go.push(['ward', 0, 'rub']); if (finds) { if (s.proof && src < 3) go.push(['spot', src, 'guard'], ['spot', src, s.used[src] > 1e8 || s.spots[src] < C.LIVE ? 'x' : kind === 'reader' ? 'pipe' : 'foam']); if (s.proof && src === 3) go.push(['spot', 3, 'wipe']); if (s.tried.length && !s.proof && !s.labs.length) C.relook(s) && C.link(s, best()); }
          s.beds.forEach((b, i) => { if (b.known) go.push(['bed', i, 'room'], ['bed', i, 'gloves']); }); if (kind !== 'novice' && s.t - s.clean < C.DAY * 1.5 && (!s.proof || s.used[src] > 1e8)) { const i = s.beds.findIndex(b => b.known); if (i >= 0 && !s.bayAt) { const j = s.beds.findIndex((b, q) => W.BEDS[q].b === W.BEDS[i].b && !b.known && !b.resAt); if (j >= 0) go.push(['bed', j, 'bay']); } } go.push(['ward', 0, 'cohort'], ['ward', 0, 'push']);
          for (const [k, i, id] of go) { const a = C.actions(s, k, i).find(q => q.id === id); if (a && !a.off) C.act(s, k, i, id); else if (a && id === 'pipe' && s.hours < 3) break; } }
        else if (kind === 'careless' && s.hours) { const k = ['ward', 'bed', 'bed', 'nurse', 'spot'][Math.floor(r() * 5)], i = Math.floor(r() * { ward: 1, bed: 12, nurse: 3, spot: 4 }[k]), l = C.actions(s, k, i).filter(a => !a.off); if (l.length) C.act(s, k, i, l[Math.floor(r() * l.length)].id); } }
      C.step(s, .05); s.ev.length = 0; }
  } return s;
}
module.exports = play;
if (require.main === module) { const [, , org, kinds, games, genes] = process.argv; for (const o of org ? [org] : ['saureus', 'paer']) for (const k of (kinds || 'reader,novice,people,careless,idle').split(',')) { const g = Array.from({ length: +(games || 60) }, (_, i) => play(o, k, (i + 1) * 7919, genes ? genes.split('+') : [])), w = g.filter(s => s.over === 'win'), m = f => (g.reduce((a, s) => a + f(s), 0) / g.length).toFixed(1), q = w.map(C.day).sort((a, b) => a - b);
  console.log(`${o} ${k}: won ${w.length} of ${g.length}, median day ${q[q.length >> 1] || '-'} (${((q[q.length >> 1] || 0) * C.DAY / 60).toFixed(1)} min) | late ${g.filter(s => s.over === 'late').length} | new ${m(s => s.news)} caught ${m(s => s.caught)} resets ${m(s => s.resets)} icu ${m(s => s.icu)} via hand/trolley/sink ${['hand', 'trolley', 'sink'].map(v => m(s => s.eps.filter(e => e.via === v).length)).join(' ')} ends day ${m(C.day)}`); } }
