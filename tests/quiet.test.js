import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSound,blockSize,sampleRate} from '../src/sound.js';
import {shoreLevel,eveningCalls} from '../src/townsound.js';

test('水声由两侧河岸控制，街口、喫茶店及便利店完全退出近水层',()=>{
 for(const x of [-1.05,.16,.22,.9,30])assert.equal(shoreLevel(x,1.64),0);
 for(const x of [5.36,25.3])assert.ok(shoreLevel(x,3.05)>.8);
 assert.ok(shoreLevel(5,6)<shoreLevel(5,2));
});
test('远鸟和晚蝉避开列车，片头与片尾留有余量',()=>{
 for(const t of [0,1,215,216,...Array.from({length:330},(_,i)=>77+i/10)])assert.deepEqual(eveningCalls(t),{bird:0,cicada:0});
 assert.ok(eveningCalls(67).bird>0&&eveningCalls(141).cicada>0);
});
test('无风版喫茶店和步道不再有持续强噪声，过桥段保留动态',t=>{
 const render=createSound(),l=new Float32Array(blockSize),r=l.slice();
 function db(from,to){
  let p=0;
  for(let f=from*sampleRate;f<to*sampleRate;f+=blockSize){
   render(l.fill(0),r.fill(0),f);
   for(let j=0;j<blockSize;j++)p+=l[j]**2+r[j]**2;
  }
  return 10*Math.log10(p/((to-from)*sampleRate*2));
 }
 const values=[db(132,138),db(65,71),db(92,95)];
 t.diagnostic('喫茶店、岸边、过桥 RMS dBFS '+values.map(x=>x.toFixed(2)));
 assert.ok(values[0]<-48&&values[1]<-40&&values[1]>-62&&values[2]>-20&&values[2]<-18);
});
