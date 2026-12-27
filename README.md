# Yeeha Rodeo

Riding game for LAYA's single "Yeeha". Two stages (club mechanical bull, outdoor rodeo stallion), two looks (Bayonetta, Frazetta), two modes (ride, buck).

Play: the GitHub Pages site. `index.html` holds the game; the riders, horse, crowd and sound sit in `assets/` as small packs, so both have to be deployed together. Opening `index.html` straight from a folder does not work (the browser blocks the packs); use a small web server, or the single-file copy below.

Build (needs `esbuild` and `three` exactly 0.187 in `src/node_modules`; newer versions change how LAYA renders):
- `cd src && python3 build_v.py game.js` writes `index.html`.
- `cd src && python3 build_v.py game.js somewhere/one.html` also writes one file with everything inside, for sending to people.

Models:
- Riders: `tools/rider/`. `tools/rider/crew/tailor.py` cuts the clothes (jacket, denim, collar) and `smile.py` evens the teeth; both use `ras.c`.
- Horse: `tools/horse/`. `shape.py` turns the source model to the game's size and joints, `shade.py` bakes the shade in the folds, `coat.py` paints the dapple gray over the photographed skin, `hair.py` grows the mane and tail and writes `horse.json`.
- Places: `tools/scene/range.py` (rodeo grounds), `club.py` (brick and boards), `lasso.py` (loading rope), `neon.py` (the club's neon signs). `tools/voice/announcer.py` says the names.
- After any of these, rebuild the packs: `MESHOPT=<folder with node_modules/meshoptimizer> node tools/speed/pack.mjs`, then build. The packs come in two sizes: `lo` for phones, `hi` for computers. File names carry a fingerprint, so a returning visitor never mixes old and new.

Speed (v32):
- One rider and one stage load before the menu. The rest arrives while the menu is open (`warm()` in `src/game.js`), so picking only swaps what is ready.
- Models are slimmed by `tools/speed/pack.mjs`.
- Materials share their shaders (`src/detail.js`), still scenery is merged (`src/still.js`), shadows use one simple body per rider.
- On computers the lens blur reads the depth that is already there instead of drawing the stage again (`src/post.js`).
- `src/pace.js` watches the frame time and gives up extras one step at a time on a slow device only. `?lite=1` forces the phone version, `?lite=0` the computer version.

Surfaces: `src/detail.js` adds grain (coat, leather, denim, hair, felt, dirt), baked contact shading, edge light and arena dust. `?fx=0` shows the look without them; `?fx=maps,ao,rim,dust` picks parts.

Before shipping any change to riders or stages, run `PLAYWRIGHT=<folder with node_modules/playwright> node tools/test/swap.mjs`. It taps through every rider switch and fails if any piece of another rider is still on the stage. Riders are kept in memory between picks, so anything a rider wears has to hang on that rider, never on the scene.

The fall (`src/fall.js`): a thrown rider is 18 heavy points joined by bones that bend only the right way. The outermost points of the real skin and clothes (`hull()` in `src/rider.js`) are what touch the ground, so nothing sinks in. `solid()` in `src/game.js` describes what can be landed on: the dirt, the club mat, the padded ring, the animal's back. Hats have their own bone or group and fly off by themselves. After any change to riders, stages or the fall, run `PLAYWRIGHT=<folder> node tools/test/fall.mjs`: it throws every rider on both stages and measures the skin against the floor.

Screens (`src/screens.js`): one marker lettering everywhere, close to the brush in LAYA's logo, on dark hand-cut boxes. Arrows are drawn by hand, never a stock symbol. The lasso on the loading screen follows the real download (`expect()` in `src/data.js`) and closes only when everything is in.

The neon (`src/neon.js`): every sign is a line in `src/neon_art.json`, traced and drawn by `tools/scene/neon.py`. LAYA's logo and lips on the wall are her real artwork; the tubes are bent around them. `show(beat)` is the running order: six scenes of eight beats, on the song's own clock. `hit()` is how the wall answers a trick, a qualified ride and a fall. All of it is three draws. No strobe: tubes ease on and off, and nothing turns on more than about once a second. `node tools/test/neon.mjs` measures that. Upright and sideways screens hang the signs differently (`PLACE`).

Light: the club keeps its first light color (film curve ACES, see `renderer.toneMapping` in `src/game.js`); the outdoor stage uses AgX.

Nothing goes through anything (`src/solid.js`, `src/rider.js`): the animal's barrel is measured once from the real model and `solid(point)` says how far outside it a point is. Every frame, after the pose is set:
- `legs()` bends each leg round the animal, the other leg, the hand on the handle and the horse's own front legs and neck. A knee is a hinge and folds to about 146 degrees.
- `fit()` keeps wrists inside about 60 degrees (more with body weight on them) and elbows inside about 143. When a pose asks for more, the hand turns round what it is holding. A hand on the handle rolls round the bar to follow the forearm.
- `clearOf()` pushes a free hand and what it carries (LAYA's hat, LaTheda's microphone) clear of the animal, the thighs, the shins and the body.
- LAYA's hair slides off her face instead of hanging over it. Chad's hat comes off for the handstand, spins on his boot, and lands back on his head.
After any change to a pose, a rider or an animal run `PLAYWRIGHT=<folder> node tools/test/touch.mjs`. It plays every trick on both stages and lists, in millimeters and degrees, anything that goes into anything else and any joint past a person's range.

Dust (`src/dust.js`): outdoors every hoof that lands throws dust and grains, more when it lands hard. One draw.

Tricks: three tiers for everybody, then one special each, once a ride, earned at 8 seconds: LAYA blows a kiss sidesaddle, Chad lies back and tips his hat, LaTheda goes on air. She says a line the first time and then every third time (`LINES`). The recordings are `src/voice/line_1.m4a` and `line_2.m4a`, made by `tools/voice/lines.py` with a made-up voice. To use her real voice, replace those two files and repack.

The start (`EASE` in `src/game.js`): a long clear warning, a short wait, a small shove for one miss. The warning shortens and the shove grows with the clock. `PLAYWRIGHT=<folder> node tools/test/ease.mjs` rides it with five kinds of pretend player and prints how long each one lasts.

The horse (`src/actors.js`): one skin over sixteen joints. The game still turns one head, one tail and two joints a leg; `flex()` carries that on into the neck, the feet and the hair, and `stand()` keeps the hooves on the dirt.

## Where things come from
- Horse: "Rigged Horse" by Lyndon Daniels, rigged by ChadM, CC0 (opengameart.org/content/rigged-horse). Reshaped, repainted and given new hair here.
- Grounds, brick, boards, denim and leather: Poly Haven, CC0.
- Lettering: Permanent Marker by Font Diner (Apache 2.0).
- Announcer: made with Kokoro (Apache 2.0).
- Bodies: MakeHuman, CC0. 3D engine: three.js, MIT.
- LAYA's logo, lips and song belong to LAYA.
