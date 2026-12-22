// 离线采样与合成共用取景清单。导览、固定页只作为只读输入。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {samples,stills} from './frames.mjs';
import {cinema,stillT} from '../wallpaper/film.mjs';

export const profiles={
  loop:{w:1920,h:1080, fixed:true, times:samples([[72,144],[0,72]]), start:72, file:'暮川町-榉树下-循环壁纸.mp4'},
  one:{w:2160,h:3840, fixed:false, times:cinema, start:69, file:'暮川町-把晚霞听完-长镜版.mp4'},
  wall:{w:1920,h:1080, fixed:true, times:[72,84,93,105,150]},
  photos:{w:1920,h:1080, fixed:false, times:stills},
  probe:{w:1080,h:1920, fixed:false, times:stillT}
};

export function capturePlan(type,args=[]){
  assert.ok(Object.hasOwn(profiles,type),'支持的取景模式为 '+Object.keys(profiles).join(', '));
  const profile=profiles[type];
  const {w,h,fixed,file}=profile;
  if(file)assert.ok(!args.length,'生成完整影片时不接受自定义采样秒数');
  const times=args.length?args.map(Number):profile.times;
  assert.ok(times.every(t=>Number.isFinite(t)&&t>=0&&t<=(type==='probe'?48:216)));
  const source=readFileSync(new URL('../dist/'+(fixed?'Kurekawa.html':'tour.html'),import.meta.url),'utf8');
  const hash=createHash('sha256').update(source).digest('hex');
  return {source,profile,manifest:{type,w,h,hash,times,fps:30}};
}
