import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {takes,times,frames,stills} from '../tools/frames.mjs';
import {replaceShadows} from '../src/air.js';
import {installTraffic} from '../src/traffic.js';
import {buildTrain,castTrainShadow} from '../src/train.js';
import {phaseAt,railMid,duration} from '../src/pace.js';
import {poseAt} from '../src/motion.js';

test('车身参与日光投影但不叠印玻璃，车轮与车体共同随隐去和复位',()=>{
 const train=buildTrain();
 castTrainShadow(train);
 assert.deepEqual(train.children.map(x=>x.castShadow),[true,false]);
 const scene=new T.Scene(),animate=installTraffic(scene),car=scene.children[0];
 const point={...animate(4)};
 assert.equal(car.children.filter(m=>m.castShadow).length,5);
 assert.equal(animate(4,{x:point.x,y:1.64,z:point.z}).cast,false);
 assert.equal(car.children.filter(m=>m.castShadow).length,0);
 assert.deepEqual(animate(4),point);
});
test('只更新小车进出的灯池，跳站和离开后消除上一位置的投影',()=>{
 const lamps=[0,20,40].map(x=>({position:{x,z:0},distance:6,shadow:{needsUpdate:false}}));
 const a={x:0,z:0,cast:true},b={x:20,z:0,cast:true};
 assert.ok(replaceShadows(lamps,null,a));
 assert.deepEqual(lamps.map(l=>l.shadow.needsUpdate),[true,false,false]);
 lamps[0].shadow.needsUpdate=false;
 assert.equal(replaceShadows(lamps,a,{...a}),false);
 assert.equal(lamps[0].shadow.needsUpdate,false);
 replaceShadows(lamps,a,b);
 assert.deepEqual(lamps.map(l=>l.shadow.needsUpdate),[true,true,false]);
});
test('终修七章在同一时间表取证，过桥十秒连拍，第 30 秒自然跨圈',()=>{
 assert.equal(times.length,960);
 assert.equal(takes.length,7);
 assert.deepEqual(frames.map(i=>times[i]),stills);
 assert.equal(times[17*30],railMid);
 assert.equal(times[30*30],duration);
 for(let k=0;k<300;k++)assert.equal(times[360+k],88+k/30);
 assert.deepEqual(poseAt(phaseAt(duration)),poseAt(0));
 assert.equal(times.length*1600%1024,0);
});
