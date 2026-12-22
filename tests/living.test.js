import test,{before} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {finish,blocks} from '../src/build.js';
import {houses} from '../src/houses.js';
import {living} from '../src/living.js';
import {duration,phaseAt} from '../src/pace.js';
import {canWalk,poseAt} from '../src/motion.js';

const scene=new T.Scene();
let animate,cloth,line,fans,river;
before(()=>{
  const doc=globalThis.document;
  const grad=()=>({addColorStop(){}});
  const c=new Proxy({createLinearGradient:grad,createRadialGradient:grad},
    {get:(o,k)=>o[k]??(()=>{})});
  try{
    globalThis.document={createElement:()=>({getContext:()=>c})};
    houses();animate=living(scene);finish(scene);animate(0);
  }finally{
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
  }
  cloth=scene.getObjectByName('月舟 · 门帘、窗帘与檐边').geometry.attributes.position;
  line=scene.children.find(m=>m.material.name==='阳台 · 晾衣').geometry.attributes.position;
  fans=scene.children.find(m=>m.material.name==='街屋 · 外机');
  river=scene.getObjectByName('暮川 · 随波落叶');
});
test('门帘、窗帘、檐边和单独晾晒的衣物随风活动，上沿保持固定',t=>{
  animate(0);
  const fabric=cloth.array.slice(),shirts=line.array.slice();
  const parts=[[0,25,9],[2*25*9,19,5],[2*25*9+4*19*5,139,4],[0,7,7]];
  assert.equal(cloth.count,2*25*9+4*19*5+139*4);
  assert.ok(line.count>49*3&&line.count%(49*3)===0);
  const amplitudes=[0,0,0,0];
  for(let second=0;second<duration;second+=.5){
    animate(second);
    for(let i=0;i<parts.length;i++){
      const [start,across,rows]=parts[i],mesh=i===3?line:cloth,base=i===3?shirts:fabric;
      for(let k=3*start;k<3*(start+across);k++)assert.equal(mesh.array[k],base[k]);
      for(let k=3*(start+across*(rows-1));k<3*(start+across*rows);k++)
        amplitudes[i]=Math.max(amplitudes[i],Math.abs(mesh.array[k]-base[k]));
    }
  }
  assert.ok(amplitudes.every(x=>x>.006&&x<.13));
  t.diagnostic('晾衣横杆 '+line.count/(49*3)+' 组，门帘、窗帘、檐边及衣摆相对起始位置的最大分量变化（米） '+amplitudes.map(x=>x.toFixed(3)).join(' / '));
  animate(duration);assert.deepEqual(cloth.array,fabric);assert.deepEqual(line.array,shirts);
});
test('合批风机在格栅暗部单独旋转，保持街景光照与材质缓存隔离',t=>{
  const {position,fanOffset}=fans.geometry.attributes;
  assert.equal(fanOffset.count,position.count);
  assert.ok(fanOffset.count>4);
  for(let i=0;i<position.count;i+=4){
    for(let j=1;j<4;j++)assert.equal(fanOffset.getX(i),fanOffset.getX(i+j));
  }
  const {vertexShader,fragmentShader}=T.ShaderLib.lambert;
  const shader={vertexShader,fragmentShader,uniforms:{}};
  fans.material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.windowLight);
  assert.match(shader.fragmentShader,/behind\*area/);
  assert.match(fans.material.customProgramCacheKey(),/-fan$/);
  animate(0);const start=shader.uniforms.turn.value;
  animate(.1);assert.ok(shader.uniforms.turn.value>start);
  animate(duration);assert.equal(shader.uniforms.turn.value,start);
  t.diagnostic('街屋外机 '+fanOffset.count/4+' 台');
});
test('随波落叶沿河向下游漂移，回收时整片沉入镜面以下，换圈或拖动重现',()=>{
  assert.ok(river.isInstancedMesh);
  const m=new T.Matrix4(),p=new T.Vector3();
  const previous=new Map();
  animate(93);const ref=river.instanceMatrix.array.slice();
  let resets=0;
  for(let t=0;t<=duration;t+=.5){
    animate(t);
    for(let i=0;i<river.count;i++){
      river.getMatrixAt(i,m);
      p.setFromMatrixPosition(m);
      assert.ok(p.x>6.5&&p.x<24&&p.y>=-1.30&&p.y<-1.23&&p.z>-42&&p.z<9);
      const old=previous.get(i);
      if(old&&p.z<old.z){
        assert.ok(p.y<-1.27&&old.y<-1.27);resets++;
      }else if(old)assert.ok(p.z-old.z>.085&&p.z-old.z<.145);
      previous.set(i,p.clone());
    }
  }
  assert.equal(resets,river.count);
  animate(93+duration*100);assert.deepEqual(river.instanceMatrix.array,ref);
});
test('花盆和集市告示不侵入旧导览相机的通路',()=>{
  for(let i=0;i<duration*30;i++){
    const p=poseAt(phaseAt(i/30));
    assert.ok(canWalk(blocks,p.x,p.z));
  }
});
