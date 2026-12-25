// Rogue Flora — the hospital side, rules only. No DOM, so test/rules.js can play it in Node.
// Time is in hours. The strain is a list of the game's own genes, and biology.js decides which
// drugs still work on it. What every case shares comes first, then CASES holds what differs.
(function (G) {
  'use strict';
  const B = G.RogueBio, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MARK = { drug: '#c98bff', do: '#6bb8ff', bad: '#ff7088' };
  const PAIR = { name: 'Aztreonam with ceftazidime–avibactam', short: 'Drug pair' }, SHORT = { cza: 'Caz–avi' };
  const K = s => CASES[s.c], has = (s, id) => s.traits.includes(id);
  // genes that are not about drugs still change the case
  const mod = (s, k) => Object.keys(K(s).genes).reduce((a, id) => has(s, id) && K(s).genes[id][k] ? a * K(s).genes[id][k] : a, 1);
  // how much of a drug's effect is left on this strain, 0 to 1. Avibactam shields aztreonam from the
  // enzymes that destroy it, so the pair beats every gene in the game, but it is weaker on Pseudomonas
  const left = (s, d) => d === 'pair' ? (s.org === 'paer' ? .8 : 1) : B.efficacy({ org: s.org, traits: s.traits }, d).e;
  const works = (s, d) => d ? K(s).power[d] * left(s, d) : 0;
  // drugs worth using, best first: fully working ones if there are any, and the last resort only if alone
  function working(s) {
    const l = K(s).panel(s).filter(d => left(s, d) > 0), full = l.filter(d => left(s, d) === 1);
    if (!full.length) return l.sort((a, b) => works(s, b) - works(s, a));
    return full.length > 1 ? full.filter(d => d !== K(s).last) : full;
  }
  const best = s => working(s)[0] || null;
  const nm = d => d === 'pair' ? PAIR.name : B.DRUGS[d].name, low = d => nm(d).toLowerCase();
  const strain = s => K(s).strain(s), clue = s => K(s).clue(s), helpers = s => Object.keys(K(s).genes).filter(g => has(s, g) && (!K(s).genes[g].drug || s.drug) && (!K(s).genes[g].when || K(s).genes[g].when(s))).map(g => K(s).genes[g].say);

  // c is the case, traits the strain's genes. The tube case also takes the species and whether the patient still needs the tube
  function newCase(c, traits, org, need) {
    org = org || CASES[c].org; const start = B.ORGS[org].start;
    const s = { v: 2, c, org, traits: start.concat((traits || []).filter(id => !start.includes(id))), t: 0, b: .55, temp: 38.6, hr: 112, bp: 126, red: 6, hp: 78,
      drained: false, cleaned: -99, tube: null, slime: 0, need: !!need, moved: 0, full: false, spoilt: false, next: null,
      drug: null, first: null, helped: null, helpedFor: 0, sent: null, delay: 0, stage: 0, sup: 0, sep: false, beat: false, pts: [[0, 38.6]], marks: [], log: [], did: [],
      view: 'decide', why: 'start', say: null, check: null, wrong: 0, focus: 12, read: {}, lastD: null, over: null };
    CASES[c].begin(s); return s;
  }
  const when = s => { const h = 8 + s.t; return `Day ${K(s).day + Math.floor(h / 24)}, ${String(Math.floor(h % 24)).padStart(2, '0')}:00`; };
  const log = (s, x, c) => s.log.unshift([when(s), x, c || '']);
  const did = (s, what, usual, mark, res) => s.did.push([when(s), what, usual, mark, res]);
  const mark = (s, l, c) => s.marks.push([s.t, l, c]);
  const ask = (s, w) => { s.view = 'decide'; s.why = w; };
  const later = (s, k, h) => { s.check = { k, at: s.t + h, temp: s.temp, red: s.red, hr: s.hr }; s.view = 'run'; };

  // ---- the patient: one infection, a frail immune system, a drug that may or may not work
  function step(s, h) {
    s.t += h; const r = K(s).rates(s, h); if (works(s, s.drug) > 0) { if (s.helped !== s.drug) s.helpedFor = 0; s.helped = s.drug; s.helpedFor += h; }
    s.b = Math.max(.02, s.b + (s.b * (s.beat ? -.03 : .045 * (1 - s.b / 2) - r.imm * mod(s, 'imm') - r.kill * works(s, s.drug) * mod(s, 'drug')) + (s.beat ? 0 : r.seed || 0)) * h);
    const f = Math.pow(s.b, .8), to = (k, v, lag) => { s[k] += (v - s[k]) * Math.min(1, h / lag); };
    to('temp', 36.8 + 2.9 * f, 6); to('hr', 76 + 58 * f, 6); to('bp', 128 - Math.max(0, s.b - .5) * 78, 5); to('red', s.b * 10.9, 14);
    s.hp = clamp(s.hp + ((s.b < .13 ? .7 : s.b < .3 ? -.12 : -1.6 * (r.harm || 1) * (s.b - .3) * mod(s, 'harm') + (s.t < s.sup ? .75 : 0)) - (r.tox || 0)) * h, 0, 100);
    if (s.t - s.pts[s.pts.length - 1][0] >= 2) s.pts.push([s.t, s.temp]);
    events(s);
  }
  // what stops the clock
  function events(s) {
    const L = K(s).lab;
    if (s.hp <= 0) return end(s, 'dead');
    if (s.b > .92 && !s.sep) { s.sep = true; s.say = null; log(s, 'Blood pressure falling, confused. Sepsis.', 'bad'); return ask(s, 'sepsis'); }
    if (K(s).event && K(s).event(s)) return;
    if (s.sent !== null) {
      const a = s.t - s.sent - s.delay;
      if (s.stage === 0 && a >= L.gram) { s.stage = 1; s.view = 'scope'; return log(s, 'Gram stain is ready to read.', 'lab'); }
      if (s.stage === 2 && a >= L.id) { s.stage = 3; const o = B.ORGS[s.org].name.replace(/ \(.*/, ''); log(s, `Organism identified: ${o}.`, 'lab'); s.say = ['mid', `The lab has a name: ${o}`, L.about[s.org] + ' The next test shows which drugs still work.']; }
      if (s.stage === 3 && a >= L.ast) { s.stage = 4; s.view = 'plate'; return log(s, 'Susceptibility report is ready to read.', 'lab'); }
    }
    if (s.check && s.t >= s.check.at) return look(s);
    if (!s.beat && s.b < .07 && s.temp < 37.4 && s.stage >= (s.sent === null ? 0 : 5)) {   // the body finishes the last few by itself
      s.beat = true; s.check = null; log(s, 'Infection gone.'); s.say = ['good', 'The infection is beaten', `They are too weak to go home yet. ${K(s).rest}`];
    }
    if (s.beat && s.hp >= 80) end(s, 'well');
  }
  function end(s, how) { s.over = how; s.view = 'end'; log(s, how === 'well' ? 'Fever gone. Going home.' : 'The patient died.', how === 'well' ? '' : 'bad'); }

  // first feedback: how the patient responds, a few hours after a choice
  function look(s) {
    const c = s.check, d = s.temp - c.temp, up = d > .15, dn = d < -.15; s.check = null;
    const w = c.k === 'sup' ? 'Fluids hold the blood pressure up. They don’t touch the bacteria.' : K(s).explain(s, c.k, dn, up);
    s.say = [dn ? 'good' : up ? 'bad' : 'mid', dn ? 'Better' : up ? 'Worse' : 'No real change', `Temperature ${c.temp.toFixed(1)} → ${s.temp.toFixed(1)} °C. ${K(s).gauge(c, s)} ${w}`];
    log(s, `Reviewed: ${dn ? 'better' : up ? 'worse' : 'no change'}. Temp ${s.temp.toFixed(1)}, pulse ${Math.round(s.hr)}.`, up ? 'bad' : '');
    if (!K(s).source(s) || !s.drug || s.sent === null || c.k === 'keep' || c.k === 'clean' || s.stage >= 5) { ask(s, 'review'); if (options(s).length === 1) later(s, 'keep', 13); }   // nothing to decide yet: look again soon
  }

  // ---- decisions every case shares. Each has: title, what it does, when teams usually pick it, and its effect
  const known = (s, d) => s.stage >= 5 ? (d === best(s) ? ['use', 'Best choice on the lab report'] : ['', left(s, d) < 1 ? 'The lab report says it partly works' : 'The lab report says it works']) : null;
  const SHARED = {
    fluid: { t: 'Fluids and closer monitoring', d: () => 'Buys about two days. It doesn’t treat the infection.', u: () => ['use', 'Always part of treating sepsis'], go(s) { s.sup = s.t + 48; mark(s, 'Fluids', MARK.do); log(s, 'Fluids started. Moved to a monitored bed.'); did(s, 'Fluids and close monitoring', 'Always part of treating sepsis', 'y', 'It bought time to fix the cause.'); later(s, 'sup', 5); } },
    keep: { t: 'Keep going as you are', d: s => s.drug ? `Stay on ${low(s.drug)} and look again later.` : 'No antibiotic. Look again later.', u: () => ['', 'Fair if the patient is improving'], go(s) { s.say = null; later(s, 'keep', 30); } },
    wait: { t: 'Wait a day', d: () => 'See if it settles by itself.', u: s => ['rare', K(s).waitU], go(s) { mark(s, 'Wait', MARK.bad); log(s, 'Decided to wait and watch.'); did(s, 'Waited a day', K(s).waitD, 'n', 'The infection grew while you waited.'); s.say = null; later(s, 'wait', 22); } }
  };
  function swap(s, d, tail) { log(s, `${s.drug ? `Changed ${low(s.drug)} to` : 'Started'} ${low(d)}${tail}`, 'med'); s.drug = d; mark(s, d === 'pair' ? PAIR.short : SHORT[d] || nm(d), MARK.drug); }
  function give(s, d) {
    const was = s.drug, e = left(s, d); s.first = s.first || d; swap(s, d, ', first dose given.');
    did(s, `${was ? 'Changed to' : 'Started'} ${low(d)}`, K(s).drugs[d].when, e === 1 ? 'y' : e ? 'm' : 'n', s.stage >= 5 ? (e < 1 ? 'The lab report says it partly works.' : 'The lab report says it works.') : e === 1 ? 'It does work on this strain.' : e ? 'It only partly works on this strain.' : 'This strain resists it.');
    s.say = null; later(s, 'drug', K(s).source(s) ? 16 : 9);
  }
  // the choices open right now
  function options(s) {
    const a = K(s).acts(s), P = K(s).power, O = Object.assign({}, SHARED, K(s).actions);
    if (s.sep && s.t >= s.sup && (s.why === 'sepsis' || s.bp < 115)) a.unshift('fluid');
    for (const d of s.stage >= 5 ? working(s) : K(s).guesses(s)) if (d !== s.drug) a.push(d);
    a.push(K(s).source(s) || s.drug ? 'keep' : 'wait');
    return a.map(id => { const o = P[id] ? { t: `${s.drug ? 'Change to' : 'Start'} ${low(id)}`, d: () => K(s).drugs[id].d, u: () => known(s, id) || K(s).drugs[id].u(s) } : O[id]; return { id, t: typeof o.t === 'function' ? o.t(s) : o.t, d: o.d(s), u: o.u(s) }; });
  }
  function choose(s, id) { if (s.view !== 'decide' || !options(s).some(o => o.id === id)) return; if (K(s).power[id]) give(s, id); else (K(s).actions[id] || SHARED[id]).go(s); }
  // a sample goes to the lab. A drug that works and went in first slows the bacteria down there too
  function send(s, what) {
    const slow = !!s.drug, hit = works(s, s.drug) > 0; s.sent = s.t; s.delay = slow && hit ? 12 : 0;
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
    const g = s.first, e = g ? left(s, g) : 0, top = best(s), D = K(s).drugs, r = K(s).resist, why = Object.keys(r).filter(id => id.split('+').every(x => has(s, x))).map(id => r[id]);
    const a = K(s).panel(s).filter(d => d !== K(s).last || top === d).map(d => ({ id: d, t: `${s.drug === d ? 'Stay on' : s.drug ? 'Change to' : 'Start'} ${low(d)}`, d: D[d].v, u: !left(s, d) ? ['rare', 'The report shows it won’t work'] : d === top ? ['use', D[d].top] : ['', left(s, d) < 1 ? 'Only partly works' : D[d].alt || 'Works too'] }));
    a.sort((x, y) => (left(s, y.id) > 0) - (left(s, x.id) > 0));   // drugs that work first
    if (!top) a.unshift(K(s).rescue(s));
    return { cls: !g || (e && e < 1) ? 'mid' : e ? 'good' : 'bad', head: !g ? 'Now you know what it is' : e === 1 ? `Your first guess was right: ${low(g)} works` : e ? `Your first guess only partly works: ${low(g)}` : `Your first drug never worked: ${low(g)}`, text: [`This is ${strain(s)}.`].concat(why.length ? why : [K(s).plain(s)]), opts: a };
  }
  function settle(s, d) {
    if (s.view !== 'verdict') return; s.stage = 5; s.say = null;
    if (!K(s).power[d]) return K(s).noDrug(s);
    const e = left(s, d), top = best(s), same = s.drug === d;
    did(s, `${same ? 'Stayed on' : 'Chose'} ${low(d)} after the lab report`, top ? `${nm(top)} is the best choice for this strain` : 'No drug here works on this strain', d === top ? 'y' : e ? 'm' : 'n', d === top ? (d === K(s).last ? 'The last resort, and the best that was left.' : e < 1 ? 'Nothing on the report works fully, and this does the most.' : 'The narrowest drug that does the job.') : e === 1 ? 'It works, though another drug fits better.' : e ? 'It only partly works.' : 'The report showed it couldn’t work.');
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
    if (s.sent === null) send(s, 'Pus'); s.say = null; later(s, 'drain', s.drained ? 6 : 4);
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
  const drug = (d, u, when, v, top, alt) => ({ d, u, when, v: v || d, top, alt });
  const rod = s => s.org === 'paer' ? 'Pseudomonas' : 'E. coli', cre = s => has(s, 'kpc') || has(s, 'ndm');

  const CASES = {
    wound: {
      org: 'saureus', day: 4, last: 'cipro',
      power: { cefazolin: 1, vanc: .75, linezolid: .7, cipro: .6 },   // how hard each drug hits when nothing resists it
      panel: () => ['cefazolin', 'vanc', 'linezolid', 'cipro'],
      guesses: s => ['cefazolin', 'vanc'].concat(s.drug || s.why === 'gram' || s.stage >= 2 ? ['linezolid'] : []),
      drugs: {
        cefazolin: drug('A narrow drug aimed at ordinary staph.', s => ['use', s.why === 'start' ? 'Often added when the fever is above 38.5 °C' : 'Common when MRSA is unlikely'], 'Common when MRSA is unlikely', 'Narrow, and easier on the kidneys.', 'Usual for ordinary staph'),
        vanc: drug('Also covers MRSA. Harder on the kidneys.', () => ['use', 'Common when MRSA is likely'], 'Common when MRSA is likely', 'Covers ordinary staph and most MRSA.', 'Usual for MRSA', 'Works, but does worse than cefazolin on ordinary staph'),
        linezolid: drug('Also covers MRSA. Usually kept in reserve.', () => ['', 'Less common as a first choice'], 'Usually kept in reserve', 'Covers most resistant staph.', 'Usual when vancomycin can’t be used', 'Usually kept in reserve'),
        cipro: drug('Staph often becomes resistant to it during treatment.', () => ['', 'Rarely used for staph if anything else works'], 'Usually kept in reserve', null, 'Rarely used, but nothing better works')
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
      begin(s) { log(s, has(s, 'pbp2a') || has(s, 'vanA') ? 'In hospital twice this year.' : 'First hospital stay in years.'); if (has(s, 'vanA')) log(s, 'Had vancomycin last month.'); log(s, 'Temp 38.6, pulse 112. Wound red and leaking pus.', 'bad'); },
      source: s => s.drained,
      rates: s => ({ imm: s.drained ? .034 : .012, kill: .035 * (s.drained ? 1 : .35) }),
      lab: { gram: 13, id: 55, ast: 74, about: { saureus: 'It lives in the nose of about a third of people.' } },
      stain: { pic: 'clu', name: 'Gram-positive cocci in clusters', usual: 'Purple balls in clusters point to staph', why: 'They kept the purple dye because their wall is thick. Round and bunched like grapes means staph, most likely.' },
      discs: [['Cefoxitin', 'cefazolin', 'It stands in for cefazolin.'], ['Penicillin', null], ['Linezolid', 'linezolid'], ['Ciprofloxacin', 'cipro']],
      gauge: (c, s) => `Redness ${Math.round(c.red)} → ${Math.round(s.red)} cm.`,
      explain(s, k, dn, up) {
        if (k === 'drain') return s.drained ? 'Letting the pus out removed most of the bacteria in one go.' : 'The drain missed the middle of the pocket, so much of the pus is still there.';
        if (k === 'clean') return 'Cleaning the wound again took out bacteria that nothing else was reaching.';
        if (k === 'wait') return 'The pocket is still full, and nothing you have done can reach it.';
        if (k === 'keep' && s.drained) return dn ? 'It’s heading the right way.' : up ? (s.drug ? 'Something isn’t working. The drug may be wrong for these bacteria, or some pus is left.' : 'There is still infected tissue in the wound, and no drug is running.') : 'It has stalled. Bacteria are still in there.';
        return !s.drained ? 'The drug is running, but pus has no blood supply, so little of it gets in.' : dn ? (s.stage >= 5 ? (works(s, s.drug) ? 'The drug and the open wound are winning.' : 'Opening the wound is doing this, not the drug.') : 'Draining explains some of this, so it’s too early to credit the drug.') : s.stage < 5 ? 'Either it needs more time, or this drug doesn’t work on these bacteria.' : works(s, s.drug) ? 'The drug works on this strain, but slowly.' : 'The plate said this drug wouldn’t work, and it isn’t.';
      },
      rest: 'Getting over surgery and sepsis takes time.', waitU: 'Risky with pus and a fever', waitD: 'Most teams would open a wound with pus',
      acts: s => !s.drained ? ['drain'] : s.b > .07 && s.t - s.cleaned >= 24 && s.why !== 'gram' ? ['clean'] : [],
      actions: {
        drain: { t: 'Open and drain it', d: s => s.sent === null ? 'Send the pus to the lab at the same time.' : 'Go back in for the pus that was missed.', u: () => ['use', 'Usual first step when there is pus'], go(s) { s.say = null; s.view = 'drain'; } },
        clean: { t: 'Clean the wound again in theatre', d: () => 'Cuts away infected tissue. Hard on a frail patient.', u: () => ['use', 'Common when a drained wound stalls'], go: clean }
      },
      rescue: s => ({ id: 'clean', t: CASES.wound.actions[s.drained ? 'clean' : 'drain'].t, d: 'No drug here works, so take the bacteria out by hand.', u: ['use', 'What surgeons do when drugs run out'] }),
      noDrug: s => { if (s.drained) clean(s); else s.view = 'drain'; }
    },
    tube: {
      org: 'ecoli', day: 18, last: 'colistin',
      power: { ceftriaxone: 1, cipro: 1, mero: 1, cza: 1, pair: .9, gent: .9, colistin: .8 },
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
      lab: { gram: 5, id: 29, ast: 50, about: { ecoli: 'It lives in everyone’s gut and is the most common cause of urine infections.', paer: 'It lives in damp places like sinks, and it sticks well to tubes.' } },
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
    }
  };
  const blocked = s => s.need && s.tube === 'out' && s.t - s.moved >= 8;
  const rare = s => ['esbl', 'kpc', 'ndm'].some(id => has(s, id)) || s.org === 'paer';   // a history that points to resistance
  function tubeTo(s, to) { s.next = to; if (s.sent !== null) urine(s, null); else if (s.tube === 'out') urine(s, 'new'); else { s.say = null; s.view = 'urine'; } }
  // the places urine can come from right now
  // a patient who can't pass urine can't fill a cup, so taking their tube out leaves only the bag and the old tube
  const spots = s => s.tube === 'new' ? ['bag', 'new'] : ['bag', 'old'].concat(s.next === 'swap' || (s.next === 'out' && !s.need) ? ['new'] : []);
  const cleanest = s => spots(s).pop();   // where a nurse would take it

  G.RogueHospital = { CASES, newCase, step, options, choose, cut, urine, spots, cleanest, rod, blocked, stain, discs, verdict, settle, works, left, working, best, strain, clue, helpers, when, nm, low };
})(typeof window !== 'undefined' ? window : globalThis);
