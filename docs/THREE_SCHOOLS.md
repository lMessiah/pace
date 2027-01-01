# The Three Schools update

## The nine fighters

Roster order in saved accounts remains ID-based, while fighter select is arranged by school. Every fighter shares baseline HP, sword frame data, hurtboxes, physics and controls. `shared/sim.ts`'s `fighterConfig` is the only character balance table.

| Blade | Wind | Mountain |
|---|---|---|
| **Rei — The Tip** · tip +20%, air acceleration −20% | **Tsubame — The Swallow** · one extra aerial jump, no air shield | **Daigo — The Anchor** · 50% DI, tilt endlag +10% |
| **Ren — The Hilt** · hilt +20%, ground acceleration −20% | **Kaze — The Gale** · Gale Force, shield durability −20% | **Iwa — The Boulder** · 40% less shieldstun received, jump height −15% |
| **Kaede — The Assault** · shieldstun inflicted +45%, max ground dash speed −15% | **Nami — The Current** · horizontal air drift +20%, shieldstun received +20% while blocking | **Aki — The Sentinel** · shield durability +30%, shieldstun inflicted −15% |

## School passives

Each school grants one shared passive in addition to its members' existing individual strength and weakness. These are stored separately from `fighterConfig` in `schoolPassives`.

- **Blade · First Blood:** the first unshielded damage hit when a defender is not in hitstun deals 1.10× HP damage. It does not change hitstun, shield damage or launch strength. A shielded hit does not consume the opening. The condition uses defender combat state, not the optional combo HUD.
- **Wind · Tailwind:** movement speed, horizontal air speed, both dash speeds, ground/air acceleration and turnaround response each multiply by 1.06. Nami's air drift stacks multiplicatively: 1.20 × 1.06 = 1.272. Gravity, jumps and fall speed do not change.
- **Mountain · Immovable:** when a Mountain fighter blocks, defender and attacker shield pushback both multiply by 0.10. Shield stun, durability and unshielded launch are unchanged.

## Kaze · Gale Force

Ordinary ground and air dashes remain free. Press Shield as a dash starts or in its first 7 frames to activate Gale Force; Attack + dash remains an ordinary sword action. It has 2f startup; frames 3–12 are active and armored (the full dash plus two frames); 3 damage; 25 hitstun; vertical launch magnitude 5.4 before DI, producing a 51.3-unit rise (about 1.6 fighter heights); 4f hitstop; and 12f whiff recovery after its active window. A hit shows a short rising emerald tornado around the opponent. In air, Kaze hangs at the activation height through the bash animation; at its end, a whiff resumes falling and a hit creates the temporary platform under him. On successful contact, Kaze plants completely still for up to 14f and is rendered solid emerald; buffered jump and attack can lead to sword follow-ups after hitstop. A hit refreshes Kaze's aerial dash, not his jump. Blocking either fighter’s bash forces a recoil arc with 16 frames of disadvantage on level ground and at least 10 frames of grounded recovery. Shield ends the bash, uses 9 shield damage (the neutral slash reference) and inflicts 15% extra shieldstun. Fragile Guard has 20% lower maximum shield and receives 30% more shieldstun; shieldstun traits on both fighters multiply together. Kaze's CPU can use Gale whenever spacing allows. Karasu uses Gale for close punishes and selected openings.

The shoulder collision uses a swept capsule from the previous to current shoulder pose. The same compact shoulder endpoints are used by the training geometry overlay. Armor consumption, hit/cancel state and recovery live on `Fighter`, so rollback snapshots restore the exact Gale state. The tutorial verifies a free dash and a real Gale hit; it describes conversions as attempts because DI and spacing change whether they connect.

The Blade school icon is a custom sword, Wind is a swallow silhouette, Mountain is an angular stone. Contact regions are measured from hilt to tip: 0–35% inner, 35–75% middle, 75–100% tip. These drill boundaries are independent of power. The opposite half stays at 100%, and power rises linearly from center to 120% at the favored end. All nine have four costume palettes; costumes never change hurtboxes or stats.

Settings > Schools & Fighters renders all fighter strength and weakness values from the same configuration. It includes the contact diagram and a direct training entry. The match select uses the same descriptions and shows when an active ruleset disables an effect.

## Zen Garden

Stage ID 16 is the quiet, flat morning garden. It has a static main floor and remains outside the competitive `stages` list. Decoration is rendered in `client/scenery.ts`; it does not participate in simulation. Dojo and lessons can use it without changing competitive stage selection. Existing training geometry tools remain optional.

## Dojo roster

Fixed challenges award Gold and have no CPU difficulty dependency. Duel medal mapping follows the existing difficulty names: Easy Bronze, Normal Silver, Hard Gold, Expert Gold plus mastery. `pref.dojoMedals` keeps the greater medal and the best recorded completion time. The Duelist rotates through fighter IDs 0–8 and restores HP between fights; the Mountain rotates through three opponents and carries the player's remaining HP.

| Group | Challenge | Type | Objective/record |
|---|---|---|---|
| Precision | The Needle | Fixed | Ten consecutive actual Rei tip contacts |
| Precision | The Hammer | Fixed | Ten consecutive actual Ren hilt contacts |
| Precision | The Middle Way | Fixed | Eight consecutive middle-blade contacts |
| Precision | Perfect Distance | Duel | Win as Rei or Ren with 60% of hits in the strong blade region |
| Movement | Falling Leaf | Fixed | Jump, fastfall, then drop a raised platform |
| Movement | The Swallow | Fixed | Use Tsubame's two aerial jumps and land safely |
| Movement | Footwork | Fixed | Dash five times through the sparring lane |
| Movement | High Ground | Fixed | Land on three elevated platforms within 45 seconds |
| Movement | The Floor Is Lava | Duel | Win with every damaging hit made airborne |
| Offense | The String | Fixed | Five-hit true combo |
| Offense | The Anvil | Fixed | Break the training dummy's guard with sword pressure |
| Offense | Punishment | Fixed | Five hits during the dummy's actual attack recovery |
| Offense | Relentless | Duel | Win within 75 seconds |
| Defense | The Wall | Fixed | Block five attacks |
| Defense | Second Chance | Fixed | Perform five fresh-input techs |
| Defense | Redirection | Fixed | Use DI and avoid five follow-up windows |
| Defense | Escape Artist | Fixed | Recover from disadvantage and return to center five times |
| Defense | Untouchable | Duel | Win without taking damage |
| Trials | The Survivor | Duel | Win from 1 HP |
| Trials | The Duelist | Duel | Beat all nine fighters consecutively; restore HP between fights |
| Trials | Broken Guard | Duel | Win without shielding |
| Trials | The Reversal | Duel | Win from 25 HP against full HP |
| Trials | The Mountain | Duel | Beat three opponents using one shared health bar |

Dojo scoring in `client/dojo.ts` consumes actual simulation hit, block, break, tech, damage, movement and match events. It uses no separate visual-only progression. The game freezes on challenge completion and offers Retry, Change fighter, Next challenge and Dojo.

## Tutorial and combo routes

The combo course contains fifteen exercises: second slash, full three-hit chain, launch chase, up-air juggle, hit-confirmed up tilt into up air, down air into up tilt, neutral-air into forward-air, Rei tip chain, Ren hilt chain, platform launch extension, outward-DI up-air confirm, inward-DI up-air confirm, up-DI juggle, outward-DI aerial string and up-DI down-air route. The current graders require true combo state on the routes that advertise a combo. Rei/Ren spacing routes also require two hits in the requested actual blade region.

Current DI settings are None, Inward, Outward, Up, Down, Up-In, Up-Out, Down-In, Down-Out, Random per combo and Random per hit. Their input is injected through the real player's hitstop input mask. Training exposes the same selector. Adaptive per-hit route scoring and a button-by-button real-engine demonstration player are not currently implemented; see [known issues](KNOWN_ISSUES.md).

## Special rulesets

`MatchRules` is carried by every Game and cloned into rollback snapshots. `presetRules` constructs Standard, One Cut, Blitz, Endurance, Iron Duel, Mirror, King of the Hill, Classic and Random Duel. The Custom editor bounds HP (1–999), time (0–360 seconds), damage/knockback (0.25–3.0) and best-of (1/3/5). Standard remains 100 HP, 90 seconds, guard and aerial movement, best-of-three.

The host sets room rules. Guest readiness requires an exact rules payload match; updates preserve locked selections. Node rooms carry the config in lobby state. The hosted Worker persists it in D1 via `drizzle/0002_school_rulesets.sql`. A match seed is derived from the room rules and match number; round resets advance that seed consistently.

## Verification commands

```sh
node --import tsx --test tests/combat.test.ts tests/rulesets.test.ts tests/dojo.test.ts tests/tutorial.test.ts tests/cloudflare.test.ts
npm run build
npm test
```

The local network suite binds a loopback server and may need the host's network-test permission. It checks room reconnect and custom rule synchronization. The automated tests do not constitute human match balance testing or verification of every Dojo route on every CPU difficulty.

## Karasu Tengu

Karasu is a boss opponent, not one of the nine standard fighters. His effective stats are composed by `fighterStats(9)` from the live configuration: uniform 1.20× Rei-tip sword strength, First Blood, Tailwind, Immovable, 20% extra shieldstun, Tsubame's extra aerial jump, Gale Force, Nami's air drift, Daigo's 50% DI, Iwa's reduced shieldstun received and Aki's shield durability. The current Aki strength is +30% maximum shield durability; it is not shield regeneration. Karasu has no fighter weaknesses. See `docs/COMBAT.md` for the values and `docs/MULTIPLAYER.md` for the noncompetitive room ruleset.
