import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {trafficAt,installTraffic} from '../src/traffic.js';
import {bridgeZoom,duration,poseAt} from '../src/motion.js';
import {fieldOfView} from '../src/lens.js';
import {signalAt} from '../src/signal.js';
import {track} from '../src/rail.js';
import {street} from '../src/street.js';
import {finish} from '../src/build.js';

function rig(){
  const scene=new T.Scene(),update=installTraffic(scene);
  const car=scene.children[0],body=car.getObjectByName('暮川小车 · 车体');
  const solid=car.children.filter(m=>!m.material.isShaderMaterial);
  return {car,body,solid,update};
}

// 只替代路面纹理的栅格化，保留实际桥梁、护栏、铁塔、路缘与施工围挡几何。
function roadMeshes(){
  const scene=new T.Scene(),original=globalThis.document;
  const ctx={
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})
  };
  for(const fn of ['arc','beginPath','clip','drawImage','ellipse','fill','fillRect','fillText',
    'putImageData','rotate','stroke','strokeRect','transform','translate'])ctx[fn]=()=>{};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{street();finish(scene);}
  finally{
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  }
  scene.updateMatrixWorld();
  return scene.children.filter(m=>m.isMesh&&!m.geometry.isInstancedBufferGeometry&&!m.isInstancedMesh&&!m.material.transparent);
}

test('一辆街车在近侧停止线短停，远侧让行，两次经过斑马线均为绿灯',()=>{
  const visits=new Set();
  for(let frame=0;frame<duration*60;frame++){
    const t=frame/60,p=trafficAt(t);
    // 斑马线 Z=-22，长 2.18 米。车头车尾离中心均小于 1.66 米。
    if(Math.abs(p.z+22)<1.09+1.66){
      assert.equal(signalAt(t),'green','过街 '+t);
      visits.add(Math.sign(p.x));
    }
    if(t>=46&&t<=51.5)assert.ok(p.z+1.66< -23.09);
    if(t>=7.55&&t<=8.39)assert.ok(p.brake&&Math.abs(p.z+17.14)<1e-8);
    if(t>=47&&t<=77.57)assert.ok(p.brake&&Math.abs(p.z+26.55)<1e-8);
  }
  assert.deepEqual([...visits],[-1,1]);
  assert.ok(trafficAt(25.4).travel>trafficAt(27).travel&&trafficAt(27).reverse);
  assert.ok(trafficAt(27).travel>trafficAt(29).travel&&trafficAt(29).travel<trafficAt(31).travel);
});

test('按原始相位核验小车掉头与施工围栏、路缘、高架的净空及近车渐隐阈值',t=>{
  const {car,body,solid,update}=rig();
  const bounds=new T.Box3(),b=new T.Box3(),eye=new T.Vector3();
  const swept=new T.Box3(),poses=[];
  let side=10,end=10,nearest=10;
  for(let k=0;k<=duration*30;k++){
    const s=k/30;
    update(s,poseAt(s));car.updateMatrixWorld();
    bounds.makeEmpty();
    for(const mesh of solid)bounds.union(b.setFromObject(mesh,true));
    // 主路边石内沿 2.79，工地围挡最靠近街口的表面约 -51.9。
    const edge=Math.max(bounds.max.x,-bounds.min.x);
    side=Math.min(side,2.79-edge);
    end=Math.min(end,bounds.min.z+51.9);
    assert.ok(bounds.min.z>track.z+3 && bounds.max.y<1.61);
    assert.ok(bounds.min.y>=-1e-6&&bounds.min.y<.002,'轮胎接地 '+s);
    const pose=bounds.clone();
    pose.min.y=.06; // 排除路面、标线和井盖，避免把接地算成碰撞。
    swept.union(pose);poses.push(pose);
    for(const aspect of [16/9,390/844,1.2,2.4]){
      const p=poseAt(s,aspect);
      nearest=Math.min(nearest,bounds.distanceToPoint(eye.set(p.x,p.y,p.z)));
      update(s,p);
      assert.ok(car.visible&&body.material.opacity===1,'自动导览误触发淡出 '+s);
    }
  }
  t.diagnostic('最小包围盒间距（米） 路缘 '+side.toFixed(3)+'，围栏 '+end.toFixed(3)+'，相机 '+nearest.toFixed(3));
  assert.ok(side>.12&&end>1.4&&nearest>.38);
  // 全程总范围会碰到路边塔脚，转弯时才用到的路宽不能代表直行路段。
  const tri=new T.Triangle();
  let checked=0,candidates=0;
  for(const mesh of roadMeshes()){
    if(!swept.intersectsBox(b.setFromObject(mesh)))continue;
    const {attributes,index}=mesh.geometry;
    for(let i=0;i<index.count;i+=3){
      tri.setFromAttributeAndIndices(attributes.position,...index.array.subarray(i,i+3));
      for(const p of [tri.a,tri.b,tri.c])p.applyMatrix4(mesh.matrixWorld);
      checked++;
      if(!swept.intersectsTriangle(tri))continue;
      candidates++;
      const hit=poses.findIndex(pose=>pose.intersectsTriangle(tri));
      assert.equal(hit,-1,'车辆与路上实体相交于 '+hit/30+' 秒');
    }
  }
  assert.ok(checked>0);
  t.diagnostic('道路静态三角面 '+checked+' 个，逐帧复核 '+candidates+' 个');
});

test('换位在所有取景的视锥外，行车相位回零时位置、朝向、滚动与速度连续',()=>{
  const {car,update}=rig();
  const planes=new T.Frustum(),matrix=new T.Matrix4(),bounds=[];
  for(const time of [85.99999,86]){
    update(time);car.updateMatrixWorld();
    // 包括车灯在地面的投影面。
    for(const mesh of car.children)bounds.push(new T.Box3().setFromObject(mesh));
  }
  for(const aspect of [16/9,390/844,1.2,2.4]){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    for(let k=0;k<=duration*30;k++){
      const t=k/30,p=poseAt(t,aspect);
      camera.position.set(p.x,p.y,p.z);camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
      camera.zoom=bridgeZoom(t,aspect);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      planes.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      assert.ok(!bounds.some(b=>planes.intersectsBox(b)),'换位被看到 '+t);
    }
  }
  const step=1/60,p=trafficAt(0),a=trafficAt(duration-step),b=trafficAt(step);
  assert.deepEqual(p,trafficAt(duration));
  for(const k of ['x','z','yaw','steer','travel']){
    assert.ok(Math.abs(b[k]-2*p[k]+a[k])<1e-8,k);
  }
  assert.ok(b.z<a.z&&a.z-b.z<.12);
});

test('两张前排座位留空，车轮随路程转动、停稳时锁定，定点太近时淡隐，倒拖后恢复',()=>{
  const {car,body,update}=rig();
  // 车内从前排靠背到方向盘之间留空，防止又合入人物形状。
  const empty=new T.Box3(new T.Vector3(-.545,1.045,-.415),new T.Vector3(.545,1.437,.038));
  const {index,attributes}=body.geometry,tri=new T.Triangle();
  for(let i=0;i<index.count;i+=3){
    tri.setFromAttributeAndIndices(attributes.position,...index.array.subarray(i,i+3));
    assert.ok(!empty.intersectsTriangle(tri),'前座被占用');
  }
  const wheels=car.children.filter(m=>m.name.endsWith('轮'));
  assert.equal(wheels.length,4);
  update(.5);
  const angle=wheels[0].rotation.x;
  assert.ok(angle<0);
  update(48);
  const stopped=wheels[0].rotation.x;
  update(75);
  assert.equal(wheels[0].rotation.x,stopped);
  update(27);
  assert.ok(wheels[0].rotation.y>0&&wheels[1].rotation.y>0);
  assert.ok(wheels[0].rotation.y!==wheels[1].rotation.y);
  const p=trafficAt(.5);
  update(.5,{x:p.x,z:p.z,y:1.64});
  assert.equal(car.visible,false);
  update(.5);
  assert.equal(wheels[0].rotation.x,angle);
  assert.ok(car.visible&&body.material.opacity===1&&!body.material.transparent);
});
