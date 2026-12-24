// Rogue Flora — the hospital side, on screen. Draws hospital.js: the ward, the chart, the decisions
// and the three hands-on tests. It decides nothing about the patient.
(function () {
  'use strict';
  const H = window.RogueHospital, $ = i => document.getElementById('w-' + i), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const root = document.getElementById('hosp'), SET = { mssa: [], mrsa: ['pbp2a'] };
  let S = null, kind = 'mssa', speed = 1, last = 0, acc = 0, shown = null, off = [0, 0], aim = null, drag = null, raf = 0, hooks = {};

  // ---------------------------------------------------------------- the panel that asks
  const cap = t => t[0].toUpperCase() + t.slice(1), said = () => S.say ? `<div class="said ${S.say[0]}"><b>${S.say[1]}</b>${S.say[2]}</div>` : '';
  const btn = (o, k) => `<button class="opt" id="w-${k}-${o.id}" data-${k}="${o.id}"><b>${o.t}</b><span>${o.d}</span><span class="${o.u[0]}">${o.u[1]}</span></button>`;
  function decide() {
    const T = { start: ['Ward round', 'A fever, and the wound is leaking pus', `Redness reaches 6 cm from the cut. Temperature 38.6 °C (101.5 °F), pulse 112. ${kind === 'mine' ? 'The bacteria are the strain you evolved, but nobody on this ward knows that yet. ' : ''}What do you do first?`],
      review: ['Next decision', 'What next?', !S.drained ? 'There is still pus under the stitches.' : S.stage >= 5 && !H.best(S) ? 'No drug on the lab report works, so it is down to surgery and time.' : !S.drug ? 'The pus is out, but the patient had a high fever. Many teams add an antibiotic when redness passes 5 cm or the fever passes 38.5 °C.' : 'You can change course, or give it more time.'],
      gram: ['Gram stain is back', 'Probably staph. Does it change your plan?', `${H.clue(S)} The drug report is still two days away.`],
      sepsis: ['Emergency', 'The patient is becoming septic', 'Blood pressure is dropping and they are confused. The infection is winning, but this can still be turned around.'],
      now: ['Your call', 'Change the plan', 'Time is paused.'] }[S.why];
    return `${said()}<p class="kk">${T[0]}</p><h2>${T[1]}</h2><p class="lead">${T[2]}</p><div class="opts">${H.options(S).map(o => btn(o, 'o')).join('')}</div>`;
  }
  function run() {
    const w = S.beat ? 'Nothing left to decide. They are getting their strength back.' : S.sent === null ? 'No sample has gone to the lab, so you won’t learn what this is.' : S.stage < 1 ? 'The lab is staining the pus.' : S.stage < 3 ? 'The lab is growing the bacteria. This takes days, not hours.' : S.stage < 4 ? 'The lab is testing which drugs work.' : '';
    return `${said()}<p class="kk">Time is running</p><h2>${S.beat ? 'Recovering' : S.drug ? H.nm(S.drug) + ' is going in' : S.drained ? 'The wound is open and draining' : 'Watching the patient'}</h2><p class="lead">${w}</p>${S.beat ? '' : '<div class="acts"><button class="gob" id="w-now">Do something now</button></div><p class="note">The game stops by itself when there’s a result or the patient changes.</p>'}`;
  }
  // ---- hands-on 1: find the pus
  const PX = 258, PY = 150;
  function drain() {
    return `<p class="kk">Your turn: ultrasound</p><h2>Find the pus</h2><p class="lead">Fluid looks black on ultrasound. Tap the middle of the dark pocket to open it there.</p>
  <svg class="big" id="w-us" viewBox="0 0 420 260" role="img" aria-label="Ultrasound of the thigh with a dark pocket of pus"><defs><filter id="w-sp" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".09 .5" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .8 0 0 0 0 .84 0 0 0 0 .9 1.5 0 0 0 -.5"/></filter><radialGradient id="w-pk"><stop offset=".62" stop-color="#020306"/><stop offset="1" stop-color="#020306" stop-opacity="0"/></radialGradient></defs>
  <rect width="420" height="260" fill="#10131b"/><path d="M0 22Q210 6 420 22V44Q210 30 0 44Z" fill="#c9d0dc" opacity=".75"/><path d="M0 84Q200 70 420 92V98Q200 78 0 92Z" fill="#aab3c4" opacity=".5"/><path d="M0 214Q210 196 420 220V232Q210 206 0 226Z" fill="#dfe5ee" opacity=".7"/><rect width="420" height="260" filter="url(#w-sp)" opacity=".5"/>
  <path d="M168 150C172 108 226 98 268 102C324 106 352 132 342 162C334 194 276 200 232 194C194 190 164 180 168 150Z" fill="url(#w-pk)"/><ellipse cx="114" cy="126" rx="15" ry="11" fill="#04060c" opacity=".8"/>
  ${aim?`<g stroke="#ffd27a" stroke-width="3" fill="none"><circle cx="${aim[0]}" cy="${aim[1]}" r="13"/><path d="M${aim[0]} ${aim[1]-24}v48M${aim[0]-24} ${aim[1]}h48"/></g>`:''}</svg>
  <div class="acts"><button class="gob" id="w-cut" ${aim ? '' : 'disabled'}>Open it here</button><button class="gh" id="w-surg">Let the surgeon choose</button></div>`;
  }
  // ---- hands-on 2: the Gram stain
  const PIC={clu:['Purple balls in clusters','<g fill="#5b2a91">'+[[30,20],[38,17],[35,26],[44,24],[41,32],[50,30],[28,29],[48,16]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="5"/>`).join('')+'</g>'],cha:['Purple balls in chains','<g fill="#5b2a91">'+[0,1,2,3,4,5].map(i=>`<circle cx="${16+i*9.4}" cy="${26+Math.sin(i)*6}" r="5"/>`).join('')+'</g>'],rod:['Pink rods','<g fill="#d2447c">'+[[14,14,20],[40,12,-25],[28,30,60],[54,30,10]].map(p=>`<rect x="${p[0]}" y="${p[1]}" width="19" height="7" rx="3.5" transform="rotate(${p[2]} ${p[0]+9} ${p[1]+3})"/>`).join('')+'</g>']};
  function scopeV() {
    return `<p class="kk">Your turn: Gram stain</p><h2>What do you see?</h2><p class="lead">Turn the focus until it’s sharp. Drag to look around.</p><canvas class="round" id="w-sc" width="560" height="560" role="img" aria-label="Microscope view: small purple balls in grape-like clusters among pink cells"></canvas><label for="w-foc">Focus</label><input type="range" id="w-foc" min="0" max="24" step=".5" value="${S.focus}">
  ${S.wrong ? `<div class="said mid" style="margin:8px 0 0"><b>Look again</b>${S.wrong === 'rod' ? 'Rods are longer than they are wide. These are round.' : 'A chain is a single line, like beads. These bunch together.'}</div>` : ''}<div class="pics">${Object.keys(PIC).map(k => `<button id="w-p-${k}" data-p="${k}" class="${S.wrong === k ? 'no' : ''}"><svg viewBox="0 0 80 48" aria-hidden="true">${PIC[k][1]}</svg>${PIC[k][0]}</button>`).join('')}</div>`;
  }
  function scope(){
    const c=$('sc');if(!c)return;const x=c.getContext('2d');let r=77;const R=()=>(r=(r*16807)%2147483647)/2147483647;x.fillStyle='#f6dce6';x.fillRect(0,0,560,560);x.save();x.translate(off[0]-170,off[1]-170);
    for(let i=0;i<60;i++){x.fillStyle=`rgba(226,140,172,${.1+R()*.14})`;x.beginPath();x.ellipse(R()*900,R()*900,30+R()*70,14+R()*30,R()*3,0,7);x.fill()}
    for(let i=0;i<11;i++){const X=60+R()*780,Y=60+R()*780;x.fillStyle='rgba(238,150,180,.6)';x.beginPath();x.arc(X,Y,48,0,7);x.fill();x.fillStyle='#c04a86';for(let j=0;j<3;j++){x.beginPath();x.ellipse(X-19+j*18,Y+Math.sin(j*2+i)*12,14,11,j,0,7);x.fill()}}
    for(let i=0;i<19;i++){const X=50+R()*800,Y=50+R()*800,n=4+Math.floor(R()*20),a=[[X,Y]];for(let j=1;j<n;j++){const p=a[Math.floor(R()*a.length)],g=R()*6.3;a.push([p[0]+Math.cos(g)*12.5,p[1]+Math.sin(g)*12.5])}for(const p of a){x.fillStyle='#4d2183';x.beginPath();x.arc(p[0],p[1],7,0,7);x.fill();x.fillStyle='rgba(190,150,240,.65)';x.beginPath();x.arc(p[0]-2,p[1]-2.4,2.2,0,7);x.fill()}}
    x.restore();c.style.filter=`blur(${Math.abs(S.focus-17)*.62}px)`;
  }
  // ---- hands-on 3: the culture plate
  const AT = [[118, 112, 58], [282, 112, 58], [118, 268, 60], [282, 268, 52]];
  function plate() {
    const D = H.discs(S).map((d, i) => [d[0], d[1], AT[i][0], AT[i][1], d[2] ? AT[i][2] * (d[2] < 1 ? .55 : 1) : 0, d[2]]), n = Object.keys(S.read).length, all = n === 4, vanc = H.works(S, 'vanc') > 0, L = D[S.lastD];
    return `<p class="kk">Your turn: culture plate</p><h2>Which drugs still work?</h2><p class="lead">Each paper disc holds a drug. A clear ring means it stops the bacteria. Tap all four.</p>
  <svg class="big" style="max-width:330px" viewBox="0 0 400 390" id="w-pl"><circle cx="200" cy="193" r="188" fill="#26304f"/><circle cx="200" cy="190" r="180" fill="#d9b978"/><g fill="#f0deb0" opacity=".75">${Array.from({length:150},(_,i)=>{const a=i*2.4,q=Math.sqrt(i/150)*174;return`<circle cx="${(200+Math.cos(a)*q).toFixed(0)}" cy="${(190+Math.sin(a)*q).toFixed(0)}" r="${6+i%4}"/>`}).join('')}</g>
  ${D.map((d,i)=>`<g data-d="${i}" id="w-d-${i}" tabindex="0" role="button" aria-label="${d[0]}" style="cursor:pointer"><circle cx="${d[2]}" cy="${d[3]}" r="66" fill="transparent"/>${d[4]?`<circle cx="${d[2]}" cy="${d[3]}" r="${d[4]}" fill="#8a4a35"/>`:''}<circle cx="${d[2]}" cy="${d[3]}" r="17" fill="#fff"/><text x="${d[2]}" y="${d[3]+5}" text-anchor="middle" font-size="14" font-weight="700" fill="#222" font-family="Inter">${d[0].slice(0,3)}</text>${S.read[i]?`<circle cx="${d[2]}" cy="${d[3]}" r="${d[4]||21}" fill="none" stroke="${d[4]?'#0b7a4b':'#b3123c'}" stroke-width="5"/>`:''}</g>`).join('')}</svg>
  <p class="ring">${!L ? 'Nothing read yet.' : `<b class="${L[5] === 1 ? 'y' : L[5] ? 'm' : 'n'}">${L[0]}: ${L[5] === 1 ? 'works' : L[5] ? 'only partly works' : 'doesn’t work'}.</b> ${L[5] === 1 ? 'Nothing grows near it.' : L[5] ? 'The ring is small.' : 'Bacteria grow right up to it.'} ${L[1]}`}</p>
  <div class="wells">${[.5, 1, 2, 4].map(v => `<div><i style="background:${v < 1 || !vanc ? '#d8c79a' : '#10182e'}"></i>${v}</div>`).join('')}</div><p class="wn">Vancomycin at rising strengths. ${vanc ? 'It’s clear from 1 up, so vancomycin works.' : 'It’s cloudy at every strength, so vancomycin doesn’t work.'}</p>
  <div class="acts"><button class="gob" id="w-useit" ${all ? '' : 'disabled'}>${all ? 'Use this result' : `${n} of 4 read`}</button></div>`;
  }
  function verdict() {
    const v = H.verdict(S), none = !H.best(S);
    return `<div class="said ${v.cls}"><b>${v.head}</b>${v.text.join('<br>')}${kind === 'mine' && S.traits.length > 1 ? '<br>You evolved this one.' : ''}</div><p class="kk">Lab report</p><h2>${none ? 'No drug here works' : 'Now you can choose, not guess'}</h2><p class="lead">${none ? 'The infection has to come out by hand.' : 'Pick the drug to finish the job.'}</p><div class="opts">${v.opts.map(o => btn(o, 'f')).join('')}</div>`;
  }
  function end() {
    const w = S.over === 'well', gene = Object.keys(H.GENES).filter(g => S.traits.includes(g) && (!H.GENES[g].drug || S.drug)).map(g => H.GENES[g].say), others = ['mine', 'mssa', 'mrsa'].filter(k => k !== kind && (k !== 'mine' || hooks.strain()));
    const hit = H.works(S, S.drug) > 0, t = !w ? (!S.drained ? (S.drug ? 'The pus was never properly drained, so no drug could reach the bacteria.' : 'The pus was never drained and no drug was given, so nothing slowed the bacteria.') : hit ? 'The treatment was right, but it came too late.' : 'The wound was open, but the bacteria that were left never met a treatment that works on them.') : !H.best(S) ? `It was ${H.strain(S)}, and no drug here could touch it. Opening the wound and cutting infection away did the work.` : !hit ? `It was ${H.strain(S)}. ${S.drug ? cap(H.low(S.drug)) + ' never worked on it. ' : ''}Opening the wound and cutting infection away did the work.` : `It was ${H.strain(S)}, treated with ${H.low(S.drug)}.${H.works(S, 'cefazolin') ? '' : ' The sample you sent is why you could stop guessing.'}`;
    return `<p class="kk">${w ? 'Case closed' : 'The patient died'}</p><h2>${w ? `Home after ${(S.t / 24).toFixed(1)} days of treatment` : 'The infection outran the treatment'}</h2><p class="lead">${t}</p>${gene.length ? `<div class="said mid"><b>${kind === 'mine' ? 'What your other genes did here' : 'What its other genes did'}</b>${gene.join(' ')}</div>` : ''}
  <table>${S.did.map(r => `<tr><td>${r[0].replace(', ', '<br>')}</td><td><b class="${r[3]}">${r[1]}</b>${r[4]} <span class="us">${r[2]}.</span></td></tr>`).join('')}</table>
  <div class="acts">${others.map((k, i) => `<button class="${i ? 'gh' : 'gob'}" data-k="${k}">Treat ${k === 'mine' ? 'the strain you evolved' : k === 'mrsa' ? 'MRSA' : 'ordinary staph'}</button>`).join('')}<button class="gh" data-k="${kind}">Same case again</button></div>`;
  }

  // ---------------------------------------------------------------- drawing
  function draw() {
    $('act').innerHTML = { decide, run, drain, scope: scopeV, plate, verdict, end }[S.view](); shown = S.say; if (S.view === 'scope') scope(); side();
    if (S.over === 'well') hooks.well();
  }
  function side() {
    const k = S.stage >= 5 || S.view === 'verdict', w = H.working(S);
    $('clock').textContent = H.when(S.t);
    $('know').innerHTML = [['Where is it?', S.drained ? 'Thigh wound, drained' : 'Thigh wound, full of pus', 1], ['What is it?', k ? cap(H.strain(S)) : S.stage >= 3 ? 'S. aureus' : S.stage >= 2 ? 'Probably staph' : S.sent !== null ? 'At the lab' : 'Unknown', S.stage >= 2],
      ['Which drug works?', k ? (w.length ? cap(w.map(H.low).join(', ')) : 'None of them') : S.drug ? `Guessing: ${H.low(S.drug)}` : 'Unknown', k]].map(a => `<div class="${a[2] ? 'got' : ''}"><span>${a[0]}</span><b>${a[1]}</b></div>`).join('');
    $('log').innerHTML = S.log.map(l => `<li><time>${l[0].replace(', ', ' ')}</time><span class="${l[2]}">${l[1]}</span></li>`).join(''); chart(); ward();
  }
  function chart(){
    const e=$('chart'),w=e.clientWidth||600,h=170,T=Math.max(72,S.t+8),X=t=>34+t/T*(w-46),Y=v=>h-24-(v-36.5)/4*(h-52),P=S.pts.concat([[S.t,S.temp]]);let o='';
    for(const v of[37,38,39,40])o+=`<path d="M34 ${Y(v)}H${w-10}" stroke="#27304f"/><text x="28" y="${Y(v)+4}" text-anchor="end" fill="#a3adcb" font-size="13">${v}</text>`;
    let lx=-99;for(let d=0;d*24-8<=T;d++){const x=X(Math.max(0,d*24-8));if(x-lx>54&&x<w-46&&(lx=x))o+=`<text x="${x}" y="${h-5}" fill="#a3adcb" font-size="13">Day ${4+d}</text>`}
    o+=`<path d="M${P.map(p=>X(p[0]).toFixed(1)+' '+Y(cl(p[1],36.5,40.5)).toFixed(1)).join('L')}" fill="none" stroke="#ffd27a" stroke-width="3" stroke-linejoin="round"/>`;let used=[-99,-99];
    for(const m of S.marks){const x=X(m[0]),r=x-used[0]<78?1:0;if(r===1&&x-used[1]<78)o+=`<path d="M${x} 32V${h-24}" stroke="${m[2]}" stroke-dasharray="3 4"/>`;else{used[r]=x;const L=x>w-82;o+=`<path d="M${x} ${r?30:16}V${h-24}" stroke="${m[2]}" stroke-dasharray="3 4"/><text x="${L?x-4:x+4}" y="${r?28:13}" ${L?'text-anchor="end"':''} fill="${m[2]}" font-size="13" font-weight="600">${m[1]}</text>`}}
    o+=`<circle cx="${X(S.t)}" cy="${Y(cl(S.temp,36.5,40.5))}" r="5" fill="#fff"/>`;e.innerHTML=o;
  }
  function ward(){
    const ill=cl((S.temp-37)/2.4,0,1),r=cl(S.red,0,13),pus=S.drained?0:cl(S.b*1.3,0,1),dead=S.over==='dead',hr=(8+S.t)%24,day=hr>=7&&hr<18,skin=dead?'#a9a7b4':'#e8b795';
    const face=S.over==='well'?'M222 233q7 6 14 0':S.b>.8?'M222 237q7-6 14 0':'M222 235h13',bad=S.bp<100,ln=(l,v,c)=>`<text x="0" y="0" font-size="13" fill="#a3adcb">${l}</text><text x="0" y="24" font-size="23" font-weight="700" fill="${c}" font-family="JetBrains Mono">${v}</text>`;
    $('ward').innerHTML=`<svg viewBox="0 0 760 430" role="img" aria-label="A patient in a hospital bed with an infected thigh wound"><defs><linearGradient id="w-wl" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b2b4b"/><stop offset="1" stop-color="#101830"/></linearGradient><linearGradient id="w-cn" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffd27a" stop-opacity=".42"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient><radialGradient id="w-rd"><stop offset="0" stop-color="#d81f3c"/><stop offset=".6" stop-color="#e2405a" stop-opacity=".75"/><stop offset="1" stop-color="#e2405a" stop-opacity="0"/></radialGradient><clipPath id="w-zc"><circle cx="604" cy="292" r="116"/></clipPath></defs>
    <rect width="760" height="430" fill="url(#w-wl)"/><rect y="352" width="760" height="78" fill="#0b1124"/>
    <rect x="26" y="34" width="112" height="146" rx="6" fill="${day?'#8cc4ea':'#0a1026'}"/>${day?'<circle cx="108" cy="70" r="15" fill="#fff0b8"/>':'<circle cx="102" cy="78" r="17" fill="#f3ecd2"/><circle cx="95" cy="74" r="15" fill="#0a1026"/>'}<path d="M26 152l22-20 20 14 26-28 44 34v28H26z" fill="${day?'#5b86a8':'#16213f'}"/><path d="M82 34v146M26 107h112" stroke="#31416b" stroke-width="5"/>
    <path d="M216 74L92 352H438L268 74Z" fill="url(#w-cn)" opacity="${day?.35:1}"/><path d="M242 0v48" stroke="#31416b" stroke-width="4"/><path d="M212 76l14-30h32l14 30z" fill="#e2b45e"/><ellipse cx="242" cy="76" rx="30" ry="6" fill="#fff2cf"/>
    <g><rect x="150" y="286" width="372" height="26" rx="8" fill="#3b4a74"/><path d="M168 312v52M504 312v52" stroke="#3b4a74" stroke-width="10"/><rect x="140" y="196" width="14" height="150" rx="6" fill="#53649a"/><path d="M156 288V258Q160 246 190 246H520V288Z" fill="#dfe6f5"/><path d="M160 262Q170 226 228 228Q276 230 272 262Z" fill="#fff"/><path d="M156 276H520V288H156Z" fill="#b9c5e2"/></g>
    <g><path d="M250 250Q290 216 356 222L470 240Q488 246 486 262H250Z" fill="#5f8fc4"/><path d="M250 262Q300 236 372 240L486 256V264H250Z" fill="#4775ab"/><path d="M356 222q40 -14 74 6l30 12-10 12-96-10z" fill="${skin}"/><path d="M382 219q16-5 28 1l-2 20q-14-3-26-1z" fill="${S.drained?'#fff':'#f3ead8'}"/>${pus?`<ellipse cx="395" cy="229" rx="${4+pus*6}" ry="${3+pus*3}" fill="#e0c25c"/>`:''}
    <circle cx="226" cy="222" r="27" fill="${skin}"/><path d="M200 218Q198 190 228 192Q254 194 251 216Q240 202 222 204Q206 206 200 218Z" fill="#d7dbe6"/><g fill="#e2405a" opacity="${dead?0:ill*.6}"><ellipse cx="216" cy="230" rx="6" ry="4"/><ellipse cx="243" cy="229" rx="5" ry="4"/></g><path d="${dead||S.b>.8?'M213 221h9M234 221h9':'M217 218v5M239 218v5'}" stroke="#3a2a2a" stroke-width="3" stroke-linecap="round"/><path d="${face}" stroke="#8d4a44" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M252 246Q292 250 318 262L310 274Q276 262 248 262Z" fill="${skin}"/></g>
    <g><path d="M330 92V250M312 92h36" stroke="#7f8fbd" stroke-width="4"/><path d="M316 96h20v34q-10 8-20 0z" fill="${S.drug?'#c98bff':'#5b6a94'}" opacity=".92"/>${S.drug?'<circle id="w-drip" style="animation-delay:-${(performance.now()/1000%1.6).toFixed(2)}s" cx="326" cy="140" r="3" fill="#c98bff"/>':''}<path d="M326 136Q330 210 306 264" stroke="${S.drug?'#c98bff':'#5b6a94'}" stroke-width="2.5" fill="none"/></g>
    <g transform="translate(462 22)"><rect width="276" height="118" rx="12" fill="#060a18" stroke="#3b4a74" stroke-width="4"/><g transform="translate(18 28)">${ln('Temp',S.temp.toFixed(1),S.temp>38?'#ff7088':'#7ef0b4')}</g><g transform="translate(108 28)">${ln('Pulse',Math.round(S.hr),S.hr>100?'#ff7088':'#7ef0b4')}</g><g transform="translate(182 28)">${ln('Pressure',Math.round(S.bp)+'/'+Math.round(S.bp*.6),bad?'#ff7088':'#7ef0b4').replace('font-size="23"','font-size="19"')}</g><path d="${dead?'M14 88H262':'M14 88h34l6-5 6 5h8l5-22 7 34 6-12h40l6-5 6 5h8l5-22 7 34 6-12h40l6-5 6 5h20'}" stroke="${dead?'#ff7088':'#7ef0b4'}" stroke-width="2.6" fill="none" stroke-linejoin="round"/></g>
    <path d="M414 232L500 226M410 244L520 372" stroke="#ffd27a" stroke-width="2" opacity=".7"/><circle cx="604" cy="292" r="121" fill="#ffd27a"/><g clip-path="url(#w-zc)"><rect x="484" y="172" width="240" height="240" fill="${dead?'#b9b6c0':'#eebf9d'}"/><path d="M484 360Q600 330 724 372V412H484Z" fill="#d79f7c" opacity=".6"/><ellipse cx="604" cy="292" rx="${26+r*9.5}" ry="${20+r*8.4}" fill="url(#w-rd)" opacity="${dead?.4:.95}"/>
    ${S.drained?'<path d="M534 292Q604 252 674 292Q604 332 534 292Z" fill="#7d1c2e"/><path d="M548 292Q604 266 660 292Q604 318 548 292Z" fill="#fbf6ea"/><path d="M566 288q18 8 36 0t38 2M576 298q20 6 52-1" stroke="#d8ccb4" stroke-width="3" fill="none"/>':`<path d="M532 294Q604 282 676 294" stroke="#7d1c2e" stroke-width="${5+pus*5}" fill="none" stroke-linecap="round"/><g stroke="#28324f" stroke-width="3.5" stroke-linecap="round">${[552,578,604,630,656].map(x=>`<path d="M${x-3} 272l5 38"/>`).join('')}</g><g fill="#e9cf68" stroke="#b79431" stroke-width="1.5">${pus>.2?`<path d="M588 294q${10*pus} ${40*pus} 22 0z"/><circle cx="636" cy="${300+pus*4}" r="${3+pus*6}"/><circle cx="566" cy="298" r="${2+pus*5}"/>`:''}</g>`}</g>
    <g transform="translate(604 402)"><rect x="-86" y="-14" width="172" height="27" rx="13" fill="#070a16"/><text y="5" text-anchor="middle" font-size="14.5" font-weight="600" fill="#eef2fc" font-family="Inter">Redness: ${Math.max(0,Math.round(r))} cm around</text></g></svg><div class="vit">${[['Temp',S.temp.toFixed(1),S.temp>38],['Pulse',Math.round(S.hr),S.hr>100],['Pressure',Math.round(S.bp)+'/'+Math.round(S.bp*.6),bad]].map(v=>`<div>${v[0]}<b class="${v[2]?'n':'y'}">${v[1]}</b></div>`).join('')}</div>`;
  }

  // ---------------------------------------------------------------- input
  function acted() { draw(); const a = $('act'); if (!a.contains(document.activeElement)) a.focus({ preventScroll: true }); if (a.getBoundingClientRect().top < 0) a.scrollIntoView({ block: 'start' }); }
  $('act').addEventListener('click', e => {
    const us = e.target.closest('#w-us'), b = e.target.closest('button,[data-d]');
    if (us) { const q = us.getBoundingClientRect(); aim = [(e.clientX - q.left) / q.width * 420, (e.clientY - q.top) / q.height * 260]; return draw(); }
    if (!b || b.disabled) return; const d = b.dataset;
    if (d.o) H.choose(S, d.o); else if (d.f) H.settle(S, d.f); else if (d.p) H.stain(S, d.p); else if (d.k) return start(d.k);
    else if (d.d !== undefined) { S.read[d.d] = 1; S.lastD = +d.d; draw(); if (!e.detail) $('d-' + d.d).focus({ preventScroll: true }); return; }
    else if (b.id === 'w-now') { S.say = null; S.why = 'now'; S.view = 'decide'; }
    else if (b.id === 'w-cut') H.cut(S, cl(1.12 - Math.hypot((aim[0] - PX) / 88, (aim[1] - PY) / 50) * .75, .05, 1)); else if (b.id === 'w-surg') H.cut(S, .8, 'The surgeon'); else if (b.id === 'w-useit') S.view = 'verdict';
    aim = null; acted();
  });
  $('act').addEventListener('keydown', e => { const d = e.target.closest('[data-d]'); if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); d.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  $('act').addEventListener('input', e => { if (e.target.id === 'w-foc') { S.focus = +e.target.value; scope(); } });
  $('act').addEventListener('pointerdown', e => { if (e.target.id === 'w-sc') { drag = [e.clientX - off[0], e.clientY - off[1]]; try { e.target.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } } });
  $('act').addEventListener('pointermove', e => { if (drag) { off = [cl(e.clientX - drag[0], -150, 150), cl(e.clientY - drag[1], -150, 150)]; scope(); } });
  for (const n of ['pointerup', 'pointercancel']) $('act').addEventListener(n, () => { drag = null; });
  $('fast').addEventListener('click', () => { speed = speed === 1 ? 3 : 1; $('fast').textContent = 'Speed ×' + speed; });
  $('again').addEventListener('click', () => start(kind)); $('leave').addEventListener('click', () => { hide(); hooks.leave(); });
  new ResizeObserver(() => { if (S && api.on) chart(); }).observe($('chart'));

  // ---------------------------------------------------------------- the clock
  function loop(n) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(0, (n - last) / 1000)); last = n; if (S.view !== 'run') return;
    const st = S.stage; H.step(S, dt * 3.2 * speed); acc += dt; if (S.view !== 'run') acted(); else if (S.stage !== st || shown !== S.say) draw(); else if (acc > .12) { acc = 0; side(); }
  }
  const behind = on => { for (const e of document.body.children) if (e !== root) e.inert = on; };   // keep Tab out of the game underneath
  function show() { behind(true); root.classList.add('on'); api.on = true; aim = null; off = [0, 0]; draw(); root.scrollTop = 0; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
  function hide() { behind(false); root.classList.remove('on'); api.on = false; cancelAnimationFrame(raf); }
  function start(k) { kind = k; S = H.newCase(k === 'mine' ? hooks.strain() : SET[k]); show(); $('act').focus({ preventScroll: true }); }
  const api = window.RogueWard = { on: false, start, init(h) { hooks = h; }, get s() { return S; }, save: () => api.on ? { s: S, kind } : null, load(o) { if (o && o.s && o.s.v === 1) { S = o.s; kind = o.kind; show(); } } };
})();
