import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {windAt,windDirection,windGLSL} from '../src/wind.js'
import {grove} from '../src/grove.js'

// 仅跳过 Canvas 栅格化，检查正式几何与着色器挂钩。实际编译及上色在浏览器验收。
const scene = new T.Scene()
let animate, wood, leaves, grass
before(()=>{
  const ctx = {createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}
  for(const op of ['save','restore','translate','rotate','setTransform','fillRect','beginPath',
    'moveTo','lineTo','bezierCurveTo','quadraticCurveTo','fill','stroke'])ctx[op]=()=>{}
  const old = globalThis.document
  globalThis.document = {createElement:()=>({getContext:()=>ctx})}
  try { animate = grove(scene) }
  finally {
    if(old===undefined)delete globalThis.document
    else globalThis.document=old
  }
  wood = scene.getObjectByName('河岸榉树 · 枝干')
  leaves = scene.getObjectByName('河岸榉树 · 树冠')
  grass = scene.getObjectByName('河岸花坛 · 沿阶草')
})

test('河风沿下风方向传播，街边各处相位错开，跨过导览接点时强度连续',t=>{
  const {x:dx,z:dz}=windDirection
  assert.ok(dx<0 && dz>0 && Math.abs(dx*dx+dz*dz-1)<1e-12)
  let maxStep=0,difference=0
  for(let i=0;i<=90*60;i++){
    const time=i/60
    const v=windAt(4.75,-6.5,time)
    assert.ok(v>=0 && v<=1)
    const downstream=windAt(4.75+4.15*dx,-6.5+4.15*dz,time+1)
    assert.ok(Math.abs(v-downstream)<1e-11)
    maxStep=Math.max(maxStep,Math.abs(v-windAt(4.75,-6.5,time+1/60)))
    difference=Math.max(difference,Math.abs(v-windAt(4.75,-25,time)))
  }
  assert.ok(maxStep<.02 && difference>.5)
  t.diagnostic('街口归一化阵风每 1/60 秒最大变化 '+maxStep.toFixed(4))
})

test('树根不随风漂移，非灌木叶簇使用对应枝梢的中心点和柔度',t=>{
  const bark=wood.geometry.getAttribute('windRoot')
  const tips=leaves.geometry.getAttribute('windRoot')
  const pivot=leaves.geometry.getAttribute('leafPivot')
  const key=(attr,i)=>attr.array.subarray(i*4,i*4+4).join(',')
  const anchors=new Set()
  let fixed=0,cards=0
  for(let i=0;i<bark.count;i++){
    if(bark.getY(i)<=.72){assert.equal(bark.getW(i),0);fixed++}
    anchors.add(key(bark,i))
  }
  for(let i=0;i<tips.count;i+=4){
    const root=key(tips,i)
    if(tips.getW(i)>0){assert.ok(anchors.has(root));cards++}
    else assert.ok(tips.getY(i)<1)
    for(let j=i+1;j<i+4;j++){
      assert.equal(key(tips,j),root)
      for(let k=0;k<3;k++)assert.equal(pivot.getComponent(i,k),pivot.getComponent(j,k))
    }
  }
  assert.ok(fixed>0 && cards>0)
  t.diagnostic(fixed+' 个固定树根顶点，'+cards+' 张乔木叶卡与枝梢匹配')
})

test('草叶和花茎根部固定，花冠与对应花茎顶端有相同的风动参数',t=>{
  const roots=grass.geometry.getAttribute('windRoot')
  const pos=grass.geometry.getAttribute('position')
  const stems=new Map()
  for(let i=0;i<roots.count;i++){
    const id=[roots.getX(i),roots.getY(i),roots.getZ(i)].join(',')
    if(!stems.has(id))stems.set(id,{base:0,ends:new Set()})
    const group=stems.get(id)
    if(!roots.getW(i)){
      assert.ok(Math.abs(pos.getY(i)-roots.getY(i))<.018)
      group.base++
    }else group.ends.add(roots.getW(i))
  }
  let blooms=0
  for(const {base,ends} of stems.values()){
    if(base===4){assert.equal(ends.size,1);blooms++}
    else {assert.equal(base,2);assert.equal(ends.size,3)}
  }
  assert.ok(blooms>0)
  t.diagnostic(blooms+' 朵花，'+(stems.size-blooms)+' 片草叶')
})

test('枝叶表面和投影共享时钟与风场，叶簇阴影沿用透明度裁剪',()=>{
  function shaderFor(material,kind){
    const {vertexShader,fragmentShader}=T.ShaderLib[kind]
    const shader={uniforms:{},vertexShader,fragmentShader}
    material.onBeforeCompile(shader)
    assert.ok(shader.vertexShader.includes(windGLSL))
    return shader
  }
  const programs=new Set()
  const clock=shaderFor(wood.material,'basic').uniforms.groveTime
  for(const mesh of [wood,leaves,grass]){
    const normal=shaderFor(mesh.material,'basic')
    programs.add(mesh.material.customProgramCacheKey())
    assert.equal(normal.uniforms.groveTime,clock)
    if(!mesh.castShadow)continue
    const shadow=mesh.customDepthMaterial
    assert.equal(shadow.depthPacking,T.RGBADepthPacking)
    assert.equal(shadow.map,mesh.material.map)
    assert.equal(shadow.alphaTest,mesh.material.alphaTest)
    const depth=shaderFor(shadow,'depth')
    programs.add(shadow.customProgramCacheKey())
    assert.equal(depth.uniforms.groveTime,clock)
    const bend=depth.vertexShader.split('#include <begin_vertex>')[1].split('#include <morphtarget_vertex>')[0].trim()
    assert.ok(bend.length>0 && normal.vertexShader.includes(bend))
  }
  assert.equal(programs.size,5)
  assert.ok(leaves.customDepthMaterial.alphaTest>0)
  for(const time of [87.99,88.01,13,0]){
    animate(time)
    assert.equal(clock.value,time)
  }
})

test('树冠从环境时钟接收云层透光，叶片颜色与投影通道分离',()=>{
  function shaderFor(material,lib){
    const {vertexShader,fragmentShader}=lib
    const shader={uniforms:{},vertexShader,fragmentShader}
    material.onBeforeCompile(shader)
    return shader
  }
  const crown=shaderFor(leaves.material,T.ShaderLib.basic)
  const shadow=shaderFor(leaves.customDepthMaterial,T.ShaderLib.depth)
  for(const [time,value] of [[215.97,.59],[216,.6],[216.03,.61],[1,0]]){
    animate(time,value)
    assert.equal(crown.uniforms.canopyLight.value,value)
    assert.equal(shadow.uniforms.groveTime.value,time)
  }
  assert.ok(!('canopyLight' in shadow.uniforms))
  assert.ok(!shadow.fragmentShader.includes('passage('))
  assert.ok(crown.fragmentShader.includes('unpackRGBAToDepth'))
  assert.ok(crown.fragmentShader.indexOf('float visibility=')>crown.fragmentShader.indexOf('#include <alphatest_fragment>'))
})

test('近岸下垂梢端留在镜头上方，树冠与花箱未拆分绘制',t=>{
  const anchors=leaves.geometry.getAttribute('windRoot')
  const pos=leaves.geometry.getAttribute('position')
  const groups=new Map()
  for(let i=0;i<anchors.count;i+=4){
    const id=anchors.array.subarray(i*4,i*4+4).join(',')
    if(!groups.has(id))groups.set(id,{cards:0,low:Infinity})
    const group=groups.get(id)
    group.cards++
    for(let j=i;j<i+4;j++)group.low=Math.min(group.low,pos.getY(j))
  }
  const tips=[...groups.values()].filter(g=>g.cards===11)
  assert.equal(tips.length,27)
  const low=Math.min(...tips.map(g=>g.low))
  assert.ok(low>1.88)
  assert.equal(scene.children.length,4)
  t.diagnostic('新增 '+tips.length+' 处分梢，静止最低叶角 '+low.toFixed(3)+' 米')
})

test('花箱垂叶的根在箱内，尖端越过边缘后才降低，离开步行地面',()=>{
  const p=grass.geometry.getAttribute('position')
  const anchor=grass.geometry.getAttribute('windRoot')
  let east=0,west=0
  for(let i=0;i<p.count;i++){
    if(Math.abs(anchor.getY(i)-.536)>1e-6)continue
    const root=anchor.getX(i)-5.37
    assert.ok(Math.abs(root)<.36)
    if(p.getY(i)<.53){
      assert.ok(p.getY(i)>.175)
      assert.ok((p.getX(i)-5.37)*Math.sign(root)>.4325)
      if(root>0)east++
      else west++
    }
  }
  assert.ok(east>=252&&west>=252)
})
