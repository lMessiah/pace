# Stages

Pace has 16 selectable original stages. Collision geometry is deterministic and synchronized by simulation tick. Elevated surfaces are one-way platforms. Except for Tidebound Junk, the main floor remains continuous, so platform gaps shape routes instead of causing ringouts. Moving platforms carry grounded fighters; there are no hazards or crushing collisions.

| Stage | Layout and theme |
| --- | --- |
| Courtyard | Symmetrical castle court with two raised side roofs. |
| Horizon | Flat terrace above sunset clouds. |
| Moonwell | Fixed center platform and two gentle moving side platforms. |
| Lotus | Diamond arrangement of four platforms above a shrine garden. |
| Gateway | Four platforms form an open U beneath a hillside village. |
| Shogun's Keep | Three castle terraces and a central roof. |
| Ashfall Crossing | Broken shrine ledges over a quiet ash field. |
| Sunken Ward | Floating market terraces above reflected water. |
| Red Maple Shrine | Symmetrical shrine court framed by maple trees. |
| Bell Tower | The former Bellvine Tower layout: high central bell deck, two side landings and a broad ground route. No climbable props or special traversal. |
| Wisteria Pavilion | The former Falling Wisteria layout: side balconies, canopy and a deterministic moving high perch. Wisteria remains as background blossoms; no hanging vines or climb interaction. |
| Mosslight Grotto | The former Mosslight Grotto layout: two cave shelves and a high mineral bridge, reached with normal jumps and platform movement. |
| Lantern Current | A wide course of slow, opposing lifts. |
| Bamboo Switchback | Offset landings across a dense bamboo grove. |
| Tidebound Junk | Five solid deck sections over open water. Walk between adjoining sections or crouch without dropping through. The fighter must leave the visible play area to lose. |
| Stillwater Eyrie | **Deliberately campable.** Two isolated high outer roosts sit over lower side terraces, with a short center roof and a continuous floor. A player can retreat between elevated perches and preserve a health lead; the other player can force a read with jumps, dashes, drop-throughs and platform routes. It stays at the regular 480-unit camera width. |

All stages retain the standard 480-unit arena width and avoid zooming out. The new Eyrie combines three competitive-stage patterns: larger/high-ceiling spaces can lengthen survival and make disengagement more valuable; distant side platforms can frustrate direct corner pressure; and overhead platform cover can create safe reset positions. Melee's Dream Land is discussed for its large layout, high ceiling and platform-assisted evasive play, while Kalos is noted for side platforms that can make ledge pressure harder. Fountain of Dreams is a useful counterexample: its moving platforms can disrupt static camping. Pace's Eyrie keeps movement deterministic and adds no hazards, but its separated fixed roosts make it an intentionally camp-heavy casual counterpick. Sources: [Dream Land (SmashWiki)](https://www.ssbwiki.com/Dream_Land), [Kalos Pokémon League (SmashWiki)](https://www.ssbwiki.com/Kalos_Pok%C3%A9mon_League), [Fountain of Dreams (SmashWiki)](https://www.ssbwiki.com/Fountain_of_Dreams), and [Melee stage strategy overview (Dignitas)](https://dignitas.gg/articles/the-ins-and-outs-of-every-competitive-stage-in-melee).

Stage geometry lives in `shared/stage.ts`. Backgrounds and platform artwork live in `client/scenery.ts`. Run `npm run visuals` to regenerate the stage captures in `docs/screens/`.
