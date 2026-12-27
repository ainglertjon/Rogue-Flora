// Rogue Flora — the hospital side, on screen. Draws hospital.js: the ward, the chart, the decisions
// and the hands-on tests. scenes.js has each case's pictures and words. Nothing here decides what happens to the patient.
(function () {
  'use strict';
  const H = window.RogueHospital, $ = i => document.getElementById('w-' + i), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const root = document.getElementById('hosp'), X = window.RogueScenes, PIC = X.PIC, cap = X.cap, V = () => X[S.c];
  let S = null, kind = '', speed = 1, last = 0, acc = 0, shown = null, off = [0, 0], aim = null, spot = null, drag = null, raf = 0, hooks = {};

  // ---------------------------------------------------------------- the panel that asks
  const said = () => S.say ? `<div class="said ${S.say[0]}"><b>${S.say[1]}</b>${S.say[2]}</div>` : '';
  const btn = (o, k) => `<button class="opt" id="w-${k}-${o.id}" data-${k}="${o.id}"><b>${o.t}</b><span>${o.d}</span>${quiet() ? '' : `<span class="${o.u[0]}">${o.u[1]}</span>`}</button>`;
  // from case 3 on, what teams usually do is only shown when you ask
  const quiet = () => H.CASES[S.c].quiet && !S.hint, hint = () => quiet() ? '<div class="acts"><button class="gh" id="w-hint">What do teams usually do?</button></div>' : '';
  function decide() {
    const T = Object.assign({ sepsis: ['Emergency', 'The patient is becoming septic', `Blood pressure is dropping and they are confused. ${S.drug ? 'The infection is winning, but this can still be turned around.' : 'Sepsis needs an antibiotic within the hour, with fluids to hold the pressure up.'}`], now: ['Your call', 'Change the plan', 'Time is paused.'] }, V().ask(S, kind === 'mine'))[S.why];
    return `${said()}<p class="kk">${T[0]}</p><h2>${T[1]}</h2><p class="lead">${T[2]}</p><div class="opts">${H.options(S).map(o => btn(o, 'o')).join('')}</div>${hint()}`;
  }
  function run() {
    const w = S.beat ? 'Nothing left to decide. They are getting their strength back.' : S.sent === null ? 'The lab has no sample, so you won’t learn what this is.' : S.stage < 1 ? V().brew ? V().brew(S) : S.what === 'Blood' ? 'The lab is keeping the blood warm. The bacteria have to multiply before anyone can see them.' : `The lab is staining the ${V().sample}.` : S.stage < 3 ? 'The lab is growing the bacteria. This takes days, not hours.' : S.stage < 4 ? 'The lab is testing which drugs work.' : '';
    return `${said()}<p class="kk">Time is running</p><h2>${S.beat ? 'Recovering' : S.drug ? `${H.nm(S.drug)} ${H.isAre(S.drug)} going in` : S.stopped ? 'Watching the patient without an antibiotic' : V().idle(S)}</h2><p class="lead">${w}</p>${S.beat ? '' : '<div class="acts"><button class="gob" id="w-now">Do something now</button></div><p class="note">The game stops by itself when there’s a result or the patient changes.</p>'}`;
  }
  const PX = 258, PY = 150;   // the middle of the pus on the ultrasound
  const drain = () => V().drain(S, aim), urine = () => V().urine(S, spot), xray = () => V().xray(S, aim), body = () => V().exam(S, spot), scan = () => V().scan(S, aim);
  function scopeV() {
    return `<p class="kk">Your turn: Gram stain</p><h2>What do you see?</h2><p class="lead">Turn the focus until it’s sharp. Drag to look around.</p><canvas class="round" id="w-sc" width="560" height="560" role="img" aria-label="${V().scope.alt}"></canvas><label for="w-foc">Focus</label><input type="range" id="w-foc" min="0" max="24" step=".5" value="${S.focus}">
  ${S.wrong ? `<div class="said mid" style="margin:8px 0 0"><b>Look again</b>${V().scope.wrong[S.wrong]}</div>` : ''}<div class="pics ${V().scope.pics ? 'two' : ''}">${(V().scope.pics || ['clu', 'cha', 'rod']).map(k => `<button id="w-p-${k}" data-p="${k}" class="${S.wrong === k ? 'no' : ''}"><svg viewBox="0 0 80 48" aria-hidden="true">${PIC[k][1]}</svg>${PIC[k][0]}</button>`).join('')}</div>`;
  }
  function scope(){
    const c=$('sc');if(!c)return;const x=c.getContext('2d');const R=X.seq(77);x.fillStyle='#f6dce6';x.fillRect(0,0,560,560);x.save();x.translate(off[0]-170,off[1]-170);
    for(let i=0;i<60;i++){x.fillStyle=`rgba(226,140,172,${.1+R()*.14})`;x.beginPath();x.ellipse(R()*900,R()*900,30+R()*70,14+R()*30,R()*3,0,7);x.fill()}
    for(let i=0;i<11;i++){const X=60+R()*780,Y=60+R()*780;x.fillStyle='rgba(238,150,180,.6)';x.beginPath();x.arc(X,Y,48,0,7);x.fill();x.fillStyle='#c04a86';for(let j=0;j<3;j++){x.beginPath();x.ellipse(X-19+j*18,Y+Math.sin(j*2+i)*12,14,11,j,0,7);x.fill()}}
    V().scope.draw(x,R,S);
    x.restore();c.style.filter=`blur(${Math.abs(S.focus-17)*.62}px)`;
  }
  // ---- hands-on 3: the culture plate
  const AT = [[118, 112, 58], [282, 112, 58], [118, 268, 60], [282, 268, 52]];
  function plate() {
    const D = H.discs(S).map((d, i) => [d[0], d[1], AT[i][0], AT[i][1], d[2] ? AT[i][2] * (d[2] < 1 ? .55 : 1) : 0, d[2]]), n = Object.keys(S.read).length, all = n === 4; const L = D[S.lastD];
    return `<p class="kk">Your turn: culture plate</p><h2>Which drugs still work?</h2><p class="lead">Each paper disc holds a drug. A clear ring means it stops the bacteria. Tap all four.</p>
  <svg class="big" style="max-width:330px" viewBox="0 0 400 390" id="w-pl"><circle cx="200" cy="193" r="188" fill="#26304f"/><circle cx="200" cy="190" r="180" fill="#d9b978"/><g fill="#f0deb0" opacity=".75">${Array.from({length:150},(_,i)=>{const a=i*2.4,q=Math.sqrt(i/150)*174;return`<circle cx="${(200+Math.cos(a)*q).toFixed(0)}" cy="${(190+Math.sin(a)*q).toFixed(0)}" r="${6+i%4}"/>`}).join('')}</g>
  ${D.map((d,i)=>`<g data-d="${i}" id="w-d-${i}" tabindex="0" role="button" aria-label="${d[0]}" style="cursor:pointer"><circle cx="${d[2]}" cy="${d[3]}" r="66" fill="transparent"/>${d[4]?`<circle cx="${d[2]}" cy="${d[3]}" r="${d[4]}" fill="#8a4a35"/>`:''}<circle cx="${d[2]}" cy="${d[3]}" r="19" fill="#fff"/><text x="${d[2]}" y="${d[3]+5}" text-anchor="middle" font-size="13" font-weight="700" fill="#222" font-family="Inter">${d[0].slice(0,4)}</text>${S.read[i]?`<circle cx="${d[2]}" cy="${d[3]}" r="${d[4]||21}" fill="none" stroke="${d[4]?'#0b7a4b':'#b3123c'}" stroke-width="5"/>`:''}</g>`).join('')}</svg>
  <p class="ring">${!L ? 'Nothing read yet.' : `<b class="${L[5] === 1 ? 'y' : L[5] ? 'm' : 'n'}">${L[0]}: ${L[5] === 1 ? 'works' : L[5] ? 'only partly works' : 'doesn’t work'}.</b> ${L[5] === 1 ? 'Nothing grows near it.' : L[5] ? 'The ring is small.' : 'Bacteria grow right up to it.'} ${L[1]}`}</p>
  ${V().plateNote(S)}
  <div class="acts"><button class="gob" id="w-useit" ${all ? '' : 'disabled'}>${all ? 'Use this result' : `${n} of 4 read`}</button></div>`;
  }
  function verdict() {
    const v = H.verdict(S), none = !H.best(S);
    return `<div class="said ${v.cls}"><b>${v.head}</b>${v.text.join('<br>')}${kind === 'mine' && S.traits.length > 1 ? '<br>You evolved this one.' : ''}</div><p class="kk">Lab report</p><h2>${none ? 'No drug here works' : 'Now you can choose, not guess'}</h2><p class="lead">${none ? V().none || 'The infection has to come out by hand.' : 'Pick the drug to finish the job.'}</p><div class="opts">${v.opts.map(o => btn(o, 'f')).join('')}</div>${hint()}`;
  }
  function end() {
    const w = S.over === 'well', gene = H.helpers(S), kinds = V().kinds, next = w && X[S.c].next, others = ['mine'].concat(Object.keys(kinds)).filter(k => k !== kind && (k !== 'mine' || hooks.strain(S.c)));
    const t = V().ending(S, w, H.works(S, S.drug) > 0);
    return `<p class="kk">${w ? 'Case closed' : 'The patient died'}</p><h2>${w ? `Home after ${(S.t / 24).toFixed(1)} days of treatment` : 'The infection outran the treatment'}</h2><p class="lead">${t}</p>${gene.length ? `<div class="said mid"><b>${kind === 'mine' ? 'What your other genes did here' : 'What its other genes did'}</b>${gene.join(' ')}</div>` : ''}
  <table>${S.did.map(r => `<tr><td>${r[0].replace(', ', '<br>')}</td><td><b class="${r[3]}">${r[1]}</b>${r[4]} <span class="us">${r[2]}.</span></td></tr>`).join('')}</table>
  <div class="acts">${next ? `<button class="gob" data-c="${next[0]}">Next case: ${next[1]}</button>` : ''}${others.map((k, i) => `<button class="${i || next ? 'gh' : 'gob'}" data-k="${k}">Treat ${k === 'mine' ? 'the strain you evolved' : kinds[k][0]}</button>`).join('')}<button class="gh" data-k="${kind}">Same case again</button></div>`;
  }

  // ---------------------------------------------------------------- drawing
  function draw() {
    $('act').innerHTML = { decide, run, drain, urine, xray, body, scan, scope: scopeV, plate, verdict, end }[S.view](); shown = S.say; if (S.view === 'scope') scope(); side();
    if (S.over === 'well') hooks.well(S.c);
  }
  function side() {
    const k = S.stage >= 5 || S.view === 'verdict', w = H.working(S);
    $('clock').textContent = H.when(S);
    $('know').innerHTML = [['Where is it?', V().where(S), 1], ['What is it?', k ? cap(H.strain(S)) : S.stage >= 3 ? V().named(S) : S.stage >= 2 ? V().probably : S.sent !== null ? 'At the lab' : 'Unknown', S.stage >= 2],
      ['Which drug works?', k ? (w.length ? cap(w.map(H.low).join(', ')) : 'None of them') : S.drug ? `Guessing: ${H.low(S.drug)}` : 'Unknown', k]].map(a => `<div class="${a[2] ? 'got' : ''}"><span>${a[0]}</span><b>${a[1]}</b></div>`).join('');
    $('log').innerHTML = S.log.map(l => `<li><time>${l[0].replace(', ', ' ')}</time><span class="${l[2]}">${l[1]}</span></li>`).join(''); chart(); ward();
  }
  function chart(){
    const e=$('chart'),w=e.clientWidth||600,h=170,T=Math.max(72,S.t+8),X=t=>34+t/T*(w-46),Y=v=>h-24-(v-36.5)/4*(h-52),P=S.pts.concat([[S.t,S.temp]]);let o='';
    for(const v of[37,38,39,40])o+=`<path d="M34 ${Y(v)}H${w-10}" stroke="#27304f"/><text x="28" y="${Y(v)+4}" text-anchor="end" fill="#a3adcb" font-size="13">${v}</text>`;
    let lx=-99;const h0=H.CASES[S.c].hour;for(let d=0;d*24-h0<=T;d++){const x=X(Math.max(0,d*24-h0));if(x-lx>54&&x<w-46&&(lx=x))o+=`<text x="${x}" y="${h-5}" fill="#a3adcb" font-size="13">Day ${H.CASES[S.c].day+d}</text>`}
    o+=`<path d="M${P.map(p=>X(p[0]).toFixed(1)+' '+Y(cl(p[1],36.5,40.5)).toFixed(1)).join('L')}" fill="none" stroke="#ffd27a" stroke-width="3" stroke-linejoin="round"/>`;let used=[-99,-99];
    for(const m of S.marks){const x=X(m[0]),r=x-used[0]<78?1:0;if(r===1&&x-used[1]<78)o+=`<path d="M${x} 32V${h-24}" stroke="${m[2]}" stroke-dasharray="3 4"/>`;else{used[r]=x;const L=x>w-82;o+=`<path d="M${x} ${r?30:16}V${h-24}" stroke="${m[2]}" stroke-dasharray="3 4"/><text x="${L?x-4:x+4}" y="${r?28:13}" ${L?'text-anchor="end"':''} fill="${m[2]}" font-size="13" font-weight="600">${m[1]}</text>`}}
    o+=`<circle cx="${X(S.t)}" cy="${Y(cl(S.temp,36.5,40.5))}" r="5" fill="#fff"/>`;e.innerHTML=o;
  }
  function ward(){
    const o2=V().oxygen,first=o2?['Oxygen',H.oxy(S)+'%']:['Temp',S.temp.toFixed(1)],first1=o2?H.oxy(S)<92:S.temp>38;   // the temperature is on the chart below either way
    const ill=cl((S.temp-37)/2.4,0,1),dead=S.over==='dead',hr=(H.CASES[S.c].hour+S.t)%24,day=hr>=7&&hr<18,skin=dead?'#a9a7b4':'#e8b795';
    const face=S.over==='well'?'M222 233q7 6 14 0':S.b>.8?'M222 237q7-6 14 0':'M222 235h13',bad=S.bp<100,ln=(l,v,c)=>`<text x="0" y="0" font-size="13" fill="#a3adcb">${l}</text><text x="0" y="24" font-size="23" font-weight="700" fill="${c}" font-family="JetBrains Mono">${v}</text>`;
    $('ward').innerHTML=`<svg viewBox="0 0 760 430" role="img" aria-label="${V().alt}"><defs><linearGradient id="w-wl" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b2b4b"/><stop offset="1" stop-color="#101830"/></linearGradient><linearGradient id="w-cn" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffd27a" stop-opacity=".42"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient><radialGradient id="w-rd"><stop offset="0" stop-color="#d81f3c"/><stop offset=".6" stop-color="#e2405a" stop-opacity=".75"/><stop offset="1" stop-color="#e2405a" stop-opacity="0"/></radialGradient><clipPath id="w-zc"><circle cx="604" cy="292" r="116"/></clipPath></defs>
    <rect width="760" height="430" fill="url(#w-wl)"/><rect y="352" width="760" height="78" fill="#0b1124"/>
    <rect x="26" y="34" width="112" height="146" rx="6" fill="${day?'#8cc4ea':'#0a1026'}"/>${day?'<circle cx="108" cy="70" r="15" fill="#fff0b8"/>':'<circle cx="102" cy="78" r="17" fill="#f3ecd2"/><circle cx="95" cy="74" r="15" fill="#0a1026"/>'}<path d="M26 152l22-20 20 14 26-28 44 34v28H26z" fill="${day?'#5b86a8':'#16213f'}"/><path d="M82 34v146M26 107h112" stroke="#31416b" stroke-width="5"/>
    <path d="M216 74L92 352H438L268 74Z" fill="url(#w-cn)" opacity="${day?.35:1}"/><path d="M242 0v48" stroke="#31416b" stroke-width="4"/><path d="M212 76l14-30h32l14 30z" fill="#e2b45e"/><ellipse cx="242" cy="76" rx="30" ry="6" fill="#fff2cf"/>
    <g><rect x="150" y="286" width="372" height="26" rx="8" fill="#3b4a74"/><path d="M168 312v52M504 312v52" stroke="#3b4a74" stroke-width="10"/><rect x="140" y="196" width="14" height="150" rx="6" fill="#53649a"/><path d="M156 288V258Q160 246 190 246H520V288Z" fill="#dfe6f5"/><path d="M160 262Q170 226 228 228Q276 230 272 262Z" fill="#fff"/><path d="M156 276H520V288H156Z" fill="#b9c5e2"/></g>
    <g><path d="M250 250Q290 216 356 222L470 240Q488 246 486 262H250Z" fill="#5f8fc4"/><path d="M250 262Q300 236 372 240L486 256V264H250Z" fill="#4775ab"/><path d="M356 222q40 -14 74 6l30 12-10 12-96-10z" fill="${skin}"/>${V().body(S)}
    <circle cx="226" cy="222" r="27" fill="${skin}"/><path d="M200 218Q198 190 228 192Q254 194 251 216Q240 202 222 204Q206 206 200 218Z" fill="#d7dbe6"/><g fill="#e2405a" opacity="${dead?0:ill*.6}"><ellipse cx="216" cy="230" rx="6" ry="4"/><ellipse cx="243" cy="229" rx="5" ry="4"/></g><path d="${dead||S.b>.8?'M213 221h9M234 221h9':'M217 218v5M239 218v5'}" stroke="#3a2a2a" stroke-width="3" stroke-linecap="round"/><path d="${face}" stroke="#8d4a44" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M252 246Q292 250 318 262L310 274Q276 262 248 262Z" fill="${skin}"/></g>
    <g><path d="M330 92V250M312 92h36" stroke="#7f8fbd" stroke-width="4"/><path d="M316 96h20v34q-10 8-20 0z" fill="${S.drug?'#c98bff':'#5b6a94'}" opacity=".92"/>${S.drug?'<circle id="w-drip" style="animation-delay:-${(performance.now()/1000%1.6).toFixed(2)}s" cx="326" cy="140" r="3" fill="#c98bff"/>':''}<path d="M326 136Q330 210 306 264" stroke="${S.drug?'#c98bff':'#5b6a94'}" stroke-width="2.5" fill="none"/></g>
    <g transform="translate(462 22)"><rect width="276" height="118" rx="12" fill="#060a18" stroke="#3b4a74" stroke-width="4"/><g transform="translate(18 28)">${ln(...first,first1?'#ff7088':'#7ef0b4')}</g><g transform="translate(108 28)">${ln('Pulse',Math.round(S.hr),S.hr>100?'#ff7088':'#7ef0b4')}</g><g transform="translate(182 28)">${ln('Pressure',Math.round(S.bp)+'/'+Math.round(S.bp*.6),bad?'#ff7088':'#7ef0b4').replace('font-size="23"','font-size="19"')}</g><path d="${dead?'M14 88H262':'M14 88h34l6-5 6 5h8l5-22 7 34 6-12h40l6-5 6 5h8l5-22 7 34 6-12h40l6-5 6 5h20'}" stroke="${dead?'#ff7088':'#7ef0b4'}" stroke-width="2.6" fill="none" stroke-linejoin="round"/></g>
    <path d="${V().line}" stroke="#ffd27a" stroke-width="2" opacity=".7"/><circle cx="604" cy="292" r="121" fill="#ffd27a"/><g clip-path="url(#w-zc)">${V().zoom(S,dead)}</g>
    <g transform="translate(604 402)"><rect x="-86" y="-14" width="172" height="27" rx="13" fill="#070a16"/><text y="5" text-anchor="middle" font-size="14.5" font-weight="600" fill="#eef2fc" font-family="Inter">${V().label(S)}</text></g></svg><div class="vit">${[[...first,first1],['Pulse',Math.round(S.hr),S.hr>100],['Pressure',Math.round(S.bp)+'/'+Math.round(S.bp*.6),bad]].map(v=>`<div>${v[0]}<b class="${v[2]?'n':'y'}">${v[1]}</b></div>`).join('')}</div>`;
  }

  // ---------------------------------------------------------------- input
  function acted() { draw(); const a = $('act'); if (!a.contains(document.activeElement)) a.focus({ preventScroll: true }); if (a.getBoundingClientRect().top < 0) a.scrollIntoView({ block: 'start' }); }
  $('act').addEventListener('click', e => {
    const us = e.target.closest('#w-us'), b = e.target.closest('button,[data-d],[data-s],[data-b]');
    if (us) { const q = us.getBoundingClientRect(); aim = [(e.clientX - q.left) / q.width * 420, (e.clientY - q.top) / q.height * 260]; return draw(); }
    if (!b || b.disabled) return; const d = b.dataset;
    if (d.o) H.choose(S, d.o); else if (d.f) H.settle(S, d.f); else if (d.p) H.stain(S, d.p); else if (d.k) return start(S.c, d.k); else if (d.c) return start(d.c, hooks.strain(d.c) ? 'mine' : Object.keys(X[d.c].kinds)[0]);
    else if (d.s) { spot = d.s; draw(); if (!e.detail) $('s-' + d.s).focus({ preventScroll: true }); return; }
    else if (d.b) { spot = d.b; H.feel(S, spot); draw(); if (!e.detail) $('b-' + spot).focus({ preventScroll: true }); return; }
    else if (d.d !== undefined) { S.read[d.d] = 1; S.lastD = +d.d; draw(); if (!e.detail) $('d-' + d.d).focus({ preventScroll: true }); return; }
    else if (b.id === 'w-now') { S.say = null; S.why = 'now'; S.hint = false; S.view = 'decide'; }
    else if (b.id === 'w-cut') H.cut(S, cl(1.12 - Math.hypot((aim[0] - PX) / 88, (aim[1] - PY) / 50) * .75, .05, 1)); else if (b.id === 'w-surg') H.cut(S, .8, 'The surgeon'); else if (b.id === 'w-take') H.urine(S, spot); else if (b.id === 'w-hint') { S.hint = true; draw(); return $('act').focus({ preventScroll: true }); } else if (b.id === 'w-mark') H.xray(S, aim[0], aim[1]); else if (b.id === 'w-rad') H.xray(S, 0, 0, 1); else if (b.id === 'w-dry') H.dry(S); else if (b.id === 'w-scan') H.scan(S, spot); else if (b.id === 'w-stop') H.leave(S); else if (b.id === 'w-spot') H.spotIt(S, aim[0], aim[1]); else if (b.id === 'w-spec') H.spotIt(S, 0, 0, 1); else if (b.id === 'w-clear') H.clear(S); else if (b.id === 'w-nurse') H.urine(S, H.cleanest(S), 1); else if (b.id === 'w-useit') { S.hint = false; S.view = 'verdict'; }
    aim = spot = null; acted();
  });
  $('act').addEventListener('keydown', e => { const d = e.target.closest('[data-d],[data-s],[data-b]'); if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); d.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  $('act').addEventListener('input', e => { if (e.target.id === 'w-foc') { S.focus = +e.target.value; scope(); } });
  $('act').addEventListener('pointerdown', e => { if (e.target.id === 'w-sc') { drag = [e.clientX - off[0], e.clientY - off[1]]; try { e.target.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } } });
  $('act').addEventListener('pointermove', e => { if (drag) { off = [cl(e.clientX - drag[0], -150, 150), cl(e.clientY - drag[1], -150, 150)]; scope(); } });
  for (const n of ['pointerup', 'pointercancel']) $('act').addEventListener(n, () => { drag = null; });
  $('fast').addEventListener('click', () => { speed = speed === 1 ? 3 : 1; $('fast').textContent = 'Speed ×' + speed; });
  $('again').addEventListener('click', () => start(S.c, kind)); $('leave').addEventListener('click', () => { hide(); hooks.leave(); });
  new ResizeObserver(() => { if (S && api.on) chart(); }).observe($('chart'));

  // ---------------------------------------------------------------- the clock
  function loop(n) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(0, (n - last) / 1000)); last = n; if (S.view !== 'run') return;
    const st = S.stage; H.step(S, dt * 3.2 * speed); acc += dt; if (S.view !== 'run') acted(); else if (S.stage !== st || shown !== S.say) draw(); else if (acc > .12) { acc = 0; side(); }
  }
  const behind = on => { for (const e of document.body.children) if (e !== root) e.inert = on; };   // keep Tab out of the game underneath
  function show() { behind(true); root.classList.add('on'); api.on = true; aim = spot = null; root.querySelector('h1').textContent = V().title; $('who').textContent = V().who(S); $('src').innerHTML = V().foot; off = [0, 0]; draw(); root.scrollTop = 0; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
  function hide() { behind(false); root.classList.remove('on'); api.on = false; cancelAnimationFrame(raf); }
  // your own strain meets either kind of patient; playing the same case again keeps the one you had
  function start(c, k) { const P = k === 'mine' ? hooks.strain(c) : { org: X[c].kinds[k][1], traits: X[c].kinds[k][2], need: X[c].kinds[k][3] }, at = H.CASES[c].sites, need = at ? at[Math.floor(Math.random() * at.length)] : k !== 'mine' ? P.need : S && S.c === c && kind === k ? S.need : c !== 'wound' && Math.random() < .5; kind = k; S = H.newCase(c, P.traits, P.org, need); show(); $('act').focus({ preventScroll: true }); }
  const api = window.RogueWard = { on: false, start, init(h) { hooks = h; }, get s() { return S; }, save: () => api.on ? { s: S, kind } : null, load(o) { if (o && o.s && o.s.v === 3) { S = o.s; kind = o.kind; show(); } } };
})();
