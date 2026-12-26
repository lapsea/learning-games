# Little Valley Builders — Art Direction

**North star:** `docs/concept.svg` (1600×900, stage 20 finished valley). Every canvas render, choice card, and UI chrome element should feel like a still from that same handcrafted miniature clay-and-wood diorama. Read it side-by-side with any screenshot during review.

## 1. Color tokens (exact values)

| Role | Token | Hex |
|---|---|---|
| Sky warm cream | `sky-cream` | `#F6EEDC` |
| Sky soft blue | `sky-blue` | `#BFDDE8` |
| Meadow mid / light | `meadow`, `meadow-light` | `#86B365`, `#A9C973` |
| Clay light / deep | `clay`, `clay-deep` | `#C97A4B`, `#A75E38` |
| Construction yellow | `build-yellow` | `#F2B632` |
| Construction orange | `build-orange` | `#E8732A` |
| River teal | `river-teal` | `#4B9EA8` |
| Cottage cream | `cottage-cream` | `#FBEBD0` |
| Roof terracotta | `roof-terracotta` | `#D25C42` |
| Ink / walnut outlines | `ink` | `#3E3128` |

Supporting tones (derived from the concept, keep low-saturation): sun glow `#FFF7DA`; cloud underside `#E8E1D2`; far hill `#96BAA7` → `#B7D2C1`; river highlight `#B5E2DF`, deep bank `#356F79`; road fill `#E0B589` → `#B98559`; roof shade `#A8402C`; wood plank `#D7A16B` → `#B07443`; glass `#B5DDE3` → `#8FBEC9`; rubber tread `#5C4E43` → `#332B25`; topsoil `#8F5B3C` → `#74462E`; pebble bed `#DCC9AB`; picket white `#FFF6E5`; apple red `#E06A50`; skin `#F3C9A0`.

Rules: **no pure white, no pure black, no neon.** All outlines use `#3E3128` at 1.5–3.2 px (virtual units), round caps and joins; never uniform 1 px hairlines. No saturated corporate gradients — use 2–3 stop gentle gradients plus a 5–9% warm paper grain overlay and a soft corner vignette (`#3E3128` @ 0.2 at edges).

## 2. Lighting model

- **Key light:** warm morning sun from upper-left (~10 o'clock), rendered as a `#FFF7DA` radial glow near virtual `(248, 142)` and a diagonal `#FFF6DA` wash across the frame.
- **Shadow direction:** soft shadows fall **down-right** on hills/trees and **down** on ground-contact ellipses; `feDropShadow` equivalent `dx=-2..-4, dy=7..9, blur=8..10, #4A3526 @ 0.22`. Contact ambient occlusion: flattened ellipse under each vehicle, tree, cottage, and fence post in `#4A3526`/`#4E6D43` @ 0.25.
- **Form shading:** each volume gets a lit top-left face (`+8–12%` warmth), a base face, and a shaded right/bottom face (`−10–15%` value, shifted toward `#3E3128`). Windows and glass carry a small diagonal white highlight at upper-left.
- **Depth:** three hill bands desaturate with distance (far `#B7D2C1` → mid `#A7CA8E` → meadow `#A9C973`/`#86B365`); clouds use `#E8E1D2` undersides; foreground cutaway is darkest and highest-contrast.

## 3. Vehicle proportions & toy-scale rules

Virtual frame 1600×900; ground contact line `y ≈ 620` (varies ±30 with terrain); action band `y = 340..660`.

- **Base scale `1 ≈ 150 px` wide** in virtual units; hero poses may use `1.1–1.35`. Height-to-width ratio **0.75–1.05** — squat, chunky, palm-sized toy silhouette, never realistic long low machinery.
- **Wheels/treads are oversized:** rubber tread height ≈ 24–28% of total vehicle height, big rounded lugs, cream hubcaps with central bolt; cab glass ≈ 30% of height so the kid driver in a `#F2B632` hard hat reads clearly at 120 px card size.
- **Mechanics must be legible:** bulldozer blade with twin push arms; excavator boom/stick/hydraulic pistons (walnut cylinder + `#D4CEC0` rod) and toothed bucket; dump truck ribbed tilted bed with heaped clay; visible exhaust puffs and amber beacon (`#F2A632` + soft glow) on every motorized machine.
- **Shared visual language:** hand icons (hammer, saw, ladder, roof, paint, bridge, dam, river, tractor, seed, watering can, tree, fence, windmill, valley) use the same walnut outlines, soft drop shadow, and 2-tone clay fill, so cards and world look like one toy set.

## 4. Choice card silhouette rules

- 3 cards only, drawn from the 20-word pool; **silhouette must be distinguishable at a glance** — exaggerate the defining feature (blade, boom, tall bed, round hat, pitched roof, 4 windmill sails) and remove fine interior detail below ~2 px at card size.
- Card background: warm cream `#FFF8EA` with a subtle `#E8D8BC` inner border and soft recessed shadow; icon centered on a `#F6EEDC`→`#BFDDE8` tint disc of `getMeta().tint`, auto-fit to ~62% of card width/height with generous padding.
- Every icon: thick `#3E3128` outer contour, clear positive/negative space between limbs, high-contrast fill against the card tint, and a small ground-shadow ellipse so it feels like a physical toy sitting on a shelf.
- Never rely on color alone to distinguish two cards; two identical silhouettes are a bug.

## 5. UI layout (touch-first, iPad Safari)

**Safe areas:** respect `env(safe-area-inset-*)`; all hit targets **≥ 88 px** on iPad landscape, no hover-only affordances, 44 px minimum for parent-only controls.

| Element | iPad landscape (1024×768 / 1366×1024) | iPad portrait (768×1024 / 820×1180) |
|---|---|---|
| Top bar | Height 84–96 px: progress dots left (20 dots, compact), word/listen button center-right, parent-safe replay button far right; translucent cream `#FFF8EA` @ 0.92 with walnut bottom hairline. | Height 88 px: progress row above, listen + replay below or inline; keep total ≤ 112 px. |
| World canvas | Full-bleed 1600×900 virtual frame, letterboxed/cropped to fill; critical action stays in `x=180..1420, y=340..660` so the tray never covers it. | Same virtual frame fitted to width with mild vertical pan/zoom toward `cameraFocus`; keep `y=340..660` above the tray. |
| Choice tray | Overlays lower **24%** (≈ 184–245 px): 3 equal cards side by side, ~260–380 px wide × ≥ 140 px tall, 16–20 px gaps, centered. | Lower **28–30%** (≈ 290–340 px): 3 cards side by side if width ≥ 760 (each ≥ 220 px wide × ≥ 150 px tall), or 2+1 grid only below 700 px; never shrink hit targets under 88 px. |
| Feedback | Correct: gentle card scale-up + sparkle, no harsh flash. Wrong: soft wobble + dim, unlimited retries. | Same; keep the repeat-word button visible at all times. |

Typography: system rounded sans (`ui-rounded, "SF Pro Rounded", system-ui`), walnut `#3E3128`, large 20–26 px labels under icons; no external fonts.

## 6. Five concrete quality checks (compare screenshots to `concept.svg`)

1. **Palette & warmth:** sample sky, meadow, clay, river, cottage, roof, and yellow/orange machines — all within the exact tokens above; no neon, no pure white/black, and the upper-left warm glow + subtle paper grain are present.
2. **Lighting & grounding:** sun from upper-left, shadows consistently down-right, and *every* vehicle/tree/structure has a soft contact shadow ellipse — nothing floats; the foreground cutaway shows topsoil → clay → pebbles with visible roots and rounded stones.
3. **River continuity at stage 20:** the teal river visibly winds from the stone dam + wooden waterwheel, passes *under* the wooden bridge (with water visible on both sides of the deck), and reaches the foreground cutaway; the bridge must read as spanning water, not grass.
4. **Toy-scale mechanical read:** bulldozer, excavator, and dump truck are chunky (height ≈ width), with lugged rubber treads/wheels, glass cabs showing the yellow-hat driver, amber beacons, hydraulic pistons, and a soft exhaust puff — recognizable at both card size and world size.
5. **Diorama completeness & tray safety:** at stage 20 the cottage (terracotta tiled roof, chimney, windows, picket fence, garden furrows with sprouts), apple trees, windmill, bunting, wildflowers, birds, and faint rainbow are all present; in live screenshots the bottom choice tray does **not** cover the cottage door, bridge deck, vehicle cabs, or active digging zone (`y=340..660`), and all 3 cards have unmistakably distinct silhouettes.
