import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildTrain} from '../src/train.js';
import {crossing,track,trainX} from '../src/rail.js';
import {fieldOfView} from '../src/lens.js';
import {poseAt,bridgeZoom} from '../src/motion.js';
import {duration,phaseAt,stops,railMid,railPhase,riverStart as settle,riverEnd as leave} from '../src/pace.js';

const aspects=[390/844,772/764,16/9,2.4,32/9];
const rate=120;

function shot(second,aspect){
  const phase=phaseAt(second);
  const {x,y,z,pitch,yaw}=poseAt(phase,aspect);
  return [x,y,z,pitch,yaw,bridgeZoom(phase,aspect)];
}

test('河岸固定构图覆盖车体和倒影进出画，列车完全隐藏后仍留出静观时间',t=>{
  const local=new T.Box3().setFromObject(buildTrain(),true);
  const world=new T.Box3(),mirror=new T.Box3(),offset=new T.Vector3();
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  const enter=railMid-(crossing.limit+crossing.center)/crossing.speed;
  const exit=railMid+(crossing.limit-crossing.center)/crossing.speed;
  assert.deepEqual([settle,railMid,leave],[85.5,93,103.5]);
  assert.ok(leave-exit>=2);
  assert.equal(trainX(railPhase(exit+.0001)),null);
  assert.notEqual(trainX(railPhase(exit-.0001)),null);
  for(const aspect of aspects){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    const fixed=shot(railMid,aspect);
    let first=Infinity,last=-Infinity;
    for(let i=Math.floor(rate*enter);i<=rate*leave;i++){
      const sec=i/rate,frame=shot(sec,aspect);
      if(sec>=settle)assert.deepEqual(frame,fixed);
      const x=trainX(railPhase(sec));
      if(x===null)continue;
      const [px,py,pz,pitch,yaw,zoom]=frame;
      camera.position.set(px,py,pz);
      camera.rotation.set(pitch,yaw,0,'YXZ');
      camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      world.copy(local).translate(offset.set(x,track.top,track.z));
      // 用整车外包盒在水平河面上的镜像保守估计。忽略岸线和建筑遮挡，不模拟水纹折射。
      mirror.copy(world);
      mirror.min.y=-2*1.24-world.max.y;
      mirror.max.y=-2*1.24-world.min.y;
      const direct=frustum.intersectsBox(world),reflected=frustum.intersectsBox(mirror);
      if(sec===railMid){
        assert.ok(direct&&reflected);
        // 延用列车几何测试里的中间车窗。最宽画幅亦给水中窗灯留边。
        for(const y of [8.56,-2*1.24-8.56]){
          const point=new T.Vector3(x+3.78,y,track.z+1.4).project(camera);
          assert.ok(Math.abs(point.x)<.95 && Math.abs(point.y)<.95 && Math.abs(point.z)<1);
        }
      }
      if(direct||reflected){
        first=Math.min(first,sec);last=sec;
      }
    }
    assert.ok(first>settle+1 && first<railMid);
    assert.ok(last>railMid && last+.5<exit);
    assert.notDeepEqual(shot(leave+2,aspect),fixed);
    t.diagnostic('画幅 '+aspect.toFixed(3)+'，车体或镜像包围盒与视锥相交约 '+first.toFixed(2)+'–'+last.toFixed(2)+' 秒，余留 '+(leave-last).toFixed(2)+' 秒');
  }
});

test('步道至月舟通的偏航不回摆，含超宽过渡画幅，焦段停靠前收紧、离开后放开',()=>{
  const start=stops[2].time,end=stops[3].time;
  for(const aspect of [...aspects,2.7,3.07]){
    let prev=shot(start,aspect);
    for(let i=Math.floor(start*rate)+1;i<=end*rate;i++){
      const sec=i/rate,frame=shot(sec,aspect);
      assert.ok(frame[4]>=prev[4]-1e-10,'偏航回摆 '+aspect+' '+sec);
      const zoomChange=frame[5]-prev[5];
      assert.ok(sec<=settle?zoomChange>=-1e-10:zoomChange<=1e-10,'变焦回摆 '+aspect+' '+sec);
      prev=frame;
    }
  }
});

test('整圈平移、转向及变焦的加速度和逐步变化保持平缓',t=>{
  // 以真实秒数差分，前三个样点取自上一圈。偏航和仰角沿用整圈测试的二范数。
  const delta=(a,b)=>a.map((value,j)=>(value-b[j])*rate);
  const position=v=>Math.hypot(v[0],v[1],v[2]);
  const angle=v=>Math.hypot(v[3],v[4])*180/Math.PI;
  for(const aspect of aspects){
    const frame=i=>shot((i+duration*rate)%(duration*rate)/rate,aspect);
    let p=frame(-1),v=delta(p,frame(-2)),a=delta(v,delta(frame(-2),frame(-3)));
    let linear=0,angular=0,zoom=0;
    for(let i=0;i<duration*rate;i++){
      const next=frame(i),velocity=delta(next,p),accel=delta(velocity,v);
      const change=delta(accel,a);
      linear=Math.max(linear,position(accel));
      angular=Math.max(angular,angle(accel));
      zoom=Math.max(zoom,Math.abs(accel[5]));
      // 限制相邻步的加速度变化率，能捕捉锚点处的加速度突跳。
      assert.ok(position(change)<1 && angle(change)<6 && Math.abs(change[5])<.045,
        '加速度变化过快，时刻 '+i/rate);
      p=next;v=velocity;a=accel;
    }
    t.diagnostic('画幅 '+aspect.toFixed(3)+'，加速度峰值 '+linear.toFixed(3)+' 米/秒²，'+angular.toFixed(3)+' 度/秒²，倍率 '+zoom.toFixed(4)+'/秒²');
    assert.ok(linear<.42 && angular<3.5 && zoom<.04);
  }
});

test('河岸落位、再启程和回环两侧的位移、角度、焦段均以近零速度及加速度衔接',()=>{
  // 同一侧用四个采样点做二阶精度单边差分，避免中心差分把接点两侧的突变相互抵消。
  for(const aspect of aspects)for(const sec of [settle,leave,duration]){
    const center=shot(sec,aspect);
    for(const dt of [-1/600,1/600]){
      const sample=k=>shot((sec+k*dt)%duration,aspect);
      const a=sample(1),b=sample(2),c=sample(3);
      center.forEach((p,j)=>{
        const v=(-3*p+4*a[j]-b[j])/(2*dt);
        const acc=(2*p-5*a[j]+4*b[j]-c[j])/(dt*dt);
        assert.ok(Math.abs(v)<1e-5&&Math.abs(acc)<1e-4,[aspect,sec,dt,j,v,acc].join(' '));
      });
    }
  }
});
