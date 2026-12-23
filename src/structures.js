// What stands in the meadow to be broken: a hamlet at the foot of the path. A keep with its forecourt by the ford,
// a cottage with its yard, garden and shed, a windmill on the pond's side, and the ruin of an abbey, its nave open
// to the sky, looked down from where the path begins.
//
// Each is built piece by piece, as it would be: stone laid in bond with its corners tied, a timber frame with panels
// between its posts, purlins from gable to gable with the roof laid on them, boards on joists. Every piece is a
// box; the builder welds each to what it touches, and the physics gives each weld the strength of what it carries
// (physics/structure.ts). So each comes down by what held it up.
//
// The meadow is made for them: the ground is levelled where each stands (PADS), lanes are worn from the path to
// their doors (LANES), their yards are trodden bare (YARDS) and the garden is sown (GARDENS). The meadow reads
// those when it is made; all four are in the meadow's own measures (x, z).
//
// Inside `plan` the measures are the physics' own: x east, y north (the meadow's z, the other way about), z up.
import { Builder, frame, len, lerp3, norm, sub } from './physics/builder.ts';
import { buildCourt } from './court-plan.js';
import { avenue, buildEntrance } from './entrance-plan.js';
import { buildRamparts, stairXs } from './ramparts.js';
import { academy, buildAcademy } from './academy-plan.js';
import { EXPANSION_SITES, EXPANSION_PADS, EXPANSION_YARDS, buildArenaAndSpire } from './arena-plan.js';

const S2 = Math.SQRT1_2;
// Leave breaks in both frontages at the cross streets.
const highStreet = [
  [-36, -26, -18, -4, 5, 19, 28, 36, 55, 64, 73],
  [-35, -25, -17, -3, 6, 20, 29, 37, 53, 62, 72, 81],
].flatMap((row, side) => row.map((x, i) => ({
  name: 'street_' + side + '_' + i, x, z: (side ? 72 : 60) + (i % 3 - 1) * 0.45,
  reverse: !!side, hw: (i + side) % 3 === 0 ? 3.6 : 2.4,
  storeys: (i + 2 * side) % 4 < 2 ? 2 : 1, chimney: (i + side) % 3 === 1,
  wallMat: (i + side) % 4 === 2 ? 'board' : 'plaster',
})));
// Bridge quarter. The gaps at x=44, 64 and 90 carry through traffic.
const bridgeQuarter = [
  // x, z, street centre, half width, levels
  [34, 12, 18, 3.6, 1], [53, 12, 18, 3.6, 2], [61, 12, 18, 2.4, 1],
  [72, 11, 18, 3.6, 1], [81, 12, 18, 2.4, 2], [97, 12, 18, 3.6, 2],
  [52, 24, 18, 2.4, 1], [59, 24, 18, 2.4, 2],
  [71, 24, 18, 3.6, 2], [80, 24, 18, 2.4, 1], [98, 25, 18, 3.6, 1],
  [81, 35, 41, 2.4, 2], [97, 35, 41, 2.4, 1],
  [72, 47, 41, 2.4, 1], [63, 53, 48, 3.6, 2], [55, 53, 48, 2.4, 1],
].map(([x, z, street, hw, storeys], i) => ({
  name: 'bridgeQuarter_' + i, x, z, street, hw, storeys, reverse: z > street,
  chimney: i % 3 === 0, wallMat: i % 4 === 0 ? 'board' : 'plaster',
}));
// Keep the old ridge trail and its lookout clear. The two lanes meet at a small court.
const westQuarter = [
  // x, z, street centre, half width, levels
  [-69, 26, 32, 2.4, 1], [-60, 26, 32, 3.6, 1],
  [-69, 44, 50, 3.6, 2], [-55, 43, 50, 2.4, 1], [-47, 44, 50, 3.6, 2],
  [-81, 56, 50, 2.4, 1], [-72, 56, 50, 3.6, 1], [-51, 56, 50, 3.6, 2],
  [-79, 73, 66, 3.6, 1], [-70, 72, 66, 2.4, 2], [-55, 72, 66, 3.6, 2],
  [-47, 73, 66, 2.4, 1], [-90, 60, 66, 3.6, 1], [-89, 72, 66, 2.4, 1],
  [-59, 83, 79, 2.4, 1],
].map(([x, z, street, hw, storeys], i) => ({
  name: 'westQuarter_' + i, x, z, street, hw, storeys, reverse: z > street,
  chimney: i % 3 === 1, wallMat: i % 3 === 0 ? 'board' : 'plaster',
}));
// The bridge street forks around the existing cottage, leaving the manor approach open.
const southQuarter = [
  // x, z, street centre, half width, levels
  [-68, -8, -15, 3.6, 1], [-58, -9, -15, 2.4, 1], [-48, -8, -15, 3.6, 2],
  [-29, -9, -15, 2.4, 2], [-19, -9, -15, 3.6, 1],
  [-67, -22, -15, 3.6, 2], [-35, -22, -15, 2.4, 1], [-26, -22, -15, 3.6, 2],
  [-68, -32, -38, 2.4, 1], [-60, -32, -38, 2.4, 2],
  [-34, -32, -38, 3.6, 2], [-25, -32, -38, 2.4, 1],
  [-67, -45, -38, 3.6, 1], [-36, -45, -38, 2.4, 1], [-27, -45, -38, 3.6, 2],
].map(([x, z, street, hw, storeys], i) => ({
  name: 'southQuarter_' + i, x, z, street, hw, storeys, reverse: z > street,
  chimney: i % 3 === 0, wallMat: i % 4 === 1 ? 'board' : 'plaster',
}));
// The old diagonal to the village crosses the lower street at x=32.
// The gap at x=56 continues from the clock square through the gate to the crest.
const northQuarter = [
  // x, z, street centre, half width, levels
  [14, 100, 106, 3.6, 1], [24, 99, 106, 2.4, 2], [45, 100, 106, 3.6, 2],
  [66, 99, 106, 2.4, 1], [75, 100, 106, 2.4, 2],
  [12, 139, 129, 2.4, 1], [33, 112, 106, 2.4, 1], [43, 111, 106, 3.6, 2],
  [69, 111, 106, 3.6, 2], [79, 113, 106, 2.4, 1],
  [30, 123, 129, 3.6, 1], [41, 122, 129, 2.4, 2], [71, 123, 129, 3.6, 1],
  [27, 136, 129, 2.4, 1], [37, 136, 129, 2.4, 2], [48, 135, 129, 3.6, 1],
  [65, 136, 129, 2.4, 2], [75, 135, 129, 3.6, 1],
].map(([x, z, street, hw, storeys], i) => ({
  name: 'northQuarter_' + i, x, z, street, hw, storeys, reverse: z > street,
  shop: i === 6 || i === 8 || i === 14, chimney: i % 3 === 0,
  wallMat: [0, 5, 10, 12, 17].includes(i) ? 'board' : 'plaster',
}));
// Leave the middle of each row open for the climb over the mill saddle.
const ridgeHomes = [
  [110, 40, 46, 2.4, 1], [123, 40, 46, 3.6, 2], [133, 40, 46, 2.4, 1],
  [106, 52, 46, 2.4, 2], [125, 52, 46, 2.4, 1],
  [106, 77, 83, 3.6, 1], [128, 77, 83, 2.4, 1],
  [99, 89, 83, 2.4, 2], [109, 89, 83, 2.4, 1], [125, 89, 83, 3.6, 1],
].map(([x, z, street, hw, storeys], i) => ({
  name: 'ridgeHome_' + i, x, z, street, hw, storeys, reverse: z > street,
  chimney: i % 3 === 1, shop: i === 3 || i === 8, wallMat: i % 2 ? 'board' : 'plaster',
}));
const townHomes = [...highStreet, ...bridgeQuarter, ...westQuarter, ...southQuarter, ...northQuarter, ...ridgeHomes];
const roofTints = ['#cd6040', '#546778', '#a74732', '#805244', '#467071'];
export const townRoofs = new Map(townHomes.map(({ name, x, z }) =>
  [name, roofTints[Math.abs(3 * x + Math.round(z) * 7) % roofTints.length]]));
/** Where each stands (x, z). */
export const SITES = {
  academy: [academy.x,academy.z],
  starWell: [60, 79.6],
  courtSpire: [35, 86],
  skyWalk: [53, 93.2],
  stairEast: [66, 93.2],
  stairWest: [46.4, 87.3],
  marketLane: [-23.5, 47.5],
  courtHouse: [-28, -68],
  clockTower: [51, 88],
  arcadeRow: [67, 88],
  keep: [-22, 17],
  cottage: [-10, 30],
  mill: [22.5, 20.5],
  abbey: [27, 42],
  tavern: [-34, 46],
  market: [-12, 48],
  smithy: [-46, 26],
  hall: [56, 38],
  granary: [46, 56],
  houseE1: [72, 34],
  watchE: [86, 52],
  houseS1: [-54, -22],
  manor: [-52, -52],
  citadel: [118, 12],
  outpostW: [-120, -12],
  villageN: [10, 124],
  northGate: [56, 118],
  ...Object.fromEntries(avenue.map(({name,x,z})=>[name,[x,z]])),
  ridgeMill: [118, 66],
  ...Object.fromEntries(townHomes.map(({ name, x, z }) => [name, [x, z]])),
  ...EXPANSION_SITES,
};
/** Ground made level: about (x, z), so far each way, easing back into the meadow over `fall`. Those of one group lie at one height. */
export const PADS = [
  { name:'marketLane', group:'marketStreet', x:-23.5, z:47.5, hx:3.05, hz:5, fall:1.3 },
  { name: 'courtHouse', x: -28, z: -68, hx: 9.9, hz: 9, fall: 3.5 },
  { name: 'clockTower', group:'starCourt', x: 51, z: 88, hx: 3.3, hz: 3.5, fall: 3 },
  { name: 'arcadeRow', group:'starCourt', x: 67, z: 87, hx: 9.5, hz: 4.4, fall: 2.5 },
  ...townHomes.map(({ name, x, z, hw }) => ({ name, x, z, hx: hw + 0.65, hz: 3, fall: 2.7 })),
  { name: 'keep', group: 'west', x: -22, z: 19.9, hx: 6.4, hz: 7.4, fall: 4.5 },
  { name: 'cottage', group: 'west', x: -10, z: 30.3, hx: 9.5, hz: 7.3, fall: 5 },
  { name: 'mill', x: 22.5, z: 20.9, hx: 3.6, hz: 4.2, fall: 4 },
  { name: 'abbey', x: 27, z: 42, hx: 10.6, hz: 5.6, fall: 5 },
  { name: 'tavern', group:'marketStreet', x: -34, z: 46, hx: 7.4, hz: 5.6, fall: 4.5 },
  { name: 'market', group:'marketStreet', x: -12, z: 48, hx: 8.5, hz: 5.8, fall: 4.5 },
  { name: 'smithy', x: -46, z: 26, hx: 6.4, hz: 5.2, fall: 4.5 },
  { name: 'hall', x: 56, z: 38, hx: 9.2, hz: 6.6, fall: 5 },
  { name: 'granary', x: 46, z: 56, hx: 6.8, hz: 5.2, fall: 4.5 },
  { name: 'houseE1', x: 72, z: 34, hx: 5.6, hz: 4.6, fall: 4.2 },
  { name: 'watchE', x: 86, z: 52, hx: 7.8, hz: 5.6, fall: 4.8 },
  { name: 'houseS1', x: -54, z: -22, hx: 5.8, hz: 4.8, fall: 4.5 },
  { name: 'manor', x: -52, z: -52, hx: 9.2, hz: 6.8, fall: 5 },
  { name: 'citadel', x: 118, z: 12, hx: 9.2, hz: 7.0, fall: 5.5 },
  { name: 'outpostW', x: -120, z: -12, hx: 7.5, hz: 5.8, fall: 5.2 },
  { name: 'villageN', x: 10, z: 124, hx: 8.8, hz: 6.4, fall: 5.5 },
  { name: 'northGate', x: 56, z: 118, hx: 8.15, hz: 2.6, fall: 1.45 },
  ...avenue.map(({name,x,z,w})=>({name,x,z,hx:w+.24,hz:2.85,fall:1.08,front:56-x,group:'avenue'+z})),
  { name: 'ridgeMill', x: 118, z: 66, hx: 3.6, hz: 4.2, fall: 4 },
  { name:'starWell', group:'starCourt', x:60, z:79.6, hx:3, hz:2.8, fall:1.5 },
  { name:'courtSpire', x:35, z:86, hx:3.8, hz:3.8, fall:2.8 },
  { name:'skyWalk', group:'starCourt', x:53, z:93.2, hx:8.5, hz:1.4, fall:1.35 },
  { name:'stairEast', group:'starCourt', x:66, z:93.2, hx:4.5, hz:1.4, fall:1.3 },
  { name:'stairWest', group:'starCourt', x:46.4, z:87.3, hx:1.7, hz:4.5, fall:2.4 },
  { name:'courtLevel', group:'starCourt', x:60, z:84.4, hx:16.5, hz:7.4, fall:1.5 },
  academy,
  ...EXPANSION_PADS,
];
/** Lanes, from the path to each door. */
export const LANES = [
  [[12,79.5],[12,82],[12,87]],
  [[-43,-38], [-42,-49], [-38,-56], [-29,-56], [-28,-60]],
  [[-18,-34], [-18,-47], [-21,-54], [-28,-56]],
  [[-34, 13], [-38, 19], [-54, 20], [-55, 30], [-61, 32], [-69, 32]],
  [[-61, 32], [-62, 40], [-62, 50], [-61, 60], [-62, 66]],
  [[-34, 46], [-42, 50], [-62, 50], [-78, 50], [-86, 51], [-86, 61], [-83, 66]],
  [[-92, 66], [-76, 66], [-62, 66], [-43, 66], [-34, 66]],
  [[-62, 66], [-62, 76], [-50, 79], [-30, 78], [-10, 77]],
  [[-42, 65], [-42, 72], [-41, 78]],
  [[22.5, 23.6], [30, 19], [44, 18], [66, 18], [90, 18], [105, 18], [118, 12]],
  [[65, 18], [65, 27], [66, 39], [67, 47], [68, 56], [68, 66]],
  [[90, 18], [89, 29], [89, 41], [92, 47], [86, 52]],
  [[65, 41], [78, 41], [90, 41], [104, 34]],
  [[38, 49], [52, 48], [64, 48], [67, 47]],
  [[-34, 46], [-42, 55], [-42, 64], [-34, 66], [-12, 66], [12, 66], [45, 66], [76, 66], [85, 64], [86, 52]],
  [[-12, 48], [-11, 59], [-11, 66], [-10, 77], [12, 80], [32, 79], [44, 82]],
  [[8, 40], [12, 49], [12, 66], [12, 80]],
  [[12, 51], [26, 52], [38, 49]],
  [[56, 38], [65, 41], [77, 43], [78, 51], [80, 61], [80, 66]],
  [[46, 3], [44, 16], [44, 26], [46, 40]],
  [[22.5, 23.6], [32, 26], [44, 26]],
  [[44, 82], [66, 80], [86, 78], [85, 64]],
  [[-0.8, 31], [-5, 32.6], [-10.6, 33.1]],
  [[-10.6, 33.3], [-17, 31.4], [-21.6, 28], [-22, 20.6]],
  [[-0.7, 29], [8, 30], [16, 27], [22.5, 23.6]],
  [[0, 36], [8, 40], [17.6, 42]],
  // West square: market <-> tavern <-> smithy <-> keep
  [[0, 36], [-6, 42], [-12, 48]],
  [[-12, 48], [-23, 47], [-34, 46]],
  [[-34, 46], [-41, 36], [-46, 26]],
  [[-46, 26], [-34, 24], [-22, 20.6]],
  // West river bridge connecting lanes
  [[-34, 24], [-34, 13]],
  [[-34, 1], [-38, -10], [-42, -20]],
  // East town district: abbey <-> granary <-> hall <-> houseE1 <-> watchE <-> citadel
  [[27, 42], [38, 49], [46, 56]],
  [[36, 42], [46, 40], [56, 38]],
  [[56, 38], [64, 36], [72, 34]],
  [[72, 34], [80, 42], [86, 52]],
  [[86, 52], [104, 34], [118, 12]],
  // South manor road
  [[0.5, -12], [-18, -15], [-39, -15], [-54, -15], [-75, -15]],
  [[-54, -15], [-54, -19]],
  [[-42, -20], [-43, -28], [-43, -38], [-44, -42], [-52, -45], [-52, -49]],
  [[-75, -15], [-76, -27], [-74, -37], [-60, -38], [-43, -38], [-24, -38], [-18, -34], [-18, -15]],
  [[-75, -27], [-62, -27], [-53, -29], [-43, -27], [-18, -27]],
  [[-53, -29], [-53, -38], [-52, -45]],
  // Outer west highland road (south of stream/C3-B)
  [[-75, -15], [-86, -18], [-120, -12]],
  // Northern valley road (curving east of the hill)
  [[46, 56], [44, 82], [32, 106], [10, 124]],
  [[35,82.8],[38,81.2],[44,80]],
  // Two hillside streets, joined at both ends and by the gate passage.
  [[8, 129], [19, 129], [37, 129], [56, 129], [75, 129], [82, 125], [83, 106], [81, 93], [82, 78.5]],
  [[83, 106], [68, 106], [56, 106], [32, 106], [18, 106], [8, 106], [4, 112], [1, 124], [8, 129]],
  [[55.5, 81], [55.5, 89], [56, 106], [56, 118], [56, 129], [55, 138], [50, 146]],
  [[18, 106], [19, 116], [21, 123], [21, 129]],
  // East ridge loop, with a shorter climb past the west wall of the mill.
  [[104, 34], [102, 41], [102, 46], [115, 46], [133, 46], [137, 51], [136, 64], [134, 76], [131, 83]],
  [[102, 46], [99, 54], [97, 66], [98, 74], [94, 83], [86, 78]],
  [[94, 83], [108, 83], [118, 83], [131, 83]],
  [[115, 46], [114, 53], [111, 62], [112, 69], [118, 73], [118, 83], [117, 93], [107, 98], [94, 96], [83, 106]],
  [[118, 73], [118, 69]],
  [[137, 51], [144, 52], [148, 58], [146, 66], [136, 64]],
];
/** Ground trodden bare (x0, z0, x1, z1), and ground sown with flowers. */
export const YARDS = [
  [2.6,80.8,21.4,92.4], [10.36,66,13.64,81.5], [12,78,44.6,80.8],
  [26,116.2,81.4,119], ...stairXs.map(x=>[x-1.25,106,x+1.25,116.5]),
  [102, 44.7, 133, 47.3], [94, 81.8, 131, 84.2], [114, 69, 122, 74],
  [116.8, 73, 119.2, 84], [143, 56, 150, 61],
  [8, 104.5, 83, 107.5], [6, 127.7, 76, 130.3],
  [52, 94, 60, 130], [50, 103, 62, 109], [49, 126, 63, 132],
  [81.6, 103, 84.4, 123], [6, 126, 16, 129], [47, 144, 53, 148],
  [-27, 42.8, -20, 52],
  [-30, -67, -26, -55], [-32.4, -67, -23.6, -65.7],
  [-37.6, -77, -32.4, -64.6], [-23.6, -77, -18.4, -64.6],
  [-32.4, -77, -23.6, -67],
  [44, 76, 77, 85.6], [44, 84, 58, 94.6], [57,91,71,94.6],
  [-75, -16.5, -18, -13.5], [-73, -39.4, -21, -36.6],
  [-44.3, -39, -41.7, -15], [-57, -44, -46, -35], [-43, -18, -36, -12],
  [-90, 64.5, -41, 67.5], [-85, 49, -41, 51], [-63, 40, -61, 66],
  [-66, 47.5, -58, 54], [-66, 60, -48, 65],
  [-42, 64.4, 85, 67.6],
  [30, 16.5, 105, 19.5], [41, 14, 48, 22], [85, 15, 93, 22],
  [64, 18, 66.5, 41], [87.8, 19, 90.4, 41], [65, 40, 99, 42],
  ...townHomes.map(({ x, z, reverse, street = 66 }) => [x - 0.65, reverse ? street : z + 2.4, x + 1.85, reverse ? z - 2.4 : street]),
  [-16, 32.7, -8, 35.3],
  [-26.4, 20.5, -17.6, 25.4],
  [20.6, 22.6, 24.4, 24.4],
  [-20, 42.8, -4, 53.2],
  ...EXPANSION_YARDS.map(({ x, z, r }) => [x - r, z - r, x + r, z + r]),
  [-39.5, 41.2, -28.5, 50.8],
  [-51.2, 21.8, -40.8, 30.2],
  [49, 32.5, 63, 43.5],
  [40.5, 51.5, 51.5, 60.5],
  [-59.5, -58, -44.5, -46],
  [110.5, 6, 125.5, 18],
];
export const GARDENS = [[-7.5, 34.0, -2.6, 36.9], [-40.5, 49.0, -34.5, 52.5], [-46.0, -49.5, -40.5, -44.5],
  [-36.7,-64.2,-30.1,-60.7], [-25.9,-64.2,-19.3,-60.7]];

export function plan(gnd, trees = [], parts = []) {
  const b = new Builder(11), R = b.random, floors = [], G = -0.19;
  // Link small decorative details to the actual destructible pieces by builder id.
  const marketDetails = new Map();
  const courtDetails = new Map();

  /** A site: the means to build there, measured from its middle and from the level its walls start at. (G: where the bare ground is, a little lower.) */
  const site = (name) => {
    const [wx, wz] = SITES[name], pad = PADS.find((p) => p.name === name), base = gnd(wx, wz) + 0.15, O = [wx, -wz, base];
    b.group = name;
    // the level ground itself, for the physics: things set down on it stay; walls built on it are footed in it
    b.span('ground', [pad.x - Math.min(pad.hx, 9.9), -(pad.z + pad.hz), base + G - 3], [pad.x + Math.min(pad.hx, 9.9), -(pad.z - pad.hz), base + G], { fixed: true, role: 'ground' });
    const box = (mat, x0, y0, z0, x1, y1, z1, o = {}) => b.span(mat, [O[0] + x0, O[1] + y0, O[2] + z0], [O[0] + x1, O[1] + y1, O[2] + z1], o);
    const at = (x, y, z) => [O[0] + x, O[1] + y, O[2] + z];
    /** What a building stands on: stone flags laid on the level ground, flush with its walls' feet. It is walked on.
     *  (Pieces like any other: they are mortared to the ground, to one another and to the walls on them, and can be
     *  broken up, thrown, and dropped into a hole. Nothing of a building is beyond breaking.) */
    const foot = (x0, y0, x1, y1, role = 'footing') => {
      const nx = Math.max(1, Math.round((x1 - x0) / 1.25)), ny = Math.max(1, Math.round((y1 - y0) / 1.25));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) box('stone', x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, G, x0 + ((x1 - x0) * (i + 1)) / nx, y0 + ((y1 - y0) * (j + 1)) / ny, 0, { role }); floors.push({ x0: wx + x0, x1: wx + x1, z0: wz - y1, z1: wz - y0, y: base }); };
    return { O, box, at, foot };
  };

  /** Stone laid in a square ring, each course breaking joint with the last and bonded at the corners. Openings: { wall: 'y-' | 'y+' | 'x-' | 'x+', c0, c1, w, t }
   * (from course c0 up to c1, w wide, centred t along the wall). Corner stones are quoins; the courses in `bands` are a different stone. */
  const ring = (s, { n, L = 1.0, courses, H = 0.5, z0 = 0, openings = [], bands = [], role = 'stone' }) => {
    const W = L / 2, S = n * L, c0 = S / 2 - W / 2;
    const lay = (c, wall, ta, tb, r) => {
      const side = wall[1] === '-' ? -1 : 1, za = z0 + c * H, zb = za + H;
      // what is left of this block once the openings in its wall are taken out of it
      let parts = [[ta, tb]];
      for (const o of openings) if (o.wall === wall && c >= o.c0 && c < o.c1) { const a = (o.t ?? 0) - o.w / 2, e = (o.t ?? 0) + o.w / 2; parts = parts.flatMap(([p, q]) => (e <= p || a >= q ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, e), q]].filter(([u, v]) => v - u > 0.05))); }
      for (const [p, q] of parts) { if (wall[0] === 'y') s.box('stone', p, side * c0 - W / 2, za, q, side * c0 + W / 2, zb, { role: r }); else s.box('stone', side * c0 - W / 2, p, za, side * c0 + W / 2, q, zb, { role: r }); }
    };
    for (let c = 0; c < courses; c++) {
      const even = c % 2 === 0, r = bands.includes(c) ? 'band' : c === 0 && z0 === 0 ? 'base' : role;
      for (const sd of ['-', '+']) {
        // the walls that run the whole side this course (their end stones are the quoins), and those that fit between them
        for (let k = 0; k < n; k++) { const t = -S / 2 + L / 2 + k * L; lay(c, (even ? 'y' : 'x') + sd, t - L / 2, t + L / 2, (k === 0 || k === n - 1) && r === role ? 'quoin' : r); }
        for (let k = 0; k < n - 1; k++) { const t = -(S / 2 - W) + L / 2 + k * L; lay(c, (even ? 'x' : 'y') + sd, t - L / 2, t + L / 2, r); }
      }
    }
    return S;
  };

  /** A straight wall of bonded blocks. along: 'x' or 'y'; at: where its middle line is on the other; from, to: its ends. open: [{ a, b, c0, c1 }], holes in it.
   * reach(c): how far course c runs, for a wall that is broken off or comes to a gable. cope: the top course's stone. */
  const wall = (s, { along, at, from, to, thick, courses, H = 0.5, z0 = 0, L = 1.1, role = 'ashlar', open = [], reach = null, cope = null }) => {
    for (let c = 0; c < courses; c++) {
      const [ra, rb] = reach ? reach(c) : [from, to];
      if (rb - ra < 0.2) continue;
      let runs = [[ra, rb]];
      for (const o of open) if (c >= o.c0 && c < o.c1) runs = runs.flatMap(([p, q]) => (o.b <= p || o.a >= q ? [[p, q]] : [[p, Math.min(q, o.a)], [Math.max(p, o.b), q]].filter(([u, v]) => v - u > 0.05)));
      for (const [p, q] of runs) {
        // (cut at every L from a start that shifts each course, so no joint stands over another)
        const marks = [p]; for (let m = from + (c % 2 ? L / 2 : 0); m < q - 0.25; m += L) if (m > p + 0.25) marks.push(m); marks.push(q);
        for (let i = 0; i + 1 < marks.length; i++) { const r = cope && c === courses - 1 ? cope : role, za = z0 + c * H, zb = za + H; if (along === 'x') s.box('stone', marks[i], at - thick / 2, za, marks[i + 1], at + thick / 2, zb, { role: r }); else s.box('stone', at - thick / 2, marks[i], za, at + thick / 2, marks[i + 1], zb, { role: r }); }
      }
    }
  };

  /** A pitched roof with its ridge along one axis, from gable to gable. h: half the span, to the wall line. a0, a1: where the gables stand along the ridge. off: where
   * the ridge is across. z0: the top of the wall plate. stop: where the roof ends along the ridge (it overhangs the gables unless told). */
  const gable = (s, { h, a0, a1, z0, along = 'x', off = 0, wall: mat = 'plaster', over = 0.3, stop = null }) => {
    const n = Math.floor((h + 0.1 - 0.3) / 0.4 + 0.001) + 1, P = (a, c, z) => (along === 'x' ? [a, c + off, z] : [c + off, a, z]);
    const span = (m, aA, cA, zA, aB, cB, zB, o) => { const p = P(aA, cA, zA), q = P(aB, cB, zB); return s.box(m, p[0], p[1], p[2], q[0], q[1], q[2], o); };
    // the gables: stepped rows, each narrower than the last
    for (const a of [a0, a1]) for (let i = 0; i < n; i++) span(mat, a - 0.1, -(h + 0.1 - 0.4 * i), z0 + 0.4 * i, a + 0.1, h + 0.1 - 0.4 * i, z0 + 0.4 * (i + 1), { role: mat === 'plaster' ? 'gable' : 'cladding' });
    // purlins from gable to gable, one on each step, and the ridge on the peak
    const segs = Math.max(1, Math.round((a1 - a0) / 2.4)), cut = (k) => a0 - 0.1 + ((a1 - a0 + 0.2) * k) / segs;
    for (let k = 0; k < segs; k++) {
      for (let i = 1; i < n; i++) for (const e of [-1, 1]) span('timber', cut(k), e * (h + 0.3 - 0.4 * i) - 0.08, z0 + 0.4 * i, cut(k + 1), e * (h + 0.3 - 0.4 * i) + 0.08, z0 + 0.4 * i + 0.16, { role: 'purlin' });
      span('timber', cut(k), -0.08, z0 + 0.4 * n, cut(k + 1), 0.08, z0 + 0.4 * n + 0.16, { role: 'purlin' });
    }
    // Between the top of each side wall and the underside of the roof there is more than half a metre (the roof
    // rides on purlins that stand on the gables' steps), and the sky was seen through it under the eaves. It is
    // closed: a low run of wall on the plate, on the wall's outer face, clear of the lowest purlin behind it.
    { const m = Math.max(1, Math.round((a1 - a0) / 1.2)); for (const e of [-1, 1]) for (let k = 0; k < m; k++) span(mat, a0 + 0.1 + ((a1 - a0 - 0.2) * k) / m, e > 0 ? h : -(h + 0.1), z0, a0 + 0.1 + ((a1 - a0 - 0.2) * (k + 1)) / m, e > 0 ? h + 0.1 : -h, z0 + 0.42, { role: mat === 'plaster' ? 'gable' : 'cladding' }); }
    // the roof: slabs of tile laid on the slope, each nailed to the purlins under it
    const c0 = z0 + h + 0.58, t = 0.1, eave = h + 0.55, top = 0.06, rows = Math.max(1, Math.round(((eave - top) * Math.SQRT2) / 1.4)), dc = (eave - top) / rows;
    const r0 = a0 - over, r1 = stop ?? a1 + over, cols = Math.max(1, Math.round((r1 - r0) / 1.3)), da = (r1 - r0) / cols, tops = [];
    for (const e of [-1, 1]) for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const cA = eave - r * dc, cB = cA - dc, cm = (cA + cB) / 2, am = r0 + (k + 0.5) * da;
      const ang = ((along === 'x' ? -e : e) * Math.PI) / 4, rot = along === 'x' ? [Math.sin(ang / 2), 0, 0, Math.cos(ang / 2)] : [0, Math.sin(ang / 2), 0, Math.cos(ang / 2)];
      const size = along === 'x' ? [da, dc * Math.SQRT2, t] : [dc * Math.SQRT2, da, t];
      const id = b.box('tile', s.at(...P(am, e * (cm + (t / 2) * S2), c0 - cm + (t / 2) * S2)), size, { rot, role: along === 'x' ? 'tile' : 'tile-x', shade: R() });
      const aw = Math.min(a1, Math.max(a0, am));
      for (let i = 1; i < n; i++) { const c = h + 0.3 - 0.4 * i; if (c > cB - 0.06 && c < cA + 0.06) b.weldToAny(id, s.at(...P(aw, e * c, z0 + 0.4 * i + 0.1)), 0.02); }
      if (r === rows - 1) { b.weldToAny(id, s.at(...P(aw, 0, z0 + 0.4 * n + 0.1)), 0.02); tops.push([id, am, e]); }
    }
    // and a cap along the ridge, that ties the two slopes together
    for (let k = 0; k < cols; k++) {
      const cap = span('tile', r0 + k * da, -0.2, c0 + 0.03, r0 + (k + 1) * da, 0.2, c0 + 0.13, { role: 'ridge', manual: true });
      for (const [id, am, e] of tops) if (Math.abs(am - (r0 + (k + 0.5) * da)) < 0.01) b.weld(cap, id, s.at(...P(am, e * 0.12, c0 - 0.02)));
    }
  };

  // ============================================================================================================ the keep, and its forecourt
  {
    const s = site('keep'), N = 26;
    s.foot(-3.3, -3.3, 3.3, 3.3);
    // six metres square and thirteen high: a door to the south, a window in each wall at two heights, and three bands of darker stone
    const openings = [{ wall: 'y-', c0: 0, c1: 5, w: 1.0 }];
    for (const c of [9, 17]) for (const sd of ['-', '+']) { openings.push({ wall: 'y' + sd, c0: c, c1: c + 2, w: 1.0 }); openings.push({ wall: 'x' + sd, c0: c + 1, c1: c + 3, w: 1.0 }); }
    ring(s, { n: 6, courses: N, openings, bands: [8, 16, 23] });
    s.box('board', -0.5, -2.62, 0, 0.5, -2.54, 2.5, { role: 'door' });
    // three floors of boards on joists; the highest is the roof
    for (const z of [4.5, 8.5, 12.5]) {
      for (const y of [-2, -1, 0, 1, 2]) s.box('timber', -2.5, y - 0.1, z - 0.2, 2.5, y + 0.1, z, { role: 'joist' });
      for (let k = 0; k < 5; k++) s.box('board', -2.5, -2.5 + k, z, 2.5, -1.5 + k, z + 0.07, { role: 'floor' });
    }
    // the parapet stands out from the wall on a ring of its own, and is battlemented
    ring(s, { n: 7, courses: 2, z0: 12.0, role: 'band' });
    for (const e of [-1, 1]) { for (const t of [-3, -1, 1, 3]) s.box('stone', t - 0.5, e * 3.25 - 0.25, 13.0, t + 0.5, e * 3.25 + 0.25, 13.7, { role: 'quoin' }); for (const t of [-2, 0, 2]) s.box('stone', e * 3.25 - 0.25, t - 0.5, 13.0, e * 3.25 + 0.25, t + 0.5, 13.7, { role: 'quoin' }); }
    // a pole on the roof, with a long banner
    for (let k = 0; k < 5; k++) s.box('timber', 1.9, 1.9, 12.57 + 0.9 * k, 2.04, 2.04, 13.47 + 0.9 * k, { role: 'pole' });
    s.box('board', -0.3, 1.94, 15.4, 1.9, 2.0, 16.9, { role: 'banner' });
    // the forecourt: a low wall round it on three sides, coped, with piers at the gate
    for (const e of [-1, 1]) {
      wall(s, { along: 'y', at: e * 5, from: -9.25, to: -3.0, thick: 0.5, courses: 3, z0: G, L: 1.0, role: 'stone', cope: 'band' });
      wall(s, { along: 'x', at: -3.25, from: e < 0 ? -4.75 : 3.3, to: e < 0 ? -3.3 : 4.75, thick: 0.5, courses: 3, z0: G, L: 1.0, role: 'stone', cope: 'band' });
      wall(s, { along: 'x', at: -9, from: e < 0 ? -4.75 : 2.2, to: e < 0 ? -2.2 : 4.75, thick: 0.5, courses: 3, z0: G, L: 1.0, role: 'stone', cope: 'band' });
      for (let c = 0; c < 5; c++) s.box('stone', e * 1.7 - 0.5, -9.35, G + 0.5 * c, e * 1.7 + 0.5, -8.65, G + 0.5 * c + 0.5, { role: c === 4 ? 'band' : 'quoin' });
      s.box('stone', e * 1.7 - 0.3, -9.2, G + 2.5, e * 1.7 + 0.3, -8.8, G + 2.9, { role: 'quoin' });
    }
    // set down in it: a rack of barrels and a stack of crates
    for (const [x, y, z] of [[-4.2, -5.2, 0], [-4.2, -4.4, 0], [-4.15, -4.8, 0.9]]) s.box('board', x, y, G + z, x + 0.65, y + 0.65, G + z + 0.9, { role: 'barrel', manual: true });
    for (const [x, y, z] of [[3.4, -4.6, 0], [3.5, -5.5, 0], [3.45, -5.0, 0.75]]) s.box('board', x, y, G + z, x + 0.75, y + 0.75, G + z + 0.75, { role: 'crate', manual: true });
  }

  // ============================================================================================================ the cottage: its yard, shed and garden
  {
    const s = site('cottage');
    s.foot(-3.9, -2.7, 3.9, 2.7);
    // a low wall of stone all round, that the frame stands on
    for (const e of [-1, 1]) { for (let k = 0; k < 6; k++) s.box('stone', -3.75 + 1.25 * k, e * 2.4 - 0.15, 0, -2.5 + 1.25 * k, e * 2.4 + 0.15, 0.6, { role: 'base' }); for (let k = 0; k < 4; k++) s.box('stone', e * 3.6 - (e > 0 ? 0.15 : 0.1), -2.25 + 1.125 * k, 0, e * 3.6 + (e > 0 ? 0.1 : 0.15), -1.125 + 1.125 * k, 0.6, { role: 'base' }); }
    // the frame: posts, a rail half way up, and the plate along the top
    const post = (x, y) => s.box('timber', x - 0.1, y - 0.1, 0.6, x + 0.1, y + 0.1, 3.0, { role: 'post' });
    for (const e of [-1, 1]) { for (let k = 0; k <= 6; k++) post(-3.6 + 1.2 * k, e * 2.4); for (let k = 1; k <= 3; k++) post(e * 3.6, -2.4 + 1.2 * k); }
    for (const e of [-1, 1]) { for (const [xa, xb] of [[-3.7, 0], [0, 3.7]]) s.box('timber', xa, e * 2.4 - 0.1, 3.0, xb, e * 2.4 + 0.1, 3.2, { role: 'plate' }); s.box('timber', e * 3.6 - 0.1, -2.3, 3.0, e * 3.6 + 0.1, 2.3, 3.2, { role: 'plate' }); }
    // between the posts: plaster below the rail and above it; a door in one bay; in some a window, with shutters, a bar down its middle and a light behind
    const bay = (face, k, kind) => {
      const long = face[0] === 'y', e = face[1] === '-' ? -1 : 1, a0 = (long ? -3.6 : -2.4) + 1.2 * k + 0.1, a1 = a0 + 1.0, w = long ? 2.4 : 3.6;
      const put = (mat, za, zb, half, role, aA = a0, aB = a1, in0 = 0) => (long ? s.box(mat, aA, e * (w - in0) - half, za, aB, e * (w - in0) + half, zb, { role }) : s.box(mat, e * (w - in0) - half, aA, za, e * (w - in0) + half, aB, zb, { role }));
      put('timber', 1.8, 1.95, 0.1, 'rail');
      if (kind === 'door') put('board', 0.6, 1.8, 0.04, 'door'); else put('plaster', 0.6, 1.8, 0.07, 'panel');
      if (kind === 'window') { put('plaster', 1.95, 2.2, 0.07, 'panel'); put('plaster', 2.8, 3.0, 0.07, 'panel'); put('timber', 2.2, 2.8, 0.04, 'bar', (a0 + a1) / 2 - 0.04, (a0 + a1) / 2 + 0.04); put('board', 2.2, 2.8, 0.03, 'shutter', a0, a0 + 0.22); put('board', 2.2, 2.8, 0.03, 'shutter', a1 - 0.22, a1); put('board', 2.2, 2.8, 0.015, 'pane', a0 + 0.22, a1 - 0.22, 0.06); }
      else put('plaster', 1.95, 3.0, 0.07, 'panel');
    };
    for (let k = 0; k < 6; k++) { bay('y-', k, k === 2 ? 'door' : k === 0 || k === 4 ? 'window' : 'wall'); bay('y+', k, k === 1 || k === 4 ? 'window' : 'wall'); }
    for (let k = 0; k < 4; k++) { bay('x-', k, k === 1 ? 'window' : 'wall'); bay('x+', k, 'wall'); }
    // the roof; it stops short at the east end, where the chimney stands against the gable
    gable(s, { h: 2.4, a0: -3.6, a1: 3.6, z0: 3.2, stop: 3.68 });
    for (let c = 0; c < 15; c++) for (const [ya, yb] of c % 2 ? [[-0.4, 0], [0, 0.4]] : [[-0.4, 0.4]]) s.box('brick', 3.7, ya, c * 0.5, 4.4, yb, (c + 1) * 0.5, { role: 'chimney' });
    s.box('stone', 3.62, -0.48, 7.5, 4.48, 0.48, 7.68, { role: 'cap' });

    // --- the shed, west of it: boarded, with a roof of its own ---
    {
      const xa = -8.5, xb = -5.6, yc = 0.6, h = 1.4, top = 2.0;
      for (const x of [xa, xb]) for (const e of [-1, 1]) s.box('timber', x - 0.08, yc + e * h - 0.08, G, x + 0.08, yc + e * h + 0.08, top, { role: 'post' });
      const n = 5, w = (xb - xa - 0.16) / n;
      for (let k = 0; k < n; k++) { const a0 = xa + 0.08 + k * w; s.box('board', a0, yc + h - 0.04, G, a0 + w, yc + h + 0.04, top, { role: 'cladding', shade: R() }); if (k !== 2) s.box('board', a0, yc - h - 0.04, G, a0 + w, yc - h + 0.04, top, { role: 'cladding', shade: R() }); else s.box('board', a0, yc - h - 0.04, 1.75, a0 + w, yc - h + 0.04, top, { role: 'cladding', shade: R() }); }
      const m = 5, v = (2 * h - 0.16) / m;
      for (const x of [xa, xb]) for (let k = 0; k < m; k++) s.box('board', x - 0.04, yc - h + 0.08 + k * v, G, x + 0.04, yc - h + 0.08 + (k + 1) * v, top, { role: 'cladding', shade: R() });
      gable(s, { h, a0: xa, a1: xb, z0: top, off: yc, wall: 'board', over: 0.25 });
    }

    // --- the yard: things that are only set down, and go where they are sent ---
    const loose = (mat, x0, y0, z0, x1, y1, z1, role) => s.box(mat, x0, y0, G + z0, x1, y1, G + z1, { role, manual: true });
    for (const [x, y, z] of [[0.3, -4.0, 0], [1.1, -4.0, 0], [0.7, -3.95, 0.7], [0.2, -4.85, 0]]) loose('board', x, y, z, x + 0.7, y + 0.7, z + 0.7, 'crate');
    for (const [x, y] of [[-3.4, -3.5], [-2.7, -3.6], [-3.1, -4.3]]) loose('board', x, y, 0, x + 0.6, y + 0.6, 0.9, 'barrel');
    // hay, stacked against the shed
    for (const [x, y, z] of [[-8.3, -2.4, 0], [-7.1, -2.4, 0], [-8.3, -1.7, 0], [-7.1, -1.7, 0], [-7.7, -2.4, 0.55], [-7.7, -1.7, 0.55], [-7.7, -2.05, 1.1]]) loose('board', x, y, z, x + 1.15, y + 0.65, z + 0.55, 'hay');
    // a well: a kerb of stone, two posts, a beam, and a little roof of boards
    for (const c of [0, 1]) for (const e of [-1, 1]) { s.box('stone', -6.3, -5.0 + e * 0.55 - 0.15, G + c * 0.35, -4.9, -5.0 + e * 0.55 + 0.15, G + (c + 1) * 0.35, { role: 'kerb' }); s.box('stone', -5.6 + e * 0.55 - 0.15, -5.4, G + c * 0.35, -5.6 + e * 0.55 + 0.15, -4.6, G + (c + 1) * 0.35, { role: 'kerb' }); }
    for (const e of [-1, 1]) s.box('timber', -5.6 + e * 0.55 - 0.07, -5.07, G + 0.7, -5.6 + e * 0.55 + 0.07, -4.93, G + 2.3, { role: 'post' });
    s.box('timber', -6.3, -5.07, G + 2.3, -4.9, -4.93, G + 2.44, { role: 'beam' });
    for (const e of [-1, 1]) s.box('board', -6.4, -5.0 + (e < 0 ? -0.6 : 0), G + 2.44, -4.8, -5.0 + (e < 0 ? 0 : 0.6), G + 2.5, { role: 'floor' });
    // the garden: a fence of posts and two rails round it, with a gap for the gate
    {
      const x0 = 2.4, x1 = 7.5, y0 = -7.0, y1 = -3.9, posts = [];
      for (let x = x0; x <= x1 + 0.01; x += 1.7) { posts.push([x, y0]); posts.push([x, y1]); }
      for (let y = y0 + 1.55; y < y1 - 0.5; y += 1.55) { posts.push([x0, y]); posts.push([x1, y]); }
      for (const [x, y] of posts) s.box('timber', x - 0.06, y - 0.06, G, x + 0.06, y + 0.06, G + 1.0, { role: 'pole' });
      for (const z of [0.4, 0.8]) {
        for (let x = x0; x < x1 - 0.1; x += 1.7) { s.box('timber', x + 0.06, y0 - 0.03, G + z, x + 1.64, y0 + 0.03, G + z + 0.08, { role: 'pole' }); if (Math.abs(x - 4.1) > 0.1) s.box('timber', x + 0.06, y1 - 0.03, G + z, x + 1.64, y1 + 0.03, G + z + 0.08, { role: 'pole' }); }
        for (let y = y0; y < y1 - 0.1; y += 1.55) for (const x of [x0, x1]) s.box('timber', x - 0.03, y + 0.06, G + z, x + 0.03, y + 1.49, G + z + 0.08, { role: 'pole' });
      }
    }
  }

  // ============================================================================================================ the windmill
  function windmill(name) {
    const s = site(name), H = 0.5;
    s.foot(-2.3, -2.3, 2.3, 2.3);
    // a base of stone five courses high, with a door in it
    ring(s, { n: 5, L: 0.8, courses: 5, H, openings: [{ wall: 'y-', c0: 0, c1: 4, w: 0.8 }], bands: [4] });
    s.box('board', -0.4, -1.72, 0, 0.4, -1.64, 2.0, { role: 'door' });
    for (let k = 0; k < 5; k++) s.box('board', -2.0, -2.0 + 0.8 * k, 2.5, 2.0, -1.2 + 0.8 * k, 2.6, { role: 'floor' });
    // three storeys of boarded frame, each a little narrower than the one under it
    let z = 2.6;
    for (let j = 0; j < 3; j++) {
      const hw = 1.9 - 0.25 * j, top = z + 2.1;
      for (const ex of [-1, 1]) for (const ey of [-1, 1]) s.box('timber', ex * (hw - 0.1) - 0.1, ey * (hw - 0.1) - 0.1, z, ex * (hw - 0.1) + 0.1, ey * (hw - 0.1) + 0.1, top, { role: 'post' });
      const span = 2 * hw - 0.4, n = Math.round(span / 0.55), w = span / n;
      for (const e of [-1, 1]) for (let k = 0; k < n; k++) {
        const a0 = -hw + 0.2 + k * w, a1 = a0 + w, window = j === 1 && k === Math.floor(n / 2);
        for (const [za, zb] of window && e < 0 ? [[z, z + 0.8], [z + 1.5, top]] : [[z, top]]) s.box('board', a0, e * (hw - 0.1) - 0.04, za, a1, e * (hw - 0.1) + 0.04, zb, { role: 'cladding', shade: R() });
        for (const [za, zb] of window ? [[z, z + 0.8], [z + 1.5, top]] : [[z, top]]) s.box('board', e * (hw - 0.1) - 0.04, a0, za, e * (hw - 0.1) + 0.04, a1, zb, { role: 'cladding', shade: R() });
      }
      for (let k = 0; k < 4; k++) s.box('board', -hw, -hw + (hw / 2) * k, top, hw, -hw + (hw / 2) * (k + 1), top + 0.1, { role: 'floor' });
      z = top + 0.1;
    }
    // the cap: a roof with its ridge running back from the sails
    gable(s, { h: 1.3, a0: -1.3, a1: 1.3, z0: z, along: 'y', wall: 'board', over: 0.3 });
    // the sails: a shaft out of the front gable, a hub, four arms and the cloth on each
    const zc = z + 0.65, y0 = -2.75, y1 = -2.63;
    s.box('timber', -0.15, -2.55, zc - 0.15, 0.15, -1.4, zc + 0.15, { role: 'shaft' });
    s.box('timber', -0.28, -2.82, zc - 0.28, 0.28, -2.55, zc + 0.28, { role: 'hub' });
    for (let k = 0; k < 5; k++) {
      s.box('timber', -0.08, y0, zc + 0.28 + k, 0.08, y1, zc + 1.28 + k, { role: 'spar' }); s.box('timber', -0.08, y0, zc - 1.28 - k, 0.08, y1, zc - 0.28 - k, { role: 'spar' });
      s.box('timber', 0.28 + k, y0, zc - 0.08, 1.28 + k, y1, zc + 0.08, { role: 'spar' }); s.box('timber', -1.28 - k, y0, zc - 0.08, -0.28 - k, y1, zc + 0.08, { role: 'spar' });
    }
    for (let k = 0; k < 3; k++) {
      s.box('board', 0.08, -2.73, zc + 1.0 + 1.4 * k, 1.15, -2.65, zc + 2.4 + 1.4 * k, { role: 'sail' }); s.box('board', -1.15, -2.73, zc - 2.4 - 1.4 * k, -0.08, -2.65, zc - 1.0 - 1.4 * k, { role: 'sail' });
      s.box('board', 1.0 + 1.4 * k, -2.73, zc - 1.15, 2.4 + 1.4 * k, -2.65, zc - 0.08, { role: 'sail' }); s.box('board', -2.4 - 1.4 * k, -2.73, zc + 0.08, -1.0 - 1.4 * k, -2.65, zc + 1.15, { role: 'sail' });
    }
    // sacks of flour by the door
    for (const [x, y, z] of [[1.0, -3.3, 0], [1.75, -3.25, 0], [1.35, -3.3, 0.42], [-2.2, -3.1, 0]]) s.box('board', x, y, G + z, x + 0.7, y + 0.5, G + z + 0.42, { role: 'sack', manual: true });
  }

  windmill('mill');

  // ============================================================================================================ the abbey, what is left of it
  {
    const s = site('abbey');
    s.foot(-9.6, -4.75, 9.95, 4.75, 'paving');
    // The nave: two rows of five columns (a foot, six drums, a head), each row carrying an arcade: from each head the stones step out to either side
    // until they meet over the bay. The far row stands whole, with what is left of the wall above it; the near row is broken down toward the east.
    const XS = [-6.4, -3.2, 0, 3.2, 6.4];
    const arcade = (y, drums) => {
      XS.forEach((x, i) => {
        s.box('stone', x - 0.5, y - 0.5, 0, x + 0.5, y + 0.5, 0.3, { role: 'foot' });
        for (let k = 0; k < drums[i]; k++) s.box('stone', x - 0.35, y - 0.35, 0.3 + 0.8 * k, x + 0.35, y + 0.35, 1.1 + 0.8 * k, { role: 'drum' });
        if (drums[i] < 6) return;
        s.box('stone', x - 0.5, y - 0.5, 5.1, x + 0.5, y + 0.5, 5.4, { role: 'foot' });
        s.box('stone', x - 0.7, y - 0.3, 5.4, x + 0.7, y + 0.3, 5.9, { role: 'ashlar' });
        for (const e of [-1, 1]) { s.box('stone', e < 0 ? x - 1.1 : x, y - 0.3, 5.9, e < 0 ? x : x + 1.1, y + 0.3, 6.4, { role: 'ashlar' }); s.box('stone', e < 0 ? x - 1.1 : x, y - 0.3, 6.4, e < 0 ? x : x + 1.1, y + 0.3, 6.9, { role: 'band' }); }
        // the stone that closes the bay, where the next column stands to share it; and at the east end, the last reach to the wall
        if (i < 4 && drums[i + 1] === 6) s.box('stone', x + 1.1, y - 0.3, 6.4, x + 2.1, y + 0.3, 6.9, { role: 'quoin' });
        if (i === 4) s.box('stone', x + 1.1, y - 0.3, 6.4, 8.6, y + 0.3, 6.9, { role: 'band' });
      });
    };
    arcade(2.6, [6, 6, 6, 6, 6]);
    arcade(-2.6, [6, 6, 6, 4, 2]);
    wall(s, { along: 'x', at: 2.6, from: -7.5, to: 8.6, thick: 0.6, courses: 4, z0: 6.9, open: [-4.8, -1.6, 1.6, 4.8].map((x) => ({ a: x - 0.45, b: x + 0.45, c0: 0, c1: 3 })), reach: (c) => (c < 2 ? [-7.5, 8.6] : c === 2 ? [-5.2, 8.6] : [-0.9, 8.6]) });
    // the east wall: eleven metres to its broken gable, with the great window in it (pointed, two bars of stone up it and one across) and a lancet either side
    wall(s, {
      along: 'y', at: 8.95, from: -4.4, to: 4.4, thick: 0.7, courses: 22,
      open: [{ a: -1.65, b: 1.65, c0: 4, c1: 15 }, { a: -1.1, b: 1.1, c0: 15, c1: 16 }, { a: -0.55, b: 0.55, c0: 16, c1: 17 }, { a: 2.72, b: 3.28, c0: 5, c1: 12 }, { a: -3.28, b: -2.72, c0: 5, c1: 12 }],
      reach: (c) => { const half = c < 16 ? 4.4 : 4.4 - 0.62 * (c - 15); return c < 19 ? [-half, half] : [-half, half * 0.25]; },
    });
    for (const e of [-1, 1]) for (let k = 0; k < 5; k++) s.box('stone', 8.78, e * 0.55 - 0.12, 2.0 + k, 9.12, e * 0.55 + 0.12, 3.0 + k, { role: 'drum' });
    for (const [ya, yb] of [[-1.65, -0.55], [-0.55, 0.55], [0.55, 1.65]]) s.box('stone', 8.78, ya, 7.0, 9.12, yb, 7.5, { role: 'quoin' });
    // buttresses against it outside, and an altar before it inside
    for (const e of [-1, 1]) wall(s, { along: 'x', at: e * 3.6, from: 9.3, to: 9.9, thick: 0.7, courses: 14, L: 2, reach: (c) => (c < 10 ? [9.3, 9.9] : [9.3, 9.62]), cope: 'band' });
    for (const e of [-1, 1]) s.box('stone', 7.0, e * 0.6 - 0.2, 0, 7.5, e * 0.6 + 0.2, 0.9, { role: 'ashlar' });
    s.box('stone', 6.8, -1.0, 0.9, 7.7, 1.0, 1.1, { role: 'quoin' });
    // the west front: only the foot of it, and the doorway
    wall(s, { along: 'y', at: -8.95, from: -4.4, to: 4.4, thick: 0.7, courses: 7, open: [{ a: -0.9, b: 0.9, c0: 0, c1: 6 }], reach: (c) => (c < 3 ? [-4.4, 4.4] : [-4.4, 3.6 - (c - 3) * 1.25]) });
    // and what has already fallen lies about
    for (const [x, y, w] of [[2.4, -3.4, 0.7], [3.9, -1.3, 0.7], [5.3, -3.6, 0.7], [1.0, -0.6, 1.1], [5.6, -0.9, 0.7], [-2.2, -0.4, 2], [4.4, -4.3, 0.7], [7.0, -3.0, 1.1]]) s.box('stone', x, y, 0, x + (w > 1.5 ? 1.4 : 0.7), y + (w > 1.5 ? 0.6 : 0.7), w > 1.5 ? 0.5 : w > 1 ? 0.5 : 0.8, { role: w > 1.5 ? 'ashlar' : 'drum', manual: true });
  }

  // ============================================================================================================ expanded town districts (12 new sites)
  const subSite = (s, ox = 0, oy = 0) => ({
    O: [s.O[0] + ox, s.O[1] + oy, s.O[2]],
    box: (mat, x0, y0, z0, x1, y1, z1, o = {}) => s.box(mat, x0 + ox, y0 + oy, z0, x1 + ox, y1 + oy, z1, o),
    at: (x, y, z) => s.at(x + ox, y + oy, z),
    foot: (x0, y0, x1, y1, role = 'footing') => s.foot(x0 + ox, y0 + oy, x1 + ox, y1 + oy, role),
  });

  const timberHouse = (s, { hw = 3.6, hd = 2.4, storeys = 1, chimney = true, wallMat = 'plaster', reverse = false, frontGable = false, balcony = false, shop = false } = {}) => {
    const nx = Math.max(2, Math.round((hw * 2) / 1.2));
    const ny = Math.max(2, Math.round((hd * 2) / 1.2));
    const bx = (hw * 2) / nx;
    const by = (hd * 2) / ny;
    const inn = b.group === 'tavern', doorIdx = Math.floor(nx / 2);
    const threshold = .12;
    s.foot(-hw - 0.3, -hd - 0.3, hw + 0.3, hd + 0.3);

    // Bonded stone plinth
    for (const e of [-1, 1]) {
      // Keep both doorposts on full-height stone, lowering only the step in between.
      const entrance = inn && e === -1;
      const edge = k => -hw + k * bx + (entrance && k === doorIdx ? .09 : entrance && k === doorIdx+1 ? -.09 : 0);
      for (let k = 0; k < nx; k++) {
        s.box('stone', edge(k), e * hd - 0.14, 0, edge(k+1), e * hd + 0.14, entrance && k === doorIdx ? threshold : .6, { role: 'base' });
      }
      for (let k = 0; k < ny; k++) s.box('stone', e * hw - 0.14, -hd + k * by, 0, e * hw + 0.14, -hd + (k + 1) * by, 0.6, { role: 'base' });
    }

    const buildFloor = (zA, hasDoor) => {
      const zMid = zA + 1.2, zTop = zA + 2.4;
      for (const e of [-1, 1]) {
        for (let k = 0; k <= nx; k++) s.box('timber', -hw + k * bx - 0.09, e * hd - 0.09, zA, -hw + k * bx + 0.09, e * hd + 0.09, zTop, { role: 'post' });
        for (let k = 1; k < ny; k++) s.box('timber', e * hw - 0.09, -hd + k * by - 0.09, zA, e * hw + 0.09, -hd + k * by + 0.09, zTop, { role: 'post' });
        s.box('timber', -hw - 0.1, e * hd - 0.1, zTop, hw + 0.1, e * hd + 0.1, zTop + 0.2, { role: 'plate' });
        s.box('timber', e * hw - 0.1, -hd + 0.1, zTop, e * hw + 0.1, hd - 0.1, zTop + 0.2, { role: 'plate' });
      }
      const bay = (face, k, span, base, kind) => {
        const long = face[0] === 'y', e = face[1] === '-' ? -1 : 1;
        const a0 = base + k * span + 0.09, a1 = base + (k + 1) * span - 0.09, w = long ? hd : hw;
        const put = (mat, za, zb, half, role, xA = a0, xB = a1, in0 = 0) => (
          long
            ? s.box(mat, xA, e * (w - in0) - half, za, xB, e * (w - in0) + half, zb, { role })
            : s.box(mat, e * (w - in0) - half, xA, za, e * (w - in0) + half, xB, zb, { role })
        );
        if (b.group === 'courtHouse' && storeys === 2 && face === 'y-' && (k === 2 || k === 3)) {
          put('board', zA, zTop-0.4, 0.05, 'door');
          put('board', zTop-0.4, zTop, 0.035, 'pane');
          return;
        }
        if (shop && hasDoor && face === 'y+') {
          if (kind === 'door') put('board', zA, zTop, 0.05, 'door');
          else {
            put('timber', zA, zA+0.38, 0.09, 'rail');
            put('board', zA+0.38, zTop-0.35, 0.025, 'pane', a0, a1, 0.05);
            put('timber', zTop-0.35, zTop, 0.09, 'rail');
          }
          return;
        }
        if (inn && kind === 'door') {
          put('timber', 2.16, 2.30, .09, 'rail');
          marketDetails.set(put('board', threshold, 2.16, .04, 'door'), 'oakDoor');
          marketDetails.set(put(wallMat, 2.30, zTop, .07, 'panel'), 'porch');
          return;
        }
        put('timber', zMid, zMid + 0.14, 0.09, 'rail');
        if (kind === 'door') put('board', zA, zMid, 0.04, 'door');
        else put(wallMat, zA, zMid, 0.07, wallMat === 'plaster' ? 'panel' : 'cladding');
        if (kind === 'window') {
          const sill = put(wallMat, zMid + 0.14, zMid + 0.4, 0.07, wallMat === 'plaster' ? 'panel' : 'cladding');
          if (inn && long) marketDetails.set(sill, e < 0 ? 'frontFlowers' : 'laneFlowers');
          if (b.group==='arcadeRow' && face==='y+') courtDetails.set(sill,'flowerWindow');
          if (b.group==='arcadeRow' && !long && k===1) courtDetails.set(sill,e<0?'westWindow':'eastWindow');
          put(wallMat, zMid + 1.0, zTop, 0.07, wallMat === 'plaster' ? 'panel' : 'cladding');
          put('timber', zMid + 0.4, zMid + 1.0, 0.04, 'bar', (a0 + a1) / 2 - 0.04, (a0 + a1) / 2 + 0.04);
          put('board', zMid + 0.4, zMid + 1.0, 0.03, 'shutter', a0, a0 + 0.2);
          put('board', zMid + 0.4, zMid + 1.0, 0.03, 'shutter', a1 - 0.2, a1);
          put('board', zMid + 0.4, zMid + 1.0, 0.015, 'pane', a0 + 0.2, a1 - 0.2, 0.05);
        } else {
          put(wallMat, zMid + 0.14, zTop, 0.07, wallMat === 'plaster' ? 'panel' : 'cladding');
        }
      };
      for (let k = 0; k < nx; k++) {
        bay(reverse ? 'y+' : 'y-', k, bx, -hw, (hasDoor || balcony) && k === doorIdx ? 'door' : k === 0 || k === nx - 1 ? 'window' : 'wall');
        bay(reverse ? 'y-' : 'y+', k, bx, -hw, k === 1 || k === nx - 2 ? 'window' : 'wall');
      }
      for (let k = 0; k < ny; k++) {
        bay('x-', k, by, -hd, k === 1 ? 'window' : 'wall');
        bay('x+', k, by, -hd, !chimney && k === 1 ? 'window' : 'wall');
      }
    };

    buildFloor(0.6, true);
    let roofZ = 3.2;
    for (let level=1; level<storeys; level++) {
      for (let k = 0; k <= ny; k++) s.box('timber', -hw + 0.1, -hd + k * by - 0.08, roofZ-.2, hw - 0.1, -hd + k * by + 0.08, roofZ, { role: 'joist' });
      for (let k = 0; k < ny; k++) s.box('board', -hw + 0.1, -hd + k * by, roofZ, hw - 0.1, -hd + (k + 1) * by, roofZ+.08, { role: 'floor' });
      buildFloor(roofZ+.08, false);
      roofZ += 2.68;
    }

    // Local depth runs out from the street facade on both sides of the lane.
    const front = (mat, x0, d0, z0, x1, d1, z1, role) =>
      s.box(mat, x0, reverse ? hd+d0 : -hd-d1, z0, x1, reverse ? hd+d1 : -hd-d0, z1, { role });
    if (frontGable) {
      gable(s, { h: hw, a0: -hd, a1: hd, along: 'y', z0: roofZ, wall: wallMat, over: 0.48 });
      front('timber', -hw, 0.1, roofZ, hw, 0.23, roofZ+0.16, 'rail');
      for (const x of [-1.2, 0, 1.2]) {
        front('timber', x-0.08, 0.1, roofZ+0.16, x+0.08, 0.21, roofZ+hw-Math.abs(x), 'post');
      }
    } else {
      gable(s, { h: hd, a0: -hw, a1: hw, z0: roofZ, wall: wallMat, stop: chimney ? hw + 0.08 : null });
    }
    if (balcony) {
      for (const x of [-1.2, 0, 1.2]) front('timber', x-0.09, 0.1, 3, x+0.09, 1.18, 3.2, 'joist');
      front('board', -1.4, 0.1, 3.2, 1.4, 1.25, 3.3, 'floor');
      for (const x of [-1.3,-0.65,0,0.65,1.3]) front('timber', x-0.055, 1.1, 3.3, x+0.055, 1.22, 4.13, 'post');
      front('timber', -1.4, 1.08, 4.13, 1.4, 1.24, 4.27, 'rail');
      for (const x of [-1.3,1.3]) front('timber', x-0.06, 0.1, 4.13, x+0.06, 1.08, 4.27, 'rail');
    }
    if (chimney) {
      const topC = storeys >= 2 ? 20 : 15;
      for (let c = 0; c < topC; c++) {
        for (const [ya, yb] of c % 2 ? [[-0.4, 0], [0, 0.4]] : [[-0.4, 0.4]]) {
          s.box('brick', hw + 0.1, ya, c * 0.5, hw + 0.8, yb, (c + 1) * 0.5, { role: 'chimney' });
        }
      }
      const lid = s.box('stone', hw + 0.02, -0.48, topC * 0.5, hw + 0.88, 0.48, topC * 0.5 + 0.18, { role: 'cap' });
      if (b.group === 'tavern') marketDetails.set(lid, 'flue');
    }
  };

  const stall = (s, cx, cy, shade, stock) => {
    const ss = subSite(s, cx, cy);
    for (const ex of [-1, 1]) for (const ey of [-1, 1]) ss.box('timber', ex * 1.4 - 0.07, ey * 0.8 - 0.07, 0, ex * 1.4 + 0.07, ey * 0.8 + 0.07, 2.2, { role: 'post' });
    const counter = ss.box('board', -1.33, -0.82, 0.85, 1.33, -0.25, 0.94, { role: 'floor' });
    marketDetails.set(counter, stock);
    ss.box('board', -1.30, -0.85, 0, -0.60, -0.25, 0.85, { role: 'crate', manual: true });
    ss.box('board', 0.60, -0.85, 0, 1.30, -0.25, 0.85, { role: 'barrel', manual: true });
    ss.box('board', -1.6, -1.0, 2.2, 1.6, 1.0, 2.32, { role: shade > 0.5 ? 'banner' : 'sail', shade });
  };

  const lantern = (s,x,y,z=G) => {
    const post = subSite(s,x,y);
    for (const [mat,role,r,h] of [
      ['stone','base',0.28,0.36],['timber','post',0.095,2.14],
      ['timber','bronze',0.28,0.1],['board','streetLight',0.21,0.58],
      ['timber','iron',0.31,0.09],['timber','iron',0.22,0.12],['timber','bronze',0.08,0.14],
    ]) {
      post.box(mat,-r,-r,z,r,r,z+h,{role});
      z+=h;
    }
  };
  {
    const s = site('marketLane');
    for (const e of [-1,1]) {
      lantern(s, e*2.6, -1.6);
      const booth = subSite(s,e*1.47,3.25);
      const cloth = e<0 ? 'madder' : 'turquoise';
      for (const x of [-1.17,1.17]) for (const y of [-0.8,0.8])
        booth.box('timber',x-0.06,y-0.06,G,x+0.06,y+0.06,2.3,{role:'post'});
      booth.box('board',-1.4,-1.12,2.3,1.4,1.02,2.39,{role:cloth});
      const valance = booth.box('board',-1.4,-1.12,2.03,1.4,-1.03,2.3,{role:cloth});
      marketDetails.set(valance, cloth);
      const front = booth.box('board',-1.1,-0.9,G,1.1,-0.3,0.78,{role:'packing'});
      marketDetails.set(front, e < 0 ? 'fruitFlag' : 'wheatFlag');
      booth.box('timber',-1.26,-1,0.78,1.26,-0.25,0.87,{role:'plate'});
      const stock = e < 0 ? ['apples','pears','oranges'] : ['loaves','pretzels','rolls'];
      stock.forEach((kind,i) => {
        const x = (i-1)*0.74;
        const tray = booth.box('board',x-0.32,-0.86,0.87,x+0.32,-0.32,1.08,{role:'packing'});
        marketDetails.set(tray, kind);
      });
    }
    // Parked freight wagon, with the shafts facing the inn and the lane left clear.
    const cart = subSite(s,0.45,-3.42);
    for (const x of [-0.91,0.91]) {
      cart.box('timber',x-0.09,-0.83,G+0.46,x+0.09,0.83,G+0.64,{role:'axle'});
      for (const e of [-1,1]) {
        cart.box('timber',x-0.55,e*0.91-0.08,G,x+0.55,e*0.91+0.08,G+1.1,{role:'wheel'});
      }
    }
    cart.box('board',-1.46,-0.8,G+0.64,1.46,0.8,G+0.78,{role:'floor'});
    for (const e of [-1,1]) {
      cart.box('timber',-3.35,e*0.47-0.065,G+0.65,-1.46,e*0.47+0.065,G+0.77,{role:'shaft'});
      for (let j=0;j<3;j++)
        cart.box('board',-1.46,e*0.74-0.05,G+0.78+j*0.17,1.46,e*0.74+0.05,G+0.95+j*0.17,{role:'board'});
      cart.box('board',e*1.4-0.05,-0.69,G+0.78,e*1.4+0.05,0.69,G+1.29,{role:'packing'});
    }
    for (const [x,y,z,kind] of [[-0.85,0,0.78,'orchardBox'],[0,0,0.78,'grainBox'],[0.86,0,0.78,'orchardBox'],[0.35,0,1.54,'grainBox']]) {
      const cargo = cart.box('board',x-0.39,y-0.42,G+z,x+0.39,y+0.42,G+z+0.76,{role:'packing'});
      marketDetails.set(cargo,kind);
    }
  }

  // 5. Tavern (two-storey inn)
  {
    const s = site('tavern');
    lantern(s, -4.8,-3.8);
    lantern(s, 5.4,-3.6);
    timberHouse(s, { hw: 3.6, hd: 2.4, storeys: 2, chimney: true });
    // East wall, facing the approach from the first town stop. Both parts can break away.
    const bracket = s.box('timber',3.69,1.11,4.12,5.65,1.29,4.3,{role:'signArm'});
    const sign = s.box('board',4.09,1.12,2.85,5.45,1.28,4.12,{role:'innSign'});
    marketDetails.set(bracket, 'bracket');
    marketDetails.set(sign, 'tankard');
    // Keep the five loose bodies clear of each other and the 2.7 m footing.
    for (const [x, y,kind] of [[-2.94,-3.48,'cask'],[-2.19,-3.63,'tapCask'],[3.04,-3.47,'cask']]) {
      const barrel = s.box('board', x, y, G, x + 0.65, y + 0.65, G + 0.9, { role: 'barrel', manual: true });
      marketDetails.set(barrel,kind);
    }
    for (const [x,y] of [[1.42,-3.52],[2.21,-3.65]]) {
      const crate = s.box('board', x, y, G, x + 0.7, y + 0.7, G + 0.7, { role: 'crate', manual: true });
      marketDetails.set(crate,'innBox');
    }
  }

  // 6. Market Square (paved plaza + 3 stalls + central stone monument)
  {
    const s = site('market');
    lantern(s,-6.9,3.85,0);
    lantern(s,6.9,-3.85,0);
    s.foot(-7.5, -4.5, 7.5, 4.5, 'paving');
    stall(s, -4.4, 2.1, 0.7, 'orchard');
    stall(s, 4.4, 2.1, 0.2, 'bakery');
    stall(s, 4.4, -2.1, 0.8, 'pottery');
    // Central stone obelisk monument
    ring(s, { n: 3, L: 0.9, courses: 3, H: 0.45, role: 'base' });
    for (let c = 0; c < 6; c++) s.box('stone', -0.45 + c * 0.03, -0.45 + c * 0.03, 1.35 + c * 0.55, 0.45 - c * 0.03, 0.45 - c * 0.03, 1.9 + c * 0.55, { role: c === 5 ? 'cap' : 'ashlar' });
    for (const [x, y, r] of [[-4.8, -2.5, 'crate'], [-3.9, -2.6, 'crate'], [-4.3, -1.7, 'barrel'], [-3.3, -2.1, 'sack']]) {
      s.box('board', x, y, 0, x + 0.7, y + 0.65, r === 'sack' ? 0.45 : 0.75, { role: r, manual: true });
    }
  }

  // 7. Smithy (stone forge + open porch + tall brick chimney)
  {
    const s = site('smithy');
    s.foot(-3.6, -2.8, 3.6, 2.8);
    wall(s, { along: 'x', at: 2.2, from: -3.2, to: 3.2, thick: 0.45, courses: 6, z0: 0, H: 0.45, role: 'stone', cope: 'band' });
    wall(s, { along: 'y', at: -3.0, from: -2.2, to: 2.0, thick: 0.45, courses: 6, z0: 0, H: 0.45, role: 'stone', cope: 'band' });
    wall(s, { along: 'y', at: 3.0, from: -2.2, to: 2.0, thick: 0.45, courses: 6, z0: 0, H: 0.45, role: 'stone', cope: 'band' });
    for (const x of [-3.0, -1.0, 1.0, 3.0]) s.box('timber', x - 0.1, -2.3, 0, x + 0.1, -2.1, 2.7, { role: 'post' });
    s.box('timber', -3.1, -2.3, 2.7, 3.1, -2.1, 2.9, { role: 'plate' });
    gable(s, { h: 2.2, a0: -3.0, a1: 3.0, z0: 2.7, wall: 'board', stop: 3.1 });
    for (let c = 0; c < 15; c++) s.box('brick', 3.15, -0.5, c * 0.5, 4.05, 0.5, (c + 1) * 0.5, { role: 'chimney' });
    s.box('stone', 3.05, -0.58, 7.5, 4.15, 0.58, 7.7, { role: 'cap' });
    for (const [x, y] of [[-2.4, -3.3], [-1.6, -3.3]]) s.box('board', x, y, G, x + 0.7, y + 0.7, G + 0.75, { role: 'crate', manual: true });
  }

  // 8. Town Hall + 15m Bell Tower
  {
    const s = site('hall');
    timberHouse(subSite(s, -2.0, 0), { hw: 4.8, hd: 2.4, storeys: 1, chimney: false });
    const tw = subSite(s, 4.8, 0);
    tw.foot(-2.6, -2.6, 2.6, 2.6);
    ring(tw, { n: 4, L: 1.1, courses: 20, H: 0.55, openings: [{ wall: 'x-', c0: 0, c1: 5, w: 1.0 }], bands: [6, 13, 19] });
    for (const ex of [-1, 1]) for (const ey of [-1, 1]) {
      for (let c = 0; c < 4; c++) tw.box('stone', ex * 1.65 - 0.35, ey * 1.65 - 0.35, 11.0 + c * 0.55, ex * 1.65 + 0.35, ey * 1.65 + 0.35, 11.55 + c * 0.55, { role: 'quoin' });
    }
    gable(tw, { h: 1.9, a0: -2.0, a1: 2.0, z0: 13.2, wall: 'board' });
    for (let k = 0; k < 4; k++) tw.box('timber', -0.07, -0.07, 15.6 + k * 0.8, 0.07, 0.07, 16.4 + k * 0.8, { role: 'pole' });
    tw.box('board', 0.07, -0.03, 17.5, 1.9, 0.03, 18.7, { role: 'banner' });
  }

  // 9. Granary (stone base + tall timber barn + hay & flour)
  {
    const s = site('granary');
    s.foot(-4.0, -2.8, 4.0, 2.8);
    ring(s, { n: 5, L: 1.1, courses: 3, H: 0.45, openings: [{ wall: 'y-', c0: 0, c1: 3, w: 1.2 }] });
    for (const ex of [-1, 1]) for (const ey of [-1, 1]) s.box('timber', ex * 2.5 - 0.1, ey * 2.5 - 0.1, 1.35, ex * 2.5 + 0.1, ey * 2.5 + 0.1, 4.2, { role: 'post' });
    for (const e of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const a0 = -2.4 + k * 1.2, a1 = a0 + 1.2;
        s.box('board', a0, e * 2.46, 1.35, a1, e * 2.54, 4.2, { role: 'cladding', shade: R() });
        s.box('board', e * 2.46, a0, 1.35, e * 2.54, a1, 4.2, { role: 'cladding', shade: R() });
      }
    }
    gable(s, { h: 2.5, a0: -2.5, a1: 2.5, z0: 4.2, wall: 'board' });
    for (const [x, y, z] of [[-4.8, -1.6, 0], [-3.6, -1.6, 0], [-4.2, -1.6, 0.55]]) s.box('board', x, y, G + z, x + 1.15, y + 0.7, G + z + 0.55, { role: 'hay', manual: true });
    for (const [x, y] of [[3.2, -2.5], [3.9, -2.4]]) s.box('board', x, y, G, x + 0.7, y + 0.5, G + 0.42, { role: 'sack', manual: true });
  }

  // 10. East House
  {
    const s = site('houseE1');
    timberHouse(s, { hw: 3.6, hd: 2.4, storeys: 1, chimney: true });
    s.box('board', -2.8, -3.2, G, -2.15, -2.55, G + 0.9, { role: 'barrel', manual: true });
  }

  // 11. East Watchtower & Town Gate Wall
  {
    const s = site('watchE');
    const tw = subSite(s, -2.6, 0);
    tw.foot(-2.8, -2.8, 2.8, 2.8);
    ring(tw, { n: 5, L: 1.0, courses: 16, H: 0.55, openings: [{ wall: 'y-', c0: 0, c1: 4, w: 1.0 }], bands: [5, 11, 15] });
    for (const z of [4.4, 8.8]) for (let k = 0; k < 4; k++) tw.box('board', -2.0, -2.0 + k, z, 2.0, -1.0 + k, z + 0.08, { role: 'floor' });
    ring(tw, { n: 6, L: 0.95, courses: 2, z0: 8.8, H: 0.5, role: 'band' });
    for (const e of [-1, 1]) for (const t of [-2.4, -0.8, 0.8, 2.4]) tw.box('stone', t - 0.4, e * 2.6 - 0.2, 9.8, t + 0.4, e * 2.6 + 0.2, 10.45, { role: 'quoin' });
    wall(s, { along: 'x', at: 0, from: 0.2, to: 6.2, thick: 0.65, courses: 8, z0: G, H: 0.5, open: [{ a: 2.2, b: 4.2, c0: 0, c1: 6 }], role: 'stone', cope: 'band' });
  }

  // 12. South Riverside House
  {
    const s = site('houseS1');
    timberHouse(s, { hw: 3.6, hd: 2.4, storeys: 1, chimney: true });
    s.box('board', 2.4, -3.2, G, 3.1, -2.5, G + 0.7, { role: 'crate', manual: true });
  }

  // 13. South Manor (2-storey manor + stone courtyard wall)
  {
    const s = site('manor');
    timberHouse(s, { hw: 4.8, hd: 2.4, storeys: 2, chimney: true });
    for (const e of [-1, 1]) {
      wall(s, { along: 'y', at: e * 5.6, from: -6.2, to: -2.4, thick: 0.48, courses: 3, z0: G, H: 0.45, role: 'stone', cope: 'band' });
      wall(s, { along: 'x', at: -6.2, from: e < 0 ? -5.4 : 1.8, to: e < 0 ? -1.8 : 5.4, thick: 0.48, courses: 3, z0: G, H: 0.45, role: 'stone', cope: 'band' });
      for (let c = 0; c < 4; c++) s.box('stone', e * 1.4 - 0.4, -6.5, G + c * 0.45, e * 1.4 + 0.4, -5.9, G + (c + 1) * 0.45, { role: c === 3 ? 'band' : 'quoin' });
    }
  }

  // 14. Outer East Citadel (gatehouse tower + guard hall + perimeter battlements)
  {
    const s = site('citadel');
    const tw = subSite(s, -3.2, 0);
    tw.foot(-2.8, -2.8, 2.8, 2.8);
    ring(tw, { n: 5, L: 1.05, courses: 18, H: 0.55, openings: [{ wall: 'x-', c0: 0, c1: 5, w: 1.1 }], bands: [6, 12, 17] });
    for (const z of [4.95, 9.9]) for (let k = 0; k < 4; k++) tw.box('board', -2.1, -2.1 + k * 1.05, z, 2.1, -1.05 + k * 1.05, z + 0.08, { role: 'floor' });
    ring(tw, { n: 6, L: 1.0, courses: 2, z0: 9.9, H: 0.5, role: 'band' });
    for (const e of [-1, 1]) for (const t of [-2.4, -0.8, 0.8, 2.4]) tw.box('stone', t - 0.4, e * 2.6 - 0.2, 10.9, t + 0.4, e * 2.6 + 0.2, 11.55, { role: 'quoin' });
    for (let k = 0; k < 4; k++) tw.box('timber', 1.6, 1.6, 10.0 + k * 0.85, 1.74, 1.74, 10.85 + k * 0.85, { role: 'pole' });
    tw.box('board', -0.4, 1.64, 12.2, 1.6, 1.7, 13.4, { role: 'banner' });
    timberHouse(subSite(s, 3.6, 0), { hw: 3.6, hd: 2.4, storeys: 1, chimney: false, wallMat: 'board' });
    wall(s, { along: 'x', at: -5.4, from: -5.6, to: 6.4, thick: 0.5, courses: 4, z0: G, H: 0.45, open: [{ a: -1.2, b: 1.2, c0: 0, c1: 4 }], role: 'stone', cope: 'band' });
  }

  // 15. Outer West Highland Outpost
  {
    const s = site('outpostW');
    const tw = subSite(s, -2.4, 0);
    tw.foot(-2.5, -2.5, 2.5, 2.5);
    ring(tw, { n: 4, L: 1.1, courses: 15, H: 0.55, openings: [{ wall: 'x+', c0: 0, c1: 4, w: 1.0 }], bands: [5, 10, 14] });
    for (let k = 0; k < 4; k++) tw.box('board', -1.8, -1.8 + k * 0.9, 8.25, 1.8, -0.9 + k * 0.9, 8.33, { role: 'floor' });
    ring(tw, { n: 5, L: 1.0, courses: 2, z0: 8.25, H: 0.45, role: 'band' });
    timberHouse(subSite(s, 2.8, 0), { hw: 2.4, hd: 2.4, storeys: 1, chimney: true, wallMat: 'board' });
  }

  // 16. Outer North Valley Village
  {
    const s = site('villageN');
    timberHouse(subSite(s, -2.8, 0), { hw: 3.6, hd: 2.4, storeys: 1, chimney: true });
    const barn = subSite(s, 4.2, 0.4);
    barn.foot(-2.4, -2.0, 2.4, 2.0);
    ring(barn, { n: 4, L: 1.0, courses: 5, H: 0.48, openings: [{ wall: 'y-', c0: 0, c1: 4, w: 1.0 }] });
    gable(barn, { h: 2.0, a0: -2.0, a1: 2.0, z0: 2.4, wall: 'board' });
    for (const [x, y] of [[0.6, -3.4], [1.4, -3.5]]) s.box('board', x, y, G, x + 0.9, y + 0.65, G + 0.55, { role: 'hay', manual: true });
  }

  // ============================================================================================================ river bridges (west & east stone-and-timber bridges)
  const riverBridge = (name, wx, wz) => {
    b.group = name;
    const bankY = Math.max(gnd(wx, wz - 4.8), gnd(wx, wz + 4.8), 0.55);
    const deckZ = bankY + 0.58;
    const put = (mat, x0, y0, z0, x1, y1, z1, o = {}) => b.span(mat, [wx + x0, -wz + y0, z0], [wx + x1, -wz + y1, z1], o);

    // Fixed footings for north/south banks and central riverbed pier
    for (const e of [-1, 1]) {
      put('ground', -2.0, e > 0 ? 2.7 : -4.4, bankY - 3.0, 2.0, e > 0 ? 4.4 : -2.7, bankY - 0.15, { fixed: true, role: 'ground' });
    }
    put('ground', -1.9, -0.65, -2.8, 1.9, 0.65, -0.75, { fixed: true, role: 'ground' });

    // Central stone pier rising from riverbed to stringer soffit
    const pierBottom = -0.75;
    const pierTop = deckZ - 0.22;
    const pierN = Math.max(2, Math.round((pierTop - pierBottom) / 0.45));
    const pierH = (pierTop - pierBottom) / pierN;
    for (let c = 0; c < pierN; c++) {
      const za = pierBottom + c * pierH;
      const zb = za + pierH;
      const xs = c % 2 === 0 ? [-1.75, -0.58, 0.58, 1.75] : [-1.75, -0.9, 0.25, 1.75];
      const role = c === pierN - 1 ? 'band' : 'stone';
      for (let i = 0; i < xs.length - 1; i++) put('stone', xs[i], -0.55, za, xs[i + 1], 0.55, zb, { role });
    }

    // Bank stone abutments and approach steps
    const abutBottom = bankY - 0.15;
    const abutH = (pierTop - abutBottom) / 2;
    for (const e of [-1, 1]) {
      const ya = e > 0 ? 2.8 : -4.2;
      const yb = e > 0 ? 4.2 : -2.8;
      for (let c = 0; c < 2; c++) {
        const za = abutBottom + c * abutH;
        const zb = za + abutH;
        const xs = c % 2 === 0 ? [-1.8, -0.6, 0.6, 1.8] : [-1.8, -0.9, 0.3, 1.8];
        const role = c === 1 ? 'band' : 'stone';
        for (let i = 0; i < xs.length - 1; i++) put('stone', xs[i], ya, za, xs[i + 1], yb, zb, { role });
      }
      const sa = e > 0 ? 4.2 : -5.1;
      const sb = e > 0 ? 5.1 : -4.2;
      put('stone', -1.8, sa, abutBottom, 0, sb, bankY + 0.26, { role: 'footing' });
      put('stone', 0, sa, abutBottom, 1.8, sb, bankY + 0.26, { role: 'footing' });
    }

    // 4 longitudinal timber stringer beams in 2 spans meeting on the central pier
    for (const bx of [-1.35, -0.45, 0.45, 1.35]) {
      put('timber', bx - 0.12, -4.1, pierTop, bx + 0.12, 0.0, deckZ, { role: 'joist' });
      put('timber', bx - 0.12, 0.0, pierTop, bx + 0.12, 4.1, deckZ, { role: 'joist' });
    }

    // 10 transverse deck planks
    const planks = 10;
    const dy = 8.4 / planks;
    for (let k = 0; k < planks; k++) {
      put('board', -1.65, -4.2 + k * dy, deckZ, 1.65, -4.2 + (k + 1) * dy, deckZ + 0.12, { role: 'floor', shade: R() });
    }

    // Stone parapet posts and timber top rails on both sides
    const postY = [-3.8, -1.9, 0.0, 1.9, 3.8];
    for (const ex of [-1, 1]) {
      const px = ex * 1.62;
      for (const py of postY) {
        put('stone', px - 0.14, py - 0.18, deckZ + 0.12, px + 0.14, py + 0.18, deckZ + 0.92, { role: 'quoin' });
      }
      for (let k = 0; k < postY.length - 1; k++) {
        put('timber', px - 0.08, postY[k] + 0.18, deckZ + 0.68, px + 0.08, postY[k + 1] - 0.18, deckZ + 0.84, { role: 'beam' });
      }
    }

    // 2 bridgehead banner poles at (-1.62, -3.8) and (1.62, 3.8)
    for (const [px, py, dir] of [[-1.62, -3.8, 1], [1.62, 3.8, -1]]) {
      for (let k = 0; k < 3; k++) {
        put('timber', px - 0.07, py - 0.07, deckZ + 0.92 + k * 0.85, px + 0.07, py + 0.07, deckZ + 0.92 + (k + 1) * 0.85, { role: 'pole' });
      }
      const xA = dir > 0 ? px + 0.07 : px - 1.47;
      const xB = dir > 0 ? px + 1.47 : px - 0.07;
      put('board', xA, py - 0.03, deckZ + 2.55, xB, py + 0.03, deckZ + 3.4, { role: 'banner' });
    }

    floors.push(
      { x0: wx - 1.5, x1: wx + 1.5, z0: wz - 4.2, z1: wz + 4.2, y: deckZ + 0.12 },
      { x0: wx - 1.5, x1: wx + 1.5, z0: wz + 4.2, z1: wz + 5.2, y: bankY + 0.26 },
      { x0: wx - 1.5, x1: wx + 1.5, z0: wz - 5.2, z1: wz - 4.2, y: bankY + 0.26 },
    );
  };

  riverBridge('bridgeW', -34, 7.0);
  riverBridge('bridgeE', 46, -3.1);
  // South estate. The main hall and wings share a level site with the terrace.
  {
    const s = site('courtHouse');
    timberHouse(subSite(s,0,4.8), { hw:3.6, hd:3.2, storeys:2, chimney:false });
    s.foot(-4.3,-2,4.3,1.3);
    s.foot(-1.4,-8.8,1.4,-2);
    for (const e of [-1,1]) {
      timberHouse(subSite(s,e*7,1.5), { hw:2.4, hd:4.4, frontGable:true, chimney:false });
      // A stone colonnade carries a continuous upper gallery across the hall.
      for (const x of [1.65*e,3.55*e]) {
        for (const [z,h,r] of [[0,0.36,0.37],[0.36,2.34,0.23],[2.7,0.3,0.36]]) {
          s.box('stone',x-r,-1.45-r,z,x+r,-1.45+r,z+h,{role:'quoin'});
        }
        s.box('timber',x-0.13,-1.9,3,x+0.13,1.5,3.2,{role:'joist'});
      }
      const fence = {thick:0.4,courses:3,H:0.36,z0:G,cope:'band'};
      wall(s,{...fence,along:'y',at:e*9.55,from:-7.98,to:-3.25});
      wall(s,{...fence,along:'x',at:-7.77,from:e<0?-9.35:2.36,to:e<0?-2.36:9.35});
      const x=e*1.9;
      for (const [z,h,r] of [[G,0.44,0.46],[G+0.44,1.76,0.3],[G+2.2,0.22,0.45],[G+2.42,0.22,0.28]]) {
        s.box('stone',x-r,-7.77-r,z,x+r,-7.77+r,z+h,{role:'quoin'});
      }
    }
    for (let i=-3;i<3;i++) {
      const x=i*1.35;
      s.box('board',x,-1.95,3.2,x+1.35,1.5,3.32,{role:'floor'});
      s.box('timber',x,-1.88,4.1,x+1.35,-1.74,4.24,{role:'rail'});
    }
    for (let i=-9;i<=9;i++) {
      const x=i*0.44;
      s.box('timber',x-0.055,-1.87,3.32,x+0.055,-1.75,4.1,{role:'post'});
    }
    for (const e of [-1,1]) {
      s.box('timber',e*3.96-0.07,-1.74,4.1,e*3.96+0.07,1.5,4.24,{role:'rail'});
    }
  }

  // Four separate dial panels stay attached to the masonry until their welds break.
  {
    const s = site('clockTower');
    s.foot(-2.4, -2.4, 2.4, 2.4);
    const faces = ['x-', 'x+', 'y-', 'y+'];
    ring(s, { n: 4, courses: 22, bands: [1, 9, 14, 21], openings: [
      { wall: 'y+', c0: 0, c1: 5, w: 1.2 },
      ...faces.map(wall => ({ wall, c0: 10, c1: 14, w: 0.55 })),
    ] });
    for (const e of [-1,1]) {
      const d = e * 2.075;
      const dial = s.box('board', -1.48,d-0.075,7.52, 1.48,d+0.075,10.48, { role:'dial' });
      if(e>0) courtDetails.set(dial,'clock');
      const sideDial=s.box('board', d-0.075,-1.48,7.52, d+0.075,1.48,10.48, { role:'dial' });
      courtDetails.set(sideDial,e<0?'clockWest':'clockEast');
    }
    for (const z of [11, 13.6]) {
      for (let j=-2;j<2;j++) s.box('stone', -2.3,j*1.15,z, 2.3,(j+1)*1.15,z+0.3, { role:'band' });
    }
    for (const x of [-1.6,1.6]) for (const y of [-1.6,1.6]) {
      s.box('timber',x-0.23,y-0.23,11.3,x+0.23,y+0.23,13.6,{role:'post'});
    }
    // Open belfry, suspended bronze bell and a stepped slate spire.
    for (const [z,r,h] of [[13.15,0.16,0.45],[12.4,0.45,0.75],[12.18,0.65,0.22]]) {
      s.box('timber',-r,-r,z,r,r,z+h,{role:'bronze'});
    }
    for (let i=0;i<8;i++) {
      const r=2.45-i*0.3, z=13.9+i*0.43;
      s.box('tile',-r,-r,z,r,r,z+0.43,{role:'spire'});
    }
    courtDetails.set(s.box('timber',-0.09,-0.09,17.34,0.09,0.09,18.5,{role:'bronze'}),'finial');
  }
  {
    const s = site('arcadeRow');
    for (const x of [-6,0,6]) {
      timberHouse(subSite(s,x,0), { hw:2.4, chimney:false, storeys:x===0?2:3,
        reverse:true, frontGable:x!==0, shop:true, wallMat:x===0?'board':'plaster' });
    }
    s.foot(-9.3,2.7,9.3,5);
    // Six corbelled bays. Keep the full passage behind the piers clear.
    for (let i=0;i<=6;i++) {
      const x=i*3-9;
      for (const [r,z,h] of [[0.32,0,0.35],[0.2,0.35,1.65],[0.35,2,0.2],[0.57,2.2,0.2],[0.88,2.4,0.2],[1.16,2.6,0.2]]) {
        s.box('stone',Math.max(-9.3,x-r),4.36,z,Math.min(9.3,x+r),4.84,z+h,{role:z===0?'base':'ashlar'});
      }
      if (i===6) continue;
      courtDetails.set(s.box('stone',x,4.36,2.8,x+3,4.84,3.02,{role:'band'}),i%2?'shopArch':'guildArch');
      s.box('timber',x,2.5,3.02,x+3,5,3.2,{role:'plate'});
      s.box('tile',x,2.55,3.2,x+3,5.12,3.32,{role:'ridge'});
    }
  }
  for (const [i, home] of townHomes.entries()) {
    timberHouse(site(home.name), {
      ...home,
      frontGable: !home.chimney && (home.hw === 2.4 || i % 3 === 0),
      balcony: home.storeys === 2 && (home.chimney || i % 2 === 0),
    });
  }

  buildEntrance(site, subSite, ring, gable, courtDetails);
  buildCourt(site, courtDetails, G);
  windmill('ridgeMill');
  const groundOutsideWall=buildRamparts(b,gnd,courtDetails);
  buildAcademy(site,courtDetails,b);
  buildArenaAndSpire(site, b);

  // ============================================================================================================ the trees
  // Of each tree only its trunk is here, a piece for every stretch of it along its own line, and each is held fast where it stands: a thing to be struck, to stop what is
  // thrown at it. A tree is not moved by the physics (trees.js does that, by rule). When a tree is destroyed these are let go, and are then logs like any other timber.
  b.group = 'trees';
  const Ph = (v) => [v[0], -v[2], v[1]];
  for (const t of trees) {
    if (!t || !t.parts?.length || !t.kind) continue;
    for (const id of t.parts) {
      const p = parts[id];
      if (p.kind !== 'trunk') continue;
      const a = Ph(p.a), e = Ph(p.b), d = sub(e, a), w = p.r * 1.8;
      p.piece = b.box('timber', lerp3(a, e, 0.5), [len(d), w, w], { rot: frame(norm(d)), manual: true, fixed: true, role: 'tree' });
    }
  }

  // ============================================================================================================ the ground about them
  // What falls must land on something: squares of ground five metres across, each as high as the meadow is there.
  b.group = 'ground';
  const T = 5, seen = new Set();
  for (const [wx, wz] of Object.values(SITES)) for (let i = Math.floor((wx - 16) / T); i <= Math.floor((wx + 16) / T); i++) for (let j = Math.floor((wz - 16) / T); j <= Math.floor((wz + 16) / T); j++) {
    if (seen.has(i + ',' + j)) continue;
    seen.add(i + ',' + j);
    const top = gnd((i + 0.5) * T, (j + 0.5) * T) - 0.08;
    for(const [x0,z0,x1,z1] of groundOutsideWall(i*T,j*T,T))
      b.span('ground', [x0,-z1,top-6], [x1,-z0,top], { fixed: true, manual: true, role: 'ground' });
  }
  // (and further off, wherever anything may be thrown or a tree may fall, in broader squares)
  const T2 = 10, GROUND_EDGE = 188;
  for (let i = Math.floor(-GROUND_EDGE / T2); i <= Math.floor(GROUND_EDGE / T2); i++) for (let j = Math.floor(-GROUND_EDGE / T2); j <= Math.floor(GROUND_EDGE / T2); j++) {
    const cx = (i + 0.5) * T2, cz = (j + 0.5) * T2;
    if (Math.hypot(cx, cz + 4) > GROUND_EDGE || Object.values(SITES).some(([wx, wz]) => Math.abs(cx - wx) < 14 && Math.abs(cz - wz) < 14)) continue;
    // (never higher than the lowest of the meadow there: on a slope a square at its middle's height would bury the foot of whatever stands on it)
    let top = 1e9; for (let u = 0; u <= 1; u += 0.5) for (let v = 0; v <= 1; v += 0.5) top = Math.min(top, gnd((i + u) * T2, (j + v) * T2)); top -= 0.1;
    b.span('ground', [i * T2, -(j + 1) * T2, top - 6], [(i + 1) * T2, -j * T2, top], { fixed: true, manual: true, role: 'ground' });
  }
  // (and far under all of it, one floor: whatever slips through the ground where it has been dug comes to rest there, out of sight, and the physics can rest too)
  b.group = 'ground';
  const BEDROCK_EDGE = GROUND_EDGE + T2 / 2;
  b.span('ground', [-BEDROCK_EDGE, -BEDROCK_EDGE, -16], [BEDROCK_EDGE, BEDROCK_EDGE, -14], { fixed: true, manual: true, role: 'bedrock' });
  // Bedrock safety floor beneath the Roman Colosseum Region (physics y = +220..+460 -> world z = -220..-460)
  b.span('ground', [-120, 220, -16], [120, 460, -14], { fixed: true, manual: true, role: 'bedrock' });
  // ============================================================================================================ earth
  // What the ground is broken into, when it is broken: sods (a slab of earth with its turf on it) and clods. They are
  // pieces like the rest, so every spell does to them what it does to a stone. Until the ground is broken somewhere
  // they are kept out of the way, on a shelf of their own far off and far down, and when it is they are put there.
  b.group = 'earth';
  {
    const X = 400, Y = 0, Z = -30, GAP = 2.7, ROW = 16;
    b.span('ground', [X - 3, Y - 3, Z - 2], [X + ROW * GAP + 1, Y + 15 * GAP + 1, Z], { fixed: true, manual: true, role: 'shelf' });
    const SODS = [[1.7, 1.3, 0.42], [1.3, 1.1, 0.36], [2.1, 1.5, 0.46], [1.0, 0.9, 0.32], [1.5, 1.0, 0.4]], CLODS = [[0.56, 0.5, 0.4], [0.42, 0.4, 0.34], [0.34, 0.3, 0.26], [0.7, 0.5, 0.36]];
    for (let q = 0; q < 224; q++) {
      const sod = q < 72, size = sod ? SODS[q % SODS.length] : CLODS[q % CLODS.length];
      b.box('earth', [X + (q % ROW) * GAP, Y + Math.floor(q / ROW) * GAP, Z + size[2] / 2 + 0.003], size, { manual: true, role: sod ? 'sod' : 'clod' });
    }
  }
  b.autoWeld();
  return { builder: b, floors, marketDetails, courtDetails };
}
