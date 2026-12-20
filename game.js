// Rogue Flora — interface and microscope view.
{
  const C = window.RogueFlora, $ = id => document.getElementById(id);
  const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sup = n => String(n).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)] || c).join('');
  const cells = p => { if (p <= 0) return '0'; const e = Math.floor(p), m = Math.pow(10, p - e); return `${m.toFixed(1)} × 10${sup(e)}`; };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let S = null, showEnd = true, K = { innateKill: 0, macKill: 0, adaptKill: 0, drugKill: 0, growth: 1 };

  // ---------- start screen ----------
  const LVL = { spneumo: 'Easier', paer: 'Medium', saureus: 'Medium', ecoli: 'Hard' };
  function orgSvg(o) {
    const col = o.gram === '+' ? '#5b2a9a' : '#d0306a', out = [];
    if (o.shape === 'cluster') {
      // irregular clumps of varying size, as alternating right-angle divisions produce
      const clumps = [[34, 34, 5], [96, 26, 8], [150, 42, 3], [196, 30, 6], [128, 54, 2], [66, 52, 4]];
      for (const [cx, cy, n] of clumps) for (let i = 0; i < n; i++) {
        const a = i * 2.39, r = i ? 4.2 * Math.sqrt(i) : 0;
        out.push(`<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="3.8" fill="${col}"/>`);
      }
    } else if (o.shape === 'diplo') {
      for (let i = 0; i < 7; i++) { const x = 24 + i * 29, y = 28 + (i % 3) * 13, a = (i * 51) % 180;
        out.push(`<g transform="rotate(${a} ${x} ${y})"><path d="M${x - 10} ${y} q4.5 -4.2 9 0 q-4.5 4.2 -9 0z" fill="${col}"/><path d="M${x + 1} ${y} q4.5 -4.2 9 0 q-4.5 4.2 -9 0z" fill="${col}"/></g>`); }
    } else {
      const L = o.id === 'paer' ? 26 : 19, Wd = o.id === 'paer' ? 5 : 7;
      for (let i = 0; i < 6; i++) { const x = 26 + i * 33, y = 26 + (i % 3) * 14, a = (i * 43) % 70 - 35;
        out.push(`<g transform="rotate(${a} ${x} ${y})"><rect x="${x - L / 2}" y="${y - Wd / 2}" width="${L}" height="${Wd}" rx="${Wd / 2}" fill="${col}"/>${o.id === 'paer'
          ? `<path d="M${x - L / 2} ${y} q-7 -5 -12 1" stroke="${col}" stroke-width="1.2" fill="none"/>`
          : `<path d="M${x - 5} ${y - Wd / 2} q-3 -5 -7 -6 M${x + 4} ${y + Wd / 2} q3 5 7 6 M${x + 6} ${y - Wd / 2} q2 -5 6 -7" stroke="${col}" stroke-width="1" fill="none"/>`}</g>`); }
    }
    return `<svg viewBox="0 0 230 70" aria-hidden="true">${out.join('')}</svg>`;
  }
  $('orgs').innerHTML = Object.values(C.ORGS).map(o => `<button class="org" data-org="${o.id}">${orgSvg(o)}<b><i>${esc(o.short)}</i></b><span>Gram-${o.gram === '+' ? 'positive' : 'negative'} · ${esc(o.micro.size)}</span><span>${esc(o.route.join(' → '))}</span><span>${esc(o.blurb)}</span><span class="lvl">${LVL[o.id]}</span></button>`).join('');
  $('orgs').addEventListener('click', e => { const b = e.target.closest('.org'); if (b) start(b.dataset.org); });

  function start(id) { setPlay(false); S = C.newGame(id); showEnd = true; K = { innateKill: 0, macKill: 0, adaptKill: 0, drugKill: 0, growth: 1 }; $('start').classList.remove('on'); $('end').classList.remove('on'); resetScene(); render(); save(); }

  // ---------- panel ----------
  function meter(label, val, pct, color) { return `<div class="meter"><b>${label}</b><span>${val}</span><div class="bar"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%;background:${color}"></i></div></div>`; }
  const SITE = { saureus: [[9, 62], [12, 52], [33, 38]], ecoli: [[30, 68], [23, 55], [33, 38]], paer: [[30, 25], [24, 40], [33, 38]], spneumo: [[30, 25], [24, 40], [33, 38]] };
  function chart(o) {
    const pts = SITE[o.id].slice(0, S.stage + 1), sick = Math.round(100 - S.health);
    const temp = (36.8 + S.innate * 2.6 + (S.stage === 2 ? 0.5 : 0)).toFixed(1);
    const sym = [];
    o.symptoms.forEach((list, i) => { if (i <= S.stage && (i > 0 || S.pop >= 5.5)) sym.push(...list); });
    if (S.health < 35) sym.push('Organ failure');
    const body = `<svg viewBox="0 0 60 120" aria-hidden="true"><g fill="color-mix(in srgb, var(--red) ${Math.min(70, sick)}%, var(--violet2))" stroke="var(--line)"><circle cx="30" cy="11" r="9"/><rect x="18" y="22" width="24" height="52" rx="9"/><rect x="5" y="24" width="9" height="46" rx="4.5"/><rect x="46" y="24" width="9" height="46" rx="4.5"/><rect x="19" y="72" width="10" height="46" rx="5"/><rect x="31" y="72" width="10" height="46" rx="5"/></g>${pts.length > 1 ? `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="var(--pink)" stroke-width="2" stroke-dasharray="3 2"/>` : ''}${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 5 : 3}" fill="var(--pink)"${i === pts.length - 1 ? ' class="beat"' : ''}/>`).join('')}</svg>`;
    return `${body}<div><h3>Patient chart</h3><div class="temp">${temp} °C${S.innate > 0.45 ? ' · fever' : ''}</div><div>${sym.length ? sym.map(esc).join(' · ') : 'No symptoms yet'}</div></div>`;
  }
  function route(o) {
    const steps = o.route.map((r, i) => `<li class="${i < S.stage ? 'done' : i === S.stage ? 'now' : ''}">${esc(r)}</li>`).join('');
    const btn = S.stage === 0 ? `<button id="invade" ${C.canInvade(S) ? '' : 'disabled'}>Invade deeper${S.pop < 6 && !S.over ? ' · needs 10⁶ cells' : ''}</button>` : '';
    return `<ol>${steps}</ol>${btn}`;
  }
  function render() {
    if (!S) return;
    const o = C.ORGS[S.org], gramNeg = o.gram === '-';
    $('restart').hidden = false;
    $('who').innerHTML = `<i>${esc(o.short)}</i> · ${esc(o.route[S.stage])} · Day ${C.day(S.turn)} of 14`;
    $('route').innerHTML = route(o);
    $('meters').innerHTML = [
      meter('Your population', cells(S.pop) + ' cells', S.pop / C.capOf(S) * 100, 'var(--pink)'),
      meter('Patient health', Math.round(S.health) + '%', S.health, S.health < 35 ? 'var(--red)' : '#7a5aa8'),
      meter('C3b on your surface', Math.round(S.c3b * 100) + '%', S.c3b * 100, '#4a90d9'),
      meter(gramNeg ? 'Membrane attack (C5b-9)' : 'Membrane attack (C5b-9)', gramNeg ? Math.round(S.mac * 100) + '%' : 'no outer membrane to pierce', S.mac * 100, '#4a90d9'),
      meter('Neutrophils (innate)', Math.round(S.innate * 100) + '%', S.innate * 100, '#9c7cc4'),
      meter('Antibodies (adaptive)', S.turn < 4 && !S.adaptive ? 'from day 4' : Math.round(S.adaptive * 100) + '%', S.adaptive * 100, 'var(--teal)'),
      meter('Transmission to a new host', Math.round(S.trans) + '%', S.trans, 'var(--gold)')
    ].join('<div style="height:8px"></div>');
    $('chart').innerHTML = chart(o);
    $('dna').textContent = S.dna;
    $('next').disabled = !!S.over;
    $('next').textContent = S.over ? 'Game over' : 'Advance one day';
    $('play').disabled = !!S.over;
    if (S.over) setPlay(false);
    $('antigen').disabled = !!S.over || S.dna < C.ANTIGEN_COST || S.adaptive < 0.05;
    $('antigen').title = 'Antigenic variation: reset antibodies and the classical pathway';
    const rx = S.drugs.map(d => { const e = C.efficacy(S, d); return `<div class="drug"><span>${esc(C.DRUGS[d].name)} <small style="color:var(--mute)">${esc(C.DRUGS[d].cls)}</small></span><span class="tag ${e.e === 1 ? 'S' : e.e ? 'I' : 'R'}">${e.e === 1 ? 'killing you' : e.e ? 'partly working' : 'you resist'}</span></div>`; }).join('');
    $('rx').innerHTML = `<h3>Treatment</h3>${S.presented ? rx + `<small style="color:var(--mute)">Next culture result: day ${C.day(S.cultureAt)}</small>` : '<span style="color:var(--mute)">None yet. The patient sees a doctor once they feel ill.</span>'}`;
    const of = $('offer');
    if (S.offer && !S.over) {
      const t = C.traitFor(o, S.offer.id);
      of.innerHTML = `<b>Gene on offer: ${esc(t.name)}</b><p>${esc(t.gene)} is available by ${esc(S.offer.via)}. ${esc(t.eff)}. Free, but costs ${Math.round(t.cost * 100)}% growth. It goes away if you advance.</p><div class="acts"><button id="take" style="background:var(--gold);color:var(--goldink)">Take it up</button><button id="skip" class="ghost">Decline</button></div>`;
      of.classList.add('on');
    } else of.classList.remove('on');
    renderShop(o); renderAbg(o); renderMicro(o); renderLog(); renderHud(o);
    if (S.over && showEnd) endScreen(o);
    if (reduced) draw(0);
  }

  const GROUPS = [['evade', 'Evade the immune system'], ['complement', 'Defeat complement'], ['survive', 'Grow and endure'], ['resist', 'Resist antibiotics']];
  function renderShop(o) {
    $('shop').innerHTML = GROUPS.map(([g, title]) => `<section class="grp"><h3>${title}</h3><div class="tiles">${C.TRAITS.filter(t => t.group === g).map(t0 => {
      const t = C.traitFor(o, t0.id), own = S.traits.includes(t.id), ok = C.canEvolve(o, t.id), lock = C.locked(S, t.id);
      const born = o.start.includes(t.id);
      const why = t.only ? `${C.ORGS[t.only].short} only` : `Gram-${t.gram === '+' ? 'positive' : 'negative'} only`;
      const act = own ? `<span class="have">${born ? 'Born with it' : 'Carried'}</span>`
        : !ok ? `<span class="have" style="color:var(--mute)">${esc(why)}</span>`
        : lock ? `<span class="have" style="color:var(--mute)">Needs ${esc(C.traitFor(o, t.needs).gene)} first</span>`
        : `<button data-buy="${t.id}" ${S.over || S.dna < t.dna ? 'disabled' : ''}>Evolve · ${t.dna} DNA</button>`;
      return `<div class="card${own ? ' own' : ''}"><div class="t"><b>${esc(t.name)}</b><em>${esc(t.gene)}</em></div><div class="e">${esc(t.eff)}${t.cost ? ` · <span style="color:var(--mute)">−${Math.round(t.cost * 100)}% growth</span>` : ''}</div><details><summary>Why it works</summary><p class="b">${esc(t.bio)}</p></details>${act}</div>`;
    }).join('')}</div></section>`).join('');
  }
  function renderAbg(o) {
    const order = ['amox', 'cefazolin', 'ceftriaxone', 'mero', 'cza', 'aztreo', 'vanc', 'linezolid', 'azithro', 'cipro', 'gent', 'colistin'];
    $('abg').tBodies[0].innerHTML = order.map(d => { const e = C.efficacy(S, d), D = C.DRUGS[d];
      return `<tr class="${S.drugs.includes(d) ? 'use' : ''}"><td><b>${esc(D.name)}</b></td><td>${esc(D.cls)}<br><small>${esc(D.mech)}</small></td><td><span class="tag ${e.e === 1 ? 'S' : e.e ? 'I' : 'R'}">${e.e === 1 ? 'S · susceptible' : e.e ? 'I · intermediate' : 'R · resistant'}</span>${e.why ? `<br><small>${esc(e.why)}</small>` : ''}</td></tr>`; }).join('');
  }
  function renderMicro(o) {
    const m = o.micro, rows = [['Cell', m.size], ['Arrangement', m.arrange], ['Division', m.planes], ['Motility', m.motility], ['Doubling time', m.doubling],
      ['Complement', o.gram === '-' ? 'Outer membrane exposed, so C5b-9 can punch straight through it' : 'No outer membrane to pierce, so complement must opsonise and let neutrophils eat you']];
    $('micro').innerHTML = `<h3>Field notes · <i>${esc(o.name)}</i></h3>` + rows.map(([k, v]) => `<div class="mrow"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('');
  }
  function renderLog() {
    $('log').innerHTML = S.log.slice(0, 60).map(l => `<li class="${l.kind}"><b>Day ${C.day(l.turn)}</b>${esc(l.text)}${l.bio ? `<p>${esc(l.bio)}</p>` : ''}</li>`).join('');
  }
  function renderHud(o) {
    const chips = [`Day ${C.day(S.turn)}`];
    if (S.traits.includes('biofilm')) chips.push('Biofilm');
    S.drugs.forEach(d => chips.push(C.DRUGS[d].name));
    $('hud').innerHTML = chips.map(c => `<span class="chip">${esc(c)}</span>`).join('');
  }
  function endScreen(o) {
    const w = S.over;
    $('endt').textContent = w.title;
    $('endx').textContent = w.text;
    $('endr').textContent = 'Your strain resembles: ' + C.resemblance(S);
    const nR = S.traits.filter(id => C.TRAITS.find(t => t.id === id).group === 'resist').length;
    $('endstats').innerHTML = [[C.day(S.turn), 'days'], [Math.round(S.trans) + '%', 'transmission'], [nR, 'resistance genes'], [S.cultures, 'drug switches']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
    $('end').classList.add('on'); $('again').focus();
  }

  // ---------- events ----------
  function advance() {
    if (!S || S.over) return;
    const r = C.step(S); if (!r) return;
    K = r;
    const f = Math.pow(10, r.dPop), c = centre();
    pushFloat({ txt: r.dPop >= 0 ? `colony ×${f >= 10 ? Math.round(f) : f.toFixed(1)} today` : `${Math.round((1 - f) * 100)}% of the colony killed`, x: c.x, y: c.y - 30, life: 1, good: r.dPop >= 0, kind: 'tally' });
    if (r.dHealth < -3) pushFloat({ txt: 'tissue destroyed', x: c.x, y: c.y + 46, life: 1, good: false });
    render(); save();
  }
  let timer = null;
  function setPlay(on) {
    clearInterval(timer); timer = null;
    const btn = $('play');
    if (on && S && !S.over) { timer = setInterval(() => { if (!S || S.over) setPlay(false); else advance(); }, 1000); }
    btn.setAttribute('aria-pressed', on && timer ? 'true' : 'false');
    btn.textContent = timer ? 'Pause' : 'Auto-play';
  }
  $('play').addEventListener('click', () => setPlay($('play').getAttribute('aria-pressed') !== 'true'));
  $('next').addEventListener('click', advance);
  $('route').addEventListener('click', e => { if (e.target.id === 'invade' && C.invade(S)) { render(); save(); } });
  $('antigen').addEventListener('click', () => { if (C.switchAntigens(S)) { for (const a of abs) { a.bug = null; a.gone = 1; } render(); save(); } });
  $('shop').addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (b && C.buy(S, b.dataset.buy)) { render(); save(); } });
  $('offer').addEventListener('click', e => { if (e.target.id === 'take' || e.target.id === 'skip') { C.resolveOffer(S, e.target.id === 'take'); render(); save(); } });
  // the pathogen chooser doubles as "new game": it can be opened at any time, and backed out of if a game is running
  function chooser(on) {
    if (on) setPlay(false);
    $('end').classList.remove('on'); $('start').classList.toggle('on', on);
    $('back').hidden = !S;
    if (on) ($('orgs').querySelector('button, [data-org]') || $('back')).focus?.(); else if (S && S.over && showEnd) $('end').classList.add('on');
  }
  $('again').addEventListener('click', () => chooser(true));
  $('restart').addEventListener('click', () => chooser(true));
  $('back').addEventListener('click', () => chooser(false));
  $('stay').addEventListener('click', () => { showEnd = false; $('end').classList.remove('on'); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('start').classList.contains('on') && S) { chooser(false); return; }
    if (e.key === 'Escape' && $('end').classList.contains('on')) $('stay').click();
    if (e.key === ' ' && !/BUTTON|INPUT|TEXTAREA|A/.test(e.target.tagName) && !$('start').classList.contains('on') && !$('end').classList.contains('on')) { e.preventDefault(); advance(); }
  });

  function save() { window.claude?.hot?.snapshot?.(() => ({ S, showEnd, K })); }

  // ---------- microscope scene: a cross-section, surface at the top, blood vessel at the bottom ----------
  const cv = $('scene'), ctx = cv.getContext('2d');
  let W = 0, H = 0, epi = [], tissue = [], fibrin = [], rbc = [], motes = [], bugs = [], clumps = [], neuts = [], abs = [], pills = [], nets = [], frags = [], rings = [], floats = [], pus = [], stageSeen = 0, stuck = 0, shiftT = 0, pal = null, palDark = null;
  // the frame belongs to the layer you are in: the barrier on the surface,
  // deep tissue once you are through it, the vessel once you are in the blood
  const ZS = [
    { surf: .22, epi: .44, vessel: .76 },
    { surf: .09, epi: .19, vessel: .84 },
    { surf: .05, epi: .12, vessel: .44 }
  ];
  let Z = ZS[0];
  const dark = () => getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0) < 200;
  const R = (a, b) => a + Math.random() * (b - a), TAU = 6.283185;
  const has = id => S.traits.includes(id);
  const live = b => b.st === 'live';
  let PX = 15, SC = 1;  // pixels per micrometre, and the scale of everything else, both set from the canvas width
  // light falls from the upper left, so every form gets a lit edge and a shadow plane
  const LIGHT = -2.3;

  // each site has its own barrier: stratified skin, bladder urothelium, ciliated airway
  const LINING = { saureus: 'skin', ecoli: 'uro', paer: 'cili', spneumo: 'cili' };
  // and its own fluid above the barrier: air over a wound, urine, airway air
  const LUMEN = {
    saureus: [[[247, 249, 255], [232, 238, 252]], [[10, 10, 24], [22, 20, 44]]],
    ecoli: [[[255, 252, 230], [250, 238, 196]], [[20, 16, 9], [40, 31, 17]]],
    paer: [[[245, 250, 255], [226, 239, 250]], [[8, 12, 24], [18, 27, 46]]],
    spneumo: [[[245, 250, 255], [226, 239, 250]], [[8, 12, 24], [18, 27, 46]]]
  };

  function mix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // one palette per theme, built once:深 tissue at the back, warm light at the front
  function palette(dk) {
    if (pal && palDark === dk) return pal;
    palDark = dk;
    const P = dk ? {
      lumen: [[13, 7, 20], [26, 14, 38]], tissue: [[26, 14, 38], [44, 24, 62]],
      cell: [[48, 28, 70], [80, 50, 110]], cellLo: [16, 8, 26], cellHi: [150, 112, 195],
      nuc: [122, 88, 172], nucHi: [182, 152, 222],
      epi: [58, 35, 84], epiHi: [132, 96, 180], epiLo: [22, 12, 34], kerat: [96, 78, 98], mucus: [150, 215, 180], pus: [206, 196, 132],
      vessel: [[52, 13, 26], [96, 24, 44]], rbc: [176, 50, 68], rbcHi: [226, 104, 116], rbcLo: [96, 22, 36],
      neut: [140, 136, 186], neutHi: [226, 214, 255], neutLo: [36, 24, 54], gran: [240, 232, 255],
      fib: [78, 54, 104], ink: [243, 234, 247], plate: [11, 6, 16]
    } : {
      lumen: [[255, 251, 253], [253, 233, 241]], tissue: [[251, 224, 233], [242, 194, 212]],
      cell: [[253, 217, 229], [238, 178, 201]], cellLo: [188, 110, 145], cellHi: [255, 250, 252],
      nuc: [146, 106, 188], nucHi: [214, 194, 238],
      epi: [241, 176, 201], epiHi: [255, 236, 243], epiLo: [192, 104, 140], kerat: [246, 226, 202], mucus: [150, 200, 160], pus: [240, 226, 150],
      vessel: [[251, 186, 186], [236, 128, 136]], rbc: [222, 80, 96], rbcHi: [252, 158, 160], rbcLo: [162, 38, 58],
      neut: [255, 252, 254], neutHi: [255, 255, 255], neutLo: [146, 98, 178], gran: [96, 54, 140],
      fib: [233, 178, 200], ink: [42, 20, 64], plate: [255, 245, 249]
    };
    pal = P; return P;
  }

  function size() {
    const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
    if (!r.width) return;
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    SC = Math.max(.6, Math.min(1, W / 720)); PX = 15 * SC;
    epi = []; const n = Math.max(5, Math.round(W / (46 * SC)));
    for (let i = 0; i < n; i++) epi.push({ x: i * W / n, w: W / n, d: 0, j: R(-1.5, 1.5), i, v: Math.random(), gob: i % 5 === 3 });
    tissue = []; const cols = Math.max(3, Math.round(W / (76 * SC))), rows = Math.max(2, Math.round(H * (Z.vessel - Z.epi) / (62 * SC)));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const y = H * Z.epi + (j + .5 + R(-.25, .25)) * H * (Z.vessel - Z.epi) / rows;
      // depth: cells lower in the section sit further back, so they go paler and cooler
      tissue.push({ x: (i + .5 + R(-.3, .3)) * W / cols, y, r: R(24, 35) * SC, k: R(.72, 1), a: R(0, TAU), d: 0, depth: (j + R(0, .6)) / rows });
    }
    const bx = W / 2, by = H * Z.epi;
    tissue.sort((p, q) => Math.hypot(p.x - bx, (p.y - by) * 1.3) - Math.hypot(q.x - bx, (q.y - by) * 1.3));
    epi.forEach(e => e.rank = Math.abs(e.x + e.w / 2 - bx));
    fibrin = []; for (let i = 0; i < Math.round(W / 26); i++) { const x = R(0, W), y = R(H * Z.epi, H * Z.vessel); fibrin.push({ x, y, x2: x + R(-70, 70), y2: y + R(-26, 26), w: R(.5, 1.4) }); }
    rbc = []; for (let i = 0; i < Math.round(W / 34); i++) rbc.push({ x: R(0, W), y: R(H * (Z.vessel + .035), H * .975), v: R(.9, 2), s: R(.85, 1.15) });
    motes = []; for (let i = 0; i < Math.round(W / 17); i++) motes.push({ x: R(0, W), y: R(0, H * Z.surf), r: R(.8, 2.8), v: R(.06, .3), p: R(0, TAU) });
    pus = [];
    clumps = []; for (const b of bugs) place(b);
    if (reduced) draw(0);
  }
  const roScene = new ResizeObserver(size); roScene.observe(cv);

  function resetScene() { Z = ZS[0]; size(); bugs = []; clumps = []; neuts = []; abs = []; pills = []; nets = []; frags = []; rings = []; floats = []; pus = []; shiftT = 0; stageSeen = 0; for (const c of tissue) c.d = 0; for (const e of epi) e.d = 0; }
  function centre() { const st = S ? S.stage : 0; return { x: W / 2, y: st === 0 ? H * (Z.surf - .035) : H * (Z.epi + .19) }; }

  function zoneHome(z) {
    const spread = (Math.random() + Math.random() - 1);
    if (z === 0) return { x: W / 2 + spread * W * .36, y: H * Z.surf - 9 - Math.pow(Math.random(), 2.2) * H * Z.surf * .8 };
    if (z === 1) { const dep = Math.pow(Math.random(), 1.4); return { x: W / 2 + spread * W * (.16 + dep * .3), y: H * (Z.epi + .03) + dep * H * (Z.vessel - Z.epi - .08) }; }
    return { x: R(0, W), y: R(H * (Z.vessel + .05), H * .95) };
  }
  function zoneClamp(z, y) { return z === 0 ? Math.max(12, Math.min(y, H * Z.surf - 9)) : z === 1 ? Math.max(H * Z.epi + 16, Math.min(H * Z.vessel - 16, y)) : Math.max(H * Z.vessel + 16, Math.min(H - 12, y)); }
  // bunches come in every size, because separation after division is a matter of chance
  function newClump(z) { const h = zoneHome(z), c = { x: h.x, y: h.y, z, n: 0, cap: Math.round(3 + Math.pow(Math.random(), 1.5) * 27) }; clumps.push(c); return c; }
  function place(b, parent) {
    const st = S ? S.stage : 0, u = Math.random();
    const z = parent ? parent.z : st === 0 ? 0 : st === 1 ? (u < .2 ? 0 : 1) : (u < .12 ? 0 : u < .7 ? 1 : 2);
    b.z = z;
    if (S && C.ORGS[S.org].shape === 'cluster') {
      const home = parent && parent.clump && parent.clump.z === z ? parent.clump : null;
      let c = home && home.n < home.cap ? home : null;
      if (!c && home) {                                   // a full bunch sheds a cell that founds the next one beside it
        c = newClump(z); const an = R(0, TAU), d = R(44, 92) * SC;
        c.x = Math.max(24, Math.min(W - 24, home.x + Math.cos(an) * d)); c.y = zoneClamp(z, home.y + Math.sin(an) * d * .6);
      }
      if (!c) {
        const pool = clumps.filter(k => k.z === z && k.n < k.cap);
        c = (pool.length && Math.random() < .85) ? pool[Math.floor(Math.random() * pool.length)] : newClump(z);
      }
      b.clump = c; b.idx = c.n++;
      const a = b.idx * 2.39996 + R(-.3, .3), rr = b.idx ? 0.44 * PX * Math.sqrt(b.idx) * R(.9, 1.1) : 0;
      b.hx = c.x + Math.cos(a) * rr; b.hy = c.y + Math.sin(a) * rr;
    } else {
      let best = null, room = -1;
      for (let k = 0; k < 6; k++) {
        const h = parent ? { x: Math.max(14, Math.min(W - 14, parent.hx + R(-60, 60) * SC)), y: zoneClamp(z, parent.hy + R(-30, 30) * SC) } : zoneHome(z);
        let near = 1e9; for (const q of bugs) if (q !== b && q.st === 'live') { const d = Math.hypot(q.hx - h.x, (q.hy - h.y) * 1.6); if (d < near) near = d; }
        if (near > room) { room = near; best = h; }
        if (room > 34 * SC) break;
      }
      b.hx = best.x; b.hy = best.y;
    }
    if (z === 0) b.hy = Math.min(b.hy, H * Z.surf - 7);
  }
  function newBug(parent) {
    const c = centre(), b = { x: parent ? parent.x : c.x + R(-20, 20), y: parent ? parent.y : c.y + R(-6, 6), a: parent ? parent.a + (C.ORGS[S.org].shape === 'cluster' ? 1.5708 : 0) : R(0, TAU), v: R(-.4, .4), st: 'live', t: 0, born: parent ? 0 : 1, mom: parent || null, ab: 0, c3: 0 };
    place(b, parent && Math.random() < .8 ? parent : null);
    return b;
  }
  function pushFloat(f) {
    const kind = f.kind || f.txt;
    const at = floats.findIndex(g => (g.kind || g.txt) === kind);
    if (at >= 0) floats.splice(at, 1);                      // one banner per kind of event
    if (floats.length > 1) floats.shift();
    for (const g of floats) if (Math.abs(g.y - f.y) < 22 && Math.abs(g.x - f.x) < 190) f.y = g.y - 24;
    floats.push(f);
  }
  function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const an = R(0, TAU), sp = R(.6, 2.6); frags.push({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 1, col }); } }

  function sync() {
    if (!S) return;
    if (S.stage !== stageSeen) {
      const prev = stageSeen; stageSeen = S.stage;          // set first: size() redraws, and a redraw comes back through here
      Z = ZS[S.stage]; size();
      if (S.stage > prev && !reduced) { shiftT = 1; pushFloat({ txt: S.stage === 1 ? 'through the barrier' : 'into the bloodstream', x: W / 2, y: H * .34, life: 1.3, good: true, kind: 'stage' }); }
      clumps = clumps.filter(c => c.z <= S.stage);
      for (const b of bugs) if (live(b) && (S.stage > prev ? Math.random() < .8 : b.z > S.stage)) place(b);
    }
    const want = S.pop <= 0 ? 0 : Math.round(Math.max(3, Math.min(150, (S.pop - 2.8) * 17)));
    const alive = bugs.filter(live);
    let need = want - alive.length;
    if (reduced) { while (need-- > 0) { const b = newBug(null); b.x = b.hx; b.y = b.hy; bugs.push(b); } }
    else if (need > 0 && (!alive.length || Math.random() < .16 + need * .04)) {
      const ready = alive.filter(b => b.born >= 1 && !b.kid);
      const mom = ready[Math.floor(Math.random() * ready.length)];
      if (mom || !alive.length) { const kid = newBug(mom); if (mom) mom.kid = kid; bugs.push(kid); }
    }
    const extra = alive.length - want;
    if (extra > 0) { stuck++; if (reduced || stuck > 150) { const b = alive[Math.floor(Math.random() * alive.length)]; b.st = 'fade'; b.t = 0; if (reduced) for (let i = 1; i < extra; i++) alive[i].st = 'fade'; } } else stuck = 0;

    const wantN = Math.round(S.innate * 9);
    while (neuts.filter(n => n.st !== 'dying').length < wantN) neuts.push({ x: R(W * .1, W * .9), y: H * (Z.vessel + .02), st: 'exit', tgt: null, eaten: 0, t: 0, cool: R(0, 40), wob: R(0, TAU), ruf: R(0, TAU) });
    let over = neuts.filter(n => n.st !== 'dying').length - wantN;
    for (const n of neuts) if (over > 0 && n.st === 'seek') { n.st = 'dying'; n.t = 0; over--; }
    const wantA = Math.round(S.adaptive * 34);
    while (abs.filter(a => !a.gone).length < wantA) abs.push({ x: R(0, W), y: H * (Z.vessel + .05), a: R(0, TAU), bug: null, gone: 0 });
    let overA = abs.filter(a => !a.gone).length - wantA;
    for (const a of abs) if (overA > 0 && !a.gone) { a.gone = 1; overA--; }
    const wantD = S.drugs.length * 20;
    while (pills.length < wantD) pills.push({ x: R(0, W), y: R(H * Z.vessel, H), vx: 0, vy: 0, tgt: null, st: 'drift', t: 0 });
    pills.length = Math.min(pills.length, wantD);
    pills.forEach((p, i) => p.d = S.drugs[i % S.drugs.length]);
  }

  function update(t) {
    const alive = bugs.filter(live);
    const want = S.pop <= 0 ? 0 : Math.round(Math.max(3, Math.min(150, (S.pop - 2.8) * 17)));
    const surplus = alive.length > want, mayKill = (!S.over || S.pop <= 0) ? alive.length > want * .7 : false;
    const still = has('biofilm') ? .3 : 1, clump = C.ORGS[S.org].shape === 'cluster';
    if (!want) for (let k = 0; k < 4 && k < alive.length; k++) { const b = alive[Math.floor(Math.random() * alive.length)]; if (live(b)) { b.st = 'lyse'; b.t = 0; } }

    for (let i = bugs.length - 1; i >= 0; i--) {
      const b = bugs[i]; b.t++;
      if (b.st === 'live') {
        const tgtC3 = S.c3b * R(.7, 1.3);
        b.c3 += (tgtC3 - b.c3) * .035;
        if (b.born < 1) { b.born += .05; if (b.mom && b.born < 1) { const m = b.mom, sp = (clump ? .78 : 1.1) * PX * b.born; b.x = m.x + Math.cos(m.a) * sp; b.y = m.y + Math.sin(m.a) * sp; b.a = m.a + (clump ? 1.5708 : 0); continue; } if (b.mom) { b.mom.kid = null; b.mom = null; } rings.push({ x: b.x, y: b.y, r: 2, kind: 'div' }); }
        if (b.z === 2) { b.hx += 1.1; if (b.hx > W + 20) { b.hx = -20; b.x = -20; } }
        b.a += b.v * (clump ? .006 : .05);
        const pull = clump ? .07 : .035, wob = clump ? .06 : .5;
        b.x += (b.hx - b.x) * pull + Math.cos(b.a) * wob * still; b.y += (b.hy - b.y) * pull + Math.sin(b.a) * wob * still;
        if (has('toxin') && b.z > 0 && Math.random() < .0022) rings.push({ x: b.x, y: b.y, r: 3, kind: 'toxin' });
        if (mayKill && S.mac > .12 && Math.random() < .0014 * S.mac * 60) { b.st = 'mac'; b.t = 0; rings.push({ x: b.x, y: b.y, r: 2, kind: 'mac' }); }
      } else if (b.st === 'eaten') { const n = b.by; b.x += (n.x - b.x) * .26; b.y += (n.y - b.y) * .26; if (b.t > 52) bugs.splice(i, 1); }
      else if (b.st === 'lyse' || b.st === 'mac') { if (b.t > 18) { burst(b.x, b.y, 'bug', b.st === 'mac' ? 12 : 9); bugs.splice(i, 1); } }
      else if (b.st === 'fade') { if (b.t > 28) bugs.splice(i, 1); }
    }

    const rateN = (surplus ? .08 : .012) + .018 * (K.innateKill + K.adaptKill);
    for (let i = neuts.length - 1; i >= 0; i--) {
      const n = neuts[i]; n.t++; n.ruf += .05;
      if (n.st === 'dying') { if (n.t === 1 && n.y > H * Z.epi && n.y < H * Z.vessel) { for (let k = 0; k < 3; k++) pus.push({ x: n.x + R(-13, 13), y: n.y + R(-10, 10), r: R(3.5, 6.5) }); if (pus.length > 110) pus.splice(0, pus.length - 110); } if (n.t === 1 && alive.length && Math.random() < .5) nets.push({ x: n.x, y: n.y, a: R(0, TAU), life: 1, cut: 0 }); if (n.t > 34) neuts.splice(i, 1); continue; }
      if (n.st === 'exit') { n.y -= 1.5; if (n.y < H * Z.vessel - 14) { n.st = 'seek'; n.t = 0; } continue; }
      if (n.st === 'eat') { if (n.t > 42) { n.st = 'seek'; n.cool = 28; if (n.eaten >= 4) { n.st = 'dying'; n.t = 0; } } continue; }
      if (n.cool > 0) n.cool--;
      if (n.tgt && !live(n.tgt)) n.tgt = null;
      if (!n.tgt && n.cool <= 0 && mayKill && Math.random() < rateN) {
        let best = null, bd = 1e9;
        for (const b of alive) { if (b.born < 1 || b.hunter) continue; const d = Math.hypot(b.x - n.x, b.y - n.y) - (b.ab ? 150 : 0) - b.c3 * 120 + (b.z === 0 ? 120 : 0); if (d < bd) { bd = d; best = b; } }
        if (best) { n.tgt = best; best.hunter = n; }
      }
      const c = centre(), gx = n.tgt ? n.tgt.x : c.x + Math.cos(n.wob + t / 2200) * W * .25, gy = n.tgt ? n.tgt.y : Math.max(H * (Z.epi + .08), c.y + 30 + Math.sin(n.wob * 2 + t / 1900) * H * .14);
      const dx = gx - n.x, dy = gy - n.y, d = Math.hypot(dx, dy) || 1, sp = n.tgt ? 2.7 : .9;
      n.x += dx / d * Math.min(sp, d); n.y += dy / d * Math.min(sp, d);
      if (n.tgt) n.face = Math.atan2(dy, dx);
      if (n.tgt && d < 15) {
        const b = n.tgt; n.tgt = null; b.hunter = null;
        const grip = b.ab ? 1 : b.c3;
        if (Math.random() > .25 + grip * .75) { b.x += dx / d * 26 + R(-8, 8); b.y += dy / d * 26; n.cool = 34; pushFloat({ txt: has('capsule') ? 'no grip through the capsule' : 'nothing to grip', x: n.x, y: n.y - 22, life: .7, good: true, kind: 'grip' }); }
        else if (has('toxin') && Math.random() < .35) { rings.push({ x: b.x, y: b.y, r: 3, kind: 'toxin' }); burst(n.x, n.y, 'neut', 12); n.st = 'dying'; n.t = 0; pushFloat({ txt: 'leukocidin kills the neutrophil', x: n.x, y: n.y - 22, life: .7, good: true }); }
        else { b.st = 'eaten'; b.t = 0; b.by = n; n.st = 'eat'; n.t = 0; n.eaten++; for (const a of abs) if (a.bug === b) a.gone = 1; }
      }
    }

    for (let i = abs.length - 1; i >= 0; i--) {
      const a = abs[i];
      if (a.gone) { a.gone += .07; if (a.gone > 2) abs.splice(i, 1); continue; }
      if (a.bug && !live(a.bug)) { a.gone = 1; continue; }
      if (!a.bug && alive.length && Math.random() < .045) { const b = alive[Math.floor(Math.random() * alive.length)]; if (b.ab < 3 && b.born >= 1) { a.bug = b; a.stuck = 0; a.off = R(0, TAU); } }
      if (a.bug) {
        if (a.stuck) { const an = a.bug.a + a.off; a.x = a.bug.x + Math.cos(an) * PX; a.y = a.bug.y + Math.sin(an) * PX; a.a = an + 1.5708; }
        else { const dx = a.bug.x - a.x, dy = a.bug.y - a.y, d = Math.hypot(dx, dy) || 1; a.x += dx / d * 3.1; a.y += dy / d * 3.1; a.a = Math.atan2(dy, dx) + 1.5708; if (d < 10) { a.stuck = 1; a.bug.ab++; } }
      } else { a.x += Math.sin(t / 800 + i) * .5; a.y += (H * (Z.epi + .25) - a.y) * .006 + Math.cos(t / 650 + i) * .4; a.a += .015; }
    }

    const rateD = .007 + .009 * K.drugKill + (surplus ? .04 : 0);
    for (const p of pills) {
      p.t++;
      if (p.st === 'bounce') { p.x += p.vx; p.y += p.vy; p.vx *= .94; p.vy *= .94; if (p.t > 36) p.st = 'drift'; continue; }
      if (p.tgt && !live(p.tgt)) p.tgt = null;
      if (!p.tgt && Math.random() < rateD && alive.length) { const b = alive[Math.floor(Math.random() * alive.length)]; if (b.born >= 1) p.tgt = b; }
      if (p.tgt) {
        const dx = p.tgt.x - p.x, dy = p.tgt.y - p.y, d = Math.hypot(dx, dy) || 1; p.x += dx / d * 3.5; p.y += dy / d * 3.5;
        if (d < 7) {
          const b = p.tgt, e = C.efficacy(S, p.d).e; p.tgt = null;
          const tol = (has('biofilm') ? .35 : 1) * (has('persister') ? .6 : 1);
          if (mayKill && Math.random() < e * tol) { b.st = 'lyse'; b.t = 0; if (b.hunter) b.hunter.tgt = null; for (const a of abs) if (a.bug === b) a.gone = 1; p.x = R(0, W); p.y = H; }
          else { p.st = 'bounce'; p.t = 0; p.vx = -dx / d * 3 + R(-1, 1); p.vy = -dy / d * 3 + R(-1, 1); if (!e) { p.cut = 24; if (Math.random() < .25) pushFloat({ txt: C.efficacy(S, p.d).why.startsWith('Intrinsic') ? 'cannot get in' : 'drug defeated', x: b.x, y: b.y - 16, life: .6, good: true }); } }
        }
      } else { p.x += R(-1, 1); p.y += R(-1.2, .9); if (p.y < 4) p.y = H; if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; }
      if (p.cut) p.cut--;
    }

    for (let i = nets.length - 1; i >= 0; i--) { const w = nets[i]; if (has('nuclease')) w.cut += .016; w.life -= .0022 + w.cut * .02; if (w.life <= 0) nets.splice(i, 1); }
    for (let i = frags.length - 1; i >= 0; i--) { const f = frags[i]; f.x += f.vx; f.y += f.vy; f.vx *= .93; f.vy *= .93; f.life -= .035; if (f.life <= 0) frags.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += r.kind === 'mac' ? .7 : r.kind === 'div' ? 1.5 : 1.2; const max = r.kind === 'mac' ? 16 : r.kind === 'div' ? 22 : 38; if (r.r > max) rings.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= .45; floats[i].life -= .0085; if (floats[i].life <= 0) floats.splice(i, 1); }
    for (const c of rbc) { c.x += c.v; if (c.x > W + 12) { c.x = -12; c.y = R(H * (Z.vessel + .035), H * .975); } }
    for (const m of motes) { m.y += m.v; m.x += Math.sin(t / 1400 + m.p) * .25; if (m.y > H * Z.epi) { m.y = -4; m.x = R(0, W); } }

    const frac = Math.min(1, S.damage / 100), deadT = Math.round(frac * tissue.length * .9), deadE = (S.stage > 0 ? 2 : 0) + Math.round(frac * epi.length * .6);
    tissue.forEach((c, i) => { const g = S.stage > 0 && i < deadT ? 1 : 0; c.d += Math.sign(g - c.d) * Math.min(.03, Math.abs(g - c.d)); });
    const order = epi.slice().sort((a, b) => a.rank - b.rank);
    order.forEach((e, i) => { const g = i < deadE ? 1 : 0; e.d += Math.sign(g - e.d) * Math.min(.04, Math.abs(g - e.d)); });
  }

  // a rounded form with a lit edge and a shadow plane, which is what gives the section its depth
  function modelled(path, w, h, base, lo, hi) {
    ctx.fillStyle = base; path(); ctx.fill();
    ctx.save(); path(); ctx.clip();
    const r = Math.max(w, h) / 2;
    ctx.strokeStyle = lo; ctx.lineWidth = Math.max(2, Math.min(w, h) * .3);
    ctx.beginPath(); ctx.arc(0, 0, r * .86, LIGHT + 1.2, LIGHT + 4.05); ctx.stroke();
    ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1.2, Math.min(w, h) * .16);
    ctx.beginPath(); ctx.arc(0, 0, r * .9, LIGHT - .85, LIGHT + .85); ctx.stroke();
    ctx.restore();
  }

  function drawBug(b, o, col, colLo, colHi, dk) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    let sc = 1; if (b.st === 'eaten') sc = Math.max(.2, 1 - b.t / 52); if (b.st === 'lyse') sc = 1 + b.t / 28; if (b.st === 'mac') sc = 1 + b.t / 38;
    ctx.scale(sc, sc);
    ctx.globalAlpha = b.st === 'fade' ? Math.max(0, 1 - b.t / 28) : (b.st === 'lyse' || b.st === 'mac') ? .7 : 1;
    const dead = b.st === 'lyse' || b.st === 'mac';
    const fill = dead ? (dk ? '#8a7f96' : '#a394ad') : col;
    const L = o.shape === 'rod' ? (o.id === 'paer' ? 2.8 : 2.0) * PX : 0, Wd = o.shape === 'rod' ? (o.id === 'paer' ? .5 : .6) * PX : 0;
    if (has('capsule') && !dead) {
      ctx.beginPath();
      const cw = (o.shape === 'rod' ? L / 2 : o.shape === 'diplo' ? 1.15 * PX : .4 * PX) + 5, ch = (o.shape === 'rod' ? Wd / 2 : o.shape === 'diplo' ? .4 * PX : .4 * PX) + 5;
      ctx.ellipse(0, 0, cw, ch, 0, 0, TAU);
      ctx.fillStyle = dk ? 'rgba(190,215,255,.13)' : 'rgba(255,255,255,.55)'; ctx.fill();
      ctx.strokeStyle = dk ? 'rgba(190,215,255,.3)' : 'rgba(255,255,255,.95)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.strokeStyle = fill;
    if (o.shape === 'rod') {
      ctx.lineWidth = .9;
      if (o.id === 'paer') {
        ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.quadraticCurveTo(-L / 2 - 6, -4, -L / 2 - 12, 1); ctx.stroke();
        if (has('adhesin')) for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(L / 2, k * 1.5); ctx.lineTo(L / 2 + 5, k * 3.6); ctx.stroke(); }
      } else {
        for (let k = -1; k <= 1; k++) { const px = k * L / 3;
          ctx.beginPath(); ctx.moveTo(px, -Wd / 2); ctx.quadraticCurveTo(px - 2, -Wd / 2 - 4, px + 2, -Wd / 2 - 8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px + 2, Wd / 2); ctx.quadraticCurveTo(px + 4, Wd / 2 + 4, px, Wd / 2 + 8); ctx.stroke(); }
        if (has('adhesin')) { ctx.lineWidth = .7; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * L / 6, -Wd / 2); ctx.lineTo(k * L / 6 + .5, -Wd / 2 - 3.2); ctx.moveTo(k * L / 6, Wd / 2); ctx.lineTo(k * L / 6 - .5, Wd / 2 + 3.2); ctx.stroke(); } }
      }
      modelled(() => { ctx.beginPath(); ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Wd / 2); }, L, Wd, fill, dead ? fill : colLo, dead ? fill : colHi);
    } else if (o.shape === 'diplo') {
      const l = 1.1 * PX / 2, w = 0.7 * PX / 2;
      for (const s of [-1, 1]) modelled(() => { ctx.beginPath(); ctx.moveTo(s * (l * 2), 0); ctx.quadraticCurveTo(s * l, -w, s * .18 * l, 0); ctx.quadraticCurveTo(s * l, w, s * (l * 2), 0); }, l * 2, w * 2, fill, dead ? fill : colLo, dead ? fill : colHi);
    } else {
      modelled(() => { ctx.beginPath(); ctx.arc(0, 0, 0.8 * PX / 2, 0, TAU); }, .8 * PX, .8 * PX, fill, dead ? fill : colLo, dead ? fill : colHi);
      ctx.lineWidth = .9; ctx.strokeStyle = dk ? 'rgba(11,6,16,.45)' : 'rgba(255,245,249,.55)'; ctx.beginPath(); ctx.arc(0, 0, .8 * PX / 2, 0, TAU); ctx.stroke();
    }
    if (!dead && b.c3 > .12) {
      ctx.fillStyle = dk ? '#8ed0ff' : '#1565b0';
      const rx = (o.shape === 'rod' ? L / 2 : o.shape === 'diplo' ? 1.1 * PX : 0.4 * PX) + 1.7;
      const ry = (o.shape === 'rod' ? Wd / 2 : o.shape === 'diplo' ? .35 * PX : 0.4 * PX) + 1.7;
      const n = Math.min(4, Math.round(b.c3 * 4));
      for (let k = 0; k < n; k++) { const an = k * 1.7 + (b.idx || 0) * .6; ctx.beginPath(); ctx.arc(Math.cos(an) * rx, Math.sin(an) * ry, 1.2, 0, TAU); ctx.fill(); }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // one cell of the lining: a modelled body, an outline and an optional nucleus
  function liningCell(P, x, y, cw, ch, base, nuc, path) {
    ctx.save(); ctx.translate(x, y);
    const p = path || (() => { ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, Math.min(7, ch * .3)); });
    modelled(p, cw, ch, rgb(base), rgba(P.epiLo, .45), rgba(P.epiHi, .5));
    ctx.strokeStyle = rgba(P.epiLo, .6); ctx.lineWidth = 1.2; p(); ctx.stroke();
    if (nuc) for (const [nx, ny, nr, ns] of nuc) { ctx.save(); ctx.translate(nx, ny); modelled(() => { ctx.beginPath(); ctx.ellipse(0, 0, nr, nr * (ns || 1), 0, 0, TAU); }, nr * 2, nr * 2 * (ns || 1), rgba(P.nuc, .95), rgba(P.epiLo, .5), rgba(P.nucHi, .65)); ctx.restore(); }
    ctx.restore();
  }
  function drawLining(e, kind, P, dk, yS, yE, t) {
    const top = yS + e.d * 9 + e.j, h = yE - top, w = e.w, cx = e.x + w / 2, first = e.i === 0;
    ctx.globalAlpha = 1 - e.d;
    // offset rows tile like brickwork; the first column also fills the half cell at the edge
    const row = (y, ch, off, fn) => { fn(cx + (off ? w / 2 : 0), y, ch); if (off && first) fn(cx - w / 2, y, ch); };
    if (kind === 'skin') {
      // stratified squamous: a dividing basal layer, cells flattening as they rise, dead keratin plates on top
      row(top + h * .84, h * .32, false, (x, y, ch) => liningCell(P, x, y, w - 1.5, ch - 1, mix(P.epi, P.epiLo, .16), [[0, 0, Math.min(6, ch * .26), 1.15]]));
      row(top + h * .56, h * .26, true, (x, y, ch) => liningCell(P, x, y, w - 1.5, ch - 1, P.epi, [[0, 0, Math.min(5, ch * .24), .9]]));
      row(top + h * .35, h * .17, false, (x, y, ch) => {
        liningCell(P, x, y, w - 1.5, ch - 1, mix(P.epi, P.epiHi, .22), null);
        ctx.fillStyle = rgba(P.nuc, .8); for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + k * w * .2 + (e.v - .5) * 5, y + (k ? 1.2 : -1), 1.5, 0, TAU); ctx.fill(); }   // keratohyalin granules
      });
      const kh = h * .26 / 3;
      for (let k = 0; k < 3; k++) row(top + kh * (k + .5), kh, k % 2 === 0, (x, y, ch) => liningCell(P, x + (e.v - .5) * 4, y, w + 2, Math.max(3, ch - 1), mix(P.kerat, P.epi, k * .16), null));
      // a squame working loose at the surface
      if (e.v > .72) { ctx.save(); ctx.translate(cx + (e.v - .85) * 30, top - 5 - e.v * 3); ctx.rotate((e.v - .85) * 2.4); ctx.fillStyle = rgba(P.kerat, .9); ctx.strokeStyle = rgba(P.epiLo, .45); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(-w * .32, -2, w * .64, 4, 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
    } else if (kind === 'uro') {
      // urothelium: small basal cells, an intermediate layer, and broad domed umbrella cells sealing the top
      row(top + h * .86, h * .28, false, (x, y, ch) => liningCell(P, x, y, w - 1.5, ch - 1, mix(P.epi, P.epiLo, .16), [[0, 0, Math.min(5.5, ch * .26), 1.1]]));
      row(top + h * .6, h * .26, true, (x, y, ch) => liningCell(P, x, y, w - 1.5, ch - 1, P.epi, [[0, 0, Math.min(5.5, ch * .25), 1]]));
      const uh = h * .47, uy = top + uh / 2, dome = Math.min(9, uh * .22), uw = w - 1.5;
      const umb = () => { ctx.beginPath(); ctx.moveTo(-uw / 2, uh / 2); ctx.lineTo(-uw / 2, -uh / 2 + dome); ctx.quadraticCurveTo(-uw / 2, -uh / 2 - dome * .5, 0, -uh / 2 - dome * .5); ctx.quadraticCurveTo(uw / 2, -uh / 2 - dome * .5, uw / 2, -uh / 2 + dome); ctx.lineTo(uw / 2, uh / 2); ctx.closePath(); };
      const nr = Math.min(6, uh * .13);
      liningCell(P, cx, uy, uw, uh, mix(P.epi, P.epiHi, .2), e.v > .6 ? [[-nr * 1.3, uh * .08, nr, 1], [nr * 1.3, uh * .12, nr, 1]] : [[0, uh * .08, nr * 1.1, 1]], umb);
      // the apical plaque that makes the bladder watertight
      ctx.strokeStyle = rgba(P.epiHi, dk ? .7 : .95); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx - uw / 2 + 3, top + dome); ctx.quadraticCurveTo(cx - uw / 2 + 2, top - dome * .42, cx, top - dome * .42); ctx.quadraticCurveTo(cx + uw / 2 - 2, top - dome * .42, cx + uw / 2 - 3, top + dome); ctx.stroke();
    } else {
      // pseudostratified ciliated epithelium: tall cells with nuclei at different heights, goblet cells, beating cilia, mucus
      const cw = w - 2.5, nr = Math.min(6.5, cw * .26), lvl = [-.1, .14, .3][e.i % 3];
      if (e.gob) {
        liningCell(P, cx, top + h / 2, cw, h, mix(P.epi, P.epiHi, .42), [[0, h * .36, nr * .9, .8]]);
        ctx.fillStyle = rgba(P.mucus, dk ? .5 : .75);
        for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.arc(cx + Math.cos(k * 2.4) * cw * .26, top + h * (.1 + .045 * k) + Math.sin(k * 1.7) * 2, Math.min(4.2, cw * .14), 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.ellipse(cx, top - 6, cw * .55, 7, 0, 0, TAU); ctx.fill();
      } else {
        liningCell(P, cx, top + h / 2, cw, h, P.epi, [[0, h * lvl, nr * .82, 1.25]]);
        ctx.strokeStyle = rgba(dk ? P.epiHi : P.epiLo, .85); ctx.lineWidth = 1.1; ctx.lineCap = 'round';
        for (let k = 0; k < 7; k++) { const px = cx - cw / 2 + 3 + k * (cw - 6) / 6, sway = Math.sin(t * .006 - px * .05) * 4.5; ctx.beginPath(); ctx.moveTo(px, top); ctx.quadraticCurveTo(px + sway * .3, top - 5, px + sway, top - 9.5); ctx.stroke(); }
      }
      // a basal stem cell tucked against the basement membrane
      if (e.i % 2 === 0) { ctx.save(); ctx.translate(e.x, yE - Math.min(8, h * .08)); const bw = Math.min(11, w * .26), bh = Math.min(8, h * .09); modelled(() => { ctx.beginPath(); ctx.ellipse(0, 0, bw, bh, 0, 0, TAU); }, bw * 2, bh * 2, rgb(mix(P.epi, P.epiLo, .25)), rgba(P.epiLo, .5), rgba(P.epiHi, .4)); ctx.fillStyle = rgba(P.nuc, .9); ctx.beginPath(); ctx.arc(0, 0, Math.min(3.2, bh * .5), 0, TAU); ctx.fill(); ctx.restore(); }
      // the mucus blanket riding on the cilia
      ctx.fillStyle = rgba(P.mucus, dk ? .13 : .3); ctx.beginPath(); ctx.ellipse(cx, top - 13 + Math.sin(e.i * 1.3) * 1.5, w * .62, 4.5 + e.v * 2, 0, 0, TAU); ctx.fill();
    }
  }

  function draw(t) {
    if (!W) return;
    const dk = dark(), P = palette(dk), o = S ? C.ORGS[S.org] : C.ORGS.ecoli;
    if (S) { sync(); if (!reduced) update(t); else { bugs = bugs.filter(live); for (const b of bugs) { b.x = b.hx; b.y = b.hy; b.born = 1; b.c3 = S.c3b; } const fr = Math.min(1, S.damage / 100); tissue.forEach((c, i) => c.d = S.stage > 0 && i < fr * tissue.length * .9 ? 1 : 0); neuts.forEach((n, i) => { n.x = W * (.2 + .6 * (i / Math.max(1, neuts.length))); n.y = H * (Z.epi + .3); n.st = 'seek'; }); } }
    const yS = H * Z.surf, yE = H * Z.epi, yV = H * Z.vessel;

    // lumen above the surface, with suspended debris
    const lum = LUMEN[o.id][dk ? 1 : 0];
    const slid = S && shiftT > 0;
    if (slid) { ctx.fillStyle = rgb(lum[0]); ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(0, shiftT * shiftT * H * .16); }
    let g = ctx.createLinearGradient(0, 0, 0, yE);
    g.addColorStop(0, rgb(lum[0])); g.addColorStop(1, rgb(lum[1]));
    ctx.fillStyle = g; ctx.fillRect(0, slid ? -H : 0, W, yE + (slid ? H : 0));
    for (const m of motes) { ctx.globalAlpha = .42; ctx.fillStyle = rgb(P.epiLo); ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;

    // tissue bed
    g = ctx.createLinearGradient(0, yE, 0, yV);
    g.addColorStop(0, rgb(P.tissue[0])); g.addColorStop(1, rgb(P.tissue[1]));
    ctx.fillStyle = g; ctx.fillRect(0, yE, W, yV - yE);
    ctx.strokeStyle = rgba(P.fib, dk ? .5 : .75);
    for (const f of fibrin) { ctx.lineWidth = f.w; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo((f.x + f.x2) / 2, (f.y + f.y2) / 2 - 8, f.x2, f.y2); ctx.stroke(); }

    // necrosis: ground the colony has destroyed goes dusky and ochre, and stays that way
    for (const c of tissue) {
      if (c.d <= .06) continue;
      const rr = c.r * 2.3, col = dk ? '116,84,42' : '134,78,52';
      const ng = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, rr);
      ng.addColorStop(0, `rgba(${col},${(.52 * c.d).toFixed(2)})`); ng.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(c.x, c.y, rr, 0, TAU); ctx.fill();
    }

    if (S && S.stage > 0 && S.innate > .15) {
      const c = centre(), rg = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, W * (.25 + S.innate * .4));
      rg.addColorStop(0, `rgba(226,42,74,${(.12 + S.innate * .3).toFixed(2)})`); rg.addColorStop(1, 'rgba(226,42,74,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, yE, W, yV - yE);
    }

    // host cells, modelled, paler as they go back
    for (const c of tissue) {
      const d = c.d, dp = c.depth;
      if (d < 1) {
        ctx.globalAlpha = 1 - d * .8;
        const base = rgb(mix(P.cell[0], P.cell[1], dp * .85));
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
        modelled(() => { ctx.beginPath(); ctx.ellipse(0, 0, c.r * (1 - d * .2), c.r * c.k * (1 - d * .2), 0, 0, TAU); }, c.r * 2, c.r * c.k * 2, base, rgba(P.cellLo, .5 - dp * .22), rgba(P.cellHi, .55 - dp * .25));
        ctx.strokeStyle = rgba(P.cellLo, .45); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, 0, c.r * (1 - d * .2), c.r * c.k * (1 - d * .2), 0, 0, TAU); ctx.stroke();
        const nr = c.r * .27 * (1 - d * .6);
        ctx.save(); ctx.translate(c.r * .13, -c.r * .1);
        modelled(() => { ctx.beginPath(); ctx.ellipse(0, 0, nr, nr * .82, 0, 0, TAU); }, nr * 2, nr * 1.6, rgba(P.nuc, .95 - dp * .3), rgba(P.cellLo, .5), rgba(P.nucHi, .7));
        ctx.restore(); ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (d > .3) {
        ctx.fillStyle = dk ? `rgba(130,110,145,${d * .5})` : `rgba(150,120,140,${d * .55})`;
        for (let k = 0; k < 5; k++) { const an = c.a + k * 1.26, rr = c.r * (.3 + d * .45); ctx.beginPath(); ctx.arc(c.x + Math.cos(an) * rr, c.y + Math.sin(an) * rr * c.k, 2.5 + (k % 3), 0, TAU); ctx.fill(); }
        ctx.fillStyle = dk ? `rgba(16,8,22,${d})` : `rgba(74,35,90,${d * .8})`; ctx.beginPath(); ctx.arc(c.x + 3, c.y - 2, 2.4, 0, TAU); ctx.fill();
      }
    }

    // pus: the creamy residue of neutrophils that died fighting
    if (pus.length) {
      ctx.fillStyle = rgba(P.pus, dk ? .5 : .8); ctx.strokeStyle = rgba(dk ? P.plate : P.epiLo, dk ? .5 : .35); ctx.lineWidth = .8;
      for (const u of pus) { ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, TAU); ctx.fill(); ctx.stroke(); }
    }

    // the barrier, drawn as the tissue it is at this site
    const kind = LINING[o.id];
    for (const e of epi) { if (e.d < 1) drawLining(e, kind, P, dk, yS, yE, t || 0); }
    ctx.globalAlpha = 1;

    // blood vessel
    g = ctx.createLinearGradient(0, yV, 0, H);
    g.addColorStop(0, rgb(P.vessel[0])); g.addColorStop(.35, rgb(P.vessel[1])); g.addColorStop(1, rgb(P.vessel[0]));
    ctx.fillStyle = g; ctx.fillRect(0, yV, W, H - yV);
    ctx.fillStyle = rgba(P.rbcLo, .9); ctx.fillRect(0, yV, W, 3.5);
    ctx.fillStyle = rgba(P.rbcHi, .35); ctx.fillRect(0, yV + 3.5, W, 1.2);
    for (const c of rbc) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
      modelled(() => { ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 6, 0, 0, TAU); }, 19, 12, rgb(P.rbc), rgba(P.rbcLo, .75), rgba(P.rbcHi, .75));
      ctx.fillStyle = rgba(P.rbcLo, .55); ctx.beginPath(); ctx.ellipse(.5, .5, 4.2, 2.4, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (!S) { vignette(dk, P); return; }

    const gp = o.gram === '+';
    const col = dk ? (gp ? '#cba2ff' : '#ff82ad') : (gp ? '#5b2a9a' : '#c2185b');
    const colLo = dk ? 'rgba(40,16,70,.55)' : 'rgba(30,6,40,.4)';
    const colHi = dk ? 'rgba(255,230,255,.5)' : 'rgba(255,255,255,.52)';

    if (has('biofilm')) {
      ctx.fillStyle = dk ? 'rgba(90,205,225,.14)' : 'rgba(64,158,208,.22)';
      for (const b of bugs) if (live(b)) { ctx.beginPath(); ctx.arc(b.x, b.y, 1.5 * PX, 0, TAU); ctx.fill(); }
    }
    for (const w of nets) {
      ctx.globalAlpha = Math.max(0, w.life) * .7; ctx.strokeStyle = dk ? '#d7c7e8' : '#8f72ad'; ctx.lineWidth = 1;
      for (let k = 0; k < 7; k++) { const an = w.a + k * .9, len = 30 * (1 - w.cut) + 6;
        ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.quadraticCurveTo(w.x + Math.cos(an) * len * .6 - 6, w.y + Math.sin(an) * len * .6 + 5, w.x + Math.cos(an) * len, w.y + Math.sin(an) * len); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    for (const p of pills) {
      const e = C.efficacy(S, p.d).e;
      ctx.fillStyle = e ? (dk ? '#45e2d0' : '#0b7a71') : (dk ? '#8b8198' : '#8f8199');
      if (p.cut) { ctx.beginPath(); ctx.arc(p.x - 3, p.y, 2, 0, TAU); ctx.arc(p.x + 3, p.y + 1, 2, 0, TAU); ctx.fill(); continue; }
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = k * 1.047; ctx.lineTo(p.x + 3.8 * Math.cos(an), p.y + 3.8 * Math.sin(an)); } ctx.fill();
      ctx.strokeStyle = e ? (dk ? 'rgba(180,255,248,.5)' : 'rgba(255,255,255,.6)') : 'rgba(255,255,255,.25)'; ctx.lineWidth = .8; ctx.stroke();
    }
    for (const b of bugs) {
      if (b.st === 'eaten') continue;
      if (b.mom && b.born < 1) {
        ctx.strokeStyle = col; ctx.lineWidth = o.shape === 'rod' ? (o.id === 'paer' ? .5 : .6) * PX : o.shape === 'diplo' ? .65 * PX : .8 * PX; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b.mom.x, b.mom.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.beginPath(); ctx.arc((b.x + b.mom.x) / 2, (b.y + b.mom.y) / 2, .7 * PX + b.born * 4, 0, TAU);
        ctx.strokeStyle = dk ? `rgba(255,255,255,${.55 * (1 - b.born)})` : `rgba(255,255,255,${.95 * (1 - b.born)})`; ctx.lineWidth = 2; ctx.stroke();
      }
      drawBug(b, o, col, colLo, colHi, dk);
    }
    for (const r of rings) {
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU);
      if (r.kind === 'mac') { ctx.strokeStyle = `rgba(80,170,240,${1 - r.r / 16})`; ctx.lineWidth = 2.6; }
      else if (r.kind === 'div') { ctx.strokeStyle = dk ? `rgba(168,255,214,${.75 * (1 - r.r / 22)})` : `rgba(0,150,96,${.6 * (1 - r.r / 22)})`; ctx.lineWidth = 2.2; }
      else { ctx.strokeStyle = `rgba(245,190,20,${1 - r.r / 38})`; ctx.lineWidth = 2; }
      ctx.stroke();
    }
    ctx.lineWidth = 1.9; ctx.lineCap = 'round';
    for (const a of abs) {
      ctx.globalAlpha = a.gone ? Math.max(0, 1 - a.gone / 2) : 1;
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.a);
      ctx.beginPath(); ctx.moveTo(0, 7.5); ctx.lineTo(0, 0); ctx.lineTo(-5.2, -6.4); ctx.moveTo(0, 0); ctx.lineTo(5.2, -6.4);
      ctx.strokeStyle = dk ? 'rgba(10,6,16,.8)' : 'rgba(255,255,255,.9)'; ctx.lineWidth = 4.4; ctx.stroke();
      ctx.strokeStyle = dk ? '#ffd964' : '#b06400'; ctx.lineWidth = 2.1; ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // neutrophils, with a ruffled membrane and visible granules
    for (const n of neuts) {
      const fade = n.st === 'dying' ? Math.max(0, 1 - n.t / 34) : 1, gulp = n.st === 'eat' ? Math.sin(Math.min(1, n.t / 42) * 3.14) * 4 : 0;
      const squeeze = n.st === 'exit' ? .6 : 1;
      ctx.globalAlpha = fade;
      ctx.save(); ctx.translate(n.x, n.y); ctx.scale(SC / squeeze, SC * squeeze);
      const body = () => {
        ctx.beginPath();
        for (let k = 0; k <= 22; k++) { const an = k / 22 * TAU, rr = 17 + gulp + Math.sin(an * 5 + n.ruf) * 1.5;
          const px = Math.cos(an) * rr, py = Math.sin(an) * rr; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.closePath();
        if (n.tgt && n.face !== undefined) { ctx.arc(Math.cos(n.face) * 14, Math.sin(n.face) * 14, 8.5, 0, TAU); }
      };
      const hg = ctx.createRadialGradient(0, 0, 9, 0, 0, 27);
      hg.addColorStop(0, dk ? 'rgba(180,204,255,.26)' : 'rgba(255,255,255,.8)');
      hg.addColorStop(1, dk ? 'rgba(180,204,255,0)' : 'rgba(255,255,255,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fill();
      modelled(body, 34, 34, rgba(P.neut, dk ? .97 : .96), rgba(P.neutLo, .55), rgba(P.neutHi, .7));
      ctx.strokeStyle = rgba(P.neutLo, dk ? .95 : .85); ctx.lineWidth = 2.1; body(); ctx.stroke();
      // granules
      ctx.fillStyle = rgba(P.gran, dk ? .55 : .36);
      for (let k = 0; k < 7; k++) { const an = k * 2.39 + n.ruf * .3; ctx.beginPath(); ctx.arc(Math.cos(an) * 9, Math.sin(an) * 8, 1.6, 0, TAU); ctx.fill(); }
      // the famously multilobed nucleus
      ctx.fillStyle = rgb(P.gran);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(-6.5 + k * 5.5, -4.5 + (k % 2 ? -2.5 : 2.5), 4, 3.4, k * .7, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = rgba(P.gran, .85); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(0, -2); ctx.lineTo(5, -6); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
      for (const b of bugs) if (b.st === 'eaten' && b.by === n) {
        ctx.beginPath(); ctx.arc(b.x, b.y + 4, 9 * Math.max(.3, 1 - b.t / 52), 0, TAU);
        ctx.fillStyle = dk ? 'rgba(18,9,28,.72)' : 'rgba(222,198,234,.95)'; ctx.fill();
        const keep = b.y; b.y += 4; drawBug(b, o, col, colLo, colHi, dk); b.y = keep;
      }
    }
    for (const f of frags) { ctx.globalAlpha = Math.max(0, f.life); ctx.fillStyle = f.col === 'bug' ? col : rgb(P.gran); ctx.beginPath(); ctx.arc(f.x, f.y, 2, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    vignette(dk, P);

    // labels, placed in clear space
    ctx.font = '600 13px Inter, sans-serif'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
    const placed = [];
    const label = (txt, x, y, c, right) => {
      const w = ctx.measureText(txt).width;
      if (right) x -= w;
      x = Math.max(8, Math.min(W - w - 8, x)); y = Math.max(16, Math.min(H - 8, y));
      for (let tries = 0; tries < 14; tries++) {
        const clash = placed.find(p => x < p.x + p.w + 6 && x + w > p.x - 6 && Math.abs(y - p.y) < 15);
        if (!clash) break;
        y = clash.y + 17;
        if (y > H - 8) y = clash.y - 17 * (tries + 1);
        if (y < 16) return;
      }
      if (placed.some(p => x < p.x + p.w + 6 && x + w > p.x - 6 && Math.abs(y - p.y) < 15)) return;
      placed.push({ x, y, w });
      ctx.strokeStyle = rgba(P.plate, .88); ctx.strokeText(txt, x, y);
      ctx.fillStyle = c || rgb(P.ink); ctx.fillText(txt, x, y);
    };
    const zc = dk ? '#bda9c9' : '#7a5588', c3c = dk ? '#8ed0ff' : '#1565b0';
    label(o.zones[0], W - 8, 18, zc, true); label(o.zones[1], W - 8, yE - 6, zc, true); label(o.zones[2], W - 8, yV - 9, zc, true); label(o.zones[3], W - 8, H - 9, dk ? '#f7ccd2' : '#7a1020', true);
    const fb = bugs.find(b => live(b) && b.born >= 1);
    if (fb) label(o.shape === 'cluster' ? 'cluster of ' + o.short : o.short, fb.x + 15, fb.y - 13);
    if (fb && fb.c3 > .25) label('C3b', fb.x + 15, fb.y + 17, c3c);
    const dv = bugs.find(b => b.mom && b.born < 1); if (dv) label('dividing', dv.x + 13, dv.y + 19);
    const mc = bugs.find(b => b.st === 'mac'); if (mc) label('membrane attack complex', mc.x + 13, mc.y - 15, c3c);
    const fn = neuts.find(n => n.st !== 'dying');
    if (fn) label(fn.st === 'exit' ? 'neutrophil leaving the vessel' : fn.st === 'eat' ? 'neutrophil engulfing' : 'neutrophil', fn.x + 23, fn.y + 5);
    if (nets[0]) label('NET', nets[0].x + 28, nets[0].y + 26, zc);
    if (pus.length > 8) label('pus (dead neutrophils)', pus[pus.length - 1].x + 12, pus[pus.length - 1].y + 4, zc);
    const fa = fn && fn.st === 'eat' ? null : abs.find(a => a.stuck); if (fa) label('antibody bound', fa.x + 9, fa.y + 17);
    if (pills[0]) label(C.DRUGS[pills[0].d].name.toLowerCase(), pills[0].x + 9, pills[0].y);
    const dc = S.stage > 0 && !mc ? tissue.find(c => c.d > .6) : null; if (dc) label('dead host cell', dc.x - 30, dc.y + 5, zc);
    ctx.font = '700 14px Sora, Inter, sans-serif';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2.5);
      const tw = ctx.measureText(f.txt).width, pw = tw + 20, ph = 24;
      const px = Math.max(6, Math.min(W - pw - 6, f.x - pw / 2)), py = Math.max(4, Math.min(H - ph - 4, f.y - 17));
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 12);
      ctx.fillStyle = f.good ? (dk ? 'rgba(96,18,56,.92)' : 'rgba(156,15,73,.95)') : (dk ? 'rgba(104,16,16,.92)' : 'rgba(168,20,20,.95)');
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText(f.txt, px + 10, py + 16.5);
    }
    ctx.globalAlpha = 1;
    if (slid) { ctx.restore(); ctx.fillStyle = rgba(P.plate, shiftT * .8); ctx.fillRect(0, 0, W, H); shiftT = Math.max(0, shiftT - .035); }
  }

  function vignette(dk, P) {
    const g = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .28, W / 2, H * .45, Math.max(W, H) * .72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, dk ? 'rgba(0,0,0,.42)' : 'rgba(70,20,50,.14)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function loop(t) { draw(t); requestAnimationFrame(loop); }

  // ---------- boot ----------
  function boot(d) {
    if (d && d.S && d.S.c3b !== undefined) { S = d.S; showEnd = d.showEnd !== false; if (d.K) K = d.K; stageSeen = S.stage; Z = ZS[S.stage]; } else $('start').classList.add('on');
    size(); render(); if (!reduced) requestAnimationFrame(loop); else draw(0);
    save();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
