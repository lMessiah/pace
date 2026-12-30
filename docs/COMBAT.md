# Combat and schools

Pace uses a deterministic 60 Hz simulation. Standard is 100 HP, a 90-second round and best of three. A round ends on a knockout or a non-tied timer result. Equal HP enters sudden death; the first damaging hit decides it, while same-tick trades replay the round. Best of one and five are available.

## Shared sword game

Every fighter uses the same controls and twelve move families: neutral, second and third slash; forward, upward, low and running slashes; neutral, forward, back, up and down aerials. Direction chooses the move, movement direction controls facing, and there are no character-only inputs. Check [frame data](FRAME_DATA.md) and `shared/geometry.ts` for editable startup, active, recovery, landing, pose and launch values.

The renderer and simulation use the same sword pose. Collision sweeps the blade between consecutive frames against body hurt circles. Contact position is measured from hilt (0) to tip (1), and the earliest real contact selects the blade region. Training's geometry overlay shows hurt circles, current and previous blade poses, sweep, contact region, shield and launch direction.

Rei and Ren deal baseline damage and launch on the opposite half of the sword. From the midpoint, both scale linearly to 1.20× at Rei’s tip or Ren’s hilt. First Blood multiplies opening damage before rounding (up to 1.32×), leaving launch unchanged. Training displays the blade multiplier separately. Karasu gets 1.20× everywhere once. Other fighters have uniform 1.00× blades.

Rei starts and reverses air drift at 80% acceleration. Ren starts and reverses ground movement at 80%. Both keep normal top speeds, dash velocities and jump physics. The CPU aims for closer steering distances as Ren.

## The three schools

All nine share baseline HP, hitboxes, frame data, acceleration, physics, sword, and shield. School memberships do not stack bonuses. The sole source of character differences is `fighterConfig` in `shared/sim.ts`.

| School | Fighter | Shared passive | Strength | Weakness |
|---|---|---|---|---|
| Blade | Rei · The Tip | First Blood: +10% opening-hit damage | +20% sword tip damage and launch | −20% horizontal air acceleration |
| Blade | Ren · The Hilt | First Blood: +10% opening-hit damage | +20% sword hilt damage and launch | −20% horizontal ground acceleration |
| Blade | Kaede · The Assault | First Blood: +10% opening-hit damage | +20% shieldstun inflicted | −15% maximum ground dash speed |
| Wind | Tsubame · The Swallow | Tailwind: +6% movement and responsiveness | One additional aerial jump | Cannot shield in the air; tech input remains usable |
| Wind | Kaze · The Gale | Tailwind: +6% movement and responsiveness | Gale Force: armored dash that launches opponents | −20% shield durability; +30% shieldstun received |
| Wind | Nami · The Current | Tailwind: +6% movement and responsiveness | +20% horizontal air drift | +20% shieldstun received when struck on shield |
| Mountain | Daigo · The Anchor | Immovable: −90% shield pushback for both fighters | +25% DI directional authority | −10% outgoing attack knockback |
| Mountain | Iwa · The Boulder | Immovable: −90% shield pushback for both fighters | −40% shieldstun received when shield is struck | −15% jump height |
| Mountain | Aki · The Sentinel | Immovable: −90% shield pushback for both fighters | +30% shield durability | −15% shieldstun inflicted |

Iwa's jump velocity is scaled by the square root of the height ratio, so the resulting apex is actually 15% lower with unchanged gravity. Shieldstun effects change only shieldstun frames. Daigo changes the direction blend, not launch magnitude. Kaze's and Aki's shield meters scale with their durability. Tsubame's grounded shield, air dash and surface tech are unaffected by the air-shield restriction.

Four palettes per fighter are cosmetic. Equivalent hurtboxes are shared. Settings > Schools & Fighters renders the same definitions used by the simulation.

## DI and defense

The defender's last hitstop input blends with the natural launch vector. Baseline weighting is 65% natural and 35% normalized input. Daigo raises input authority to 43.75%. The resulting vector is normalized once and receives the original move launch magnitude, so DI cannot erase knockback. Gravity and horizontal decay continue after hitstop. Hitstun is a whole-frame countdown, rounded up at state entry, so interpolated blade damage cannot strand a fighter below zero.

Shield blocks grounded and aerial sword strikes if the attack meets shield coverage. Durability, shieldstun and pushback depend on contact. Down slash costs twice its usual shield durability. Shield regenerates after release; a break temporarily disables guard and slows ground movement. Shield can be left with a dash or jump. A fresh shield edge close to impact can tech a wall or platform; holding it early does not tech.

## Rulesets

Standard defaults remain unchanged. Other presets are isolated by a `MatchRules` object in every `Game` state and rollback snapshot:

- **One Cut:** 1 HP each; first damaging exchange wins the round.
- **Blitz:** 30-second rounds.
- **Endurance:** 300 HP and a 180-second timer.
- **Iron Duel:** shield disabled; impact tech remains.
- **Mirror:** both use the same fighter; costume stays separate.
- **King of the Hill:** uncontested center control to 30 seconds; knockouts or stage exits reset fighters and health.
- **Classic:** no aerial jumps or air dashes; ordinary jumps, attacks and fastfall remain.
- **Random Duel:** deterministic seed chooses fighters, costumes and eligible competitive stage, then advances between rounds.
- **Custom:** bounded per-player HP, timer, best-of, shield rules, aerial jumps/dash, damage, knockback and randomization.

The host owns private-room setup. Ready locks the fighter and costume through later stage and rules changes. Rules are stored in lobby state and used to construct the same simulation on both peers. The Worker stores the rules JSON using migration `0002_school_rulesets.sql`.

## Editing

Change fighter strengths in `fighterConfig`; change neutral frame data and sword poses in `shared/geometry.ts`; change preset defaults in `presetRules` in `shared/sim.ts`. Do not put ruleset effects in rendering. Run `npm test` and `npm run build` after edits.

Shared school modifiers live in `schoolPassives`, separate from each fighter's one strength and weakness. `roster` applies school and individual movement factors once when deriving effective stats. `resolve` uses defender state for First Blood eligibility and shared Mountain block pushback. Kaze's special data is centralized in `kazeGaleForce`. Holding Shield while starting a ground or air dash activates Gale. Attack + dash does not activate Gale. A hit refreshes aerial dash availability (not jumps). Gale armor, hit, cancel and recovery fields are ordinary fighter state, so rollback snapshots include them. The shoulder is swept from its pre-step pose to its post-step pose and uses the same endpoints as its debug overlay.

Gale Force starts 2f after activation; its active and one-hit armor window is frames 3–12, covering the whole dash plus two frames. Press Shield as the dash starts or during its first 7f; a fresh press just after the initial dash input works for ground and air dashes. It deals 3 HP, launches vertically at fixed magnitude 5.4 (51.3 units, about 1.6 fighter heights before DI at 0.30 gravity) with 25f hitstun and 4f hitstop. The shoulder uses a swept capsule with 7-unit radius along a 19-unit leading-body segment, rendered by the same pose and shown in Training. During the bash Kaze is solid emerald green. In air, vertical movement pauses for the full bash animation. A whiff resumes gravity when that animation ends; a hit creates a 44-unit temporary green platform under Kaze at the end of the animation. Kaze can jump or attack cancel after hitstop; the platform is created before the buffered follow-up is processed. The platform is ordinary deterministic collision, supports follow-ups, does not refill an aerial jump, and disappears as soon as Kaze leaves, is interrupted, or is KO'd. A fresh Down drops Kaze through this temporary platform immediately. Its drop-through reference is cleared safely when the platform is removed, so the following simulation frame cannot read a stale platform index. A whiff locks actions for 12f after the active window. A hit displays a brief rising emerald tornado around the launched fighter. A shielded hit freezes both players for 5f and adds 4f attacker recovery on ordinary sword attacks. Defender shieldstun still uses the existing character multipliers: Iwa remains less stunned and can act earlier; Aki still inflicts less shieldstun. A baseline forward slash now leaves a measured 9f punish window on a baseline shield. A shield block uses the first neutral slash's 9 shield damage and 15% extra inflicted shieldstun; baseline block disadvantage is about −5f. Kaze's Fragile Guard is multiplicative with the attacker's shieldstun trait: Kaede's 1.20 × Kaze's 1.30 = 1.56× baseline before frame rounding.

## Karasu's inherited combat

Karasu is boss-only simulation ID 9, not a standard playable fighter. His blade is uniformly 1.20× (the current Rei maximum tip multiplier), so contact location does not change his own power. His inherited First Blood affects only the first unshielded hit of a combo. His combined shieldstun inflicted is Kaede's 1.20×; received shieldstun is Iwa's 0.60× because Aki's shieldstun weakness is not inherited. He has Aki's 130 maximum shield, 1.06× Tailwind factors, 1.272× air drift, Daigo's 43.75% DI input weight, three total jumps and Gale Force. Mountain's 0.10× block pushback applies as usual.

The live Aki config grants +30% shield durability and does not currently define a regeneration modifier. Karasu inherits that configured strength; no regeneration statistic was fabricated. Karasu has no other individual weaknesses. His aura and entrance are renderer-only. Challenge the Master is noncompetitive and leaves Standard mechanics untouched.

## Grandmaster behavior and arena

The Grandmaster has one consistent CPU policy. Its aggression does not change at health percentages. In neutral it samples already-applied player inputs with a seeded 10–13 frame observation age and varies bait timing, approach direction, whiff punishes, shield-aware spacing, and aerial follow-ups. No future inputs or hidden state are read. In addition to the Zen Garden art, the exclusive Dojo arena uses Courtyard's two raised platforms. At seeded intervals Karasu disappears in a dust burst for exactly 30 simulation ticks, then reappears far away (60%), behind the opponent (30%), or at his departure point (10%). Boss and player teleports use the same seeded roll. If a wall blocks the space behind the opponent, Karasu lands far away. The third ladder hit always sends him far away. Teleport phase, route, destination, and schedule are part of rollback snapshots. Karasu can commit to guarding an opening dash before either fighter moves. Later guard windows use spacing recorded 15 frames earlier and long-term attack frequency. He schedules them six frames ahead for 10–16 frames. A fresh dash or attack cannot trigger or extend a guard. Feints can draw out his black shield. After a block he can short-hop into neutral air against a cross-up or drop shield for a close jab confirm.

Karasu deals half the usual HP damage, rounded up per hit, including Gale, Crescent and hits against armor. Shield damage, hitstun, hitstop and launch physics retain their full values.

Karasu takes off in two frames and has one frame of ordinary landing lag. Aerial attacks still carry their usual landing penalties. He short-hops out of ground dashes, bursts forward in the air and double-jumps to intercept high targets. On the first two clean sword hits he can immediately cancel into a rising air dash at seven units per frame, even from a grounded strike. This requires air dashing to be enabled. He aims once after directional influence resolves, then brakes into a neutral, forward or up aerial using the current hit trajectory. Pursuit is vulnerable. A shielded strike cannot trigger it.

Three linked hits on a surviving opponent trigger Crescent, a protected 12-frame arcing cut that holds the target until frame six, strikes once for 12 base damage, leaves a floating 武 (“martial”) seal and returns Karasu to his starting position. A trade on hit three prevents the confirm. His spotlight uses sparse shide zig-zags, inspired by paper streamers on Shinto sacred ropes, in place of orbiting confetti. Post-match coach dialogue has been removed; the result actions remain.

### Repeated jabs and down tilts

During one uninterrupted combo, each landed jab hit counts for one point and each down tilt counts for two. If the string includes a jab, reaching six points triggers the vertical escape anywhere. A full jab string followed by down tilt and one more jab is enough. Restarting jab also counts. Pure down tilts trigger the escape on the third consecutive hit against a wall. Ren's third consecutive down tilt otherwise uses ordinary launch and hitstun.

An unrelated damaging move or the victim leaving hitstun resets the count. The triggering hit still deals damage. A surviving victim can act as soon as hitstop ends.
