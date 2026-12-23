// Rogue Flora — one signature threat per hospital. Each has an attack you can see coming and a
// weakness taken from how the real thing fails. Runs inside engine.js; no DOM.
(function (G) {
  const M = G.RogueBody, hyp = Math.hypot, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const STAY = 150;                                          // seconds before a boss you ignore gives up and goes

  const BOSSES = {
    maggot: { name: 'Maggot therapy', bar: 'Larva', does: 'It eats the wound base, and lunges at your swarm.', weak: 'After a lunge it rests. Smother it then.', tip: { wait: 'Keep moving. It will lunge, then have to rest.', now: 'It is resting: get on top of it.' },
      bio: 'Sterile greenbottle larvae are a licensed wound treatment. They dissolve dead tissue, eat bacteria and break up biofilm. They breathe through openings at the tail, so they suffocate if a dressing seals the air out.',
      won: 'The larva suffocated. Dressing removed.', emr: 'Larval therapy applied to the wound.' },
    phage: { name: 'Phage therapy', bar: 'Phages left', does: 'Phages fly at the awake base nearest you. Each one bursts cells and copies itself.', weak: 'They cannot copy themselves in resting cells. Turn the base into a reservoir just before they land.', tip: { wait: 'Stay beside an awake base to draw them in.', now: 'They are nearly there: make it a reservoir now.' },
      bio: 'Bacteriophages are viruses that infect only bacteria. They need a busy cell to copy themselves in, so one that lands on a dormant cell is usually wasted.',
      won: 'Phage count undetectable. Treatment stopped.', emr: 'Bacteriophage cocktail given under a compassionate-use licence.' },
    drain: { name: 'The chest drain', bar: 'Drain flow', does: 'It sucks in your swarm and empties the base beside it. Every so often it is flushed.', weak: 'Drains clog. Tear tissue near the tip, and back off when it flushes.', tip: { wait: 'Tear tissue near the tip without being pulled in.', now: 'It is about to be flushed: get back.' },
      bio: 'A drain in infected fluid often blocks with fibrin, pus and DNA from dead neutrophils. It is flushed with saline to keep it open.',
      won: 'Drain blocked and removed.', emr: 'Chest drain inserted under ultrasound.' },
    infusion: { name: 'The last-resort drug', bar: 'Kidneys', does: 'It runs in nonstop. Every few seconds a surge spreads from the heart, and no gene stops it.', weak: 'It poisons the kidneys. Damage either kidney until the doctors have to stop.', tip: { wait: 'Get to a kidney and tear it up.', now: 'A dose is coming: shelter beside a base, out of the blood.' },
      bio: 'Colistin was nearly abandoned in the 1970s because it injures the kidneys. It came back for infections nothing else treats, and failing kidneys are still the usual reason to stop it.',
      won: 'Creatinine has tripled. Infusion stopped.', emr: 'Last-line infusion started. Kidney function to be checked every 6 hours.' },
    surgeon: { name: 'The surgeon', bar: 'Clear view', does: 'A line marks each cut, always aimed at your swarm.', weak: 'Bleeding hides the field. Stand beside a vessel, then slip away so the cut opens it.', tip: { wait: 'Wait beside a red vessel, not inside it.', now: 'The cut is coming: get off the line.' },
      bio: 'Removing infected tissue is often the only thing that works. A bleeding vessel hides everything, and the operation stops until it is controlled.',
      won: 'Bleeding not controlled. Wound packed, theatre abandoned.', emr: 'Taken to theatre for exploration and debridement.' },
    giant: { name: 'The giant cell', bar: 'Giant cell', does: 'It hunts your swarm and swallows small bases whole.', weak: 'It chokes on anything too big. Lead it into a base of 55 or more.', tip: { wait: 'You are faster. Lead it to a big base.', now: 'It is choking: attack it.' },
      bio: 'Around plastic and other things they cannot swallow, macrophages fuse into giant cells with dozens of nuclei. Faced with something too large they spill their enzymes outward, which is called frustrated phagocytosis.',
      won: 'Biopsy: spent giant cells around the catheter track.', emr: 'Foreign-body reaction around the catheter.' },
    plasma: { name: 'The plasma cell', bar: 'Plasma cell', does: 'It remembers you from the vaccine and fires antibody from a lymph node.', weak: 'Weave between the antibodies and tear the node apart.', tip: { wait: 'Get to the lymph node.', now: 'Stay close and keep moving.' },
      bio: 'A vaccine leaves long-lived plasma cells and memory B cells behind. One plasma cell can release thousands of antibody molecules every second.',
      won: 'Lymph node destroyed by abscess. Antibody level falling.', emr: 'Strong antibody response, consistent with vaccination.' },
    pet: { name: 'The PET scan', bar: 'Search', does: 'A band of light sweeps the body. Any awake base or moving swarm it touches is found and treated.', weak: 'It only sees activity. Quiet your bases just before it reaches them, and hold still as it passes you. Three clean sweeps end it.', tip: { wait: 'Wait for the light to come close to your bases.', now: 'The light is close: quiet all bases and hold still.' },
      bio: 'PET uses a radioactive sugar. Inflamed tissue burns a lot of glucose, so active infection shines and a dormant one can stay invisible.',
      won: 'PET-CT: no active focus found. Outbreak team stood down.', emr: 'Outbreak team called in. Whole-body PET-CT requested.' }
  };
  const LVL = ['maggot', 'phage', 'drain', 'infusion', 'surgeon', 'giant', 'plasma', 'pet'];
  M.LEVELS.forEach((l, i) => { l.boss = LVL[i]; });

  const KID = ['kidL', 'kidR'], HEART = [2720, 2640];

  function start(s, A) {
    const id = s.lv.boss, w = s.sw, L = A.live(s), b = { id, hp: 1, t: 0, st: 'wait', tt: 0, x: w.x, y: w.y, a: 0, vx: 0, vy: 0, n: 0 };
    if (id === 'maggot') { const n = M.NICHE.wound; b.x = n.x + 40; b.y = n.y - 330; }
    if (id === 'phage') { const n = drawTo(s, A) || { x: w.x, y: w.y }; b.ph = []; for (let i = 0; i < 14; i++) b.ph.push({ a: i * .45, x: n.x + Math.cos(i * .45) * 640, y: n.y + Math.sin(i * .45) * 640, on: null, t: 0, go: 0 }); b.x = n.x; b.y = n.y - 420; b.tt = 6; }
    if (id === 'drain') { const c = L.filter(e => M.NICHE[e.id].org.startsWith('lung')).sort((p, q) => q.n - p.n)[0], n = M.NICHE[c ? c.id : 'lungLb'], d = n.x < 2600 ? -1 : 1; b.site = n.id; b.dir = d; b.x = n.x + d * 210; b.y = n.y + 120; b.tt = 11; }
    if (id === 'infusion') { b.x = HEART[0]; b.y = HEART[1]; b.r = -1; b.tt = 7; }
    if (id === 'surgeon') { b.tt = 4; b.x = w.x + 180; b.y = w.y - 220; }
    if (id === 'giant') { const v = Math.atan2(3700 - w.y, 2600 - w.x); b.x = w.x + Math.cos(v) * 760; b.y = w.y + Math.sin(v) * 760; }
    if (id === 'plasma') { const l = ['nodeL', 'nodeR'].filter(i => !(s.bases[i] && s.bases[i].n > 0)), n = M.NICHE[l[0] || 'nodeL']; b.x = n.x; b.y = n.y; b.ig = []; b.tt = 3; }
    if (id === 'pet') { b.y = -300; b.x = 2600; b.dir = 1; b.clean = 1; b.seen = {}; b.sweep = 0; b.quiet = 0; }
    s.intents = s.intents.filter(i => i.kind !== 'scan' && i.kind !== 'boss');       // one thing at a time
    s.boss = b; s.meet = true; s.ev.push({ k: 'boss', id });
    A.say(s, 'doctor', `${BOSSES[id].name} has arrived.`, BOSSES[id].bio); A.emr(s, 'note', BOSSES[id].emr, BOSSES[id].bio);
  }
  // the awake base nearest the swarm: what phages go for
  function drawTo(s, A) { const l = A.live(s).filter(b => !b.low).map(b => M.NICHE[b.id]); return l.sort((p, q) => hyp(p.x - s.sw.x, p.y - s.sw.y) - hyp(q.x - s.sw.x, q.y - s.sw.y))[0] || null; }

  // the quiet order (PET scan only): bases the light is about to reach rest until it has passed
  function hush(s, A) { const b = s.boss; if (!b || b.id !== 'pet' || b.quiet > 0) return false; b.quiet = 1.5; let k = 0; for (const e of A.live(s)) { const q = (M.NICHE[e.id].y - b.y) * b.dir; if (b.st === 'sweep' && q > -60 && q < 1050 && (!e.low || e.lowT)) { e.low = true; e.lowT = 2.8; k++; } } s.ev.push({ k: 'hush', n: k }); return true; }

  function end(s, A, won) {
    const b = s.boss, B = BOSSES[b.id]; s.boss = null; s.bossDone = won ? 'beaten' : 'left'; s.bossT = Math.round(b.t);
    for (const e of A.live(s)) if (e.lowT) { e.low = false; e.lowT = 0; }
    s.ev.push({ k: 'bossend', id: b.id, won, x: b.x, y: b.y }); s.squadAt = Math.max(s.squadAt, s.t + 10);
    if (won) { s.dna += s.need; A.bonus(s, 8); A.say(s, 'gene', `${B.name}: beaten. A new gene, and +8% to the next patient.`, B.bio); A.emr(s, 'note', B.won, ''); }
    else A.say(s, 'doctor', `${B.name}: over. You outlasted it, but earned nothing.`, B.bio);
  }

  function tick(s, dt, A, down) {
    if (!s.boss) {
      if (s.bossDone || !s.lv.boss) return;
      if (!s.bossAt) { if ((s.trans >= 36 || s.t > 420) && (A.live(s).length >= 2 || s.t > 560) && !down) { s.bossAt = s.t + 9; s.intents.push({ kind: 'boss', label: BOSSES[s.lv.boss].name.toUpperCase(), at: s.t + 9, lead: 9 }); s.ev.push({ k: 'warn', kind: 'boss' }); } return; }
      s.carAt = Math.max(s.carAt, s.t + 6);
      if (s.t >= s.bossAt && !down && !s.draft && !s.carrier) start(s, A);
      return;
    }
    const b = s.boss, w = s.sw, L = A.live(s), near = (x, y) => hyp(x - w.x, y - w.y);
    b.t += dt; b.tt -= dt; b.n = 0;                          // n: the moment to act, for the coach
    s.scanAt = Math.max(s.scanAt, s.t + 12); s.careAt = Math.max(s.careAt, s.t + 12); s.squadAt += dt * .45; if (!s.carrier) s.carAt = Math.max(s.carAt, s.t + 6);
    const lose = (q, x, y) => { if (down || w.n <= 0) return; q = Math.min(q, w.n); w.n -= q; s.toll.boss = (s.toll.boss || 0) + q; s.ev.push({ k: 'hit', x: x === undefined ? w.x : x, y: y === undefined ? w.y : y, n: q, how: q > 5 ? 'boss' : 'eat' }); };
    const harm = (q, big) => { b.hp = Math.max(0, b.hp - q); b.hurt = .2; if (big) s.ev.push({ k: 'bosshit', x: b.x, y: b.y }); };
    const cut = (e, q) => { s.toll.boss = (s.toll.boss || 0) + Math.min(q, e.n); e.n -= q; e.hit = 4; if (e.n < 2) A.loseBase(s, e, `${BOSSES[b.id].name}.`); };
    const mass = clamp(w.n / 40, .3, 1.3); b.hurt = Math.max(0, (b.hurt || 0) - dt);
    ({
      maggot() {
        const n = M.NICHE.wound, e = s.bases.wound, d = near(b.x, b.y), home = near(n.x, n.y) < 620 && !down;
        let tx = n.x, ty = n.y, sp = 75;
        if (b.st === 'aim') { sp = 0; b.n = 0; b.a = Math.atan2(b.ay - b.y, b.ax - b.x); if (b.tt <= 0) { b.st = 'lunge'; b.tt = .6; b.vx = Math.cos(b.a) * 640; b.vy = Math.sin(b.a) * 640; } }
        else if (b.st === 'lunge') { sp = 0; b.x += b.vx * dt; b.y += b.vy * dt; if (!b.got && d < 105) { b.got = 1; lose(10); } if (b.tt <= 0) { b.st = 'rest'; b.tt = 4.2; } }
        else if (b.st === 'rest') { sp = 0; b.n = 1; if (!down && d < 165) harm(dt * .125 * mass); if (b.tt <= 0) { b.st = 'wait'; b.tt = 2.4; } }
        else { if (home && d < 460) { tx = w.x; ty = w.y; if (b.tt <= 0) { b.st = 'aim'; b.tt = 1.15; b.ax = w.x; b.ay = w.y; b.got = 0; s.ev.push({ k: 'aim' }); } }
          if (d < 95 && !down) { b.gn = (b.gn || 0) + dt; if (b.gn > .5) { b.gn = 0; lose(2, b.x, b.y); } }
          if (e && e.n > 0 && hyp(n.x - b.x, n.y - b.y) < 150) cut(e, 1.7 * dt); }
        const q = hyp(tx - b.x, ty - b.y); if (sp && q > 40) { const t = Math.atan2(ty - b.y, tx - b.x); b.a += Math.atan2(Math.sin(t - b.a), Math.cos(t - b.a)) * Math.min(1, dt * 3); b.x += Math.cos(b.a) * sp * dt; b.y += Math.sin(b.a) * sp * dt; }
        b.x = clamp(b.x, 1440, 1840); b.y = clamp(b.y, 5080, 5880);   // medical larvae stay on the wound
      },
      phage() {
        const T = drawTo(s, A), wait = b.ph.filter(p => !p.go && !p.on);
        if (T) { b.hx = T.x; b.hy = T.y; }
        if (b.tt <= 0 && T && wait.length) { b.tt = 7.5; wait.slice(0, 4).forEach(p => { p.go = T.id; }); s.ev.push({ k: 'aim' }); }
        for (const p of b.ph) {
          p.t += dt;
          if (p.on) { const e = s.bases[p.on]; if (!e || e.n <= 0) { p.on = null; p.go = 0; continue; } if (p.t > 4.5) { cut(e, 6); const n = M.NICHE[p.on]; s.ev.push({ k: 'lyse', x: p.x, y: p.y }); p.on = null; p.go = 0; p.t = 0; if (b.ph.length < 20) b.ph.push({ a: p.a + 1, x: n.x, y: n.y, on: null, t: 0, go: 0 }); } continue; }
          let x, y, sp = 165;
          if (p.go) { const n = M.NICHE[p.go], e = s.bases[p.go]; x = n.x; y = n.y; const d = hyp(x - p.x, y - p.y); if (d < 330 && e && !e.low) b.n = 1;
            if (d < 62) { if (!e || e.n <= 0) p.go = 0; else if (e.low) { p.dead = 1; s.ev.push({ k: 'trap', x: p.x, y: p.y }); } else { p.on = p.go; p.t = 0; } } }
          else { p.a += dt * .35; x = (b.hx || w.x) + Math.cos(p.a) * 640; y = (b.hy || w.y) + Math.sin(p.a) * 640; sp = 260; }
          const d = hyp(x - p.x, y - p.y) || 1; if (d > 8) { p.x += (x - p.x) / d * sp * dt; p.y += (y - p.y) / d * sp * dt; }
          if (!down && !p.dead && near(p.x, p.y) < 48) { p.dead = 1; lose(4, p.x, p.y); }                     // the swarm can soak them up, at a price
        }
        if (b.ph.some(p => p.dead)) { b.ph = b.ph.filter(p => !p.dead); b.hurt = .2; }
        b.hp = Math.min(1, b.ph.length / 14); if (b.ph.length) { b.x = b.ph[0].x; b.y = b.ph[0].y; }
      },
      drain() {
        const d = near(b.x, b.y), e = s.bases[b.site];
        if (b.st === 'flush') { b.n = 1; if (b.tt <= 0) { b.st = 'wait'; b.tt = 9.5; s.ev.push({ k: 'flush', x: b.x, y: b.y }); if (d < 330) { lose(11); w.vx += (w.x - b.x) / (d || 1) * 900; w.vy += (w.y - b.y) / (d || 1) * 900; } } }
        else { if (b.tt <= 0) { b.st = 'flush'; b.tt = 2.1; s.ev.push({ k: 'aim' }); }
          if (!down && d < 640) { const f = 150 * (1 - d / 640) * dt / (d || 1); w.x += (b.x - w.x) * f; w.y += (b.y - w.y) * f; if (d < 78) { b.gn = (b.gn || 0) + dt; if (b.gn > .5) { b.gn = 0; lose(3.5, b.x, b.y); } } }
          if (e && e.n > 0) cut(e, .7 * dt); }
        if (!down && d > 78 && d < 340) harm(dt * .036 * mass);
        for (const c of s.cells) if (c.hp > 0 && c.t > 0 && c.k === 'n') { const q = hyp(c.x - b.x, c.y - b.y); if (q < 520) { c.x += (b.x - c.x) / q * 120 * dt; c.y += (b.y - c.y) / q * 120 * dt; if (q < 60) { A.kill(s, c, 'boss'); harm(.03); } } }
      },
      infusion() {
        if (b.r < 0) { if (b.tt < 2.6) b.n = 1; if (b.tt <= 0) { b.r = 0; b.hit = {}; b.sw = 0; s.ev.push({ k: 'aim' }); } }
        else { b.r += 800 * dt;
          if (!b.sw && b.r > near(...HEART)) { b.sw = 1; const nb = A.nearBase(s), soak = w.inV ? 1.3 : nb ? .3 * (.5 + M.NICHE[nb.id].blood) : .75; lose(15 * soak); }
          for (const e of L) { const n = M.NICHE[e.id]; if (!b.hit[e.id] && b.r > hyp(n.x - HEART[0], n.y - HEART[1])) { b.hit[e.id] = 1; cut(e, e.n * .13 * Math.min(1, n.blood) * (e.low ? .4 : 1)); s.ev.push({ k: 'wash', x: n.x, y: n.y }); } }
          if (b.r > 5200) { b.r = -1; b.tt = 5; } }
        for (const k of KID) { const n = M.NICHE[k], e = s.bases[k]; if (!down && near(n.x, n.y) < (w.inV ? 200 : 330)) { harm(dt * .034 * mass); b.kx = n.x; b.ky = n.y; } if (e && e.n > 0 && !e.low) harm(dt * .007 * Math.min(1, e.n / 60)); }
      },
      surgeon() {
        if (b.st === 'mark') { b.n = 1; if (b.tt <= 0) {
          const c = Math.cos(b.a), q = Math.sin(b.a), x1 = b.cx - c * 290, y1 = b.cy - q * 290, x2 = b.cx + c * 290, y2 = b.cy + q * 290; let bled = 0;
          if (!down && M.segD(w.x, w.y, x1, y1, x2, y2)[0] < 58) lose(15);
          for (const e of L) { const n = M.NICHE[e.id]; if (M.segD(n.x, n.y, x1, y1, x2, y2)[0] < 70) cut(e, e.n * .3); }
          for (let i = -13; i <= 13; i++) { const x = b.cx + c * i * 22, y = b.cy + q * i * 22; if (M.bodyD(x, y) > -20) continue; if (i % 3 === 0) A.hurt(s, x, y, 60, .9); if (!bled && M.vesselAt(x, y).d < 0) bled = [x, y]; }
          s.ev.push({ k: 'cutline', x1, y1, x2, y2 });
          if (bled) { s.holes.push({ x: bled[0], y: bled[1], t: 22 }); b.x = bled[0]; b.y = bled[1]; harm(.17, 1); s.ev.push({ k: 'bleed', x: bled[0], y: bled[1] }); }
          b.st = 'wait'; b.tt = 3.4; } }
        else if (b.tt <= 0) {
          let x = w.x, y = w.y; b.dodge = 0;
          if (w.inV || down) { b.held = (b.held || 0) + 1; const e = L.sort((p, q) => q.n - p.n)[0]; if (!e) { b.tt = 1; return; } x = M.NICHE[e.id].x + 30; y = M.NICHE[e.id].y; b.dodge = 1; }   // he will not cut where he can see blood, so he goes for a base
          b.cx = x; b.cy = y; b.a = A.rand(s) * 3.14; b.st = 'mark'; b.tt = 1.75; s.ev.push({ k: 'aim' });
          if (b.dodge) for (let k = 0; k < 8; k++) { let ok = 1; for (let i = -13; i <= 13; i += 2) if (M.vesselAt(x + Math.cos(b.a) * i * 22, y + Math.sin(b.a) * i * 22).d < 5) ok = 0; if (ok) break; b.a += .4; } }
        if (b.st === 'mark') { b.x = b.cx + Math.cos(b.a) * -290; b.y = b.cy + Math.sin(b.a) * -290; }
      },
      giant() {
        const d = near(b.x, b.y); b.cd = Math.max(0, (b.cd || 0) - dt);
        if (b.st === 'choke') { b.n = 1; if (!down && d < 190) harm(dt * .035 * mass); if (b.tt <= 0) { b.st = 'wait'; b.cd = 5; } return; }
        let tx = w.x, ty = w.y; const small = L.filter(e => e.n < 55 && !M.NICHE[e.id].surface).sort((p, q) => p.n - q.n)[0];
        if ((down || d > 1500) && small) { tx = M.NICHE[small.id].x; ty = M.NICHE[small.id].y; }
        const q = hyp(tx - b.x, ty - b.y) || 1, sp = 158 + 40 * (1 - b.hp), k = 1 - Math.exp(-dt * 2.4); b.vx += ((tx - b.x) / q * sp - b.vx) * k; b.vy += ((ty - b.y) / q * sp - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt;
        if (!down && d < 120) { b.gn = (b.gn || 0) + dt; if (b.gn > .55) { b.gn = 0; lose(4.5, w.x, w.y); } }
        if (!b.cd) for (const e of L) { const n = M.NICHE[e.id]; if (n.surface) continue; if (hyp(n.x - b.x, n.y - b.y) < 95 + 3 * Math.sqrt(e.n)) {
          if (e.n >= 55) { b.st = 'choke'; b.tt = 4.2; cut(e, 10); harm(.2, 1); s.ev.push({ k: 'text', x: b.x, y: b.y - 130, text: 'TOO BIG TO SWALLOW', good: 1 }); } else { cut(e, e.n * .55); b.cd = 4; s.ev.push({ k: 'text', x: n.x, y: n.y - 90, text: 'SWALLOWED' }); } break; } }
      },
      plasma() {
        const d = near(b.x, b.y), rage = b.hp < .5; if (d < 420) b.n = 1;
        if (b.tt <= 0) {
          let a, n; if (!down && d < 1150) { a = Math.atan2(w.y - b.y, w.x - b.x); b.ring = !b.ring; n = rage && b.ring ? 12 : 5; }
          else { const e = L.filter(e => !M.NICHE[e.id].surface).sort((p, q) => q.n - p.n)[0]; if (e) cut(e, 3); n = 0; }
          for (let i = 0; i < n; i++) { const q = n === 12 ? i * .5236 : a + (i - 2) * .27; b.ig.push({ x: b.x + Math.cos(q) * 80, y: b.y + Math.sin(q) * 80, a: q, t: 0 }); }
          b.tt = rage ? 1.7 : 2.3; if (n) s.ev.push({ k: 'volley', x: b.x, y: b.y }); }
        const R = 14 + 4 * Math.sqrt(w.n);
        for (const g of b.ig) { g.t += dt; g.x += Math.cos(g.a) * 215 * dt; g.y += Math.sin(g.a) * 215 * dt; if (!down && near(g.x, g.y) < R) { g.t = 99; lose(2.4, g.x, g.y); w.tag = Math.min(1, w.tag + .10); } }
        b.ig = b.ig.filter(g => g.t < 6);
        if (!down && d < 215) harm(dt * .058 * mass);
        for (const k of ['nodeL', 'nodeR']) { const n = M.NICHE[k], e = s.bases[k]; if (e && e.n > 0 && hyp(n.x - b.x, n.y - b.y) < 60) harm(dt * .012 * e.n / 60); }
      },
      pet() {
        b.quiet = Math.max(0, b.quiet - dt); for (const e of L) if (e.lowT) { e.lowT = Math.max(0, e.lowT - dt); if (!e.lowT) e.low = false; }
        if (b.st === 'wait') { b.y = b.dir > 0 ? -300 : M.H + 300; if (b.tt <= -4) { b.st = 'sweep'; b.clean = 1; b.seen = {}; s.ev.push({ k: 'aim' }); } return; }
        const v = [470, 560, 660][Math.min(2, b.sweep)] * b.dir; b.y += v * dt;
        const ahead = y => (y - b.y) * b.dir; b.n = L.some(e => !e.low && ahead(M.NICHE[e.id].y) > 0 && ahead(M.NICHE[e.id].y) < 900) || (!down && ahead(w.y) > -60 && ahead(w.y) < 420) ? 1 : 0;
        for (const e of L) { const n = M.NICHE[e.id]; if (!b.seen[e.id] && Math.abs(n.y - b.y) < 45) { b.seen[e.id] = 1; if (!e.low) { b.clean = 0; s.ev.push({ k: 'drain', x: n.x, y: n.y }); s.ev.push({ k: 'text', x: n.x, y: n.y - 90, text: 'FOUND' }); cut(e, e.n * .3); } else s.ev.push({ k: 'text', x: n.x, y: n.y - 90, text: 'MISSED', good: 1 }); } }
        if (!down && !b.seen.sw && Math.abs(w.y - b.y) < 60 && hyp(w.vx, w.vy) > 70) { b.seen.sw = 1; b.clean = 0; lose(13); s.ev.push({ k: 'text', x: w.x, y: w.y - 90, text: 'SEEN MOVING' }); }
        if (ahead(b.dir > 0 ? M.H + 300 : -300) <= 0) { if (b.clean) { b.sweep++; harm(.3334); s.ev.push({ k: 'bosshit', x: w.x, y: w.y - 160 }); s.ev.push({ k: 'text', x: w.x, y: w.y - 120, text: `CLEAN SWEEP: ${b.sweep} OF 3`, good: 1 }); } b.dir = -b.dir; b.st = 'wait'; b.tt = 0; }
      }
    })[b.id]();
    if (!s.boss) return;
    if (b.hp <= .001) end(s, A, true); else if (b.t > STAY) end(s, A, false);
  }
  const tip = s => { const b = s.boss; return b ? BOSSES[b.id].tip[b.n ? 'now' : 'wait'] : ''; };
  G.RogueBoss = { BOSSES, STAY, tick, hush, tip, HEART, KID };
})(typeof window !== 'undefined' ? window : globalThis);
