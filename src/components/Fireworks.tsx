import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { FireworksEngine } from '../lib/fireworks';

/**
 * 🎆 烟花秀 —— 挂在世界组之外（不随视角旋转），像真实的夜空烟花。
 * 触发：双手张开（手势）/ F 键 / 🎆 按钮 / #fireworks 深链。
 */
export default function Fireworks() {
  const engine = useMemo(() => new FireworksEngine(), []);

  useFrame((state, delta) => {
    engine.update(delta, Math.min(state.gl.getPixelRatio(), 2));
  });

  return (
    <points
      geometry={engine.geometry}
      material={engine.material}
      frustumCulled={false}
      renderOrder={30}
    />
  );
}
