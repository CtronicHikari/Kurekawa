import test from 'node:test';
import assert from 'node:assert/strict';
import {promenade,stops,duration,phaseAt} from '../src/pace.js';
import {journeyStops} from '../src/journey.js';
import {createSound,blockSize,sampleRate} from '../src/sound.js';

test('在同一时间换岸，旧定点清除，新定点可以跨圈和跨时刻保持',()=>{
 const path=promenade(0,2);
 path.seek(93);path.toggle();
 path.setMarkers(journeyStops);
 assert.equal(path.time,93);
 assert.equal(path.playing,false);
 assert.equal(path.pinned,false);
 assert.equal(path.stop,3);
 path.pinAt(journeyStops[4].time);
 path.toggle();
 path.advance(duration+8);
 assert.equal(path.time,101);
 assert.equal(path.preset,5);
 assert.equal(path.cameraTime,phaseAt(164));
 path.setMarkers(stops);
 assert.equal(path.preset,0);
 assert.equal(path.stop,2);
 assert.equal(path.cameraTime,phaseAt(101));
});
test('声场换岸不沿用原机位，彼岸观景台的列车声从左向右、先强后弱',t=>{
 let route=1;
 const sample=createSound(()=>route);
 function read(time){
   const channels=[new Float32Array(blockSize),new Float32Array(blockSize)];
   const energy=[0,0];
   for(let i=0;i<100;i++){
     sample(channels[0].fill(0),channels[1].fill(0),time*sampleRate+i*blockSize);
     channels.forEach((c,k)=>{for(const f of c)energy[k]+=f*f;});
   }
   return energy.map(x=>10*Math.log10(x/sampleRate));
 }
 const old=read(93);
 route=2;
 const left=read(88),center=read(93),right=read(98);
 assert.notDeepEqual(old,center);
 assert.ok(left[0]>left[1]&&right[0]<right[1]);
 assert.ok(center.every(x=>x>Math.max(...left,...right)));
 route=1;
 assert.deepEqual(read(93),old);
 t.diagnostic('彼岸线 88、93、98 秒起一秒 RMS dBFS 左右 '+[left,center,right].map(p=>p.map(x=>x.toFixed(2)).join('/')).join('，'));
});
