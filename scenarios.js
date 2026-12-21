// Rogue Flora — how an infection starts. A scenario is a place on a patient plus the
// reason an organism is there at all: nearly every infection begins with flora that
// were already on the person, given a breach or a device to get past.
(function (G) {
  const SCENARIOS = {
    wound: {
      id: 'wound', name: 'Surgical wound', when: 'Day 3 after an operation',
      lining: 'skin', lumen: 'air', flow: 0.42,
      blurb: 'A clean incision closed three days ago. The dressing has been off for an hour.',
      how: 'Nothing arrives from outside. The skin around the cut carries its own flora, and a cut is a door.',
      bio: 'Most surgical-site infections are caused by the patient’s own skin flora, seeded at the time of the operation. That is why the skin is prepared with chlorhexidine and why prophylaxis is given in the hour before the knife, not after.',
      zones: ['wound surface', 'epidermis', 'soft tissue', 'bloodstream'],
      spread: ['wound bed', 'subcutaneous fat', 'fascial plane', 'deep muscle'],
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
      spread: ['bladder wall', 'trigone', 'ureteric orifice', 'renal pelvis'],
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
      spread: ['around the cuff', 'main bronchus', 'segmental bronchus', 'alveolar sacs'],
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
      blurb: 'A influenza-like illness that started four days ago, now with a new fever.',
      how: 'Nothing new arrives. The virus has stripped the ciliated lining, and flora already living in the nose descend into lung that can no longer clear them.',
      bio: 'Bacterial pneumonia after a respiratory virus is a classic sequence: the virus kills ciliated cells, exposes receptors the bacterium binds, and blunts the local response. Most of the deaths in the 1918 influenza pandemic were from the bacterial pneumonia that followed.',
      zones: ['airway', 'airway lining', 'lung tissue (alveoli)', 'bloodstream'],
      spread: ['upper lobe', 'lingula', 'lower lobe', 'pleural surface'],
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
