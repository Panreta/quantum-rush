#!/bin/sh
# Integrator: stitch module fragments into the single deliverable ../index.html
cd "$(dirname "$0")"
OUT=../index.html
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
for f in world landmarks vehicles hud_camera audio menu main; do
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
