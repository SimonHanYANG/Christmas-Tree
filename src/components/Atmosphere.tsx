import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment, MeshReflectorMaterial, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

/** Environment（Lobby HDRI）加载失败时的兜底，避免整棵树被网络问题拖垮。 */
class SafeEnvironment extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** 控制环境贴图的贡献强度。 */
function EnvIntensity({ value }: { value: number }) {
  const scene = useThree((s) => s.scene);
  scene.environmentIntensity = value;
  return null;
}

/** 电影级渐变天幕：深祖母绿 → 墨黑，地平线处一抹金色微光。 */
function SkyDome() {
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color('#020805') },
      uMid: { value: new THREE.Color('#062015') },
      uHorizon: { value: new THREE.Color('#1b3a21') },
      uGlow: { value: new THREE.Color('#c99a3a') },
    }),
    [],
  );

  return (
    <mesh scale={120} renderOrder={-10}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={/* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uHorizon;
          uniform vec3 uGlow;
          varying vec3 vPos;

          void main() {
            vec3 dir = normalize(vPos);
            float h = dir.y * 0.5 + 0.5;

            vec3 col = mix(uHorizon, uMid, smoothstep(0.42, 0.66, h));
            col = mix(col, uTop, smoothstep(0.62, 0.98, h));
            col = mix(col, uTop * 0.7, smoothstep(0.42, 0.05, h));

            float glow = exp(-pow((h - 0.47) * 6.5, 2.0));
            col += uGlow * glow * 0.11;

            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `}
      />
    </mesh>
  );
}

export default function Atmosphere() {
  return (
    <group>
      <SkyDome />

      {/* ── Lobby HDRI 环境光（电影级反射） ─────────────────── */}
      <SafeEnvironment>
        <Suspense fallback={null}>
          <Environment preset="lobby" background={false} />
          <EnvIntensity value={0.55} />
        </Suspense>
      </SafeEnvironment>

      {/* ── 灯光组：暖金主光 + 祖母绿轮廓光 ─────────────────── */}
      <ambientLight intensity={0.32} color="#9fe8c4" />
      <hemisphereLight args={['#2f6b46', '#03100a', 0.6]} />

      <spotLight
        position={[10, 18, 14]}
        angle={0.42}
        penumbra={0.9}
        intensity={1400}
        color="#ffd9a0"
        distance={70}
        decay={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
      />
      <spotLight
        position={[-16, 10, -12]}
        angle={0.55}
        penumbra={1}
        intensity={900}
        color="#2fae7a"
        distance={80}
        decay={2}
      />
      <pointLight position={[-8, 3, 12]} intensity={220} color="#e0b95f" distance={40} decay={2} />
      <pointLight position={[9, 2.2, -10]} intensity={180} color="#37d693" distance={40} decay={2} />

      {/* ── 金色尘埃 ─────────────────────────────────────── */}
      <Sparkles
        count={160}
        scale={[30, 20, 30]}
        size={2.6}
        speed={0.32}
        opacity={0.42}
        color="#ffd88a"
        position={[0, 6, 0]}
      />

      {/* ── 高光反射地台 ─────────────────────────────────── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[46, 96]} />
        <MeshReflectorMaterial
          resolution={1024}
          mixBlur={1.2}
          mixStrength={26}
          blur={[420, 110]}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.3}
          roughness={0.82}
          metalness={0.72}
          color="#082016"
        />
      </mesh>
    </group>
  );
}
