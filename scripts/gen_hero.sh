#!/bin/zsh
# A walking chibi hero: a five-view turnaround, then FRONT / SIDE / BACK run cycles drawn from its own views
# (drago's directional recipe). Four image calls, each skipped if its file already exists.
#   scripts/gen_hero.sh <name> "<design>"
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
N="$1"; DESIGN="$2"; D=art/concepts/dir; mkdir -p $D art/concepts/split
STYLE="Classic 1990s Japanese RPG chibi hero sprite art, warm and heroic: exactly 2.5 heads tall, big round head, big bright eyes, small sturdy body, short limbs, bold simple shapes with no tiny details, thick dark-brown outlines, clean two-tone cel shading, warm saturated colours (brick red, sage green, cream, leather brown, gold), designed to be reduced to a small pixel-art game sprite."
cat > $D/${N}_turn.prompt.txt <<P
Create a 5-view turnaround sheet of ONE original fantasy RPG adventurer for a 2D game with directional sprites.
Character design (identical in every view): $DESIGN
$STYLE
Five full-body views standing in the same relaxed idle pose, arms at the sides, feet together, all at exactly the same scale and height, evenly spaced in ONE horizontal row, feet on the same ground line, wide clear gaps (nothing overlapping or touching), clear empty margin to every edge:
1. FRONT view facing the viewer. 2. THREE-QUARTER FRONT view facing the lower RIGHT. 3. SIDE view, exact profile facing RIGHT. 4. THREE-QUARTER BACK view facing the upper RIGHT. 5. BACK view facing away.
Background: one perfectly flat solid pure magenta (#ff00ff), no shadows, no floor line, no gradient, no glow. No text, labels, numbers or watermark.
P
node scripts/gen_concept.mjs art/concepts/${N}_turn.jpg $D/${N}_turn.prompt.txt --aspect=21:9 --size=2K
node scripts/split_turnaround.mjs art/concepts/${N}_turn.jpg art/concepts/split/${N}
run() {
cat > $D/${N}_run_$1.prompt.txt <<P
Create a run-cycle sprite sheet of the attached chibi RPG adventurer. Keep exactly this camera angle in every frame: $2
Layout: exactly 6 frames in a strict grid of 3 columns x 2 rows, read left-to-right then top-to-bottom; every cell the same size; the character at exactly the same scale in every cell, centred, ground line at the same height in every cell of a row; clear empty margin between frames. No grid lines, numbers or labels.
Identical design, colours and 2.5-heads-tall proportions as the reference: $DESIGN
Action: a brave, bouncy adventurer's run, $3 Frames: 1 contact, 2 down, 3 passing (both feet off the ground), 4 contact with the other leg, 5 down, 6 passing. Big strides, arms pump opposite the legs, the cape and hair trail with follow-through; leg positions clearly different in every frame.
$STYLE
Background: one perfectly flat solid pure magenta (#ff00ff) everywhere, no shadows, no floor, no gradient. No text, no watermark.
P
node scripts/gen_concept.mjs $D/${N}_run_$1.jpg $D/${N}_run_$1.prompt.txt --ref=art/concepts/split/${N}_$4.png --aspect=3:2 --size=2K
}
run f "a straight FRONT view, facing the viewer." "running straight TOWARD the viewer, knees lifting toward us in turn, body bobbing." 0
run s "an exact SIDE view in profile, facing right." "running to the RIGHT." 2
run b "a straight BACK view, facing directly away." "running straight AWAY from the viewer, soles kicking up toward us in turn, cape swinging." 4
