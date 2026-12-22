import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {journeyPose,journeyZoom,journeyStops} from '../src/journey.js';
import {district} from '../src/district.js';
import {tour} from '../src/motion.js';
import {duration,phaseAt,riverStart,riverEnd,railMid,railPhase} from '../src/pace.js';
import {track,trainX} from '../src/rail.js';
import {fieldOfView} from '../src/lens.js';
import {finish} from '../src/build.js';
import {street} from '../src/street.js';
import {shop} from '../src/shop.js';
import {houses} from '../src/houses.js';
import {grove} from '../src/grove.js';
import {props} from '../src/props.js';

const formats=[.4,9/16,1,16/9,2.4,32/9];
const at=(t,aspect)=>journeyPose(phaseAt(t),aspect);

test('彼岸线的六个停靠点用导览秒数，定点跨圈保持取景，退出后回到当前进度',()=>{
  assert.equal(duration,216);
  assert.deepEqual(journeyStops.map(s=>s.name),['夕凪站','东岸灯窗','风铃食堂','观景台','高架桥下','夕凪小巷']);
  assert.deepEqual(journeyStops.map(s=>s.time),[0,30,47,riverStart,164,192]);
  for(const [j,{time}] of journeyStops.entries()){
    const guide=tour(0,j+1,journeyStops,duration);
    assert.equal(guide.stop,j);
    guide.advance(2*duration+.25);
    assert.equal(guide.cameraTime,time);
    guide.togglePin();
    assert.equal(guide.cameraTime,time+.25);
    guide.station(journeyStops[(j+1)%6].time);
    assert.equal(guide.stop,(j+1)%6);
  }
});

test('每秒 120 次采样整圈运镜与连接处，平移、俯仰、水平转动和倍率连续',t=>{
  const rate=120,n=duration*rate;
  const diff=(a,b)=>a.map((x,j)=>(x-b[j])*rate);
  const linear=v=>Math.hypot(v[0],v[1],v[2]);
  const angular=v=>Math.hypot(v[3],v[4])*180/Math.PI;
  const peaks=[0,0,0,0,0];
  for(const aspect of formats){
    assert.deepEqual(at(0,aspect),at(duration,aspect));
    const shot=i=>{
      const phase=phaseAt(((i+n)%n)/rate);
      const p=journeyPose(phase,aspect);
      return [p.x,p.y,p.z,p.pitch,p.yaw,journeyZoom(phase,aspect)];
    };
    let prev=shot(-1),speed=diff(prev,shot(-2));
    for(let i=0;i<n;i++){
      const p=shot(i),v=diff(p,prev),a=diff(v,speed);
      const values=[linear(v),angular(v),linear(a),angular(a),Math.abs(v[5])];
      for(let k=0;k<values.length;k++)peaks[k]=Math.max(peaks[k],values[k]);
      speed=v;prev=p;
    }
  }
  assert.ok(peaks.every((p,j)=>p<[.76,4.5,.28,1.74,.02][j]),peaks.join(' '));
  t.diagnostic('六种屏幅的位移、转角速度与加速度、倍率变化峰值 '+peaks.map(x=>x.toFixed(4)).join(' / '));
});

test('观景台先停再看车，85.5 至 103.5 秒取景不动，六种屏幅均框住车窗和倒影中心',()=>{
  assert.deepEqual([riverStart,railMid,riverEnd],[85.5,93,103.5]);
  assert.ok(trainX(railPhase(riverStart))<-40);
  assert.equal(trainX(railPhase(riverEnd)),null);
  for(const aspect of formats){
    const fixed=at(railMid,aspect),zoom=journeyZoom(phaseAt(railMid),aspect);
    for(let i=-1;i<=(riverEnd-riverStart)*30+1;i++){
      const s=riverStart+i/30;
      assert.deepEqual(at(s,aspect),fixed);
      assert.equal(journeyZoom(phaseAt(s),aspect),zoom);
    }
    const cam=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    cam.position.set(fixed.x,fixed.y,fixed.z);
    cam.rotation.set(fixed.pitch,fixed.yaw,0,'YXZ');
    cam.zoom=zoom;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const project=y=>new T.Vector3(trainX(railPhase(railMid)),y,track.z).project(cam);
    const window=project(8.1),reflection=project(-1.24*2-8.1);
    assert.ok(Math.abs(window.x)<.06&&window.y>0&&window.y<.75,aspect+' 车窗位置');
    assert.ok(project(9.89).y<.90&&project(-11.3).y>-.96,aspect+' 车顶和低处倒影留边');
    assert.ok(Math.abs(reflection.x)<.06&&reflection.y<0&&reflection.y>-.93,aspect+' 倒影位置');
  }
});

// 只代替 Canvas 光栅化。街景、树冠静态几何与合批都使用正式模块。
function makeScene(){
  const original=globalThis.document,scene=new T.Scene();
  const gradient=()=>({addColorStop(){}});
  const ctx={createLinearGradient:gradient,createRadialGradient:gradient,
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})};
  for(const key of ['putImageData','drawImage','fillRect','fillText','strokeRect','beginPath','rect',
    'arc','ellipse','lineTo','moveTo','clip','fill','stroke','bezierCurveTo','quadraticCurveTo',
    'save','restore','rotate','translate','scale','transform','setTransform'])ctx[key]=()=>{};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    street();shop(scene);houses();props();district(scene);grove(scene);finish(scene);
  }finally{
    if(original===undefined)delete globalThis.document;else globalThis.document=original;
  }
  scene.updateMatrixWorld(true);
  return scene;
}

test('整条彼岸线与静态实体保留净距，观景台能直接看到列车，站牌橱窗共用一张图集',t=>{
  const scene=makeScene();
  const signs=scene.children.filter(m=>m.name==='夕凪 · 站牌和橱窗');
  assert.equal(signs.length,1);
  const {width,height}=signs[0].material.map.image;
  assert.deepEqual([width,height],[2048,1024]);
  const meshes=scene.children.filter(m=>m.isMesh&&!m.material.transparent);
  const p=at(railMid),eye=new T.Vector3(p.x,p.y,p.z);
  const deck=new T.Raycaster(eye,new T.Vector3(0,-1,0)).intersectObjects(meshes,false)[0];
  assert.ok(Math.abs(deck.point.y-1.477)<.001);
  const dir=new T.Vector3(trainX(railPhase(railMid)),8.1,track.z).sub(eye);
  const ray=new T.Raycaster(eye,dir.clone().normalize(),.055,dir.length());
  assert.equal(ray.intersectObjects(meshes,false).length,0);

  // 用相机沿途的米格快速排除远处三角形。网格探测不含 GPU 上的叶片摆动。
  const bins=new Map(),margin=1,range=new T.Box3();
  for(let i=0;i<duration*8;i++){
    const a=at(i/8),v=new T.Vector3(a.x,a.y,a.z);
    range.expandByPoint(v);
    for(let x=Math.floor(a.x-margin);x<=Math.floor(a.x+margin);x++){
      for(let z=Math.floor(a.z-margin);z<=Math.floor(a.z+margin);z++){
        const key=x*1000+z;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push({v,time:i/8});
      }
    }
  }
  range.expandByScalar(margin);
  const tri=new T.Triangle(),points=[tri.a,tri.b,tri.c],hit=new T.Vector3();
  const local=new T.Matrix4(),model=new T.Matrix4(),bounds=new T.Box3();
  let min=margin,when;
  for(const mesh of meshes){
    const g=mesh.geometry,idx=g.index?.array,pos=g.attributes.position;
    if(!g.boundingBox)g.computeBoundingBox();
    const copies=mesh.isInstancedMesh?mesh.count:1;
    for(let j=0;j<copies;j++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(j,local);model.multiplyMatrices(mesh.matrixWorld,local)}
      else model.copy(mesh.matrixWorld);
      if(!bounds.copy(g.boundingBox).applyMatrix4(model).intersectsBox(range))continue;
      for(let i=0;i<(idx?.length??pos.count);i+=3){
        for(let k=0;k<3;k++)points[k].fromBufferAttribute(pos,idx?idx[i+k]:i+k).applyMatrix4(model);
        bounds.setFromPoints(points).intersect(range);
        if(bounds.isEmpty())continue;
        for(let x=Math.floor(bounds.min.x);x<=bounds.max.x;x++){
          for(let z=Math.floor(bounds.min.z);z<=bounds.max.z;z++){
            const list=bins.get(x*1000+z);
            if(!list)continue;
            for(const {v,time} of list){
              if(v.y<bounds.min.y-min||v.y>bounds.max.y+min)continue;
              const d=tri.closestPointToPoint(v,hit).distanceTo(v);
              if(d<min){min=d;when=time}
            }
          }
        }
      }
    }
  }
  t.diagnostic('全程 '+duration*8+' 个取样点，最近 '+min.toFixed(3)+' 米，位于 '+when+' 秒');
  assert.ok(min>.5,when+' 秒净距 '+min);
});
