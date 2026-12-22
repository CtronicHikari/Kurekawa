import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {cloudCycle,cloudOffsets,sunlightAt} from '../src/sky.js';
import {windDirection} from '../src/wind.js';
import {reflectionKey} from '../src/air.js';
import {tour,duration,stops} from '../src/motion.js';

function near(actual,expected){
  assert.ok(Math.abs(actual-expected)<1e-11,`${actual} ≠ ${expected}`);
}

test('上下云层沿河风移动，低层 UV 速度为高层两倍，换圈后仍沿原方向推移',()=>{
  assert.equal(cloudCycle,20000);
  const {x,z}=windDirection;
  const target=new T.Vector4();
  for(const seconds of [0,1,duration,10000,20000,30000,40000]){
    assert.equal(cloudOffsets(seconds,target),target);
    const low=25*(seconds%20000)/20000,high=25*(seconds%40000)/40000;
    near(target.x,low*x);near(target.y,low*z);
    near(target.z,high*x);near(target.w,high*z);
  }
  // 88 秒仅是机位循环。使用实际导览环境时钟，检查接点前后各一帧。
  const g=tour(),step=1/60;
  g.advance(duration-step);
  const before=cloudOffsets(g.elapsed);
  g.advance(2*step);
  near(g.time,step);
  const delta=cloudOffsets(g.elapsed).sub(before);
  near(delta.x,2*step*x/800);near(delta.y,2*step*z/800);
  near(delta.z,delta.x/2);near(delta.w,delta.y/2);
  assert.ok(before.length()>.1);
});

test('UV 穿过图块边缘、低云复位、双层同时复位时，一个采样步内没有跳变',()=>{
  const frame=1/60;
  const rates=[-24/20000,7/20000,-24/40000,7/40000];
  const fract=v=>v-Math.floor(v);
  for(const t of [0,20000/24,20000/7,40000/24,40000/7,20000,40000]){
    const a=cloudOffsets(t-frame/2).toArray(),b=cloudOffsets(t+frame/2).toArray();
    for(let i=0;i<4;i++){
      // 重复纹理按模 1 的最短有向距离过缝，不能直接减原始偏移量。
      const d=fract(b[i])-fract(a[i]);
      near(d-Math.round(d),rates[i]*frame);
    }
  }
});

test('透光率按低云周期归一化并线性插值，末项与首项间平滑过渡',()=>{
  const table=Uint8Array.of(64,255,0,160);
  for(const lap of [-1,0,1,2]){
    for(const [second,value] of [[0,64],[2500,159.5],[5000,255],[10000,0],[15000,160],[17500,112]]){
      near(sunlightAt(table,lap*20000+second),value/255);
    }
  }
  for(const t of [duration-1/60,duration,duration+1/60]){
    near(sunlightAt(table,t),(64+191*t/5000)/255);
  }
});

test('镜头固定、列车离场时，环境每前进一帧都更新倒影缓存，暂停和回拖可复现',()=>{
  const camera=new T.PerspectiveCamera(),g=tour(0,5);
  const key=()=>reflectionKey(camera,null,g.elapsed);
  const initial=key();
  g.advance(1/60);
  const moved=key();
  assert.notEqual(moved,initial);
  g.toggle();g.advance(1);
  assert.equal(key(),moved);
  g.seek(g.cameraTime);
  assert.equal(key(),initial);
  g.toggle();g.advance(duration);
  assert.equal(g.time,g.cameraTime);
  assert.notEqual(key(),initial);
});

test('定点保留任意帧的取景，跨圈后解锁时跟随当前进度，环境时钟不回退',()=>{
  const g=tour();
  g.advance(36.625);g.togglePin();
  assert.ok(g.pinned && g.playing);
  g.advance(2*duration+5-36.625);
  assert.equal(g.cameraTime,36.625);
  assert.equal(g.stop,2);
  assert.equal(g.time,5);
  assert.equal(g.elapsed,2*duration+5);
  g.togglePin();
  assert.ok(!g.pinned && g.playing);
  assert.equal(g.cameraTime,5);
  assert.equal(g.stop,0);
  assert.equal(g.elapsed,2*duration+5);
});

test('定点暂停时拖动只改时间，切站同步移机，继续仍定点，重播恢复自动导览',()=>{
  const g=tour(0,1);
  g.toggle();g.advance(1);
  assert.equal(g.elapsed,0);
  g.seek(68);
  assert.equal(g.cameraTime,0);
  assert.equal(g.stop,0);
  assert.equal(g.time,68);
  g.station(44);g.advance(5);
  assert.ok(g.pinned && !g.playing);
  assert.equal(g.cameraTime,44);
  assert.equal(g.elapsed,44);
  assert.equal(g.stop,3);
  g.toggle();g.advance(20);
  assert.equal(g.cameraTime,44);
  assert.equal(g.time,64);
  g.toggle();g.restart();
  assert.ok(!g.pinned && g.playing);
  assert.equal(g.elapsed,0);assert.equal(g.cameraTime,0);
  g.station(29);g.advance(2);
  assert.equal(g.cameraTime,31);
});

test('静帧入口优先于定点，定点入口从所选站开始播放，无效站号回退',()=>{
  for(const [index,{time}] of stops.entries()){
    const view=tour(index+1,1);
    view.advance(1);
    assert.ok(!view.pinned && !view.playing);
    assert.equal(view.cameraTime,time);
    assert.equal(view.time,time);
    const still=tour(stops.length+1,index+1);
    still.advance(1);
    assert.ok(still.pinned && still.playing);
    assert.equal(still.cameraTime,time);
    assert.equal(still.elapsed,time+1);
    assert.equal(still.stop,index);
  }
  const fallback=tour(NaN,stops.length+1);
  assert.ok(!fallback.pinned && fallback.playing);
  assert.equal(fallback.cameraTime,0);
});
