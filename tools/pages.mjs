// 浏览器原生 import map，导览与定点入口共用场景和 Three.js。
import {readFile,readdir} from 'node:fs/promises';
import {wallpaper} from '../wallpaper/pack.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

export async function pages(){
  const imports={};
  function add(name,text){
    imports[name]='data:text/javascript;base64,'+Buffer.from(text).toString('base64');
  }
  add('three',await read('node_modules/three/build/three.module.min.js'));
  const reflector='three/addons/objects/Reflector.js';
  add(reflector,await read('node_modules/three/examples/jsm/objects/Reflector.js'));
  const files=(await readdir(new URL('../src/',import.meta.url))).filter(name=>name.endsWith('.js')).sort();
  for(const name of files){
    const source=await read('src/'+name);
    // data URL 没有可供解析相对路径的目录，转为显式模块名。
    const absolute=source.replace(/(from\s*['"])\.\//g,'$1kurekawa/');
    add('kurekawa/'+name,absolute);
  }
  const license=await read('node_modules/three/LICENSE');
  const html=(await read('index.html'))
    .replace(/<script type="importmap">.*?<\/script>/s,()=>`<!--\n${license}-->\n<script type="importmap">${JSON.stringify({imports})}</script>`)
    .replace('<script type="module" src="./src/main.js"></script>', '<script type="module">import "kurekawa/main.js";</script>');
  return {tour:html,fixed:wallpaper(html)};
}
