import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * 🎅 圣诞老人驾驯鹿雪橇 —— 绕圣诞树螺旋升降飞行。
 * 造型参考经典红色雪橇：金色卷边滑板、礼物袋、红项圈金铃铛、大鹿角。
 * 全部由基础几何体拼装（无外部模型）。
 */

const SLEIGH_RED = '#d8232a';
const SLEIGH_RED_DEEP = '#a5121c';
const GOLD = '#e8b64c';
const SACK = '#b58a5e';
const SUIT_RED = '#cf1f2c';
const WHITE = '#fff8f0';
const SKIN = '#f2c7a0';
const FUR = '#a89078';
const FUR_LIGHT = '#c9b294';
const HOOF = '#4a2f1c';
const ANTLER = '#8a6238';

/** 金色卷曲装饰（滑板前端、靠背顶部的涡卷） */
function GoldCurl({
  position,
  rotation,
  radius = 0.26,
  arc = Math.PI * 1.35,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  radius?: number;
  arc?: number;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <torusGeometry args={[radius, radius * 0.2, 8, 20, arc]} />
      <meshStandardMaterial color={GOLD} metalness={1} roughness={0.26} />
    </mesh>
  );
}

/** 驯鹿（面向 +z 奔跑方向） */
function Reindeer({ position, phase }: { position: [number, number, number]; phase: number }) {
  const legRefs = useRef<THREE.Group[]>([]);
  const bodyRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < legRefs.current.length; i++) {
      const leg = legRefs.current[i];
      if (leg) leg.rotation.x = Math.sin(t * 5.2 + phase + (i % 2) * Math.PI) * 0.58;
    }
    if (bodyRef.current) {
      bodyRef.current.position.y = Math.sin(t * 2.2 + phase) * 0.04;
      bodyRef.current.rotation.x = Math.sin(t * 1.7 + phase) * 0.04;
    }
  });

  const legs: [number, number][] = [
    [-0.2, 0.46],
    [0.2, 0.46],
    [-0.21, -0.48],
    [0.21, -0.48],
  ];

  return (
    <group position={position}>
      <group ref={bodyRef}>
        {/* 身体 */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.31, 0.72, 6, 16]} />
          <meshStandardMaterial color={FUR} roughness={0.82} />
        </mesh>
        {/* 臀部 / 胸部 */}
        <mesh position={[0, 0.04, -0.48]}>
          <sphereGeometry args={[0.35, 14, 12]} />
          <meshStandardMaterial color={FUR} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.02, 0.42]}>
          <sphereGeometry args={[0.31, 14, 12]} />
          <meshStandardMaterial color={FUR_LIGHT} roughness={0.85} />
        </mesh>

        {/* 颈 */}
        <mesh position={[0, 0.34, 0.62]} rotation={[0.62, 0, 0]} castShadow>
          <capsuleGeometry args={[0.175, 0.42, 6, 12]} />
          <meshStandardMaterial color={FUR} roughness={0.82} />
        </mesh>

        {/* 头 */}
        <group position={[0, 0.72, 0.92]} rotation={[0.22, 0, 0]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.185, 0.2, 6, 14]} />
            <meshStandardMaterial color={FUR} roughness={0.82} />
          </mesh>
          {/* 鼻口 */}
          <mesh position={[0, -0.045, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.115, 0.14, 5, 12]} />
            <meshStandardMaterial color={FUR_LIGHT} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.04, 0.38]}>
            <sphereGeometry args={[0.072, 12, 10]} />
            <meshStandardMaterial color="#3a2415" roughness={0.42} />
          </mesh>
          {/* 眼睛（带高光） */}
          {[-0.1, 0.1].map((x) => (
            <group key={x} position={[x, 0.1, 0.17]}>
              <mesh>
                <sphereGeometry args={[0.042, 10, 8]} />
                <meshStandardMaterial color="#241608" roughness={0.25} />
              </mesh>
              <mesh position={[x > 0 ? 0.014 : -0.014, 0.014, 0.032]}>
                <sphereGeometry args={[0.013, 6, 6]} />
                <meshStandardMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.35} />
              </mesh>
            </group>
          ))}
          {/* 耳朵 */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.185, 0.11, -0.04]} rotation={[0, 0, side * -1.05]}>
              <coneGeometry args={[0.058, 0.16, 8]} />
              <meshStandardMaterial color={FUR} roughness={0.85} />
            </mesh>
          ))}
          {/* 大鹿角（主梁 + 三叉） */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.125, 0.17, -0.03]} rotation={[0.1, 0, side * -0.42]} scale={1.4}>
              <mesh rotation={[-0.25, 0, 0]}>
                <cylinderGeometry args={[0.028, 0.042, 0.62, 8]} />
                <meshStandardMaterial color={ANTLER} roughness={0.72} />
              </mesh>
              <mesh position={[side * 0.1, 0.2, 0.13]} rotation={[0.75, 0, side * -0.75]}>
                <cylinderGeometry args={[0.018, 0.028, 0.3, 8]} />
                <meshStandardMaterial color={ANTLER} roughness={0.72} />
              </mesh>
              <mesh position={[side * -0.075, 0.31, 0.1]} rotation={[0.55, 0, side * 0.62]}>
                <cylinderGeometry args={[0.016, 0.026, 0.26, 8]} />
                <meshStandardMaterial color={ANTLER} roughness={0.72} />
              </mesh>
              <mesh position={[side * 0.045, 0.44, -0.03]} rotation={[-0.25, 0, side * 0.28]}>
                <cylinderGeometry args={[0.014, 0.023, 0.24, 8]} />
                <meshStandardMaterial color={ANTLER} roughness={0.72} />
              </mesh>
            </group>
          ))}
          {/* 红项圈 + 金铃铛 */}
          <mesh position={[0, -0.19, -0.02]} rotation={[Math.PI / 2 + 0.25, 0, 0]}>
            <torusGeometry args={[0.2, 0.048, 8, 20]} />
            <meshStandardMaterial color={SLEIGH_RED} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.32, 0.12]}>
            <sphereGeometry args={[0.075, 12, 10]} />
            <meshStandardMaterial color={GOLD} metalness={1} roughness={0.28} emissive="#5c4310" emissiveIntensity={0.6} />
          </mesh>
        </group>

        {/* 尾巴 */}
        <mesh position={[0, 0.28, -0.78]} rotation={[0.7, 0, 0]}>
          <capsuleGeometry args={[0.075, 0.12, 4, 8]} />
          <meshStandardMaterial color={FUR_LIGHT} roughness={0.9} />
        </mesh>
        {/* 胸前红缰带 */}
        <mesh position={[0, 0.34, 0.5]} rotation={[0.62, 0, 0]}>
          <boxGeometry args={[0.42, 0.07, 0.28]} />
          <meshStandardMaterial color={SLEIGH_RED} roughness={0.5} />
        </mesh>
      </group>

      {/* 四条腿（奔跑摆动，髋部为轴） */}
      {legs.map(([x, z], i) => (
        <group
          key={i}
          position={[x, z > 0 ? 0.1 : 0.14, z]}
          ref={(el) => {
            if (el) legRefs.current[i] = el;
          }}
        >
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.085, 0.065, 0.46, 8]} />
            <meshStandardMaterial color={FUR} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.58, 0.02]}>
            <cylinderGeometry args={[0.055, 0.048, 0.34, 8]} />
            <meshStandardMaterial color={FUR} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.77, 0.05]}>
            <cylinderGeometry args={[0.062, 0.055, 0.12, 8]} />
            <meshStandardMaterial color={HOOF} roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 雪橇 + 圣诞老人 + 礼物袋（面向 +z） */
function SleighAndSanta() {
  const santaRef = useRef<THREE.Group>(null);
  const waveRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (santaRef.current) {
      santaRef.current.rotation.z = Math.sin(t * 1.6) * 0.055;
      santaRef.current.position.y = 0.78 + Math.sin(t * 2.1) * 0.028;
    }
    // 挥手打招呼
    if (waveRef.current) {
      waveRef.current.rotation.z = 0.12 + Math.sin(t * 3.2) * 0.34;
    }
  });

  return (
    <group position={[0, 0, -1.35]}>
      {/* ── 金色滑板（前后卷曲）────────────────────────── */}
      {[-0.52, 0.52].map((x) => (
        <group key={x}>
          <mesh position={[x, -0.46, 0.08]} castShadow>
            <boxGeometry args={[0.075, 0.075, 2.5]} />
            <meshStandardMaterial color={GOLD} metalness={1} roughness={0.26} />
          </mesh>
          <GoldCurl position={[x, -0.26, 1.33]} rotation={[0, Math.PI / 2, 0]} radius={0.27} />
          <GoldCurl position={[x, -0.3, -1.12]} rotation={[0, Math.PI / 2, 0]} radius={0.19} arc={Math.PI * 1.1} />
          {/* 滑板与车身的支柱 */}
          {[-0.75, 0, 0.75].map((z) => (
            <mesh key={z} position={[x, -0.28, z]}>
              <cylinderGeometry args={[0.035, 0.035, 0.34, 8]} />
              <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}

      {/* ── 红色雪橇车身 ───────────────────────────────── */}
      <mesh position={[0, 0.12, -0.05]} castShadow>
        <boxGeometry args={[1.12, 0.62, 2.0]} />
        <meshStandardMaterial color={SLEIGH_RED} roughness={0.4} metalness={0.1} />
      </mesh>
      {/* 车身金边 */}
      <mesh position={[0, 0.45, -0.05]}>
        <boxGeometry args={[1.18, 0.07, 2.06]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.24} emissive="#5c4310" emissiveIntensity={0.5} />
      </mesh>
      {/* 侧面金色涡卷 */}
      {[-1, 1].map((side) => (
        <GoldCurl
          key={side}
          position={[side * 0.585, 0.3, 0.15]}
          rotation={[0, side > 0 ? 0 : Math.PI, 0]}
          radius={0.2}
          arc={Math.PI * 1.25}
        />
      ))}
      {/* 车头上扬弧面 + 卷曲 */}
      <mesh position={[0, 0.42, 1.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 1.12, 18, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={SLEIGH_RED} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.66, 1.14]}>
        <boxGeometry args={[1.18, 0.07, 0.1]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.24} />
      </mesh>

      {/* 靠背（深红 + 金顶卷曲） */}
      <mesh position={[0, 0.72, -1.02]} castShadow>
        <boxGeometry args={[1.12, 0.95, 0.16]} />
        <meshStandardMaterial color={SLEIGH_RED_DEEP} roughness={0.42} />
      </mesh>
      <mesh position={[0, 1.2, -1.02]}>
        <boxGeometry args={[1.18, 0.08, 0.2]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.24} />
      </mesh>
      <GoldCurl position={[0, 1.32, -1.02]} rotation={[0, Math.PI / 2, 0]} radius={0.17} arc={Math.PI * 1.3} />

      {/* 座垫 */}
      <mesh position={[0, 0.5, -0.42]}>
        <boxGeometry args={[0.98, 0.16, 1.05]} />
        <meshStandardMaterial color={SLEIGH_RED_DEEP} roughness={0.55} />
      </mesh>

      {/* ── 礼物袋（溢出的礼物堆）────────────────────────── */}
      <mesh position={[0, 0.85, -1.05]} castShadow>
        <sphereGeometry args={[0.52, 16, 14]} />
        <meshStandardMaterial color={SACK} roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.22, -1.0]} rotation={[0.35, 0, 0]}>
        <torusGeometry args={[0.26, 0.075, 8, 18]} />
        <meshStandardMaterial color={SACK} roughness={0.85} />
      </mesh>
      {[
        { p: [-0.28, 1.3, -1.12] as [number, number, number], c: '#c22430', r: 0.35, s: 0.24 },
        { p: [0.02, 1.42, -1.02] as [number, number, number], c: '#2c7a4d', r: -0.3, s: 0.26 },
        { p: [0.3, 1.28, -1.16] as [number, number, number], c: GOLD, r: 0.55, s: 0.22 },
        { p: [-0.1, 1.18, -1.32] as [number, number, number], c: '#7a4fc0', r: -0.5, s: 0.2 },
        { p: [0.22, 1.12, -0.86] as [number, number, number], c: '#2f6fd0', r: 0.25, s: 0.19 },
        { p: [-0.32, 1.05, -0.82] as [number, number, number], c: '#e06a9a', r: -0.2, s: 0.18 },
      ].map((g, i) => (
        <group key={i} position={g.p} rotation={[g.r * 0.6, g.r, g.r * 0.4]}>
          <mesh castShadow>
            <boxGeometry args={[g.s, g.s, g.s]} />
            <meshStandardMaterial color={g.c} roughness={0.5} metalness={0.15} />
          </mesh>
          <mesh>
            <boxGeometry args={[g.s * 1.06, g.s * 0.2, g.s * 1.06]} />
            <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* ── 圣诞老人 ─────────────────────────────────── */}
      <group ref={santaRef} position={[0, 0.78, -0.28]}>
        {/* 身体 + 大肚子 */}
        <mesh castShadow>
          <sphereGeometry args={[0.34, 18, 16]} />
          <meshStandardMaterial color={SUIT_RED} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.12, 0.08]}>
          <sphereGeometry args={[0.3, 16, 14]} />
          <meshStandardMaterial color={SUIT_RED} roughness={0.5} />
        </mesh>
        {/* 白色毛边（下摆 + 前襟） */}
        <mesh position={[0, -0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.29, 0.06, 8, 22]} />
          <meshStandardMaterial color={WHITE} roughness={0.95} />
        </mesh>
        <mesh position={[0, -0.05, 0.32]}>
          <boxGeometry args={[0.075, 0.5, 0.03]} />
          <meshStandardMaterial color={WHITE} roughness={0.95} />
        </mesh>
        {/* 腰带 + 金扣 */}
        <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.3, 0.052, 8, 22]} />
          <meshStandardMaterial color="#1c1309" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.1, 0.315]}>
          <boxGeometry args={[0.135, 0.11, 0.035]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.22} />
        </mesh>

        {/* 头（放大更可爱） */}
        <group position={[0, 0.5, 0.05]} scale={1.14}>
          <mesh castShadow>
            <sphereGeometry args={[0.205, 18, 16]} />
            <meshStandardMaterial color={SKIN} roughness={0.72} />
          </mesh>
          {/* 大胡子 */}
          <mesh position={[0, -0.13, 0.115]}>
            <sphereGeometry args={[0.175, 14, 12]} />
            <meshStandardMaterial color={WHITE} roughness={0.95} />
          </mesh>
          {[-0.13, 0.13].map((x) => (
            <mesh key={x} position={[x, -0.06, 0.115]}>
              <sphereGeometry args={[0.105, 12, 10]} />
              <meshStandardMaterial color={WHITE} roughness={0.95} />
            </mesh>
          ))}
          {/* 胡子 */}
          {[-0.062, 0.062].map((x) => (
            <mesh key={x} position={[x, -0.005, 0.205]} rotation={[0, 0, x > 0 ? -0.5 : 0.5]}>
              <capsuleGeometry args={[0.036, 0.07, 4, 8]} />
              <meshStandardMaterial color={WHITE} roughness={0.95} />
            </mesh>
          ))}
          {/* 鼻子 / 眼睛 / 眉毛 / 腮红 */}
          <mesh position={[0, 0.02, 0.225]}>
            <sphereGeometry args={[0.052, 12, 10]} />
            <meshStandardMaterial color="#e8927c" roughness={0.55} />
          </mesh>
          {[-0.082, 0.082].map((x) => (
            <mesh key={x} position={[x, 0.085, 0.185]}>
              <sphereGeometry args={[0.028, 10, 8]} />
              <meshStandardMaterial color="#241608" roughness={0.3} />
            </mesh>
          ))}
          {[-0.088, 0.088].map((x) => (
            <mesh key={x} position={[x, 0.135, 0.175]} rotation={[0, 0, x > 0 ? -0.35 : 0.35]}>
              <capsuleGeometry args={[0.019, 0.05, 4, 8]} />
              <meshStandardMaterial color={WHITE} roughness={0.95} />
            </mesh>
          ))}
          {[-0.135, 0.135].map((x) => (
            <mesh key={x} position={[x, 0.02, 0.16]}>
              <sphereGeometry args={[0.055, 10, 8]} />
              <meshStandardMaterial color="#e8836c" roughness={0.6} />
            </mesh>
          ))}
          {/* 红帽子（后垂）+ 白帽檐 + 绒球 */}
          <mesh position={[0, 0.2, -0.03]} rotation={[0.55, 0, -0.14]}>
            <coneGeometry args={[0.185, 0.42, 14]} />
            <meshStandardMaterial color={SUIT_RED} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.175, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.195, 0.062, 8, 20]} />
            <meshStandardMaterial color={WHITE} roughness={0.95} />
          </mesh>
          <mesh position={[-0.1, 0.38, -0.24]}>
            <sphereGeometry args={[0.085, 12, 12]} />
            <meshStandardMaterial color={WHITE} roughness={0.95} />
          </mesh>
        </group>

        {/* 右臂（前伸执缰）+ 白袖口 + 红手套 */}
        <group>
          <mesh position={[0.315, 0.16, 0.18]} rotation={[1.2, 0, -0.38]} castShadow>
            <capsuleGeometry args={[0.105, 0.26, 5, 12]} />
            <meshStandardMaterial color={SUIT_RED} roughness={0.5} />
          </mesh>
          <mesh position={[0.385, -0.02, 0.42]} rotation={[1.2, 0, -0.38]}>
            <torusGeometry args={[0.095, 0.038, 8, 16]} />
            <meshStandardMaterial color={WHITE} roughness={0.95} />
          </mesh>
          <mesh position={[0.415, -0.1, 0.54]}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshStandardMaterial color={SLEIGH_RED_DEEP} roughness={0.55} />
          </mesh>
        </group>

        {/* 左臂（挥手打招呼 👋） */}
        <group ref={waveRef} position={[-0.3, 0.3, 0.02]}>
          <mesh position={[0, 0.15, 0]} rotation={[0, 0, 0.3]} castShadow>
            <capsuleGeometry args={[0.105, 0.26, 5, 12]} />
            <meshStandardMaterial color={SUIT_RED} roughness={0.5} />
          </mesh>
          <mesh position={[-0.065, 0.33, 0]} rotation={[0, 0, 0.3]}>
            <torusGeometry args={[0.095, 0.038, 8, 16]} />
            <meshStandardMaterial color={WHITE} roughness={0.95} />
          </mesh>
          <mesh position={[-0.1, 0.44, 0]}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshStandardMaterial color={SLEIGH_RED_DEEP} roughness={0.55} />
          </mesh>
        </group>

        {/* 腿 + 黑靴子 */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 0.19, -0.42, 0.18]} rotation={[1.32, 0, 0]} castShadow>
              <capsuleGeometry args={[0.125, 0.28, 5, 12]} />
              <meshStandardMaterial color={SUIT_RED} roughness={0.5} />
            </mesh>
            <mesh position={[side * 0.2, -0.56, 0.48]}>
              <boxGeometry args={[0.155, 0.135, 0.3]} />
              <meshStandardMaterial color="#1c1309" roughness={0.42} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** 整体：绕树螺旋升降的雪橇队 */
export default function SantaSleigh() {
  const orbitRef = useRef<THREE.Group>(null);
  const bobRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // 环绕
    if (orbitRef.current) orbitRef.current.rotation.y = -t * 0.2;

    if (bobRef.current) {
      // 螺旋升降：盘旋着从下到上、再从上到下
      const climbPhase = t * 0.14;
      const climb = Math.sin(climbPhase);
      bobRef.current.position.y = 4.9 + climb * 2.0;
      // 半径轻微呼吸，路径紧凑灵动
      bobRef.current.position.x = 5.95 + Math.sin(t * 0.11) * 0.5;
      // 爬升时抬头、俯冲时低头
      bobRef.current.rotation.x = -Math.cos(climbPhase) * 0.22;
      bobRef.current.rotation.z = Math.sin(t * 0.5) * 0.09;
      bobRef.current.rotation.y = Math.sin(t * 0.11) * 0.22;
    }
  });

  return (
    <group ref={orbitRef}>
      <group ref={bobRef} position={[7.2, 5, 0]} scale={0.58}>
        {/* 两头驯鹿在前（面向 +z 即飞行方向） */}
        <Reindeer position={[-0.5, -0.15, 1.75]} phase={0} />
        <Reindeer position={[0.5, -0.15, 3.15]} phase={1.9} />
        {/* 雪橇与圣诞老人在后 */}
        <SleighAndSanta />
        {/* 缰绳（从圣诞老人手中到驯鹿项圈） */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.42, 0.5, 0.45]} rotation={[Math.PI / 2 + 0.1, 0, side * 0.03]}>
            <cylinderGeometry args={[0.018, 0.018, 3.6, 6]} />
            <meshStandardMaterial color="#8a5a2c" roughness={0.6} metalness={0.2} />
          </mesh>
        ))}
        {/* 雪橇暖光（低而远，避免直射圣诞老人的头） */}
        <pointLight color="#ffcf8a" intensity={5.5} distance={7} decay={2} position={[0, -0.35, -2.1]} />
      </group>
    </group>
  );
}
