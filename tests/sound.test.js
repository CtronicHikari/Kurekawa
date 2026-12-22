import test from 'node:test';
import assert from 'node:assert/strict';
import {createSound,sampleRate as rate,blockSize as size,cycleSamples} from '../src/sound.js';
import {createRailVoice,travel,wheelEvents} from '../src/railvoice.js';
import {poseAt} from '../src/motion.js';
import {phaseAt,duration,railMid,railPhase} from '../src/pace.js';
import {crossing,consist,track,trainX} from '../src/rail.js';
import {soundTimes} from '../tools/listen.mjs';
import {transport} from '../src/player.js';

const train=createRailVoice(rate),render=createSound();
const pose=t=>poseAt(phaseAt(t));
function block(t,pin=null){
  const l=new Float32Array(size),r=l.slice();
  render(l,r,Math.round(t*rate),16/9,pin);
  return [l,r];
}
test('三节车共十二轴，中心接缝处按真实轴距先后经过，车速与模型相符',()=>{
  const center=wheelEvents.filter(hit=>hit.x===15);
  assert.equal(center.length,12);
  const offsets=[];
  for(const car of [1,0,-1])for(const b of [1,-1])for(const a of [1,-1])
    offsets.push(car*consist.spacing+b*consist.bogie+a*consist.axle);
  center.forEach(({x,time},i)=>{
    assert.ok(Math.abs(trainX(railPhase(time))+offsets[i]-x)<1e-9);
  });
  assert.ok(Math.abs(center[1].time-center[0].time-2*consist.axle/crossing.speed)<1e-10);
});

test('运动声源按传播时差换算发声时刻，靠近时升调，驶离时降调，转身时声像翻转',()=>{
  const p=pose(railMid);
  for(const t of [88,93,98]){
    const {distance,emitted,pan}=travel(t,0,p);
    assert.ok(Math.abs(distance-Math.hypot(trainX(railPhase(emitted))-p.x,track.z-p.z,track.top+.55-p.y))<1e-8);
    assert.ok(Math.abs((t-emitted)*343-distance)<1e-8);
    const reverse=travel(t,0,{...p,yaw:p.yaw+Math.PI});
    assert.ok(Math.abs(pan+reverse.pan)<1e-8);
  }
  const speed=t=>(travel(t+.01,0,p).emitted-travel(t,0,p).emitted)*100;
  assert.ok(speed(88)>1.015 && speed(98)<.985);
});

test('列车在画外已有先声，峰值在桥中附近，声场从左到右，尾音消失后无列车残留',t=>{
  function energy(start){
    let l=0,r=0;
    const a=new Float32Array(size),b=a.slice();
    for(let i=0;i<rate;i+=size){
      const f=start*rate+i;
      train(a.fill(0),b.fill(0),f,pose(f/rate),pose((f+size)/rate));
      for(let j=0;j<size;j++){l+=a[j]**2;r+=b[j]**2;}
    }
    return {l,r,p:(l+r)/(2*rate)};
  }
  const values=Array.from({length:33},(_,i)=>energy(i+77));
  const at=s=>values[s-77];
  const max=Math.max(...values.map(v=>v.p));
  const peak=77+values.findIndex(v=>v.p===max);
  assert.equal(at(77).p+at(109).p,0);
  assert.ok(at(81).p>0&&at(104).p>0);
  assert.ok(at(87).l>2*at(87).r&&at(99).r>2*at(99).l);
  assert.ok(at(81).p<at(86).p&&at(86).p<at(92).p);
  assert.ok(at(93).p>at(99).p&&at(99).p>at(104).p);
  assert.ok(peak>=91&&peak<=94);
  t.diagnostic('列车单独一秒均方能量最高区间 '+peak+'–'+(peak+1)+' 秒');
});

test('跳转可重现、定点改变听感、回环连续且全程保留余量',t=>{
  const a=block(92.14);
  assert.notDeepEqual(block(92.14,0),a);
  block(35.1);assert.deepEqual(a,block(92.14));
  const end=block(duration-.01),begin=block(0);
  for(let ch=0;ch<2;ch++){
    const diff=Math.abs(end[ch].at(-1)-begin[ch][0]);
    assert.ok(diff<.015);
  }
  const l=a[0],r=a[1];let peak=0,square=0;
  for(let i=0;i<cycleSamples;i+=size){
    render(l.fill(0),r.fill(0),i);
    for(let j=0;j<size;j++){
      peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]));
      square+=l[j]*l[j]+r[j]*r[j];
    }
  }
  assert.ok(peak>.1&&peak<.9);
  t.diagnostic('整圈峰值 '+(20*Math.log10(peak)).toFixed(2)+' dBFS，RMS '+(10*Math.log10(square/(2*cycleSamples))).toFixed(2)+' dBFS');
});

test('对照视频从河岸等待到转镜无剪切，36 秒连续跨圈',()=>{
  assert.equal(soundTimes.length,1200);
  assert.equal(soundTimes[13*30],railMid);
  for(let i=0;i<26*30;i++)assert.equal(soundTimes[i],80+i/30);
  assert.equal(soundTimes[26*30],25);
  for(let i=0;i<8*30;i++)assert.equal(soundTimes[32*30+i],duration-4+i/30);
});

test('播放队列在换圈处连续，移机和手动跳转撤掉旧节点，暂停不重复排队',()=>{
  const queue=[],frames=[];
  const ctx={
    state:'running',currentTime:0,
    createGain:()=>({gain:{setTargetAtTime(){},cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}),
    createBuffer:(ch,n,sr)=>{assert.deepEqual([ch,n,sr],[2,12000,48000]);return {getChannelData:()=>new Float32Array(n)};},
    createBufferSource:()=>({connect(){},disconnect(){},start(time){queue.push(this);this.time=time;},stop(time){this.stopTime=time;}})
  };
  const audio=transport(ctx,(l,r,frame,aspect,pin)=>frames.push({frame,pin}));
  audio.sync(215.84,16/9,null);
  assert.equal(queue.length,2);
  const loop=frames.findIndex(o=>o.frame===0);
  assert.ok(loop>0);
  assert.equal(frames[loop-1].frame,cycleSamples-size);
  ctx.currentTime=.21;audio.sync(216.05,16/9,null);
  assert.equal(queue.length,3);
  assert.equal(queue[0].stopTime,undefined);
  assert.equal(queue[2].time-queue[0].time,.5);
  audio.sync(216.05,16/9,38);
  assert.equal(frames.at(-1).pin,38);
  assert.ok(queue.slice(0,3).every(o=>o.stopTime>ctx.currentTime));
  audio.sync(93,16/9,null);assert.equal(frames.at(-1).pin,null);
  assert.ok(frames.at(-1).frame<94*rate);
  audio.stop();audio.stop();
  assert.ok(queue.every(o=>o.stopTime>ctx.currentTime));
  ctx.state='suspended';audio.sync(94,16/9,null);
  assert.equal(queue.length,7);
});

test('竖屏镜头用同一时间线闭环，保留河岸停靠和列车前后余量',async()=>{
  const {reelShots,reelTimes}=await import('../tools/listen.mjs');
  assert.equal(reelTimes.length,1344);
  assert.equal(reelTimes.length*rate/30%1024,0);
  assert.equal(reelTimes[18*30],railMid);
  const [first]=reelShots[0],[start,len]=reelShots.at(-1);
  assert.equal(start+len,first);
  for(let i=0;i<24*30;i++)assert.equal(reelTimes[180+i],81+i/30);
  const before=pose(reelTimes.at(-1)),after=pose(reelTimes[0]);
  assert.ok(Math.hypot(before.x-after.x,before.y-after.y,before.z-after.z)<.05);
  assert.ok(Math.abs(before.yaw-after.yaw)<.015);
});
