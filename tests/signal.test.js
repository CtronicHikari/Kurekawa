import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {installSignals,signalAt,signalMount} from '../src/signal.js';
import {duration,poseAt,tour,bridgeZoom} from '../src/motion.js';
import {fieldOfView} from '../src/lens.js';

test('月舟通信号灯三次换色，跨圈、暂停和倒拖不改变灯序',()=>{
  const states=[[0,'green'],[42.699,'green'],[42.7,'amber'],[44,'amber'],
    [45.099,'amber'],[45.1,'red'],[76.999,'red'],[77,'green'],[88,'green']];
  for(const cycle of [-1,0,1,2,3]){
    for(const [seconds,color] of states)assert.equal(signalAt(seconds+duration*cycle),color);
  }
  const guide=tour(4);
  guide.advance(5);
  assert.equal(signalAt(guide.time),'amber');
  guide.toggle();guide.advance(1.1);
  assert.equal(signalAt(guide.time),'red');
  guide.seek(42.3);assert.equal(signalAt(guide.time),'green');
  guide.seek(44);assert.equal(signalAt(guide.time),'amber');
  guide.seek(duration-.01);guide.advance(.02);
  assert.equal(signalAt(guide.time),'green');
});

test('只有一组亮芯与光晕，切色与反向跳站时同步切换到对应灯座',()=>{
  const scene=new T.Scene(),update=installSignals(scene);
  const [head]=scene.children,[core,halo]=head.children;
  assert.ok(core.isMesh && halo.isSprite);
  assert.equal(halo.material.depthWrite,false);
  assert.equal(halo.material.blending,T.AdditiveBlending);
  for(const [time,slot,hex] of [[0,-1,0x20ffdd],[47,1,0xff2921],[44,0,0xff9414],[77,-1,0x20ffdd]]){
    update(time);
    assert.deepEqual(head.children,[core,halo]);
    assert.equal(head.position.x,signalMount.x+slot*signalMount.pitch);
    assert.equal(halo.material.color.getHex(),hex);
    const color=core.material.color.clone();
    assert.ok(Math.max(color.r,color.g,color.b)>1);
    assert.equal(color.multiplyScalar(1/Math.max(color.r,color.g,color.b)).getHex(),hex);
  }
});

test('开场、月舟通及归途变灯时，三色灯盘在横屏、侧栏和竖屏构图中均可见',()=>{
  const scene=new T.Scene(),update=installSignals(scene);
  const lens=scene.children[0].children[0];
  for(const aspect of [16/9,772/764,390/844]){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    for(const time of [0,44,45.1,47,76.9,77,88]){
      update(time);
      const p=poseAt(time,aspect);
      camera.position.set(p.x,p.y,p.z);
      camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
      camera.zoom=bridgeZoom(time,aspect);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      for(const dx of [-signalMount.radius,signalMount.radius]){
        const v=lens.localToWorld(new T.Vector3(dx,0,0)).project(camera);
        assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<1,[aspect,time,v.x,v.y].join(' '));
      }
    }
  }
});

test('竖屏在路口和星空定点保留三枚完整灯盘，跨切换点不裁边',()=>{
  const scene=new T.Scene(),update=installSignals(scene);
  const lens=scene.children[0].children[0];
  for(const aspect of [320/800,356/775,390/844,430/932,.55,.68]){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    for(const time of [44,58]){
      const p=poseAt(time,aspect);
      camera.position.set(p.x,p.y,p.z);
      camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
      camera.updateMatrixWorld();
      for(const tick of [41,44,46]){
        update(tick);
        for(const dx of [-signalMount.radius,signalMount.radius]){
          const point=lens.localToWorld(new T.Vector3(dx,0,0)).project(camera);
          assert.ok(Math.abs(point.x)<.94&&Math.abs(point.y)<.94,[aspect,time,tick,point.x,point.y].join(' '));
        }
      }
    }
  }
});
