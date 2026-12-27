# Yeeha Rodeo

Riding game for LAYA's single "Yeeha". Two stages (club mechanical bull, outdoor rodeo stallion), two looks (Bayonetta, Frazetta), two modes (ride, buck).

Play: the GitHub Pages site. `index.html` holds the game; the riders, horse, crowd and sound sit in `assets/` as small packs, so both have to be deployed together. Opening `index.html` straight from a folder does not work (the browser blocks the packs); use a small web server, or the single-file copy below.

Build (needs `esbuild` and `three` exactly 0.187 in `src/node_modules`; newer versions change how LAYA renders):
- `cd src && python3 build_v.py game.js` writes `index.html`.
- `cd src && python3 build_v.py game.js somewhere/one.html` also writes one file with everything inside, for sending to people.

Models: `python3 src/gen_meshes.py` regenerates the horse, `python3 src/bake_ao.py` (needs trimesh, embreex, numpy) rebakes the contact shading in `src/ao.js`, `tools/rider/` makes the riders. After any of these, rebuild the packs: `MESHOPT=<folder with node_modules/meshoptimizer> node tools/speed/pack.mjs`, then build. The packs come in two sizes: `lo` for phones, `hi` for computers. File names carry a fingerprint, so a returning visitor never mixes old and new.

Speed (v32):
- One rider and one stage load before the menu. The rest arrives while the menu is open (`warm()` in `src/game.js`), so picking only swaps what is ready.
- Models are slimmed by `tools/speed/pack.mjs`. The horse's spots are painted on its corners, so keep the color weight high or they smear.
- Materials share their shaders (`src/detail.js`), still scenery is merged (`src/still.js`), shadows use one simple body per rider.
- On computers the lens blur reads the depth that is already there instead of drawing the stage again (`src/post.js`).
- `src/pace.js` watches the frame time and gives up extras one step at a time on a slow device only. `?lite=1` forces the phone version, `?lite=0` the computer version.

Surfaces: `src/detail.js` adds grain (coat, leather, denim, hair, felt, dirt), baked contact shading, edge light and arena dust. `?fx=0` shows the look without them; `?fx=maps,ao,rim,dust` picks parts.

Before shipping any change to riders or stages, run `PLAYWRIGHT=<folder with node_modules/playwright> node tools/test/swap.mjs`. It taps through every rider switch and fails if any piece of another rider is still on the stage. Riders are kept in memory between picks, so anything a rider wears has to hang on that rider, never on the scene.

The fall (`src/fall.js`): a thrown rider is 18 heavy points joined by bones that bend only the right way. The outermost points of the real skin and clothes (`hull()` in `src/rider.js`) are what touch the ground, so nothing sinks in. `solid()` in `src/game.js` describes what can be landed on: the dirt, the club mat, the padded ring, the animal's back. Hats have their own bone or group and fly off by themselves. After any change to riders, stages or the fall, run `PLAYWRIGHT=<folder> node tools/test/fall.mjs`: it throws every rider on both stages and measures the skin against the floor.
