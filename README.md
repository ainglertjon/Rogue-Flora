# Rogue Flora

A real-time game of within-host bacteriology. You are the bacterium. You have fourteen
in-game days — about four minutes — inside one patient to reach a new host, while their immune
system, a doctor and a hospital laboratory all work against you.

**[Play it](https://ainglertjon.github.io/Rogue-Flora/)** · no install, no build step, one HTML file and two scripts.

![Rogue Flora](docs/screenshot.png)

---

## The idea

Most games about infection are played at the scale of a map. This one is played at the scale
of one person, because that is where the interesting biology is: the complement system firing
within seconds, neutrophils arriving within hours, antibody turning up on day four, and the
whole thing racing a drug chosen before anyone knows what you are.

Nothing is invented for flavour. Every trait, gene, drug and lab result in the game is real,
and the rules are written so that the real thing is also the winning thing.

## How it starts

You choose a **situation** first, then an **organism that plausibly lives there**:

| Situation | How the infection begins | Who starts it |
|---|---|---|
| Surgical wound, day 3 | Skin flora the patient already carried, through a cut | *S. aureus*, *S. epidermidis* |
| Urinary catheter, day 5 | Gut flora tracking up the outside of the tube | *E. coli*, *P. aeruginosa* |
| Ventilated airway, day 6 | The tube defeats the cough; secretions pool and trickle down | *P. aeruginosa*, *S. aureus* |
| After a head cold, day 4 | The virus strips the ciliated lining; nasal flora descend | *S. pneumoniae*, *S. aureus* |

This is the point most games get wrong. Infections do not arrive from nowhere: nearly all of
them start with flora that were already on the person, given a breach or a device to get past.

## How it plays

- **A board about three screens wide.** The cross-section runs much further than the window,
  divided into four named regions — for a wound: the wound bed, subcutaneous fat, the fascial
  plane, deep muscle. The camera travels with the colony, and **How you win** is listed on the
  board so the path is never a guess.
- **Steer the colony.** Click, drag or use the arrow keys to place a rally point. Motile
  organisms swim to it; *S. aureus* and the pneumococcus cannot swim at all, so they spread by
  growing toward it — which feels as different as it should.
- **Spend the tissue and move on.** Host cells you crowd go necrotic and turn ochre, and dead
  tissue feeds nobody — growth falls where you have already been, so the colony has to travel.
  The trail of dead tissue behind you is the map of where you have been.
- **You leave infection behind you.** Cells the advance outruns do not vanish; they settle where
  they are and keep eating that tissue. A cell leaves the board only when something kills it, and
  it leaves by the death that killed it — engulfed by a neutrophil, burst by the drug, lysed by
  complement, or washed off the surface. What you see is what the population bar says.
- **Find a vessel.** Blood is not a river under the floor; it is a tree threaded through the
  tissue — veins rising from below, venules branching off them, capillaries, and a superficial
  plexus arcading just under the lining (the lining itself is avascular, as skin and airway
  epithelium really are). Some stretches of tissue have no vessel at all. A closed vessel wall is
  something you cannot pass.
- **Perfusion is the whole game in tissue.** Neutrophils leave the circulation at post-capillary
  venules, complement and antibody are plasma proteins, the antibiotic arrives in the blood — and
  so does your food. The **Blood supply** readout is how well perfused the ground under you is.
  Sit on a vessel and you grow fast with the immune system on top of you; hide in an avascular
  pocket and almost nothing reaches you, including dinner. Under a drug you cannot resist, six
  days in avascular tissue leaves you at 10⁷·⁵ and six days on the vessels leaves you at
  10⁴·³ — three logs, and the reason a bone, a valve, a prosthesis and the dead centre of an
  abscess all need weeks of drugs or a surgeon.
- **Force the barrier.** On an open surface nothing attacks you, because complement and
  neutrophils are *inside* the tissue. But the surface has almost no room and flow washes you
  off. Build numbers, lean on the lining, and the hole you open is where you come and go.
- **Shuttle.** Tissue has food, room and the entire immune system. Transmission needs both:
  cells on the surface *and* a patient ill enough to cough, drain or leak. Getting ill is what
  you do in the tissue.
- **Destroy tissue, then wait.** Crowding in the tissue destroys it, and the lesion is what
  makes the patient ill — not the colony itself. So the **Tissue damage** meter moves long
  before **Host health** does. That lag is the point: you can be at 10⁷ cells with a patient
  who still looks well, which is roughly how an abscess behaves.
- **Open a vessel, and seed.** Past about 10⁶·⁸ cells a vessel wall will give — thin walls give
  first, so a capillary tears far more easily than a vein. Cells swept through the tear ride the
  circulation, and getting into the blood does not *move* you — it scatters you. Almost every circulating cell is cleared,
  but one lodges somewhere distant and starts a **second focus** there, while the focus you
  came from carries on growing. The blood also sheds nothing to the next host, and for a
  Gram-negative endotoxin starts killing the patient outright, so bacteraemia is a tool with a
  bill attached.
- **Metastatic foci.** Each organism seeds the places it really seeds, named on the board with
  its real diagnosis: *S. aureus* into vertebral bone and the aortic valve (osteomyelitis,
  endocarditis), *S. epidermidis* onto the catheter tip and a prosthetic valve, *E. coli* up to
  the renal pelvis and into the portal liver, *P. aeruginosa* into dermal vessels and the
  alveolar bed (ecthyma gangrenosum, haematogenous pneumonia), *S. pneumoniae* into the meninges
  and the middle ear. Every focus adds room to grow and destroys its own tissue; some of them
  kill fast (a valve, the meninges) and only a few reach the outside world and shed at all (the
  lung, the kidney, the ear). **Click** a focus, or press `F`, to take the reins there — the
  one you leave goes on growing without you. A simulated player that uses the blood this way
  wins 52% of the time against 47% for one that never leaves the tissue, a little faster, and
  occasionally kills the patient doing it.
- **Blood cultures.** The moment cells are circulating the LIS draws two sets, and the bottle
  flags positive about half a day later with a Gram stain off the direct smear — hours before
  the organism is named. That is what turns a wound infection into a different illness.
- **Three abilities**, on cooldown: `1` biofilm shield, `2` switch antigens, `3` burst divide.
- **Mutation draft.** Each time the DNA meter fills the game pauses and offers three real
  mutations from that organism's own biology, with the fitness cost stated. Reroll for 5 DNA.

## The other side

**Complement**, firing from second one and running the whole game:

- Alternative and lectin pathways need no antibody at all; the classical pathway joins on day 4.
- **C3b** builds on your surface and is the handle a neutrophil grips. No C3b, no phagocytosis.
- **C5a** is the recruitment signal — not C3a, which barely moves human neutrophils.
- **C5b-9**, the membrane attack complex, lyses Gram-negatives only. Gram-positives keep their
  membrane under thick peptidoglycan, so they have to be eaten instead.
- A capsule does not stop C3b, it *buries* it. Antibody re-decorates the outside and restores
  phagocytosis — which is exactly why conjugate vaccines work.

**The doctor** telegraphs everything, so you can play around it. `FEVER → CEFAZOLIN IN 11s`
gives you time to raise a biofilm. Each dose arrives as a visible wavefront, and the drug
switches when the laboratory tells them to switch.

**The hospital record** is the game log, in two tabs:

- **EMR** — observations, nursing notes and medication orders, timestamped, as the patient
  deteriorates and the team reacts.
- **LIS** — the specimen's life: collected → Gram stain → growth at 24 h → organism identified
  → susceptibility panel final. The Gram stain posts within the hour; susceptibilities take two
  days. That lag *is* why the first drug is a guess, and you watch your own resistance genes
  appear as S/I/R on a panel that then drives the next thing the doctor does.

## What it teaches, by being the rules

- Every trait costs growth. You cannot take all of them.
- Antibiotics do not *cause* resistance mutations; they select rare ones already present. The
  bigger your population, the sooner a *gyrA* mutant is already among you.
- Resistance also arrives horizontally — conjugation, transduction, transformation — as free
  DNA you choose to swim into.
- Biofilm and persisters are **tolerance, not resistance**. They survive the wave and the
  susceptibility report still comes back susceptible. ("Antibiogram" is reserved for the
  unit- or hospital-level cumulative summary, not one isolate's panel.)
- Fluoroquinolone resistance takes two steps: one QRDR mutation reports intermediate.
- KPC and NDM are both carbapenemases and need different answers: avibactam inhibits KPC and
  does nothing to NDM, which in turn cannot touch aztreonam.
- Killing the host is losing. Sepsis and bacteraemia are mostly accidents of overgrowth, and
  they end your lineage with the patient.

Morphology is drawn from the real cell: *P. aeruginosa* 2.8 × 0.5 µm and visibly slimmer than
*E. coli*'s 2.0 × 0.6, one polar flagellum against peritrichous ones; staphylococci dividing in
alternating right-angle planes into irregular clusters of 3 to 20-odd; pneumococci as lancet
diplococci.

## Difficulty

Balanced by simulation, not by feel: 80 seeded games per scenario/organism pair, played by a
scripted opponent that shuttles, shields and drafts sensibly.

| Pair | Win rate | Pair | Win rate |
|---|---|---|---|
| Wound / *S. aureus* | 69% | Cold / *S. aureus* | 51% |
| Vent / *S. aureus* | 54% | Vent / *P. aeruginosa* | 49% |
| Cold / *S. pneumoniae* | 51% | Catheter / *E. coli* | 36% |
| Wound / *S. epidermidis* | 50% | Catheter / *P. aeruginosa* | 35% |

Overall 49%, mean run length 224 seconds. A second sweep in which the same opponent dips into
the circulation to seed metastatic foci wins 55% over 206 seconds, and loses games to killing
the patient — so the blood is a real line of play, better and riskier, rather than either a
trap or a shortcut. Perfusion cuts both ways and the sweep says so: played end to end, an
avascular pocket and a vessel-rich one both land at 49%, the first slower and safer, the second
faster and more exposed.

The Gram-negatives are harder for real reasons —
flow washes them off, the membrane attack complex can actually lyse them, and endotoxin kills
the patient they need alive. Losing is legible: the scene plays the ending out before the card
appears, and the card names which of the five things that were killing you did the most of it.

## Running it

```bash
git clone https://github.com/ainglertjon/Rogue-Flora.git
cd Rogue-Flora
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## The files

| File | What it is |
|---|---|
| `index.html` | The page, the HUD, the overlays and all the styling |
| `scenarios.js` | The four situations: geography, flow, specimen type and why each organism is there |
| `engine.js` | The rules. No DOM anywhere, so it runs under Node and can be simulated |
| `game.js` | The live scene, the controls, the dark-field rendering and the procedural audio |

The engine exports everything it knows, so you can balance it from the command line:

```js
require('./scenarios.js'); require('./engine.js');
const C = globalThis.RogueFlora;
const s = C.newGame('wound', 'saureus');
C.tick(s, 1/12, { fr: [1, 0, 0], push: 1, hunker: 0, iron: 0 });
```

## Licence

MIT.
