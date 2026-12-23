// Rogue Flora — the body. One continuous map: organs, the vessels that join them, and the
// places an infection can take hold. Coordinates are world units; a coccus is about 9 across.
(function (G) {
  const W = 5200, H = 7400;

  // The outline is a union of round-ended limbs: [x1, y1, x2, y2, radius]
  const LIMBS = [
    [2600, 640, 2600, 860, 640], [2600, 1200, 2600, 1800, 330],
    [1950, 2150, 3250, 2150, 560], [2050, 2500, 3150, 2500, 830], [2150, 3400, 3050, 3400, 900], [2150, 4450, 3050, 4450, 780],
    [1250, 2120, 800, 3900, 330], [3950, 2120, 4400, 3900, 330], [1500, 2000, 1950, 2100, 380], [3700, 2000, 3250, 2100, 380],
    [2050, 4900, 1850, 6900, 520], [3150, 4900, 3350, 6900, 520]
  ];
  // look: which tissue the renderer draws. hue: its colour under fluorescence.
  // macs: resident macrophages on patrol.
  const ORGANS = [
    { id: 'brain', name: 'Brain', x: 2600, y: 560, rx: 500, ry: 390, look: 'neuron', hue: [.62, .46, 1], macs: 0 },
    { id: 'nose', name: 'Nose and throat', x: 2600, y: 1210, rx: 270, ry: 240, look: 'cilia', hue: [.36, .86, .84], macs: 0 },
    { id: 'lungL', name: 'Right lung', x: 1960, y: 2400, rx: 470, ry: 690, look: 'alveoli', hue: [.34, .68, 1], macs: 2 },
    { id: 'lungR', name: 'Left lung', x: 3270, y: 2400, rx: 450, ry: 690, look: 'alveoli', hue: [.34, .68, 1], macs: 2 },
    { id: 'heart', name: 'Heart', x: 2720, y: 2640, rx: 265, ry: 320, look: 'muscle', hue: [1, .3, .34], macs: 0 },
    { id: 'liver', name: 'Liver', x: 2030, y: 3480, rx: 600, ry: 300, look: 'lobule', hue: [.95, .5, .26], macs: 4 },
    { id: 'spleen', name: 'Spleen', x: 3420, y: 3420, rx: 270, ry: 280, look: 'pulp', hue: [.86, .3, .66], macs: 3 },
    { id: 'spine', name: 'Spine', x: 2830, y: 3620, rx: 130, ry: 300, look: 'bone', hue: [.86, .88, 1], macs: 0 },
    { id: 'kidL', name: 'Right kidney', x: 1830, y: 4090, rx: 230, ry: 270, look: 'tubule', hue: [1, .52, .5], macs: 1 },
    { id: 'kidR', name: 'Left kidney', x: 3420, y: 4110, rx: 230, ry: 270, look: 'tubule', hue: [1, .52, .5], macs: 1 },
    { id: 'gut', name: 'Gut', x: 2600, y: 4260, rx: 520, ry: 330, look: 'villi', hue: [.98, .66, .34], macs: 1 },
    { id: 'bladder', name: 'Bladder', x: 2600, y: 4900, rx: 330, ry: 220, look: 'cells', hue: [1, .82, .34], macs: 0 },
    { id: 'thigh', name: 'Thigh muscle', x: 2010, y: 5980, rx: 330, ry: 640, look: 'muscle', hue: [1, .34, .36], macs: 1 },
    { id: 'skinL', name: 'Skin of the thigh', x: 1600, y: 5480, rx: 210, ry: 420, look: 'skin', hue: [1, .7, .54], macs: 0 },
    { id: 'femur', name: 'Thigh bone', x: 3260, y: 5820, rx: 170, ry: 620, look: 'bone', hue: [.86, .88, 1], macs: 0 },
    { id: 'knee', name: 'Knee joint', x: 3370, y: 6780, rx: 280, ry: 220, look: 'cells', hue: [.6, .9, .8], macs: 1 },
    { id: 'shin', name: 'Skin of the leg', x: 1840, y: 6980, rx: 330, ry: 230, look: 'skin', hue: [1, .7, .54], macs: 0 },
    { id: 'armL', name: 'Right arm', x: 830, y: 3560, rx: 230, ry: 480, look: 'fat', hue: [1, .86, .5], macs: 1 },
    { id: 'armR', name: 'Left arm', x: 4380, y: 3560, rx: 230, ry: 480, look: 'skin', hue: [1, .7, .54], macs: 0 }
  ];

  // Vessels: polylines between named points. Flow carries you whichever way you steer,
  // because every artery has a vein running beside it.
  const V = [
    { r: 92, p: [[2720, 2640], [2640, 2260], [2600, 1920]] },                                   // aortic arch
    { r: 70, p: [[2600, 1920], [2540, 1600], [2380, 1330], [2300, 1010], [2420, 720]] },        // carotid
    { r: 46, p: [[2540, 1600], [2700, 1420], [2740, 1230]] },                                   // to the nose
    { r: 72, p: [[2720, 2640], [2440, 2480], [2180, 2350], [1960, 2180]] },                     // pulmonary
    { r: 52, p: [[2180, 2350], [2060, 2620], [2020, 2860]] },
    { r: 72, p: [[2720, 2640], [2980, 2500], [3180, 2380], [3300, 2180]] },
    { r: 52, p: [[3180, 2380], [3230, 2640], [3220, 2860]] },
    { r: 96, p: [[2720, 2640], [2640, 3040], [2580, 3420], [2560, 3820], [2600, 4300], [2600, 4640]] }, // descending aorta
    { r: 64, p: [[2640, 3040], [2400, 3260], [2140, 3420], [1820, 3480]] },                     // hepatic
    { r: 58, p: [[2640, 3040], [2960, 3200], [3200, 3330], [3420, 3400]] },                     // splenic
    { r: 56, p: [[2560, 3820], [2260, 3960], [1860, 4060]] },                                   // renal
    { r: 56, p: [[2560, 3820], [2960, 3990], [3390, 4090]] },
    { r: 44, p: [[2600, 4640], [2600, 4860]] },
    { r: 80, p: [[2600, 4640], [2300, 4900], [2130, 5220], [2060, 5560], [1960, 6050], [1880, 6550], [1850, 6900]] }, // leg
    { r: 44, p: [[2060, 5560], [1860, 5480], [1660, 5470]] },                                   // to the wound
    { r: 80, p: [[2600, 4640], [2900, 4900], [3040, 5220], [3090, 5600], [3180, 6150], [3330, 6720]] },
    { r: 62, p: [[2600, 1920], [2150, 1880], [1640, 1960], [1230, 2250], [1010, 2850], [860, 3300], [810, 3800]] },   // arms
    { r: 62, p: [[2600, 1920], [3050, 1880], [3560, 1960], [3970, 2250], [4190, 2850], [4340, 3300], [4390, 3800]] }
  ];

  // Places an infection can take hold.
  //   cap/grow  room and food     harm  how hard it hits the patient
  //   shed      reaches the next host   surface  outside the body proper: no squads, but nursing care
  //   blood     how well supplied it is: immune cells and drugs arrive through it
  const N = [
    { id: 'wound', way: 'hands', name: 'Surgical wound', org: 'skinL', x: 1570, y: 5470, cap: 100, grow: 1, harm: .25, shed: 1, blood: .7, surface: 1, care: 'DRESSING CHANGE',
      dx: 'Surgical site infection', perk: 'Spreads by pus and hands', bio: 'Most surgical-site infections come from the patient’s own skin flora, carried in at the time of the operation.' },
    { id: 'bladder', way: 'urine', name: 'Bladder wall', org: 'bladder', x: 2600, y: 4960, cap: 100, grow: 1.05, harm: .25, shed: 1, blood: .6, surface: 1, care: 'CATHETER CHANGE',
      dx: 'Catheter-associated infection', perk: 'Spreads in the urine', bio: 'A catheter defeats the bladder’s main defence, which is simply flushing.' },
    { id: 'nose', way: 'cough', name: 'Nasopharynx', org: 'nose', x: 2560, y: 1180, cap: 100, grow: .95, harm: .15, shed: 1, blood: .5, surface: 1, care: 'NASAL DECOLONISATION',
      dx: 'Nasal carriage', perk: 'Spreads by coughs and hands', bio: 'Carriage in the nose is where most staphylococcal and pneumococcal infections start, and where they spread from.' },
    { id: 'throat', way: 'hands', name: 'Above the airway cuff', org: 'nose', x: 2660, y: 1330, cap: 100, grow: 1, harm: .3, shed: 1, blood: .5, surface: 1, care: 'AIRWAY SUCTION',
      dx: 'Tracheobronchitis', perk: 'Spreads on tubing and gloves', bio: 'Secretions pool above the inflated cuff of a breathing tube, where no cough can shift them.' },
    { id: 'ear', way: 'hands', name: 'Middle ear', org: 'brain', x: 2100, y: 980, cap: 65, grow: .9, harm: .3, shed: .5, blood: .35,
      dx: 'Otitis media', perk: 'Quiet, and leaks to the outside', bio: 'The middle ear is a closed box reached up the eustachian tube. Pressure builds, the drum perforates, and the infection vents to the outside.' },
    { id: 'mening', name: 'Meninges', org: 'brain', x: 2820, y: 470, cap: 90, grow: 1.35, harm: 2.4, shed: 0, blood: .3, serum: .04,
      dx: 'Bacterial meningitis', perk: 'Almost undefended. Kills quickly', bio: 'Cerebrospinal fluid has almost no complement and no resident phagocytes, so bacteria grow unopposed. Most of the damage is the inflammation that follows.' },
    { id: 'lungLu', way: 'cough', name: 'Right upper lobe', org: 'lungL', x: 1880, y: 2010, cap: 100, grow: 1.1, harm: .9, shed: .9, blood: 1,
      dx: 'Lobar pneumonia', perk: 'Coughed out: spreads well', bio: 'A lung base sheds with every cough. It also fills air sacs with pus, and each one is lost to breathing.' },
    { id: 'lungLb', way: 'cough', name: 'Right lung base', org: 'lungL', x: 1900, y: 2830, cap: 115, grow: 1.2, harm: 1.1, shed: .7, blood: 1,
      dx: 'Aspiration pneumonia', perk: 'Large, and coughed out', bio: 'Gravity sends most of the lung’s blood to the bases, and most of what is breathed in by accident as well.' },
    { id: 'lungRu', way: 'cough', name: 'Left upper lobe', org: 'lungR', x: 3330, y: 2010, cap: 100, grow: 1.1, harm: .9, shed: .9, blood: 1,
      dx: 'Lobar pneumonia', perk: 'Coughed out: spreads well', bio: 'The whole cardiac output passes through the lungs, so they catch more circulating bacteria than any other organ.' },
    { id: 'lungRb', way: 'cough', name: 'Left lung base', org: 'lungR', x: 3340, y: 2840, cap: 115, grow: 1.2, harm: 1.1, shed: .7, blood: 1,
      dx: 'Pneumonia with effusion', perk: 'Large, and coughed out', bio: 'Pus in the space around the lung is an empyema. Drugs reach it poorly and it needs a drain.' },
    { id: 'valve', name: 'Heart valve', org: 'heart', x: 2820, y: 2560, cap: 60, grow: .8, harm: 1.25, shed: 0, blood: .12,
      dx: 'Infective endocarditis', perk: 'Every 20 s, sends cells to refill your swarm or a weak base', emboli: 1, bio: 'A valve has no blood supply of its own, so no neutrophil can be delivered into the vegetation on it. Every heartbeat throws infected fragments downstream.' },
    { id: 'liver', name: 'Liver', org: 'liver', x: 1700, y: 3500, cap: 130, grow: 1.15, harm: .9, shed: 0, blood: 1.1,
      dx: 'Pyogenic liver abscess', perk: 'Iron store: double DNA', dna: 2, bio: 'Kupffer cells line the liver’s blood channels and strip most bacteria out of the blood. An abscess that survives them sits on the body’s iron store.' },
    { id: 'spleen', name: 'Spleen', org: 'spleen', x: 3540, y: 3530, cap: 90, grow: 1, harm: .8, shed: 0, blood: 1.1,
      dx: 'Splenic abscess', perk: 'Antibody builds half as fast', spleen: 1, bio: 'The spleen filters blood and is where much of the early antibody response is made. People without one are at lifelong risk from encapsulated bacteria.' },
    { id: 'spine', name: 'Vertebra', org: 'spine', x: 2830, y: 3700, cap: 85, grow: .75, harm: .5, shed: 0, blood: .2,
      dx: 'Vertebral osteomyelitis', perk: 'Safe house: few defences get in', bio: 'Vertebrae have sluggish end-arterial flow, so circulating cocci settle there. Bone is walled off from phagocytes and most drugs, which is why treatment takes six weeks.' },
    { id: 'kidL', way: 'urine', name: 'Right kidney', org: 'kidL', x: 1770, y: 4130, cap: 100, grow: 1.1, harm: 1, shed: .55, blood: .85, serum: .4,
      dx: 'Pyelonephritis', perk: 'Spreads in the urine', bio: 'Deep in the kidney the tissue is salty and short of oxygen, and both blunt phagocytes and complement.' },
    { id: 'kidR', way: 'urine', name: 'Left kidney', org: 'kidR', x: 3470, y: 4150, cap: 100, grow: 1.1, harm: 1, shed: .55, blood: .85, serum: .4,
      dx: 'Pyelonephritis', perk: 'Spreads in the urine', bio: 'E. coli usually reaches the kidney by climbing the ureter, gripping the wall with P fimbriae against the flow.' },
    { id: 'gutL', way: 'stool', name: 'Gut wall', org: 'gut', x: 2280, y: 4260, cap: 120, grow: 1.15, harm: .5, shed: .6, blood: .7, genes: 1,
      dx: 'Intra-abdominal infection', perk: 'Gene market: one extra card per draft', bio: 'The gut holds the densest bacterial community known. Resistance genes change hands here on plasmids all the time.' },
    { id: 'thigh', name: 'Thigh muscle', org: 'thigh', x: 2190, y: 6170, cap: 140, grow: 1.35, harm: .55, shed: 0, blood: 1,
      dx: 'Pyomyositis', perk: 'Biggest and fastest growing', bio: 'Healthy muscle has a rich blood supply and is hard to infect. When it does happen, S. aureus is the usual cause.' },
    { id: 'femur', name: 'Marrow of the femur', org: 'femur', x: 3270, y: 5860, cap: 85, grow: .75, harm: .45, shed: 0, blood: .2,
      dx: 'Osteomyelitis', perk: 'Safe house: few defences get in', bio: 'In bone, S. aureus lives in channels narrower than itself, where no neutrophil can follow. Infection can return decades later.' },
    { id: 'knee', name: 'Knee joint', org: 'knee', x: 3455, y: 6850, cap: 85, grow: 1.1, harm: .6, shed: 0, blood: .45,
      dx: 'Septic arthritis', perk: 'Quiet: draws half the attention', quiet: .5, bio: 'Joint lining has no basement membrane, so bacteria slip in from the blood easily. Cartilage starts dying within days.' },
    { id: 'shin', way: 'hands', name: 'Dermal vessels', org: 'shin', x: 1840, y: 7010, cap: 85, grow: .95, harm: .6, shed: .6, blood: .5,
      dx: 'Necrotic skin ulcer', perk: 'Opens to the outside', bio: 'P. aeruginosa invades the walls of small skin vessels and leaves a black ulcer, ecthyma gangrenosum.' },
    { id: 'armL', way: 'hands', name: 'Soft tissue of the arm', org: 'armL', x: 975, y: 3640, cap: 100, grow: 1, harm: .4, shed: .25, blood: .45,
      dx: 'Cellulitis', perk: 'Far from the heart: squads take longer to arrive', bio: 'Fat is poorly supplied with blood, which is one reason antibiotic doses go up with body weight.' },
    { id: 'line', way: 'hands', name: 'Drip line', org: 'armR', x: 4420, y: 3640, cap: 90, grow: .9, harm: .5, shed: .6, blood: .3, plastic: 1,
      dx: 'Line-associated bloodstream infection', perk: 'Plastic: immune cells bite at half strength', bio: 'Plastic has no living surface to defend itself. On a line, a biofilm usually cannot be cleared, and the line has to come out.' },
    { id: 'nodeL', name: 'Armpit lymph node', org: '', x: 1330, y: 2330, cap: 60, grow: .85, harm: .3, shed: 0, blood: .8, node: 1,
      dx: 'Suppurative lymphadenitis', perk: 'Listening post: squads arrive a quarter smaller', bio: 'Lymph nodes are where immune cells are briefed. A node full of pus briefs nobody.' },
    { id: 'nodeR', name: 'Groin lymph node', org: '', x: 3260, y: 5060, cap: 60, grow: .85, harm: .3, shed: 0, blood: .8, node: 1,
      dx: 'Suppurative lymphadenitis', perk: 'Listening post: squads arrive a quarter smaller', bio: 'Lymph from the leg drains through the groin. Swollen groin nodes are often the first thing a patient notices.' }
  ];

  // Source control: how a surgeon takes an infection out for good, where there is something to take out.
  // Pneumonia, meningitis and cellulitis are missing on purpose: there is nothing to cut, so drugs have to do it.
  //   op the alert   order, done the chart   fx what floats up   bed needs no theatre or scanner
  const node = where => ({ op: 'INCISION AND DRAINAGE', fx: 'OPENED AND DRAINED', bed: 1, order: `${where} node has gone soft in the middle: pus. To be opened and drained.`, done: 'Lymph node abscess opened, emptied and packed.',
    bio: 'A node that has turned to pus has lost its circulation. Opening it does more than another week of tablets.' });
  const KIDNEY = { op: 'NEPHROSTOMY', fx: 'KIDNEY DRAINED', order: 'Ultrasound: infected kidney, and it is blocked. Nephrostomy requested.', done: 'Nephrostomy tube placed through the back. Pus drained from the kidney.',
    bio: 'A blocked kidney stops filtering, so little drug reaches the urine behind the blockage. Infected and blocked is one of the few true emergencies in urology.' };
  const SOURCE = {
    line: { op: 'LINE REMOVAL', fx: 'LINE OUT', bed: 1, order: 'Still infected through this line. It comes out today, new access in the other arm.', done: 'Drip line removed. Tip sent to the laboratory.',
      bio: 'Drug levels that are safe in blood do not sterilise a biofilm on plastic. For S. aureus or Pseudomonas the advice is to take the line out, not to treat through it.' },
    valve: { op: 'VALVE REPLACEMENT', fx: 'VALVE REPLACED', order: 'Echo: vegetation still there and the valve is leaking. Cardiac surgeons will operate.', done: 'Infected valve cut out and replaced. Vegetation sent for culture.',
      bio: 'A vegetation has no blood supply, so drug only soaks in from its surface. Up to half of patients with endocarditis need an operation, often before the infection is cured.' },
    spine: { op: 'SPINAL DEBRIDEMENT', fx: 'DEAD BONE REMOVED', order: 'MRI: disc and vertebra being destroyed on treatment. Spinal surgeons will debride.', done: 'Infected disc and dead bone removed, spine fixed with rods.',
      bio: 'Dead bone has no circulation, so nothing given into a vein reaches it. Six weeks of drugs cure many of these. Surgery is for the ones they do not.' },
    femur: { op: 'BONE DEBRIDEMENT', fx: 'DEAD BONE REMOVED', order: 'X-ray: loose piece of dead bone in the femur. Listed for debridement.', done: 'Dead bone removed from the femur. Marrow cavity washed out.',
      bio: 'A sequestrum is a piece of bone cut off from its blood supply. Bacteria in it outlast any course of antibiotics, so it has to be taken out.' },
    liver: { op: 'LIVER DRAIN', fx: 'ABSCESS DRAINED', order: 'Ultrasound: liver abscess no smaller on treatment. Drain requested.', done: 'Drain placed in the liver abscess and left in until it runs dry.',
      bio: 'Drugs get into pus slowly and many work badly there. A drain left in place empties the cavity and lets its walls close.' },
    spleen: { op: 'SPLENIC DRAIN', fx: 'ABSCESS DRAINED', order: 'CT: splenic abscess no smaller on treatment. Drain requested.', done: 'Drain placed in the splenic abscess and left in until it runs dry.',
      bio: 'Surgeons keep the spleen when a drain will do. People without one are at lifelong risk from encapsulated bacteria.' },
    kidL: KIDNEY, kidR: KIDNEY,
    gutL: { op: 'LAPAROTOMY', fx: 'LEAK REPAIRED', order: 'Abdomen rigid, free gas on the X-ray. Theatre booked.', done: 'Hole in the bowel repaired. Abdomen washed out.',
      bio: 'While a hole in the bowel leaks, the bacteria each dose kills are replaced within hours. The hole has to be closed.' },
    lungRb: { op: 'CHEST DRAIN', fx: 'PUS DRAINED', order: 'Ultrasound: pus around the left lung. Chest drain requested.', done: 'Chest drain placed. Pus out, lung re-expanding.',
      bio: 'Pus in the space around the lung is an empyema. It has no circulation of its own, and the lung cannot expand until it is out.' },
    thigh: { op: 'ABSCESS DRAINAGE', fx: 'OPENED AND DRAINED', order: 'MRI: abscess inside the thigh muscle. Theatre booked.', done: 'Muscle abscess opened, washed out and packed.',
      bio: 'The wall round an abscess keeps the infection in and the drug out. Once it is open, the muscle around it heals quickly.' },
    knee: { op: 'JOINT WASHOUT', fx: 'JOINT WASHED OUT', order: 'Knee still hot and swollen on treatment. Washout booked.', done: 'Knee washed out through a camera. Infected lining removed.',
      bio: 'Enzymes from neutrophils digest cartilage, so pus left in a joint destroys it even after the bacteria are dead.' },
    shin: { op: 'DEBRIDEMENT', fx: 'DEAD SKIN REMOVED', bed: 1, order: 'Black, dead skin on the shin. Surgeons will cut it away.', done: 'Dead tissue cut back until the edges bled.',
      bio: 'Bleeding marks living tissue, which is as far as drugs and neutrophils can reach. Everything short of it is removed.' },
    ear: { op: 'GROMMET', fx: 'EAR DRAINED', order: 'Eardrum bulging in spite of treatment. Grommet booked.', done: 'Eardrum opened, pus sucked out, grommet left in.',
      bio: 'A grommet holds the eardrum open so the middle ear can drain. Without one the cut closes within days and the pressure comes back.' },
    nodeL: node('Armpit'), nodeR: node('Groin')
  };

  // How bacteria leave one patient for the next. `carrier` names a moment when a lot can leave at once.
  const WAYS = {
    hands: { name: 'On hands', carrier: 'Gloved hands', it: 'the glove', get: 'climb onto the glove', now: 'A gloved hand is touching your @ base', left: 'left on the glove', bio: 'Hands are the commonest route between patients in a hospital. Gloves carry bacteria as well as skin does if they are not changed, which is why hands are cleaned before and after every patient.' },
    cough: { name: 'In coughs', carrier: 'Coughing fit', it: 'the cough', get: 'get into the cough', now: 'The patient is coughing up your @ base', left: 'coughed out', bio: 'A cough throws out thousands of droplets. Most land within a couple of metres, on surfaces, hands and the next bed.' },
    urine: { name: 'In urine', carrier: 'Urine bag', it: 'the urine bag', get: 'get into the urine bag', now: 'The urine bag from your @ base is being emptied', left: 'left in the urine', bio: 'Urine bags are emptied several times a day. A jug or a glove used for two patients is a known cause of ward outbreaks.' },
    stool: { name: 'In stool', carrier: 'Bedpan', it: 'the bedpan', get: 'get into the bedpan', now: 'A bedpan is taking stool from your @ base', left: 'left in the bedpan', bio: 'The gut is the largest reservoir of resistant bacteria in a hospital, and shared toilets and bedpans pass them on.' }
  };

  const HOME = {                                            // where each organism is at its best
    saureus: ['wound', 'nose', 'shin', 'armL', 'spine', 'femur', 'valve', 'knee', 'thigh'], sepi: ['line', 'valve', 'wound'],
    ecoli: ['bladder', 'kidL', 'kidR', 'gutL', 'liver'], paer: ['throat', 'lungLu', 'lungLb', 'lungRu', 'lungRb', 'shin', 'line', 'ear', 'bladder'],
    spneumo: ['nose', 'ear', 'lungLu', 'lungLb', 'lungRu', 'lungRb', 'mening']
  };

  const SCENARIOS = {
    wound: { id: 'wound', name: 'Surgical wound', when: 'Day 3 after an operation', start: 'wound', specimen: 'Wound swab',
      blurb: 'A clean incision on the thigh, closed three days ago.', shed: 'Pus and contact with hands', symptom: 'Edges a little red', empiric: ['cefazolin'],
      how: 'Nothing arrives from outside. The skin around the cut carries its own flora, and a cut is a door.',
      bio: 'Most surgical-site infections are caused by the patient’s own skin flora. That is why the skin is prepared with chlorhexidine, and why prophylaxis is given in the hour before the knife.',
      orgs: { saureus: 'Lives in the nose of about a third of people. The organism surgeons fear in a wound.', sepi: 'The most abundant resident of human skin. Harmless until it is carried through it.' } },
    catheter: { id: 'catheter', name: 'Urinary catheter', when: 'Day 5 with an indwelling catheter', start: 'bladder', specimen: 'Catheter urine specimen',
      blurb: 'A catheter has been draining the bladder for five days.', shed: 'Urine and the gut reservoir', symptom: 'Cloudy urine', empiric: ['ceftriaxone'],
      how: 'Gut flora reach the skin around the urethra and track up the outside of the tube, where urine cannot wash them away.',
      bio: 'Catheter-associated urinary infection is among the commonest hospital-acquired infections. The tube holds a path open and gives biofilm a surface that no immune cell can reach.',
      orgs: { ecoli: 'The cause of most urinary infections. It only has to travel a few centimetres.', paer: 'Lives in sink traps and on wet surfaces, and colonises tubing readily.' } },
    vent: { id: 'vent', name: 'Ventilated airway', when: 'Day 6 on a breathing tube', start: 'throat', specimen: 'Endotracheal aspirate',
      blurb: 'A breathing tube has been in place for six days in intensive care.', shed: 'Respiratory secretions and equipment', symptom: 'More secretions on suction', empiric: ['cipro'],
      how: 'The tube holds the vocal cords open and stops the cough. Secretions pool above the cuff and trickle down.',
      bio: 'Ventilator-associated pneumonia follows from defeating mechanical defences: no cough, a damaged mucus escalator, and a plastic surface leading straight past them.',
      orgs: { paer: 'Thrives on damp equipment. Resistant to much of the formulary before treatment starts.', saureus: 'Carried in the nose, and a common Gram-positive cause of pneumonia on a ventilator.' } },
    cold: { id: 'cold', name: 'After a head cold', when: 'Day 4 of a viral infection', start: 'nose', specimen: 'Sputum and blood cultures',
      blurb: 'An influenza-like illness that started four days ago, now with a new fever.', shed: 'Coughing', symptom: 'Productive cough', empiric: ['ceftriaxone', 'azithro'],
      how: 'Nothing new arrives. The virus has stripped the ciliated lining, and flora already living in the nose descend.',
      bio: 'Bacterial pneumonia after a respiratory virus is a classic sequence. Most of the deaths in the 1918 influenza pandemic were from the bacterial pneumonia that followed.',
      orgs: { spneumo: 'Already living in the nose and throat of many healthy people, above all children.', saureus: 'Post-viral staphylococcal pneumonia is severe out of proportion to its frequency.' } }
  };

  // The ladder. Winning means reaching the next patient, so each level is the next host:
  // healthier, and looked after by a better hospital.
  //   imm squads  ab antibody speed  heal recovery  rep tissue repair  first seconds to first treatment
  //   lab turnaround  care/scan seconds between (0 = none)  dose drug delivery  iso transmission  room days until a single room is free  combo two drugs at once
  const LEVELS = [
    { scen: 'wound', host: 'Frail, 81, diabetic', hosp: 'Village hospital', imm: .6, ab: .6, ab0: 0, heal: .85, rep: .6, first: 95, lab: 1.5, care: 95, scan: 0, dose: .75, iso: 1,
      note: 'Cultures go to another town by courier, and there is no scanner.', why: 'High blood sugar slows neutrophils and closes small vessels, so wounds heal badly and infections spread.' },
    { scen: 'catheter', host: '74, recovering from a stroke', hosp: 'Rehabilitation unit', imm: .72, ab: .7, ab0: 0, heal: .9, rep: .7, first: 85, lab: 1.3, care: 80, scan: 130, dose: .82, iso: 1,
      note: 'Catheters are changed on a schedule. Scans take a while to arrange.', why: 'Each day a catheter stays in adds about 3 to 7% to the chance of bacteria in the urine.' },
    { scen: 'cold', host: '58, smoker', hosp: 'District hospital', imm: .85, ab: .85, ab0: 0, heal: 1, rep: .8, first: 75, lab: 1.1, care: 78, scan: 110, dose: .9, iso: 1,
      note: 'A laboratory on site and a scanner on call.', why: 'Smoke paralyses the cilia that should sweep bacteria up and out of the airway.' },
    { scen: 'vent', host: '49, sedated after trauma', hosp: 'Intensive care unit', imm: 1, ab: .95, ab0: 0, heal: 1, rep: .9, first: 62, lab: 1, care: 62, scan: 96, dose: 1, iso: .95,
      note: 'One nurse to one patient. Changes are noticed quickly.', why: 'Major injury first over-activates the immune system, then leaves it exhausted for weeks.' },
    { scen: 'wound', host: '35, healthy', hosp: 'Teaching hospital', imm: 1.35, ab: 1.1, ab0: 0, heal: 1.08, rep: 1, first: 55, lab: .8, care: 60, scan: 88, room: 22, dose: 1.05, iso: .92,
      note: 'Infectious-disease specialists. Organisms are named by mass spectrometry.', why: 'MALDI-TOF identifies a colony in minutes. It has cut about a day from the time to the right drug.' },
    { scen: 'catheter', host: '24, fit, spinal injury', hosp: 'Specialist centre', imm: 1.5, ab: 1.2, ab0: 0, heal: 1.12, rep: 1.15, first: 50, lab: .65, care: 54, scan: 80, room: 20, dose: 1.1, iso: .9,
      note: 'Resistance genes are read directly from the blood bottle.', why: 'Rapid PCR panels report genes such as CTX-M and KPC about an hour after a culture turns positive.' },
    { scen: 'cold', host: '29, athlete, vaccinated', hosp: 'University hospital', imm: 1.95, ab: 1.4, ab0: .3, heal: 1.18, rep: 1.3, first: 48, lab: .6, care: 52, scan: 74, room: 17, dose: 1.12, iso: .87,
      note: 'The patient already carries antibody.', why: 'Conjugate vaccines teach B cells to recognise a capsule, so it no longer hides you.' },
    { scen: 'vent', host: '31, healthy, minor surgery', hosp: 'Infection-control reference unit', imm: 2.3, ab: 1.5, ab0: .1, heal: 1.22, rep: 1.4, first: 44, lab: .5, care: 48, scan: 66, room: 16, dose: 1.15, iso: .82, combo: 1,
      note: 'Single rooms, gene sequencing, and two drugs from the start.', why: 'Isolation, hand hygiene and stewardship together do more against resistant outbreaks than any new drug.' }
  ];

  // ---- geometry ----
  function segD(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L));
    return [Math.hypot(px - x1 - dx * t, py - y1 - dy * t), t];
  }
  // smoothed centrelines, with distance along the network from the heart on every point
  const SEGS = [];
  const at = {};
  for (const v of V) {
    const p = v.p, pts = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      for (let k = 0; k < 6; k++) {
        const t = k / 6, t2 = t * t, t3 = t2 * t;
        pts.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    pts.push(p[p.length - 1]);
    let dist = at[p[0].join()] || 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      SEGS.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], r: v.r, d0: dist, L });
      dist += L;
      for (const q of p) if (Math.hypot(q[0] - b[0], q[1] - b[1]) < 1) at[q.join()] = dist;
    }
  }
  function bodyD(x, y) {                                    // negative inside
    let d = 1e9;
    for (const l of LIMBS) {
      const q = segD(x, y, l[0], l[1], l[2], l[3])[0] - l[4], h = Math.max(0, 1 - Math.abs(d - q) / 160);
      d = Math.min(d, q) - h * h * 40;
    }
    return d;
  }
  // nearest vessel: d is the distance to its wall, negative inside
  function vesselAt(x, y) {
    let bd = 1e9, bs = null, bt = 0;
    for (const s of SEGS) {
      if (Math.min(s.x1, s.x2) - x > bd + 100 || x - Math.max(s.x1, s.x2) > bd + 100 || Math.min(s.y1, s.y2) - y > bd + 100 || y - Math.max(s.y1, s.y2) > bd + 100) continue;
      const q = segD(x, y, s.x1, s.y1, s.x2, s.y2), d = q[0] - s.r;
      if (d < bd) { bd = d; bs = s; bt = q[1]; }
    }
    return { d: bd, seg: bs, x: bs.x1 + (bs.x2 - bs.x1) * bt, y: bs.y1 + (bs.y2 - bs.y1) * bt, tx: (bs.x2 - bs.x1) / bs.L, ty: (bs.y2 - bs.y1) / bs.L, r: bs.r, dist: bs.d0 + bs.L * bt };
  }
  function organAt(x, y) {
    let b = null, bd = 1;
    for (const o of ORGANS) { const d = Math.hypot((x - o.x) / o.rx, (y - o.y) / o.ry); if (d < bd) { bd = d; b = o; } }
    return b;
  }
  for (const n of N) { const v = vesselAt(n.x, n.y); n.hd = v.dist; n.vx = v.x; n.vy = v.y; n.vd = v.d; }

  G.RogueBody = { W, H, LIMBS, ORGANS, SEGS, NICHES: N, NICHE: Object.fromEntries(N.map(n => [n.id, n])), HOME, SOURCE, WAYS, SCENARIOS, LEVELS, bodyD, vesselAt, organAt, segD };
})(typeof window !== 'undefined' ? window : globalThis);
