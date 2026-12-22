import {temporal} from './temporal.js';
import {night} from './twilight.js';
import * as T from 'three';
import {sunDirection} from './sky.js';

const vertexShader='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
const common='varying vec2 st; uniform vec2 stepUV; uniform sampler2D picture;';
function pass(code, extra={}){
  const material=new T.ShaderMaterial({vertexShader,depthTest:false,depthWrite:false,
    uniforms:{stepUV:{value:new T.Vector2()},picture:{value:null},...extra},fragmentShader:common+code});
  return new T.Mesh(new T.PlaneGeometry(2,2),material);
}
const soften=`
  void main(){
    vec3 a=texture2D(picture,st).rgb*.227;
    a+=.3162*(texture2D(picture,st+stepUV*1.3846).rgb+texture2D(picture,st-stepUV*1.3846).rgb);
    a+=.0703*(texture2D(picture,st+stepUV*3.2308).rgb+texture2D(picture,st-stepUV*3.2308).rgb);
    gl_FragColor=vec4(a,1.);
  }`;
// 低分辨率沿视线积分。使用实际太阳阴影图，采样终点止于场景深度。
// 把步长变到平行光的正交投影里，循环中只需递增一组三维坐标。
const scatter=`
  #include <packing>
  uniform sampler2D shade;
  uniform mat4 shadowFromEye;
  uniform mat4 viewToWorld;
  uniform mat4 unproject;
  uniform vec3 sunDir;
  uniform vec2 clipZ;
  void main(){
    vec3 view=(unproject*vec4(st*2.-1.,0.,1.)).xyz;
    vec3 ray=normalize(mat3(viewToWorld)*view);
    float mu=clamp(dot(ray,sunDir),0.,1.);
    float phase=.14*pow(mu,7.)+.58*pow(mu,31.)+1.53*pow(mu,132.);
    if(phase<.002){gl_FragColor=vec4(0.);return;}
    float z=perspectiveDepthToViewZ(texture2D(picture,st).x,clipZ.x,clipZ.y);
    vec3 end=view*min(z/view.z,42./length(view));
    const int count=40;
    vec3 stride=mat3(shadowFromEye)*end/float(count);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec3 pos=shadowFromEye[3].xyz+jitter*stride;
    float air=0.;
    for(int i=0;i<count;i++){
      float depth=unpackRGBAToDepth(texture2D(shade,pos.xy));
      vec2 edge=min(pos.xy,1.-pos.xy);
      float fade=smoothstep(0.,.035,min(edge.x,edge.y));
      float altitude=viewToWorld[3].y+ray.y*length(end)*(float(i)+jitter)/float(count);
      float density=1.-.56*smoothstep(.5,9.,altitude);
      air+=mix(.25,step(pos.z-.00018,depth),fade)*density*(1.-.62*float(i)/float(count));
      pos+=stride;
    }
    float reach=length(end);
    gl_FragColor=vec4(phase*air*reach/float(count),reach,0.,1.);
  }`;
const grade=`
  uniform sampler2D radiance;
  uniform sampler2D airglow;
  uniform sampler2D depthTex;
  uniform vec2 clipZ;
  uniform sampler2D shafts;
  uniform float exposure,blueHour;
  uniform mat4 viewToWorld;
  uniform mat4 unproject;
  uniform vec3 sunDir;
  uniform vec2 shaftPixel;
  uniform vec2 sensor;
  uniform vec3 sunImage;
  uniform float focus;
  float distAt(vec2 at){
    float d=texture2D(depthTex,at).r;
    return clipZ.x*clipZ.y/(clipZ.y+(clipZ.x-clipZ.y)*d);
  }
  float occ(float d,vec2 delta){
    float a=d-distAt(st+delta);
    float b=d-distAt(st-delta);
    float bias=.002*d+.009;
    float x=smoothstep(bias,bias+.095,a)*(1.-smoothstep(.2,1.25,abs(a)));
    float y=smoothstep(bias,bias+.095,b)*(1.-smoothstep(.2,1.25,abs(b)));
    return (x+y)*smoothstep(.0,.09,a+b);
  }
  void main(){
    vec3 c=texture2D(picture,st).rgb;
    float z=distAt(st);
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    // 离焦圈以屈光差为依据，正常观赏距离保持路牌可读。采样不跨越前景轮廓。
    float coc=min(2.3,3.4*abs(1./max(z,.5)-1./focus));
    if(coc>.31){
      float weight=1.;
      vec3 lens=c;
      vec2 ray=stepUV*coc;
      for(int j=0;j<6;j++){
        vec2 q=st+ray*mix(.62,1.,mod(float(j),2.));
        float k=1.-smoothstep(.08,.36,abs(distAt(q)-z)/max(.1,z));
        lens+=texture2D(picture,q).rgb*k;
        weight+=k;
        ray=mat2(.5,.866,-.866,.5)*ray;
      }
      c=mix(c,lens/weight,smoothstep(.31,1.6,coc));
    }
    if(z<48.){
      float phi=noise*.62;
      vec2 axis=vec2(cos(phi),sin(phi));
      float ao=0.;
      for(int i=0;i<6;i++){
        float r=(float(i)+1.)/6.;
        ao+=occ(z,axis*stepUV*(1.3+clamp(165./z,3.,48.)*r*r));
        axis=mat2(.5,.866,-.866,.5)*axis;
      }
      c*=1.-min(.56,ao*.147)*clamp(1.35-z/48.,0.,1.);
    }
    // 室内的柔光半径小。超高亮的灯芯额外向周围空气扩散，避免抹掉标志细线。
    vec3 halo=texture2D(radiance,st).rgb;
    vec3 glow=texture2D(airglow,st).rgb;
    float intensity=dot(c,vec3(.25,.65,.10));
    vec3 view=(unproject*vec4(st*2.-1.,0.,1.)).xyz;
    vec3 line=mat3(viewToWorld)*view;
    vec3 dir=normalize(line);
    float toward=max(0.,dot(dir,sunDir));
    float gold=pow(toward,11.);
    // 按世界空间的视距和高度区分近岸、桥后与远街，不能把天空当作最远的一面墙。
    float ground=1.-smoothstep(1.5,13.,viewToWorld[3].y+line.y*z*.52);
    float farAir=max(0.,length(line)*z-6.);
    float fog=(1.-exp(-.0065*farAir))*(.48+.52*ground)*(1.-step(340.,z));
    vec3 veil=mix(vec3(.138,.153,.253),vec3(.522,.206,.138),.87*gold);
    veil=mix(veil,vec3(.081,.104,.207),blueHour);
    c=mix(c,veil,fog*(1.-.8*smoothstep(.17,.78,intensity)));
    float keepInk=1.-.84*smoothstep(.24,.85,dot(halo,vec3(.27,.63,.1)));
    // 灯芯的窄晕向暖色偏移，宽晕只从真正发亮的区域溢出。
    vec3 fringe=max(vec3(0.),halo-c*.48);
    c+=fringe*vec3(.26,.149,.093)*keepInk+glow*.094;
    // 低分辨率的亮雾沿深度收边，防止远处散射越过近景剪影。
    vec2 u=vec2(shaftPixel.x,shaftPixel.y)*.57;
    vec2 beam=(texture2D(shafts,st+u).rg+texture2D(shafts,st-u).rg+
      texture2D(shafts,st+vec2(u.x,-u.y)).rg+texture2D(shafts,st+vec2(-u.x,u.y)).rg)*.25;
    float limit=min(1.,1.07*z*length(line)/max(.1,beam.y));
    // 近处的树隙保留方向性，远处的桥架和车窗不叠加整段光程的泛白。
    float sunlight=beam.x*limit*limit*exposure*(1.-.69*smoothstep(14.,37.,z));
    c+=vec3(1.,.438,.136)*sunlight*(1.-.88*smoothstep(.18,.99,intensity));
    // 日轮前有树冠或建筑时，镜片内反射和曝光响应一起减弱。
    if(sunImage.z>0.){
      float visible=0.;
      for(int j=0;j<9;j++){
        vec2 delta=(vec2(mod(float(j),3.),floor(float(j)/3.))-1.)*.0045/sensor;
        visible+=smoothstep(202.,324.,distAt(sunImage.xy+delta));
      }
      visible*=sunImage.z/9.;
      vec2 p=(st-.5)*sensor,src=(sunImage.xy-.5)*sensor;
      float disc=length(p+.49*src);
      float offset=length(p-.37*src);
      float soft=exp(-3.6*length(p-src));
      vec3 glass=vec3(.007,.014,.012)*(1.-smoothstep(.031,.045,disc));
      glass+=vec3(.021,.008,.005)*exp(-125.*offset*offset);
      c=c*(1.-.081*visible)+visible*(glass+vec3(.041,.013,.004)*soft);
    }
    // 暗部保留蓝绿色，抬出车窗和晚霞的琥珀色。用柔和的趾部曲线稳定低亮细节。
    float luma=dot(c,vec3(.235,.674,.091));
    float dark=1.-smoothstep(.016,.34,luma);
    c*=mix(vec3(1.075,1.046,.963),vec3(.776,.963,1.026),dark);
    c*=.755+.295*smoothstep(.0,.215,luma);
    c+=vec3(.005,.004,.011)*dark;
    float vignette=dot(st-.5,st-.5);
    c*=1.083-vignette*.48;
    // 柔化亮部，保留灯箱中的彩色字形。
    vec3 roll=max(c-.62,0.);
    c=min(c,vec3(.62))+.398*(1.-exp(-roll/.398));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(noise-.5)*.006;
  }`;

// 横屏保持原基准机位，收窄方窗与超宽屏视场，降低转弯时边缘的透视拉伸。
export function fieldOfView(aspect){
  const maxSlope=Math.tan(31*Math.PI/180);
  return Math.min(77,2*Math.atan(maxSlope*Math.min(1.79/aspect,Math.max(1,1.74/aspect)))*180/Math.PI);
}
export function lens(renderer,camera,scene,shadow){
  const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const pool=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType});
  const history=temporal(renderer,camera,rt);
  const a=pool(),b=pool(),wide=pool(),tmp=pool();
  const flatCam=new T.Camera();
  const key=pass(`void main(){
    vec3 c=.25*(texture2D(picture,st+stepUV).rgb+texture2D(picture,st-stepUV).rgb+
      texture2D(picture,st+vec2(stepUV.x,-stepUV.y)).rgb+texture2D(picture,st+vec2(-stepUV.x,stepUV.y)).rgb);
    float energy=dot(c,vec3(.26,.65,.09));
    gl_FragColor=vec4(min(c,vec3(3.))*smoothstep(.49,1.3,energy),1.);
  }`);
  const blur=pass(soften);
  const air=pool(),shadowFromEye=new T.Matrix4();
  const clipZ={value:new T.Vector2(camera.near,camera.far)};
  const haze=pass(scatter,{
    shade:{value:null},shadowFromEye:{value:shadowFromEye},sunDir:{value:sunDirection},
    unproject:{value:camera.projectionMatrixInverse},viewToWorld:{value:camera.matrixWorld},clipZ
  });
  const sunImage=new T.Vector3();
  const show=pass(grade,{
    sunImage:{value:sunImage},sensor:{value:new T.Vector2()},focus:{value:10},
    unproject:{value:camera.projectionMatrixInverse},viewToWorld:{value:camera.matrixWorld},sunDir:{value:sunDirection},
    shafts:{value:air.texture},shaftPixel:{value:new T.Vector2()},exposure:{value:0},blueHour:night,
    radiance:{value:a.texture},airglow:{value:wide.texture},depthTex:{value:rt.depthTexture},clipZ
  });
  let eco=false;
  function resize(){
    const w=innerWidth,h=innerHeight;
    if(!w||!h)return;
    const scale=Math.min(devicePixelRatio,eco?1:1.5,Math.sqrt((eco?921600:2400000)/(w*h)));
    renderer.setPixelRatio(scale);renderer.setSize(w,h);
    const W=renderer.domElement.width,H=renderer.domElement.height;
    camera.aspect=w/h;camera.fov=fieldOfView(camera.aspect);camera.updateProjectionMatrix();
    history.reset();show.material.uniforms.sensor.value.set(W/Math.min(W,H),H/Math.min(W,H));
    rt.setSize(W,H);const k=Math.max(1,Math.min(W,H)/1080);
    a.setSize(Math.ceil(W/(5*k)),Math.ceil(H/(5*k)));b.setSize(a.width,a.height);
    air.setSize(Math.ceil(W/4),Math.ceil(H/4));
    show.material.uniforms.shaftPixel.value.set(1/air.width,1/air.height);
    wide.setSize(Math.ceil(W/(14*k)),Math.ceil(H/(14*k)));tmp.setSize(wide.width,wide.height);
  }
  resize();window.addEventListener('resize',resize);
  function draw(mesh,input,target,x,y){
    const u=mesh.material.uniforms;
    u.picture.value=input.texture;u.stepUV.value.set(x/input.width,y/input.height);
    renderer.setRenderTarget(target);renderer.render(mesh,flatCam);
  }
  function paint(transmission=1,time=0){
    history.begin(time,eco);
    renderer.setRenderTarget(rt);renderer.render(scene,camera);
    const clean=eco?rt:history.resolve();
    sunImage.copy(sunDirection).transformDirection(camera.matrixWorldInverse);
    const behind=sunImage.z>=-.01;
    sunImage.applyMatrix4(camera.projectionMatrix);
    const border=Math.max(Math.abs(sunImage.x),Math.abs(sunImage.y));
    sunImage.set(.5+.5*sunImage.x,.5+.5*sunImage.y,behind?0:(1-night.value)*(1-T.MathUtils.smoothstep(border,.85,1.)));
    show.material.uniforms.focus.value=8+29*(camera.zoom-1);
    shadowFromEye.multiplyMatrices(shadow.matrix,camera.matrixWorld);
    haze.material.uniforms.shade.value=shadow.map.texture;
    haze.material.uniforms.picture.value=rt.depthTexture;
    renderer.setRenderTarget(air);renderer.render(haze,flatCam);
    show.material.uniforms.exposure.value=(.012+.026*transmission)*(1-night.value);
    const tap=1.25*Math.max(1,Math.min(rt.width,rt.height)/1080);
    draw(key,clean,a,tap,tap);draw(blur,a,b,.96,0);draw(blur,b,a,0,.96);
    draw(blur,a,tmp,4.46,0);draw(blur,tmp,wide,0,1.6);
    // 4K 的邻域遮蔽需覆盖与高清相同的场景宽度。
    const step=Math.max(1,Math.min(rt.width,rt.height)/1080);
    draw(show,clean,null,step,step);
  }
  paint.reset=()=>history.reset();
  paint.power=value=>{
    if(value===eco)return;
    eco=value;
    resize();
  };
  return paint;
}
