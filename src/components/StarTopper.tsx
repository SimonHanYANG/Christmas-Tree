import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { elementProgress } from '../state/anim';
import { TREE, coneRadiusAt } from '../lib/tree';

const FORMED_POS = new THREE.Vector3(0, TREE.height + 0.42, 0);
const CHAOS_POS = new THREE.Vector3(6.2, 9.2, -4.6);

/** 五角星顶饰 —— 高光金 + 强自发光（Bloom 的皇冠）。 */
export default function StarTopper() {
  const groupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    const spikes = 5;
    const outer = 0.56;
    const inner = 0.245;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.038,
      bevelSize: 0.042,
      bevelSegments: 3,
    });
    geo.center();
    return geo;
  }, []);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const eased = elementProgress(0.42);
    const inv = 1 - eased;

    g.position.set(
      CHAOS_POS.x * inv + FORMED_POS.x * eased + Math.sin(t * 0.6) * 1.4 * inv,
      CHAOS_POS.y * inv + FORMED_POS.y * eased + Math.cos(t * 0.5) * 1.1 * inv,
      CHAOS_POS.z * inv + FORMED_POS.z * eased + Math.sin(t * 0.45) * 1.4 * inv,
    );

    // 混沌中翻滚，成树后缓慢自转
    g.rotation.y = t * (0.25 + inv * 1.1);
    g.rotation.z = Math.sin(t * 0.5) * (0.12 + inv * 0.7);
    g.rotation.x = Math.sin(t * 0.36) * (0.1 + inv * 0.55);

    const pulse = 1 + Math.sin(t * 1.8) * 0.08;
    g.scale.setScalar((0.92 + eased * 0.12) * pulse);

    if (lightRef.current) {
      lightRef.current.intensity = 22 + Math.sin(t * 1.8) * 5 + eased * 10;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial
          color="#e9b845"
          metalness={1}
          roughness={0.22}
          emissive="#c07f18"
          emissiveIntensity={0.72}
          envMapIntensity={1.7}
        />
      </mesh>
      <pointLight ref={lightRef} color="#ffd27a" intensity={24} distance={16} decay={2} />
    </group>
  );
}

/** 供地面阴影参考的树干（隐藏在树冠内）。 */
export function Trunk() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const eased = elementProgress(0.85);
    g.scale.setScalar(0.2 + eased * 0.8);
  });

  return (
    <group ref={ref} position={[0, TREE.trunkHeight / 2, 0]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.46, TREE.trunkHeight, 18]} />
        <meshStandardMaterial color="#2b1c0c" roughness={0.85} metalness={0.15} />
      </mesh>
      {/* 金色树裙 */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[1.15, 1.42, 0.09, 42]} />
        <meshStandardMaterial
          color="#c99a3a"
          metalness={0.9}
          roughness={0.32}
          emissive="#4a3308"
          emissiveIntensity={0.5}
        />
      </mesh>
    </group>
  );
}

/** 圣诞树体积参考（供 UI 计算，非渲染）。 */
export const treeEnvelopeRadius = coneRadiusAt(0);
