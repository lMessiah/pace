# Combat

The arena runs at 60 ticks per second. Play to two rounds. Higher HP wins when the timer expires. In sudden death, land damage to win. Equal simultaneous damage during sudden death or a double KO replays the round. Training skips transitions and restores HP on KO.

## Reading the fight

- Sprint to close space. Walk forward through repeated sword presses to keep the chain in range. Moving backward preserves facing. Double tap a direction to cross through someone, including from the corner. A dash never grants immunity.
- At sword range, strike before a spear comes out. Outside it, bait a thrust and punish its recovery. Release guard immediately after blocking a slash to get eight frames of initiative. A blocked thrust leaves both fighters ready together.
- Point a hook through a shield. Active blades cut an incoming hook where their reaches overlap. A missed hook leaves a long opening.
- Hold bow to draw, release to fire. A tap commits to the minimum shot. Shield during the draw to cancel without spending ammo. Damage also interrupts the draw. Aim for an opponent who keeps blocking. Intercept incoming arrows with the active hook to gain ammo, even beyond three.
- Identical overlapping melee attacks trigger a clank. Press any attack again after the flash. Holding or prebuffering fails. A tie or no input separates both fighters. A winner automatically attacks with the original weapon. Projectiles pause during the contest.
- Tap shield just before knockback drives you into a wall to cut the stun. A broken shield prevents techs and slows walking and sprinting, but allows a dash.

## Implementation

Read shared/sim.ts from create through step. Snapshots contain all combat state and are safe to replay with JSON and identical input masks. No timers run in the renderer. Events last one step. All positions are in world units rounded to hundredths. All fighters have identical body separation and point targets at their center. Contact compares horizontal distance with reach. A raised shield projects an extra 12 units scaled by shield percentage and uses that same percentage for durability. Speed scales all locomotion and power scales rounded damage. Body collisions resolve after both actions, then automatic facing updates. Arrows test the segment relative to target movement and take priority over melee, except for catches. Melee contacts are recorded together before applying trades.

Change roster, rules and moves at the top of shared/sim.ts. For a new weapon, extend shared/api.ts with an input bit, update the network mask limit and replay tests, add the input to the edge filters and dispatch in act, define timing data, then update resolve for priorities and resource effects. Add stat fields to stats and persistence, update keyboard mappings and HUD, render the state, teach the CPU to choose it and test both sides of each matchup. Existing simultaneous attack presses prioritize the lowest set attack bit. Movement can accompany attacks. Guard has priority when eligible and dash has priority from neutral.
