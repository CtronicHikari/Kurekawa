import {test} from 'node:test';
import assert from 'node:assert/strict';
import {windowSpill} from '../src/spill.js';
import {lightPhotos,lightStarts,lightTimes} from '../tools/light.mjs';
import {duration,railMid,phaseAt} from '../src/pace.js';
import {bridgeZoom,poseAt} from '../src/motion.js';
import {sunDirection} from '../src/sky.js';
import * as T from 'three';

test('立面光区分河岸与窗深，灯灭后无残光，静止时不重复上传',()=>{
  const {register,update,map}=windowSpill();
  const pixel=(x,y,z)=>{
    const {width,height,data}=map.image;
    const row=Math.floor((y/16+(x>0?1:0))*height/2);
    const col=Math.floor(width*(z+55)/100);
    const i=4*(row*width+col);
    return Array.from(data.slice(i,i+4));
  };
  register(35,5,-20,2.6,1.8,0xffad66,'living');
  register(-6,5,-20,2.1,1.52,0xcbd9ff);
  register(50,10,-20,2.5,2,0xffffff);
  update(()=>0);
  const off=map.image.data.slice();
  const blue=pixel(-6,5,-20);
  assert.ok(blue[2]>blue[0] && blue[2]>100);
  assert.deepEqual(pixel(35,5,-20),[0,0,0,0]);
  assert.deepEqual(pixel(50,10,-20),[0,0,0,0]);
  const v=map.version;
  update(()=>0);
  assert.equal(map.version,v);
  update(()=>.5);
  const mid=pixel(35,5,-20);
  update(()=>1);
  const full=pixel(35,5,-20);
  assert.ok(Math.abs(mid[0]*2-full[0])<2);
  assert.ok(full[0]>full[1] && full[1]>full[2]);
  assert.ok(Math.abs(full[3]*8/255-5)<.02);
  assert.ok(pixel(35,6.3,-20)[0]<full[0]);
  assert.deepEqual(pixel(-6,5,-20),blue);
  update(()=>0);
  assert.deepEqual(map.image.data,off);
  map.dispose();
});

test('过桥照片时间与画面相符，尾段连续跨圈',()=>{
  assert.deepEqual(lightPhotos.map(i=>Math.floor(i/240)),[0,1,2,3,4]);
  assert.equal(lightTimes.length,1200);
  assert.equal(lightTimes[lightPhotos[2]],railMid);
  assert.equal(lightTimes[37*30],duration);
  for(let i=0;i<lightTimes.length;i++){
    assert.equal(lightTimes[i],lightStarts[Math.floor(i/240)]+(i%240)/30);
  }
  assert.deepEqual(poseAt(phaseAt(duration)),poseAt(phaseAt(0)));
});

test('街口、过桥与回环天球的太阳位于镜头内，仰望星空时离开构图',()=>{
  const cam=new T.PerspectiveCamera(62,16/9,.055,355);
  const uv=t=>{
    const p=poseAt(phaseAt(t),cam.aspect);
    cam.zoom=bridgeZoom(phaseAt(t),cam.aspect);cam.updateProjectionMatrix();
    cam.rotation.set(p.pitch,p.yaw,0,'YXZ');cam.updateMatrixWorld();
    return sunDirection.clone().project(cam);
  };
  const start=uv(0),bridge=uv(railMid);
  assert.ok(start.x>.2&&start.x<.8&&Math.abs(start.y)<.5);
  assert.ok(Math.abs(bridge.x)<.12&&bridge.y>0&&bridge.y<.8);
  assert.ok(uv(152).y< -1);
  assert.ok(start.distanceTo(uv(duration))<1e-8);
});
