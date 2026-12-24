#!/usr/bin/env bash
# Render every shot in shots.json through the judge check (fails on any console error or external request),
# refuse a frame that is not a 3D render, and write 1280x800 JPEGs under 256 KiB into screenshots/.
set -euo pipefail
cd "$(dirname "$0")/.."
raw="${TMPDIR:-/tmp}/trodden-shots"; rm -rf "$raw"; mkdir -p "$raw"
mapfile -t queries < <(node -e 'for (const s of require("./shots.json")) console.log("/" + s.query)')
mapfile -t names < <(node -e 'for (const s of require("./shots.json")) console.log(s.name)')
env -u DISPLAY node "${JUDGE_CHECK:-$HOME/.makefun/judge-check.mjs}" game "${queries[@]}" --shots "$raw" --wait 9000
rm -f screenshots/*
python3 - "$raw" "${names[@]}" <<'EOF'
import sys, os
from PIL import Image, ImageStat
raw, names = sys.argv[1], sys.argv[2:]
for i, name in enumerate(names):
    im = Image.open(os.path.join(raw, f"{i + 1:02d}.png")).convert("RGB")
    # a failed WebGL frame is flat: insist on real variation across the picture
    if sum(ImageStat.Stat(im).stddev) < 40: sys.exit(f"{name}: flat frame, not a 3D render")
    q = 92
    while True:
        out = os.path.join("screenshots", name); im.save(out, quality=q, optimize=True)
        if os.path.getsize(out) <= 250 * 1024 or q < 40: break
        q -= 4
    print(f"{name}: {im.size[0]}x{im.size[1]} q{q} {os.path.getsize(out) // 1024} KiB")
EOF
