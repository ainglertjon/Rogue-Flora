# Rogue-Flora

**[Play it](https://ainglertjon.github.io/Rogue-Flora/)** in a browser, on a computer or a phone.

![A raft of P. aeruginosa in the right lung, neutrophils and macrophages closing in, and infected cells filling with rods](docs/screenshot.jpg)

You are the infection. Steer a swarm of bacteria through a whole human body, plant bases in its organs, and move on while the immune system and the hospital deal with the last one. You win by reaching the next patient, so the host has to be ill enough to spread you and alive long enough to do it.

A level takes about 8 to 23 minutes, and the patient goes home after 30.

## How to play

| | |
|---|---|
| Steer | Hold the mouse or a finger, or use WASD or the arrow keys |
| Plant a base | Hold Space on a dashed ring (costs 12 cells) |
| Travel | Pick a place on the body map, then **Go there** |
| Break into the blood | Push against a red vessel for a few seconds. It takes 14 cells and costs 4 |
| Get out | When a gloved hand, cough, urine bag or bedpan reaches one of your bases, go there and stay in the green ring for 2 seconds. **F** takes you to it |
| Skills | 1 to 4 |
| Fight a boss | **B** takes you to it. In the PET scan, Q quiets every base in the light's path |
| Give a base a role | R beside it (or tap Role), or pick the base on the body map |
| Reservoir on or off | Q beside a base |
| Chart | C |
| Help | H, or the Help button. The game also pauses to explain the first escape, attack, antibiotic and trip through the blood |

- **Bases** grow, feed you genes, make the patient ill, and make noise. Immune squads go to the loudest one. Each of the 25 sites plays differently: bone is a safe house, the lungs are coughed out, the meninges are almost undefended and kill quickly, and the gut is a gene market.
- **Getting out** is how you win. Every base that opens to the outside leaks bacteria toward the next patient, and leaks faster the more ill the host is. Many can leave at once when a gloved hand touches a base, the patient coughs, or a urine bag or bedpan is emptied. The game pauses to explain the first one. The figure beside the body map fills as you reach the next patient.
- **The blood** is the fast road between organs, and it is hard to get into. A base of 45 cells wears a weak spot in the vessel beside it that you can slip through. Time in the blood builds **sepsis**: some of it helps, because an ill patient spreads you faster, but septic shock kills them within minutes.
- **Your swarm** picks up iron and plasmids, breaks up repair crews, and refills beside a base. Complement coats it while it travels, fastest in the blood.
- **Genes** change what you can do: a toxin blast, a quorum signal to every base, bases that wake again after being wiped out, a fibrin wall that stops the first neutrophils. Five **gene pairs** do something extra together, such as biofilm with persisters, and the card tells you when one would complete a pair.
- **Levels** are the next patients. Each has a healthier host and a better hospital, and you carry one gene across.

## The hospital outbreak

Win level 4, or open every level, and one patient is no longer enough. You see a ward of 12 beds from above. Nurses walk their rounds, and when one touches a patient who carries you, you can climb onto their hand. The numbers under each person show where they go next, so you choose whose hand to ride and where to get off. Hold 8 beds for 8 days in total to win. If nothing carries you any more, or day 50 ends, you lose.

- ***S. aureus*** lasts on dry things, so it does well on the shared trolley. ***P. aeruginosa*** dries out fast on hands, but washing at a sink sends it down the drain, where it lives and splashes back.
- A patient can carry you quietly, fall ill (you shed more, but a test is coming) or have you lie low while a bay is swabbed.
- Hands are cleaned with alcohol rub at the bedside or at the sink. Rub kills you outright, while the sink gives *P. aeruginosa* a drain to live in.
- The lab's finds are handled differently. Skin washes clear staph from carriers, but not *P. aeruginosa* reliably, so those carriers are kept apart until they go home.
- Nobody wipes the trolley between patients until seven have been found. That is the hospital's lapse, and the game says so.
- Infection control steps up as the lab finds more patients: alcohol rub at every bed, swab rounds, gloves and single rooms, deep cleans, then one nurse per bay.
- You play with the last strain you evolved, and pick up more genes as you reach more patients.
- The ending draws the outbreak the way a hospital would: which bed carried you when, and whether it got there by hand, trolley or sink.

The ward and its numbers are made up. The starting point, hands cleaned about 40% of the times they should be, comes from a [review of handwashing studies](https://pubmed.ncbi.nlm.nih.gov/20088678/). Real *Pseudomonas* outbreaks have been [traced to a single sink](https://www.cdc.gov/mmwr/volumes/72/wr/mm7231a2.htm), and hospitals that beat resistant bacteria typically [used 7 or 8 measures together](https://www.cdc.gov/infectioncontrol/guidelines/mdro/discussion.html). CDC prefers [alcohol rub unless hands are visibly dirty](https://www.cdc.gov/clean-hands/hcp/clinical-safety/index.html) and wants [shared equipment cleaned between patients](https://www.cdc.gov/infection-control/hcp/core-practices/index.html). For carriers of very resistant *Pseudomonas*, a [European guideline](https://scholarlypublications.universiteitleiden.nl/handle/1887/122485) found too little evidence to recommend any treatment to clear it. [Cefiderocol](https://www.idsociety.org/practice-guideline/amr-guidance/) is the preferred drug when it makes NDM.

## The hospital side

Win level 4, or open every level, and you can switch sides. You run the hospital: one patient, and decisions about when to operate, which drug to give and what to send to the lab. The game pauses for each one, says when teams usually choose it (from case 3, only if you ask), and shows you twice how it went: first in the patient, then in the lab report.

**Case 1** is an infected wound after clean thigh surgery. You find the pus on an ultrasound, focus a microscope to read the Gram stain, and read which drugs work on a culture plate. **The strain can be the last *S. aureus* you evolved.** If you gave it mecA, cefazolin does nothing. If you gave it every resistance gene in the game, daptomycin and ceftaroline still work. Once the pus is out and the fever has gone, you can stop the antibiotic. Picking one the lab ruled out costs the patient side effects and extra days. If they become septic, fluids only buy time for blood tests and an antibiotic.

**Case 2** is a urinary catheter that stayed in for 18 days. The slime (biofilm) on the tube keeps feeding the infection, so the right drug on its own still loses. You decide whether the tube comes out or is swapped, which depends on whether this patient can manage without one, and where to take the urine sample. Here the strain can be the last *E. coli* or *P. aeruginosa* you evolved.

**Case 3** is pneumonia with sepsis. The lab needs two days to say which drugs work, and the patient doesn't have two days, so you treat first and find out later. You read the chest X-ray, look for the pointed pairs of *S. pneumoniae* under the microscope, and check for infected fluid when the fever won't settle. From here on, the game only says what teams usually do if you ask.

**Case 4** is a staph blood infection that another hospital's drug isn't fixing. A drip line is feeding it, and the bacteria have also settled on a heart valve, beside the spine or in a knee. The right drug alone still loses. You take out the line, scan the heart (recommended for every adult with this infection), keep testing the blood, examine the patient for something new, and read a scan to find the hiding place. The place changes each time. The heart valve needs surgery here because the heart is failing and the growth is large; many infected valves never do.

The patients and numbers are made up, and it is not medical advice. Case 1 follows [US guidance on skin and wound infections](https://academic.oup.com/cid/article/59/2/e10/2895845), a [study comparing drugs for ordinary staph](https://pmc.ncbi.nlm.nih.gov/articles/PMC3206863), CDC notes on [MRSA testing](https://www.cdc.gov/mrsa/php/laboratories) and [staph that resists vancomycin](https://www.cdc.gov/staphylococcus-aureus/php/laboratories/), and the 2026 sepsis guidelines. Case 2 follows US guidance on [catheter infections](https://academic.oup.com/cid/article-lookup/doi/10.1086/650482) and [resistant bacteria](https://www.aafp.org/afp/2024/0800/practice-guidelines-resistant-bacterial-infections), and [CDC advice on catheters](https://www.cdc.gov/infection-control/hcp/cauti/summary-of-recommendations.html). Case 3 follows the [2026 sepsis guidelines](https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026), [US guidance on pneumonia](https://www.aafp.org/pubs/afp/issues/2020/0715/p121.html) and a [review of fluid around the lung](https://www.ccjm.org/content/85/8/609). Case 4 follows a [2025 review of staph blood infections](https://pubmed.ncbi.nlm.nih.gov/40193249/), [US guidance on MRSA](https://www.aafp.org/pubs/afp/issues/2011/0815/p455.html) and a [review of when infected valves need surgery](https://pmc.ncbi.nlm.nih.gov/articles/PMC7791243).

## The hospital stops the outbreak

The same ward, from the other side. It opens with the hospital side, and it starts from the outbreak you last caused: same strain, same drain if you lived in one. You can't see who carries it until a swab comes back.

1. **Is it an outbreak?** Compare this month with a normal one.
2. **Who counts as a case?** Too narrow misses the people who feel well. Too wide wastes the first day.
3. **What links them?** Line up twelve recent patients and see what the ones who caught it shared.
4. **Is it the same strain?** Compare gene fingerprints. One changed letter is the same strain. Seven is not.
5. **Stop it** with two team hours a day: alcohol rub, watched hand cleaning, one nurse per bay, swabs, single rooms, gloves, and whatever the source needs.

You win after 14 days with no new case and a last clear round of swabs. Nine new cases close the ward, and so does day 50. Measures aimed only at people never end it, because the source keeps handing it out:

- **A drain** (*P. aeruginosa*) splashes back onto washed hands. Disinfecting it once isn't enough, because the slime grows back. Repeat it, fit a splash guard, or replace the drain.
- **The trolley** (*S. aureus*) has to be wiped between patients, which it should have been all along.

Skin washes are offered for staph carriers only. The ward and its numbers are made up, and it is not medical advice.

## The bosses

Each hospital has one, about a third of the way through. The game pauses to say what it does and how to beat it. While it is there you spread at a third of the speed. Beat it for a gene and +8%, or hold out for 150 seconds and it leaves.

| Level | Boss | Its weakness |
|---|---|---|
| 1 | Maggot therapy | It rests after a lunge, and suffocates if you smother it |
| 2 | Phage therapy | Phages cannot copy themselves in resting cells |
| 3 | The chest drain | It clogs with debris |
| 4 | The last-resort drug | It injures the kidneys, and doctors have to stop |
| 5 | The surgeon | A bleeding vessel hides the field |
| 6 | The giant cell | It chokes on a base too big to swallow |
| 7 | The plasma cell | Its lymph node can be destroyed |
| 8 | The PET scan | It only sees active infection, so go quiet |

## Base roles

A base with 25 cells can take a job, and changing job takes 8 seconds. The host adapts to them.

| Role | What it gains | What it costs | How the host answers |
|---|---|---|---|
| Nursery | Grows and refills you twice as fast | 60% louder, and less harm | Squads and scans go for loud, large bases |
| Toxin factory | 2.5 times the harm, so an ill patient spreads you faster | Slower growth | Surgeons operate once the patient is below 70% |
| Decoy | Three times as loud, so squads go there | Slower growth, spreads nobody | After two squads neutrophils stop responding to it, until it has had 60 seconds of peace |
| Reservoir | Quiet: scans miss it and drugs barely touch it | Barely grows or spreads | If the patient stays ill, doctors search for a hidden source and find a base that has been quiet for 90 seconds |

From level 5 a single room comes free on a known day. Once the patient is behind that door there is nobody left to reach.

## The biology in it

- **Bacteria divide the work.** In one infection some cells grow, some make toxin and a few go dormant. Fast growers make little toxin, and shed wall fragments that give them away.
- **Neutrophils follow formyl-peptides.** Bacteria start their proteins with formyl-methionine, and [neutrophils have a receptor for it](https://pubmed.ncbi.nlm.nih.gov/25791526/). [They stop responding to a signal that never ends](https://pubmed.ncbi.nlm.nih.gov/34140358/), which is why a decoy wears out.
- **Silent sources exist.** In high-risk *S. aureus* blood infection, [most spread-out infections caused no symptoms at the site](https://scholarlypublications.universiteitleiden.nl/handle/1887/4253635) before a whole-body scan found them.
- **Isolation.** [CDC prefers a single room](https://www.cdc.gov/infection-control/hcp/mdro-management/glossary.html) for patients with resistant bacteria. Studies disagree about how much it helps; in the game it is final.

- **Colonisation is not infection.** Nothing in the immune system attacks a base on an outside surface. There, the threat is nursing care.
- **Site and organism match.** Skin flora start in the wound, gut flora on the catheter, airway flora after a cold.
- **Shape and arrangement.** *S. aureus* travels in uneven clusters, pneumococci in capsule-wrapped pairs, and *P. aeruginosa* is longer and thinner than *E. coli*. Colonies follow suit: staphylococci heap up in clumps of every size, rods lie side by side in rafts, and infected cells fill with the shape of the species you chose.
- **Complement, in three steps you can watch.** C3b tags your cells with gold beads, C5a drifts off them and calls neutrophils, and C5b-9 builds ring-shaped pores that burst Gram-negatives. The alternative pathway is always on, the lectin pathway reads surface sugars unless a capsule hides them, and the classical pathway joins in with antibody. Different genes block different steps.
- **Bacteraemia is not sepsis.** Bacteraemia is bacteria in the blood. Sepsis is the body's own response damaging its organs. The game goes through the usual order: shivering and blood cultures, falling blood pressure and rising lactate, then shock that needs noradrenaline. A base on a heart valve feeds it all the time. Gram-negatives cause it faster here, because of endotoxin.
- **Infection beside a vein weakens it.** The weak spots stand for septic thrombophlebitis, one real way a local infection reaches the blood.
- **Transmission has a route.** Wounds, drips and tubing spread on hands, lungs in coughs, kidneys and bladder in urine, and the gut in stool. Deep sites such as bone or a heart valve reach nobody.
- **Infected tissue** fills with bacteria, swells and bursts. Then it is repaired in the real order: clot, scavenging macrophages, fibroblasts laying collagen, scar.
- **Antibiotics go in through a vein, on a timetable.** Each dose enters at the drip in the arm, reaches the heart, then spreads along the vessels, so bone and heart valve are hard to treat. Cefazolin comes every 8 hours, vancomycin every 12, ceftriaxone once a day, and bases regrow in between. The chart keeps a medication administration record (MAR).
- **Tolerance is not resistance.** Biofilm and persisters survive a drug without changing the lab result.
- **Some infections have to be taken out.** A CT-guided needle empties a base and leaves enough behind to regrow. If a site is still infected after three days and the patient is still ill, surgeons remove it: the line comes out, the valve is replaced, dead bone is cut away. Biofilm brings them sooner. A base that is already a reservoir is passed over, but hiding after the order is written does not help. Pneumonia, meningitis and cellulitis have nothing to remove, so drugs have to do it.
- **The hospital works from information.** The first drug is a guess. The specimen goes through Gram stain, growth, identification and a susceptibility report (AST) before the drug is changed, and genes you pick up after that do not show until the next culture. (An *antibiogram* is a hospital's summary of many patients' results, so the game does not use that word for one isolate.)

It is a game. Times are compressed, numbers are tuned for play, and nothing here is medical advice.

## How it is built

Plain HTML, CSS and JavaScript, with no libraries and no build step. Open `index.html`.

| File | What it holds |
|---|---|
| `biology.js` | Organisms, drugs, genes, and which gene defeats which drug |
| `body.js` | The body map, vessels, infection sites, scenarios and levels |
| `boss.js` | The eight boss encounters |
| `engine.js` | The rules: a full simulation with no page attached |
| `render.js` | WebGL 2: tissue in one fragment shader, everything that moves as lit sprites, then a glow pass. The heart beats, the vessels carry its pulse, and both race as the patient sickens. Sepsis leaks colour out of the vessels and mottles the tissue. Falls back to a flat 2D picture |
| `game.js` | Controls, map, chart, genes, levels, sound |
| `hospital.js` | The hospital side's rules, with no page attached. Which drugs work comes from `biology.js` |
| `scenes.js` | What each hospital case looks like and says |
| `ward.js` | The hospital side on screen: ward, chart, decisions and the hands-on tests |
| `outbreak.js` | The outbreak's rules and the ward's floor plan, with no page attached |
| `rounds.js` | The outbreak on screen: the ward from above, the hand you ride, and the ending |
| `map.js` | Draws the ward from above, for both sides of the outbreak |
| `control.js` | The rules for stopping the outbreak, with no page attached |
| `desk.js` | Stopping the outbreak on screen: orders, the line-up, the fingerprints and the ending |
| `test/play.js`, `test/outbreak.js`, `test/control.js` | Scripted players that run whole games in Node |

```bash
node test/play.js 5 fair
```

That plays every level with a script that spreads out, reacts slowly and picks cards loosely. The levels are tuned with three such scripts, not with a large group of human players: a skilled one wins nearly every time, a careful but slow one loses the odd late patient to sepsis, and a careless one loses about a third of its games.
