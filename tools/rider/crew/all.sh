#!/bin/bash
# all.sh "chad theda" [skipfinish] : finish, paint, export, then build the game
cd /home/claude/rp/crew; for w in $1; do (export WHO=$w; P=/home/claude/bv/bin/python; [ -z "$2" ] && { $P finish.py > $w.log 2>&1 || { tail -4 $w.log; exit 1; }; }; $P paint.py > $w.paint.log 2>&1 || tail -4 $w.paint.log; $P export.py > $w.export.log 2>&1 || tail -4 $w.export.log; tail -2 $w.export.log | cut -c1-200) & done; wait
cd /home/claude/yeeha-rodeo && MESHOPT=${MESHOPT:-/home/claude/opt} node tools/speed/pack.mjs && cd src && python3 build_v.py game.js 2>&1 | tail -3
