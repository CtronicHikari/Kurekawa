// 独立导览页面中的程序替换为定点播放器。页面内的相机和声场使用同一套取景参数。
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

export function wallpaper(html){
  const map=/<script type="importmap">(.*?)<\/script>/s;
  const cfg=JSON.parse(html.match(map)[1]);
  const moduleText=name=>Buffer.from(cfg.imports['kurekawa/'+name+'.js'].split(',')[1],'base64').toString();
  function set(name,source){
    const code=source.replace(/(from\s*['"])\.\//g,'$1kurekawa/');
    cfg.imports['kurekawa/'+name+'.js']='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
  }
  const main=moduleText('main');
  const index=main.indexOf('const params=new URLSearchParams');
  assert.ok(index>0);
  set('frame',load('wallpaper/frame.js'));
  set('main',main.slice(0,index)+load('wallpaper/player.js'));
  const sound=moduleText('sound'),old='const pose=getRoute()===2?journeyPose:poseAt;';
  assert.ok(sound.includes(old));
  set('sound',"import {riverside} from './frame.js';\n"+sound.replace(old,'const pose=(_,a)=>riverside(a);'));
  const result=html.replace(map,()=>'<script type="importmap">'+JSON.stringify(cfg)+'</script>')
    .replace('暮川町 · 暮色导览','暮川町 · 榉树下')
    .replace('<div id="interface">','<div id="interface" hidden inert style="display:none">')
    .replace('<body>', '<body class="clean">');
  return result;
}
