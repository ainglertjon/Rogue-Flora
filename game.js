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

  function start(id) { S = C.newGame(id); showEnd = true; K = { innateKill: 0, macKill: 0, adaptKill: 0, drugKill: 0, growth: 1 }; $('start').classList.remove('on'); $('end').classList.remove('on'); resetScene(); render(); save(); }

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
    $('shop').innerHTML = GROUPS.map(([g, title]) => `<div><h3>${title}</h3>${C.TRAITS.filter(t => t.group === g).map(t0 => {
      const t = C.traitFor(o, t0.id), own = S.traits.includes(t.id), ok = C.canEvolve(o, t.id), lock = C.locked(S, t.id);
      const born = o.start.includes(t.id);
      const why = t.only ? `${C.ORGS[t.only].short} only` : `Gram-${t.gram === '+' ? 'positive' : 'negative'} only`;
      const act = own ? `<span class="have">${born ? 'Born with it' : 'Carried'}</span>`
        : !ok ? `<span class="have" style="color:var(--mute)">${esc(why)}</span>`
        : lock ? `<span class="have" style="color:var(--mute)">Needs ${esc(C.traitFor(o, t.needs).gene)} first</span>`
        : `<button data-buy="${t.id}" ${S.over || S.dna < t.dna ? 'disabled' : ''}>Evolve · ${t.dna} DNA</button>`;
      return `<div class="card${own ? ' own' : ''}"><div class="t"><b>${esc(t.name)}</b><em>${esc(t.gene)}</em></div><div class="e">${esc(t.eff)}${t.cost ? ` · <span style="color:var(--mute)">−${Math.round(t.cost * 100)}% growth</span>` : ''}</div><p class="b">${esc(t.bio)}</p>${act}</div>`;
    }).join('')}</div>`).join('');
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
    pushFloat({ txt: r.dPop >= 0 ? `colony ×${f >= 10 ? Math.round(f) : f.toFixed(1)} today` : `${Math.round((1 - f) * 100)}% of the colony killed`, x: c.x, y: c.y - 30, life: 1, good: r.dPop >= 0 });
    if (r.dHealth < -3) pushFloat({ txt: 'tissue destroyed', x: c.x, y: c.y + 46, life: 1, good: false });
    render(); save();
  }
  $('next').addEventListener('click', advance);
  $('route').addEventListener('click', e => { if (e.target.id === 'invade' && C.invade(S)) { render(); save(); } });
  $('antigen').addEventListener('click', () => { if (C.switchAntigens(S)) { for (const a of abs) { a.bug = null; a.gone = 1; } render(); save(); } });
  $('shop').addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (b && C.buy(S, b.dataset.buy)) { render(); save(); } });
  $('offer').addEventListener('click', e => { if (e.target.id === 'take' || e.target.id === 'skip') { C.resolveOffer(S, e.target.id === 'take'); render(); save(); } });
  $('again').addEventListener('click', () => { $('end').classList.remove('on'); $('start').classList.add('on'); });
  $('stay').addEventListener('click', () => { showEnd = false; $('end').classList.remove('on'); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('end').classList.contains('on')) $('stay').click();
    if (e.key === ' ' && !/BUTTON|INPUT|TEXTAREA|A/.test(e.target.tagName) && !$('start').classList.contains('on') && !$('end').classList.contains('on')) { e.preventDefault(); advance(); }
  });

  function save() { window.claude?.hot?.snapshot?.(() => ({ S, showEnd, K })); }

  // ---------- microscope scene: a cross-section, surface at the top, blood vessel at the bottom ----------
  const cv = $('scene'), ctx = cv.getContext('2d');
  let W = 0, H = 0, epi = [], tissue = [], rbc = [], bugs = [], clumps = [], neuts = [], abs = [], pills = [], nets = [], frags = [], rings = [], floats = [], stageSeen = 0, stuck = 0;
  const Z = { surf: .2, epi: .3, vessel: .82 };
  const dark = () => getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0) < 200;
  const R = (a, b) => a + Math.random() * (b - a), TAU = 6.283185;
  const has = id => S.traits.includes(id);
  const live = b => b.st === 'live';
  const PX = 11;  // pixels per micrometre

  function size() {
    const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
    if (!r.width) return;
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    epi = []; const n = Math.ceil(W / 34);
    for (let i = 0; i < n; i++) epi.push({ x: i * W / n, w: W / n, d: 0 });
    tissue = []; const cols = Math.max(4, Math.round(W / 56)), rows = Math.max(3, Math.round(H * (Z.vessel - Z.epi) / 46));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) tissue.push({ x: (i + .5 + R(-.3, .3)) * W / cols, y: H * Z.epi + (j + .5 + R(-.25, .25)) * H * (Z.vessel - Z.epi) / rows, r: R(17, 23), k: R(.75, 1), a: R(0, TAU), d: 0 });
    const bx = W / 2, by = H * Z.epi;
    tissue.sort((p, q) => Math.hypot(p.x - bx, (p.y - by) * 1.3) - Math.hypot(q.x - bx, (q.y - by) * 1.3));
    epi.forEach(e => e.rank = Math.abs(e.x + e.w / 2 - bx));
    rbc = []; for (let i = 0; i < Math.round(W / 40); i++) rbc.push({ x: R(0, W), y: R(H * (Z.vessel + .05), H * .97), v: R(.6, 1.3) });
    clumps = []; for (const b of bugs) place(b);
    if (reduced) draw(0);
  }
  const roScene = new ResizeObserver(size); roScene.observe(cv);

  function resetScene() { bugs = []; clumps = []; neuts = []; abs = []; pills = []; nets = []; frags = []; rings = []; floats = []; stageSeen = 0; for (const c of tissue) c.d = 0; for (const e of epi) e.d = 0; }
  function centre() { const st = S ? S.stage : 0; return { x: W / 2, y: st === 0 ? H * (Z.surf - .04) : H * (Z.epi + .2) }; }

  function zoneHome(z) {
    const spread = (Math.random() + Math.random() - 1);
    if (z === 0) return { x: W / 2 + spread * W * .36, y: H * Z.epi - 16 - Math.random() * H * .09 };
    if (z === 1) { const dep = Math.pow(Math.random(), 1.4); return { x: W / 2 + spread * W * (.16 + dep * .3), y: H * (Z.epi + .03) + dep * H * (Z.vessel - Z.epi - .08) }; }
    return { x: R(0, W), y: R(H * (Z.vessel + .05), H * .96) };
  }
  // staphylococci pile into clumps; the others sit singly
  function newClump(z) { const h = zoneHome(z), c = { x: h.x, y: h.y, z, n: 0 }; clumps.push(c); return c; }
  function place(b, parent) {
    const st = S ? S.stage : 0, u = Math.random();
    const z = parent ? parent.z : st === 0 ? 0 : st === 1 ? (u < .2 ? 0 : 1) : (u < .12 ? 0 : u < .7 ? 1 : 2);
    b.z = z;
    if (S && C.ORGS[S.org].shape === 'cluster') {
      let c = parent && parent.clump && parent.clump.z === z ? parent.clump : null;
      if (!c) {
        const pool = clumps.filter(k => k.z === z && k.n < 22);
        c = (pool.length && Math.random() < .72) ? pool[Math.floor(Math.random() * pool.length)] : newClump(z);
      }
      b.clump = c; b.idx = c.n++;
      // daughters settle at right angles to the last split, but never quite let go
      const a = b.idx * 1.5708 + Math.floor(b.idx / 4) * .9 + R(-.35, .35), rr = b.idx ? 0.46 * PX * Math.sqrt(b.idx) * R(.88, 1.12) : 0;
      b.hx = c.x + Math.cos(a) * rr; b.hy = c.y + Math.sin(a) * rr;
    } else {
      const h = parent ? { x: parent.hx + R(-26, 26), y: parent.hy + R(-14, 14) } : zoneHome(z);
      b.hx = h.x; b.hy = h.y;
    }
    if (z === 0) b.hy = Math.min(b.hy, H * Z.epi - 12);
  }
  function newBug(parent) {
    const c = centre(), b = { x: parent ? parent.x : c.x + R(-20, 20), y: parent ? parent.y : c.y + R(-6, 6), a: parent ? parent.a + (C.ORGS[S.org].shape === 'cluster' ? 1.5708 : 0) : R(0, TAU), v: R(-.4, .4), st: 'live', t: 0, born: parent ? 0 : 1, mom: parent || null, ab: 0, c3: 0 };
    place(b, parent && Math.random() < .8 ? parent : null);
    return b;
  }
  function pushFloat(f) { if (floats.length > 2) floats.shift(); for (const g of floats) if (Math.abs(g.y - f.y) < 22 && Math.abs(g.x - f.x) < 190) f.y = g.y - 24; floats.push(f); }
  function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const an = R(0, TAU), sp = R(.5, 2.2); frags.push({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 1, col }); } }

  function sync() {
    if (!S) return;
    if (S.stage !== stageSeen) { clumps = clumps.filter(c => c.z <= S.stage); for (const b of bugs) if (live(b) && (S.stage > stageSeen ? Math.random() < .8 : b.z > S.stage)) place(b); stageSeen = S.stage; }
    const want = S.pop <= 0 ? 0 : Math.round(Math.max(3, Math.min(150, (S.pop - 2.8) * 17)));
    const alive = bugs.filter(live);
    let need = want - alive.length;
    if (reduced) { while (need-- > 0) { const b = newBug(null); b.x = b.hx; b.y = b.hy; bugs.push(b); } }
    else if (need > 0 && (!alive.length || Math.random() < .07 + need * .022)) {
      const ready = alive.filter(b => b.born >= 1 && !b.kid);
      const mom = ready[Math.floor(Math.random() * ready.length)];
      if (mom || !alive.length) { const kid = newBug(mom); if (mom) mom.kid = kid; bugs.push(kid); }
    }
    const extra = alive.length - want;
    if (extra > 0) { stuck++; if (reduced || stuck > 240) { const b = alive[Math.floor(Math.random() * alive.length)]; b.st = 'fade'; b.t = 0; if (reduced) for (let i = 1; i < extra; i++) alive[i].st = 'fade'; } } else stuck = 0;

    const wantN = Math.round(S.innate * 9);
    while (neuts.filter(n => n.st !== 'dying').length < wantN) neuts.push({ x: R(W * .1, W * .9), y: H * (Z.vessel + .02), st: 'exit', tgt: null, eaten: 0, t: 0, cool: R(0, 60), wob: R(0, TAU) });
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

    for (let i = bugs.length - 1; i >= 0; i--) {
      const b = bugs[i]; b.t++;
      if (b.st === 'live') {
        // C3b accumulates on the surface; the capsule and the inhibitors keep it off
        const tgtC3 = S.c3b * R(.7, 1.3);
        b.c3 += (tgtC3 - b.c3) * .02;
        if (b.born < 1) { b.born += .02; if (b.mom && b.born < 1) { const m = b.mom, sp = (clump ? .78 : 1.1) * PX * b.born; b.x = m.x + Math.cos(m.a) * sp; b.y = m.y + Math.sin(m.a) * sp; b.a = m.a + (clump ? 1.5708 : 0); continue; } if (b.mom) { b.mom.kid = null; b.mom = null; } }
        if (b.z === 2) { b.hx += .7; if (b.hx > W + 20) { b.hx = -20; b.x = -20; } }
        b.a += b.v * (clump ? .006 : .04);
        const pull = clump ? .05 : .02, wob = clump ? .06 : .35;
        b.x += (b.hx - b.x) * pull + Math.cos(b.a) * wob * still; b.y += (b.hy - b.y) * pull + Math.sin(b.a) * wob * still;
        if (has('toxin') && b.z > 0 && Math.random() < .0015) rings.push({ x: b.x, y: b.y, r: 3, kind: 'toxin' });
        // membrane attack: only a Gram-negative outer membrane can be pierced
        if (mayKill && S.mac > .12 && Math.random() < .0009 * S.mac * 60) { b.st = 'mac'; b.t = 0; rings.push({ x: b.x, y: b.y, r: 2, kind: 'mac' }); }
      } else if (b.st === 'eaten') { const n = b.by; b.x += (n.x - b.x) * .2; b.y += (n.y - b.y) * .2; if (b.t > 70) bugs.splice(i, 1); }
      else if (b.st === 'lyse' || b.st === 'mac') { if (b.t > 26) { burst(b.x, b.y, 'bug', b.st === 'mac' ? 12 : 9); bugs.splice(i, 1); } }
      else if (b.st === 'fade') { if (b.t > 40) bugs.splice(i, 1); }
    }

    // neutrophils squeeze out of the vessel, follow the C5a gradient and engulf what is opsonised
    const rateN = (surplus ? .05 : .006) + .012 * (K.innateKill + K.adaptKill);
    for (let i = neuts.length - 1; i >= 0; i--) {
      const n = neuts[i]; n.t++;
      if (n.st === 'dying') { if (n.t === 1 && alive.length && Math.random() < .5) nets.push({ x: n.x, y: n.y, a: R(0, TAU), life: 1, cut: 0 }); if (n.t > 45) neuts.splice(i, 1); continue; }
      if (n.st === 'exit') { n.y -= .9; if (n.y < H * Z.vessel - 14) { n.st = 'seek'; n.t = 0; } continue; }
      if (n.st === 'eat') { if (n.t > 55) { n.st = 'seek'; n.cool = 40; if (n.eaten >= 4) { n.st = 'dying'; n.t = 0; } } continue; }
      if (n.cool > 0) n.cool--;
      if (n.tgt && !live(n.tgt)) n.tgt = null;
      if (!n.tgt && n.cool <= 0 && mayKill && Math.random() < rateN) {
        let best = null, bd = 1e9;
        for (const b of alive) { if (b.born < 1 || b.hunter) continue; const d = Math.hypot(b.x - n.x, b.y - n.y) - (b.ab ? 150 : 0) - b.c3 * 120 + (b.z === 0 ? 120 : 0); if (d < bd) { bd = d; best = b; } }
        if (best) { n.tgt = best; best.hunter = n; }
      }
      const c = centre(), gx = n.tgt ? n.tgt.x : c.x + Math.cos(n.wob + t / 2500) * W * .25, gy = n.tgt ? n.tgt.y : Math.max(H * (Z.epi + .08), c.y + 30 + Math.sin(n.wob * 2 + t / 2100) * H * .14);
      const dx = gx - n.x, dy = gy - n.y, d = Math.hypot(dx, dy) || 1, sp = n.tgt ? 1.9 : .5;
      n.x += dx / d * Math.min(sp, d); n.y += dy / d * Math.min(sp, d);
      if (n.tgt && d < 15) {
        const b = n.tgt; n.tgt = null; b.hunter = null;
        const grip = b.ab ? 1 : b.c3;    // no handle, no phagocytosis
        if (Math.random() > .25 + grip * .75) { b.x += dx / d * 26 + R(-8, 8); b.y += dy / d * 26; n.cool = 50; pushFloat({ txt: has('capsule') ? 'no grip through the capsule' : 'nothing to grip', x: n.x, y: n.y - 22, life: .7, good: true }); }
        else if (has('toxin') && Math.random() < .35) { rings.push({ x: b.x, y: b.y, r: 3, kind: 'toxin' }); burst(n.x, n.y, 'neut', 12); n.st = 'dying'; n.t = 0; pushFloat({ txt: 'leukocidin kills the neutrophil', x: n.x, y: n.y - 22, life: .7, good: true }); }
        else { b.st = 'eaten'; b.t = 0; b.by = n; n.st = 'eat'; n.t = 0; n.eaten++; for (const a of abs) if (a.bug === b) a.gone = 1; }
      }
    }

    // antibodies leave the blood and coat bacteria, which also lets C1q fire the classical pathway
    for (let i = abs.length - 1; i >= 0; i--) {
      const a = abs[i];
      if (a.gone) { a.gone += .05; if (a.gone > 2) abs.splice(i, 1); continue; }
      if (a.bug && !live(a.bug)) { a.gone = 1; continue; }
      if (!a.bug && alive.length && Math.random() < .03) { const b = alive[Math.floor(Math.random() * alive.length)]; if (b.ab < 3 && b.born >= 1) { a.bug = b; a.stuck = 0; a.off = R(0, TAU); } }
      if (a.bug) {
        if (a.stuck) { const an = a.bug.a + a.off; a.x = a.bug.x + Math.cos(an) * PX; a.y = a.bug.y + Math.sin(an) * PX; a.a = an + 1.5708; }
        else { const dx = a.bug.x - a.x, dy = a.bug.y - a.y, d = Math.hypot(dx, dy) || 1; a.x += dx / d * 2.2; a.y += dy / d * 2.2; a.a = Math.atan2(dy, dx) + 1.5708; if (d < 10) { a.stuck = 1; a.bug.ab++; } }
      } else { a.x += Math.sin(t / 900 + i) * .4; a.y += (H * (Z.epi + .25) - a.y) * .004 + Math.cos(t / 700 + i) * .3; a.a += .01; }
    }

    const rateD = .004 + .006 * K.drugKill + (surplus ? .03 : 0);
    for (const p of pills) {
      p.t++;
      if (p.st === 'bounce') { p.x += p.vx; p.y += p.vy; p.vx *= .95; p.vy *= .95; if (p.t > 50) p.st = 'drift'; continue; }
      if (p.tgt && !live(p.tgt)) p.tgt = null;
      if (!p.tgt && Math.random() < rateD && alive.length) { const b = alive[Math.floor(Math.random() * alive.length)]; if (b.born >= 1) p.tgt = b; }
      if (p.tgt) {
        const dx = p.tgt.x - p.x, dy = p.tgt.y - p.y, d = Math.hypot(dx, dy) || 1; p.x += dx / d * 2.6; p.y += dy / d * 2.6;
        if (d < 7) {
          const b = p.tgt, e = C.efficacy(S, p.d).e; p.tgt = null;
          const tol = (has('biofilm') ? .35 : 1) * (has('persister') ? .6 : 1);
          if (mayKill && Math.random() < e * tol) { b.st = 'lyse'; b.t = 0; if (b.hunter) b.hunter.tgt = null; for (const a of abs) if (a.bug === b) a.gone = 1; p.x = R(0, W); p.y = H; }
          else { p.st = 'bounce'; p.t = 0; p.vx = -dx / d * 3 + R(-1, 1); p.vy = -dy / d * 3 + R(-1, 1); if (!e) { p.cut = 30; if (Math.random() < .25) pushFloat({ txt: C.efficacy(S, p.d).why.startsWith('Intrinsic') ? 'cannot get in' : 'drug defeated', x: b.x, y: b.y - 16, life: .6, good: true }); } }
        }
      } else { p.x += R(-.8, .8); p.y += R(-.9, .7); if (p.y < 4) p.y = H; if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; }
      if (p.cut) p.cut--;
    }

    for (let i = nets.length - 1; i >= 0; i--) { const w = nets[i]; if (has('nuclease')) w.cut += .012; w.life -= .0016 + w.cut * .02; if (w.life <= 0) nets.splice(i, 1); }
    for (let i = frags.length - 1; i >= 0; i--) { const f = frags[i]; f.x += f.vx; f.y += f.vy; f.vx *= .94; f.vy *= .94; f.life -= .03; if (f.life <= 0) frags.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += r.kind === 'mac' ? .5 : .9; if (r.r > (r.kind === 'mac' ? 16 : 38)) rings.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= .35; floats[i].life -= .011; if (floats[i].life <= 0) floats.splice(i, 1); }
    for (const c of rbc) { c.x += c.v; if (c.x > W + 12) c.x = -12; }

    const frac = Math.min(1, S.damage / 100), deadT = Math.round(frac * tissue.length * .9), deadE = (S.stage > 0 ? 2 : 0) + Math.round(frac * epi.length * .6);
    tissue.forEach((c, i) => { const g = S.stage > 0 && i < deadT ? 1 : 0; c.d += Math.sign(g - c.d) * Math.min(.02, Math.abs(g - c.d)); });
    const order = epi.slice().sort((a, b) => a.rank - b.rank);
    order.forEach((e, i) => { const g = i < deadE ? 1 : 0; e.d += Math.sign(g - e.d) * Math.min(.03, Math.abs(g - e.d)); });
  }

  // one bacterium, drawn to its real shape and proportions
  function drawBug(b, o, col, dk) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    let sc = 1; if (b.st === 'eaten') sc = Math.max(.2, 1 - b.t / 70); if (b.st === 'lyse') sc = 1 + b.t / 40; if (b.st === 'mac') sc = 1 + b.t / 55;
    ctx.scale(sc, sc);
    ctx.globalAlpha = b.st === 'fade' ? Math.max(0, 1 - b.t / 40) : (b.st === 'lyse' || b.st === 'mac') ? .75 : 1;
    const dead = b.st === 'lyse' || b.st === 'mac', fill = dead ? (dk ? '#8a7f96' : '#9a8aa6') : col;
    if (has('capsule') && !dead) { ctx.beginPath(); ctx.ellipse(0, 0, (o.id === 'paer' ? 2.8 : o.id === 'ecoli' ? 2.0 : 1.1) * PX / 2 + 5, (o.micro.size.includes('×') ? .7 : .8) * PX / 2 + 5, 0, 0, TAU); ctx.fillStyle = dk ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.72)'; ctx.fill(); }
    ctx.fillStyle = fill; ctx.strokeStyle = fill;
    if (o.shape === 'rod') {
      const L = (o.id === 'paer' ? 2.8 : 2.0) * PX, Wd = (o.id === 'paer' ? 0.5 : 0.6) * PX;
      ctx.lineWidth = .9;
      if (o.id === 'paer') {
        ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.quadraticCurveTo(-L / 2 - 6, -4, -L / 2 - 12, 1); ctx.stroke();       // one polar flagellum
        if (has('adhesin')) for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(L / 2, k * 1.5); ctx.lineTo(L / 2 + 5, k * 3.6); ctx.stroke(); }   // polar type IV pili
      } else {
        for (let k = -1; k <= 1; k++) { const px = k * L / 3;                                                             // flagella all over
          ctx.beginPath(); ctx.moveTo(px, -Wd / 2); ctx.quadraticCurveTo(px - 2, -Wd / 2 - 4, px + 2, -Wd / 2 - 8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px + 2, Wd / 2); ctx.quadraticCurveTo(px + 4, Wd / 2 + 4, px, Wd / 2 + 8); ctx.stroke(); }
        if (has('adhesin')) { ctx.lineWidth = .7; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * L / 6, -Wd / 2); ctx.lineTo(k * L / 6 + .5, -Wd / 2 - 3.2); ctx.moveTo(k * L / 6, Wd / 2); ctx.lineTo(k * L / 6 - .5, Wd / 2 + 3.2); ctx.stroke(); } }
      }
      ctx.beginPath(); ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Wd / 2); ctx.fill();
    } else if (o.shape === 'diplo') {
      // lancet-shaped pair, pointed ends outward, flat faces together
      const l = 1.1 * PX / 2, w = 0.7 * PX / 2;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * (l * 2), 0); ctx.quadraticCurveTo(s * l, -w, s * .18 * l, 0); ctx.quadraticCurveTo(s * l, w, s * (l * 2), 0); ctx.fill(); }
    } else {
      ctx.beginPath(); ctx.arc(0, 0, 0.8 * PX / 2, 0, TAU); ctx.fill();
      ctx.lineWidth = .9; ctx.strokeStyle = dk ? 'rgba(11,6,16,.5)' : 'rgba(255,245,249,.6)'; ctx.stroke();
    }
    // C3b landing on the surface, and antibody-driven opsonisation on top of it
    if (!dead && b.c3 > .12) {
      ctx.fillStyle = dk ? '#7fc4ff' : '#1f6fc4';
      const rx = (o.shape === 'rod' ? (o.id === 'paer' ? 2.8 : 2.0) * PX / 2 : o.shape === 'diplo' ? 1.1 * PX : 0.4 * PX) + 1.6;
      const ry = (o.shape === 'rod' ? (o.id === 'paer' ? .5 : .6) * PX / 2 : o.shape === 'diplo' ? .35 * PX : 0.4 * PX) + 1.6;
      const n = Math.min(4, Math.round(b.c3 * 4));
      for (let k = 0; k < n; k++) { const an = k * 1.7 + (b.idx || 0) * .6; ctx.beginPath(); ctx.arc(Math.cos(an) * rx, Math.sin(an) * ry, 1.15, 0, TAU); ctx.fill(); }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function draw(t) {
    if (!W) return;
    const dk = dark(), o = S ? C.ORGS[S.org] : C.ORGS.ecoli;
    if (S) { sync(); if (!reduced) update(t); else { bugs = bugs.filter(live); for (const b of bugs) { b.x = b.hx; b.y = b.hy; b.born = 1; b.c3 = S.c3b; } const fr = Math.min(1, S.damage / 100); tissue.forEach((c, i) => c.d = S.stage > 0 && i < fr * tissue.length * .9 ? 1 : 0); neuts.forEach((n, i) => { n.x = W * (.2 + .6 * (i / Math.max(1, neuts.length))); n.y = H * (Z.epi + .3); n.st = 'seek'; }); } }
    const yS = H * Z.surf, yE = H * Z.epi, yV = H * Z.vessel;
    ctx.fillStyle = dk ? '#0b0610' : '#fdf3f6'; ctx.fillRect(0, 0, W, yE);
    ctx.fillStyle = dk ? '#120a19' : '#f7d3df'; ctx.fillRect(0, yE, W, yV - yE);
    if (S && S.stage > 0 && S.innate > .15) { const c = centre(), g = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, W * (.25 + S.innate * .4)); g.addColorStop(0, `rgba(220,40,70,${(.1 + S.innate * .28).toFixed(2)})`); g.addColorStop(1, 'rgba(220,40,70,0)'); ctx.fillStyle = g; ctx.fillRect(0, yE, W, yV - yE); }
    for (const c of tissue) {
      const d = c.d;
      if (d < 1) {
        ctx.globalAlpha = 1 - d * .8; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * (1 - d * .2), c.r * c.k * (1 - d * .2), c.a, 0, TAU);
        ctx.fillStyle = dk ? '#1c1128' : '#f2bccd'; ctx.fill(); ctx.strokeStyle = dk ? '#34224a' : '#e59ab5'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(c.x + 3, c.y - 2, c.r * .28 * (1 - d * .6), c.r * .22 * (1 - d * .6), c.a, 0, TAU); ctx.fillStyle = dk ? '#3a2859' : '#8d6bb5'; ctx.fill(); ctx.globalAlpha = 1;
      }
      if (d > .3) { ctx.fillStyle = dk ? `rgba(120,100,130,${d * .5})` : `rgba(150,120,140,${d * .55})`; for (let k = 0; k < 5; k++) { const an = c.a + k * 1.26, rr = c.r * (.3 + d * .45); ctx.beginPath(); ctx.arc(c.x + Math.cos(an) * rr, c.y + Math.sin(an) * rr * c.k, 2.5 + (k % 3), 0, TAU); ctx.fill(); } ctx.fillStyle = dk ? `rgba(20,10,24,${d})` : `rgba(74,35,90,${d * .8})`; ctx.beginPath(); ctx.arc(c.x + 3, c.y - 2, 2.4, 0, TAU); ctx.fill(); }
    }
    for (const e of epi) {
      if (e.d >= 1) continue;
      ctx.globalAlpha = 1 - e.d; const sh = e.d * 8;
      ctx.beginPath(); ctx.roundRect(e.x + 1.5, yS + sh, e.w - 3, yE - yS - sh, 6); ctx.fillStyle = dk ? '#2a1a3d' : '#eaa2bd'; ctx.fill(); ctx.strokeStyle = dk ? '#49306b' : '#d77c9f'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(e.x + e.w / 2, (yS + yE) / 2 + 3, 5, 6.5, 0, 0, TAU); ctx.fillStyle = dk ? '#4a3470' : '#7b56a8'; ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = dk ? '#2a0d15' : '#f3a6a6'; ctx.fillRect(0, yV, W, H - yV);
    ctx.fillStyle = dk ? '#5a2030' : '#c94a5a'; ctx.fillRect(0, yV, W, 4);
    for (const c of rbc) { ctx.beginPath(); ctx.ellipse(c.x, c.y, 9, 5.5, 0, 0, TAU); ctx.fillStyle = dk ? '#8f2a3a' : '#d9485a'; ctx.fill(); ctx.beginPath(); ctx.ellipse(c.x, c.y, 4, 2.2, 0, 0, TAU); ctx.fillStyle = dk ? '#6e1f2c' : '#c23a4c'; ctx.fill(); }
    if (!S) return;
    const gp = o.gram === '+', col = dk ? (gp ? '#c79bff' : '#ff7aa8') : (gp ? '#5b2a9a' : '#c2185b');
    if (has('biofilm')) { ctx.fillStyle = dk ? 'rgba(90,200,220,.13)' : 'rgba(70,160,210,.2)'; for (const b of bugs) if (live(b)) { ctx.beginPath(); ctx.arc(b.x, b.y, 1.5 * PX, 0, TAU); ctx.fill(); } }
    // NETs: webs of neutrophil DNA, frayed by a nuclease
    for (const w of nets) {
      ctx.globalAlpha = Math.max(0, w.life) * .65; ctx.strokeStyle = dk ? '#cdbce0' : '#9a7fb8'; ctx.lineWidth = 1;
      for (let k = 0; k < 7; k++) { const an = w.a + k * .9, len = 30 * (1 - w.cut) + 6;
        ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.quadraticCurveTo(w.x + Math.cos(an) * len * .6 - 6, w.y + Math.sin(an) * len * .6 + 5, w.x + Math.cos(an) * len, w.y + Math.sin(an) * len); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    for (const p of pills) {
      const e = C.efficacy(S, p.d).e; ctx.fillStyle = e ? (dk ? '#3fd6c6' : '#0f8a80') : (dk ? '#7d748a' : '#8f8199');
      if (p.cut) { ctx.beginPath(); ctx.arc(p.x - 3, p.y, 2, 0, TAU); ctx.arc(p.x + 3, p.y + 1, 2, 0, TAU); ctx.fill(); continue; }
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = k * 1.047; ctx.lineTo(p.x + 3.6 * Math.cos(an), p.y + 3.6 * Math.sin(an)); } ctx.fill();
    }
    for (const b of bugs) {
      if (b.st === 'eaten') continue;
      if (b.mom && b.born < 1) { ctx.strokeStyle = col; ctx.lineWidth = o.shape === 'rod' ? (o.id === 'paer' ? .5 : .6) * PX : o.shape === 'diplo' ? .65 * PX : .8 * PX; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.mom.x, b.mom.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.beginPath(); ctx.arc((b.x + b.mom.x) / 2, (b.y + b.mom.y) / 2, .7 * PX + b.born * 4, 0, TAU); ctx.strokeStyle = dk ? `rgba(255,255,255,${.5 * (1 - b.born)})` : `rgba(255,255,255,${.9 * (1 - b.born)})`; ctx.lineWidth = 2; ctx.stroke(); }
      drawBug(b, o, col, dk);
    }
    for (const r of rings) {
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU);
      if (r.kind === 'mac') { ctx.strokeStyle = `rgba(80,160,230,${1 - r.r / 16})`; ctx.lineWidth = 2.5; } else { ctx.strokeStyle = `rgba(242,183,5,${1 - r.r / 38})`; ctx.lineWidth = 2; }
      ctx.stroke();
    }
    ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    for (const a of abs) { ctx.globalAlpha = a.gone ? Math.max(0, 1 - a.gone / 2) : 1; ctx.strokeStyle = dk ? '#f2c94c' : '#a87900'; ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.a); ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(0, 0); ctx.lineTo(-3.5, -4.5); ctx.moveTo(0, 0); ctx.lineTo(3.5, -4.5); ctx.stroke(); ctx.restore(); }
    ctx.globalAlpha = 1;
    for (const n of neuts) {
      const fade = n.st === 'dying' ? Math.max(0, 1 - n.t / 45) : 1, gulp = n.st === 'eat' ? Math.sin(Math.min(1, n.t / 55) * 3.14) * 4 : 0;
      const squeeze = n.st === 'exit' ? .55 : 1;
      ctx.globalAlpha = fade; ctx.save(); ctx.translate(n.x, n.y); ctx.scale(1 / squeeze, squeeze);
      ctx.beginPath(); ctx.arc(0, 0, 17 + gulp, 0, TAU); ctx.fillStyle = dk ? 'rgba(66,48,88,.92)' : 'rgba(255,247,251,.94)'; ctx.fill(); ctx.strokeStyle = dk ? '#8a6db3' : '#b98fd0'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
      if (n.tgt) { const an = Math.atan2(n.tgt.y - n.y, n.tgt.x - n.x); ctx.beginPath(); ctx.arc(n.x + Math.cos(an) * 14, n.y + Math.sin(an) * 14, 8, 0, TAU); ctx.fillStyle = dk ? 'rgba(66,48,88,.92)' : 'rgba(255,247,251,.94)'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(n.x, n.y, 16, 0, TAU); ctx.fill(); }
      ctx.fillStyle = dk ? '#a488d8' : '#5b3a8a'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(n.x - 7 + k * 5, n.y - 5 + (k % 2 ? -2 : 2), 3.6, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const b of bugs) if (b.st === 'eaten' && b.by === n) { ctx.beginPath(); ctx.arc(b.x, b.y + 4, 8 * Math.max(.3, 1 - b.t / 70), 0, TAU); ctx.fillStyle = dk ? 'rgba(20,10,30,.7)' : 'rgba(226,205,236,.95)'; ctx.fill(); const keep = b.y; b.y += 4; drawBug(b, o, col, dk); b.y = keep; }
    }
    for (const f of frags) { ctx.globalAlpha = Math.max(0, f.life); ctx.fillStyle = f.col === 'bug' ? col : (dk ? '#a488d8' : '#b98fd0'); ctx.beginPath(); ctx.arc(f.x, f.y, 2, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.font = '600 13px Inter, sans-serif'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    const placed = [];
    const label = (txt, x, y, c, right) => {
      const w = ctx.measureText(txt).width;
      if (right) x -= w;
      x = Math.max(6, Math.min(W - w - 6, x)); y = Math.max(14, Math.min(H - 6, y));
      // nudge off anything already written, then give up rather than overlap
      for (let tries = 0; tries < 14; tries++) {
        const clash = placed.find(p => x < p.x + p.w + 6 && x + w > p.x - 6 && Math.abs(y - p.y) < 15);
        if (!clash) break;
        y = clash.y + 17;
        if (y > H - 6) { y = clash.y - 17 * (tries + 1); }
        if (y < 14) return;
      }
      if (placed.some(p => x < p.x + p.w + 6 && x + w > p.x - 6 && Math.abs(y - p.y) < 15)) return;
      placed.push({ x, y, w });
      ctx.strokeStyle = dk ? 'rgba(11,6,16,.85)' : 'rgba(255,245,249,.9)'; ctx.strokeText(txt, x, y);
      ctx.fillStyle = c || (dk ? '#f3eaf7' : '#2a1440'); ctx.fillText(txt, x, y);
    };
    const zc = dk ? '#b6a3c2' : '#6b4a78';
    label(o.zones[0], W - 8, 16, zc, true); label(o.zones[1], W - 8, yE - 5, zc, true); label(o.zones[2], W - 8, yV - 8, zc, true); label(o.zones[3], W - 8, H - 8, dk ? '#f3c6cc' : '#6d1220', true);
    const fb = bugs.find(b => live(b) && b.born >= 1);
    if (fb) label(o.shape === 'cluster' ? 'cluster of ' + o.short : o.short, fb.x + 14, fb.y - 12);
    if (fb && fb.c3 > .25) label('C3b', fb.x + 14, fb.y + 16, dk ? '#7fc4ff' : '#1f6fc4');
    const dv = bugs.find(b => b.mom && b.born < 1); if (dv) label('dividing', dv.x + 12, dv.y + 18);
    const mc = bugs.find(b => b.st === 'mac'); if (mc) label('membrane attack complex', mc.x + 12, mc.y - 14, dk ? '#7fc4ff' : '#1f6fc4');
    const fn = neuts.find(n => n.st !== 'dying');
    if (fn) label(fn.st === 'exit' ? 'neutrophil leaving the vessel' : fn.st === 'eat' ? 'neutrophil engulfing' : 'neutrophil', fn.x + 22, fn.y + 4);
    if (nets[0]) label('NET', nets[0].x + 28, nets[0].y + 26, zc);
    const fa = fn && fn.st === 'eat' ? null : abs.find(a => a.stuck); if (fa) label('antibody bound', fa.x + 8, fa.y + 16);
    if (pills[0]) label(C.DRUGS[pills[0].d].name.toLowerCase(), pills[0].x + 8, pills[0].y);
    const dc = S.stage > 0 && !mc ? tissue.find(c => c.d > .6) : null; if (dc) label('dead host cell', dc.x - 30, dc.y + 4, zc);
    ctx.font = '700 15px Sora, Inter, sans-serif';
    for (const f of floats) { ctx.globalAlpha = Math.min(1, f.life * 2.5); label(f.txt, f.x - ctx.measureText(f.txt).width / 2, f.y, f.good ? (dk ? '#ff9fc0' : '#a3124d') : (dk ? '#ff8a8a' : '#b01818')); }
    ctx.globalAlpha = 1;
  }
  function loop(t) { draw(t); requestAnimationFrame(loop); }

  // ---------- boot ----------
  function boot(d) {
    if (d && d.S && d.S.c3b !== undefined) { S = d.S; showEnd = d.showEnd !== false; if (d.K) K = d.K; stageSeen = S.stage; } else $('start').classList.add('on');
    size(); render(); if (!reduced) requestAnimationFrame(loop); else draw(0);
    save();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
