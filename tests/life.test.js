import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {poseAt,duration as span} from '../src/motion.js';
import {atPhase,duration,phaseAt,promenade,railMid,railPhase,railStart,roadPhase,stops,tempo} from '../src/pace.js';
import {households,roomLight} from '../src/rooms.js';
import {trafficAt,installTraffic} from '../src/traffic.js';
import {doorwayAt} from '../src/door.js';
import {signalAt} from '../src/signal.js';
import {crossing,trainX} from '../src/rail.js';

const near=(a,b,epsilon=1e-8)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<epsilon,a+' ≈ '+b);
const aspects=[16/9,390/844,1,2.4];
const carAt=t=>trafficAt(roadPhase(t));

test('慢游按实际秒数跳转、暂停、定点、切站和重播，锁定时继续走时',()=>{
  assert.equal(duration,216);
  assert.deepEqual(stops.map(s=>s.time),[0,29.25,65.25,117,148.5,171]);
  const guide=promenade(2);
  guide.advance(10);
  assert.equal(guide.time,stops[1].time);
  assert.equal(guide.cameraTime,13);
  guide.toggle();guide.togglePin();guide.advance(stops[2].time-stops[1].time);
  assert.equal(guide.stop,1);
  assert.equal(guide.cameraTime,13);
  assert.equal(guide.phase,29);
  guide.seek(railStart);
  assert.equal(guide.cameraTime,13);
  guide.station(stops[4].time);guide.advance(2);
  assert.equal(guide.cameraTime,58);
  near(guide.time,150.5);
  guide.togglePin();
  near(guide.cameraTime,phaseAt(150.5));
  guide.restart();
  assert.ok(guide.playing&&!guide.pinned&&guide.time===0&&guide.elapsed===0);
  assert.ok(promenade(0,5).pinned);
});

test('河岸停留期间位置相位不变，实秒进度、倒拖和定点切换仍可独立定位',()=>{
  assert.equal(tempo,2.25);
  assert.equal(atPhase(38),85.5);
  for(const phase of [0,13,29,37.999,38,38.001,44,58,68,span]){
    near(phaseAt(atPhase(phase)),phase);
  }
  const guide=promenade();
  for(const sec of [85.5,railMid,103.5,railStart]){
    guide.seek(sec);
    near(guide.time,sec);near(guide.elapsed,sec);
    assert.equal(guide.phase,38);assert.equal(guide.cameraTime,38);
    assert.equal(guide.stop,2);
  }
  guide.togglePin();guide.advance(117-railStart);
  near(guide.phase,44);
  assert.equal(guide.cameraTime,38);assert.equal(guide.stop,2);
  guide.togglePin();
  near(guide.cameraTime,44);assert.equal(guide.stop,3);
});

test('实际时间 120 Hz 逐帧检查慢速平移、缓转和仰望天空时的静止段',t=>{
  for(const aspect of aspects){
    let prev=poseAt(0,aspect),speed=0,turn=0;
    const sky=poseAt(58,aspect);
    for(let k=1;k<=duration*120;k++){
      const sec=k/120,p=poseAt(phaseAt(sec),aspect);
      speed=Math.max(speed,120*Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z));
      turn=Math.max(turn,120*Math.hypot(p.yaw-prev.yaw,p.pitch-prev.pitch)*180/Math.PI);
      if(sec>=stops[4].time&&sec<=atPhase(59.25))assert.deepEqual(p,sky);
      prev=p;
    }
    t.diagnostic('画幅 '+aspect.toFixed(3)+'，峰值 '+speed.toFixed(3)+' 米/秒，'+turn.toFixed(3)+' 度/秒');
    assert.ok(speed<.93&&turn<8.8);
  }
});

test('店门只在店前开合一次，十扇窗每圈各亮灭一次，导览接点没有闪断',()=>{
  const ids=Object.keys(households);
  assert.equal(ids.length,10);
  for(const id of ids){
    let last=roomLight(id,0),on=0,off=0;
    assert.equal(last,roomLight(id,phaseAt(duration)));
    for(let i=1;i<=duration*60;i++){
      const level=roomLight(id,phaseAt(i/60));
      assert.ok(level>=0&&level<=1&&Math.abs(level-last)<.038);
      if(last<.5&&level>=.5)on++;
      if(last>=.5&&level<.5)off++;
      last=level;
    }
    assert.equal(on,1,id);assert.equal(off,1,id);
  }
  const bank=['living','reading','study','upstairs'].map(id=>[roomLight(id,phaseAt(54)),roomLight(id,phaseAt(66.375))]);
  assert.deepEqual(bank,[[0,1],[1,0],[0,1],[0,1]]);
  // 用导览实际秒数校验开闭边界。12.4 × 2.25 比 27.9 秒整帧的浮点值大一个舍入单位。
  for(let k=0;k<=duration*60;k++){
    const sec=k/60,{open}=doorwayAt(phaseAt(sec));
    if(sec<=25.9875||sec>=35.2125)assert.equal(open,0);
    else if(sec>=27.9&&sec<=32.9625)assert.equal(open,1);
    else assert.ok(open>0&&open<1);
  }
});

test('慢游中小车往返两次绿灯通过，红灯时停在斑马线外',t=>{
  const visits=[];
  let inside=false;
  for(let i=0;i<duration*120;i++){
    const sec=i/120,p=carAt(sec),signal=signalAt(phaseAt(sec));
    const over=Math.abs(p.z+22)<1.09+1.66;
    if(over&&!inside)visits.push({lane:Math.sign(p.x),start:sec});
    if(!over&&inside)visits.at(-1).end=sec;
    if(over)assert.equal(signal,'green');
    if(signal==='red')assert.ok(p.brake&&p.z+1.66< -23.09);
    inside=over;
  }
  assert.deepEqual(visits.map(v=>v.lane),[-1,1]);
  t.diagnostic('占用横道的采样时段（秒） '+visits.map(v=>v.start.toFixed(3)+'–'+v.end.toFixed(3)).join('，'));
});

test('四种画幅下镜头与车身保持间隔，自动播放不触发近距离淡出',t=>{
  const scene=new T.Scene(),update=installTraffic(scene);
  const car=scene.children[0],body=car.getObjectByName('暮川小车 · 车体');
  body.geometry.computeBoundingBox();
  const eye=new T.Vector3();
  let gap=Infinity;
  // 首帧车身和近光晕都在镜头后方。地面灯光仍可照到路口。
  for(const aspect of aspects){
    const pose=poseAt(0,aspect);
    update(roadPhase(0),pose);
    assert.ok(car.position.z-1.66>pose.z);
  }
  for(let k=0;k<=duration*120;k++){
    const sec=k/120,phase=roadPhase(sec);
    for(const aspect of aspects){
      const pose=poseAt(phaseAt(sec),aspect);
      update(phase,pose);
      assert.ok(car.visible&&body.material.opacity===1);
      // 将相机变换到车体局部坐标，按包含后视镜的车身包围盒保守计算。
      eye.copy(pose);car.worldToLocal(eye);
      gap=Math.min(gap,body.geometry.boundingBox.distanceToPoint(eye));
    }
  }
  t.diagnostic('车身包围盒最小间距 '+gap.toFixed(3)+' 米');
  assert.ok(gap>.35);
});

test('车辆在长停起止处平滑衔接，跨圈时保持车轮路程、车速和朝向',()=>{
  const dt=1e-4;
  // 通过单调的行车相位定位每段停车的开始与结束，车速调整后仍检查实际拐点。
  function boundary(phase,right=false){
    let lo=0,hi=duration;
    for(let i=0;i<48;i++){
      const mid=(lo+hi)/2,value=roadPhase(mid);
      if(value<phase||right&&value===phase)lo=mid;
      else hi=mid;
    }
    return hi;
  }
  const start=boundary(21.3),end=boundary(21.3,true);
  assert.ok(end-start>10);
  near(boundary(47),atPhase(46));
  for(let i=85*60;i<=104*60;i++)assert.deepEqual(carAt(i/60),carAt(85));
  for(const t of [start,end,boundary(35.5),boundary(35.5,true),boundary(47),boundary(77.58),duration]){
    const a=carAt(t-dt),p=carAt(t),b=carAt((t+dt)%duration);
    for(const key of ['x','z','yaw','steer','travel']){
      near(a[key],p[key],.0003);
      near(b[key]-p[key],p[key]-a[key],1e-7);
    }
  }
  assert.deepEqual(carAt(duration),carAt(0));
  assert.ok(carAt(dt).z<carAt(duration-dt).z);
});

test('列车按实秒匀速过桥，河岸停留和倒拖不改变列车的时钟',()=>{
  near(railStart,86.15);
  near(railPhase(railStart),crossing.start);
  near(railMid,93);
  near(trainX(railPhase(railMid)),crossing.center);
  near(trainX(railPhase(railMid+.5))-trainX(railPhase(railMid-.5)),11.8);
  const guide=promenade();
  guide.seek(railStart);
  const start=trainX(railPhase(guide.time));
  for(let k=1;k<=15*60;k++){
    guide.advance(1/60);
    near(trainX(railPhase(guide.time)),start+k/60*crossing.speed);
  }
  guide.advance(1);
  assert.equal(trainX(railPhase(guide.time)),null);
  guide.seek(railMid);guide.toggle();guide.advance(5);
  near(trainX(railPhase(guide.time)),crossing.center);
  for(const sec of [0,duration])assert.equal(trainX(railPhase(sec)),null);
});

test('连续三圈的相机、门、灯和小车都平稳回到街口，环境时钟保留余量',()=>{
  const guide=promenade(),step=1/60;
  for(let lap=1;lap<=3;lap++){
    guide.advance(duration-guide.time-step/2);
    const end=guide.cameraTime,car=carAt(guide.time);
    const lights=Object.keys(households).map(id=>roomLight(id,guide.phase));
    assert.equal(guide.stop,stops.length-1);
    assert.equal(signalAt(guide.phase),'green');
    assert.equal(doorwayAt(guide.phase).open,0);
    guide.advance(step);
    near(guide.time,step/2);
    near(guide.elapsed,lap*duration+step/2);
    assert.equal(guide.stop,0);
    assert.equal(signalAt(guide.phase),'green');
    assert.equal(doorwayAt(guide.phase).open,0);
    assert.deepEqual(Object.keys(households).map(id=>roomLight(id,guide.phase)),lights);
    near(carAt(guide.time).z,car.z,.05);
    for(const aspect of aspects){
      const a=poseAt(end,aspect),b=poseAt(guide.cameraTime,aspect);
      for(const key of ['x','y','z','pitch','yaw'])near(a[key],b[key],1e-5);
    }
  }
});

test('完整长镜逐帧推进与按实秒重拍一致，跨圈后仍连续播放三秒',()=>{
  const guide=promenade(),capture=promenade();
  for(let frame=0;frame<=(duration+3)*30;frame++){
    const sec=frame/30;
    if(frame)guide.advance(1/30);
    capture.seek(0);capture.advance(sec);
    near(guide.elapsed,sec);near(capture.elapsed,sec);
    near(capture.cameraTime,phaseAt(sec%duration));
    const delta=Math.abs(guide.cameraTime-capture.cameraTime);
    near(Math.min(delta,span-delta),0);
    assert.equal(guide.cameraTime,guide.phase);
    assert.equal(signalAt(guide.phase),signalAt(capture.phase));
    near(doorwayAt(guide.phase).open,doorwayAt(capture.phase).open);
    near(carAt(guide.time).travel,carAt(capture.time).travel);
    const actual=trainX(railPhase(guide.time)),expected=trainX(railPhase(capture.time));
    if(expected===null)assert.equal(actual,null);
    else near(actual,expected);
  }
  near(guide.elapsed,duration+3);near(guide.time,3);
});
