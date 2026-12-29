# Balance process

Run `npm run balance -- 6` to simulate six seeded Hard CPU matches for each ordered fighter pairing on each competitive stage. The generated totals and measurements replace `docs/RESULTS.md`. A larger trailing number adds more samples. This is a deterministic bot diagnostic, not a substitute for mirrored human sets.

## The Three Schools baseline

The latest run used `npm run balance -- 1`: 1,296 completed matches, one per ordered pairing on all 16 competitive stages, with 3,194 scored rounds. There were no harness-cap stalls and no timeout finishes. Average live time was 44.6 seconds per match and 18.1 seconds per scored round; the longest observed chain was six.

Overall Hard CPU wins ranged from Iwa 41.7% to Rei 63.9%. Ren was 56.6%, Kaze 46.9%, and Nami 44.4%. This one-seed bot sample indicates Rei's advantage is worth watching but does not model human spacing or neutral adaptation. Keep requested modifiers unchanged until mirrored human sets show a repeatable imbalance. The bots leaned heavily on forward and rush; they caused no shield breaks, so the batch does not test sustained guard pressure.

The full observed character/stage matrix, weapon starts, damage and totals are in [RESULTS.md](RESULTS.md). Historical reports from earlier rosters and stage layouts are intentionally replaced by the latest generated batch.

## School passives and Gale Force diagnostic — 2026-12-28

`npm run balance -- 1` completed 1,296 seeded Hard CPU matches (one per ordered fighter pairing on each of 16 stages) and 3,194 scored rounds. It hit no harness caps and had no timeout finishes. Average live duration was 18.1 seconds per scored round; longest observed chain was six. Current overall bot win rates are Rei 63.9%, Ren 56.6%, Kaede 51.0%, Kaze 46.9%, Aki 47.2%, Nami 44.4%, Tsubame 46.9%, Daigo 51.4%, Iwa 41.7%.

Rei's result is a balance watch item, but this is one sample seed and 16 results per ordered pairing. The CPU does not model human spacing or adaptation and its move-use distribution is heavily skewed toward forward and rush. No shield broke. Review human sets before changing blade multipliers or First Blood.

Focused deterministic results for the current Gale Force: Shield + dash activates Gale; Kaze has no charge limit and Karasu spends one of five charges; Attack + dash does not. A 24-unit shoulder hit deals exactly 3 HP, causes 25 hitstun and 4f hitstop, and launches at fixed 5.4 vertical magnitude before DI. Frames 3–12 are active and armored (10 active frames after 2f startup), so the bash lasts through the dash plus two frames. At 0.30 gravity its discrete apex rise is 51.3 units, about 1.6 fighter heights. A hit shows a brief rising emerald tornado effect around the launched fighter. On successful grounded contact Kaze stops and holds a solid-green plant pose for up to 14f; jump/attack can cancel it after hitstop. Air contact plants him on the temporary platform. Blocked sword attacks add 4f attacker recovery and use 5f hitstop. Existing shieldstun modifiers remain unchanged: neutral slash gives 6f baseline, 4f to Iwa, and 5f when Aki attacks; Kaze Gale into baseline guard gives 7f and remains about −5f. A forward slash on baseline shield measured a 9f defender punish window. Its 12f whiff recovery preserves forward momentum. Kaede attacking Kaze's shield produces 9f after rounding from the 1.20 × 1.30 = 1.56 shieldstun stack; Aki's 0.85 × 1.30 = 1.105 stack produces 7f. Gale is not treated as a guaranteed combo: player DI and spacing determine whether an aerial conversion connects.

## Hitstun timer regression — 2026-12-28

Root cause: Rei/Ren's smooth blade-region damage can make the hitstun formula fractional (for example 27.286f). The state timer decremented through zero and only tested strict equality (`!left`), so the fighter remained grounded in `hit` indefinitely. State entry now rounds durations up to whole simulation frames and state expiry checks `left <= 0`. Regression coverage applies two real up-air contacts for each of the nine attackers/defenders, verifies hitstun ends, and confirms the defender can move again. No character receives a different duration from the same hit except the already-defined attacker contact modifier and Iwa shield-only trait.

## Human review to run next

- Mirror all 36 character pairings and alternate player side.
- Run repeated sets on each competitive stage and log stage picks separately.
- Review tip/hilt region contact, attack mix, shield breaks, DI conversions and true-combo lengths.
- Test duel and custom rules separately from Standard competitive statistics.
- Revisit modifiers only after a stable human trend, not from a single CPU policy sample.

## Karasu Tengu

Karasu deliberately composes the existing effects rather than adding new numerical rules: uniform Rei maximum blade strength (1.20×), Blade First Blood (+10% opening damage), Tailwind (1.06× movement, dash, acceleration and turnaround; 1.06× air speed), Nami air drift (combined 1.272×), Immovable (0.10× shield pushback), Kaede shieldstun inflicted (1.20×), Tsubame's additional aerial jump, five Gale charges, Daigo DI (43.75% input weight), Iwa shieldstun received (0.60×), and Aki shield durability (130). Aki's current strength is durability, not shield regen. No Aki weakness is applied.

Grandmaster has one health-independent policy. It samples applied player inputs and state with a seeded 6–9 frame delay. Seeded teleport routes are a repositioning mixup, not a health-phase mechanic.
