import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eveningAt} from '../src/twilight.js';
import {duration,railMid} from '../src/pace.js';

test('昼光与街灯跨圈无跳变，日轮在过桥时仍高于桥顶，仰拍进入蓝调',()=>{
 const start=eveningAt(0),bridge=eveningAt(railMid),later=eveningAt(152);
 assert.deepEqual(start,eveningAt(duration));
 assert.deepEqual(bridge,eveningAt(duration+railMid));
 assert.ok(start.height>bridge.height&&bridge.height>.132);
 assert.ok(start.lamp===0&&bridge.lamp>.95&&later.lamp===1);
 assert.ok(start.blue===0&&later.blue===1&&later.height<.01);
});
test('循环每帧检查日照曲线和灯具强度，无光源闪灭',()=>{
 let previous=eveningAt(0);
 for(let n=1;n<=duration*60;n++){
  const next=eveningAt(n/60);
  for(const key in next)assert.ok(Math.abs(next[key]-previous[key])<.001);
  assert.ok(next.blue>=0&&next.blue<=1&&next.lamp>=0&&next.lamp<=1);
  previous=next;
 }
});
