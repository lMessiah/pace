# Frame data

60 frames per second. Startup counts inactive ticks before the first active tick. Hitstop freezes action clocks and round time. Numbers below assume Ash. Damage, push and stop for sword refer to each link.

| Move | Startup | Active | Recovery | Reach | Damage | Stun | Stop | Push | Guard cost | Defender advantage |
|---|---:|---:|---:|---:|---|---:|---|---|---|---|
| Sword | 5 | 3 | 13 / 13 / 20 | 30 | 9 / 7 / 10 | 14 | 3 / 3 / 5 | 5 / 7 / 40 | 17 | +8 |
| Spear | 11 | 4 | 21 | 58 | 12 | 17 | 4 | 26 | 22 | 0 |
| Hook | 9 | 4 | 26 | 44 | 9 | 20 | 4 | 44 | bypass | — |
| Bow | 8–60 charge | flight | 5 | arena | 7–21 | 12 | 3 | 16 | bypass | — |

Bow interpolates speed from 4 to 8.5 units per frame. Full charge can be held indefinitely. Catch recovery lasts 8 frames. Shield raises in 2 frames and releases in 3. Passive drain is 0.4 per active tick, with 2.5 regeneration after 10 ticks away. Break lasts 420 combat ticks and multiplies walk and sprint speed by 0.65. A wall slam adds 6 stun frames. A fresh shield edge on the impact tick or six preceding ticks replaces remaining stun with 3 recovery frames.

Walk 1.55, sprint 2.35, dash 4.8 for 10 frames followed by 7 locked frames. Double tap within 12 ticks. Clank lasts at most 28 combat frames. Neutral recoil lasts 10. Winners commit 14 frames and inflict 12 / 14 / 10 damage and 32 / 44 / 52 push for sword / spear / hook.

## Cancels

Attack presses buffer for six action ticks, including the press tick. Hitstop accepts presses and freezes buffer expiry. A landed sword can link immediately after hitstop with a fresh press until hit three. Third slash has seven extra recovery frames and cannot cancel. A sequence may spend one switch to a different weapon or shield after completing this many recovery frames.

| Sword | Spear | Hook | Bow |
|---:|---:|---:|---:|
| 5 | 10 | 19 | 1 |

A switched attack cannot switch again before neutral. Sword links retain the spent switch flag. Block locks the attacker through the entire remaining recovery. Neither clank nor hitstun accepts a cancel. Shield during bow draw instead cancels the draw into three frames of release lag. Broken shield penalties remain in force across all transitions.
