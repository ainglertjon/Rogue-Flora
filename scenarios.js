// Rogue Flora — how an infection starts. A scenario is a place on a patient plus the
// reason an organism is there at all: nearly every infection begins with flora that
// were already on the person, given a breach or a device to get past.
(function (G) {
  // Regions: the board is a journey, and each stretch of it is a different bargain. Every
  // number multiplies a rule in engine.js, and anything left out counts as 1.
  //   surface: shed (spread to a new host), flow (washing off), thin (ease of breaching)
  //   tissue:  food, room, harm (damage done to the patient), shed
  //            reach (how well immune cells and drugs work there, beyond blood supply)
  //   scene:   vasc (how densely vessels are laid), travel (how fast the colony moves), look
  const region = (name, look, tag, k, bio, emr) => Object.assign({ name, look, tag, bio, emr: emr || '' }, k);
  const SCENARIOS = {
    wound: {
      id: 'wound', name: 'Surgical wound', when: 'Day 3 after an operation',
      lining: 'skin', lumen: 'air', flow: 0.42,
      blurb: 'A clean incision closed three days ago. The dressing has been off for an hour.',
      how: 'Nothing arrives from outside. The skin around the cut carries its own flora, and a cut is a door.',
      bio: 'Most surgical-site infections are caused by the patient’s own skin flora, seeded at the time of the operation. That is why the skin is prepared with chlorhexidine and why prophylaxis is given in the hour before the knife, not after.',
      zones: ['wound surface', 'epidermis', 'soft tissue', 'bloodstream'],
      regions: [
        region('wound bed', 'cells', 'Sheds best · well defended', { shed: 1.6, flow: 1.0, harm: 0.8, room: 0.9 },
          'An open wound drains, and what drains out of it reaches hands, dressings and the next patient. The healing floor of a wound is packed with new capillaries, so it is also where neutrophils arrive fastest.'),
        region('subcutaneous fat', 'fat', 'Little blood · hard to reach', { shed: 0.8, vasc: 0.5, harm: 0.8, room: 1.2 },
          'Fat is poorly supplied with blood. That is one reason wound infection is commoner in obese patients, and why the dose of cefazolin before surgery goes up with body weight.',
          'Swelling and warmth now extend beyond the wound edge. Margin marked in pen.'),
        region('fascial plane', 'fascia', 'Fast travel · little blood', { shed: 0.5, vasc: 0.4, travel: 1.9, food: 0.85, harm: 1.25 },
          'Fascia is a flat sheet with few vessels and nothing to stop you sliding along it. Infection that gets into this plane can outrun the redness on the skin above it. That is necrotising fasciitis, and its treatment is surgery first, because drugs cannot reach tissue with no blood supply.',
          'Pain far worse than the wound looks. Surgeon called to review now.'),
        region('deep muscle', 'muscle', 'Rich food · harms fast · sheds little', { shed: 0.35, vasc: 1.5, food: 1.3, harm: 1.1, room: 1.6 },
          'Muscle has one of the best blood supplies in the body, which makes it hard to infect: primary muscle abscesses are uncommon. When they do happen, S. aureus is the usual cause. There is plenty to eat, and no way out to a new host.',
          'Deep muscle pain and tenderness. MRI requested to look for an abscess.')
      ],
      route: ['Wound surface', 'Soft tissue', 'Bloodstream'],
      symptoms: [['Edges a little red'], ['Swelling, pus and pain', 'Fever'], ['Bacteraemia', 'Risk of endocarditis']],
      specimen: 'Wound swab',
      shed: 'Pus and contact with hands',
      empiric: ['cefazolin'],
      orgs: {
        saureus: 'Lives in the nose of about a third of people and on the skin of most. It is the organism surgeons fear in a wound.',
        sepi: 'The most abundant resident of human skin. Harmless on the surface; a problem the moment it is carried through it.'
      }
    },
    catheter: {
      id: 'catheter', name: 'Urinary catheter', when: 'Day 5 with an indwelling catheter',
      lining: 'uro', lumen: 'urine', flow: 0.7,
      blurb: 'A catheter has been draining the bladder for five days.',
      how: 'Gut flora reach the skin around the urethra and track up the outside of the tube, where urine flow cannot wash them away.',
      bio: 'Catheter-associated urinary infection is the commonest hospital-acquired infection. The tube defeats the bladder’s main defence, which is simply flushing: it holds a path open and gives biofilm a surface that no immune cell can reach.',
      zones: ['bladder lumen', 'bladder lining (urothelium)', 'urinary tract wall', 'bloodstream'],
      regions: [
        region('bladder wall', 'cells', 'Sheds best · strong flow', { shed: 1.35, flow: 1.15, harm: 0.75, room: 0.8 },
          'Everything that comes off the bladder wall leaves in the urine, into the drainage bag and onto the hands that empty it. The same flow is the bladder’s main defence.'),
        region('trigone', 'cells', 'Pooled urine · worn lining', { shed: 1.05, flow: 0.6, thin: 1.6, harm: 0.9 },
          'The trigone is the smooth triangle at the bladder floor, where the catheter balloon rests. The drainage holes sit above the balloon, so a pool of urine never drains, and the lining under it is rubbed raw.',
          'Bladder spasms and discomfort around the catheter.'),
        region('ureteric orifice', 'fascia', 'Jets of urine · little blood', { shed: 0.75, flow: 1.6, vasc: 0.5, travel: 1.4, food: 0.9 },
          'Each ureter squirts urine into the bladder in pulses. Reaching the kidney means climbing against that. P fimbriae grip the wall, and bacterial products slow the muscle that does the pumping.'),
        region('renal pelvis', 'tubule', 'Weak immune cells · harms fast', { shed: 0.45, reach: 0.7, food: 1.2, harm: 1.6, room: 1.4 },
          'Deep in the kidney the tissue is salty and short of oxygen, and both blunt phagocytes and complement. Far fewer bacteria are needed to start an infection here than in the outer kidney. Losing kidney is dangerous for the patient, so this ground kills.',
          'Flank pain with tenderness over the kidney. Possible pyelonephritis.')
      ],
      route: ['Bladder', 'Kidney', 'Bloodstream'],
      symptoms: [['Cloudy urine'], ['Flank pain', 'Fever and chills'], ['Urosepsis', 'Low blood pressure']],
      specimen: 'Catheter urine specimen',
      shed: 'Urine and the gut reservoir',
      empiric: ['ceftriaxone'],
      orgs: {
        ecoli: 'The dominant Gram-negative of the gut, and the cause of most urinary infections. It only has to travel a few centimetres.',
        paer: 'Lives on wet hospital surfaces and in sink traps, and colonises catheters and tubing readily.'
      }
    },
    vent: {
      id: 'vent', name: 'Ventilated airway', when: 'Day 6 on a breathing tube',
      lining: 'cili', lumen: 'air', flow: 0.45,
      blurb: 'A breathing tube has been in place for six days in intensive care.',
      how: 'The tube holds the vocal cords open and stops the cough. Secretions pool above the cuff and trickle down into lung that is normally kept clear.',
      bio: 'Ventilator-associated pneumonia follows from defeating mechanical defences: no cough, a damaged mucus escalator, and a plastic surface for biofilm leading straight past them. Within days the mouth flora of a ventilated patient shift towards hospital Gram-negatives.',
      zones: ['airway (breathing tube)', 'airway lining', 'lung tissue (alveoli)', 'bloodstream'],
      regions: [
        region('around the cuff', 'cells', 'Sheds best · pooled secretions', { shed: 1.35, flow: 0.65, harm: 0.7, room: 0.8 },
          'Secretions pool above the inflated cuff, where no cough can shift them. Every suction pass carries some out to tubing, gloves and the next bed. Tubes with a drain above the cuff exist for exactly this reason.'),
        region('main bronchus', 'cells', 'Cilia sweep you out', { shed: 1.1, flow: 1.5, travel: 1.3, harm: 0.9 },
          'The mucociliary escalator still works here, carrying mucus upward towards the throat. It moves you towards the exit, and off the lining.',
          'Thicker, discoloured secretions on suction.'),
        region('segmental bronchus', 'plug', 'Mucus plugs · drugs reach poorly', { shed: 0.7, flow: 0.6, vasc: 0.6, reach: 0.7, food: 0.9 },
          'A smaller airway can plug with mucus. Behind the plug there is little oxygen, neutrophils struggle to move and antibiotics penetrate badly. P. aeruginosa in cystic fibrosis is this situation made permanent.',
          'One segment has collapsed on chest X-ray. Mucus plugging suspected.'),
        region('alveolar sacs', 'alveoli', 'Rich food · harms fast', { shed: 0.5, vasc: 1.5, food: 1.3, harm: 1.5, room: 1.6 },
          'Alveoli are air sacs wrapped in capillaries, with a wall thin enough for oxygen to cross. There is food and room everywhere, and every sac that fills with pus is one the patient cannot breathe with.',
          'Oxygen requirement rising. New shadowing on chest X-ray.')
      ],
      route: ['Airway', 'Lung tissue', 'Bloodstream'],
      symptoms: [['More secretions on suction'], ['Pneumonia on X-ray', 'Falling oxygen'], ['Bacteraemia', 'Septic shock risk']],
      specimen: 'Endotracheal aspirate',
      shed: 'Respiratory secretions and equipment',
      empiric: ['cipro'],
      orgs: {
        paer: 'Thrives on damp equipment and in the airway of anyone ventilated for long. Resistant to much of the formulary before treatment even starts.',
        saureus: 'Carried in the nose, and the commonest Gram-positive cause of pneumonia on a ventilator.'
      }
    },
    cold: {
      id: 'cold', name: 'After a head cold', when: 'Day 4 of a viral infection',
      lining: 'cili', lumen: 'air', flow: 0.6,
      blurb: 'An influenza-like illness that started four days ago, now with a new fever.',
      how: 'Nothing new arrives. The virus has stripped the ciliated lining, and flora already living in the nose descend into lung that can no longer clear them.',
      bio: 'Bacterial pneumonia after a respiratory virus is a classic sequence: the virus kills ciliated cells, exposes receptors the bacterium binds, and blunts the local response. Most of the deaths in the 1918 influenza pandemic were from the bacterial pneumonia that followed.',
      zones: ['airway', 'airway lining', 'lung tissue (alveoli)', 'bloodstream'],
      regions: [
        region('upper lobe', 'alveoli', 'Sheds best · less blood', { shed: 1.35, vasc: 0.75, harm: 0.75, room: 0.8 },
          'In an upright person the upper lobes drain downhill into the large airways, so what grows here is coughed out readily. Gravity also leaves them with less blood flow than the bases.'),
        region('lingula', 'plug', 'Drains poorly · little flow', { shed: 0.8, flow: 0.55, vasc: 0.7, reach: 0.85 },
          'The lingula is a tongue of the left lung on a long, narrow bronchus. It clears secretions badly, which is why infection tends to linger in it.',
          'Crackles over the left mid-chest.'),
        region('lower lobe', 'alveoli', 'Rich blood and food · harms fast', { shed: 0.75, vasc: 1.5, food: 1.3, harm: 1.4, room: 1.5 },
          'Gravity sends most of the lung’s blood here, and most of what is breathed in by accident as well. It is a classic place for pneumonia to fill a whole lobe.',
          'Bronchial breathing at the left base. Lobar pneumonia on chest X-ray.'),
        region('pleural surface', 'fascia', 'Walled off · sheds almost nothing', { shed: 0.2, vasc: 0.4, reach: 0.6, travel: 1.5, harm: 1.1, room: 1.3 },
          'Outside the lung is a closed space. Pus there is an empyema: drugs penetrate it poorly, neutrophils die in it, and it needs a drain. It is a good place to survive and a hopeless one to spread from.',
          'Dull to percussion at the left base. Ultrasound for pleural fluid requested.')
      ],
      route: ['Airway', 'Lung tissue', 'Bloodstream'],
      symptoms: [['Dry cough'], ['Productive cough, chest pain', 'High fever'], ['Bacteraemia', 'Risk of meningitis']],
      specimen: 'Sputum and blood cultures',
      shed: 'Coughing',
      empiric: ['ceftriaxone', 'azithro'],
      orgs: {
        spneumo: 'Already colonising the nose and throat of many healthy people, above all children. The virus is what lets it descend.',
        saureus: 'Nasal carriage is common, and post-viral staphylococcal pneumonia is severe out of proportion to its frequency.'
      }
    }
  };
  G.RogueScenarios = SCENARIOS;
})(typeof window !== 'undefined' ? window : globalThis);
