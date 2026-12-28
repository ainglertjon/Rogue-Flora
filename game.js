// Rogue Flora — input, readouts, map, chart and levels. The rules live in engine.js, the picture in render.js.
(function () {
  const C = window.RogueFlora, M = window.RogueBody, B = window.RogueBio, RR = window.RogueRender, X = window.RogueBoss, hyp = Math.hypot;
  const $ = id => document.getElementById(id), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const nm = id => M.NICHE[id].name.toLowerCase().replace('above the airway cuff', 'airway');   // for use mid-sentence
  const cap = s => s[0].toUpperCase() + s.slice(1);

  const Snd = {
    on: false, ac: null, bus: null, hum: null, noise: null,
    boot() {
      if (this.ac) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ac = new AC();
      this.bus = this.ac.createGain(); this.bus.gain.value = 0.3; this.bus.connect(this.ac.destination);
      const n = this.ac.createBuffer(1, Math.floor(this.ac.sampleRate * 0.6), this.ac.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      this.noise = n;
    },
    toggle() {
      this.boot(); if (!this.ac) return false;
      this.on = !this.on;
      if (this.on) this.ac.resume(); else this.stopHum();
      return this.on;
    },
    tone(f, f2, dur, type, vol, delay) {
      if (!this.on || !this.ac) return;
      const t = this.ac.currentTime + (delay || 0);
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.02);
    },
    crackle(vol, dur) {
      if (!this.on || !this.ac || !this.noise) return;
      const t = this.ac.currentTime, s = this.ac.createBufferSource(), g = this.ac.createGain(), f = this.ac.createBiquadFilter();
      s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 1.4;
      g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.2));
      s.connect(f); f.connect(g); g.connect(this.bus); s.start(t); s.stop(t + (dur || 0.2));
    },
    divide() { this.tone(520 + Math.random() * 180, 1050, 0.07, 'sine', 0.045); },
    lyse() { this.crackle(0.13, 0.22); },
    eaten() { this.tone(300, 90, 0.16, 'triangle', 0.08); },
    warn() { this.tone(680, 680, 0.1, 'square', 0.05); this.tone(900, 900, 0.1, 'square', 0.05, 0.14); },
    wave() { this.tone(70, 260, 0.9, 'sawtooth', 0.09); this.crackle(0.07, 0.6); },
    gene() { this.tone(440, 880, 0.12, 'triangle', 0.08); this.tone(660, 1320, 0.12, 'triangle', 0.06, 0.1); },
    breach() { this.tone(160, 520, 0.4, 'sawtooth', 0.11); },
    startHum() {
      if (!this.on || !this.ac || this.hum) return;
      const o = this.ac.createOscillator(), o2 = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = 'sine'; o.frequency.value = 58; o2.type = 'sine'; o2.frequency.value = 87;
      g.gain.setValueAtTime(0.0001, this.ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.07, this.ac.currentTime + 0.25);
      o.connect(g); o2.connect(g); g.connect(this.bus); o.start(); o2.start();
      this.hum = { o, o2, g };
    },
    stopHum() {
      if (!this.hum || !this.ac) return;
      const h = this.hum; this.hum = null;
      try {
        h.g.gain.cancelScheduledValues(this.ac.currentTime);
        h.g.gain.setValueAtTime(Math.max(0.0001, h.g.gain.value), this.ac.currentTime);
        h.g.gain.exponentialRampToValueAtTime(0.0001, this.ac.currentTime + 0.2);
        h.o.stop(this.ac.currentTime + 0.3); h.o2.stop(this.ac.currentTime + 0.3);
      } catch (e) { /* already stopped */ }
    }
  };

  function orgSvg(o) {
    const id = 'os' + o.id, r = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(o.id.length * 977 + o.id.charCodeAt(1)), it = [], F = `fill="url(#${id})"`;
    if (o.shape === 'rod') { const L = o.id === 'paer' ? 25 : 18, w = o.id === 'paer' ? 4.4 : 6.8; for (let i = 0; i < 17; i++) { const x = 12 + i * 11.4 + r() * 5, y = 14 + r() * 36, a = -34 + Math.sin(i * .8) * 26 + r() * 20; it.push([r(), `<g transform="translate(${x} ${y}) rotate(${a})">${o.id === 'paer' ? `<path d="M${-L / 2} 0q-5 -5 -9 0t-9 0" fill="none" stroke="#35e0b0" stroke-opacity=".45"/>` : ''}<rect x="${-L / 2}" y="${-w / 2}" width="${L}" height="${w}" rx="${w / 2}" ${F}/><rect x="${-L / 2 + w * .4}" y="${-w * .32}" width="${L * .55}" height="${w * .2}" rx="${w * .1}" fill="#fff" opacity=".5"/></g>`]); } }
    else if (o.shape === 'diplo') for (let i = 0; i < 13; i++) { const x = 14 + i * 14.6 + r() * 5, y = 15 + r() * 34, a = r() * 180; it.push([r(), `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="13" ry="8.6" fill="#8fd4ff" opacity=".16"/>${[-1, 1].map(k => `<ellipse cx="${k * 4.7}" rx="5.3" ry="4.2" ${F}/><ellipse cx="${k * 4.7 - 1.2}" cy="-1.5" rx="1.6" ry="1" fill="#fff" opacity=".6"/>`).join('')}</g>`]); }
    else for (let i = 0; i < 9; i++) { const x = 16 + i * 21 + r() * 6, y = 20 + r() * 24, n = 1 + Math.floor(r() * 13); for (let k = n - 1; k >= 0; k--) { const q = 6.6 * Math.sqrt(k), t = k * 2.4 + i, cx = x + Math.cos(t) * q, cy = y + Math.sin(t) * q * .85; it.push([i + (n - k) / 20, `<circle cx="${cx}" cy="${cy}" r="4.9" ${F}/><circle cx="${cx - 1.5}" cy="${cy - 1.7}" r="1.2" fill="#fff" opacity=".6"/>`]); } }
    return `<svg class="osvg" viewBox="0 0 208 64" aria-hidden="true"><defs><radialGradient id="${id}" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#a9ffe2"/><stop offset=".42" stop-color="#35e0b0"/><stop offset="1" stop-color="#0a5c4b"/></radialGradient></defs>${it.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('')}</svg>`;
  }

  const TICON = {
    capsule: '<circle cx="31" cy="31" r="12" fill="currentColor" opacity=".35"/><circle cx="31" cy="31" r="12" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="31" cy="31" r="21" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 5"/>',
    biofilm: '<path d="M7 48c0-12 10-20 24-20s24 8 24 20z" fill="currentColor" opacity=".22"/><path d="M7 48c0-12 10-20 24-20s24 8 24 20" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="20" cy="42" r="4" fill="currentColor"/><circle cx="31" cy="39" r="4.5" fill="currentColor"/><circle cx="42" cy="43" r="3.6" fill="currentColor"/><path d="M20 28V15M31 26V11M42 29V17" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" opacity=".6"/>',
    toxin: '<circle cx="31" cy="31" r="10" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M31 15V5M31 57V47M15 31H5M57 31H47M19.7 19.7l-7-7M49.3 49.3l7 7M42.3 19.7l7-7M19.7 42.3l-7 7"/></g>',
    persister: '<circle cx="31" cy="31" r="20" fill="none" stroke="currentColor" stroke-width="3" opacity=".4"/><circle cx="31" cy="31" r="9" fill="currentColor"/><path d="M31 22v9l6 4" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>',
    adhesin: '<path d="M10 50h42" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="22" r="11" fill="none" stroke="currentColor" stroke-width="3"/><path d="M22 30 16 50M31 33v17M40 30l6 20" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    sidero: '<circle cx="31" cy="31" r="7" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="2.6"><ellipse cx="31" cy="31" rx="22" ry="9"/><ellipse cx="31" cy="31" rx="22" ry="9" transform="rotate(60 31 31)"/><ellipse cx="31" cy="31" rx="22" ry="9" transform="rotate(120 31 31)"/></g>',
    qs: '<circle cx="31" cy="31" r="5" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M18 18a18 18 0 0 0 0 26M44 18a18 18 0 0 1 0 26M11 11a28 28 0 0 0 0 40M51 11a28 28 0 0 1 0 40" opacity=".7"/></g>',
    nuclease: '<path d="M14 10c0 14 34 24 34 42M48 10c0 14-34 24-34 42" fill="none" stroke="currentColor" stroke-width="3"/><path d="M44 20 20 44M20 20l24 24" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".55"/>',
    efflux: '<rect x="12" y="10" width="38" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><path d="M31 44V20M23 28l8-8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    comp: '<path d="M31 8v46M14 20l34 22M48 20 14 42" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="31" r="7" fill="currentColor"/>'
  };
  const GICON = {
    resist: '<path d="M31 6 52 16v18c0 13-9 22-21 26-12-4-21-13-21-26V16z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M21 31h20M31 21v20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    complement: '<circle cx="31" cy="31" r="20" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="31" cy="31" r="10" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".55"/><path d="M31 11v8M31 43v8M11 31h8M43 31h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    evade: '<path d="M8 31c8-13 17-19 23-19s15 6 23 19c-8 13-17 19-23 19S16 44 8 31z" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="31" cy="31" r="6.5" fill="currentColor"/><path d="M12 50 50 12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    survive: '<circle cx="23" cy="35" r="9" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="39" cy="26" r="7" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="41" cy="43" r="5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M8 54h46" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".45"/>'
  };

  Object.assign(TICON, {
    phase: '<path d="M12 24a20 20 0 0 1 36-4M50 38a20 20 0 0 1-36 4" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M50 10v11H39M12 52V41h11" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31" cy="31" r="6" fill="currentColor"/>',
    spread: '<path d="M8 31h30M27 18l13 13-13 13" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 8v14M50 40v14" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".6"/>',
    coag: '<circle cx="31" cy="31" r="8" fill="currentColor"/><path d="M12 14l38 34M50 14 12 48M31 6v50M6 31h50" stroke="currentColor" stroke-width="2.4" opacity=".55"/><circle cx="31" cy="31" r="22" fill="none" stroke="currentColor" stroke-width="3.4"/>',
    sag: '<path d="M34 5 14 35h14l-4 22 24-32H33z" fill="currentColor"/>' });

  // ---------------------------------------------------------------- state
  let S = null, ORG = null, LV = null, cv = $('scene'), ov = $('over'), g2 = ov.getContext('2d'), mp = $('map'), mg = mp.getContext('2d'), rd, life;
  let W = 1, H = 1, dpr = 1, q = 1, V = { x: 0, y: 0, z: 1, w: 1, h: 1 }, paused = false, labTab = 'emr', card = null, floats = [], toasts = [], shake = 0, T = 0, endT = 0, shown = false, slowT = 0, frames = 0, msAvg = 16;
  const keys = {}; let ptr = null, plantBtn = false, coachT = 0, uiT = 0, lastDest = null;
  const store = { get() { try { return JSON.parse(localStorage.getItem('rogueflora')) || {}; } catch (e) { return this.mem || {}; } }, set(o) { this.mem = o; try { localStorage.setItem('rogueflora', JSON.stringify(o)); } catch (e) { /* private window: progress lasts until the tab closes */ } }, mem: null };
  const prog = Object.assign({ won: {}, keep: [], open: 1 }, store.get());
  const saveProg = () => store.set(prog);

  try { rd = RR.make(cv); } catch (e) { console.warn(e); rd = null; }
  if (!rd) { const n = cv.cloneNode(); cv.replaceWith(n); cv = n; rd = RR.makeFlat(cv); }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics card reset. Reload the page to carry on; your levels are saved.'); });

  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    const s = Math.min(dpr, 1.6) * q; cv.width = Math.round(W * s); cv.height = Math.round(H * s); ov.width = W * dpr; ov.height = H * dpr;
    mp.width = mp.clientWidth * dpr || 1; mp.height = mp.clientHeight * dpr || 1; V.w = W; V.h = H; mapBase = null; nextIn = null;
  }
  addEventListener('resize', size);

  // ---------------------------------------------------------------- levels
  let selLv = 0, side = 'bug';
  // the hospital side: it opens once you have beaten level 4, and you can treat the strains you evolved
  const Ward = window.RogueWard, wardOpen = () => prog.open > 4;
  function renderSides() {
    const w = side === 'ward'; for (const b of $('sides').children) { b.setAttribute('aria-pressed', b.dataset.side === side); b.disabled = b.dataset.side === 'ward' && !wardOpen(); }
    $('wlock').textContent = wardOpen() ? 'Find the cause, choose the treatment' : 'Opens when you win level 4';
    $('ssub').textContent = w ? 'You are the hospital. Work out what is making the patient ill, and treat them before it wins.' : 'You are the infection. Plant bases, move on before the response arrives, and reach the next patient.';
    for (const i of ['levels', 'pick', 'how', 'helps']) $(i).hidden = w; $('outb').hidden = false; $('cases').hidden = !w; if (w) renderFight(); else renderOutbreak();
    const one = (c, n, h, p, done, mine, mineT, first, plain, none, t = 'an ordinary strain') => `<div class="case"><div class="k">Case ${n}${done ? ' · ✓ Treated' : ''}</div><h2>${h}</h2><p>${p}</p>
      <div class="st1">${mine ? `<button data-case="${c}" data-strain="mine"><b>Treat the strain you evolved</b><span>${mineT} You know which genes it picked up, but the ward doesn’t.</span></button>` : ''}<button data-case="${c}" data-strain="${first}"><b>Treat ${t}</b><span>${mine ? plain : none}</span></button></div></div>`;
    if (w) $('cases').innerHTML = one('wound', 1, 'The wound that turned red', 'Three days after an operation, an 81-year-old has a fever and a wound leaking pus. You choose when to operate, which drug to give and what to send to the lab.', prog.treated, prog.strain, 'Your last S. aureus.', 'mssa', 'The kind most people carry.', 'Finish a game as S. aureus and you can treat the strain you evolved instead.')
      + one('tube', 2, 'The tube that stayed in', 'After 18 days with a urinary tube, a 74-year-old wakes up feverish and confused. Slime on the tube shields the bacteria, so the drug is only half the answer.', prog.treated2, prog.strain2, prog.strain2 ? `Your last ${B.ORGS[prog.strain2.org].short}.` : '', 'ecoli', 'The kind that lives in most people’s gut.', 'Finish a game as E. coli or P. aeruginosa and you can treat the strain you evolved instead.')
      + one('lung', 3, 'The cough that turned into sepsis', 'A 67-year-old smoker arrives confused and short of breath. The lab needs two days to say which drugs work, and they don’t have two days. You have to treat first and find out later.', prog.treated3, prog.strain3, 'Your last S. pneumoniae.', 'plain', 'The kind many healthy people carry in the nose.', 'Finish a game as S. pneumoniae and you can treat the strain you evolved instead.')
      + one('blood', 4, 'The infection that kept coming back', 'Staph is in the blood of a 63-year-old, and another hospital’s antibiotic isn’t clearing it. Even the right drug won’t be enough, because the bacteria have settled somewhere else in the body. You have to find out where.', prog.treated4, prog.strain, 'Your last S. aureus.', 'mrsa', 'MRSA, which resists the usual drug.', 'Finish a game as S. aureus and you can treat the strain you evolved instead.', 'a resistant strain');
  }
  // stage 2, the hospital outbreak: opens with level 4 beaten, and is played with the strain you evolved
  const Out = window.RogueRounds, strainFor = o => (o === 'saureus' ? prog.strain : prog.strainP || (prog.strain2 && prog.strain2.org === o ? prog.strain2.traits : null)) || [];
  function renderOutbreak() {
    const l = prog.outbreak, open = wardOpen(), on = Out.s && !Out.s.over;
    $('outb').innerHTML = `<h2>The hospital outbreak${l && l.won ? ' · ✓ Won' : ''}</h2><p>${open ? 'One patient is no longer enough. Ride hands and the trolley from bed to bed, and hold 8 of the ward’s 12 beds while infection control closes in.' + (l ? ` Last time: ${l.reached} patients in ${l.days} days.` : '') : 'Win level 4 to spread from one patient to a whole ward.'}</p>`
      + (open ? `<div class="st1">${['saureus', 'paer'].map(o => `<button data-out="${o}"><b><i>${esc(B.ORGS[o].short)}</i>${strainFor(o).length ? ', the strain you evolved' : ''}</b><span>${window.RogueOutbreak.ORG[o].how}</span></button>`).join('')}</div>${on ? `<button data-ward class="bk"><b>Back to the ward</b><span>Your outbreak is paused on day ${window.RogueOutbreak.day(Out.s)}. Starting another one replaces it.</span></button>` : ''}` : '');
  }
  // stage 4, the same ward from the hospital's side. It starts from the outbreak you last caused, until you have stopped that one
  const Desk = window.RogueDesk, carried = o => prog.outbreak && prog.outbreak.org === o && !prog.outbreak.stopped ? prog.outbreak : null;
  function renderFight() {
    const l = prog.stopped, on = Desk.s && !Desk.s.over; $('outb').hidden = !wardOpen(); if (!wardOpen()) return;
    $('outb').innerHTML = `<h2>The hospital outbreak${l ? ' · ✓ Stopped' : ''}</h2><p>One infection is no longer enough. It’s spreading from bed to bed, and you can’t see who carries it. Find what links the patients, prove it with gene fingerprints and stop it with a few team hours a day.</p><div class="st1">${['saureus', 'paer'].map(o => `<button data-stop="${o}"><b><i>${esc(B.ORGS[o].short)}</i>${carried(o) ? ', the outbreak you caused' : strainFor(o).length ? ', the strain you evolved' : ''}</b><span>${o === 'saureus' ? 'Lasts for days on dry things. Spreads by hands and equipment.' : 'Loves water, resists many drugs and is hard to clear.'}</span></button>`).join('')}</div>${on ? `<button data-desk class="bk"><b>Back to the ward</b><span>Your outbreak is paused on day ${window.RogueControl.day(Desk.s)}. Starting another one replaces it.</span></button>` : ''}`;
  }
  $('outb').addEventListener('click', e => { const b = e.target.closest('[data-stop]'); if (b) Desk.start(b.dataset.stop); else if (e.target.closest('[data-desk]')) Desk.back(); });
  Desk.init({ snd: Snd, sound() { const on = !!Snd.toggle(); $('sound').setAttribute('aria-pressed', on); return on; }, told: () => prog.dtips = prog.dtips || {}, save: saveProg, leave() { side = 'ward'; openStart(); },
    carry(o) { const c = carried(o), t = c ? c.traits : strainFor(o); if (!c) return { traits: t.length ? t : o === 'saureus' ? ['blac', 'pbp2a'] : ['kpc'], from: null }; const m = Math.max(...c.sinks); return { traits: t, from: { sink: m >= 20 ? c.sinks.indexOf(m) : -1 } }; },
    done(s) { if (s.over === 'win') { prog.stopped = 1; if (prog.outbreak && prog.outbreak.org === s.org) prog.outbreak.stopped = 1; saveProg(); } } });
  $('outb').addEventListener('click', e => { const b = e.target.closest('[data-out]'); if (b) Out.start(b.dataset.out); else if (e.target.closest('[data-ward]')) Out.back(); });
  $('tooutb').addEventListener('click', () => { side = 'bug'; openStart(); $('start').scrollTop = 0; });
  Out.init({ strain: strainFor, snd: Snd, sound() { const on = !!Snd.toggle(); $('sound').setAttribute('aria-pressed', on); return on; }, told: () => prog.otips = prog.otips || {}, save: saveProg,
    icon: (id, group) => TICON[id] || GICON[group], leave(k) { if (k === 'ward') return Desk.start(Out.s.org); side = k; openStart(); },
    done(s) { const was = prog.outbreak; prog.outbreak = { org: s.org, traits: s.traits, won: s.over === 'win' || !!(was && was.won), reached: s.reached, days: Math.min(window.RogueOutbreak.LAST, window.RogueOutbreak.day(s)), via: s.via, eps: s.eps, sinks: s.sinks }; saveProg(); } });
  $('sides').addEventListener('click', e => { const b = e.target.closest('[data-side]'); if (b) { side = b.dataset.side; renderLevels(); } });
  $('cases').addEventListener('click', e => { const b = e.target.closest('[data-strain]'); if (b) Ward.start(b.dataset.case, b.dataset.strain); });
  $('swap').addEventListener('click', () => { side = 'ward'; openStart(); });
  Ward.init({ strain: c => c === 'tube' ? prog.strain2 : c === 'lung' ? prog.strain3 : prog.strain && { org: 'saureus', traits: prog.strain }, leave() { side = 'ward'; openStart(); }, well(c) { const k = { wound: 'treated', tube: 'treated2', lung: 'treated3', blood: 'treated4' }[c]; if (!prog[k]) { prog[k] = 1; saveProg(); } } });
  function renderLevels() {
    renderSides();
    $('levels').innerHTML = M.LEVELS.map((l, i) => {
      const sc = M.SCENARIOS[l.scen], open = i < prog.open;
      const def = Math.round((l.imm - .3) / 2.05 * 100), hos = Math.round((1.75 - l.lab) / 1.35 * 100);
      return `<button class="lv" data-lv="${i}" ${open ? '' : 'disabled'} aria-pressed="${i === selLv}"><div class="n">Level ${i + 1}</div>${prog.won[i] ? '<div class="won">✓ Spread</div>' : ''}<b>${esc(l.hosp)}</b><span>${esc(l.host)}</span><span>${esc(sc.name)}</span><span class="bs">Boss: ${esc(X.BOSSES[l.boss].name)}</span>
        <div class="bars">Patient<i><u style="width:${def}%;background:var(--neut)"></u></i>Hospital<i><u style="width:${hos}%;background:var(--drug2)"></u></i></div></button>`;
    }).join('');
    const l = M.LEVELS[selLv], sc = M.SCENARIOS[l.scen], keep = prog.keep;
    $('pickw').innerHTML = `<b>${esc(sc.when)}.</b> ${esc(sc.how)} ${esc(l.note)} ${l.room ? `<b>A single room comes free on day ${l.room + 1}: spread before then.</b> ` : ''}<br>${esc(l.why)}${keep.length ? `<br>You carry <b>${keep.map(id => esc(B.traitFor(B.ORGS[Object.keys(sc.orgs)[0]], id).name)).join(', ')}</b> from the last patient.` : ''}`;
    $('orgs').innerHTML = Object.keys(sc.orgs).map(id => { const o = B.ORGS[id], g = B.SIGN[id]; return `<button class="pickbtn" data-org="${id}">${orgSvg(o)}<b>${esc(o.name)}</b><span class="gram">Gram-${o.gram === '+' ? 'positive' : 'negative'} · ${esc(o.micro.size)}</span><span>${esc(sc.orgs[id])}</span><span class="sg">${esc(g.name)}: ${esc(g.eff.replace(/(\d) s\b/g, '$1\u00a0s'))}</span></button>`; }).join('');
    $('unlock').hidden = prog.open >= M.LEVELS.length;
  }
  $('levels').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b) { selLv = +b.dataset.lv; renderLevels(); if (innerWidth < 820) $('pick').scrollIntoView({ block: 'start' }); } });
  $('orgs').addEventListener('click', e => { const b = e.target.closest('[data-org]'); if (b) begin(selLv, b.dataset.org); });
  $('unlock').addEventListener('click', () => { prog.open = M.LEVELS.length; saveProg(); renderLevels(); });
  function openStart() { $('end').classList.remove('on'); $('start').classList.add('on'); $('back').hidden = !S || !!S.over; renderLevels(); }
  $('restart').addEventListener('click', openStart); $('tolev').addEventListener('click', openStart);
  $('back').addEventListener('click', () => $('start').classList.remove('on'));

  function begin(level, org) {
    S = C.newGame(level, org, 0, prog.keep); adopt();
    toast('base', `${LV.hosp}. ${LV.host}.`); if (!prog.help) openHelp(true);
  }
  function adopt() {
    ORG = B.ORGS[S.org]; LV = S.lv; life = RR.Life(rd, still); V.x = S.sw.x; V.y = S.sw.y; floats = []; packs = []; shownT = S.trans; toasts = []; $('toasts').innerHTML = ''; paused = false; endT = 0; shown = false; lastDest = null; closeCard(); coachT = 0;
    $('start').classList.remove('on'); $('end').classList.remove('on'); $('draft').classList.remove('on'); $('meet').classList.remove('on'); $('wayc').classList.remove('on'); $('ui').classList.remove('met'); $('ui').hidden = false; $('pause').textContent = 'Pause'; size(); renderAbil(true); renderUI();
  }

  // ---------------------------------------------------------------- input
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (Ward.on || Out.on) return;
    const k = e.key.toLowerCase(); if (k === ' ' && S && !anyOpen()) e.preventDefault(); if (k.startsWith('arrow') && S && !anyOpen()) e.preventDefault();
    if (e.repeat) return; keys[k] = 1;
    if ($('help').classList.contains('on')) { if (k === 'escape' || k === 'h' || (k === 'enter' && document.activeElement === document.body)) { e.preventDefault(); closeHelp(); } return; }
    if (!S) return;
    if (k === 'escape') { if ($('lab').classList.contains('on')) openLab(false); else if (card) closeCard(); else if ($('start').classList.contains('on') && !$('back').hidden) $('start').classList.remove('on'); return; }
    if (S.draft && '1234'.includes(k) && k) { const id = S.draft[+k - 1]; if (id) takeCard(id); return; }
    if ($('wayc').classList.contains('on')) { if (k === 'enter' || k === ' ' || k === 'f') { e.preventDefault(); closeTip(); } return; }
    if ($('meet').classList.contains('on')) { if (k === 'enter' || k === ' ') { e.preventDefault(); fight(); } return; }
    if (k === 'c') openLab(!$('lab').classList.contains('on'));
    if (anyOpen()) return;
    if (k === 'h') openHelp(); if (k === 'p') togglePause(); if (k === 'q') quiet(); if (k === 'r') roleKey(); if (k === 'f' && S.carrier) goTo(S.carrier.id); if (k === 'b' && S.boss) toBoss();
    if ('1234'.includes(k)) { const l = C.skills(S)[+k - 1]; if (l) use(l.id); }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; ptr = null; plantBtn = false; });
  $('stage').addEventListener('contextmenu', e => e.preventDefault());
  const down = e => { if (e.target !== cv) return; ptr = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } closeCard(); };
  document.addEventListener('pointerdown', down);
  document.addEventListener('pointermove', e => { if (ptr && ptr.id === e.pointerId) { ptr.x = e.clientX; ptr.y = e.clientY; } });
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => { if (ptr && ptr.id === e.pointerId) ptr = null; plantBtn = false; });
  const toScr = (x, y) => [(x - V.x) * V.z + W / 2, (y - V.y) * V.z + H / 2];
  function input() {
    let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    if (!x && !y && ptr) { const p = toScr(S.sw.x, S.sw.y), dx = ptr.x - p[0], dy = ptr.y - p[1], d = hyp(dx, dy); if (d > 16) { const f = Math.min(1, d / 90); x = dx / d * f; y = dy / d * f; } }
    return { x, y, plant: !!(keys[' '] || plantBtn) };
  }
  const anyOpen = () => ['start', 'end', 'draft', 'lab', 'meet', 'wayc', 'help', 'hosp', 'out'].some(i => $(i).classList.contains('on'));
  function togglePause() { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; }
  $('pause').addEventListener('click', togglePause);
  $('sound').addEventListener('click', () => { const on = Snd.toggle(); $('sound').setAttribute('aria-pressed', on); });
  function use(id) { if (C.useSkill(S, id)) { Snd.breach(); shake = 5; } }
  // ---- the first way out: stop and show what it is
  const wayNow = c => M.WAYS[c.way].now.replace('@', nm(c.id));
  const coarse = () => matchMedia('(pointer:coarse)').matches;
  // Each tip stops the game once, the first time the thing happens. when() returns the site to look at.
  const TIPS = {
    blood: { when: () => S.sw.inV && S.sep > .05 && 'blood', btn: 'Got it',
      make() { return ['Bacteraemia', 'You are in the blood', [['Fast, and dangerous', 'Blood reaches every organ, but complement coats you here and neutrophils are close.'], ['It causes sepsis', 'The Sepsis bar climbs while you are in the blood and falls when you leave. At 60% the patient is failing. At full they are in shock and die within minutes.'], ['Use it, then get out', 'An ill patient spreads you faster, so some sepsis helps. A base of 45 cells beside a vessel makes a weak spot you can slip through.']], 'Bacteraemia means bacteria in the blood. Sepsis is the body’s own response to infection damaging its organs, and it is the usual way a small infection becomes a deadly one.']; } },
    way: { when: () => S.carrier && S.carrier.t > 1.6 && S.carrier.life - S.carrier.t > 12 && S.carrier.id, btn: 'Take me there', act: () => { if (S.carrier) goTo(S.carrier.id); },
      make() { const c = S.carrier, y = M.WAYS[c.way]; return ['A way to the next patient', wayNow(c), [['1. Go there', `You have ${Math.floor(c.life - c.t)} seconds. ${coarse() ? 'Tap the green alert' : 'Press F'} any time to travel there.`], ['2. Stay in the green ring', `After 2 seconds up to 12 of your cells ${y.get} and leave.`], ['3. They infect the next patient', 'The small figure beside the body map fills up. Get it to 100% and you win.']], y.bio + ' Another chance comes along every half minute or so.']; } },
    squad: { when: () => { const b = C.live(S).find(b => S.cells.filter(c => c.k === 'n' && c.tgt === b.id && c.st === 'fight').length > 1); return b && b.id; }, btn: 'Got it',
      make(id) { const k = C.skills(S).findIndex(k => k.id === 'toxin'); return ['Under attack', `Neutrophils are eating your ${nm(id)} base`, [['Why this base', 'Squads go for your loudest base, usually the biggest. They come in waves for the rest of the game.'], ['Fight back', k >= 0 ? `Use Toxin blast (${coarse() ? 'the button below' : 'key ' + (k + 1)}) close to them. Touching them only gets you eaten.` : 'Touching them only gets you eaten. A toxin or signal gene lets you kill them.'], ['Or use the time', 'While they are busy here, plant your next base somewhere else. You lose only when every base is gone.']], 'Neutrophils are the first immune cells to arrive, within hours. They swallow bacteria, and most die within a day or two. Dead neutrophils make up most of pus.']; } },
    roles: { when: () => { const l = C.live(S); if (l.length < 2) return null; const b = l.find(b => b.n >= C.ROLE_N && !M.NICHE[b.id].surface) || l.find(b => b.n >= C.ROLE_N); return b && b.id; }, btn: 'Choose a role', act: () => openCard(tipAt.id),
      make(id) { const r = B.ROLES; return ['Base roles', `Give your ${nm(id)} base a job`, [...Object.keys(r).map(k => [r[k].name, `${r[k].gain}. Cost: ${r[k].cost.toLowerCase()}.`]), ['Mix them', `A base needs ${C.ROLE_N} cells and 8 seconds to change. ${coarse() ? 'Tap Role beside a base' : 'Press R beside a base'}, or pick one on the body map.`]], 'Bacteria in one infection really do divide the work. Some grow, some make toxin, and a few go dormant and outlast the treatment.']; } },
    ill: { when: () => S.health < 62 && S.why && S.why.net < -1 && S.why.by[0] && (OTHER[S.why.by[0].id] ? 'blood' : S.why.by[0].id), btn: 'Got it', act: () => { if (tipAt) openCard(tipAt.id); },
      make() { const x = S.why.by[0]; return ['Keep this patient alive', `The patient is losing ${Math.max(1, Math.round(-S.why.net))}% a minute`, [['You need them ill, not dead', 'An ill patient spreads you faster. If they die you lose. Aim for 40 to 60%, the marked part of the bar.'], ['What is doing it now', `Mostly ${cname(x.id)}. The goals panel keeps track of it.`], ['How to ease off', relief()]], 'Bacteria do some of the damage with toxins. Much of the rest is the body’s own response, which is why a patient can keep getting worse after the bacteria stop growing.']; } },
    comp: { when: () => S.sw.tag >= C.CALL && performance.now() - metAt > 6000 && 'swarm', btn: 'Got it',
      make() { const cap = C.has(S, 'capsule'); return ['Complement', 'Proteins in the blood are coating you', [['1. Tag', 'Gold beads of C3b stick to your cells. Immune cells grip whatever is tagged.'], ['2. Call', C.calls(S) ? 'Tagged cells give off C5a, the coral trail. Neutrophils follow it to you.' : 'C5a would call neutrophils here, but your gene stops it.'], ['3. Burst', C.bursts(S) ? 'At full coat, rings of C5b-9 punch pores in your outer membrane and cells burst. Rest beside a base before that.' : ORG.gram === '-' ? 'Your long O-antigen keeps the pores off your membrane, so you will not burst.' : 'Not you. The pore needs an outer membrane, and Gram-positives have none.']], 'Three pathways start it. The alternative pathway is always ticking over. The lectin pathway reads sugars on your surface' + (cap ? ', which your capsule hides' : '') + '. The classical pathway joins in once antibody arrives, and doubles the speed.']; } },
    drug: { when: () => S.doses.length && S.doses[0].t > .25 && S.doc.arm, btn: 'Got it',
      make() { const l = S.doc.drugs, d = C.names(l), q = B.DRUGS[l[0]].q; return ['First antibiotic', `The doctor has started ${d}`, [['The route', 'It goes into a vein at the drip in the arm, reaches the heart in 4 seconds, then spreads along every vessel.'], ['The timetable', `${B.DRUGS[l[0]].name} is given every ${q} hours, which is ${Math.round(C.gap(l[0]))} seconds here. The level fades in between, and your bases regrow. Be out of the blood when a dose passes.`], ['Beat it', `When the Next gene bar fills, look for a card marked “Beats ${B.DRUGS[l[0]].name}”.`]], 'The first drug is a guess, chosen for where the infection is. Meanwhile the lab grows and names you, then the doctor switches to a drug that is known to work. Every dose is logged in the Chart.']; } }
  };
  let tip = null, tipAt = null;
  function checkTips() {
    if (anyOpen() || S.over || paused || S.boss || S.draft) return; prog.tips = prog.tips || {};
    for (const k in TIPS) { if (prog.tips[k]) continue; const id = TIPS[k].when(); if (!id) continue;
      const [kick, title, st, bio] = TIPS[k].make(id); tip = k; tipAt = M.NICHE[id]; prog.tips[k] = 1; saveProg(); metAt = performance.now(); keys[' '] = 0; plantBtn = false; ptr = null;
      $('wk').textContent = kick + '. The game is paused.'; $('wt').textContent = title; $('w3').innerHTML = st.map(x => `<div><b>${esc(x[0])}</b>${esc(x[1])}</div>`).join(''); $('wbio').textContent = bio; $('wgo').textContent = TIPS[k].btn;
      $('ui').classList.add('met'); $('wayc').classList.add('on'); return; }
  }
  function closeTip() { if (performance.now() - metAt < 700) return; $('wayc').classList.remove('on'); $('ui').classList.remove('met'); $('wgo').blur(); const a = TIPS[tip] && TIPS[tip].act; tip = null; if (a) a(); }
  $('wgo').addEventListener('click', closeTip);
  // ---- how to play
  function openHelp(first) {
    const t = coarse(); $('hsteps').innerHTML = [
      ['Plant a base', `Steer onto a dashed ring and hold ${t ? 'Plant base' : 'Space'}. It costs 12 cells, then it grows by itself.`],
      ['Travel through the blood', `Push against a red vessel until its wall tears: a few seconds, and 4 cells. A base of 45 cells weakens the vessel beside it, so you can slip through. Or pick a place on the body map and choose Go there.`],
      ['Do not stay in the blood', 'Bacteria in the blood lead to sepsis. An ill patient spreads you faster, but septic shock kills them in minutes. Get in, get out, and let it settle.'],
      ['Shake off complement', 'It tags your swarm, calls neutrophils to the tag, then bursts Gram-negatives. It builds fastest in the blood. Resting beside a base sheds it.'],
      ['Dodge the doses', 'Antibiotics go in at the drip in the arm and through the blood. The top bar counts down to the next one. Bone and heart valve get the least.'],
      ['Hold several bases', 'The immune system goes for one or two at a time. If one falls, the others carry on.'],
      ['Give each base a job', `${t ? 'Tap Role' : 'Press R'} beside a base, or pick it on the body map. Nurseries grow, toxin factories make the patient ill, decoys draw the squads, reservoirs hide.`],
      ['Reach the next patient', `A glove, cough, urine bag or bedpan comes to one of your bases, with a green alert. ${t ? 'Tap the alert' : 'Press F'} and stay in the green ring for 2 seconds.`],
      ['Pick up genes', 'Each time the Next gene bar fills you choose one. Genes defeat drugs and give you new skills.']
    ].map((x, i) => `<li><i>${i + 1}</i><div><b>${x[0]}</b><span>${x[1]}</span></div></li>`).join('');
    $('hkeys').innerHTML = (t ? [['Steer', 'hold a finger on the screen'], ['Give a base a role', 'Role, or tap the body map']] : [['Steer', 'hold the mouse, or WASD'], ['Plant', 'hold Space'], ['Skills', '1 to 4'], ['Give a base a role', 'R'], ['Reservoir on or off', 'Q'], ['Go to the green alert', 'F'], ['Go to a boss', 'B'], ['Chart', 'C'], ['Pause', 'P'], ['This page', 'H']]).map(k => `<span><b>${k[0]}</b> ${k[1]}</span>`).join('');
    $('hgo').textContent = first ? 'Start' : S && !S.over && !$('start').classList.contains('on') ? 'Back to the game' : 'Close'; $('help').classList.add('on'); $('help').scrollTop = 0; prog.help = 1; saveProg();
  }
  const closeHelp = () => { $('help').classList.remove('on'); $('hgo').blur(); };
  $('hgo').addEventListener('click', closeHelp); $('helpb').addEventListener('click', () => openHelp()); $('helps').addEventListener('click', () => openHelp());
  $('hagain').addEventListener('click', () => { prog.tips = {}; saveProg(); $('hagain').textContent = 'Tips will show again'; });
  // ---- bosses
  let metAt = 0;
  function showMeet() {
    const B1 = X.BOSSES[S.boss.id]; metAt = performance.now(); keys[' '] = 0; plantBtn = false; ptr = null;
    $('mt').textContent = B1.name; $('mdoes').textContent = B1.does; $('mweak').textContent = B1.weak; $('mbio').textContent = B1.bio; $('meet').classList.add('on');
  }
  function fight() { if (performance.now() - metAt < 700) return; S.meet = false; $('ui').classList.remove('met'); $('meet').classList.remove('on'); $('go').blur(); Snd.breach(); }
  $('go').addEventListener('click', fight);
  // where to stand for this boss
  function bossSite() {
    const b = S.boss, w = S.sw, near = l => l.map(i => M.NICHE[i]).sort((p, q) => hyp(p.x - w.x, p.y - w.y) - hyp(q.x - w.x, q.y - w.y))[0], lb = C.live(S);
    if (b.id === 'maggot') return 'wound'; if (b.id === 'drain') return b.site; if (b.id === 'infusion') return near(X.KID).id; if (b.id === 'plasma') return M.NICHES.slice().sort((p, q) => hyp(p.x - b.x, p.y - b.y) - hyp(q.x - b.x, q.y - b.y))[0].id;
    const l = lb.filter(e => b.id !== 'giant' || (e.n >= 55 && !M.NICHE[e.id].surface)).map(e => e.id); return l.length ? near(l).id : null;
  }
  function toBoss() { const id = bossSite(); if (id) goTo(id); }
  $('bossbar').addEventListener('pointerdown', e => { e.preventDefault(); if (S && S.boss) toBoss(); });
  function renderBoss() {
    const b = S.boss, el = $('bossbar'); $('ui').classList.toggle('fight', !!b); $('ui').classList.toggle('met', S.meet || $('wayc').classList.contains('on')); if (!b) { el.hidden = true; return; } const B1 = X.BOSSES[b.id]; el.hidden = false; el.classList.toggle('open', !!b.n);
    el.innerHTML = `<b>${esc(B1.name)}</b><span>${b.id === 'pet' ? `${b.sweep} of 3 clean sweeps` : `${esc(B1.bar)} ${Math.ceil(b.hp * 100)}%`}</span><em>${Math.max(0, Math.ceil(X.STAY - b.t))} s left</em><i><u style="width:${b.hp * 100}%"></u></i>`;
  }
  function roleKey() { const b = C.nearBase(S); if (b) { if (card === b.id) closeCard(); else openCard(b.id); } }
  function quiet() { if (S.boss && S.boss.id === 'pet') { if (C.hush(S)) Snd.tone(300, 120, .4, 'sine', .1); return; } const b = C.nearBase(S); if (b) C.toggleLow(S, b.id); }
  $('abil').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); if (b.dataset.k === 'plant') plantBtn = true; });
  $('abil').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (k === 'plant') return; if (k === 'role') roleKey(); else if (k === 'low') quiet(); else use(k); });

  // ---------------------------------------------------------------- body map
  let mapBase = null; const mapT = () => { const k = Math.min(mp.width * .7 / M.W, mp.height / M.H); return { k, ox: mp.width - M.W * k, oy: (mp.height - M.H * k) / 2 }; };
  // the next patient: the same body, smaller, filling from the feet as you reach it
  let packs = []; const nextT = () => { const t = mapT(), w = t.ox - 6 * dpr, k = Math.min(w / (M.W * .92), mp.height * .62 / M.H); return { k, ox: (w - M.W * k) / 2 + 1 * dpr, oy: mp.height * .56 - M.H * k / 2 }; };
  const limbs = (c, col, w) => { c.lineCap = 'round'; c.strokeStyle = col; for (const l of M.LIMBS) { c.lineWidth = l[4] * 2 + (w || 0); c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2] + .1, l[3] + .1); c.stroke(); } };
  let nextIn = null, nextOut = null, nextPop = 0, shownT = 0;
  function drawNext() {
    const t = nextT(), c = mg, y = v => t.oy + v * t.k;
    if (!nextIn) { [nextOut, nextIn] = [['rgba(120,170,230,.45)', '#121a30'], ['#1fae88', '#35e0b0']].map(p => { const n = document.createElement('canvas'); n.width = mp.width; n.height = mp.height; const g = n.getContext('2d'); g.setTransform(t.k, 0, 0, t.k, t.ox, t.oy); limbs(g, p[0], 190); limbs(g, p[1], 0); return n; }); }
    shownT += (S.trans - shownT) * .12; if (Math.abs(S.trans - shownT) > 30) shownT = S.trans; nextPop = Math.max(0, nextPop - .08);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(nextOut, 0, 0); const top = y(M.H * (1 - shownT / 100) - 60 + 60 * shownT / 100 * 2), wv = still ? 0 : 1.6 * dpr;
    c.save(); c.beginPath(); c.moveTo(0, mp.height); for (let x = 0; x <= t.ox + M.W * t.k; x += 3 * dpr) c.lineTo(x, top + Math.sin(x / (5 * dpr) + T * 2.4) * wv); c.lineTo(t.ox + M.W * t.k, mp.height); c.clip(); c.drawImage(nextIn, 0, 0); c.restore();
    const cx = t.ox + M.W * t.k / 2, sm = W < 820; c.textAlign = 'center'; c.fillStyle = '#d9fff0'; c.font = `700 ${(sm ? 13 : 17) * (1 + nextPop * .3) * dpr}px Sora,sans-serif`; c.fillText(Math.floor(S.trans) + '%', cx, y(0) - 9 * dpr);
    c.fillStyle = '#a9b6d6'; c.font = `600 ${(sm ? 10.5 : 12) * dpr}px Inter,sans-serif`; c.fillText('Next', cx, y(M.H) + (sm ? 13 : 17) * dpr); c.fillText('patient', cx, y(M.H) + (sm ? 25 : 32) * dpr);
  }
  // each escape crosses from the base that sent it to the next patient
  function drawPacks() {
    const c = mg, a = mapT(), b = nextT(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const p of packs) { const n = M.NICHE[p.id], x0 = a.ox + n.x * a.k, y0 = a.oy + n.y * a.k, x1 = b.ox + M.W * b.k / 2, y1 = b.oy + M.H * b.k * .45, u = Math.min(1, p.t / 1.1); for (let i = 0; i < p.n; i++) { const v = Math.max(0, Math.min(1, u * 1.35 - i * .06)); if (v <= 0 || v >= 1) continue; const e = v * v * (3 - 2 * v); c.fillStyle = p.n > 5 ? '#eafff7' : '#35e0b0'; c.beginPath(); c.arc(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - Math.sin(e * 3.14) * (14 + i * 2) * dpr, (p.n > 5 ? 2.5 : 1.9) * dpr, 0, 7); c.fill(); } }
  }
  function drawMap() {
    const t = mapT(), k = t.k;
    if (!mapBase) {
      mapBase = document.createElement('canvas'); mapBase.width = mp.width; mapBase.height = mp.height; const c = mapBase.getContext('2d'); c.setTransform(k, 0, 0, k, t.ox, t.oy); c.lineCap = 'round';
      for (const [w, col] of [[70, 'rgba(120,170,230,.35)'], [0, '#141a30']]) for (const l of M.LIMBS) { c.strokeStyle = col; c.lineWidth = l[4] * 2 + w; c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2] + .1, l[3] + .1); c.stroke(); }
      for (const o of M.ORGANS) { c.fillStyle = `rgba(${o.hue.map(v => Math.round(v * 255)).join()},.24)`; c.beginPath(); c.ellipse(o.x, o.y, o.rx, o.ry, 0, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(224,50,80,.75)'; for (const v of M.SEGS) { c.lineWidth = v.r * .85; c.beginPath(); c.moveTo(v.x1, v.y1); c.lineTo(v.x2, v.y2); c.stroke(); }
    }
    const c = mg; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, mp.width, mp.height); c.drawImage(mapBase, 0, 0); c.setTransform(k, 0, 0, k, t.ox, t.oy); const u = dpr / k;
    for (const f of S.doses) { const p = C.doseAt(f); c.strokeStyle = c.fillStyle = '#d3a0ff'; if (p.reach < 0) { c.beginPath(); c.arc(p.x, p.y, 4 * u, 0, 7); c.fill(); } else { c.lineWidth = 3 * u; for (const v of M.SEGS) { const q = (p.reach - v.d0) / 900; if (q < 0 || q > 1) continue; c.globalAlpha = 1 - q; c.beginPath(); c.moveTo(v.x1, v.y1); c.lineTo(v.x2, v.y2); c.stroke(); } c.globalAlpha = 1; } }
    if (S.auto && S.auto.length) { c.strokeStyle = 'rgba(53,224,176,.8)'; c.lineWidth = 1.6 * u; c.setLineDash([4 * u, 3 * u]); c.beginPath(); c.moveTo(S.sw.x, S.sw.y); for (const p of S.auto) c.lineTo(p[0], p[1]); c.stroke(); c.setLineDash([]); }
    for (const n of M.NICHES) {
      const b = S.bases[n.id], on = b && b.n > 0, r = on ? (2.6 + b.n / 30) * u : 1.9 * u;
      c.beginPath(); c.arc(n.x, n.y, r, 0, 7); if (on) { c.fillStyle = b.low ? '#3c8f79' : '#35e0b0'; c.fill(); } else { c.lineWidth = 1.1 * u; c.strokeStyle = b && b.sleep > 0 ? '#ffc83d' : 'rgba(160,205,255,.85)'; c.stroke(); }
      if (on && C.roleOf(b)) roleIcon(c, C.roleOf(b), n.x, n.y - r - 6.5 * u, 11 * u);
      if (card === n.id) { c.lineWidth = 1.5 * u; c.strokeStyle = '#fff'; c.beginPath(); c.arc(n.x, n.y, r + 2.6 * u, 0, 7); c.stroke(); }
      if (on && S.intents.some(i => i.target === n.id)) { c.strokeStyle = '#c98bff'; c.lineWidth = 1.6 * u; c.beginPath(); c.arc(n.x, n.y, r + (4 + 2 * Math.sin(T * 6)) * u, 0, 7); c.stroke(); }
    }
    for (const d of C.doors(S)) { c.fillStyle = '#ff8a5c'; c.save(); c.translate(d.x, d.y); c.rotate(.785); c.fillRect(-1.7 * u, -1.7 * u, 3.4 * u, 3.4 * u); c.restore(); }
    for (const a of S.cells) { if (a.t < 0) continue; c.fillStyle = a.k === 'm' ? 'rgba(140,155,255,.8)' : '#ff8a2b'; c.fillRect(a.x - .9 * u, a.y - .9 * u, 1.8 * u, 1.8 * u); }
    if (S.carrier) { const n = M.NICHE[S.carrier.id]; c.strokeStyle = '#7ef5c8'; c.lineWidth = 2 * u; for (const f of [0, .5]) { const g = (T * .8 + f) % 1; c.globalAlpha = 1 - g; c.beginPath(); c.arc(n.x, n.y, (3 + g * 13) * u, 0, 7); c.stroke(); } c.globalAlpha = 1; }
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = u; c.strokeRect(V.x - W / V.z / 2, V.y - H / V.z / 2, W / V.z, H / V.z);
    if (S.sw.down <= 0) { c.fillStyle = '#fff'; c.beginPath(); c.arc(S.sw.x, S.sw.y, 2.7 * u, 0, 7); c.fill(); c.strokeStyle = '#35e0b0'; c.lineWidth = 1.5 * u; c.beginPath(); c.arc(S.sw.x, S.sw.y, (4.5 + Math.sin(T * 4)) * u, 0, 7); c.stroke(); }
    if (S.boss) { const b = S.boss; c.strokeStyle = '#ff5c5c'; c.fillStyle = '#ff5c5c'; c.lineWidth = 2 * u;
      if (b.id === 'pet') { if (b.st === 'sweep') { c.strokeStyle = '#8fe4ff'; c.beginPath(); c.moveTo(0, b.y); c.lineTo(M.W, b.y); c.stroke(); } }
      else if (b.id === 'infusion') { for (const i of X.KID) { const n = M.NICHE[i]; c.strokeStyle = '#ffc83d'; c.beginPath(); c.arc(n.x, n.y, (6 + Math.sin(T * 5)) * u, 0, 7); c.stroke(); } if (b.r > 0) { c.strokeStyle = 'rgba(190,110,255,.9)'; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.stroke(); } }
      else { c.beginPath(); c.arc(b.x, b.y, 3.6 * u, 0, 7); c.fill(); c.beginPath(); c.arc(b.x, b.y, (7 + 2 * Math.sin(T * 6)) * u, 0, 7); c.stroke(); } }
    drawNext(); drawPacks();
  }
  mp.addEventListener('click', e => {
    const r = mp.getBoundingClientRect(), t = mapT(), x = ((e.clientX - r.left) * dpr - t.ox) / t.k, y = ((e.clientY - r.top) * dpr - t.oy) / t.k;
    if (x < -200) return;
    const n = M.NICHES.slice().sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]; if (n) openCard(n.id);
  });
  // one icon per role, used on the card, over the base and on the map
  const PATHS = {}; for (const id in B.ROLES) PATHS[id] = new Path2D(B.ROLES[id].icon);
  function roleIcon(c, id, x, y, size) { const k = size / 24; c.save(); c.translate(x - size / 2, y - size / 2); c.scale(k, k); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(3,5,12,.85)'; c.lineWidth = 6; c.stroke(PATHS[id]); c.fillStyle = c.strokeStyle = B.ROLES[id].c; c.lineWidth = 2.4; if (id === 'decoy') c.stroke(PATHS[id]); else c.fill(PATHS[id]); if (id === 'nursery') { c.strokeStyle = 'rgba(3,5,12,.8)'; c.lineWidth = 1.6; c.stroke(PATHS[id]); } c.restore(); }
  const roleSvg = id => `<svg viewBox="0 0 24 24" aria-hidden="true" style="color:${B.ROLES[id].c}"><path d="${B.ROLES[id].icon}" fill="${id === 'decoy' ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="${id === 'decoy' ? 2.2 : 0}" stroke-linecap="round"/></svg>`;
  const tired = b => b.role === 'decoy' && !b.low && C.worn(b);
  // the four roles a base can have. Tapping the one it has puts it back to an ordinary base.
  function rolePicker(b, n) {
    const now = C.roleOf(b), few = b.n < C.ROLE_N;
    const why = b.next && !b.low ? `Changing to ${B.ROLES[b.next.role].name.toLowerCase()}: ${Math.ceil(b.next.t)} s` : tired(b) ? `Decoy worn out. Works again after ${Math.max(1, Math.ceil(C.REST - (S.t - b.foolT)))} s without a squad` : few ? `Needs ${C.ROLE_N} cells. A reservoir needs none` : n.surface ? 'On an open surface: nursery or reservoir' : now ? 'Tap it again for an ordinary base' : 'What is this base for?';
    return `<div class="roles"><p>${why}</p>${Object.keys(B.ROLES).map(id => { const r = B.ROLES[id], on = now === id, nx = b.next && !b.low && b.next.role === id, off = !on && !nx && id !== 'reservoir' && (few || (n.surface && id !== 'nursery')); return `<button data-role="${id}" class="${on ? 'on' : nx ? 'next' : ''}" aria-pressed="${on}" style="--c:${r.c}" ${off ? 'disabled' : ''}>${roleSvg(id)}<b>${esc(r.name)}</b><span>${esc(r.gain)}</span><em>${esc(r.cost)}</em></button>`; }).join('')}</div>`;
  }
  let cardHtml = '', held = false;   // while a press is under way the card is left alone, or the click would be lost
  $('card').addEventListener('pointerdown', () => { held = true; }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { held = false; }));
  function openCard(id) { card = id; renderCard(); $('card').classList.add('on'); }
  function closeCard() { card = null; $('card').classList.remove('on'); }
  function goTo(id) { const n = M.NICHE[id]; S.auto = C.path(S, n.x, n.y); lastDest = id; closeCard(); }
  const lvl = (v, m, c) => `<i><u style="width:${Math.min(100, Math.round(v / m * 100))}%;background:${c}"></u></i>`;
  function renderCard() {
    if (!card) return; const n = M.NICHE[card], b = S.bases[card], on = b && b.n > 0, home = M.HOME[S.org].includes(card), at = C.nearBase(S);
    const html = `<button id="cardx" aria-label="Close">×</button><h3>${esc(n.name)}</h3><p class="dx">${on ? `${C.STAGE[C.stageOf(b)]}, ${Math.round(b.n)} of ${n.cap}. Costs the patient ${Math.round(((S.why ? S.why.by : []).find(x => x.id === card) || { v: 0 }).v)}% a minute` : b && b.sleep > 0 ? `Sleepers wake in ${Math.ceil(b.sleep)} s` : b && b.ban > 0 ? `Cleared. Open again in ${Math.ceil(b.ban)} s` : esc(n.dx)}</p>
      <p class="perk">${esc(n.perk)}${home ? '. Your species does well here' : ''}</p><div class="m">Spreads${lvl(n.shed, 1, 'var(--bug)')}Harms patient${lvl(n.harm, 2.4, 'var(--blood2)')}Defences reach${lvl(n.surface ? 0 : n.blood, 1.1, 'var(--neut)')}Growth${lvl(n.grow - .4, 1, 'var(--gold)')}</div>
      <div class="row"><button class="cb go" data-a="go">Go there</button>${on ? `<button class="cb" data-a="take" ${b.n >= 14 && at && at.id !== card ? '' : 'disabled'}>Lead from here</button>` : ''}</div>${on ? rolePicker(b, n) : ''}<p class="bio">${esc(on && C.roleOf(b) ? B.ROLES[C.roleOf(b)].bio : n.bio)}</p>`;
    if (html !== cardHtml && !held) { cardHtml = html; $('card').innerHTML = html; }
  }
  $('card').addEventListener('click', e => { held = false; if (e.target.id === 'cardx') return closeCard(); const rb = e.target.closest('[data-role]'); if (rb) { const b = S.bases[card], id = rb.dataset.role; if (id === 'reservoir') C.toggleLow(S, card); else C.setRole(S, card, C.roleOf(b) === id || (b.next && b.next.role === id && !b.low) ? null : id); Snd.divide(); renderCard(); return; } const a = e.target.closest('[data-a]'); if (!a) return; const id = card; if (a.dataset.a === 'go') goTo(id); if (a.dataset.a === 'take') { if (C.takeOver(S, id)) { closeCard(); } } });

  // ---------------------------------------------------------------- chart: EMR, LIS, biology
  const TAGN = { vital: 'Observations', med: 'Medication', note: 'Note', dx: 'Problem', img: 'Imaging', nurse: 'Nursing', op: 'Procedure' }, STN = { collected: 'Collected', gram: 'Gram stain', growth: 'Growth', id: 'Identified', sens: 'Final' };
  const rec = (r, tag, cls) => `<div class="rec"><time>${esc(r.at)}</time><div>${tag ? `<span class="tag ${cls}">${esc(tag)}</span>` : ''}<p>${esc(r.text)}</p>${r.bio ? `<details><summary>Why this happens</summary><p>${esc(r.bio)}</p></details>` : ''}</div></div>`;
  function renderLab() {
    const b = $('labbody'), sc = M.SCENARIOS[S.scen];
    if (labTab === 'emr') b.innerHTML = `<h4>${esc(LV.hosp)}. ${esc(LV.host)}</h4>` + mar() + S.emr.slice().reverse().map(r => rec(r, TAGN[r.kind] || 'Note', 't-' + r.kind)).join('');
    else if (labTab === 'lis') { const D = S.doc, w = ['the Gram stain', 'growth', 'identification', 'susceptibilities'];
      b.innerHTML = `<p class="pend">${D.stage < 0 ? 'No specimen has been sent.' : D.stage >= 4 ? 'Report final.' : `${esc(sc.specimen)} in progress. Waiting for ${w[D.stage]}.`}</p>` + (D.ast ? `<h4>Susceptibility report (AST), isolate ${D.cultures}</h4><table><tr><th>Drug</th><th>Class</th><th>Result</th></tr>${D.ast.map(x => `<tr><td>${esc(B.DRUGS[x.d].name)}</td><td class="mut">${esc(B.DRUGS[x.d].cls)}</td><td><span class="sir ${x.r}">${x.r}</span> <span class="mut">${esc(x.why)}</span></td></tr>`).join('')}</table>` : '') + S.lis.slice().reverse().map(r => rec(r, STN[r.kind], 'st-' + r.kind)).join(''); }
    else b.innerHTML = `<h4>${esc(ORG.name)}</h4><p style="color:var(--mut);font-size:14px">${esc(ORG.blurb)}</p><table>${[['Home', ORG.home], ['Size', ORG.micro.size], ['Arrangement', ORG.micro.arrange], ['Motility', ORG.micro.motility], ['Doubling', ORG.micro.doubling], ['Resembles', C.resembles(S)], ['Complement', c3why()]].map(([k, v]) => `<tr><td class="mut">${k}</td><td>${esc(v)}</td></tr>`).join('')}</table><h4>Your genes</h4>` + S.traits.map(id => { const t = B.traitFor(ORG, id); return rec({ at: '', text: `${t.name} (${t.gene}). ${t.eff}.`, bio: t.bio }); }).join('') + `<h4>What has happened</h4>` + S.log.slice().reverse().slice(0, 40).map(r => rec(r)).join('');
  }
  // medication administration record: what is prescribed, and when each dose went in
  function mar() {
    const D = S.doc; if (!D.mar.length) return ''; const l = [...new Set(D.mar.map(m => m.d))].reverse();
    return `<h4>Medicines given (MAR)</h4><table class="mar"><tr><th>Drug</th><th>Last doses</th></tr>${l.map(d => `<tr><td>${esc(B.DRUGS[d].name)}<br><span class="mut">${esc(B.DRUGS[d].iv)} IV, every ${B.DRUGS[d].q} h${D.drugs.includes(d) ? '' : '. Stopped'}</span></td><td>${D.mar.filter(m => m.d === d).slice(-3).map(m => esc(m.at)).join('<br>')}</td></tr>`).join('')}</table>`;
  }
  function openLab(on) { if (!S) return; $('lab').classList.toggle('on', on); $('labbtn').setAttribute('aria-pressed', on); if (on) renderLab(); }
  for (const t of ['emr', 'lis', 'bio']) $('tab-' + t).addEventListener('click', () => { labTab = t; for (const u of ['emr', 'lis', 'bio']) $('tab-' + u).setAttribute('aria-selected', u === t); renderLab(); });
  $('labclose').addEventListener('click', () => openLab(false)); $('labbtn').addEventListener('click', () => openLab(!$('lab').classList.contains('on')));

  // ---------------------------------------------------------------- genes
  function renderDraft() {
    if (!S.draft) { $('draft').classList.remove('on'); return; }
    $('dsub').textContent = S.doc.on ? `The patient is on ${C.names(S.doc.drugs)}. The game is paused.` : 'Each one changes what you can do. The game is paused.';
    $('dcards').innerHTML = S.draft.map(id => { const t = B.traitFor(ORG, id), a = C.answers(S, id), sk = t.eff.startsWith('NEW SKILL'); const tint = t.group === 'resist' ? 'var(--drug2)' : t.group === 'survive' ? 'var(--neut)' : 'var(--bug)';
      return `<button class="mcard g-${t.group}${sk ? ' new' : ''}" data-pick="${id}">${a ? `<em class="ans" style="font-style:normal">Beats ${esc(B.DRUGS[a].name)}</em>` : sk ? '<em class="ans" style="font-style:normal;background:var(--gold)">New skill</em>' : ''}<svg class="ic" viewBox="0 0 62 62" style="color:${tint}" aria-hidden="true">${TICON[id] || GICON[t.group]}</svg><b>${esc(t.name)}</b><span class="gene">${esc(t.gene)}</span><p>${esc(t.eff.replace('NEW SKILL: ', '').replace(/^./, c => c.toUpperCase()))}.</p>${pairOf(id)}</button>`; }).join('');
    $('reroll').disabled = !!S.swapped; $('draft').classList.add('on');
  }
  // what this gene would unlock with one you already carry
  function pairOf(id) { const d = B.DUOS.find(d => d.need.includes(id) && d.need.every(g => g === id || S.traits.includes(g))); return d ? `<span class="duo"><b>Pair: ${esc(d.name)}</b> ${esc(d.eff)}.</span>` : ''; }
  function takeCard(id) { if (C.pick(S, id)) { Snd.gene(); renderDraft(); renderAbil(true); } }
  $('dcards').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) takeCard(b.dataset.pick); });
  $('reroll').addEventListener('click', () => { if (C.reroll(S)) renderDraft(); });

  // ---------------------------------------------------------------- readouts
  let abKey = '';
  function renderAbil(force) {
    const sk = C.skills(S), nb = C.nearBase(S), pet = S.boss && S.boss.id === 'pet', key = sk.map(k => k.id).join() + (nb ? nb.low : 'x') + (S.boss ? S.boss.id : '') + (W < 820);
    if (force || key !== abKey) { abKey = key; $('abil').innerHTML = `<button class="ab plant" data-k="plant"><b>Plant base</b><span>${matchMedia('(pointer:coarse)').matches ? 'hold' : 'hold Space'}</span></button>` + sk.map((k, i) => `<button class="ab" data-k="${k.id}" title="${esc(k.eff)}"><u></u><b>${esc(k.name)}</b><span>${i + 1}</span></button>`).join('') + (pet ? '<button class="ab on" data-k="low"><b>Quiet all</b><span>Q</span></button>' : nb ? (W >= 820 || !S.boss ? `<button class="ab" data-k="role"><b>${W < 820 ? 'Role' : 'Base role'}</b><span>${W < 820 ? 'choose' : 'R'}</span></button>` : '') + (W >= 820 || S.boss ? `<button class="ab" data-k="low"><b>${nb.low ? 'Wake base' : 'Reservoir'}</b><span>Q</span></button>` : '') : ''); }
    for (const k of sk) { const b = $('abil').querySelector(`[data-k=${k.id}]`), cd = S.skill[k.id]; b.disabled = cd > 0; b.querySelector('u').style.width = 100 - cd / k.cd * 100 + '%'; b.lastElementChild.textContent = cd > 0 ? Math.ceil(cd) + ' s' : sk.indexOf(k) + 1; b.classList.toggle('on', (k.id === 'sign' && S.sw.sign > 0) || (k.id === 'qs' && S.surge > 0)); }
    const p = $('abil').querySelector('.plant'), can = !!S.sw.site && S.sw.n > C.COST + 3; p.classList.toggle('can', can); p.disabled = !can;
  }
  function c3why() { const p = C.ways(S); return `Alternative pathway: always on. Lectin pathway: ${C.has(S, 'capsule') ? 'blind, your capsule hides your sugars' : 'reading your surface sugars'}. Classical pathway: ${p.classical < .05 ? 'waiting for antibody' : `running at ${Math.round(S.ab * 100)}%`}.`; }
  // the three steps, with the ones your genes or your cell wall rule out struck through
  function c3now() {
    const w = S.sw, call = C.calls(S), burst = C.bursts(S), l = [['Tag', w.tag > .02, true], ['Call', w.tag >= C.CALL, call], ['Burst', w.pore > 0, burst]];
    if (innerWidth < 820) { const n = l.filter(x => x[1] && x[2]).pop(); return n ? n[0] : 'None'; }
    return l.map(x => `<em class="c3 ${!x[2] ? 'no' : x[1] ? 'on ' + x[0].toLowerCase() : ''}">${x[0]}</em>`).join('');
  }
  const bar = (v, c) => `<i><u style="width:${Math.max(0, Math.min(100, v))}%;background:${c}"></u></i>`;
  function renderUI() {
    const lb = C.live(S), w = S.sw, dy = C.day(S);
    $('stats').innerHTML = [['Next patient', Math.floor(S.trans) + '%', S.trans, 'var(--bug)', 1], ['This patient', `${Math.ceil(S.health)}%${S.why && Math.abs(S.why.net) >= 1 ? `<em class="${S.why.net < 0 ? 'dn' : 'up'}">${S.why.net < 0 ? '▼' : '▲'}</em>` : ''}`, S.health, S.health < 35 ? 'var(--blood2)' : 'var(--gold)', 1], ...(S.sep > .02 ? [[S.shock ? 'Septic shock' : 'Sepsis', Math.round(S.sep * 100) + '%', S.sep * 100, S.sep >= .6 ? 'var(--blood2)' : S.sep >= .3 ? 'var(--gold)' : 'var(--mut)', 1]] : []), ['Swarm', Math.round(w.n), w.n / C.NMAX * 100, 'var(--bug2)'], ['Complement', c3now(), w.tag * 100, w.pore > 0 ? 'var(--blood2)' : C.calling(S) ? 'var(--call)' : 'var(--gold)', 1], ['Next gene', Math.floor(Math.min(1, S.dna / S.need) * 100) + '%', S.dna / S.need * 100, 'var(--drug2)'], ...(S.sep > .02 ? [] : [['Day', dy, S.t / C.STAY * 100, 'var(--mut)']])]
      .map(a => `<div class="st${a[4] ? ' wide' : ''}"><span>${innerWidth < 820 ? { 'Next patient': 'Next pt', 'This patient': 'This pt', 'Next gene': 'Gene', 'Complement': 'C3' }[a[0]] || a[0] : a[0]}</span><b>${a[1]}</b>${bar(a[2], a[3])}${a[0] === 'This patient' ? '<s title="Best range: 40 to 60%"></s>' : ''}</div>`).join('');
    const cr = S.carrier, cw = cr && M.WAYS[cr.way];
    $('intents').innerHTML = (cr ? `<button class="intent way" data-way="${cr.id}">WAY OUT: ${esc(cw.carrier.toUpperCase())}, ${esc(M.NICHE[cr.id].name.toUpperCase())}<em>${Math.max(0, Math.ceil(cr.life - cr.t))} s</em></button>` : '') + S.intents.slice().sort((a, b) => a.at - b.at).slice(0, cr && W < 820 ? 1 : 2).map(i => { const l = Math.max(0, Math.ceil(i.at - S.t)); return `<div class="intent ${['empiric', 'targeted', 'escalate'].includes(i.kind) ? 'med' : i.kind === 'boss' ? 'boss' : ''} ${l < 6 ? 'near' : ''}">${esc(i.label)}<em>${l} s</em></div>`; }).join('') + nextDose(cr);
    const steps = [['Plant your first base', S.stat.founded > 0, 'Steer onto the dashed ring and hold ' + (coarse() ? 'Plant base.' : 'Space.')], ['Tear into a blood vessel', !!S.saidB, 'Push against a red vessel and keep pushing. It takes a few seconds, 14 cells to break in, and costs you 4.'], ['Hold three bases at once', S.stat.best >= 3, 'Pick a small ring on the body map and choose Go there. Plant when you arrive.'], ['Send your first cells to the next patient', S.stat.rides > 0, cr ? `Go to ${cw.it} at your ${nm(cr.id)} base and stay in the green ring for 2 seconds.` : 'A glove, cough, urine bag or bedpan will come to one of your bases. Watch for the green alert.'], ['Make the patient ill: below 70%', S.health < 70, 'Let your bases grow. An ill patient coughs, leaks and is handled more, so more of you gets out.'], ['Get the next patient to 100% before this one dies', false, 'Keep meeting the green alerts. Keep This patient near 40 to 60%, the marked part of the bar: ill enough to spread you, well enough to live.']]; let now = steps.findIndex(x => !x[1]);
    renderBoss(); if (S.boss) { const B1 = X.BOSSES[S.boss.id]; $('goals').innerHTML = `<h2>${esc(B1.name)}</h2><ul class="bl"><li class="now">${esc(B1.weak)}</li></ul><div class="out"><p>${esc(B1.does)}</p><p><b>You spread at a third of the speed while it is here. Beat it for a gene and +8%.</b></p></div>`; }
    else $('goals').innerHTML = `<h2>Level ${S.level + 1}: ${esc(LV.hosp)}</h2>${S.lv.room ? `<p class="room">Single room free on day ${S.lv.room + 1}. Today is day ${C.day(S)}.</p>` : ''}<ul>${steps.map((x, i) => `<li class="${x[1] ? 'done' : i === now ? 'now' : ''}"><span>${esc(x[0])}${i === now ? `<small>${esc(x[2])}</small>` : ''}</span></li>`).join('')}</ul>` + whyNow() + outNow(lb);
    const c = coach(lb); $('coach').textContent = c; $('coach').style.display = c ? '' : 'none';
    renderAbil(); drawMap(); if (card) renderCard(); $('goals').style.visibility = '';
  }
  // the next dose due, when nothing more urgent needs the space
  function nextDose(cr) {
    const D = S.doc; if (!D.on || S.intents.filter(i => i.kind !== 'room').length > (W < 820 ? 0 : 1) || ((cr || S.boss) && W < 820)) return '';
    const d = D.drugs.slice().sort((a, b) => D.due[a] - D.due[b])[0]; return `<div class="intent dose">${esc(B.DRUGS[d].name)}, every ${B.DRUGS[d].q} h<em>${Math.max(0, Math.ceil(D.due[d] - S.t))} s</em></div>`;
  }
  // why the patient is getting better or worse
  const OTHER = { sepsis: ['Sepsis', 'sepsis', 'Get out of the blood and stay out until the Sepsis bar falls.', 'Next time get out of the blood sooner.'],
    immune: ['Confused immune cells', 'confused immune cells', 'They burn out in under half a minute.', 'Your superantigen set immune cells on the body itself.'] };
  const cname = k => OTHER[k] ? OTHER[k][1] : `your ${nm(k)} base`;
  const culprit = x => OTHER[x.id] ? OTHER[x.id][0] : M.NICHE[x.id].name + (S.bases[x.id].role === 'toxin' && !S.bases[x.id].low ? ', toxin' : '');
  function whyNow() {
    const y = S.why; if (!y || !y.by.length) return ''; const n = Math.round(y.net), top = y.by.filter(x => x.v >= .5);
    return `<div class="out why"><div><b>This patient</b><span class="${n < 0 ? 'dn' : 'up'}">${n < 0 ? `▼ ${-n}%/min` : n > 0 ? `▲ ${n}%/min` : 'steady'}</span></div>` + (n < 0 && top[0] ? `<p class="top">Mostly ${esc(culprit(top[0]))}</p>` : '') + top.slice(0, 3).map(x => `<div class="w"><span>${esc(culprit(x))}</span><span class="dn">−${Math.round(x.v)}</span></div>`).join('') + `<div class="w"><span>Healing${S.icu ? ' and intensive care' : ''}</span><span class="up">+${Math.round(y.heal)}</span></div></div>`;
  }
  // how to stop the biggest harm. Tapping a quiet base would wake it, so advise on the worst one still awake
  function relief() {
    const by = S.why.by, x = by[0]; if (OTHER[x.id]) return OTHER[x.id][2];
    const y = by.find(q => !OTHER[q.id] && !S.bases[q.id].low); if (!y) return 'Your bases are all quiet already. Give the patient time to heal.';
    return (y === x ? 'Pick it on the map and ' : `It is already quiet, so pick your ${nm(y.id)} base instead and `) + (S.bases[y.id].role === 'toxin' ? 'turn Toxin factory off, or make it a reservoir.' : 'make it a reservoir.');
  }
  // what is getting out right now, from where, and how much illness helps
  function outNow(lb) {
    const l = lb.filter(b => b.rate > 0).sort((a, b) => b.rate - a.rate); if (!l.length) return lb.length ? '<div class="out"><b>Nothing is getting out.</b> Plant where you can reach the outside.</div>' : '';
    return `<div class="out"><div><b>Getting out</b><span>${(S.dtr * 60).toFixed(1)}%/min</span></div>` + l.slice(0, 3).map(b => `<div class="w"><span>${esc(M.NICHE[b.id].name)}, ${M.WAYS[M.NICHE[b.id].way].name.toLowerCase()}</span><span>${(b.rate * 60).toFixed(1)}</span></div>`).join('') + `<div class="ill"><span>Patient’s illness</span><span>×${C.illness(S).toFixed(1)}</span></div></div>`;
  }
  $('intents').addEventListener('pointerdown', e => { const b = e.target.closest('[data-way]'); if (b) { e.preventDefault(); goTo(b.dataset.way); } });
  // one line of advice, the most urgent first
  function coach(lb) {
    const w = S.sw, touch = matchMedia('(pointer:coarse)').matches, hold = touch ? 'Hold Plant base' : 'Hold Space';
    if (S.over) return ''; if (w.down > 0) return 'Your swarm is gone. The strongest base is sending out a new one.';
    if (S.boss) { if (w.n < 13 && lb.length && !['phage', 'pet'].includes(S.boss.id)) return 'Your swarm is thin. Pull back to a base and refill it.'; if (S.boss.id === 'phage') { const nb = C.nearBase(S); if (nb && nb.low && !S.boss.ph.some(p => p.go)) return 'That wave was wasted. Wake the base to draw in the next.'; } const far = hyp(S.boss.x - w.x, S.boss.y - w.y) > 1100 && ['maggot', 'drain', 'plasma'].includes(S.boss.id) || S.boss.id === 'infusion' && !X.KID.some(i => hyp(M.NICHE[i].x - w.x, M.NICHE[i].y - w.y) < 900); return X.tip(S) + (S.boss.id === 'pet' && S.boss.n ? touch ? ' Tap Quiet all.' : ' Press Q.' : far && !S.auto ? touch ? ' Tap the red bar to go there.' : ' Press B to go there.' : ''); }
    const scan = S.intents.find(i => i.kind === 'scan'); if (scan && S.bases[scan.target] && !S.bases[scan.target].low && scan.at - S.t < 14) return `A scan is about to find your ${nm(scan.target)} base. Pick it on the map and make it a reservoir, or lose most of it.`;
    if (S.intents.some(i => i.kind === 'hunt') && C.lurker(S)) return 'They are searching for a hidden source. A reservoir that has been quiet too long will be found: keep it awake until they have looked.';
    const op = S.intents.find(i => i.kind === 'source'), ob = op && S.bases[op.target]; if (ob && ob.n > 0 && (op.at - S.t < 9 || op.lead - (op.at - S.t) < 9)) return `Surgeons are coming for your ${nm(op.target)} base and hiding will not stop them. Plant somewhere else, or wait beside it and leave with the cells that get out.`;
    if (S.carrier) { const n = M.NICHE[S.carrier.id], c = S.carrier, lf = c.life - c.t, d = hyp(n.x - w.x, n.y - w.y);
      if (d < 250) return w.n > 10 ? `Stay in the green ring. Your cells are about to ${M.WAYS[c.way].get}.` : 'Your swarm is too thin to send anyone. Wait to refill.';
      if (!S.stat.rides || lf > 6) return `${wayNow(c)}. ` + (S.auto && lastDest === c.id ? 'On your way.' : `Go there and some of you will reach the next patient.${touch ? ' Tap the green alert.' : ' Press F.'}`); }
    if (S.health < 40 && S.why && S.why.net < -1 && S.why.by[0]) return `The patient is ${S.health < 25 ? 'dying' : 'failing'}, mostly from ${cname(S.why.by[0].id)}. ${relief()}`;
    if (w.tag > .8) return C.bursts(S) ? (w.pore >= 1 ? 'Pores are bursting your cells. Get beside a base now to shed complement.' : 'Complement will soon punch holes in you. Rest beside a base to shed it.') : C.calls(S) ? 'Complement has tagged you and is calling neutrophils. Rest beside a base to shed it.' : 'Complement has tagged you. Rest beside a base to shed it.';
    if (w.n < 16 && lb.length) return 'Your swarm is thin. Rest beside a base to refill it.';
    if (w.netted) return 'Caught in a web of neutrophil DNA. Push through it.';
    if (w.thin && S.t - w.thin < 2) return `You need ${C.NEED} cells to break into a vessel. Refill beside a base.`;
    if (w.wall > .04) return w.inV ? 'Keep pushing to break out.' : 'Keep pushing: the vessel wall is cracking.';
    if (w.site && w.n <= C.COST + 3) return 'A base costs 12 cells. Refill beside another base first.';
    if (w.site) return `${hold} to plant a base in the ${nm(w.site)}. ${M.NICHE[w.site].perk}.`;
    if (S.shock) return w.inV ? 'Septic shock: the patient is dying. Get out of the blood now.' : 'Septic shock: the patient is dying. Stay out of the blood until it passes.';
    if (S.sep > .45) return w.inV ? 'Sepsis is building while you are in the blood. Break out into tissue.' : 'Let the sepsis settle before you go back into the blood.';
    if (!S.stat.founded) return 'Steer onto the dashed ring, then plant your first base.';
    if (!S.saidB) return 'Your base grows on its own now. Push into a red vessel: it is the road to every organ.';
    if (lb.length < 3) return 'Choose a dashed ring on the body map and go there. While you travel, squads go for your loudest base.';
    const at = lb.map(b => [b, S.cells.filter(c => c.tgt === b.id && c.st === 'fight').length]).sort((a, b) => b[1] - a[1])[0];
    if (at && at[1] >= 4) return `${at[1]} neutrophils are at your ${nm(at[0].id)} base. ${C.skills(S).some(k => k.id === 'toxin') ? 'Use Toxin blast beside them, or' : 'You cannot kill them by touch, so'} use the time to plant somewhere else.`;
    if (S.health > 82 && S.t > 200) return 'A well patient spreads little. Grow bases that do harm: they cough, leak and get handled more.';
    if (!lb.some(b => M.NICHE[b.id].shed >= .5)) return 'None of your bases reaches the outside. Plant in the airway, bladder, kidney, gut or skin.';
    return '';
  }
  function toast(kind, text) { toasts.push({ t: 5.5, kind, text }); if (toasts.length > 2) toasts.shift(); drawToasts(); }
  const drawToasts = () => { $('toasts').innerHTML = toasts.map(t => `<div class="toast ${t.kind}">${esc(t.text)}</div>`).join(''); };

  // ---------------------------------------------------------------- what just happened
  function events() {
    for (const e of S.ev) {
      life.event(e, S);
      const seen = e.x !== undefined && Math.abs(e.x - V.x) < W / V.z / 2 && Math.abs(e.y - V.y) < H / V.z / 2;
      if (e.k === 'log' && e.kind !== 'start') toast(e.kind, e.text);
      else if (e.k === 'text') floats.push({ x: e.x, y: e.y, t: 0, text: e.text, c: e.good ? '#7ef5c8' : '#ff9db0' });
      else if (e.k === 'role') { floats.push({ x: e.x, y: e.y - 110, t: 0, text: B.ROLES[e.role].name.toUpperCase(), c: B.ROLES[e.role].c }); Snd.gene(); }
      else if (e.k === 'fooled') floats.push({ x: e.x, y: e.y - 120, t: -.4, text: e.last ? 'SQUAD FOOLED: DECOY WORN OUT' : 'SQUAD FOOLED', c: '#ffb84a' });
      else if (e.k === 'burst') { if (seen) Snd.crackle(.05, .1); }
      else if (e.k === 'hit') { if (e.how === 'drug') { floats.push({ x: e.x, y: e.y - 70, t: 0, text: `−${Math.round(e.n)} CELLS`, c: '#d8b4ff' }); shake = 6; Snd.lyse(); } else { Snd.eaten(); shake = Math.max(shake, 2); } }
      else if (e.k === 'pop') { if (seen && e.how !== 'old') Snd.lyse(); }
      else if (e.k === 'found') { Snd.breach(); shake = 6; } else if (e.k === 'lost' || e.k === 'swarmdead') { Snd.tone(240, 60, .7, 'sawtooth', .1); shake = seen ? 9 : 3; }
      else if (e.k === 'warn') Snd.warn(); else if (e.k === 'dose') { if (seen) Snd.wave(); } else if (e.k === 'holed') { if (seen) Snd.crackle(.05, .1); } else if (e.k === 'pick') Snd.divide(); else if (e.k === 'crew') { floats.push({ x: e.x, y: e.y - 20, t: 0, text: 'REPAIR STOPPED', c: '#ffd98a' }); Snd.divide(); } else if (e.k === 'enter') Snd.breach();
      else if (e.k === 'shed') { packs.push({ id: e.id, t: 0, n: 3 }); if (seen) floats.push({ x: e.x + 90, y: e.y - 50, t: 0, text: `+${e.q.toFixed(1)}% out`, c: '#7ef5c8', s: .82 }); }
      else if (e.k === 'carrier') { Snd.tone(520, 780, .22, 'triangle', .09); Snd.tone(780, 1040, .24, 'triangle', .08, .16); }
      else if (e.k === 'board') { packs.push({ id: e.id, t: 0, n: 14 }); nextPop = 1; floats.push({ x: e.x, y: e.y - 120, t: -.6, text: `${e.n} CELLS ${M.WAYS[e.way].left.toUpperCase()}: +${e.q.toFixed(1)}%`, c: '#eafff7' }); shake = 7; Snd.gene(); Snd.breach(); }
      else if (e.k === 'missed') { if (seen) floats.push({ x: e.x, y: e.y - 90, t: 0, text: `${M.WAYS[e.way].it.toUpperCase()} LEFT WITHOUT YOU`, c: '#ffd98a' }); }
      else if (e.k === 'boss') { showMeet(); Snd.tone(110, 55, 1.1, 'sawtooth', .10); Snd.tone(82, 41, 1.3, 'sawtooth', .08, .12); shake = 9; }
      else if (e.k === 'aim') Snd.tone(300, 620, .22, 'triangle', .07);
      else if (e.k === 'bosshit') { Snd.breach(); shake = 9; }
      else if (e.k === 'bossend') { shake = e.won ? 14 : 4; floats.push({ x: S.sw.x, y: S.sw.y - 150, t: -1.4, text: e.won ? `${X.BOSSES[e.id].name.toUpperCase()} BEATEN` : 'IT GAVE UP AND LEFT', c: e.won ? '#ffd95e' : '#b9c3dd', s: 1.5 }); if (e.won) [392, 523, 659, 784].forEach((f, i) => Snd.tone(f, f, .3, 'triangle', .09, i * .11)); }
      else if (e.k === 'flush' || e.k === 'cutline') { Snd.tone(900, 120, .3, 'sawtooth', .07); if (seen || e.k === 'cutline') shake = 8; }
      else if (e.k === 'bleed') { floats.push({ x: e.x, y: e.y - 60, t: 0, text: 'BLEEDING: HE CANNOT SEE', c: '#ff9db0' }); }
      else if (e.k === 'trap') { Snd.crackle(.06, .12); if (!floats.some(f => f.text === 'WASTED' && f.t < 1.5)) floats.push({ x: e.x, y: e.y - 30, t: .6, text: 'WASTED', c: '#7ef5c8', s: .8 }); }
      else if (e.k === 'lyse') Snd.lyse(); else if (e.k === 'volley') { if (seen) Snd.tone(700, 420, .12, 'square', .03); }
      else if (e.k === 'hush') floats.push({ x: S.sw.x, y: S.sw.y - 110, t: 0, text: e.n ? `${e.n} BASE${e.n > 1 ? 'S' : ''} GONE QUIET` : 'TOO EARLY: THE LIGHT IS FAR OFF', c: e.n ? '#9fd4ff' : '#ffd98a' });
      else if (e.k === 'door') { Snd.crackle(.06, .14); if (seen) floats.push({ x: e.x, y: e.y + 170, t: -1, text: 'WEAK SPOT', c: '#ffb08a' }); }
      else if (e.k === 'sepsis') { Snd.warn(); shake = 5 * e.n; } else if (e.k === 'shock') { shake = 16; Snd.tone(120, 40, 1.4, 'sawtooth', .12); floats.push({ x: S.sw.x, y: S.sw.y - 150, t: -1.2, text: 'SEPTIC SHOCK', c: '#ff5c6c', s: 1.4 }); }
      else if (e.k === 'duo') { const d = B.DUOS.find(d => d.id === e.id); Snd.gene(); floats.push({ x: S.sw.x, y: S.sw.y - 130, t: -1.2, text: `GENE PAIR: ${d.name.toUpperCase()}`, c: '#ffd98a', s: 1.25 }); }
      else if (e.k === 'draft') renderDraft();
      else if (e.k === 'act') toast('base', ['', '', 'Two bases. Keep one alive while you plant the next.', 'Three bases. The hospital will start looking for them.', 'More than half way. Everything is coming for you now.'][e.act]);
      else if (e.k === 'over') { endT = 4; if (e.how === 'cleared') life.burstAll(S); Snd.stopHum(); }
    }
    S.ev.length = 0;
  }

  // ---------------------------------------------------------------- labels drawn over the picture
  function overlay() {
    const c = g2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.lineJoin = 'round';
    const txt = (s, x, y, col, font) => { c.font = font; c.strokeStyle = 'rgba(3,5,12,.88)'; c.lineWidth = 4; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    if (S.auto && S.auto.length) { c.strokeStyle = 'rgba(126,245,200,.55)'; c.lineWidth = 2.5; c.setLineDash([3, 11]); c.lineCap = 'round'; c.beginPath(); let p = toScr(S.sw.x, S.sw.y); c.moveTo(p[0], p[1]); for (const a of S.auto.slice(0, 30)) { p = toScr(a[0], a[1]); c.lineTo(p[0], p[1]); } c.stroke(); c.setLineDash([]); }
    const put = [], top = (W < 820 ? 150 : 96) + (S.boss ? 58 : 0), right = W < 820 ? 176 : W < 1081 ? 242 : 312, left = 24;
    for (const n of M.NICHES) {
      const b = S.bases[n.id], on = b && b.n > 0, isC = S.carrier && S.carrier.id === n.id, [x, y] = toScr(n.x, n.y), vis = x > -60 && x < W + 60 && y > -60 && y < H + 60, off = on ? (26 + 10 * Math.sqrt(b.n)) * V.z + 22 : 118 * V.z;
      if (vis) {
        if (y - off < (W < 820 ? 145 : 88) || (W >= 820 && x > W - right - 20 && y - off > H - right - 20)) continue;   // behind the readouts or the map
        txt(n.name, x, y - off, on ? '#d9fff0' : '#cfe6ff', '700 14px Sora,sans-serif');
        if (on) { const bw = 84; c.fillStyle = 'rgba(3,5,12,.75)'; c.fillRect(x - bw / 2 - 1, y - off + 6, bw + 2, 7); c.fillStyle = b.low ? '#5a8f82' : '#35e0b0'; c.fillRect(x - bw / 2, y - off + 7, bw * Math.min(1, b.n / n.cap), 5); if (b.sh > 0) { c.fillStyle = '#8fe4ff'; c.fillRect(x - bw / 2, y - off + 13, bw * Math.min(1, b.sh / Math.max(1, b.shMax)), 3); } const rl = C.roleOf(b), t2 = b.next && !b.low ? `${B.ROLES[b.next.role].name} in ${Math.ceil(b.next.t)} s` : tired(b) ? 'Decoy, worn out' : rl ? B.ROLES[rl].name : ''; if (rl) roleIcon(c, rl, x, y - off - 25, 22); if (t2) txt(t2, x, y - off + 28, rl ? B.ROLES[rl].c : '#cfe6ff', '600 12px Inter,sans-serif'); }
        else if (b && (b.ban > 0 || b.sleep > 0)) txt(b.sleep > 0 ? `Sleepers wake in ${Math.ceil(b.sleep)} s` : `Cleared: ${Math.ceil(b.ban)} s`, x, y - off + 17, '#b9c3dd', '600 12px Inter,sans-serif');
      } else {
        // off screen: point the way to bases under attack, the chosen place, or the nearest free site
        const att = on ? S.cells.filter(a => a.tgt === n.id && a.k === 'n' && a.st === 'fight').length : 0; if (S.meet || !(isC || att > 1 || lastDest === n.id && !on || (on && C.live(S).length < 5))) continue;
        const dx = x - W / 2, dy = y - H / 2, k = Math.min((dx > 0 ? W / 2 - right : W / 2 - left) / Math.abs(dx || 1), (dy > 0 ? H / 2 - 205 : H / 2 - top - 40) / Math.abs(dy || 1)), px = W / 2 + dx * k, py = H / 2 + dy * k, a = Math.atan2(dy, dx), col = isC ? '#eafff7' : att > 1 ? '#ff9d57' : on ? '#35e0b0' : '#9fd4ff';
        c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(11, 0); c.lineTo(-7, -7); c.lineTo(-7, 7); c.fill(); c.restore(); c.textAlign = dx > 0 ? 'right' : 'left'; if (put.some(q => Math.abs(q[0] - px) < 170 && Math.abs(q[1] - py) < 17)) { c.textAlign = 'center'; continue; } put.push([px, py]); txt(n.name + (isC ? ': way to the next patient' : att > 1 ? ': under attack' : ''), px + (dx > 0 ? -16 : 16), py + 4, col, '600 12.5px Inter,sans-serif'); c.textAlign = 'center';
      }
    }
    if (S.boss && !['pet', 'infusion', 'phage'].includes(S.boss.id)) { const [x, y] = toScr(S.boss.x, S.boss.y); if (x < -40 || x > W + 40 || y < -40 || y > H + 40) { const dx = x - W / 2, dy = y - H / 2, k = Math.min((dx > 0 ? W / 2 - right : W / 2 - left) / Math.abs(dx || 1), (dy > 0 ? H / 2 - 205 : H / 2 - top - 40) / Math.abs(dy || 1)); c.save(); c.translate(W / 2 + dx * k, H / 2 + dy * k); c.rotate(Math.atan2(dy, dx)); c.fillStyle = '#ff5c5c'; c.beginPath(); c.moveTo(17, 0); c.lineTo(-10, -11); c.lineTo(-10, 11); c.fill(); c.restore(); } }
    if (S.carrier && !anyOpen()) { const c1 = S.carrier, n = M.NICHE[c1.id], [x, y] = toScr(n.x, n.y); if (x > -90 && x < W + 90 && y > 0 && y < H) { const inn = hyp(n.x - S.sw.x, n.y - S.sw.y) < 250; txt(c1.fill > .02 ? `LEAVING ${Math.min(99, Math.floor(c1.fill * 100))}%` : inn ? 'STAY HERE' : 'COME INTO THE RING TO LEAVE', x, Math.min(H - (W < 820 ? 345 : 175), y + 205 * V.z), '#7ef5c8', `700 ${W < 820 ? 14 : 17}px Sora,sans-serif`); } }
    for (const f of floats) { const [x, y] = toScr(f.x, f.y - Math.max(0, f.t) * 34), a = Math.min(1, (2 - f.t) * 1.6); c.globalAlpha = Math.max(0, a); const s = (1 + Math.max(0, .18 - Math.max(0, f.t)) * 2.4) * (f.s || 1); txt(f.text, x, y, f.c, `700 ${Math.round(16 * s)}px Sora,sans-serif`); } c.globalAlpha = 1;
    if (S.sw.down <= 0) { const [x, y] = toScr(S.sw.x, S.sw.y), R = (30 + 7 * Math.sqrt(S.sw.n)) * V.z + 16; c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, R - 13, 0, 6.29); c.stroke(); if (S.sw.wall > .04) { c.strokeStyle = '#ff5c7a'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, R, -1.57, -1.57 + 6.28 * Math.min(1, S.sw.wall)); c.stroke(); } const w = S.sw; if (w.tag > .06) { const call = C.calling(S), col = w.pore > 0 ? '#ff5c7a' : call ? '#ff9a80' : '#ffd24d'; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, R - 7, -1.57, -1.57 + 6.28 * w.tag); c.stroke(); txt(w.pore >= 1 ? 'BURSTING' : w.pore > 0 ? 'PORES FORMING' : call ? 'CALLING NEUTROPHILS' : 'TAGGED', x, W < 820 ? y - R - 8 : y + R + 12, col, '700 12px Sora,sans-serif'); } }
    if (paused) txt('Paused', W / 2, H / 2 - 120, '#fff', '700 30px Sora,sans-serif');
    if (S.over && !shown) { c.fillStyle = `rgba(${S.over === 'dead' ? '60,0,10' : S.over === 'spread' ? '0,40,28' : '4,8,20'},${Math.min(.6, (4 - endT) * .3)})`; c.fillRect(0, 0, W, H); txt(ENDS[S.over], W / 2, H * .42, S.over === 'spread' ? '#7ef5c8' : '#ffb3c0', `800 ${W < 600 ? 25 : 40}px Sora,sans-serif`); }
  }

  // ---------------------------------------------------------------- endings
  let keepSel = null;
  const ENDS = { spread: 'You reached the next patient', dead: 'The patient died first', cleared: 'The infection was cleared', home: 'The patient went home', isolated: 'The patient was isolated' };
  // the causes of death, from the whole game
  function killers() {
    const l = Object.entries(S.cause || {}).sort((a, b) => b[1] - a[1]), t = l.reduce((a, x) => a + x[1], 0) || 1; if (!l.length) return '';
    return `${S.shock ? 'Septic shock killed them. ' : ''}The harm came from ${l.filter((x, i) => !i || x[1] / t >= .01).slice(0, 3).map(([k, v]) => `${cname(k)} (${Math.round(v / t * 100)}%)`).join(', ')}. ${S.shock ? OTHER.sepsis[3] : OTHER[l[0][0]] ? OTHER[l[0][0]][3] : 'Next time make that base a reservoir when the patient drops below 40%.'}`;
  }
  function showEnd() {
    shown = true; const win = S.over === 'spread', t = S.toll, top = Object.entries({ 'neutrophils': t.neut, 'macrophages': t.mac, 'complement': t.mac9, 'antibiotics': t.drug, 'nursing care': t.care, 'surgery': t.scan, [X.BOSSES[LV.boss].name.replace(/^The /, 'the ').replace(/^(?!the )./, m => m.toLowerCase()).replace(/^pET/, 'PET')]: t.boss || 0 }).sort((a, b) => b[1] - a[1])[0];
    $('endt').textContent = ENDS[S.over];
    $('endx').textContent = win ? 'You made the host ill enough to spread you and kept it alive long enough to do it. That balance is what natural selection rewards.' : S.over === 'dead' ? `You reached ${Math.floor(S.trans)}% of the way to the next patient. A dead host stops coughing and stops being handled, so the infection ends with it. ${killers()}` : S.over === 'isolated' ? `A single room came free on day ${S.lv.room + 1} with you ${Math.floor(S.trans)}% of the way there. Behind a closed door, with gloves and gowns, there was nobody left to reach. A toxin factory early on makes the patient ill sooner, and an ill patient spreads you faster.` : S.over === 'home' ? `Thirty minutes in, you were ${Math.floor(S.trans)}% of the way there. A quiet infection is outlasted. Bases deeper in the body make the patient ill, and an ill patient spreads you faster.` : `Most of your losses were to ${top[0]}. With no base left, there was nowhere to come back from. Keep a second base somewhere defences barely reach, such as bone.`;
    const wl = Object.entries(S.ways).sort((a, b) => b[1] - a[1]), wt = wl.reduce((a, x) => a + x[1], 0) || 1, person = f => { const id = 'p' + f; return `<svg viewBox="0 0 54 128" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${128 - 1.28 * f}" width="54" height="${1.28 * f}"/></clipPath></defs>${['#26304f', `#35e0b0" clip-path="url(#${id})`].map(c => `<g fill="none" stroke="${c}" stroke-linecap="round"><path d="M27 12v.1" stroke-width="20"/><path d="M27 38v26" stroke-width="22"/><path d="M13 36 7 66M41 36l6 30" stroke-width="7"/><path d="M21 72v46M33 72v46" stroke-width="10"/></g>`).join('')}</svg>`; };
    $('ways').innerHTML = person(['cleared', 'home', 'isolated'].includes(S.over) ? 0 : 100) + `<div>${wl.length ? wl.map(([k, v]) => `<div class="r"><span>${M.WAYS[k].name}</span><i><u style="width:${v / wt * 100}%"></u></i><em>${v.toFixed(0)}%</em></div>`).join('') : ''}<p>${S.stat.rides ? `Left on a glove, cough, urine bag or bedpan ${S.stat.rides} time${S.stat.rides > 1 ? 's' : ''}, missed ${S.stat.missed}` : 'You never left on a glove, cough, urine bag or bedpan. Each one sends as many of you as minutes of leaking.'}</p>${S.bossDone ? `<p>${esc(X.BOSSES[LV.boss].name)}: ${S.bossDone === 'beaten' ? `beaten in ${S.bossT} seconds` : 'you outlasted it'}</p>` : ''}</div>` + person(Math.floor(S.trans));
    $('endr').textContent = 'Your strain resembles: ' + C.resembles(S);
    const mins = Math.floor(S.t / 60) + ':' + String(Math.floor(S.t % 60)).padStart(2, '0');
    $('endstats').innerHTML = [[mins, 'played'], [S.stat.founded, 'bases planted'], [S.stat.lost, 'bases lost'], [S.stat.killed, 'immune cells killed'], [S.stat.burst, 'patches of tissue destroyed'], [S.stat.healed, 'patches repaired']].map(a => `<div><b>${a[0]}</b><span>${a[1]}</span></div>`).join('');
    const nx = S.level + 1 < M.LEVELS.length; $('next').hidden = !win; $('next').textContent = nx ? 'Next patient' : 'Finish'; $('again').className = win ? 'ghost' : 'prime';
    $('keepw').innerHTML = ''; $('swap').hidden = $('tooutb').hidden = !(win && S.level === 3);
    if (S.org === 'saureus') prog.strain = S.traits.slice(); else if (S.org === 'spneumo') prog.strain3 = { org: S.org, traits: S.traits.slice() }; else if (ORG.gram === '-') prog.strain2 = { org: S.org, traits: S.traits.slice() }; if (S.org === 'paer') prog.strainP = S.traits.slice();
    saveProg();
    if (win) {
      prog.won[S.level] = 1; prog.open = Math.max(prog.open, Math.min(M.LEVELS.length, S.level + 2)); saveProg();
      const g = S.traits.filter(id => !ORG.start.includes(id)); keepSel = null;
      if (nx && g.length) $('keepw').innerHTML = `<p>Your strain crosses over. Choose one gene it keeps.</p>` + g.map(id => `<button class="kp" data-keep="${id}" aria-pressed="false">${esc(B.traitFor(ORG, id).name)}</button>`).join('');
      if (!nx) $('endx').textContent = 'That was the hardest ward there is. Isolation, stewardship and vaccination are what beat strains like this one, and they work long before you are resistant to everything.';
    }
    $('end').classList.add('on');
  }
  $('keepw').addEventListener('click', e => { const b = e.target.closest('[data-keep]'); if (!b) return; keepSel = b.dataset.keep; for (const k of $('keepw').querySelectorAll('.kp')) k.setAttribute('aria-pressed', k === b); });
  $('next').addEventListener('click', () => { if (keepSel) prog.keep = [keepSel]; saveProg(); selLv = Math.min(M.LEVELS.length - 1, S.level + 1); openStart(); });
  $('again').addEventListener('click', () => begin(S.level, S.org)); $('endlab').addEventListener('click', () => openLab(true));

  // ---------------------------------------------------------------- the loop
  let last = 0, acc = 0, failN = 0, hb = 0;
  function fail(m) { $('err').textContent = m; $('err').classList.add('on'); }
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden || Ward.on || Out.on) return; if (!S) { try { attract(Math.min(.05, Math.max(0, raw)), raw * 1000); } catch (e) { console.error(e); demo = 0; } return; }
    try { step(Math.min(.05, Math.max(0, raw)), raw * 1000); $('err').classList.contains('on') && failN === 0 && $('err').classList.remove('on'); }
    catch (e) { console.error(e); if (++failN > 3) fail('Something broke: ' + e.message + '. Press Levels to start again.'); }
  }
  function step(dt, ms) {
    T += dt; const go = !paused && !anyOpen();
    if (go && !S.over) { acc = Math.min(.1, acc + dt); const inp = input(); while (acc >= 1 / 60) { C.tick(S, 1 / 60, inp); acc -= 1 / 60; if (S.draft || S.over) break; } }
    if (go || S.over) { life.update(S, dt); for (const f of floats) f.t += dt; for (const p of packs) p.t += dt; packs = packs.filter(p => p.t < 1.4); floats = floats.filter(f => f.t < 2); }
    events();
    checkTips();
    if (S.over && !shown && endT > 0) { endT -= dt; if (endT <= 0) showEnd(); }
    if (S.health < 45 && !S.over && go && Math.floor(life.beat) !== hb) { Snd.tone(62, 38, .16, 'sine', .16); Snd.tone(54, 34, .14, 'sine', .10, .2); } hb = Math.floor(life.beat);
    // the camera looks ahead, and pulls back in the blood
    const w = S.sw, zt = (W < 820 ? .72 : Math.max(.8, Math.min(1.25, W / 1500))) * (w.inV ? .86 : 1), k = 1 - Math.exp(-dt * 3.6);
    if (S.meet && S.boss) { const b = S.boss, n = b.id === 'infusion' ? M.NICHE.kidL : b.id === 'pet' ? w : b; V.x += (n.x - V.x) * k; V.y += (n.y + H * .2 / V.z - V.y) * k; }
    else if (tip && tipAt) { const n = tipAt; V.x += (n.x + 60 - V.x) * k; V.y += (n.y + H * .22 / V.z - V.y) * k; }
    else if (w.down <= 0) { V.x += (w.x + w.vx * .32 - V.x) * k; V.y += (w.y + w.vy * .32 + (W < 820 ? 30 : 0) - V.y) * k; } V.z += (zt - V.z) * (1 - Math.exp(-dt * 1.6));
    shake = Math.max(0, shake - dt * 22); const sx = still ? 0 : (Math.random() - .5) * shake, sy = still ? 0 : (Math.random() - .5) * shake, ox = V.x, oy = V.y; V.x += sx; V.y += sy;
    life.scene(S, V, w.site); rd.draw(S, V, T); overlay(); V.x = ox; V.y = oy;
    if ((uiT -= dt) <= 0) { uiT = .12; renderUI(); let ch = false; for (const t of toasts) { t.t -= .12; if (t.t <= 0) ch = true; } if (ch) { toasts = toasts.filter(t => t.t > 0); drawToasts(); } }
    tune(ms);
  }
  function tune(ms) {
    // keep it smooth on weaker graphics: trade sharpness for speed
    if (ms < 2500) msAvg += (Math.min(ms, 250) - msAvg) * .08;
    if (++frames > 26 && msAvg > 26 && !rd.flat) {
      if (q > .45) { q = Math.max(.45, q * (msAvg > 60 ? .6 : .82)); frames = 0; msAvg = 16; size(); }
      else if (msAvg > 75) { const n = cv.cloneNode(); cv.replaceWith(n); cv = n; rd = RR.makeFlat(cv); life = RR.Life(rd, true); q = 1; frames = 0; msAvg = 16; size(); }   // no usable graphics card
    }
  }
  // the start screen: the chosen patient, with the infection already at work
  let demo = null, demoKey = '', demoN = 0;
  function attract(dt, ms) {
    if (demo === 0 || (still && demoN > 8 && demoKey === selLv + '')) return;
    if (demoKey !== selLv + '') {
      demoKey = selLv + ''; demoN = 0; const sc = M.SCENARIOS[M.LEVELS[selLv].scen], o = Object.keys(sc.orgs)[0];
      demo = C.newGame(selLv, o, 77); demo.ev.length = 0; const n = M.NICHE[sc.start]; demo.sw.n = 44; demo.at = n;
      demo.bases[n.id] = { id: n.id, n: 88, home: true, sh: 0, shMax: 0, low: false, wall: 0, born: 0, sleep: 0, ban: 0, hit: 0, tag: 0, emb: 9, said: 0 };
      for (let j = 0; j < C.GH; j++) for (let i = 0; i < C.GW; i++) { const d = hyp((i + .5) * C.CELL - n.x, (j + .5) * C.CELL - n.y); if (d < 330) { const c = j * C.GW + i; demo.dmg[c] = Math.max(0, 1.05 - d / 330); demo.hot[c] = 1; } }
      life = RR.Life(rd, still); V.z = W < 820 ? .85 : 1.2; V.x = n.x - (W < 820 ? .10 : .34) * W / V.z; V.y = n.y + .33 * H / V.z;
    }
    T += dt; demoN++; const n = demo.at, w = demo.sw, a = T * .32, rx = 185 + 40 * Math.sin(T * .21), x = n.x + Math.cos(a) * rx, y = n.y + Math.sin(a) * rx * .8;
    w.vx = (x - w.x) / Math.max(dt, .01) * .5; w.vy = (y - w.y) / Math.max(dt, .01) * .5; w.x = x; w.y = y; demo.t += dt;
    if (T % 1.3 < dt && !still) { const b = Math.random() * 6.3, q = 130 + Math.random() * 150; demo.ev.push({ k: 'burst', x: n.x + Math.cos(b) * q, y: n.y + Math.sin(b) * q }); }
    for (const e of demo.ev) life.event(e, demo); demo.ev.length = 0; life.update(demo, dt);
    V.x = n.x - (W < 820 ? .10 : .34) * W / V.z + (still ? 0 : Math.sin(T * .13) * 26); V.y = n.y + .33 * H / V.z + (still ? 0 : Math.cos(T * .1) * 18);   // the colony sits beside the title
    life.scene(demo, V, null); rd.draw(demo, V, T); tune(ms);
  }
  addEventListener('visibilitychange', () => { last = performance.now(); });

  // ---------------------------------------------------------------- start
  const hot = window.claude && window.claude.hot;
  function boot(d) { if (d && d.s && d.s.v === 6) { try { S = C.load(d.s); adopt(); if (S.draft) renderDraft(); if (S.meet) showMeet(); if (S.over) showEnd(); } catch (e) { S = null; } } if (!S) { selLv = Math.min(M.LEVELS.length, prog.open) - 1; renderLevels(); size(); } last = performance.now(); requestAnimationFrame(frame); if (d) { Ward.load(d.w); Out.load(d.o); Desk.load(d.k); renderSides(); } }
  if (hot && hot.snapshot) hot.snapshot(() => ({ s: S ? C.save(S) : null, w: Ward.save(), o: Out.save(), k: Desk.save() }));
  window.rogueFlora = { get s() { return S; }, C, M, V, begin, goTo, get q() { return q; }, get ms() { return msAvg; }, prog };
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})();
