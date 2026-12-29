import test from "node:test";
import assert from "node:assert/strict";
import { K } from "../shared/api";
import { create, pose, step } from "../shared/sim";
import { ShieldPunisherDummy } from "../client/training-dummy";

test("shield dummy keeps infinite guard, then performs its selected attack out of shield", () => {
  const game = create(1, 0, true, 0);
  const attacker = game.p[0], dummy = game.p[1];
  attacker.x = 220;
  attacker.face = 1;
  attacker.state = "idle";
  attacker.previous = attacker.blade = pose(attacker);
  dummy.x = 249;
  dummy.face = -1;
  dummy.state = "idle";
  dummy.previous = dummy.blade = pose(dummy);
  dummy.infiniteGuard = true;
  const controller = new ShieldPunisherDummy();

  step(game, K.right | K.attack, controller.input(game, 1));
  let blocked = false;
  let countered = false;
  for (let frame = 0; frame < 100; frame++) {
    step(game, 0, controller.input(game, 1));
    blocked ||= game.events.some((event) => event.i === 1 && event.type === "block");
    countered ||= dummy.state === "attack" && dummy.move === "forward";
    if (countered) break;
  }
  assert.ok(blocked, "player's forward slash reached the shield");
  assert.equal(dummy.shield, dummy.maxShield, "dummy guard remains full after contact");
  assert.ok(countered, "dummy buffered its selected forward attack after shield release");
  let reShielded = false;
  for (let frame = 0; frame < 60 && !reShielded; frame++) {
    step(game, 0, controller.input(game, 1));
    reShielded = dummy.state === "shield";
  }
  assert.ok(reShielded, "dummy returns to guard after its chosen attack finishes");
});

test("shield dummy performs selected aerial attacks with a legal jump then attack", () => {
  const game = create(1, 0, true, 0);
  const dummy = game.p[1];
  const controller = new ShieldPunisherDummy();
  game.events = [{ i: 1, type: "block", x: dummy.x, y: dummy.y }];
  assert.equal(controller.input(game, 7), 0, "first release starts after shieldstun");
  game.events = [];
  dummy.state = "release";
  dummy.left = 1;
  assert.equal(controller.input(game, 7), K.jump, "jump input exits shield recovery");
  dummy.state = "squat";
  assert.equal(controller.input(game, 7), K.jump, "jump stays held through squat");
  dummy.state = "rise";
  assert.equal(controller.input(game, 7), K.attack | K.up, "up air is selected after takeoff");
});

