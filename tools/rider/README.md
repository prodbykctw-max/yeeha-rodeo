# How the rider is made
Run in order with Blender's Python module (`bpy`): `dress.py` (body, pose, cloth simulation) → `finish.py` (hems, zips, boots, bandana, shades, chains, teeth, face looks, shading) → `paint.py` (skin and make-up) → `export.py` (writes `src/laya.js`). Paths at the top of each file point at the MakeHuman core checkout and the fabric pack.
- Body, skeleton and expression shapes: MakeHuman, CC0. Denim and leather: Poly Haven, CC0.
- Face looks live in `LOOK` in `finish.py` (smile, yell, grit, brow). The game mixes them with `rider.update(dt, scene, { mood: { smile: .8 } })`.

## The crowd
`people.py` builds eight dressed adults on the same CC0 body, each in five poses and two levels of detail. `pexport.py` writes `src/people.js`. The game blends the poses on the graphics chip (`src/crowd.js`).

## The other riders

## The other two riders (`crew/`)
Each has their own body, clothes and head. They are not re-colored copies of LAYA's outfit.
Work folder is `/home/claude/rp/crew` (paths are written into the scripts). Run with `WHO=chad` or `WHO=theda`, using a Python that has `bpy`, `trimesh`, `embreex` and `scipy`:

1. `dress.py` drapes closed garments over the riding pose (about 3 minutes each).
2. `finish.py` cuts them to clean edges and builds collars, zips, belt, boots, glasses, hat, beard, hair, jewelry and microphone.
3. `paint.py` paints the face in LAYA's face coordinates, so lips and brows land right on any head.
4. `export.py` writes `src/rider_<who>.js`.

`all.sh "chad theda"` runs 2 to 4 and builds the game. `look.py body head chest hem` gives a quick picture without the game.
Build with three 0.187: another version changes how LAYA renders.

After any export, run `tools/speed/pack.mjs` and then build (see the main README): the game loads the packs in `assets/`, not the exported files.
