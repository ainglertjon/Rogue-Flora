// Rogue Flora — the hospital side, rules only. No DOM, so test/rules.js can play it in Node.
// Case 1: an infected wound. Time is in hours. The strain is a list of the game's own genes, and
// biology.js decides which drugs still work on it.
(function (G) {
  'use strict';
  const B = G.RogueBio, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // how hard each drug hits staph when nothing resists it
  const POWER = { cefazolin: 1, vanc: .75, linezolid: .7, cipro: .6 };
  const MARK = { drug: '#c98bff', do: '#6bb8ff', bad: '#ff7088' };
  // genes that are not about drugs still change the case
  const GENES = {
    toxin: { harm: 1.25, say: 'Its toxins killed white cells, so the patient went downhill faster.' },
    capsule: { imm: .8, say: 'Its capsule made it harder for white cells to swallow.' },
    biofilm: { drug: .8, say: 'Its biofilm kept some of the drug out.' }
  };
  const RESIST = {
    pbp2a: 'It carries mecA, a gene for a spare wall-building protein that cefazolin can’t block.',
    vanA: 'It carries vanA, which changes the piece of cell wall that vancomycin grips.',
    cfr: 'It carries cfr, which alters the ribosome so linezolid can’t hold on.'
  };
  const has = (s, id) => s.traits.includes(id);
  const mod = (s, k) => Object.keys(GENES).reduce((a, id) => has(s, id) && GENES[id][k] ? a * GENES[id][k] : a, 1);
  const works = (s, d) => d ? POWER[d] * B.efficacy({ org: 'saureus', traits: s.traits }, d).e : 0;
  // drugs worth using, best first. Ciprofloxacin is only worth it when nothing else is left
  const working = s => { const l = Object.keys(POWER).filter(d => works(s, d) > 0); return l.length > 1 ? l.filter(d => d !== 'cipro') : l; };
  const best = s => working(s)[0] || null;
  const nm = d => B.DRUGS[d].name, low = d => nm(d).toLowerCase();
  const strain = s => has(s, 'vanA') ? (has(s, 'pbp2a') ? 'VRSA' : 'vancomycin-resistant staph') : has(s, 'pbp2a') ? 'MRSA' : 'ordinary staph';
  const genes = s => Object.keys(RESIST).filter(id => has(s, id)).map(id => RESIST[id]);
  const clue = s => has(s, 'vanA') ? 'They have been in hospital twice this year and were given vancomycin last month, so this could be a resistant strain.' : has(s, 'pbp2a') ? 'They have been in hospital twice this year, which makes MRSA more likely.' : 'This is their first hospital stay in years, so MRSA is less likely.';

  function newCase(traits) {
    const s = { v: 1, traits: B.ORGS.saureus.start.concat((traits || []).filter(id => !B.ORGS.saureus.start.includes(id))), t: 0, b: .55, temp: 38.6, hr: 112, bp: 126, red: 6, hp: 78,
      drained: false, drug: null, first: null, sent: null, delay: 0, stage: 0, sup: 0, cleaned: -99, sep: false, beat: false, pts: [[0, 38.6]], marks: [], log: [], did: [],
      view: 'decide', why: 'start', say: null, check: null, wrong: 0, focus: 12, read: {}, lastD: null, over: null };
    log(s, has(s, 'pbp2a') || has(s, 'vanA') ? 'In hospital twice this year.' : 'First hospital stay in years.'); if (has(s, 'vanA')) log(s, 'Had vancomycin last month.');
    log(s, 'Temp 38.6, pulse 112. Wound red and leaking pus.', 'bad'); return s;
  }
  const when = t => { const h = 8 + t; return `Day ${4 + Math.floor(h / 24)}, ${String(Math.floor(h % 24)).padStart(2, '0')}:00`; };
  const log = (s, x, c) => s.log.unshift([when(s.t), x, c || '']);
  const did = (s, what, usual, mark, res) => s.did.push([when(s.t), what, usual, mark, res]);
  const mark = (s, l, c) => s.marks.push([s.t, l, c]);
  const ask = (s, w) => { s.view = 'decide'; s.why = w; };
  const later = (s, k, h) => { s.check = { k, at: s.t + h, temp: s.temp, red: s.red }; s.view = 'run'; };

  // ---- the patient: one infected pocket, a frail immune system, a drug that may or may not work
  function step(s, h) {
    s.t += h;
    const imm = (s.drained ? .034 : .012) * mod(s, 'imm'), kill = .035 * works(s, s.drug) * mod(s, 'drug') * (s.drained ? 1 : .35);
    s.b = Math.max(.02, s.b + s.b * (s.beat ? -.03 : .045 * (1 - s.b / 2) - imm - kill) * h);
    const f = Math.pow(s.b, .8), to = (k, v, lag) => { s[k] += (v - s[k]) * Math.min(1, h / lag); };
    to('temp', 36.8 + 2.9 * f, 6); to('hr', 76 + 58 * f, 6); to('bp', 128 - Math.max(0, s.b - .5) * 78, 5); to('red', s.b * 10.9, 14);
    s.hp = clamp(s.hp + (s.b < .13 ? .7 : s.b < .3 ? -.12 : -1.6 * (s.b - .3) * mod(s, 'harm') + (s.t < s.sup ? .75 : 0)) * h, 0, 100);
    if (s.t - s.pts[s.pts.length - 1][0] >= 2) s.pts.push([s.t, s.temp]);
    events(s);
  }
  // what stops the clock
  function events(s) {
    if (s.hp <= 0) return end(s, 'dead');
    if (s.b > .92 && !s.sep) { s.sep = true; s.say = null; log(s, 'Blood pressure falling, confused. Sepsis.', 'bad'); return ask(s, 'sepsis'); }
    if (s.sent !== null) {
      const a = s.t - s.sent - s.delay;
      if (s.stage === 0 && a >= 13) { s.stage = 1; s.view = 'scope'; return log(s, 'Gram stain is ready to read.', 'lab'); }
      if (s.stage === 2 && a >= 55) { s.stage = 3; log(s, 'Organism identified: Staphylococcus aureus.', 'lab'); s.say = ['mid', 'The lab has a name: Staphylococcus aureus', 'It lives in the nose of about a third of people. The next test shows which drugs still work.']; }
      if (s.stage === 3 && a >= 74) { s.stage = 4; s.view = 'plate'; return log(s, 'Susceptibility report is ready to read.', 'lab'); }
    }
    if (s.check && s.t >= s.check.at) return look(s);
    if (!s.beat && s.b < .07 && s.temp < 37.4 && s.stage >= 5) {   // the body finishes the last few by itself
      s.beat = true; s.check = null; log(s, 'Infection gone.'); s.say = ['good', 'The infection is beaten', 'They are too weak to go home yet. Getting over surgery and sepsis takes time.'];
    }
    if (s.beat && s.hp >= 80) end(s, 'well');
  }
  function end(s, how) { s.over = how; s.view = 'end'; log(s, how === 'well' ? 'Fever gone. Going home.' : 'The patient died.', how === 'well' ? '' : 'bad'); }

  // first feedback: how the patient responds, a few hours after a choice
  function look(s) {
    const c = s.check, d = s.temp - c.temp, up = d > .15, dn = d < -.15; s.check = null; let w;
    if (c.k === 'drain') w = s.drained ? 'Letting the pus out removed most of the bacteria in one go.' : 'The drain missed the middle of the pocket, so much of the pus is still there.';
    else if (c.k === 'clean') w = 'Cleaning the wound again took out bacteria that nothing else was reaching.';
    else if (c.k === 'wait') w = 'The pocket is still full, and nothing you have done can reach it.';
    else if (c.k === 'sup') w = 'Fluids hold the blood pressure up. They don’t touch the bacteria.';
    else if (c.k === 'keep' && s.drained) w = dn ? 'It’s heading the right way.' : up ? (s.drug ? 'Something isn’t working. The drug may be wrong for these bacteria, or some pus is left.' : 'There is still infected tissue in the wound, and no drug is running.') : 'It has stalled. Bacteria are still in there.';
    else w = !s.drained ? 'The drug is running, but pus has no blood supply, so little of it gets in.' : dn ? (s.stage >= 5 ? (works(s, s.drug) ? 'The drug and the open wound are winning.' : 'Opening the wound is doing this, not the drug.') : 'Draining explains some of this, so it’s too early to credit the drug.') : s.stage < 5 ? 'Either it needs more time, or this drug doesn’t work on these bacteria.' : works(s, s.drug) ? 'The drug works on this strain, but slowly.' : 'The plate said this drug wouldn’t work, and it isn’t.';
    s.say = [dn ? 'good' : up ? 'bad' : 'mid', dn ? 'Better' : up ? 'Worse' : 'No real change', `Temperature ${c.temp.toFixed(1)} → ${s.temp.toFixed(1)} °C. Redness ${Math.round(c.red)} → ${Math.round(s.red)} cm. ${w}`];
    log(s, `Reviewed: ${dn ? 'better' : up ? 'worse' : 'no change'}. Temp ${s.temp.toFixed(1)}, pulse ${Math.round(s.hr)}.`, up ? 'bad' : '');
    if (!s.drained || !s.drug || c.k === 'keep' || c.k === 'clean' || s.stage >= 5) { ask(s, 'review'); if (options(s).length === 1) later(s, 'keep', 13); }   // nothing to decide yet: look again soon
  }

  // ---- decisions. Each has: title, what it does, when teams usually pick it, and its effect
  const known = (s, d) => s.stage >= 5 ? (d === best(s) ? ['use', 'Best choice on the lab report'] : ['', 'The lab report says it works']) : null;
  const O = {
    drain: { t: 'Open and drain it', d: s => s.sent === null ? 'Send the pus to the lab at the same time.' : 'Go back in for the pus that was missed.', u: () => ['use', 'Usual first step when there is pus'], go(s) { s.say = null; s.view = 'drain'; } },
    cefazolin: { d: () => 'A narrow drug aimed at ordinary staph.', u: s => ['use', s.why === 'start' ? 'Often added when the fever is above 38.5 °C' : 'Common when MRSA is unlikely'] },
    vanc: { d: () => 'Also covers MRSA. Harder on the kidneys.', u: () => ['use', 'Common when MRSA is likely'] },
    linezolid: { d: () => 'Also covers MRSA. Usually kept in reserve.', u: () => ['', 'Less common as a first choice'] },
    cipro: { d: () => 'Staph often becomes resistant to it during treatment.', u: () => ['', 'Rarely used for staph if anything else works'] },
    clean: { t: 'Clean the wound again in theatre', d: () => 'Cuts away infected tissue. Hard on a frail patient.', u: () => ['use', 'Common when a drained wound stalls'], go: clean },
    fluid: { t: 'Fluids and closer monitoring', d: () => 'Buys about two days. It doesn’t treat the infection.', u: () => ['use', 'Always part of treating sepsis'], go(s) { s.sup = s.t + 48; mark(s, 'Fluids', MARK.do); log(s, 'Fluids started. Moved to a monitored bed.'); did(s, 'Fluids and close monitoring', 'Always part of treating sepsis', 'y', 'It bought time to fix the cause.'); later(s, 'sup', 5); } },
    keep: { t: 'Keep going as you are', d: s => s.drug ? `Stay on ${low(s.drug)} and look again later.` : 'No antibiotic. Look again later.', u: () => ['', 'Fair if the patient is improving'], go(s) { s.say = null; later(s, 'keep', 30); } },
    wait: { t: 'Wait a day', d: () => 'See if it settles by itself.', u: () => ['rare', 'Risky with pus and a fever'], go(s) { mark(s, 'Wait', MARK.bad); log(s, 'Decided to wait and watch.'); did(s, 'Waited a day', 'Most teams would open a wound with pus', 'n', 'The infection grew while you waited.'); s.say = null; later(s, 'wait', 22); } }
  };
  function clean(s) {
    const ok = s.say && s.say[0] === 'good';
    s.b *= .35; s.hp = Math.max(1, s.hp - 15); s.cleaned = s.t; s.say = null; mark(s, 'Cleaned', MARK.do); log(s, 'Back to theatre. Infected tissue cut away.');
    did(s, 'Cleaned the wound again', 'Common when a drained wound stalls', ok ? 'm' : 'y', ok ? 'The patient was already improving, so it may not have been needed.' : 'It removed bacteria that nothing else was clearing.'); later(s, 'clean', 12);
  }
  function swap(s, d, tail) { log(s, `${s.drug ? `Changed ${low(s.drug)} to` : 'Started'} ${low(d)}${tail}`, 'med'); s.drug = d; mark(s, nm(d), MARK.drug); }
  function give(s, d) {
    const was = s.drug, ok = works(s, d) > 0; s.first = s.first || d; swap(s, d, ', first dose given.');
    did(s, `${was ? 'Changed to' : 'Started'} ${low(d)}`, d === 'cefazolin' ? 'Common when MRSA is unlikely' : d === 'vanc' ? 'Common when MRSA is likely' : 'Usually kept in reserve', ok ? 'y' : 'n', s.stage >= 5 ? 'The lab report says it works.' : ok ? 'It does work on this strain.' : 'This strain resists it.');
    s.say = null; later(s, 'drug', s.drained ? 16 : 9);
  }
  // the choices open right now
  function options(s) {
    const a = [];
    if (s.sep && s.t >= s.sup && (s.why === 'sepsis' || s.bp < 115)) a.push('fluid');
    if (!s.drained) a.push('drain'); else if (s.b > .07 && s.t - s.cleaned >= 24 && s.why !== 'gram') a.push('clean');
    for (const d of s.stage >= 5 ? working(s) : ['cefazolin', 'vanc'].concat(s.drug || s.why === 'gram' || s.stage >= 2 ? ['linezolid'] : [])) if (d !== s.drug) a.push(d);
    a.push(s.drained || s.drug ? 'keep' : 'wait');
    return a.map(id => ({ id, t: O[id].t || `${s.drug ? 'Change to' : 'Start'} ${low(id)}`, d: O[id].d(s), u: (POWER[id] && known(s, id)) || O[id].u(s) }));
  }
  function choose(s, id) { if (s.view !== 'decide' || !options(s).some(o => o.id === id)) return; if (POWER[id]) give(s, id); else O[id].go(s); }
  // opening the wound; q is how well it was aimed, 0 to 1
  function cut(s, q, who) {
    s.b *= 1 - .68 * q; s.drained = q > .45; s.cleaned = s.t; const slow = s.drug && s.sent === null, hit = works(s, s.drug) > 0; if (s.sent === null) { s.delay = slow && hit ? 12 : 0; s.sent = s.t; log(s, `Pus sent to the lab.${slow ? ' The antibiotic went in first, so growth may be slower.' : ''}`); }
    mark(s, 'Drained', MARK.do); log(s, `Wound opened, ${q > .75 ? 'plenty of pus' : q > .45 ? 'some pus' : 'almost no pus'} drained.`);
    did(s, 'Opened and drained the wound', 'The usual first step when there is pus', q > .45 ? 'y' : 'm', q > .75 ? `${who || 'You'} hit the middle of the pocket.` : q > .45 ? 'It worked, but some pus was left.' : 'You missed the pocket, so it needed doing again.');
    if (slow) did(s, 'Took the sample after the first dose', 'Most teams take it before', 'm', hit ? 'The drug slowed growth in the lab, so results came half a day later.' : 'It made no difference this time, because this strain resists the drug.');
    s.say = null; later(s, 'drain', s.drained ? 6 : 4);
  }
  // reading the Gram stain: clusters, chains or rods
  function stain(s, pic) {
    if (pic !== 'clu') { s.wrong = pic; return; }
    did(s, 'Read the Gram stain', 'Purple balls in clusters point to staph', s.wrong ? 'm' : 'y', s.wrong ? 'You got there on a second look.' : 'You read it right first time.'); s.wrong = 0; s.stage = 2;
    s.say = ['good', 'Right: Gram-positive cocci in clusters', 'They kept the purple dye because their wall is thick. Round and bunched like grapes means staph, most likely.']; log(s, 'Gram stain: Gram-positive cocci in clusters.', 'lab'); ask(s, 'gram');
  }
  // the culture plate: name, note, and how big the clear ring is, 0 to 1
  const discs = s => [['Cefoxitin', 'It stands in for cefazolin.', works(s, 'cefazolin') ? 1 : 0], ['Penicillin', '', 0], ['Linezolid', '', works(s, 'linezolid') ? 1 : 0], ['Ciprofloxacin', '', works(s, 'cipro') / POWER.cipro]];
  // second feedback: was the first guess right, and what now
  function verdict(s) {
    const g = s.first, ok = works(s, g) > 0, top = best(s), v = d => `${s.drug === d ? 'Stay on' : s.drug ? 'Change to' : 'Start'} ${low(d)}`, a = [];
    const D = { cefazolin: ['Narrow, and easier on the kidneys.', 'Usual for ordinary staph'], vanc: ['Covers ordinary staph and most MRSA.', 'Usual for MRSA', 'Works, but does worse than cefazolin on ordinary staph'], linezolid: ['Covers most resistant staph.', 'Usual when vancomycin can’t be used', 'Usually kept in reserve'], cipro: ['Staph often becomes resistant to it during treatment.', 'Rarely used, but nothing better works'] };
    for (const d of Object.keys(POWER)) if (d !== 'cipro' || top === 'cipro') a.push({ id: d, t: v(d), d: D[d][0], u: !works(s, d) ? ['rare', 'The plate shows it won’t work'] : d === top ? ['use', D[d][1]] : ['', D[d][2]] });
    if (!top) a.unshift({ id: 'clean', t: s.drained ? O.clean.t : O.drain.t, d: 'No drug here works, so take the bacteria out by hand.', u: ['use', 'What surgeons do when drugs run out'] });
    return { cls: !g ? 'mid' : ok ? 'good' : 'bad', head: !g ? 'Now you know what it is' : ok ? `Your first guess was right: ${low(g)} works` : `Your first drug never worked: ${low(g)}`, text: [`This is ${strain(s)}.`].concat(genes(s).length ? genes(s) : 'It makes an enzyme that breaks penicillin, but cefazolin survives it.'), opts: a };
  }
  function settle(s, d) {
    if (s.view !== 'verdict') return; s.stage = 5; s.say = null;
    if (d === 'clean') return s.drained ? clean(s) : void (s.view = 'drain');
    const ok = works(s, d) > 0, top = best(s), same = s.drug === d;
    did(s, `${same ? 'Stayed on' : 'Chose'} ${low(d)} after the lab report`, top ? `${nm(top)} is the best choice for this strain` : 'No drug here works on this strain', d === top ? 'y' : ok ? 'm' : 'n', d === top ? (d === 'cipro' ? 'The only drug on the plate that still did anything.' : 'The narrowest drug that does the job.') : ok ? 'It works, though another drug fits better.' : 'The plate showed it couldn’t work.');
    if (!same) swap(s, d, ' on the lab report.'); else log(s, `Staying on ${low(d)}.`, 'med');
    later(s, 'drug', s.drained ? 20 : 12);
  }

  G.RogueHospital = { newCase, step, options, choose, cut, stain, discs, verdict, settle, works, working, best, strain, clue, when, nm, low, GENES };
})(typeof window !== 'undefined' ? window : globalThis);
