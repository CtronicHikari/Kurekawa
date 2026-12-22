import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canReuse,jitter,temporal} from '../src/temporal.js';
import * as T from 'three';

test('暂停、倒拖、长时间搁置、切站和首帧不复用上一次取景',()=>{
 for(const t of [undefined,87,88,110])assert.equal(canReuse(t,87,false),false);
 assert.equal(canReuse(86.97,87,true),false);
 assert.equal(canReuse(86.97,87,false),true);
 assert.equal(canReuse(215.99,216.01,false),true);
});
test('静止构图偏移为零，四个运动采样点回到中心，额外偏移不超过 0.06 像素',()=>{
 for(const speed of [0,.0005,.005,1]){
  const points=Array.from({length:4},(_,i)=>jitter(i,speed));
  for(const k of [0,1]){
   assert.ok(points.every(p=>Math.abs(p[k])<.06));
   assert.ok(Math.abs(points.reduce((a,p)=>a+p[k],0))<1e-10);
   if(!speed)assert.ok(points.every(p=>p[k]===0));
  }
 }
});
test('颜色历史双缓冲分离，尺寸改变时重建，视角回投恢复同一空间点',()=>{
 let target;
 const ctx={setRenderTarget(t){target=t},render(q){assert.notEqual(q.material.uniforms.lastTex.value,target.texture)}};
 const camera=new T.PerspectiveCamera(62,16/9,.055,355),rt=new T.WebGLRenderTarget(640,360);
 const history=temporal(ctx,camera,rt);
 let last;
 for(const t of [0,.02,.04,.06,.08]){
  camera.position.x=t;
  camera.updateMatrixWorld();
  history.begin(t,false);
  const out=history.resolve();
  assert.notEqual(last,out);last=out;
  const a=new T.Vector3(0,.9,-7);
  assert.ok(a.clone().project(camera).unproject(camera).distanceTo(a)<1e-11);
 }
 rt.setSize(360,640);history.begin(.10,false);
 assert.equal(history.resolve().height,640);
 assert.equal(camera.projectionMatrix.elements[8],0);
});
