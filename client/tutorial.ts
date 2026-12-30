import { K, type Game } from "../shared/api";
import { pose } from "../shared/geometry";

export type TutorialSection = "movement" | "combos" | "spacing" | "pressure" | "defense";
export type TutorialRule =
  | "move"
  | "short"
  | "double"
  | "dashRun"
  | "retreat"
  | "fastfall"
  | "drop"
  | "dropAerial"
  | "slideNair"
  | "twoHit"
  | "threeHit"
  | "chase"
  | "juggle"
  | "airString"
  | "shieldPressure"
  | "shieldBreak"
  | "blockPunish"
  | "shieldDash"
  | "shieldJump"
  | "shffl"
  | "spacingTip"
  | "spacingHilt"
  | "lowShield"
  | "upConfirm"
  | "downChase"
  | "galeForce";

export type TutorialLesson = {
  id: string;
  section: TutorialSection;
  title: string;
  subtitle: string;
  objective: string;
  steps: string[];
  optional?: boolean;
  stage: number;
  start: { x: number; y?: number; vy?: number; platform: number; face?: number };
  dummy: { x: number; y?: number; platform?: number };
  dummyInput?: "shield" | "jab" | "mixup";
  dummyDI?: "none" | "inward" | "outward" | "up" | "down" | "upIn" | "upOut" | "downIn" | "downOut" | "randomCombo" | "randomHit";
  fighter?: number;
  dummyShield?: number;
  shieldStart?: boolean;
  rule: TutorialRule;
};

export const tutorialLessons: TutorialLesson[] = [
  {
    id: "move-turn",
    section: "movement",
    title: "Move and turn",
    subtitle: "Ground basics",
    objective: "Travel at least 30 units and try both directions.",
    steps: ["Hold a direction to move.", "A direction change turns you immediately.", "Your facing follows the last direction pressed."],
    stage: 1,
    start: { x: 220, platform: 0 },
    dummy: { x: 370 },
    rule: "move",
  },
  {
    id: "short-hop",
    section: "movement",
    title: "Short hop",
    subtitle: "Jump timing",
    objective: "Make a small jump and land without using your second jump.",
    steps: ["Tap Jump to begin the jump squat.", "Release Jump any time before takeoff to commit to a short hop.", "The release window is six frames; you can release later than before."],
    stage: 1,
    start: { x: 220, platform: 0 },
    dummy: { x: 370 },
    rule: "short",
  },
  {
    id: "full-double",
    section: "movement",
    title: "Full jump and double jump",
    subtitle: "Jump height",
    objective: "Hold Jump through takeoff, then jump once more in the air.",
    steps: ["Keep Jump held through the longer squat for a full jump.", "Press Jump again while airborne.", "A landing restores your midair jump."],
    stage: 1,
    start: { x: 220, platform: 0 },
    dummy: { x: 370 },
    rule: "double",
  },
  {
    id: "dash-run",
    section: "movement",
    title: "Dash into a run",
    subtitle: "Ground speed",
    objective: "Dash in one direction, then keep holding to run out of it.",
    steps: ["Double tap a direction, or use your configured Dash key.", "A dash crosses through the other fighter.", "Keep holding the dash direction to transition into a run."],
    stage: 1,
    start: { x: 180, platform: 0 },
    dummy: { x: 245 },
    rule: "dashRun",
  },
  {
    id: "air-retreat",
    section: "movement",
    title: "Air drift and retreat",
    subtitle: "Facing and momentum",
    objective: "Jump while moving, then steer backward without turning around.",
    steps: ["Start moving, then jump to keep your momentum.", "Press away from your facing while airborne.", "Your drift changes while your sword still faces forward."],
    stage: 1,
    start: { x: 230, platform: 0, face: 1 },
    dummy: { x: 390 },
    rule: "retreat",
  },
  {
    id: "fastfall",
    section: "movement",
    title: "Fastfall",
    subtitle: "Fall control",
    objective: "Wait until the jump starts falling, then press Down once.",
    steps: ["Jump and watch your rise slow near the apex.", "Press Down after the apex; a fresh press starts the fastfall.", "Holding Down during the rise does not trigger it."],
    stage: 1,
    start: { x: 220, platform: 0 },
    dummy: { x: 370 },
    rule: "fastfall",
  },
  {
    id: "shffl",
    section: "movement",
    title: "SHFFL: short hop, aerial, fastfall",
    subtitle: "Aerial movement",
    objective: "Short hop, land a neutral air, fastfall, then touch down.",
    steps: ["Tap Jump and release during squat for a short hop.", "Press Attack for neutral air, then wait until you are falling.", "Tap Down for a fresh fastfall and land."],
    stage: 1,
    start: { x: 220, platform: 0 },
    dummy: { x: 370 },
    rule: "shffl",
  },
  {
    id: "drop-platform",
    section: "movement",
    title: "Drop through a platform",
    subtitle: "Platform control",
    objective: "Drop from the raised platform and land on the main stage.",
    steps: ["Stand on the marked platform.", "Tap Down; do not hold it before you arrive.", "You pass through this platform and can land below."],
    stage: 0,
    start: { x: 135, platform: 1 },
    dummy: { x: 360 },
    rule: "drop",
  },
  {
    id: "drop-aerial",
    section: "movement",
    title: "Platform drop aerial",
    subtitle: "Platform control",
    objective: "Attack in the air after dropping through a platform.",
    steps: ["Tap Down on the platform.", "Release Down and tap Attack before landing."],
    stage: 0,
    start: { x: 135, platform: 1 },
    dummy: { x: 360 },
    rule: "dropAerial",
  },
  {
    id: "platform-airdash-nair",
    section: "movement",
    title: "Slide off · air dash · neutral air",
    subtitle: "Optional tech route",
    objective: "Leave the platform, air dash, then sweep with neutral air.",
    steps: ["Run toward the right edge of the raised platform.", "After your feet leave it, air dash while you are falling.", "Press Attack with no direction for a neutral aerial."],
    optional: true,
    stage: 0,
    start: { x: 174, platform: 1, face: 1 },
    dummy: { x: 330 },
    rule: "slideNair",
  },
  {
    id: "two-hit",
    section: "combos",
    title: "Confirm a second slash",
    subtitle: "Combo basics",
    objective: "Land two separate sword hits on the dummy.",
    steps: ["Press Attack for a neutral slash.", "After it connects, press Attack again.", "Fresh presses matter; holding Attack does not repeat."],
    stage: 1,
    start: { x: 205, platform: 0 },
    dummy: { x: 226 },
    rule: "twoHit",
  },
  {
    id: "three-hit",
    section: "combos",
    title: "Finish the three-hit chain",
    subtitle: "Combo basics",
    objective: "Connect the full jab, second slash, and launching finisher.",
    steps: ["Tap Attack to start the chain.", "Press again after hit one, then once more after hit two.", "The third hit launches. Keep close enough for every blade to reach."],
    stage: 1,
    start: { x: 205, platform: 0 },
    dummy: { x: 226 },
    rule: "threeHit",
  },
  {
    id: "launch-chase",
    section: "combos",
    title: "Chase the launch",
    subtitle: "Combo routing",
    objective: "Complete a three-hit chain, move after the launch, then hit again.",
    steps: ["Build the three-hit chain with fresh Attack presses.", "The finisher sends the dummy away; move after it.", "Use a jump or dash if needed, then place another sword hit."],
    stage: 1,
    start: { x: 194, platform: 0 },
    dummy: { x: 215 },
    rule: "chase",
  },
  {
    id: "air-juggle",
    section: "combos",
    title: "Juggle with up air",
    subtitle: "Aerial combo route",
    objective: "Catch the falling dummy with up air, then keep the combo going.",
    steps: ["The dummy starts high enough to read its fall and choose your approach.", "Jump beneath it and aim Up + Attack; the wide arc can catch from either side.", "Use your second jump and drift to land a follow-up before the combo ends."],
    stage: 1,
    start: { x: 195, platform: 0 },
    dummy: { x: 224, y: 169, platform: -1 },
    rule: "juggle",
  },
  {
    id: "up-tilt-upair",
    section: "combos",
    title: "Up tilt into up air",
    subtitle: "Hit-confirm route",
    objective: "Confirm the rising slash, jump-cancel, and catch the dummy with up air.",
    steps: ["Press Up + Attack to start an up tilt.", "When it hits, press Jump + Up + Attack during hitstop or the active pose.", "Keep the chord held through jump squat; the buffered up air should connect."],
    stage: 1,
    start: { x: 200, platform: 0, face: 1 },
    dummy: { x: 224 },
    rule: "upConfirm",
  },
  {
    id: "dair-up-tilt",
    section: "combos",
    title: "Down air into up tilt",
    subtitle: "Landing route",
    objective: "Send the dummy upward with down air, land, then catch it with up tilt.",
    steps: ["Press Down + Attack to place the falling sword below you.", "The upward launch gives you time to land and reset your footing.", "Press Up + Attack before hitstun ends to continue the combo."],
    stage: 1,
    start: { x: 200, y: 175, vy: 1.5, platform: -1, face: 1 },
    dummy: { x: 212 },
    rule: "downChase",
  },
  {
    id: "air-string",
    section: "combos",
    title: "Neutral air into forward air",
    subtitle: "Optional aerial route",
    objective: "Link a close neutral air into a forward air while airborne.",
    steps: ["Both fighters begin above the stage, with room to react.", "Use neutral air to catch the dummy close to you.", "Drift toward your facing and place forward air before hitstun ends."],
    optional: true,
    stage: 1,
    start: { x: 198, y: 190, platform: -1, face: 1 },
    dummy: { x: 219, y: 181, platform: -1 },
    rule: "airString",
  },
  {
    id: "tipper-chain", section: "combos", title: "Tip spacing into a second slash", subtitle: "Blade route",
    objective: "As Rei, land two true hits after positioning the first slash near the tip.",
    steps: ["Line up the tip of the blade.", "Tap Attack for the first hit.", "Press Attack again before the dummy can act."],
    stage: 1, start: { x: 200, platform: 0, face: 1 }, dummy: { x: 232 }, fighter: 0, rule: "twoHit",
  },
  {
    id: "hilt-chain", section: "combos", title: "Hilt contact into a second slash", subtitle: "Blade route",
    objective: "As Ren, close distance and confirm a second true hit from the hilt region.",
    steps: ["Move close enough for the inner blade to connect.", "Tap Attack once.", "Use a fresh second press before hitstun ends."],
    stage: 1, start: { x: 205, platform: 0, face: 1 }, dummy: { x: 221 }, fighter: 2, rule: "twoHit",
  },
  {
    id: "platform-launch-route", section: "combos", title: "Platform launch extension", subtitle: "Height route",
    objective: "Land a three-hit chain, then chase the launch from the side platform.",
    steps: ["Start from the left raised platform.", "Complete the three grounded slashes.", "Dash or jump after the launch and connect one follow-up."],
    stage: 0, start: { x: 165, platform: 1, face: 1 }, dummy: { x: 190 }, rule: "chase",
  },
  {
    id: "upair-outward-di", section: "combos", title: "Up air against outward DI", subtitle: "DI response",
    objective: "Confirm up tilt into up air while the dummy steers outward.",
    steps: ["Land Up + Attack at close range.", "The dummy DI steers away during hitstop.", "Jump-cancel and drift to meet the new launch line."],
    stage: 1, start: { x: 200, platform: 0, face: 1 }, dummy: { x: 222 }, dummyDI: "outward", rule: "upConfirm",
  },
  {
    id: "upair-inward-di", section: "combos", title: "Up air against inward DI", subtitle: "DI response",
    objective: "Confirm up tilt into up air while the dummy steers inward.",
    steps: ["Start with an up tilt.", "The dummy DI changes the launch angle toward you.", "Jump-cancel, then adjust the aerial so it still connects."],
    stage: 1, start: { x: 198, platform: 0, face: 1 }, dummy: { x: 224 }, dummyDI: "inward", fighter: 2, rule: "upConfirm",
  },
  {
    id: "juggle-up-di", section: "combos", title: "Juggle against upward DI", subtitle: "DI response",
    objective: "Catch a falling dummy with up air after it steers upward.",
    steps: ["Jump beneath the dummy and wait for its launch.", "The dummy DI chooses upward.", "Use your second jump and re-space beneath its fall."],
    stage: 1, start: { x: 195, platform: 0, face: 1 }, dummy: { x: 224, y: 169, platform: -1 }, dummyDI: "up", rule: "juggle",
  },
  {
    id: "air-string-outward", section: "combos", title: "Aerial string against outward DI", subtitle: "DI adaptation",
    objective: "Link neutral air into forward air against outward DI.",
    steps: ["Start close enough for neutral air.", "The dummy drifts outward during hitstop.", "Keep horizontal momentum and place forward air on its new path."],
    optional: true, stage: 1, start: { x: 198, y: 190, platform: -1, face: 1 }, dummy: { x: 219, y: 181, platform: -1 }, dummyDI: "outward", rule: "airString",
  },
  {
    id: "dair-di-route", section: "combos", title: "Down air into up tilt under DI", subtitle: "Landing route",
    objective: "Continue down air into up tilt while the dummy DI steers upward.",
    steps: ["Land Down + Attack from above.", "The launch has room to react; watch its direction.", "Land first, then use Up + Attack before hitstun ends."],
    stage: 1, start: { x: 200, y: 175, vy: 1.5, platform: -1, face: 1 }, dummy: { x: 212 }, dummyDI: "up", rule: "downChase",
  },
  {
    id: "spacing-tip",
    section: "spacing",
    title: "Place the sword tip",
    subtitle: "Blade placement",
    objective: "Land a forward slash with contact near the outer quarter of the blade.",
    steps: ["The dummy begins just inside your forward slash's reach.", "Tap Forward + Attack without walking into it.", "Aim for the outer 25% of the blade."],
    stage: 1,
    start: { x: 200, platform: 0, face: 1 },
    dummy: { x: 243 },
    rule: "spacingTip",
  },
  {
    id: "spacing-hilt",
    section: "spacing",
    title: "Fight close to the hilt",
    subtitle: "Blade placement",
    objective: "Land a forward slash with contact in the inner third of the blade.",
    steps: ["Start close.", "Tap Forward + Attack and watch the contact indicator.", "Aim for the inner 35% of the blade."],
    stage: 1,
    start: { x: 205, platform: 0, face: 1 },
    dummy: { x: 217 },
    rule: "spacingHilt",
  },
  {
    id: "shield-pressure",
    section: "pressure",
    title: "Place an aerial on shield",
    subtitle: "Shield pressure",
    objective: "Use a spaced forward air to test the dummy's guard.",
    steps: ["The dummy will hold shield. Choose a safe jump-in distance.", "Aim Forward + Attack and let the blade reach near its tip.", "A blocked hit confirms contact; drift away before the next approach."],
    stage: 1,
    start: { x: 190, platform: 0, face: 1 },
    dummy: { x: 232 },
    dummyInput: "shield",
    rule: "shieldPressure",
  },
  {
    id: "down-tilt-shield",
    section: "pressure",
    title: "Down tilt on shield",
    subtitle: "Shield pressure",
    objective: "Use the low slash to take a large bite from a guarding dummy's shield.",
    steps: ["The low slash costs twice its normal damage-scaled shield durability.", "Aim Down + Attack while close enough for the low blade to touch guard.", "Watch the shield shrink, then back off before it breaks."],
    stage: 1,
    start: { x: 205, platform: 0, face: 1 },
    dummy: { x: 226 },
    dummyInput: "shield",
    rule: "lowShield",
  },
  {
    id: "shield-break",
    section: "pressure",
    title: "Pressure a weak guard",
    subtitle: "Shield pressure",
    objective: "Break the dummy's low shield with deliberate sword pressure.",
    steps: ["The guard is already worn down; a single swing may not break it.", "Keep your spacing and use fresh attack presses after each block.", "When the shield breaks, step back and prepare to punish the recovery."],
    optional: true,
    stage: 1,
    start: { x: 195, platform: 0, face: 1 },
    dummy: { x: 219 },
    dummyInput: "shield",
    dummyShield: 34,
    rule: "shieldBreak",
  },
  {
    id: "block-punish",
    section: "defense",
    title: "Block, release, punish",
    subtitle: "Shield defense",
    objective: "Block the incoming slash, release guard, then hit during recovery.",
    steps: ["The dummy waits briefly, then throws a fresh slash on a rhythm.", "Hold Shield through one hit, then release it to leave guard.", "Attack during the dummy's recovery to claim your turn."],
    stage: 1,
    start: { x: 211, platform: 0, face: 1 },
    dummy: { x: 237 },
    dummyInput: "jab",
    shieldStart: true,
    rule: "blockPunish",
  },
  {
    id: "dash-shield-exit",
    section: "defense",
    title: "Dash out of shield",
    subtitle: "Shield defense",
    objective: "Leave guard with a dash and cross the gap safely.",
    steps: ["Hold Shield, then double tap a direction or use Dash.", "The dash exits shield immediately and carries through the opponent.", "Your shield is no longer active during the committed dash."],
    stage: 1,
    start: { x: 195, platform: 0, face: 1 },
    dummy: { x: 280 },
    shieldStart: true,
    rule: "shieldDash",
  },
  {
    id: "jump-shield-exit",
    section: "defense",
    title: "Jump out of shield",
    subtitle: "Shield defense",
    objective: "Release Shield and jump, then steer into a safe landing.",
    steps: ["You start already guarding; release Shield as you press Jump.", "Jump squat begins directly from guard, without release lag.", "Drift toward the open platform and land ready to move."],
    stage: 1,
    start: { x: 195, platform: 0, face: 1 },
    dummy: { x: 280 },
    shieldStart: true,
    rule: "shieldJump",
  },
  {
    id: "mixed-shield-punish",
    section: "defense",
    title: "Answer the next swing",
    subtitle: "Shield defense",
    objective: "Block varied sword attacks, then punish one during recovery.",
    steps: ["The CPU cycles through neutral, forward, low and up slashes.", "Hold Shield for one hit, then release as soon as the sword passes.", "Press Attack during recovery. The CPU changes its next approach, so read the pose again."],
    stage: 1,
    start: { x: 205, platform: 0, face: 1 },
    dummy: { x: 232 },
    dummyInput: "mixup",
    shieldStart: true,
    rule: "blockPunish",
  },
  {
    id: "kaze-gale-force",
    section: "movement",
    title: "Kaze · Gale Force",
    subtitle: "Character mastery · Kaze",
    objective: "Dash normally, then land Gale Force to launch your rival.",
    steps: [
      "Press Shield as a dash starts or in its first 7 frames to activate Gale.",
      "Gale's shoulder is active and armored on frames 3–12. Armor absorbs one hit's force, but Kaze takes full damage; it is not invulnerability.",
      "A hit launches upward and refreshes Kaze's aerial dash, not his jump. DI still works. Jump after hitstop and test an up-slash conversion.",
      "Whiff recovery is 12f; on shield, a baseline defender gets about 5f to act first.",
      "Fragile Guard has 20% less shield durability and receives 30% more shieldstun. Do not trade on shield without a read.",
    ],
    stage: 1,
    start: { x: 200, platform: 0, face: 1 },
    dummy: { x: 224 },
    fighter: 7,
    rule: "galeForce",
  },
];

/** Legal, deterministic CPU attack mix for the out-of-shield lesson. */
export function tutorialOpponentInput(tick: number, mixup: boolean) {
  if (!mixup) return 0;
  const phase = ((tick % 168) + 168) % 168;
  if (phase % 42 !== 12) return K.left;
  return [K.attack, K.left | K.attack, K.down | K.attack, K.up | K.attack][Math.floor(phase / 42)];
}

export type TutorialRun = {
  lesson: TutorialLesson;
  startX: number;
  startY: number;
  distance: number;
  minY: number;
  previousPlatform: number;
  jumpEvents: number;
  swordStart: number;
  comboStart: number;
  hitCount: number;
  comboCount: number;
  sawLeft: boolean;
  sawRight: boolean;
  sawDash: boolean;
  sawRunAfterDash: boolean;
  sawRetreat: boolean;
  sawFastfall: boolean;
  sawDrop: boolean;
  leftPlatform: boolean;
  sawAirDash: boolean;
  sawNair: boolean;
  shortHopLanded: boolean;
  releasedDuringSquat: boolean;
  bestDummyCombo: number;
  uairHits: number;
  sawNairHit: boolean;
  sawFairHit: boolean;
  blockedFair: boolean;
  shieldBreakSeen: boolean;
  blockedDummy: boolean;
  punishedDummy: boolean;
  shieldJumpSeen: boolean;
  sawAerial: boolean;
  sawFastfallAfterAerial: boolean;
  landedAfterFastfall: boolean;
  blockedLow: boolean;
  tipHit: boolean;
  hiltHit: boolean;
  upConfirmHit: boolean;
  confirmedUpAir: boolean;
  downAirHit: boolean;
  chasedDownAir: boolean;
  sawGaleHit: boolean;
  sawGaleFollow: boolean;
  sawOrdinaryDash: boolean;
  sawGaleStart: boolean;
  sawGaleArmor: boolean;
  sawGaleBlock: boolean;
  sawGaleWhiff: boolean;
  sawAirGale: boolean;
  lastZone: number;
  requiredBlade: "tip" | "hilt" | null;
  requiredBladeHits: number;
  completed: boolean;
};

export function prepareTutorial(g: Game, lesson: TutorialLesson): TutorialRun {
  const [player, dummy] = g.p;
  Object.assign(player, {
    x: lesson.start.x,
    y: lesson.start.y ?? g.platforms[lesson.start.platform]?.y ?? 231,
    vy: lesson.start.vy ?? 0,
    platform: lesson.start.platform,
    face: lesson.start.face ?? 1,
    vx: 0,
    hp: 100,
    shield: player.maxShield,
    broken: 0,
    jumps: 1,
    doubleJumpAge: -1,
    state: lesson.start.platform < 0 ? "fall" : "idle",
    t: 0,
    left: 0,
    fast: false,
    combo: 0,
    move: "",
    short: false,
    prev: 0,
    edge: 0,
    lastL: -999,
    lastR: -999,
    dash: 0,
    jump: 0,
    attack: 0,
    drop: -1,
    guardExit: 0,
    stats: { dealt: 0, received: 0, sword: 0, combos: 0, sweet: 0, blocks: 0, breaks: 0, techs: 0 },
  });
  if (lesson.shieldStart) {
    player.infiniteGuard = lesson.dummyInput === "mixup";
    player.state = "shield";
    player.prev = K.shield;
    player.guard = 0;
  }
  Object.assign(dummy, {
    x: lesson.dummy.x,
    y: lesson.dummy.y ?? g.platforms[lesson.dummy.platform ?? 0]?.y ?? 231,
    platform: lesson.dummy.platform ?? 0,
    vx: 0,
    vy: 0,
    hp: 100,
    shield: lesson.dummyShield ?? dummy.maxShield,
    broken: 0,
    jumps: 1,
    state: lesson.dummyInput === "shield" ? "shield" : lesson.dummy.platform === -1 ? "fall" : "idle",
    left: 0,
    move: "",
    prev: lesson.dummyInput === "shield" ? K.shield : 0,
    edge: 0,
    fast: false,
    combo: 0,
    guardExit: 0,
  });
  player.previous = player.blade = pose(player);
  dummy.previous = dummy.blade = pose(dummy);
  return {
    lesson,
    startX: player.x,
    startY: player.y,
    distance: 0,
    minY: player.y,
    previousPlatform: player.platform,
    jumpEvents: 0,
    swordStart: player.stats.sword,
    comboStart: player.stats.combos,
    hitCount: 0,
    comboCount: 0,
    sawLeft: false,
    sawRight: false,
    sawDash: false,
    sawRunAfterDash: false,
    sawRetreat: false,
    sawFastfall: false,
    sawDrop: false,
    leftPlatform: false,
    sawAirDash: false,
    sawNair: false,
    shortHopLanded: false,
    releasedDuringSquat: false,
    bestDummyCombo: 0,
    uairHits: 0,
    sawNairHit: false,
    sawFairHit: false,
    blockedFair: false,
    shieldBreakSeen: false,
    blockedDummy: false,
    punishedDummy: false,
    shieldJumpSeen: false,
    sawAerial: false,
    sawFastfallAfterAerial: false,
    landedAfterFastfall: false,
    blockedLow: false,
    tipHit: false,
    hiltHit: false,
    upConfirmHit: false,
    confirmedUpAir: false,
    downAirHit: false,
    chasedDownAir: false,
    sawGaleHit: false,
    sawGaleFollow: false,
    sawOrdinaryDash: false,
    sawGaleStart: false,
    sawGaleArmor: false,
    sawGaleBlock: false,
    sawGaleWhiff: false,
    sawAirGale: false,
    lastZone: 0,
    requiredBlade: lesson.id==="tipper-chain"?"tip":lesson.id==="hilt-chain"?"hilt":null,
    requiredBladeHits: 0,
    completed: false,
  };
}

export function updateTutorial(g: Game, input: number, run: TutorialRun) {
  if (run.completed) return;
  const f = g.p[0];
  if (f.state === "squat" && !(input & K.jump)) run.releasedDuringSquat = true;
  if (input & K.left) run.sawLeft = true;
  if (input & K.right) run.sawRight = true;
  if (f.platform < 0) run.minY = Math.min(run.minY, f.y);
  if (run.previousPlatform > 0 && f.platform < 0) run.leftPlatform = true;
  if (g.events.some((e) => e.i === 0 && e.type === "jump")) run.jumpEvents++;
  if (g.events.some((e) => e.i === 0 && e.type === "dash")) {
    run.sawDash = true;
    if (!g.events.some((e) => e.i === 0 && e.type === "galeStart")) run.sawOrdinaryDash = true;
    if (f.platform < 0 && run.leftPlatform) run.sawAirDash = true;
  }
  if (g.events.some((e) => e.i === 0 && e.type === "galeStart")) {
    run.sawGaleStart = true;
    if (f.platform < 0) run.sawAirGale = true;
  }
  if (g.events.some((e) => e.i === 0 && e.type === "armor")) run.sawGaleArmor = true;
  if (g.events.some((e) => e.i === 0 && e.type === "galeBlock")) run.sawGaleBlock = true;
  if (g.events.some((e) => e.i === 0 && e.type === "galeWhiff")) run.sawGaleWhiff = true;
  if (run.sawDash && f.state === "run") run.sawRunAfterDash = true;
  if (f.platform < 0 && (input & (K.left | K.right)) && Math.sign(f.vx) !== f.face && Math.abs(f.vx) > 0.1)
    run.sawRetreat = true;
  if (g.events.some((e) => e.i === 0 && e.type === "fast")) run.sawFastfall = true;
  const playerHit = g.events.some((e) => e.i === 0 && (e.type === "hit" || e.type === "sweet" || e.type === "galeHit"));
  if (g.events.some((e) => e.i === 0 && e.type === "galeHit")) run.sawGaleHit = true;
  if (playerHit && run.sawGaleHit && f.move === "uair" && g.p[1].combo >= 2) run.sawGaleFollow = true;
  const aerialMoves = ["nair", "fair", "bair", "uair", "dair"];
  if (f.platform < 0 && f.state === "attack" && aerialMoves.includes(f.move)) run.sawAerial = true;
  if (run.sawAerial && g.events.some((e) => e.i === 0 && e.type === "fast")) run.sawFastfallAfterAerial = true;
  if (run.sawFastfallAfterAerial && g.events.some((e) => e.i === 0 && e.type === "land")) run.landedAfterFastfall = true;
  if (f.state === "drop") run.sawDrop = true;
  if (g.events.some((e) => e.i === 0 && e.type === "shieldJump")) run.shieldJumpSeen = true;
  if (g.events.some((e) => e.i === 1 && e.type === "block")) {
    if (f.move === "fair") run.blockedFair = true;
    if (f.move === "low") run.blockedLow = true;
  }
  if (g.events.some((e) => e.i === 0 && e.type === "block")) run.blockedDummy = true;
  if (g.events.some((e) => e.i === 1 && e.type === "break")) run.shieldBreakSeen = true;
  if (playerHit && g.p[1].state === "hit")
    run.punishedDummy = true;
  if (run.sawAirDash && f.state === "attack" && f.move === "nair") run.sawNair = true;
  if (
    g.events.some((e) => e.i === 0 && e.type === "land") &&
    run.startY - run.minY >= 12 &&
    run.startY - run.minY <= 48
  )
    run.shortHopLanded = true;
  run.previousPlatform = f.platform;
  const hits = f.stats.sword - run.swordStart;
  const combos = f.stats.combos - run.comboStart;
  if (playerHit) {
    run.lastZone = f.zone;
    if(run.requiredBlade==="tip"&&f.zone>=.75||run.requiredBlade==="hilt"&&f.zone<=.35)run.requiredBladeHits++;
    run.bestDummyCombo = Math.max(run.bestDummyCombo, g.p[1].combo);
    if (f.move === "uair") run.uairHits++;
    if (f.move === "nair") run.sawNairHit = true;
    if (f.move === "fair") run.sawFairHit = true;
    if (f.move === "up") run.upConfirmHit = true;
    if (f.move === "uair" && run.upConfirmHit && g.p[1].combo >= 2) run.confirmedUpAir = true;
    if (f.move === "dair") run.downAirHit = true;
    if (f.move === "up" && run.downAirHit && g.p[1].combo >= 2) run.chasedDownAir = true;
    if (run.lesson.rule === "spacingTip" && f.move === "forward" && f.zone >= 0.75) run.tipHit = true;
    if (run.lesson.rule === "spacingHilt" && f.move === "forward" && f.zone < 0.35) run.hiltHit = true;
  }
  run.distance = Math.max(run.distance, Math.abs(f.x - run.startX));
  run.hitCount = hits;
  run.comboCount = combos;
  switch (run.lesson.rule) {
    case "move":
      run.completed = Math.abs(f.x - run.startX) >= 30 && run.sawLeft && run.sawRight;
      break;
    case "short":
      run.completed = run.shortHopLanded;
      break;
    case "double":
      run.completed = run.jumpEvents >= 2;
      break;
    case "dashRun":
      run.completed = run.sawDash && run.sawRunAfterDash;
      break;
    case "retreat":
      run.completed = run.sawRetreat;
      break;
    case "fastfall":
      run.completed = run.sawFastfall;
      break;
    case "shffl":
      run.completed = run.shortHopLanded && run.sawAerial && run.sawFastfallAfterAerial && run.landedAfterFastfall;
      break;
    case "dropAerial":
      run.completed = run.sawDrop && f.platform < 0 && f.state === "attack" && aerialMoves.includes(f.move);
      if (f.platform >= 0) run.sawDrop = false;
      break;
    case "drop":
      run.completed = run.sawDrop;
      break;
    case "slideNair":
      run.completed = run.leftPlatform && run.sawAirDash && run.sawNair;
      break;
    case "twoHit":
      run.completed = hits >= 2 && g.p[1].combo >= 2 && (!run.requiredBlade || run.requiredBladeHits >= 2);
      break;
    case "threeHit":
      run.completed = hits >= 3 && combos >= 1;
      break;
    case "chase":
      run.completed = hits >= 4 && combos >= 1 && (run.sawNairHit || run.sawFairHit || run.uairHits > 0);
      break;
    case "juggle":
      run.completed = run.uairHits >= 1 && run.bestDummyCombo >= 2;
      break;
    case "airString":
      run.completed = run.sawNairHit && run.sawFairHit && run.bestDummyCombo >= 2;
      break;
    case "spacingTip":
      run.completed = run.tipHit;
      break;
    case "spacingHilt":
      run.completed = run.hiltHit;
      break;
    case "lowShield":
      run.completed = run.blockedLow;
      break;
    case "upConfirm":
      run.completed = run.confirmedUpAir;
      break;
    case "downChase":
      run.completed = run.chasedDownAir;
      break;
    case "shieldPressure":
      run.completed = run.blockedFair;
      break;
    case "shieldBreak":
      run.completed = run.shieldBreakSeen;
      break;
    case "blockPunish":
      run.completed = run.blockedDummy && run.punishedDummy;
      break;
    case "shieldDash":
      run.completed = g.events.some(e => e.i === 0 && e.type === "shieldDash");
      break;
    case "shieldJump":
      run.completed = run.shieldJumpSeen;
      break;
    case "galeForce":
      run.completed = run.sawOrdinaryDash && run.sawGaleHit;
      break;
  }
}

export function tutorialStatus(run: TutorialRun) {
  if (run.completed) return "Complete.";
  const fRule = run.lesson.rule;
  switch (fRule) {
    case "move": return `${run.sawLeft ? "←" : "·"}  ${run.sawRight ? "→" : "·"}  ·  move ${Math.min(30, Math.round(run.distance))} / 30 units`;
    case "short": return run.shortHopLanded ? "Short hop landed" : "Release before takeoff, then land";
    case "double": return `${Math.min(2, run.jumpEvents)} / 2 jumps`;
    case "dashRun": return run.sawRunAfterDash ? "Dash carried into a run" : run.sawDash ? "Dash seen · keep holding that direction" : "Dash through the dummy";
    case "retreat": return "Jump, then hold away from your facing";
    case "fastfall": return run.sawFastfall ? "Fastfall started" : "Wait for the apex, then tap Down";
    case "shffl": return `${run.shortHopLanded ? "✓" : "·"} short hop · ${run.sawAerial ? "✓" : "·"} aerial · ${run.sawFastfallAfterAerial ? "✓" : "·"} fastfall · ${run.landedAfterFastfall ? "✓" : "·"} land`;
    case "dropAerial": return run.sawDrop ? "Attack before landing" : "Tap Down on the platform";
    case "drop": return run.sawDrop ? "Platform drop started" : "Stand on the raised platform and tap Down";
    case "slideNair": return run.sawNair ? "Air dash → neutral air" : run.sawAirDash ? "Air dash complete · press Attack with no direction" : run.leftPlatform ? "Off the platform · air dash" : "Run off the right edge";
    case "twoHit": return `${Math.min(2, run.hitCount)} / 2 hits`;
    case "threeHit": return `${Math.min(3, run.hitCount)} / 3 hits · ${Math.min(1, run.comboCount)} / 1 true combo`;
    case "chase": return `${Math.min(1, run.comboCount)} / 1 launch · ${Math.min(4, run.hitCount)} / 4 hits · ${run.sawNairHit || run.sawFairHit || run.uairHits ? "aerial follow-up" : "add an aerial"}`;
    case "juggle": return `${Math.min(1, run.uairHits)} / 1 up air · ${Math.min(2, run.bestDummyCombo)} / 2 combo hits`;
    case "airString": return `${run.sawNairHit ? "✓" : "·"} neutral air · ${run.sawFairHit ? "✓" : "·"} forward air · ${Math.min(2, run.bestDummyCombo)} / 2 combo hits`;
    case "spacingTip": return run.tipHit ? `Tip contact · ${Math.round(run.lastZone * 100)}% along the blade` : "Tap Forward + Attack · touch the outer 25%";
    case "spacingHilt": return run.hiltHit ? `Hilt contact · ${Math.round(run.lastZone * 100)}% along the blade` : "Tap Forward + Attack · touch the inner 35%";
    case "lowShield": return run.blockedLow ? "Down tilt blocked · shield took extra damage" : "Tap Down + Attack against the shield";
    case "upConfirm": return `${run.upConfirmHit ? "✓" : "·"} up tilt · ${run.confirmedUpAir ? "✓" : "·"} up air confirm`;
    case "downChase": return `${run.downAirHit ? "✓" : "·"} down air · ${run.chasedDownAir ? "✓" : "·"} up tilt follow-up`;
    case "shieldPressure": return run.blockedFair ? "Forward air blocked · create space before the next entry" : "0 / 1 forward air blocked";
    case "shieldBreak": return run.shieldBreakSeen ? "Shield broken · respect the recovery" : "Keep pressure with fresh sword presses";
    case "blockPunish": return `${run.blockedDummy ? "✓" : "·"} block · ${run.punishedDummy ? "✓" : "·"} punish`;
    case "shieldDash": return run.completed ? "Dash left guard" : "0 / 1 dash out of shield";
    case "shieldJump": return run.shieldJumpSeen ? "Jump started from shield" : "Release Shield + press Jump";
    case "galeForce": return `${run.sawOrdinaryDash ? "✓ Dash" : "Dash without Shield"} · ${run.sawGaleHit ? "✓ Gale hit" : "Shield as dash starts (or just after)"} · ${run.sawGaleFollow ? "✓ up air" : "jump after hitstop · Up + Attack"}`;
  }
}

export function tutorialCue(run: TutorialRun) {
  if (run.completed) return "Complete.";
  switch (run.lesson.rule) {
    case "move": return run.sawLeft && run.sawRight ? "Move 30 units." : run.sawLeft || run.sawRight ? "Now change direction." : "Move left, then right.";
    case "short": return "Release Jump during squat.";
    case "double": return run.jumpEvents < 1 ? "Jump." : "Jump again in the air.";
    case "dashRun": return run.sawDash ? "Keep holding to run." : "Double tap a direction.";
    case "retreat": return run.jumpEvents ? "Steer away without turning." : "Jump while moving.";
    case "fastfall": return run.sawFastfall ? "Fastfall started." : "At the apex, tap Down.";
    case "shffl":
      if (!run.shortHopLanded && !run.jumpEvents) return "Tap Jump, then release in squat.";
      if (!run.sawAerial) return "Short hop, then press Attack.";
      if (!run.sawFastfallAfterAerial) return "Wait until the aerial starts falling.";
      return "Tap Down, then land.";
    case "dropAerial": return "Tap Down, release it, then attack in the air.";
    case "drop": return "On a platform, tap Down.";
    case "slideNair": return run.sawAirDash ? "Press Attack for neutral air." : run.leftPlatform ? "Air dash." : "Run off the platform.";
    case "twoHit": return run.hitCount ? "Press Attack again after the hit." : "Land a neutral slash.";
    case "threeHit": return run.hitCount < 1 ? "Start with a neutral slash." : run.hitCount < 2 ? "Press Attack again." : "One more fresh Attack.";
    case "chase": return run.hitCount < 3 ? "Build the three-hit chain." : run.hitCount < 4 ? "Move after the launch." : "Add an aerial hit.";
    case "juggle": return run.jumpEvents ? "Aim Up + Attack under the dummy." : "Jump beneath the falling dummy.";
    case "airString": return run.sawNairHit ? "Drift forward and place forward air." : "Hit close with neutral air.";
    case "spacingTip": return "Forward + Attack. Touch with the tip.";
    case "spacingHilt": return "Forward + Attack. Touch near the hilt.";
    case "lowShield": return "Down + Attack against shield.";
    case "upConfirm": return run.upConfirmHit ? "Jump + Up + Attack. Keep holding." : "Up + Attack. Confirm the hit.";
    case "downChase": return run.downAirHit ? "Land, then Up + Attack." : "Down + Attack from above.";
    case "shieldPressure": return run.blockedFair ? "Create space after the block." : "Space a forward air on shield.";
    case "shieldBreak": return "Repeat fresh slashes on guard.";
    case "blockPunish": return run.blockedDummy ? "Release shield, then punish." : "Block one slash.";
    case "shieldDash": return "Dash out of shield.";
    case "shieldJump": return "Release Shield + press Jump.";
    case "galeForce":
      if (!run.sawOrdinaryDash) return "Dash without Shield.";
      if (!run.sawGaleStart) return "Press Shield as the dash starts or in its first 7 frames.";
      if (run.sawGaleBlock) return "Shield ends Gale. The defender can punish Kaze.";
      if (run.sawGaleWhiff) return "The whiff locks actions for 12 frames. Repeated use still carries that risk.";
      if (!run.sawGaleHit) return run.sawGaleArmor ? "Armor took one hit's force, not its damage." : "Frames 3–8 have one-hit armor; space the shoulder.";
      if (!run.sawGaleFollow) return "Hit refreshes an air dash, not a jump. Try Jump, then Up + Attack; DI can change the route.";
      return "Follow-up landed. DI and spacing change this conversion.";
  }
}
