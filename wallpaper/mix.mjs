// 旧街的环境底声按相机位置重新合成，载波和车轮事件都连续通过河桥。
import {createRailVoice} from '../src/railvoice.js';
import {createTownSound} from '../src/townsound.js';
import {sampleRate,blockSize} from '../src/sound.js';
import {length,take} from './film.mjs';
import {riverside} from './frame.js';

export function mix(wall=false){
 const start=wall?73:69, rate=sampleRate, span=length*rate;
 const rail=createRailVoice(rate), town=createTownSound(rate);
 const pose=wall?()=>riverside(16/9):take;
 const aL=new Float32Array(blockSize),aR=aL.slice();
 return (l,r,frame)=>{
   const offset=frame-start*rate;
   const a=pose(offset/rate),b=pose((offset+l.length)/rate);
   town(l,r,frame,a,b);
   if(!wall&&offset>=span-3*rate){
     town(aL.fill(0),aR.fill(0),frame-span,a,b);
     for(let i=0;i<l.length;i++){
       const angle=(1+(offset+i-span)/(3*rate))*Math.PI/2;
       l[i]=l[i]*Math.cos(angle)+aL[i]*Math.sin(angle);
       r[i]=r[i]*Math.cos(angle)+aR[i]*Math.sin(angle);
     }
   }
   rail(l,r,frame,a,b);
   for(let i=0;i<l.length;i++){
     l[i]=Math.tanh(1.42*l[i]);r[i]=Math.tanh(1.42*r[i]);
   }
 };
}
