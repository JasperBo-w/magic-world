// Expanded Sandbox Destructible Landmarks:
// 1. 「奥术高塔（Arcane Spire Tower）」at [124, -84] — 26.8m-tall multi-tier Gothic Mage Spire Tower (100% physics-destructible)
// 2. 「古罗马大斗兽场 · 竞技场可破坏石柱群」inside the 112m x 84m sand arena of the Blender Roman Colosseum at [0, -340]:
//    8 fluted marble combat columns + 2 towering 12m sandstone obelisks + 4 gladiator cover walls on a solid physics sand floor!

const TAU = Math.PI * 2;
const qz = (yaw) => [0, 0, Math.sin(yaw * 0.5), Math.cos(yaw * 0.5)];

export const SPIRE_SITE = Object.freeze({ x: 124, z: -84 });
export const COLOSSEUM_ARENA_SITE = Object.freeze({ x: 0, z: -340, y: 2.0 });

export const EXPANSION_SITES = {
  arcaneSpire: [SPIRE_SITE.x, SPIRE_SITE.z],
};

export const EXPANSION_PADS = [
  { name: 'arcaneSpire', x: SPIRE_SITE.x, z: SPIRE_SITE.z, hx: 9.0, hz: 9.0, fall: 5.5 },
];

export const EXPANSION_YARDS = [
  { x: SPIRE_SITE.x, z: SPIRE_SITE.z, r: 8.5 },
];

export function buildArenaAndSpire(site, b) {
  // Helper: stack coursed stone blocks along Z so Railgun/Gravity punches realistic holes & topples upper masonry!
  const stackColumn = (s, mat, x0, y0, x1, y1, z0, z1, steps, role) => {
    const dz = (z1 - z0) / steps;
    for (let k = 0; k < steps; k++) {
      s.box(mat, x0, y0, z0 + k * dz, x1, y1, z0 + (k + 1) * dz, { role });
    }
  };

  // =========================================================================
  // 1. 奥术高塔（Arcane Spire Tower）@ [124, -84]
  // 26.8m-tall multi-tier Gothic Mage Tower with stacked coursed blocks!
  // =========================================================================
  {
    const s = site('arcaneSpire');

    // Tier 1: Heavy buttressed stone base (z = 0..8.6m)
    const W1 = 4.2;
    s.foot(-W1 - 0.9, -W1 - 0.9, W1 + 0.9, W1 + 0.9);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        stackColumn(s, 'stone', sx * W1 - 1.15, sy * W1 - 1.15, sx * W1 + 1.15, sy * W1 + 1.15, 0, 8.8, 4, 'buttress');
        stackColumn(s, 'stone', sx * (W1 + 0.7) - 0.7, sy * (W1 + 0.7) - 0.7, sx * (W1 + 0.7) + 0.7, sy * (W1 + 0.7) + 0.7, 0, 4.4, 2, 'buttress');
      }
    }
    stackColumn(s, 'stone', -W1 + 1.0, W1 - 0.9, W1 - 1.0, W1 + 0.5, 0, 8.4, 4, 'wall');
    stackColumn(s, 'stone', -W1 + 1.0, -W1 - 0.5, W1 - 1.0, -W1 + 0.9, 0, 8.4, 4, 'wall');
    stackColumn(s, 'stone', W1 - 0.9, -W1 + 1.0, W1 + 0.5, W1 - 1.0, 0, 8.4, 4, 'wall');
    stackColumn(s, 'stone', -W1 - 0.5, -W1 + 1.0, -W1 + 0.9, -1.4, 0, 4.6, 2, 'wall');
    stackColumn(s, 'stone', -W1 - 0.5, 1.4, -W1 + 0.9, W1 - 1.0, 0, 4.6, 2, 'wall');
    stackColumn(s, 'stone', -W1 - 0.5, -W1 + 1.0, -W1 + 0.9, W1 - 1.0, 4.6, 8.4, 2, 'lintel');

    s.box('timber', -W1 + 0.6, -W1 + 0.6, 8.2, W1 - 0.6, W1 - 0.6, 8.75, { role: 'floor' });
    s.box('stone', -W1 - 0.9, -W1 - 0.9, 8.75, W1 + 0.9, W1 + 0.9, 9.35, { role: 'cornice' });

    // Tier 2: Tall Gothic Middle Shaft with lancet window bays (z = 9.35..17.6m)
    const W2 = 3.2;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        stackColumn(s, 'stone', sx * W2 - 0.85, sy * W2 - 0.85, sx * W2 + 0.85, sy * W2 + 0.85, 9.35, 17.6, 4, 'pier');
      }
    }
    for (const side of [-1, 1]) {
      s.box('stone', -W2 + 0.8, side * W2 - 0.55, 9.35, W2 - 0.8, side * W2 + 0.55, 11.4, { role: 'wall' });
      s.box('stone', -W2 + 0.8, side * W2 - 0.55, 15.8, W2 - 0.8, side * W2 + 0.55, 17.6, { role: 'lintel' });
      s.box('stone', side * W2 - 0.55, -W2 + 0.8, 9.35, side * W2 + 0.55, W2 - 0.8, 11.4, { role: 'wall' });
      s.box('stone', side * W2 - 0.55, -W2 + 0.8, 15.8, side * W2 + 0.55, W2 - 0.8, 17.6, { role: 'lintel' });
    }
    s.box('timber', -W2 + 0.5, -W2 + 0.5, 17.3, W2 - 0.5, W2 - 0.5, 17.8, { role: 'floor' });
    s.box('stone', -W2 - 1.15, -W2 - 1.15, 17.8, W2 + 1.15, W2 + 1.15, 18.45, { role: 'balcony' });

    // Tier 3: Arcane Observatory Belfry & Steep Slate Spire Crown (z = 18.45..26.9m)
    const W3 = 2.45;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        stackColumn(s, 'stone', sx * W3 - 0.55, sy * W3 - 0.55, sx * W3 + 0.55, sy * W3 + 0.55, 18.45, 22.4, 2, 'belfryPier');
      }
    }
    s.box('timber', -W3 - 0.25, -W3 - 0.25, 22.4, W3 + 0.25, W3 + 0.25, 22.9, { role: 'eave' });
    const roofSteps = [
      [2.65, 22.9, 23.7],
      [2.02, 23.7, 24.5],
      [1.42, 24.5, 25.3],
      [0.86, 25.3, 26.1],
      [0.40, 26.1, 26.9],
    ];
    for (const [rw, z0, z1] of roofSteps) {
      s.box('tile', -rw, -rw, z0, rw, rw, z1, { role: 'spireRoof' });
    }
  }

  // =========================================================================
  // 2. 古罗马大斗兽场 · 93m x 55m 竞技沙场物理基底（保持纯正开阔古罗马金沙斗兽场）
  // Physics coords: x = world_x, y = -world_z (+340), z = world_y (2.0)
  // =========================================================================
  {
    const cx = COLOSSEUM_ARENA_SITE.x;
    const cy = -COLOSSEUM_ARENA_SITE.z; // +340 in physics Y
    const cz = COLOSSEUM_ARENA_SITE.y;  // 2.0m sand surface
    b.group = 'colosseumProps';

    // Solid fixed physics floor slab underneath the entire golden sand arena
    b.span('ground', [cx - 64, cy - 48, cz - 3.5], [cx + 64, cy + 48, cz], { fixed: true, manual: true, role: 'ground' });
  }
}
