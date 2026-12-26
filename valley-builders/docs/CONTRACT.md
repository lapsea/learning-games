# Little Valley Builders — Shared Build Contract

## Product
Offline English construction game for a 4-year-old, playable on PC and iPad (Safari, touch-first).
Core loop: **hear one word → pick the matching picture card → chosen machine drives in & digs/builds → the miniature valley visibly transforms.**
20 stories, cumulative: by story 20 the whole valley is rebuilt.

## Deliverable format
Single self-contained `dist/valley-builders.html` — no network, no CDN, no external fonts, all audio embedded as base64 data URIs, all JS/CSS inlined. Must work from `file://` on iPad Safari and Chrome/Edge/Safari desktop.

## Visual direction
"Handcrafted miniature clay-and-wood diorama" seen from a gentle 2.5D side-3/4 view.
- Warm morning light from upper-left, soft long shadows, ambient occlusion at ground contact.
- Foreground soil cutaway strata (topsoil / clay / pebbles), rolling hills behind, winding river, clouds, birds.
- Chunky rounded toy vehicles with believable mechanics: rubber tread lugs, hydraulic pistons, glass cab with kid driver in yellow hard hat, amber beacon, exhaust puffs.
- Palette: sky cream `#F6EEDC` → soft blue `#BFDDE8`; meadow `#86B365` / `#A9C973`; clay `#C97A4B` / `#A75E38`; construction yellow `#F2B632`; orange `#E8732A`; teal `#4B9EA8`; cottage cream `#FBEBD0`; roof terracotta `#D25C42`; ink/walnut outlines `#3E3128`.
- Tactile paper/clay grain, subtle vignette, no harsh neon, no flat vector corporate look.

## Virtual coordinate system
- World renderer works in a **1600 × 900** virtual frame.
- Ground line (where vehicles sit) is around **y = 620** (varies slightly with terrain).
- Important content lives in **x = 180..1420, y = 120..760**.
- Bottom choice tray overlays roughly the lower 24% of the viewport, so critical storytelling/action happens around **y = 340..660**.
- `draw(ctx, W, H, state, t)` receives the canvas context already transformed into virtual 1600×900 coordinates.

## Runtime state object (owned by src/game.js)
```
state = {
  stage: 0..20,          // number of completed stories; world draws cumulative result
  storyIndex: 0..19,     // current story
  phase: 'intro'|'prompt'|'action'|'celebrate'|'complete',
  actionProgress: 0..1,  // how much work is done in current story
  vehiclePose: {
    x, y, dir, wheelSpin, boomAngle, bucketCurl, drumSpin,
    hammerY, liftY, armExtend, active, visible, scale
  },
  t: seconds,
  particles: [...],
  camera: {x, y, zoom, shake},
  weather: 'sunny'|'rainbow'
}
```

## Module contracts

### src/world.js  (owner: world agent)
Global `window.ValleyWorld = { draw(ctx, state), getAnchor(stage) }`
- `draw(ctx, state)` paints the ENTIRE diorama background + terrain + cumulative structures for `state.stage` (0..20) in 1600×900 virtual coordinates, including the active work zone highlights for `state.storyIndex` when `state.phase === 'action'` (e.g., foundation pit being dug, concrete appearing with `actionProgress`, plants growing with `actionProgress`).
- `getAnchor(stage)` returns `{x, y}` in virtual coordinates where the current story's vehicle should stop and work. Must be consistent with where the feature appears.
- Must draw distinct, legible cumulative changes for each stage 1..20 (see story table below). Stage 0 = wild overgrown valley with rocks, fallen log, boulder-jammed dry river, empty field, no road/bridge/house.
- Must be deterministic given `(state.stage, state.storyIndex, state.actionProgress, state.t)`; no random per-frame flicker (use seeded pseudo-random or precomputed arrays).
- Should NOT draw vehicles (that's vehicles.js), but SHOULD draw static built structures (cottage, bridge, dam, fence, windmill, trees, flowers, road, concrete pad, furrows, etc.).

### src/vehicles.js  (owner: vehicle agent)
Global `window.ValleyVehicles = { draw(ctx, id, x, y, scale, pose, t), getMeta(id) }`
- `draw` renders one item centered horizontally at `(x, y)` where `y` is the ground contact point, facing `pose.dir` (+1 right, -1 left), scaled by `scale` (1 ≈ 150px wide in virtual units).
- `pose`: `{ wheelSpin, boomAngle, bucketCurl, drumSpin, hammerY, liftY, armExtend, active, tilt }` (all optional, default 0/false).
- Also renders non-vehicle story icons (hammer, saw, ladder, roof, paint can, seed bag, watering can, tree, fence panel, windmill, rainbow/valley emblem) as chunky tactile objects so choice cards and the world use the same visual language.
- `getMeta(id)` returns `{ label, tint, width, height }` for card layout.
- Required `id` list (exact strings): `bulldozer, excavator, dumptruck, crane, mixer, hammer, saw, ladder, roof, paint, bridge, dam, river, tractor, seed, wateringcan, tree, fence, windmill, valley`.
- Must have rich mechanical detail, soft ground shadow, highlights, and clear silhouette at 120px card size AND at ~180px world size.

### src/audio-data.js + src/audio.js  (owner: audio agent)
`window.VALLEY_AUDIO = { clip(key) -> HTMLAudioElement|null, play(key) -> Promise, playWord(word) -> Promise, unlock(), sfx(key) }`
- `window.VALLEY_AUDIO_DATA = { [key]: "data:audio/mp3;base64,..." }` generated offline with macOS `say -v Samantha` + `ffmpeg` (mono, 24kHz or 32kHz, 48k bitrate, keep total < 1.2 MB).
- Keys required:
  - 20 target words: `word_bulldozer`, `word_excavator`, ... (lowercase id, see table)
  - All distractor words used in choices (same `word_<id>` scheme)
  - Phrases: `yes`, `try_again`, `listen`, `hooray`, `story_done`, `valley_complete`, `lets_build`
  - SFX keys: `correct`, `wrong`, `engine`, `dig`, `scoop`, `dump`, `lift`, `pour`, `hammer`, `saw`, `splash`, `plant`, `pop`, `celebrate`
- `play(key)` reuses pooled `<audio>` elements, returns a Promise resolving on end/error, never throws if audio blocked; `playWord(word)` maps to `word_<lowercase>`.
- Fallback to `window.speechSynthesis` with `en-US` voice if clip missing.
- `unlock()` called on first user gesture; primes playback on iOS Safari.

### src/stories.js + src/game.js + src/index.html + src/styles.css  (owner: lead / me)
- `window.VALLEY_STORIES`: 20 entries `{ id, word, id_key, title, vehicleId, choices: [3 ids], actionVerb, duration, cameraFocus }`.
- State machine, choice tray, audio orchestration, particles, touch/pointer input, action pedal, progress dots, parent-safe replay button, auto-advance, QA hooks on `window.__game`.

## 20 Stories (locked)
| # | Word / id | Valley transformation |
|---|---|---|
| 1 | Bulldozer / bulldozer | Clears boulders & fallen log, pushes flat dirt pad |
| 2 | Excavator / excavator | Digs foundation pit + pond basin |
| 3 | Dump truck / dumptruck | Hauls excavated dirt away, dirt pile shrinks |
| 4 | Crane / crane | Lifts & places big timber/steel beam |
| 5 | Concrete mixer / mixer | Pours concrete foundation slab |
| 6 | Hammer / hammer | Drives wooden posts & frames the cottage |
| 7 | Saw / saw | Cuts roof planks & trusses |
| 8 | Ladder / ladder | Reaches up high to finish the frame |
| 9 | Roof / roof | Red tiled roof lands on cottage |
| 10 | Paint / paint | Cottage walls painted warm yellow/cream |
| 11 | Bridge / bridge | Wooden bridge spans the river |
| 12 | Dam / dam | Little stone dam + water wheel built upstream |
| 13 | River / river | Boulders cleared, clear blue water rushes & sparkles |
| 14 | Tractor / tractor | Wild meadow plowed into neat furrows |
| 15 | Seeds / seed | Seeds sown in rows |
| 16 | Watering can / wateringcan | Watering makes green sprouts pop up |
| 17 | Tree / tree | Apple trees planted along the lane |
| 18 | Fence / fence | White picket fence around cottage & garden |
| 19 | Windmill / windmill | Windmill built on the hill, blades turn |
| 20 | Valley / valley | Flowers, birds, bunting, rainbow: whole valley complete |

Choice distractors are always drawn from this same 20-word pool, 3 cards total, shuffled per story, with no duplicate words and no abstract/out-of-pool options.

## Quality bar
- Runs at 60fps on iPad Safari, no dependencies, no network calls.
- All hit targets >= 88px on iPad landscape; works in both portrait and landscape.
- Forgiving for a 4-year-old: unlimited retries, gentle wrong-answer feedback, repeat-word button always visible, never blocks on a required tap (action auto-completes even if child does nothing).
