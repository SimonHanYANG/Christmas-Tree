import { useCallback, useEffect, useRef, useState } from 'react';
import Experience from './components/Experience';
import Overlay from './components/Overlay';
import { requestFireworksShow } from './lib/fireworks';
import { useHandTracking, type CamStatus, type GestureInfo } from './hooks/useHandTracking';
import {
  anim,
  closeShowcase,
  nextShowcase,
  prevShowcase,
  snapShowcase,
  type TreeMode,
} from './state/anim';

function applyHash(): TreeMode {
  const hash = window.location.hash.replace('#', '');
  if (hash === 'chaos') {
    // 直达混沌态：跳过入场动画
    anim.progress = 0;
    anim.target = 0;
    anim.mode = 'chaos';
    return 'chaos';
  }
  if (hash === 'fireworks' || hash === 'fireworks-snap' || hash === 'fireworks-text') {
    // 直达烟花秀（snap = 全部粒子预龄化定格；text = 仅文字烟花）
    requestFireworksShow(
      hash === 'fireworks-snap' ? 'snap' : hash === 'fireworks-text' ? 'text' : 'normal',
    );
    return 'formed';
  }
  const m = hash.match(/^photo(\d*)$/);
  if (m) {
    // 直达照片展示（跳过展开动画，立即定格）
    snapShowcase(m[1] === '' ? 0 : Number(m[1]));
  }
  return 'formed';
}

export default function App() {
  // 支持 #chaos / #formed / #photoN 直达指定形态
  const [mode, setMode] = useState<TreeMode>(applyHash);
  const [camStatus, setCamStatus] = useState<CamStatus>('idle');
  const [camMessage, setCamMessage] = useState<string | undefined>();
  const [gesture, setGesture] = useState<GestureInfo>({
    present: false,
    openness: 0.5,
    pinching: false,
    x: 0,
    y: 0,
    label: '等待手势',
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const modeRef = useRef<TreeMode>(mode);
  modeRef.current = mode;

  const onModeChange = useCallback((next: TreeMode) => {
    // 聚合成树时收起照片
    if (next === 'formed') closeShowcase();
    setMode((prev) => (prev === next ? prev : next));
  }, []);

  const onGesture = useCallback((info: GestureInfo) => setGesture(info), []);
  const onStatus = useCallback((status: CamStatus, message?: string) => {
    setCamStatus(status);
    setCamMessage(message);
  }, []);

  /** 👌 捏一下 = 展示一张，再捏一下 = 下一张（仅散开态） */
  const onPinch = useCallback(() => {
    if (modeRef.current === 'chaos') nextShowcase();
  }, []);

  /** 🙌 双手张开 = 烟花秀（不改变树形；混沌态禁止触发） */
  const onBothHandsOpen = useCallback(() => {
    if (modeRef.current === 'formed') requestFireworksShow();
  }, []);

  const { start, stop } = useHandTracking(videoRef, {
    onModeChange,
    onGesture,
    onStatus,
    onPinch,
    onBothHandsOpen,
  });

  // 键盘：空格 = 形态，C = 摄像头，N/P = 换图，F = 烟花，←/→ = 环绕转动，Esc = 关闭展示
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setMode((m) => (m === 'formed' ? 'chaos' : 'formed'));
      } else if (e.key.toLowerCase() === 'c') {
        camStatus === 'active' ? stop() : void start();
      } else if (e.key.toLowerCase() === 'n') {
        nextShowcase();
      } else if (e.key.toLowerCase() === 'p') {
        prevShowcase();
      } else if (e.key.toLowerCase() === 'f') {
        // 混沌态禁止触发烟花
        if (modeRef.current === 'formed') requestFireworksShow();
      } else if (e.key === 'ArrowLeft') {
        anim.spinVelocity -= 2.4;
      } else if (e.key === 'ArrowRight') {
        anim.spinVelocity += 2.4;
      } else if (e.key === 'Escape') {
        closeShowcase();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [camStatus, start, stop]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-royal-950">
      {/* 3D 舞台 */}
      <div className="absolute inset-0">
        <Experience mode={mode} />
      </div>

      {/* 电影级渐晕遮罩（UI 与场景之间的过渡） */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 42%, rgba(3,16,10,0) 55%, rgba(3,16,10,0.55) 100%)',
        }}
      />

      {/* 奢华 HUD */}
      <Overlay
        mode={mode}
        setMode={setMode}
        gesture={gesture}
        camStatus={camStatus}
        camMessage={camMessage}
        videoRef={videoRef}
        onStartCamera={() => void start()}
        onStopCamera={stop}
      />
    </div>
  );
}
