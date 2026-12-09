/**
 * 真实照片资源 —— 来自品牌相册（构建时由 Vite 打包为静态资源）。
 * 文件按 p01..pN 命名，字母序即展示序，稳定可复现。
 */
const modules = import.meta.glob('../assets/photos/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const PHOTO_URLS: string[] = Object.keys(modules)
  .sort()
  .map((k) => modules[k] as string);

export const PHOTO_COUNT = PHOTO_URLS.length;
