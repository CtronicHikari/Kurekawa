import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pages} from '../tools/pages.mjs';

const read = file => readFile(new URL('../docs/'+file,import.meta.url),'utf8');
test('主页的五种下载指向同版的发布文件，两个演示入口存在', async () => {
  const html=await read('index.html');
  const names=[...html.matchAll(/href="https:\/\/github\.com\/CtronicHikari\/Kurekawa\/releases\/download\/v([\d.]+)\/([^"]+)"/g)];
  const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  assert.deepEqual([...new Set(names.map(m=>m[1]))],[version]);
  assert.deepEqual(names.map(m=>m[2]).sort(),['Kurekawa-Lively.zip','Kurekawa-Short.mp4','Kurekawa-Wallpaper.mp4','Kurekawa-Windows.zip','Kurekawa-macOS.zip']);
  for (const f of ['tour.html','wallpaper.html']) assert.ok(html.includes('href="'+f+'"'));
});
test('GitHub Pages 提供与当前源码一致的两份实景',async()=>{
  const {tour,fixed}=await pages();
  assert.ok(tour===await read('tour.html'),'请用 dist/tour.html 更新 docs/tour.html');
  assert.ok(fixed===await read('wallpaper.html'),'请用 dist/Kurekawa.html 更新 docs/wallpaper.html');
});
