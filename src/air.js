import {eveningAt,night,lantern} from './twilight.js';
import {tide,master} from './edition.js';
import {firmament,sunDirection} from './sky.js';
import {canal} from './water.js';
export {reflectionKey} from './water.js';
import * as T from 'three';

function randomField(){
  const bytes=new Uint8Array(256*256);
  let v=89271;
  for(let i=0;i<bytes.length;i++){
    v=(Math.imul(1664525,v)+1013904223)>>>0;bytes[i]=v>>>24;
  }
  const t=new T.DataTexture(bytes,256,256,T.RedFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
const noise=`
  uniform sampler2D field;
  float n(vec2 p){
    vec2 f=fract(p);
    return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float cloud(vec2 p) {
    float a=.52, res=0.;
    for(int i=0;i<7;i++){
      res+=a*n(p);
      p=mat2(1.74,1.16,-1.16,1.74)*p+vec2(7.1,3.3);
      a*=.495;
    }
    return res;
  }`;
export function evening(scene,renderer){
  // 水中镜像也需要远景消隐。向阳与背光的色散在镜头里另算。
  scene.fog=new T.FogExp2(0x98879d,.00645);
  scene.background=new T.Color(0xffb3a2);
  const dome=new T.HemisphereLight(0xa4c1ff,0x926573,1.09);
  scene.add(dome);
  const sun=new T.DirectionalLight(0xffa363,2.7);
  // 日光更新树木和车体的阴影。小车接近和离开各盏灯时，才重画对应投影。
  sun.target.position.set(0,1,-12);
  sun.position.copy(sun.target.position).addScaledVector(sunDirection,74);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-32,right:32,bottom:-14,top:18,near:8,far:132});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00018;sun.shadow.normalBias=.025;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  scene.add(sun,sun.target);
  const fill=new T.DirectionalLight(0x829ef6,.32);
  fill.position.set(-.37,.54,1);scene.add(fill);
  // 近处两盏路灯和檐底门灯实际投影。灯在发光面下方，避免灯罩自遮蔽。
  const lamps=[];
  function pool(x,y,z,targetX,tint,intensity,angle,range){
    const lamp=new T.SpotLight(tint,intensity,range,angle,.79,2);
    lamp.position.set(x,y,z);lamp.target.position.set(targetX,.1,z);
    lamp.castShadow=true;
    lamp.shadow.autoUpdate=false;
    lamp.shadow.needsUpdate=true;
    lamp.shadow.mapSize.set(768,768);
    lamp.shadow.camera.near=.115;
    lamp.shadow.bias=-.00012;lamp.shadow.normalBias=.012;
    scene.add(lamp,lamp.target);
    lamps.push(lamp);
  }
  for(const z of [-1.6,-19.6])pool(4.08,4.77,z,3.88,0xffdaa1,58,.93,10.5);
  pool(-7.39,3.014,-5.24,-6.4,0xd7eaff,19.6,1.11,7.75);
  const field=randomField();
  const sky=firmament(scene,renderer,field,noise);
  const water=canal(scene,field,noise);
  let shadowTime;
  let previous=null;
  function update(t,x,car,route=1){
    const eastBank=route===2;
    if((sun.target.position.x===26)!==eastBank){
      sun.target.position.set(eastBank?26:0,1,eastBank?-40:-12);
      shadowTime=undefined;
    }
    const {east,height,blue,lamp}=eveningAt(t);
    night.value=blue;lantern.value=lamp;
    sunDirection.set(east,height,-1).normalize();
    sun.position.copy(sun.target.position).addScaledVector(sunDirection,74);
    const transmission=sky(t)*(1-blue);
    sun.color.setRGB(1,.392-.185*blue,.151-.078*blue);
    sun.intensity=2.05*(1-.99*blue)+1.10*transmission;
    dome.intensity=1.14-.40*blue;
    dome.color.setRGB(.395-.16*blue,.544-.18*blue,1);
    fill.intensity=.32-.14*blue;
    lamps[0].intensity=lamps[1].intensity=1.6+63*lamp;
    scene.fog.color.setRGB(.31-.214*blue,.24-.122*blue,.335-.092*blue);
    if(car&&replaceShadows(lamps,previous,car)){
      previous={...car};renderer.shadowMap.needsUpdate=true;
    }
    if(t!==shadowTime){
      renderer.shadowMap.needsUpdate=true;
      shadowTime=t;
    }
    // 彼岸线 149 秒仍能看到水面，等小巷取景时才切换母版的水纹时钟。
    water(master?tide(t,eastBank?192:149):t,x,transmission);
    return transmission;
  }
  return {sun,update};
}

export function replaceShadows(lamps,from,to){
  if(from&&from.x===to.x&&from.z===to.z&&from.yaw===to.yaw&&from.cast===to.cast)return false;
  for(const lamp of lamps){
    const {x,z}=lamp.position;
    const near=p=>p?.cast&&Math.hypot(x-p.x,z-p.z)<lamp.distance+2;
    if(near(from)||near(to))lamp.shadow.needsUpdate=true;
  }
  return true;
}
