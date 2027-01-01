# Yeeha Rodeo

Riding game for LAYA's single "Yeeha". Two stages (club mechanical bull, outdoor rodeo stallion), two looks (Bayonetta, Frazetta), two modes (ride, be the beast).

Play: the GitHub Pages site. `index.html` holds the game; the riders, horse, crowd and sound sit in `assets/` as small packs, so both have to be deployed together. Opening `index.html` straight from a folder does not work (the browser blocks the packs); use a small web server, or the single-file copy below.

Build (needs `esbuild` and `three` exactly 0.187 in `src/node_modules`; newer versions change how LAYA renders):
- `cd src && python3 build_v.py game.js` writes `index.html`.
- `cd src && python3 build_v.py game.js somewhere/one.html` also writes one file with everything inside, for sending to people.

Models:
- Riders: `tools/rider/`. `tools/rider/crew/tailor.py` cuts the clothes (jacket, denim, collar) and `smile.py` evens the teeth; both use `ras.c`.
- Horse: `tools/horse/`. `shape.py` turns the source model to the game's size and joints, `shade.py` bakes the shade in the folds, `coat.py` paints the dapple gray over the photographed skin, `hair.py` grows the mane and tail and writes `horse.json`.
- Places: `tools/scene/range.py` (rodeo grounds), `club.py` (brick and boards), `lasso.py` (loading rope), `neon.py` (the club's neon signs). `tools/voice/announcer.py` says the names.
- After any of these, rebuild the packs: `MESHOPT=<folder with node_modules/meshoptimizer> node tools/speed/pack.mjs`, then build. The packs come in two sizes: `lo` for phones, `hi` for computers. File names carry a fingerprint, so a returning visitor never mixes old and new.

Speed:
- One rider and one stage load before the menu, and on a phone their files start coming down while the page itself is still arriving. Everything else starts downloading the moment those are in (`ahead()` in `src/game.js`), riders first.
- While the menu or the score card is up, `warm()` gets ready whatever can be tapped next, in small steps. Whatever the player is actually waiting for goes first and at full speed (`rush`), any touch makes the quiet work pause (`hush`), and it all stops the moment a ride starts.
- The slow part of a switch is the graphics chip building programs, so there must be few of them: numbers and names go into a shader as uniforms, never into its text or its cache key. The day look carries the dusk look's four lamps switched off, so both looks share every program; a lamp that is off is skipped. Programs are never thrown away (`keepPrograms()`). `__gl.info.programs.length` counts them.
- A tap in the rider picker answers at once: name, dot and announcer change, no tap is dropped, and the seat is empty until that rider is ready.
- Pictures are unpacked off the main thread and let go once the graphics chip has them (`picture()` in `src/data.js`).
- Models are slimmed by `tools/speed/pack.mjs`.
- Materials share their shaders (`src/detail.js`), still scenery is merged (`src/still.js`), shadows use one simple body per rider.
- On computers the lens blur reads the depth that is already there instead of drawing the stage again (`src/post.js`).
- Links opened from Instagram, Facebook or TikTok run in that app's own browser, where every page layer that changes costs far more than the 3D does. So nothing on the page may change on every frame during a ride. Whatever moves (lean words, marks, swipe hint, finger trail, trick button) is drawn into the game's picture by `src/over.js`; `CUE` stands in for the old page element. Page text is written with `put()`, which skips repeats.
- The ride moves by the time that really went by, handed out in even slices (`makeEven()` in `src/pace.js`). A new size is applied once the browser's bar has settled (`fit()`).
- `?meter=1` shows how the ride really runs on that phone, in that app: go for a ride and read it on the score screen.
- `src/pace.js` watches the frame time and gives up extras one step at a time on a slow device only. Computers with a small built-in graphics chip get the phone version by themselves (`soft` in `src/data.js`). `?lite=1` forces the phone version, `?lite=0` the computer version.

Surfaces: `src/detail.js` adds grain (coat, leather, denim, hair, felt, dirt), baked contact shading, edge light and arena dust. `?fx=0` shows the look without them; `?fx=maps,ao,rim,dust` picks parts.

Before shipping any change to loading, riders or stages, run `PLAYWRIGHT=<folder> node tools/test/switch.mjs`, and again with `ENG=webkit` in front (the iPhone's engine). It taps like somebody in a hurry.

Before shipping any change to what is on the screen during a ride, run `PLAYWRIGHT=<folder> node tools/test/smooth.mjs` and again with `CAP=30`. The usual gap must be about 17 ms, and 33 ms with the cap.

Before shipping any change to riders or stages, run `PLAYWRIGHT=<folder with node_modules/playwright> node tools/test/swap.mjs`. It taps through every rider switch and fails if any piece of another rider is still on the stage. Riders are kept in memory between picks, so anything a rider wears has to hang on that rider, never on the scene.

The fall (`src/fall.js`): a thrown rider is 18 heavy points joined by bones that bend only the right way. The outermost points of the real skin and clothes (`hull()` in `src/rider.js`) are what touch the ground, so nothing sinks in. `solid()` in `src/game.js` describes what can be landed on: the dirt, the club mat, the padded ring, the animal's back. Hats have their own bone or group and fly off by themselves. After any change to riders, stages or the fall, run `PLAYWRIGHT=<folder> node tools/test/fall.mjs`: it throws every rider on both stages and measures the skin against the floor.

A fall is a person, not a rag doll. `tone()` splits the speed of every point into how the whole body travels and turns, which carries on, and what a limb does by itself, which dies away fast, because muscles hold it. In the air the arms are out and the knees up; at the hit everything pulls in (`TUCK`, or hands under the shoulders and legs long when it lands face down); one roll at most; the hips never go over the head and the boots do not fly up. What has come to rest stays put. Wrists and ankles are joints too (`ENDS`): a hand stays in line with its forearm and a boot with its shin, about 15 degrees of give in the air and 40 on the ground, and neither turns faster than a real one. On the way down a hand opens and tips back, so the palm meets the ground and not the fingertips. Chad falls with his hands closed. In the club the mat grips near its edge, so nobody ends up hanging off it. While a rider is in the air the camera looks straight at the body, so the head never leaves the top of the picture; it looks lower, to make room for the score card, only once they are down. `hull()` holds the clothes in both shapes, with the right arm up and with it hanging. The test fails if the hips go 25 cm over the head, a boot goes a meter up after landing, a wrist bends past 50 degrees (63 in the first .2 seconds, which still has the bend they were riding with), a hand or foot whips round, or anything still moves after 2.6 seconds.

 Once down, fingers flatten where they meet the ground (`FLAT` in `limp()`), and LaTheda keeps hold of the microphone, which turns to lie beside the padded ring instead of poking into it.

Screens (`src/screens.js`): one marker lettering everywhere, close to the brush in LAYA's logo, on dark hand-cut boxes. Arrows are drawn by hand, never a stock symbol. The lasso on the loading screen follows the real download (`expect()` in `src/data.js`) and closes only when everything is in.

The neon (`src/neon.js`): every sign is a line in `src/neon_art.json`, traced and drawn by `tools/scene/neon.py`. LAYA's logo and lips on the wall are her real artwork; the tubes are bent around them. `show(beat)` is the running order: six scenes of eight beats, on the song's own clock. `hit()` is how the wall answers a trick, a qualified ride and a fall. All of it is three draws. No strobe: tubes ease on and off, and nothing turns on more than about once a second. `node tools/test/neon.mjs` measures that. Upright and sideways screens hang the signs differently (`PLACE`).

Light: the club keeps its first light color (film curve ACES, see `renderer.toneMapping` in `src/game.js`); the outdoor stage uses AgX.

Nothing goes through anything (`src/solid.js`, `src/rider.js`): the animal's barrel is measured once from the real model and `solid(point)` says how far outside it a point is. Every frame, after the pose is set:
- `legs()` bends each leg round the animal, the other leg, the hand on the handle and the horse's own front legs and neck. A knee is a hinge and folds to about 146 degrees. It starts from a natural riding seat (`SEAT`): thighs down along the animal, shins closing in under its belly, toes forward. Thighs and loose pants press flat against the hide (`SOFT`, `CLOTH`); leather boots do not.
- `fit()` keeps wrists inside about 60 degrees (more with body weight on them) and elbows inside about 143. When a pose asks for more, the hand turns round what it is holding. A hand on the handle rolls round the bar to follow the forearm.
- Arm poses (`ARM` and `LEFT` in `src/rider.js`) say where the wrist is, which way the elbow hangs, and how the hand sits on its forearm: `t` turns the forearm (0 is a hanging arm, thumb on the inside of the elbow; plus shows her the palm, minus turns it away; a real one goes about 80 either way), `b` bends the wrist back, `d` tips it to the little finger's side, which stands a microphone up. `seat()` works out the hand from those, so a hand can't be drawn on backwards. Don't write a hand's direction out by eye.
- When a hand must face further round than a forearm turns, `elbow()` swings the elbow out instead, but never into the body. A free hand gives in after that, and a palm flat on the handle pivots there.
- `paced()` keeps every hand at a real wrist's speed (about 800 degrees a second). Before it, a hand could flip clean round between two pictures when the body went past upside down.
- Hands go round the handle (`src/holds.js`): the bar crosses the palm slantwise, deeper on the little finger's side, so all five fingers get right round it, fitted to each rider's own skin (`tools/rider/hold`). Slant it the other way and the little finger can't reach. A hand that is holding on may only roll about the bar and slant a few degrees; the elbow swings to save the wrist (`fit()`).
- The handle (`BAR` in `src/grip.js`) is where the riders were sculpted to reach. Closer in, the forearm goes through the belly and the wrist folds sideways. `HANDX` puts each hand under its own shoulder.
- Arms stay out of the real body (`SHELL` in `src/rider.js`): rings of points off the jacket, shirt and jeans that move with the spine, and the forearm's own thickness in its sleeve.
- The horse's body gives when it gathers and lands (`squash()` in `src/actors.js`). The seat and the handle ride on it but are never stretched, or the hands would slide off the handle.
- Shoulders are level. The bodies were dressed with the right arm up in the air, so that shoulder used to sit 43 to 58 mm high all the time. Both collarbones now turn down with the arm and up with it (`collar()`, `lift()`), and the right side of the clothes has one more shape for an arm that hangs (`hang`, made by `tools/rider/shoulders/level.py` from the left side folded over). `shoR` is a small extra bone in that shoulder which twists less than the arm below it, as a real one does; the packer adds it. Run `level.py` for each rider, then `tools/speed/pack.mjs`, then build.
- An elbow has weight (`swingTo()`): it swings to where it should be and never jumps there. It hurries only when a slow elbow would fold the wrist. A free hand has weight too (`heavy()`), and is steered by how far round the body it is, so it goes round her and never through her. Letting go: the fingers open first, then the hand leaves.
- `node tools/test/arms.mjs` fails if the shoulders are more than 6 mm uneven, left and right differ in length, or an elbow or hand jumps, flutters or bends the wrong way during a 30 second ride.
- LaTheda's microphone stands straight up whenever she isn't in a trick, however the bull tips her. In a trick it goes where her hand goes.
- LAYA holds her hat by the crown, brim to the outside, as on her own tour poster (`CROWN`). LaTheda's microphone lies slantwise across her palm and stays at her mouth while she talks, whatever the bull does. Chad's hat comes straight up off his head before he swings it.
- LAYA's bandana (`src/bandana.js`) is made from how she wears hers: black, white paisley set well apart in front, a border strip behind the crown and close paisley after it, arched on the forehead, low at the temples, knotted at the nape with two ends down her hair and one loose corner behind her left ear. The cloth, the hem (`EDGE`) and the print are all drawn by code, there is no picture file.
- `clearOf()` pushes a free hand and what it carries (LAYA's hat, LaTheda's microphone) clear of the animal, the thighs, the shins, the body and the head.
- LAYA's hair slides off her face instead of hanging over it. Chad's hat comes off for the handstand, spins on his boot, and lands back on his head.
`node tools/test/hands.mjs` rides every rider on both stages and fails if skin goes more than 6 mm into the handle, a hand comes off it, a finger doesn't get round it, a wrist is bent, a forearm is in the clothes, or the microphone stops pointing up.
After any change to a pose, a rider or an animal run `PLAYWRIGHT=<folder> node tools/test/touch.mjs`. It plays every trick both ways round on both stages, then has the animal throw the rider around in beast mode, and lists, in millimeters and degrees, anything that goes into anything else and any joint past a person's range.
`node tools/test/legs.mjs` rides for a minute and a quarter per rider and stage and fails if a boot goes more than 2 cm into the animal or a leg hops from one place to another between two pictures. The horse's solid shape (`solid.js`) is measured once and then grown, every picture, by as much as a couple of hundred followed points of its real hide stand out (`hide`). When the leg solver finds a different place for a knee or a foot, the leg slides there in a fifth of a second (`ease` in `rider.js`). The strap is tied to the same bones as the hide under it (`worn` in `actors.js`).

The camera thumps once when something hits and is still again in about a third of a second (`settleShake()`, `thump()` in `src/game.js`). It runs down in every state of the game. It used to run down only while a body was falling, so one buck left the picture shaking for the rest of the ride. `node tools/test/steady.mjs` plays every trick, the beast's own trick and a throw, and fails if the camera is still jumping about afterwards. It also rides for half a minute and fails if the camera ever cuts: outdoors the horse curves away well before the rail, where it used to snap round in one picture.

Dust (`src/dust.js`): outdoors every hoof that lands throws dust and grains, more when it lands hard. One draw. Somebody landing sends it out around them, and nothing hangs between the camera and whoever is on the ground (`clearOf()`).

Words on the picture: one clock (`wordsFor()`), so nothing can be left standing, and a trick's name is never wiped by a gear change. `node tools/test/words.mjs` rides for a minute at real speed and times every one of them.

Fingers: whichever finger is moving steers. A thumb left on the trick button, or the side of a hand on the glass, never swallows a swipe. `node tools/test/thumb.mjs` checks it with real touches in both modes.

Sharpness: a phone's own browser starts at 1.35 (`BASE`), and goes back to 1 for good the first time it can't keep up. Inside another app it is always 1. `?fine=` sets it by hand.

Tricks: three tiers for everybody, then one signature move each, once a ride. It is earned, never handed out (`SIG` in `src/game.js`): at least two tricks worth five points (a trick is 1, a big one 2, a crazy one 3) and then three clean swipes in a row, about 30 seconds in for somebody riding well. Its button is a lit sign with the move's name on it (`board()` in `src/over.js`), nothing like the round trick buttons; the bulbs fade over 2.4 seconds, they never blink. LAYA blows a kiss sidesaddle, Chad lies back and tips his hat, LaTheda goes on air. She says a line the first time and then every third time (`LINES`). Her lines are words on the screen only, no voice.

The big and the crazy ones (`src/moves.js`): seven big, eight crazy, and LAYA and LaTheda do all of them. `draw()` is a bag: a rider goes through every trick in a tier before one comes back, in a new order each time, and it is remembered between rides on that phone. Which way round a trick turns is picked at random too. Each move there says where the body goes (`body`), which way each thigh and shin points (`legs`), what the arms do, where the camera stands (`shot`) and how much of the bucking is left under it (`calm`). `__trick('surf')` in the console plays one.

Chad has his own list (`only: 'chad'` and `NOT` in `src/moves.js`): arms crossed, flex, throwing hands, lasso (`src/lasso.js`), push ups, one arm handstand, double backflip. He never does the layback, scissor kick, toe touch, heel clicks, flag, flair, corkscrew or upside down splits. `does(who, n)` says who does what.

Be the beast (`src/beast.js`): you play the bull or the horse. The rider slips to one side or dips, three knocks count it in, and you answer on the beat after them: flick that way to jerk, tap or swipe up to buck. Hold a finger out to the side to spin; a dizzy rider loses more on the next hit. Too soon, too late or the wrong move and the rider gets some grip back, so mashing never works. Four good ones in a row earn the beast's own trick (`beastTrick()`), and its name is said in one line under the clock, over the rider's head and never across the face. The rider digs in once. `RULE` holds every number. After any change to it run `PLAYWRIGHT=<folder> node tools/test/beast.mjs`, which plays it with six kinds of pretend player and prints how long each one takes, and `node tools/test/thumb.mjs`, which checks what each finger move does.

The score (`src/score.js`): time and tricks make one number. A second is worth 100 and a trick 250, a big one 500, a crazy one 1,000, the signature 2,500, plus 50 for every buck ridden out during it. Each gear (nine seconds) multiplies all of it, so gear 3 pays three times. A qualified ride adds 500. On the screen: the score, under it the seconds and what points are multiplied by. The page is touched ten times a second at most, and what a trick pays rolls up. The card at the end lists where the points came from, and the lines always add up to the score. The best score is kept on that phone (`yeeha.score`). As the beast nothing changed: there the quickest throw is the best one. After any change run `PLAYWRIGHT=<folder> node tools/test/score.mjs`: pretend players of every level ride, and it prints how much of a score is time and how much is tricks (about half and half for somebody good). It fails if the card doesn't add up, a trick isn't paid by its gear, or the best score is forgotten.

The pace (`EASE`, `THROW` and `SNAP` in `src/game.js`): the first call comes a third of a second after RIDE and they keep coming. What is easy at the start is the shove for a miss, never the speed. The pace follows the player: the moment the swipe is right the marks turn green and the rest of the warning runs three times as fast (`SNAP`), so somebody quick gets a call about every 1.2 seconds from the first one and about one a second later on, and a first timer still gets the whole warning. The praise lands with the swipe instead of after the throw. One miss is a stumble, two in a row is serious, and somebody who never swipes is off in about six seconds. The first call after a trick comes in under half a second and warns a little longer; after a crazy one or a signature it waits a second (`BASK`), arm in the air, while the crowd goes off. The warning shortens and the shove grows with the clock. `PLAYWRIGHT=<folder> node tools/test/ease.mjs` rides it with five kinds of pretend player and prints how long each one lasts and how far apart the calls are; it fails if the start gets slow again or beginners stop making eight seconds. As the beast it is `RULE` in `src/beast.js`.

The horse (`src/actors.js`): one skin over sixteen joints. The game still turns one head, one tail and two joints a leg; `flex()` carries that on into the neck, the feet and the hair, and `stand()` keeps the hooves on the dirt.

## The crowd

A trick is an event for the crowd, and the level of the trick says how big an event (`src/event.js`, one table):

| Level | While the rider is in the air | When it lands |
|---|---|---|
| 1 a trick | a few hands | about half of them clap |
| 2 a big one | some of them clap and cheer, some phones up | nearly everybody claps, more than half have an arm up |
| 3 a crazy one | a little cheering that builds, more phones up with the lights on | everybody at once: arms up, jumping, hats and cut paper in the air, a full roar with whistles, the light swells on them, the camera glides back so you can see it, and there is a second to soak it up before the next call |
| 4 the signature | the same, with more phones | the same, longer, and it comes back a second time |

It goes off at the landing (`peakOf()` in `src/game.js`), never at the tap. A clean swipe gets a few hands. Every trick in a ride warms them up a bit. When somebody is barely hanging on they cheer them on (`cheerOn()`), and when that rider comes off it goes the way it does in a movie: every cheer and clap stops dead (`hushRoom()`) and the whole place drops into "ohhhh", leaning in with their hands up. Nobody claps or cheers a fall, then or after, not even for a new best, and not when the beast throws somebody. What they give in the air is 25 to 30 percent of the landing, in people and in loudness (`up` in the table), however hot the ride is.

- **Bodies:** `src/crowd.js`. Each person has their own point where they start clapping, lose it, or lift a phone, all worked out on the graphics chip. The phones are real ones in real hands. The club has a second row; the rodeo has folks all along the rail and on the chute deck, so there is somebody behind a trick from any side. At the rodeo the camera also stands on the side that has the stands behind the rider, and the horse runs straighter under a crazy trick.
- **Hats and paper:** `src/toss.js`, two draws and nothing when nothing is in the air. A piece that would come between you and the rider's face is not drawn.
- **Voices:** `assets/crowd.*.bin`, made by `tools/crowd/mix.py` from recordings of real people by Joseph Sardin at BigSoundBank.com, given away as CC0 (public domain). The list is at the top of that file.
- The light on the crowd swells over half a second and fades over seconds. It never flashes.
- `node tools/test/crowd.mjs` rides every trick with every rider in both places and checks all of this.

## Where things come from
- Horse: "Rigged Horse" by Lyndon Daniels, rigged by ChadM, CC0 (opengameart.org/content/rigged-horse). Reshaped, repainted and given new hair here.
- Grounds, brick, boards, denim and leather: Poly Haven, CC0.
- Lettering: Permanent Marker by Font Diner (Apache 2.0).
- Announcer: made with Kokoro (Apache 2.0).
- The crowd's claps, cheers and whistles: Joseph Sardin, BigSoundBank.com, CC0.
- Bodies: MakeHuman, CC0. 3D engine: three.js, MIT.
- LAYA's logo, lips and song belong to LAYA.

## Phones, both ways round
`src/fullscreen.js` is the same file in every game: the "Swipe up for full screen" screen when an iPhone is sideways and Safari is showing its bars (Android gets a tap for full screen), and the guard that stops a held finger opening menus or selecting text. Change it in one game, copy it to all. Test it on a computer with `?bars=iphone` in a short, wide window.
