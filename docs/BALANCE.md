# Balance review

Run `npm run balance` for the [full generated report](RESULTS.md). Each batch uses all 36 ordered character pairings crossed with 64 ordered style pairings, one seeded match per combination. Styles share a policy and use different priorities. This is a strategy smoke test with strong correlations between decisions. Percentage differences do not predict competitive human win rates.

## Iterations

- The opening batch had 36 unfinished matches. The masher lost all completed games and bows landed 22,400 of 23,029 shots. The bot released movement during waits. Maintaining forward input and shortening its decision cycle fixed the stalls.
- Correcting simultaneous direction and attack input also improved the validity of the tests. With these changes the third batch finished all 2,304 matches, averaging 33.1 live seconds.
- Added CPU recognition of bow draws, retreat to allow a catch, and dash approaches against repeated attacks. In the fourth batch, bots caught 3,789 of 20,696 shots and completed 4,230 triple slashes.
- Kept the requested six stat lines. Lowered full arrow speed from 10 to 8.5 so a shot spanning the opening gap takes about three more ticks. Increased spear recovery from 19 to 21 and earliest switch from 8 to 10 recovery ticks. Kept neutral block advantage. The fifth batch caught 4,947 of 21,088 arrows. All matches finished, averaging 33.6 live seconds and 14.0 per scored round. The 2,233 clashes produced 1,716 wins. Eight breaks indicate the bots rarely test sustained guard pressure.

## Risks

Bow-first and spear styles still won 78% and 71%. Spear supplied 53% of damage and bow 27%. Vesper and Bram led at 62% and 60%. Rook and Moss trailed at 40% and 41%. These bots often commit at spear range and rarely exploit guard advantage. The increase in spear recovery did not lower its style win rate. Keep a close eye on spear spacing, fast full draws, shield attrition and Vesper vs Moss. At the wall, 23,821 damage was dealt within 25 units of an edge and 686 techs succeeded. Measure escape rates with experienced players before further changing knockback or damage.

Live time includes combat freezes, excludes intros and round-end presentation. Combat totals include both sides. A combo counts successful third slashes. A clank win is separate from clash events. The match timer freezes in hitstop. The 36,000 tick harness cap only applies to testing.
