import test from 'node:test';
import assert from 'node:assert/strict';
import {seconds,season,tide,rate,periodic} from '../src/edition.js';
import {duration,phaseAt} from '../src/pace.js';
import {poseAt} from '../src/motion.js';
import {fieldOfView} from '../src/lens.js';
import {transport} from '../src/player.js';

test('母版的云层、枝梢与河面同圈，河水只在画面全在地平线上方时归位',()=>{
  assert.equal(seconds,duration);
  for(const freq of [-1.45,.0033,.134,1.26,5.18]){
    for(const cycles of [rate(freq)*duration/(2*Math.PI),periodic(freq)*duration]){
      assert.ok(Math.abs(cycles-Math.round(cycles))<1e-10);
    }
  }
  assert.deepEqual([0,112,156,200,216].map(season),[0,0,.5,1,1]);
  assert.equal(tide(duration),tide(0));
  for(let frame=1;frame<=duration*30;frame++){
    const t=frame/30;
    if(tide(t)<tide(t-1/30)){
      assert.equal(t,149);
      for(const s of [t-1/30,t]){
        assert.ok(poseAt(phaseAt(s),16/9).pitch>fieldOfView(16/9)*Math.PI/360);
      }
    }
  }
});

test('声卡时钟有偏差且延迟读数反复变化，跨圈仍在同一条连续音轨上播放',()=>{
  const queue=[],buffer=new Float32Array(12000);
  let stopped=0;
  const ctx={
    state:'running',currentTime:0,baseLatency:.012,outputLatency:0,
    createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}},connect(){}}),
    createBuffer:()=>({getChannelData:()=>buffer}),
    createBufferSource:()=>({connect(){},start(t){queue.push(t);},stop(){stopped++;}})
  };
  const sound=transport(ctx,()=>{});
  let t=0;
  sound.sync(t,16/9,null);
  for(let i=1;i<=222*60;i++){
    ctx.currentTime=i*1.005/60;
    ctx.outputLatency=Math.floor(i/30)%2*.13;
    const dt=sound.step(t,1/60);
    assert.ok(Math.abs(60*dt-1)<=.03500001);
    t+=dt;
    sound.sync(t,16/9,null);
  }
  assert.equal(stopped,0);
  assert.ok(queue.length>880&&Math.abs(t-ctx.currentTime)<.025);
  for(let i=1;i<queue.length;i++)assert.ok(Math.abs(queue[i]-queue[i-1]-.25)<1e-10);
  ctx.currentTime+=.5;
  sound.sync(t,16/9,null);
  assert.ok(stopped>0);
});
