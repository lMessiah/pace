export const stages = [
  "Courtyard",
  "Horizon",
  "Moonwell",
  "Lotus",
  "Gateway",
  "Shogun's Keep",
  "Ashfall Crossing",
  "Sunken Ward",
  "Red Maple Shrine",
  "Bell Tower",
  "Wisteria Pavilion",
  "Mosslight Grotto",
  "Stillwater Eyrie",
  "Bamboo Switchback",
  "Tidebound Junk",
];
export const fairyStage = 19;
export const clockStage = 18;
export const boatStage = 14;
const deck = [[34,190,78],[103,207,83],[178,216,94],[266,207,83],[338,190,78]];
export const canDropThrough = (stage: number, index: number) =>
  index >= (stage === boatStage ? deck.length : 1);
// Exclusive practice stage. It is intentionally not part of `stages`, which
// is the competitive selection list consumed by clients and room validation.
export const zenGardenStage = 16;
// Exclusive boss arena: the Zen Garden art with Courtyard's two raised
// platforms. Kept outside the public stage list and room stage validation.
export const zenCourtyardStage = 17;
export const stageWidth = (_stage: number) => 480;
export const isRingoutStage = (stage: number) => stage === boatStage;
export function bounds(stage: number) {
  return stage === boatStage
    ? { min: -40, max: 520 }
    : { min: 30, max: stageWidth(stage) - 30 };
}
const layouts = [
  [
    [90, 179, 93],
    [297, 179, 93],
  ],
  [],
  [
    [193, 158, 94],
    [66, 181, 83],
    [331, 181, 83],
  ],
  [
    [201, 97, 78],
    [112, 145, 72],
    [296, 145, 72],
    [199, 191, 82],
  ],
  [
    [48, 128, 78],
    [135, 179, 71],
    [274, 179, 71],
    [354, 128, 78],
  ],
  [
    [61, 173, 78],
    [341, 173, 78],
    [191, 131, 98],
  ],
  [
    [35, 177, 69], [111, 143, 58], [194, 127, 92], [318, 152, 55], [378, 187, 67],
  ],
  [
    [34, 157, 72], [116, 121, 61], [195, 190, 90], [299, 128, 65], [374, 161, 72],
  ],
  [
    [52, 169, 75],
    [353, 169, 75],
    [190, 122, 100],
  ],
  // Bell Tower: a high bell deck rewards deliberate platform routing.
  [[43,184,105],[332,184,105],[181,48,118],[118,130,74],[288,130,74]],
  // Falling Wisteria: two side routes converge on a moving upper perch.
  [[63,183,130],[287,183,130],[154,112,172],[184,52,112]],
  // Mosslight Grotto: twin lower shelves feed one high root bridge.
  [[48,177,120],[312,177,120],[154,63,172]],
  [[18,91,92],[370,91,92],[104,151,88],[288,151,88],[188,124,104]],
  [[62,155,356]],
  [],
];
export function platforms(stage: number, clock: number): { x: number; y: number; w: number }[] {
  if (stage === clockStage) return platforms(12, clock);
  if (stage === zenGardenStage)
    return [[0, 231, 480]].map(([x, y, w]) => ({ x, y, w }));
  if (stage === fairyStage)
    return platforms(zenCourtyardStage, clock).map((p, i) =>
      i === 0 ? p : { ...p, x: i === 1 ? 0 : stageWidth(stage) - p.w });
  if (stage === zenCourtyardStage)
    return [[0, 231, 480], ...layouts[0]].map(([x, y, w]) => ({ x, y, w }));
  if (stage === boatStage) {
    return deck.map(([x,y,w])=>({x,y,w}));
  }
  return [[0, 231, stageWidth(stage)], ...(layouts[stage] ?? [])].map(([x, y, w], i) => ({
    x,
    w,
    y: movingY(stage, i, y, clock),
  }));
}
function movingY(stage: number, i: number, y: number, clock: number) {
  let amplitude = 0;
  let period = 60;
  if (stage === 2 && i > 1) { amplitude = 20; period = i === 2 ? 52 : 63; }
  // Ashfall's side ledges rise and dip at different rates; the center stays safe.
  if (stage === 6 && i !== 0) { amplitude = i === 3 ? 17 : 10; period = 32 + i * 9; }
  // Sunken Ward's floating market decks bob out of phase.
  if (stage === 7 && i !== 0) { amplitude = i === 3 ? 14 : 9; period = 48 + i * 8; }
  // Wisteria Pavilion's high perch slowly sinks and rises on a quiet cycle.
  if (stage === 10 && i === 4) { amplitude = 10; period = 170; }
  return amplitude
    ? y + Math.round(amplitude * Math.sin(clock / period + i * 2.1) * 100) / 100
    : y;
}
