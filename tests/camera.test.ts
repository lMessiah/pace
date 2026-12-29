import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../shared/sim";
import { camera, resetEffects } from "../client/art";
import { stages, stageWidth } from "../shared/stage";

test("every stage uses the standard-width arena and keeps edge fighters visible without zooming out", () => {
  for (let stage = 0; stage < stages.length; stage++) {
    const game = create(0, 1, false, stage);
    game.phase = "fight";
    Object.assign(game.p[0], { x: 30, y: 205, platform: 0 });
    Object.assign(game.p[1], { x: 450, y: 205, platform: 0 });
    resetEffects();
    let view = camera(game, 0);
    for (let frame = 1; frame <= 45; frame++) view = camera(game, frame * 16.67);
    assert.equal(stageWidth(stage), 480);
    assert.ok(view.zoom >= 0.999, `${stages[stage]} does not zoom out`);
    assert.ok(game.p.every((fighter) => fighter.x - 12 >= view.x - 0.01 && fighter.x + 12 <= view.x + 480 / view.zoom + 0.01));

    Object.assign(game.p[0], { x: 210, y: 205, platform: 0 });
    Object.assign(game.p[1], { x: 270, y: 205, platform: 0 });
    for (let frame = 46; frame <= 100; frame++) view = camera(game, frame * 16.67);
    assert.ok(view.zoom > 1.25, `${stages[stage]} zooms in for close play`);
    assert.ok(game.p.every((fighter) => fighter.y - 32 >= view.y - 0.01 && fighter.y <= view.y + 270 / view.zoom + 0.01));
  }
});

