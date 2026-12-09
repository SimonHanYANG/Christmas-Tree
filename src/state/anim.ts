/**
 * 全局动画状态机 —— CHAOS（混沌散落）⇄ FORMED（聚合成树）。
 *
 * 不使用 React state 驱动逐帧动画：所有 R3F 组件在 useFrame 中直接读写
 * 这个模块级可变对象，UI 层通过 useSyncExternalStore 订阅。
 */
import { PHOTO_COUNT } from '../lib/photos';

export type TreeMode = 'formed' | 'chaos';

export interface AnimState {
  /** 0 = 完全混沌散落, 1 = 完全聚合成树 */
  progress: number;
  /** 弹簧目标值 */
  target: number;
  /** 弹簧速度 —— 元素可借用它做"物理推力"的过冲 */
  velocity: number;
  mode: TreeMode;
  /** 手掌归一化位置，-1..1（右手方向为正） */
  handX: number;
  handY: number;
  /** 捏合程度：0 = 拇指食指捏紧，1 = 完全张开 */
  handPinch: number;
  /** 环绕角速度（键盘 ←/→ 拨动，rad/s，惯性衰减） */
  spinVelocity: number;
  /** 手部追踪是否激活 */
  handActive: boolean;
  /** 手部追踪最后活跃时间（performance.now()） */
  handLastSeen: number;
  /** 场景时间 */
  elapsed: number;
}

export const anim: AnimState = {
  progress: 1,
  target: 1,
  velocity: 0,
  mode: 'formed',
  handX: 0,
  handY: 0,
  handPinch: 0.5,
  spinVelocity: 0,
  handActive: false,
  handLastSeen: 0,
  elapsed: 0,
};

/* ── 照片展示（捏合 → 张开）状态 ─────────────────────────── */

export interface ShowcaseState {
  /** 当前展示的照片序号，null = 未展示 */
  index: number | null;
  count: number;
  /** 0 = 收起, 1 = 完全展开（弹簧插值） */
  progress: number;
  target: number;
  /** 换图时的"弹出"脉冲 */
  pulse: number;
  /** 深链直达：跳过展开动画，直接定格 */
  snap: boolean;
}

export const showcase: ShowcaseState = {
  index: null,
  count: PHOTO_COUNT,
  progress: 0,
  target: 0,
  pulse: 0,
  snap: false,
};

export function openShowcase(index: number): void {
  const i = ((index % showcase.count) + showcase.count) % showcase.count;
  const changed = showcase.index !== i;
  showcase.index = i;
  showcase.target = 1;
  if (changed) showcase.pulse = 1;
  notify();
}

/** 捏合 → 张开：展示下一张照片（首张从 0 开始，循环往复）。 */
export function nextShowcase(): void {
  openShowcase(showcase.index === null ? 0 : (showcase.index + 1) % showcase.count);
}

/** 挥手切换：上一张照片。 */
export function prevShowcase(): void {
  openShowcase(
    showcase.index === null ? 0 : (showcase.index - 1 + showcase.count) % showcase.count,
  );
}

/** 深链直达：立即定格到第 index 张（跳过展开动画）。 */
export function snapShowcase(index: number): void {
  openShowcase(index);
  showcase.progress = 1;
  showcase.pulse = 0.35;
  showcase.snap = true;
}

/** 捏合：收起照片。 */
export function closeShowcase(): void {
  if (showcase.index === null) return;
  showcase.index = null;
  showcase.target = 0;
  notify();
}

/* ── 形态状态机 ─────────────────────────────────────────── */

/** 切换状态机目标。 */
export function setTreeMode(mode: TreeMode): void {
  if (anim.mode === mode) return;
  anim.mode = mode;
  anim.target = mode === 'formed' ? 1 : 0;
  notify();
}

export function toggleTreeMode(): void {
  setTreeMode(anim.mode === 'formed' ? 'chaos' : 'formed');
}

/* ── 供 UI 订阅（useSyncExternalStore） ─────────────────────────── */

type Listener = () => void;
const listeners = new Set<Listener>();

function notify(): void {
  listeners.forEach((l) => l());
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): TreeMode {
  return anim.mode;
}

export function getShowcaseSnapshot(): number | null {
  return showcase.index;
}

export function clamp(v: number, min = 0, max = 1): number {
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(v: number): number {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
}

export function smootherstep(v: number): number {
  const t = clamp(v);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * 双坐标系统的核心插值器：把全局进度映射为单个元素的局部进度。
 *
 * weight 越大（越"重"，如礼盒）起步越晚、归位越迟缓；
 * weight 越小（越"轻"，如点点灯光）越灵敏、几乎立刻跟随。
 */
export function elementProgress(weight: number, spread = 0.32): number {
  const p = (anim.progress - weight * spread) / (1 - spread);
  return smootherstep(p);
}

/**
 * 混沌态的漂浮能量：元素越轻漂浮越活跃。
 */
export function chaosEnergy(weight: number): number {
  return (1 - weight) * 0.75 + 0.25;
}
