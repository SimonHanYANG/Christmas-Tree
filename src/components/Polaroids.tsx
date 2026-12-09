import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { elementProgress, openShowcase, showcase } from '../state/anim';
import { buildPolaroidData, type PolaroidDatum } from '../lib/tree';
import { getPolaroidTexture } from '../lib/polaroidArt';
import { PHOTO_COUNT, PHOTO_URLS } from '../lib/photos';

interface PolaroidRefs {
  group: THREE.Group | null;
}

/**
 * 拍立得照片装饰 —— 真实品牌照片宝丽来相片，
 * FORMED 时如花环般缠绕树身，CHAOS 时四散翻飞。
 * 点击任意相片可在视点前打开展示大图。
 */
export default function Polaroids() {
  const refs = useRef<PolaroidRefs[]>([]);
  const data = useMemo(() => buildPolaroidData(PHOTO_COUNT), []);
  const scales = useRef<number[]>(new Array(PHOTO_COUNT).fill(1));

  const textures = useMemo(
    () => data.map((d, i) => getPolaroidTexture(i, d.caption, d.art, PHOTO_URLS[i])),
    [data],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    for (let i = 0; i < data.length; i++) {
      const g = refs.current[i]?.group;
      if (!g) continue;
      const d: PolaroidDatum = data[i];
      const eased = elementProgress(d.weight);
      const inv = 1 - eased;
      const phase = d.phase * Math.PI * 2;

      // 混沌漂移
      const driftX = Math.sin(t * 0.42 + phase * 2) * 1.1;
      const driftY = Math.cos(t * 0.33 + phase * 3) * 0.9;
      const driftZ = Math.sin(t * 0.37 + phase) * 1.1;

      const cx = d.chaos[0] + driftX * inv;
      const cy = d.chaos[1] + driftY * inv;
      const cz = d.chaos[2] + driftZ * inv;

      // 成树时的轻微呼吸摆动
      const bob = Math.sin(t * 0.75 + phase) * 0.04;

      g.position.set(
        cx + (d.target[0] - cx) * eased,
        cy + (d.target[1] + bob - cy) * eased,
        cz + (d.target[2] - cz) * eased,
      );

      // 混沌翻滚 → 目标朝向（面向观者）
      g.rotation.set(
        d.targetRotation[0] * eased + d.chaosSpin[0] * (t * 0.28 + phase) * inv,
        d.targetRotation[1] * eased + d.chaosSpin[1] * (t * 0.24 + phase * 1.4) * inv,
        d.targetRotation[2] * eased + d.chaosSpin[2] * (t * 0.3 + phase * 0.8) * inv,
      );

      // 展示中的相片：树上的原框轻轻隐退
      const targetScale = showcase.index === i ? 0.62 : 1;
      scales.current[i] += (targetScale - scales.current[i]) * 0.12;
      g.scale.setScalar(scales.current[i]);
    }
  });

  return (
    <group>
      {data.map((_d, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = { group: el };
          }}
        >
          {/* 金色细边 → Bloom 勾勒相片轮廓 */}
          <mesh position={[0, 0, -0.016]}>
            <planeGeometry args={[1.03, 1.25]} />
            <meshStandardMaterial
              color="#d8ae4f"
              metalness={1}
              roughness={0.28}
              emissive="#6b4c12"
              emissiveIntensity={0.5}
            />
          </mesh>
          {/* 拍立得相纸白框背衬 */}
          <mesh position={[0, 0, -0.008]}>
            <planeGeometry args={[0.98, 1.2]} />
            <meshStandardMaterial color="#f7f2e6" roughness={0.9} metalness={0.02} />
          </mesh>
          {/* 相纸（照片 + 题字） */}
          <mesh
            onClick={(e) => {
              e.stopPropagation();
              openShowcase(i);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <planeGeometry args={[0.92, 1.14]} />
            <meshStandardMaterial
              map={textures[i]}
              roughness={0.82}
              metalness={0.05}
              side={THREE.DoubleSide}
              emissive="#241705"
              emissiveIntensity={0.24}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
