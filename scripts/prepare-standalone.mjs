import { cpSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const distDir = process.env.NEXT_DIST_DIR || '.next';
const standaloneDir = path.join(distDir, 'standalone');
const standaloneNextDir = path.join(standaloneDir, distDir);
const standaloneStaticDir = path.join(standaloneNextDir, 'static');
const publicDir = 'public';
const nextStaticDir = path.join(distDir, 'static');

if (!existsSync(standaloneDir)) {
  throw new Error(`未找到 ${standaloneDir}，请先执行 next build`);
}

mkdirSync(standaloneNextDir, { recursive: true });

if (existsSync(nextStaticDir)) {
  cpSync(nextStaticDir, standaloneStaticDir, { recursive: true, force: true });
  console.log(`已复制 ${nextStaticDir} -> ${standaloneStaticDir}`);
}

if (existsSync(publicDir)) {
  cpSync(publicDir, path.join(standaloneDir, 'public'), { recursive: true, force: true });
  console.log(`已复制 public -> ${path.join(standaloneDir, 'public')}`);
}
