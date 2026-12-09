import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { anim, showcase } from '../state/anim';
import { buildPolaroidData } from '../lib/tree';
import { getGlowTexture, getPolaroidTexture } from '../lib/polaroidArt';
import { PHOTO_COUNT, PHOTO_URLS } from '../lib/photos';

const anchorDir = new THREE.Vector3();
const anchorPos = new THREE.Vector3();

/**
 * 照片展示卡片 —— 「捏合拇指食指 → 张开」时，照片从树上飞出，
 * 悬浮于视点正前方放大展示；手掌微动可轻微倾斜卡片。
 */
export default function Showcase() {
  const groupRef = useRef<THREE.Group>(null);
  const tiltRef = useRef<THREE.Group>(null);
  const photoMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const appliedIndex = useRef<number | null>(null);

  const data = useMemo(() => buildPolaroidData(PHOTO_COUNT), []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30);
    const g = groupRef.current;
    if (!g) return;

    // 展开/收起的弹簧
    showcase.progress += (showcase.target - showcase.progress) * (1 - Math.exp(-7 * dt));
    showcase.pulse *= Math.exp(-3.4 * dt);

    const active = showcase.index !== null && showcase.progress > 0.003;
    g.visible = active;
    if (!active) return;

    // 换图：切换纹理
    const idx = showcase.index;
    if (idx !== null && photoMatRef.current && appliedIndex.current !== idx) {
      appliedIndex.current = idx;
      const d = data[idx];
      photoMatRef.current.map = getPolaroidTexture(idx, d.caption, d.art, PHOTO_URLS[idx]);
      photoMatRef.current.needsUpdate = true;
    }

    // ── 悬浮于视点正前方（始终面向相机）──────────────────
    const cam = state.camera;
    cam.getWorldDirection(anchorDir);
    anchorPos.copy(cam.position).addScaledVector(anchorDir, 8.2);
    anchorPos.y -= 0.12;

    const snap = showcase.snap;
    const k = snap ? 1 : 1 - Math.exp(-8 * dt);
    if (snap) showcase.snap = false;

    g.position.lerp(anchorPos, k);
    g.quaternion.slerp(cam.quaternion, k);

    // 手掌微动 → 轻微倾斜卡片（捏合张合 → 缩放呼吸）
    const tilt = tiltRef.current;
    if (tilt && !snap) {
      tilt.rotation.y += (anim.handX * 0.3 - tilt.rotation.y) * k;
      tilt.rotation.x += (-anim.handY * 0.22 - tilt.rotation.x) * k;
      tilt.position.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.055;
    }

    const zoom = 1 + anim.handPinch * 0.2;
    const pop = 1 + showcase.pulse * 0.14;
    g.scale.setScalar(showcase.progress * zoom * pop * 1.05);

    // 辉光呼吸
    if (glowMatRef.current) {
      glowMatRef.current.opacity =
        showcase.progress * (0.3 + showcase.pulse * 0.22 + Math.sin(state.clock.elapsedTime * 2) * 0.035);
    }
    if (photoMatRef.current) {
      photoMatRef.current.opacity = Math.min(1, showcase.progress * 1.6);
    }
  });

  return (
    <group ref={groupRef} visible={false} renderOrder={20}>
      <group ref={tiltRef}>
        {/* 金色柔光晕 → Bloom 光晕 */}
        <mesh position={[0, 0, -0.16]} renderOrder={20}>
          <planeGeometry args={[3.9, 4.7]} />
          <meshBasicMaterial
            ref={glowMatRef}
            map={getGlowTexture()}
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {/* 金色细边（奢华勾勒） */}
        <mesh position={[0, 0, -0.032]} renderOrder={20}>
          <planeGeometry args={[2.15, 2.67]} />
          <meshStandardMaterial
            color="#d8ae4f"
            metalness={1}
            roughness={0.26}
            emissive="#7a5a14"
            emissiveIntensity={0.55}
          />
        </mesh>
        {/* 拍立得相纸白框背衬 */}
        <mesh position={[0, 0, -0.015]} renderOrder={21}>
          <planeGeometry args={[2.09, 2.61]} />
          <meshStandardMaterial color="#f9f5ea" roughness={0.88} metalness={0.02} />
        </mesh>
        {/* 展示照片（拍立得纹理：照片 + 题字） */}
        <mesh renderOrder={22}>
          <planeGeometry args={[2.0, 2.5]} />
          <meshStandardMaterial
            ref={photoMatRef}
            transparent
            opacity={1}
            roughness={0.72}
            metalness={0.06}
            emissive="#241705"
            emissiveIntensity={0.32}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
