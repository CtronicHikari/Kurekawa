import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profiles} from '../tools/capture-plan.mjs';
import {railMid,duration} from '../src/pace.js';
import {sampleRate,blockSize} from '../src/sound.js';

test('固定壁纸从 72 秒起步，在播放第 144 秒跨过场景时间零点',()=>{
  const {times,start,fixed}=profiles.loop;
  assert.equal(fixed,true);
  assert.equal(times.length,duration*30);
  assert.equal(times[21*30],railMid);
  assert.equal(times[144*30],0);
  for(let i=0;i<times.length;i++)assert.ok(Math.abs(times[i]-((start+i/30)%duration))<1e-9);
});

test('竖片和整圈壁纸的画面时长与音频块长一致',()=>{
  for(const [name,n,train] of [['one',48,24],['loop',216,21]]){
    const {times,start}=profiles[name];
    assert.equal(times.length,n*30);
    assert.equal(start+train,railMid);
    assert.equal(n*sampleRate%blockSize,0);
    assert.equal(n*sampleRate%1024,0);
  }
});
