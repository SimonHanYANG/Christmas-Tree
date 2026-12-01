import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';

/**
 * 电影级后期处理 —— 金色光晕（Bloom 阈值 0.8 / 强度 1.2）+ 轻微暗角。
 */
export default function PostFX() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.8}
        luminanceSmoothing={0.32}
        intensity={1.2}
        radius={0.72}
      />
      <Vignette eskil={false} offset={0.22} darkness={0.78} />
    </EffectComposer>
  );
}
