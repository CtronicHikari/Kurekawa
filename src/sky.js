import {night} from './twilight.js';
import {master,season,seconds} from './edition.js';
import * as T from 'three';
import {windDirection} from './wind.js';

// 天球、阴影、透射、空气散射与河面高光，共用同一束平行光。
export const sunDirection=new T.Vector3(.39,.154,-1).normalize();

// 两个世界空间水平面，分别对流。云层平移，天球、地平线和星点没有速度。
const period=5.12, speed=.0064;
const travel=25; // 主风向 25 个单位后恰好跨过 −24、+7 张图
export const cloudCycle=period*travel/speed;
const highPeriod=2.4;
export function cloudOffsets(seconds,target=new T.Vector4()){
  const low=(seconds%cloudCycle)*speed/period;
  const high=(seconds%(cloudCycle*2))*speed/(2*period);
  const {x,z}=windDirection;
  return target.set(x*low,z*low,x*high,z*high);
}
export function sunlightAt(table,t){
  const phase=(((t%cloudCycle)+cloudCycle)%cloudCycle)/cloudCycle*table.length;
  const i=Math.floor(phase);
  return T.MathUtils.lerp(table[i%table.length],table[(i+1)%table.length],phase-i)/255;
}

const layers=`
  float layer(vec2 p){
    float a=.493,sum=0.;
    for(int k=0;k<7;k++){
      sum+=a*n(p);
      p=mat2(1.56,1.31,-1.31,1.56)*p+vec2(8.23,19.06);
      a*=.515;
    }
    return sum;
  }
`;
const lowDeck=`
  vec4 sampleDeck(vec2 ground){
    vec2 p=mat2(.947,.32,-.32,.947)*ground*vec2(8.4,5.75)+vec2(12.16,36.26);
    vec2 twist=vec2(cloud(p*.55),cloud(p*.57+11.1));
    p+=(twist-.5)*1.73;
    p.y+=.08*sin(p.x*1.93+twist.x*4.2);
    float grain=cloud(p*3.28+17.3);
    return vec4(.68*layer(p)+.28*grain,layer(p+vec2(-.076,.13)),grain,twist.x);
  }`;
const highDeck=`
  vec4 sampleDeck(vec2 ground){
    vec2 q=mat2(.848,.53,-.53,.848)*ground*vec2(14.5,10.6)+29.;
    vec2 breeze=vec2(cloud(q*.42),cloud(q*.55+21.));
    float veil=layer(q+1.4*breeze);
    float wind=layer(q*vec2(1.47,1.32)+breeze*1.35+3.);
    vec2 thin=ground*3.4*vec2(9.1,12.4)+vec2(15.2,4.1);
    return vec4(veil,wind,cloud(thin+breeze*.64),1.);
  }`;
// 交叉混合图块外圈的同一噪声函数，避免纹理重复边缘出现一条直线。
const tile=`
  uniform float span;
  vec4 row(vec2 p,float blend){
    vec4 shape=sampleDeck(p);
    if(blend>0.)shape=mix(shape,sampleDeck(p-vec2(span,0.)),blend);
    return shape;
  }
  void main(){
    vec2 p=(st-.5)*span;
    vec2 edge=smoothstep(vec2(.90),vec2(1.),st);
    vec4 outValue=row(p,edge.x);
    if(edge.y>0.)outValue=mix(outValue,row(p-vec2(0.,span),edge.x),edge.y);
    gl_FragColor=outValue;
  }`;

function bake(renderer,size,fragmentShader,values,repeat=true){
  const rt=new T.WebGLRenderTarget(size,size,{depthBuffer:false});
  if(repeat){
    rt.texture.wrapS=rt.texture.wrapT=T.RepeatWrapping;
    rt.texture.generateMipmaps=true;
    rt.texture.minFilter=T.LinearMipmapLinearFilter;
  }
  const uniforms=Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{value}]));
  const pic=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position,1.);}',
    fragmentShader:'varying vec2 st;\n'+fragmentShader
  }));
  const last=renderer.getRenderTarget();
  renderer.setRenderTarget(rt);renderer.render(pic,new T.Camera());renderer.setRenderTarget(last);
  pic.material.dispose();pic.geometry.dispose();
  return rt;
}
const common=`
  uniform sampler2D lowMap;
  uniform vec3 sunDir;
  uniform float blueHour;
  vec2 cloudUV(vec3 d){
    return .5+d.xz/((max(d.y,0.)+.49)*${period});
  }
`;
// 低云贴图烘焙一次。对移动太阳投影处做邻域采样，避免每帧 GPU 读回。
function exposureTable(renderer,lowMap){
  const size=384;
  const lookup=bake(renderer,size,`
    uniform sampler2D lowMap;
    void main(){
      float cover=texture2D(lowMap,st).r;
      gl_FragColor=vec4(vec3(1.-smoothstep(.414,.552,cover)),1.);
    }`,{lowMap},false);
  const data=new Uint8Array(size*size*4);
  renderer.readRenderTargetPixels(lookup,0,0,size,size,data);
  lookup.dispose();
  const at=(x,y)=>data[4*(((y%size+size)%size)*size+((x%size+size)%size))];
  return (u,v)=>{
    const dz=period*(Math.max(0,sunDirection.y)+.49);
    const x=(.5+sunDirection.x/dz-u)*size-.5,y=(.5+sunDirection.z/dz-v)*size-.5;
    const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy;
    let sum=0;
    for(let i=ix-2;i<=ix+2;i++)for(let j=iy-2;j<=iy+2;j++){
      sum+=(at(i,j)*(1-dx)+at(i+1,j)*dx)*(1-dy)+(at(i,j+1)*(1-dx)+at(i+1,j+1)*dx)*dy;
    }
    return sum/(25*255);
  };
}

const skyPaint=`
  ${common}
  uniform sampler2D highMap;
  uniform vec4 flow;
  uniform float seasonMix;
  uniform vec4 drift;
  // 交替两段沿同一方向移动的云密度。混合在光照计算之前，日轮和星点只渲染一次。
  vec4 lowAt(vec2 uv){
    vec4 a=texture2D(lowMap,uv);
    if(seasonMix==0.)return a;
    return mix(a,texture2D(lowMap,uv+drift.xy),seasonMix);
  }
  vec4 highAt(vec2 uv){
    vec4 a=texture2D(highMap,uv);
    if(seasonMix==0.)return a;
    return mix(a,texture2D(highMap,uv+drift.zw),seasonMix);
  }
  varying vec3 lookDir;
  float hash(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float star(vec2 tile, float rate, float spread) {
    vec2 id=floor(tile);
    float seed=hash(id);
    vec2 p=fract(tile)-.17-.66*vec2(hash(id+12.34),hash(id-2.85));
    float d=dot(p,p);
    float footprint=length(fwidth(tile));
    float blur=spread+.055*footprint*footprint;
    float shine=exp(-d/blur)*(spread/blur);
    return step(1.-rate,seed)*(.44+.7*hash(id+1.))*(shine+.074*exp(-d/(spread*6.)));
  }
  void main() {
    vec3 dir=normalize(lookDir);
    float h=max(dir.y,0.);
    float sun=clamp(dot(dir,sunDir),0.,1.);
    float peach=pow(sun,7.);
    vec3 sky=mix(vec3(1.,.75,.59),vec3(1.,.575,.671),smoothstep(.061,.188,h));
    sky=mix(sky,vec3(.485,.48,.776),smoothstep(.15,.346,h));
    sky=mix(sky,vec3(.151,.228,.553),smoothstep(.305,.634,h));
    sky=mix(sky,vec3(.040,.079,.267),smoothstep(.57,.96,h));
    sky+=vec3(.095,.068,.028)*peach+vec3(.23,.16,.064)*pow(sun,91.);
    // 一层高空流云，疏密缓变，与低空受光的云块分开处理。
    vec2 upper=dir.xz/(h+1.14);
    vec2 upperUV=.5+upper/${highPeriod}-flow.zw;
    vec2 high=highAt(upperUV).rg;
    float veil=high.x,wind=high.y;
    float wisp=(veil*.72+wind*.28-.5);
    sky+=vec3(.235,.252,.32)*wisp*smoothstep(.1,.7,h);
    float night=smoothstep(.31,.88,h);
    float dust=pow(max(0.,1.-abs(dot(dir,normalize(vec3(.78,.19,-.54)))+.15*wisp)),6.);
    sky+=vec3(.11,.155,.28)*night*dust*smoothstep(.24,.71,veil);
    // 天顶不使用经度排星，避免极点亮线。
    vec2 lattice=dir.xz/(h+1.);
    float starlight=star(lattice*395.,.035,.022)+star(lattice*118.+4.,.025,.0033);
    sky+=vec3(.91,.96,1.)*starlight*smoothstep(.16,.59,h)*(.69+night*.41);
    // 在水平面上投影两组不同尺度的云。主云边缘有细碎的背光，内部保留蓝紫暗部。
    // 高层纹理改变主云局部轮廓，不平移太阳、星空或色带。
    vec2 cloudPos=cloudUV(dir)-flow.xy;
    vec4 cloudShape=lowAt(cloudPos);
    float d=cloudShape.r+.04*wind;
    float curl=cloudShape.g,grain=cloudShape.b;
    float scatter=smoothstep(.065,.19,h)*(1.-smoothstep(.45,.78,h));
    float edge=.538-.067*scatter+.095*smoothstep(.47,.79,h);
    float density=smoothstep(edge-.021,edge+.051,d);
    float depth=smoothstep(.041,.213,d-edge+.38*(curl-d));
    float top=smoothstep(.305,.574,h+.13*(cloudShape.a-.5)+.068*(grain-.5));
    vec3 underside=mix(vec3(1.,.691,.558),vec3(1.,.459,.576),smoothstep(.095,.36,h));
    underside=mix(underside,vec3(.34,.37,.702),top);
    vec3 shadow=mix(vec3(.902,.38,.455),vec3(.306,.257,.532),smoothstep(.076,.388,h));
    shadow=mix(shadow,vec3(.086,.149,.415),smoothstep(.29,.67,h));
    vec3 bank=mix(underside,shadow,.14+.81*depth);
    bank+=vec3(.26,.20,.245)*(grain-.43)+vec3(.078,.039,.018)*peach;
    sky=mix(sky,bank,density*(.95-.21*top)*smoothstep(.032,.125,h));
    // 地平线上稀疏的薄云与背光色，不把日落涂成一整块高亮。
    float rags=highAt(.5+dir.xz/((h+.32)*3.4*${highPeriod})-flow.zw).b;
    float nearCloud=smoothstep(.544,.662,rags)*smoothstep(.014,.104,h)*(1.-smoothstep(.24,.43,h));
    vec3 flakes=mix(vec3(.994,.55,.49),vec3(.48,.306,.569),smoothstep(.068,.265,h));
    sky=mix(sky,flakes,nearCloud*.69);
    sky+=vec3(.118,.069,.021)*pow(sun,22.);
    float warmBand=smoothstep(.095,.235,h)*(1.-smoothstep(.24,.48,h));
    sky+=vec3(.128,.026,.009)*warmBand*density;
    sky+=vec3(.093,.005,-.024)*peach*scatter;
    // 让暮光贴着云底亮起。向上看时用两层较圆的高云消解原先拉长的条纹。
    float silver=smoothstep(edge-.034,edge+.013,d)*(1.-smoothstep(edge+.012,edge+.091,d));
    sky+=vec3(.13,.093,.06)*silver*scatter*(.33+.67*peach);
    // 取云块朝日一面的两级厚度。薄缘透橘光，厚云底部转入冷影。
    vec2 toSun=cloudUV(sunDir)-cloudUV(dir);
    vec2 slope=toSun*inversesqrt(dot(toSun,toSun)+.00006);
    float ahead=lowAt(cloudPos+.0023*slope).r*.62
               +lowAt(cloudPos+.0062*slope).r*.38;
    float cut=smoothstep(.009,.125,cloudShape.r-ahead);
    float lightPath=density*scatter*(.34+.66*peach);
    sky+=lightPath*(vec3(.196,.147,.063)*cut-vec3(.106,.061,.027)*depth);
    sky+=vec3(.066,.043,-.018)*pow(sun,18.)*(1.-.62*density);
    sky+=vec3(.078,.031,.02)*pow(sun,34.);
    sky=mix(vec3(dot(sky,vec3(.27,.60,.13))),sky,1.085);
    // 低处最后一线橘红压在蓝紫云底下，星点在余晖退去后才显出。
    vec3 twilight=mix(vec3(.79,.385,.415),vec3(.244,.31,.586),smoothstep(.015,.29,h));
    twilight=mix(twilight,vec3(.038,.063,.202),smoothstep(.26,.92,h));
    twilight+=vec3(.16,.083,.172)*density*(1.-.97*depth)+vec3(.15,.10,.046)*peach;
    twilight+=vec3(.70,.82,1.)*starlight*smoothstep(.09,.54,h)*(1.-.7*density);
    sky=mix(sky,twilight,blueHour*.89);
    float through=(1.-.36*density)*(1.-.99*blueHour);
    vec3 radiance=pow(max(sky,vec3(0.)),vec3(2.2));
    radiance+=vec3(.86,.385,.135)*pow(sun,276.)*through;
    float radius=length(dir-sunDir);
    float penumbra=max(.0008,fwidth(radius));
    float disk=1.-smoothstep(.010-penumbra,.010+penumbra,radius);
    radiance+=vec3(1.,.61,.25)*(4.4*disk+.82*exp(-radius*41.))*through*through;
    gl_FragColor=vec4(radiance,1.);
    #include <colorspace_fragment>
  }`;

export function firmament(scene,renderer,field,noise){
  // 生成一次密度、形状和颗粒。运行时按视线求交并计算背光、明暗及遮挡。
  const low=bake(renderer,3072,noise+layers+lowDeck+tile,{field,span:period});
  const high=bake(renderer,1536,noise+layers+highDeck+tile,{field,span:highPeriod});
  const sunlight=exposureTable(renderer,low.texture);
  const flow=new T.Vector4(),weight={value:0},drift=cloudOffsets(seconds);
  const dome=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,uniforms:{blueHour:night,sunDir:{value:sunDirection},lowMap:{value:low.texture},highMap:{value:high.texture},flow:{value:flow},drift:{value:drift},seasonMix:weight},
    vertexShader:`varying vec3 lookDir;void main(){
      vec4 ray=inverse(projectionMatrix)*vec4(position.xy,0.,1.);
      lookDir=ray.xyz*mat3(viewMatrix);
      gl_Position=vec4(position.xy,1.,1.);
    }`,
    fragmentShader:skyPaint
  }));
  dome.frustumCulled=false;dome.renderOrder=-100;scene.add(dome);
  return t=>{
    cloudOffsets(t,flow);
    const current=sunlight(flow.x,flow.y);
    if(!master)return current;
    weight.value=season(t);
    return T.MathUtils.lerp(current,sunlight(flow.x-drift.x,flow.y-drift.y),weight.value);
  };
}
