// Rogue Flora — the hospital side, what each case looks like and says. Strings and pictures only:
// ward.js puts them on the page, and hospital.js decides what happens.
(function () {
  'use strict';
  const H = window.RogueHospital, cl = (v, a, b) => Math.max(a, Math.min(b, v)), cap = t => t[0].toUpperCase() + t.slice(1);
  const link = (u, t) => `<a target="_blank" rel="noopener" href="${u}">${t}</a>`, MINE = 'The bacteria are the strain you evolved, but nobody on this ward knows that yet. ';
  // the three pictures you match the Gram stain against
  const PIC={clu:['Purple balls in clusters','<g fill="#5b2a91">'+[[30,20],[38,17],[35,26],[44,24],[41,32],[50,30],[28,29],[48,16]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="5"/>`).join('')+'</g>'],cha:['Purple balls in chains','<g fill="#5b2a91">'+[0,1,2,3,4,5].map(i=>`<circle cx="${16+i*9.4}" cy="${26+Math.sin(i)*6}" r="5"/>`).join('')+'</g>'],rod:['Pink rods','<g fill="#d2447c">'+[[14,14,20],[40,12,-25],[28,30,60],[54,30,10]].map(p=>`<rect x="${p[0]}" y="${p[1]}" width="19" height="7" rx="3.5" transform="rotate(${p[2]} ${p[0]+9} ${p[1]+3})"/>`).join('')+'</g>']};
  PIC.dip = ['Purple pairs with pointed ends', '<g fill="#5b2a91">' + [[18, 16, 20], [50, 13, -30], [34, 33, 65], [62, 33, 5]].map(p => `<g transform="translate(${p[0]} ${p[1]}) rotate(${p[2]})"><path d="M-.6 -4.4C-6 -5.4 -11 -2 -12.6 0C-11 2 -6 5.4 -.6 4.4Z"/><path d="M.6 -4.4C6 -5.4 11 -2 12.6 0C11 2 6 5.4 .6 4.4Z"/></g>`).join('') + '</g>'];
  // small steady "random" numbers, so a picture does not jump between frames
  const seq = r => () => (r = (r * 16807) % 2147483647) / 2147483647;

  // a drug that worked earlier still deserves the credit if you moved off it later
  const moved = S => S.helpedFor >= 12 && S.helped !== S.drug, never = S => S.drug && !moved(S) ? `${cap(H.low(S.drug))} never worked on it. ` : '';
  const late = S => H.left(S, S.drug) < 1 ? `${cap(H.low(S.drug))} only partly ${H.isAre(S.drug) === 'are' ? 'work' : 'works'} on this strain, and it wasn’t enough.` : 'The treatment was right, but it came too late.';
  const left = S => S.drug ? `${cap(H.low(S.helped))} ${H.isAre(S.helped) === 'are' ? 'were' : 'was'} working, but you changed to ${H.low(S.drug)}, which this strain resists.` : '';

  const wound = {
    title: 'Case 1: the wound that turned red', who: () => '81, diabetic, three days after surgery', alt: 'A patient in a hospital bed with an infected thigh wound',
    kinds: { mssa: ['ordinary staph', 'saureus', [], false], mrsa: ['MRSA', 'saureus', ['pbp2a'], false] },
    foot: `The choices follow ${link('https://academic.oup.com/cid/article/59/2/e10/2895845', 'US guidance on skin and wound infections')}, a ${link('https://pmc.ncbi.nlm.nih.gov/articles/PMC3206863', 'study comparing drugs for ordinary staph')} and ${link('https://www.cdc.gov/mrsa/php/laboratories', 'CDC notes on MRSA testing')}.`,
    ask: (S, mine) => ({
      start: ['Ward round', 'A fever, and the wound is leaking pus', `Redness reaches 6 cm from the cut. Temperature 38.6 °C (101.5 °F), pulse 112. ${mine ? MINE : ''}What do you do first?`],
      review: ['Next decision', 'What next?', !S.drained ? 'There is still pus under the stitches.' : S.stage >= 5 && !H.best(S) ? 'No drug on the lab report works, so it is down to surgery and time.' : !S.drug ? 'The pus is out, but the patient had a high fever. Many teams add an antibiotic when redness passes 5 cm or the fever passes 38.5 °C.' : 'You can change course, or give it more time.'],
      gram: ['Gram stain is back', 'Probably staph. Does it change your plan?', `${H.clue(S)} The drug report is still two days away.`]
    }),
    next: ['tube', 'the tube that stayed in'], sample: 'pus', idle: S => S.drained ? 'The wound is open and draining' : 'Watching the patient', where: S => S.drained ? 'Thigh wound, drained' : 'Thigh wound, full of pus', probably: 'Probably staph', named: () => 'S. aureus',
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
    next: ['lung', 'the cough that turned into sepsis'], sample: 'urine', idle: S => S.tube === 'old' ? 'Watching the patient' : H.blocked(S) ? 'The bladder can’t empty' : S.tube === 'new' ? 'The new tube is in' : 'The tube is out',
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
  const lung = {
    title: 'Case 3: the cough that turned into sepsis', who: S => `67, smoker, ill for ${3 + Math.floor((14 + S.t) / 24)} days`, alt: 'A patient in a hospital bed, breathing fast, with an infected lung', oxygen: true,
    kinds: { plain: ['ordinary pneumococcus', 'spneumo', [], false], tough: ['resistant pneumococcus', 'spneumo', ['pbp2a', 'erm'], true] },
    foot: `The choices follow the ${link('https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026', '2026 sepsis guidelines')}, ${link('https://www.aafp.org/pubs/afp/issues/2020/0715/p121.html', 'US guidance on pneumonia')} and a ${link('https://www.ccjm.org/content/85/8/609', 'review of fluid around the lung')}.`,
    ask: (S, mine) => ({
      start: ['Emergency room', 'Coughing for three days, and now confused', `Temperature 39.4 °C (102.9 °F), pulse 128, blood pressure 98. Oxygen is 88%, and it should be above 94%. This is sepsis. The first lab answer is about 13 hours away. ${mine ? MINE : ''}What do you do first?`],
      hour: [`${cap(H.mins(S))} since sepsis was spotted`, 'What next?', S.drug ? 'The first dose is in. What else do they need?' : 'No antibiotic has gone in yet.'],
      review: ['Next decision', 'What next?', S.stage >= 5 && !H.best(S) ? 'No drug on the lab report works. Their own antibodies arrive about a week after the first symptoms.' : !S.drug ? 'They are septic, and nothing is treating the infection.' : S.sent === null ? 'The lab has no sample, so you are still guessing.' : 'You can change course, or give it more time.'],
      gram: ['Gram stain is back', 'Probably pneumococcus. Does it change your plan?', `${H.clue(S)} The drug report is still a day and a half away.`],
      shock: ['Emergency', 'Septic shock', `Blood pressure has fallen to ${Math.round(S.bp)}. ${S.sup > S.t ? 'Fluids aren’t holding it up any more.' : 'Too little blood is reaching the organs.'}`]
    }),
    sample: 'blood', brew: S => `The lab is keeping the ${S.what.toLowerCase()} warm. The bacteria have to multiply before anyone can see them.`, none: 'It comes down to intensive care and their own antibodies.',
    idle: S => S.ecmo ? 'The heart-lung machine is holding on' : S.icu ? 'Intensive care is holding on' : 'Nothing is treating the infection', where: S => !S.placed ? 'Lungs, probably' : `${S.need ? 'Left' : 'Right'} lower lung${S.drained ? ', fluid drained' : ''}`, probably: 'Probably pneumococcus', named: () => 'S. pneumoniae',
    xray(S, aim) {
      const F = H.film(S), first = !S.placed, wet = H.sealed(S), R = seq(41), W = { heart: 'That’s the heart. It’s white on every X-ray.', clear: 'That’s not where the pneumonia is. Look inside the lungs for a cloudy white patch.', low: 'Something is wrong there too, but find the cloudy patch higher up first.', none: 'That isn’t fluid. Fluid sinks to the bottom of the lung, turns it solid white and has a curved top.' };
      const lungs = 'M150 26C112 26 84 74 74 140C68 184 66 214 70 240Q118 214 164 236C170 190 168 70 150 26ZM270 26C308 26 336 74 346 140C352 184 354 214 350 240Q302 214 262 236C254 190 252 70 270 26Z';
      const rib = [0, 1, 2, 3, 4, 5, 6].map(i => { const y = 40 + i * 28, w = 42 + i * 14 - (i > 3 ? (i - 3) * 9 : 0); return `<path d="M200 ${y}C${180 - w} ${y - 22} ${158 - w} ${y + 8} ${150 - w * .9} ${y + 40}M220 ${y}C${240 + w} ${y - 22} ${262 + w} ${y + 8} ${270 + w * .9} ${y + 40}"/>`; }).join('');
      const patch = Array.from({ length: 24 }, () => { const a = R() * 6.3, q = Math.sqrt(R()); return `<circle cx="${(F.x + Math.cos(a) * q * 34).toFixed(0)}" cy="${(F.patch + Math.sin(a) * q * 26).toFixed(0)}" r="${(9 + R() * 11).toFixed(0)}"/>`; }).join('');
      return `<p class="kk">Your turn: chest X-ray</p><h2>${first ? 'Where is the pneumonia?' : 'Is there fluid around the lung?'}</h2><p class="lead">${first ? 'Air looks black. Infected lung fills with fluid and looks cloudy white. Tap the middle of the cloudy patch.' : 'Fluid sinks to the very bottom and hides the sharp corner of the lung. If you see it, tap it to put a drain there.'}</p>${S.wrong ? `<div class="said mid"><b>Look again</b>${W[S.wrong]}</div>` : ''}
  <svg class="big" id="w-us" viewBox="0 0 420 260" role="img" aria-label="Chest X-ray"><defs><filter id="w-bl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter><filter id="w-b2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter><clipPath id="w-lc"><path d="${lungs}"/></clipPath><linearGradient id="w-xb" x1="0" x2="1"><stop stop-color="#1d222a"/><stop offset=".2" stop-color="#7d848e"/><stop offset=".5" stop-color="#b9bfc7"/><stop offset=".8" stop-color="#7d848e"/><stop offset="1" stop-color="#1d222a"/></linearGradient></defs>
  <rect width="420" height="260" fill="#0a0c10"/><path d="M30 260C34 150 40 60 112 22Q210 -6 308 22C380 60 386 150 390 260Z" fill="url(#w-xb)" filter="url(#w-b2)"/><path d="${lungs}" fill="#12151b" filter="url(#w-b2)"/>
  <g clip-path="url(#w-lc)"><g stroke="#4c535e" stroke-width="2" fill="none" opacity=".7" filter="url(#w-b2)"><path d="M168 130Q130 128 104 100M168 138Q128 156 106 196M166 144Q142 176 138 214M250 130Q290 128 316 100M250 138Q292 156 314 196M252 144Q278 176 282 214"/></g><g fill="#dfe4ea" opacity=".62" filter="url(#w-bl)">${patch}</g>${wet ? `<path d="M${F.x - 74} 190Q${F.x} 224 ${F.x + 74} 190V262H${F.x - 74}Z" fill="#e4e8ed" opacity=".95" filter="url(#w-b2)"/>` : ''}</g>
  <path d="M196 74C172 96 170 150 178 196Q214 240 262 214C284 190 262 134 232 92Q220 72 196 74Z" fill="#d5dae1" filter="url(#w-b2)"/><rect x="200" y="0" width="20" height="260" fill="#e6eaef" opacity=".45"/><g stroke="#dfe4ea" stroke-width="6" fill="none" opacity=".24">${rib}</g><path d="M198 30Q140 12 84 34M222 30Q280 12 336 34" stroke="#e6eaef" stroke-width="7" fill="none" opacity=".5"/><text x="26" y="34" font-size="22" font-weight="700" fill="#e6eaef" font-family="Inter">R</text>
  ${aim ? `<g stroke="#ffd27a" stroke-width="3" fill="none"><circle cx="${aim[0]}" cy="${aim[1]}" r="13"/><path d="M${aim[0]} ${aim[1] - 24}v48M${aim[0] - 24} ${aim[1]}h48"/></g>` : ''}</svg>
  <p class="wn" style="margin-top:6px">R marks the patient’s right side. You see them face to face.</p>
  <div class="acts"><button class="gob" id="w-mark" ${aim ? '' : 'disabled'}>${first ? 'It’s here' : 'Put a drain here'}</button>${first ? '' : '<button class="gh" id="w-dry">No fluid, leave it</button>'}<button class="gh" id="w-rad">Ask the radiologist</button></div>`;
    },
    scope: { alt: 'Microscope view: purple oval pairs with pointed ends and a pale halo, among pink blood cells', pics: ['clu', 'cha', 'dip', 'rod'], wrong: { clu: 'Clusters bunch together like grapes. Count how many are stuck to each other here.', cha: 'Close. A chain is a long line of round balls. Look at how many are joined, and at the shape of their ends.', rod: 'Rods are pink and longer than they are wide. These are purple.' },
      draw(x, R) {
        for (let i = 0; i < 60; i++) { const n = R() < .2 ? 2 : 1, a = R() * 6.3; let X = 40 + R() * 820, Y = 40 + R() * 820; for (let j = 0; j < n; j++) { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = 'rgba(253,240,246,.95)'; x.beginPath(); x.ellipse(0, 0, 27, 15, 0, 0, 7); x.fill(); for (const d of [-1, 1]) { x.fillStyle = '#4d2183'; x.beginPath(); x.moveTo(d, -7.5); x.bezierCurveTo(d * 9, -9, d * 17, -4, d * 20, 0); x.bezierCurveTo(d * 17, 4, d * 9, 9, d, 7.5); x.fill(); x.fillStyle = 'rgba(190,150,240,.6)'; x.beginPath(); x.arc(d * 8, -3, 2.3, 0, 7); x.fill(); } x.restore(); X += Math.cos(a) * 44; Y += Math.sin(a) * 44; } }
      } },
    plateNote: S => H.left(S, 'linezolid') ? '' : '<p class="wn">The lab tested linezolid too. It doesn’t work on this strain.</p>',
    ending(S, w, hit) {
      if (!w) return !S.drug ? 'No antibiotic was ever given. Sepsis can kill long before the lab has an answer.' : H.sealed(S) ? `Infected fluid was trapped around the lung, where drugs barely reach.${hit || moved(S) ? '' : ' And the drug they were on doesn’t work on this strain.'}` : hit ? late(S) : moved(S) ? left(S) : !H.best(S) ? 'No drug here works on this strain, and their own antibodies didn’t arrive in time.' : `${cap(H.low(S.drug))} never worked on this strain, and the infection won before that changed.`;
      const at = S.firstAt, quick = at === null ? '' : at <= 1 ? ' The first dose went in within the hour, and that mattered as much as which drug it was.' : at > 3 ? ` The first dose took ${Math.round(at)} hours, and they got much sicker in that time.${S.icu ? ' Intensive care helped keep them alive.' : ''}` : '', drain = S.drained ? ' Draining the fluid around the lung let the drug in.' : '';
      return hit ? `It was ${H.strain(S)}, treated with ${H.low(S.drug)}.${S.first === S.drug || H.left(S, S.first) ? quick : S.did.some(r => /^Chose .* after the lab report$/.test(r[1])) ? ` Your first drug didn’t work on it, and the ${S.what.toLowerCase()} you sent is how you found out.` : ' Your first drug didn’t work on it, but the one you changed to did.'}${drain}` : `It was ${H.strain(S)}. ${moved(S) ? `${cap(H.low(S.helped))} helped before you changed it. ` : never(S)}Their own antibodies finished it, by sticking to the capsule so white cells could grip it.`;
    },
    body(S) {
      return `<path d="M340 226Q392 208 440 228L486 248V264H330Z" fill="#5f8fc4"/><path d="M330 254Q400 238 486 254V264H330Z" fill="#4775ab"/>${S.oxygen ? '<path d="M209 224Q226 218 244 224L241 246Q227 256 212 246Z" fill="#c9f0ff" opacity=".72" stroke="#eafaff" stroke-width="2"/><path d="M200 226L210 229M243 229L253 222" stroke="#eafaff" stroke-width="2"/><path d="M226 252Q214 300 172 316" stroke="#a6dff5" stroke-width="4" fill="none"/>' : ''}${S.drained ? '<path d="M322 254Q344 300 356 326" stroke="#e8d9ae" stroke-width="5" fill="none"/><rect x="338" y="324" width="40" height="38" rx="5" fill="#e6edfb" opacity=".35"/><rect x="338" y="342" width="40" height="20" rx="4" fill="#d8b95a"/>' : ''}`;
    },
    line: 'M318 240L500 226M312 252L520 372', label: S => `Oxygen: ${H.oxy(S)}%`,
    zoom(S, dead) {
      const c = cl(S.b, 0, 1), R = seq(57), sacs = [], bugs = [], n = Math.round(c * 15);
      // air sacs: they fill with fluid as the infection grows, and empty as it clears
      const at = [[534, 214], [588, 204], [644, 212], [694, 246], [516, 268], [570, 260], [626, 266], [680, 306], [526, 324], [582, 318], [636, 326], [690, 364], [548, 376], [604, 380], [656, 384]];
      at.forEach((p, i) => { const full = i < n, r = 27 + R() * 4; sacs.push(`<circle cx="${p[0]}" cy="${p[1]}" r="${r.toFixed(0)}" fill="${full ? '#e8c9a0' : dead ? '#6d6573' : '#3a1c33'}" stroke="${dead ? '#94899b' : '#ef9aa8'}" stroke-width="6"/>`); for (let j = 0; j < 7; j++) { const a = R() * 6.3, q = Math.sqrt(R()) * (r - 10), d = R() * 180; if (full) bugs.push(`<g transform="translate(${(p[0] + Math.cos(a) * q).toFixed(1)} ${(p[1] + Math.sin(a) * q).toFixed(1)}) rotate(${d.toFixed(0)})"><ellipse rx="9.5" ry="5.6" fill="#fff" opacity=".45"/><ellipse cx="-3.2" rx="3.6" ry="2.9"/><ellipse cx="3.2" rx="3.6" ry="2.9"/></g>`); } });
      return `<rect x="484" y="172" width="240" height="240" fill="${dead ? '#5d5563' : '#b5566c'}"/><path d="M484 240Q560 226 604 292T724 330" stroke="${dead ? '#7d7282' : '#d8465c'}" stroke-width="7" fill="none" opacity=".6"/>${sacs.join('')}<g fill="#8a4fe0">${bugs.join('')}</g>`;
    }
  };
  window.RogueScenes = { wound, tube, lung, PIC, cap, seq };
})();
