import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {windGLSL} from './wind.js';
import {sunDirection} from './sky.js';
import {track} from './rail.js';

export function reflectionKey(camera,x,time=0){
  return [camera.aspect,camera.zoom,x,time,...camera.matrixWorld.elements].join(',');
}

// 横竖屏共享像素预算。4K 母版的倒影按长边 1920 采样，窄屏把采样留给窗格的竖直方向。
export function reflectionSize(width,height){
  const cap=width*height>=3840*2160 ? 1920*1080 : 1280*720;
  const k=Math.min(1,Math.sqrt(cap/(width*height)));
  return [width,height].map(v=>Math.max(1,Math.round(v*k)));
}

export function canal(scene,field,noise){
  const shader={
    name:'暮川',
    uniforms:{
      ...Reflector.ReflectorShader.uniforms,
      field:{value:null},tick:{value:0},transmission:{value:1},sunDir:{value:sunDirection},
      current:{value:0},footing:{value:new T.Vector2(15,track.z)}
    },
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 proj; varying vec3 wp;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        proj=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      uniform float tick,transmission,current;
      uniform vec2 footing;
      uniform mat4 projectionMatrix;
      uniform vec3 sunDir;
      uniform sampler2D tDiffuse;
      varying vec4 proj; varying vec3 wp;
      ${noise}
      ${windGLSL}

      // 一像素盖住一条波时让这层回到平均坡度，避免远处细波跳闪。
      float band(vec2 p,vec2 span){
        return (n(p)-.5)*(1.-smoothstep(.32,1.12,max(span.x,span.y)));
      }
      void main(){
        vec2 p=wp.xz;
        vec3 view=cameraPosition-wp;
        float dist=length(view);
        vec3 eye=view/dist;
        vec2 along=normalize(sunDir.xz),side=vec2(-along.y,along.x);
        // 主流从桥下向街口，河风横穿主流。把速度差留在波列的相位里，
        // 不用时间乘空间变化的速度场，避免长时间播放把贴图拉成长丝。
        vec2 down=vec2(0.,current);
        vec2 reach=p-down;
        vec2 q=vec2(dot(side,reach),dot(along,reach));
        vec2 flow=vec2(dot(side,windDir),dot(along,windDir))*tick;
        float gust=windAt(p,tick);
        // 横波随风掠过不同长度的涌浪。波列留在世界坐标，不随运镜转动。
        vec2 footprint=fwidth(q);
        const vec2 large=vec2(.54,.88),medium=vec2(1.39,3.9);
        const vec2 small=vec2(3.25,8.6),fine=vec2(5.3,16.4);
        float swell=band((q-flow*.18)*large,footprint*large);
        float ridge=band((q-flow*.115)*medium+swell*.94,footprint*medium);
        float ripple=band((q-flow*.079)*small+vec2(swell,ridge*.64),footprint*small);
        float grain=band((q-flow*.052)*fine+ripple*.6,footprint*fine);
        vec2 pixel=fwidth(p);
        const vec2 stretch=vec2(1.12,.42);
        float lane=band(reach*stretch+swell*.4,pixel*stretch);
        float slope=dot(vec4(swell,ridge,ripple,grain),vec4(.37,.71,.72,.47))*(.7+.54*gust)+.33*lane;

        // 石垣和桥墩脚边的回波。距离以米计，斜入射的短波在岸边叠加，
        // 向河心衰减。用像素实际覆盖的波长抑制远处的跳闪。
        vec2 pier=max(abs(p-footing)-vec2(.915,2.44),0.);
        float bank=max(0.,min(min(p.x-6.155,24.445-p.x),length(pier)));
        float shoal=1.-smoothstep(.05,2.2,bank);
        const vec2 edgeFreq=vec2(1.26,1.68);
        float roll=band((p-down*.57)*edgeFreq+lane*.58,pixel*edgeFreq);
        float wave=bank*2.14+p.y*.41-tick*.68;
        float shelf=sin(6.283185*(wave+.18*roll+.09*swell))*(1.-smoothstep(.18,.62,fwidth(wave)));
        float chop=bank*4.37-p.y*.79-tick*1.13;
        float lip=sin(6.283185*(chop+.2*lane))*(1.-smoothstep(.18,.62,fwidth(chop)));
        float undertow=shoal*(shelf*.28+lip*.18+roll*.79)*(.69+.45*gust);
        slope+=undertow;

        // 双向取样软化倒影边缘，保留列车窗格。接近画框时收回偏移，避免拉出长条。
        vec2 base=proj.xy/proj.w;
        vec2 edge=min(base,1.-base);
        float fade=smoothstep(0.,.045,min(edge.x,edge.y));
        vec2 drift=vec2(.005*swell+.003*ripple+.006*lane+.009*undertow,.036*slope)*fade*min(1.,21./dist);
        // 同一角偏差在竖屏占据的宽度更大，限制上限以免桥柱扭曲。
        drift.x*=clamp(projectionMatrix[0][0],.82,1.86);
        vec2 blur=vec2(.00036,.00067+abs(drift.y)*.095)*fade;
        // 近岸叠波的坡度可能大于边缘淡出宽度，让三次采样都留在反射图内。
        vec2 budget=clamp(.94*edge/max(abs(drift)+blur,vec2(.00001)),0.,1.);
        drift*=budget;
        blur*=budget;
        vec2 uv=base+drift;
        vec3 reflection=texture2D(tDiffuse,uv).rgb*.6
          +(texture2D(tDiffuse,uv-blur).rgb+texture2D(tDiffuse,uv+blur).rgb)*.2;
        float fresnel=pow(clamp(1.-eye.y+slope*.075,0.,1.),3.);
        vec3 water=vec3(.009,.017,.042)+reflection*vec3(.89,.82,.97)*(.48+.48*fresnel);
        water+=vec3(.014,.027,.037)*(.56+lane)*(1.-.7*fresnel)+reflection*max(0.,slope)*.29;

        // 太阳与眼睛的半程向量给出能反射直射光的局部坡度。
        // 横向角差收窄光路，纵向坡差打碎亮带。按像素覆盖率软化高光边。
        vec3 h=eye+sunDir;
        vec2 target=vec2(dot(h.xz,side),dot(h.xz,along))/max(h.y,.01);
        float crossSlope=target.x-.085*lane-.051*ripple;
        float crossFall=exp(-13.6*crossSlope*crossSlope);
        float slopeError=abs(slope*.17-target.y);
        float width=.009+min(.024,.066*footprint.y);
        float spark=1.-smoothstep(.001,width*1.7,slopeError);
        // 从侧面掠过的细波切断整条反光，避免连成长白线。
        const vec2 crossFreq=vec2(4.8,2.8);
        float facet=band((q-flow*.058)*crossFreq+vec2(swell,ridge),footprint*crossFreq);
        float crest=smoothstep(-.16,.33,ridge+ripple*.65+grain*.4);
        // 低云掩日时仍有云后散射。保留一部分反光，与天空的暖亮区域一起衰减。
        float path=crossFall*exp(-24.*target.y*target.y)*(.58+.42*transmission);
        float glitter=path*(.12+.88*crest)*spark*(.009/width)*(.18+.82*smoothstep(-.2,.24,facet));
        water+=vec3(.197,.071,.021)*path*(.63+swell);
        water+=vec3(5.2,2.54,.78)*glitter;
        // 碎光只在波峰显现，靠墙的接触面保持深色。
        float rim=shoal*smoothstep(.24,.91,shelf*.56+lip*.35+roll*.81);
        water+=rim*(vec3(.096,.056,.087)+reflection*.78)*(.6+gust*.4);
        water*=.46+.36*smoothstep(.012,.31,bank)+.18*smoothstep(.13,1.72,bank);
        water=mix(water,vec3(.464,.187,.315),smoothstep(31.,118.,dist)*.62);
        gl_FragColor=vec4(water,1.);
        #include <colorspace_fragment>
      }`
  };
  const river=new Reflector(new T.PlaneGeometry(18.4,260),{
    textureWidth:1280,textureHeight:720,multisample:0,shader
  });
  river.position.set(15.3,-1.24,-15);
  river.rotation.x=-Math.PI/2;
  const uniforms=river.material.uniforms;
  uniforms.field.value=field;
  const resolution=new T.Vector2(),previousSize=new T.Vector2();
  const reflect=river.onBeforeRender;
  // 长河道的包围球几乎总落入视锥。以真实的水面边界排除完全不可见的倒影渲染。
  const frustum=new T.Frustum(),pv=new T.Matrix4();
  const box=new T.Box3().setFromObject(river).expandByScalar(.01);
  let last='',movingX=null;
  river.onBeforeRender=function(renderer,scene,camera,...rest){
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    if(!frustum.intersectsBox(box))return;
    renderer.getDrawingBufferSize(resolution);
    if(!resolution.equals(previousSize)){
      const [w,h]=reflectionSize(resolution.x,resolution.y);
      const target=river.getRenderTarget();
      // 专属反射目标在本次镜面绘制时才绑定。原地调整，保留材质对其纹理的引用。
      if(w!==target.width||h!==target.height)target.setSize(w,h);
      previousSize.copy(resolution);
      last='';
    }
    const key=reflectionKey(camera,movingX,uniforms.tick.value);
    if(last===key)return;
    reflect.call(this,renderer,scene,camera,...rest);
    last=key;
  };
  scene.add(river);
  return (t,x,transmission=1)=>{
    uniforms.tick.value=t;
    uniforms.current.value=t*.226;
    uniforms.transmission.value=transmission;
    movingX=x;
  };
}
