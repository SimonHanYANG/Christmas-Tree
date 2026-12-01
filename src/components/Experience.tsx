import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { anim, setTreeMode, type TreeMode } from '../state/anim';
import Atmosphere from './Atmosphere';
import Fireworks from './Fireworks';
import Foliage from './Foliage';
import Ornaments from './Ornaments';
import Polaroids from './Polaroids';
import PostFX from './PostFX';
import SantaSleigh from './SantaSleigh';
import Showcase from './Showcase';
import Snowfall from './Snowfall';
import StarTopper, { Trunk } from './StarTopper';

/** 弹簧积分器：驱动 CHAOS ⇄ FORMED 进度，带轻微过冲的"物理呼吸感"。 */
function ProgressTicker() {
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30);
    const stiffness = 26;
    const damping = 8.6;
    const accel = (anim.target - anim.progress) * stiffness - anim.velocity * damping;
    anim.velocity += accel * dt;
    anim.progress += anim.velocity * dt;

    // 手部失联后视点缓慢回落
    if (anim.handActive && performance.now() - anim.handLastSeen > 260) {
      anim.handActive = false;
    }
  });
  return null;
}

/**
 * 视角控制：鼠标拖拽自由观察；键盘 ←/→ 拨动旋转（带动量惯性）。
 */
function HandViewController() {
  const worldRef = useRef<THREE.Group>(null);
  const rotRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30);
    const world = worldRef.current;
    if (!world) return;

    // 动量拨动 → 角度（指数衰减 = 自然减速）
    anim.spinVelocity *= Math.exp(-2.2 * dt);
    if (Math.abs(anim.spinVelocity) < 0.002) anim.spinVelocity = 0;
    rotRef.current += anim.spinVelocity * dt;
    world.rotation.y = rotRef.current;
  });

  return (
    <group ref={worldRef}>
      <Atmosphere />
      <Trunk />
      <Foliage />
      <Ornaments />
      <Polaroids />
      <StarTopper />
      {/* 圣诞老人驾驯鹿雪橇绕树飞行 */}
      <SantaSleigh />
    </group>
  );
}

interface ExperienceProps {
  mode: TreeMode;
}

export default function Experience({ mode }: ExperienceProps) {
  // React 状态 → 动画状态机目标
  useEffect(() => {
    setTreeMode(mode);
  }, [mode]);

  return (
    <Canvas
      dpr={[1, 2]}
      shadows
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
        preserveDrawingBuffer: true,
      }}
      camera={{ position: [0, 4.4, 20], fov: 42, near: 0.1, far: 320 }}
    >
      <color attach="background" args={['#03100a']} />
      <fogExp2 attach="fog" args={['#04120b', 0.0105]} />

      <ProgressTicker />
      <HandViewController />

      {/* 飘雪天气（独立于视角旋转） */}
      <Snowfall />

      {/* 🎆 烟花秀（独立于视角旋转，双手张开 / F 触发） */}
      <Fireworks />

      {/* 展示卡片挂在相机前（不受世界组旋转影响） */}
      <Showcase />

      <OrbitControls
        makeDefault
        target={[0, 4.2, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.055}
        rotateSpeed={0.55}
        zoomSpeed={0.7}
        minDistance={8}
        maxDistance={34}
        minPolarAngle={0.32}
        maxPolarAngle={Math.PI * 0.52}
      />

      <PostFX />
    </Canvas>
  );
}
