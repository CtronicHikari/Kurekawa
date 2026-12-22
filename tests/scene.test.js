import {night} from '../src/twilight.js';
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { blocks, box, finish } from '../src/build.js';
import { fieldOfView } from '../src/lens.js';
import { street } from '../src/street.js';
import { shop } from '../src/shop.js';
import { houses } from '../src/houses.js';
import { households, roomLight } from '../src/rooms.js';
import { grove } from '../src/grove.js';
import { props } from '../src/props.js';
import {track,trainX} from '../src/rail.js';
import {phaseAt,railPhase} from '../src/pace.js';
import { points, canWalk, poseAt, duration, bridgeZoom } from '../src/motion.js';

// 只替代画布的栅格化。纹理尺寸、几何、合批、动画和碰撞均走正式代码。
function canvas(tag) {
  assert.equal(tag, 'canvas');
  const gradient = () => ({ addColorStop() {} });
  const ctx = {
    createLinearGradient: gradient, createRadialGradient: gradient,
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(4*w*h) })
  };
  for (const fn of [
    'putImageData', 'drawImage', 'fillRect', 'fillText', 'strokeRect', 'beginPath',
    'arc', 'ellipse', 'lineTo', 'moveTo', 'clip', 'fill', 'stroke', 'bezierCurveTo',
    'quadraticCurveTo', 'save', 'restore', 'rotate', 'translate', 'scale', 'transform', 'setTransform'
  ]) ctx[fn] = () => {};
  return { getContext(type) { assert.equal(type, '2d'); return ctx; } };
}

const scene = new T.Scene();
let animate, meshes, updateRooms;
before(() => {
  const original = globalThis.document;
  globalThis.document = { createElement: canvas };
  try {
    street(); shop(scene); updateRooms=houses(); props();
    animate = grove(scene);
    finish(scene);
  } finally {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  }
  scene.updateMatrixWorld(true);
  meshes = scene.children.filter(obj => obj.isMesh);
});

test('每户窗玻璃和窗沿一一对应、独立调光，倒拖和三圈后相同',()=>{
  const checked=new Set();
  for(const id of Object.keys(households)){
    const find=name=>meshes.filter(m=>m.material.name===name);
    const panes=find('住宅 · '+id),halos=find('窗沿 · '+id);
    assert.equal(panes.length,1,id);assert.equal(halos.length,1,id);
    const material=panes[0].material;
    assert.equal(panes[0].geometry.index.count,6);
    const shader={fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.ok(shader.fragmentShader.includes('mix(night,interior,brightness)'));
    const level=shader.uniforms.brightness;
    checked.add(level);
    for(const t of [0,12,26.6,27.7,29.4,47.4,71.6,87.9,33,0]){
      for(const offset of [0,88,264]){
        // 同一户仍独立开关，窗沿与室内同时随天色调光。
        for(const [blue,factor] of [[0,.79],[.5,.98],[1,1.17]]){
          night.value=blue;
          updateRooms(t+offset);
          assert.ok(Math.abs(level.value-roomLight(id,t)*factor)<1e-9);
          assert.equal(halos[0].material.opacity,.36*level.value);
        }
        night.value=0;
      }
    }
  }
  assert.equal(checked.size,Object.keys(households).length);
});

test('单个几何体拒绝材质数组或空值，避免静默沿用上一个颜色', () => {
  for (const invalid of [[0xffffff, 0x112233], null]) {
    assert.throws(() => box(0,0,0,1,1,1,invalid), TypeError);
  }
});

test('街区合批后的范围、属性、单位法线、UV 和三角索引', t => {
  const bounds = new T.Box3().setFromObject(scene);
  const area = new T.Box3(new T.Vector3(-130,-5,-150), new T.Vector3(130,45,120));
  assert.ok(area.containsBox(bounds), '出现街区范围之外的几何');
  assert.ok(bounds.containsPoint(new T.Vector3(-80,22,-125)));
  assert.ok(bounds.containsPoint(new T.Vector3(90,-2,90)));
  let vertices=0, triangles=0, normals=0;
  for (const mesh of meshes) {
    const g = mesh.geometry, label = mesh.name || '批次 '+mesh.id;
    const { position, uv, normal } = g.attributes;
    const copies = mesh.isInstancedMesh ? mesh.count : (g.instanceCount ?? 1);
    assert.ok(Number.isInteger(copies) && copies > 0, label);
    assert.equal(position.itemSize, 3, label);
    assert.ok(position.count > 0, label);
    for (const [key, attribute] of Object.entries(g.attributes)) {
      assert.equal(attribute.count, attribute.isInstancedBufferAttribute ? copies : position.count, label+' '+key);
      assert.ok(attribute.array.every(Number.isFinite), label+' '+key);
    }
    // 无纹理的飘落叶片没有 UV。树冠虽用基础材质，仍需法线来衰减侧向叶簇。
    if (mesh.material.map) {
      assert.ok(mesh.material.map.image.width > 0 && mesh.material.map.image.height > 0, label);
      assert.ok(uv, label);
    }
    if (uv) {
      assert.equal(uv.itemSize, 2, label);
      // Three.js 的球体在极点会偏移半个纹理分段，五边球的 UV 可达 -0.1 和 1.1。
      assert.ok(uv.array.every(v => v >= -.101 && v <= 1.101), label);
    }
    if (mesh.material.isMeshLambertMaterial || mesh.name==='河岸榉树 · 树冠') assert.ok(normal, label);
    if (normal) {
      assert.equal(normal.itemSize, 3, label);
      const n = new T.Vector3();
      for (let i=0; i<normal.count; i++) {
        if (Math.abs(n.fromBufferAttribute(normal,i).lengthSq()-1) > 1e-5) {
          assert.fail(label+' 非单位法线 '+i);
        }
      }
      normals += normal.count;
    }
    assert.ok(g.index?.count > 0, label);
    assert.equal(g.index.count % 3, 0, label);
    assert.ok(g.index.array.every(i => Number.isInteger(i) && i >= 0 && i < position.count), label);
    vertices += position.count;
    triangles += copies * g.index.count / 3;
  }
  t.diagnostic(`${meshes.length} 个网格，${vertices} 个顶点，${normals} 条法线，按实例展开 ${triangles} 个三角形`);
  t.diagnostic(`场景边界 ${bounds.min.toArray().map(v=>v.toFixed(2))} 至 ${bounds.max.toArray().map(v=>v.toFixed(2))}`);
});

// 排除由着色器放置的光晕四边形，避免射线击中原点的模板。
function hit(x,y,z,dx,dy) {
  const ray = new T.Raycaster(new T.Vector3(x,y,z), new T.Vector3(dx,dy,0), 0, 3);
  const visible = meshes.filter(m => !m.geometry.isInstancedBufferGeometry && !m.isInstancedMesh);
  const [first] = ray.intersectObjects(visible, false);
  assert.ok(first, `射线未命中实体 (${x},${y},${z})`);
  return first.point;
}

test('四个切换机位站在路面上，且均可从主路步行抵达', () => {
  assert.equal(points.length, 4);
  for (const point of points) {
    assert.equal(point.length, 4);
    assert.ok(point.every(Number.isFinite));
    const [x,z] = point;
    const ground = hit(x,1.64,z,0,-1).y;
    const expected = Math.abs(x)>2.85 ? .1 : 0;
    assert.ok(Math.abs(ground-expected) < .04, '路面高度 '+point);
    for (let i=0; i<=100; i++) assert.ok(canWalk(blocks,x*i/100,z),'机位通路 '+point);
  }
  for (let i=-510; i<=240; i++) assert.ok(canWalk(blocks,0,i/10),'主路中线 '+i/10);
});

test('街口和店前机位能看清便利店主灯箱', t => {
  const opaque = meshes.filter(m => !m.material.transparent && !m.geometry.isInstancedBufferGeometry && !m.isInstancedMesh);
  for (const m of opaque) if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  // 立杆很窄，横向需要 36 列才能采到它遮住的那一小段。
  const cols=36, rows=3, aspect=16/9;
  const center = new T.Vector3(-6.949,3.73,-5.24), width=4.807, height=1.017;
  const camera=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
  const ray=new T.Raycaster();
  for (const [i,[x,z,yaw,pitch]] of points.slice(0,2).entries()) {
    camera.position.set(x,1.64,z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    let visible=0;
    // 对准入口正上方灯箱的网格中心。首个命中须为灯箱画面，不能是背板或立杆。
    for (let u=0;u<cols;u++) for (let v=0;v<rows;v++) {
      const target=center.clone();
      target.y+=((v+.5)/rows-.5)*height;
      target.z+=((u+.5)/cols-.5)*width;
      const ndc=target.clone().project(camera);
      if (Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z))>1) continue;
      ray.setFromCamera(ndc,camera);
      ray.far=camera.position.distanceTo(target)+.001;
      const [first]=ray.intersectObjects(opaque,false);
      if (first?.object.material.map?.isCanvasTexture && first.point.distanceTo(target)<.001) visible++;
    }
    const summary=`机位 ${i+1} 主灯箱可见 ${visible}/${cols*rows}`;
    t.diagnostic(summary);
    assert.ok(visible >= cols*rows*(i===0 ? .94 : 1), summary);
  }
});

test('便利店入口、盆栽、车身和河岸花箱的实体表面与碰撞范围吻合', t => {
  for (const rect of blocks) {
    const [a,b,c,d] = rect;
    assert.ok(rect.every(Number.isFinite) && a<c && b<d, '无效碰撞体 '+rect);
  }
  function obstacle(x,z,y,from) {
    const rect = blocks.find(([a,b,c,d])=>a<=x && x<=c && b<=z && z<=d);
    assert.ok(rect, '缺少碰撞体 '+[x,z]); // 入口另有活动边界，不能只检查 canWalk 为假。
    assert.ok(!canWalk(blocks,x,z));
    assert.ok(canWalk(blocks,from,z), '障碍外侧应当可走 '+[from,z]);
    const side = from < x ? rect[0] : rect[2];
    const surface = hit(from,y,z,Math.sign(x-from),0).x;
    assert.ok(Math.abs(surface-side)<.1, `碰撞边界 ${side} 与表面 ${surface} 错位，z=${z}`);
  }
  obstacle(-8,-5,1.35,-7.67);
  obstacle(-7.45,-7.851,.32,-6.83);
  obstacle(-6.3,-12.9,.76,-5);
  obstacle(-3.62,-34,.76,-2);
  for (const z of [2.5,-14,-30,12]) obstacle(5.37,z,.34,4.2);
  t.diagnostic(`${blocks.length} 个碰撞体，已核对店门、盆栽、两辆车和四个花箱`);
});

test('落叶在短步、跨周期和长时间运行下保持有效变换，回到原时刻可重现', t => {
  const leaves = scene.getObjectByName('风中的落叶');
  assert.ok(leaves?.isInstancedMesh && leaves.count>0);
  const initial = leaves.instanceMatrix.array.slice();
  const m = new T.Matrix4(), p = new T.Vector3();
  const times = [1/60, .5, 3.25, 12, 91, 3600, 0];
  for (const time of times) {
    const version = leaves.instanceMatrix.version;
    animate(time);
    assert.ok(leaves.instanceMatrix.version>version);
    assert.ok(leaves.instanceMatrix.array.every(Number.isFinite));
    for (let i=0; i<leaves.count; i++) {
      leaves.getMatrixAt(i,m);
      p.setFromMatrixPosition(m);
      assert.ok(p.x>=-3.3 && p.x<=8.2 && p.y>=.13 && p.y<=4.75 && p.z>=-50.2 && p.z<=20.6,
        `落叶 ${i} 在 ${time} 秒移出范围 ${p.toArray()}`);
      assert.ok(m.determinant() >= 0 && m.getMaxScaleOnAxis() <= 1.13);
      assert.equal(m.elements[15],1);
    }
    if (time>0) assert.notDeepEqual(leaves.instanceMatrix.array, initial);
    else assert.deepEqual(leaves.instanceMatrix.array, initial);
  }
  t.diagnostic(`${leaves.count} 片落叶 × ${times.length} 个时刻`);
});

test('导览各时刻避开街道碰撞体，眼高位置没有实体遮挡', t => {
  const solids=meshes.filter(m=>!m.material.transparent&&!m.geometry.isInstancedBufferGeometry&&!m.isInstancedMesh);
  const eye=new T.Vector3(), dir=new T.Vector3();
  const ray=new T.Raycaster(eye,dir,0,.69);
  let checked=0;
  for(let k=0;k<=duration*60;k++){
    const p=poseAt(k/60);
    assert.ok(canWalk(blocks,p.x,p.z),'被障碍物占用的时刻 '+k/60);
    if(k%30===0){
      eye.set(p.x,p.y,p.z);
      dir.set(0,0,-1).applyEuler(new T.Euler(p.pitch,p.yaw,0,'YXZ'));
      ray.set(eye,dir);
      assert.equal(ray.intersectObjects(solids,false).length,0,'镜头前出现近处实体 '+k/60);
      checked++;
    }
  }
  t.diagnostic((duration*60+1)+' 个位置，'+checked+' 条前向净空射线');
});


test('桥上扫掠净空，轨枕、架空线和两侧建筑不侵入车体与受电弓',t=>{
  const solids=meshes.filter(m=>!m.geometry.isInstancedBufferGeometry&&!m.isInstancedMesh);
  const clearance=(halfWidth,top)=>new T.Box3(
    new T.Vector3(-87,track.top+.001,track.z-halfWidth),
    new T.Vector3(87,top,track.z+halfWidth));
  const swept=[clearance(1.43,track.top+4.18),clearance(.93,track.contact-.001)];
  const tri=new T.Triangle();
  let checked=0;
  for(const mesh of solids){
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const bounds=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    if(!swept.some(b=>b.intersectsBox(bounds)))continue;
    for(let i=0;i<g.index.count;i+=3){
      tri.setFromAttributeAndIndices(g.attributes.position,...g.index.array.subarray(i,i+3));
      for(const v of [tri.a,tri.b,tri.c])v.applyMatrix4(mesh.matrixWorld);
      checked++;
      if(swept.some(b=>b.intersectsTriangle(tri)))assert.fail('桥上侵限 '+tri.a.toArray().join(','));
    }
  }
  assert.ok(checked>0);
  for(const x of [-18,0,18,36]){
    for(const side of [-1,1]){
      const p=hit(x,track.top+.3,track.z+side*track.gauge/2,0,-1);
      assert.ok(Math.abs(p.y-track.top)<.0001);
    }
    const c=hit(x,track.contact-.25,track.z,0,1);
    assert.ok(Math.abs(c.y-track.contact)<.0001);
  }
  t.diagnostic('包围盒筛选后检查 '+checked+' 个三角面、8 个钢轨点和 4 个接触线点');
});

test('过桥中段有车窗可直视，同一车窗经河面反射的两段光路也畅通',t=>{
  // 以水平静水面估算几何遮挡。透明图案、风动和着色器扰动由实拍检查。
  const opaque=meshes.filter(m=>!m.geometry.isInstancedBufferGeometry&&!m.isInstancedMesh&&!m.material.transparent);
  function clear(start,end){
    const dir=end.clone().sub(start);
    const length=dir.length();
    return new T.Raycaster(start,dir.normalize(),.001,length-.001).intersectObjects(opaque,false).length===0;
  }
  const aspect=16/9,level=-1.24;
  for(const second of [91.4,93,94.9]){
    const time=phaseAt(second);
    const p=poseAt(time,aspect);
    const cam=new T.PerspectiveCamera(fieldOfView(aspect),aspect,.055,355);
    cam.position.set(p.x,p.y,p.z);
    cam.rotation.set(p.pitch,p.yaw,0,'YXZ');
    cam.zoom=bridgeZoom(time,aspect);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const inFrame=point=>{
      const v=point.clone().project(cam);
      return Math.abs(v.x)<1 && Math.abs(v.y)<1 && Math.abs(v.z)<1;
    };
    let visible=0;
    for(const offset of [-17.5,0,17.5])for(const u of [542,778,1222,1458]){
      const x=trainX(railPhase(second))+offset+(u/2000-.5)*16.58;
      const window=new T.Vector3(x,8.56,track.z+1.403);
      const virtual=window.clone();virtual.y=level*2-window.y;
      const water=cam.position.clone().lerp(virtual,(p.y-level)/(p.y-virtual.y));
      if(water.x<=6.16 || water.x>=24.44 || !inFrame(window) || !inFrame(water))continue;
      if(clear(cam.position,window)&&clear(cam.position,water)&&clear(water,window))visible++;
    }
    t.diagnostic(second+' 秒同时满足直视和反射的车窗采样 '+visible+'/12');
    assert.ok(visible>0);
  }
});
