import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildTrain} from '../src/train.js';
import {phaseAt,railMid,railPhase} from '../src/pace.js';
import {track,crossing,trainX} from '../src/rail.js';
import {bridgeZoom,poseAt,tour,stops,duration} from '../src/motion.js';
import {reflectionKey} from '../src/air.js';
import {fieldOfView} from '../src/lens.js';

test('列车合批完整，轮对落在轨上，受电弓与接触线相切',t=>{
  const vehicle=buildTrain();
  const bounds=new T.Box3().setFromObject(vehicle);
  assert.ok(Math.abs(bounds.min.y)<.0001);
  assert.ok(Math.abs(bounds.max.y+track.top-track.contact)<.0001);
  assert.ok(bounds.min.x>=-26.25 && bounds.max.x<=26.25);
  assert.ok(bounds.min.z>=-1.43 && bounds.max.z<=1.43);
  let vertices=0,triangles=0;
  const wheels=[new Set(),new Set()];
  const tri=new T.Triangle();
  for(const mesh of vehicle.children){
    assert.equal(mesh.castShadow,false);
    const g=mesh.geometry,p=g.getAttribute('position');
    vertices+=p.count;triangles+=g.index.count/3;
    for(const a of Object.values(g.attributes)){
      assert.equal(a.count,p.count);
      assert.ok(a.array.every(Number.isFinite));
    }
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>.0001)continue;
      const z=p.getZ(i);
      assert.ok(Math.abs(Math.abs(z)-track.gauge/2)<.071);
      wheels[Number(z>0)].add(p.getX(i));
    }
    for(let i=0;i<g.index.count;i+=3){
      const ids=g.index.array.subarray(i,i+3);
      assert.ok(ids.every(n=>n<p.count));
      tri.setFromAttributeAndIndices(p,...ids);
      assert.ok(tri.getArea()>1e-8);
    }
  }
  assert.equal(wheels[0].size,12);
  assert.deepEqual(...wheels);
  const [length,height,width]=bounds.getSize(new T.Vector3()).toArray();
  t.diagnostic(vehicle.children.length+' 个网格，'+vertices+' 顶点，'+triangles+' 三角形，长宽高 '+[length,width,height].map(v=>v.toFixed(3)).join(' / '));
});

test('过桥按导览时间匀速推进，暂停、倒拖、重播和跨圈都能重现',()=>{
  const g=tour();
  g.seek(crossing.mid);
  assert.equal(trainX(g.time),crossing.center);
  g.toggle();g.advance(8);
  assert.equal(trainX(g.time),crossing.center);
  g.seek(crossing.start);g.toggle();g.advance(crossing.mid-crossing.start);
  assert.equal(trainX(g.time),crossing.center);
  const x=trainX(g.time);
  g.advance(.5);assert.ok(Math.abs(trainX(g.time)-x-crossing.speed*.5)<1e-9);
  g.restart();assert.equal(trainX(g.time),null);
  for(let lap=1;lap<=3;lap++){
    g.advance(crossing.mid);
    assert.ok(Math.abs(trainX(g.time)-x)<1e-8);
    g.advance(duration-crossing.mid-.001);assert.equal(trainX(g.time),null);
    g.advance(.001);assert.equal(trainX(g.time),null);
  }
  assert.equal(trainX(duration),null);
  assert.equal(trainX(0),null);
  let entries=0,previous=null;
  for(let frame=0;frame<=duration*60;frame++){
    const p=trainX(frame/60);
    if(p!==null&&previous===null)entries++;
    if(p!==null&&previous!==null)assert.ok(Math.abs(p-previous-crossing.speed/60)<1e-9);
    previous=p;
  }
  assert.equal(entries,1);
});

test('横屏、侧栏、竖屏的河岸镜头均能取到车窗和它的水面镜像，原景点及首尾焦段不变',()=>{
  for(const aspect of [16/9,772/764,390/844,2.4]){
    for(const {time} of stops)assert.equal(bridgeZoom(time,aspect),1);
    assert.equal(bridgeZoom(duration,aspect),1);
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    for(const [relative,car] of [[-1.65,17.5],[-.25,0],[2.75,-17.5]]){
      const second=railMid+relative,time=phaseAt(second);
      const p=poseAt(time,aspect),x=trainX(railPhase(second));
      camera.position.set(p.x,p.y,p.z);
      camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
      camera.zoom=bridgeZoom(time,aspect);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      // 选朝向河心的一节车厢的主窗。只检查构图，遮挡另测。
      const wx=x+car+3.78;
      for(const y of [8.56,-2*1.24-8.56]){
        const ndc=new T.Vector3(wx,y,track.z+1.4).project(camera);
        assert.ok(Math.abs(ndc.x)<1 && Math.abs(ndc.y)<1 && ndc.z<1,
          [aspect,second,ndc.x,ndc.y].join(' '));
      }
    }
  }
});

test('固定机位的反射缓存跟随车辆移动、进出画面与变焦更新',()=>{
  const camera=new T.PerspectiveCamera();
  const key=x=>reflectionKey(camera,x);
  const still=key(null);
  assert.notEqual(still,key(0));
  assert.notEqual(key(0),key(.01));
  assert.equal(key(null),still);
  camera.zoom=1.3;
  assert.notEqual(key(null),still);
  const zoomed=key(null);
  camera.position.x+=.02;camera.updateMatrixWorld();
  assert.notEqual(key(null),zoomed);
});
