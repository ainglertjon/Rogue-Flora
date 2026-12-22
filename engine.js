// Rogue Flora — game engine. Pure rules, no DOM. Loaded by index.html and testable in Node.
// Population is log10(colony-forming units). Time runs continuously: tick(s, dt, env).
(function (G) {
  const SC = G.RogueScenarios || (typeof require !== 'undefined' ? require('./scenarios.js') && G.RogueScenarios : null);

  const DAY = 19;       // real seconds in one in-game day
  const BLOOD_POP = 6.8;  // how big you must be before a vessel wall will give

  // Where each organism actually goes when it gets into the blood. These are the
  // classic metastatic complications, not inventions: S. aureus seeds bone and
  // heart valve, E. coli ascends to the kidney, Pseudomonas lands in skin and lung,
  // and pneumococcus crosses into the meninges.
  //   room  extra capacity this focus adds (log10 cells)
  //   dmg   how fast it destroys tissue, relative to the primary focus
  //   kill  host health lost per day while it is active
  //   shed  does this site reach the outside world at all
  const METS = {
    saureus: [
      { key: 'bone',  name: 'Vertebral bone', organ: 'BONE',  perf: 0.14, room: .5, dmg: .55, kill: 1.1, shed: 0,
        dx: 'Vertebral osteomyelitis', bio: 'S. aureus bacteraemia seeds bone more than any other organism. Vertebral bodies have sluggish end-arteriolar flow, so circulating cocci settle there. Bone is walled off from both phagocytes and most antibiotics, which is why osteomyelitis is treated for six weeks, not one.' },
      { key: 'valve', name: 'Aortic valve',   organ: 'VALVE', perf: 0.07, room: .35, dmg: .3, kill: 2.6, shed: 0,
        dx: 'Infective endocarditis', bio: 'A heart valve has no blood supply of its own, so no neutrophil can be delivered into the vegetation you build on it. You sit in the bloodstream and are almost untouchable — and every heartbeat throws septic emboli downstream. Endocarditis is what makes S. aureus bacteraemia lethal.' }
    ],
    sepi: [
      { key: 'line',  name: 'Catheter tip',   organ: 'LINE',  perf: 0.1, room: .55, dmg: .2, kill: .5, shed: 0,
        dx: 'Line-associated infection', bio: 'S. epidermidis does nothing to healthy tissue, but it lives on plastic. On a catheter it builds a biofilm no immune cell can enter and no drug can clear at achievable doses — which is why the line usually has to come out.' },
      { key: 'valve', name: 'Prosthetic valve', organ: 'VALVE', perf: 0.07, room: .3, dmg: .25, kill: 1.6, shed: 0,
        dx: 'Prosthetic valve endocarditis', bio: 'On a prosthetic valve the same harmless skin commensal becomes a surgical emergency. Devices have no living surface to defend themselves with.' }
    ],
    ecoli: [
      { key: 'kidney', name: 'Renal pelvis',  organ: 'KIDNEY', perf: 0.88, room: .55, dmg: .8, kill: 1.6, shed: .5,
        dx: 'Pyelonephritis', bio: 'E. coli reaches the kidney by climbing the ureter, not through the blood — P-fimbriae grip the uroepithelium against the flow of urine. Once in the renal pelvis you are in highly vascular tissue, and from there the blood is a short step.' },
      { key: 'liver', name: 'Portal liver',   organ: 'LIVER',  perf: 0.8, room: .4, dmg: .5, kill: 1.9, shed: 0,
        dx: 'Pyogenic liver abscess', bio: 'Kupffer cells line the hepatic sinusoids and strip most bacteria out of portal blood. A capsule is what lets a strain survive that filter long enough to form an abscess instead of being cleared by it.' }
    ],
    paer: [
      { key: 'skin', name: 'Dermal vessel',   organ: 'SKIN',   perf: 0.45, room: .35, dmg: .9, kill: 1.3, shed: .6,
        dx: 'Ecthyma gangrenosum', bio: 'Pseudomonas invades the walls of small dermal vessels and destroys them, leaving a black necrotic ulcer over a bloodless patch of skin. It is almost pathognomonic of pseudomonal bacteraemia in a neutropenic patient.' },
      { key: 'lung', name: 'Alveolar bed',    organ: 'LUNG',   perf: 0.92, room: .6, dmg: .75, kill: 1.5, shed: 1.1,
        dx: 'Haematogenous pneumonia', bio: 'The whole cardiac output passes through the lung, so it catches more circulating bacteria than any other organ. It is also the one metastatic site that sheds: a focus here coughs you out towards the next host.' }
    ],
    spneumo: [
      { key: 'mening', name: 'Meninges',      organ: 'BRAIN',  perf: 0.3, room: .3, dmg: .35, kill: 3.2, shed: 0,
        dx: 'Pneumococcal meningitis', bio: 'Pneumococcus crosses the blood–brain barrier by binding the platelet-activating-factor receptor on endothelium. The cerebrospinal fluid has almost no complement and no resident phagocytes, so you grow unopposed — and most of the damage is the inflammation that follows, not you.' },
      { key: 'ear',   name: 'Middle ear',     organ: 'EAR',    perf: 0.35, room: .35, dmg: .4, kill: .6, shed: .8,
        dx: 'Otitis media', bio: 'The middle ear is reached up the eustachian tube from the nasopharynx. It is a closed box: pressure builds, the drum bulges, and a perforation vents you back to the outside.' }
    ]
  };
  const LIMIT = 14;     // days before the infection is called chronic

  // Active abilities. Times are real seconds, so the cooldown rings read true on screen.
  const ABIL = {
    shield:  { dur: 12, cd: 26, key: '1', name: 'Biofilm Shield', eff: 'Halves growth. Blunts neutrophils and the drug wave for 6s.',
               bio: 'A biofilm is bacteria embedded in their own secreted matrix. It slows diffusion of antibiotic, hides surface targets from phagocytes, and pushes the cells inside into a slow-growing state that most drugs cannot touch.' },
    antigen: { dur: 0, cd: 38, key: '2', name: 'Switch Antigens', eff: 'Clears bound antibody and resets adaptive targeting.',
               bio: 'Phase and antigenic variation flips which surface protein the cell makes. Antibody raised against the old coat no longer binds, and the classical complement pathway goes quiet with it.' },
    burst:   { dur: 10, cd: 32, key: '3', name: 'Burst Divide', eff: 'Doubles growth and floods you with DNA. Spikes the fever.',
               bio: 'Growing flat out is the most expensive thing a bacterium does, and the damage shows: more cells means more toxin, more wall fragments, and a bigger inflammatory answer from the host.' }
  };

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
      eff: 'Resists being washed off a surface; growth +10%, shedding +30%', bio: '' },

    { id: 'cinh', group: 'complement', only: 'saureus', name: 'Convertase inhibitors', gene: 'SCIN / Efb', dna: 5, cost: 0.03,
      eff: 'C3b deposition −55%', bio: 'SCIN freezes the C3 convertase on your surface so it can neither cleave more C3 nor be read as a handle. S. aureus secretes at least five such inhibitors: the richest complement-evasion kit known.' },
    { id: 'chips', group: 'complement', gram: '+', name: 'Chemotaxis inhibitor', gene: 'CHIPS (blocks C5aR1, FPR1)', dna: 5, cost: 0.03,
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

  const QRDR = { ecoli: ['gyrA S83L', 'parC S80I'], paer: ['gyrA T83I', 'parC S87L'], saureus: ['grlA (parC) S80F', 'gyrA S84L'], sepi: ['grlA (parC) S80F', 'gyrA S84L'], spneumo: ['parC S79F', 'gyrA S81F'] };
  const ADHESIN = { ecoli: 'type 1 fimbriae (fimH) / P pili', paer: 'type IV pili (pilA)', saureus: 'MSCRAMMs (clfA, fnbA)', sepi: 'SdrG / AtlE on plastic', spneumo: 'choline-binding proteins' };
  const SIDERO = { ecoli: 'enterobactin / aerobactin', paer: 'pyoverdine / pyochelin', saureus: 'staphyloferrin / IsdB haem uptake', sepi: 'staphyloferrin', spneumo: 'PiaA / PiuA' };
  const FACTORH = { ecoli: 'K1 sialic-acid capsule', paer: 'Psl exopolysaccharide', saureus: 'SdrE', sepi: 'Embp / SdrG', spneumo: 'PspC / CbpA' };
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

  function fitness(s) {
    const mult = s.traits.includes('comp') ? 0.5 : 1;
    const start = ORGS[s.org].start;
    const c = s.traits.filter(id => !start.includes(id)).reduce((a, id) => a + TRAIT[id].cost, 0) * mult;
    return Math.max(0.25, 1 - c);
  }

  const has = (s, id) => s.traits.includes(id);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const day = s => Math.floor(s.t / DAY);
  function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return (s.seed - 1) / 2147483646; }
  function say(s, kind, text, bio) {
    if (s.log[0] && s.log[0].text === text) return;
    s.log.unshift({ day: day(s), kind, text, bio: bio || '' });
    if (s.log.length > 60) s.log.length = 60;
  }
  function locked(s, id) { const n = TRAIT[id].needs; return !!n && !has(s, n); }

  // ---- the hospital record ----
  function stamp(s) {
    const d = Math.floor(s.t / DAY), h = (s.t / DAY - d) * 24;
    return `D${d} ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
  }
  function emr(s, kind, text, detail) {
    if (s.emr[0] && s.emr[0].text === text) return;
    s.emr.unshift({ stamp: stamp(s), kind, text, detail: detail || '' });
    if (s.emr.length > 40) s.emr.length = 40;
  }
  function lis(s, status, text, detail) {
    s.lis.unshift({ stamp: stamp(s), status, text, detail: detail || '', spec: s.cultures + 1 });
    if (s.lis.length > 40) s.lis.length = 40;
  }

  function newGame(scenId, orgId, seed) {
    const sc = SC[scenId], org = ORGS[orgId];
    return {
      scen: scenId, org: orgId, t: 0, over: null, paused: false,
      pop: 4, health: 100, damage: 0, lesion: 0, trans: 0, dna: 8,
      innate: 0.02, adaptive: 0, adaptiveLock: 0, c3b: 0, mac: 0,
      breach: 0, fr: [1, 0, 0], layer: 0, deepest: 0,
      seeds: [], seedP: 0, bactT: 0, bcDrawn: 0, bcPos: false,
      traits: org.start.slice(), drugs: [], presented: false, cultures: 0, saidAb: false,
      dnaNeed: 10, draft: null, draws: 0,
      toll: { innate: 0, mac: 0, adapt: 0, drug: 0, wash: 0 }, harm: 0,
      ab: { shield: { t: 0, cd: 0 }, antigen: { t: 0, cd: 0 }, burst: { t: 0, cd: 0 } },
      intent: null, waveT: 0, waveNext: 0, waveDrug: null, waves: 0,
      lisStage: -1, lisAt: 0, specAt: -1,
      emr: [], lis: [],
      seed: seed || (Date.now() % 2147483647) || 1,
      log: [
        { day: 0, kind: 'immune', text: 'Out here you are only colonising. Complement and neutrophils are inside the tissue, not on this surface.', bio: 'Colonisation is not infection. Intact surfaces keep the immune system at arm’s length: the barrier itself, flow that washes you off, and almost no complement or phagocytes in the fluid above it. Everything changes the moment you are through.' },
        { day: 0, kind: 'start', text: `${org.short} is already here. ${sc.how}`, bio: sc.bio }
      ]
    };
  }

  // ---- active abilities ----
  function abilityReady(s, k) { return !s.over && s.ab[k].cd <= 0 && s.ab[k].t <= 0 && (k !== 'antigen' || s.adaptive > 0.04); }
  function useAbility(s, k) {
    if (!abilityReady(s, k)) return false;
    const a = ABIL[k];
    s.ab[k].t = a.dur; s.ab[k].cd = a.cd;
    if (k === 'antigen') { s.adaptive = 0; s.adaptiveLock = 1.5 * DAY; say(s, 'evolve', 'Switched surface antigens. The antibodies no longer recognise you.', a.bio); }
    if (k === 'burst') { s.dna += 12; say(s, 'evolve', 'Burst division: every cell divides at once.', a.bio); }
    if (k === 'shield') say(s, 'evolve', 'Pulled the biofilm matrix over the colony.', a.bio);
    return true;
  }

  // ---- the mutation draft: three cards whenever the DNA meter fills ----
  // which of the drugs running now this trait would blunt, if any
  function answers(s, id) {
    if (!s.drugs.length) return null;
    for (const d of s.drugs) { const e0 = efficacy(s, d).e; if (e0 <= 0) continue;
      const u = Object.assign({}, s, { traits: s.traits.concat(id) }); if (efficacy(u, d).e < e0) return d; }
    return null;
  }
  function draftCards(s) {
    const org = ORGS[s.org];
    const pool = TRAITS.filter(t => !has(s, t.id) && canEvolve(org, t.id) && !locked(s, t.id));
    if (!pool.length) return null;
    const live = s.drugs.length > 0;
    const weighted = [];
    for (const t of pool) {
      let w = t.group === 'resist' ? (live ? 3 : 0.5) : 1;
      if (t.group === 'resist' && live && (s.drugs.some(d => efficacy(s, d).e > 0 && (({ amox: ['blac', 'esbl', 'kpc', 'ndm', 'pbp2a'], cefazolin: ['esbl', 'kpc', 'ndm', 'pbp2a'], ceftriaxone: ['esbl', 'kpc', 'ndm', 'pbp2a'], mero: ['kpc', 'ndm', 'pbp2a'], cza: ['ndm', 'pbp2a'], aztreo: ['esbl', 'kpc'], vanc: ['vanA'], linezolid: ['cfr'], azithro: ['erm'], gent: ['ame'], colistin: ['mcr'], cipro: ['gyrA', 'parC', 'efflux'] })[d] || []).includes(t.id)))) w = 9;
      for (let i = 0; i < Math.round(w * 2); i++) weighted.push(t.id);
    }
    if (!weighted.length) return null;
    const out = [];
    // when a drug is working on you, one card on the table always answers it
    const ans = pool.map(t => t.id).filter(id => answers(s, id));
    for (let i = 0; i < 3 && weighted.length; i++) {
      const id = i === 0 && ans.length ? ans[Math.floor(rand(s) * ans.length)] : weighted[Math.floor(rand(s) * weighted.length)];
      out.push(id);
      for (let j = weighted.length - 1; j >= 0; j--) if (weighted[j] === id) weighted.splice(j, 1);
    }
    return out.length ? out : null;
  }
  function draftPick(s, id) {
    if (!s.draft || !s.draft.includes(id)) return false;
    s.dna = Math.max(0, s.dna - s.dnaNeed);
    s.dnaNeed = Math.round(s.dnaNeed * 1.4);
    s.draws++; s.draft = null;
    const t = traitFor(ORGS[s.org], id);
    s.traits.push(id);
    say(s, 'evolve', `Evolved ${t.name}${t.gene ? ` (${t.gene})` : ''}.`, t.bio);
    emr(s, 'lab', `Strain change noted: ${t.name}.`, t.bio);
    return true;
  }
  function draftReroll(s) {
    if (!s.draft || s.dna < s.dnaNeed + 5) return false;
    s.dna -= 5;
    const n = draftCards(s);
    if (n) s.draft = n;
    return !!n;
  }
  function draftSkip(s) { if (!s.draft) return false; s.draft = null; s.dnaNeed = Math.round(s.dnaNeed * 1.12); return true; }

  function buy(s, id) {
    const org = ORGS[s.org], t = traitFor(org, id);
    if (s.over || has(s, id) || !canEvolve(org, id) || locked(s, id) || s.dna < t.dna) return false;
    s.dna -= t.dna; s.traits.push(id);
    say(s, 'evolve', `Evolved ${t.name}${t.gene ? ` (${t.gene})` : ''}.`, t.bio);
    return true;
  }

  function switchAntigens(s) {
    if (s.over || s.dna < ANTIGEN_COST || s.adaptive < 0.05) return false;
    s.dna -= ANTIGEN_COST; s.adaptive = 0; s.adaptiveLock = 2 * DAY;
    say(s, 'evolve', 'Switched surface antigens. The antibodies no longer recognise you, and the classical pathway goes quiet with them.', 'Phase and antigenic variation flips which surface protein is made. The adaptive response has to start over, and so does the antibody-driven arm of complement.');
    return true;
  }

  // a gene the scene can scatter as free DNA for the player to swim into
  function geneOffer(s) {
    const org = ORGS[s.org];
    const pool = TRAITS.filter(t => t.group === 'resist' && !has(s, t.id) && canEvolve(org, t.id) && !locked(s, t.id));
    if (!pool.length) return null;
    const t = pool[Math.floor(rand(s) * pool.length)];
    const via = ['conjugation from a gut commensal', 'transduction by a bacteriophage', 'transformation with free DNA'][Math.floor(rand(s) * 3)];
    return { id: t.id, via, gene: traitFor(org, t.id).gene };
  }
  function takeGene(s, off) {
    if (!off || has(s, off.id)) return false;
    s.traits.push(off.id);
    say(s, 'hgt', `Took up ${off.gene} by ${off.via}.`, traitFor(ORGS[s.org], off.id).bio);
    return true;
  }

  function bestDrugs(s, org, n) {
    const ranked = org.ladder.map(d => ({ d, e: efficacy(s, d).e })).filter(x => x.e > 0);
    const full = ranked.filter(x => x.e === 1), part = ranked.filter(x => x.e < 1);
    return full.concat(part).slice(0, n).map(x => x.d);
  }

  // How much C3b ends up on you, whether it can be read, and how loud the C5a shout is.
  function complement(s, inside) {
    const org = ORGS[s.org], ab = s.adaptive;
    let dep = (0.55 + 0.45 * ab) * inside;            // alternative + lectin first, classical once antibody exists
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

  // ---- the laboratory: a specimen moves through the LIS in stages, and the doctor acts on each ----
  const GRAM_TXT = {
    '+': { cluster: 'Gram-positive cocci in clusters', diplo: 'Gram-positive lancet-shaped diplococci', rod: 'Gram-positive rods' },
    '-': { rod: 'Gram-negative rods', cluster: 'Gram-negative cocci', diplo: 'Gram-negative diplococci' }
  };
  function collect(s, sc, why) {
    s.lisStage = 0; s.lisAt = s.t; s.specAt = -1;
    lis(s, 'collected', `Specimen collected — ${sc.specimen}`, why);
    emr(s, 'order', `Order: ${sc.specimen} for culture and sensitivity.`, 'Nothing can be aimed at an organism nobody has identified yet. The specimen has to reach the laboratory before anything targeted can begin.');
  }
  const LIS_GAP = [0.3, 0.75, 0.5, 0.6];   // collected → Gram → growth → ID → sensitivities, in days

  function doctor(s, sc, org) {
    // fire a telegraphed intent whose moment has come
    if (s.intent && s.t >= s.intent.at) {
      const k = s.intent.kind;
      s.intent = null;
      if (k === 'empiric') {
        s.presented = true; s.drugs = sc.empiric.slice(); s.waveNext = s.t;
        say(s, 'doctor', `Empiric ${s.drugs.map(d => DRUGS[d].name).join(' + ')} started.`, 'Empiric therapy is a best guess from the site of infection and the local resistance pattern, given before the laboratory has identified anything. It is chosen for where you are, not for what you are.');
        emr(s, 'med', `Started ${s.drugs.map(d => DRUGS[d].name).join(' + ')} — empiric, per ${sc.name.toLowerCase()} protocol.`, 'The first dose goes in hours before any result. Everything after it is a correction.');
        collect(s, sc, 'Taken before the first dose, so the culture is not sterilised by the drug.');
      } else if (k === 'targeted' || k === 'escalate') {
        const sick = s.health < 55;
        const pick = bestDrugs(s, org, sick || k === 'escalate' ? 2 : 1);
        const R = org.ladder.filter(d => efficacy(s, d).e === 0).map(d => DRUGS[d].name);
        if (!pick.length) {
          s.drugs = [org.ladder[org.ladder.length - 1]];
          say(s, 'doctor', `Resistant to everything tested. ${DRUGS[s.drugs[0]].name} is given in hope.`, 'Pan-resistant infections leave clinicians with no reliable drug. Phage therapy and new inhibitor combinations are the frontier.');
          emr(s, 'med', `No active agent on the panel. Continuing ${DRUGS[s.drugs[0]].name}; infectious diseases consulted.`, '');
        } else {
          s.drugs = pick;
          say(s, 'doctor', `Switching to ${pick.map(d => DRUGS[d].name).join(' + ')}.${R.length ? ' Resistant to ' + R.join(', ') + '.' : ''}`, 'Targeted therapy uses the antibiogram: the laboratory grows the isolate against each drug to find the minimum inhibitory concentration, and the clinician picks the narrowest one that still works.');
          emr(s, 'med', `De-escalated to ${pick.map(d => DRUGS[d].name).join(' + ')} on sensitivities.${sick ? ' Patient remains septic — second agent added.' : ''}`, '');
        }
        s.waveNext = s.t;
        s.specAt = s.t + 2.6 * DAY;
      }
    }

    // the patient becomes ill enough to be seen — or simply enough time passes
    if (!s.presented && !s.intent && (s.health < 96 || s.t > 2.0 * DAY)) {
      const sym = sc.symptoms[0][0];
      s.intent = { kind: 'empiric', label: `${sym.toUpperCase()} → ${sc.empiric.map(d => DRUGS[d].name.toUpperCase()).join(' + ')}`, at: s.t + 1.05 * DAY };
      say(s, 'doctor', `The patient is unwell enough to seek help. ${sym}.`, 'The immune response you provoke is what the patient actually feels. Symptoms are the host\'s answer to you, not your doing directly.');
      emr(s, 'vital', `Presented to care. ${sym}. Observations taken.`, '');
    }

    // a new specimen whenever the team re-cultures
    if (s.specAt > 0 && s.t >= s.specAt) collect(s, sc, 'Repeat culture — the patient is not responding as expected.');

    // the specimen moves through the laboratory
    if (s.lisStage >= 0 && s.lisStage < 4 && s.t >= s.lisAt + LIS_GAP[s.lisStage] * DAY) {
      s.lisAt = s.t; s.lisStage++;
      if (s.lisStage === 1) lis(s, 'gram', `Gram stain: ${GRAM_TXT[org.gram][org.shape]}`, 'The Gram stain is back within the hour and it is the single most useful early result: it splits the world in two and narrows the drug list before anything has grown.');
      else if (s.lisStage === 2) lis(s, 'growth', 'Culture: growth on plates at 24 h', 'Nothing can be tested until there is enough of you to test. This wait is why the first drug is always a guess.');
      else if (s.lisStage === 3) lis(s, 'id', `Organism identified: ${org.name}`, 'Identification today is usually MALDI-TOF: the ribosomal proteins of a single colony are read as a mass spectrum and matched against a library in minutes.');
      else if (s.lisStage === 4) {
        s.cultures++;
        const rows = org.ladder.map(d => { const e = efficacy(s, d); return `${DRUGS[d].name} ${e.e === 1 ? 'S' : e.e > 0 ? 'I' : 'R'}`; }).join(' · ');
        lis(s, 'sens', `Susceptibility panel final — ${rows}`, 'Each drug is grown against the isolate to find the minimum inhibitory concentration, then reported S, I or R against a breakpoint. Note what it cannot see: biofilm and persisters are tolerance, not resistance, and the panel still calls them susceptible.');
        const pick = bestDrugs(s, org, false);
        s.intent = { kind: 'targeted', label: `SENSITIVITIES → ${(pick[0] ? DRUGS[pick[0]].name : org.ladder[org.ladder.length - 1] && DRUGS[org.ladder[org.ladder.length - 1]].name || 'SALVAGE').toUpperCase()}`, at: s.t + 0.48 * DAY };
      }
    }

    // sepsis forces a second agent without waiting for the laboratory
    if (s.presented && !s.intent && s.drugs.length === 1 && s.health < 45 && s.t > (s.escAt || 0)) {
      s.escAt = s.t + 3 * DAY;
      s.intent = { kind: 'escalate', label: 'SEPSIS → BROADEN COVER', at: s.t + 0.72 * DAY };
      emr(s, 'vital', 'Deteriorating: hypotension and rising lactate. Sepsis pathway activated.', 'In septic shock every hour without an active agent costs survival, so cover is broadened immediately and narrowed later if the laboratory allows.');
    }
  }

  // Each layer is a different bargain. Surface: safe and sheds, but no room to grow and
  // flow washes you off. Tissue: food and room, and everything that kills you. Blood:
  // biggest of all, sheds nothing, and takes the patient down with you.
  const SHED = 3;               // transmission rate; tuned by simulation, see the README
  const LAYER = {
    cap: [7.8, 0, 0.3],       // added to the organism's cap (surface is absolute)
    shed: [1, 0.22, 0],
    dmg: [0.08, 1, 2.4],
    alarm: [0.1, 1, 1.3],
    drug: [0.25, 1, 1.15],
    food: [0.55, 1, 1.1]
  };
  // the metastatic foci this game has established, and what they add up to
  function seedsOf(s) {
    const list = METS[s.org] || [];
    return (s.seeds || []).map(k => list.find(m => m.key === k)).filter(Boolean);
  }
  function seedSum(s, k) { let t = 0; for (const m of seedsOf(s)) t += m[k]; return t; }

  // Where along the body the colony is. env.at is [surface, tissue]: for each, the share of
  // those cells in each region. Cells in a metastatic focus are in none of them (that organ
  // has its own numbers), so whatever is missing from the sum counts as neutral ground.
  function regionMix(s, env, k, layer) {
    const w = env.at && env.at[layer], reg = SC[s.scen].regions;
    if (!w || !reg) return 1;
    let v = 0, sum = 0;
    for (let i = 0; i < reg.length; i++) { const x = w[i] || 0; sum += x; v += x * (reg[i][k] === undefined ? 1 : reg[i][k]); }
    return v + Math.max(0, 1 - sum);
  }

  const mixLayer = (fr, k) => fr[0] * LAYER[k][0] + fr[1] * LAYER[k][1] + fr[2] * LAYER[k][2];
  function capOf(s) {
    const c = ORGS[s.org].cap, fr = s.fr;
    const cells = fr[0] * Math.pow(10, LAYER.cap[0]) + fr[1] * (s.regRoom || 1) * Math.pow(10, c + LAYER.cap[1]) + fr[2] * Math.pow(10, c + LAYER.cap[2]);
    return Math.log10(Math.max(10, cells * (1 + seedSum(s, 'room'))));
  }

  // the first time the colony really arrives in a region, both notebooks say so
  function visit(s, sc, env) {
    const w = env.at && env.at[1];
    if (!w || !sc.regions || env.fr[1] < 0.3) return;
    s.regSeen = s.regSeen || [];
    for (let i = 0; i < sc.regions.length; i++) {
      if (!(w[i] > 0.35) || s.regSeen.includes(i)) continue;
      const r = sc.regions[i];
      s.regSeen.push(i);
      say(s, 'grow', `You are in the ${r.name}. ${r.tag}.`, r.bio);
      if (r.emr) emr(s, 'note', r.emr, r.bio);
    }
  }

  // env, from the scene each tick:
  //   fr      fraction of the colony in [surface, tissue, blood]
  //   push    0..1, how hard the player is pressing into the barrier or host cells
  //   hunker  0..1, the player has stopped and gone dormant
  //   hold    0..1, how much of the surface population is touching the lining, not floating
  //   at      where along the body: [surface shares, tissue shares], one number per region
  //   iron    0..1, how much iron the colony is sitting on (released by killing host cells)
  function tick(s, dt, env) {
    if (s.over || dt <= 0) return null;
    const sc = SC[s.scen], org = ORGS[s.org];
    const before = { pop: s.pop, health: s.health, deepest: s.deepest };
    s.t += dt;
    const f = dt / DAY;                                   // this tick as a fraction of a day
    s.fr = env.fr; s.layer = env.fr[2] > 0.3 ? 2 : env.fr[1] > 0.4 ? 1 : 0;
    s.deepest = Math.max(s.deepest, s.layer);
    const inside = env.fr[1] + env.fr[2];
    // Everything that comes for you arrives in the blood — phagocytes, complement, antibody,
    // the drug — and so does your food. Where no vessel runs, none of it reaches you.
    const perf = clamp(env.perf === undefined ? 1 : env.perf, 0, 1);
    const here = (k, layer) => regionMix(s, env, k, layer);
    s.regRoom = here('room', 1);
    const deliver = (0.18 + 0.82 * perf) * here('reach', 1);   // immune and drug delivery
    visit(s, sc, env);
    const feed = 0.45 + 0.55 * perf;                     // nutrient and oxygen supply

    // Getting into the blood does not move you: it scatters you. Almost every cell in the
    // circulation is cleared, but a few lodge somewhere distant and start a second focus
    // there, while the one you came from carries on growing. That is metastatic infection.
    let seeded = null;
    const mets = METS[s.org] || [];
    // blood cultures: the lab sees bacteraemia before anyone sees a metastatic focus
    if (env.fr[2] > 0.03 && !s.bcDrawn) {
      s.bcDrawn = s.t;
      lis(s, 'collected', 'Blood culture \u00d7 2 sets collected, peripheral and from the line.',
        'Two sets from separate sites is the standard, because one positive bottle can be a skin contaminant and two matching sets usually cannot. Volume matters more than anything else: bacteraemia is often only one to ten colony-forming units per millilitre.');
      emr(s, 'order', 'Blood cultures \u00d7 2 ordered \u2014 rigors and fever spike.', '');
    }
    if (s.bcDrawn && !s.bcPos && s.t - s.bcDrawn > 0.55 * DAY) {
      s.bcPos = true;
      lis(s, 'positive', `Blood culture: BOTTLE FLAGGED POSITIVE \u2014 ${GRAM_TXT[org.gram][org.shape]} on direct smear.`,
        'A positive blood culture changes everything about the patient\u2019s management: it means organisms are circulating, not just sitting in a wound. The first clue is the Gram stain off the flagged bottle, hours before the organism is named.');
      emr(s, 'note', 'Bacteraemia confirmed. Source control and echocardiography requested; antibiotics escalated.', '');
    }
    if (env.fr[2] > 0.05 && s.pop > BLOOD_POP && s.seeds.length < mets.length) {
      s.bactT += dt;
      s.seedP += env.fr[2] * (0.55 + 0.45 * clamp(s.pop - BLOOD_POP, 0, 2))
        * (has(s, 'adhesin') ? 1.3 : 1) * (has(s, 'capsule') ? 1.25 : 1) * f * 1.7;
      if (s.seedP >= 1) {
        s.seedP = 0;
        seeded = mets[s.seeds.length];
        s.seeds.push(seeded.key);
        say(s, 'host', `A circulating cell has lodged in the ${seeded.name.toLowerCase()}. ${seeded.dx}.`, seeded.bio);
        emr(s, 'note', `${seeded.dx} \u2014 new focus at the ${seeded.name.toLowerCase()}, presumed haematogenous from the ${String(sc.zones[2]).toLowerCase()}.`, '');
      }
    }

    // active abilities run on real seconds
    for (const k in s.ab) { if (s.ab[k].t > 0) s.ab[k].t = Math.max(0, s.ab[k].t - dt); if (s.ab[k].cd > 0) s.ab[k].cd = Math.max(0, s.ab[k].cd - dt); }
    const shield = s.ab.shield.t > 0 ? 1 : 0;
    const bursting = s.ab.burst.t > 0 ? 1 : 0;
    const hunker = Math.max(env.hunker || 0, shield);

    doctor(s, sc, org);

    // each dose arrives as a wavefront that sweeps the tissue
    let wave = null;
    if (s.drugs.length) {
      if (s.waveT > 0) s.waveT = Math.max(0, s.waveT - dt);
      if (s.t >= s.waveNext) { s.waveNext = s.t + 1.25 * DAY; s.waveT = 3.4; s.waves++; s.waveDrug = s.drugs[s.waves % s.drugs.length]; wave = s.waveDrug; }
    } else { s.waveT = 0; }

    const c5a = complement(s, inside);
    const cap = capOf(s);
    const crowd = clamp(1 - Math.pow(s.pop / cap, 4), 0, 1);
    const iron = has(s, 'sidero') ? 1 : 0.72 + 0.28 * clamp(env.iron || 0, 0, 1);
    // a few founders on open surface are not short of food; a crowd of them is
    const founders = 0.4 * clamp(6.2 - s.pop, 0, 1) * s.fr[0];
    const growth = org.base * 2.1 * fitness(s) * iron * crowd * (mixLayer(s.fr, 'food') + founders + s.fr[1] * LAYER.food[1] * (here('food', 1) - 1))
      * (has(s, 'biofilm') ? 0.8 : 1) * (has(s, 'adhesin') ? 1.1 : 1) * (1 - 0.85 * (env.hunker || 0))
      * (1 - 0.5 * shield) * (1 + 1.5 * bursting);

    // C5a is the shout that pulls neutrophils out of the vessel
    const target = clamp((0.1 + 0.085 * (s.pop - 3) + (org.gram === '-' ? 0.08 : 0) + 0.25 * (env.push || 0))
      * mixLayer(s.fr, 'alarm') * (0.4 + 0.85 * c5a) - (has(s, 'qs') && s.pop < 6 ? 0.12 : 0), 0.01, 1);
    s.innate += (target - s.innate) * clamp(f * 2.2, 0, 1);

    const guard = (has(s, 'biofilm') ? 0.6 : 1) * (1 - 0.45 * hunker);
    // phagocytosis needs a handle, so opsonisation drives most of the killing
    // a neutrophil can only take a cell at the edge of a clump, so clustering is itself a defence
    const clumped = org.shape === 'cluster' ? 1 - 0.07 * clamp(s.pop - 5, 0, 3) : 1;
    const innateKill = 1.65 * s.innate * (0.25 + 1.15 * s.c3b) * (has(s, 'toxin') ? 0.55 : 1) * (has(s, 'nuclease') ? 0.8 : 1) * guard * clumped * inside * deliver;
    const macKill = 0.4 * s.mac * guard * deliver;
    const adaptKill = 0.5 * s.adaptive * guard * inside * deliver;

    if (s.adaptiveLock > 0) s.adaptiveLock -= dt;
    else if (s.t >= 4 * DAY) s.adaptive = Math.min(1, s.adaptive + 0.2 * f);

    let drugKill = 0;
    for (const d of s.drugs) drugKill += DRUGS[d].k * 1.5 * efficacy(s, d).e;
    // most of the dose lands in the wavefront, not between doses
    drugKill *= mixLayer(s.fr, 'drug') * (has(s, 'biofilm') ? 0.35 : 1) * (has(s, 'persister') ? 0.6 : 1)
      * (1 - 0.6 * hunker) * (s.waveT > 0 ? 2.3 : 0.5) * deliver;

    // on an open surface you are not attacked, you are simply washed away
    // — unless you are touching the lining. Attachment is what makes a coloniser.
    const hold = clamp(env.hold || 0, 0, 1);
    const wash = sc.flow * here('flow', 0) * 2.8 * s.fr[0] * (1 - 0.9 * hold) * (has(s, 'adhesin') ? 0.25 : 1) * (has(s, 'biofilm') ? 0.5 : 1);

    s.toll.innate += innateKill * f; s.toll.mac += macKill * f; s.toll.adapt += adaptKill * f;
    s.toll.drug += drugKill * f; s.toll.wash += wash * f;
    s.pop = Math.min(cap, s.pop + (growth * (env.fr[0] + (1 - env.fr[0]) * feed) - innateKill - macKill - adaptKill - drugKill - wash) * f);
    s.perf = perf;
    s.loss = { innate: innateKill, mac: macKill, adapt: adaptKill, drug: drugKill, wash: wash };
    if (perf < 0.3 && inside > 0.5 && !s.saidPerf && s.t > DAY) {
      s.saidPerf = true;
      say(s, 'immune', 'There is almost no blood supply here. Nothing can reach you — and nothing feeds you either.',
        'Delivery is the whole story in tissue. Neutrophils leave the circulation at post-capillary venules, complement and antibody are plasma proteins, and an antibiotic can only reach a focus the blood reaches. That is why bone, a heart valve, a biofilm on plastic and the dead centre of an abscess all need weeks of drugs or a surgeon: not because the organism is resistant, but because the dose never arrives. The price you pay for hiding there is that your food does not arrive either.');
    }

    // breaching the barrier: pressing against it, helped by numbers and by sticking to it
    if (env.push && s.breach < 1) {
      const rate = (0.22 + 0.16 * clamp(s.pop - 5, 0, 4)) * (has(s, 'adhesin') ? 1.35 : 1) * (has(s, 'toxin') ? 1.3 : 1) * here('thin', 0);
      s.breach = clamp(s.breach + env.push * rate * f * 6, 0, 1);
      if (s.breach >= 1 && before.deepest === 0) say(s, 'grow', `You are through the ${sc.zones[1]}. Beyond it there is food and room — and the immune system.`, 'Crossing an epithelial barrier is the step that turns colonisation into infection. It is also a population bottleneck: only a small fraction of the cells pressing against a surface ever get through it.');
    }

    // spontaneous resistance: selected from the population you already have, not caused by the drug
    if (s.drugs.includes('cipro') && efficacy(s, 'cipro').e > 0 && rand(s) < 0.14 * Math.max(0, s.pop - 5) * f) {
      const nxt = !has(s, 'gyrA') ? 'gyrA' : !has(s, 'parC') ? 'parC' : null;
      if (nxt) {
        s.traits.push(nxt);
        say(s, 'hgt', `A ${traitFor(org, nxt).gene} mutant was already hiding among your 10^${s.pop.toFixed(0)} cells. Ciprofloxacin killed its siblings and it took over.`, 'Antibiotics do not create resistance mutations; they select the rare ones already there. A colony of 10⁹ contains them before the first dose is given.');
      }
    }

    const crowded = s.pop >= 7;
    const dmg = Math.max(0, s.pop - 5) * 4 * (has(s, 'toxin') ? 1.6 : 1) * (has(s, 'qs') && crowded ? 1.5 : 1)
      * (mixLayer(s.fr, 'dmg') + s.fr[1] * LAYER.dmg[1] * (here('harm', 1) - 1)) * (1 + 0.6 * (env.push || 0)) * (1 + 0.8 * bursting)
      * (1 + seedSum(s, 'dmg'));
    const sepsis = s.fr[2] > 0.3 && org.gram === '-' ? 3.2 : 0;
    const nephro = s.drugs.includes('colistin') ? 3 : 0;
    // what you destroy locally accumulates as a lesion; the patient falls ill from the lesion,
    // not from the colony directly, so there is a visible lag between invading and illness
    // ground you have left starts to heal, so easing off really does buy the patient time
    const repair = 1.6 + 3 * s.fr[0];
    s.lesion = clamp(s.lesion + (dmg - repair) * f, 0, 100);
    const systemic = s.lesion * 0.25 + sepsis + seedSum(s, 'kill');
    const regen = 5 * (0.35 + 0.65 * (s.health / 100));
    s.harm = systemic + nephro - regen;          // net: what the host-health readout is doing
    s.health = clamp(s.health - s.harm * f, 0, 100);
    s.damage = Math.max(s.damage * (1 - 0.1 * f), 100 - s.health);
    if (sepsis && rand(s) < 0.5 * f) say(s, 'host', 'Endotoxin in the blood: the patient is in septic shock.', 'Lipid A from the Gram-negative outer membrane triggers TLR4 and a cytokine storm. Killing the host this way ends your own chances with it.');

    const symptomatic = 0.3 + 1.1 * clamp((100 - s.health) / 100, 0, 1) + 0.9 * clamp(s.lesion / 100, 0, 1);
    if (s.pop > 5.2) s.trans = Math.min(100, s.trans + (s.pop - 5.2) * org.trans
      * (1 + (has(s, 'toxin') ? 0.5 : 0) + (has(s, 'adhesin') ? 0.3 : 0)) * (has(s, 'biofilm') ? 0.5 : 1)
      * (s.fr[0] * LAYER.shed[0] * here('shed', 0) + s.fr[1] * LAYER.shed[1] * here('shed', 1) + 0.26 * seedSum(s, 'shed')) * symptomatic * SHED * f);

    s.dna += Math.max(3, (s.pop - 3) * 1.7) * (1 + bursting) * f;
    if (!s.draft && s.dna >= s.dnaNeed) s.draft = draftCards(s);

    // the chart fills itself as the patient changes
    s.fever = 36.8 + (100 - s.health) * 0.042;
    const band = s.health > 92 ? 0 : s.health > 70 ? 1 : s.health > 45 ? 2 : 3;
    if (band !== (s.band === undefined ? -1 : s.band)) {
      s.band = band;
      const note = ['Observations within normal limits.',
        `Temperature ${s.fever.toFixed(1)} °C. ${sc.symptoms[0][0]}. Nursing note: patient uncomfortable.`,
        `Temperature ${s.fever.toFixed(1)} °C, tachycardic. ${(sc.symptoms[1] || []).join('. ')}. Inflammatory markers rising.`,
        `Temperature ${s.fever.toFixed(1)} °C, hypotensive. ${(sc.symptoms[2] || []).join('. ')}. Escalated to critical care.`][band];
      if (band) emr(s, 'vital', note, band === 1 ? 'Fever is the host\'s doing, not yours: pyrogenic cytokines reset the hypothalamic set point. It is also the signal that brings the doctor.' : '');
    }

    if (before.deepest < 2 && s.deepest === 2) say(s, 'host', 'You have reached the bloodstream. Hold here and a cell will lodge somewhere distant.', 'The blood itself sheds nothing to the next host and sepsis can kill this one, so bacteraemia looks like a dead end. What it buys you is distance: a few circulating cells survive the spleen and the liver, lodge in a distant organ and start a second focus there. The one you came from does not move — metastatic infection adds sites, it does not relocate.');
    if (s.t >= 4 * DAY && !s.saidAb) { s.saidAb = true; say(s, 'immune', 'Day 4: antibodies arrive, and the classical pathway switches on with them.', 'Antibody takes days because rare B-cell clones must be found and expanded. It then does two jobs at once: it opsonises you directly, and its clustered tails let C1q dock and fire complement from the top of any capsule.'); }
    if (org.gram === '-' && s.mac > 0.25 && !has(s, 'oag') && rand(s) < 0.12 * f) say(s, 'immune', 'Membrane attack complexes are drilling through your outer membrane.', 'C5b-9 assembles a ring that punches through a lipid bilayer. Gram-negatives have an exposed outer membrane and pop; Gram-positives keep theirs under thick peptidoglycan, so they have to be eaten instead.');
    if (before.pop < 6 && s.pop >= 6 && s.deepest === 0) say(s, 'grow', 'A million cells on the surface. Enough to force the barrier, if you press on it.', '');

    if (s.pop <= 1) { s.pop = 0; s.over = { win: false, kind: 'cleared', title: 'Cleared', text: 'The last of your cells is gone. The immune system and the treatment won.' }; }
    else if (s.health <= 0) s.over = { win: false, kind: 'dead', title: 'Dead end', text: 'The patient died before you spread. A pathogen that kills its host too early goes extinct with it.' };
    else if (s.trans >= 100) s.over = { win: true, kind: 'spread', title: 'Transmitted', text: `Your strain reached a new host through ${sc.shed.toLowerCase()} on day ${day(s)}${s.deepest === 0 ? ', without the patient ever being very ill: an asymptomatic carrier' : ''}.` };
    else if (s.t >= LIMIT * DAY) {
      const entrenched = has(s, 'biofilm') && s.trans >= 45;
      s.over = { win: entrenched, kind: 'chronic', title: entrenched ? 'Chronic infection' : 'Stalemate',
        text: entrenched ? 'Two weeks in, you are entrenched in biofilm and still shedding. Nobody is going to get you out.' : 'Two weeks in, neither side has won. You never spread, and you were never cleared.' };
    }
    if (s.over) say(s, s.over.win ? 'win' : 'lose', s.over.title + '. ' + s.over.text, '');

    return { growth, innateKill, macKill, adaptKill, drugKill, wash, dmg, c5a, wave, shield, bursting, seed: seeded, loss: s.loss, perf };
  }

  // What did the killing, and what would have answered it.
  function postmortem(s) {
    const org = ORGS[s.org], t = s.toll;
    if (!s.over) return null;
    const mets = seedsOf(s);
    const spread = mets.length
      ? ` You seeded ${mets.length === 1 ? 'one distant focus' : mets.length + ' distant foci'} from the bloodstream: ${mets.map(m => m.dx.toLowerCase()).join(' and ')}. The focus you started in never moved — metastatic infection adds sites, it does not relocate.`
      : '';
    if (s.over.kind === 'dead') return {
      cause: 'You killed the patient',
      text: `You took them from well to dead in ${day(s)} days${s.deepest === 2 ? ', with endotoxin loose in the blood' : ', all of it from the tissue'}, and you were only ${Math.round(s.trans)}% of the way to a new host. Virulence that outruns transmission is an evolutionary dead end — the strain dies with the person.` + spread
    };
    const rows = [
      ['neutrophils', t.innate, 'Phagocytes did most of the killing, and C3b is the handle they grip. A capsule buries it, factor H switches it off, and a leukocidin kills the cell that comes for you.'],
      ['the membrane attack complex', t.mac, 'C5b-9 drilled straight through your outer membrane. Only Gram-negatives can be lysed this way; a long O-antigen holds the pore too far out to reach the membrane.'],
      ['antibody', t.adapt, 'The adaptive response learned your surface and never forgot it. Switching antigens buys you days; it does not buy them twice.'],
      ['antibiotics', t.drug, 'The drug did most of the killing. A resistance gene moves the MIC; biofilm and persisters do not — they simply let you wait the dose out.'],
      ['being washed away', t.wash, `Nothing killed you. ${org.short} was simply flushed off the surface. Adhesins are what hold you there against flow.`]
    ].sort((a, b) => b[1] - a[1]);
    const total = rows.reduce((a, r) => a + r[1], 0);
    if (total < 0.05) return null;                       // nothing has happened to you yet
    const top = rows[0], pct = Math.round(top[1] / total * 100);
    return s.over.win
      ? { cause: `${pct}% of everything you lost, you lost to ${top[0]} — and you outgrew it anyway`, text: top[2] + spread }
      : { cause: `Lost mostly to ${top[0]} (${pct}% of your losses)`, text: top[2] + spread };
  }

  function resemblance(s) {
    const o = s.org, h = id => s.traits.includes(id);
    const nR = s.traits.filter(id => TRAIT[id].group === 'resist').length;
    if (o === 'saureus') return h('vanA') ? 'VRSA, vancomycin-resistant S. aureus' : h('pbp2a') ? 'MRSA, methicillin-resistant S. aureus' : h('toxin') ? 'A PVL-positive community strain' : 'MSSA, methicillin-susceptible S. aureus';
    if (o === 'sepi') return h('pbp2a') ? 'MRSE, methicillin-resistant S. epidermidis' : h('biofilm') ? 'A device-associated biofilm isolate' : 'A commensal skin isolate';
    if (o === 'ecoli') return h('mcr') && (h('kpc') || h('ndm')) ? 'Pan-resistant E. coli' : h('ndm') ? 'NDM-producing CRE' : h('kpc') ? 'KPC-producing CRE' : h('esbl') ? 'ESBL-producing E. coli, like ST131' : 'A susceptible uropathogenic E. coli';
    if (o === 'paer') return nR >= 4 ? 'XDR P. aeruginosa' : nR >= 3 ? 'MDR P. aeruginosa' : h('biofilm') ? 'A mucoid cystic fibrosis strain' : 'A wild-type P. aeruginosa';
    return h('pbp2a') && h('erm') ? 'Multidrug-resistant pneumococcus, like serotype 19A' : h('pbp2a') ? 'Penicillin-nonsusceptible pneumococcus' : 'A classic encapsulated pneumococcus';
  }

  G.RogueFlora = {
    ORGS, DRUGS, TRAITS, ANTIGEN_COST, DAY, LIMIT, LAYER,
    ABIL, BLOOD_POP, METS, seedsOf, seedSum, traitFor, canEvolve, locked, efficacy, fitness, capOf, stamp, postmortem,
    newGame, tick, buy, switchAntigens, geneOffer, takeGene, resemblance, day,
    answers, abilityReady, useAbility, draftCards, draftPick, draftReroll, draftSkip
  };
})(typeof window !== 'undefined' ? window : globalThis);
