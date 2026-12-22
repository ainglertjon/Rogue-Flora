# Rogue-Flora

**[Play it](https://ainglertjon.github.io/Rogue-Flora/)** in a browser, on a computer or a phone.

![P. aeruginosa in the airway climbing onto a gloved hand, with the next patient a quarter full beside the body map](docs/screenshot.jpg)

You are the infection. Steer a swarm of bacteria through a whole human body, plant bases in its organs, and move on while the immune system and the hospital deal with the last one. You win by reaching the next patient, so the host has to be ill enough to spread you and alive long enough to do it.

A level takes about 8 to 18 minutes.

## How to play

| | |
|---|---|
| Steer | Hold the mouse or a finger, or use WASD or the arrow keys |
| Plant a base | Hold Space on a dashed ring (costs 12 cells) |
| Travel | Pick a place on the body map, then **Go there** |
| Get out | Meet a carrier at your base while it is there. **F** takes you to it |
| Skills | 1 to 4 |
| Fight a boss | **B** takes you to it. In the PET scan, Q quiets every base in the light's path |
| Make a base lie low | Q beside it, or from the map |
| Chart | C |

- **Bases** grow, feed you genes, make the patient ill, and make noise. Immune squads go to the loudest one. Each of the 25 sites plays differently: bone is a safe house, the lungs are coughed out, the meninges are almost undefended and kill quickly, and the gut is a gene market.
- **Getting out** is how you win. Every base that opens to the outside leaks bacteria toward the next patient, and leaks faster the more ill the host is. Carriers take a lot at once: a gloved hand, a coughing fit, a urine bag or bedpan being emptied. The figure beside the body map fills as you reach the next patient.
- **Your swarm** picks up iron and plasmids, breaks up repair crews, and refills beside a base. Complement coats it while it travels, fastest in the blood.
- **Genes** change what you can do: a toxin blast, a quorum signal to every base, bases that wake again after being wiped out, a fibrin wall that stops the first neutrophils.
- **Levels** are the next patients. Each has a healthier host and a better hospital, and you carry one gene across.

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

## The biology in it

- **Colonisation is not infection.** Nothing in the immune system attacks a base on an outside surface. There, the threat is nursing care.
- **Site and organism match.** Skin flora start in the wound, gut flora on the catheter, airway flora after a cold.
- **Shape and arrangement.** *S. aureus* travels in uneven clusters, pneumococci in capsule-wrapped pairs, and *P. aeruginosa* is longer and thinner than *E. coli*.
- **Complement.** C3b marks every organism for phagocytes. Only Gram-negatives can be burst by the membrane attack complex, and a long O-antigen stops that. A capsule hides you until antibody arrives.
- **Transmission has a route.** Wounds, drips and tubing spread on hands, lungs in coughs, kidneys and bladder in urine, and the gut in stool. Deep sites such as bone or a heart valve reach nobody.
- **Infected tissue** fills with bacteria, swells and bursts. Then it is repaired in the real order: clot, scavenging macrophages, fibroblasts laying collagen, scar.
- **Drugs follow the blood supply.** Each dose spreads from the heart along the vessels, so bone and heart valve are hard to treat.
- **Tolerance is not resistance.** Biofilm and persisters survive a drug without changing the lab result.
- **Some infections have to be taken out.** A CT-guided needle empties a base and leaves enough behind to regrow. If a site is still infected after three days and the patient is still ill, surgeons remove it: the line comes out, the valve is replaced, dead bone is cut away. Biofilm brings them sooner. A base that is already lying low is passed over, but hiding after the order is written does not help. Pneumonia, meningitis and cellulitis have nothing to remove, so drugs have to do it.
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
| `render.js` | WebGL 2: tissue in one fragment shader, everything that moves as lit sprites, then a glow pass. The heart beats, the vessels carry its pulse, and both race as the patient sickens. Falls back to a flat 2D picture |
| `game.js` | Controls, map, chart, genes, levels, sound |
| `test/play.js` | Scripted players that run whole games in Node |

```bash
node test/play.js 5 fair
```

That plays every level with a script that spreads out, reacts slowly and picks cards loosely. The levels are tuned with three such scripts, not with a large group of human players: a careless one wins most early levels and loses most of the late ones, and a careful one usually gets through, losing more bases the higher it climbs.
