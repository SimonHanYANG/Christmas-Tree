import { useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import type { CamStatus, GestureInfo } from '../hooks/useHandTracking';
import { requestFireworksShow } from '../lib/fireworks';
import {
  closeShowcase,
  getShowcaseSnapshot,
  nextShowcase,
  prevShowcase,
  subscribe,
  type TreeMode,
} from '../state/anim';
import { buildPolaroidData } from '../lib/tree';

const POLAROID_META = buildPolaroidData(24);

interface OverlayProps {
  mode: TreeMode;
  setMode: (mode: TreeMode) => void;
  gesture: GestureInfo;
  camStatus: CamStatus;
  camMessage?: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  onStartCamera: () => void;
  onStopCamera: () => void;
}

function ModeChip({ mode }: { mode: TreeMode }) {
  const formed = mode === 'formed';
  return (
    <div
      className={`flex items-center gap-2.5 rounded-full border px-4 py-2 transition-all duration-500 ${
        formed
          ? 'border-gold-400/45 bg-gold-400/10 text-gold-200'
          : 'border-emerald-300/40 bg-emerald-400/10 text-emerald-200'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${formed ? 'bg-gold-300' : 'bg-emerald-300'} pulse-ring`}
      />
      <span className="text-[11px] font-medium tracking-[0.22em]">
        {formed ? '聚合成树' : '混沌散落'}
      </span>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  variant = 'ghost',
  disabled = false,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: 'gold' | 'ghost';
  disabled?: boolean;
  title?: string;
}) {
  const base =
    'group relative overflow-hidden rounded-full px-5 py-2.5 text-[11px] font-medium tracking-[0.22em] transition-all duration-300 active:scale-[0.97]';
  const style =
    variant === 'gold'
      ? 'bg-gradient-to-r from-gold-500 via-gold-300 to-gold-500 text-royal-950 shadow-[0_10px_36px_rgba(224,185,95,0.35)] hover:shadow-[0_14px_46px_rgba(224,185,95,0.55)]'
      : 'border border-gold-400/30 bg-gold-400/5 text-gold-200 hover:border-gold-400/60 hover:bg-gold-400/12';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`${base} ${style} ${disabled ? 'cursor-not-allowed opacity-35 hover:bg-gold-400/5' : ''}`}
    >
      {children}
    </button>
  );
}

export default function Overlay({
  mode,
  setMode,
  gesture,
  camStatus,
  camMessage,
  videoRef,
  onStartCamera,
  onStopCamera,
}: OverlayProps) {
  const opennessPct = Math.round(gesture.openness * 100);
  const showcaseIndex = useSyncExternalStore(subscribe, getShowcaseSnapshot);
  const meta = showcaseIndex !== null ? POLAROID_META[showcaseIndex] : null;
  const camOn = camStatus === 'active';

  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      {/* ── 唯一的祝福语 ─────────────────────────────────── */}
      <header className="fade-in absolute top-8 left-1/2 -translate-x-1/2 text-center">
        <h1 className="gold-text font-display text-[clamp(24px,3.2vw,42px)] font-bold tracking-[0.22em] whitespace-nowrap">
          思思宝宝圣诞快乐
        </h1>
        <div className="gold-rule mx-auto mt-3 w-[200px]" />
      </header>

      {/* ── 状态（右上）────────────────────────────────── */}
      <div className="fade-in absolute top-7 right-8 flex flex-col items-end gap-3">
        <ModeChip mode={mode} />
        {camOn && (
          <div className="glass flex items-center gap-3 rounded-2xl px-4 py-2.5">
            <span className="text-[11px] tracking-[0.16em] text-gold-100">{gesture.label}</span>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-gold-400/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-gold-300 transition-[width] duration-200"
                style={{ width: `${opennessPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── 照片展示面板 ─────────────────────────────────── */}
      {meta && (
        <div className="fade-in absolute bottom-28 left-1/2 -translate-x-1/2">
          <div className="glass flex items-center gap-5 rounded-2xl px-6 py-3.5">
            <p className="font-display text-[19px] leading-tight font-semibold text-gold-100 italic">
              {meta.caption}
            </p>

            <div className="h-9 w-px bg-gold-400/25" />

            <div className="flex items-center gap-3">
              <span className="text-[12px] tracking-[0.18em] text-gold-300 tabular-nums">
                {String((showcaseIndex ?? 0) + 1).padStart(2, '0')} / {POLAROID_META.length}
              </span>
              <ActionButton onClick={prevShowcase}>‹ 上一张</ActionButton>
              <ActionButton onClick={nextShowcase}>下一张 ›</ActionButton>
              <button
                type="button"
                onClick={closeShowcase}
                aria-label="关闭展示"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-400/30 text-gold-200 transition-colors hover:border-gold-400/60 hover:bg-gold-400/12"
              >
                ✕
              </button>
            </div>
          </div>
          {camOn && (
            <p className="mt-2 text-center text-[9px] tracking-[0.28em] text-gold-100/45">
              👌 捏一下 = 下一张 · 🖐 五指捏合 = 收起 · Esc 关闭
            </p>
          )}
        </div>
      )}

      {/* ── 摄像头取景 ─────────────────────────────────── */}
      <aside className="absolute bottom-8 left-8">
        <div className="glass pointer-events-auto rounded-[22px] p-3">
          <div className="relative h-[122px] w-[172px] overflow-hidden rounded-[14px] bg-royal-800">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover opacity-90"
              style={{ transform: 'scaleX(-1)' }}
            />
            {!camOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-royal-900/85 px-4 text-center">
                <span className="text-[10px] tracking-[0.22em] text-gold-300/85">
                  {camStatus === 'requesting'
                    ? '连接中…'
                    : camStatus === 'denied'
                      ? '权限被拒绝'
                      : camStatus === 'error'
                        ? '不可用'
                        : '摄像头未开启'}
                </span>
                {camMessage && (
                  <span className="text-[9px] leading-snug text-gold-100/55">{camMessage}</span>
                )}
              </div>
            )}
            {camOn && (
              <div className="absolute right-2 bottom-2 left-2">
                <div className="h-1 overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full rounded-full bg-gold-300 transition-[width] duration-150"
                    style={{ width: `${gesture.pinching ? 100 : opennessPct}%` }}
                  />
                </div>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 rounded-[14px] ring-1 ring-gold-400/25 ring-inset" />
          </div>

          <div className="mt-2.5 flex items-center justify-between px-1">
            <span className="text-[9px] tracking-[0.24em] text-gold-100/50">手势识别</span>
            {camOn ? (
              <button
                type="button"
                onClick={onStopCamera}
                className="text-[9px] tracking-[0.22em] text-gold-300/80 transition-colors hover:text-gold-200"
              >
                关闭
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartCamera}
                className="text-[9px] tracking-[0.22em] text-gold-300 transition-colors hover:text-gold-100"
              >
                开启 ✋
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ── 控制按钮 ─────────────────────────────────────── */}
      <div className="absolute right-8 bottom-8 flex flex-col items-end gap-4">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <ActionButton onClick={nextShowcase}>🖼 展示照片</ActionButton>
          <ActionButton
            variant="gold"
            disabled={mode !== 'formed'}
            title={mode !== 'formed' ? '混沌态不可放烟花，先聚合成树' : '迪士尼烟花秀（也可按 F）'}
            onClick={() => requestFireworksShow()}
          >
            🎆 烟花
          </ActionButton>
          <ActionButton onClick={() => setMode('formed')}>聚合成树</ActionButton>
          <ActionButton variant="gold" onClick={() => setMode('chaos')}>
            散开混沌
          </ActionButton>
        </div>

        {camOn && (
          <div className="glass rounded-2xl px-5 py-3">
            <p className="text-[9.5px] leading-relaxed tracking-[0.16em] text-gold-100/60">
              <span className="text-gold-300">🙌 双手张开</span> = 🎆 迪士尼烟花秀
              <br />
              <span className="text-gold-300">🖐 单手五指张开</span> = 散开 ·
              <span className="text-gold-300"> 🖐 五指捏合</span> = 聚合
              <br />
              <span className="text-gold-300">👌 捏一下拇指食指（散开时）</span> = 展示照片 · 再捏下一张
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
