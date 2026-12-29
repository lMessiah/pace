# Frame data

## Roster traits

All fighters keep the same core move timing, hurtboxes, blade length and base shield capacity before modifiers. Rei and Ren interpolate sword damage and launch along the blade, with neutral power at its center. First Blood adds 10% HP damage only to an opening unshielded hit; it never changes shield damage, hitstun or knockback. Tailwind multiplies ground/air horizontal speeds, both dash speeds, acceleration and turnaround by 1.06. Nami's air-drift modifier stacks multiplicatively with Tailwind (1.272×) and she receives 20% more shieldstun. Kaze's Fragile Guard has 0.8× shield capacity and 1.3× shieldstun received. Mountain blocks multiply both participants' shield pushback by 0.1. Iwa receives 40% less shieldstun when his shield is struck. Four costume palettes are visual only.

60 frames per second. Startup counts inactive ticks before the first active tick. Shared hitstop freezes action clocks, terrain and round time. Base damage assumes Aki. Positive angles launch upward relative to the hit side. Aerial lag applies when landing before the final four recovery frames.

| Move | Startup | Active | Recovery | Damage | Angle | Force | Landing lag |
|---|---:|---:|---:|---:|---:|---:|---:|
| Jab | 4 | 3 | 9 | 5 | 24° | 1.04× | — |
| Second | 4 | 3 | 10 | 5 | 24° | 1.04× | — |
| Third | 6 | 4 | 17 | 9 | 39° | 1.04× | — |
| Forward | 8 | 4 | 15 | 11 | 35° | 1.05× | — |
| Up | 7 | 6 | 16 | 9 | 87° | 1.62× | — |
| Low | 5 | 3 | 12 | 7 | 20° | 1.04× | — |
| Rush | 8 | 6 | 21 | 12 | 50° | 1.05× | — |
| Neutral air | 3 | 8 | 14 | 8 | 45° | 1.04× | 6 |
| Forward air | 4 | 5 | 17 | 10 | 50° | 1.05× | 7 |
| Back air | 5 | 4 | 19 | 13 | 30° backward | 1.05× | 9 |
| Up air | 4 | 6 | 15 | 9 | 87° | 1.02× | 7 |
| Down air | 7 | 5 | 22 | 14 | 82° upward | 0.75× | 8 |
| Gale Force (Kaze dash attack) | 2 | 10 (frames 3–12) | 12 after active window | 3 | 90° upward | fixed 5.4; 51.3-unit apex rise before DI | 25 |

Kaze has unlimited Gale activations. Press Shield as a ground or air dash starts, or within its first 7 frames, to activate it, whether the bash hits, whiffs, is blocked or is interrupted. A fresh Shield press immediately after the initial dash input works. Attack + dash does not activate Gale. Ordinary dashes are unchanged. Karasu retains five Gale charges per round. Armor covers frames 3–12, absorbs one hit's force (not damage or lethal damage), then expires. A hit causes 4f hitstop, allows jump-cancel after hitstop and refreshes aerial dash availability, but not jumps. In air, Kaze's vertical motion is paused through the bash animation; at its end, a whiff resumes falling and a hit creates the temporary platform. A blocked bash stops and ends its armor; it deals the neutral slash's 9 shield damage and adds 15% shieldstun. Blocked sword attacks add 4f to the attacker's remaining recovery and freeze both players for 5f. Defender shieldstun formulas and school multipliers stay intact, so Iwa and defenders hit by Aki act sooner. Kaze gets 5f disadvantage after defender shieldstun and release lag, with school modifiers applied multiplicatively. The 5.4 vertical launch magnitude reaches a 51.3-unit apex (about 1.6 fighter heights) before DI. On a regular forward slash blocked by baseline guard, the fixed-step simulation measured 9f of defender advantage (reaction punish window). After a successful Gale, Kaze immediately plants in place for up to 14f; jump and attack can cancel into follow-ups after hitstop. His full silhouette stays emerald green through the planting pose, and a hit shows a short rising emerald tornado around the opponent. Whiff recovery is 12f after the active window. Tailwind makes Kaze's ordinary dash speed 4.876 units/frame. Kaze’s emerald icons remain filled and show an infinity mark. Karasu’s icons show his five-charge resource. Training can still set Karasu’s finite count or enable infinite charges for other Gale testing.

The expanded swept shoulder uses a 7-unit radius along a 19-unit leading-body segment, rendered from the same pose. During active frames, three emerald wind ribbons spiral around Kaze's forward-leaning shoulder pose; his sprite and sword palette remain unchanged. A successful grounded hit stops his dash immediately; an airborne hit stops him on a temporary 44-unit green platform beneath his feet. The platform is part of deterministic shared simulation state, disappears as soon as Kaze leaves, is interrupted or is KO'd, and does not restore an aerial jump.

## Hit reaction

D is rounded contact damage and B is base damage. Actual HP loss is capped by remaining health. If attacks trade, use the larger hitstop.

| Class | Hitstop | Hitstun |
|---|---:|---|
| Weak, B ≤ 7 | 3 | ceil(15 + round(0.65 × D) + 1) |
| Medium, B = 8–11 | 5 | ceil(min(30, 18 + D) + 1) |
| Strong, B ≥ 12 | 7 | ceil(min(42, 21 + D) + 1) |
| Sweet, takes precedence | 7 | ceil(min(46, 34 + B) + 1) |

Launch speed is 0.76 for jab and second, otherwise 0.6 + 0.34 × B. Multiply by the mean of 1 and the blade-zone multiplier, then by the move force in the table. Horizontal hit velocity retains 93.9% per tick. Down air adds 8 hitstun frames (still capped at 46) and launches steeply upward so it can route into an up slash.

Up air's visible sword pose and collision share a 180° swept arc, including coverage behind the fighter. When the second jump has been spent and the fighter is still rising, up air interrupts that upward burst. A hit-confirmed grounded up slash can cancel into jump squat; a held jump + up + attack chord buffers the up air through the squat. The route has been checked at inner, middle and tip contact for Rei, Aki and Ren. Low slash costs twice its damage-scaled amount against shield, plus shield's ordinary passive drain.

## Movement and defense

| Parameter | Value |
|---|---|
| Walk / run / initial dash | 1.8 / 3.2 / 4.6 units per tick |
| Ground acceleration | 0.65 units per tick² |
| Double tap window / dash duration | 12 / 10 frames |
| Dash input | Settings > Controls switches between double tap and the rebindable Dash key (default C) |
| Air dash | Same 4.6 speed and 10-frame burst; preserves vertical motion, no invulnerability, ends back in rise/fall |
| Wind ground / air dash | 4.876 speed; Wind air horizontal cap 2.65. Kaze ordinary dashes are unchanged; Gale Force hit refreshes aerial dash availability |
| Aerial shield | Hold Shield in the air; horizontal motion stops, vertical velocity and gravity continue |
| Jump squat up-cancel | Fresh Up + Attack during the first 5 squat frames cancels takeoff into the grounded up slash |
| Jump, attack and shield buffers | 5 action ticks including press, frozen by hitstop |
| Jump squat / regular landing | 6 / 3 frames |
| Short / full / double jump speed | 4.5 / 6.6 / 5.8 |
| Up-air double-jump cancel | Up air interrupts the second jump's burst for 12 simulation ticks after launch |
| Air drift target / acceleration | 2.5 / 0.20, steering reduced to 55% during attacks |
| Gravity / fall cap / fast fall | 0.30 / 4.6 / 7.2 |
| Shield durability / drain | 100 / 0.33 per frame plus 1.8 × D per block |
| Block freeze / guard stun | 5 / round((3 + 0.58 × D) × attacker × defender traits) |
| Sword block attacker recovery | +4 frames after a block |
| Shield release / regen delay / regen rate | 3 / 18 / 1.25 per frame |
| Guard break | 12 committed frames, 180-frame lockout, 80% walk and run |
| Mountain shield pushback | Both the defender and attacker multiply shield pushback by 0.10 on a successful block |
| Surface tech window / recovery | 7 / 4 frames |
| Escape threshold / duration / invulnerability | 3 hits / 11 frames / first 5 frames |
| Escape speed / recovery or landing | 5 / 14 frames |

## Tutorial drills

The tutorial is grouped into Movement & tech, Combos, Spacing, Shield pressure and Shield defense. SHFFL grading requires a short hop, aerial, fresh post-aerial fastfall and landing. Spacing lessons use the actual sword collision coordinate: tip is the outer 25% of the blade and hilt is its inner 35%. Pressure drills verify a real down-tilt shield block. Combo routes grade down air into up tilt and up tilt into jump-cancelled up air.

Kaze's Character Mastery lesson verifies an ordinary free dash and a real Gale hit. It explains the vertical launch and aerial dash refresh, but does not promise a guaranteed aerial combo; DI and position change follow-up windows.

Karasu adds no exclusive sword move or frame data. He uses the shared moves and Kaze Gale Force configuration. His uniform blade modifier is 1.20× at every contact point; all inherited passive values are listed in `docs/COMBAT.md` and come from the central shared configuration.
