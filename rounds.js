// Rogue Flora — stage 2 on screen: the ward seen from above, the hand you ride, and the ending. Rules are in outbreak.js.
(function () {
  const W = window.RogueOutbreak, B = window.RogueBio, root = document.getElementById('out'), $ = i => document.getElementById('o-' + i), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const { RUB, COL, SCRUB, STAFF, HAIR, calm } = window.RogueMap, { BEDS, ROOMS, BAY } = W;
  const cv = $('c'), M = RogueMap.make(cv), { g, X, Y, box, rr, cells, glow, bed, tag, facing, figure, drop, frame } = M, hv = $('h'), hg = hv.getContext('2d');
  let S = null, hooks = {}, was = false, shown = 0, raf = 0, last = 0, T = 0, paused = true, sp = 1, w = 0, h = 0, K = 1, port = false, D = 1, fx = [], dust = [], sel = -1, after = null, put_ = {}, alarm = 0;
  const ride = () => W.ride(S), col = () => COL[S.org], nm = c => c.troll ? 'the trolley' : c.n + '’s hand';

  function size() { if (!api.on) return; M.org = S.org; ({ w, h, K, port, D } = M.size()); hv.width = hv.clientWidth * D; hv.height = hv.clientHeight * D; }

  // ---------------------------------------------------------------- drawing
  function draw() {
    M.T = T; M.clear(); const L = ride(), sw = S.next && S.next.k === 'swab' ? S.next.bay : S.vis && S.vis.k === 'swab' ? S.vis.bay : -1;
    if (sw >= 0) { const b = box(sw * BAY + 5, 5, sw * BAY + 325, 326); g.fillStyle = `rgba(78,168,255,${.1 + (calm ? 0 : .05 * Math.sin(T * 5))})`; g.fillRect(...b); }
    for (const d of dust) { const a = 1 - d.t / 9; g.globalAlpha = a * .5; g.fillStyle = d.c; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(d.u, d.v) + s * 4 * K * Math.sin(d.a), Y(d.u, d.v) + s * 4 * K * Math.cos(d.a), 2.6 * K, 1.8 * K, d.a, 0, 7); g.fill(); } g.globalAlpha = 1; }
    S.sinks.forEach((n, k) => M.sink(k, n));
    S.beds.forEach((b, i) => bed(b, BEDS[i], i, port ? BEDS[i].hd * Math.PI / 2 : BEDS[i].hd < 0 ? Math.PI : 0)); S.rooms.forEach((b, i) => bed(b, ROOMS[i], 20 + i, port ? 0 : Math.PI / 2));
    if (L) {   // the route ahead
      const now = L.st === 'stop' ? 1 : 0; let q = { u: L.u, v: L.v, k: L.k }; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.setLineDash([3, 8]); g.lineDashOffset = calm ? 0 : -T * 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(L.u, L.v), Y(L.u, L.v));
      if (!now) { for (const p of L.path) g.lineTo(X(p.u, p.v), Y(p.u, p.v)); Object.assign(q, W.spot(L.plan[0])); } for (const s of L.plan.slice(1, 4)) { for (const p of W.wayTo(q, s)) g.lineTo(X(p.u, p.v), Y(p.u, p.v)); const e = W.spot(s); q.u = e.u; q.v = e.v; } g.stroke(); g.setLineDash([]);
      L.plan.slice(now, 4).forEach((s, j) => { const e = W.spot(s), r = Math.max(10, 13 * K), by = s.rub != null || s.wipe != null ? r * 1.5 : 0, x = X(e.u, e.v) + by, y = Y(e.u, e.v) + by; g.fillStyle = s.bed != null ? '#fff' : s.rub != null ? RUB : '#4ea8ff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#04050c'; g.font = `700 ${r * 1.15}px Inter,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(j + 1, x, y + 1); });
    }
    for (const c of S.car) { const me = c === L, x = X(c.u, c.v), y = Y(c.u, c.v), a = facing(c); if (me || c.hot || c.left >= 4) glow(x, y, (me ? 64 : 40) * K, col(), me ? .75 : .4); figure(c, SCRUB[c.k], STAFF[c.k], HAIR[c.k], a, c.glove, c.troll ? 'trolley' : ''); if (me) { cells(g, Math.min(9, Math.ceil(c.cells / 3)), x + Math.cos(a) * 24 * K, y + Math.sin(a) * 24 * K, 11 * K, 2, Math.max(1.6, 2.6 * K), .6); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 29 * K, 0, 7); g.stroke(); } }
    if (S.vis) figure(S.vis, S.vis.k === 'swab' ? '#f0f4ff' : '#e0b93a', '#c98d66', '#3a2c28', facing(S.vis), true, S.vis.k);
    S.beds.forEach((b, i) => {
      const P = BEDS[i], x = X(P.u, P.v), y = Y(P.u, P.v); let s = String(i + 1), c = '#dfe6fb', bk; if (b.known) { s += ' found'; bk = '#a3213f'; c = '#fff'; } else if (b.mode === 'low' && b.load) { s += ' hidden'; c = '#c3b5ff'; } else if (b.resAt) { s += ' tested'; c = '#8cc4ff'; } else if (b.mode === 'ill') { s += ' fever'; c = '#ff9aab'; } else if (b.leave) { s += ' leaving'; c = '#ffd98a'; }
      const lg = s.length > 2; if (port) tag(s, lg ? x : x + 43 * K, lg ? y - P.hd * 66 * K : y, c, bk); else tag(s, x - P.hd * (lg ? 10 : 46) * K, y - 41 * K, c, bk);
      if (W.holds(b)) frame(P, 0, col(), 2.5); const mk = L && L.marks.includes(i); if (sel === i || mk) frame(P, 5, '#fff', 3); if (mk) tag('Get off', x, y, '#04050c', '#ffc83d');
    });
    for (const c of S.car) {
      if (c === L) continue; const x = X(c.u, c.v), y = Y(c.u, c.v); if (W.canClimb(S, c)) { const p = calm ? .5 : (Math.sin(T * 6) + 1) / 2; g.strokeStyle = '#ffc83d'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, (30 + p * 7) * K, 0, 7); g.stroke(); tag('Climb on', x, y - 44 * K, '#04050c', '#ffc83d'); }
      const n = c.st === 'stop' ? 1 : 0, l = c.plan.slice(n, n + 3), f = Math.max(11, 11.5 * K), cw = f * 1.75, a = l.length * cw + 6, yy = y + 36 * K, x0 = Math.max(2, Math.min(w - a - 2, x - a / 2)); g.fillStyle = 'rgba(4,6,14,.82)'; rr(g, x0, yy - f * .8, a, f * 1.6, 6); g.fill(); g.font = `600 ${f}px Inter,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      l.forEach((s, j) => { const cx = x0 + 3 + cw * (j + .5); if (s.bed != null) { g.fillStyle = S.beds[s.bed].load >= W.HOLD ? col() : '#cdd6ee'; g.fillText(s.bed + 1, cx, yy + .5); } else drop(cx, yy, f * .42, s.rub != null); });
    }
    for (const f of fx) { g.globalAlpha = Math.min(1, (2.6 - f.t) * 1.5); tag(f.x, X(f.u, f.v), Y(f.u, f.v) - (20 + f.t * 14 + f.up * 20) * K, f.bad ? '#ff9aab' : col()); g.globalAlpha = 1; }
    if (paused && root.querySelector('#o-ov').hidden) tag('Paused', w / 2, h / 2, '#fff');
  }
  function hand() {   // close-up of what carries you
    const a = hv.clientWidth, b = hv.clientHeight, c = ride(), q = hg, s = b / 118; q.setTransform(D, 0, 0, D, 0, 0); q.fillStyle = '#080c1b'; q.fillRect(0, 0, a, b); q.save(); q.translate(a / 2 - 100 * s, 0); q.scale(s, s); if (!c) q.globalAlpha = .28;
    const skin = c ? c.glove ? '#5fa9e6' : STAFF[c.k] : '#6f7aa3';
    if (c && c.troll) { q.fillStyle = '#5d6b98'; rr(q, 14, 40, 172, 22, 11); q.fill(); q.fillStyle = '#a9b6dc'; rr(q, 14, 42, 172, 8, 4); q.fill(); q.fillStyle = '#3b476f'; for (const x of [30, 158]) { rr(q, x, 60, 12, 60, 3); q.fill(); } }
    else { M.palm(q, skin, c && c.glove); }
    q.globalAlpha = 1;
    if (c) {
      const d = c.dial; if (d && d.hit) cells(q, 7, 174, 54, 9, 1, 2.6, .2); else cells(q, Math.ceil(c.cells * .8), 98, c.troll ? 50 : 64, 46, 3, 3, .8);
      if (c.st === 'stop' && c.plan[0].bed == null) for (let i = 0; i < 26; i++) { const p = calm ? i / 26 : (T * .9 + i * .137) % 1; q.fillStyle = i % 3 ? c.plan[0].rub != null ? 'rgba(201,139,255,.75)' : 'rgba(110,190,255,.65)' : 'rgba(255,255,255,.75)'; q.beginPath(); q.arc(20 + i * 53 % 165, p * 124, i % 3 ? 2.4 : 5, 0, 7); q.fill(); }
      if (d) { const x = 144, y = 56, r = 36, o = -Math.PI / 2, n = o + (d.hit != null ? d.at : W.needle(d)) * 6.283; q.lineWidth = 10; q.strokeStyle = 'rgba(4,6,14,.88)'; q.beginPath(); q.arc(x, y, r, 0, 7); q.stroke(); q.strokeStyle = '#ffc83d'; q.beginPath(); q.arc(x, y, r, o + d.z0 * 6.283, o + d.z1 * 6.283); q.stroke(); q.strokeStyle = d.hit === false ? '#ff5c7a' : '#fff'; q.lineWidth = 4; q.beginPath(); q.moveTo(x + Math.cos(n) * (r - 9), y + Math.sin(n) * (r - 9)); q.lineTo(x + Math.cos(n) * (r + 9), y + Math.sin(n) * (r + 9)); q.stroke(); }
    }
    q.restore();
  }

  // ---------------------------------------------------------------- words and buttons
  const put = (i, x) => { if (put_[i] !== x) { put_[i] = x; $(i).innerHTML = x; } }, MODE = { quiet: ['Quiet', 'Nobody has noticed. Spreads slowly.'], ill: ['Ill', 'Sheds more of you, but a test is coming.'], low: ['Lie low', 'Hidden from most swabs. Doesn’t grow, spread or count.'] };
  const tenth = n => (Math.floor(n * 10) / 10).toFixed(1);
  const steps = () => { const n = W.held(S); return [['Climb onto a hand', 'A gold ring means someone is touching your patient.', S.rides > 0], ['Get off at another bed', 'Tap a bed on the route, or press the button while the hand is there.', S.reached > 1], S.org === 'paer' ? ['Live in a drain', 'Being washed off a hand sends you down the sink.', S.sinks.some(x => x >= 20)] : ['Ride the trolley', S.stage < 4 ? 'Nobody wipes it between patients, though they should, and you don’t dry out on it.' : 'You don’t dry out on it, but it’s wiped after every patient now.', S.via.trolley > 0 || S.ride === 3], [`Hold ${W.NEED} beds for ${W.KEEP} days in total`, n >= W.NEED ? 'The bar is filling. Keep them.' : `Framed beds count. You have ${n}.`, S.over === 'win']]; };
  const respHtml = () => W.RESP.map((r, i) => `<li class="${i <= S.stage ? 'done' : ''}${i === S.stage ? ' now' : ''}">${r.n}${i === S.stage ? `<small>${r.d}</small>` : i === S.stage + 1 ? `<small>Starts when the lab has found ${r.at}. So far: ${S.found}.</small>` : ''}</li>`).join('');
  const logHtml = n => S.log.slice(0, n).map(l => `<p class="${l.k || ''}"><b>Day ${l.d}</b>${esc(l.x)}</p>`).join('');
  const geneHtml = () => { const l = S.traits.filter(t => W.GENES[t] || W.ORG[S.org].resist.includes(t)); return l.length ? l.map(t => `<p><b class="gn">${esc(B.traitFor(B.ORGS[S.org], t).name)}</b> ${W.effect(S.org, t)}</p>`).join('') : '<p>None yet. You pick one up as you reach more patients.</p>'; };
  function ui() {
    const n = W.held(S), c = ride(), q = W.washing(S); if (c) sel = -1; put('pause', paused && $('ov').hidden ? 'Resume' : 'Pause'); put('held', `${n} of 12`); put('days', `${tenth(S.hold)} of ${W.KEEP}`); $('bar').style.width = Math.min(100, S.hold / W.KEEP * 100) + '%'; $('bar').parentNode.classList.toggle('go', n >= W.NEED); put('day', `${Math.min(W.LAST, W.day(S))} of ${W.LAST}`); put('wash', Math.round(q * 100) + '%'); put('hosp', W.RESP[S.stage].n);
    put('pips', Array.from({ length: 12 }, (_, i) => `<i class="${i < n ? 'on' : ''}${i === W.NEED - 1 ? ' w' : ''}"></i>`).join('')); const st = steps(), now = st.findIndex(x => !x[2]); put('goals', st.map((x, i) => `<li class="${x[2] ? 'done' : i === now ? 'now' : ''}">${x[0]}<small>${x[1]}</small></li>`).join('')); put('resp', respHtml()); put('genes', geneHtml()); put('log', logHtml(8));
    const e = S.next, v = S.vis, secs = e ? Math.max(0, Math.ceil(e.at - S.t)) : 0, mine = b => S.beds.some((x, i) => BEDS[i].b === b && x.load && !x.known && x.mode !== 'low');
    put('alert', e ? e.k === 'swab' ? `<span><b>Swab round in bay ${e.bay + 1}</b> in ${secs} s</span>${mine(e.bay) ? `<button data-hide="${e.bay}">Lie low there</button>` : ''}` : e.k === 'clean' ? `<span><b>Deep clean</b> in ${secs} s. ${S.org === 'paer' ? 'Drains will be scrubbed.' : 'The trolley will be wiped.'}</span>` : `<span><b>Two staff off sick</b> in ${secs} s. Hands will be cleaned less.</span>` : v ? `<span>${v.k === 'swab' ? `<b>Bay ${v.bay + 1}</b> is being swabbed.` : '<b>Deep clean</b> under way.'}</span>${v.k === 'swab' && mine(v.bay) ? `<button data-hide="${v.bay}">Lie low there</button>` : ''}` : S.short > S.t ? '<span><b>Short-staffed.</b> Hands are cleaned far less. Move now.</span>' : `<span><b>${W.RESP[S.stage].n}.</b> ${W.RESP[S.stage].d}</span>`); $('alert').className = e && e.k !== 'short' || v ? 'bad' : S.short > S.t || e ? 'good' : '';
    let t, a, k = '', on = true; const av = S.car.filter(x => W.canClimb(S, x)).sort((x, y) => W.canClimb(S, y) - W.canClimb(S, x))[0];
    if (c && c.dial) { const d = c.dial; t = d.hit == null ? [c.plan[0].rub != null ? 'Alcohol rub going on' : 'Hands are being washed', 'Stop the needle in the gold to hide under the nails.'] : d.hit ? ['Safe under the nails', 'Most of you will survive.'] : ['Missed', W.ORG[S.org].sink && c.plan[0].sink != null ? 'You’re being washed into the drain. You can live there.' : c.plan[0].rub != null ? 'Alcohol is killing this group. There’s no drain to escape down.' : 'This group is being washed away.']; if (c.troll) t[1] = d.hit == null ? 'The trolley is being wiped. Stop the needle in the gold to survive in a crack.' : d.hit ? 'You’re in a crack in the handle.' : 'This group is being wiped off.', t[0] = d.hit ? 'Safe in a crack' : d.hit == null ? 'The trolley is being wiped' : 'Missed'; a = d.hit == null ? 'Hide now' : d.hit ? 'Hidden' : 'Too late'; on = d.hit == null; }
    else if (c) { const at = c.st === 'stop' && c.plan[0].bed != null, z = c.st === 'stop' ? 1 : 0, nx = c.plan.slice(z, z + 3).map(p => p.bed != null ? 'bed ' + (p.bed + 1) : p.wipe != null ? 'a wipe-down' : p.rub != null ? 'alcohol rub' : 'the sink'), few = at && !c.dropped && !W.settles(S, c.plan[0].bed, c.cells / 2); on = W.canPlant(S); t = [`Riding ${nm(c)}: ${Math.round(c.cells)} of you`, c.cells < W.DOSE * 2 ? `Too few to settle a new bed: ${W.DOSE} have to get off together. Find a fuller ride.` : `Next: ${nx.join(', then ')}.`]; a = on ? `Leave ${Math.round(c.cells / 2)} on bed ${c.plan[0].bed + 1}` : few ? 'Too few to settle here' : at ? 'Riding on' : 'Tap a bed on the route'; }
    else if (sel >= 0 && S.beds[sel].load > 0) { const b = S.beds[sel]; t = [`Bed ${sel + 1}: ${b.known ? b.leave ? 'found, still carrying you' : 'found, being treated' : MODE[b.mode][0].toLowerCase()}`, b.known ? b.leave ? 'Kept apart until they go home. Climb off while you can.' : 'You’re losing this one. Climb off while you can.' : MODE[b.mode][1]]; if (!b.known) k = `<div class="md">${Object.keys(MODE).map(m => `<button data-mode="${m}" aria-pressed="${b.mode === m}">${MODE[m][0]}</button>`).join('')}</div>`; }
    else t = ['Waiting for a touch', n ? 'The numbers under each person are the beds they’ll visit next. A purple drop is alcohol rub, a blue one is the sink. Tap a bed you hold to change how you behave there.' : 'You need more cells on a bed before anyone can carry you.'];
    if (!c) { on = !!av; a = av ? `Climb onto ${nm(av)}` : 'Nobody is touching you yet'; } put('say', `<b>${t[0]}</b><p>${t[1]}</p>${k}`); put('act', a + (on ? '<kbd>or press Space</kbd>' : '')); $('act').disabled = !on || paused;
  }
  function card(x, f, wide) { if ($('ov').hidden) was = paused; paused = true; shown = performance.now(); after = f || null; $('card').innerHTML = x; $('card').classList.toggle('wide', !!wide); $('ov').hidden = false; $('ov').scrollTop = 0; const t = $('card').querySelector('h2'); t.tabIndex = -1; t.focus({ preventScroll: true }); }
  function shut() { $('ov').hidden = true; paused = was; const f = after; after = null; if (f) f(); }
  const ok = t => `<div class="row"><button class="go" data-ok>${t || 'Got it'}</button></div>`;
  const TIP = {
    climb: [() => ride() == null && S.car.some(c => W.canClimb(S, c)), 'Someone is touching your patient', () => 'Each touch puts bacteria on their hands. Tap the person with the gold ring, or press Space, to climb on.'],
    ride: [() => ride() && !ride().dial, 'Read the route', () => `The numbered dots show where this hand goes next. <b>Tap a bed on the route</b> to get off there. Half of you stay and the rest ride on. <b>At least ${W.DOSE} must get off together</b>, or the patient’s own bacteria crowd you out. A blue dot is a sink, and a purple one is alcohol rub.`],
    wash: [() => ride() && ride().dial, 'Hands are being cleaned', () => 'Press <b>Hide now</b> when the needle is in the gold, and most of you survive. On real hands, the most bacteria are found under the nails. ' + (S.org === 'paer' ? 'If you miss at a sink, you go down the drain. <i>Pseudomonas</i> can live there and climb back on. Alcohol rub leaves you nowhere to go, which is one reason hospitals prefer it.' : 'If you miss, this group is gone. Hospitals prefer alcohol rub to the sink unless hands are visibly dirty.')],
    found: [() => S.found > 0, 'The lab found you', () => (S.org === 'paer' ? 'No skin wash clears <i>Pseudomonas</i> reliably, so carriers are handled with gloves, moved to a single room if one is free, and sent home. ' : 'That patient is being treated, so you’ll lose the bed. ') + 'Each one the lab finds makes the hospital fight harder. Ill patients are found first. Quiet carriers can go unnoticed for weeks, which is why real outbreaks grow before anyone sees them.'],
    drain: [() => S.sinks.some(x => x >= 20), 'You own a drain', () => 'You live in this sink now. Hands washed here pick you up instead of losing you. Real <i>Pseudomonas</i> outbreaks have been traced to a single sink.'],
    swab: [() => S.next && S.next.k === 'swab', 'A swab round is coming', () => 'Everyone in the blue bay will be tested, even people who look well. Press <b>Lie low there</b> and most swabs miss you, but hidden patients don’t grow, spread or count until the round is over.'],
    eight: [() => W.held(S) >= W.NEED, `You hold ${W.NEED} beds`, () => `The bar at the top is filling. Keep ${W.NEED} or more for ${W.KEEP} days and the outbreak is yours. The days add up, so losing a bed only pauses the bar.`]
  };
  function tips() { const told = hooks.told(); for (const k in TIP) if (!told[k] && TIP[k][0]()) { told[k] = 1; hooks.save(); card(`<h2>${TIP[k][1]}</h2><p>${TIP[k][2]()}</p>` + ok()); return; } }
  function draft() {
    const O = B.ORGS[S.org]; card(`<h2>${S.reached} patients have carried you</h2><p>Every new patient is a chance to pick up DNA from the bacteria already there. Choose one gene.</p><div class="gs">${S.draft.map((id, i) => { const t = B.traitFor(O, id); return `<button data-gene="${id}"><svg viewBox="0 0 62 62" aria-hidden="true">${hooks.icon(id, t.group)}</svg><b>${esc(t.name)}</b><em>${esc(t.gene)}</em><span>${W.effect(S.org, id)}</span><small>${esc(t.bio)}</small></button>`; }).join('')}</div>`, null, true);
  }
  function ending() {
    const win = S.over === 'win', v = S.via, top = W.topVia(S), o = S.org === 'saureus' ? 'paer' : 'saureus';
    const how = { hand: 'most patients caught you from hands. Alcohol rub at every bed would have done the most.', trolley: 'the trolley carried you more than any hand did. This was the hospital’s lapse: shared equipment should be wiped before every new patient, and nobody did that ' + (S.stage < 4 ? 'at any point' : `until ${W.RESP[4].at} patients had been found`) + '. Clean hands alone would not have stopped it.', sink: 'the sink itself was spreading you. Clean hands alone would not have stopped this, because washing is how you travelled. Alcohol rub at the bedside doesn’t touch the drain.' }[top];
    card(`<h2>${win ? 'The outbreak is yours' : S.over === 'gone' ? 'The ward is clean' : 'The hospital closed the ward'}</h2><p>${win ? `You held ${W.NEED} beds for ${W.KEEP} days in total, by day ${W.day(S)}.` : S.over === 'gone' ? 'No bed, sink or trolley on the open ward carries you any more.' : `After ${W.LAST} days the ward was emptied to stop you. You had ${tenth(S.hold)} of the ${W.KEEP} days you needed.`} The most beds you held at once was ${S.best}.</p>
      <dl><dt>${S.reached}</dt><dd>patients carried you</dd><dt>${S.found}</dt><dd>were found by the lab</dd><dt>${v.hand} / ${v.trolley} / ${v.sink}</dt><dd>times you spread by hands, trolley and sink</dd></dl><h3>How it spread</h3>${M.chain(S, Math.max(250, Math.min(640, innerWidth - 76)), Math.min(W.LAST, W.day(S)))}<p><b>If you were the hospital:</b> ${v.hand + v.trolley + v.sink ? how : 'you were stopped before you spread to anyone.'}</p>
      <div class="row"><button class="go" data-again="${S.org}">Play again</button><button data-again="${o}">Play as <i>${esc(B.ORGS[o].short)}</i></button><button data-swap>Switch sides: stop this outbreak</button><button data-leave>Levels</button></div>`, null, true);
  }
  function chart() { card(`<h2>Ward record</h2><div class="cols"><div><h3>What the hospital is doing</h3><ol class="ls bad">${respHtml()}</ol><h3>Your genes</h3><div class="log">${geneHtml()}</div></div><div><h3>What has been noticed</h3><div class="log">${logHtml(30)}</div></div></div>` + ok('Back to the ward'), null, true); }
  function help() { card(`<h2>How to play</h2><p><b>You win</b> by holding ${W.NEED} of the 12 beds for ${W.KEEP} days in total. <b>You lose</b> if nothing on the ward carries you any more, or if day ${W.LAST} ends and the ward is closed.</p><dl><dt>Gold ring</dt><dd>Someone can carry you. Tap them, or press Space. You can swap rides at any time.</dd><dt>Numbered dots</dt><dd>Where your ride goes next. Tap a bed on the route to get off there.</dd><dt>At least ${W.DOSE}</dt><dd>A smaller group won’t settle on a new patient.</dd><dt>Purple drop</dt><dd>Alcohol rub at the bedside. Stop the needle in the gold to survive.</dd><dt>Blue drop</dt><dd>Washing at the sink. Same needle, but there’s a drain to fall into.</dd><dt>Framed bed</dt><dd>A bed you hold. Tap it to stay quiet, make the patient ill or lie low.</dd><dt>The trolley</dt><dd>Visits every bay. It should be wiped before every patient, but this ward doesn’t until 7 are found. <i>S. aureus</i> doesn’t dry out on it.</dd><dt>Sinks</dt><dd><i>P. aeruginosa</i> lives in drains and splashes back onto washed hands.</dd></dl><p class="src">Healthcare workers clean their hands <a href="https://pubmed.ncbi.nlm.nih.gov/20088678/" target="_blank" rel="noopener">about 40% of the times they should</a>, and outbreaks have been <a href="https://www.cdc.gov/mmwr/volumes/72/wr/mm7231a2.htm" target="_blank" rel="noopener">traced to a single sink</a>. CDC says to use <a href="https://www.cdc.gov/clean-hands/hcp/clinical-safety/index.html" target="_blank" rel="noopener">alcohol rub unless hands are visibly dirty</a>, and to clean <a href="https://www.cdc.gov/infection-control/hcp/core-practices/index.html" target="_blank" rel="noopener">shared equipment between patients</a>. The ward, patients and numbers here are made up.</p>` + ok(S.t ? 'Back to the ward' : 'Start')); }

  // ---------------------------------------------------------------- input
  function hear() {   // events from the rules become words, sound and light
    for (const e of S.ev) { if (e.x) { const up = fx.filter(f => f.t < 1 && Math.hypot(f.u - e.u, f.v - e.v) < 70).length; fx.push({ ...e, t: 0, up }); if (fx.length > 12) fx.shift(); } const s = hooks.snd; if (e.k === 'on') s.gene(); else if (e.k === 'off') s.divide(); else if (e.k === 'lost') s.eaten(); else if (e.k === 'found' || e.k === 'alert') s.warn(); else if (e.k === 'stage') s.wave(); else if (e.k === 'wash') s.crackle(.06, .5); } S.ev.length = 0;
  }
  const press = () => { if (!paused) { W.act(S); hear(); ui(); } };
  $('act').addEventListener('click', press);
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (e.detail && b.closest('header')) b.blur();   // so Space still climbs on
    if (d.mode) { W.setMode(S, sel, d.mode); ui(); } else if (d.hide) { W.hideBay(S, +d.hide); ui(); } else if (d.gene) { if (performance.now() - shown < 400) return; W.take(S, d.gene); hooks.snd.gene(); shut(); } else if (d.again) start(d.again); else if (d.swap !== undefined) { hide(); hooks.leave('ward'); } else if (d.leave !== undefined) { hide(); hooks.leave('bug'); } else if (d.ok !== undefined) shut();
  });
  $('pause').addEventListener('click', () => { paused = !paused; ui(); });
  $('speed').addEventListener('click', () => { sp = sp === 1 ? 1.5 : sp === 1.5 ? .6 : 1; $('speed').textContent = 'Speed\u00a0×' + sp; });
  $('sound').addEventListener('click', () => $('sound').setAttribute('aria-pressed', hooks.sound())); $('chart').addEventListener('click', chart); $('help').addEventListener('click', help); $('leave').addEventListener('click', () => { hide(); hooks.leave('bug'); });
  cv.addEventListener('click', e => {
    if (paused || S.over) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, d = (u, v) => Math.hypot(X(u, v) - x, Y(u, v) - y), L = ride();
    const c = S.car.filter(k => W.canClimb(S, k)).sort((a, b) => d(a.u, a.v) - d(b.u, b.v))[0]; let i = -1, m = Math.max(34, 62 * K); BEDS.forEach((b, k) => { const z = d(b.u, b.v); if (z < m) { m = z; i = k; } });
    if (c && d(c.u, c.v) < Math.max(24, 34 * K) && d(c.u, c.v) < m) { W.climb(S, c.k); sel = -1; } else if (i < 0) sel = -1;
    else if (L) { const P = L.plan[0]; if (L.st === 'stop' && P.bed === i && !L.dropped) W.plant(S); else if (!W.mark(S, i)) S.ev.push({ k: '', u: BEDS[i].u, v: BEDS[i].v, x: L.cells < W.DOSE * 2 ? 'Too few to settle' : L.st === 'stop' && P.bed === i ? 'You’re already here' : 'Not on this route', bad: 1 }); } else sel = S.beds[i].load > 0 ? i : -1;
    hear(); ui();
  });
  addEventListener('keydown', e => {
    if (!api.on || e.repeat) return; const open = !$('ov').hidden, k = e.key.toLowerCase(), gs = $('card').querySelectorAll('[data-gene]');
    if (open) { if (gs.length && '123'.includes(k) && gs[k - 1]) gs[k - 1].click(); else if ((k === 'escape' || (k === ' ' || k === 'enter') && performance.now() - shown > 400 && !e.target.closest('button,a')) && $('card').querySelector('[data-ok]')) { e.preventDefault(); shut(); } else if (k === 'tab') { const l = [...$('card').querySelectorAll('button,a')], i = l.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1; if (n < 0 || n >= l.length) { e.preventDefault(); l[n < 0 ? l.length - 1 : 0].focus(); } } return; }
    if (k === ' ') { if (e.target.closest && e.target.closest('button') && e.target.id !== 'o-act') return; e.preventDefault(); press(); } else if (k === 'p') $('pause').click(); else if (k === 'h') help(); else if (k === 'c') chart();
  });
  $('act').addEventListener('keyup', e => { if (e.key === ' ') e.preventDefault(); });   // Space already acted on the way down

  // ---------------------------------------------------------------- the clock
  function loop(n) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.05, Math.max(0, (n - last) / 1000)); last = n;
    if (!paused) {
      T += dt; W.step(S, dt * sp); for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < 2.6); for (const d of dust) d.t += dt; dust = dust.filter(d => d.t < 9);
      if ((alarm += dt) > .28) { alarm = 0; for (const c of S.car) if ((c.k === S.ride || c.hot || c.left >= 4) && c.st === 'walk') dust.push({ u: c.u, v: c.v, a: port ? Math.PI / 2 - c.a : c.a, t: 0, c: col() }); }
      hear(); if (S.over) { hooks.done(S); ui(); draw(); ending(); } else if (S.draft) draft(); else tips();
    }
    draw(); hand(); ui();
  }
  const behind = on => { for (const e of document.body.children) if (e !== root) e.inert = on; };
  function show() { behind(true); root.classList.add('on'); api.on = true; put_ = {}; fx = []; dust = []; sel = -1; $('who').innerHTML = `<i>${esc(B.ORGS[S.org].short)}</i>, night shift`; $('sound').setAttribute('aria-pressed', !!hooks.snd.on); size(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
  function back() { show(); $('ov').hidden = true; paused = true; ui(); }
  function hide() { behind(false); root.classList.remove('on'); api.on = false; cancelAnimationFrame(raf); }
  function start(org) { S = W.newGame(org, hooks.strain(org)); show(); $('ov').hidden = true; paused = was = false; const told = hooks.told(); if (!told.intro) { told.intro = 1; hooks.save(); help(); } }
  const api = window.RogueRounds = { on: false, start, back, init(o) { hooks = o; }, get s() { return S; }, xy: (u, v) => { const r = cv.getBoundingClientRect(); return [r.left + X(u, v), r.top + Y(u, v)]; },
    save: () => S && { s: S, on: api.on }, load(o) { if (!o || !o.s || o.s.v !== 1) return; S = o.s; S.ev = []; if (!o.on) return; back(); if (S.over) ending(); else if (S.draft) draft(); } };
  new ResizeObserver(size).observe($('floor')); if (document.fonts) document.fonts.ready.then(() => api.on && M.floor());
})();
