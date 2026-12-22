import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {box,rod,finish,mat} from '../src/build.js';
import {roadRepairs,alloy,marking,plaster,timber} from '../src/patina.js';
import {paneLight} from '../src/glazing.js';
import {street} from '../src/street.js';

test('主街修补纹理保持单通道、边界中性、井盖中心与环带各自就位',()=>{
  const layer=roadRepairs();
  assert.equal(layer.format,T.RedFormat);
  assert.ok(layer.generateMipmaps);
  assert.equal(layer.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(layer.wrapS,T.ClampToEdgeWrapping);
  assert.equal(layer.wrapT,T.ClampToEdgeWrapping);
  const {data,width,height}=layer.image;
  assert.deepEqual(roadRepairs().image.data,data);
  assert.equal(data.byteLength,width*height);
  const sample=(x,z)=>data[Math.floor((8-z)*64)*width+Math.floor((x+4)*64)];
  for(let i=0;i<width;i++){
    assert.equal(data[i],128);
    assert.equal(data[data.length-1-i],128);
  }
  for(let j=0;j<height;j++){
    assert.equal(data[j*width],128);
    assert.equal(data[(j+1)*width-1],128);
  }
  for(let z=-50;z<=-2;z+=12){
    assert.equal(sample(.26,z),128);
    for(const x of [-.15,.67])assert.ok(sample(x,z)<120);
    assert.ok(sample(.26,z+.4)<120&&sample(.26,z-.41)<120);
  }
  const touched=data.reduce((count,v)=>count+(v!==128),0);
  assert.ok(touched>.02*data.length&&touched<.08*data.length);
});

test('合批保存各面的实际尺寸、材料编号，标线与金属共用绘制，灯箱单独发光',()=>{
  const scene=new T.Scene();
  for(const [id,kind] of [marking,plaster,alloy,timber].entries()){
    box(id,2,1,1,2,3,kind(0x898989),Math.PI/4);
  }
  rod(0,1,0,0,3,0,.08,alloy(0x797979));
  box(4,1,1,2,1,3,mat(0xbcbcbc,2.5));
  finish(scene);
  const solid=scene.children.filter(o=>o.material.isMeshLambertMaterial);
  assert.equal(solid.length,1);
  const {coatSize,position}=solid[0].geometry.attributes;
  assert.equal(coatSize.count,position.count);
  assert.ok(coatSize.array instanceof Uint16Array);
  assert.ok(solid[0].receiveShadow);
  for(let i=0;i<96;i++){
    assert.equal(coatSize.getZ(i),Math.floor(i/24)+1);
    const side=i%24;
    assert.equal(coatSize.getX(i),256*(side<8?3:1));
    assert.equal(coatSize.getY(i),256*(side>=8&&side<16?3:2));
  }
  for(let i=96;i<position.count;i++){
    assert.equal(coatSize.getX(i),0);
    assert.equal(coatSize.getY(i),512);
    assert.equal(coatSize.getZ(i),3);
  }
  const sign=scene.children.find(o=>o.material.isMeshBasicMaterial);
  assert.equal(sign.geometry.attributes.coatSize,undefined);
  assert.ok(!sign.receiveShadow);
});

test('路面克隆保留分区，三段沥青共用修补图，店前地坪和人行道独立着色',()=>{
  const old=globalThis.document;
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const scene=new T.Scene();
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    street();finish(scene);
  }finally{
    if(old===undefined)delete globalThis.document;else globalThis.document=old;
  }
  const surfaces=scene.children.map(o=>o.material).filter(m=>m?.isMeshLambertMaterial);
  const road=surfaces.filter(m=>m.defines?.ROAD_TOP);
  assert.equal(road.length,3);
  assert.equal(surfaces.filter(m=>m.defines?.COURTYARD).length,1);
  const textures=new Set();
  for(const m of surfaces){
    const input={...T.ShaderLib.lambert,uniforms:{}};
    m.onBeforeCompile(input);
    if(road.includes(m))textures.add(input.uniforms.repairs.value);
    else assert.equal(input.uniforms.repairs,undefined);
  }
  assert.equal(textures.size,1);
  assert.ok([...textures][0].isDataTexture);
});

test('玻璃保留原有明暗与透明策略，门扇与固定窗按世界位置取镜像',()=>{
  const light={value:.45};
  const base=new T.MeshBasicMaterial({map:new T.Texture()});
  base.onBeforeCompile=shader=>{shader.uniforms.windowGlow=light;};
  const pane=paneLight(base);
  const entrance=paneLight(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:new T.Texture()}),true);
  for(const m of [pane,entrance]){
    const input={...T.ShaderLib.basic,uniforms:{}};
    m.onBeforeCompile(input);
    if(m===pane)assert.equal(input.uniforms.windowGlow,light);
    assert.equal(m.depthWrite,m===pane);
    assert.equal(m.transparent,m===entrance);
    assert.equal(!!m.defines?.SHOP_FRONT,m===entrance);
    assert.match(input.vertexShader,/paneWorld=\(modelMatrix/);
    assert.match(input.fragmentShader,/reflect\(-toEye,nPane\)/);
    assert.ok(input.fragmentShader.indexOf('#include <map_fragment>')<input.fragmentShader.indexOf('vec3 toEye'));
  }
});
