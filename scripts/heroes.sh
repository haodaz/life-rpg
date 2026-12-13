#!/bin/sh
# Rebuild every hero standee from its cut-out concept (local, no API calls). Flags per figure are tuned by eye:
# --head the hair line, --hairbox/--nohair brown that is or is not hair, --skin the race skin ramp.
set -e
cd "$(dirname "$0")/.."
node scripts/pixelize_hero.mjs public/art/look-1.webp public/heroes/human-1.png --h=300 --nohair=0,0.27,0.3,0.42
node scripts/pixelize_hero.mjs public/art/look-2.webp public/heroes/human-2.png --h=300 --headcloak=0
node scripts/pixelize_hero.mjs art/concepts/race-elf-cut.webp public/heroes/elf-1.png --h=300 --head=0.38 --hairbox=0.4,0.36,0.58,0.56 --nohair=0.7,0.08,1,0.5 --median=5
node scripts/pixelize_hero.mjs art/concepts/race-dragon-cut.webp public/heroes/dragon-1.png --h=300 --head=0.3 --skin=scale --skip=hair,eye --median=9
for k in fox cat wolf rabbit; do
  node scripts/pixelize_hero.mjs art/concepts/beast-$k-cut.webp public/heroes/beast-$k.png --h=300 --skin=fur --skip=hair,skin --median=7
done
