# Rogue Flora

A turn-based browser game where you play a bacterial infection inside a single patient.

Pick a pathogen (*S. aureus*, uropathogenic *E. coli*, *P. aeruginosa* or *S. pneumoniae*), then evolve virulence factors and antibiotic-resistance genes. The goal is to spread to a new host before complement, neutrophils, antibodies and the doctor's antibiotics clear you, and without killing the patient first.

## Biology it models

- **The complement system as a live mechanic.** The alternative and lectin pathways fire within seconds without any antibody; the classical pathway joins once antibody exists. C3b opsonisation gives neutrophils a handle, C5a is the signal that calls them out of the vessel, and the C5b-9 membrane attack complex lyses Gram-negatives only — Gram-positives have no exposed outer membrane for the pore, so they must be eaten instead.
- **Complement evasion with real proteins.** Staphylococcal SCIN/Efb convertase inhibitors and CHIPS (which plugs C5aR1 so the alarm is never heard), factor H recruitment, long LPS O-antigen that makes C5b-9 assemble too far out to insert, and pseudomonal proteases that cleave C1q, C3 and C5a.
- **Capsule and the vaccine link.** A capsule does not stop C3b forming; it buries it out of reach of neutrophil receptors. Antibody re-decorates the capsule surface and restores phagocytosis, which is exactly what a conjugate vaccine buys.
- **Innate and adaptive immunity.** Neutrophils emerge from the vessel, chase the gradient and engulf. NETs trap bacteria, and a secreted nuclease (staphylococcal nuc, pneumococcal EndA) cuts them loose. Antibodies arrive around day 4.
- **Accurate morphology and growth.** S. aureus divides in alternating right-angle planes and the daughters fail to separate, giving irregular clusters of varying size; S. pneumoniae divides in one plane only, giving lancet-shaped pairs; P. aeruginosa is drawn longer and slimmer (2.8 × 0.5 µm) than E. coli (2.0 × 0.6 µm), with one polar flagellum against E. coli's peritrichous ones.
- **Clinical treatment.** The doctor starts with empiric therapy and switches drugs once culture results come back, escalating toward last-resort agents like meropenem and colistin.
- **Resistance mechanisms.** β-lactamases (blaZ, CTX-M-15), altered targets (mecA/PBP2a, vanA's D-Ala-D-Lac, erm(B) at 23S A2058, cfr at A2503), efflux pumps and mcr-1.
- **Serine vs metallo carbapenemases.** KPC is blocked by avibactam, so ceftazidime–avibactam still works; NDM uses zinc and is not, but it cannot touch aztreonam. The two need different counters.
- **Two-step fluoroquinolone resistance.** One QRDR mutation gives reduced susceptibility only; you need a hit in both gyrase and topoisomerase IV for full resistance.
- **Intrinsic resistance.** For example, vancomycin can't cross a Gram-negative outer membrane.
- **Selection, not induction.** gyrA mutants are already in large populations; ciprofloxacin just selects them.
- **Horizontal gene transfer.** Plasmids arrive by conjugation, transduction and transformation.
- **Fitness costs.** Each trait slows growth, and compensatory mutations reduce that cost.
- **Tolerance vs. resistance.** Persisters and biofilm survive drugs without changing the MIC.
- **The virulence–transmission trade-off.** A pathogen that kills its host too early goes extinct with it.
- **Invasion and its cost.** You start on a body surface, cross the epithelial barrier (a population bottleneck) into deep tissue, and can spill into the bloodstream, which sheds little and risks sepsis.
- **Site-specific histology.** Each barrier is drawn as the tissue it is: stratified squamous epidermis with a keratin layer, bladder urothelium sealed by umbrella cells, and ciliated airway epithelium with goblet cells and a mucus blanket. Dead neutrophils accumulate as pus.
- **A live antibiogram** of your current strain.

The numbers are game simplifications (one turn is a day, and population is counted in powers of ten), but the mechanisms, genes and drug classes are real.

## Run it

Open `index.html` in a browser, or play it at https://ainglertjon.github.io/Rogue-Flora/ once Pages is on. There's no build step and nothing to install.

To publish it with GitHub Pages: Settings → Pages → Deploy from branch → `main` / root. It will then be live at https://ainglertjon.github.io/Rogue-Flora/

## Files

- `engine.js` — game rules (no DOM; can run under Node)
- `game.js` — interface and the canvas microscope view
- `index.html` — page and styles
