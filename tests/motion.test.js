import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {poseAt,stops,points,duration,tour,canWalk} from '../src/motion.js';

test('默认自动播放，可暂停、定位、继续和重播，循环不丢余量',()=>{
  const guide=tour();
  assert.equal(guide.playing,true);
  guide.advance(2);guide.toggle();guide.advance(15);
  assert.equal(guide.time,2);
  guide.seek(29);assert.equal(guide.stop,2);
  guide.seek(NaN);assert.equal(guide.time,29);
  guide.toggle();guide.advance(duration-28.5);assert.equal(guide.time,.5);
  assert.equal(guide.elapsed,duration+.5);guide.restart();assert.equal(guide.playing,true);assert.equal(guide.time,0);
  guide.seek(duration+1);assert.equal(guide.time,duration);
  assert.deepEqual(poseAt(duration),poseAt(0));
  const a=poseAt(duration-.001),b=poseAt(.001);
  for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])/.001<.001,k);
  assert.equal(tour(7).playing,true);
});

test('连续播放三圈，跨越接点时相机平滑归位，风和水的时钟不中断',()=>{
  const guide=tour(),step=1/60;
  const aspects=[390/844,772/764,16/9,2.4];
  for(let lap=1;lap<=3;lap++){
    guide.advance(duration-step/2-guide.time);
    const before=guide.time,clock=guide.elapsed;
    assert.equal(guide.stop,stops.length-1);
    guide.advance(step);
    assert.equal(guide.stop,0);
    assert.ok(Math.abs(guide.time-step/2)<1e-9);
    assert.ok(Math.abs(guide.elapsed-clock-step)<1e-9);
    assert.ok(Math.abs(guide.elapsed-lap*duration-guide.time)<1e-9);
    for(const aspect of aspects){
      const end=poseAt(before,aspect),start=poseAt(guide.time,aspect);
      assert.deepEqual(poseAt(duration,aspect),poseAt(0,aspect));
      assert.ok(Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z)<.0001);
      assert.ok(Math.hypot(end.yaw-start.yaw,end.pitch-start.pitch)<.00001);
    }
  }
});

test('四个旧机位严格对齐，直达链接保持静止',()=>{
  points.forEach(([x,z,yaw,pitch],i)=>{
    const guide=tour(i+1);guide.advance(.75);
    assert.equal(guide.playing,false);assert.equal(guide.stop,i);
    const at=poseAt(stops[i].time);
    assert.deepEqual(at,{x,z,yaw,pitch,y:i===2?1.74:1.64});
    assert.deepEqual(poseAt(guide.time+1),at);
  });
});

test('原始 88 单位相位下轨迹保持有限值、低速平移和缓转，不出现帧间跳变',t=>{
  let prev=poseAt(0),speed=0,turn=0;
  for(let k=1;k<=duration*120;k++){
    const v=poseAt(k/120);
    assert.ok(Object.values(v).every(Number.isFinite));
    speed=Math.max(speed,120*Math.hypot(v.x-prev.x,v.z-prev.z,v.y-prev.y));
    turn=Math.max(turn,120*Math.hypot(v.yaw-prev.yaw,v.pitch-prev.pitch));
    prev=v;
  }
  t.diagnostic('原始相位峰值 '+speed.toFixed(2)+' 米/秒，'+(turn*180/Math.PI).toFixed(2)+' 度/秒');
  assert.ok(speed<2.1 && turn<.42);
});

test('行走边界、障碍边缘和斜角间隙',()=>{
  const b=[[-4,-2,-3,-1]];
  assert.equal(canWalk(b,-3.1,-2.15),false);
  assert.equal(canWalk(b,-2.8,-2.2),true);
  assert.equal(canWalk(b,5.72,1),false);
  assert.equal(canWalk(b,0,-52),false);
  for(let z=-51;z<=24;z++)assert.equal(canWalk(b,0,z),true);
});

import {fieldOfView} from '../src/lens.js';
test('16:9 桌面保持原构图，方窗与超宽屏限制旋转边缘拉伸',()=>{
  const hfov=aspect=>2*Math.atan(aspect*Math.tan(fieldOfView(aspect)*Math.PI/360))*180/Math.PI;
  assert.ok(Math.abs(fieldOfView(16/9)-62)<1e-6);
  assert.ok(hfov(772/764)<79 && hfov(772/764)>75);
  assert.ok(hfov(2.4)<95);
  assert.ok(fieldOfView(.55)<=77);
});

test('首尾都能框住完整灯箱，窄侧栏不以扩大视角为代价',()=>{
  for(const aspect of [772/764,16/9]){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    const pose=poseAt(0,aspect);
    assert.deepEqual(poseAt(duration,aspect),pose);
    camera.position.set(pose.x,pose.y,pose.z);
    camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
    camera.updateMatrixWorld();
    for(const x of [-5.67,-3.99])for(const y of [3.42,5.65]){
      const p=new T.Vector3(x,y,-.088).project(camera);
      assert.ok(Math.abs(p.x)<.99&&Math.abs(p.y)<.99,'灯箱角点移出画面 '+p.toArray());
    }
  }
});
