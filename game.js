// Rogue Flora — the live scene. Dark-field fluorescence, real time, direct control.
{
  const C = window.RogueFlora, SCN = window.RogueScenarios;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = 6.283185307;
  const R = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  let S = null, SCEN = null, ORG = null, showEnd = true, labTab = 'emr';

  /* ======================= procedural audio ======================= */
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

  /* ======================= palette & glow ======================= */
  const COL = {
    bug: [53, 224, 176], bugHi: [160, 255, 220], neut: [255, 138, 43], neutHi: [255, 212, 150],
    nuc: [120, 48, 10], ab: [255, 217, 138], drug: [168, 85, 247], drugHi: [214, 170, 255],
    blood: [224, 36, 94], bloodHi: [255, 120, 150], bloodLo: [110, 10, 36], c3: [78, 168, 255],
    dna: [120, 255, 190], net: [190, 210, 255], pus: [226, 214, 160], gold: [255, 200, 61], necro: [150, 85, 34]
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const glows = new Map();
  function glow(c, r) {
    const k = c.join() + '|' + r;
    let g = glows.get(k);
    if (g) return g;
    const d = Math.max(2, Math.ceil(r * 2)), cv2 = document.createElement('canvas');
    cv2.width = cv2.height = d;
    const x = cv2.getContext('2d'), rad = x.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    rad.addColorStop(0, rgba(c, 0.5)); rad.addColorStop(0.32, rgba(c, 0.19));
    rad.addColorStop(0.68, rgba(c, 0.05)); rad.addColorStop(1, rgba(c, 0));
    x.fillStyle = rad; x.fillRect(0, 0, d, d);
    if (glows.size > 90) glows.clear();
    glows.set(k, cv2); return cv2;
  }
  // glow sprites are cached, so sizes are quantised to keep the cache small
  function haze(c, x, y, r, a) {
    const q = Math.max(4, Math.round(r / 6) * 6);
    ctx.globalAlpha = a; ctx.drawImage(glow(c, q), x - q, y - q, q * 2, q * 2); ctx.globalAlpha = 1;
  }

  /* ======================= start screen ======================= */
  // difficulty from the balance sweep: 80 seeded games per pair under thoughtful play
  const DIFF = { 'wound/saureus': 1, 'wound/sepi': 2, 'catheter/ecoli': 3, 'catheter/paer': 3, 'vent/paer': 2, 'vent/saureus': 2, 'cold/spneumo': 2, 'cold/saureus': 2 };
  const DIFFN = ['', 'APPROACHABLE', 'TOUGH', 'BRUTAL'];
  function renderStart() {
    $('scens').innerHTML = Object.values(SCN).map(sc => `<button class="pickbtn" data-scen="${sc.id}">
      <em>${esc(sc.when)}</em><b>${esc(sc.name)}</b><span>${esc(sc.blurb)}</span></button>`).join('');
    $('pick').hidden = true;
    $('pickh').textContent = 'Choose a situation';
  }
  function renderOrgs(sid) {
    const sc = SCN[sid];
    $('pickw').textContent = sc.how;
    $('orgs').innerHTML = Object.keys(sc.orgs).map(id => {
      const o = C.ORGS[id], d = DIFF[sid + '/' + id] || 2;
      return `<button class="pickbtn" data-scen="${sid}" data-org="${id}">
        <span class="diff d${d}">${DIFFN[d]}</span>${orgSvg(o)}
        <b><i>${esc(o.short)}</i></b>
        <span class="gram">Gram-${o.gram === '+' ? 'positive' : 'negative'} · ${esc(o.micro.size)}</span>
        <span class="why">${esc(sc.orgs[id])}</span>
        <span style="margin-top:7px;color:var(--bug)">${esc(o.style)}</span></button>`;
    }).join('');
    $('pick').hidden = false;
    $('pick').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }
  function orgSvg(o) {
    const c = '#35e0b0';
    let g = '';
    for (let i = 0; i < 7; i++) {
      const x = 16 + (i % 4) * 27 + (i > 3 ? 13 : 0), y = 14 + Math.floor(i / 4) * 19;
      if (o.shape === 'rod') { const L = o.id === 'paer' ? 20 : 14, w = o.id === 'paer' ? 4.2 : 5.8; g += `<g transform="translate(${x} ${y}) rotate(${-25 + i * 13})"><rect x="${-L / 2}" y="${-w / 2}" width="${L}" height="${w}" rx="${w / 2}" fill="${c}" opacity=".9"/></g>`; }
      else if (o.shape === 'diplo') g += `<g transform="translate(${x} ${y}) rotate(${i * 24})"><ellipse cx="-4" cy="0" rx="5" ry="3.5" fill="${c}" opacity=".9"/><ellipse cx="4" cy="0" rx="5" ry="3.5" fill="${c}" opacity=".9"/></g>`;
      else { const n = 3 + (i % 3); for (let k = 0; k < n; k++) g += `<circle cx="${x + Math.cos(k * 2.4) * 4.5}" cy="${y + Math.sin(k * 2.4) * 4.5}" r="3.5" fill="${c}" opacity=".9"/>`; }
    }
    return `<svg class="osvg" viewBox="0 0 130 52" aria-hidden="true">${g}</svg>`;
  }

  /* ======================= HUD ======================= */
  const fmt = p => {
    if (p <= 0) return '0';
    const n = Math.pow(10, p);
    if (n < 1e3) return String(Math.round(n));
    if (n < 1e6) return (n / 1e3).toFixed(1) + 'K';
    if (n < 1e9) return (n / 1e6).toFixed(1) + 'M';
    if (n < 1e12) return (n / 1e9).toFixed(1) + 'B';
    return (n / 1e12).toFixed(1) + 'T';
  };
  function renderHud() {
    if (!S) return;
    const tight = innerWidth <= 760;                        // short labels, so none has to be dropped
    const L = (long, short) => tight ? short : long;
    const stats = [
      [L('Population', 'Pop'), fmt(S.pop), (S.pop / 10) * 100, 'var(--bug)', ''],
      [L('Transmission', 'Spread'), Math.round(S.trans) + '%', S.trans, 'var(--gold)', ''],
      [L('Tissue damage', 'Damage'), Math.round(S.lesion || 0) + '%', S.lesion || 0, 'var(--necro)', ''],
    [L('Blood supply', 'Blood'), Math.round(perfNow * 100) + '%', perfNow * 100,
      perfNow < .3 ? 'var(--bug)' : perfNow < .6 ? 'var(--gold)' : 'var(--blood)', ''],
    ...(foci.filter(f => !f.gone).length > 1 ? [['Foci', String(foci.filter(f => !f.gone).length), Math.min(100, foci.filter(f => !f.gone).length * 34), 'var(--gold)', '']] : []),
      [L('Host health', 'Health'), Math.round(S.health) + '%' + (S.harm > 0.5 && !tight ? ' \u2193' + S.harm.toFixed(1) + '/d' : S.harm > 0.5 ? ' \u2193' : ''),
        S.health, S.harm > 0.5 ? 'var(--blood)' : 'var(--neut)', ''],
      ['DNA', Math.floor(S.dna) + ' / ' + S.dnaNeed, (S.dna / S.dnaNeed) * 100, 'var(--drug2)', ''],
      ['Day', C.day(S) + ' / ' + C.LIMIT, (S.t / (C.LIMIT * C.DAY)) * 100, 'var(--c3)', '']
    ];
    $('stats').innerHTML = stats.map(([l, v, p, c, cls]) =>
      `<div class="st ${cls}"><span>${l}</span><b>${esc(v)}</b><i><u style="width:${clamp(p, 0, 100)}%;background:${c}"></u></i></div>`).join('');
    const el = $('intent');
    if (S.over) { el.className = 'calm'; el.textContent = S.over.title.toUpperCase(); }
    else if (S.intent) { el.className = ''; el.textContent = `⚠ ${S.intent.label} IN ${Math.max(0, Math.ceil(S.intent.at - S.t))}s`; }
    else if (S.waveT > 0) { el.className = 'live'; el.textContent = `${C.DRUGS[S.waveDrug].name.toUpperCase()} WAVE ACTIVE`; }
    else if (S.drugs.length) { el.className = 'live'; el.textContent = `ON ${S.drugs.map(d => C.DRUGS[d].name.toUpperCase()).join(' + ')}`; }
    else if (S.lisStage >= 0 && S.lisStage < 4) { el.className = 'calm'; el.textContent = 'CULTURE PENDING'; }
    else { el.className = 'calm'; el.textContent = 'PATIENT STABLE'; }
  }
  function renderAbil() {
    if (!S) return;
    const bar = $('abil'); bar.hidden = false;
    bar.innerHTML = Object.keys(C.ABIL).map(k => {
      const a = C.ABIL[k], st = S.ab[k], ready = C.abilityReady(S, k);
      const frac = st.t > 0 ? st.t / a.dur : st.cd > 0 ? 1 - st.cd / a.cd : 1;
      const col = st.t > 0 ? '#35e0b0' : st.cd > 0 ? '#5c668a' : k === 'shield' ? '#6fd0ff' : k === 'antigen' ? '#35e0b0' : '#ff5c7a';
      const short = { shield: 'Biofilm', antigen: 'Antigens', burst: 'Burst' }[k];
      return `<button class="ab${st.t > 0 ? ' on' : ''}" data-k="${k}"${ready ? '' : ' disabled'} title="${esc(a.name + ' — ' + a.eff)}">
        <span class="ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="2.5"/>
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round"
          stroke-dasharray="${(frac * 97.4).toFixed(1)} 97.4"/></svg><b>${a.key}</b></span>
        <em>${short}</em></button>`;
    }).join('');
  }

  /* ======================= lab drawer: EMR, LIS, biology ======================= */
  const TAGN = { vital: 'OBSERVATION', med: 'MEDICATION', order: 'ORDER', lab: 'NOTE' };
  function renderLab() {
    if (!S) return;
    const b = $('labbody');
    if (labTab === 'emr') {
      b.innerHTML = `<h4>${esc(SCEN.name)} · ${esc(SCEN.when)}</h4>` + (S.emr.length
        ? S.emr.map(r => `<div class="rec"><time>${esc(r.stamp)}</time><div>
            <span class="tag t-${r.kind}">${TAGN[r.kind] || 'NOTE'}</span>
            <p>${esc(r.text)}</p>${r.detail ? `<details><summary>Why this happens</summary><p>${esc(r.detail)}</p></details>` : ''}</div></div>`).join('')
        : `<p class="pend">No entries. The patient has not come to anyone's attention yet.</p>`);
    } else if (labTab === 'lis') {
      const stages = ['the Gram stain', 'culture growth', 'organism identification', 'susceptibilities'];
      const prog = S.lisStage < 0 ? 'No specimen has been sent.' : S.lisStage >= 4 ? 'Panel reported.' : `In progress — awaiting ${stages[S.lisStage]}.`;
      b.innerHTML = `<h4>Laboratory information system</h4><p class="pend">${esc(prog)}</p>`
        + (S.lisStage >= 4 ? `<h4>Susceptibility report (AST) · isolate ${S.cultures}</h4><table><tr><th>Drug</th><th>Class</th><th>Result</th></tr>` + ORG.ladder.map(id => {
          const e = C.efficacy(S, id), lab = e.e === 1 ? 'S' : e.e > 0 ? 'I' : 'R';
          return `<tr><td>${esc(C.DRUGS[id].name)}</td><td class="mut">${esc(C.DRUGS[id].cls)}</td><td><span class="sir ${lab}">${lab}</span> <span class="mut">${esc(e.why)}</span></td></tr>`;
        }).join('') + `</table><p class="pend">What the panel cannot see: biofilm and persister cells are tolerance, not resistance. They survive the drug and are still reported susceptible.</p>` : '')
        + (S.lis.length ? S.lis.map(r => `<div class="rec"><time>${esc(r.stamp)}</time><div>
            <span class="tag st-${r.status}">${esc(r.status.toUpperCase())}</span>
            <p>${esc(r.text)}</p>${r.detail ? `<details><summary>Why this happens</summary><p>${esc(r.detail)}</p></details>` : ''}</div></div>`).join('')
          : `<p class="pend">Nothing has reached the laboratory.</p>`);
    } else {
      b.innerHTML = `<h4>${esc(ORG.name)}</h4><p style="color:var(--mut);font-size:13.5px;line-height:1.55">${esc(ORG.blurb)}</p>`
        + `<table>${[['Home', ORG.home], ['Size', ORG.micro.size], ['Arrangement', ORG.micro.arrange], ['Division', ORG.micro.planes], ['Motility', ORG.micro.motility], ['Doubling', ORG.micro.doubling], ['Resembles', C.resemblance(S)]]
          .map(([k, v]) => `<tr><td class="mut">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`
        + `<h4>Your genome</h4>` + S.traits.map(id => { const t = C.traitFor(ORG, id); return `<div class="rec"><time>${esc(t.gene || '—')}</time><div><p>${esc(t.name)}</p><details><summary>The biology</summary><p>${esc(t.bio)}</p></details></div></div>`; }).join('')
        + `<h4>Event log</h4>` + S.log.slice(0, 20).map(e => `<div class="rec"><time>D${e.day}</time><div><p>${esc(e.text)}</p>${e.bio ? `<details><summary>The biology</summary><p>${esc(e.bio)}</p></details>` : ''}</div></div>`).join('');
    }
  }
  function openLab(on) {
    $('lab').classList.toggle('on', on);
    $('labbtn').setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) { renderLab(); Snd.stopHum(); }
  }
  for (const t of ['emr', 'lis', 'bio']) $('tab-' + t).addEventListener('click', () => {
    labTab = t;
    for (const u of ['emr', 'lis', 'bio']) $('tab-' + u).setAttribute('aria-selected', u === t ? 'true' : 'false');
    renderLab();
  });
  $('labclose').addEventListener('click', () => openLab(false));
  $('labbtn').addEventListener('click', () => openLab(!$('lab').classList.contains('on')));

  /* ======================= mutation draft ======================= */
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
  function renderDraft() {
    if (!S || !S.draft) { $('draft').classList.remove('on'); return; }
    $('dcards').innerHTML = S.draft.map(id => {
      const t = C.traitFor(ORG, id);
      const pc = Math.round(t.cost * 100);
      const cls = pc >= 12 ? 'c-red' : pc > 0 ? 'c-amb' : 'c-ok';
      const cost = pc > 0 ? `−${pc}% growth speed` : id === 'biofilm' ? 'Slower spread' : 'No fitness cost';
      const tint = t.group === 'resist' ? 'var(--drug2)' : t.group === 'survive' ? 'var(--neut)' : 'var(--bug)';
      const ans = C.answers(S, id);                          // the drug this card would blunt, right now
      return `<button class="mcard g-${t.group}" data-pick="${id}">${ans ? `<em class="ans">Answers ${esc(C.DRUGS[ans].name)}</em>` : ''}
        <svg class="ic" viewBox="0 0 62 62" style="color:${tint}" aria-hidden="true">${TICON[id] || GICON[t.group]}</svg>
        <b>${esc(t.name)}</b><span class="gene">${esc(t.gene || '—')}</span>
        <p>${esc(t.eff)}</p><span class="cost ${cls}">${esc(cost)}</span></button>`;
    }).join('');
    $('reroll').disabled = S.dna < S.dnaNeed + 5;
    $('draft').classList.add('on');
  }
  $('dcards').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    if (C.draftPick(S, b.dataset.pick)) { Snd.gene(); renderDraft(); renderHud(); renderLab(); }
  });
  $('reroll').addEventListener('click', () => { if (C.draftReroll(S)) { Snd.divide(); renderDraft(); renderHud(); } });
  $('skip').addEventListener('click', () => { C.draftSkip(S); renderDraft(); renderHud(); });

  /* ======================= scene state ======================= */
  const cv = $('scene'), ctx = cv.getContext('2d');
  let W = 0, H = 0, PX = 17, SC = 1;
  const WORLD = 2.8;                       // the body is wider than the window
  let WW = 0, camX = 0, camT = 0, barTop = 1e9;
  const visible = (x, pad) => x > camX - (pad || 80) && x < camX + W + (pad || 80);
  let bugs = [], clumps = [], neuts = [], abs = [], dnas = [], nets = [], pus = [], waves = [],
    frags = [], rings = [], floats = [], cells = [], rbc = [], motes = [], fibres = [], seedFx = [];
  // Every focus of infection on the board. foci[0] is the one you started in; the rest
  // were seeded from the bloodstream and go on growing wherever they landed.
  let foci = [], active = 0;
  let rally = { x: 0, y: 0 }, drag = false, vOpen = 0, hole = null, holeOpen = 0, shake = 0, flash = 0;
  const focOf = b => foci[b.f] || foci[0] || { r: rally };
  const ralOf = b => focOf(b).r;
  let vessels = [], segs = [], PG = null, vesLayer = null, perfNow = 1, holdNow = 1, perfT = 0, perfSaid = 0, nearVes = null;
  let cols = [], coach = '', coachA = 0, coachKey = '', overT = 0, turn = 0, harmT = 0;
  let camLock = 0, camLockX = 0;                           // the camera goes to watch a seeding
  let spent = 0, spentT = 0, spentSaid = 0, necroSaid = false;
  const Z = { lin0: 0.115, lin1: 0.245 };
  const yL0 = () => H * Z.lin0, yL1 = () => H * Z.lin1;
  // There is no floor of blood. Layer 2 means "inside a vessel", wherever that vessel runs.
  const layerAt = (y, b) => (b && b.inVes) ? 2 : y > yL1() ? 1 : 0;
  // The body runs left to right through the scenario's regions, each with its own rules.
  const REGS = () => (typeof SCEN !== 'undefined' && SCEN && SCEN.regions) || [];
  const regAt = x => clamp(Math.floor(x / WW * (REGS().length || 1)), 0, Math.max(0, REGS().length - 1));
  const regK = (x, k) => { const r = REGS()[regAt(x)]; return r && r[k] !== undefined ? r[k] : 1; };
  let regNow = 0, regMark = -1, travel = null;              // travel: a place picked on the body map
  const MAPH = () => W < 620 ? 32 : Math.round(26 * clamp(SC, .92, 1.1));   // a thumb needs more room
  const has = id => S.traits.includes(id);
  const live = b => b.st === 'live';
  const keys = {};

  const LOOK = {                                            // radius, flatness, tilt
    cells: [27, 43, .66, 1, 3.14], fat: [46, 60, .88, 1, .5], fascia: [54, 76, .14, .22, .06],
    muscle: [56, 72, .3, .38, .05], tubule: [38, 50, .8, 1, .6], alveoli: [46, 62, .82, 1, .6], plug: [27, 40, .7, 1, 3.14]
  };
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    SC = clamp(W / 1000, 0.62, 1.25); PX = 19 * SC;
    // a phone needs headroom: the win panel sits over the lumen, and must not cover the colony
    if (W < 620) { Z.lin0 = 0.265; Z.lin1 = 0.37; } else { Z.lin0 = 0.15; Z.lin1 = 0.27; }
    WW = W * WORLD;
    cells = [];
    const nc = Math.max(5, Math.round(WW / (104 * SC))), nr = Math.max(3, Math.round(H * (1 - Z.lin1) / (92 * SC)));
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++)
    {
      const x = (i + .5 + R(-.3, .3)) * WW / nc, y = H * Z.lin1 + (j + .5 + R(-.26, .26)) * H * (1 - Z.lin1) / nr;
      const look = (REGS()[regAt(x)] || {}).look || 'cells';
      const [r0, r1, k0, k1, tilt] = LOOK[look] || LOOK.cells;
      cells.push({ x, y, look, r: R(r0, r1) * SC, k: R(k0, k1), a: R(-tilt, tilt), d: 0 });
    }
    buildVessels();
    motes = []; for (let i = 0; i < Math.round(WW / 12); i++) motes.push({ x: R(0, WW), y: R(0, H), r: R(.6, 2.1) * SC, v: R(2, 11), p: R(0, TAU) });
    fibres = []; for (let i = 0; i < Math.round(WW / 36); i++) { const x = R(-40, WW + 40), y = R(H * Z.lin1, H); fibres.push({ x, y, x2: x + R(-120, 120), y2: y + R(-34, 34), w: R(.4, 1.1) }); }
    REGS().forEach((r, i) => {                               // fascia is sheets of parallel collagen
      if (r.look !== 'fascia') return;
      const b = WW / REGS().length;
      for (let k = 0; k < 34; k++) { const x = (i + R(0, .8)) * b, y = R(H * Z.lin1, H); fibres.push({ x, y, x2: x + R(.18, .3) * b, y2: y + R(-7, 7), w: R(1, 2), f: 1 }); }
    });
    cols = [];
    const ncol = Math.max(6, Math.round(WW / (44 * SC)));
    for (let i = 0; i < ncol; i++) cols.push({ x: i * WW / ncol, w: WW / ncol, i, j: R(-2.5, 2.5) * SC, v: Math.random(), u: Math.random(), z: Math.random(), gob: Math.random() < .2, sq: Math.random() });
    if (!rally.x) { rally.x = startX(); rally.y = yL0() - 14 * SC; }
    camX = clamp(rally.x - W / 2, 0, Math.max(0, WW - W));
    const ab = $('abil').getBoundingClientRect();            // keep text clear of the ability bar
    barTop = ab.height ? Math.max(0, ab.top - r.top) : H;
  }
  new ResizeObserver(size).observe(cv);

  /* ============ the vessel network ============
     Tissue is perfused by a tree, not floored by a river: trunks come up from below,
     branch into venules and end in capillaries. Where a vessel runs you get food, but
     also neutrophils (they leave the circulation at post-capillary venules) and the
     antibiotic, which can only reach you where blood does. Where none runs you are
     slow and starving — and almost untouchable. */
  function buildVessels() {
    vessels = []; segs = [];
    const l1 = yL1(), top = l1 + (H - l1) * .12, bot = H + 26;
    const wave = (x0, y0, x1, y1, n) => {           // a vessel never runs straight
      const pts = [], dx = x1 - x0, dy = y1 - y0, nx = -dy, ny = dx, len = Math.hypot(dx, dy) || 1;
      for (let i = 0; i <= n; i++) {
        const u = i / n, k = Math.sin(u * Math.PI) * R(-.16, .16) + Math.sin(u * 7.1 + x0) * .035;
        pts.push({ x: x0 + dx * u + nx / len * k * len, y: y0 + dy * u + ny / len * k * len });
      }
      return pts;
    };
    const add = (pts, r0, r1, kind) => {
      const pa = new Path2D();                               // the curve is fixed: build it once
      pa.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++)
        pa.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
      pa.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      let x0 = 1e9, x1 = -1e9;
      for (const pt of pts) { if (pt.x < x0) x0 = pt.x; if (pt.x > x1) x1 = pt.x; }
      const v = { pts, path: pa, x0, x1, r0: r0 * SC, r1: r1 * SC, kind, open: 0, press: 0, id: vessels.length };
      vessels.push(v);
      for (let i = 0; i < pts.length - 1; i++) {
        const u = i / Math.max(1, pts.length - 2);
        segs.push({ v, x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y, r: v.r0 + (v.r1 - v.r0) * u, u0: i / (pts.length - 1) });
      }
      return v;
    };
    // Tissue is perfused from below: trunks rise, branch into venules, and feed a
    // superficial plexus that runs just under the lining. Some stretches are left bare —
    // avascular tissue is where nothing can reach you, and nothing can feed you.
    const tips = [];
    let x = R(40, 150) * SC;
    while (x < WW + 200 * SC) {
      const vk = regK(clamp(x, 0, WW - 1), 'vasc');          // muscle is laced with vessels, fascia barely has any
      if (Math.random() < clamp(.16 + (1 - vk) * .5, .02, .5)) { x += R(300, 460) * SC; continue; }  // an avascular stretch
      const tipY = top + R(.02, .2) * (H - l1);
      const trunk = add(wave(x + R(-30, 30), bot, x + R(-70, 70) * SC, tipY, 7), R(13, 17), R(7, 9), 'vein');
      const nb = vk < .7 ? 1 : 2 + (Math.random() < .35 * vk * vk ? 1 : 0);
      for (let k = 0; k < nb; k++) {
        const at = trunk.pts[1 + Math.floor(Math.random() * (trunk.pts.length - 2))];
        const dir = Math.random() < .5 ? -1 : 1;
        const bx = at.x + dir * R(150, 350) * SC, by = at.y - R(.04, .24) * H;
        const br = add(wave(at.x, at.y, clamp(bx, -60, WW + 60), clamp(by, top - 30, H), 6), R(6.5, 9), R(3, 4.5), 'venule');
        const end = br.pts[br.pts.length - 1];
        if (end.y < top + (H - l1) * .3) tips.push(end);
        if (Math.random() < .7) {
          const at2 = br.pts[2 + Math.floor(Math.random() * 3)] || br.pts[2];
          add(wave(at2.x, at2.y, clamp(at2.x + dir * R(70, 190) * SC, -40, WW + 40),
            clamp(at2.y - R(.03, .14) * H, top - 40, H), 5), R(3, 4.2), R(1.5, 2.1), 'cap');
        }
      }
      tips.push({ x: trunk.pts[trunk.pts.length - 1].x, y: tipY });
      x += R(340, 480) * SC / clamp(vk, .7, 1.45);
    }
    // the superficial plexus: venules arcading sideways just under the lining, with
    // capillary loops rising into it. This is the ground that bleeds when you scratch it.
    tips.sort((a2, b2) => a2.x - b2.x);
    for (let i = 0; i < tips.length - 1; i++) {
      const p0 = tips[i], p1 = tips[i + 1];
      if (p1.x - p0.x > 430 * SC || Math.random() < .3) continue;    // not every tip arcades: leave gaps bare
      const arc = add(wave(p0.x, p0.y, p1.x, p1.y, 6), R(4.5, 6.5), R(4, 5.5), 'venule');
      const nl = Math.random() < .7 ? 1 : 0;
      for (let k = 0; k < nl; k++) {
        const at = arc.pts[1 + Math.floor(Math.random() * (arc.pts.length - 2))];
        add(wave(at.x, at.y, at.x + R(-26, 26) * SC, Math.max(l1 + 10 * SC, at.y - R(.05, .13) * H), 4),
          R(2.6, 3.6), R(1.4, 2), 'cap');
      }
    }
    // perfusion is sampled on a coarse grid once, then read per frame
    const cw = 34 * SC, y0 = l1;
    const nx = Math.max(2, Math.ceil(WW / cw)), ny = Math.max(2, Math.ceil((H - y0) / cw));
    const a = new Float32Array(nx * ny);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const px = (i + .5) * cw, py = y0 + (j + .5) * cw;
      let best = 0;
      for (const sg of segs) {
        if (Math.abs(sg.x1 - px) > 300 * SC && Math.abs(sg.x2 - px) > 300 * SC) continue;
        const d = segDist(px, py, sg);
        const reach = 52 * SC + 3.1 * sg.r;
        const p = clamp(1 - (d - sg.r) / reach, 0, 1);
        if (p > best) best = p;
      }
      a[j * nx + i] = best;
    }
    PG = { nx, ny, cw, y0, a };
    bakeVessels();
    rbc = [];
    for (const v of vessels) {
      const n = Math.round(v.pts.length * (v.kind === 'vein' ? 1.4 : v.kind === 'venule' ? .75 : .35));
      for (let i = 0; i < n; i++) rbc.push({ v, u: Math.random(), sp: R(.1, .2) * (v.kind === 'cap' ? .55 : 1), s: R(.6, 1) * (v.kind === 'cap' ? .5 : v.kind === 'venule' ? .72 : 1), a: R(0, TAU) });
    }
  }
  // The tree never moves, so it is painted once into an offscreen layer and the visible
  // slice is blitted each frame. Only a torn vessel and the drug wave are redrawn live.
  function strokeVessel(c, ve, open) {
    const wide = ve.kind === 'vein', pa = ve.path;
    c.lineCap = 'round';
    c.strokeStyle = rgba(COL.blood, wide ? .055 : .04); c.lineWidth = (ve.r0 + ve.r1) * 3.4; c.stroke(pa);
    c.strokeStyle = rgba(COL.blood, open ? .62 : .46); c.lineWidth = ve.r0 + ve.r1; c.stroke(pa);
    c.strokeStyle = rgba(COL.bloodLo, .3); c.lineWidth = (ve.r0 + ve.r1) * .5; c.stroke(pa);
    c.strokeStyle = rgba(COL.bloodHi, open ? .8 : .5); c.lineWidth = Math.max(1, (open ? 2.1 : 1.3) * SC); c.stroke(pa);
    c.lineCap = 'butt';
  }
  function bakeVessels() {
    const d = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(WW * d)), h = Math.max(1, Math.round(H * d));
    if (w * h > 36e6) { vesLayer = null; return; }            // too big to cache: draw it live
    vesLayer = document.createElement('canvas');
    vesLayer.width = w; vesLayer.height = h;
    const c = vesLayer.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    for (const ve of vessels) strokeVessel(c, ve, false);
  }
  function segDist(px, py, sg) {
    const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L = dx * dx + dy * dy || 1;
    const t = clamp(((px - sg.x1) * dx + (py - sg.y1) * dy) / L, 0, 1);
    return Math.hypot(px - (sg.x1 + dx * t), py - (sg.y1 + dy * t));
  }
  function perfAt(x, y) {
    if (!PG || y < yL1()) return 1;                       // the surface is not tissue
    const i = clamp(Math.floor(x / PG.cw), 0, PG.nx - 1), j = clamp(Math.floor((y - PG.y0) / PG.cw), 0, PG.ny - 1);
    return PG.a[j * PG.nx + i];
  }
  // the vessel nearest a point, with how far outside its wall that point is
  function vesNear(x, y, max) {
    let best = null, bd = max === undefined ? 1e9 : max;
    for (const sg of segs) {
      if (Math.abs(sg.x1 - x) > 420 * SC && Math.abs(sg.x2 - x) > 420 * SC) continue;
      const d = segDist(x, y, sg) - sg.r;
      if (d < bd) { bd = d; best = sg; }
    }
    return best ? { v: best.v, d: bd, seg: best } : null;
  }
  function pointOn(v, u) {
    const n = v.pts.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const a = v.pts[i], b = v.pts[i + 1];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k,
      r: v.r0 + (v.r1 - v.r0) * clamp(u, 0, 1), ax: b.x - a.x, ay: b.y - a.y };
  }

  function newBug(mom, fi) {
    const f = mom ? mom.f : (fi === undefined ? 0 : fi);
    const rl = (foci[f] || { r: { x: WW / 2, y: yL0() * .55 } }).r;
    const b = {
      x: mom ? mom.x : rl.x + R(-40, 40), y: mom ? mom.y : rl.y + R(-26, 26),
      a: mom ? mom.a + (ORG.shape === 'cluster' ? 1.5708 : R(-.5, .5)) : R(0, TAU),
      st: 'live', t: 0, born: mom ? 0 : 1, mom: mom || null, c3: 0, ab: 0, idx: 0, clump: null,
      wob: R(0, TAU), ph: R(0, TAU), sq: 0, by: null, f: f
    };
    if (ORG.shape === 'cluster') {
      // a full clump does not grow wider: the next cell starts a new one, beside the rally point
      let cl = clumps.find(c => c.f === f && c.n < c.cap && Math.hypot(c.x - rl.x, c.y - rl.y) < 190 * SC);
      if (!cl) {
        let x = rl.x + R(-120, 120) * SC, y = rl.y + R(-70, 70) * SC;
        for (let tries = 0; tries < 8; tries++) {
          if (!clumps.some(c => Math.hypot(c.x - x, c.y - y) < 46 * SC)) break;
          x = rl.x + R(-150, 150) * SC; y = rl.y + R(-90, 90) * SC;
        }
        if (rl.y < yL0() && rl.y > yL0() - 40 * SC) y = yL0() - R(12, 34) * SC;   // settled on the lining
        cl = { f: f, x: clamp(x, 20, Math.max(20, WW - 20)), y: clamp(y, 12, Math.max(12, H - 12)), n: 0, cap: Math.round(3 + Math.pow(Math.random(), 1.6) * 19) };
        clumps.push(cl);
      }
      b.clump = cl; b.idx = cl.n++;
      const an = b.idx * 2.39996 + R(-.25, .25), rr = b.idx ? .52 * PX * Math.sqrt(b.idx) * R(.9, 1.1) : 0;
      b.ox = Math.cos(an) * rr; b.oy = Math.sin(an) * rr;
      b.x = cl.x + b.ox; b.y = cl.y + b.oy;
    }
    return b;
  }
  function say(txt, x, y, kind, tone) {
    const at2 = floats.findIndex(f => f.kind === kind);
    if (at2 >= 0) floats.splice(at2, 1);
    if (floats.length > 2) floats.shift();
    floats.push({ txt, x, y, kind, tone: tone || 'good', life: 1.5 });
  }
  // One cell leaves in the blood and lodges somewhere far away. The focus it came
  // from does not move: this is seeding, not migration.
  function seedFocus(m) {
    const nreg = Math.max(1, REGS().length), band = WW / nreg;
    const home = Math.floor(clamp(foci[0].r.x, 0, WW - 1) / band);
    const used = foci.filter(f => !f.gone).map(f => Math.floor(clamp(f.px, 0, WW - 1) / band));
    let reg = -1, bd = -1;
    for (let i = 0; i < nreg; i++) {
      if (used.includes(i)) continue;
      const d = Math.abs(i - home) + (i > home ? 0.5 : 0);      // downstream for preference
      if (d > bd) { bd = d; reg = i; }
    }
    if (reg < 0) reg = (home + 2) % nreg;
    const px = (reg + .5) * band;
    const src = centreOf(active);
    seedFx.push({ x0: src.x, x1: px, y: clamp(src.y, yL1() + 40 * SC, H - 60 * SC), p: 0, m, reg, px });
    Snd.breach(); shake = Math.max(shake, .7);
    say('CARRIED AWAY IN THE BLOOD', clamp(src.x, 40, WW - 40), clamp(src.y - 40 * SC, 60, H - 150), 'stage');
  }
  function landSeed(fx) {
    if (!S || S.over) return;
    const m = fx.m, l1 = yL1();
    const f = { id: foci.length, key: m.key, name: m.name, organ: m.organ, dx: m.dx, met: m, px: fx.px, born: 0, empty: 0,
      r: { x: fx.px, y: l1 + (H - l1) * .42 } };
    foci.push(f);
    for (let i = 0; i < 5; i++) bugs.push(newBug(null, f.id));
    shake = 1; flash = .7; Snd.breach();
    camLockX = fx.px; camLock = 2.6; renderHud();
    say('NEW FOCUS \u00b7 ' + String(m.organ || m.name).toUpperCase() + ' \u00b7 CLICK TO STEER IT', fx.px, f.r.y - 66 * SC, 'stage');
    burst(fx.px, f.r.y, COL.bugHi, 16, 3.2);
  }
  // Which death this cell dies is decided by what is actually killing the colony right now,
  // so what you watch on screen and what the population bar does are the same thing.
  function killOne(alive, shF, shR) {
    if (!alive.length) return;
    if (S.over && S.over.kind === 'cleared') {
      const b0 = alive[Math.floor(Math.random() * alive.length)];
      b0.st = 'lyse'; b0.t = 0; burst(b0.x, b0.y, COL.bugHi, 5, 2.2);
      if (Math.random() < .5) Snd.lyse();
      return;
    }
    const L = (S.loss || {}), causes = [
      ['drug', L.drug || 0], ['innate', L.innate || 0], ['mac', L.mac || 0],
      ['adapt', L.adapt || 0], ['wash', L.wash || 0]
    ];
    let tot = 0; for (const c of causes) tot += c[1];
    let pick = 'innate';
    if (tot > 1e-6) { let r = Math.random() * tot; for (const c of causes) { r -= c[1]; if (r <= 0) { pick = c[0]; break; } } }
    const pool = {
      wash: alive.filter(b => layerAt(b.y, b) === 0),
      adapt: alive.filter(b => b.ab > .3),
      mac: alive.filter(b => layerAt(b.y, b) > 0),
      drug: alive.filter(b => !b.res || Math.random() < .5),
      innate: alive
    }[pick];
    let b = (pool && pool.length ? pool : alive);
    // all else equal, the exposed cells go first
    let worst = null, ws = -1;
    for (let k = 0; k < Math.min(9, b.length); k++) {
      const c = b[Math.floor(Math.random() * b.length)];
      const sc2 = (pick === 'drug' ? perfAt(c.x, c.y) : c.c3 + c.ab) + Math.hypot(c.x - shR.x, c.y - shR.y) / (4000 * SC) + (c.f === shF ? .2 : 0);
      if (sc2 > ws) { ws = sc2; worst = c; }
    }
    b = worst || b[0];
    if (pick === 'wash') { b.st = 'wash'; b.t = 0; }
    else if (pick === 'mac') { b.st = 'mac'; b.t = 0; rings.push({ x: b.x, y: b.y, r: 2, k: 'mac' }); }
    else if (pick === 'drug') { b.st = 'lyse'; b.t = 0; burst(b.x, b.y, COL.drugHi, 6, 2.6); if (Math.random() < .25) Snd.lyse(); }
    else if (pick === 'adapt') { b.st = 'lyse'; b.t = 0; burst(b.x, b.y, COL.ab, 5, 2.2); }
    else {                                           // taken by a phagocyte, at the nearest one
      let n = null, nd = 1e9;
      for (const x of neuts) { if (x.st === 'dying') continue; const d = Math.hypot(x.x - b.x, x.y - b.y); if (d < nd) { nd = d; n = x; } }
      if (n && nd < 220 * SC) { b.st = 'eaten'; b.t = 0; b.by = n; n.ate++; }
      else { b.st = 'lyse'; b.t = 0; burst(b.x, b.y, COL.neut, 5, 2.2); }
    }
  }
  function burst(x, y, c, n, sp) {
    for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(.4, sp || 2.6); frags.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c }); }
    if (frags.length > 300) frags.splice(0, frags.length - 300);
  }

  const startX = () => WW / Math.max(1, REGS().length) * .55;   // you begin where the infection really begins
  function resetScene() {
    bugs = []; clumps = []; neuts = []; abs = []; dnas = []; nets = []; pus = []; waves = [];
    broke = ''; try { const el = $('err'); if (el) el.classList.remove('on'); } catch (x) { }
    frags = []; rings = []; floats = []; seedFx = []; vOpen = 0; hole = null; holeOpen = 0; shake = 0; flash = 0;
    rally.x = 0;
    size();
    for (const c of cells) c.d = 0;
    rally = { x: startX(), y: yL0() - 14 * SC }; regNow = 0; regMark = 0; travel = null;
    foci = [{ id: 0, key: 'primary', name: String(SCEN.zones[0]), organ: '', dx: '', r: rally, born: 0, px: startX() }];
    active = 0;
    camX = clamp(rally.x - W / 2, 0, Math.max(0, WW - W));
    spent = 0; spentT = 0; spentSaid = -99; necroSaid = false; camT = 0; overT = 0; camLock = 0;
    for (let i = 0; i < 6; i++) bugs.push(newBug(null, 0));
  }

  /* ======================= input ======================= */
  function at(e, pick) {
    const r = cv.getBoundingClientRect(), t = e.touches ? e.touches[0] : e;
    const wx = clamp(t.clientX - r.left + camX, 6, WW - 6), wy = clamp(t.clientY - r.top, 6, H - 6);
    if (wy < MAPH() && REGS().length) {                      // the body map: pick a region and the colony goes there
      if (pick && S) { 
        travel = clamp((t.clientX - r.left) / W * WW, 20, WW - 20); rally.x = travel;
        // travelling means going through the body, not along the outside of it
        if (holeOpen >= 1 && rally.y <= yL1() && S.health >= 88) rally.y = yL1() + (H - yL1()) * .36;
      }
      return;
    }
    if (pick) travel = null; else if (travel !== null) return;   // a hovering mouse does not call off the journey
    // a click near another focus takes the reins there; the one you left keeps growing
    if (pick && foci.length > 1) {
      let best = active, bd = 1e9;
      for (let i = 0; i < foci.length; i++) {
        if (foci[i].gone) continue;
        const c = centreOf(i), d = Math.hypot(c.x - wx, (c.y - wy) * .55);
        if (d < bd) { bd = d; best = i; }
      }
      if (best !== active) {
        active = best; rally = foci[active].r; travel = null;
        say('NOW STEERING \u00b7 ' + String(foci[active].name).toUpperCase(), centreOf(active).x, clamp(centreOf(active).y - 64 * SC, 40, H - 150), 'switch');
      }
    }
    const rl = (foci[active] || { r: rally }).r;
    rl.x = wx; rl.y = wy; rally = rl;
  }
  cv.addEventListener('pointerdown', e => { drag = true; at(e, true); try { cv.setPointerCapture(e.pointerId); } catch (x) { } Snd.boot(); });
  cv.addEventListener('pointermove', e => { if (drag || e.pointerType === 'mouse') at(e); });
  addEventListener('pointerup', () => { drag = false; });
  cv.addEventListener('touchmove', e => { at(e, false); e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(); keys[k] = true;
    if (k === 'f' && foci.filter(x => !x.gone).length > 1 && S && !S.over) {   // not Tab: that belongs to the keyboard user
      e.preventDefault();
      do { active = (active + 1) % foci.length; } while (foci[active].gone && active !== 0);
      rally = foci[active].r;
      const c = centreOf(active);
      say('NOW STEERING \u00b7 ' + String(foci[active].name).toUpperCase(), c.x, clamp(c.y - 64 * SC, 40, H - 150), 'switch');
      return;
    }
    if (k === '1' || k === '2' || k === '3') { e.preventDefault(); ability(['shield', 'antigen', 'burst'][+k - 1]); }
    else if (k === 'p' || k === ' ') { e.preventDefault(); togglePause(); }
    else if (k === 'l') openLab(!$('lab').classList.contains('on'));
    else if (e.key === 'Escape') { if ($('lab').classList.contains('on')) openLab(false); else if ($('start').classList.contains('on') && S) chooser(false); }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  function keySteer(dt) {
    const sp = 420 * dt; let dx = 0, dy = 0;
    if (keys.arrowleft || keys.a) dx--; if (keys.arrowright || keys.d) dx++;
    if (keys.arrowup || keys.w) dy--; if (keys.arrowdown || keys.s) dy++;
    if (dx || dy) { travel = null; rally.x = clamp(rally.x + dx * sp, 6, WW - 6); rally.y = clamp(rally.y + dy * sp, 6, H - 6); }
  }
  function ability(k) {
    if (!S || !C.useAbility(S, k)) return;
    if (k === 'shield') { Snd.startHum(); say('BIOFILM UP', camX + W / 2, H * .45, 'ab'); }
    else if (k === 'antigen') { for (const a of abs) if (!a.gone) a.gone = .01; Snd.gene(); say('ANTIGENS SWITCHED', camX + W / 2, H * .45, 'ab'); }
    else { Snd.breach(); say('BURST DIVIDE', camX + W / 2, H * .45, 'ab'); flash = Math.max(flash, .5); }
    renderAbil(); renderHud();
  }
  $('abil').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) ability(b.dataset.k); });

  /* ======================= movement ======================= */
  function route(b, dest) {
    const l0 = yL0(), l1 = yL1();
    const rl = dest || ralOf(b);
    const bl = layerAt(b.y), al = layerAt(rl.y);
    const open = holeOpen >= 1 && hole !== null;
    const hx = hole === null ? rl.x : hole;
    if (bl === 0 && al > 0) {
      if (open) return Math.abs(b.x - hx) > 26 * SC ? { x: hx, y: l0 - 8 * SC } : { x: hx, y: l1 + 14 * SC };
      return { x: rl.x, y: l0 - 6 * SC };                  // press on the barrier instead
    }
    if (bl > 0 && al === 0) {
      if (open) return b.y > l1 + 6 ? { x: hx, y: l1 + 8 * SC } : { x: hx, y: l0 - 10 * SC };
      return { x: rl.x, y: l1 + 10 * SC };
    }
    return { x: rl.x, y: rl.y };
  }

  // how many of the living cells belong to each focus, and how many should
  const focCounts = () => { const c = foci.map(() => 0); for (const b of bugs) if (live(b)) c[b.f] = (c[b.f] || 0) + 1; return c; };
  const focWeights = () => foci.map(f => f.gone ? 0 : (f.met ? 0.45 + f.met.room : 1));
  function centreOf(fi) {
    // the leading edge is the colony; the cells it left behind should not drag the camera back
    let x = 0, y = 0, n = 0, ax = 0, ay = 0, an = 0;
    for (const b of bugs) if (live(b) && b.f === fi) { ax += b.x; ay += b.y; an++; if (!b.res) { x += b.x; y += b.y; n++; } }
    if (n < 3 && an) return { x: ax / an, y: ay / an, n: an };
    if (n) return { x: x / n, y: y / n, n: an };
    return n ? { x: x / n, y: y / n, n } : { x: (foci[fi] || foci[0]).r.x, y: (foci[fi] || foci[0]).r.y, n: 0 };
  }

  function update(dt) {
    const l0 = yL0(), l1 = yL1();
    const motile = ORG.swim > 0;
    shake = Math.max(0, shake - dt * 3.4); flash = Math.max(0, flash - dt * 2.4);

    const want = S.pop <= 0 ? 0 : Math.round(clamp((S.pop - 3.1) * 17, 3, 130));
    const alive = bugs.filter(live);
    // the colony is shared out between the foci, so each one grows where it stands
    const cnts = focCounts(), wts = focWeights(), wsum = wts.reduce((a, x) => a + x, 0) || 1;
    let grF = 0, grGap = -1e9, shF = 0, shGap = -1e9;
    for (let i = 0; i < foci.length; i++) {
      const tgt = want * wts[i] / wsum, gap = tgt - cnts[i];
      if (gap > grGap && (cnts[i] > 0 || i === 0)) { grGap = gap; grF = i; }
      if (-gap > shGap && cnts[i] > 0) { shGap = -gap; shF = i; }
    }
    const grR = (foci[grF] || foci[0]).r, shR = (foci[shF] || foci[0]).r;
    if (alive.length < want && alive.length) {
      let mom = null, best = 1e9;
      for (const b of alive) { if (b.born < 1 || b.f !== grF) continue; const d = Math.hypot(b.x - grR.x, b.y - grR.y); if (d < best) { best = d; mom = b; } }
      const pool = alive.filter(b => b.f === grF);
      const src = motile ? (pool.length ? pool[Math.floor(Math.random() * pool.length)] : null) : mom;
      if (src) {
        const kid = newBug(src); src.sq = 1;
        if (!motile && mom) { const an = Math.atan2(grR.y - mom.y, grR.x - mom.x) + R(-.8, .8); kid.x = mom.x + Math.cos(an) * 10 * SC; kid.y = mom.y + Math.sin(an) * 10 * SC; }
        bugs.push(kid);
        if (Math.random() < .3) Snd.divide();
      }
    } else if (alive.length > want + 1) {
      // Nothing dies because you walked away from it. A cell leaves the picture only when
      // something kills it, and it leaves by the death that killed it.
      killOne(alive, shF, shR);
    }
    // Cells the advance leaves behind do not die: they settle where they are and keep
    // eating the tissue there. That trail is the infection you have already laid down.
    // It is capped so the leading edge never starves to feed its own wake.
    if (!S.over) {
      let resN = 0; for (const b of alive) if (b.res) resN++;
      if (resN < alive.length * .45) {
        const fx = [], fy = [], fn = [];
        for (const b of alive) { if (b.res) continue; const i = b.f; fx[i] = (fx[i] || 0) + b.x; fy[i] = (fy[i] || 0) + b.y; fn[i] = (fn[i] || 0) + 1; }
        const lim = (motile ? 170 : 115) * SC;
        for (const b of alive) {
          if (b.res || !fn[b.f] || fn[b.f] < 5) continue;
          const d = Math.hypot(b.x - fx[b.f] / fn[b.f], b.y - fy[b.f] / fn[b.f]);
          if (d > lim && Math.random() < dt * (d / lim - 1) * 1.8) {
            b.res = true;
            if (b.clump) b.clump.res = true;
            if (++resN >= alive.length * .45) break;
          }
        }
      }
    }

    if (ORG.shape === 'cluster') {
      for (let i = clumps.length - 1; i >= 0; i--) {
        const c = clumps[i];
        if (!bugs.some(b => b.clump === c && b.st !== 'fade')) { clumps.splice(i, 1); continue; }
        const tg = route(c);
        const dx = tg.x - c.x, dy = tg.y - c.y, d = Math.hypot(dx, dy) || 1;
        // clusters keep their distance around the rally point, but a doorway is not a rally point:
        // stop short of the breach and the whole cluster hangs over it for good
        const crossing = layerAt(c.y) !== layerAt(ralOf(c).y);
        if (d > (crossing ? 4 : 70) * SC) {
          const st2 = Math.min(d, (c.inVes ? 210 : 44 * regK(c.x, 'travel')) * SC * dt);
          c.x += dx / d * st2; c.y += dy / d * st2;
        } else if (c.y < yL0() && tg.y < yL0() && Math.abs(dy) > 16 * SC) c.y += Math.sign(dy) * 24 * SC * dt;   // sink onto it, or lift off
      }
    }

    let press = 0, pressX = 0, vPress = 0, iron = 0, held = 0;
    const cnt = [0, 0, 0];
    const nR = Math.max(1, REGS().length), regW = [new Array(nR).fill(0), new Array(nR).fill(0)];
    const hubs = foci.map((f, i) => centreOf(i));            // only the tissue some focus can reach
    const nearCells = [];
    for (const c of cells)
      for (const h of hubs)
        if (Math.abs(c.x - h.x) < 320 * SC && Math.abs(c.y - h.y) < 260 * SC) { nearCells.push(c); break; }
    for (let i = bugs.length - 1; i >= 0; i--) {
      const b = bugs[i]; b.t += dt * 60; b.wob += dt * 2.6; b.ph += dt * 1.7;
      b.sq = Math.max(0, b.sq - dt * 3.4);
      if (b.st !== 'live') {
        if (b.st === 'eaten') { b.x += (b.by.x - b.x) * .13; b.y += (b.by.y - b.y) * .13; if (b.t > 50) bugs.splice(i, 1); }
        else if (b.st === 'lyse' || b.st === 'mac') { if (b.t > 14) { burst(b.x, b.y, COL.bug, 10, 3.2); bugs.splice(i, 1); } }
        else if (b.st === 'wash') { b.y -= 54 * SC * dt; b.x += (SCEN.flow || .4) * 70 * SC * dt; if (b.t > 34) bugs.splice(i, 1); }
        else if (b.t > 24) bugs.splice(i, 1);
        continue;
      }
      b.c3 += (S.c3b * R(.85, 1.15) - b.c3) * clamp(dt * 1.3, 0, 1);
      b.ab += (S.adaptive - b.ab) * clamp(dt * .9, 0, 1);
      if (b.born < 1) {
        b.born = Math.min(1, b.born + dt * 2.4);
        if (b.mom) {
          const m = b.mom, sp = (ORG.shape === 'cluster' ? .8 : 1.15) * PX * b.born;
          b.x = m.x + Math.cos(m.a) * sp; b.y = m.y + Math.sin(m.a) * sp;
          if (b.born >= 1) { b.mom = null; rings.push({ x: b.x, y: b.y, r: 2, k: 'div' }); }
          else continue;
        }
      }
      const resting = b.res && !b.inVes;                     // left behind: it stays and works
      // a clustered cell follows its cluster, but through the breach like everyone else
      const split = b.clump && layerAt(b.y) !== layerAt(b.clump.y);
      const tg = split ? route(b, b.clump) : b.clump ? { x: b.clump.x + b.ox, y: b.clump.y + b.oy } : route(b);
      const dx = tg.x - b.x, dy = tg.y - b.y, d = Math.hypot(dx, dy) || 1;
      const sp = (resting ? 2 : (motile ? 74 * ORG.swim : b.clump && (split || d > 40 * SC) ? 56 : 15)) * (resting ? 1 : regK(b.x, 'travel')) * SC * (S.ab.shield.t > 0 ? .3 : 1) * (has('biofilm') ? .62 : 1);
      const step = Math.min(d, sp * dt);
      b.x += dx / d * step + Math.sin(b.wob) * (resting ? 1.5 : motile ? 16 : 4) * SC * dt;
      b.y += dy / d * step + Math.cos(b.wob * .8) * (resting ? 1.2 : motile ? 13 : 3) * SC * dt;
      if (motile && !resting) b.a += (Math.atan2(dy, dx) - b.a) * clamp(dt * 6, 0, 1);

      const open = holeOpen >= 1 && hole !== null;
      if (b.y > l0 - 2 && b.y < l1 + 2) { if (!(open && Math.abs(b.x - hole) < 30 * SC)) b.y = b.y < (l0 + l1) / 2 ? l0 - 2 : l1 + 2; }
      b.x = clamp(b.x, 5, WW - 5); b.y = clamp(b.y, 5, H - 5);

      // vessels: a closed one is a wall you cannot pass, an open one carries you away
      if (b.rv) {                                             // already in the circulation
        b.ru -= dt * .26;                                     // venous flow runs back toward the trunk
        if (b.ru <= 0) b.ru += 1;                             // round again
        const at = pointOn(b.rv, b.ru);
        b.x = at.x + Math.sin(b.wob * 2) * b.rv.r0 * .4;
        b.y = at.y + Math.cos(b.wob * 2) * b.rv.r0 * .4;
        b.a = Math.atan2(at.ay, at.ax);
        b.inVes = b.rv;
        const rl0 = ralOf(b);                                 // called back out at the tear
        if (Math.abs(b.ru - .5) < .06 && Math.hypot(rl0.x - at.x, rl0.y - at.y) > 90 * SC) {
          b.rv = null; b.inVes = null;
        }
      } else {
        b.inVes = null;
        if (b.y > l1) {
          const nv = vesNear(b.x, b.y, 18 * SC);
          if (nv) {
            // entering the blood is a choice: you go in where you steer, not because you walked past
            const brl0 = ralOf(b), aimed = !(travel !== null && b.f === active)
              && segDist(brl0.x, brl0.y, nv.seg) < nv.seg.r + 48 * SC;
            if (nv.v.open >= 1 && nv.d < 5 * SC && aimed) {    // swept in through the tear
              b.rv = nv.v; b.ru = nv.seg.u0; b.inVes = nv.v; b.res = false;
            } else if (nv.v.open < 1 && nv.d < 0 && aimed) {   // leaning on the wall; otherwise you pass beside it
              const sg = nv.seg, ex = b.x - (sg.x1 + sg.x2) / 2, ey = b.y - (sg.y1 + sg.y2) / 2;
              const el = Math.hypot(ex, ey) || 1;
              b.x += ex / el * (-nv.d + .6); b.y += ey / el * (-nv.d + .6);
            }
            if (nv.d < 22 * SC && aimed) {
              nv.v.press = (nv.v.press || 0) + 1;
              if (nv.v.open < 1) vPress++;
            }
          }
        }
      }

      const L = layerAt(b.y, b); cnt[L]++;
      if (L < 2 && !(foci[b.f] && foci[b.f].met)) regW[L][regAt(b.x)]++;
      const brl = ralOf(b);
      if (L === 0) held += clamp(1 - (l0 - b.y - 24 * SC) / (26 * SC), 0, 1);
      if (L === 0 && brl.y > l0 && b.y > l0 - 20 * SC) { press++; pressX += b.x; }
      if (L === 1) { for (const c of nearCells) if (c.d < 1 && Math.abs(c.x - b.x) < c.r && Math.abs(c.y - b.y) < c.r * c.k) { iron++; c.d = Math.min(1, c.d + dt * (has('toxin') ? .34 : .16)); break; } }
      if (S.mac > .14 && L > 0 && Math.random() < dt * .3 * S.mac) { b.st = 'mac'; b.t = 0; rings.push({ x: b.x, y: b.y, r: 2, k: 'mac' }); }
    }
    const n = Math.max(1, cnt[0] + cnt[1] + cnt[2]);
    const fr = [cnt[0] / n, cnt[1] / n, cnt[2] / n];

    if (!S.over) {
      const cnt2 = focCounts();
      for (let i = 1; i < foci.length; i++) {
        const f = foci[i];
        if (f.gone) continue;
        f.born += dt;
        f.empty = cnt2[i] ? 0 : f.empty + dt;
        if (f.born > 4 && f.empty > 3) {
          f.gone = true;
          const at = S.seeds.indexOf(f.key); if (at >= 0) S.seeds.splice(at, 1);
          if (active === i) { active = 0; rally = foci[0].r; }
          say('FOCUS CLEARED \u00b7 ' + String(f.organ || f.name).toUpperCase(), f.px, f.r.y - 50 * SC, 'stage', 'bad');
          renderHud();
        }
      }
    }
    for (let i = seedFx.length - 1; i >= 0; i--) {
      const fx = seedFx[i];
      fx.p += dt / .85;
      if (fx.p >= 1) { seedFx.splice(i, 1); landSeed(fx); }
    }

    // forcing the barrier open
    const push = clamp(press / Math.max(4, n * .32), 0, 1);
    holdNow = cnt[0] ? held / cnt[0] : 1;
    if (push > 0 && holeOpen < 1) {
      const cx = pressX / Math.max(1, press);
      if (hole === null || Math.abs(cx - hole) > 110 * SC) hole = cx;
      holeOpen = S.breach;
      if (S.breach >= 1) { holeOpen = 1; shake = 1; flash = .8; Snd.breach(); say('BARRIER BREACHED', hole, l1 + 26 * SC, 'stage'); }
    }
    // forcing a vessel: a big vessel takes more getting into than a capillary, and gives more back
    for (const ve of vessels) {
      const pr = ve.press || 0; ve.press = 0;
      if (ve.open >= 1 || !pr) continue;
      if (S.pop <= C.BLOOD_POP) continue;
      const cal = ve.kind === 'vein' ? .45 : ve.kind === 'venule' ? .65 : .95;  // thin walls give first
      ve.open = clamp(ve.open + dt * clamp(pr / Math.max(3, n * .14), 0, 1) * cal, 0, 1);
      if (ve.open >= 1) {
        const at = pointOn(ve, .5);
        shake = 1; flash = .5; Snd.breach();
        vOpen = 1;
        say('INTO THE CIRCULATION \u00b7 ' + (ve.kind === 'vein' ? 'VEIN' : ve.kind === 'venule' ? 'VENULE' : 'CAPILLARY'),
          at.x, clamp(at.y - 30 * SC, 50, H - 150), 'stage');
      }
    }
    // how well perfused the colony actually is, which is what everything else is delivered by
    perfT += dt;
    if (perfT > .25) {
      perfT = 0;
      let pw = 0, pn = 0;
      for (const b of bugs) if (live(b)) {
        const f = foci[b.f];
        pw += (f && f.met) ? f.met.perf : (layerAt(b.y, b) === 0 ? 1 : perfAt(b.x, b.y));
        pn++;
      }
      perfNow = pn ? pw / pn : 1;
      nearVes = vesNear(centreOf(active).x, centreOf(active).y);
    }

    // neutrophils: out of the vessel, up the C5a gradient
    const wantN = Math.round(S.innate * 13);
    const liveN = neuts.filter(x => x.st !== 'dying').length;
    if (liveN < wantN) {
      // a neutrophil does not arrive from nowhere: it leaves the circulation at the nearest vessel
      const h = centreOf(pickFoc());
      const nv = vesNear(h.x + R(-.22, .22) * W, h.y + R(-.3, .3) * (H - l1));
      const at = nv ? { x: (nv.seg.x1 + nv.seg.x2) / 2, y: (nv.seg.y1 + nv.seg.y2) / 2 } : { x: h.x, y: H - 20 };
      const ang = Math.atan2(h.y - at.y, h.x - at.x);
      neuts.push({ x: at.x, y: at.y, ex: Math.cos(ang), ey: Math.sin(ang), st: 'exit', tgt: null, ate: 0, t: 0, cool: R(0, 40), wob: R(0, TAU), ruf: R(0, TAU), face: 0 });
    }
    let over = liveN - wantN;
    for (const x of neuts) if (over > 0 && x.st === 'seek') { x.st = 'dying'; x.t = 0; over--; }
    const shielded = S.ab.shield.t > 0 || has('biofilm');
    for (let i = neuts.length - 1; i >= 0; i--) {
      const x = neuts[i]; x.t += dt * 60; x.ruf += dt * 2.4;
      if (x.st === 'dying') {
        if (x.t < 2) {
          if (x.y > l1) for (let k = 0; k < 3; k++) pus.push({ x: x.x + R(-16, 16) * SC, y: x.y + R(-12, 12) * SC, r: R(4, 8) * SC });
          if (pus.length > 120) pus.splice(0, pus.length - 120);
          if (bugs.some(live) && Math.random() < .55) nets.push({ x: x.x, y: x.y, a: R(0, TAU), life: 1 });
          burst(x.x, x.y, COL.neut, 8, 1.8);
        }
        if (x.t > 32) neuts.splice(i, 1);
        continue;
      }
      if (x.st === 'exit') {                                 // squeezing out between the endothelial cells
        x.x += (x.ex || 0) * 78 * SC * dt; x.y += (x.ey || -1) * 78 * SC * dt;
        if (x.t > 26) { x.st = 'seek'; x.t = 0; } continue;
      }
      if (x.st === 'eat') { if (x.t > 40) { x.st = 'seek'; x.cool = 26; if (x.ate >= 4) { x.st = 'dying'; x.t = 0; } } continue; }
      if (x.cool > 0) x.cool -= dt * 60;
      if (x.tgt && !live(x.tgt)) x.tgt = null;
      if (!x.tgt && x.cool <= 0 && S.pop > 0) {
        let best = null, bd = 1e9;
        for (const b of bugs) if (live(b) && layerAt(b.y) > 0) { const d = Math.hypot(b.x - x.x, b.y - x.y); if (d < bd) { bd = d; best = b; } }
        x.tgt = best;
      }
      const tg = x.tgt;
      if (tg) {
        const dx = tg.x - x.x, dy = tg.y - x.y, d = Math.hypot(dx, dy) || 1;
        x.face = Math.atan2(dy, dx);
        x.x += dx / d * 96 * SC * dt; x.y += dy / d * 96 * SC * dt;
        if (d < 19 * SC) {
          // phagocytosis needs a handle: C3b, or antibody over a capsule
          const grip = clamp(S.c3b * (has('capsule') ? .22 + .78 * S.adaptive : 1) + S.adaptive * .4, 0, 1) * (shielded ? .45 : 1);
          if (Math.random() > .2 + grip * .8) {
            tg.x -= dx / d * 30 * SC; tg.y -= dy / d * 30 * SC; x.cool = 32;
            say(has('capsule') ? 'NO GRIP — CAPSULE' : shielded ? 'BIOFILM DEFLECTED' : 'NOTHING TO GRIP', x.x, x.y - 26, 'grip');
          } else if (has('toxin') && Math.random() < .42) {
            burst(x.x, x.y, COL.neut, 16, 3.4); x.st = 'dying'; x.t = 0; shake = Math.max(shake, .35);
            say('LEUKOCIDIN · NEUTROPHIL LYSED', x.x, x.y - 26, 'tox'); Snd.lyse();
          } else {
            tg.st = 'eaten'; tg.by = x; tg.t = 0; x.st = 'eat'; x.t = 0; x.ate++; x.tgt = null; Snd.eaten();
            say('PHAGOCYTOSED', x.x, x.y - 26, 'eat', 'bad');
          }
        }
      } else { x.x += Math.cos(x.wob += dt * .8) * 20 * SC * dt; x.y += Math.sin(x.wob * .7) * 14 * SC * dt; }
      x.x = clamp(x.x, 8, WW - 8); x.y = clamp(x.y, l1 - 14, H - 8);
    }

    // antibody, from day 4
    const wantA = Math.round(S.adaptive * 17);
    let liveA = 0;
    for (const a of abs) if (!a.gone) liveA++;
    while (liveA < wantA) {
      const h = centreOf(pickFoc()), nv = vesNear(h.x + R(-.3, .3) * W, h.y + R(-.3, .3) * (H - l1));
      const at = nv ? { x: (nv.seg.x1 + nv.seg.x2) / 2, y: (nv.seg.y1 + nv.seg.y2) / 2 } : { x: h.x, y: H - 30 };
      abs.push({ x: at.x, y: at.y, a: R(0, TAU), gone: 0, stuck: null }); liveA++;
    }
    let overA = liveA - wantA;
    for (let i = abs.length - 1; i >= 0; i--) {
      const a = abs[i];
      if (overA > 0 && !a.gone) { a.gone = .01; overA--; }
      if (a.gone) { a.gone += dt * 1.8; if (a.gone > 1) abs.splice(i, 1); continue; }
      if (!a.stuck && Math.random() < dt * .5) { const c = bugs.filter(b => live(b) && layerAt(b.y) > 0); a.stuck = c.length ? c[Math.floor(Math.random() * c.length)] : null; }
      if (a.stuck && live(a.stuck)) { a.x += (a.stuck.x - a.x) * clamp(dt * 3, 0, 1); a.y += (a.stuck.y - a.y) * clamp(dt * 3, 0, 1); a.a += dt * .4; }
      else {
        a.stuck = null; a.a += dt * .7;
        let cc = centre(), bd = 1e9;
        for (let fi = 0; fi < foci.length; fi++) { const h = centreOf(fi); if (!h.n) continue; const d = Math.hypot(h.x - a.x, h.y - a.y); if (d < bd) { bd = d; cc = h; } }
        const dx = cc.x - a.x, dy = cc.y - a.y, dd = Math.hypot(dx, dy) || 1;
        a.x += (dx / dd * 26 * SC + Math.sin(a.a) * 12 * SC) * dt;
        a.y += (dy / dd * 26 * SC + Math.cos(a.a * .8) * 9 * SC) * dt;
        a.y = clamp(a.y, l1 - 20 * SC, H - 10);
      }
    }

    // antibiotic wavefronts
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i]; w.p += dt / w.dur;
      if (w.p >= 1) { waves.splice(i, 1); continue; }
      if (!w.hit && w.p > .25) {
        w.hit = 1;
        const e = C.efficacy(S, w.d).e;
        const prot = (S.ab.shield.t > 0 ? .25 : 1) * (has('biofilm') ? .45 : 1) * (has('persister') ? .7 : 1);
        const pk = e * prot;
        let killed = 0, tot = 0, sheltered = 0;
        for (const b of bugs) if (live(b) && layerAt(b.y, b) > 0) {
          tot++;
          const f = foci[b.f];
          const reach = (f && f.met) ? f.met.perf : perfAt(b.x, b.y);    // no blood, no dose
          if (reach < .3) sheltered++;
          if (Math.random() < pk * .95 * (.1 + .9 * reach)) { b.st = 'lyse'; b.t = 0; burst(b.x, b.y, COL.drugHi, 5, 2.4); killed++; }
        }
        shake = Math.max(shake, .55); Snd.wave();
        const cc = centre(), cy = clamp(cc.y - 46 * SC, 40, H - 80);
        if (!tot) say(C.DRUGS[w.d].name.toUpperCase() + ' WAVE', camX + W / 2, l1 + (H - l1) * .35, 'wave', 'bad');
        else if (!killed && e === 0) say(C.efficacy(S, w.d).why.toUpperCase() + ' \u2014 NO EFFECT', cc.x, cy, 'wave');
        else if (!killed) say(sheltered > tot * .5 ? 'NO BLOOD SUPPLY \u2014 NO DOSE' : 'PERSISTERS SURVIVED', cc.x, cy, 'wave');
        else say(Math.round(killed / tot * 100) + '% LYSED', cc.x, cy, 'wave', 'bad');
      }
    }

    // free DNA to swim into
    if (dnas.length < 2 && S.pop > 4.6 && holeOpen >= 1 && Math.random() < dt * .3) {
      const off = C.geneOffer(S);
      if (off) {
        // a phage or a neighbouring cell comes to you; nothing here requires swimming
        const cc = centre(), reach = motile ? 300 : 150;
        dnas.push({
          x: clamp(cc.x + R(-reach, reach) * SC, 20, WW - 20),
          y: clamp(cc.y + R(-reach * .55, reach * .55) * SC, l1 + 24 * SC, H - 24 * SC),
          off, a: R(0, TAU), life: 30
        });
      }
    }
    for (let i = dnas.length - 1; i >= 0; i--) {
      const g = dnas[i]; g.life -= dt; g.a += dt * 1.1;
      if (g.life <= 0) { dnas.splice(i, 1); continue; }
      const cc = centre(), gx = cc.x - g.x, gy = cc.y - g.y, gd = Math.hypot(gx, gy) || 1;
      if (gd > 14 * SC) { g.x += gx / gd * 15 * SC * dt; g.y += gy / gd * 15 * SC * dt; }
      for (const b of bugs) if (live(b) && Math.hypot(b.x - g.x, b.y - g.y) < 20 * SC) {
        if (C.takeGene(S, g.off)) { say('ACQUIRED ' + g.off.gene.toUpperCase(), g.x, g.y - 24, 'hgt'); Snd.gene(); }
        dnas.splice(i, 1); break;
      }
    }

    for (let i = nets.length - 1; i >= 0; i--) { nets[i].life -= dt * (has('nuclease') ? 1.2 : .3); if (nets[i].life <= 0) nets.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += (r.k === 'mac' ? 50 : 110) * SC * dt; if (r.r > (r.k === 'mac' ? 20 : 30) * SC) rings.splice(i, 1); }
    for (let i = frags.length - 1; i >= 0; i--) { const f = frags[i]; f.x += f.vx; f.y += f.vy; f.vy += .05; f.life -= dt * 1.5; if (f.life <= 0) frags.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= dt * 20; floats[i].life -= dt * .62; if (floats[i].life <= 0) floats.splice(i, 1); }
    for (const m of motes) { m.pf = m.y > yL1() && visible(m.x, 40) ? perfAt(m.x, m.y) : 1; m.x += m.y < yL0() ? (m.v + 150 * SCEN.flow * SC * clamp((yL0() - m.y) / (60 * SC), .1, 1)) * dt : m.v * dt * (m.y > yL1() ? 1 + 2.4 * m.pf : 1); m.y += Math.sin(m.p += dt * .7) * 5 * dt; if (m.x > WW + 5) m.x = -5; }
    for (const r of rbc) { if (r.v.x1 < camX - 40 || r.v.x0 > camX + W + 40) continue; r.u += r.sp * dt; r.a += dt * .4; if (r.u > 1) r.u -= 1; }

    // how much of the tissue right here has already been eaten through
    spentT += dt;
    if (spentT > 0.45) {
      spentT = 0;
      const cc = centre(); let near = 0, dead = 0;
      for (const c of nearCells) {
        if (Math.abs(c.x - cc.x) > 200 * SC || Math.abs(c.y - cc.y) > 160 * SC) continue;
        near++; if (c.d > .8) dead++;
      }
      spent = near ? dead / near : 0;
      if (!necroSaid && dead > 2) {
        necroSaid = true;
        say('NECROSIS \u00b7 DEAD TISSUE FEEDS NOBODY', cc.x, clamp(cc.y - 70 * SC, 40, H - 150), 'necro', 'bad');
      }
      if (spent > .62 && S.fr && S.fr[1] > .5 && camT - spentSaid > 14) {
        spentSaid = camT;
        say('TISSUE SPENT HERE \u00b7 MOVE ALONG', cc.x, clamp(cc.y - 70 * SC, 40, H - 150), 'spent', 'bad');
      }
    }

    // the window follows the colony through the body
    {
      const cc = centreOf(active);
      regNow = regAt(cc.x);
      if (regNow !== regMark && REGS()[regNow]) {
        const edge = Math.abs(cc.x / WW * nR - Math.round(cc.x / WW * nR));   // do not flicker on a seam
        if (edge > .06) { regMark = regNow; say(REGS()[regNow].name.toUpperCase() + ' \u00b7 ' + REGS()[regNow].tag.toUpperCase(), cc.x, clamp(cc.y - 70 * SC, 60, H - 150), 'region'); }
      }
      if (travel !== null && Math.abs(cc.x - travel) < 60 * SC) travel = null;
      let want = clamp(cc.x * .62 + rally.x * .38 - W / 2, 0, Math.max(0, WW - W));
      if (camLock > 0) camLock -= dt;
      if (seedFx.length) {                                  // ride along with the cell in the blood
        const fx = seedFx[0];
        camLockX = fx.x0 + (fx.x1 - fx.x0) * fx.p;
        want = clamp(camLockX - W / 2, 0, Math.max(0, WW - W));
      } else if (camLock > 0) {
        want = clamp(camLockX - W / 2, 0, Math.max(0, WW - W));
      }
      camX += (want - camX) * Math.min(1, dt * (reduced ? 6 : (seedFx.length || camLock > 0 ? 4.2 : 2.4)));
      camT += dt;
    }

    return { fr, push, hunker: 0, iron: clamp(iron / Math.max(3, n * .3), 0, 1), perf: perfNow, hold: holdNow,
      at: regW.map((w, i) => w.map(v => v / Math.max(1, cnt[i]))) };
  }

  /* ======================= drawing ======================= */
  function rimDots(b, rx, ry) {
    if (b.c3 < .18) return;
    ctx.fillStyle = rgba(COL.c3, Math.min(1, b.c3 * 1.2));
    const n = Math.round(3 + b.c3 * 6);
    for (let k = 0; k < n; k++) { const an = k / n * TAU + b.ph * .4; ctx.beginPath(); ctx.arc(Math.cos(an) * rx, Math.sin(an) * ry, 1.5 * SC, 0, TAU); ctx.fill(); }
  }
  function drawVessels(t) {
    const waveP = waves.length ? waves[0].p : 0;
    if (vesLayer) {
      const d = Math.min(2, devicePixelRatio || 1);
      ctx.drawImage(vesLayer, camX * d, 0, W * d, H * d, camX, 0, W, H);
    }
    for (const ve of vessels) {
      if (ve.x1 < camX - 160 || ve.x0 > camX + W + 160) continue;
      const open = ve.open >= 1;
      if (open || !vesLayer) strokeVessel(ctx, ve, open);    // the rest came from the baked layer
      ctx.lineCap = 'round';
      if (waveP > 0) {                                      // the dose arrives down the vessels
        ctx.strokeStyle = rgba(COL.drugHi, .45 * Math.sin(Math.PI * waveP));
        ctx.lineWidth = (ve.r0 + ve.r1) * (.6 + waveP); ctx.stroke(ve.path);
        const at = pointOn(ve, clamp(1 - waveP * 1.25, 0, 1));
        haze(COL.drugHi, at.x, at.y, 30 * SC, .6 * Math.sin(Math.PI * waveP));
      }
      if (open) {                                           // the tear you forced, and the blood round it
        const at = pointOn(ve, .5);
        haze(COL.blood, at.x, at.y, (ve.r0 + ve.r1) * 5.5, .3);
        haze(COL.bugHi, at.x, at.y, (ve.r0 + ve.r1) * 2.4, .4);
        ctx.strokeStyle = rgba(COL.bugHi, .25 + .2 * Math.sin(t * .004));
        ctx.lineWidth = 1.6 * SC;
        ctx.beginPath(); ctx.arc(at.x, at.y, (ve.r0 + ve.r1) * 1.5, 0, TAU); ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    for (const r of rbc) {
      if (r.v.x1 < camX - 40 || r.v.x0 > camX + W + 40) continue;
      const at = pointOn(r.v, r.u);
      if (!visible(at.x, 26)) continue;
      const sz = r.s * SC * (r.v.kind === 'cap' ? .55 : 1);
      if (r.v.kind !== 'cap') haze(COL.blood, at.x, at.y, 11 * sz, .3);
      ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(Math.atan2(at.ay, at.ax) + Math.sin(r.a) * .3); ctx.scale(sz, sz);
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 5.6, 0, 0, TAU);
      ctx.fillStyle = rgba(COL.blood, .4); ctx.fill();
      ctx.strokeStyle = rgba(COL.bloodHi, .45); ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 2.4, 0, 0, TAU); ctx.fillStyle = rgba(COL.bloodLo, .35); ctx.fill();
      ctx.restore();
    }
    // the nearest vessel, called out once you are big enough to force one
    if (!S.over && S.pop > C.BLOOD_POP && holeOpen >= 1 && nearVes && nearVes.v.open < 1) {
      const ve = nearVes.v, at = pointOn(ve, .5), p = .5 + .5 * Math.sin(t * .005);
      if (visible(at.x, 200)) {
        ctx.strokeStyle = rgba(COL.bloodHi, .25 + .45 * p);
        ctx.lineWidth = 2 * SC; ctx.setLineDash([10 * SC, 8 * SC]);
        ctx.beginPath(); ctx.arc(at.x, at.y, (ve.r0 + ve.r1) * 1.6 + 16 * SC + 4 * SC * p, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `800 ${Math.round(10.5 * SC)}px Sora, sans-serif`; ctx.textAlign = 'center';
        ctx.fillStyle = rgba(COL.bloodHi, .5 + .4 * p);
        const lbl = (ve.kind === 'vein' ? 'VEIN' : ve.kind === 'venule' ? 'VENULE' : 'CAPILLARY') + ' \u00b7 FORCE THE WALL';
        const lw = ctx.measureText(lbl).width;
        ctx.fillText(lbl, clamp(at.x, camX + lw / 2 + 8, camX + W - lw / 2 - 8), at.y - (ve.r0 + ve.r1) * 1.6 - 26 * SC);
        ctx.textAlign = 'left';
      }
      if (ve.open > 0) {
        ctx.strokeStyle = rgba(COL.bloodHi, .7); ctx.lineWidth = 3.5 * SC;
        ctx.beginPath(); ctx.arc(at.x, at.y, (ve.r0 + ve.r1) * 1.6 + 16 * SC, -1.5708, -1.5708 + TAU * ve.open); ctx.stroke();
      }
    }
  }
  function drawBug(b) {
    const col = b.st === 'mac' ? COL.c3 : COL.bug;
    const a = b.st === 'lyse' || b.st === 'mac' ? 1 - b.t / 14 : b.st === 'fade' ? 1 - b.t / 24
      : b.st === 'wash' ? 1 - b.t / 34 : b.st === 'eaten' ? .55 : (b.res ? .78 : 1);
    if (a <= 0) return;
    const grow = b.born < 1 ? .55 + .45 * b.born : 1;
    const pulse = 1 + .07 * Math.sin(b.ph * 1.6);
    ctx.globalAlpha = a;
    haze(col, b.x, b.y, PX * (ORG.shape === 'rod' ? 2.6 : 1.9), .85);
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    const sq = 1 + b.sq * .32, sqy = 1 - b.sq * .2;

    if (ORG.shape === 'rod') {
      const slim = ORG.id === 'paer';
      const L = (slim ? 2.8 : 2.0) * PX * .45 * grow * sq, w = (slim ? .55 : .7) * PX * .5 * grow * sqy * pulse;
      // flagella: one polar whip on Pseudomonas, peritrichous on E. coli
      ctx.strokeStyle = rgba(COL.bugHi, .26); ctx.lineWidth = 1.1 * SC;
      const fl = slim ? [[-L, 0]] : [[-L * .7, w], [-L * .7, -w], [L * .6, w], [0, -w]];
      for (let k = 0; k < fl.length; k++) {
        const fx = fl[k][0], fy = fl[k][1];
        ctx.beginPath(); ctx.moveTo(fx, fy);
        for (let j = 1; j <= 7; j++) { const u = j / 7, dd = (slim ? 22 : 13) * SC * u; ctx.lineTo(fx - dd * (fx < 0 ? 1 : -1) * .9, fy + Math.sin(b.wob * 2.4 + u * 7 + k) * 4.5 * SC * u); }
        ctx.stroke();
      }
      const body = () => { ctx.beginPath(); ctx.roundRect(-L, -w, L * 2, w * 2, w); };
      ctx.fillStyle = rgba(col, .32); body(); ctx.fill();
      ctx.strokeStyle = rgba(COL.bugHi, .95); ctx.lineWidth = 1.7 * SC; body(); ctx.stroke();
      ctx.fillStyle = rgba(COL.bugHi, .45);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-L * .45 + k * L * .45, Math.sin(k * 2 + b.ph) * w * .3, w * .24, 0, TAU); ctx.fill(); }
      if (has('capsule')) { ctx.strokeStyle = rgba(COL.bugHi, .2); ctx.lineWidth = 3.4 * SC; ctx.beginPath(); ctx.roundRect(-L - 3 * SC, -w - 3 * SC, (L + 3 * SC) * 2, (w + 3 * SC) * 2, w + 3 * SC); ctx.stroke(); }
      rimDots(b, L, w);
    } else {
      const pair = ORG.shape === 'diplo';
      const r = (pair ? .6 : .5) * PX * grow * pulse * sqy;
      const one = (ox, lancet) => {
        ctx.beginPath();
        if (lancet) ctx.ellipse(ox, 0, r * 1.04, r * .72, 0, 0, TAU); else ctx.arc(ox, 0, r, 0, TAU);
        ctx.fillStyle = rgba(col, .3); ctx.fill();
        ctx.strokeStyle = rgba(COL.bugHi, .95); ctx.lineWidth = 1.7 * SC; ctx.stroke();
        ctx.fillStyle = rgba(COL.bugHi, .4);
        for (let k = 0; k < 4; k++) { const an = k * 1.57 + b.ph; ctx.beginPath(); ctx.arc(ox + Math.cos(an) * r * .4, Math.sin(an) * r * .38, r * .16, 0, TAU); ctx.fill(); }
      };
      if (pair) { one(-r * .88, 1); one(r * .88, 1); } else one(0, 0);
      if (has('capsule')) { ctx.strokeStyle = rgba(COL.bugHi, .18); ctx.lineWidth = 3.6 * SC; ctx.beginPath(); ctx.arc(0, 0, r * (pair ? 1.95 : 1.32), 0, TAU); ctx.stroke(); }
      rimDots(b, r * (pair ? 1.7 : 1), r);
    }
    ctx.restore(); ctx.globalAlpha = 1;
    if (b.st === 'live' && b.ab > .35) {
      ctx.save(); ctx.translate(b.x + PX * .5, b.y - PX * .5); ctx.scale(SC * .78, SC * .78); ctx.rotate(b.ph);
      ctx.strokeStyle = rgba(COL.ab, .95); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(0, 0); ctx.lineTo(-5, -6); ctx.moveTo(0, 0); ctx.lineTo(5, -6); ctx.stroke();
      ctx.restore();
    }
  }

  // one cell of a lining: a dim body, a glowing outline, an optional nucleus
  function liCell(x, y, w, h, r, al, nuc, tint) {
    const c = tint || COL.bug;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, Math.max(2, h), Math.min(r, h * .45));
    ctx.fillStyle = rgba(c, .05 * al); ctx.fill();
    ctx.strokeStyle = rgba(c, .32 * al); ctx.lineWidth = 1.1 * SC; ctx.stroke();
    if (nuc) { ctx.beginPath(); ctx.ellipse(x + nuc[0], y + nuc[1], nuc[2], nuc[2] * (nuc[3] || 1), 0, 0, TAU); ctx.fillStyle = rgba(COL.bugHi, .26 * al); ctx.fill(); }
  }
  function drawLining(e, kind, l0, l1, t) {
    const top = l0 + e.j, h = l1 - top, cx = e.x + e.w / 2;
    const w = e.w * (.9 + e.u * .2), cw = w - 1.6 * SC;
    const al = .88 + e.z * .12, jv = (e.v - .5), ju = (e.u - .5);
    if (kind === 'skin') {
      // stratified squamous: dividing basal cells, flattening as they rise, dead keratin plates on top
      liCell(cx + ju * 3 * SC, top + h * (.86 + jv * .05), cw, h * (.26 + jv * .06), 5 * SC, al, [ju * 3 * SC, jv * 2 * SC, Math.min(5.5 * SC, h * .055) * (.85 + e.z * .3), 1.15]);
      liCell(cx + w / 2, top + h * (.62 + ju * .04), cw, h * (.2 + ju * .05), 5 * SC, al, [jv * 3 * SC, 0, Math.min(4.6 * SC, h * .048), .95]);
      if (e.i === 0) liCell(cx - w / 2, top + h * .62, cw, h * .2, 5 * SC, al, [0, 0, 4 * SC, .95]);
      const gy = top + h * (.42 + jv * .04);
      liCell(cx + jv * 2 * SC, gy, cw, h * .13, 4 * SC, al, null);
      ctx.fillStyle = rgba(COL.bugHi, .34);   // keratohyalin granules
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(cx + k * w * .2 + jv * 6 * SC, gy + (k ? 1.5 : -1.5) * SC, 1.4 * SC, 0, TAU); ctx.fill(); }
      const nk = 4, kh = h * .3 / nk;          // anucleate keratin lamellae, flattened
      for (let k = 0; k < nk; k++) liCell(cx + (k % 2 ? w / 2 : 0) + jv * 6 * SC, top + kh * (k + .5) + ju * 2 * SC, w + 3 * SC, Math.max(2.4 * SC, kh - 2.2 * SC), 1.6 * SC, .72 - k * .1, null, COL.pus);
      if (e.sq > .74) {                        // a squame working loose
        ctx.save(); ctx.translate(cx + (e.sq - .85) * 34 * SC, top - 6 * SC - e.sq * 5 * SC); ctx.rotate((e.sq - .85) * 2.2 + jv * .3);
        liCell(0, 0, w * (.5 + e.u * .3), 3.6 * SC, 1.6 * SC, .6, null, COL.pus); ctx.restore();
      }
    } else if (kind === 'uro') {
      // urothelium: small basal cells, an intermediate layer, domed umbrella cells with apical plaque
      liCell(cx - cw * .01 + ju * 2 * SC, top + h * (.88 + jv * .04), cw * (.42 + e.z * .16), h * .19, 4 * SC, al, [0, 0, 3.2 * SC, 1]);
      liCell(cx + cw * (.24 + ju * .06), top + h * (.88 - jv * .04), cw * (.42 + e.u * .16), h * .19, 4 * SC, al, [0, 0, 3.2 * SC, 1]);
      liCell(cx + w / 2, top + h * (.64 + ju * .04), cw, h * (.22 + jv * .05), 5 * SC, al, [jv * 3 * SC, 0, 4.2 * SC, .95]);
      if (e.i === 0) liCell(cx - w / 2, top + h * .64, cw, h * .22, 5 * SC, al, [0, 0, 4.4 * SC, .95]);
      const uy = top + h * (.3 + jv * .04), uh = h * (.34 + e.z * .1);   // the umbrella cell
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + 1, uy + uh / 2);
      ctx.quadraticCurveTo(cx - w / 2 + 1, uy - uh * .55, cx, uy - uh * .55);
      ctx.quadraticCurveTo(cx + w / 2 - 1, uy - uh * .55, cx + w / 2 - 1, uy + uh / 2);
      ctx.closePath();
      ctx.fillStyle = rgba(COL.bug, .055); ctx.fill();
      ctx.strokeStyle = rgba(COL.bug, .3); ctx.lineWidth = 1.1 * SC; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, uy + uh * .1, 5 * SC, 4 * SC, 0, 0, TAU); ctx.fillStyle = rgba(COL.bugHi, .24); ctx.fill();
      ctx.beginPath();                          // the apical plaque: the bladder's waterproof lid
      ctx.moveTo(cx - w / 2 + 2, uy - uh * .4);
      ctx.quadraticCurveTo(cx, uy - uh * .72, cx + w / 2 - 2, uy - uh * .4);
      ctx.strokeStyle = rgba(COL.bugHi, .5); ctx.lineWidth = 1.8 * SC; ctx.stroke();
    } else {
      // pseudostratified ciliated: tall columnar cells, staggered nuclei, goblet cells, a mucus blanket
      liCell(cx + ju * 2 * SC, top + h * (.9 + jv * .03), cw * (.44 + e.z * .14), h * .15, 3 * SC, al, [0, 0, 2.8 * SC, 1]);
      liCell(cx + cw * (.25 + ju * .06), top + h * (.9 - jv * .03), cw * (.44 + e.u * .14), h * .15, 3 * SC, al, [0, 0, 2.8 * SC, 1]);
      if (e.gob) {                              // a goblet cell, full of mucin
        const g = .9 + e.z * .25;
        ctx.beginPath();
        ctx.moveTo(cx - cw * .18, top + h * .84);
        ctx.quadraticCurveTo(cx - cw * .46 * g, top + h * .36, cx - cw * .4 * g, top + h * .1);
        ctx.lineTo(cx + cw * .4 * g, top + h * .1);
        ctx.quadraticCurveTo(cx + cw * .46 * g, top + h * .36, cx + cw * .18, top + h * .84);
        ctx.closePath();
        ctx.fillStyle = rgba(COL.pus, .09); ctx.fill();
        ctx.strokeStyle = rgba(COL.pus, .38); ctx.lineWidth = 1.1 * SC; ctx.stroke();
        ctx.fillStyle = rgba(COL.pus, .28);
        for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(cx + ((k % 3) - 1) * cw * .22, top + h * (.22 + Math.floor(k / 3) * .22), 2.3 * SC, 0, TAU); ctx.fill(); }
      } else {
        liCell(cx + ju * 2 * SC, top + h * (.47 + jv * .03), cw, h * (.78 + ju * .06), 5 * SC, al, [jv * 2 * SC, jv * h * .22, 4.2 * SC, 1.1]);
        ctx.strokeStyle = rgba(COL.bug, .48); ctx.lineWidth = 1.2 * SC;   // cilia, beating in a metachronal wave
        for (let k = 0; k < 4; k++) {
          const bx = cx - cw * .34 + k * cw * .23;
          const ph = t * .006 - bx * .035 - k * .5;     // the wave travels along the airway
          const bend = Math.sin(ph) * 7 * SC, tip = Math.sin(ph - .7) * 11 * SC;
          ctx.beginPath(); ctx.moveTo(bx, top + h * .08);
          ctx.quadraticCurveTo(bx + bend, top - h * .05, bx + tip, top - h * .18);
          ctx.stroke();
        }
      }
    }
  }

  function drawNeut(x) {
    const r = 21 * SC, a = x.st === 'dying' ? Math.max(0, 1 - x.t / 32) : 1;
    if (a <= 0) return;
    ctx.globalAlpha = a;
    haze(COL.neut, x.x, x.y, r * 2.4, .95);
    ctx.save(); ctx.translate(x.x, x.y);
    ctx.strokeStyle = rgba(COL.neutHi, .32); ctx.lineWidth = 1 * SC;
    for (let k = 0; k < 14; k++) { const an = k / 14 * TAU + x.ruf * .3, L = r * (1.15 + .35 * Math.sin(x.ruf * 2 + k)); ctx.beginPath(); ctx.moveTo(Math.cos(an) * r * .75, Math.sin(an) * r * .75); ctx.lineTo(Math.cos(an) * L, Math.sin(an) * L); ctx.stroke(); }
    ctx.beginPath();
    for (let k = 0; k <= 26; k++) { const an = k / 26 * TAU, rr = r * (1 + .11 * Math.sin(an * 5 + x.ruf * 1.6)); const px = Math.cos(an) * rr, py = Math.sin(an) * rr; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath();
    ctx.fillStyle = rgba(COL.neut, .28); ctx.fill();
    ctx.strokeStyle = rgba(COL.neutHi, .9); ctx.lineWidth = 1.8 * SC; ctx.stroke();
    ctx.fillStyle = rgba(COL.neutHi, .42);
    for (let k = 0; k < 9; k++) { const an = k * 2.39 + x.ruf * .2, rr = r * .22 * Math.sqrt(k); ctx.beginPath(); ctx.arc(Math.cos(an) * rr * 1.7, Math.sin(an) * rr * 1.7, 1.6 * SC, 0, TAU); ctx.fill(); }
    ctx.fillStyle = rgba(COL.nuc, .85); ctx.strokeStyle = rgba(COL.neutHi, .45); ctx.lineWidth = 1 * SC;
    for (let k = 0; k < 3; k++) { const an = k * 2.1 + x.ruf * .25; ctx.beginPath(); ctx.ellipse(Math.cos(an) * r * .26, Math.sin(an) * r * .26, r * .3, r * .23, an, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (x.st === 'eat') { ctx.strokeStyle = rgba(COL.bug, .8); ctx.lineWidth = 1.6 * SC; ctx.beginPath(); ctx.arc(0, 0, r * .55, 0, TAU); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawWave(w, t) {
    const fade = Math.sin(Math.min(1, w.p * 3) * 1.5708) * (1 - Math.max(0, w.p - .75) * 4);
    if (fade <= 0) return;
    const al = clamp(fade, 0, 1), l1 = yL1();
    // the drug soaks outward from the vessels, so it stains the perfused ground and nothing else
    if (PG) {
      const cw = PG.cw;
      for (let i = Math.max(0, Math.floor(camX / cw)); i < Math.min(PG.nx, Math.ceil((camX + W) / cw)); i++)
        for (let j = 0; j < PG.ny; j++) {
          const pv = PG.a[j * PG.nx + i];
          if (pv < .06) continue;
          ctx.fillStyle = rgba(COL.drug, .3 * al * pv * clamp(w.p * 2.4, 0, 1));
          ctx.fillRect(i * cw, PG.y0 + j * cw, cw + 1, cw + 1);
        }
    }
    ctx.globalAlpha = al;
    for (let i = 0; i < 34; i++) {                     // drug diffusing out of the vessel walls
      const ve = vessels[(i * 7) % Math.max(1, vessels.length)];
      if (!ve) break;
      const at = pointOn(ve, ((i * 0.137 + w.p * .5) % 1));
      if (!visible(at.x, 40)) continue;
      const sp = (at.r + 6 * SC) * (1 + w.p * 2.6);
      const an = i * 2.4 + t * .002;
      ctx.fillStyle = rgba(COL.drugHi, .5 * (1 - w.p));
      ctx.beginPath(); ctx.arc(at.x + Math.cos(an) * sp, at.y + Math.sin(an) * sp, (1 + (i % 3)) * SC * .85, 0, TAU); ctx.fill();
    }
    ctx.font = `800 ${Math.round(16 * SC)}px Sora, sans-serif`;
    ctx.fillStyle = rgba(COL.drugHi, .85); ctx.textAlign = 'left';
    ctx.fillText(C.DRUGS[w.d].name.toUpperCase() + ' THROUGH THE CIRCULATION', camX + 16 * SC, yL1() + 26 * SC);
    ctx.globalAlpha = 1;
  }

  // the one thing worth doing right now, in a line
  function advice() {
    if (S.over) return ['', ''];
    const open = holeOpen >= 1;
    if (S.drugs.length && S.waveT <= 0 && S.waveNext - S.t < 2.2 && C.abilityReady(S, 'shield'))
      return ['wave', 'A dose is coming — press [1] to pull the biofilm over the colony'];
    if (S.adaptive > .5 && C.abilityReady(S, 'antigen'))
      return ['ab', 'Antibody has learned your surface — press [2] to switch antigens'];
    if (S.health < 42)
      return ['kill', 'You are killing them. A dead host takes you with it — come up and ease off.'];
    if (S.fr && S.fr[0] > .6 && holdNow < .45 && S.pop < 6.5 && S.health > 88)
      return ['float', 'You are floating and the flow is carrying you off. Settle onto the lining and hold on.'];
    if (!open && S.pop < 5.5)
      return ['grow', 'Hold on to the lining and grow. Nothing attacks you out here, but the flow takes whatever floats.'];
    if (!open)
      return ['breach', 'Enough of you now. Steer into the lining and lean on it.'];
    const inside = S.fr ? S.fr[1] + S.fr[2] : 0;
    // the way home takes time, and they go on getting worse while you travel
    if (S.health < 92 && regNow > 0 && regK(centre().x, 'shed') < .9 && S.trans < 99)
      return ['shedfar', `They are falling ill, and little spreads from here. Head back to the ${REGS()[0].name} to shed.`];
    if (S.health > 88 && inside < .5 && S.trans < 99)
      return ['deep', 'A well patient sheds nothing. Go down into the tissue and make them ill.'];
    if (S.fr && S.fr[2] > .05 && C.seedsOf(S).length < (C.METS[S.org] || []).length)
      return ['seed', 'You are in the circulation. Hold here and a cell will lodge somewhere distant.'];
    if (S.fr && S.fr[2] > .3 && C.seedsOf(S).length >= (C.METS[S.org] || []).length)
      return ['out', 'Blood sheds nothing to a new host. You have seeded what you can \u2014 come back out.'];
    if (open && perfNow < .3 && S.fr && S.fr[1] > .5 && S.drugs.length)
      return ['dry', 'No blood reaches here, so no dose does either \u2014 but nothing feeds you either.'];
    if (open && perfNow > .75 && S.innate > .4)
      return ['wet', 'You are sitting on a vessel. That is where the neutrophils come out \u2014 move off it.'];
    if (foci.filter(f => !f.gone).length > 1 && centreOf(active).n && focCounts()[active] < 4)
      return ['tend', 'This focus is nearly gone. Click the other one to steer it instead.'];
    if (inside > .5 && spent > .62 && S.pop >= C.BLOOD_POP)
      return ['ride', 'This ground is dead. Find a vessel, force the wall and seed somewhere else.'];
    if (inside > .5 && spent > .62)
      return ['spent', REGS()[regNow + 1] ? `This ground is dead and feeds nothing. Move on into the ${REGS()[regNow + 1].name}.` : 'This ground is dead and feeds nothing. Drag the colony sideways into fresh tissue.'];
    if (inside > .5 && regNow === 0 && S.health > 90 && S.pop > 6.2 && REGS().length > 2) {
      let r = 1; REGS().forEach((x, i) => { if ((x.food || 1) > (REGS()[r].food || 1)) r = i; });
      return ['deeper', `You are in. The richest ground is the ${REGS()[r].name}: click it on the map above.`];
    }
    if (inside > .5 && (S.lesion || 0) < 3 && S.trans < 99)
      return ['harm', 'Nothing is being destroyed yet. Damage needs crowding in the tissue, or a toxin.'];
    if (S.health > 90 && (S.lesion || 0) >= 3)
      return ['lag', 'Tissue is going. Illness follows the lesion, not the colony — hold the ground.'];
    if (S.health < 88 && S.fr && S.fr[0] < .4 && S.trans < 99)
      return ['shed', `They are ill. Come back up to the ${String(SCEN.zones[0]).toLowerCase()} and shed.`];
    return ['', ''];
  }

  function centre() {
    const c = centreOf(active);
    if (c.n) return c;
    let x = 0, y = 0, n = 0;
    for (const b of bugs) if (live(b)) { x += b.x; y += b.y; n++; }
    return n ? { x: x / n, y: y / n } : { x: camX + W / 2, y: yL0() };
  }
  // an immune cell is recruited to one focus, chosen by how much is growing there
  function pickFoc() {
    const c = focCounts(), t = c.reduce((a, x) => a + x, 0);
    if (!t) return active;
    let r = Math.random() * t;
    for (let i = 0; i < c.length; i++) { r -= c[i]; if (r <= 0) return i; }
    return active;
  }

  // what makes fat look like fat and muscle look like muscle
  function cellDetail(c, d) {
    const r = c.r * (1 - d * .18), ry = r * c.k, a = Math.max(0, .15 - d * .11), ln = d > .4 ? rgba(COL.necro, .22) : rgba(COL.net, .15);
    let nx = c.r * .1, ny = -c.r * .08, nr = c.r * .2;
    if (c.look === 'fat') {                                  // one big droplet, nucleus squashed to the rim
      ctx.fillStyle = d > .4 ? rgba(COL.necro, .05) : 'rgba(255,214,130,.045)';
      ctx.beginPath(); ctx.ellipse(0, 0, r * .88, ry * .88, 0, 0, TAU); ctx.fill();
      nx = r * .8; ny = ry * .42; nr = c.r * .11;
    } else if (c.look === 'muscle') {                        // striations: the sarcomeres, side by side
      ctx.strokeStyle = ln; ctx.lineWidth = 1.2 * SC; ctx.beginPath();
      for (let k = -5; k <= 5; k++) { const x = k / 5.8 * r, h = ry * Math.sqrt(Math.max(0, 1 - (x / r) * (x / r))) * .9; ctx.moveTo(x, -h); ctx.lineTo(x, h); }
      ctx.stroke(); nx = -r * .3; ny = -ry * .72; nr = c.r * .09;
    } else if (c.look === 'tubule') {                        // a ring of cells round an open channel
      ctx.strokeStyle = ln; ctx.lineWidth = 1.2 * SC;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .48, ry * .48, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(COL.net, a);
      for (let k = 0; k < 7; k++) { const an = k / 7 * TAU; ctx.beginPath(); ctx.arc(Math.cos(an) * r * .74, Math.sin(an) * ry * .74, c.r * .08, 0, TAU); ctx.fill(); }
      return;
    } else if (c.look === 'alveoli') {                       // an air sac: thin wall, nothing inside but air — until there is pus
      ctx.fillStyle = d > .4 ? rgba(COL.pus, .16) : 'rgba(110,175,235,.05)';
      ctx.beginPath(); ctx.ellipse(0, 0, r * .92, ry * .92, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(COL.net, a);
      for (const an of [.6, 2.5, 4.4]) { ctx.beginPath(); ctx.ellipse(Math.cos(an) * r * .97, Math.sin(an) * ry * .97, c.r * .13, c.r * .05, an + 1.57, 0, TAU); ctx.fill(); }
      return;
    } else if (c.look === 'fascia') { nx = 0; ny = 0; nr = c.r * .1; }
    else if (c.look === 'plug') haze(COL.pus, 0, 0, c.r * 1.25, .16);   // thick mucus
    ctx.beginPath(); ctx.ellipse(nx, ny, nr * (1 - d * .5), nr * .85 * (1 - d * .5), 0, 0, TAU);
    ctx.fillStyle = rgba(COL.net, a); ctx.fill();
  }

  // The body map: the whole board in one strip, with every region named and your cells on it.
  function drawMap() {
    const rg = REGS(), n = rg.length; if (!n) return;
    const h = MAPH(), bw = W / n, U = clamp(SC, .92, 1.1), small = W < 620, X = x => x / WW * W;
    ctx.fillStyle = 'rgba(3,6,14,.82)'; ctx.fillRect(0, 0, W, h);
    ctx.fillStyle = 'rgba(120,160,220,.1)'; ctx.fillRect(X(camX), 0, X(W), h);   // the part you are looking at
    ctx.textAlign = 'center';
    for (let i = 0; i < n; i++) {
      const on = i === regNow;
      if (i) { ctx.fillStyle = 'rgba(120,150,200,.22)'; ctx.fillRect(i * bw, 0, 1, h); }
      if (on) { ctx.fillStyle = rgba(COL.bug, .9); ctx.fillRect(i * bw + 1, h - 2, bw - 2, 2); }
      let px = Math.round((small ? 9.5 : 11) * U);
      ctx.font = `${on ? 700 : 600} ${px}px Inter, sans-serif`;
      const nm = rg[i].name[0].toUpperCase() + rg[i].name.slice(1);
      while (px > 8 && ctx.measureText(nm).width > bw - 8) { px--; ctx.font = `${on ? 700 : 600} ${px}px Inter, sans-serif`; }
      ctx.fillStyle = on ? '#dffbf0' : 'rgba(175,195,230,.72)';
      ctx.fillText(nm, (i + .5) * bw, h * .5 + 1);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(COL.bugHi, .5);                     // where your cells are, wake included
    for (const b of bugs) if (live(b)) ctx.fillRect(X(b.x) - 1, h - 7, 2, 4);
    if (hole !== null && holeOpen >= 1) { ctx.fillStyle = rgba(COL.gold, 1); ctx.fillRect(X(hole) - 2, h - 9, 4, 7); }   // your way in and out
    if (travel !== null) { ctx.strokeStyle = rgba(COL.gold, .9); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(travel), h - 5, 5, 0, TAU); ctx.stroke(); }
  }

  function draw(t) {
    if (!W || !S) return;
    const l0 = yL0(), l1 = yL1();
    ctx.save();
    if (shake > 0) ctx.translate(R(-1, 1) * shake * 4 * SC, R(-1, 1) * shake * 4 * SC);
    ctx.save();
    ctx.translate(-Math.round(camX), 0);                     // into the body's own coordinates

    let g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#05070f'); g.addColorStop(Z.lin1, '#070a16');
    g.addColorStop(.62, '#0a0814'); g.addColorStop(1, '#0d0917');
    ctx.fillStyle = g; ctx.fillRect(camX - 20, -20, W + 40, H + 40);

    {
      const lu = ctx.createLinearGradient(0, 0, 0, l0);
      if (SCEN.lumen === 'urine') { lu.addColorStop(0, 'rgba(180,140,36,.05)'); lu.addColorStop(1, 'rgba(210,166,46,.17)'); }
      else { lu.addColorStop(0, 'rgba(70,120,185,.03)'); lu.addColorStop(1, 'rgba(90,150,210,.09)'); }
      ctx.fillStyle = lu; ctx.fillRect(camX, 0, W, l0);
    }
    for (const m of motes) {
      if (!visible(m.x, 20)) continue;
      const c = m.y > l1 ? (m.pf > .55 ? COL.bloodHi : COL.net) : COL.bug;
      ctx.fillStyle = rgba(c, .1 + .12 * Math.sin(m.p)); ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = rgba(COL.net, .07);
    for (const f of fibres) { if (!visible(f.x, 160)) continue; ctx.strokeStyle = rgba(COL.net, f.f ? .17 : .07); ctx.lineWidth = f.w * SC; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo((f.x + f.x2) / 2, (f.y + f.y2) / 2 - (f.f ? 4 : 14), f.x2, f.y2); ctx.stroke(); }

    // host cells, going necrotic where you sit on them
    for (const c of cells) {
      if (!visible(c.x, 60)) continue;
      const d = c.d;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
      ctx.beginPath(); ctx.ellipse(0, 0, c.r * (1 - d * .18), c.r * c.k * (1 - d * .18), 0, 0, TAU);
      ctx.strokeStyle = d > .4 ? rgba(COL.necro, .4) : rgba(COL.net, .2 - d * .1);
      ctx.lineWidth = 1.1 * SC; ctx.stroke();
      ctx.fillStyle = d > .4 ? rgba(COL.necro, .07 + d * .1) : rgba(COL.net, .035);
      ctx.fill();
      cellDetail(c, d);
      ctx.restore();
      if (d > .25) haze(COL.necro, c.x, c.y, c.r * 1.4, d * .3);
    }
    if (S.innate > .12) for (let fi = 0; fi < foci.length; fi++) {
      const h = centreOf(fi); if (!h.n) continue;
      haze(COL.neut, h.x, h.y, W * (.12 + S.innate * .2), .16 + S.innate * .18);
    }
    for (const u of pus) { ctx.fillStyle = rgba(COL.pus, .13); ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, TAU); ctx.fill(); }

    {
      const names = REGS().map(r => r.name), nreg = Math.max(1, names.length), band = WW / nreg;
      ctx.textAlign = 'center';
      for (let i = 0; i < nreg; i++) {
        const cx = (i + .5) * band;
        if (i) {                                            // a faint seam between regions
          ctx.strokeStyle = 'rgba(120,150,200,.07)'; ctx.lineWidth = 1 * SC;
          ctx.setLineDash([5 * SC, 9 * SC]);
          ctx.beginPath(); ctx.moveTo(i * band, l1 + 6 * SC); ctx.lineTo(i * band, H - 10 * SC); ctx.stroke();
          ctx.setLineDash([]);
        }
        if (!visible(cx, band / 2 + 40)) continue;
        if (foci.some(f => f.id && !f.gone && Math.floor(clamp(f.px, 0, WW - 1) / band) === i)) continue;  // the organ names it instead
        const ly = l1 + 54 * SC;
        ctx.font = `800 ${Math.round(23 * SC)}px Sora, sans-serif`;
        ctx.fillStyle = 'rgba(165,195,240,.26)';
        ctx.fillText(String(names[i]).toUpperCase().split('').join('\u2009'), cx, ly);
        ctx.font = `600 ${Math.round(12 * clamp(SC, .85, 1.1))}px Inter, sans-serif`;
        ctx.fillStyle = 'rgba(185,210,245,.5)';
        ctx.fillText(REGS()[i].tag, cx, ly + 21 * SC);
      }
      ctx.textAlign = 'left';
    }


    // every seeded focus: a branch off the vessel, up into the organ it landed in
    for (let fi = 1; fi < foci.length; fi++) {
      const f = foci[fi];
      if (f.gone || !visible(f.px, 150)) continue;
      const rx = 74 * SC, ry = 52 * SC;
      const src = vesNear(f.px, f.r.y + ry + 40 * SC);
      if (src) {
        const ax = (src.seg.x1 + src.seg.x2) / 2, ay = (src.seg.y1 + src.seg.y2) / 2;
        const nearSide = ay > f.r.y ? f.r.y + ry : f.r.y - ry;
        ctx.strokeStyle = rgba(COL.blood, .55); ctx.lineWidth = 5.5 * SC; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ax, ay);
        ctx.bezierCurveTo(ax, (ay + nearSide) / 2, f.px + 16 * SC, (ay + nearSide) / 2, f.px, nearSide);
        ctx.stroke();
        ctx.strokeStyle = rgba(COL.bloodHi, .32); ctx.lineWidth = 1.6 * SC; ctx.stroke();
        ctx.lineCap = 'butt';
        haze(COL.blood, (ax + f.px) / 2, (ay + nearSide) / 2, 30 * SC, .2);
      }
      // the organ itself, named above and diagnosed below, clear of the colony inside it
      ctx.save();
      ctx.translate(f.px, f.r.y);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.fillStyle = rgba(COL.necro, .07); ctx.fill();
      ctx.strokeStyle = rgba(COL.necro, .45); ctx.lineWidth = 1.5 * SC; ctx.setLineDash([7 * SC, 5 * SC]);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.round(12.5 * SC)}px Sora, sans-serif`;
      ctx.fillStyle = rgba(COL.gold, .8);
      ctx.fillText(String(f.organ || f.name).toUpperCase().split('').join('\u2009'), 0, -ry - 14 * SC);
      ctx.font = `700 ${Math.round(9 * SC)}px Inter, sans-serif`;
      ctx.fillStyle = rgba(COL.necro, .72);
      ctx.fillText(String(f.dx || '').toUpperCase(), 0, ry + 17 * SC);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    // the lining, with a hole cut where you forced it
    const open = holeOpen >= 1 && hole !== null;
    ctx.save();
    if (open) { ctx.beginPath(); ctx.rect(camX - 10, l0 - 40, W + 20, l1 - l0 + 80); ctx.rect(hole - 30 * SC, l0 - 50, 60 * SC, l1 - l0 + 100); ctx.clip('evenodd'); }
    const lg = ctx.createLinearGradient(0, l0, 0, l1);
    lg.addColorStop(0, rgba(COL.bug, .035)); lg.addColorStop(.6, rgba(COL.net, .055)); lg.addColorStop(1, rgba(COL.bug, .03));
    ctx.fillStyle = lg; ctx.fillRect(camX, l0 - 4, W, l1 - l0 + 8);
    if (SCEN.lining === 'cili') {   // the mucus blanket the escalator carries
      const mg = ctx.createLinearGradient(0, l0 - 22 * SC, 0, l0 + 2);
      mg.addColorStop(0, rgba(COL.pus, 0)); mg.addColorStop(1, rgba(COL.pus, .1));
      ctx.fillStyle = mg; ctx.fillRect(camX, l0 - 22 * SC, W, 24 * SC);
    }
    for (const e of cols) if (visible(e.x, 60)) drawLining(e, SCEN.lining, l0, l1, t);
    ctx.strokeStyle = rgba(COL.bug, .3); ctx.lineWidth = 1.4 * SC;   // basement membrane
    ctx.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, px = camX + u * W, py = l1 + Math.sin(u * 13 + 2) * 2.5 * SC; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
    ctx.restore();
    if (open) {
      haze(COL.blood, hole, (l0 + l1) / 2, 60 * SC, .5);
      ctx.strokeStyle = rgba(COL.bloodHi, .45); ctx.lineWidth = 1.8 * SC;
      for (const sgn of [-1, 1]) {      // ragged torn margins
        ctx.beginPath(); ctx.moveTo(hole + sgn * 31 * SC, l0 - 3 * SC);
        for (let k = 1; k <= 6; k++) {
          const u = k / 6;
          ctx.lineTo(hole + sgn * (31 - 8 * u) * SC + sgn * Math.sin(k * 2.3 + hole) * 4 * SC, l0 + (l1 - l0 + 6 * SC) * u - 3 * SC);
        }
        ctx.stroke();
      }
      ctx.fillStyle = rgba(COL.bloodHi, .3);
      for (let k = 0; k < 7; k++) { const u = k / 7; ctx.beginPath(); ctx.arc(hole + (u < .5 ? -1 : 1) * (26 + (k % 3) * 3) * SC, l0 + (l1 - l0) * ((k * 0.17) % 1), 1.8 * SC, 0, TAU); ctx.fill(); }
    } else if (holeOpen > 0) {
      const p = .55 + .45 * Math.sin(t * .007);
      haze(COL.gold, hole, (l0 + l1) / 2, 48 * SC, p * .5);
      ctx.strokeStyle = rgba(COL.gold, p); ctx.lineWidth = 4 * SC;
      ctx.beginPath(); ctx.moveTo(hole - 36 * SC, (l0 + l1) / 2); ctx.lineTo(hole - 36 * SC + 72 * SC * holeOpen, (l0 + l1) / 2); ctx.stroke();
    }
    if (!open && S.pop > 5.5 && !S.over) {
      const p = .5 + .5 * Math.sin(t * .005);
      ctx.strokeStyle = rgba(COL.gold, .22 + .32 * p); ctx.lineWidth = 2 * SC; ctx.setLineDash([14, 10]);
      ctx.strokeRect(camX + 2, l0 + 2, W - 4, l1 - l0 - 4); ctx.setLineDash([]);
      ctx.font = `800 ${Math.round(11.5 * SC)}px Sora, sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = rgba(COL.gold, .5 + .4 * p);
      ctx.fillText('BREACH — STEER THE COLONY INTO THE LINING', camX + W / 2, (l0 + l1) / 2 + 4 * SC);
      ctx.textAlign = 'left';
    }

    drawVessels(t);

    for (const n of nets) {
      ctx.strokeStyle = rgba(COL.net, n.life * .45); ctx.lineWidth = .9 * SC;
      for (let k = 0; k < 7; k++) { const a2 = n.a + k * .9; ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.quadraticCurveTo(n.x + Math.cos(a2) * 18 * SC, n.y + Math.sin(a2) * 14 * SC, n.x + Math.cos(a2 + .35) * 34 * SC * n.life, n.y + Math.sin(a2 + .35) * 26 * SC * n.life); ctx.stroke(); }
    }
    for (const d of dnas) {
      const p = .55 + .45 * Math.sin(t * .006);
      haze(COL.dna, d.x, d.y, 26 * SC, p * .8);
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
      ctx.strokeStyle = rgba(COL.dna, p); ctx.lineWidth = 2.1 * SC;
      for (const s2 of [0, 3.14]) { ctx.beginPath(); for (let k = 0; k <= 18; k++) { const u = k / 18, px = (u - .5) * 30 * SC, py = Math.sin(u * 9 + s2) * 6 * SC; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
      ctx.restore();
    }

    for (const b of bugs) if (visible(b.x, 40)) drawBug(b);
    for (const r of rings) {
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU);
      const f = 1 - r.r / ((r.k === 'mac' ? 20 : 30) * SC);
      ctx.strokeStyle = r.k === 'mac' ? rgba(COL.c3, f) : rgba(COL.bugHi, f * .7);
      ctx.lineWidth = (r.k === 'mac' ? 2.4 : 1.8) * SC; ctx.stroke();
    }
    for (const x of neuts) drawNeut(x);
    for (const a of abs) {
      if (a.gone > 1) continue;
      ctx.globalAlpha = a.gone ? Math.max(0, 1 - a.gone) : 1;
      haze(COL.ab, a.x, a.y, 14 * SC, .7);
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.a); ctx.scale(SC, SC);
      ctx.strokeStyle = rgba(COL.ab, .95); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 0); ctx.lineTo(-5.6, -7); ctx.moveTo(0, 0); ctx.lineTo(5.6, -7); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    for (const w of waves) drawWave(w, t);
    for (const f of frags) { ctx.globalAlpha = Math.max(0, f.life); ctx.fillStyle = rgba(f.c, .9); ctx.beginPath(); ctx.arc(f.x, f.y, 1.8 * SC, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;

    // a cell being carried off to somewhere distant
    for (const fx of seedFx) {
      const x = fx.x0 + (fx.x1 - fx.x0) * fx.p, a = Math.sin(Math.PI * Math.min(1, fx.p));
      ctx.strokeStyle = rgba(COL.bugHi, .5 * a); ctx.lineWidth = 2.4 * SC;
      ctx.beginPath(); ctx.moveTo(x - (fx.x1 - fx.x0) * .09, fx.y); ctx.lineTo(x, fx.y); ctx.stroke();
      ctx.fillStyle = rgba(COL.bugHi, .95 * a);
      ctx.beginPath(); ctx.arc(x, fx.y, 3.6 * SC, 0, TAU); ctx.fill();
      haze(COL.bugHi, x, fx.y, 26 * SC, .5 * a);
      ctx.strokeStyle = rgba(COL.gold, .4 * a); ctx.lineWidth = 1.4 * SC; ctx.setLineDash([4 * SC, 6 * SC]);
      ctx.beginPath(); ctx.arc(fx.x1, fx.y, (10 + 16 * fx.p) * SC, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }

    if (!S.over) {
      const p = .5 + .5 * Math.sin(t * .005);
      for (let fi = 0; fi < foci.length; fi++) {
        const f = foci[fi], on = fi === active, rl = f.r;
        if (f.gone || !visible(rl.x, 140)) continue;
        ctx.strokeStyle = rgba(on ? COL.bugHi : COL.bug, on ? .32 + .3 * p : .16); ctx.lineWidth = (on ? 1.5 : 1.1) * SC;
        ctx.beginPath(); ctx.arc(rl.x, rl.y, 15 * SC, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(rl.x, rl.y, 7 * SC, 0, TAU); ctx.stroke();
        ctx.beginPath();
        for (const pr of [[-26, -16], [16, 26]]) {
          ctx.moveTo(rl.x + pr[0] * SC, rl.y); ctx.lineTo(rl.x + pr[1] * SC, rl.y);
          ctx.moveTo(rl.x, rl.y + pr[0] * SC); ctx.lineTo(rl.x, rl.y + pr[1] * SC);
        }
        ctx.stroke();
        if (fi && !on) {
          ctx.font = `700 ${Math.round(9 * SC)}px Inter, sans-serif`; ctx.textAlign = 'center';
          ctx.fillStyle = rgba(COL.bug, .4);
          ctx.fillText('CLICK TO STEER', rl.x, rl.y + 40 * SC);
          ctx.textAlign = 'left';
        }
      }
    }

    ctx.restore();                                           // back onto the window
    if (coachA > 0.01 && coach) {
      const K = Math.max(SC, 0.96);                          // never smaller than you can read; wrap instead
      ctx.font = `600 ${Math.round(13.5 * K)}px Inter, sans-serif`; ctx.textAlign = 'center';
      const lines = [''], room = W - 44;
      for (const wd of coach.split(' ')) {
        const t = lines[lines.length - 1], u = t ? t + ' ' + wd : wd;
        if (t && ctx.measureText(u).width > room) lines.push(wd); else lines[lines.length - 1] = u;
      }
      const lh = 18 * K, extra = (lines.length - 1) * lh;
      const cy = Math.min(H - 92 * SC, barTop - 20 * K) - extra;
      ctx.globalAlpha = coachA * .9;
      ctx.fillStyle = 'rgba(4,6,14,.72)';
      const cwid = Math.max(...lines.map(x => ctx.measureText(x).width)) + 30 * K;
      ctx.beginPath(); ctx.roundRect(W / 2 - cwid / 2, cy - 15 * K, cwid, 28 * K + extra, 14 * K); ctx.fill();
      ctx.fillStyle = rgba(COL.bugHi, .85);
      lines.forEach((x, i) => ctx.fillText(x, W / 2, cy + 5 * K + i * lh));
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }

    drawMap();
    if (!S.over) {
      const steps = [
        ['Grow to 10\u2075\u00b7\u2075', S.pop >= 5.5 || S.breach >= 1, Math.min(1, (S.pop - 4) / 1.5)],
        ['Breach the lining', S.breach >= 1, S.breach],
        ['Destroy 25% of the tissue', (S.lesion || 0) >= 25, (S.lesion || 0) / 25],
        ['Make them ill \u2014 health under 85%', S.health < 85, (100 - S.health) / 15],
        ['Shed from the surface to 100%', S.trans >= 100, S.trans / 100]
      ];
      let cur = steps.findIndex(x => !x[1]); if (cur < 0) cur = steps.length - 1;
      const U = clamp(SC, 0.92, 1.2);                        // panel text stays readable on a phone
      // a phone has no room for the whole checklist: show the step you are on
      const small = W < 620;
      const shown = small ? [steps[cur]] : steps;
      const base = small ? cur : 0;
      const key = [['You', COL.bug], ['Neutrophil', COL.neut], ['Antibody', COL.ab],
                   ['Dead tissue', COL.necro], ['Free DNA', COL.dna], ['Vessel', COL.blood]];
      const bw = Math.min(252 * U, W - 24), bx0 = 12 * U, by0 = MAPH() + 8 * U, rh = 19 * U;
      const krows = Math.ceil(key.length / (small ? 3 : 2)), kh = 14 * U * krows + 12 * U;
      ctx.fillStyle = 'rgba(3,6,14,.66)';
      ctx.beginPath(); ctx.roundRect(bx0, by0, bw, 30 * U + rh * shown.length + kh, 11 * U); ctx.fill();
      ctx.strokeStyle = 'rgba(120,150,200,.1)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.font = `800 ${Math.round(9.5 * U)}px Inter, sans-serif`;
      ctx.fillStyle = 'rgba(150,170,210,.6)';
      ctx.fillText(small ? `HOW YOU WIN \u00b7 ${cur + 1}/${steps.length}` : 'HOW YOU WIN', bx0 + 12 * U, by0 + 15 * U);
      for (let i = 0; i < shown.length; i++) {
        const [txt, done] = shown[i], yy = by0 + 32 * U + i * rh;
        const now = i + base === cur;
        ctx.fillStyle = done ? rgba(COL.bug, .85) : now ? rgba(COL.gold, .95) : 'rgba(150,170,210,.3)';
        ctx.font = `700 ${Math.round(10.5 * U)}px Sora, sans-serif`;
        ctx.fillText(done ? '\u2713' : now ? '\u25b8' : '\u00b7', bx0 + 12 * U, yy);
        ctx.font = `${now ? 700 : 500} ${Math.round(10.5 * U)}px Inter, sans-serif`;
        ctx.fillStyle = done ? 'rgba(120,200,175,.68)' : now ? '#f6e8bc' : 'rgba(150,170,210,.34)';
        ctx.fillText(txt, bx0 + 27 * U, yy);
        if (now) {                                           // how far through this step you are
          const p2 = clamp(shown[i][2], 0, 1);
          ctx.fillStyle = 'rgba(255,255,255,.08)';
          ctx.fillRect(bx0 + 27 * U, yy + 4 * U, bw - 42 * U, 2 * U);
          ctx.fillStyle = rgba(COL.gold, .8);
          ctx.fillRect(bx0 + 27 * U, yy + 4 * U, (bw - 42 * U) * p2, 2 * U);
        }
      }
      ctx.font = `600 ${Math.round(9 * U)}px Inter, sans-serif`;
      const ky0 = by0 + 32 * U + rh * shown.length + 4 * U, kc = small ? 3 : 2;
      key.forEach(([nm, c], i) => {
        const kx = bx0 + 12 * U + (i % kc) * (bw - 24 * U) / kc, yy = ky0 + Math.floor(i / kc) * 14 * U;
        ctx.fillStyle = rgba(c, .85);
        ctx.beginPath(); ctx.arc(kx + 3 * U, yy - 3 * U, 3 * U, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(160,180,215,.45)';
        ctx.fillText(nm, kx + 11 * U, yy);
      });
    }

    ctx.font = `700 ${Math.round(11.5 * SC)}px Sora, sans-serif`;
    ctx.textAlign = 'right';                                 // out of the way of the win path
    const lab = (txt, y, c) => { ctx.fillStyle = c; ctx.fillText(String(txt).toUpperCase(), W - 14 * SC, y); };
    lab(SCEN.zones[0], l0 - 12 * SC, rgba(COL.bug, .5));
    lab(SCEN.zones[2], l1 + 22 * SC, rgba(COL.bug, .5));
    ctx.textAlign = 'left';

    ctx.textAlign = 'center';
    let fi = 0, stackY = 0;
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 1.9);
      ctx.font = `800 ${Math.round(15 * SC)}px Sora, sans-serif`;
      const w2 = ctx.measureText(f.txt).width + 26 * SC, h2 = 28 * SC;
      // events read in a fixed lane under the HUD, clear of the colony and the win panel
      const lx = Math.min(290 * clamp(SC, .92, 1.2) + w2 / 2, W - w2 / 2 - 6);
      const px = clamp(f.x - camX, Math.min(lx, W / 2), Math.max(w2 / 2 + 6, W - w2 / 2 - 6));
      if (fi === 0) stackY = W < 620 ? yL1() + 74 * SC + 24 : 78 * SC + MAPH();
      const py = stackY + (fi++) * 34 * SC;
      ctx.beginPath(); ctx.roundRect(px - w2 / 2, py - h2 / 2, w2, h2, 9 * SC);
      ctx.fillStyle = f.tone === 'bad' ? 'rgba(90,10,26,.86)' : 'rgba(6,50,40,.86)';
      ctx.fill();
      ctx.strokeStyle = f.tone === 'bad' ? rgba(COL.bloodHi, .6) : rgba(COL.bug, .6); ctx.lineWidth = 1.2 * SC; ctx.stroke();
      ctx.fillStyle = f.tone === 'bad' ? '#ffc0cd' : '#9effd9';
      ctx.fillText(f.txt, px, py + 5.5 * SC);
    }
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;

    const vg2 = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    vg2.addColorStop(0, 'rgba(0,0,0,0)'); vg2.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = vg2; ctx.fillRect(0, 0, W, H);
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${(flash * .12).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }

    if (S.over) {
      const k = S.over.kind, u = clamp(overT / 3.2, 0, 1);
      if (k === 'dead') {                       // the host stops, and everything in it with them
        ctx.fillStyle = `rgba(26,2,10,${(u * .68).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = rgba(COL.bloodHi, .5 * u); ctx.lineWidth = 2 * SC;   // a flatline across the vessel
        ctx.beginPath(); ctx.moveTo(0, H * .72); ctx.lineTo(W * u, H * .72); ctx.stroke();
      } else if (k === 'cleared') {
        ctx.fillStyle = `rgba(2,10,20,${(u * .5).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = `rgba(4,6,14,${(u * .38).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
      }
      const words = k === 'dead' ? 'THE PATIENT DIED' : k === 'cleared' ? 'YOUR COLONY IS GONE'
        : S.over.win ? (k === 'spread' ? 'TRANSMITTED TO A NEW HOST' : 'ENTRENCHED — CHRONIC INFECTION') : 'NEITHER SIDE WON';
      ctx.globalAlpha = clamp((overT - .35) * 1.3, 0, 1) * .95;
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.round(34 * SC)}px Sora, sans-serif`;
      ctx.fillStyle = S.over.win ? rgba(COL.bugHi, 1) : rgba(COL.bloodHi, 1);
      ctx.fillText(words, W / 2, H * .44);
      ctx.font = `600 ${Math.round(13 * SC)}px Inter, sans-serif`;
      ctx.fillStyle = 'rgba(220,230,250,.6)';
      ctx.fillText(k === 'cleared' ? 'watch the last of them lyse' : k === 'dead' ? 'and your lineage with them' : '', W / 2, H * .44 + 28 * SC);
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ======================= the clock ======================= */
  let last = 0, hudT = 0, lastIntent = null, lastDraft = null;
  // If anything in a frame throws, rAF keeps firing but nothing is painted, so the game
  // looks frozen with no clue why. Say so on screen instead, once, and keep going.
  let broke = '';
  function loop(now) {
    requestAnimationFrame(loop);
    try { frame(now); } catch (err) {
      if (!broke) {
        broke = (err && err.message) || String(err);
        console.error('rogue-flora frame error', err);
        try {
          const el = $('err');
          if (el) { el.textContent = 'The scene hit an error and stopped drawing: ' + broke; el.classList.add('on'); }
        } catch (x) { }
      }
    }
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!S) return;
    const paused = S.paused || !!S.draft || $('start').classList.contains('on') || $('lab').classList.contains('on');   // reading the chart stops the clock
    if (S.over) {
      overT += dt;
      update(dt);                                   // the colony plays out its own ending
      if (overT > (S.over.win ? 1.6 : 3.8) && showEnd && !$('end').classList.contains('on')) endScreen();
      draw(now); return;
    }
    if (!paused) {
      keySteer(dt);
      const env = update(dt);
      const r = C.tick(S, dt, env);
      if (r && r.wave) waves.push({ d: r.wave, p: 0, dur: 2.6, hit: 0 });
    if (r && r.seed) seedFocus(r.seed);
      if (S.ab.shield.t <= 0) Snd.stopHum();
      hudT += dt;
      if (hudT > 0.18) {
        hudT = 0; renderHud(); renderAbil(); if ($('lab').classList.contains('on')) renderLab();
        const a = advice();
        if (a[0] !== coachKey) { coachKey = a[0]; coach = a[1]; coachA = a[1] ? 0.01 : 0; }
      }
      if (coach) coachA = Math.min(1, coachA + dt * 2.2); else coachA = Math.max(0, coachA - dt * 2.5);
      if (S.intent && S.intent !== lastIntent) { lastIntent = S.intent; Snd.warn(); }
      harmT += dt;
      if ((S.lesion || 0) > 6 && harmT > 4 && S.fr && S.fr[0] < .8) {
        harmT = 0; const cc = centre();
        say('TISSUE DESTROYED  ' + Math.round(S.lesion) + '%', cc.x, clamp(cc.y + 56 * SC, 60, H - 110), 'harm', 'bad');
      }
      if (S.draft && S.draft !== lastDraft) { lastDraft = S.draft; renderDraft(); }
      if (S.over) { Snd.stopHum(); overT = 0; coach = ''; coachA = 0; coachKey = ''; renderHud(); renderAbil(); renderLab(); save(); if (!S.over.win) Snd.lyse(); }
    }
    draw(now);
  }

  /* ======================= end ======================= */
  function endScreen() {
    if (!showEnd) return;
    const o = S.over;
    $('endt').textContent = o.title.toUpperCase();
    $('endt').style.color = o.win ? 'var(--bug)' : 'var(--blood2)';
    const pm = C.postmortem(S);
    $('endr').textContent = 'Your strain resembles ' + C.resemblance(S);
    $('endx').innerHTML = esc(o.text) + (pm ? `<br><br><b style="color:${o.win ? 'var(--bug)' : 'var(--blood2)'}">${esc(pm.cause)}.</b> ${esc(pm.text)}` : '');
    $('endstats').innerHTML = [[C.day(S), 'days'], [Math.round(S.trans) + '%', 'transmission'],
      [S.traits.filter(t => (C.TRAITS.find(x => x.id === t) || {}).group === 'resist').length, 'resistance genes'],
      [Math.round(100 - S.health) + '%', 'harm to the patient'], [S.cultures, 'cultures reported']]
      .map(p => `<div><b>${esc(p[0])}</b><span>${esc(p[1])}</span></div>`).join('');
    $('end').classList.add('on'); $('again').focus();
  }

  /* ======================= wiring ======================= */
  function start(sid, oid) {
    S = C.newGame(sid, oid); SCEN = SCN[sid]; ORG = C.ORGS[oid];
    showEnd = true; lastIntent = null; lastDraft = null;
    $('start').classList.remove('on'); $('end').classList.remove('on'); $('draft').classList.remove('on');
    $('restart').hidden = false; $('pause').textContent = 'Pause';
    resetScene(); renderHud(); renderAbil(); renderLab(); save();
  }
  function togglePause() {
    if (!S || S.over) return;
    S.paused = !S.paused;
    $('pause').textContent = S.paused ? 'Resume' : 'Pause';
    if (S.paused) Snd.stopHum();
  }
  function chooser(on) {
    if (on && S) S.paused = true;
    $('end').classList.remove('on');
    $('start').classList.toggle('on', on);
    $('back').hidden = !S;
    if (on) renderStart();
    else if (S) { S.paused = false; $('pause').textContent = 'Pause'; if (S.over && showEnd) $('end').classList.add('on'); }
  }
  $('scens').addEventListener('click', e => { const b = e.target.closest('[data-scen]'); if (b) renderOrgs(b.dataset.scen); });
  $('orgs').addEventListener('click', e => { const b = e.target.closest('[data-org]'); if (b) { Snd.boot(); start(b.dataset.scen, b.dataset.org); } });
  $('pause').addEventListener('click', togglePause);
  $('restart').addEventListener('click', () => chooser(true));
  $('back').addEventListener('click', () => chooser(false));
  $('again').addEventListener('click', () => chooser(true));
  $('stay').addEventListener('click', () => { showEnd = false; $('end').classList.remove('on'); });
  $('endlab').addEventListener('click', () => { showEnd = false; $('end').classList.remove('on'); openLab(true); });
  $('sound').addEventListener('click', () => {
    const on = Snd.toggle();
    $('sound').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('sound').textContent = on ? 'Sound on' : 'Sound';
  });

  // a read-only peek at the running game, for debugging and automated play-throughs
  window.rogueFlora = () => ({ S, foci, active, vOpen, holeOpen, perfGrid: PG && Array.from(PG.a), perf: perfNow,
    vessels: vessels.map(v => ({ kind: v.kind, open: v.open })),
    region: regNow, shares: REGS().map((_, i) => bugs.filter(b => live(b) && regAt(b.x) === i).length),
    bandPerf: REGS().map((_, i) => { let t = 0, n = 0; if (PG) for (let a = 0; a < PG.nx; a++) if (regAt((a + .5) * PG.cw) === i) for (let j = 0; j < PG.ny; j++) { t += PG.a[j * PG.nx + a]; n++; } return n ? +(t / n).toFixed(2) : 0; }),
    bugs: bugs.filter(live).length, resident: bugs.filter(b => live(b) && b.res).length, error: broke,
    riding: bugs.filter(b => live(b) && b.rv).length, fr: S.fr && S.fr.map(x => +x.toFixed(2)),
    _draw: draw,
    nearVesXY: (() => { if (!nearVes) return null; const at = pointOn(nearVes.v, .5); return { x: at.x - camX, y: at.y }; })(),
    centre: (() => { const c = centreOf(active); return { x: c.x - camX, y: c.y }; })() });

  function save() { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ S, showEnd })); }
  function boot(d) {
    if (d && d.S && d.S.scen && d.S.ab) {
      S = d.S; SCEN = SCN[S.scen]; ORG = C.ORGS[S.org]; showEnd = d.showEnd !== false;
      $('restart').hidden = false; $('start').classList.remove('on');
      resetScene(); renderHud(); renderAbil(); renderLab();
      if (S.draft) renderDraft();
      if (S.over) endScreen();
    } else { renderStart(); $('start').classList.add('on'); size(); }
    requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });
    save();
  }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot);
  else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
}
