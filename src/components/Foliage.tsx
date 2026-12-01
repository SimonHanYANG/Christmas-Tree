import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { anim, elementProgress } from '../state/anim';
import { buildFoliageData } from '../lib/tree';

const COUNT = 30000;

/**
 * 针叶系统 —— THREE.Points + 自定义 ShaderMaterial。
 * 每颗粒子携带 aChaos（球形随机坐标）与 position（圆锥目标坐标），
 * 由 uProgress 在顶点着色器中插值，实现 CHAOS ⇄ FORMED 的丝滑变形。
 */
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;
  uniform float uSize;

  attribute vec3 aChaos;
  attribute float aScale;
  attribute float aPhase;
  attribute float aWeight;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vEnergy;

  void main() {
    // 双坐标系统：按"物理推力权重"错峰插值（重的慢、轻的快）
    float spread = 0.32;
    float local = clamp((uProgress - aWeight * spread) / (1.0 - spread), 0.0, 1.0);
    float eased = local * local * local * (local * (local * 6.0 - 15.0) + 10.0);

    float phase = aPhase * 6.2831853;

    // CHAOS：球形空间内漂浮、翻涌
    vec3 chaos = aChaos;
    float drift = 1.0 - eased * 0.9;
    chaos += vec3(
      sin(uTime * 0.55 + phase * 2.0),
      cos(uTime * 0.42 + phase * 3.1),
      sin(uTime * 0.48 + phase * 1.7)
    ) * (0.7 + aPhase * 1.4) * drift;

    // FORMED：树冠轻微摇曳（呼吸感）
    vec3 target = position;
    float sway = sin(uTime * 0.9 + position.y * 0.55 + phase) * (0.035 + position.y * 0.004);
    target.x += sway;
    target.z += sway * 0.62;
    target.y += sin(uTime * 0.7 + phase) * 0.02;

    vec3 pos = mix(chaos, target, eased);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = uSize * aScale * (0.82 + eased * 0.32 + sin(uTime * 1.6 + phase) * 0.06);
    // 尺寸上限：防止混沌态中近景粒子膨胀成巨大光斑
    gl_PointSize = min(size * uPixelRatio * (34.0 / max(0.5, -mvPosition.z)), 22.0 * uPixelRatio);

    vColor = aColor;
    vEnergy = (1.0 - eased) * 0.5 + 0.15;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vEnergy;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float alpha = smoothstep(0.5, 0.06, d);
    float core = smoothstep(0.26, 0.0, d);

    // 核心高亮 → Bloom 拾取金色光晕
    vec3 color = vColor * (0.85 + vEnergy * 0.5) + core * (0.38 + vEnergy * 0.62) * vec3(1.0, 0.86, 0.55);

    gl_FragColor = vec4(color, alpha * 0.92);
    #include <colorspace_fragment>
  }
`;

export default function Foliage() {
  const gl = useThree((s) => s.gl);
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const data = buildFoliageData(COUNT);

    const position = new Float32Array(COUNT * 3);
    const aChaos = new Float32Array(COUNT * 3);
    const aScale = new Float32Array(COUNT);
    const aPhase = new Float32Array(COUNT);
    const aWeight = new Float32Array(COUNT);
    const aColor = new Float32Array(COUNT * 3);

    for (let i = 0; i < COUNT; i++) {
      const d = data[i];
      position[i * 3] = d.target[0];
      position[i * 3 + 1] = d.target[1];
      position[i * 3 + 2] = d.target[2];

      aChaos[i * 3] = d.chaos[0];
      aChaos[i * 3 + 1] = d.chaos[1];
      aChaos[i * 3 + 2] = d.chaos[2];

      aScale[i] = d.scale;
      aPhase[i] = d.phase;
      aWeight[i] = d.weight;
      aColor[i * 3] = d.color[0];
      aColor[i * 3 + 1] = d.color[1];
      aColor[i * 3 + 2] = d.color[2];
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('aChaos', new THREE.BufferAttribute(aChaos, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(aScale, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aWeight', new THREE.BufferAttribute(aWeight, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
    geo.computeBoundingSphere();

    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 1 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
        uSize: { value: 7 },
      },
      transparent: true,
      depthWrite: true,
      blending: THREE.NormalBlending,
    });

    return { geometry: geo, material: mat };
  }, [gl]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    // 针叶取较小权重 → 比礼盒更早响应，形成"轻者先行"的层次
    material.uniforms.uProgress.value = elementProgress(0.18);
    material.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);
    if (pointsRef.current) pointsRef.current.rotation.y = anim.handX * 0.02;
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}
