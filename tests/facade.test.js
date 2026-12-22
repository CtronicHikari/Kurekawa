import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {box,finish,mat} from '../src/build.js';

test('静态立面复用太阳的阴影结果，自发光的灯箱不套用立面着色',()=>{
  const scene=new T.Scene();
  box(-6,4,-20,1,3,3,0xc8c6cb);
  box(-5.45,4,-20,.1,.8,1,mat(0xffcc99,1.1));
  finish(scene);
  const wall=scene.children.find(mesh=>mesh.material.isMeshLambertMaterial);
  const sign=scene.children.find(mesh=>mesh.material.isMeshBasicMaterial);
  assert.equal(wall.receiveShadow,true);
  assert.ok(!sign.receiveShadow);
  const shader={...T.ShaderLib.lambert,uniforms:{}};
  wall.material.onBeforeCompile(shader);
  const source=shader.fragmentShader;
  const shadow=source.indexOf('getShadow( directionalShadowMap');
  const capture=source.indexOf('facadeSun=directLight.color');
  const end=source.indexOf('#endif',shadow);
  assert.ok(shadow>=0 && shadow<capture && capture<end);
  assert.equal(source.match(/getShadow\( directionalShadowMap/g)?.length,1);
  assert.ok(source.indexOf('facadeSun*facingSun')>end);
  const lit={...T.ShaderLib.basic,uniforms:{}};
  sign.material.onBeforeCompile(lit);
  assert.equal(lit.fragmentShader,T.ShaderLib.basic.fragmentShader);
});
