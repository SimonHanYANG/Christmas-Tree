import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const COUNT = 1900;
const AREA = 26;
const HEIGHT = 18;

/** 程序化绘制六角冰晶雪花（经典分叉造型），用作粒子贴图。 */
function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7.5;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);

    // 主臂
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -54);
    ctx.stroke();

    // 三对分叉（箭头状冰晶分枝）
    const branches: [number, number][] = [
      [-24, 17],
      [-38, 14],
      [-50, 9],
    ];
    for (const [y, len] of branches) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(-len * 0.72, y - len * 0.72);
      ctx.moveTo(0, y);
      ctx.lineTo(len * 0.72, y - len * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 中心小六角星
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2 + Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -13);
    ctx.stroke();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * 🌨 全景飘雪 —— 六角冰晶粒子（顶点着色器内循环下落 + 微风摇曳 + 缓慢自旋）。
 * 独立于世界组，不随视角转动而旋转，像真实天气。
 */
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;

  varying float vAlpha;
  varying float vRot;

  void main() {
    vec3 p = position;

    // 循环下落（落到地面后回到高空）
    float y = ${HEIGHT.toFixed(1)} - mod(p.y + uTime * aSpeed, ${HEIGHT.toFixed(1)});
    p.y = y;

    // 微风摇曳
    p.x += sin(uTime * 0.5 + aPhase * 6.2831 + y * 0.22) * 1.15;
    p.z += cos(uTime * 0.38 + aPhase * 4.7 + y * 0.18) * 0.95;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    gl_PointSize = min(aSize * uPixelRatio * (38.0 / max(0.5, -mvPosition.z)), 38.0 * uPixelRatio);
    vAlpha = 0.34 + 0.58 * (aSize / 5.0);
    vRot = aPhase * 6.2831 + uTime * 0.35 * (aPhase > 0.5 ? 1.0 : -1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;

  varying float vAlpha;
  varying float vRot;

  void main() {
    // 旋转采样 → 飘落时缓缓自旋的冰晶
    vec2 uv = gl_PointCoord - vec2(0.5);
    float c = cos(vRot);
    float s = sin(vRot);
    uv = mat2(c, -s, s, c) * uv;
    vec4 tex = texture2D(uMap, uv + vec2(0.5));

    float a = tex.a * vAlpha;
    if (a < 0.012) discard;

    gl_FragColor = vec4(vec3(0.93, 0.96, 1.0), a);
    #include <colorspace_fragment>
  }
`;

export default function Snowfall() {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const position = new Float32Array(COUNT * 3);
    const aSpeed = new Float32Array(COUNT);
    const aPhase = new Float32Array(COUNT);
    const aSize = new Float32Array(COUNT);

    for (let i = 0; i < COUNT; i++) {
      position[i * 3] = (Math.random() * 2 - 1) * AREA;
      position[i * 3 + 1] = Math.random() * HEIGHT;
      position[i * 3 + 2] = (Math.random() * 2 - 1) * AREA;

      aSpeed[i] = 0.7 + Math.random() * 1.7;
      aPhase[i] = Math.random();
      aSize[i] = 1.6 + Math.random() * 3.4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.computeBoundingSphere();

    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uMap: { value: createSnowflakeTexture() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    return { geometry: geo, material: mat };
  }, []);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);
    if (pointsRef.current) pointsRef.current.visible = true;
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}
