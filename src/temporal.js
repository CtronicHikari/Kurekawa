// 移动时用相机自身的亚像素采样，额外交错量随运镜速度变化。只沿同一相机轨迹复用颜色，按上一帧深度淘汰遮挡面。
import * as T from 'three';
const pattern=[[-.13,-.37],[.37,-.13],[.13,.37],[-.37,.13]];
export function jitter(index,motion){
 const gain=Math.min(.16,Math.max(0,motion*70));
 return pattern[index%4].map(x=>x*gain);
}
export function canReuse(last,now,cut){
 return !cut&&last!=null&&now>last&&now-last<.16;
}
const fragment=`
  varying vec2 uv0;
  uniform mat4 backProject;
  uniform sampler2D nowTex,zTex,lastTex;
  uniform vec2 pixel,planes;
  uniform bool accept;
  void main(){
    vec3 current=texture2D(nowTex,uv0).rgb;
    float z=texture2D(zTex,uv0).r;
    float depth=planes.x*planes.y/(planes.y+(planes.x-planes.y)*z);
    vec4 previous=backProject*vec4(uv0*2.-1.,z*2.-1.,1.);
    vec2 p=previous.xy/max(.001,previous.w)*.5+.5;
    if(!accept||previous.w<=0.||any(greaterThan(abs(p-.5),vec2(.4999)))){
      gl_FragColor=vec4(current,depth);return;
    }
    vec4 stored=texture2D(lastTex,p);
    float dz=abs(stored.a-previous.w*depth);
    float weight=.72*(1.-smoothstep(.008,.07,dz/max(.5,depth)));
    vec3 a=texture2D(nowTex,uv0+vec2(pixel.x,0.)).rgb;
    vec3 b=texture2D(nowTex,uv0-vec2(pixel.x,0.)).rgb;
    vec3 c=texture2D(nowTex,uv0+vec2(0.,pixel.y)).rgb;
    vec3 d=texture2D(nowTex,uv0-vec2(0.,pixel.y)).rgb;
    vec3 lo=min(current,min(min(a,b),min(c,d))),hi=max(current,max(max(a,b),max(c,d)));
    vec3 old=clamp(stored.rgb,lo,hi);
    vec3 coeff=vec3(.262,.655,.083);
    float change=dot(abs(old-current),coeff)/(.045+dot(old+current,coeff));
    weight*=1.-.86*smoothstep(.13,.57,change);
    weight*=1.-.68*smoothstep(5.,22.,length((p-uv0)/pixel));
    gl_FragColor=vec4(mix(current,old,weight),depth);
  }`;
export function temporal(renderer,camera,sceneTarget){
 const create=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType});
 let read=create(),write=create(),last=null,phase=0;
 const lastPos=new T.Vector3(),lastRot=new T.Quaternion();
 const previous=new T.Matrix4(),pv=previous.clone(),flat=new T.Camera();
 const u={
  nowTex:{value:sceneTarget.texture},zTex:{value:sceneTarget.depthTexture},lastTex:{value:read.texture},
  pixel:{value:new T.Vector2()},planes:{value:new T.Vector2(camera.near,camera.far)},
  backProject:{value:new T.Matrix4()},accept:{value:false}
 };
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms:u,
  vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:fragment
 }));
 return {
  reset(){last=null;phase=0;},
  begin(t,skip){
   const {width:w,height:h}=sceneTarget;
   if(w!==write.width||h!==write.height){
    write.setSize(w,h);read.setSize(w,h);u.pixel.value.set(1/w,1/h);this.reset();
   }
   const keep=canReuse(last,t,skip);
   phase=keep?(phase+1)%4:0;
   u.accept.value=keep;
   last=skip?null:t;
   const motion=lastPos.distanceTo(camera.position)/12+lastRot.angleTo(camera.quaternion);
   lastPos.copy(camera.position);lastRot.copy(camera.quaternion);
   const [x,y]=keep?jitter(phase,motion):[0,0];
   const p=camera.projectionMatrix;
   p.elements[8]=2*x/w;p.elements[9]=2*y/h;
   camera.projectionMatrixInverse.copy(p).invert();
  },
  resolve(){
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    u.backProject.value.copy(pv).invert().premultiply(previous);
    previous.copy(pv);u.lastTex.value=read.texture;
    renderer.setRenderTarget(write);renderer.render(quad,flat);
    [read,write]=[write,read];
    return read;
  }
 };
}
