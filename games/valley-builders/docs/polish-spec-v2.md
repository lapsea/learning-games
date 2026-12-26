# Little Valley Builders — v2 Visual & Motion Polish Spec

**Goal:** elevate the current handcrafted clay-and-wood diorama into a genuinely
studio-grade, tactile miniature world that delights a 4-year-old and impresses
a demanding art director. Keep everything offline, deterministic, and fast.

## 0. Non-negotiable contracts (do not break)

* Single-file offline build: `python3 build.py` inlines `src/*` into
  `dist/valley-builders.html`. No network, no CDN, no external fonts/images/audio.
* Virtual canvas `1600 × 900`; ground action band `y = 340..660`;
  ink `#3E3128`; no pure white/black, no neon.
* **Determinism:** no `Math.random()` in `world.js` rendering (seeded `mulberry32` only);
  `game.js` gameplay particles may use `Math.random()`.
* **Module APIs must stay identical:**
  * `window.ValleyWorld.draw(ctx, state)` / `getAnchor(stage)` / `getWorkZone(stage)`
  * `window.ValleyVehicles.draw(ctx, id, x, y, scale, pose, t)` / `getMeta(id)`
  * `window.VALLEY_AUDIO.clip / play / playWord / unlock / sfx / setMuted`
  * `window.VALLEY_STORIES`
  * `window.__game` QA hooks: `start, choose, chooseCorrect, chooseWrong, setHold,
    goToStory, finishAction, mute, cardRect, stories, audioDataKeys` and `state`.
* **Performance budget:** iPad 2× DPR, story 20: `WORLD.draw` avg < 1.2 ms,
  worst < 8 ms; zero offscreen canvas churn per frame; quantized offscreen cache
  (`acquire()` in `world.js`) must remain.
* **Hidden overlays:** `.overlay.hidden, .overlay.hidden * { pointer-events: none !important; }`
  MUST stay — invisible buttons must never steal taps from choice cards.

## 1. Shared lighting & material language

* Key light: warm morning sun upper-left `(248, 142)`, `#FFF7DA`.
  Every volume has a lit top-left face (+8–12% warmth), base face, shaded
  right/bottom face (−10–15% toward `#3E3128`).
* Soft contact shadows: flattened ellipse `#4A3526` @ 0.20–0.28 directly under
  every grounded object; slightly offset down-right. Nothing floats.
* Paper grain: keep low (0.14–0.18 alpha) and vignette `#3E3128` @ 0.2 at edges.
* Outlines: `#3E3128` 1.5–3.2 virtual px, round caps/joins, never hairline 1 px.
* Materials: matte sculpted clay (soft 2–3 stop gradients, subtle specular rim),
  painted wood (visible grain strokes + plank seams + darker end grain),
  brushed steel (cool `#D4CEC0` → `#9EA5A3`), rubber (dark `#5C4E43` with
  chunky rounded lugs), glass (`#B5DDE3` with diagonal white sheen).

## 2. World renderer upgrade (`src/world.js` owner)

Target: richer miniature diorama with believable depth and living details.

1. **Atmosphere:** layered far/mid hills with mist bands and soft rim light;
   warm diagonal sunbeam wash from upper-left; subtle floating pollen motes;
   clouds with soft warm top + cool underside shading (already cached sprite —
   refine sprite, not per-frame paths).
2. **Meadow texture:** clustered grass tufts (3–5 blades), tiny clover leaves,
   scattered warm pebbles, gentle mowing stripes / light-and-shadow bands; keep
   deterministic and baked into the terrain cache.
3. **River (story 13+):** multi-tone teal depth gradient, darker near banks,
   animated caustic ribbon + staggered foam chevrons + gentle eddies around the
   dam stones and bridge pilings; rounded foamy advancing wave head; reeds and
   smooth bank stones along both shores; shallow early trickle under bridge from
   story 11 (keep current fix).
4. **Cottage:** terracotta tile rows with light/dark alternation, ridge cap,
   chimney with gentle curling smoke (animated overlay), window glass sheen +
   flower boxes, wooden door frame with tiny brass knob, stone foundation seams,
   warm ground-contact shadow.
5. **Garden (stories 14–16):** neat oval field with curved furrows, darker soil
   ridges, varied sprout sizes, tiny watering droplets, blossoms at stage 20;
   keep field / crops / anchors / trees on the north bank with a clear grass gap
   from the river (do NOT regress this).
6. **Bridge & dam (11–12):** thicker arched timber deck with visible plank seams,
   peg heads, handrail posts, stone abutments with contact shadows; stone dam
   with mossy seams and a wooden waterwheel whose paddles kick up droplets.
7. **Trees & fence (17–18):** layered apple canopy with lighter sunlit crown,
   shaded underside, visible apples with tiny highlight & stem, trunk bark lines;
   picket fence with pointed caps, subtle wood grain, rails and posts grounded.
8. **Windmill (19):** tapered stone tower with masonry seams, timber cap, four
   lattice sails with canvas panels rotating smoothly, small doorway & window.
9. **Finale (20):** bunting with cloth sag & alternating pennant colors, faint
   pastel rainbow, butterflies with gentle wing flutter, drifting flower petals,
   wildflower clusters across the meadow.
10. **Foreground soil cutaway:** topsoil → clay → pebble strata with wavy
    hand-carved seams, embedded roots, tiny fossils/pebbles, soft rim highlight
    along the grass lip; keep the lane along the near bank as a soft grassy
    tyre track (no hard slab crossing the river).

All static/structural detail must stay inside the quantized offscreen caches;
only genuinely animated elements go in the per-frame overlay.

## 3. Vehicle & prop upgrade (`src/vehicles.js` owner)

Target: palm-sized toys that look manufactured, not sketched.

* Consistent lit top-left / shaded bottom-right clay gradients on every body part.
* Oversized lugged rubber treads/wheels with cream hubcaps, central bolt, subtle
  rotation-driven lug motion (use `pose.wheelSpin` / `t`).
* Machinery mechanics legible at both 120 px card size and world scale:
  twin push arms on bulldozer blade, excavator boom/stick/hydraulic pistons with
  chrome rods and toothed bucket, dump truck ribbed bed with heaped clay that
  tilts with `pose.tilt`, mixer drum spiral bands that spin with `pose.drumSpin`,
  crane boom + cable + hook, tractor exhaust + rear plow.
* Kid driver in every motorized cab: `#F2B632` hard hat, cheerful face, tiny
  hands on wheel; glass cab with diagonal specular highlight.
* Amber beacon with soft radial glow pulsing when `pose.active`; 2–3 soft
  exhaust smoke puffs rising when active (driven by `t`, no randomness).
* Hand tools/props (hammer, saw, ladder, roof, paint, seed, wateringcan, tree,
  valley): same walnut contours, two-tone clay shading, subtle shadow ellipse,
  exaggerated silhouette for instant 3-card recognition.
* Keep `getMeta(id)` tint/label/width/height aligned with the new drawings.
* No `Math.random()` inside drawing functions.

## 4. Game feel & motion (`src/game.js` owner)

Target: satisfying cause-and-effect for a toddler; every tap feels alive.

* **Camera:** smooth easing, subtle zoom-in punch (~1.03×) on correct choice
  that settles during action; gentle impact shake on milestone hits; keep
  portrait bias `-120` and 4:3 `zoomK = 1.12` fixes.
* **Action choreography:** drive-in with wheel spin & dust → brief anticipation
  settle → work cycle with tool-specific pose oscillations → completion snap
  with a small overshoot/settle + celebratory sparkle burst → exit drive-off
  (or story-20 parade). Preserve `actionDoneAt` fail-safe and auto-complete.
* **Particles:** upgrade to shaped particles — rotating dirt clods with tiny
  shadow, soft volumetric dust puffs that expand & fade, arcing water droplets
  with glint, wooden chips, fluttering confetti ribbons (rotation + sway),
  four-point sparkle stars. Cap total particles ≤ 160.
* **UI micro-interactions:** card press squish via CSS class or transform,
  progress dot pop on stage advance, pedal press ring animation, banner
  entrance spring. Keep all `__game` hooks and phase semantics untouched.
* **Audio hooks:** keep `sfx()` calls at meaningful action milestones; call
  `AUDIO` new optional `celebrateJingle()` / `stageChime()` if present
  (guard with `if (AUDIO.xxx)` so it stays safe).

## 5. UI & chrome (`src/index.html`, `src/styles.css` owner)

Target: a physical wooden toy shelf, usable by small hands.

* Choice tray: warm wooden edge with subtle grain and bevel, soft recessed
  shadow, rounded top lip; never covers cottage door / bridge deck / action band.
* Cards: cream cardstock with inner hairline border, soft top-left highlight,
  chunky wood-shadow base, distinct tinted disc behind each toy icon; press
  squish, wrong wobble, correct pop + green ring, first-wrong golden hint ring.
* HUD: tactile speaker button with repeat badge and gentle pulse, cream story
  pill, 20-dot progress tray with satisfying green fill and current gold pop.
* Start / complete overlays: start card feels like a storybook cover; complete
  ribbon + bottom PLAY AGAIN button leave the whole finished valley visible.
* All primary targets ≥ 88 px; safe-area insets respected; no hover-only cues.
* Keep `.overlay.hidden, .overlay.hidden * { pointer-events: none !important; }`.

## 6. Acceptance

1. `python3 build.py` succeeds, single HTML < 1 MB, `file://` makes 1 request.
2. `qa/run_qa.cjs shots`, `qa/run_qa.cjs full`, `qa/edge_cases.cjs` all pass
   with zero console/page errors.
3. `src/qa/audit/audit1.cjs` and `audit3.cjs`: 41/41 clips decode, 60fps at
   2× DPR, `WORLD.draw` avg < 1.2 ms, no canvas thrash, mute works.
4. Zoomed screenshots of stories 1, 9, 11, 13, 14, 16, 20, complete, iPad
   landscape & portrait look visibly richer than v1 and stay true to
   `docs/concept.svg` in palette, warmth, lighting, grounding and completeness.
