import {master,rate,periodic} from './edition.js';
import * as T from 'three'
import { sunDirection } from './sky.js'
import { box, shade, block } from './build.js'
import { windAt, windDirection, windGLSL } from './wind.js'

const V = T.Vector3
const tau = 2 * Math.PI
const color = hex => new T.Color(hex)
function randomSource(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

// 同一截面的顶点用同一个中心点；梢上的叶簇也沿用末端的中心点和柔度。
// 这样较粗的枝干不会随风变粗、变细，叶簇的整体位移也不会脱离枝条。
function branchFlex(p,x,z) {
  const span2 = (p.x-x)**2 + (p.z-z)**2
  const rise = Math.max(0,p.y-.72)
  return Math.min(1,rise*rise*.032 + span2*.113*T.MathUtils.smoothstep(p.y,.72,2.2))
}
const branchMotion = `
  float wave = sin(dot(windRoot.xyz,vec3(.49,-.27,.52)) + groveTime*1.72);
  float twist = sin(dot(windRoot.xyz,vec3(.81,.75,-.37)) + groveTime*2.91);
  float lean = (.239*gust - .052 + .031*wave + .012*twist) * windRoot.w;
  transformed.xz += windDir*lean + windSide*(.021*twist*windRoot.w);
  transformed.y += (.026*wave-.026*gust)*windRoot.w;
`
const leafMotion = `
  float flutter = sin(dot(leafPivot,vec3(4.8,2.7,-5.6)) + groveTime*4.95);
  float roll = sin(dot(leafPivot,vec3(2.1,1.34,1.08)) + groveTime*3.13);
  float rustle = .36 + .64*gust;
  vec3 spin = vec3(.047*flutter,.082*roll,.104*flutter)*rustle;
  transformed += cross(spin,position-leafPivot);
  // 花箱略低于树冠，贴近土面的灌木约束在箱体上。
  if(windRoot.w==0.){
    float tip = smoothstep(.54,.96,position.y);
    transformed.xz += windDir*tip*(.058*gust-.011+.014*roll);
  }else{
    transformed.xz += windDir*rustle*(.043*roll+.014*flutter);
    transformed.y += .033*rustle*flutter;
  }
`
const grassMotion = `
  float ripple = sin(4.78*groveTime + dot(windRoot.xz,vec2(9.7,8.35)));
  float nod = sin(3.11*groveTime + dot(windRoot.xz,vec2(-5.12,3.67)));
  float bend = windRoot.w*(.193*gust-.027 + (.031+.038*gust)*ripple);
  transformed.xz += windDir*bend + windSide*windRoot.w*(.041*nod);
  transformed.y -= .28*abs(bend);
`
function sway(mesh,clock,kind,light,shadow) {
  const canopy = kind==='leaves'
  const shade = {value:null}
  if(canopy && shadow){
    // 在主相机或河面倒影绘制前绑定当帧投影，生成阴影时只走深度材质。
    mesh.onBeforeRender=()=>{ shade.value=shadow.map.texture }
  }
  const original=kind==='grass' ? grassMotion : branchMotion + (canopy ? leafMotion : '')
  // 母版中每组枝干、草叶的振动都取邻近整数周。共用一份顶点变形和阴影变形。
  const motion=master?original.replace(/groveTime\*([0-9.]+)|([0-9.]+)\*groveTime/g,(_,a,b)=>'groveTime*'+rate(Number(a||b)).toFixed(9)):original
  const header = windGLSL + `
    uniform float groveTime;
    attribute vec4 windRoot;
    ${canopy?'attribute vec3 leafPivot;':''}
  `
  function bind(material,depth) {
    // 不同种类共用安装逻辑，但着色器需要独立缓存，避免草地误读树冠的顶点数据。
    material.customProgramCacheKey = () => 'grove:'+kind+(depth?':depth':'')
    material.onBeforeCompile = shader => {
      shader.uniforms.groveTime = clock
      let code = `
        #include <begin_vertex>
        float gust = windAt(windRoot.xz,groveTime);
        ${motion}
      `
      if(canopy && !depth){
        // 按覆盖率还原叶缘色，侧视时减弱薄片；阴影通道沿用相同叶片遮罩和 alphaTest。
        shader.uniforms.canopyLight=light
        shader.uniforms.sunDir={value:sunDirection}
        shader.uniforms.sunDepth=shade
        shader.uniforms.sunTransform={value:shadow?.matrix??new T.Matrix4()}
        shader.uniforms.texel={value:shadow?1/shadow.mapSize.x:0}
        const coverage = 'varying float branchCoverage; varying float backLight; varying vec3 fromSun; varying float skylight; varying float lampLeaf;\n'
        shader.fragmentShader = coverage + `
          #include <packing>
          uniform sampler2D sunDepth;
          uniform float texel;
          float passage(vec2 delta){
            float depth=unpackRGBAToDepth(texture2D(sunDepth,fromSun.xy+delta*texel));
            return 1.-smoothstep(.0007,.014,fromSun.z-depth);
          }
        ` + shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          // 先由局部叶纹读取叶尖和主脉，再叠加冠层的冷暖，内层暗色不会吃掉纹理。
          float leafTone=sampledDiffuseColor.r/max(sampledDiffuseColor.a,.24);
          diffuseColor.rgb /= max(diffuseColor.a, .24);
          diffuseColor.a *= branchCoverage;
        `).replace('#include <alphatest_fragment>', `
          #include <alphatest_fragment>
          // 估算叶片到受光外层的厚度。取邻近四点，减轻单个阴影像素的跳动。
          vec2 edge=min(fromSun.xy,1.-fromSun.xy);
          float visibility=.25*(passage(vec2(-1.,-1.))+passage(vec2(1.,-1.))+
            passage(vec2(-1.,1.))+passage(vec2(1.,1.)));
          float lit=mix(.73,visibility,smoothstep(0.,.024,min(edge.x,edge.y)));
          float tip=smoothstep(.58,.98,leafTone);
          // 背光透过薄叶时带黄绿，厚冠深处仍偏冷。街灯下的少量叶尖接到微暖的反射。
          vec3 scatter=mix(vec3(.82,.283,.055),vec3(1.,.65,.11),tip);
          float warmth=backLight*(.079+lit*(.9+.72*skylight));
          diffuseColor.rgb*=mix(vec3(.65,.74,.89),vec3(1.08,1.12,1.07),skylight);
          diffuseColor.rgb+=vec3(.014,.032,.031)*skylight*tip;
          diffuseColor.rgb+=vec3(.18,.109,.047)*lampLeaf*(.28+.72*tip);
          diffuseColor.rgb+=scatter*warmth*(.13+.87*tip);
          diffuseColor.rgb+=vec3(.42,.18,.046)*warmth*(1.-diffuseColor.a);
        `)
        shader.vertexShader = coverage + 'uniform vec3 sunDir; uniform float canopyLight; uniform mat4 sunTransform;\n' + shader.vertexShader
        code += `
          vec3 tilted = normalize(normal + cross(spin,normal));
          float facing = abs(dot(normalMatrix*tilted, normalize((modelViewMatrix*vec4(transformed,1.)).xyz)));
          branchCoverage = smoothstep(.074, .255, facing);
          vec4 worldLeaf=modelMatrix*vec4(transformed,1.);
          fromSun=(sunTransform*worldLeaf).xyz;
          vec3 viewRay=normalize(worldLeaf.xyz-cameraPosition);
          float forward=clamp(dot(viewRay,sunDir),0.,1.);
          float thin=.28+.72*abs(dot(tilted,sunDir));
          float height=smoothstep(1.35,4.8,transformed.y);
          float outer=smoothstep(-.39,.58,leafPivot.y-windRoot.y+.46*(position.y-leafPivot.y));
          skylight=.11+.54*outer+.21*abs(tilted.y)+.14*height;
          vec3 toLamp=vec3(mix(4.08,26.04,step(14.,worldLeaf.x))-worldLeaf.x,
            4.84-worldLeaf.y,9.-mod(worldLeaf.z+10.6,18.));
          float lampCone=smoothstep(-.22,1.1,toLamp.y);
          lampLeaf=lampCone*(1.-smoothstep(1.2,4.6,length(toLamp)))*(.38+.62*abs(dot(tilted,normalize(toLamp))));
          backLight=smoothstep(1.6,3.,transformed.y)*(.67+.33*height)*thin*(.4+.6*canopyLight)*
                    (.036+.39*pow(forward,10.)+1.05*pow(forward,95.));
        `
      }
      shader.vertexShader = header + shader.vertexShader.replace('#include <begin_vertex>',code)
    }
  }
  bind(mesh.material,false)
  if(mesh.castShadow){
    mesh.customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking:T.RGBADepthPacking, map:mesh.material.map, alphaTest:mesh.material.alphaTest
    })
    bind(mesh.customDepthMaterial,true)
  }
}

// 一侧叶面压暗，锯齿边缘与细脉在远处由 mip 合并，四组叶梢长短不一。
function sprays() {
  const rand = randomSource(52)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  function leaf(x, y, angle, length, breadth, value) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const grad = ctx.createLinearGradient(0, 0, length, -breadth*.25)
    grad.addColorStop(0, '#696679')
    grad.addColorStop(.48, `rgb(${value},${value},${value-14})`)
    grad.addColorStop(1, '#fff1cd')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(0, 0)
    const axis=t=>-.26*t*t*breadth
    const half=t=>Math.sin(Math.PI*t)*(.62-.22*t)*breadth
    const teeth=8
    for (let i=0;i<teeth;i++) {
      const edge=(i+.73)/teeth, groove=(i+1)/teeth
      ctx.lineTo(length*edge,axis(edge)-half(edge))
      ctx.lineTo(length*groove,axis(groove)-.86*half(groove))
    }
    for (let i=teeth-1;i>=0;i--) {
      const edge=(i+.61)/teeth, groove=i/teeth
      ctx.lineTo(length*edge,axis(edge)+.84*half(edge))
      ctx.lineTo(length*groove,axis(groove)+.69*half(groove))
    }
    ctx.fill()
    ctx.fillStyle='#3549654e'
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.quadraticCurveTo(length*.5,0,length,-.26*breadth)
    ctx.bezierCurveTo(.72 * length, .055 * breadth, .43 * length, .73 * breadth, 0, 0)
    ctx.fill()
    ctx.strokeStyle = '#ffefc268'
    ctx.lineWidth=.54
    for(let i=1;i<=4;i++){
      const t=i*.14
      for(const s of [-1,1]){
        ctx.beginPath()
        ctx.moveTo(length*t,axis(t))
        ctx.quadraticCurveTo(length*(t+.127),axis(t+.12)+s*.11*breadth,
          length*(t+.22),axis(t+.22)+s*.61*half(t+.22))
        ctx.stroke()
      }
    }
    ctx.lineWidth = .91
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.quadraticCurveTo(length*.4,-breadth*.03,length*.81,-breadth*.21)
    ctx.stroke()
    ctx.restore()
  }
  for (let variant = 0; variant < 4; variant++) {
    ctx.setTransform(2, 0, 0, 2, 256 + (variant % 2) * 512, 256 + (variant >> 1) * 512)
    const branches = [10, 8, 12, 6][variant]
    for (let i = 0; i < branches; i++) {
      const a = (i + rand() * .89) * tau / branches
      const x = Math.cos(a), y = Math.sin(a)
      const length = 40 + rand() * 41
      const lean = Math.sin(a*3.7)*.11
      ctx.lineWidth = 1.9
      ctx.strokeStyle = '#bbbbbb'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(length*(.5*x-2*lean*y),length*(.5*y+2*lean*x),length*x,length*y)
      ctx.stroke()
      for (let k = 0; k < 5; k++) {
        const u = length * (.1 + .22 * k)
        const turn = k === 4 ? 0 : (.7 + rand() * .4) * (k % 2 ? 1 : -1)
        const bend = 4 * lean * u * (1-u/length)
        const size = (24 + rand() * 15)*(k===4?.87:1)
        leaf(u*x-bend*y, u*y+bend*x, a+turn, size, size*(.43+.23*rand()), Math.floor(186+rand()*65))
      }
    }
  }
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  texture.premultiplyAlpha = true
  return texture
}

// 叶簇沿各分枝的冠层切面分布，近看有纵深，逆光边缘可透光。
function canopy(scene, mainRand, clock, sunlight, shadow) {
  const positions = [], colors = [], uvs = [], indices = []
  const roots = [], pivots = []
  const up = new V(0, 1, 0)
  const shadeBlue = color(0x132239), sky = color(0x59837e), sun = color(0xe9a158)
  const moss = color(0x183437), hedge = color(0x86a356)
  const shoots = randomSource(930114)
  const sunset = sunDirection
  function cluster(center, radius, count, size, shrub = false, exposed = .5, flex = 0, shoot = false) {
    const rand = shoot ? shoots : mainRand
    const phase = rand() * tau
    const level = T.MathUtils.clamp((center.y - 3) / 3, 0, 1)
    const baseLight = .68 + .52 * rand()
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.399963
      const h = (i + .5) * 2 / count - 1
      const r = Math.sqrt(1 - h * h)
      const n = new V(r * Math.cos(a), h, r * Math.sin(a))
      const p = n.clone().multiply(radius).multiplyScalar(.62 + rand() * (shrub ? .55 : .47)).add(center)
      // 向河下游倾斜的枝梢，层层掩映，避免一团团规整的椭球。
      if (!shrub && !shoot) {
        // 顺着各丛的分枝偏向压出凹口，弧度随半径缩放，小枝上的叶子也不散开。
        const fold=Math.sin(a*3+phase)
        const mass=1+.29*fold+.13*Math.cos(a*5-phase)
        p.x=center.x+(p.x-center.x)*mass+(p.y-center.y)*.32
        p.z=center.z+(p.z-center.z)*mass+.135*radius.z*Math.sin(a*2)*r
        p.y+=radius.x*(.255*Math.sin(a*2+phase)+.13*Math.sin(a*5)-.17*fold)*r
      }
      // 上层受天光，下层压暗。背光面只给枝梢透光，避免每张叶卡整片发亮。
      const top = T.MathUtils.smoothstep(h, -.78, .94)
      const light = T.MathUtils.smoothstep(n.dot(sunset), -.36, .96)
      const blue = .04 + (.13 + .33*level)*top + .11*level + .092*exposed
      const tint = shrub
        ? moss.clone().lerp(hedge,.06+.68*top+rand()*.12)
        : shadeBlue.clone().lerp(sky,blue)
      if(shoot)tint.lerp(hedge,.15+.08*top)
      const brightness = baseLight * (.77 + rand() * .53)
      const normal = n.clone().add(new V(rand() - .5, rand() - .5, rand() - .5)).normalize()
      const side = normal.clone().cross(up).normalize().applyAxisAngle(normal, rand() * tau)
      const vertical = normal.clone().cross(side)
      const width = size * (.74 + .53 * rand()) * (shrub || center.x>14 ? 1 : .87+.095*top)
      side.multiplyScalar(width * .5)
      vertical.multiplyScalar(width * (.38 + .18 * rand()))
      const tile = Math.floor(rand() * 4)
      const start = positions.length / 3
      for (let v = 0; v < 2; v++) {
        for (let u = 0; u < 2; u++) {
          const point = p.clone().addScaledVector(side, 2 * u - 1).addScaledVector(vertical, 2 * v - 1)
          positions.push(point.x, point.y, point.z)
          roots.push(center.x,center.y,center.z,flex)
          pivots.push(p.x,p.y,p.z)
          const rise = (point.y - p.y) / width
          const outer = point.clone().sub(p).dot(sunset) / width
          const edge = T.MathUtils.smoothstep(light + outer*.74, .39, 1.2)
          const warm = edge * (shrub ? .24 : (.028 + exposed*.18) * (.29 + top))
          const value = brightness * (.98 + rise*.62)
          const ink = tint.clone().lerp(sun, warm)
          colors.push(ink.r*value, ink.g*value, ink.b*value)
          uvs.push(((tile % 2) + u) * .5, ((tile >> 1) + v) * .5)
        }
      }
      indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
    }
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geo.setAttribute('windRoot',new T.Float32BufferAttribute(roots,4))
    geo.setAttribute('leafPivot',new T.Float32BufferAttribute(pivots,3))
    geo.setIndex(indices)
    // 每个叶簇独占四个顶点，法线保留各自方向，可区分侧对镜头的薄片。
    geo.computeVertexNormals()
    const material = new T.MeshBasicMaterial({
      map: sprays(), vertexColors: true, alphaTest: .24, alphaToCoverage: true, side: T.DoubleSide
    })
    const mesh = new T.Mesh(geo, material)
    mesh.name = '河岸榉树 · 树冠'
    mesh.castShadow = true
    sway(mesh,clock,'leaves',sunlight,shadow)
    scene.add(mesh)
  }
  return { cluster, finish }
}

// 纵向的长笔触跟随枝干生长方向，底色、短裂纹和浅色脱皮共用一张灰度图。
function bark() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext('2d'), rand = randomSource(601)
  ctx.fillStyle = '#bababa'
  ctx.fillRect(0, 0, 512, 1024)
  for (let i = 0; i < 1450; i++) {
    const x = rand() * 512, y = rand() * 1230 - 160
    const broad = i < 180
    const h = (broad ? 110 : 9) + rand() * (broad ? 240 : 63)
    const w = (broad ? 8 : 1) + rand() * (broad ? 21 : 4)
    const d = w * (rand() - .5)
    ctx.fillStyle = rand() < .52 ? '#5b51584d' : '#ffefe768'
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.bezierCurveTo(x+w*.4, y+h*.31, x-w*.55+d, y+h*.42, x+d, y+h)
    ctx.lineTo(x+d+w*.25, y+h*.74)
    ctx.bezierCurveTo(x+w*.65+d, y+h*.49, x+w*1.2, y+h*.26, x, y)
    ctx.fill()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  texture.wrapS = T.RepeatWrapping
  return texture
}

// 用同一张连续曲面包住每一根弯枝。沿曲线传递横截面的朝向，避免树皮在肘节处翻转。
function woodwork(scene, clock) {
  const positions = [], normals = [], colors = [], uvs = [], indices = []
  const roots = []
  const warm = color(0xbe8259), dusk = color(0x372937), pale = color(0x735a54)
  const sunset = sunDirection
  const yAxis = new V(0,1,0), xAxis = new V(1,0,0)
  function limb(nodes, radii, segments, sides, x, z) {
    const path = new T.CatmullRomCurve3(nodes).getPoints(segments)
    const roll = nodes[0].z * 5.7 + nodes[0].y * 3.2
    const offset = positions.length / 3
    const tangent = new V(), side = new V(), edge = new V(), normal = new V(), tint = new T.Color()
    for (let j = 0; j <= segments; j++) {
      const center = path[j]
      tangent.subVectors(path[Math.min(segments,j+1)], path[Math.max(0,j-1)]).normalize()
      if (j === 0) side.copy(Math.abs(tangent.y) < .86 ? yAxis : xAxis)
      side.addScaledVector(tangent, -side.dot(tangent)).normalize()
      edge.crossVectors(tangent, side)
      const t = j / segments
      const f = t * (radii.length - 1)
      const k = Math.min(radii.length - 2, Math.floor(f))
      const radius = T.MathUtils.lerp(radii[k], radii[k+1], f-k)
      const base = T.MathUtils.smoothstep(center.y, .1, .65)
      const flex = branchFlex(center,x,z)
      for (let i = 0; i <= sides; i++) {
        const a = tau * i / sides
        const flute = Math.sin(3*a+roll+2*t)*.57 + Math.sin(6*a-3*t+roll)*.43
        const r = radius * (1 + (.062 + .17 * (1-base)) * flute)
        normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(edge, Math.sin(a))
        positions.push(center.x+normal.x*r,center.y+normal.y*r,center.z+normal.z*r)
        roots.push(center.x,center.y,center.z,flex)
        normals.push(normal.x,normal.y,normal.z)
        uvs.push(i/sides,t)
        const sunlit = Math.max(0,normal.dot(sunset)*.76+.24)
        const bounce = .18 + normal.y*.10 + Math.max(-normal.x,0)*.22
        tint.copy(dusk).lerp(pale,bounce).lerp(warm,Math.pow(sunlit,3.4)*.63)
          .multiplyScalar((.53+.47*base)*(1+.23*flute)*(.92+.13*Math.sin(center.y*6+roll)))
        colors.push(tint.r,tint.g,tint.b)
        if (j && i) {
          const n = offset + j*(sides+1) + i
          indices.push(n-sides-2,n-sides-1,n-1, n-1,n-sides-1,n)
        }
      }
    }
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors,3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals,3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs,2))
    geo.setAttribute('windRoot',new T.Float32BufferAttribute(roots,4))
    geo.setIndex(indices)
    const wood = new T.Mesh(geo, new T.MeshBasicMaterial({map: bark(), vertexColors: true}))
    wood.castShadow = true
    wood.name = '河岸榉树 · 枝干'
    sway(wood,clock,'wood')
    scene.add(wood)
  }
  return { limb, finish }
}

function zelkova(x, z, scale, far, rand, cluster, limb) {
  const baseY = .1
  const phase = tau * rand()
  const lean = rand() * .14 - .07
  const point = (height, angle = 0, spread = 0) => new V(
    x + scale * (Math.cos(angle) * spread + lean * height),
    baseY + height * scale,
    z + Math.sin(angle) * spread * scale
  )
  function branch(nodes, radii, segments, sides) {
    limb(nodes, radii.map(r => r * scale), segments, sides, x, z)
  }
  if (!far) {
    block(x - .2, z - .2, x + .2, z + .2)
    box(x, .106, z, 1.02, .016, 1.2, 0x4b403d)
    for (const side of [-1, 1]) {
      box(x + side * .53, .124, z, .05, .045, 1.27, 0xa7a099)
      box(x, .124, z + side * .615, 1.08, .045, .05, 0xa7a099)
    }
    for (let i = 0; i < 7; i++) {
      const a = phase + tau * i / 7
      const toe = .32 + rand() * .1
      branch([point(-.037,a,toe),point(.072,a+.12,toe*.58),point(.31,a,.09),point(.53,a,.01)],
        [.025,.085,.093,.056], 5, 6)
    }
    shade(x, .118, z, .75, .81, .82)
    shade(x - .24, .108, z + .36, 1.62, 2.55, .58)
  } else {
    shade(x, .106, z, 1.25, 1.45, .56)
  }
  // 主干按高度取样。侧枝在不同节位长出，自下而上逐渐变细。
  const first = z === -6.5
  const bend = first ? -.155 : (rand() - .5) * .54
  const sway = first ? .5 : rand() * tau
  const stem = height => {
    const p = point(height)
    p.x += bend * Math.sin(height * 1.56) + height * .018 * Math.cos(height * 2.7 + sway)
    p.z += .11 * (Math.sin(height * 1.7 + phase) - Math.sin(phase))
    p.x += Math.sin(3.45*height + phase) * .021
    p.z += Math.sin(4.19*height + sway) * .024
    return p
  }
  const stepHeights = [-.04,.16,.38,.68,1.18,1.65,2.04,2.4,2.95,3.5,4.14,4.62,5.05,5.24]
  branch(stepHeights.map(stem), [.246,.193,.174,.158,.147,.14,.143,.12,.108,.093,.071,.048,.023,.002],
    far ? 10 : 40, far ? 6 : 26)
  // 首棵树在路灯和铁塔间留出一线天空。低枝舒展，高枝迎风偏斜。
  // 各列为分杈高度、末端相对树根的横移、高度、纵移及冠幅系数。
  const skyline = [
    [1.94, -2.25, 3.82, -.69, .91], [2.18, 1.81, 3.68, -.96, 1],
    [2.62, -.88, 3.95, 1.87, 1.02], [2.93, .67, 3.83, -2.14, .81],
    [3.11, -1.43, 4.12, -1.94, 1], [3.34, 1.92, 4.53, .24, .94],
    [3.4, -1.96, 4.64, .7, .92], [3.52, .94, 4.31, 1.12, .9],
    [3.75, .77, 5.01, -1.54, .98], [3.89, -.78, 5.41, -1.52, 1.01],
    [4.04, -1.31, 5.5, .18, .91], [4.21, .08, 4.79, .55, .96],
    [4.45, 1.2, 5.46, -.25, .85], [4.63, -.22, 5.81, .88, .94],
    [4.97, .05, 6.08, -.6, .8]
  ]
  const lobes = first ? skyline.length : far ? 10 : 14
  const low = 1.68 + rand() * .87
  const rise = 1.75 + rand() * .68
  const breadth = .88 + .17 * rand()
  for (let k = 0; k < lobes; k++) {
    const t = k / (lobes - 1)
    const a = k * 2.399963 + phase + rand() * .45
    const reach = breadth * (2.03 + .6 * rand()) * Math.sqrt(1 - t)
    const [base, dx, height, dz, width] = first ? skyline[k] : [
      low + t * (4.93 - low) + (rand() - .5) * .16,
      Math.cos(a) * reach + bend * 1.4, 3.32 + rise * t + rand() * .46,
      Math.sin(a) * reach, .81 + rand() * .29
    ]
    const root = stem(base)
    const tip = new V(x + scale * dx, baseY + height * scale, z + scale * dz)
    const direction = tip.clone().sub(root), turn = new V(-direction.z, 0, direction.x)
    // 树顶短梢的弯曲量随枝长减小，避免内弯截面交叠。
    const flex = T.MathUtils.smoothstep(direction.length(), .94, 1.94)
    const elbow = root.clone().lerp(tip, .55).addScaledVector(turn, (rand() - .5) * .3)
    elbow.y += (rand() - .5) * .43 * flex
    const thick = (.079 - t * .049) * (.86 + rand() * .23)
    if (far) {
      branch([root,elbow,tip], [thick*1.23,thick*.66,.004], 4, 5)
    } else {
      // 枝根弧形上扬，末梢分叉并下垂。分叉留有适当重叠，弯曲处不露出断面。
      const knee = root.clone().lerp(elbow, .41).addScaledVector(turn, .043)
      knee.y += (.08 + .14 * rand()) * flex
      const wrist = elbow.clone().lerp(tip, .64).addScaledVector(turn, -.09)
      wrist.y += (rand() - .44) * .39 * flex
      const collar = root.clone().lerp(knee,.35)
      collar.y += .05 * flex
      branch([root,collar,knee,elbow,wrist,tip], [thick*1.58,thick*1.08,thick*.83,thick*.65,thick*.36,.003],
        10, k < 5 ? 9 : 6)
      const side = tip.clone().addScaledVector(turn, k % 2 ? .36 : -.39)
      side.y += .26 + .31 * rand()
      const twig = elbow.clone().lerp(side, .65)
      twig.y += .19 * flex
      branch([elbow,twig,side], [thick*.57,thick*.24,.002], 5, 5)
      // 末端向外分梢，使叶簇底部的孔隙中也能看见细枝过渡。
      const split = wrist.clone().lerp(tip,.62).addScaledVector(turn,.145)
      split.y -= .12 * flex
      branch([wrist,split,tip.clone().addScaledVector(turn,.23)], [thick*.29,.009,.002], 3, 4)
      cluster(side, new V(.51, .35, .49).multiplyScalar(scale), 14, .64 * scale, false, .6, branchFlex(side,x,z))
      // 低位枝梢从冠层下沿探出来，保留细枝连接。细叶簇有独立随机序列。
      if(k<9 && (k%3!==1 || first)) {
        const reach=turn.clone().normalize()
        const hang=tip.clone().addScaledVector(reach, .33*Math.cos(k*2.9+sway))
        hang.y-=scale*(.48+.32*(.5+.5*Math.sin(k*3.82+phase)))
        const bow=wrist.clone().lerp(hang,.52).addScaledVector(reach,-.127)
        bow.y+=.21
        branch([wrist,bow,hang], [thick*.28,.009,.001], 6, 4)
        cluster(hang,new V(.185,.175,.214).multiplyScalar(scale),11,.34*scale,false,.61,branchFlex(hang,x,z),true)
      }
    }
    const exposed = T.MathUtils.clamp(.4 + .17 * (dx * .52 - dz) + t * .21, .02, 1)
    const radius = new V(width, width * (.49 + rand() * .21), width * .94).multiplyScalar(scale)
    cluster(tip, radius, far ? 21 : 42, scale * (far ? 1.2 : .84), false, exposed,branchFlex(tip,x,z))
  }
}

// 同批绘制树池里的沿阶草和浅色小花。叶尖沿弧线低垂，根部藏在暗部。
function undergrowth(scene,clock) {
  const positions = [], colors = [], indices = [], roots = []
  const soil = color(0x20233a), grass = color(0x496755), tip = color(0x9cab79)
  const rand = randomSource(137)
  const margin = randomSource(580)
  function point(x,y,z,rgb,base,flex) {
    positions.push(x,y,z)
    colors.push(rgb.r,rgb.g,rgb.b)
    roots.push(base.x,base.y,base.z,flex)
  }
  function tuft(x,y,z,size,count) {
    const phase = rand()*tau
    const lean = rand()*.09
    const tint = grass.clone().lerp(tip, rand()*.27)
    for (let j = 0; j < count; j++) {
      const a = phase + j*2.39996 + rand()*.25
      const dx = Math.cos(a), dz = Math.sin(a)
      const start = positions.length / 3
      const reach = size*(.23+.69*rand()), height = size*(.68+.58*rand())
      const width = size*(.034+.052*rand())
      const end = tint.clone().lerp(tip, .14+.39*rand())
      const base = new V(x+.09*reach*dx,y,z+.09*reach*dz)
      for (let i = 0; i <= 3; i++) {
        const t = i/3
        const flex = height*t*t
        const px = x + reach*dx*(t*t+.09) + t*lean
        const py = y + height*(t*1.55-t*t*(.43+.67*reach/size))
        const pz = z + reach*dz*(t*t+.09)
        const w = width*(i === 1 ? 1 : .6)
        const ink = soil.clone().lerp(end,t)
        if (i === 3) point(px,py,pz,end,base,flex)
        else {
          point(px-dz*w,py,pz+dx*w,ink,base,flex)
          point(px+dz*w,py+w*.41,pz-dx*w,ink.multiplyScalar(.72),base,flex)
        }
      }
      for(let i=0;i<3;i++) {
        const left = start+i*2
        indices.push(left,left+1,left+2)
        if(i<2) indices.push(left+1,left+3,left+2)
      }
    }
  }
  function flower(x,y,z,radius,tone,base) {
    // 花茎与花冠放进同一风场，顶圈和花瓣用完全一样的偏移。
    const flex = y-base.y
    const stem = color(0x608149)
    const start = positions.length / 3
    const thickness = radius>.032 ? .005 : .0035
    for(let k=0;k<4;k++){
      const dx = thickness*Math.cos(tau*k/4), dz = thickness*Math.sin(tau*k/4)
      point(base.x+dx,base.y,base.z+dz,stem,base,0)
      point(x+dx,y,z+dz,stem,base,flex)
      const a=start+2*k,b=start+2*((k+1)%4)
      indices.push(a,a+1,b,b,a+1,b+1)
    }
    const phase = rand()*tau
    const petals = 5 + Math.floor(rand()*3)
    const gold = color(0xffbb46), white = color(tone)
    const tilt = rand()*.49+.16
    for (let j = 0; j < petals; j++) {
      const a = phase + tau*j/petals, dx = Math.cos(a), dz = Math.sin(a)
      const start = positions.length / 3
      const r = radius * (.86+.22*rand())
      const k = r*(.38+tilt*dx+.22*rand())
      point(x,y,z,gold,base,flex)
      point(x+r*(.65*dx-.33*dz),y+k*.47,z+r*(.65*dz+.33*dx),white,base,flex)
      point(x+r*dx,y+k,z+r*dz,white,base,flex)
      point(x+r*(.65*dx+.33*dz),y+k*.51,z+r*(.65*dz-.33*dx),white,base,flex)
      indices.push(start,start+1,start+2,start,start+2,start+3)
    }
  }
  // 从花箱边缘向外垂下的阔叶，沿弧线收尖、在叶背压暗。根部共用草叶风场。
  function spill(x,z){
    const root=color(0x263d3e), jade=color(0x608d60), lime=color(0xa0b95c)
    for(const side of [-1,1]){
      for(let i=0;i<7;i++){
        const center=z-.83+(i+margin()*.65)*.257
        const len=.1+.22*margin()
        for(let j=0;j<9;j++){
          const start=positions.length/3
          const base=new V(x+side*(.31+.041*margin()),.536,center+.102*(margin()-.5))
          const reach=.176+.11*margin(),fall=len*(.49+.51*margin())
          const bend=.31*(margin()-.5),width=.015+.02*margin()
          const tip=jade.clone().lerp(lime,margin()*.73)
          for(let k=0;k<4;k++){
            const t=k/3,s=Math.sin(t*Math.PI*.66)
            const px=base.x+side*reach*s, py=base.y+.263*t-(.263+fall)*t*t, pz=base.z+bend*t
            const w=width*(k===1?1:k===0?.24:.7)
            const ink=root.clone().lerp(tip,s*(1-.25*t))
            const flex=.136*t*t
            if(k===3)point(px,py,pz,ink,base,flex)
            else{
              point(px,py,pz-w,ink,base,flex)
              point(px+side*.37*w,py+.35*w,pz+w,ink.multiplyScalar(.64),base,flex)
            }
          }
          for(let k=0;k<3;k++){
            const at=start+k*2
            indices.push(at,at+1,at+2)
            if(k<2)indices.push(at+1,at+3,at+2)
          }
        }
      }
    }
  }
  function bed(x,z) {
    const phase = rand()*tau
    for(let i=0;i<28;i++){
      const a=phase+tau*(i+rand()*.56)/28
      const px=x+(.32+.103*rand())*Math.cos(a), pz=z+(.36+.15*rand())*Math.sin(a)
      const height=.5+.5*Math.sin(3*a+phase)
      const size=.128+.117*rand()+.143*height
      tuft(px,.115,pz,size,11)
      if(height>.61 && rand()>.36){
        for(let k=0;k<3;k++){
          const h=.166+size*(.68+.31*rand())
          const root=new V(px+.047*rand(),.115,pz+.061*rand())
          flower(root.x+.047,h,root.z+.06*(rand()-.5),.019+rand()*.016,k?0xffdc9d:0xfff3dc,root)
        }
      }
    }
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setAttribute('windRoot',new T.Float32BufferAttribute(roots,4))
    geo.setIndex(indices)
    const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
    mesh.name = '河岸花坛 · 沿阶草'
    sway(mesh,clock,'grass')
    scene.add(mesh)
  }
  return {tuft,flower,bed,spill,finish}
}

function flowerBox(x, z, rand, cluster, plants) {
  block(x - .41, z - .99, x + .41, z + .99)
  shade(x, .11, z, .95, 1.71, .73)
  box(x, .18, z, .72, .16, 1.89, 0x554854)
  box(x, .343, z, .81, .31, 1.96, 0xad9390)
  box(x, .495, z, .865, .064, 2.015, 0xe1c4aa)
  box(x, .529, z, .735, .01, 1.87, 0x574344)
  for (const side of [-1, 1]) {
    for (const y of [.265, .41]) {
      box(x + side * .406, y, z, .007, .011, 1.96, 0x80656b)
    }
  }
  for (let j = 0; j < 8; j++) {
    const center = new V(x + (j % 2 ? .113 : -.113), .63 + rand() * .15, z - .77 + j * .22)
    cluster(center, new V(.26, .21, .31), 20, .34, true)
  }
  plants.spill(x,z)
  const palette = rand() > .5 ? [0xffce4a, 0xffe997, 0xffac32] : [0xffcec1, 0xff8997, 0xe89dca]
  for (let j = 0; j < 30; j++) {
    const xx = x + rand() * .65 - .325, zz = z + rand() * 1.72 - .86
    const y = .84 + rand() * .23
    const tint = palette[Math.floor(rand() * 3)]
    plants.flower(xx-.055,y,zz,.036+.015*Math.sin(j*1.9),tint,new V(xx,.535,zz))
    if(j%2===0) plants.tuft(xx,.57,zz,.35,6)
  }
}

function driftingLeaves(scene, rand) {
  // 叶脉轻微扭曲，两半叶片的弧度和明暗不同，翻转时能看出折面。
  const positions = [], colors = [], indices = []
  const rows = 10
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const curve = Math.sin(t * Math.PI)
    const width = .019 * Math.pow(curve, .83) * (1.22 - .46 * t)
    const midrib = .008 * Math.sin(4.5 * t) - .003
    for (let side = -1; side <= 1; side++) {
      positions.push(
        midrib + side * width,
        .008 * curve + (.004 * (1 - 2 * t) * side - .006 * Math.abs(side)) * curve,
        .093 * (t - .5) - .004 * curve * Math.abs(side)
      )
      const value = (side === 0 ? 1.06 : side < 0 ? .74 : .89) * (.85 + curve * .15)
      colors.push(value, value * (.71 + .29 * t), value * .75)
    }
    if (i > 0) {
      for (let edge = 0; edge < 2; edge++) {
        const j = (i - 1) * 3 + edge
        if (i > 1) indices.push(j, j+3, j+1)
        if (i < rows) indices.push(j+1, j+3, j+4)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  material.onBeforeCompile = shader => {
    // 使用当前绘制机位下的实例深度，让叶片在进入近裁剪面之前平滑缩小。
    // 主视角、倒影各用各自的视图，无需修改 CPU 上的实例和运动轨迹。
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float leafDepth = -(modelViewMatrix * instanceMatrix[3]).z;
      transformed *= smoothstep(.65, 3.15, leafDepth);
    `)
  }
  const count = 43
  const mesh = new T.InstancedMesh(geo, material, count)
  mesh.name = '风中的落叶'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  const dummy = new T.Object3D()
  const drops = []
  for (let i = 0; i < count; i++) {
    mesh.setColorAt(i, color([0xffd86b, 0xe7b064, 0xf5cb7f, 0xe0ae55][i % 4]))
    drops.push({
      x: 2.7 + rand() * 4.8, z: -47 + rand() * 67, phase: rand(), size: .66 + rand() * .34,
      pace: .08 + rand() * .049
    })
  }
  scene.add(mesh)
  return time => {
    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i]
      const t = (time * (master?periodic(drop.pace):drop.pace) + drop.phase) % 1
      const a = (master ? t / drop.pace : time) * 1.51 + i * 5.6
      // 从每片叶子自己的基础轨迹取样，不累计上一帧的位移。倒拖仍能重现同一阵风。
      const x=drop.x-t*5.2,z=drop.z-2.13+t*1.52
      const gust = windAt(x,z,time)
      const push = (.84*gust-.23)*Math.sin(Math.PI*t)
      dummy.position.set(x + .45*Math.sin(a) + windDirection.x*push,
        .14 + (1-t)*(4.45+(.075+.065*gust)*Math.sin(1.42*a)),
        z + .44*Math.sin(a*.83) + windDirection.z*push)
      dummy.rotation.set(.48 + (.65+.29*gust)*Math.sin(1.72*a), a*1.24+.42*gust, a+.51*Math.cos(a))
      dummy.scale.setScalar(drop.size * Math.min(1, 10 * t, (1 - t) * 20))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function grove(scene,shadow) {
  const rand = randomSource(6209)
  // 分离随机序列，调整某棵树的细节密度时，不改变其他树或落叶的位置。
  const clock = {value:0}, sunlight={value:1}
  const { cluster, finish } = canopy(scene,randomSource(886),clock,sunlight,shadow)
  const wood = woodwork(scene,clock)
  const plants = undergrowth(scene,clock)
  for (const z of [-6.5, -25, -41, 18]) {
    zelkova(4.75, z, .91 + rand() * .05, false, randomSource(176 + z * 10), cluster, wood.limb)
    plants.bed(4.75,z)
  }
  for (const z of [2.5, -14, -30, 12]) flowerBox(5.37, z, rand, cluster, plants)
  for (let z = -52; z < 42; z += 11.4) zelkova(25.5, z, .82 + rand() * .27, true, randomSource(341 + Math.round(z * 10)), cluster, wood.limb)
  plants.finish()
  wood.finish()
  finish()
  const fall = driftingLeaves(scene, randomSource(899))
  const animate = (time,light=1) => { clock.value = time; sunlight.value=light; fall(time) }
  animate(0)
  return animate
}
