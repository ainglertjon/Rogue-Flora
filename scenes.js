// Rogue Flora — the hospital side, what each case looks like and says. Strings and pictures only:
// ward.js puts them on the page, and hospital.js decides what happens.
(function () {
  'use strict';
  const H = window.RogueHospital, cl = (v, a, b) => Math.max(a, Math.min(b, v)), cap = t => t[0].toUpperCase() + t.slice(1);
  const link = (u, t) => `<a target="_blank" rel="noopener" href="${u}">${t}</a>`, MINE = 'The bacteria are the strain you evolved, but nobody on this ward knows that yet. ';
  // the three pictures you match the Gram stain against
  const PIC={clu:['Purple balls in clusters','<g fill="#5b2a91">'+[[30,20],[38,17],[35,26],[44,24],[41,32],[50,30],[28,29],[48,16]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="5"/>`).join('')+'</g>'],cha:['Purple balls in chains','<g fill="#5b2a91">'+[0,1,2,3,4,5].map(i=>`<circle cx="${16+i*9.4}" cy="${26+Math.sin(i)*6}" r="5"/>`).join('')+'</g>'],rod:['Pink rods','<g fill="#d2447c">'+[[14,14,20],[40,12,-25],[28,30,60],[54,30,10]].map(p=>`<rect x="${p[0]}" y="${p[1]}" width="19" height="7" rx="3.5" transform="rotate(${p[2]} ${p[0]+9} ${p[1]+3})"/>`).join('')+'</g>']};
  // small steady "random" numbers, so a picture does not jump between frames
  const seq = r => () => (r = (r * 16807) % 2147483647) / 2147483647;

  // a drug that worked earlier still deserves the credit if you moved off it later
  const moved = S => S.helpedFor >= 12 && S.helped !== S.drug, never = S => S.drug && !moved(S) ? `${cap(H.low(S.drug))} never worked on it. ` : '';
  const late = S => H.left(S, S.drug) < 1 ? `${cap(H.low(S.drug))} only partly works on this strain, and it wasn’t enough.` : 'The treatment was right, but it came too late.';
  const left = S => S.drug ? `${cap(H.low(S.helped))} was working, but you changed to ${H.low(S.drug)}, which this strain resists.` : '';

  const wound = {
    title: 'Case 1: the wound that turned red', who: () => '81, diabetic, three days after surgery', alt: 'A patient in a hospital bed with an infected thigh wound',
    kinds: { mssa: ['ordinary staph', 'saureus', [], false], mrsa: ['MRSA', 'saureus', ['pbp2a'], false] },
    foot: `The choices follow ${link('https://academic.oup.com/cid/article/59/2/e10/2895845', 'US guidance on skin and wound infections')}, a ${link('https://pmc.ncbi.nlm.nih.gov/articles/PMC3206863', 'study comparing drugs for ordinary staph')} and ${link('https://www.cdc.gov/mrsa/php/laboratories', 'CDC notes on MRSA testing')}.`,
    ask: (S, mine) => ({
      start: ['Ward round', 'A fever, and the wound is leaking pus', `Redness reaches 6 cm from the cut. Temperature 38.6 °C (101.5 °F), pulse 112. ${mine ? MINE : ''}What do you do first?`],
      review: ['Next decision', 'What next?', !S.drained ? 'There is still pus under the stitches.' : S.stage >= 5 && !H.best(S) ? 'No drug on the lab report works, so it is down to surgery and time.' : !S.drug ? 'The pus is out, but the patient had a high fever. Many teams add an antibiotic when redness passes 5 cm or the fever passes 38.5 °C.' : 'You can change course, or give it more time.'],
      gram: ['Gram stain is back', 'Probably staph. Does it change your plan?', `${H.clue(S)} The drug report is still two days away.`]
    }),
    sample: 'pus', idle: S => S.drained ? 'The wound is open and draining' : 'Watching the patient', where: S => S.drained ? 'Thigh wound, drained' : 'Thigh wound, full of pus', probably: 'Probably staph', named: () => 'S. aureus',
    drain(S, aim) {
    return `<p class="kk">Your turn: ultrasound</p><h2>Find the pus</h2><p class="lead">Fluid looks black on ultrasound. Tap the middle of the dark pocket to open it there.</p>
  <svg class="big" id="w-us" viewBox="0 0 420 260" role="img" aria-label="Ultrasound of the thigh with a dark pocket of pus"><defs><filter id="w-sp" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".09 .5" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .8 0 0 0 0 .84 0 0 0 0 .9 1.5 0 0 0 -.5"/></filter><radialGradient id="w-pk"><stop offset=".62" stop-color="#020306"/><stop offset="1" stop-color="#020306" stop-opacity="0"/></radialGradient></defs>
  <rect width="420" height="260" fill="#10131b"/><path d="M0 22Q210 6 420 22V44Q210 30 0 44Z" fill="#c9d0dc" opacity=".75"/><path d="M0 84Q200 70 420 92V98Q200 78 0 92Z" fill="#aab3c4" opacity=".5"/><path d="M0 214Q210 196 420 220V232Q210 206 0 226Z" fill="#dfe5ee" opacity=".7"/><rect width="420" height="260" filter="url(#w-sp)" opacity=".5"/>
  <path d="M168 150C172 108 226 98 268 102C324 106 352 132 342 162C334 194 276 200 232 194C194 190 164 180 168 150Z" fill="url(#w-pk)"/><ellipse cx="114" cy="126" rx="15" ry="11" fill="#04060c" opacity=".8"/>
  ${aim?`<g stroke="#ffd27a" stroke-width="3" fill="none"><circle cx="${aim[0]}" cy="${aim[1]}" r="13"/><path d="M${aim[0]} ${aim[1]-24}v48M${aim[0]-24} ${aim[1]}h48"/></g>`:''}</svg>
  <div class="acts"><button class="gob" id="w-cut" ${aim ? '' : 'disabled'}>Open it here</button><button class="gh" id="w-surg">Let the surgeon choose</button></div>`;
  },
    scope: { alt: 'Microscope view: small purple balls in grape-like clusters among pink cells', wrong: { rod: 'Rods are longer than they are wide. These are round.', cha: 'A chain is a single line, like beads. These bunch together.' },
      draw(x, R) {
        for(let i=0;i<19;i++){const X=50+R()*800,Y=50+R()*800,n=4+Math.floor(R()*20),a=[[X,Y]];for(let j=1;j<n;j++){const p=a[Math.floor(R()*a.length)],g=R()*6.3;a.push([p[0]+Math.cos(g)*12.5,p[1]+Math.sin(g)*12.5])}for(const p of a){x.fillStyle='#4d2183';x.beginPath();x.arc(p[0],p[1],7,0,7);x.fill();x.fillStyle='rgba(190,150,240,.65)';x.beginPath();x.arc(p[0]-2,p[1]-2.4,2.2,0,7);x.fill()}}
      } },
    plateNote(S) { const vanc = H.works(S, 'vanc') > 0; return `<div class="wells">${[.5, 1, 2, 4].map(v => `<div><i style="background:${v < 1 || !vanc ? '#d8c79a' : '#10182e'}"></i>${v}</div>`).join('')}</div><p class="wn">Vancomycin at rising strengths. ${vanc ? 'It’s clear from 1 up, so vancomycin works.' : 'It’s cloudy at every strength, so vancomycin doesn’t work.'}</p>`; },
    ending(S, w, hit) {
      if (!w) return !S.drained ? (S.drug ? 'The pus was never properly drained, so no drug could reach the bacteria.' : 'The pus was never drained and no drug was given, so nothing slowed the bacteria.') : hit ? late(S) : moved(S) ? left(S) : 'The wound was open, but the bacteria that were left never met a treatment that works on them.';
      const cutAway = 'Opening the wound and cutting infection away did the work.';
      return !H.best(S) ? `It was ${H.strain(S)}, and no drug here could touch it. ${cutAway}` : !hit ? `It was ${H.strain(S)}. ${moved(S) ? `${cap(H.low(S.helped))} helped before you changed it. ` : never(S)}${cutAway}` : `It was ${H.strain(S)}, treated with ${H.low(S.drug)}.${H.works(S, 'cefazolin') ? '' : ' The sample you sent is why you could stop guessing.'}`;
    },
    body(S) { const pus = S.drained ? 0 : cl(S.b * 1.3, 0, 1); return `<path d="M382 219q16-5 28 1l-2 20q-14-3-26-1z" fill="${S.drained?'#fff':'#f3ead8'}"/>${pus?`<ellipse cx="395" cy="229" rx="${4+pus*6}" ry="${3+pus*3}" fill="#e0c25c"/>`:''}`; },
    line: 'M414 232L500 226M410 244L520 372', label: S => `Redness: ${Math.max(0, Math.round(S.red))} cm around`,
    zoom(S, dead) { const r = cl(S.red, 0, 13), pus = S.drained ? 0 : cl(S.b * 1.3, 0, 1); return `<rect x="484" y="172" width="240" height="240" fill="${dead?'#b9b6c0':'#eebf9d'}"/><path d="M484 360Q600 330 724 372V412H484Z" fill="#d79f7c" opacity=".6"/><ellipse cx="604" cy="292" rx="${26+r*9.5}" ry="${20+r*8.4}" fill="url(#w-rd)" opacity="${dead?.4:.95}"/>
    ${S.drained?'<path d="M534 292Q604 252 674 292Q604 332 534 292Z" fill="#7d1c2e"/><path d="M548 292Q604 266 660 292Q604 318 548 292Z" fill="#fbf6ea"/><path d="M566 288q18 8 36 0t38 2M576 298q20 6 52-1" stroke="#d8ccb4" stroke-width="3" fill="none"/>':`<path d="M532 294Q604 282 676 294" stroke="#7d1c2e" stroke-width="${5+pus*5}" fill="none" stroke-linecap="round"/><g stroke="#28324f" stroke-width="3.5" stroke-linecap="round">${[552,578,604,630,656].map(x=>`<path d="M${x-3} 272l5 38"/>`).join('')}</g><g fill="#e9cf68" stroke="#b79431" stroke-width="1.5">${pus>.2?`<path d="M588 294q${10*pus} ${40*pus} 22 0z"/><circle cx="636" cy="${300+pus*4}" r="${3+pus*6}"/><circle cx="566" cy="298" r="${2+pus*5}"/>`:''}</g>`}`; }
  };

  const days = S => 18 + Math.floor((8 + S.t) / 24), SPOT = {
    bag: () => ['The bag', 'Easy to reach. Urine has been sitting here for hours.'],
    old: S => ['The old tube’s port', `Through the tube that has been in for ${days(S)} days.`],
    new: S => S.next === 'out' ? ['A clean cup', 'The first urine they pass once the tube is out.'] : S.next ? ['The new tube', 'The first urine through a clean tube.'] : ['The new tube’s port', 'Straight from the bladder, through a clean tube.']
  };
  const tube = {
    title: 'Case 2: the tube that stayed in', who: S => `74, urinary tube in since day 1${S.need ? ', swollen prostate' : ''}`, alt: 'A patient in a hospital bed with a urinary tube running to a bag',
    kinds: { ecoli: ['ordinary E. coli', 'ecoli', [], false], esbl: ['ESBL-making E. coli', 'ecoli', ['esbl', 'gyrA', 'parC'], true] },
    foot: `The choices follow US guidance on ${link('https://academic.oup.com/cid/article-lookup/doi/10.1086/650482', 'urinary tube infections')} and ${link('https://www.aafp.org/afp/2024/0800/practice-guidelines-resistant-bacterial-infections', 'resistant bacteria')}, and ${link('https://www.cdc.gov/infection-control/hcp/cauti/summary-of-recommendations.html', 'CDC advice on urinary tubes')}.`,
    ask: (S, mine) => ({
      start: ['Ward round', 'A fever, and the urine has turned cloudy', `They are confused this morning. Temperature 38.6 °C (101.5 °F), pulse 112. The urinary tube (catheter) has been in for 18 days. ${S.need ? 'A swollen prostate blocks their bladder, so they can’t pass urine without one.' : 'It went in for an operation, and they have been walking to the bathroom again since last week.'} ${mine ? MINE : ''}What do you do first?`],
      review: ['Next decision', 'What next?', H.blocked(S) ? 'Their bladder still can’t empty.' : S.tube === 'old' ? `The tube has been in for ${days(S)} days, and slime coats the inside.` : S.sent === null ? 'The lab has no usable sample, so you are still guessing.' : !S.drug ? 'The tube is dealt with, but bacteria are still in the bladder and kidneys. With a fever, teams usually add an antibiotic.' : 'You can change course, or give it more time.'],
      gram: ['Gram stain is back', 'Rods, but which kind? Does it change your plan?', `${H.clue(S)} The drug report is still two days away.`],
      blocked: ['Emergency', 'Their bladder can’t empty', 'They are in pain and haven’t passed urine for 8 hours. Trapped urine lets the bacteria multiply.']
    }),
    sample: 'urine', idle: S => S.tube === 'old' ? 'Watching the patient' : H.blocked(S) ? 'The bladder can’t empty' : S.tube === 'new' ? 'The new tube is in' : 'The tube is out',
    where: S => H.blocked(S) ? 'Bladder, blocked' : S.tube === 'old' ? 'Bladder, and the tube in it' : S.tube === 'new' ? 'Bladder, new tube in' : 'Bladder, tube out', probably: 'Gram-negative rods', named: H.rod,
    urine(S, spot) {
      const L = H.spots(S), on = k => spot === k ? '#ffd27a' : '#7f8fbd', port = L.includes('old') ? 'old' : L.includes('new') && !S.next ? 'new' : null, pack = S.next, slime = S.tube === 'old';
      const g = (k, at, body, tx, ty, name, anchor) => `<g data-s="${k}" id="w-s-${k}" tabindex="0" role="button" aria-label="${SPOT[k](S)[0]}" aria-pressed="${spot === k}" style="cursor:pointer"><rect class="hit" x="${at[0]}" y="${at[1]}" width="${at[2]}" height="${at[3]}" rx="12" fill="${spot === k ? 'rgba(255,210,122,.16)' : 'rgba(255,255,255,.03)'}" stroke="${on(k)}" stroke-width="${spot === k ? 3.5 : 2}" ${spot === k ? '' : 'stroke-dasharray="5 5"'}/>${body}<text x="${tx}" y="${ty}" text-anchor="${anchor || 'middle'}" font-size="17" font-weight="600" fill="${spot === k ? '#ffd27a' : '#eef2fc'}">${name}</text></g>`;
      return `<p class="kk">Your turn: the sample</p><h2>Where do you take the urine from?</h2><p class="lead">The lab grows whatever is in it, so it has to match what’s in the bladder. Tap a place.</p>
  <svg class="big" id="w-ur" viewBox="0 0 420 300" role="group" aria-label="The bladder, the tube and the bag"><rect width="420" height="300" rx="14" fill="#10172e"/>
  <ellipse cx="78" cy="76" rx="58" ry="48" fill="#a8505f"/><ellipse cx="78" cy="76" rx="45" ry="36" fill="#dcb24e"/><text x="78" y="82" text-anchor="middle" font-size="17" font-weight="600" fill="#2a1a05">Bladder</text>
  <path d="M130 84H300Q340 84 340 120V150" stroke="#e8d9ae" stroke-width="15" fill="none"/><path d="M130 84H300Q340 84 340 120V150" stroke="#cf9f3d" stroke-width="6" fill="none"/>${slime ? `<g fill="#86b85c">${Array.from({ length: 22 }, (_, i) => `<circle cx="${136 + i * 7.6}" cy="${84 + (i % 2 ? 4.5 : -4.5)}" r="${2.6 + i % 3}"/>`).join('')}</g>` : ''}
  ${port ? g(port, [156, 24, 124, 82], '<rect x="207" y="62" width="22" height="17" rx="4" fill="#6bb8ff"/><circle cx="218" cy="60" r="8" fill="#b9dcff"/>', 218, 46, S.tube === 'old' ? 'Old tube' : 'New tube') : ''}
  ${g('bag', [282, 146, 122, 142], '<path d="M306 160H376V244Q376 256 364 256H318Q306 256 306 244Z" fill="#e6edfb" opacity=".25"/><path d="M306 190Q341 183 376 190V244Q376 256 364 256H318Q306 256 306 244Z" fill="#c4922f"/><g fill="#f4e7c0" opacity=".7"><circle cx="322" cy="212" r="4"/><circle cx="352" cy="222" r="5"/><circle cx="336" cy="238" r="4"/><circle cx="362" cy="204" r="3"/></g>', 343, 278, 'Bag')}
  ${pack === 'swap' ? g('new', [16, 146, 226, 142], '<rect x="36" y="166" width="186" height="76" rx="9" fill="#dfe8f8"/><path d="M52 218C84 172 112 236 140 200S192 184 206 212" stroke="#d6bb77" stroke-width="8" fill="none" stroke-linecap="round"/>', 129, 272, 'New tube, once it’s in') : pack === 'out' ? g('new', [16, 146, 226, 142], '<path d="M96 170H162L154 242H104Z" fill="#dfe8f8"/><path d="M100 200H158L154 242H104Z" fill="#e8c24f"/><rect x="90" y="162" width="78" height="11" rx="4" fill="#6bb8ff"/>', 129, 272, 'Clean cup, tube out first') : ''}</svg>
  <p class="ring">${spot ? `<b>${SPOT[spot](S)[0]}.</b> ${SPOT[spot](S)[1]}` : 'Nothing picked yet.'}</p>
  <div class="acts"><button class="gob" id="w-take" ${spot ? '' : 'disabled'}>Take it here</button><button class="gh" id="w-nurse">Let the nurse choose</button></div>`;
    },
    scope: { alt: 'Microscope view: small pink rods scattered among larger pink cells', wrong: { clu: 'Those are round and purple. These are pink, and longer than they are wide.', cha: 'Those are round and purple. These are pink, and longer than they are wide.' },
      draw(x, R, S) {   // Pseudomonas is the longer, thinner one
        const l = S.org === 'paer' ? 25 : 19, t = S.org === 'paer' ? 6 : 9;
        for (let i = 0; i < 150; i++) { const n = R() < .3 ? 2 : 1, a = R() * 3.14; let X = 40 + R() * 820, Y = 40 + R() * 820; for (let j = 0; j < n; j++) { x.lineCap = 'round'; x.lineWidth = t; x.strokeStyle = '#c42f70'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * (l - t), Y + Math.sin(a) * (l - t)); x.stroke(); x.lineWidth = t * .3; x.strokeStyle = 'rgba(255,190,215,.75)'; x.beginPath(); x.moveTo(X, Y - 1.5); x.lineTo(X + Math.cos(a) * (l - t), Y + Math.sin(a) * (l - t) - 1.5); x.stroke(); X += Math.cos(a) * (l + 2); Y += Math.sin(a) * (l + 2); } }
      } },
    plateNote(S) {
      if (H.left(S, 'mero')) return '';
      const row = d => { const e = H.left(S, d); return `<tr><td>${H.nm(d)}</td><td><b class="${e === 1 ? 'y' : e ? 'm' : 'n'}">${e === 1 ? 'Works' : e ? 'Partly works' : 'Doesn’t work'}</b></td></tr>`; };
      return `<p class="wn" style="margin-top:12px">Meropenem failed, so the lab tested the last-line drugs too.</p><table class="last">${['cza', 'pair', 'colistin'].map(row).join('')}</table>`;
    },
    ending(S, w, hit) {
      if (!w) return S.tube === 'old' ? 'The old tube stayed in, and the slime on it kept feeding the infection.' + (S.drug ? ' Drugs can’t get through that slime.' : ' No drug was given either.') : H.blocked(S) ? 'Their bladder couldn’t empty, so bacteria kept multiplying in the trapped urine.' : !S.drug ? 'The tube was dealt with, but no drug was given for the bacteria already in the kidneys.' : hit ? late(S) : moved(S) ? left(S) : 'The tube was dealt with, but the bacteria that were left never met a drug that works on them.';
      const t = S.tube === 'out' ? 'The tube came out' : 'The new tube went in';
      return hit ? `It was ${H.strain(S)}. ${t} and ${H.low(S.drug)} did the rest. The full course is about a week, or longer when the fever is slow to go.` : `It was ${H.strain(S)}. ${moved(S) ? `${cap(H.low(S.helped))} helped before you changed it. ` : never(S)}Once the old tube was gone, their own immune system slowly finished the job.`;
    },
    body(S) {
      const c = cl(S.b, 0, 1); return S.tube === 'out' ? '' : `<path d="M398 256Q424 262 426 292V318" stroke="#e8d9ae" stroke-width="5" fill="none"/><path d="M404 318H450V354Q450 362 442 362H412Q404 362 404 354Z" fill="#e6edfb" opacity=".3"/><path d="M404 332H450V354Q450 362 442 362H412Q404 362 404 354Z" fill="rgb(${220 - c * 40},${178 - c * 50},${78 - c * 20})"/>`;
    },
    line: 'M404 246L494 236M402 258L520 374', label: S => H.blocked(S) ? 'Blocked and full' : S.tube === 'old' ? `Tube: ${days(S)} days in` : S.tube === 'new' ? (S.slime > .4 ? 'New tube, slime is back' : 'New tube') : 'Tube out',
    zoom(S, dead) {
      const full = H.blocked(S), c = cl(S.b, 0, 1), R = seq(91), rx = full ? 92 : 74, ry = full ? 82 : 62, cy = 278, n = Math.round(c * 46), long = S.org === 'paer', rods = [], blobs = [];
      for (let i = 0; i < 46; i++) { const a = R() * 6.3, q = Math.sqrt(R()) * .84, d = R() * 180; if (i < n) rods.push(`<rect x="${(604 + Math.cos(a) * q * rx - 6).toFixed(1)}" y="${(cy + Math.sin(a) * q * ry - 2).toFixed(1)}" width="${long ? 15 : 12}" height="${long ? 3.4 : 5}" rx="2.5" transform="rotate(${d.toFixed(0)} ${(604 + Math.cos(a) * q * rx).toFixed(1)} ${(cy + Math.sin(a) * q * ry).toFixed(1)})"/>`); }
      if (S.tube !== 'out') for (let i = 0; i < 54; i++) { const y = 268 + R() * 144, sd = R() < .5 ? -1 : 1, z = 3 + R() * 5.5; if (i < S.slime * 54) blobs.push(`<circle cx="${(604 + sd * (8 + R() * 4)).toFixed(1)}" cy="${y.toFixed(1)}" r="${z.toFixed(1)}"/>`); }
      return `<rect x="484" y="172" width="240" height="240" fill="${dead ? '#5d5563' : '#7c3547'}"/><path d="M484 214Q540 196 604 200T724 210M484 380Q540 362 604 372T724 378" stroke="#93475a" stroke-width="9" fill="none" opacity=".7"/><ellipse cx="604" cy="${cy}" rx="${rx + 15}" ry="${ry + 14}" fill="${dead ? '#8d8391' : '#c56a78'}"/><ellipse cx="604" cy="${cy}" rx="${rx}" ry="${ry}" fill="#e3b548"/><ellipse cx="604" cy="${cy}" rx="${rx}" ry="${ry}" fill="#8d7a3e" opacity="${(c * .62).toFixed(2)}"/>
      ${S.tube === 'out' ? '' : `<rect x="593" y="258" width="22" height="160" rx="10" fill="#f0e4c0"/><rect x="600" y="268" width="8" height="150" rx="4" fill="#c9983a"/><ellipse cx="604" cy="316" rx="25" ry="14" fill="#dfeaff" opacity=".6" stroke="#f4f8ff" stroke-width="2"/><g fill="#86b85c" stroke="#5f8d3b" stroke-width="1">${blobs.join('')}</g>`}<g fill="#ff8fb8" stroke="#8a2a55" stroke-width=".8">${rods.join('')}</g>`;
    }
  };
  window.RogueScenes = { wound, tube, PIC, cap, seq };
})();
