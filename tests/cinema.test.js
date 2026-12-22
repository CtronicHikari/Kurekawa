import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {poseAt,bridgeZoom} from '../src/motion.js';
import {duration,phaseAt,riverStart,stops} from '../src/pace.js';
import {fieldOfView} from '../src/lens.js';

const rate=120;
const aspects=[.4,390/844,9/16,.68,1,16/9,2.4,32/9];

test('电影长镜按真实秒数检查整圈角速度、平移和焦段变化，包含停靠与接缝',t=>{
  const diff=(a,b)=>a.map((v,i)=>(v-b[i])*rate);
  const linear=v=>Math.hypot(v[0],v[1],v[2]);
  const angular=v=>Math.hypot(v[3],v[4])*180/Math.PI;
  for(const aspect of aspects){
    function shot(tick){
      const phase=phaseAt((tick+duration*rate)%(duration*rate)/rate);
      const {x,y,z,pitch,yaw}=poseAt(phase,aspect);
      return [x,y,z,pitch,yaw,bridgeZoom(phase,aspect)];
    }
    const peaks=[0,0,0,0,0];
    let prev=shot(-1),speed=diff(prev,shot(-2));
    for(let i=0;i<duration*rate;i++){
      const next=shot(i),v=diff(next,prev),a=diff(v,speed);
      const values=[linear(v),angular(v),linear(a),angular(a),Math.abs(v[5])];
      for(let j=0;j<values.length;j++)peaks[j]=Math.max(peaks[j],values[j]);
      prev=next;speed=v;
    }
    const limits=[.85,6.3,.29,2.25,.086];
    assert.ok(peaks.every((v,j)=>v<limits[j]),[aspect,...peaks].join(' '));
    if(aspect===16/9)t.diagnostic('横屏平移、转角速度与加速度、倍率变化峰值 '+peaks.map(x=>x.toFixed(4)).join(' / '));
  }
});

function at(seconds,camera){
  const phase=phaseAt(seconds);
  const {x,y,z,pitch,yaw}=poseAt(phase,camera.aspect);
  camera.position.set(x,y,z);
  camera.rotation.set(pitch,yaw,0,'YXZ');
  camera.zoom=bridgeZoom(phase,camera.aspect);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

test('从步道转向桥时，近处树干平顺通过画面，前景不会一闪而过',t=>{
  // 从树根 XZ 中心向上取一固定参考点，二维投影距离按屏宽换算。
  // 此项只检查视差速度，枝叶轮廓和实际遮挡需观察实拍。
  for(const aspect of aspects){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    let previous=null,peak=0,count=0;
    for(let i=stops[2].time*rate;i<=riverStart*rate;i++){
      at(i/rate,camera);
      const p=new T.Vector3(4.75,1.86,-6.5).project(camera);
      if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1){
        previous=null;continue;
      }
      if(previous){
        const travel=.5*Math.hypot(p.x-previous.x,(p.y-previous.y)/aspect);
        peak=Math.max(peak,rate*travel);
      }
      previous=p;count++;
    }
    assert.ok(count>=rate*1.8 && peak<(aspect<.55?.58:.48),[aspect,count,peak].join(' '));
    if(aspect===16/9||aspect===9/16)t.diagnostic('画幅 '+aspect.toFixed(3)+' 树干参考点峰值 '+peak.toFixed(3)+' 画宽/秒');
  }
});

test('望向月舟喫茶店时横屏框住招牌四角，窄窗框住店名',()=>{
  // houses.js 中店铺中心为 (-5.79, -20)，横匾外移 0.25 米，尺寸 7.18 × 0.76 米。
  for(const aspect of aspects){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    const half=aspect>=16/9?3.59:1.3;
    for(let tick=131*rate;tick<=134*rate;tick++){
      at(tick/rate,camera);
      for(const dz of [-half,half])for(const dy of [-.38,.38]){
        const p=new T.Vector3(-5.54,3.025+dy,-20+dz).project(camera);
        assert.ok(Math.abs(p.x)<.95&&Math.abs(p.y)<.95&&Math.abs(p.z)<1,
          [aspect,tick/rate,p.x,p.y].join(' '));
      }
    }
  }
});
