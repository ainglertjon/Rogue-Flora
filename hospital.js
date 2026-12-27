// Rogue Flora — the hospital side, rules only. No DOM, so test/rules.js can play it in Node.
// Time is in hours. The strain is a list of the game's own genes, and biology.js decides which
// drugs still work on it. What every case shares comes first, then CASES holds what differs.
(function (G) {
  'use strict';
  const B = G.RogueBio, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MARK = { drug: '#c98bff', do: '#6bb8ff', bad: '#ff7088' };
  // drugs given together have names of their own, and the chart needs short ones
  const MIX = { pair: 'Aztreonam with ceftazidime–avibactam', duo: 'Ceftriaxone and azithromycin', trio: 'Ceftriaxone, azithromycin and vancomycin' }, SHORT = { cza: 'Caz–avi', pair: 'Drug pair', duo: 'Two drugs', trio: 'Three drugs' };
  const K = s => CASES[s.c], has = (s, id) => s.traits.includes(id);
  // genes that are not about drugs still change the case
  const mod = (s, k) => Object.keys(K(s).genes).reduce((a, id) => has(s, id) && K(s).genes[id][k] ? a * K(s).genes[id][k] : a, 1);
  // how much of a drug's effect is left on this strain, 0 to 1. A case says how its combinations work
  const one = (s, d) => B.efficacy({ org: s.org, traits: s.traits }, d).e, left = (s, d) => K(s).mix && K(s).mix[d] ? K(s).mix[d](s) : one(s, d);
  const works = (s, d) => d ? K(s).power[d] * left(s, d) : 0;
  // drugs worth using, best first: fully working ones if there are any, and the last resort only if alone
  function working(s) {
    const l = K(s).panel(s).filter(d => left(s, d) > 0), full = l.filter(d => left(s, d) === 1);
    if (!full.length) return l.sort((a, b) => works(s, b) - works(s, a));
    return full.length > 1 ? full.filter(d => d !== K(s).last) : full;
  }
  const best = s => working(s)[0] || null;
  // in some cases several drugs are an equally good choice: those within K.fit of the best one
  const fits = (s, d) => d === best(s) || !!K(s).fit && left(s, d) === 1 && works(s, d) >= works(s, best(s)) - K(s).fit;
  const nm = d => MIX[d] || B.DRUGS[d].name, low = d => nm(d).toLowerCase();
  const isAre = d => / and /.test(nm(d)) ? 'are' : 'is';
  const strain = s => K(s).strain(s), clue = s => K(s).clue(s), helpers = s => Object.keys(K(s).genes).filter(g => has(s, g) && (!K(s).genes[g].drug || s.drug) && (!K(s).genes[g].when || K(s).genes[g].when(s))).map(g => K(s).genes[g].say);

  // c is the case, traits the strain's genes. need is what varies between patients: whether the tube is still needed, which lung is infected, or where the bacteria hide
  function newCase(c, traits, org, need) {
    org = org || CASES[c].org; const start = B.ORGS[org].start;
    const s = { v: 3, c, org, traits: start.concat((traits || []).filter(id => !start.includes(id))), t: 0, b: .55, temp: 38.6, hr: 112, bp: 126, red: 6, hp: 78,
      drained: false, cleaned: -99, tube: null, slime: 0, need: need || false, moved: 0, full: false, spoilt: false, next: null,
      oxygen: false, icu: false, ecmo: false, line: false, nest: 0, found: false, fixed: false, felt: {}, old: null, scan: null, scanAt: 0, drawn: null, blood: null, bloodAt: 0, echo: false, guess: null, soak: 0, pus: false, placed: false, filmed: -99,
      drug: null, first: null, helped: null, helpedFor: 0, sent: null, delay: 0, stage: 0, sup: 0, sep: false, sepAt: null, late: 0, flu: null, fluAt: 0, bc: null, spread: false, stopped: false, wasted: null, beat: false, pts: [[0, 38.6]], marks: [], log: [], did: [],
      view: 'decide', why: 'start', hint: false, say: null, check: null, wrong: 0, focus: 12, read: {}, lastD: null, lastDrug: 0, firstAt: null, over: null };
    CASES[c].begin(s); return s;
  }
  const when = s => { const m = Math[K(s).urgent ? 'round' : 'floor']((K(s).hour + s.t) * 60), h = Math.floor(m / 60); return `Day ${K(s).day + Math.floor(h / 24)}, ${String(h % 24).padStart(2, '0')}:${K(s).urgent ? String(m % 60).padStart(2, '0') : '00'}`; };
  const log = (s, x, c) => s.log.unshift([when(s), x, c || '']);
  const did = (s, what, usual, mark, res) => s.did.push([when(s), what, usual, mark, res]);
  const mark = (s, l, c) => s.marks.push([s.t, l, c]);
  const ask = (s, w) => { s.view = 'decide'; s.why = w; s.hint = false; };
  const later = (s, k, h) => { s.check = { k, at: s.t + h, temp: s.temp, red: s.red, hr: s.hr, o2: oxy(s) }; s.view = 'run'; };
  // oxygen in the blood, %. Only the lung case shows it
  const oxy = s => Math.round(clamp(99 - 12 * s.b + (s.oxygen ? 5.5 : 0) + (s.ecmo ? 9 : s.icu ? 2 : 0), 70, 99));
  // something that takes minutes: the clock moves on, and you decide again at once
  function quick(s, h, say) { s.view = 'run'; for (let n = Math.ceil(h / .05), i = 0; i < n && s.view === 'run'; i++) step(s, h / n); if (s.view === 'run' && !s.beat) { s.say = say(); ask(s, K(s).urgent && s.t < 3 ? 'hour' : 'review'); } }

  // the first hours of sepsis, when each thing you do takes minutes and the next choice comes at once
  const rush = s => s.sepAt !== null && !s.beat && s.t - s.sepAt < 3;
  function hurry(s, h, say) { quick(s, h, say); if (s.view === 'decide' && s.why === 'review') s.why = 'sepsis'; }

  // ---- the patient: one infection, a frail immune system, a drug that may or may not work
  function step(s, h) {
    s.t += h; const r = K(s).rates(s, h); if (works(s, s.drug) > 0) { s.helped = s.drug; s.helpedFor += h; }
    s.b = Math.max(.02, s.b + (s.b * (s.beat ? -.03 : .045 * (1 - s.b / 2) - r.imm * mod(s, 'imm') - r.kill * works(s, s.drug) * mod(s, 'drug')) + (s.beat ? 0 : r.seed || 0)) * h);
    const f = Math.pow(s.b, .8), to = (k, v, lag) => { s[k] += (v - s[k]) * Math.min(1, h / lag); };
    to('temp', 36.8 + 2.9 * f, 6); to('hr', 76 + 58 * f, 6); to('bp', 128 - Math.max(0, s.b - .5) * 78 + (r.bp || 0), 5); to('red', s.b * 10.9, 14);
    s.hp = clamp(s.hp + ((s.b < .13 ? .7 : s.b < .3 ? -.12 : -1.6 * (r.harm || 1) * (s.b - .3) * mod(s, 'harm') + (s.t < s.sup ? (r.hold || .75) * (K(s).urgent || works(s, s.drug) > 0 ? 1 : .35) : 0)) - (r.tox || 0) - (s.wasted && s.drug === s.wasted ? .28 : 0)) * h, 0, 100);
    if (s.t - s.pts[s.pts.length - 1][0] >= 2) s.pts.push([s.t, s.temp]);
    events(s);
  }
  // what stops the clock
  function events(s) {
    const L = K(s).lab;
    if (s.hp <= 0) return end(s, 'dead');
    if (s.b > .92 && !s.sep) { s.sep = true; s.sepAt = s.t; s.say = null; log(s, 'Blood pressure falling, confused. Sepsis.', 'bad'); return ask(s, 'sepsis'); }
    if (s.sepAt !== null && s.late < 2 && s.t >= s.sepAt + (s.late ? 12 : 3)) {
      s.late++; if (s.late === 1 && !s.drug) did(s, 'No antibiotic in the first hours of sepsis', 'Usual within an hour', 'n', 'Every hour of delay gave the bacteria more time in the body.');
      if (s.late === 2 && K(s).cult && s.bc === null) did(s, 'Didn’t test the blood', 'Usual in sepsis, before the first dose', 'm', 'Nobody knew whether the infection had spread to it.');
    }
    if (s.flu !== null && s.t >= s.fluAt + 3) s.flu = null;   // too late for an antibiotic to make the fluids right
    if (s.flu !== null && s.drug) { s.did[s.flu][3] = 'y'; s.did[s.flu][4] = left(s, s.drug) ? 'They held the blood pressure up while the antibiotic went to work.' : 'They held the blood pressure up, but the antibiotic next to them doesn’t work on this strain.'; s.flu = null; }
    if (s.bc > 0 && s.t >= s.bc + 20) { s.bc = 0; log(s, `Blood test: ${s.spread ? 'the same bacteria are growing in it' : 'nothing is growing'}.`, s.spread ? 'bad' : 'lab'); }
    if (K(s).event && K(s).event(s)) return;
    if (s.sent !== null) {
      const a = s.t - s.sent - s.delay;
      if (s.stage === 0 && a + (L.direct && s.what !== 'Blood' ? s.delay : 0) >= L.gram) { s.stage = 1; s.view = 'scope'; return log(s, 'Gram stain is ready to read.', 'lab'); }
      if (s.stage === 2 && a >= L.id) { s.stage = 3; const o = B.ORGS[s.org].name.replace(/ \(.*/, ''); log(s, `Organism identified: ${o}.`, 'lab'); s.say = ['mid', `The lab has a name: ${o}`, L.about[s.org] + ' The next test shows which drugs still work.']; }
      if (s.stage === 3 && a >= L.ast) { s.stage = 4; s.view = 'plate'; return log(s, 'Susceptibility report is ready to read.', 'lab'); }
    }
    if (s.check && s.t >= s.check.at) return look(s);
    if (!s.beat && s.b < .07 && s.temp < 37.4 && s.stage >= (s.sent === null ? 0 : 5)) {   // the body finishes the last few by itself
      s.beat = true; s.check = null; log(s, 'Infection gone.'); s.say = ['good', 'The infection is beaten', `They are too weak to go home yet. ${K(s).rest}`];
    }
    if (s.beat && s.hp >= (s.wasted ? 95 : 80)) end(s, 'well');   // side effects have to pass first
  }
  function end(s, how) { if (K(s).close) K(s).close(s); s.over = how; s.view = 'end'; log(s, how === 'well' ? 'Fever gone. Going home.' : 'The patient died.', how === 'well' ? '' : 'bad'); }

  // first feedback: how the patient responds, a few hours after a choice
  function look(s) {
    const c = s.check, d = s.temp - c.temp, up = d > .15, dn = d < -.15; s.check = null;
    const w = c.k === 'sup' ? 'Fluids hold the blood pressure up. They don’t touch the bacteria.' : K(s).explain(s, c.k, dn, up);
    s.say = [dn ? 'good' : up ? 'bad' : 'mid', dn ? 'Better' : up ? 'Worse' : 'No real change', `Temperature ${c.temp.toFixed(1)} → ${s.temp.toFixed(1)} °C. ${K(s).gauge(c, s)} ${w}`];
    log(s, `Reviewed: ${dn ? 'better' : up ? 'worse' : 'no change'}. Temp ${s.temp.toFixed(1)}, pulse ${Math.round(s.hr)}.`, up ? 'bad' : '');
    if (K(s).quiet || !K(s).source(s) || !s.drug || s.sent === null || c.k === 'keep' || c.k === 'clean' || s.stage >= 5) { ask(s, 'review'); if (options(s).length === 1) later(s, 'keep', 13); }   // nothing to decide yet: look again soon
  }

  // ---- decisions every case shares. Each has: title, what it does, when teams usually pick it, and its effect
  const known = (s, d) => s.stage >= 5 ? (fits(s, d) ? ['use', d === best(s) ? 'Best choice on the lab report' : 'Fits as well as any on the lab report'] : ['', left(s, d) < 1 ? 'The lab report says it partly works' : 'The lab report says it works']) : null;
  const SHARED = {
    // correct only alongside an antibiotic: events() upgrades the mark once one is running
    fluid: { t: 'Fluids and closer monitoring', d: () => 'Holds up the blood pressure for about a day. It doesn’t treat the infection.', u: s => ['use', s.drug ? 'Usual in sepsis' : 'Usual in sepsis, together with an antibiotic'], go(s) { s.sup = s.t + 24; mark(s, 'Fluids', MARK.do); log(s, 'Fluids started. Moved to a monitored bed.'); did(s, 'Fluids and close monitoring', 'Part of treating sepsis, never all of it', 'm', 'Fluids can’t kill bacteria, and no antibiotic was running.'); s.flu = s.did.length - 1; s.fluAt = s.t; if (rush(s)) hurry(s, .3, () => ['mid', 'Fluids are running', s.drug ? 'They hold the blood pressure up while the antibiotic works.' : 'They hold the blood pressure up, but nothing is treating the infection yet.']); else later(s, 'sup', 5); } },
    bloods: { t: 'Take blood for the lab', d: s => s.sent === null ? 'Shows what the bacteria are, and whether they are in the blood.' : 'Shows whether the infection has spread to the blood.', u: s => ['use', s.drug ? 'Usual in sepsis, best before the first dose' : 'Usual in sepsis, before the first dose'], go(s) {
      const first = s.sent === null, hit = works(s, s.drug) > 0; s.bc = s.t; s.spread = first || !hit; mark(s, 'Blood test', MARK.do);
      if (first) { send(s, 'Blood'); s.delay += 12; } else log(s, 'Blood sent to the lab.');   // blood holds few bacteria, so they need longer to grow
      if (!first || !s.drug) did(s, 'Tested the blood', 'Usual in sepsis, before the first dose', s.drug ? 'm' : 'y', s.drug ? 'An antibiotic was already running, which can hide bacteria in the blood.' : 'Once an antibiotic is in, bacteria in the blood get harder to find.');
      hurry(s, .2, () => ['mid', 'Blood is on its way to the lab', s.drug ? 'The answer takes most of a day.' : 'Now the antibiotic can go in without spoiling the test.']); } },
    keep: { t: 'Keep going as you are', d: s => s.drug ? `Stay on ${low(s.drug)} and look again later.` : 'No antibiotic. Look again later.', u: () => ['', 'Fair if the patient is improving'], go(s) { s.say = null; later(s, 'keep', rush(s) ? 9 : K(s).pause ? K(s).pause(s) : 30); } },
    wait: { t: 'Wait a day', d: () => 'See if it settles by itself.', u: s => ['rare', K(s).waitU], go(s) { mark(s, 'Wait', MARK.bad); log(s, 'Decided to wait and watch.'); did(s, 'Waited a day', K(s).waitD, 'n', 'The infection grew while you waited.'); s.say = null; later(s, 'wait', 22); } }
  };
  function swap(s, d, tail) { s.stopped = false; log(s, `${s.drug ? `Changed ${low(s.drug)} to` : 'Started'} ${low(d)}${tail}`, 'med'); s.drug = d; s.lastDrug = s.t; if (s.firstAt === null) s.firstAt = s.t; mark(s, SHORT[d] || nm(d), MARK.drug); }
  function give(s, d) {
    const was = s.drug, e = left(s, d); s.first = s.first || d; s.guess = s.guess || d; swap(s, d, ', first dose given.');
    did(s, `${was ? 'Changed to' : 'Started'} ${low(d)}`, rush(s) && !was ? 'An antibiotic within an hour of spotting sepsis' : K(s).drugs[d].when, e === 1 ? 'y' : e ? 'm' : 'n', s.stage >= 5 ? (e < 1 ? 'The lab report says it partly works.' : 'The lab report says it works.') : e === 1 ? 'It does work on this strain.' : e ? 'It only partly works on this strain.' : 'This strain resists it.');
    if (K(s).dose && K(s).dose(s, was)) return;
    if (rush(s)) return hurry(s, .3, () => ['mid', `${nm(d)} ${isAre(d)} going in`, `${s.stage >= 5 ? 'The lab report says it works.' : 'It’s still a guess until the lab reports.'} What else do they need right now?`]);
    s.say = null; later(s, 'drug', K(s).source(s) ? 16 : 9);
  }
  // the choices open right now
  function options(s) {
    const a = K(s).acts(s), P = K(s).power, O = Object.assign({}, SHARED, K(s).actions);
    if (s.sep && s.t >= s.sup && (s.why === 'sepsis' || rush(s) || s.bp < 115)) a.unshift('fluid');
    if (K(s).cult && s.sepAt !== null && s.t - s.sepAt < 12 && s.bc === null && !s.beat) a.unshift('bloods');
    for (const d of s.stage >= 5 ? working(s) : K(s).guesses(s)) if (d !== s.drug) a.push(d);
    a.push(s.drug || (K(s).urgent ? s.stage >= 5 : K(s).source(s)) ? 'keep' : 'wait');
    return a.map(id => { const o = P[id] ? { t: `${s.drug ? 'Change to' : 'Start'} ${low(id)}`, d: () => K(s).drugs[id].d, u: () => known(s, id) || K(s).drugs[id].u(s) } : O[id]; return { id, t: typeof o.t === 'function' ? o.t(s) : o.t, d: o.d(s), u: o.u(s) }; });
  }
  function choose(s, id) { if (s.view !== 'decide' || !options(s).some(o => o.id === id)) return; if (K(s).power[id]) give(s, id); else (K(s).actions[id] || SHARED[id]).go(s); }
  // a sample goes to the lab. A drug that works and went in first slows the bacteria down there too
  function send(s, what) {
    const slow = !!s.drug, hit = works(s, s.drug) > 0; s.sent = s.t; s.what = what; s.delay = slow && hit ? 12 : 0;
    log(s, `${what} sent to the lab.${slow ? ' The antibiotic went in first, so growth may be slower.' : ''}`);
    if (slow) did(s, 'Took the sample after the first dose', 'Most teams take it before', 'm', hit ? 'The drug slowed growth in the lab, so results came half a day later.' : 'It made no difference this time, because this strain resists the drug.');
  }
  // reading the Gram stain: clusters, chains or rods
  function stain(s, pic) {
    const A = K(s).stain; if (pic !== A.pic) { s.wrong = pic; return; }
    did(s, 'Read the Gram stain', A.usual, s.wrong ? 'm' : 'y', s.wrong ? 'You got there on a second look.' : 'You read it right first time.'); s.wrong = 0; s.stage = 2;
    s.say = ['good', 'Right: ' + A.name, A.why]; log(s, `Gram stain: ${A.name}.`, 'lab'); ask(s, 'gram');
  }
  // the culture plate: name, note, and how big the clear ring is, 0 to 1
  const discs = s => K(s).discs.map(d => [d[0], d[2] || '', d[1] ? left(s, d[1]) : 0]);
  // second feedback: was the first guess right, and what now
  function verdict(s) {
    const given = K(s).given && !s.guess, g = K(s).given ? s.guess || s.first : s.first, e = g ? left(s, g) : 0, top = best(s), D = K(s).drugs, r = K(s).resist, why = Object.keys(r).filter(id => id.split('+').every(x => has(s, x))).map(id => r[id]);
    const a = K(s).panel(s).filter(d => d !== K(s).last || top === d).map(d => ({ id: d, t: `${s.drug === d ? 'Stay on' : s.drug ? 'Change to' : 'Start'} ${low(d)}`, d: D[d].v, u: !left(s, d) ? ['rare', 'The report shows it won’t work'] : s.stopped && canStop(s) ? ['', 'Not needed while the fever stays away'] : fits(s, d) ? ['use', D[d].top] : ['', left(s, d) < 1 ? 'Only partly works' : D[d].alt || 'Works too'] }));
    if (!K(s).quiet) a.sort((x, y) => (left(s, y.id) > 0) - (left(s, x.id) > 0));   // drugs that work first
    if (!top) a.unshift(K(s).rescue(s));
    if (canStop(s)) { const o = CASES.wound.actions.stop; a.splice(s.stopped ? 0 : 1, 0, { id: 'stop', t: o.t(s), d: o.d(s), u: o.u(s) }); }
    return { cls: !g || (e && e < 1) ? 'mid' : e ? 'good' : 'bad', head: !g ? 'Now you know what it is' : e === 1 ? `${given ? 'The first drug does work' : 'Your first guess was right'}: ${low(g)} ${isAre(g) === 'are' ? 'work' : 'works'}` : e ? `${given ? 'The first drug' : 'Your first guess'} only partly works: ${low(g)}` : `${given ? 'The' : 'Your'} first drug never worked: ${low(g)}`, text: [`This is ${strain(s)}.`].concat(why.length ? why : [K(s).plain(s)]), opts: a };
  }
  function settle(s, d) {
    if (s.view !== 'verdict') return; s.stage = 5; s.say = null; if (d === 'stop') return CASES.wound.actions.stop.go(s);
    if (!K(s).power[d]) return K(s).noDrug(s);
    const e = left(s, d), top = best(s), same = s.drug === d;
    did(s, `${same ? 'Stayed on' : 'Chose'} ${low(d)} after the lab report`, top ? d !== top && fits(s, d) ? 'One of several good choices for this strain' : `${nm(top)} is the best choice for this strain` : 'No drug here works on this strain', fits(s, d) ? 'y' : e ? 'm' : 'n', d !== top && fits(s, d) ? 'It fits this strain as well as any drug on the report.' : d === top ? (d === K(s).last ? 'The last resort, and the best that was left.' : e < 1 ? 'Nothing on the report works fully, and this does the most.' : 'The narrowest drug that does the job.') : e === 1 ? 'It works, though another drug fits better.' : e ? 'It only partly works.' : K(s).waste ? 'The report showed it couldn’t work. All it added was side effects and extra days in bed.' : 'The report showed it couldn’t work.');
    // a drug the report ruled out does no good, but its side effects are real
    if (K(s).waste && !e) { s.wasted = d; s.hp = Math.max(1, s.hp - 14); log(s, `Sick and off their food on ${low(d)}, which can’t work here.`, 'bad'); }
    if (s.stopped && canStop(s) && e) { const r = s.did[s.did.length - 1]; r[3] = 'm'; r[4] = 'It works, but the wound was already healing without it.'; }
    if (!same) swap(s, d, ' on the lab report.'); else log(s, `Staying on ${low(d)}.`, 'med');
    later(s, 'drug', K(s).source(s) ? 20 : 12);
  }

  // ================================================================ case 1: an infected wound
  function clean(s) {
    const ok = s.say && s.say[0] === 'good';
    s.b *= .35; s.hp = Math.max(1, s.hp - 15); s.cleaned = s.t; s.say = null; mark(s, 'Cleaned', MARK.do); log(s, 'Back to theatre. Infected tissue cut away.');
    did(s, 'Cleaned the wound again', 'Common when a drained wound stalls', ok ? 'm' : 'y', ok ? 'The patient was already improving, so it may not have been needed.' : 'It removed bacteria that nothing else was clearing.'); later(s, 'clean', 12);
  }
  // opening the wound; q is how well it was aimed, 0 to 1
  function cut(s, q, who) {
    s.b *= 1 - .68 * q; s.drained = q > .45; s.cleaned = s.t; mark(s, 'Drained', MARK.do); log(s, `Wound opened, ${q > .75 ? 'plenty of pus' : q > .45 ? 'some pus' : 'almost no pus'} drained.`);
    did(s, 'Opened and drained the wound', 'The usual first step when there is pus', q > .45 ? 'y' : 'm', q > .75 ? `${who || 'You'} hit the middle of the pocket.` : q > .45 ? 'It worked, but some pus was left.' : 'You missed the pocket, so it needed doing again.');
    if (s.sent === null) send(s, 'Pus'); s.say = null; later(s, 'drain', 3.5);   // before the Gram stain comes back
  }
  // ================================================================ case 2: a urinary catheter
  // where the urine comes from: the bag, the old tube's port, or fresh (a new tube, or a clean cup once it is out)
  function urine(s, spot, who) {
    const to = s.next; s.next = null; s.say = null;
    if (s.sent === null) {
      s.spoilt = spot === 'bag'; const old = spot === 'old'; send(s, spot === 'bag' ? 'Urine from the bag' : old ? 'Urine from the old tube' : s.tube === 'out' || to === 'out' ? 'Fresh urine' : 'Urine from the new tube');
      did(s, who ? 'Let the nurse take the sample' : spot === 'bag' ? 'Took urine from the bag' : old ? 'Took urine through the old tube' : 'Took fresh urine', 'From a new tube, or a clean cup once it’s out', spot === 'bag' ? 'n' : old ? 'm' : 'y', spot === 'bag' ? 'Bacteria multiply in the bag, so the result meant nothing.' : old ? 'It works, but bacteria that only live on the tube got in too, so the lab took half a day longer.' : 'It showed only what was in the bladder.');
      if (old) s.delay += 12;
    }
    if (!to) return later(s, 'sample', 7);
    const out = to === 'out', again = s.tube === 'out', first = s.tube === 'old'; s.tube = out ? 'out' : 'new'; s.slime = out ? 0 : .05; s.moved = s.t; s.full = false;
    if (first) s.b *= has(s, 'adhesin') ? .9 : .75;
    mark(s, out ? 'Tube out' : 'New tube', MARK.do); log(s, out ? 'Urinary tube taken out.' : first ? 'Old urinary tube taken out, new one put in.' : 'New urinary tube put in.');
    const good = out !== s.need;
    did(s, out ? 'Took the tube out' : again ? 'Put in a new tube' : 'Swapped the tube', s.need ? 'A new tube is usual when the patient still needs one' : 'Taking it out is usual once nobody needs it', good ? 'y' : 'm', again ? 'The bladder could empty again.' : out ? (s.need ? 'It cleared the slime, but this patient can’t empty their bladder without one.' : 'It took the slime with it, and nothing can grow on a tube that isn’t there.') : s.need ? 'It got rid of the slime and the bladder could still empty.' : 'It got rid of the slime, but they no longer needed a tube at all.');
    later(s, again ? 'back' : 'tube', 7);
  }
  // ================================================================ case 3: pneumonia with sepsis
  // where things are on the chest X-ray. The picture is a mirror: the patient's right lung is on your left
  const film = s => ({ x: s.need ? 292 : 128, patch: 160, pus: 216 }), sealed = s => s.pus && !s.drained;
  // reading an X-ray. The first one asks where the pneumonia is, later ones whether there is fluid
  function xray(s, x, y, who) {
    const F = film(s), L = Math.abs(x - F.x), side = s.need ? 'left' : 'right';
    if (!s.placed) {
      if (!who && Math.hypot(L / 56, (y - F.patch) / 46) > 1) { s.wrong = x > 168 && x < 262 ? 'heart' : sealed(s) && L < 64 && y > 200 ? 'low' : 'clear'; return; }
      did(s, 'Read the chest X-ray', 'Usual with a cough, fever and low oxygen', s.wrong ? 'm' : 'y', who ? `The radiologist found it in the ${side} lung.` : s.wrong ? 'You found it on a second look.' : 'You found it first time.');
      s.wrong = 0; s.placed = true; s.filmed = s.t; log(s, `X-ray: pneumonia, ${side} lower lung.`, 'lab'); if (sealed(s)) return;   // there is fluid on this one too, so keep looking
      return quick(s, .02, () => ['good', `Pneumonia in the ${side} lower lung`, 'Air looks black on an X-ray. That part is white because the air sacs are full of fluid and white cells.']);
    }
    s.filmed = s.t;
    if (!sealed(s)) { if (!who) { s.wrong = 'none'; return; } return dry(s, 1); }
    s.wrong = 0; const q = who ? .8 : clamp(1.25 - Math.hypot(L / 75, (y - F.pus) / 34) * .6, .05, 1); s.b *= 1 - .5 * q; s.drained = q > .45;
    mark(s, 'Drain in', MARK.do); log(s, `Chest drain put in, ${s.drained ? 'cloudy fluid out' : 'almost nothing out'}.`); did(s, 'Drained the fluid around the lung', 'Usual when infected fluid collects', s.drained ? 'y' : 'm', s.drained ? 'Drugs barely reach fluid like that, so it had to come out.' : 'The drain missed most of it, so it needed doing again.');
    if (s.sent === null) send(s, 'Chest fluid'); if (!s.drained) s.filmed = -99; s.say = null; later(s, 'chest', 7);
  }
  // calling the X-ray clear
  function dry(s, who) {
    s.wrong = 0; const missed = sealed(s); s.filmed = s.t; log(s, 'X-ray: no fluid seen around the lung.', 'lab');
    did(s, 'Checked for fluid around the lung', 'Worth doing when a fever won’t settle', missed ? 'n' : 'y', missed ? 'There was fluid at the bottom of the lung, and it was missed.' : `${who ? 'The radiologist' : 'You'} saw there was nothing to drain.`);
    quick(s, .02, () => ['mid', 'No fluid seen', s.temp < 38.2 ? 'They are improving, so there is nothing to chase.' : !s.drug ? 'The infection is in the lung itself.' : s.stage >= 5 && left(s, s.drug) ? 'The report says the drug works, so it may only need more time.' : 'So the drug is wrong for these bacteria, or it needs more time.']);
  }
  // ================================================================ case 4: a blood infection with a hidden second site
  // where bacteria from the blood settle. feel: what you notice there if it is the hiding place, an old complaint, or neither
  const ECHO = 'Recommended for every adult with staph in the blood';
  const SITE = {
    heart: { at: 'on a heart valve', name: 'heart valve', scan: 'Scan the heart', h: 3, spots: [[246, 146]], cost: 14, reason: 'The growth is 16 mm and the valve leaks badly, so the heart is failing.', fix: 'Operate on the heart valve', how: 'Not routine. This patient needs it because the heart is failing and the growth is large.', use: 'Usual for a failing heart, a large growth, or an infection that won’t clear', done: 'the valve was repaired', feel: ['A new murmur: blood is hissing back through a valve. It isn’t in their old notes, and they’re short of breath.', 'A soft murmur. Their notes have mentioned it for ten years.', 'The heart sounds are normal.'] },
    spine: { at: 'beside the spine', name: 'spine', scan: 'Scan the spine', h: 5, spots: [[236, 158]], cost: 9, fix: 'Drain the abscess beside the spine', how: 'Lets out the pus and takes the pressure off the nerves.', done: 'the abscess was drained', feel: ['They wince when you press one spot low on the back. It started yesterday.', 'Stiff and achy all over, as it has been for years.', 'No pain when you press on it.'] },
    knee: { at: 'in the knee joint', name: 'knee', scan: 'Scan the knee', h: 2, spots: [[214, 118], [156, 88], [180, 118], [262, 118]], cost: 6, fix: 'Wash out the knee joint', how: 'Flushes pus and bacteria out of the joint.', done: 'the joint was washed out', feel: ['Hot and swollen, and they can’t bend it. It was fine last week.', 'It aches on the stairs, but it’s cool and bends freely.', 'Cool, and it bends freely.'] }
  };
  const hides = s => SITE[s.need], nested = (s, k) => k === s.need && !s.fixed;
  // examining one place. A new hiding place takes about a day to show itself
  function feel(s, k) {
    s.felt[k] = s.t;
    if (k === 'line') return s.line ? 'Red and sore where the line goes in.' : 'The line is out, and the skin is healing.';
    if (k === 'belly') return 'Soft. Nothing hurts.';
    return SITE[k].feel[k === s.need ? (s.t >= 20 ? 0 : 2) : k === s.old ? 1 : 2];
  }
  function leave(s) {
    const now = ['line', 'heart', 'belly', 'spine', 'knee'].filter(k => s.felt[k] === s.t), n = now.length, hot = now.includes(s.need) && s.t >= 20 && feel(s, s.need);
    if (!n) return ask(s, 'review');
    if (n === 5 && !s.felt.told) { s.felt.told = 1; did(s, 'Examined them head to toe', 'Usual every day in a blood infection', 'y', 'A new pain or a new sound is often the first sign of a second site.'); } log(s, n === 5 ? 'Examined head to toe.' : `Examined ${n} of 5 places.`);
    quick(s, .5, () => hot ? ['mid', 'You found something new', `${hot} A scan would show whether bacteria are hiding there.`] : ['mid', n === 5 ? 'Nothing new yet' : `Nothing new in the ${n === 1 ? 'place' : n + ' places'} you checked`, 'A second site can take a day or more to show itself, so check again later.']);
  }
  function scan(s, k) {
    s.scan = k; s.wrong = 0; if (k === 'heart') s.echo = true; s.scanAt = s.t + SITE[k].h; s.view = 'run'; log(s, `Sent for a scan of the ${k}.`);
    s.say = ['mid', `Scanning the ${k}`, `It takes ${SITE[k].h} hours. The picture comes up by itself.`];
  }
  // marking something on a scan, or calling it clear
  function spotIt(s, x, y, who) {
    const k = s.scan, S = SITE[k];
    if (!nested(s, k)) { if (who) return clear(s, 1); s.wrong = 'none'; return; }
    if (!who && !S.spots.some(p => Math.hypot(x - p[0], y - p[1]) <= 34)) { s.wrong = 'miss'; return; }
    did(s, `Found the hiding place: ${S.name}`, k === 'heart' ? ECHO : 'Usual to scan when the blood stays infected', s.wrong ? 'm' : 'y', who ? 'The specialist spotted it on the scan.' : s.wrong ? 'You found it on a second look.' : 'You spotted it on the scan.');
    s.wrong = 0; s.found = true; s.say = null; mark(s, 'Found it', MARK.do); log(s, `Scan: infection ${S.at}.${S.reason ? ' ' + S.reason : ''}`, 'lab'); ask(s, 'found');
  }
  function clear(s, who) {
    const k = s.scan, missed = nested(s, k); s.wrong = 0; log(s, `Scan of the ${k}: nothing found.`, 'lab');
    did(s, `Scanned the ${k}`, k === 'heart' ? ECHO : 'Usual to scan when the blood stays infected', missed ? 'n' : k === 'heart' ? 'y' : 'm', missed ? 'It was there on the scan, and it was missed.' : `${who ? 'The specialist' : 'You'} ruled it out.`);
    quick(s, .1, () => ['mid', `Nothing seen in the ${k}`, 'If the blood stays infected, keep looking. Small changes are easy to miss on a scan.']);
  }
  // a drained wound that has settled, in a patient who never became septic
  const canStop = s => s.c === 'wound' && s.drained && !s.sep && s.temp < 37.8 && s.hr < 100 && !!(s.drug || s.stopped);
  const mins = s => s.t < 1.5 ? `${Math.round(s.t * 60)} minutes` : `${Math.round(s.t)} hours`;
  const drug = (d, u, when, v, top, alt) => ({ d, u, when, v: v || d, top, alt });
  const rod = s => s.org === 'paer' ? 'Pseudomonas' : 'E. coli', cre = s => has(s, 'kpc') || has(s, 'ndm');

  const CASES = {
    wound: {
      org: 'saureus', day: 4, hour: 8, fit: .06, cult: true, waste: true,
      power: { cefazolin: 1, vanc: .75, dapto: .73, linezolid: .71, ceftaroline: .7 },   // how hard each drug hits when nothing resists it
      panel: () => ['cefazolin', 'vanc', 'dapto', 'linezolid', 'ceftaroline'],
      guesses: s => (has(s, 'vanA') ? ['dapto'] : []).concat('cefazolin', 'vanc', s.drug || s.why === 'gram' || s.stage >= 2 ? ['linezolid'] : []),
      drugs: {
        cefazolin: drug('A narrow drug aimed at ordinary staph.', s => ['use', s.why === 'start' ? 'Often added when the fever is above 38.5 °C' : 'Common when MRSA is unlikely'], 'Common when MRSA is unlikely', 'Narrow, and easier on the kidneys.', 'Usual for ordinary staph'),
        vanc: drug('Also covers MRSA. Harder on the kidneys.', () => ['use', 'Common when MRSA is likely'], 'Common when MRSA is likely', 'Covers ordinary staph and most MRSA.', 'Usual for MRSA', 'Works, but does worse than cefazolin on ordinary staph'),
        linezolid: drug('Also covers MRSA. Usually kept in reserve.', () => ['', 'Less common as a first choice'], 'Usually kept in reserve', 'Covers most resistant staph.', 'Usual for MRSA', 'Works, but it’s usually saved for resistant staph'),
        dapto: drug('Punches leaks in the bacterium. One dose a day.', () => ['use', 'Common when vancomycin may fail'], 'Kept for resistant staph', 'Works on MRSA, even when vancomycin fails.', 'Usual for MRSA', 'Works, but it’s usually saved for resistant staph'),
        ceftaroline: drug('A cousin of cefazolin that still works on MRSA.', null, 'Kept for resistant staph', 'A cousin of cefazolin that MRSA can’t shrug off.', 'Usual for MRSA', 'Works, but it’s usually saved for resistant staph')
      },
      genes: {
        toxin: { harm: 1.25, say: 'Its toxins killed white cells, so the patient went downhill faster.' },
        capsule: { imm: .8, say: 'Its capsule made it harder for white cells to swallow.' },
        biofilm: { drug: .8, say: 'Its biofilm kept some of the drug out.' }
      },
      resist: {
        pbp2a: 'It carries mecA, a gene for a spare wall-building protein that cefazolin can’t block.',
        vanA: 'It carries vanA, which changes the piece of cell wall that vancomycin grips.',
        cfr: 'It carries cfr, which alters the ribosome so linezolid can’t hold on.'
      },
      plain: () => 'It makes an enzyme that breaks penicillin, but cefazolin survives it.',
      strain: s => has(s, 'vanA') ? (has(s, 'pbp2a') ? 'VRSA' : 'vancomycin-resistant staph') : has(s, 'pbp2a') ? 'MRSA' : 'ordinary staph',
      clue: s => has(s, 'vanA') ? 'They have been in hospital twice this year and were given vancomycin last month, so this could be a resistant strain.' : has(s, 'pbp2a') ? 'They have been in hospital twice this year, which makes MRSA more likely.' : 'This is their first hospital stay in years, so MRSA is less likely.',
      begin(s) { log(s, 'Clean operation on the thigh three days ago. No implant.'); log(s, has(s, 'pbp2a') || has(s, 'vanA') ? 'In hospital twice this year.' : 'First hospital stay in years.'); if (has(s, 'vanA')) log(s, 'Had vancomycin last month.'); log(s, 'Temp 38.6, pulse 112. Wound red and leaking pus.', 'bad'); },
      source: s => s.drained,
      // once the pus is out and a working drug has run for a day, the body can finish a small infection alone.
      rates: s => ({ imm: s.drained ? (s.b < .3 && s.helpedFor >= 24 ? .075 : .034) : .012, kill: .035 * (s.drained ? 1 : .35) }),
      lab: { direct: true, gram: 4, id: 55, ast: 74, about: { saureus: 'It lives in the nose of about a third of people.' } },
      stain: { pic: 'clu', name: 'Gram-positive cocci in clusters', usual: 'Purple balls in clusters point to staph', why: 'They kept the purple dye because their wall is thick. Round and bunched like grapes means staph, most likely.' },
      discs: [['Cefoxitin', 'cefazolin', 'It stands in for cefazolin.'], ['Penicillin', null], ['Linezolid', 'linezolid'], ['Ceftaroline', 'ceftaroline', 'It still works on MRSA.']],
      gauge: (c, s) => `Redness ${Math.round(c.red)} → ${Math.round(s.red)} cm.`,
      explain(s, k, dn, up) {
        if (k === 'drain') return s.drained ? 'Letting the pus out removed most of the bacteria in one go.' : 'The drain missed the middle of the pocket, so much of the pus is still there.';
        if (k === 'clean') return 'Cleaning the wound again took out bacteria that nothing else was reaching.';
        if (k === 'stop') return !up && s.helpedFor < 24 ? 'The fever hasn’t come back yet, but the wound never had a full day of a drug that works. Watch it closely.' : up ? 'The fever is coming back, so some bacteria were still alive in there.' : 'The fever hasn’t come back, so stopping was safe.';
        if (k === 'wait') return 'The pocket is still full, and nothing you have done can reach it.';
        if (k === 'keep' && s.drained) return dn ? 'It’s heading the right way.' : up ? (s.drug ? 'Something isn’t working. The drug may be wrong for these bacteria, or some pus is left.' : 'There is still infected tissue in the wound, and no drug is running.') : 'It has stalled. Bacteria are still in there.';
        return !s.drained ? 'The drug is running, but pus has no blood supply, so little of it gets in.' : dn ? (s.stage >= 5 ? (works(s, s.drug) ? 'The drug and the open wound are winning.' : 'Opening the wound is doing this, not the drug.') : 'Draining explains some of this, so it’s too early to credit the drug.') : s.stage < 5 ? 'Either it needs more time, or this drug doesn’t work on these bacteria.' : works(s, s.drug) ? 'The drug works on this strain, but slowly.' : 'The plate said this drug wouldn’t work, and it isn’t.';
      },
      rest: 'Getting over surgery and sepsis takes time.', waitU: 'Risky with pus and a fever', waitD: 'Most teams would open a wound with pus',
      acts: s => !s.drained ? ['drain'] : (s.b > .07 && s.t - s.cleaned >= 24 && s.why !== 'gram' ? ['clean'] : []).concat(s.drug && canStop(s) ? ['stop'] : []),
      actions: {
        drain: { t: 'Open and drain it', d: s => s.sent === null ? 'Send the pus to the lab at the same time.' : 'Go back in for the pus that was missed.', u: () => ['use', 'Usual first step when there is pus'], go(s) { s.say = null; s.view = 'drain'; } },
        clean: { t: 'Clean the wound again in theatre', d: () => 'Cuts away infected tissue. Hard on a frail patient.', u: () => ['use', 'Common when a drained wound stalls'], go: clean },
        stop: { t: s => s.drug ? 'Stop the antibiotic' : 'Leave the antibiotic off', d: () => 'The pus is out and the fever has gone, so the body can finish this alone.', u: s => s.stage < 4 ? ['', 'Usual once an open wound settles, if the drug works on this strain'] : s.helpedFor >= 24 ? ['use', 'Usual once an open wound settles'] : ['', 'Early: it had less than a day of a drug that works'], go(s) {
          const ran = s.helpedFor >= 24, was = s.drug; s.say = null; if (was) { log(s, `Stopped ${low(was)}.`, 'med'); mark(s, 'Stopped', MARK.drug); } else log(s, 'No more antibiotics needed.', 'med'); s.drug = null; s.stopped = true;
          did(s, was ? 'Stopped the antibiotic' : 'Left the antibiotic off', 'Usual once an open wound settles', ran ? 'y' : 'm', ran ? 'Draining the wound was the main treatment, and a short course was enough.' : was && !left(s, was) ? 'It never worked on this strain, so live bacteria were still in the wound.' : 'It had run for less than a day, which is cutting it short.'); later(s, 'stop', 16); } }
      }
    },
    tube: {
      org: 'ecoli', day: 18, hour: 8, last: 'colistin', cult: true,
      power: { ceftriaxone: 1, cipro: 1, mero: 1, cza: 1, pair: .9, gent: .9, colistin: .8 },
      mix: { pair: s => s.org === 'paer' ? .8 : 1 },   // avibactam shields aztreonam from the enzymes that destroy it, so this beats every gene in the game, but it is weaker on Pseudomonas
      // the last-line drugs are only tested once meropenem fails
      panel: s => ['ceftriaxone', 'cipro', 'mero'].concat(left(s, 'mero') ? [] : ['cza', 'pair'], ['gent', 'colistin']).filter(d => d !== 'colistin' || !left(s, 'mero')),
      guesses: s => ['ceftriaxone', 'mero'].concat(s.drug || s.why !== 'start' ? ['cipro'] : []),
      drugs: {
        ceftriaxone: drug('Works on ordinary E. coli. One dose a day.', s => rare(s) ? ['', 'Less common after recent antibiotics'] : ['use', 'Common first choice when resistance is unlikely'], 'Common when resistance is unlikely', 'Narrower than meropenem, so it spares more helpful bacteria.', 'Usual for ordinary E. coli'),
        mero: drug('A very broad drug. Using it too often breeds resistance.', s => rare(s) ? ['use', 'Common when resistance is likely'] : ['', 'Usually kept for resistant strains'], 'Common when resistance is likely', 'Very broad. Most resistant strains still can’t break it.', 'Usual when ceftriaxone fails', 'Works, but it’s usually saved for resistant strains'),
        cipro: drug('Gets into urine and kidneys well, but many strains resist it.', () => ['', 'Less common as a guess, because resistance is widespread'], 'Better once the lab says it works', 'Gets into urine and kidneys well.', 'Usual when ceftriaxone fails and this still works', 'Works too'),
        cza: drug('Avibactam blocks some of the enzymes that destroy meropenem.', () => ['', 'Kept for resistant strains'], 'Kept for resistant strains', null, 'Usual for strains that make KPC'),
        pair: drug('Avibactam protects the aztreonam, and NDM can’t break it.', () => ['', 'Kept for resistant strains'], 'Kept for resistant strains', null, 'Usual for strains that make NDM'),
        gent: drug('Hard on the kidneys.', () => ['', 'Used when safer drugs fail'], 'Used when safer drugs fail', null, 'Used when safer drugs fail', 'Works, but it’s hard on the kidneys'),
        colistin: drug('An old drug that damages kidneys.', () => ['', 'Last resort'], 'Last resort', null, 'Last resort, when nothing better works')
      },
      genes: {
        toxin: { harm: 1.12, say: 'Its toxins damaged the kidneys, so the patient went downhill faster.' },
        capsule: { imm: .95, say: 'Its capsule made it harder for white cells to swallow.' },
        oag: { imm: .95, say: 'Its long O-antigen kept complement from bursting it.' },
        biofilm: { seed: 1.25, say: 'Its biofilm made thicker slime on the tube.' },
        adhesin: { when: s => s.tube !== 'old', say: 'Its pili gripped the bladder wall, so changing the tube cleared fewer of them.' }
      },
      resist: {
        esbl: 'It makes an ESBL, an enzyme that destroys ceftriaxone.',
        kpc: 'It makes KPC, an enzyme that destroys meropenem. Avibactam can block it.',
        ndm: 'It makes NDM, an enzyme that destroys meropenem and that avibactam can’t block.',
        'gyrA+parC': 'Changes in gyrA and parC stop ciprofloxacin gripping its targets.',
        ame: 'It carries an enzyme that disables gentamicin.',
        mcr: 'It carries mcr-1, which hides the target colistin grabs.'
      },
      plain: s => s.org === 'paer' ? 'Ceftriaxone never works on Pseudomonas, whatever genes it carries.' : 'Nothing here would stop the usual drugs.',
      strain: s => cre(s) ? `carbapenem-resistant ${rod(s)}` : has(s, 'esbl') ? `ESBL-making ${rod(s)}` : s.org === 'paer' ? 'Pseudomonas' : 'ordinary E. coli',
      clue: s => cre(s) ? 'They were in intensive care last month and had meropenem, so this could be a very resistant strain.' : rare(s) ? 'They have had two courses of antibiotics this year, which makes a resistant strain more likely.' : 'They have had no antibiotics this year, so a resistant strain is less likely.',
      begin(s) {
        s.tube = 'old'; s.slime = 1; log(s, s.need ? 'A swollen prostate blocks the bladder, so they can’t pass urine without a tube.' : 'Tube put in for an operation. Walking to the bathroom again since last week.');
        log(s, cre(s) ? 'In intensive care last month. Had meropenem.' : rare(s) ? 'Two courses of antibiotics this year.' : 'No antibiotics this year.'); log(s, 'Temp 38.6, pulse 112. Confused. Urine cloudy.', 'bad');
      },
      source: s => s.tube !== 'old' && !blocked(s),
      rates(s, h) {
        // slime on a new tube starts thin and grows back unless a drug that works keeps it down
        if (s.tube === 'new') s.slime = clamp(s.slime + s.slime * (.03 * (1 - s.slime) - (s.beat ? .06 : .05 * works(s, s.drug))) * h, .01, 1);
        return { imm: blocked(s) ? .006 : s.tube === 'old' ? .02 : .03, kill: .045 * (blocked(s) ? .5 : 1), seed: .014 * s.slime * mod(s, 'seed'), harm: 1.5, tox: s.drug === 'colistin' ? .05 : s.drug === 'gent' ? .03 : 0 };
      },
      event(s) {
        if (blocked(s) && !s.full) { s.full = true; s.say = null; s.check = null; log(s, 'Bladder full and can’t empty. In pain.', 'bad'); ask(s, 'blocked'); return true; }
        if (s.spoilt && s.sent !== null && s.t - s.sent >= 26) { s.spoilt = false; s.sent = null; s.delay = 0; s.check = null; log(s, 'Mixed growth from the bag. Sample rejected, please repeat.', 'lab'); s.say = ['bad', 'The lab can’t use that sample', 'Three kinds of bacteria grew, because urine sits warm in the bag. Nobody can tell which one is causing the fever.']; ask(s, 'review'); return true; }
        return false;
      },
      lab: { direct: true, gram: 5, id: 29, ast: 50, about: { ecoli: 'It lives in everyone’s gut and is the most common cause of urine infections.', paer: 'It lives in damp places like sinks, and it sticks well to tubes.' } },
      stain: { pic: 'rod', name: 'Gram-negative rods', usual: 'Pink rods point to gut bacteria or Pseudomonas', why: 'Their wall is thin, so the purple dye washed out and the pink one stayed. Rods in urine are usually E. coli, but Pseudomonas looks much the same.' },
      discs: [['Ceftriaxone', 'ceftriaxone'], ['Ciprofloxacin', 'cipro'], ['Gentamicin', 'gent'], ['Meropenem', 'mero']],
      gauge: (c, s) => `Pulse ${Math.round(c.hr)} → ${Math.round(s.hr)}.`,
      explain(s, k, dn, up) {
        const ok = works(s, s.drug) > 0;
        if (blocked(s)) return 'Urine is trapped in the bladder, and bacteria grow in it.';
        if (k === 'back') return 'The bladder can empty again, so the trapped urine and its bacteria are draining out.';
        if (k === 'tube') return 'The slime on the old tube was feeding the infection, and it’s gone.' + (s.drug ? '' : ' Bacteria are still in the bladder and kidneys.');
        if (s.tube === 'old') return !s.drug ? 'Bacteria in the slime on the tube keep spilling into the urine.' : s.stage >= 5 && !ok ? 'The report said this drug wouldn’t work, and the old tube is still in.' : dn ? 'The drug kills bacteria floating in the urine, but it can’t get into the slime on the old tube.' : 'Whatever the drug kills, the slime on the old tube replaces.';
        if (!s.drug) return 'Bacteria are still in the bladder and kidneys, and no drug is running.';
        if (dn) return s.stage < 5 ? 'Changing the tube explains some of this, so it’s too early to credit the drug.' : ok ? 'The drug is winning now that no old tube is feeding the infection.' : 'The body is doing this, not the drug.';
        return s.stage < 5 ? 'Either it needs more time, or this drug doesn’t work on these bacteria.' : ok ? 'The drug works on this strain, but slowly.' : 'The report said this drug wouldn’t work, and it isn’t.';
      },
      rest: 'Getting over an infection takes time at 74.', waitU: 'Risky with a fever and confusion', waitD: 'Most teams would deal with the tube and start a drug',
      acts: s => (s.tube === 'old' ? ['out', 'swap'] : s.tube === 'new' ? (s.need ? [] : ['out']) : blocked(s) ? ['swap'] : []).concat(s.sent === null && s.why !== 'start' && !(s.need && s.tube === 'out') ? ['sample'] : []),
      actions: {
        out: { t: 'Take the tube out', d: s => s.sent === null ? 'Send urine to the lab at the same time.' : s.tube === 'new' ? 'Nothing is left for slime to grow on.' : 'The slime on it goes too.', u: () => ['use', 'Usual if the patient can manage without it'], go: s => tubeTo(s, 'out') },
        swap: { t: s => s.tube === 'out' ? 'Put in a new tube' : 'Swap it for a new tube', d: s => s.sent === null ? 'Send urine to the lab at the same time.' : s.tube === 'out' ? 'Lets the bladder empty.' : 'The slime on it goes too.', u: () => ['use', 'Usual if they still need one'], go: s => tubeTo(s, 'swap') },
        sample: { t: 'Send urine to the lab', d: () => 'Without it you won’t learn which drugs work.', u: () => ['use', 'Usual before the first dose'], go: s => tubeTo(s, null) }
      }
    },
    lung: {
      org: 'spneumo', day: 1, hour: 14, urgent: true, quiet: true,
      power: { duo: 1, trio: 1, amox: 1, ceftriaxone: 1, vanc: .85, linezolid: .85 },
      // azithromycin alone is weak against pneumonia this bad, so it only half covers for ceftriaxone
      mix: { duo: s => one(s, 'ceftriaxone') || one(s, 'azithro') / 2, trio: s => one(s, 'ceftriaxone') || one(s, 'vanc') || one(s, 'azithro') / 2 },
      panel: () => ['amox', 'ceftriaxone', 'vanc', 'linezolid'],
      guesses: s => ['duo', 'trio'].concat(s.stage >= 2 ? ['amox'] : []),
      drugs: {
        duo: drug('Covers the usual causes of pneumonia, including the ones that don’t grow on a plate.', s => tough(s) ? ['', 'Usual, but teams add vancomycin after recent IV antibiotics'] : ['use', 'Usual first choice for severe pneumonia'], 'Usual first choice for severe pneumonia'),
        trio: drug('Also covers MRSA and very resistant pneumococcus. Harder on the kidneys.', s => tough(s) ? ['use', 'Common after a hospital stay with IV antibiotics'] : ['', 'Usually kept for patients at risk of MRSA'], 'Common after a hospital stay with IV antibiotics'),
        amox: drug('A narrow drug. Kills pneumococcus if it isn’t resistant.', () => ['', 'Too narrow until the lab has a name'], 'Common once the lab says it works', 'The narrowest choice, so it spares the most helpful bacteria.', 'Usual once the lab says it works'),
        ceftriaxone: drug('One dose a day.', () => ['', 'Usually given with azithromycin at first'], 'Usually given with azithromycin at first', 'One dose a day. Broader than amoxicillin.', 'Usual when amoxicillin fails', 'Works, but it’s broader than it needs to be'),
        vanc: drug('Harder on the kidneys.', () => ['', 'Kept for resistant strains'], 'Kept for resistant strains', null, 'Usual when ceftriaxone fails', 'Works, but it’s usually saved for resistant strains'),
        linezolid: drug('Usually kept in reserve.', () => ['', 'Kept for resistant strains'], 'Kept for resistant strains', null, 'Usual when vancomycin fails too', 'Works, but it’s usually kept in reserve')
      },
      genes: {
        capsule: { say: 'Its capsule hid it from white cells.' },
        toxin: { harm: 1.15, soak: 1.3, say: 'Its toxin punched holes in the lung, so they got worse faster.' },
        phase: { when: s => s.t > 60, ab: .75, say: 'It kept changing its surface, so antibodies gripped it less well.' },
        nuclease: { imm: .92, say: 'Its nuclease cut through the DNA nets that white cells throw.' },
        fh: { imm: .92, say: 'It wore a human protein, factor H, that tells complement to leave it alone.' }
      },
      resist: {
        blac: 'It makes an enzyme that breaks amoxicillin.',
        pbp2a: 'It has patchwork wall-building proteins, pieced together from other bacteria’s DNA. Amoxicillin and ceftriaxone can’t grip them.',
        erm: 'It carries erm, which changes the ribosome so azithromycin can’t hold on.',
        vanA: 'It carries vanA, which changes the piece of cell wall that vancomycin grips.',
        cfr: 'It carries cfr, which alters the ribosome so linezolid can’t hold on.'
      },
      plain: () => 'Nothing here would stop the usual drugs, so you can move to a narrower one.',
      strain: s => has(s, 'pbp2a') || has(s, 'vanA') ? 'resistant pneumococcus' : 'ordinary pneumococcus',
      clue: s => tough(s) ? 'They were in hospital on IV antibiotics two months ago, so a resistant strain is more likely.' : 'They have had no antibiotics or hospital stays this year, so a resistant strain is less likely.',
      begin(s) {
        s.b = .88; s.temp = 39.4; s.hr = 128; s.bp = 98; s.hp = 72; s.sep = true; s.pts = [[0, 39.4]]; s.focus = 6;
        log(s, tough(s) ? 'In hospital on IV antibiotics two months ago.' : 'No antibiotics or hospital stays this year.'); log(s, 'Smoker. Never had a pneumonia vaccine.'); log(s, 'Temp 39.4, pulse 128, pressure 98, oxygen 88%. Confused. Sepsis.', 'bad');
      },
      source: s => !sealed(s),
      rates(s, h) {
        // pus collects around a lung that stays heavily infected
        if (s.b > .55 && !s.pus) { s.soak += h * mod(s, 'soak'); if (s.soak > 21 && s.t > 30) s.pus = true; }
        // antibodies that fit the capsule arrive during the third day here, about a week into the illness
        const ab = .062 * clamp((s.t - 60) / 24, 0, 1) * mod(s, 'ab'), shut = sealed(s);
        return { imm: (shut ? .006 : .014) + ab, kill: .054 * (shut ? .35 : 1), harm: 2.3 * (s.oxygen ? 1 : 1.35) * (s.ecmo ? .1 : s.icu ? .3 : 1), hold: .35, bp: (s.t < s.sup ? 6 : 0) + (s.icu ? 14 : 0) };
      },
      event(s) {
        if (s.bp < 90 && !s.icu && !s.full && s.t > 1.5) { s.full = true; s.say = null; s.check = null; log(s, 'Pressure still falling. Septic shock.', 'bad'); ask(s, 'shock'); return true; }
        return false;
      },
      // the first dose goes in within minutes, and the clock that matters is how long it took
      dose(s, was) {
        if (!was) did(s, `First dose after ${mins(s)}`, 'Within an hour of spotting sepsis', s.t <= 1 ? 'y' : s.t <= 3 ? 'm' : 'n', s.t <= 1 ? 'Early treatment is what saves most lives in sepsis.' : 'Every hour of delay gave the bacteria more time.');
        if (s.t > 2) return false; quick(s, .15, () => ['mid', `${nm(s.drug)} ${isAre(s.drug)} going in`, 'You won’t see a difference for a day or so, and no test can confirm it yet.']); return true;
      },
      lab: { gram: 13, id: 29, ast: 48, about: { spneumo: 'Many people carry it in the nose without harm. It is the most common bacterial cause of pneumonia.' } },
      stain: { pic: 'dip', name: 'Gram-positive cocci in pairs', usual: 'Purple pairs with pointed ends suggest pneumococcus', why: 'They kept the purple dye because their wall is thick. Pointed pairs usually mean pneumococcus. The pale halo around them is the capsule.' },
      discs: [['Oxacillin', 'amox', 'It stands in for amoxicillin.'], ['Ceftriaxone', 'ceftriaxone'], ['Erythromycin', 'azithro', 'It stands in for azithromycin.'], ['Vancomycin', 'vanc']],
      gauge: (c, s) => `Oxygen ${c.o2} → ${oxy(s)}%.`,
      explain(s, k, dn, up) {
        const e = s.drug ? left(s, s.drug) : 0, body = s.t > 84;
        if (k === 'chest') return s.drained ? 'The infected fluid was shielding the bacteria, and now it’s draining.' : 'The drain missed most of the fluid, so it is still shielding the bacteria.';
        if (!s.drug) return dn && body ? 'Their own antibodies have arrived, but no drug is helping them.' : 'No antibiotic is running, so the bacteria keep multiplying in the lung.';
        if (dn) return s.stage < 5 ? 'That fits with the drug working, but the lab hasn’t confirmed it.' : e ? 'The drug is winning.' : body ? 'Their own antibodies have arrived, so white cells can finally grip the capsule.' : 'The body is doing this, not the drug.';
        if (s.stage >= 5) return !e ? 'The report said this drug wouldn’t work, and it isn’t.' : sealed(s) || s.t - s.lastDrug > 24 ? 'The report says this drug works, so why isn’t the fever settling? Something may be shielding the bacteria.' : 'The drug works on this strain, but it needs a day or two.';
        return s.t < 36 ? 'Fever often takes two or three days to settle, even on the right drug.' : 'Either this drug doesn’t work on these bacteria, or something is shielding them from it.';
      },
      pause: s => s.t < 12 ? 6 : s.t < 24 ? 10 : 22, rest: 'Lungs take weeks to recover fully.',
      acts: s => [s.stage >= 5 && !best(s) && !s.ecmo && 'hold', !s.oxygen && 'oxygen', s.sent === null && 'culture', !s.icu && (s.why === 'shock' || ((s.full || s.sup) && s.t > 4 && (s.bp < 104 || s.hp < 45))) && 'icu', (!s.placed || (s.t > 20 && s.t - s.filmed >= 12 && !s.drained)) && 'film'].filter(Boolean),
      actions: {
        hold: { t: 'Put them on a heart-lung machine and wait for antibodies', d: () => 'No drug here works. The machine adds oxygen to their blood while their own antibodies build up.', u: () => ['use', 'A last resort, when nothing else is left'], go(s) { s.icu = s.oxygen = s.ecmo = true; s.say = null; mark(s, 'Heart-lung machine', MARK.do); log(s, 'No drug works. Heart-lung machine started.'); did(s, 'Used a heart-lung machine', 'A last resort, when no drug works', 'y', 'It put oxygen into their blood when their lungs couldn’t.'); later(s, 'keep', 14); } },
        oxygen: { t: 'Give oxygen', d: () => 'Takes 3 minutes.', u: () => ['use', 'Usual at once when oxygen is this low'], go(s) { s.oxygen = true; mark(s, 'Oxygen', MARK.do); log(s, 'Oxygen mask on.'); did(s, 'Gave oxygen', 'Usual at once when it is below about 90%', s.t < 1 ? 'y' : 'm', s.t < 1 ? 'Their organs stopped running short.' : 'They ran short for longer than they needed to.'); quick(s, .05, () => ['good', `Oxygen is up to ${oxy(s)}%`, 'It buys time. It doesn’t touch the infection.']); } },
        culture: { t: 'Take blood for the lab', d: s => s.t < 3 ? 'Takes 8 minutes.' : 'Shows what it is and which drugs work.', u: s => ['use', s.drug ? 'Better late than never' : 'Usual just before the first antibiotic'], go(s) { mark(s, 'Blood test', MARK.do); if (!s.drug) did(s, 'Took blood before the antibiotic', 'Usual, if it doesn’t hold up treatment', 'y', 'The bacteria grew at full speed in the bottle.'); send(s, 'Blood'); quick(s, .13, () => ['mid', 'Blood is on its way to the lab', 'The first answer takes about half a day. The drug report takes two.']); } },
        fluid: { t: s => s.sup ? 'Give more fluids' : 'Give fluids into a vein', d: () => 'Takes 10 minutes to start. Lifts the blood pressure for about a day.', u: () => ['use', 'Usual when sepsis lowers the pressure'], go(s) { const again = !!s.sup; s.sup = s.t + 30; mark(s, 'Fluids', MARK.do); log(s, again ? 'More fluids given.' : 'Fluids running fast into a vein.'); did(s, again ? 'Gave more fluids' : 'Gave fluids', 'Usual when sepsis lowers the pressure', 'y', 'It kept blood reaching the organs.'); quick(s, .17, () => ['mid', 'Fluids are running', `Pressure is ${Math.round(s.bp)}. Fluids hold it up for a while. They don’t touch the bacteria.`]); } },
        icu: { t: 'Move to intensive care', d: () => 'Machines help the breathing, and stronger drugs hold up the blood pressure.', u: () => ['use', 'Usual when fluids aren’t enough'], go(s) { s.icu = true; s.oxygen = true; mark(s, 'Intensive care', MARK.do); log(s, 'Moved to intensive care.'); did(s, 'Moved to intensive care', 'Usual when fluids aren’t enough', 'y', 'It held up their breathing and blood pressure.'); quick(s, .5, () => ['mid', 'Intensive care has taken over', 'This holds the body up. The infection still has to be beaten.']); } },
        film: { t: s => s.placed ? 'X-ray the chest again' : 'X-ray the chest', d: s => s.placed ? 'Looks for fluid collecting around the lung.' : s.t < 3 ? 'Takes 20 minutes.' : 'Shows where the infection is.', u: s => s.placed ? (s.temp > 38.2 ? ['use', 'Common when the fever isn’t settling'] : ['', 'Not usually needed if they are improving']) : s.drug ? ['use', 'Usual once treatment has started'] : ['', 'Usual, but not before the first dose if they are septic'], go(s) { if (!s.placed && !s.drug) did(s, 'X-rayed before treating', 'Septic patients usually get the drug first', 'm', 'It cost 20 minutes before the first dose.'); s.say = null; s.view = 'run'; for (let i = 0; i < 7 && s.view === 'run'; i++) step(s, .05); if (s.view === 'run' && !s.beat) s.view = 'xray'; } },
        wait: { t: s => s.sent === null ? 'Wait and watch' : 'Wait for the lab', d: s => s.sent === null ? 'See how they do without treatment.' : 'See what grows before choosing a drug.', u: () => ['rare', 'Sepsis is treated before the lab answers'], go(s) { mark(s, 'Wait', MARK.bad); log(s, 'Decided to wait before treating.'); did(s, 'Waited before treating', 'Sepsis is treated before the lab answers', 'n', 'They got sicker while nothing was treating the infection.'); s.say = null; later(s, 'wait', 6); } }
      },
      rescue(s) { const o = CASES.lung.actions.hold; return { id: 'hold', t: o.t, d: o.d(), u: o.u() }; },
      noDrug(s) { CASES.lung.actions.hold.go(s); }
    },
    blood: {
      org: 'saureus', day: 3, hour: 9, quiet: true, given: true, sites: Object.keys(SITE),
      fit: .06, power: { cefazolin: 1, vanc: .8, dapto: .8, ceftobiprole: .78, linezolid: .65 },
      panel: () => ['cefazolin', 'vanc', 'dapto', 'ceftobiprole', 'linezolid'],
      guesses: s => ['vanc', 'dapto', 'cefazolin'],
      drugs: {
        cefazolin: drug('A narrow drug aimed at ordinary staph.', () => ['', 'Usual once the lab rules out MRSA'], 'Usual once the lab rules out MRSA', 'Narrow, and easier on the kidneys.', 'Usual for ordinary staph'),
        vanc: drug('Also covers MRSA. Harder on the kidneys.', () => ['use', 'Usual for staph in the blood until MRSA is ruled out'], 'Usual for staph in the blood until MRSA is ruled out', 'Covers most MRSA.', 'Usual for MRSA', 'Works, but does worse than cefazolin on ordinary staph'),
        dapto: drug('Also covers MRSA. Kills staph fast.', () => ['use', 'Usual for staph in the blood until MRSA is ruled out'], 'Usual for staph in the blood until MRSA is ruled out', 'Works on MRSA, even when vancomycin fails.', 'Usual for MRSA', 'Works, but does worse than cefazolin on ordinary staph'),
        linezolid: drug('Stops staph growing, but doesn’t kill it.', () => ['', 'Kept for when vancomycin can’t be used'], 'Kept for when vancomycin can’t be used', null, 'Usual when vancomycin can’t be used', 'Usually kept in reserve'),
        ceftobiprole: drug('A cousin of cefazolin that still works on MRSA.', null, 'Used for MRSA', 'A newer drug. It did as well as daptomycin in a large trial.', 'Usual for MRSA', 'Works, but it’s usually saved for MRSA')
      },
      genes: {
        toxin: { harm: 1.2, say: 'Its toxins killed white cells, so the patient went downhill faster.' },
        capsule: { imm: .88, say: 'Its capsule made it harder for white cells to swallow.' },
        adhesin: { nest: 1.15, say: 'It made extra hooks for gripping damaged tissue, which helped it settle in a second site.' },
        coag: { nest: 1.1, say: 'It wrapped itself in clots made from the patient’s own blood.' },
        biofilm: { drug: .85, say: 'Its biofilm kept some of the drug out.' }
      },
      begin(s) {
        if (!SITE[s.need]) s.need = 'spine';
        const others = K(s).sites.filter(k => k !== s.need); s.old = others[Math.random() < .5 ? 0 : 1];   // an old, harmless complaint somewhere else
        s.b = .62; s.hp = 76; s.temp = 38.9; s.hr = 116; s.bp = 118; s.pts = [[0, 38.9]]; s.line = true; s.nest = 1; s.drug = s.first = 'cefazolin'; s.sent = -8; s.what = 'Blood'; s.lastDrug = -48;
        log(s, `Moved here from a small hospital. ${has(s, 'pbp2a') || has(s, 'vanA') ? 'In hospital twice this year.' : 'First illness in years.'}`); if (has(s, 'vanA')) log(s, 'Had vancomycin last month.'); log(s, 'Cefazolin for two days. No blood test before it.', 'med'); log(s, 'Blood sent to the lab overnight.'); log(s, 'Temp 38.9, pulse 116. Shivering.', 'bad');
        did(s, 'Arrived on cefazolin', 'Blood is usually tested before the first dose', left(s, 'cefazolin') ? 'm' : 'n', left(s, 'cefazolin') ? 'It does work on this strain, but it couldn’t reach where the bacteria were coming from.' : 'This strain resists it, so two days were lost.');
      },
      source: s => !s.line,
      rates(s, h) {
        if (!s.fixed) s.nest = Math.min(2.2, s.nest + .005 * h);   // the hiding place grows until somebody clears it
        return { imm: s.line ? .02 : .026, kill: .05, seed: (s.line ? .009 : 0) + (s.fixed ? 0 : .017 * s.nest * mod(s, 'nest')), harm: .9, hold: .6 };
      },
      event(s) {
        if (s.scanAt && s.t >= s.scanAt && !s.beat) { s.scanAt = 0; s.say = null; s.view = 'scan'; return true; }
        if (s.drawn === null || s.t < s.bloodAt + 20) return false;
        const bad = s.drawn; s.drawn = null; s.blood = bad; log(s, `Blood test: ${bad ? 'staph is still growing' : 'nothing is growing'}.`, bad ? 'bad' : 'lab');
        const free = left(s, s.drug);
        s.say = bad ? ['bad', 'The blood is still infected', s.line ? 'The line is still in, so bacteria can keep pouring in from it.' : s.fixed ? (free ? 'The sources are gone and the treatment works, so give it another day or two and test again.' : 'The sources are gone, but this drug isn’t killing what is left.') : s.found ? `It keeps leaking out of the hiding place you found ${hides(s).at}.` : s.stage >= 5 && free ? `The line is out and the drug works, so bacteria must be coming from somewhere else.` : 'Either the drug doesn’t work, or bacteria are coming from somewhere else.'] : ['good', 'The blood is clear', 'Nothing grew. That is the sign teams wait for before counting down the treatment.'];
        s.check = null; if (s.beat) return false; ask(s, 'blood'); return true;
      },
      lab: { gram: 13, id: 27, ast: 44, about: { saureus: 'In the blood it is dangerous, because it settles in heart valves, bones and joints. That happens in about a third of patients.' } },
      discs: [['Cefoxitin', 'cefazolin', 'It stands in for cefazolin.'], ['Penicillin', null], ['Linezolid', 'linezolid'], ['Ceftobiprole', 'ceftobiprole', 'It still works on MRSA.']],
      gauge: (c, s) => `Pulse ${Math.round(c.hr)} → ${Math.round(s.hr)}.`,
      explain(s, k, dn) {
        const e = left(s, s.drug), hid = !s.fixed, does = 'The drug works';
        if (k === 'line') return 'The line was feeding bacteria straight into the blood. That has stopped.';
        if (k === 'fix') return 'The bacteria have lost their hiding place.';
        if (dn) return hid ? 'Better isn’t the same as cured. Only another blood test shows whether the blood is clear.' : e ? 'The drug is winning.' : 'Clearing the source did this, not the drug.';
        if (s.stage < 5) return 'Either this drug doesn’t work on these bacteria, or something is feeding them into the blood.';
        return !e ? 'The report said this drug wouldn’t work, and it isn’t.' : s.line ? does + ', but the line is still feeding bacteria into the blood.' : hid ? (s.found ? 'You know where they are hiding. Treatment can’t clear them from there by itself.' : does + ' and the line is out, so something else is feeding the infection. Where?') : 'Everything is in place. It needs a day or two.';
      },
      pause: s => s.t < 24 ? 10 : 20, rest: 'A blood infection takes weeks to get over.',
      acts: s => [s.found && !s.fixed && 'fix', s.line && 'out', !s.echo && !s.scanAt && 'echo', !s.found && !s.scanAt && 'search', s.drawn === null && (s.blood !== false || s.temp > 38) && s.t - s.bloodAt >= 20 && 'draw'].filter(Boolean),
      actions: {
        out: { t: 'Take out the drip line', d: () => 'It has been in a big vein near the heart for 12 days.', u: () => ['use', 'Usual as soon as blood grows staph'], go(s) { s.line = false; s.b *= .85; s.say = null; mark(s, 'Line out', MARK.do); log(s, 'Drip line taken out.'); did(s, 'Took out the drip line', 'Usual as soon as blood grows staph', s.t < 30 ? 'y' : 'm', s.t < 30 ? 'Staph coats plastic in slime, and drugs can’t clear it from there.' : 'It fed bacteria into the blood for longer than it needed to.'); later(s, 'line', 7); } },
        echo: { t: 'Scan the heart', d: () => 'An ultrasound shows bacteria growing on a valve. Takes 3 hours.', u: () => ['use', ECHO], go(s) { scan(s, 'heart'); } },
        search: { t: 'Look for a second site', d: () => 'Examine them head to toe, then scan anything suspicious.', u: s => ['use', s.t < 20 ? 'Usual from the first day' : 'Usual when the blood stays infected'], go(s) { s.say = null; s.view = 'body'; } },
        draw: { t: 'Test the blood again', d: () => 'Shows whether bacteria are still in it. Takes most of a day.', u: () => ['use', 'Usual every day or two until it’s clear'], go(s) { s.drawn = s.line || !s.fixed || s.b > .15; s.bloodAt = s.t; mark(s, 'Blood test', MARK.do); log(s, 'New blood test sent.'); if (!s.felt.drew) { s.felt.drew = 1; did(s, 'Tested the blood again', 'Usual every day or two until it’s clear', 'y', 'A fever can fade while the blood is still infected, so this is how you know.'); } quick(s, .2, () => ['mid', 'A new blood sample is on its way', 'The answer takes most of a day.']); } },
        fix: { t: s => hides(s).fix, d: s => hides(s).how, u: s => ['use', hides(s).use || 'Usual once a second site is found'], go(s) { const S = hides(s); s.fixed = true; s.nest = 0; s.b *= .7; s.hp = Math.max(1, s.hp - S.cost); s.say = null; mark(s, 'Operation', MARK.do); log(s, `${S.fix.replace(/^(\w+)/, x => ({ Operate: 'Operated', Drain: 'Drained', Wash: 'Washed' })[x])}.`); did(s, `Cleared the ${S.name}`, S.use || 'Usual once a second site is found', 'y', S.reason ? `${S.reason} Many patients with an infected valve never need surgery.` : 'Drugs barely reach bacteria packed together like that, so they had to come out.'); later(s, 'fix', 10); } }
      },
      close(s) { if (!s.echo) did(s, 'Never scanned the heart', ECHO, 'n', 'Staph likes to settle on heart valves, and nobody looked.'); }
    }
  };
  for (const k of ['resist', 'plain', 'strain', 'clue', 'stain']) CASES.blood[k] = CASES.wound[k];   // the same species, so the same lab work
  const blocked = s => s.need && s.tube === 'out' && s.t - s.moved >= 8;
  const rare = s => ['esbl', 'kpc', 'ndm'].some(id => has(s, id)) || s.org === 'paer';   // a history that points to resistance
  const tough = s => ['pbp2a', 'vanA', 'cfr'].some(id => has(s, id));   // the same, for pneumonia
  function tubeTo(s, to) { s.next = to; if (s.sent !== null) urine(s, null); else if (s.tube === 'out') urine(s, 'new'); else { s.say = null; s.view = 'urine'; } }
  // the places urine can come from right now
  // a patient who can't pass urine can't fill a cup, so taking their tube out leaves only the bag and the old tube
  const spots = s => s.tube === 'new' ? ['bag', 'new'] : ['bag', 'old'].concat(s.next === 'swap' || (s.next === 'out' && !s.need) ? ['new'] : []);
  const cleanest = s => spots(s).pop();   // where a nurse would take it

  G.RogueHospital = { CASES, newCase, step, options, choose, cut, urine, spots, cleanest, rod, blocked, xray, dry, film, sealed, SITE, hides, nested, feel, leave, scan, spotIt, clear, oxy, mins, isAre, stain, discs, verdict, settle, works, left, working, best, strain, clue, helpers, when, nm, low };
})(typeof window !== 'undefined' ? window : globalThis);
