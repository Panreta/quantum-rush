#!/bin/sh
# Integrator: stitch module fragments into the single deliverable ../index.html
cd "$(dirname "$0")"
# usage: sh swarm/assemble.sh [output-path]   (default ../index.html; builders test with their own /tmp path)
OUT=${1:-../index.html}
case "$OUT" in /*) ;; *) OUT="$(pwd)/$OUT";; esac
{
cat <<'HTML'
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Quantum Rush</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block}</style>
</head>
<body>
<script type="module">
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
HTML
SCENES="japan seashore savanna mars undersea heaven hell alien moscow_winter desert greatwall" # alien, moscow_winter, desert, greatwall = v6.6 extensions of the built-in maps
# ONLY=<id> sh swarm/assemble.sh /tmp/x.html  -> include just that scene (+ its music): builders test without the others' unfinished files
[ -n "$ONLY" ] && SCENES="$ONLY"
SC=""; AU=""; for s in $SCENES; do SC="$SC scene_$s"; AU="$AU audio_$s"; done
for f in world landmarks $SC vehicles hud_camera audio audio_arabic audio_russian $AU audio_engine rl_core rl_nets menu lab_ui main; do
  [ -f parts/$f.js ] || { echo "assemble: skipping missing parts/$f.js" >&2; continue; }
  echo ""; echo "// ======================= parts/$f.js ======================="
  cat parts/$f.js
done
cat <<'HTML'
</script>
</body>
</html>
HTML
} > "$OUT"
echo "wrote $OUT ($(wc -l < "$OUT") lines)"
