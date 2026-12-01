import { createRng, randomInSphere, range } from './random';

/** 树体几何常量 —— 目标坐标（TargetPosition）的圆锥骨架（纤细优雅比例）。 */
export const TREE = {
  height: 8.8,
  baseRadius: 3.5,
  /** 树冠顶部留白（星标区域） */
  topClearance: 0.12,
  trunkHeight: 1.05,
};

export const CHAOS_CENTER: [number, number, number] = [0, 4.3, 0];

/** 给定高度 y 处的圆锥半径（含枝叶蓬松系数）。 */
export function coneRadiusAt(y: number): number {
  const t = Math.min(Math.max(y / TREE.height, 0), 1);
  return TREE.baseRadius * (1 - t) * (0.96 + 0.1 * Math.sin(t * 22));
}

export interface FoliageDatum {
  /** TargetPosition —— 圆锥树形上的目标点 */
  target: [number, number, number];
  /** ChaosPosition —— 球形空间内的随机散落点 */
  chaos: [number, number, number];
  scale: number;
  phase: number;
  /** 物理推力权重：0（极轻·灯光） → 1（重·礼盒） */
  weight: number;
  color: [number, number, number];
}

const EMERALD_DEEP: [number, number, number] = [0.016, 0.11, 0.055];
const EMERALD_MID: [number, number, number] = [0.035, 0.28, 0.13];
const EMERALD_LIT: [number, number, number] = [0.1, 0.45, 0.22];
const GOLD: [number, number, number] = [1.0, 0.78, 0.28];
const WARM_WHITE: [number, number, number] = [1.0, 0.92, 0.72];

function mix3(
  a: number[],
  b: number[],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * 生成针叶粒子的双坐标数据。
 * TargetPosition：沿螺旋枝条分布的圆锥面（含蓬松外溢）。
 * ChaosPosition：球形空间内的随机坐标。
 */
export function buildFoliageData(count: number): FoliageDatum[] {
  const rng = createRng(770211);
  const data: FoliageDatum[] = [];
  const branchCount = 24;

  for (let i = 0; i < count; i++) {
    // ── 目标：圆锥上的螺旋枝条 ─────────────────────────────
    const u = rng();
    const y = TREE.height * Math.pow(u, 0.74) + 0.12;
    const coneR = coneRadiusAt(y);

    const ring = Math.floor(rng() * branchCount);
    const spiral = y * 0.24; // 螺旋上升
    const branchAngle = (ring / branchCount) * Math.PI * 2 + spiral;
    const jitterAngle = (rng() - 0.5) * 0.5;

    // 径向：大部分贴合锥面，少部分外溢做"针叶蓬松"轮廓
    const flare = rng() < 0.13 ? range(rng, 1.02, 1.16) : range(rng, 0.62, 1.0);
    const r = coneR * flare;
    const angle = branchAngle + jitterAngle;

    const target: [number, number, number] = [
      Math.cos(angle) * r,
      y,
      Math.sin(angle) * r,
    ];

    // ── 混沌：球形空间内随机 ────────────────────────────────
    const [cx, cy, cz] = randomInSphere(rng, 9.2, 2.2);
    const chaos: [number, number, number] = [
      CHAOS_CENTER[0] + cx,
      CHAOS_CENTER[1] + cy * 0.95,
      CHAOS_CENTER[2] + cz,
    ];

    // ── 颜色：祖母绿基调 + 金粉 + 暖白灯串 ────────────────────
    const roll = rng();
    let color: [number, number, number];
    if (roll < 0.075) {
      color = mix3(GOLD, WARM_WHITE, rng() * 0.5);
    } else if (roll < 0.115) {
      color = WARM_WHITE;
    } else {
      const depth = y / TREE.height; // 越高越亮（顶部受光）
      const base = mix3(EMERALD_DEEP, EMERALD_MID, rng() * 0.85);
      color = mix3(base, EMERALD_LIT, depth * 0.55 + rng() * 0.12);
    }

    data.push({
      target,
      chaos,
      scale: range(rng, 0.5, 1.25),
      phase: rng(),
      weight: 0.16 + rng() * 0.2, // 针叶偏轻，灵动
      color,
    });
  }
  return data;
}

/* ── 装饰物（Ornaments）的双坐标分布 ───────────────────────── */

export interface OrnamentDatum {
  target: [number, number, number];
  chaos: [number, number, number];
  rotation: [number, number, number];
  chaosSpin: [number, number, number];
  scale: number;
  phase: number;
  weight: number;
  color: [number, number, number];
}

const GIFT_COLORS: [number, number, number][] = [
  [0.78, 0.62, 0.22], // 香槟金
  [0.03, 0.28, 0.14], // 祖母绿
  [0.45, 0.05, 0.09], // 帝王红
  [0.93, 0.87, 0.72], // 象牙白
  [0.62, 0.16, 0.24], // 玫瑰红
];

const BALL_COLORS: [number, number, number][] = [
  [1.0, 0.82, 0.35], // 高光金
  [0.02, 0.36, 0.17], // 翡翠绿
  [0.72, 0.08, 0.12], // 宝石红
  [0.95, 0.68, 0.62], // 玫瑰金
  [0.98, 0.94, 0.82], // 珍珠白
  [0.25, 0.55, 0.5], // 孔雀绿
];

const LIGHT_COLORS: [number, number, number][] = [
  [0.92, 0.72, 0.3], // 金色
  [0.92, 0.84, 0.62], // 暖白
  [0.95, 0.55, 0.2], // 琥珀
  [0.55, 0.85, 0.75], // 冰薄荷
];

function sampleOnCone(
  rng: () => number,
  rFactorMin: number,
  rFactorMax: number,
): [number, number, number] {
  const y = TREE.height * Math.pow(rng(), 0.72) * (1 - TREE.topClearance) + 0.35;
  const coneR = coneRadiusAt(y);
  const angle = rng() * Math.PI * 2;
  const r = coneR * range(rng, rFactorMin, rFactorMax);
  return [Math.cos(angle) * r, y, Math.sin(angle) * r];
}

export function buildOrnamentData(
  count: number,
  kind: 'gift' | 'ball' | 'light',
  seed: number,
): OrnamentDatum[] {
  const rng = createRng(seed);
  const data: OrnamentDatum[] = [];

  const config = {
    gift: { weight: 1.0, rMin: 0.92, rMax: 1.06, chaosR: [5.2, 8.8] as const },
    ball: { weight: 0.55, rMin: 0.94, rMax: 1.12, chaosR: [4.6, 8.2] as const },
    light: { weight: 0.08, rMin: 0.86, rMax: 1.16, chaosR: [3.8, 9.6] as const },
  }[kind];

  for (let i = 0; i < count; i++) {
    // 尺寸先行（地面礼盒需按尺寸落地摆放）
    const scale =
      kind === 'gift'
        ? range(rng, 0.16, 0.36)
        : kind === 'ball'
          ? range(rng, 0.085, 0.17)
          : range(rng, 0.028, 0.05);

    let target: [number, number, number];
    let rotation: [number, number, number];

    if (kind === 'gift' && rng() < 0.45) {
      // ── 树下礼物堆：散落在树脚四周的地面上 ──────────────
      const angle = rng() * Math.PI * 2;
      const r = range(rng, 1.25, 3.05);
      target = [Math.cos(angle) * r, scale * 0.5, Math.sin(angle) * r];
      rotation = [(rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12];
    } else {
      // ── 树身装饰 ──────────────────────────────────────
      target = sampleOnCone(rng, config.rMin, config.rMax);
      rotation = [(rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5];
    }

    const [cx, cy, cz] = randomInSphere(rng, config.chaosR[1], config.chaosR[0]);
    const chaos: [number, number, number] = [
      CHAOS_CENTER[0] + cx,
      CHAOS_CENTER[1] + cy * 1.1,
      CHAOS_CENTER[2] + cz,
    ];

    const palette =
      kind === 'gift' ? GIFT_COLORS : kind === 'ball' ? BALL_COLORS : LIGHT_COLORS;
    const color = palette[Math.floor(rng() * palette.length)];

    data.push({
      target,
      chaos,
      rotation,
      chaosSpin: [
        range(rng, -1.6, 1.6),
        range(rng, -1.6, 1.6),
        range(rng, -1.6, 1.6),
      ],
      scale,
      phase: rng(),
      weight: config.weight * range(rng, 0.82, 1),
      color,
    });
  }
  return data;
}

/* ── 拍立得照片的双坐标分布 ───────────────────────────────── */

export interface PolaroidDatum {
  target: [number, number, number];
  chaos: [number, number, number];
  targetRotation: [number, number, number];
  chaosSpin: [number, number, number];
  phase: number;
  weight: number;
  caption: string;
  art: number;
}

const CAPTIONS = [
  'Golden Noël',
  'Emerald Night',
  'Winter Ball',
  'Golden Night',
  'Twelve Lights',
  'Frost & Gold',
  'Midnight Star',
  'Velvet Snow',
  'First Snow',
  'Gilded Pine',
  'Aurora Soirée',
  'Crystal Eve',
  'Mistletoe',
  'Sleigh Ride',
  'Cocoa Club',
  'Diamond Dust',
  'Silent Night',
  'Jingle Bell',
  'North Wind',
  'Evergreen',
  'Starlight',
  'Champagne',
  'Noel 2025',
  'Snow Globe',
];

export function buildPolaroidData(count: number): PolaroidDatum[] {
  const rng = createRng(31415);
  const data: PolaroidDatum[] = [];

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    // 目标：缠绕树身的螺旋相片花环（顶端留出星标空间，避免被遮挡）
    const angle = t * Math.PI * 6.2 + 0.6;
    const y = 0.95 + t * (TREE.height - 2.95);
    const radius = coneRadiusAt(y) + range(rng, 0.85, 1.5);

    const target: [number, number, number] = [
      Math.cos(angle) * radius,
      y,
      Math.sin(angle) * radius,
    ];

    const [cx, cy, cz] = randomInSphere(rng, 10.5, 6.2);
    const chaos: [number, number, number] = [
      CHAOS_CENTER[0] + cx,
      CHAOS_CENTER[1] + cy * 1.15,
      CHAOS_CENTER[2] + cz,
    ];

    // 面向外侧（+z 法线对准径向）
    const targetRotation: [number, number, number] = [
      (rng() - 0.5) * 0.32,
      Math.PI / 2 - angle,
      (rng() - 0.5) * 0.38,
    ];

    data.push({
      target,
      chaos,
      targetRotation,
      chaosSpin: [
        range(rng, -0.9, 0.9),
        range(rng, -0.9, 0.9),
        range(rng, -0.9, 0.9),
      ],
      phase: rng(),
      weight: 0.4 + rng() * 0.18,
      caption: CAPTIONS[i % CAPTIONS.length],
      art: i % 8,
    });
  }
  return data;
}
