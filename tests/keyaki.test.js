import test from 'node:test';
import assert from 'node:assert/strict';
import {pages} from '../tools/pages.mjs';
import {riverside,start} from '../wallpaper/frame.js';
import {take,cinema,lightAt,length} from '../wallpaper/film.mjs';
import {duration,promenade,railPhase,railMid} from '../src/pace.js';
import {trainX,crossing} from '../src/rail.js';

test('榉树下在同一块屏幕上始终使用同一机位，窄屏与超宽屏保持树下的视点',()=>{
  const base={x:5.36,y:2.14,z:-3.62,yaw:-.33,pitch:.014,zoom:1.58};
  assert.deepEqual(riverside(),base);
  for(const aspect of [9/16,4/3,16/10,16/9,21/9,32/9]){
    const p=riverside(aspect);
    for(const k of ['x','y','z','yaw'])assert.equal(p[k],base[k]);
    assert.ok(p.zoom>0 && p.zoom<=base.zoom);
    for(let s=0;s<2*duration;s++)assert.deepEqual(riverside(aspect,s),p);
  }
});

test('列车首次在播放第 21 秒通过，随后两圈均从同侧驶入，接缝处没有车身回跳',()=>{
  assert.equal(railMid-start,21);
  assert.equal(duration,216);
  const clock=promenade();
  clock.seek(start);
  clock.pinAt(railMid);
  let last=null,entries=0;
  for(let i=0;i<3*duration;i++){
    const x=trainX(railPhase(clock.time));
    if(i%duration===21)assert.ok(Math.abs(x-crossing.center)<1e-9);
    if(clock.time<2||clock.time>=duration-2)assert.equal(x,null);
    if(x!==null){
      if(last===null){entries++;assert.ok(x<0);}
      else assert.ok(x>last);
    }
    last=x;
    clock.advance(1);
  }
  assert.equal(entries,3);
  assert.equal(clock.elapsed,start+3*duration);
  assert.equal(clock.time,start);
});

test('竖片在首尾及中间各个摄影结点保持速度连续，逐帧没有突然平移、转向或变焦',()=>{
  assert.equal(cinema.length,1440);
  assert.deepEqual(take(0),take(length));
  for(const t of [0,3.9,8,14,21,26,31,37,42,45]){
    const h=.0001;
    const l=take(t-h),p=take(t),r=take(t+h);
    for(const k of Object.keys(p))assert.ok(Math.abs((r[k]-p[k])-(p[k]-l[k]))/h<1e-5);
  }
  assert.ok(Math.abs(lightAt(0)-lightAt(length))<1e-9);
  for(const t of cinema){
    const a=take(t),b=take(t+1/30);
    assert.ok(30*Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.45);
    assert.ok(30*Math.hypot(a.yaw-b.yaw,a.pitch-b.pitch)<.085);
    assert.ok(30*Math.abs(a.zoom-b.zoom)<.025);
  }
});

test('导览与定点单文件都内嵌 Three.js、依赖及许可，可直接离线打开',async()=>{
  const {tour,fixed}=await pages();
  for(const html of [tour,fixed]){
    assert.ok(html.includes('The MIT License')&&html.includes('three.js authors'));
    assert.ok(!html.includes('src="./src/main.js"'));
    const {imports}=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
    assert.ok(imports.three && imports['three/addons/objects/Reflector.js']);
    for(const [id,uri] of Object.entries(imports)){
      assert.ok(uri.startsWith('data:text/javascript;base64,'),id);
      if(!id.startsWith('kurekawa/'))continue;
      const js=Buffer.from(uri.split(',')[1],'base64').toString();
      for(const [,dep] of js.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g))assert.ok(imports[dep],id+' → '+dep);
    }
  }
});

test('定点页面锁定相机与声场，列车按独立时间轴前进',async()=>{
  const {fixed}=await pages();
  const map=JSON.parse(fixed.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
  const code=name=>Buffer.from(map.imports['kurekawa/'+name+'.js'].split(',')[1],'base64').toString();
  const show=code('main').split('function show(){').at(-1);
  assert.match(show,/trainX\(railPhase\(guide.time\)\)/);
  assert.doesNotMatch(show,/camera\.(rotation|zoom)|camera\.position\.set|poseAt\(/);
  assert.match(code('sound'),/const pose=\(_,a\)=>riverside\(a\)/);
});
