# Fighters, poses and scenery

## Adding a fighter

1. Append an entry to `roster` in `shared/sim.ts`. Preserve existing IDs because profiles store numeric indexes. Define a blade profile and focused trait. The three damage multipliers apply to the inner blade, middle and tip. Hit detection selects a zone by distance along the blade at first contact. Keep shared physics identical unless a listed roster trait explicitly changes it.
2. In `client/fighters.ts`, add a seven-color row to `dyes`. These colors control dark cloth, light cloth, trim, highlight, hair shadow, base hair and hair highlight. Four clothing colorways are derived from the palette with `costumeDyes`; the player picks them with V in selection. Add unique hair or clothing shape details in `drawFighter`.
3. Add a row group to `faces`. Each string is a row of pixels beginning eight pixels left of the face origin. The first row starts fifteen pixels above it. Spaces are transparent. The key in `head` maps each letter to an ink. Full sprites and selection portraits share these maps.
4. Update the selection card's short gimmick and stats. The roster length drives most server/account validation; also update Worker bounds and its D1 fighter constraint migration. Verify both sides, a mirror match, costume persistence in a room, an account save, and training with geometry visible.
5. Regenerate the sheets and repeat gameplay and balance tests before release.

## Animation

The body is drawn facing right in local coordinates and mirrored by the fighter's facing. The origin is at the feet. Use elapsed simulation ticks for movement, the attack pose and hit reactions. Decorative motion uses the render clock. A pose is never a gameplay timer.

Edit `shared/geometry.ts` to change sword movement. The previous and current blade endpoints are the source for rendering, the sweep test and the training overlay. When substituting hand-drawn body sprites, leave the weapon arm and blade dynamic. Draw a source rectangle with nearest-neighbor sampling before the arm and blade. Ensure the feet share one anchor and the head and torso line up with `hurt(f)` in standing and crouching poses.

In the training overlay, green circles show hurt regions. Cyan marks a raised shield. The previous blade is purple. The current blade is red near the hand, gold through the middle and cyan at the tip. A translucent red fan indicates the active sweep, sampled at one-pixel intervals for display. The simulation tests the continuous sweep against moving circles. The red launch arrow shows original direction and the white arrow tracks velocity.

## Sprite export

Install Playwright Chromium with `npx playwright install chromium` and run `npm run sprites`. To use another compatible local executable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. The transparent `assets/fighter-0.png`, `fighter-1.png` and `fighter-2.png` sheets show Rei, Aki and Ren. Each 96 × 96 cell anchors at (48, 64). Eight columns sample odd ticks 1 through 15 for movement and sample startup, active and recovery frames for strikes. The `states` array in `tools/sprites.ts` gives the row order, followed by every move in the order declared in `moves`. The stage contact sheet is `assets/stage-preview.png`. The runtime draws from source definitions, so PNG edits alone do not change gameplay.

## Stage art and camera

In `shared/stage.ts`, use the layout list for collision geometry and the platform function for motion. Stage art reads each live platform position every frame. Change the cached scenery in `client/scenery.ts`. The sky, buildings and foliage layers move at different rates. The floor is at y=231 in the 480 × 270 world. Preserve contrast against the fighters and keep non-playable structures distinct from platform edges. Check each corner, the jump ceiling, menu crop and thumbnails.

The camera in `client/art.ts` smooths the midpoint and zooms up to 1.34× with safety bounds around the fighters. The HUD is drawn in screen coordinates below the fighting area. Reduced motion uses a fixed full-stage view.
