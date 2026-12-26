# How the rider is made
Run in order with Blender's Python module (`bpy`): `dress.py` (body, pose, cloth simulation) → `finish.py` (hems, zips, boots, bandana, shades, chains, teeth, face looks, shading) → `paint.py` (skin and make-up) → `export.py` (writes `src/laya.js`). Paths at the top of each file point at the MakeHuman core checkout and the fabric pack.
- Body, skeleton and expression shapes: MakeHuman, CC0. Denim and leather: Poly Haven, CC0.
- Face looks live in `LOOK` in `finish.py` (smile, yell, grit, brow). The game mixes them with `rider.update(dt, scene, { mood: { smile: .8 } })`.

## The crowd
`people.py` builds eight dressed adults on the same CC0 body, each in five poses and two levels of detail. `pexport.py` writes `src/people.js`. The game blends the poses on the graphics chip (`src/crowd.js`).

## The other riders
`mkchar.py <name>` copies this pipeline for another rider and swaps in that rider's body, clothes, hair, jewelry and skin (`chad`, `theda`). Run the same four steps in the copy; `export.py` writes `src/rider_<name>.js`, which reuses LAYA's denim and leather. The game picks the rider on the start screen and only unpacks the one you pick.
