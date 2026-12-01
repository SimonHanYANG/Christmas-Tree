import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { anim, elementProgress } from '../state/anim';
import { buildOrnamentData, type OrnamentDatum } from '../lib/tree';

const GIFT_COUNT = 120;
const BALL_COUNT = 170;
const LIGHT_COUNT = 820;

const dummy = new THREE.Object3D();
const color = new THREE.Color();

/**
 * 丝滑归位：ChaosPosition ⇄ TargetPosition 的逐实例插值。
 * weight 决定物理推力 —— 礼盒（重）迟缓滞后，点灯（极轻）瞬间响应。
 */
function applyInstance(
  mesh: THREE.InstancedMesh,
  data: OrnamentDatum,
  index: number,
  elapsed: number,
  pop = 1,
): void {
  const eased = elementProgress(data.weight);
  const inv = 1 - eased;
  const phase = data.phase * Math.PI * 2;

  // ── 位置：混沌漂移 → 树上目标 ──────────────────────────
  const driftX = Math.sin(elapsed * 0.5 + phase * 2) * 0.55;
  const driftY = Math.cos(elapsed * 0.38 + phase * 3) * 0.5;
  const driftZ = Math.sin(elapsed * 0.44 + phase) * 0.55;

  const cx = data.chaos[0] + driftX * inv;
  const cy = data.chaos[1] + driftY * inv;
  const cz = data.chaos[2] + driftZ * inv;

  const sway = Math.sin(elapsed * 0.8 + data.target[1] * 0.5 + phase) * 0.02;

  dummy.position.set(
    cx + (data.target[0] + sway - cx) * eased,
    cy + (data.target[1] - cy) * eased,
    cz + (data.target[2] + sway * 0.6 - cz) * eased,
  );

  // ── 旋转：混沌翻滚 → 树上静置 ──────────────────────────
  const tumble = elapsed * 0.32;
  dummy.rotation.set(
    data.rotation[0] * eased + data.chaosSpin[0] * (tumble + phase) * inv,
    data.rotation[1] * eased + data.chaosSpin[1] * (tumble + phase * 1.3) * inv,
    data.rotation[2] * eased + data.chaosSpin[2] * (tumble + phase * 0.7) * inv,
  );

  // ── 缩放：归位瞬间轻微"弹出" ───────────────────────────
  const bulge = 1 + Math.sin(eased * Math.PI) * 0.18 * pop;
  dummy.scale.setScalar(data.scale * bulge);
  dummy.updateMatrix();

  mesh.setMatrixAt(index, dummy.matrix);
}

function paint(mesh: THREE.InstancedMesh, data: OrnamentDatum[]): void {
  data.forEach((d, i) => {
    color.setRGB(d.color[0], d.color[1], d.color[2], THREE.SRGBColorSpace);
    mesh.setColorAt(i, color);
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export default function Ornaments() {
  const giftRef = useRef<THREE.InstancedMesh>(null);
  const ribbonARef = useRef<THREE.InstancedMesh>(null);
  const ribbonBRef = useRef<THREE.InstancedMesh>(null);
  const ballRef = useRef<THREE.InstancedMesh>(null);
  const lightRef = useRef<THREE.InstancedMesh>(null);

  const gifts = useMemo(() => buildOrnamentData(GIFT_COUNT, 'gift', 1001), []);
  const balls = useMemo(() => buildOrnamentData(BALL_COUNT, 'ball', 2002), []);
  const lights = useMemo(() => buildOrnamentData(LIGHT_COUNT, 'light', 3003), []);

  useLayoutEffect(() => {
    for (const mesh of [giftRef.current, ribbonARef.current, ribbonBRef.current, ballRef.current, lightRef.current]) {
      if (mesh) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    if (giftRef.current) paint(giftRef.current, gifts);
    if (ballRef.current) paint(ballRef.current, balls);
    if (lightRef.current) paint(lightRef.current, lights);
  }, [gifts, balls, lights]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    anim.elapsed = t;

    if (giftRef.current && ribbonARef.current && ribbonBRef.current) {
      for (let i = 0; i < gifts.length; i++) {
        applyInstance(giftRef.current, gifts[i], i, t);
        applyInstance(ribbonARef.current, gifts[i], i, t, 0.001);
        applyInstance(ribbonBRef.current, gifts[i], i, t, 0.001);
      }
      giftRef.current.instanceMatrix.needsUpdate = true;
      ribbonARef.current.instanceMatrix.needsUpdate = true;
      ribbonBRef.current.instanceMatrix.needsUpdate = true;
    }

    if (ballRef.current) {
      for (let i = 0; i < balls.length; i++) applyInstance(ballRef.current, balls[i], i, t);
      ballRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lightRef.current) {
      for (let i = 0; i < lights.length; i++) applyInstance(lightRef.current, lights[i], i, t);
      lightRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ── 礼物盒（重·lag） ─────────────────────────────── */}
      <instancedMesh ref={giftRef} args={[undefined, undefined, GIFT_COUNT]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial
          roughness={0.32}
          metalness={0.55}
          clearcoat={0.85}
          clearcoatRoughness={0.22}
          envMapIntensity={1.25}
        />
      </instancedMesh>

      {/* ── 金色缎带 ×2（高光金，辉光来源） ────────────────── */}
      <instancedMesh ref={ribbonARef} args={[undefined, undefined, GIFT_COUNT]}>
        <boxGeometry args={[0.22, 1.045, 1.045]} />
        <meshStandardMaterial
          color="#e8bd5c"
          metalness={1}
          roughness={0.2}
          emissive="#7a5a14"
          emissiveIntensity={0.85}
          envMapIntensity={1.6}
        />
      </instancedMesh>
      <instancedMesh ref={ribbonBRef} args={[undefined, undefined, GIFT_COUNT]}>
        <boxGeometry args={[1.045, 1.045, 0.22]} />
        <meshStandardMaterial
          color="#e8bd5c"
          metalness={1}
          roughness={0.2}
          emissive="#7a5a14"
          emissiveIntensity={0.85}
          envMapIntensity={1.6}
        />
      </instancedMesh>

      {/* ── 彩球（轻·金属反射） ───────────────────────────── */}
      <instancedMesh ref={ballRef} args={[undefined, undefined, BALL_COUNT]} castShadow>
        <sphereGeometry args={[1, 22, 16]} />
        <meshStandardMaterial
          metalness={1}
          roughness={0.14}
          envMapIntensity={1.5}
          emissive="#1a1206"
          emissiveIntensity={0.35}
        />
      </instancedMesh>

      {/* ── 点缀灯光（极轻·Bloom 主力） ───────────────────── */}
      <instancedMesh ref={lightRef} args={[undefined, undefined, LIGHT_COUNT]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
