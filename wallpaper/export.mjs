import {take,lightAt} from './film.mjs';
import {phaseAt} from '../src/pace.js';

// 向离线取景沙盒提供相机和各条时间轴。实时壁纸只用 frame.js。
export function prepare(patch,table) {
 const frames=table.map(s=>{
   const day=lightAt(s);
   return {pose:take(s),day,phase:phaseAt(day),
      train:69+s,weather:54+s};
 });
 patch('main',/const cameraTime=guide.cameraTime;[\s\S]*?const x=trainX\(railPhase\(guide.time\)\);/,
  `const {pose:p,train:rail}=window.scenery;
   camera.position.set(p.x,p.y,p.z);camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
   if(camera.zoom!==p.zoom){camera.zoom=p.zoom;camera.updateProjectionMatrix();}
   const x=trainX(railPhase(rail));`);
 patch('main',/lightBridge\(x\);signal\(guide.phase\);[\s\S]*?daily\(guide.time\);/,
   `const {day,phase,weather}=window.scenery;
    lightBridge(x);signal(phase);entrance(phase);
    const car=traffic(roadPhase(54),camera.position);
    const transmission=atmosphere.update(weather,x,car,1,day);
    homes(phase);leaves(weather,transmission);daily(weather);`);
 {
   // 只调影片的环境周期。轨道时钟连续正放，过桥时刻固定为第 24 秒。
   patch('edition',/export const master=false;[\s\S]*?export const seconds=216;/,'export const master=true; export const seconds=48;');
   patch('edition',/\(t-112\)\/88/,'(t-61)/34');
   patch('twilight',/import \{seconds\} from .*?;/,'const seconds=216;');
   patch('air',/function update\(t,x,car,route=1\)/,'function update(t,x,car,route=1,day=t)');
   patch('air',/eveningAt\(t\)/,'eveningAt(day)');
   closeRiver(patch,48,61,95);
 }
 return frames;
}

// 桌面取景的河面一直在画内，不能沿用导览在仰拍时重置水波的做法。
export function closeRiver(patch,seconds=216,from=126,to=184){
   patch('air',/water\(master\?tide\(t,eastBank\?192:149\):t,x,transmission\);/,'water(t,x,transmission);');
   // 两组沿相同方向移动的细波算在同一反射图上，避免船桥倒影重影或倒放水波。
   patch('water',/void main\(\)\{\s+vec2 p=wp.xz;/,'vec3 waveField(float tick,float current){vec2 p=wp.xz;');
   patch('water',/gl_FragColor=vec4\(water,1.\);/,`return water;
     }
     void main(){
       float u=smoothstep(${from}.,${to}.,tick);
       vec3 a=waveField(tick,current);
       vec3 b=waveField(tick-${seconds}.,current-${seconds}.*.226);
       gl_FragColor=vec4(mix(a,b,u),1.);`);
}
