import test from 'node:test';
import assert from 'node:assert/strict';
import {createTownSound} from '../src/townsound.js';
import {duration,phaseAt,roadPhase} from '../src/pace.js';
import {poseAt} from '../src/motion.js';

const rate=48000,n=480,mix=createTownSound(rate);
const pose=frame=>poseAt(phaseAt(frame/rate));
function block(frame,count=n){
  const left=new Float32Array(count),right=left.slice();
  mix(left,right,frame,pose(frame),pose(frame+count));
  return [left,right];
}
function energy(from,to,fixed){
  const left=new Float32Array(n),right=left.slice();
  let l=0,r=0;
  for(let frame=Math.round(rate*from);frame<Math.round(rate*to);frame+=n){
    mix(left.fill(0),right.fill(0),frame,fixed??pose(frame),fixed??pose(frame+n));
    for(let i=0;i<n;i++){l+=left[i]*left[i];r+=right[i]*right[i];}
  }
  return {l,r,rms:Math.sqrt((l+r)/(2*rate*(to-from)))};
}

test('街景音效可从任意采样定位，跨圈的接点没有幅度突变',()=>{
  const a=block(26*rate+381,137);
  const end=block(duration*rate-n),start=block(0);
  assert.deepEqual(block(26*rate+381,137),a);
  for(let k=0;k<2;k++){
    const join=Math.abs(start[k][0]-end[k].at(-1));
    const changes=end[k].map((s,i)=>i?Math.abs(s-end[k][i-1]):0);
    assert.ok(join<Math.max(...changes),join);
  }
});

test('车道声像和门扇运动相符，仰望星空比河岸安静',()=>{
  const incoming=energy(0,2),outgoing=energy(212,214);
  assert.ok(incoming.l>1.4*incoming.r);
  assert.ok(outgoing.r>1.4*outgoing.l);
  const shop=pose(30*rate),base=energy(23,25,shop).rms;
  assert.ok(energy(26.4,27.5,shop).rms>1.6*base);
  assert.ok(energy(33.5,34.6,shop).rms>1.6*base);
  assert.ok(energy(148,151).rms<energy(85,104).rms);
});

test('车辆画外回收时，声场不随车道跳变',()=>{
  let start=duration-2,end=duration;
  for(let k=0;k<30;k++){
    const t=(start+end)/2;
    if(roadPhase(t)<86)start=t;
    else end=t;
  }
  const frame=Math.round(end*rate);
  for(const samples of block(frame-n/2)){
    const changes=samples.map((s,i)=>i?Math.abs(s-samples[i-1]):0);
    assert.ok(Math.max(...changes)<.025);
  }
});

test('整圈街景立体声有限，列车进入前仍有混音余量',t=>{
  const left=new Float32Array(n),right=left.slice();
  let peak=0,sum=0;
  for(let frame=0;frame<duration*rate;frame+=n){
    mix(left.fill(0),right.fill(0),frame,pose(frame),pose(frame+n));
    for(let i=0;i<n;i++){
      peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
      sum+=left[i]**2+right[i]**2;
    }
  }
  const rms=Math.sqrt(sum/(duration*rate*2));
  assert.ok(peak<.38&&rms>.005&&rms<.04);
  t.diagnostic('环境声峰值 '+peak.toFixed(4)+'，RMS '+(20*Math.log10(rms)).toFixed(2)+' dBFS');
});
