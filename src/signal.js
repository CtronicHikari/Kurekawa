import * as T from 'three';
import {duration} from './motion.js';

export const signalMount=Object.freeze({x:-1.45,y:4.42,z:-23.85,pitch:.418,radius:.137});
const lamps={
  green:{offset:-1,color:0x20ffdd},
  amber:{offset:0,color:0xff9414},
  red:{offset:1,color:0xff2921}
};

// 信号随导览走时。月舟通前切黄，短暂停留末尾转红，归途中恢复绿灯。
export function signalAt(seconds){
  let t=seconds%duration;
  if(t<0)t+=duration;
  // 消除 130.7 % 88 得到 42.69999999999999 等误差，避免相同切换帧在次圈晚一帧。
  t=Math.round(t*1e6)/1e6;
  if(t<42.7||t>=77)return 'green';
  return t<45.1?'amber':'red';
}

// 灯芯近看有点阵，远处由 mipmap 平滑，避免几像素宽的灯盘出现闪烁。
function lampTexture(halo){
  const n=128,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(2*x+1)/n-1,v=(2*y+1)/n-1,r=Math.hypot(u,v);
    const dot=Math.cos(15*Math.PI*u)*Math.cos(15*Math.PI*v);
    const intensity=(.93+.07*dot)*(1-.46*r*r);
    const c=halo?255:Math.round(255*intensity);
    const i=(y*n+x)*4;
    data[i]=data[i+1]=data[i+2]=c;
    data[i+3]=halo?Math.round(255*Math.max(0,1-r)**3):255;
  }
  const map=new T.DataTexture(data,n,n);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function installSignals(scene){
  const {x,y,z,pitch,radius}=signalMount;
  const head=new T.Group();
  head.name='暮川桥西 · 信号灯';
  const lens=new T.Mesh(new T.CircleGeometry(radius,24),new T.MeshBasicMaterial({map:lampTexture(false)}));
  const halo=new T.Sprite(new T.SpriteMaterial({
    map:lampTexture(true),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.62
  }));
  lens.position.z=.221;
  halo.position.z=.30;
  halo.scale.set(1.5,1.5,1);
  halo.renderOrder=8;
  head.add(lens,halo);
  scene.add(head);

  // 所有颜色共用一副亮芯与光晕，拖动时间轴时也不会叠亮两盏灯。
  let current;
  function update(seconds){
    const phase=signalAt(seconds);
    if(current===phase)return;
    current=phase;
    const {offset,color}=lamps[phase];
    head.position.set(x+offset*pitch,y,z);
    lens.material.color.setHex(color).multiplyScalar(2.55);
    halo.material.color.setHex(color);
  }
  update(0);
  return update;
}
