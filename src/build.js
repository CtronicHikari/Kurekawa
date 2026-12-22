import {night,lantern} from './twilight.js';
// 暮川町 · 静态几何分区合并。所有尺寸都用米，向上为 +Y。
import * as T from 'three';
import {spill} from './spill.js';
import {track} from './rail.js';
import {roadRepairs,pavementLight,materialLight} from './patina.js';

const batches = new Map(), units = new Map(), sprites = [];
const cube = new T.BoxGeometry(), quad = new T.PlaneGeometry();
const color = new T.Color(), rot = new T.Quaternion(), euler = new T.Euler();
const transform = new T.Matrix4(), size = new T.Vector3(), center = new T.Vector3();
const light = new T.MeshBasicMaterial({vertexColors:true});
const surface = new T.MeshLambertMaterial({vertexColors:true});

export const blocks = [];
export function block(x1,z1,x2,z2) {
  blocks.push([Math.min(x1,x2),Math.min(z1,z2),Math.max(x1,x2),Math.max(z1,z2)]);
}
export function mat(c, brightness=0) {
  return {c,brightness};
}
// 每张纹理的坐标都来自世界空间。用同一组噪声分别控制墙面、油漆和路面高光。
function patina(){
  const n=256,bytes=new Uint8Array(n*n);
  let v=14392;
  for(let i=0;i<bytes.length;i++){
    v=(Math.imul(1664525,v)+1013904223)>>>0;
    bytes[i]=v>>>24;
  }
  const map=new T.DataTexture(bytes,n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}
const noiseMap=patina();
let repairs;
const railCenter={value:new T.Vector2(500,track.z)};
export function lightBridge(x){
  railCenter.value.x=x??500;
}
// 场景中只有夕阳投射平行光阴影。从 Lambert 的方向光循环取出已经过
// PCF 的光色，保留云层透光和树影，同时排除蓝色补光与街灯。
const sunPass=T.ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( directionalShadowMap[^;]*;/,
  `$&
    facadeSun=directLight.color;
    facadeDir=directLight.direction*mat3(viewMatrix);`
);
if(!sunPass.includes('facadeSun='))throw new Error('请核对 Three.js 方向光阴影着色器');
const localLight=`
      vec3 p=streetP.xyz;
      vec3 wn=normal*mat3(viewMatrix);
      vec3 eye=normalize(cameraPosition-p);
      float wall=clamp(1.-abs(wn.y),0.,1.);
      vec2 face=vec2(abs(wn.x)*p.z+abs(wn.z)*p.x,p.y);
      vec2 coating=mix(p.xz,face,wall);
      float grit=texture2D(grainTex,coating*.384).r-.5;
      float wash=texture2D(grainTex,coating*vec2(.061,.008)).r-.5;
      float stain=texture2D(grainTex,coating*.009).r-.5;
      // 外墙垂直水痕及灰泥颗粒。对远景依靠 mip 逐步滤掉。
      float base=smoothstep(.06,1.,max(p.y,0.));
      float surface=1.+wall*(wash*.059+stain*.046+grit*.097-.18*(1.-base));
      outgoingLight*=surface;
      // 西岸店屋和东岸公寓。砖墙、压顶、窗框同属一批几何，用位置
      // 约束反弹光范围，街灯、路面、桥墩和临河护栏沿用原有光照。
      float building=smoothstep(0.,1.15,max(-p.x-3.9,p.x-29.6))*smoothstep(.15,.84,p.y);
      if(building>0.){
        float upper=smoothstep(1.4,10.8,p.y+.55*stain);
        float riverSide=max(0.,wn.x*sign(14.-p.x));
        float facingSun=clamp(dot(wn,facadeDir),0.,1.);
        // 用高度和朝向估计天空可见率。矮墙脚向地面借少量暖色，
        // 高层迎河面偏天蓝，遮蔽中的檐底只留低强度的地面反弹。
        float skyView=clamp(.36+.43*upper+.21*riverSide+.51*wn.y,0.,1.);
        vec3 skyFill=mix(vec3(.36,.43,.56),vec3(1.18,1.25,1.54),skyView);
        vec3 bounce=vec3(.065,.023,.011)*(1.-upper)*(.34+.66*riverSide);
        vec3 indirect=reflectedLight.indirectDiffuse*(skyFill-1.)+diffuseColor.rgb*bounce;
        // 灰泥保留宽而弱的反光，较深色的折边和雨管出现较窄的高光。
        // 两者都随真实的太阳阴影衰减，背光面没有太阳色。
        float trim=1.-smoothstep(.08,.31,dot(diffuseColor.rgb,vec3(.25,.6,.15)));
        float alignment=clamp(dot(reflect(-eye,wn),facadeDir),0.,1.);
        float gloss=mix(.047*pow(alignment,9.),.26*pow(alignment,38.),trim);
        float grazing=pow(1.-clamp(dot(eye,wn),0.,1.),3.);
        float textureGain=1.+.16*wash+.12*stain+.06*grit;
        vec3 rim=diffuseColor.rgb*vec3(.19,.14,.10)*(1.-facingSun)*(.6+.4*upper);
        vec3 direct=facadeSun*facingSun*(rim+gloss*(1.+1.5*grazing))*textureGain;
        // 临河的上沿和窗台接收低空粉橙色的漫反射。拐角向阳的一侧更亮。
        float lip=clamp(wn.y+.65*riverSide,0.,1.);
        float horizon=clamp(-wn.z+.24*lip,0.,1.)*(.36+.64*upper);
        vec3 dusk=mix(vec3(.36,.101,.039),vec3(.044,.064,.165),blueHour)*horizon*diffuseColor.rgb;
        vec3 room=vec3(0.);
        if(p.y<15.95 && abs(p.z+5.)<49.){
          float east=step(0.,p.x);
          vec4 lit=texture2D(windowLight,vec2((p.z+55.)*.01,(p.y/16.+east)*.5));
          float offset=abs(p.x-mix(-9.,30.,east)-lit.a*8.);
          float reach=1.-smoothstep(.16,1.8,offset);
          room=lit.rgb*reach*(diffuseColor.rgb+.052)*(.54-.29*riverSide+.28*abs(wn.y));
        }
        outgoingLight+=building*(indirect*surface+direct+dusk+room);
      }
      vec3 shopDist=vec3(max(p.x+7.85,0.), (p.y-1.6)*.72, max(abs(p.z+7.5)-7.35,0.));
      float cool=exp(-dot(shopDist,shopDist)*.105)*smoothstep(-17.6,-16.9,p.x)*(1.-smoothstep(3.6,4.9,p.y));
      // 限制便利店照明穿过背墙和旁边的公寓山墙。
      cool*=smoothstep(-16.5,-15.35,p.z);
      vec3 cafeDist=vec3(p.x+5.,(p.y-1.65),max(abs(p.z+20.)-2.63,0.));
      float tea=exp(-dot(cafeDist,cafeDist)*.164);
      float oppositeBank=step(14.,p.x);
      vec3 postD=vec3(p.x-mix(4.08,26.04,oppositeBank),p.y-4.84,mod(p.z+10.60,18.)-9.);
      float cone=exp(-dot(postD.xz,postD.xz)/(.21+abs(postD.y)*1.7));
      float lamp=cone*(1.-smoothstep(4.8,5.4,p.y))*(.36+.64*clamp(dot(wn,normalize(-postD)),0.,1.));
      // 近灯直射由阴影贴图负责，保留微弱散射。远灯使用简化的光锥。
      float nearLight=(1.-oppositeBank)*(1.-smoothstep(6.,9.,min(abs(p.z+1.6),abs(p.z+19.6))));
      lamp*=(1.-.90*nearLight)*lantern;
      vec3 awning=vec3(-7.42-p.x,3.09-p.y,clamp(p.z,-14.95,.05)-p.z);
      float facing=max(0.,dot(wn,normalize(awning+vec3(0.,.0001,0.))));
      float spill=1./(1.+.13*dot(awning,awning));
      float shade=clamp((p.x+8.35)*1.55,0.,1.);
      float canopy=mix(.92,.24+.46*facing+.48*spill,shade);
      float doorLight=1.-.59*exp(-.155*(p.z+5.24)*(p.z+5.24))*shade;
      vec3 pool=cool*canopy*doorLight*vec3(.86,1.15,1.58)+tea*vec3(1.32,.50,.165)+lamp*vec3(.65,.44,.29);
      outgoingLight+=(diffuseColor.rgb+vec3(.017))*pool;
      outgoingLight*=.76+.24*base;
      // 零散暖窗和木格栅向街道一侧的墙面与地面反光。
      float front=max(0.,dot(wn,normalize(vec3(-5.85,1.89,-20.)-p)));
      outgoingLight+=vec3(.112,.041,.009)*tea*front*(.47+.53*base);
      if(p.y<.115 && p.y>-.05 && abs(p.x)<2.84){
        float curb=smoothstep(2.17,2.87,abs(p.x));
        float stretch=texture2D(grainTex,p.xz*vec2(.036,.0026)).r-.5;
        float track=abs(abs(p.x)-1.37);
        // 汽车压出的两条较平滑的轨迹，窄而破碎的粉色反光及店面冷色散射。
        float rolled=exp(-30.*pow(abs(track-.71),2.));
        float rough=clamp(.47+.52*stain+.48*stretch+.35*grit,.1,1.);
        float duskGlow=pow(max(0.,dot(eye,normalize(vec3(-.272,.18,1.)))),22.);
        float fade=1.-smoothstep(21.,48.,length(cameraPosition-p));
        outgoingLight*=vec3(.875,.98,1.105)*(1.+(.135*stretch+.11*stain-.127*rolled+.068*grit)*fade);
        outgoingLight+=vec3(.212,.066,.041)*duskGlow*rough;
        outgoingLight+=vec3(.029,.042,.090)*exp(-.14*(p.x+3.)*(p.x+3.))*clamp(1.-abs(p.z+7.)*.082,0.,1.);
        outgoingLight*=1.-.51*curb;
      }
      // 以反射方向和光源夹角给铺装、车漆与护栏加粗糙高光。
      vec3 reflected=reflect(-eye,wn);
      float sheen=pow(max(0.,dot(reflected,normalize(-postD))),18.);
      float surfaceNoise=clamp(.47+grit*.71+stain*.46,.09,1.);
      outgoingLight+=vec3(.176,.107,.059)*sheen*surfaceNoise/(1.+dot(postD,postD)*.019);
      if(wn.y>.8 && p.y>-.05 && p.y<.13){
        float signGlow=pow(max(0.,dot(reflected,normalize(awning))),10.);
        outgoingLight+=vec3(.105,.17,.285)*signGlow*surfaceNoise*smoothstep(-8.,-6.3,p.x);
      }
      // 灯具朝向的金属折边，从街道暗面里分离护栏和立杆轮廓。
      float edge=pow(1.-clamp(dot(wn,eye),0.,1.),3.);
      outgoingLight+=vec3(.055,.046,.068)*wall*edge*(.24+lamp+cool*.26);
      ${pavementLight}
      ${materialLight}
      // 只在轨道和桥栏附近近似轮下阴影、暖窗溢光及两盏端灯的扫光。
      // 静态太阳阴影无需重烘。镜头与河面镜像均使用同一帧的列车位置。
      vec2 deck=p.xz-railCenter;
      if(abs(deck.y)<3.06 && p.y>5.4 && p.y<6.8 && abs(deck.x)<36.){
        float coach=deck.x-clamp(floor(deck.x/17.5+.5),-1.,1.)*17.5;
        float occupied=1.-smoothstep(7.9,9.1,abs(coach));
        float contact=1.-smoothstep(1.1,2.2,abs(deck.y));
        outgoingLight*=1.-.65*contact*occupied;
        float carriageLight=.68+.32*cos(coach*2.24);
        float edgeFalloff=smoothstep(5.4,6.34,p.y);
        vec2 lampOffset=vec2((deck.x-27.6)*.41,(deck.x+26.3)*.69);
        vec2 beam=exp(-lampOffset*lampOffset);
        outgoingLight+=edgeFalloff*(vec3(.125,.052,.012)*occupied*carriageLight*(1.-contact)+
                    vec3(.62,.38,.15)*beam.x+vec3(.23,.015,.006)*beam.y);
      }
      #include <opaque_fragment>
    `;
export function dusk(m) {
  m.onBeforeCompile = shader=>{
    shader.uniforms.windowLight={value:spill.map};
    shader.uniforms.grainTex={value:noiseMap};
    shader.uniforms.railCenter=railCenter;
    shader.uniforms.blueHour=night;shader.uniforms.lantern=lantern;
    const details=`varying vec4 streetP;
      #ifdef BLOCK_FINISH
        varying vec4 coatUV;
      #endif
    `;
    if(m.defines?.ROAD_TOP)shader.uniforms.repairs={value:repairs??=roadRepairs()};
    shader.vertexShader = details+`
      #ifdef BLOCK_FINISH
        attribute vec3 coatSize;
      #endif
    `+shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      streetP=vec4((modelMatrix*vec4(transformed,1.)).xyz,0.);
      #ifdef BLOCK_FINISH
        streetP.w=coatSize.z;
        coatUV=vec4(uv,coatSize.xy/256.);
      #endif
    `);
    shader.fragmentShader = details+'uniform float blueHour,lantern; uniform sampler2D grainTex,windowLight,repairs; uniform vec2 railCenter;\n'+
      shader.fragmentShader
        .replace('#include <lights_fragment_begin>',`vec3 facadeSun=vec3(0.), facadeDir=vec3(0.);
        ${sunPass}`)
        .replace('#include <opaque_fragment>',localLight);
  };
  return m;
}
surface.defines={BLOCK_FINISH:1};
dusk(surface);
export function ink(w,h,draw,brightness=1,alpha=false) {
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
  draw(cv.getContext('2d'),w,h);
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=8;
  const opts={map,transparent:alpha,depthWrite:!alpha,side:alpha?T.DoubleSide:T.FrontSide};
  const m=brightness?new T.MeshBasicMaterial(opts):dusk(new T.MeshLambertMaterial(opts));
  m.color.setScalar(brightness||1);
  if(alpha)m.forceSinglePass=true;
  return m;
}
function piece(geo,m) {
  let paint=m, rgb=null;
  if(!m?.isMaterial) {
    // Color.set 对不认识的对象会保留上个颜色。漏取橱窗数组下标时应在建模处就报错。
    const value=m?.c??m;
    if(!Number.isFinite(value) && typeof value!=='string' && !value?.isColor)
      throw new TypeError('单件几何需要一个材质或颜色，请检查材质索引');
    paint=m?.brightness?light:surface;
    rgb=color.set(value).multiplyScalar(m?.brightness||1).clone();
  }
  // 以材质和地理区块分组，背身时可剔除整片街景。
  const key=paint.id+':'+(paint===surface||paint===light?
    Math.floor(center.x/24)+','+Math.floor(center.z/24):'');
  let b=batches.get(key);
  if(!b){b={paint,items:[],n:0,i:0}; batches.set(key,b);}
  b.items.push({geo,rgb,coat:m?.coat,dim:m?.coat?size.clone():null,matrix:transform.compose(center,rot,size).clone()});
  b.n+=geo.attributes.position.count;
  b.i+=geo.index.count;
}
function flat(g,x,y,z,w,h,d,m,ry,rz,rx) {
  center.set(x,y,z); size.set(w,h,d); rot.setFromEuler(euler.set(rx,ry,rz,'YXZ'));
  piece(g,m);
}
export function box(x,y,z,w,h,d,m,ry=0,rz=0,rx=0) {
  flat(cube,x,y,z,w,h,d,m,ry,rz,rx);
}
export function plane(x,y,z,w,h,m,ry=0,rx=0,rz=0) {
  flat(quad,x,y,z,w,h,1,m,ry,rz,rx);
}
export function ball(x,y,z,rx,ry,rz,m,n=8) {
  if(!units.has(n))units.set(n,new T.SphereGeometry(1,n,Math.max(4,Math.floor(n*.65))));
  flat(units.get(n),x,y,z,rx,ry,rz,m,0,0,0);
}
const axis=new T.Vector3(0,1,0), delta=new T.Vector3();
export function rod(x,y,z,u,v,w,r,m,n=8,rt=r) {
  delta.set(u-x,v-y,w-z);
  const len=delta.length(); if(len<1e-6)return;
  center.set((x+u)*.5,(y+v)*.5,(z+w)*.5);
  size.set(r,len,r); rot.setFromUnitVectors(axis,delta.normalize());
  const ratio=Math.round(rt/r*1000)/1000, key=n+'c'+ratio;
  if(!units.has(key))units.set(key,new T.CylinderGeometry(ratio,1,1,n));
  piece(units.get(key),m);
}
function fade(c,w,h) {
  const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
  for(const [p,a] of [[0,1],[.22,.7],[.48,.32],[.76,.08],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
  c.fillStyle=g; c.fillRect(0,0,w,h);
}
const masks=new Map();
export function shade(x,y,z,rx,rz,a=.45,c=0x211636) {
  const k=c+':'+Math.round(a*20);
  if(!masks.has(k)){
    const m=ink(128,128,fade,1,true);
    m.color.set(c);m.opacity=a; m.polygonOffset=true; m.polygonOffsetFactor=-.5;
    masks.set(k,m);
  }
  plane(x,y+.001,z,rx*2,rz*2,masks.get(k),0,-Math.PI/2);
}
export function glow(x,y,z,w,h,c,a,lamp=false) {
  sprites.push({x,y,z,w,h,c,a,lamp});
}
function lights(scene){
  // 所有光晕合并为一次绘制，保持朝向镜头。
  if(!sprites.length)return;
  const geo=new T.InstancedBufferGeometry().copy(quad);
  geo.instanceCount=sprites.length;
  function attr(name,n,fn){
    geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(sprites.flatMap(fn)),n));
  }
  attr('isLamp',1,s=>[Number(s.lamp)]);
  attr('origin',3,s=>[s.x,s.y,s.z]);attr('dim',2,s=>[s.w,s.h]);
  attr('tone',3,s=>color.set(s.c).multiplyScalar(s.a).toArray());
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{lantern},vertexShader:`uniform float lantern; attribute float isLamp; attribute vec3 origin,tone; attribute vec2 dim; varying vec3 vC; varying vec2 st;
      void main(){vec4 p=viewMatrix*vec4(origin,1.);st=position.xy*2.;vC=tone*mix(1.,lantern,isLamp)*exp(-p.z*p.z*.00034);
      p.xy+=position.xy*dim;p.z+=.06;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 vC; varying vec2 st;
      void main(){float f=max(0.,1.-length(st));gl_FragColor=vec4(vC,f*f*f);}`});
  const mesh=new T.Mesh(geo,m);mesh.frustumCulled=false;mesh.renderOrder=8;scene.add(mesh);
}
export function finish(scene){
  const v=new T.Vector3(), normal=new T.Matrix3();
  for(const {paint,items,n,i} of batches.values()){
    const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2);
    const colors=paint.vertexColors?new Float32Array(n*3):null;
    const coatSize=paint===surface?new Uint16Array(3*n):null;
    const idx=n>65534?new Uint32Array(i):new Uint16Array(i);
    let offset=0, cursor=0;
    for(const {geo,rgb,coat,dim,matrix} of items){
      const a=geo.attributes; normal.getNormalMatrix(matrix);
      for(let j=0;j<a.position.count;j++){
        const k=(j+offset)*3;
        v.fromBufferAttribute(a.position,j).applyMatrix4(matrix).toArray(pos,k);
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal).toArray(nor,k);
        if(colors)rgb.toArray(colors,k);
        if(coatSize&&coat){
          // BoxGeometry 的左右面 U 对应 Z，上下面 V 对应 Z。圆柱只保留端环高光。
          const cylinder=geo.type==='CylinderGeometry';
          const width=cylinder?0:Math.abs(a.normal.getX(j))>.5?dim.z:dim.x;
          const height=cylinder?dim.y:Math.abs(a.normal.getY(j))>.5?dim.z:dim.y;
          coatSize[k]=Math.round(256*width);
          coatSize[k+1]=Math.round(256*height);
          coatSize[k+2]=coat;
        }
      }
      uv.set(a.uv.array,offset*2);
      for(const index of geo.index.array)idx[cursor++]=index+offset;
      offset+=a.position.count;
    }
    const g=new T.BufferGeometry();
    for(const [name,array,count] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',colors,3]])
      if(array)g.setAttribute(name,new T.BufferAttribute(array,count));
    if(coatSize)g.setAttribute('coatSize',new T.BufferAttribute(coatSize,3));
    g.setIndex(new T.BufferAttribute(idx,1));
    const mesh=new T.Mesh(g,paint);mesh.matrixAutoUpdate=false;
    mesh.castShadow=!paint.transparent;
    mesh.receiveShadow=paint.isMeshLambertMaterial;
    scene.add(mesh);
  }
  batches.clear();lights(scene);
}
