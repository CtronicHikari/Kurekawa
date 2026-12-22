import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {finish} from '../src/build.js';
import {shop} from '../src/shop.js';
import {doorwayAt} from '../src/door.js';

const scene=new T.Scene();
let update,fixed,left,right;
before(()=>{
  // 只省略 Canvas 绘图，通道、门框、玻璃、贴纸和轨道保持正式几何。
  const original=globalThis.document;
  const gradient=()=>({addColorStop(){}});
  const context=new Proxy({
    createLinearGradient:gradient,createRadialGradient:gradient,
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  },{get:(obj,key)=>obj[key]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  try{
    update=shop(scene);
    const dynamic=new Set(scene.children);
    finish(scene);
    fixed=scene.children.filter(m=>!dynamic.has(m)&&m.isMesh&&!m.geometry.isInstancedBufferGeometry);
  }finally{
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  }
  left=scene.getObjectByName('凪便利店 · 左门扇');
  right=scene.getObjectByName('凪便利店 · 右门扇');
});

test('导览每圈只开门一次，靠近店前缓启，离开缓闭，接点完全合拢',()=>{
  const steps=88*120;
  let previous=doorwayAt(0),opens=0,closes=0;
  for(let i=1;i<=steps;i++){
    const phase=i/120;
    const state=doorwayAt(phase);
    if(phase<=11.55||phase>=15.65)assert.equal(state.open,0);
    else if(phase<12.4)assert.ok(state.open>previous.open);
    else if(phase<=14.65)assert.equal(state.open,1);
    else assert.ok(state.open<previous.open);
    if(state.open>0&&previous.open===0)opens++;
    if(state.open===0&&previous.open>0)closes++;
    assert.ok(Math.abs(state.offset-previous.offset)*120<2.05);
    previous=state;
  }
  assert.deepEqual(previous,doorwayAt(0));
  assert.equal(opens,1);assert.equal(closes,1);
  for(const boundary of [11.55,12.4,14.65,15.65]){
    const diff=doorwayAt(boundary+.0001).offset-doorwayAt(boundary-.0001).offset;
    assert.ok(Math.abs(diff)<1e-7);
  }
});

test('闭合胶封、两侧腰线、门贴和反射玻璃随门扇移动，逆向跳转和感应灯一致',()=>{
  const sensor=scene.getObjectByName('凪便利店 · 感应器');
  const latched=sensor.material.color.clone();
  for(const phase of [0,13,64,11.92,15.27,86,13,0]){
    update(phase);scene.updateMatrixWorld(true);
    const {offset}=doorwayAt(phase);
    assert.equal(sensor.material.color.equals(latched),offset===0);
    for(const [panel,side] of [[left,1],[right,-1]]){
      const center=-5+side*(.65+offset);
      for(const label of ['自動ドア','腰线','玻璃']){
        const part=panel.getObjectByName(label);
        assert.ok(part.material.map);
        assert.ok(Math.abs(part.getWorldPosition(new T.Vector3()).z-center)<1e-6);
      }
    }
  }
});

test('门扇全开净宽 2.32 米，通道内无固定立柱和残留玻璃，关门后射线被挡',()=>{
  const across=[...fixed,left,right];
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0),0,1.4);
  for(const phase of [0,12.4,14.65,15.65,13,88]){
    update(phase);scene.updateMatrixWorld(true);
    const open=phase>=12.4&&phase<=14.65;
    const gap=new T.Box3().setFromObject(left).min.z-new T.Box3().setFromObject(right).max.z;
    assert.ok(Math.abs(gap-(open?2.32:0))<1e-6);
    for(const y of [.16,.7,1.127,1.344,2.56]){
      for(const dz of [-1.155,-.65,0,.65,1.155]){
        ray.ray.origin.set(-7.67,y,-5+dz);
        assert.equal(ray.intersectObjects(across,true).length===0,open,[phase,y,dz].join(' '));
      }
    }
  }
});
