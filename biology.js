// Rogue Flora — the biology. Organisms, drugs, genes and what each one defeats. No rules, no DOM.
(function (G) {
  // micro: cell dimensions in µm, division geometry, motility — used for drawing and for the field notes.
  const ORGS = {
    saureus: {
      id: 'saureus', name: 'Staphylococcus aureus', short: 'S. aureus', gram: '+', shape: 'cluster',
      micro: { size: '0.8 µm cocci', arrange: 'Irregular clusters of 2 to 20+', planes: 'Alternating right-angle planes; daughters often fail to separate', motility: 'Non-motile; holds on with MSCRAMM adhesins', doubling: '1–3 h in a colonised nose' },
      home: 'Nose and skin of healthy people',
      cap: 9.5, base: 1.35, trans: 2.5, swim: 0,
      start: ['blac'], intrinsic: ['colistin', 'aztreo'],
      ladder: ['amox', 'cefazolin', 'vanc', 'linezolid'],
      toxin: 'Leukocidins (PVL, LukAB)',
      toxinBio: 'Staphylococcal leukocidins are two-part pore-forming toxins aimed at the receptors neutrophils use to hear the alarm and to grip opsonised bacteria. They kill the responders.',
      blurb: 'Gram-positive cocci about 0.8 µm across. Each division is at right angles to the last and the daughters never quite let go, so it piles up into lopsided grape-like bunches.',
      style: 'Hits hard and damages tissue fast. Cannot swim: it spreads by growing.'
    },
    sepi: {
      id: 'sepi', name: 'Staphylococcus epidermidis', short: 'S. epidermidis', gram: '+', shape: 'cluster',
      micro: { size: '0.9 µm cocci', arrange: 'Clusters, usually smaller than S. aureus', planes: 'Alternating right-angle planes', motility: 'Non-motile; colonises by sticking and building matrix', doubling: '1–2 h on a plastic surface' },
      home: 'The most abundant bacterium on human skin',
      cap: 9.0, base: 1.1, trans: 2.7, swim: 0,
      start: ['biofilm'], intrinsic: ['colistin', 'aztreo'],
      ladder: ['amox', 'cefazolin', 'vanc', 'linezolid'],
      toxin: 'Phenol-soluble modulins (PSMs)',
      toxinBio: 'PSMs are small amphipathic peptides that lyse neutrophils and also help shape the biofilm. S. epidermidis makes far less of them than S. aureus, which is most of why it is the milder organism.',
      blurb: 'Coagulase-negative staphylococci, near-identical under the microscope to S. aureus and almost harmless on intact skin. Its whole strategy is the matrix it builds.',
      style: 'Starts in biofilm: slow, quiet and very hard to kill. Damages the patient slowly, so you have time.'
    },
    ecoli: {
      id: 'ecoli', name: 'Escherichia coli (uropathogenic)', short: 'E. coli', gram: '-', shape: 'rod',
      micro: { size: '2.0 × 0.6 µm rods', arrange: 'Singles and pairs', planes: 'Binary fission across the midcell', motility: 'Flagella all over for run-and-tumble; type 1 fimbriae (FimH) grip the bladder lining', doubling: '20 min in broth, roughly 15 h in the wild' },
      home: 'The large intestine of every human',
      cap: 9.5, base: 1.6, trans: 3.1, swim: 1,
      start: [], intrinsic: ['vanc', 'linezolid', 'azithro'],
      ladder: ['amox', 'ceftriaxone', 'cipro', 'gent', 'mero', 'cza', 'aztreo', 'colistin'],
      toxin: 'α-hemolysin (HlyA)',
      toxinBio: 'HlyA punches pores in host and immune cells, spilling the iron and nutrients locked inside them.',
      blurb: 'Gram-negative rods about 2 × 0.6 µm: blunt-ended and comparatively stout. Fast growers whose lipopolysaccharide is what triggers the fever.',
      style: 'Fast and fully motile. Grows quickest of any of them, and the complement pore can kill it.'
    },
    paer: {
      id: 'paer', name: 'Pseudomonas aeruginosa', short: 'P. aeruginosa', gram: '-', shape: 'rod',
      micro: { size: '2.8 × 0.5 µm rods', arrange: 'Singles and pairs', planes: 'Binary fission across the midcell', motility: 'One polar flagellum for swimming, polar type IV pili for twitching', doubling: '2 h in cystic-fibrosis sputum' },
      home: 'Damp surfaces, sink traps and hospital equipment',
      cap: 9.7, base: 1.45, trans: 2.8, swim: 1.25,
      start: ['efflux'], intrinsic: ['amox', 'cefazolin', 'ceftriaxone', 'azithro', 'vanc', 'linezolid'],
      ladder: ['cipro', 'gent', 'mero', 'cza', 'aztreo', 'colistin'],
      toxin: 'Exotoxin A',
      toxinBio: 'Exotoxin A shuts down host protein synthesis by modifying elongation factor 2.',
      blurb: 'A markedly slender Gram-negative rod, about 2.8 × 0.5 µm: longer and thinner than the enterics. Low outer-membrane permeability and always-on efflux pumps make it resistant from birth.',
      style: 'The fastest swimmer, and resistant to most of the formulary before you start.'
    },
    spneumo: {
      id: 'spneumo', name: 'Streptococcus pneumoniae', short: 'S. pneumoniae', gram: '+', shape: 'diplo',
      micro: { size: '1.1 × 0.7 µm ovals', arrange: 'Lancet-shaped pairs and short chains', planes: 'One plane only, each division parallel to the last', motility: 'Non-motile; capsule and choline-binding proteins do the work', doubling: '30–40 min in broth' },
      home: 'The nose and throat of many healthy people, above all children',
      cap: 9.5, base: 1.3, trans: 2.6, swim: 0,
      start: ['capsule'], intrinsic: ['colistin', 'aztreo'],
      ladder: ['amox', 'ceftriaxone', 'azithro', 'vanc', 'linezolid'],
      toxin: 'Pneumolysin',
      toxinBio: 'Pneumolysin punches holes in lung cells, and it burns up complement out in the fluid, away from the bacterium where it would have done harm.',
      blurb: 'Gram-positive ovals with pointed ends, lying flat-to-flat in lancet pairs because they only ever divide in one plane. Starts with a thick capsule.',
      style: 'Starts encapsulated, so phagocytes cannot grip you until antibody arrives on day 4.'
    }
  };

  // iv and q: the usual adult dose into a vein and the hours between doses, with healthy kidneys.
  // Ciprofloxacin is on its schedule for pneumonia caught in hospital, which is what it treats here.
  const DRUGS = {
    amox: { name: 'Amoxicillin', iv: '1 g', q: 8, cls: 'Penicillin (β-lactam)', k: 1.5, mech: 'Binds penicillin-binding proteins and blocks cell-wall cross-linking.' },
    cefazolin: { name: 'Cefazolin', iv: '1 g', q: 8, cls: '1st-gen cephalosporin (β-lactam)', k: 1.5, mech: 'A β-lactam that staphylococcal penicillinase cannot destroy.' },
    ceftriaxone: { name: 'Ceftriaxone', iv: '2 g', q: 24, cls: '3rd-gen cephalosporin (β-lactam)', k: 1.6, mech: 'Broader β-lactam with good Gram-negative reach.' },
    mero: { name: 'Meropenem', iv: '1 g', q: 8, cls: 'Carbapenem (β-lactam)', k: 1.8, mech: 'The broadest β-lactam; survives ESBLs, but not carbapenemases.' },
    cza: { name: 'Ceftazidime–avibactam', iv: '2.5 g', q: 8, cls: 'Cephalosporin + β-lactamase inhibitor', k: 1.7, mech: 'Avibactam plugs serine β-lactamases, KPC included. It does nothing to a zinc-based metallo-enzyme.' },
    cefiderocol: { name: 'Cefiderocol', iv: '2 g', q: 8, cls: 'Siderophore cephalosporin (β-lactam)', k: 1.6, mech: 'Carries iron, so the bacterium pulls it in through its own iron pumps. Most carbapenemases, NDM included, struggle to break it.' },
    aztreo: { name: 'Aztreonam', iv: '1 g', q: 8, cls: 'Monobactam (β-lactam)', k: 1.4, mech: 'The one β-lactam metallo-β-lactamases cannot hydrolyse, though serine β-lactamases destroy it. Gram-negatives only.' },
    vanc: { name: 'Vancomycin', iv: '15 mg/kg', q: 12, cls: 'Glycopeptide', k: 1.3, mech: 'Caps the D-Ala-D-Ala end of cell-wall precursors. At about 1,450 Da it is far too big to fit through a Gram-negative porin.' },
    dapto: { name: 'Daptomycin', iv: '6 mg/kg', q: 24, cls: 'Lipopeptide', k: 1.4, mech: 'Sinks a fatty tail into the membrane and makes it leak. Lung fluid switches it off, so it is no use in pneumonia.' },
    ceftaroline: { name: 'Ceftaroline', iv: '600 mg', q: 12, cls: '5th-gen cephalosporin (β-lactam)', k: 1.4, mech: 'A β-lactam shaped to fit PBP2a, the spare protein that makes MRSA resistant.' },
    ceftobiprole: { name: 'Ceftobiprole', iv: '667 mg', q: 8, cls: '5th-gen cephalosporin (β-lactam)', k: 1.4, mech: 'Like ceftaroline, it still fits PBP2a.' },
    linezolid: { name: 'Linezolid', iv: '600 mg', q: 12, cls: 'Oxazolidinone', k: 1.0, mech: 'Stops the 50S ribosome starting translation. Mostly bacteriostatic.' },
    azithro: { name: 'Azithromycin', iv: '500 mg', q: 24, cls: 'Macrolide', k: 0.9, mech: 'Plugs the 50S ribosome exit tunnel. Bacteriostatic.' },
    cipro: { name: 'Ciprofloxacin', iv: '400 mg', q: 8, cls: 'Fluoroquinolone', k: 1.6, mech: 'Traps DNA gyrase and topoisomerase IV on cut DNA, shattering the chromosome.' },
    gent: { name: 'Gentamicin', iv: '7 mg/kg', q: 24, cls: 'Aminoglycoside', k: 1.5, mech: 'Binds the 30S ribosome and makes it misread. Needs oxygen to get in, so it underperforms in an abscess.' },
    colistin: { name: 'Colistin', iv: '5.5 MU', q: 12, cls: 'Polymyxin (last resort)', k: 1.4, mech: 'A polycation that tears up lipopolysaccharide. Kidney-toxic, so it costs the patient too.' }
  };

  // group: evade | complement | survive | resist. cost = fractional growth penalty.
  const TRAITS = [
    { id: 'capsule', group: 'evade', name: 'Polysaccharide capsule', gene: 'cps locus', dna: 4, cost: 0.04,
      eff: "Immune cells lose sight of your swarm beyond arm's reach, until antibody arrives", bio: 'A capsule does not stop C3b forming; it buries it, holding the neutrophil receptors away from the handle. Anticapsular antibody re-decorates the outside, which is exactly what a conjugate vaccine buys you.' },
    { id: 'toxin', group: 'evade', name: 'Cytotoxin', gene: '', dna: 5, cost: 0.05,
      eff: "NEW SKILL: a toxin blast that kills every immune cell around you", bio: '' },
    { id: 'nuclease', group: 'evade', name: 'Secreted nuclease', gene: 'nuc / EndA', dna: 4, cost: 0.02,
      eff: "DNA webs dissolve as you touch them instead of holding you", bio: 'Neutrophils fling out webs of their own DNA to snare bacteria. A surface nuclease cuts the web and walks out; pneumococcal EndA is how it escapes the airway for the blood.' },
    { id: 'qs', group: 'evade', name: 'Quorum sensing', gene: 'agr / LuxR-type', dna: 4, cost: 0.02,
      eff: "NEW SKILL: signal every base at once. For 9 s they all attack and spread", bio: 'Bacteria count each other with secreted signal molecules and switch on toxins only when there are enough of them to win the fight they are about to start.' },
    { id: 'adhesin', group: 'evade', name: 'Adhesins and pili', gene: '', dna: 3, cost: 0.02,
      eff: "New bases start twice as big, and nursing care cannot wash them off", bio: '' },

    { id: 'phase', group: 'evade', name: 'Antigenic variation', gene: 'phase-variable surface genes', dna: 4, cost: 0.02,
      eff: "NEW SKILL: change your coat. Antibody and complement drop to zero", bio: 'Phase and antigenic variation flips which surface protein the cell makes. Antibody raised against the old coat no longer binds, and the classical complement pathway goes quiet with it.' },
    { id: 'spread', group: 'evade', name: 'Spreading factor', gene: '', dna: 4, cost: 0.02,
      eff: "You tear through vessel walls at once and move 25% faster in tissue", bio: 'Enzymes that digest the glue between host cells. Connective tissue is mostly water held in place by long sugar and protein chains; cut the chains and there is nothing left to push through.' },
    { id: 'coag', group: 'evade', only: 'saureus', name: 'Coagulase', gene: 'coa / vWbp', dna: 5, cost: 0.03,
      eff: "Bases wall themselves in fibrin: the first six immune cells to arrive are stopped", bio: 'Coagulase tricks prothrombin into clotting fibrinogen around the colony. The abscess gets a wall made out of the host’s own clot, and neutrophils pile up outside it. The coagulase test is also how a laboratory tells S. aureus from every other staphylococcus.' },
    { id: 'sag', group: 'evade', only: 'saureus', name: 'Superantigen', gene: 'tst (TSST-1)', dna: 6, cost: 0.03,
      eff: "A third of every immune squad attacks the patient instead of you", bio: 'Superantigens clamp T cells to antigen-presenting cells regardless of what they recognise, switching on up to a fifth of them at once. The result is a cytokine storm aimed at nothing: toxic shock syndrome.' },

    { id: 'cinh', group: 'complement', only: 'saureus', name: 'Convertase inhibitors', gene: 'SCIN / Efb', dna: 5, cost: 0.03,
      eff: "Complement tags you half as fast, and bases are bitten 25% less", bio: 'SCIN freezes the C3 convertase on your surface so it can neither cleave more C3 nor be read as a handle. S. aureus secretes at least five such inhibitors: the richest complement-evasion kit known.' },
    { id: 'chips', group: 'complement', gram: '+', name: 'Chemotaxis inhibitor', gene: 'CHIPS (blocks C5aR1, FPR1)', dna: 5, cost: 0.03,
      eff: "Your tagged cells stop calling neutrophils, and squads arrive a third smaller", bio: 'C5a is the chemical shout that calls neutrophils out of the blood. CHIPS plugs the receptor that hears it, so the cells never get the message.' },
    { id: 'fh', group: 'complement', name: 'Factor H recruitment', gene: '', dna: 5, cost: 0.04,
      eff: "Complement stops tagging your bases, and your swarm outside the blood", bio: 'Host cells carry factor H to switch complement off over themselves. Grab factor H — E. coli K1 does it with a sialic-acid capsule chemically identical to our own — and complement reads you as self.' },
    { id: 'oag', group: 'complement', gram: '-', name: 'Long O-antigen', gene: 'LPS O-chain (rfb)', dna: 4, cost: 0.03,
      eff: "Complement can no longer burst your cells", bio: 'A long, smooth O-antigen makes C5b-9 assemble out at the tips, far from the outer membrane, so the pore is shed instead of inserted. Rough mutants without it die in serum in minutes.' },
    { id: 'cprot', group: 'complement', only: 'paer', name: 'Complement proteases', gene: 'aprA / lasB elastase', dna: 5, cost: 0.04,
      eff: "Your swarm calls nobody, and bases within its reach go silent", bio: 'Pseudomonas secretes proteases that chew up C1q, C3 and C5a itself, destroying the signal before it can be sent.' },

    { id: 'sidero', group: 'survive', name: 'Siderophores', gene: '', dna: 3, cost: 0.0,
      eff: "Riding in the blood refills your swarm, and iron is worth double", bio: 'Hosts lock iron inside transferrin, lactoferrin and calprotectin: nutritional immunity. Siderophores out-compete those proteins and steal it back.' },
    { id: 'biofilm', group: 'survive', name: 'Biofilm', gene: 'ica / pel / psl', dna: 6, cost: 0.12,
      eff: "Every base grows a slime shield that takes hits first and regrows", bio: 'A slime matrix shields the cells inside and starves them into slow growth. Biofilms on catheters, heart valves and CF lungs are why some infections never fully clear.' },
    { id: 'persister', group: 'survive', name: 'Persister switching', gene: 'toxin–antitoxin (hipA)', dna: 5, cost: 0.05,
      eff: "A base that is wiped out leaves sleepers. It wakes again after 30 s", bio: 'Persisters are not resistant, they are asleep, and a drug cannot kill what is not growing. The MIC never changes; the killing curve just grows a flat tail. Stop treatment early and the sleepers wake up.' },

    { id: 'blac', group: 'resist', name: 'Penicillinase', gene: 'blaZ / TEM-1 (plasmid)', dna: 3, cost: 0.03,
      eff: "Amoxicillin does nothing to you", bio: 'A serine enzyme that cuts the β-lactam ring open. About 90% of S. aureus carry blaZ, which is why plain penicillin is long gone — but it cannot touch cefazolin.' },
    { id: 'esbl', group: 'resist', gram: '-', name: 'ESBL', gene: 'blaCTX-M-15 (plasmid)', dna: 6, cost: 0.05,
      eff: "Penicillins, cephalosporins and aztreonam do nothing to you", bio: 'Extended-spectrum β-lactamases destroy third-generation cephalosporins too. CTX-M was mobilised off a soil organism’s chromosome and went global on plasmids; carbapenems still work.' },
    { id: 'pbp2a', group: 'resist', gram: '+', name: 'Altered target PBP', gene: 'mecA → PBP2a', dna: 7, cost: 0.07,
      eff: "No β-lactam in this hospital works on you", bio: 'A substitute penicillin-binding protein that β-lactams barely bind, carried on the SCCmec cassette. mecA is what makes MRSA; only the fifth-generation cephalosporins still reach it.' },
    { id: 'kpc', group: 'resist', gram: '-', name: 'Serine carbapenemase', gene: 'blaKPC (Tn4401)', dna: 9, cost: 0.08,
      eff: "Carbapenems and aztreonam do nothing; avibactam still works", bio: 'KPC defeats the last-line β-lactams, and organisms carrying it are called CRE. Because it uses a serine, avibactam plugs its active site: ceftazidime–avibactam still works.' },
    { id: 'ndm', group: 'resist', gram: '-', name: 'Metallo-β-lactamase', gene: 'blaNDM-1', dna: 10, cost: 0.09,
      eff: "The usual β-lactams fail, except aztreonam", bio: 'NDM cleaves with a zinc ion rather than a serine, so no current inhibitor touches it. Its blind spot is aztreonam, which is why that drug is paired with avibactam against it. A newer drug, cefiderocol, usually gets past it too.' },
    { id: 'gyrA', group: 'resist', name: 'First-step gyrase mutation', gene: '', dna: 3, cost: 0.03,
      eff: "Ciprofloxacin only half works", bio: 'One change in the quinolone-resistance region cuts drug binding, but a single mutation gives reduced susceptibility, not resistance. It turns up in roughly 1 cell in 10⁶ to 10⁸.' },
    { id: 'parC', group: 'resist', name: 'Second-step topoisomerase mutation', gene: '', dna: 5, cost: 0.04, needs: 'gyrA',
      eff: "With the first step: ciprofloxacin does nothing", bio: 'Fluoroquinolones have two targets, gyrase and topoisomerase IV, so you need a hit in both. That is why high-level resistance takes two separate selective steps.' },
    { id: 'efflux', group: 'resist', name: 'Multidrug efflux pump', gene: 'AcrAB-TolC / MexAB-OprM', dna: 5, cost: 0.05,
      eff: "Ciprofloxacin, gentamicin and azithromycin only half work", bio: 'These pumps spit drugs out before they reach their targets. Only partial resistance, but it keeps cells alive long enough for target mutations to be selected.' },
    { id: 'erm', group: 'resist', name: 'Ribosome methylase', gene: 'erm(B) → 23S A2058', dna: 4, cost: 0.03,
      eff: "Azithromycin does nothing to you", bio: 'Erm methylates adenine 2058 of the 23S rRNA, so macrolides, lincosamides and streptogramin B all lose their binding site at once.' },
    { id: 'ame', group: 'resist', name: 'Aminoglycoside-modifying enzyme', gene: 'aac(6′)-Ie-aph(2″)', dna: 4, cost: 0.03,
      eff: "Gentamicin does nothing to you", bio: 'This bifunctional enzyme both acetylates and phosphorylates, which is what it takes to cover gentamicin. The commoner aac(6′)-Ib leaves gentamicin working.' },
    { id: 'vanA', group: 'resist', gram: '+', name: 'Cell-wall remodelling', gene: 'vanA operon (Tn1546)', dna: 9, cost: 0.10,
      eff: "Vancomycin does nothing to you", bio: 'VanHAX rebuilds the precursor to end in D-Ala-D-Lac instead of D-Ala-D-Ala. One lost hydrogen bond costs vancomycin about a thousandfold in affinity.' },
    { id: 'cfr', group: 'resist', gram: '+', name: 'rRNA methyltransferase', gene: 'cfr → 23S A2503', dna: 8, cost: 0.06,
      eff: "Linezolid does nothing to you", bio: 'Cfr methylates a different base from erm, at A2503, and knocks out five drug classes including the oxazolidinones. It sits on plasmids, so it travels.' },
    { id: 'mcr', group: 'resist', gram: '-', name: 'LPS modification', gene: 'mcr-1 (plasmid)', dna: 9, cost: 0.07,
      eff: "Colistin does nothing to you", bio: 'A transferase that lowers lipid A’s negative charge so colistin no longer sticks. Found on plasmids in 2015 and on four continents within months.' }
  ];
  const TRAIT = Object.fromEntries(TRAITS.map(t => [t.id, t]));

  const QRDR = { ecoli: ['gyrA S83L', 'parC S80I'], paer: ['gyrA T83I', 'parC S87L'], saureus: ['grlA (parC) S80F', 'gyrA S84L'], sepi: ['grlA (parC) S80F', 'gyrA S84L'], spneumo: ['parC S79F', 'gyrA S81F'] };
  const ADHESIN = { ecoli: 'type 1 fimbriae (fimH) / P pili', paer: 'type IV pili (pilA)', saureus: 'MSCRAMMs (clfA, fnbA)', sepi: 'SdrG / AtlE on plastic', spneumo: 'choline-binding proteins' };
  const SIDERO = { ecoli: 'enterobactin / aerobactin', paer: 'pyoverdine / pyochelin', saureus: 'staphyloferrin / IsdB haem uptake', sepi: 'staphyloferrin', spneumo: 'PiaA / PiuA' };
  const FACTORH = { ecoli: 'K1 sialic-acid capsule', paer: 'Psl exopolysaccharide', saureus: 'SdrE', sepi: 'Embp / SdrG', spneumo: 'PspC / CbpA' };
  const SPREAD = { ecoli: 'Sat / Vat proteases', paer: 'LasB elastase', saureus: 'hysA hyaluronidase', sepi: 'SepA protease', spneumo: 'hylA hyaluronidase' };
  const NUC = { ecoli: 'secreted endonuclease', paer: 'secreted nuclease', saureus: 'nuc (thermonuclease)', sepi: 'nuc', spneumo: 'EndA' };
  const ADHBIO = {
    ecoli: 'FimH on type 1 fimbriae binds the sugar on bladder uroplakin, and P pili bind the kidney. Without them urine flow washes you straight out.',
    paer: 'Type IV pili also haul the cell along a surface in jerky twitching motility, and start the biofilm.',
    saureus: 'Staphylococci cannot swim at all, so sticking is the entire strategy: clumping factor and fibronectin-binding proteins grab host matrix.',
    sepi: 'SdrG grabs the fibrinogen that coats any implanted plastic within minutes, which is how a skin organism takes over a catheter.',
    spneumo: 'Choline-binding proteins anchor to the cell wall and latch onto airway cells, resisting the mucus escalator and the cough.'
  };

  function traitFor(org, id) {
    const t = Object.assign({}, TRAIT[id]);
    if (id === 'toxin') { t.name = org.toxin; t.gene = 'pore-forming toxin'; t.bio = org.toxinBio; }
    if (id === 'adhesin') { t.gene = ADHESIN[org.id]; t.bio = ADHBIO[org.id]; }
    if (id === 'sidero') t.gene = SIDERO[org.id];
    if (id === 'fh') t.gene = FACTORH[org.id];
    if (id === 'spread') t.gene = SPREAD[org.id];
    if (id === 'nuclease') t.gene = NUC[org.id];
    if (id === 'gyrA') t.gene = QRDR[org.id][0];
    if (id === 'parC') t.gene = QRDR[org.id][1];
    if (id === 'pbp2a' && org.id === 'spneumo') { t.name = 'Mosaic PBPs'; t.gene = 'mosaic pbp2x / pbp2b'; t.bio = 'Pneumococci take up DNA from the streptococci in your mouth and build patchwork penicillin-binding proteins. Resistance arrives in steps, not in one jump.'; }
    if (id === 'pbp2a' && org.id === 'sepi') { t.bio = 'mecA is commoner in S. epidermidis than in S. aureus: most hospital isolates already carry it, and the species is thought to be where S. aureus got it.'; }
    if (id === 'biofilm' && org.id === 'sepi') { t.bio = 'The ica operon makes the polysaccharide that cements S. epidermidis to plastic. This is the organism biofilm research was built on.'; }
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


  // One thing each organism can do from the first second.
  const SIGN = {
    saureus: { name: 'Trojan horse', dur: 5, cd: 24, eff: 'Hide inside passing phagocytes. For 5 s nothing attacks your swarm and you move faster.', bio: 'S. aureus can survive being swallowed. Neutrophils that have eaten it but failed to kill it carry it through the blood and set it down somewhere else.' },
    sepi: { name: 'Slime cloak', dur: 6, cd: 24, eff: 'For 6 s your swarm cannot be eaten, but it is slower.', bio: 'Poly-N-acetylglucosamine wraps clumps of cells even when they are not attached to anything. A clump bigger than a neutrophil cannot be swallowed.' },
    ecoli: { name: 'Flagellar sprint', dur: 3, cd: 13, eff: 'All motors run together. Twice the speed for 3 s.', bio: 'Peritrichous flagella bundle into a single corkscrew when they all turn counter-clockwise. Reverse one motor and the bundle flies apart and the cell tumbles.' },
    paer: { name: 'Swarming raid', dur: 4, cd: 18, eff: 'Sprint for 4 s, killing the immune cells you pass through.', bio: 'On soft surfaces P. aeruginosa moves as a coordinated swarm, slicked along by rhamnolipid. The same surfactant bursts neutrophils on contact.' },
    spneumo: { name: 'Lyse and release', dur: 0, cd: 16, eff: 'Six cells burst on purpose. The pneumolysin stuns every immune cell nearby for 5 s.', bio: 'Pneumolysin has no export signal. It gets out because some cells burst themselves with the autolysin LytA, and the released toxin protects the survivors.' }
  };

  // Two genes that do more together than apart.
  const DUOS = [
    { id: 'relapse', need: ['biofilm', 'persister'], name: 'Relapse', eff: 'Wiped-out bases wake in half the time, and twice as big', bio: 'Biofilm shields persister cells from the immune system while they sleep through the antibiotic. It is why infected implants so often have to come out.' },
    { id: 'raid', need: ['toxin', 'sidero'], name: 'Iron raid', eff: 'Toxin blast also feeds your next gene, and twice as much in the blood', bio: 'Toxins burst red cells and siderophores collect the iron that spills out. Iron is what bacteria in blood are shortest of.' },
    { id: 'disperse', need: ['qs', 'biofilm'], name: 'Dispersal', eff: 'Quorum signal also refills your swarm by 20 cells', bio: 'When a biofilm is crowded, its signals switch on enzymes that cut the matrix and let cells swim free to settle elsewhere.' },
    { id: 'serum', need: ['capsule', 'fh'], name: 'Serum resistance', eff: 'Complement coats you at a third of the speed in the blood', bio: 'Bacteria that survive in blood usually combine a capsule with a way of borrowing factor H, the protein that tells complement to leave your own cells alone.' },
    { id: 'clots', need: ['coag', 'spread'], name: 'Septic clots', eff: 'A base weakens the vessel beside it at 25 cells instead of 45', bio: 'S. aureus makes its own clots with coagulase and dissolves them again with staphylokinase. Both help it cross vessel walls.' }
  ];
  // What a base is for. Every number multiplies what an ordinary base does.
  const ROLES = {
    nursery: { name: 'Nursery', c: '#b9f36a', icon: 'M8.5 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM15.5 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z', gain: 'Grows and refills you twice as fast', cost: '60% louder, and less harm', grow: 2, refill: 2, noise: 1.6, harm: .6,
      bio: 'Dividing cells constantly rebuild their walls and shed the old pieces. Those fragments are what the immune system smells, so a fast-growing infection is also a loud one.' },
    toxin: { name: 'Toxin factory', c: '#ff7fb2', icon: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', gain: 'Harms the patient 2.5 times as much, so you spread faster', cost: 'Slower growth, and surgeons come sooner', grow: .6, noise: 1.3, harm: 2.5,
      bio: 'Making toxin is expensive. In one infection some cells switch their toxin genes on while their neighbours leave them off and grow instead.' },
    decoy: { name: 'Decoy', c: '#ffb84a', icon: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16', gain: 'Three times as loud: squads go here instead', cost: 'Slower growth, spreads nobody, fools two squads', grow: .6, noise: 3, shed: 0,
      bio: 'Bacteria start every protein with formyl-methionine, and neutrophils have a receptor for exactly that. One loud site pulls them away from quieter ones, until they stop responding to a signal that never ends.' },
    reservoir: { name: 'Reservoir', c: '#8fb8ea', icon: 'M15 4a8.5 8.5 0 1 0 5 12A7 7 0 0 1 15 4z', gain: 'Quiet: scans miss it and drugs barely touch it', cost: 'Barely grows or spreads', grow: .15, noise: .15, harm: .3, shed: .3, dna: .4, drug: .4, bite: .5,
      bio: 'Some cells turn small, slow and quiet, often inside host cells. They cause little inflammation, survive treatment, and can switch back weeks later.' }
  };

  G.RogueBio = { ROLES, DUOS, ORGS, DRUGS, TRAITS, TRAIT, SIGN, traitFor, canEvolve, efficacy };
})(typeof window !== 'undefined' ? window : globalThis);
