import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {sunDirection} from '../src/sky.js';
import {canal,reflectionSize} from '../src/water.js';
import {track} from '../src/rail.js';
import {duration,promenade,railMid,phaseAt} from '../src/pace.js';
import {poseAt,bridgeZoom} from '../src/motion.js';
import {fieldOfView} from '../src/lens.js';

test('河面复用天空太阳方向和噪声贴图，云量可变，跨圈时保持环境时钟',()=>{
  const scene=new T.Scene(),field=new T.Texture();
  const water=canal(scene,field,'');
  const river=scene.children.find(object=>object.isReflector);
  const uniforms=river.material.uniforms;
  assert.equal(uniforms.field.value,field);
  assert.ok(uniforms.sunDir.value.equals(sunDirection));
  assert.ok(Math.abs(uniforms.sunDir.value.length()-1)<1e-6);
  const guide=promenade();
  guide.advance(railMid);
  water(guide.elapsed,0,.7);
  assert.equal(uniforms.transmission.value,.7);
  assert.equal(uniforms.tick.value,railMid);
  guide.advance(duration-railMid+1/30);
  water(guide.elapsed,null,.1);
  assert.equal(uniforms.transmission.value,.1);
  assert.equal(uniforms.tick.value,duration+1/30);
  river.dispose();river.geometry.dispose();field.dispose();
});

test('五种画幅的河岸停靠镜头都能框住平静河面的太阳镜面反射点',()=>{
  const scene=new T.Scene();
  canal(scene,null,'');
  const river=scene.children.find(object=>object.isReflector);
  river.updateMatrixWorld();
  const phase=phaseAt(railMid);
  for(const aspect of [390/844,772/764,16/9,2.4,32/9]){
    const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    const {x,y,z,pitch,yaw}=poseAt(phase,aspect);
    camera.position.set(x,y,z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.zoom=bridgeZoom(phase,aspect);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    // 只验证镜面反射方向与河道的几何关系，实际亮度还受云、波纹及场景遮挡影响。
    const ray=sunDirection.clone().reflect(new T.Vector3(0,1,0));
    const [hit]=new T.Raycaster(camera.position,ray).intersectObject(river);
    assert.ok(hit,'光路落在河道内');
    const point=hit.point.project(camera);
    assert.ok(Math.abs(point.x)<.95&&point.y<0&&point.y>-.95&&Math.abs(point.z)<1);
  }
  river.dispose();river.geometry.dispose();
});

test('反射缓冲随横竖画布调整，尺寸切换即使机位不变也要重绘，缩放时保留纹理引用',()=>{
  const scene=new T.Scene();
  const water=canal(scene,null,'');
  const river=scene.children.find(obj=>obj.isReflector);
  const target=river.getRenderTarget(),texture=target.texture;
  const camera=new T.PerspectiveCamera(55,16/9,.055,355);
  camera.position.set(4,3,-12);
  camera.lookAt(15,-1,-50);
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const size=new T.Vector2();
  const main={};
  let current=main,passes=0;
  // 只替代渲染器，保持 Reflector 本身的投影、纹理切换和回调。
  const renderer={
    getDrawingBufferSize:v=>v.copy(size),
    getRenderTarget:()=>current,setRenderTarget:x=>{current=x;},
    xr:{enabled:false},shadowMap:{autoUpdate:false},state:{buffers:{depth:{setMask(){}}}},
    autoClear:true,
    render:(s,c)=>{
      assert.equal(s,scene);assert.equal(c,river.camera);
      assert.equal(river.visible,false);assert.equal(current,target);
      passes++;
    },
  };
  water(93,14.8);
  for(const [w,h,tw,th] of [
    [1920,1080,1280,720],[1080,1920,720,1280],[390,844,390,844],
    [3840,2160,1920,1080],[2160,3840,1080,1920],[1024,1024,960,960]
  ]){
    size.set(w,h);
    const n=passes;
    for(let i=0;i<2;i++)river.onBeforeRender(renderer,scene,camera);
    assert.equal(current,main);
    assert.equal(passes,n+1);
    assert.deepEqual([target.width,target.height],[tw,th]);
    assert.equal(river.material.uniforms.tDiffuse.value,texture);
    assert.equal(texture,target.texture);
  }
  assert.deepEqual(reflectionSize(0,0),[1,1]);
  river.dispose();river.geometry.dispose();
});

test('桥墩位置跟随轨道，水流相位随实际秒数向下游推进，换圈和倒拖不积累误差',()=>{
  const scene=new T.Scene();
  const water=canal(scene,null,'');
  const river=scene.children.find(obj=>obj.isReflector);
  const {current,footing}=river.material.uniforms;
  assert.deepEqual(footing.value.toArray(),[15,track.z]);
  water(1,null);const speed=current.value;
  assert.ok(speed>.1&&speed<.4);
  for(const t of [duration-.01,duration,duration+.01,3600,93,0]){
    water(t,null);
    assert.ok(Math.abs(current.value-t*speed)<1e-7);
  }
  river.dispose();river.geometry.dispose();
});
