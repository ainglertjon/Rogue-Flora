// Rogue Flora — game engine. Pure rules, no DOM. Loaded by index.html and testable in Node.
// Population is log10(colony-forming units). One turn = 1 day.
(function (G) {
  // micro: cell dimensions in µm, division geometry, motility — used for drawing and for the field notes.
  const ORGS = {
    saureus: {
      id: 'saureus', name: 'Staphylococcus aureus', short: 'S. aureus', gram: '+', shape: 'cluster',
      micro: { size: '0.8 µm cocci', arrange: 'Irregular clusters of 2 to 20+', planes: 'Alternating right-angle planes; daughters often fail to separate', motility: 'Non-motile; holds on with MSCRAMM adhesins', doubling: '1–3 h in a colonised nose' },
      zones: ['skin surface (open wound)', 'epidermis', 'soft tissue', 'bloodstream'],
      route: ['Skin wound', 'Abscess in soft tissue', 'Bloodstream'],
      symptoms: [['Redness around the wound'], ['Swelling, pus and pain', 'Fever'], ['Bacteraemia', 'Risk of heart-valve infection']],
      site: 'Infected skin wound', cap: 9.5, base: 1.35, trans: 2.5,
      start: ['blac'], intrinsic: ['colistin', 'aztreo'], empiric: ['cefazolin'],
      ladder: ['amox', 'cefazolin', 'vanc', 'linezolid'],
      toxin: 'Leukocidins (PVL, LukAB)',
      toxinBio: 'Staphylococcal leukocidins are two-part pore-forming toxins aimed at the receptors neutrophils use to hear the alarm and to grip opsonised bacteria. They kill the responders.',
      shed: 'Pus and skin contact',
      blurb: 'Gram-positive cocci about 0.8 µm across. Each division is at right angles to the last and the daughters never quite let go, so it piles up into lopsided grape-like bunches.'
    },
    ecoli: {
      id: 'ecoli', name: 'Escherichia coli (uropathogenic)', short: 'E. coli', gram: '-', shape: 'rod',
      micro: { size: '2.0 × 0.6 µm rods', arrange: 'Singles and pairs', planes: 'Binary fission across the midcell', motility: 'Flagella all over for run-and-tumble; type 1 fimbriae (FimH) grip the bladder lining', doubling: '20 min in broth, roughly 15 h in the wild' },
      zones: ['bladder lumen', 'bladder lining (urothelium)', 'kidney tissue', 'bloodstream'],
      route: ['Bladder', 'Kidney', 'Bloodstream'],
      symptoms: [['Burning and urgency'], ['Flank pain', 'Fever and chills'], ['Urosepsis', 'Low blood pressure']],
      site: 'Bladder and kidney', cap: 9.5, base: 1.35, trans: 2.5,
      start: [], intrinsic: ['vanc', 'linezolid', 'azithro'], empiric: ['ceftriaxone'],
      ladder: ['amox', 'ceftriaxone', 'cipro', 'gent', 'mero', 'cza', 'aztreo', 'colistin'],
      toxin: 'α-hemolysin (HlyA)',
      toxinBio: 'HlyA punches pores in host and immune cells, spilling the iron and nutrients locked inside them.',
      shed: 'Urine and the gut reservoir',
      blurb: 'Gram-negative rods about 2 × 0.6 µm: blunt-ended and comparatively stout. Fast growers whose lipopolysaccharide is what triggers the fever.'
    },
    paer: {
      id: 'paer', name: 'Pseudomonas aeruginosa', short: 'P. aeruginosa', gram: '-', shape: 'rod',
      micro: { size: '2.8 × 0.5 µm rods', arrange: 'Singles and pairs', planes: 'Binary fission across the midcell', motility: 'One polar flagellum for swimming, polar type IV pili for twitching', doubling: '2 h in cystic-fibrosis sputum' },
      zones: ['airway (breathing tube)', 'airway lining', 'lung tissue (alveoli)', 'bloodstream'],
      route: ['Airway', 'Lung tissue', 'Bloodstream'],
      symptoms: [['More secretions on suction'], ['Pneumonia on X-ray', 'Falling oxygen'], ['Bacteraemia', 'Septic shock risk']],
      site: 'Lung of a ventilated patient', cap: 9.7, base: 1.32, trans: 2.4,
      start: ['efflux'], intrinsic: ['amox', 'cefazolin', 'ceftriaxone', 'azithro', 'vanc', 'linezolid'],
      empiric: ['cipro'], ladder: ['cipro', 'gent', 'mero', 'cza', 'aztreo', 'colistin'],
      toxin: 'Exotoxin A',
      toxinBio: 'Exotoxin A shuts down host protein synthesis by modifying elongation factor 2.',
      shed: 'Respiratory secretions and equipment',
      blurb: 'A markedly slender Gram-negative rod, about 2.8 × 0.5 µm: longer and thinner than the enterics. Low outer-membrane permeability and always-on efflux pumps make it resistant from birth.'
    },
    spneumo: {
      id: 'spneumo', name: 'Streptococcus pneumoniae', short: 'S. pneumoniae', gram: '+', shape: 'diplo',
      micro: { size: '1.1 × 0.7 µm ovals', arrange: 'Lancet-shaped pairs and short chains', planes: 'One plane only, each division parallel to the last', motility: 'Non-motile; capsule and choline-binding proteins do the work', doubling: '30–40 min in broth' },
      zones: ['airway', 'airway lining', 'lung tissue (alveoli)', 'bloodstream'],
      route: ['Airway', 'Lung tissue', 'Bloodstream'],
      symptoms: [['Mild cough'], ['Productive cough, chest pain', 'High fever'], ['Bacteraemia', 'Risk of meningitis']],
      site: 'Lung (community pneumonia)', cap: 9.5, base: 1.3, trans: 2.6,
      start: ['capsule'], intrinsic: ['colistin', 'aztreo'], empiric: ['ceftriaxone', 'azithro'],
      ladder: ['amox', 'ceftriaxone', 'azithro', 'vanc', 'linezolid'],
      toxin: 'Pneumolysin',
      toxinBio: 'Pneumolysin punches holes in lung cells, and it burns up complement out in the fluid, away from the bacterium where it would have done harm.',
      shed: 'Coughing',
      blurb: 'Gram-positive ovals with pointed ends, lying flat-to-flat in lancet pairs because they only ever divide in one plane. Starts with a thick capsule.'
    }
  };

  const DRUGS = {
    amox: { name: 'Amoxicillin', cls: 'Penicillin (β-lactam)', k: 1.5, mech: 'Binds penicillin-binding proteins and blocks cell-wall cross-linking.' },
    cefazolin: { name: 'Cefazolin', cls: '1st-gen cephalosporin (β-lactam)', k: 1.5, mech: 'A β-lactam that staphylococcal penicillinase cannot destroy.' },
    ceftriaxone: { name: 'Ceftriaxone', cls: '3rd-gen cephalosporin (β-lactam)', k: 1.6, mech: 'Broader β-lactam with good Gram-negative reach.' },
    mero: { name: 'Meropenem', cls: 'Carbapenem (β-lactam)', k: 1.8, mech: 'The broadest β-lactam; survives ESBLs, but not carbapenemases.' },
    cza: { name: 'Ceftazidime–avibactam', cls: 'Cephalosporin + β-lactamase inhibitor', k: 1.7, mech: 'Avibactam plugs serine β-lactamases, KPC included. It does nothing to a zinc-based metallo-enzyme.' },
    aztreo: { name: 'Aztreonam', cls: 'Monobactam (β-lactam)', k: 1.4, mech: 'The one β-lactam metallo-β-lactamases cannot hydrolyse, though serine β-lactamases destroy it. Gram-negatives only.' },
    vanc: { name: 'Vancomycin', cls: 'Glycopeptide', k: 1.3, mech: 'Caps the D-Ala-D-Ala end of cell-wall precursors. At about 1,450 Da it is far too big to fit through a Gram-negative porin.' },
    linezolid: { name: 'Linezolid', cls: 'Oxazolidinone', k: 1.0, mech: 'Stops the 50S ribosome starting translation. Mostly bacteriostatic.' },
    azithro: { name: 'Azithromycin', cls: 'Macrolide', k: 0.9, mech: 'Plugs the 50S ribosome exit tunnel. Bacteriostatic.' },
    cipro: { name: 'Ciprofloxacin', cls: 'Fluoroquinolone', k: 1.6, mech: 'Traps DNA gyrase and topoisomerase IV on cut DNA, shattering the chromosome.' },
    gent: { name: 'Gentamicin', cls: 'Aminoglycoside', k: 1.5, mech: 'Binds the 30S ribosome and makes it misread. Needs oxygen to get in, so it underperforms in an abscess.' },
    colistin: { name: 'Colistin', cls: 'Polymyxin (last resort)', k: 1.4, mech: 'A polycation that tears up lipopolysaccharide. Kidney-toxic, so it costs the patient too.' }
  };

  // group: evade | complement | survive | resist. cost = fractional growth penalty.
  const TRAITS = [
    { id: 'capsule', group: 'evade', name: 'Polysaccharide capsule', gene: 'cps locus', dna: 4, cost: 0.04,
      eff: 'Buries C3b out of reach — until antibody arrives', bio: 'A capsule does not stop C3b forming; it buries it, holding the neutrophil receptors away from the handle. Anticapsular antibody re-decorates the outside, which is exactly what a conjugate vaccine buys you.' },
    { id: 'toxin', group: 'evade', name: 'Cytotoxin', gene: '', dna: 5, cost: 0.05,
      eff: 'Kills attacking neutrophils; more damage and shedding', bio: '' },
    { id: 'nuclease', group: 'evade', name: 'Secreted nuclease', gene: 'nuc / EndA', dna: 4, cost: 0.02,
      eff: 'Neutrophil killing −20%', bio: 'Neutrophils fling out webs of their own DNA to snare bacteria. A surface nuclease cuts the web and walks out; pneumococcal EndA is how it escapes the airway for the blood.' },
    { id: 'qs', group: 'evade', name: 'Quorum sensing', gene: 'agr / LuxR-type', dna: 4, cost: 0.02,
      eff: 'Quiet below 10⁶ cells; toxins 1.5× once crowded', bio: 'Bacteria count each other with secreted signal molecules and switch on toxins only when there are enough of them to win the fight they are about to start.' },
    { id: 'adhesin', group: 'evade', name: 'Adhesins and pili', gene: '', dna: 3, cost: 0.02,
      eff: 'Growth +10%, shedding +30%', bio: '' },

    { id: 'cinh', group: 'complement', only: 'saureus', name: 'Convertase inhibitors', gene: 'SCIN / Efb', dna: 5, cost: 0.03,
      eff: 'C3b deposition −55%', bio: 'SCIN freezes the C3 convertase on your surface so it can neither cleave more C3 nor be read as a handle. S. aureus secretes at least five such inhibitors: the richest complement-evasion kit known.' },
    { id: 'chips', group: 'complement', only: 'saureus', name: 'Chemotaxis inhibitor', gene: 'CHIPS (blocks C5aR1, FPR1)', dna: 5, cost: 0.03,
      eff: 'Neutrophil recruitment −65%', bio: 'C5a is the chemical shout that calls neutrophils out of the blood. CHIPS plugs the receptor that hears it, so the cells never get the message.' },
    { id: 'fh', group: 'complement', name: 'Factor H recruitment', gene: '', dna: 5, cost: 0.04,
      eff: 'C3b deposition −50%, membrane attack −40%', bio: 'Host cells carry factor H to switch complement off over themselves. Grab factor H — E. coli K1 does it with a sialic-acid capsule chemically identical to our own — and complement reads you as self.' },
    { id: 'oag', group: 'complement', gram: '-', name: 'Long O-antigen', gene: 'LPS O-chain (rfb)', dna: 4, cost: 0.03,
      eff: 'Membrane attack complex −85%', bio: 'A long, smooth O-antigen makes C5b-9 assemble out at the tips, far from the outer membrane, so the pore is shed instead of inserted. Rough mutants without it die in serum in minutes.' },
    { id: 'cprot', group: 'complement', only: 'paer', name: 'Complement proteases', gene: 'aprA / lasB elastase', dna: 5, cost: 0.04,
      eff: 'C3b deposition −40%, recruitment −30%', bio: 'Pseudomonas secretes proteases that chew up C1q, C3 and C5a itself, destroying the signal before it can be sent.' },

    { id: 'sidero', group: 'survive', name: 'Siderophores', gene: '', dna: 3, cost: 0.0,
      eff: 'Removes the iron-starvation penalty (growth +39%)', bio: 'Hosts lock iron inside transferrin, lactoferrin and calprotectin: nutritional immunity. Siderophores out-compete those proteins and steal it back.' },
    { id: 'biofilm', group: 'survive', name: 'Biofilm', gene: 'ica / pel / psl', dna: 6, cost: 0.12,
      eff: 'Drugs ×0.35, immune killing ×0.6, shedding ×0.5', bio: 'A slime matrix shields the cells inside and starves them into slow growth. Biofilms on catheters, heart valves and CF lungs are why some infections never fully clear.' },
    { id: 'persister', group: 'survive', name: 'Persister switching', gene: 'toxin–antitoxin (hipA)', dna: 5, cost: 0.05,
      eff: 'Every drug kills 40% less', bio: 'Persisters are not resistant, they are asleep, and a drug cannot kill what is not growing. The MIC never changes; the killing curve just grows a flat tail. Stop treatment early and the sleepers wake up.' },
    { id: 'comp', group: 'survive', name: 'Compensatory mutations', gene: 'second-site mutations', dna: 7, cost: 0,
      eff: 'Halves the growth cost of every other trait', bio: 'Second-site mutations restore fitness without giving up resistance. It is why resistance barely fades after antibiotic use stops: the cost gets paid off and the gene stays.' },

    { id: 'blac', group: 'resist', name: 'Penicillinase', gene: 'blaZ / TEM-1 (plasmid)', dna: 3, cost: 0.03,
      eff: 'Resists amoxicillin', bio: 'A serine enzyme that cuts the β-lactam ring open. About 90% of S. aureus carry blaZ, which is why plain penicillin is long gone — but it cannot touch cefazolin.' },
    { id: 'esbl', group: 'resist', gram: '-', name: 'ESBL', gene: 'blaCTX-M-15 (plasmid)', dna: 6, cost: 0.05,
      eff: 'Resists penicillins, cephalosporins and aztreonam', bio: 'Extended-spectrum β-lactamases destroy third-generation cephalosporins too. CTX-M was mobilised off a soil organism’s chromosome and went global on plasmids; carbapenems still work.' },
    { id: 'pbp2a', group: 'resist', gram: '+', name: 'Altered target PBP', gene: 'mecA → PBP2a', dna: 7, cost: 0.07,
      eff: 'Resists every β-lactam here', bio: 'A substitute penicillin-binding protein that β-lactams barely bind, carried on the SCCmec cassette. mecA is what makes MRSA; only the fifth-generation cephalosporins still reach it.' },
    { id: 'kpc', group: 'resist', gram: '-', name: 'Serine carbapenemase', gene: 'blaKPC (Tn4401)', dna: 9, cost: 0.08,
      eff: 'Resists carbapenems and aztreonam; avibactam still blocks it', bio: 'KPC defeats the last-line β-lactams, and organisms carrying it are called CRE. Because it uses a serine, avibactam plugs its active site: ceftazidime–avibactam still works.' },
    { id: 'ndm', group: 'resist', gram: '-', name: 'Metallo-β-lactamase', gene: 'blaNDM-1', dna: 10, cost: 0.09,
      eff: 'Resists every β-lactam except aztreonam; avibactam useless', bio: 'NDM cleaves with a zinc ion rather than a serine, so no current inhibitor touches it. Its one blind spot is aztreonam, which is why that drug is paired with avibactam against it.' },
    { id: 'gyrA', group: 'resist', name: 'First-step gyrase mutation', gene: '', dna: 3, cost: 0.03,
      eff: 'Ciprofloxacin only partly works', bio: 'One change in the quinolone-resistance region cuts drug binding, but a single mutation gives reduced susceptibility, not resistance. It turns up in roughly 1 cell in 10⁶ to 10⁸.' },
    { id: 'parC', group: 'resist', name: 'Second-step topoisomerase mutation', gene: '', dna: 5, cost: 0.04, needs: 'gyrA',
      eff: 'With the first step: full ciprofloxacin resistance', bio: 'Fluoroquinolones have two targets, gyrase and topoisomerase IV, so you need a hit in both. That is why high-level resistance takes two separate selective steps.' },
    { id: 'efflux', group: 'resist', name: 'Multidrug efflux pump', gene: 'AcrAB-TolC / MexAB-OprM', dna: 5, cost: 0.05,
      eff: 'Halves ciprofloxacin, gentamicin and azithromycin', bio: 'These pumps spit drugs out before they reach their targets. Only partial resistance, but it keeps cells alive long enough for target mutations to be selected.' },
    { id: 'erm', group: 'resist', name: 'Ribosome methylase', gene: 'erm(B) → 23S A2058', dna: 4, cost: 0.03,
      eff: 'Resists azithromycin', bio: 'Erm methylates adenine 2058 of the 23S rRNA, so macrolides, lincosamides and streptogramin B all lose their binding site at once.' },
    { id: 'ame', group: 'resist', name: 'Aminoglycoside-modifying enzyme', gene: 'aac(6′)-Ie-aph(2″)', dna: 4, cost: 0.03,
      eff: 'Resists gentamicin', bio: 'This bifunctional enzyme both acetylates and phosphorylates, which is what it takes to cover gentamicin. The commoner aac(6′)-Ib leaves gentamicin working.' },
    { id: 'vanA', group: 'resist', gram: '+', name: 'Cell-wall remodelling', gene: 'vanA operon (Tn1546)', dna: 9, cost: 0.10,
      eff: 'Resists vancomycin', bio: 'VanHAX rebuilds the precursor to end in D-Ala-D-Lac instead of D-Ala-D-Ala. One lost hydrogen bond costs vancomycin about a thousandfold in affinity.' },
    { id: 'cfr', group: 'resist', gram: '+', name: 'rRNA methyltransferase', gene: 'cfr → 23S A2503', dna: 8, cost: 0.06,
      eff: 'Resists linezolid', bio: 'Cfr methylates a different base from erm, at A2503, and knocks out five drug classes including the oxazolidinones. It sits on plasmids, so it travels.' },
    { id: 'mcr', group: 'resist', gram: '-', name: 'LPS modification', gene: 'mcr-1 (plasmid)', dna: 9, cost: 0.07,
      eff: 'Resists colistin', bio: 'A transferase that lowers lipid A’s negative charge so colistin no longer sticks. Found on plasmids in 2015 and on four continents within months.' }
  ];
  const TRAIT = Object.fromEntries(TRAITS.map(t => [t.id, t]));
  const ANTIGEN_COST = 4;

  const QRDR = { ecoli: ['gyrA S83L', 'parC S80I'], paer: ['gyrA T83I', 'parC S87L'], saureus: ['grlA (parC) S80F', 'gyrA S84L'], spneumo: ['parC S79F', 'gyrA S81F'] };
  const ADHESIN = { ecoli: 'type 1 fimbriae (fimH) / P pili', paer: 'type IV pili (pilA)', saureus: 'MSCRAMMs (clfA, fnbA)', spneumo: 'choline-binding proteins' };
  const SIDERO = { ecoli: 'enterobactin / aerobactin', paer: 'pyoverdine / pyochelin', saureus: 'staphyloferrin / IsdB haem uptake', spneumo: 'PiaA / PiuA' };
  const FACTORH = { ecoli: 'K1 sialic-acid capsule', paer: 'Psl exopolysaccharide', saureus: 'SdrE', spneumo: 'PspC / CbpA' };
  const NUC = { ecoli: 'secreted endonuclease', paer: 'secreted nuclease', saureus: 'nuc (thermonuclease)', spneumo: 'EndA' };
  const ADHBIO = {
    ecoli: 'FimH on type 1 fimbriae binds the sugar on bladder uroplakin, and P pili bind the kidney. Without them urine flow washes you straight out.',
    paer: 'Type IV pili also haul the cell along a surface in jerky twitching motility, and start the biofilm.',
    saureus: 'Staphylococci cannot swim at all, so sticking is the entire strategy: clumping factor and fibronectin-binding proteins grab host matrix.',
    spneumo: 'Choline-binding proteins anchor to the cell wall and latch onto airway cells, resisting the mucus escalator and the cough.'
  };

  function traitFor(org, id) {
    const t = Object.assign({}, TRAIT[id]);
    if (id === 'toxin') { t.name = org.toxin; t.gene = 'pore-forming toxin'; t.bio = org.toxinBio; }
    if (id === 'adhesin') { t.gene = ADHESIN[org.id]; t.bio = ADHBIO[org.id]; }
    if (id === 'sidero') t.gene = SIDERO[org.id];
    if (id === 'fh') t.gene = FACTORH[org.id];
    if (id === 'nuclease') t.gene = NUC[org.id];
    if (id === 'gyrA') t.gene = QRDR[org.id][0];
    if (id === 'parC') t.gene = QRDR[org.id][1];
    if (id === 'pbp2a' && org.id === 'spneumo') { t.name = 'Mosaic PBPs'; t.gene = 'mosaic pbp2x / pbp2b'; t.bio = 'Pneumococci take up DNA from the streptococci in your mouth and build patchwork penicillin-binding proteins. Resistance arrives in steps, not in one jump.'; }
    return t;
  }
  function canEvolve(org, id) {
    const t = TRAIT[id];
    if (t.only) return t.only === org.id;
    return !t.gram || t.gram === org.gram;
  }

  // 0 resistant, 0.5 intermediate, 1 susceptible
  function efficacy(s, drugId) {
    const org = ORGS[s.org], h = id => s.traits.includes(id);
    if (org.intrinsic.includes(drugId)) {
      const why = drugId === 'vanc' ? 'Intrinsic: too big for porins' : drugId === 'colistin' ? 'Intrinsic: no LPS target' : drugId === 'aztreo' ? 'Intrinsic: Gram-negatives only' : 'Intrinsic resistance';
      return { e: 0, why };
    }
    const block = {
      amox: ['blac', 'esbl', 'kpc', 'ndm', 'pbp2a'], cefazolin: ['esbl', 'kpc', 'ndm', 'pbp2a'],
      ceftriaxone: ['esbl', 'kpc', 'ndm', 'pbp2a'], mero: ['kpc', 'ndm', 'pbp2a'],
      cza: ['ndm', 'pbp2a'], aztreo: ['esbl', 'kpc'],
      vanc: ['vanA'], linezolid: ['cfr'], azithro: ['erm'], gent: ['ame'], colistin: ['mcr']
    };
    const hit = (block[drugId] || []).find(h);
    if (hit) return { e: 0, why: traitFor(org, hit).gene };
    if (drugId === 'cipro') {
      if (h('gyrA') && h('parC')) return { e: 0, why: 'gyrase + topoisomerase IV' };
      if (h('gyrA')) return { e: 0.5, why: 'first-step mutation only' };
    }
    if (['cipro', 'gent', 'azithro'].includes(drugId) && h('efflux')) return { e: 0.5, why: 'Efflux pump' };
    return { e: 1, why: '' };
  }

  function fitness(s) {
    const mult = s.traits.includes('comp') ? 0.5 : 1;
    const start = ORGS[s.org].start;
    const c = s.traits.filter(id => !start.includes(id)).reduce((a, id) => a + TRAIT[id].cost, 0) * mult;
    return Math.max(0.25, 1 - c);
  }

  function newGame(orgId, seed) {
    const org = ORGS[orgId];
    return {
      org: orgId, turn: 0, stage: 0, damage: 0, pop: 4, health: 100,
      innate: 0.12, adaptive: 0, adaptiveLock: 0, c3b: 0.5, mac: 0,
      trans: 0, dna: 8, traits: org.start.slice(), drugs: [], presented: false, cultureAt: -1,
      cultures: 0, offer: null, over: null, seed: seed || (Date.now() % 2147483647) || 1,
      log: [{ turn: 0, kind: 'immune', text: 'Complement is already running: C3b is landing on you within seconds.', bio: 'The alternative and lectin pathways need no antibody at all. C3 ticks over constantly, and any surface without host "off switches" starts collecting C3b. Each C3b seeds another convertase, so it snowballs.' },
            { turn: 0, kind: 'start', text: `${org.short} lands on the ${org.zones[0]}: about 10,000 cells.`, bio: org.blurb }]
    };
  }

  function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return (s.seed - 1) / 2147483646; }
  const has = (s, id) => s.traits.includes(id);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const day = t => String(t);
  function say(s, kind, text, bio) { s.log.unshift({ turn: s.turn, kind, text, bio: bio || '' }); }
  function locked(s, id) { const n = TRAIT[id].needs; return !!n && !has(s, n); }

  function buy(s, id) {
    const org = ORGS[s.org], t = traitFor(org, id);
    if (s.over || has(s, id) || !canEvolve(org, id) || locked(s, id) || s.dna < t.dna) return false;
    s.dna -= t.dna; s.traits.push(id);
    say(s, 'evolve', `Evolved ${t.name} (${t.gene}).`, t.bio);
    return true;
  }

  function switchAntigens(s) {
    if (s.over || s.dna < ANTIGEN_COST || s.adaptive < 0.05) return false;
    s.dna -= ANTIGEN_COST; s.adaptive = 0; s.adaptiveLock = 2;
    say(s, 'evolve', 'Switched surface antigens. The antibodies no longer recognise you, and the classical pathway goes quiet with them.', 'Phase and antigenic variation flips which surface protein is made. The adaptive response has to start over, and so does the antibody-driven arm of complement.');
    return true;
  }

  function resolveOffer(s, accept) {
    if (!s.offer) return;
    const t = traitFor(ORGS[s.org], s.offer.id);
    if (accept && !has(s, t.id)) { s.traits.push(t.id); say(s, 'hgt', `Took up ${t.gene} by ${s.offer.via}.`, t.bio); }
    s.offer = null;
  }

  function bestDrugs(s, org, n) {
    const ranked = org.ladder.map(d => ({ d, e: efficacy(s, d).e })).filter(x => x.e > 0);
    const full = ranked.filter(x => x.e === 1), part = ranked.filter(x => x.e < 1);
    return full.concat(part).slice(0, n).map(x => x.d);
  }

  // Stage 0 surface, 1 deep tissue, 2 bloodstream as well.
  const STAGE = { cap: [7.2, 0, 0.3], shed: [0.5, 1.4, 0.7], dmg: [0.3, 1, 2.2], alarm: [0.7, 1, 1.25] };
  const capOf = s => { const c = ORGS[s.org].cap; return s.stage === 0 ? STAGE.cap[0] : c + STAGE.cap[s.stage]; };
  const canInvade = s => !s.over && s.stage === 0 && s.pop >= 6;

  function invade(s) {
    if (!canInvade(s)) return false;
    const org = ORGS[s.org];
    s.stage = 1; s.pop -= 1;
    say(s, 'grow', `You breach the ${org.zones[1]} and invade: ${org.route[1].toLowerCase()}. Only about 1 in 10 cells makes it across.`, 'Crossing an epithelial barrier is a population bottleneck. Deep tissue has more nutrients and room, but it is where the immune system and the symptoms really begin.');
    return true;
  }

  // How much C3b ends up on you, whether it can be read, and how loud the C5a shout is.
  function complement(s) {
    const org = ORGS[s.org], ab = s.adaptive;
    let dep = 0.55 + 0.45 * ab;                       // alternative + lectin first, classical once antibody exists
    if (has(s, 'capsule')) dep *= 0.3 + 0.7 * ab;     // buried, until antibody re-decorates the outside
    if (has(s, 'cinh')) dep *= 0.45;
    if (has(s, 'fh')) dep *= 0.5;
    if (has(s, 'cprot')) dep *= 0.6;
    if (has(s, 'biofilm')) dep *= 0.7;
    s.c3b = clamp(dep, 0, 1);
    // the pore needs an outer membrane to sit in, so Gram-positives cannot be lysed this way
    s.mac = org.gram === '-' ? s.c3b * (has(s, 'oag') ? 0.15 : 1) * (has(s, 'fh') ? 0.6 : 1) : 0;
    let c5a = s.c3b;
    if (has(s, 'chips')) c5a *= 0.35;
    if (has(s, 'cprot')) c5a *= 0.7;
    return c5a;
  }

  function doctor(s, org) {
    if (!s.presented && s.health < 94) {
      s.presented = true; s.drugs = org.empiric.slice(); s.cultureAt = s.turn + 2;
      say(s, 'doctor', `The patient feels ill and sees a doctor. Empiric ${s.drugs.map(d => DRUGS[d].name).join(' + ')} started; a culture is sent.`, 'Empiric therapy is a best guess from the site and local resistance patterns, given before the lab has identified anything.');
      return;
    }
    if (s.presented && s.turn === s.cultureAt) {
      s.cultures++;
      const sick = s.health < 50;
      const pick = bestDrugs(s, org, sick ? 2 : 1);
      const R = org.ladder.filter(d => efficacy(s, d).e === 0).map(d => DRUGS[d].name);
      if (!pick.length) {
        s.drugs = [org.ladder[org.ladder.length - 1]];
        say(s, 'doctor', `Culture result: resistant to everything tested. The team gives ${DRUGS[s.drugs[0]].name} and hopes the immune system wins.`, 'Pan-resistant infections leave clinicians with no reliable drug. Phage therapy and new inhibitor combinations are the frontier.');
      } else {
        s.drugs = pick;
        say(s, 'doctor', `Culture result back. ${R.length ? 'Resistant to ' + R.join(', ') + '. ' : ''}Switching to ${pick.map(d => DRUGS[d].name).join(' + ')}${pick.length > 1 ? ' in the ICU' : ''}.`, 'Targeted therapy uses the antibiogram: the lab grows the isolate against each drug to find the minimum inhibitory concentration.');
      }
      s.cultureAt = s.turn + 4;
    }
  }

  // Advance one day. Returns the growth and kill breakdown for the animation.
  function step(s) {
    if (s.over) return null;
    if (s.offer) resolveOffer(s, false);
    const org = ORGS[s.org], before = { pop: s.pop, health: s.health, stage: s.stage };
    s.turn++;
    doctor(s, org);

    const c5a = complement(s);
    const cap = capOf(s);
    const crowd = clamp(1 - Math.pow(s.pop / cap, 6), 0, 1);
    const iron = has(s, 'sidero') ? 1 : 0.72;
    const growth = org.base * 1.7 * fitness(s) * iron * crowd * (has(s, 'biofilm') ? 0.8 : 1) * (has(s, 'adhesin') ? 1.1 : 1);

    // C5a is the shout that pulls neutrophils out of the vessel
    const target = clamp((0.1 + 0.085 * (s.pop - 3) + (org.gram === '-' ? 0.08 : 0)) * STAGE.alarm[s.stage] * (0.4 + 0.85 * c5a) - (has(s, 'qs') && s.pop < 6 ? 0.12 : 0), 0.04, 1);
    s.innate += (target - s.innate) * 0.7;
    const shield = has(s, 'biofilm') ? 0.6 : 1;
    // phagocytosis needs a handle, so opsonisation drives most of the killing
    const innateKill = 1.65 * s.innate * (0.25 + 1.15 * s.c3b) * (has(s, 'toxin') ? 0.55 : 1) * (has(s, 'nuclease') ? 0.8 : 1) * shield;
    const macKill = 1.05 * s.mac * shield;

    if (s.adaptiveLock > 0) s.adaptiveLock--;
    else if (s.turn >= 4) s.adaptive = Math.min(1, s.adaptive + 0.2);
    const adaptKill = 0.5 * s.adaptive * shield;

    let drugKill = 0;
    for (const d of s.drugs) drugKill += DRUGS[d].k * 1.9 * efficacy(s, d).e * (has(s, 'biofilm') ? 0.35 : 1) * (has(s, 'persister') ? 0.6 : 1);

    s.pop = Math.min(cap, s.pop + growth - innateKill - macKill - adaptKill - drugKill + (rand(s) - 0.5) * 0.3);

    // spontaneous resistance: selected from the population you already have, not caused by the drug
    if (s.drugs.includes('cipro') && efficacy(s, 'cipro').e > 0 && rand(s) < 0.14 * Math.max(0, s.pop - 5)) {
      const nxt = !has(s, 'gyrA') ? 'gyrA' : !has(s, 'parC') ? 'parC' : null;
      if (nxt) {
        s.traits.push(nxt);
        say(s, 'hgt', `A ${traitFor(org, nxt).gene} mutant was already hiding among your 10^${s.pop.toFixed(0)} cells. Ciprofloxacin killed its siblings and it took over.`, 'Antibiotics do not create resistance mutations; they select the rare ones already there. A colony of 10⁹ contains them before the first dose is given.');
      }
    }

    if (s.stage === 1 && s.pop >= cap - 0.6 && rand(s) < (has(s, 'toxin') ? 0.8 : 0.5)) {
      s.stage = 2;
      say(s, 'host', 'Your colony erodes a vessel wall and spills into the bloodstream.', 'Bacteraemia is usually a dead end for the pathogen: blood sheds almost nothing to the next host, and sepsis can kill this one. Most invasive disease is an accident of overgrowth.');
    } else if (s.stage === 2 && s.pop < 7) {
      s.stage = 1;
      say(s, 'host', 'The bloodstream is cleared; you survive in deep tissue.', '');
    }

    const crowded = s.pop >= 7;
    const dmg = Math.max(0, s.pop - 5) * 2.8 * (has(s, 'toxin') ? 1.6 : 1) * (has(s, 'qs') && crowded ? 1.5 : 1) * STAGE.dmg[s.stage];
    const sepsis = s.stage === 2 && org.gram === '-' ? 4 : 0;
    const nephro = s.drugs.includes('colistin') ? 3 : 0;
    s.health = clamp(s.health - dmg - sepsis - nephro + 6, 0, 100);
    s.damage = Math.max(s.damage * 0.9, 100 - s.health);
    if (sepsis && rand(s) < 0.5) say(s, 'host', 'Endotoxin in the blood: the patient is in septic shock.', 'Lipid A from the Gram-negative outer membrane triggers TLR4 and a cytokine storm. Killing the host this way ends your own chances with it.');

    if (s.pop > 5.5) s.trans = Math.min(100, s.trans + (s.pop - 5.5) * org.trans * (1 + (has(s, 'toxin') ? 0.5 : 0) + (has(s, 'adhesin') ? 0.3 : 0)) * (has(s, 'biofilm') ? 0.5 : 1) * 1.25 * STAGE.shed[s.stage]);

    s.dna += Math.max(3, Math.round((s.pop - 3) * 1.35));

    if (s.turn === 4) say(s, 'immune', 'Day 4: antibodies arrive, and the classical pathway switches on with them.', 'Antibody takes days because rare B-cell clones must be found and expanded. It then does two jobs at once: it opsonises you directly, and its clustered tails let C1q dock and fire complement from the top of any capsule.');
    if (org.gram === '-' && s.turn === 2 && !has(s, 'oag')) say(s, 'immune', 'Membrane attack complexes are drilling through your outer membrane.', 'C5b-9 assembles a ring that punches through a lipid bilayer. Gram-negatives have an exposed outer membrane and pop; Gram-positives keep theirs under thick peptidoglycan, so they have to be eaten instead.');
    if (before.pop < 6 && s.pop >= 6 && s.stage === 0) say(s, 'grow', 'You pass a million cells on the surface. You can now invade deeper.', '');

    if (!s.offer && s.pop > 4 && rand(s) < 0.22) {
      const pool = TRAITS.filter(t => t.group === 'resist' && !has(s, t.id) && canEvolve(org, t.id) && !locked(s, t.id));
      if (pool.length) {
        const t = pool[Math.floor(rand(s) * pool.length)];
        const via = ['conjugation from a gut commensal', 'transduction by a bacteriophage', 'transformation with free DNA'][Math.floor(rand(s) * 3)];
        s.offer = { id: t.id, via };
      }
    }

    if (s.pop <= 1) { s.pop = 0; s.over = { win: false, kind: 'cleared', title: 'Cleared', text: 'The last of your cells is gone. The immune system and the treatment won.' }; }
    else if (s.health <= 0) s.over = { win: false, kind: 'dead', title: 'Dead end', text: 'The patient died before you spread. A pathogen that kills its host too early goes extinct with it.' };
    else if (s.trans >= 100) s.over = { win: true, kind: 'spread', title: 'Transmitted', text: `Your strain reached a new host through ${org.shed.toLowerCase()} on day ${day(s.turn)}${s.stage === 0 ? ', without the patient ever feeling very ill: an asymptomatic carrier' : ''}.` };
    else if (s.turn >= 14) s.over = { win: has(s, 'biofilm'), kind: 'chronic', title: 'Chronic infection', text: has(s, 'biofilm') ? 'Two weeks in, you are entrenched in biofilm. The infection is chronic.' : 'Two weeks in, neither side has won. A stalemate.' };
    if (s.over) say(s, s.over.win ? 'win' : 'lose', s.over.title + '. ' + s.over.text, '');

    return { dPop: s.pop - before.pop, dHealth: s.health - before.health, dStage: s.stage - before.stage, growth, innateKill, macKill, adaptKill, drugKill };
  }

  function resemblance(s) {
    const o = s.org, h = id => s.traits.includes(id);
    const nR = s.traits.filter(id => TRAIT[id].group === 'resist').length;
    if (o === 'saureus') return h('vanA') ? 'VRSA, vancomycin-resistant S. aureus' : h('pbp2a') ? 'MRSA, methicillin-resistant S. aureus' : h('toxin') ? 'A PVL-positive community strain' : 'MSSA, methicillin-susceptible S. aureus';
    if (o === 'ecoli') return h('mcr') && (h('kpc') || h('ndm')) ? 'Pan-resistant E. coli' : h('ndm') ? 'NDM-producing CRE' : h('kpc') ? 'KPC-producing CRE' : h('esbl') ? 'ESBL-producing E. coli, like ST131' : 'A susceptible uropathogenic E. coli';
    if (o === 'paer') return nR >= 4 ? 'XDR P. aeruginosa' : nR >= 3 ? 'MDR P. aeruginosa' : h('biofilm') ? 'A mucoid cystic fibrosis strain' : 'A wild-type P. aeruginosa';
    return h('pbp2a') && h('erm') ? 'Multidrug-resistant pneumococcus, like serotype 19A' : h('pbp2a') ? 'Penicillin-nonsusceptible pneumococcus' : 'A classic encapsulated pneumococcus';
  }

  G.RogueFlora = { ORGS, DRUGS, TRAITS, ANTIGEN_COST, traitFor, canEvolve, locked, efficacy, fitness, newGame, step, buy, invade, canInvade, capOf, switchAntigens, resolveOffer, resemblance, day };
})(typeof window !== 'undefined' ? window : globalThis);
