import {night} from './twilight.js';
// 共用窗格纹理，独立开关。表中记录亮起时刻、熄灭时刻、室内布置和灯色。
import {paneLight} from './glazing.js';
import * as T from 'three';
import {duration} from './motion.js';
import {spill as wallLight} from './spill.js';
import {ink} from './build.js';

export const households={
  living:   [27.45, 57.2, 3, 0xffbb81],
  study:    [25.15, 69.2, 4, 0xffd69b],
  upstairs: [28.81, 73.3, 4, 0xffc495],
  reading:  [64.2,  26.4, 5, 0xe1e5ff],
  laundry:  [18.7,  50.7, 3, 0xffc67a],
  farBank:  [30.3,  66.4, 3, 0xffbf78],
  south:    [21.2,  46.3, 5, 0xf2e5ff],
  kitchen:  [43.54, 76.6, 4, 0xffce8c],
  attic:    [77.65, 33.3, 3, 0xffba76],
  desk:     [70.9,  16.3, 4, 0xffcd8c]
};
const wrap=t=>((t%duration)+duration)%duration;
// 开灯与熄灯的速度不同。按离开灯时刻的距离计算，允许亮灯跨越导览起点。
export function roomLight(id,t){
  const [on,off]=households[id];
  const dt=wrap(t-on),span=wrap(off-on);
  return T.MathUtils.smoothstep(dt,0,.38)*(1-T.MathUtils.smoothstep(dt,span,span+.65));
}

// 保持相同的帘褶、窗棂和台灯轮廓，熄灯时玻璃仍反射天光。
const glass=`
  #include <map_fragment>
  vec3 interior=diffuseColor.rgb;
  float luminance=dot(interior,vec3(.28,.57,.15));
  float sky=(.23+.77*vMapUv.y)*(.64+.36*vMapUv.x);
  vec3 night=vec3(.014,.016,.034)+vec3(.043,.052,.097)*sky+vec3(.046,.036,.045)*luminance;
  night*=.56+.44*smoothstep(.016,.12,luminance);
  vec2 q=vMapUv-vec2(lampX,.64);
  float lightCone=exp(-dot(q*vec2(2.1,1.4),q*vec2(2.1,1.4)));
  interior*=mix(vec3(.93,.89,.85),vec3(1.38,1.2,1.04),lightCone);
  diffuseColor.rgb=mix(night,interior,brightness);
`;
export function createRooms(panes){
  const windows=new Map();
  const spill=ink(128,96,(ctx,w,h)=>{
    const glow=ctx.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);
    for(const [k,alpha] of [[0,.64],[.52,.38],[.78,.09],[1,0]])glow.addColorStop(k,'rgba(255,255,255,'+alpha+')');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  },1,true);
  spill.blending=T.AdditiveBlending;
  function draw(face,u,y,d,w,h,id,original){
    if(Math.abs(face.a)===Math.PI/2){
      const [x,z]=face.at(u,d);
      const tone=panes.indexOf(original);
      if(id||tone>=3){
        const tint=id?households[id][3]:[0xffac66,0xffc48d,0xcbd9ff][tone-3];
        wallLight.register(x,y,z,w,h,tint,id);
      }
    }
    if(!id){face.p(u,y,d,w,h,original);return;}
    if(windows.has(id))throw new Error('重复安装住宅灯 '+id);
    const [,,layout,tint]=households[id];
    const material=panes[layout].clone();
    const uniforms={brightness:{value:0},lampX:{value:layout===3?.68:.76}};
    material.name='住宅 · '+id;
    material.customProgramCacheKey=()=>'dusk-window';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader='uniform float brightness,lampX;\n'+shader.fragmentShader.replace('#include <map_fragment>',glass);
    };
    face.p(u,y,d,w,h,paneLight(material));
    // 窗外余光仅覆盖窗沿与墙体，深度测试保留栏杆、晾衣和相邻墙的遮挡。
    const halo=spill.clone();
    halo.color.set(tint);
    halo.name='窗沿 · '+id;
    face.p(u,y,d+.084,w*1.45,h*1.58,halo);
    windows.set(id,{uniforms,halo});
  }
  function update(t){
    for(const [id,{uniforms,halo}] of windows){
      const value=roomLight(id,t)*(.79+.38*night.value);
      uniforms.brightness.value=value;
      halo.opacity=value*.36;
    }
    wallLight.update(id=>windows.get(id).uniforms.brightness.value);
  }
  return {draw,update};
}
