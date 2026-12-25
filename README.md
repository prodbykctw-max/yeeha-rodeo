# Yeeha Rodeo

Riding game for LAYA's single "Yeeha". Two stages (club mechanical bull, outdoor rodeo stallion), two looks (Bayonetta, Frazetta), two modes (ride, buck).

Play: open `index.html` or the GitHub Pages site. Everything is in one file - no install.

Build: `python3 src/gen_meshes.py` regenerates the models, `python3 src/build_v.py src/game.js game` bundles.
After regenerating models, run `python3 src/bake_ao.py` (needs trimesh, embreex, numpy) to rebake the contact shading in `src/ao.js`.

Surfaces: `src/detail.js` adds grain (coat, leather, denim, hair, felt, dirt), baked contact shading, edge light and arena dust. `?fx=0` shows the look without them; `?fx=maps,ao,rim,dust` picks parts.
