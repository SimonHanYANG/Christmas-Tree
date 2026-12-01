/**
 * 摄像头手势识别 —— MediaPipe HandLandmarker（双手）。
 *
 * · 🖐 单手五指张开（指尖散开）      → 圣诞树散开（CHAOS）
 * · 🖐 单手五指捏合（五指指尖聚拢）  → 圣诞树恢复（FORMED，同时收起照片）
 * · 👌 拇指+食指捏一下（其余手指散开）→ 展示一张照片；再捏一下 = 下一张
 * · 🙌 双手同时张开                  → 迪士尼烟花秀（与单手形态切换【完全分开】：
 *   双手在场时绝不触发 CHAOS，烟花也不会改变树的形态）
 *
 * 捏合是【点按式】：每次捏合（拇指食指相触）触发一次换图，
 * 松开后重新蓄势；捏合期间不会重复触发。双手烟花同样是点按式：
 * 双手张开持续约 0.3s 触发一次，收手后才可再次触发。
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { anim, type TreeMode } from '../state/anim';

const VISION_VERSION = '0.10.35';
const WASM_ROOT = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/wasm`;
const HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/* ── 手势阈值（可按实际手感微调）────────────────────────── */
/** 指尖聚拢度（指尖到质心的平均距离 ÷ 手掌尺寸）低于此值 = 五指捏合 */
const ALL_PINCH_CLUSTER = 0.28;
/** 高于此值且五指伸展 = 五指张开 */
const OPEN_PALM_CLUSTER = 0.48;
/** 拇指-食指指尖距离（÷ 手掌尺寸）低于此值 = 👌 捏合触发 */
const INDEX_PINCH_RATIO = 0.45;
/** 👌 松开判定（迟滞）：高于此值才算"松开"，重新蓄势 */
const INDEX_RELEASE_RATIO = 0.72;
/** 单手张开需持续该时长才散开 —— 防止双手抬起瞬间的单手检测帧误触混沌 */
const CHAOS_DWELL = 500;
/** 双手出现后该时长内禁止"单手散开" —— 覆盖第二只手的检测延迟与闪烁 */
const TWO_HAND_GRACE = 1200;
/** 手掌中心落在画面该边距内视为"贴近边缘"，不响应散开（双手张太开时单手必在边缘） */
const FRAME_EDGE_MARGIN = 0.12;

export type CamStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'error';

export interface GestureInfo {
  present: boolean;
  /** 五指张开程度 0-1 */
  openness: number;
  /** 👌 捏合中 */
  pinching: boolean;
  /** -1..1 */
  x: number;
  y: number;
  label: string;
}

export interface HandTrackingOptions {
  onModeChange: (mode: TreeMode) => void;
  onGesture: (info: GestureInfo) => void;
  onStatus: (status: CamStatus, message?: string) => void;
  /** 👌 捏一下 = 展示下一张照片（由 App 端把关：仅散开态生效） */
  onPinch: () => void;
  /** 🙌 双手张开 = 烟花秀（由 App 端把关：混沌态禁止触发） */
  onBothHandsOpen: () => void;
}

interface HandLandmarkerLike {
  detectForVideo(
    video: HTMLVideoElement,
    timestampMs: number,
  ): { landmarks: { x: number; y: number; z: number }[][] };
  close(): void;
}

function dist2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

interface HandAnalysis {
  openPalm: boolean;
  allPinch: boolean;
  cluster: number;
  pinchRatio: number;
  extendedCount: number;
}

/** 单手分析：张开/捏合判定（双手检测时对每只手独立执行）。 */
function analyzeHand(hand: { x: number; y: number }[]): HandAnalysis {
  const handScale = Math.max(dist2D(hand[0], hand[9]), 1e-3);

  // 指尖聚拢度：区分"五指捏合"与"五指张开"
  const tips = [4, 8, 12, 16, 20];
  let cx = 0;
  let cy = 0;
  for (const i of tips) {
    cx += hand[i].x;
    cy += hand[i].y;
  }
  cx /= tips.length;
  cy /= tips.length;
  let clusterSum = 0;
  for (const i of tips) clusterSum += dist2D(hand[i], { x: cx, y: cy });
  const cluster = clusterSum / tips.length / handScale;

  // 拇指-食指捏合距离
  const pinchRatio = dist2D(hand[4], hand[8]) / handScale;

  // 手指伸展数量
  const extendedCount =
    (fingerExtended(hand, 8, 6) ? 1 : 0) +
    (fingerExtended(hand, 12, 10) ? 1 : 0) +
    (fingerExtended(hand, 16, 14) ? 1 : 0) +
    (fingerExtended(hand, 20, 18) ? 1 : 0) +
    (fingerExtended(hand, 4, 3, 0, 1.02) ? 1 : 0);

  return {
    openPalm: extendedCount >= 4 && cluster > OPEN_PALM_CLUSTER && pinchRatio > 0.8,
    allPinch: cluster < ALL_PINCH_CLUSTER,
    cluster,
    pinchRatio,
    extendedCount,
  };
}

/** 通过"指尖-手腕距离 / 指节-手腕距离"判断手指是否伸展（与手部朝向无关）。 */
function fingerExtended(
  landmarks: { x: number; y: number }[],
  tip: number,
  pip: number,
  wrist = 0,
  ratio = 1.08,
): boolean {
  const t = landmarks[tip];
  const p = landmarks[pip];
  const w = landmarks[wrist];
  return dist2D(t, w) > dist2D(p, w) * ratio;
}

export function useHandTracking(videoRef: RefObject<HTMLVideoElement | null>, options: HandTrackingOptions) {
  const [status, setStatus] = useState<CamStatus>('idle');
  const optsRef = useRef(options);
  optsRef.current = options;

  const landmarkerRef = useRef<HandLandmarkerLike | null>(null);
  const rafRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const activeRef = useRef(false);

  const smooth = useRef({ x: 0, y: 0, openness: 0.5, pinch: 0.5 });
  const lastEmit = useRef(0);
  /** 👌 点按式捏合：'ready' = 蓄势待发，'pinched' = 已触发（松开后才可再次触发） */
  const pinchState = useRef<'ready' | 'pinched'>('ready');
  /** 🙌 双手张开点按式：持续 0.3s 触发一次，收手后重新蓄势 */
  const bothOpenSince = useRef(0);
  const bothOpenFired = useRef(false);
  /** 单手张开持续计时（满 CHAOS_DWELL 才散开） */
  const chaosSince = useRef(0);
  /** 最近一次检测到双手的时刻（保护期内禁止单手散开） */
  const lastTwoHandsAt = useRef(0);

  const stop = () => {
    activeRef.current = false;
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pinchState.current = 'ready';
    bothOpenSince.current = 0;
    bothOpenFired.current = false;
    chaosSince.current = 0;
    lastTwoHandsAt.current = 0;
  };

  useEffect(() => stop, []);

  const start = async () => {
    if (activeRef.current) return;
    const video = videoRef.current;
    if (!video) return;

    optsRef.current.onStatus('requesting');
    setStatus('requesting');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('当前浏览器不支持摄像头 API');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();

      // 动态加载 MediaPipe（失败时回退到手动按钮控制）
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);
      const handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      landmarkerRef.current = handLandmarker as unknown as HandLandmarkerLike;

      activeRef.current = true;
      setStatus('active');
      optsRef.current.onStatus('active');

      const loop = () => {
        if (!activeRef.current) return;
        rafRef.current = requestAnimationFrame(loop);

        const lm = landmarkerRef.current;
        if (!lm || video.readyState < 2) return;

        let result: { landmarks: { x: number; y: number; z: number }[][] };
        try {
          result = lm.detectForVideo(video, performance.now());
        } catch {
          return;
        }

        const now = performance.now();
        const hands = (result.landmarks ?? []).filter((h) => h.length >= 21);
        const hand = hands[0];
        if (!hand) {
          anim.handActive = false;
          pinchState.current = 'ready';
          bothOpenSince.current = 0;
          bothOpenFired.current = false;
          chaosSince.current = 0;
          if (now - lastEmit.current > 220) {
            lastEmit.current = now;
            optsRef.current.onGesture({
              present: false,
              openness: smooth.current.openness,
              pinching: false,
              x: anim.handX,
              y: anim.handY,
              label: '未检测到手',
            });
          }
          return;
        }

        // ── 每只手独立分析（双手检测）──────────────────────
        const analyses = hands.map((h) => analyzeHand(h));
        const primary = analyses[0];

        // 双手出现即记录（供"单手散开"保护期判定）
        if (hands.length >= 2) lastTwoHandsAt.current = now;

        // ── 手掌中心（镜像 x，使移动方向符合直觉）───────────
        const palm = [0, 5, 9, 13, 17];
        let px = 0;
        let py = 0;
        for (const i of palm) {
          px += hand[i].x;
          py += hand[i].y;
        }
        px = 1 - px / palm.length;
        py = py / palm.length;

        // 手掌是否贴近画面边缘（未镜像的原始 x）
        const rawPalmX = 1 - px;
        const nearFrameEdge =
          rawPalmX < FRAME_EDGE_MARGIN || rawPalmX > 1 - FRAME_EDGE_MARGIN;

        /* ════════ ① 双手张开 = 烟花秀（与单手形态【完全分开】）════════ */
        // 双手同时张开：只触发烟花，绝不切换树的形态；
        // 点按式：持续 0.3s 触发一次，收手后重新蓄势。
        // 判定略放宽（允许单手因出画/遮挡欠完整），提高双手识别率。
        const bothOpen =
          hands.length >= 2 &&
          analyses.every((a) => a.extendedCount >= 4 && a.pinchRatio > 0.7 && a.cluster > 0.38);
        if (bothOpen) {
          if (!bothOpenFired.current) {
            if (bothOpenSince.current === 0) bothOpenSince.current = now;
            if (now - bothOpenSince.current >= 300) {
              bothOpenFired.current = true;
              optsRef.current.onBothHandsOpen();
            }
          }
        } else {
          bothOpenSince.current = 0;
          bothOpenFired.current = false;
        }

        /* ════════ ② 树体形态：单手张开 = 散开 · 捏合 = 聚合 ════════ */
        // ⚠ 双手在场时【不做任何形态切换】：双手张开绝不会把树打散。
        // ⚠ 单手散开需同时满足三个条件，杜绝双手抬起时的误触：
        //   1) 持续张开满 CHAOS_DWELL（0.5s）；
        //   2) 不在双手保护期内（第二只手检测延迟/闪烁时暂缓）；
        //   3) 手掌不在画面边缘（双手张太开时被识别的那只手必在边缘）。
        const openPalm = primary.openPalm;
        const allPinch = primary.allPinch;
        const twoHandRecent = now - lastTwoHandsAt.current < TWO_HAND_GRACE;

        if (!bothOpen) {
          if (hands.length === 1 && openPalm && !twoHandRecent && !nearFrameEdge) {
            if (chaosSince.current === 0) chaosSince.current = now;
            if (now - chaosSince.current >= CHAOS_DWELL) {
              optsRef.current.onModeChange('chaos');
            }
          } else {
            chaosSince.current = 0;
            if (hands.length === 1 && allPinch) {
              optsRef.current.onModeChange('formed');
            } else if (hands.length >= 2 && analyses.every((a) => a.allPinch)) {
              optsRef.current.onModeChange('formed');
            }
          }
        } else {
          chaosSince.current = 0;
        }

        /* ════════ ③ 👌 点按式捏合：捏一下 = 下一张照片 ════════ */
        // 排除"五指捏合"（聚拢度低 = 五指凑在一起，那是聚合手势）；
        // 双手张开（烟花手势）期间不响应捏合，两者完全分开。
        if (!bothOpen && primary.cluster >= ALL_PINCH_CLUSTER) {
          if (primary.pinchRatio < INDEX_PINCH_RATIO && pinchState.current === 'ready') {
            pinchState.current = 'pinched';
            optsRef.current.onPinch();
          } else if (primary.pinchRatio > INDEX_RELEASE_RATIO && pinchState.current === 'pinched') {
            pinchState.current = 'ready';
          }
        } else if (bothOpen || primary.cluster < ALL_PINCH_CLUSTER) {
          pinchState.current = 'ready';
        }

        // ── 平滑位置（展示卡片轻微倾斜）──────────────────────
        const s = smooth.current;
        s.openness += (primary.extendedCount / 5 - s.openness) * 0.18;
        s.pinch +=
          (Math.min(Math.max((primary.pinchRatio - 0.3) / 0.9, 0), 1) - s.pinch) * 0.22;
        s.x += ((px - 0.5) * 2 - s.x) * 0.16;
        s.y += ((0.5 - py) * 2 - s.y) * 0.16;

        anim.handActive = true;
        anim.handLastSeen = now;
        anim.handX = Math.max(-1, Math.min(1, s.x));
        anim.handY = Math.max(-1, Math.min(1, s.y));
        anim.handPinch = s.pinch;

        if (now - lastEmit.current > 120) {
          lastEmit.current = now;
          const label = bothOpen
            ? '🙌 双手张开 · 烟花绽放'
            : hands.length >= 2
              ? '🙌 双手在场 · 捏合聚合'
              : openPalm
                ? '🖐 五指张开 · 散开'
                : allPinch
                  ? '🖐 五指捏合 · 聚合'
                  : pinchState.current === 'pinched'
                    ? '👌 捏合 · 展示照片'
                    : '自然手势 · 可捏合';
          optsRef.current.onGesture({
            present: true,
            openness: s.openness,
            pinching: pinchState.current === 'pinched',
            x: anim.handX,
            y: anim.handY,
            label,
          });
        }
      };

      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      const e = err as Error;
      const denied = e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError';
      const status: CamStatus = denied ? 'denied' : 'error';
      setStatus(status);
      optsRef.current.onStatus(status, denied ? '摄像头权限被拒绝' : e.message || '手势模块加载失败');
      stop();
    }
  };

  return { status, start, stop };
}
